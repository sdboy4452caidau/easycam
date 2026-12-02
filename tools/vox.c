// EasyCAM voxel stock kernel (compiled to WebAssembly: clang --target=wasm32 -O3 -nostdlib)
// Grid nx*ny*nz, origin (ox,oy,oz), cell size h. occ: 1 = material, 0 = removed. cut: op index that removed it.
#define MAXV (4u * 1024u * 1024u)
#define MAXQ 160000u
static unsigned char occ[MAXV];
static float fld[MAXV]; // signed distance to the material surface (positive inside material)
static signed char cut[MAXV];
static float qpos[MAXQ * 12];
static unsigned char qcol[MAXQ * 4]; // per-quad: op index + face dir
static int qvid[MAXQ], qnid[MAXQ]; // solid voxel id, neighbour voxel id (-1 = outside grid)
static unsigned char mocc[MAXV]; // model occupancy for deviation colouring
static int nx, ny, nz; static float ox, oy, oz, h;

void *memset(void *d, int c, unsigned long n) { unsigned char *p = (unsigned char *)d; while (n--) *p++ = (unsigned char)c; return d; }
static float fsqrt(float x) { return __builtin_sqrtf(x); }
static int imax(int a, int b) { return a > b ? a : b; }
static int imin(int a, int b) { return a < b ? a : b; }
static float fmaxf_(float a, float b) { return a > b ? a : b; }
static float fminf_(float a, float b) { return a < b ? a : b; }

unsigned char *occ_ptr(void) { return occ; }
signed char *cut_ptr(void) { return cut; }
float *qpos_ptr(void) { return qpos; }
unsigned char *qcol_ptr(void) { return qcol; }
int *qvid_ptr(void) { return qvid; }
int *qnid_ptr(void) { return qnid; }
unsigned char *mocc_ptr(void) { return mocc; }
int maxv(void) { return (int)MAXV; }
int maxq(void) { return (int)MAXQ; }

// kind 0 box, 1 cylinder along X with centre (cy,cz) radius R
int init(int NX, int NY, int NZ, float OX, float OY, float OZ, float H, int kind, float cy, float cz, float R, float SX1, float SY1, float SZ1) {
  if ((unsigned)(NX * NY * NZ) > MAXV) return -1;
  nx = NX; ny = NY; nz = NZ; ox = OX; oy = OY; oz = OZ; h = H; int n = 0;
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
    int id = (k * ny + j) * nx + i; float x = ox + (i + .5f) * h, y = oy + (j + .5f) * h, z = oz + (k + .5f) * h, f;
    float fx = fminf_(x - ox, SX1 - x);
    if (kind == 1) { float yy = y - cy, zz = z - cz; f = fminf_(fx, R - fsqrt(yy * yy + zz * zz)); }
    else f = fminf_(fx, fminf_(fminf_(y - oy, SY1 - y), fminf_(z - oz, SZ1 - z)));
    fld[id] = f; occ[id] = f > 0.f; cut[id] = -1; n += occ[id];
  }
  return n;
}
static float fmaxf2(float a, float b) { return a > b ? a : b; }
// signed distance to the tool solid (negative inside the tool)
static float tsdf(float t, float d, float r, float L, int type, float cr) {
  if (type == 1) { // ball: sphere at t=r + cylinder above
    float dz = t - r, sph = fsqrt(d * d + dz * dz) - r;
    float qx = d - r, qy = fmaxf2(r - t, t - L), cyl = fminf_(fmaxf2(qx, qy), 0.f) + fsqrt(fmaxf2(qx, 0.f) * fmaxf2(qx, 0.f) + fmaxf2(qy, 0.f) * fmaxf2(qy, 0.f));
    return t < r ? sph : fminf_(sph, cyl);
  }
  if (type == 2 && cr > 0.f) { // bull: rounded bottom edge
    float qx = d - (r - cr), qy = cr - t; // below the corner centre plane
    if (t < cr && qx > 0.f) return fsqrt(qx * qx + qy * qy) - cr;
  }
  if (type == 3) { float rr = t * cr; if (rr > r) rr = r; float sa = 1.f / fsqrt(1.f + cr * cr); return fmaxf2((d - rr) * (t * cr < r ? sa : 1.f), fmaxf2(-t, t - L)); }
  float qx = d - r, qy = fmaxf2(-t, t - L);
  return fminf_(fmaxf2(qx, qy), 0.f) + fsqrt(fmaxf2(qx, 0.f) * fmaxf2(qx, 0.f) + fmaxf2(qy, 0.f) * fmaxf2(qy, 0.f));
}
// tool solid test in tool frame: t along axis from tip, d radial distance
static int inside(float t, float d2, float r, float L, int type, float cr) {
  if (t < 0.f || t > L) return 0;
  if (type == 1) { // ball
    if (t < r) { float dz = r - t; return d2 + dz * dz <= r * r; }
    return d2 <= r * r;
  }
  if (type == 2 && cr > 0.f && t < cr) { // bull nose
    float d = fsqrt(d2), dz = cr - t, lim = (r - cr) + fsqrt(fmaxf_(0.f, cr * cr - dz * dz));
    return d <= lim;
  }
  if (type == 3) { // cone (chamfer / spot / drill point), cr = tan(half angle)
    float rr = t * cr; if (rr > r) rr = r; return d2 <= rr * rr;
  }
  return d2 <= r * r;
}

// remove material swept by the tool at tip p, axis a; returns removed count
int stamp(float px, float py, float pz, float ax, float ay, float az, float r, float L, int type, float cr, int op) {
  float ex = px + ax * L, ey = py + ay * L, ez = pz + az * L, band = 2.f * h, rb = r + band;
  int i0 = imax(0, (int)((fminf_(px, ex) - rb - ox) / h)), i1 = imin(nx - 1, (int)((fmaxf_(px, ex) + rb - ox) / h) + 1);
  int j0 = imax(0, (int)((fminf_(py, ey) - rb - oy) / h)), j1 = imin(ny - 1, (int)((fmaxf_(py, ey) + rb - oy) / h) + 1);
  int k0 = imax(0, (int)((fminf_(pz, ez) - rb - oz) / h)), k1 = imin(nz - 1, (int)((fmaxf_(pz, ez) + rb - oz) / h) + 1);
  int n = 0;
  for (int k = k0; k <= k1; k++) { float vz = oz + (k + .5f) * h - pz;
    for (int j = j0; j <= j1; j++) { float vy = oy + (j + .5f) * h - py; int row = (k * ny + j) * nx;
      for (int i = i0; i <= i1; i++) { int id = row + i; float f0 = fld[id]; if (f0 <= -band) continue;
        float vx = ox + (i + .5f) * h - px, t = vx * ax + vy * ay + vz * az; if (t < -band || t > L + band) continue;
        float d2 = vx * vx + vy * vy + vz * vz - t * t; if (d2 > rb * rb) continue;
        float g = tsdf(t, fsqrt(d2 > 0.f ? d2 : 0.f), r, L, type, cr);
        if (g < f0) { fld[id] = g; if (occ[id] && g <= 0.f) { occ[id] = 0; cut[id] = (signed char)op; n++; } } } } }
  return n;
}

// count material inside a cylinder section of the tool axis (t0..t1 from tip, radius rad) — shank / holder collision
int probe(float px, float py, float pz, float ax, float ay, float az, float t0, float t1, float rad) {
  float sx = px + ax * t0, sy = py + ay * t0, sz = pz + az * t0, ex = px + ax * t1, ey = py + ay * t1, ez = pz + az * t1;
  int i0 = imax(0, (int)((fminf_(sx, ex) - rad - ox) / h)), i1 = imin(nx - 1, (int)((fmaxf_(sx, ex) + rad - ox) / h) + 1);
  int j0 = imax(0, (int)((fminf_(sy, ey) - rad - oy) / h)), j1 = imin(ny - 1, (int)((fmaxf_(sy, ey) + rad - oy) / h) + 1);
  int k0 = imax(0, (int)((fminf_(sz, ez) - rad - oz) / h)), k1 = imin(nz - 1, (int)((fmaxf_(sz, ez) + rad - oz) / h) + 1);
  int n = 0;
  for (int k = k0; k <= k1; k++) { float vz = oz + (k + .5f) * h - pz;
    for (int j = j0; j <= j1; j++) { float vy = oy + (j + .5f) * h - py; int row = (k * ny + j) * nx;
      for (int i = i0; i <= i1; i++) { int id = row + i; if (!occ[id]) continue;
        float vx = ox + (i + .5f) * h - px, t = vx * ax + vy * ay + vz * az; if (t < t0 || t > t1) continue;
        float d2 = vx * vx + vy * vy + vz * vz - t * t; if (d2 <= rad * rad) n++; } } }
  return n;
}

// boundary faces → quads (4 corners each). qcol: [op of removed neighbour (or 255), dir 0..5]
static int nq;
static int curv, curn;
static void quad(float x0, float y0, float z0, float x1, float y1, float z1, float x2, float y2, float z2, float x3, float y3, float z3, int op, int dir) {
  if ((unsigned)nq >= MAXQ) return; float *q = qpos + nq * 12;
  q[0] = x0; q[1] = y0; q[2] = z0; q[3] = x1; q[4] = y1; q[5] = z1; q[6] = x2; q[7] = y2; q[8] = z2; q[9] = x3; q[10] = y3; q[11] = z3;
  qcol[nq * 4] = (unsigned char)(op < 0 ? 255 : op); qcol[nq * 4 + 1] = (unsigned char)dir; qvid[nq] = curv; qnid[nq] = curn; nq++;
}
int mesh(void) {
  nq = 0;
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
    int id = (k * ny + j) * nx + i; if (!occ[id]) continue;
    float x0 = ox + i * h, x1 = x0 + h, y0 = oy + j * h, y1 = y0 + h, z0 = oz + k * h, z1 = z0 + h;
    #define NB(c, nid) ((c) ? -2 : (occ[nid] ? -3 : cut[nid]))
    int c;
    c = NB(k == nz - 1, id + nx * ny); curv = id; curn = k == nz - 1 ? -1 : id + nx * ny; if (c != -3) quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, c, 0);
    c = NB(k == 0, id - nx * ny); curn = k == 0 ? -1 : id - nx * ny; if (c != -3) quad(x0, y0, z0, x0, y1, z0, x1, y1, z0, x1, y0, z0, c, 1);
    c = NB(i == nx - 1, id + 1); curn = i == nx - 1 ? -1 : id + 1; if (c != -3) quad(x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1, c, 2);
    c = NB(i == 0, id - 1); curn = i == 0 ? -1 : id - 1; if (c != -3) quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, c, 3);
    c = NB(j == ny - 1, id + nx); curn = j == ny - 1 ? -1 : id + nx; if (c != -3) quad(x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0, c, 4);
    c = NB(j == 0, id - nx); curn = j == 0 ? -1 : id - nx; if (c != -3) quad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, c, 5);
  }
  return nq;
}
// volume left (voxels)
int count(void) { int n = 0, N = nx * ny * nz; for (int i = 0; i < N; i++) n += occ[i]; return n; }

// deviation vs model occupancy: out[0] = solid voxels outside the model (material left), out[1] = removed voxels inside the model (gouge)
static int dev_out[2];
int *dev_ptr(void) { return dev_out; }
void deviation(void) { int N = nx * ny * nz, a = 0, b = 0; for (int i = 0; i < N; i++) { if (occ[i] && !mocc[i]) a++; else if (!occ[i] && mocc[i] && cut[i] >= 0) b++; } dev_out[0] = a; dev_out[1] = b; }

// ---------- surface nets: smooth surface from the voxel occupancy ----------
#define MAXC (4600000u)
#define MAXSV 700000u
#define MAXSQ 700000u
static int cvert[MAXC];
static float svpos[MAXSV * 3];
static unsigned char svedge[MAXSV]; // 1 = on the grid boundary (keep for smoothing)
static int sq[MAXSQ * 4];
static int sqinfo[MAXSQ * 3]; // op of removed voxel (or -1), solid voxel id, neighbour id (-1 outside)
static int nsv, nsq;
float *svpos_ptr(void) { return svpos; }
unsigned char *svedge_ptr(void) { return svedge; }
int *sq_ptr(void) { return sq; }
int *sqinfo_ptr(void) { return sqinfo; }
int sv_count(void) { return nsv; }
static int V(int i, int j, int k) { return (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) ? 0 : occ[(k * ny + j) * nx + i]; }
static float FV(int i, int j, int k) { return (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) ? -h : fld[(k * ny + j) * nx + i]; }
// cell (i,j,k) spans voxel centres i..i+1 etc, i in -1..nx-1
static int cidx(int i, int j, int k) { return ((k + 1) * (ny + 1) + (j + 1)) * (nx + 1) + (i + 1); }
int snets(void) {
  if ((unsigned)((nx + 1) * (ny + 1) * (nz + 1)) > MAXC) return -1;
  nsv = 0; nsq = 0;
  for (int k = -1; k < nz; k++) for (int j = -1; j < ny; j++) for (int i = -1; i < nx; i++) {
    int c[8], s = 0; float fv[8]; for (int q = 0; q < 8; q++) { fv[q] = FV(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1)); c[q] = fv[q] > 0.f; s += c[q]; }
    int id = cidx(i, j, k); if (s == 0 || s == 8 || (unsigned)nsv >= MAXSV) { cvert[id] = -1; continue; }
    // average of crossing-edge midpoints (cube corners: bit0 x, bit1 y, bit2 z)
    float ax = 0, ay = 0, az = 0; int n = 0;
    static const int E[12][2] = { {0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7} };
    for (int e = 0; e < 12; e++) { int a = E[e][0], b = E[e][1]; if (c[a] != c[b]) { float tt = fv[a] / (fv[a] - fv[b]); if (tt < 0.f) tt = 0.f; if (tt > 1.f) tt = 1.f; ax += (a & 1) + ((b & 1) - (a & 1)) * tt; ay += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * tt; az += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * tt; n++; } }
    float *p = svpos + nsv * 3; p[0] = ox + (i + .5f + ax / n) * h; p[1] = oy + (j + .5f + ay / n) * h; p[2] = oz + (k + .5f + az / n) * h;
    svedge[nsv] = (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) ? 1 : 0;
    cvert[id] = nsv++;
  }
  // faces: one quad per solid/empty voxel pair (edge between two voxel centres)
  for (int k = 0; k <= nz; k++) for (int j = 0; j <= ny; j++) for (int i = 0; i <= nx; i++) {
    int a = V(i, j, k);
    for (int ax_ = 0; ax_ < 3; ax_++) {
      int i2 = i - (ax_ == 0), j2 = j - (ax_ == 1), k2 = k - (ax_ == 2), b = V(i2, j2, k2);
      if (a == b || (unsigned)nsq >= MAXSQ) continue;
      int q0, q1, q2, q3;
      if (ax_ == 0) { q0 = cidx(i - 1, j - 1, k - 1); q1 = cidx(i - 1, j, k - 1); q2 = cidx(i - 1, j, k); q3 = cidx(i - 1, j - 1, k); }
      else if (ax_ == 1) { q0 = cidx(i - 1, j - 1, k - 1); q1 = cidx(i - 1, j - 1, k); q2 = cidx(i, j - 1, k); q3 = cidx(i, j - 1, k - 1); }
      else { q0 = cidx(i - 1, j - 1, k - 1); q1 = cidx(i, j - 1, k - 1); q2 = cidx(i, j, k - 1); q3 = cidx(i - 1, j, k - 1); }
      int v0 = cvert[q0], v1 = cvert[q1], v2 = cvert[q2], v3 = cvert[q3]; if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) continue;
      int *Q = sq + nsq * 4; if (a) { Q[0] = v0; Q[1] = v3; Q[2] = v2; Q[3] = v1; } else { Q[0] = v0; Q[1] = v1; Q[2] = v2; Q[3] = v3; }
      int inG_a = i < nx && j < ny && k < nz, inG_b = i2 >= 0 && j2 >= 0 && k2 >= 0;
      int ida = inG_a ? (k * ny + j) * nx + i : -1, idb = inG_b ? (k2 * ny + j2) * nx + i2 : -1;
      int solid = a ? ida : idb, empty = a ? idb : ida;
      int *I = sqinfo + nsq * 3; I[0] = empty >= 0 ? cut[empty] : -1; I[1] = solid; I[2] = empty; nsq++;
    }
  }
  return nsq;
}
