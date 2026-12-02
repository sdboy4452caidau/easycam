// EasyCAM — voxel stock simulation (3D, 4th & 5th axis) with WebAssembly kernel (tools/vox.c) and JS fallback,
// plus machine checks during simulation: shank/holder vs. uncut stock, rapid into stock, vise jaws, rotary limits.
'use strict';
const VOX = {
  wasm: null, ready: null,
  init() {
    try { const bin = Uint8Array.from(atob(VOX_WASM), c => c.charCodeAt(0));
      this.ready = WebAssembly.instantiate(bin, {}).then(r => { this.wasm = r.instance.exports; return true; }).catch(e => { console.warn('VOX wasm', e); return false; });
    } catch (e) { this.ready = Promise.resolve(false); }
  },
  // ---------- JS kernel (same API as the WASM one) ----------
  jsKernel() {
    const K = { MAXV: 4 * 1024 * 1024, MAXQ: 160000 };
    K.occ = new Uint8Array(0); K.cut = new Int8Array(0); K.mocc = new Uint8Array(0); K.qpos = new Float32Array(K.MAXQ * 12); K.qcol = new Uint8Array(K.MAXQ * 4); K.qvid = new Int32Array(K.MAXQ); K.qnid = new Int32Array(K.MAXQ); K.dev = new Int32Array(2);
    K.init = (nx, ny, nz, ox, oy, oz, h, kind, cy, cz, R) => { if (nx * ny * nz > K.MAXV) return -1; Object.assign(K, { nx, ny, nz, ox, oy, oz, h }); K.occ = new Uint8Array(nx * ny * nz); K.cut = new Int8Array(nx * ny * nz).fill(-1); K.mocc = new Uint8Array(nx * ny * nz); let n = 0;
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let v = 1; if (kind === 1) { const y = oy + (j + .5) * h - cy, z = oz + (k + .5) * h - cz; v = y * y + z * z <= R * R ? 1 : 0; } K.occ[(k * ny + j) * nx + i] = v; n += v; } return n; };
    const inside = (t, d2, r, L, type, cr) => { if (t < 0 || t > L) return false; if (type === 1) { if (t < r) { const dz = r - t; return d2 + dz * dz <= r * r; } return d2 <= r * r; }
      if (type === 2 && cr > 0 && t < cr) { const dz = cr - t; return Math.sqrt(d2) <= r - cr + Math.sqrt(Math.max(0, cr * cr - dz * dz)); }
      if (type === 3) { const rr = Math.min(r, t * cr); return d2 <= rr * rr; } return d2 <= r * r; };
    const box = (px, py, pz, ex, ey, ez, r) => { const { nx, ny, nz, ox, oy, oz, h } = K; return [Math.max(0, Math.floor((Math.min(px, ex) - r - ox) / h)), Math.min(nx - 1, Math.floor((Math.max(px, ex) + r - ox) / h) + 1), Math.max(0, Math.floor((Math.min(py, ey) - r - oy) / h)), Math.min(ny - 1, Math.floor((Math.max(py, ey) + r - oy) / h) + 1), Math.max(0, Math.floor((Math.min(pz, ez) - r - oz) / h)), Math.min(nz - 1, Math.floor((Math.max(pz, ez) + r - oz) / h) + 1)]; };
    K.stamp = (px, py, pz, ax, ay, az, r, L, type, cr, op) => { const [i0, i1, j0, j1, k0, k1] = box(px, py, pz, px + ax * L, py + ay * L, pz + az * L, r), { nx, ny, ox, oy, oz, h, occ, cut } = K; let n = 0;
      for (let k = k0; k <= k1; k++) { const vz = oz + (k + .5) * h - pz; for (let j = j0; j <= j1; j++) { const vy = oy + (j + .5) * h - py, row = (k * ny + j) * nx; for (let i = i0; i <= i1; i++) { const id = row + i; if (!occ[id]) continue; const vx = ox + (i + .5) * h - px, t = vx * ax + vy * ay + vz * az, d2 = vx * vx + vy * vy + vz * vz - t * t; if (inside(t, d2, r, L, type, cr)) { occ[id] = 0; cut[id] = op; n++; } } } } return n; };
    K.probe = (px, py, pz, ax, ay, az, t0, t1, rad) => { const [i0, i1, j0, j1, k0, k1] = box(px + ax * t0, py + ay * t0, pz + az * t0, px + ax * t1, py + ay * t1, pz + az * t1, rad), { nx, ny, ox, oy, oz, h, occ } = K; let n = 0;
      for (let k = k0; k <= k1; k++) { const vz = oz + (k + .5) * h - pz; for (let j = j0; j <= j1; j++) { const vy = oy + (j + .5) * h - py, row = (k * ny + j) * nx; for (let i = i0; i <= i1; i++) { const id = row + i; if (!occ[id]) continue; const vx = ox + (i + .5) * h - px, t = vx * ax + vy * ay + vz * az; if (t < t0 || t > t1) continue; if (vx * vx + vy * vy + vz * vz - t * t <= rad * rad) n++; } } } return n; };
    K.mesh = () => { const { nx, ny, nz, ox, oy, oz, h, occ, cut, qpos, qcol, qvid, qnid, MAXQ } = K; let nq = 0, cv = 0, cn = -1;
      const quad = (c, dir, ...p) => { if (nq >= MAXQ) return; qpos.set(p, nq * 12); qcol[nq * 4] = c < 0 ? 255 : c; qcol[nq * 4 + 1] = dir; qvid[nq] = cv; qnid[nq] = cn; nq++; };
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const id = (k * ny + j) * nx + i; if (!occ[id]) continue; const x0 = ox + i * h, x1 = x0 + h, y0 = oy + j * h, y1 = y0 + h, z0 = oz + k * h, z1 = z0 + h;
        const nb = (edge, nid) => { cn = edge ? -1 : nid; return edge ? -2 : occ[nid] ? -3 : cut[nid]; }; cv = id; let c;
        if ((c = nb(k === nz - 1, id + nx * ny)) !== -3) quad(c, 0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
        if ((c = nb(k === 0, id - nx * ny)) !== -3) quad(c, 1, x0, y0, z0, x0, y1, z0, x1, y1, z0, x1, y0, z0);
        if ((c = nb(i === nx - 1, id + 1)) !== -3) quad(c, 2, x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1);
        if ((c = nb(i === 0, id - 1)) !== -3) quad(c, 3, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0);
        if ((c = nb(j === ny - 1, id + nx)) !== -3) quad(c, 4, x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0);
        if ((c = nb(j === 0, id - nx)) !== -3) quad(c, 5, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1); }
      return nq; };
    K.snets = () => { const { nx, ny, nz, ox, oy, oz, h, occ, cut } = K, NC = (nx + 1) * (ny + 1) * (nz + 1); if (NC > 4600000) return -1;
      const V = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) ? 0 : occ[(k * ny + j) * nx + i], cidx = (i, j, k) => ((k + 1) * (ny + 1) + (j + 1)) * (nx + 1) + (i + 1);
      const cv = K.cvert && K.cvert.length >= NC ? K.cvert : (K.cvert = new Int32Array(NC)); const pos = [], edge = [], sq = [], info = [];
      const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Array(8);
      for (let k = -1; k < nz; k++) for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) { let sm = 0; for (let q = 0; q < 8; q++) { c[q] = V(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1)); sm += c[q]; } const id = cidx(i, j, k); if (sm === 0 || sm === 8) { cv[id] = -1; continue; }
        let ax = 0, ay = 0, az = 0, n = 0; for (const [a, b] of E) if (c[a] !== c[b]) { ax += ((a & 1) + (b & 1)) * .5; ay += (((a >> 1) & 1) + ((b >> 1) & 1)) * .5; az += (((a >> 2) & 1) + ((b >> 2) & 1)) * .5; n++; }
        cv[id] = pos.length / 3; pos.push(ox + (i + .5 + ax / n) * h, oy + (j + .5 + ay / n) * h, oz + (k + .5 + az / n) * h); edge.push(i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1 ? 1 : 0); }
      for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = V(i, j, k); for (let ax = 0; ax < 3; ax++) { const i2 = i - (ax === 0), j2 = j - (ax === 1), k2 = k - (ax === 2), b = V(i2, j2, k2); if (a === b) continue;
        const Q = ax === 0 ? [cidx(i - 1, j - 1, k - 1), cidx(i - 1, j, k - 1), cidx(i - 1, j, k), cidx(i - 1, j - 1, k)] : ax === 1 ? [cidx(i - 1, j - 1, k - 1), cidx(i - 1, j - 1, k), cidx(i, j - 1, k), cidx(i, j - 1, k - 1)] : [cidx(i - 1, j - 1, k - 1), cidx(i, j - 1, k - 1), cidx(i, j, k - 1), cidx(i - 1, j, k - 1)];
        const v = Q.map(q => cv[q]); if (v.some(x => x < 0)) continue; sq.push(...v); const ida = i < nx && j < ny && k < nz ? (k * ny + j) * nx + i : -1, idb = i2 >= 0 && j2 >= 0 && k2 >= 0 ? (k2 * ny + j2) * nx + i2 : -1, sol = a ? ida : idb, emp = a ? idb : ida; info.push(emp >= 0 ? cut[emp] : -1, sol, emp); } }
      K.svposA = new Float32Array(pos); K.svedgeA = new Uint8Array(edge); K.sqA = new Int32Array(sq); K.sqinfoA = new Int32Array(info); K.nsv = edge.length; return sq.length / 4; };
    K.surf = () => ({ pos: K.svposA, edge: K.svedgeA, q: K.sqA, info: K.sqinfoA, nv: K.nsv });
    K.count = () => { let n = 0; for (let i = 0; i < K.occ.length; i++) n += K.occ[i]; return n; };
    K.deviation = () => { let a = 0, b = 0; const { occ, mocc, cut } = K; for (let i = 0; i < occ.length; i++) { if (occ[i] && !mocc[i]) a++; else if (!occ[i] && mocc[i] && cut[i] >= 0) b++; } K.dev[0] = a; K.dev[1] = b; };
    return K;
  },
  wasmKernel() {
    const e = this.wasm; if (!e) return null; const mem = () => e.memory.buffer;
    const K = { wasm: true, MAXQ: e.maxq(), MAXV: e.maxv() };
    K.init = (...a) => { const n = e.init(...a); K.nx = a[0]; K.ny = a[1]; K.nz = a[2]; K.ox = a[3]; K.oy = a[4]; K.oz = a[5]; K.h = a[6]; return n; };
    K.stamp = e.stamp; K.probe = e.probe; K.count = e.count;
    K.mesh = () => e.mesh();
    Object.defineProperty(K, 'qpos', { get: () => new Float32Array(mem(), e.qpos_ptr(), K.MAXQ * 12) });
    Object.defineProperty(K, 'qcol', { get: () => new Uint8Array(mem(), e.qcol_ptr(), K.MAXQ * 4) });
    Object.defineProperty(K, 'occ', { get: () => new Uint8Array(mem(), e.occ_ptr(), K.nx * K.ny * K.nz) });
    Object.defineProperty(K, 'cut', { get: () => new Int8Array(mem(), e.cut_ptr(), K.nx * K.ny * K.nz) });
    Object.defineProperty(K, 'mocc', { get: () => new Uint8Array(mem(), e.mocc_ptr(), K.nx * K.ny * K.nz) });
    Object.defineProperty(K, 'qvid', { get: () => new Int32Array(mem(), e.qvid_ptr(), K.MAXQ) });
    Object.defineProperty(K, 'qnid', { get: () => new Int32Array(mem(), e.qnid_ptr(), K.MAXQ) });
    Object.defineProperty(K, 'dev', { get: () => new Int32Array(mem(), e.dev_ptr(), 2) });
    K.deviation = () => e.deviation();
    K.snets = () => (K._nq = e.snets());
    K.surf = () => { const nv = e.sv_count(), m = mem(); return { nv, pos: new Float32Array(m, e.svpos_ptr(), nv * 3), edge: new Uint8Array(m, e.svedge_ptr(), nv), q: new Int32Array(m, e.sq_ptr(), K._nq * 4), info: new Int32Array(m, e.sqinfo_ptr(), K._nq * 3) }; };
    return K;
  },
  // ---------- stock model for a setup ----------
  want(setup, list) { if (typeof CFG !== 'undefined' && CFG.voxSim === false) return list.some(m => m.ma); return true; },
  create(setup, budget = 1.2e6) {
    const K = this.wasmKernel() || this.jsKernel(), S = CAMX.stock(setup), r4 = setup.ops.find(o => o.on && OPK[o.kind]?.g === '4x');
    let x0 = S.x0, x1 = S.x1, y0 = S.y0, y1 = S.y1, z0 = S.z0, z1 = S.z1, kind = 0, cy = 0, cz = 0, R = 0;
    if (r4) { const c = MAXP.center(setup); R = (+r4.cylD || 50) / 2; cy = c.y; cz = c.z; y0 = cy - R; y1 = cy + R; z0 = cz - R; z1 = cz + R; kind = 1; }
    const V = (x1 - x0) * (y1 - y0) * (z1 - z0); let h = Math.max(0.1, Math.cbrt(V / budget));
    let nx, ny, nz; for (let it = 0; it < 8; it++) { nx = Math.max(2, Math.ceil((x1 - x0) / h)); ny = Math.max(2, Math.ceil((y1 - y0) / h)); nz = Math.max(2, Math.ceil((z1 - z0) / h)); if (nx * ny * nz <= Math.min(budget * 1.05, K.MAXV)) break; h *= 1.08; }
    const v = { K, h, kind, cy, cz, R, box: { x0, y0, z0, x1: x0 + nx * h, y1: y0 + ny * h, z1: z0 + nz * h }, dims: [nx, ny, nz], args: [nx, ny, nz, x0, y0, z0, h, kind, cy, cz, R, kind ? x1 : x1, y1, z1] };
    v.vol0 = K.init(...v.args); v.dirty = true; v.last = 0; return v;
  },
  reset(v) { v.K.init(...v.args); v.dirty = true; if (!v.K.wasm) v.model = null; },
  toolShape(T) { const r = Math.max(0.05, (+T.d || 1) / 2), L = Math.max(r, Math.min(+T.fl || T.d * 2.5, +T.stick || 1e9));
    if (['ball', 'lollipop'].includes(T.type)) return { r, L, type: 1, cr: 0 };
    if (T.type === 'bull') return { r, L, type: 2, cr: Math.min(r, +T.cr || 0) };
    if (['chamfer', 'spot', 'drill'].includes(T.type)) { const half = (T.type === 'drill' ? (+T.ang || 118) : (+T.ang || 90)) / 2; return { r, L, type: 3, cr: 1 / Math.tan(half * Math.PI / 180) }; }
    return { r, L, type: 0, cr: 0 }; },
  // remove the material swept along a→b; returns collision messages
  seg(sim, a, b, ax) {
    const v = sim.vox, T = sim.T; if (!T || !sim.cuts) return null; const sh = sim.vsh || (sim.vsh = {}); if (sh.id !== T.id) Object.assign(sh, this.toolShape(T), { id: T.id });
    const A = ax || { x: 0, y: 0, z: 1 }, L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / (v.h * .6))), K = v.K, oi = b.oi ?? -1;
    const shR = Math.max(sh.r * .9, (+T.sd || T.d) / 2), hoR = Math.max(shR + 4, ((+T.sd || T.d) * 1.6 + 8) / 2), st = Math.max(sh.L, +T.stick || sh.L * 1.5);
    let msg = null; const up = L > 1e-9 && ((b.x - a.x) * A.x + (b.y - a.y) * A.y + (b.z - a.z) * A.z) / L > .9; // retract along the tool axis is safe
    for (let k = 1; k <= n; k++) { const t = k / n, px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t, pz = a.z + (b.z - a.z) * t;
      if (b.t === 0) { if (!msg && !up && K.probe(px, py, pz, A.x, A.y, A.z, 0, sh.L, sh.r * .95) > 2) msg = LANG === 'en' ? 'rapid move into the stock' : 'chạy nhanh G0 xuyên phôi'; continue; }
      if (K.stamp(px, py, pz, A.x, A.y, A.z, sh.r, sh.L, sh.type, sh.cr, oi) > 0) v.dirty = true;
      if (!msg && (k === n || k % 4 === 0)) { if (st > sh.L + .5 && K.probe(px, py, pz, A.x, A.y, A.z, sh.L + .3, st, shR) > 2) msg = LANG === 'en' ? `shank of T${T.num} rubs the stock (flute ${fmt(sh.L / UK(), 3)})` : `thân dao T${T.num} cọ phôi (lưỡi cắt ${fmt(sh.L / UK(), 3)})`;
        else if (K.probe(px, py, pz, A.x, A.y, A.z, st, st + 60, hoR) > 2) msg = LANG === 'en' ? `holder of T${T.num} hits the stock` : `đầu kẹp T${T.num} đụng phôi`; } }
    if (!msg) msg = this.jaws(sim, b, A, st);
    return msg;
  },
  // vise jaws as boxes in the part frame (fixed + moving jaw)
  jaws(sim, p, A, st) {
    const fx = sim.setup.fixture || {}; if (!['vise', 'vise2'].includes(fx.kind) || !sim.S || sim.vox?.kind === 1) return null; const S = sim.S, top = S.z0 + (+fx.grip || 5), jh = +fx.jawH || 40, jw = Math.max(+fx.jawW || 150, S.x1 - S.x0 + 16), cx = (S.x0 + S.x1) / 2, rr = (+sim.T?.d || 0) / 2;
    const boxes = [[cx - jw / 2, S.y0 - 20, top - jh, cx + jw / 2, S.y0, top], [cx - jw / 2, S.y1, top - jh, cx + jw / 2, S.y1 + 20, top]];
    for (let t = 0; t <= st + 60; t += 2) { const x = p.x + A.x * t, y = p.y + A.y * t, z = p.z + A.z * t, r = t <= st ? rr : rr + 6;
      for (const B of boxes) if (x > B[0] - r && x < B[3] + r && y > B[1] - r && y < B[4] + r && z > B[2] - r && z < B[5]) return LANG === 'en' ? 'tool/holder hits the vise jaw' : 'dao / đầu kẹp đụng hàm êtô'; }
    return null;
  },
  // model occupancy on the voxel grid (ray parity along Z per column) — for deviation colours
  modelFill(v) {
    const t = typeof FEAT3D !== 'undefined' ? FEAT3D.tris() : []; if (!t.length) return false; const K = v.K, [nx, ny, nz] = v.dims, h = v.h, b = v.box, cols = new Array(nx * ny);
    for (let k = 0; k < t.length; k += 9) { const ax = t[k], ay = t[k + 1], az = t[k + 2], bx = t[k + 3], by = t[k + 4], bz = t[k + 5], cx = t[k + 6], cy = t[k + 7], cz = t[k + 8], den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-12) continue;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - b.x0) / h - .5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - b.x0) / h - .5)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - b.y0) / h - .5)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - b.y0) / h - .5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = b.x0 + (i + .5) * h + 1e-7, y = b.y0 + (j + .5) * h + 1.3e-7, l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue; (cols[j * nx + i] ||= []).push(l1 * az + l2 * bz + l3 * cz); } }
    const M = K.mocc; M.fill(0); let n = 0;
    for (let c = 0; c < cols.length; c++) { const z = cols[c]; if (!z || z.length < 2) continue; z.sort((a, b) => a - b); const i = c % nx, j = (c / nx) | 0;
      for (let q = 0; q + 1 < z.length; q += 2) { const k0 = Math.max(0, Math.ceil((z[q] - b.z0) / h - .5)), k1 = Math.min(nz - 1, Math.floor((z[q + 1] - b.z0) / h - .5)); for (let k = k0; k <= k1; k++) { M[(k * ny + j) * nx + i] = 1; n++; } } }
    v.model = n > 0; return v.model; },
  devStats(v) { v.K.deviation(); const d = v.K.dev, h3 = v.h ** 3; return { left: d[0] * h3, gouge: d[1] * h3 }; },
  // ---------- smooth surface (surface nets + Taubin smoothing) ----------
  geom(v) { const K = v.K, nq = K.snets(); if (!(nq > 0)) return null; const S = K.surf(), nv = S.nv, pos = new Float32Array(S.pos.subarray(0, nv * 3)), q = S.q, edge = S.edge;
    const nbr = new Array(nv); const link = (a, c) => { (nbr[a] ||= []).push(c); }; for (let f = 0; f < nq; f++) for (let k = 0; k < 4; k++) { const a = q[f * 4 + k], c = q[f * 4 + (k + 1) % 4]; link(a, c); link(c, a); }
    const tmp = new Float32Array(nv * 3), pass = lam => { for (let i = 0; i < nv; i++) { const N = nbr[i]; if (!N || edge[i]) { tmp[i * 3] = pos[i * 3]; tmp[i * 3 + 1] = pos[i * 3 + 1]; tmp[i * 3 + 2] = pos[i * 3 + 2]; continue; } let x = 0, y = 0, z = 0; for (const n of N) { x += pos[n * 3]; y += pos[n * 3 + 1]; z += pos[n * 3 + 2]; } const m = N.length; tmp[i * 3] = pos[i * 3] + lam * (x / m - pos[i * 3]); tmp[i * 3 + 1] = pos[i * 3 + 1] + lam * (y / m - pos[i * 3 + 1]); tmp[i * 3 + 2] = pos[i * 3 + 2] + lam * (z / m - pos[i * 3 + 2]); } pos.set(tmp); };
    const raw = new Float32Array(pos); if (K.wasm) { pass(.3); pass(-.31); } else for (let it = 0; it < 3; it++) { pass(.55); pass(-.58); }
    return { nq, nv, pos, raw, q: new Int32Array(q.subarray ? q.subarray(0, nq * 4) : q), info: new Int32Array(S.info.subarray ? S.info.subarray(0, nq * 3) : S.info) }; },
  smooth(sim) {
    const v = sim.vox, K = v.K, G = this.geom(v); if (!G) return false; const nq = G.nq, nv = G.nv, T = THREE, h = v.h, [nx, ny] = v.dims, b = v.box;
    const pos = G.pos, q = G.q, info = G.info;
    const vc = (id, ax) => ax === 0 ? b.x0 + ((id % nx) + .5) * h : ax === 1 ? b.y0 + (((id / nx) | 0) % ny + .5) * h : b.z0 + (((id / (nx * ny)) | 0) + .5) * h;
    const idx = new Uint32Array(nq * 6), col = new Float32Array(nv * 3), base = sim.c0 || new T.Color(0xd3dbe2), cols = sim.cols || CAMV.OPCOL.map(c => new T.Color(c));
    const dev = CAMV._dev && v.model, mo = dev && K.mocc, oc = dev && K.occ, cG = new T.Color(0x3ddc97), cB = new T.Color(0x2f6bff), cR = new T.Color(0xff3b4a), setC = (i, c) => { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; };
    for (let i = 0; i < nv; i++) setC(i, base);
    for (let f = 0; f < nq; f++) { const a = q[f * 4], c1 = q[f * 4 + 1], c2 = q[f * 4 + 2], c3 = q[f * 4 + 3], op = info[f * 3], sol = info[f * 3 + 1], emp = info[f * 3 + 2];
      // orient: normal must point from the solid voxel to the empty side
      const ux = pos[c1 * 3] - pos[a * 3], uy = pos[c1 * 3 + 1] - pos[a * 3 + 1], uz = pos[c1 * 3 + 2] - pos[a * 3 + 2], wx = pos[c2 * 3] - pos[a * 3], wy = pos[c2 * 3 + 1] - pos[a * 3 + 1], wz = pos[c2 * 3 + 2] - pos[a * 3 + 2], nx_ = uy * wz - uz * wy, ny_ = uz * wx - ux * wz, nz_ = ux * wy - uy * wx;
      let dx = 0, dy = 0, dz = 0; if (sol >= 0 && emp >= 0) { dx = vc(emp, 0) - vc(sol, 0); dy = vc(emp, 1) - vc(sol, 1); dz = vc(emp, 2) - vc(sol, 2); } else if (sol >= 0) { const cx = (pos[a * 3] + pos[c2 * 3]) / 2, cy = (pos[a * 3 + 1] + pos[c2 * 3 + 1]) / 2, cz = (pos[a * 3 + 2] + pos[c2 * 3 + 2]) / 2; dx = cx - vc(sol, 0); dy = cy - vc(sol, 1); dz = cz - vc(sol, 2); }
      const flip = nx_ * dx + ny_ * dy + nz_ * dz < 0, o = f * 6; if (!flip) { idx.set([a, c1, c2, a, c2, c3], o); } else { idx.set([a, c2, c1, a, c3, c2], o); }
      let c = null; if (dev) c = sol >= 0 && !mo[sol] ? cB : (emp >= 0 && mo[emp] && !oc[emp] ? cR : cG); else if (op >= 0) c = cols[op % cols.length];
      if (c) { setC(a, c); setC(c1, c); setC(c2, c); setC(c3, c); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals();
    if (!sim.voxMesh || !sim.voxMesh.userData.smooth) { if (sim.voxMesh) sim.stockObj.remove(sim.voxMesh); sim.voxMesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .45, side: T.DoubleSide })); sim.voxMesh.userData.smooth = true; sim.stockObj.add(sim.voxMesh); }
    else { sim.voxMesh.geometry.dispose(); sim.voxMesh.geometry = g; }
    v.dirty = false; v.last = performance.now(); v.nq = nq; return true;
  },
  // ---------- THREE mesh (blocky fallback) ----------
  mesh(sim) {
    if (typeof CFG === 'undefined' || CFG.voxBlock !== true) { try { if (this.smooth(sim)) return; } catch (e) { console.warn('smooth', e); } }
    const v = sim.vox, K = v.K, nq = K.mesh(), qp = K.qpos, qc = K.qcol, T = THREE;
    const pos = new Float32Array(nq * 12); pos.set(qp.subarray(0, nq * 12)); const col = new Float32Array(nq * 12), idx = new Uint32Array(nq * 6);
    const base = sim.c0 || new T.Color(0xd3dbe2), cols = sim.cols || CAMV.OPCOL.map(c => new T.Color(c)), shade = [1, .55, .82, .72, .9, .66];
    const dev = CAMV._dev && v.model, qv = dev && K.qvid, qn = dev && K.qnid, mo = dev && K.mocc, oc = dev && K.occ, cG = new T.Color(0x3ddc97), cB = new T.Color(0x2f6bff), cR = new T.Color(0xff3b4a);
    for (let q = 0; q < nq; q++) { const c = dev ? (!mo[qv[q]] ? cB : (qn[q] >= 0 && mo[qn[q]] && !oc[qn[q]] ? cR : cG)) : qc[q * 4] === 255 ? base : cols[qc[q * 4] % cols.length], s = shade[qc[q * 4 + 1]] || 1; for (let k = 0; k < 4; k++) { col[q * 12 + k * 3] = c.r * s; col[q * 12 + k * 3 + 1] = c.g * s; col[q * 12 + k * 3 + 2] = c.b * s; }
      const o = q * 4, w = q * 6; idx[w] = o; idx[w + 1] = o + 1; idx[w + 2] = o + 2; idx[w + 3] = o; idx[w + 4] = o + 2; idx[w + 5] = o + 3; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(idx, 1));
    if (!sim.voxMesh) { sim.voxMesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); sim.stockObj.add(sim.voxMesh); }
    else { sim.voxMesh.geometry.dispose(); sim.voxMesh.geometry = g; }
    v.dirty = false; v.last = performance.now(); v.nq = nq;
  }
};
VOX.init();
// ---------- hook into the simulator ----------
{
  const is0 = CAMV.initStock.bind(CAMV), us0 = CAMV.updStock.bind(CAMV), ss0 = CAMV.stampSeg.bind(CAMV), rs0 = CAMV.resetStock.bind(CAMV);
  CAMV.initStock = function (sim) {
    if (!VOX.want(sim.setup, sim.list)) return is0(sim);
    sim.vox = VOX.create(sim.setup, typeof SIMQ !== 'undefined' ? SIMQ.budget() : innerWidth > 900 ? 3.2e6 : 2.2e6); sim.vcoll = []; sim.c0 = new THREE.Color(0xd3dbe2); sim.cols = this.OPCOL.map(c => new THREE.Color(c).lerp(new THREE.Color(0xd3dbe2), .35));
    sim.stockObj = new THREE.Group(); VOX.mesh(sim);
    toast((LANG === 'en' ? 'Voxel stock simulation · ' : 'Mô phỏng khối voxel · ') + `${sim.vox.dims.join('×')} · ${fmt(sim.vox.h / UK(), 3)} ${UK() > 1 ? 'in' : 'mm'}${sim.vox.K.wasm ? ' · WASM' : ''}`, 'info', 3000);
  };
  CAMV.updStock = function (sim, force) { if (!sim.vox) return us0(sim, force); if (sim.vox.dirty && (force || performance.now() - sim.vox.last > Math.max(250, (sim.vox.buildMs || 0) * 3))) { const t0 = performance.now(); VOX.mesh(sim); sim.vox.buildMs = performance.now() - t0; } };
  CAMV.stampSeg = function (sim, a, b) {
    if (!sim.vox) return ss0(sim, a, b);
    const tgt = sim.list[Math.min(sim.i, sim.list.length - 1)], ax = b.ax || tgt?.ax || null, msg = VOX.seg(sim, a, b, ax);
    if (msg && sim.vcollAt !== sim.i) { sim.vcollAt = sim.i; sim.vcoll.push({ i: sim.i, msg }); if (sim.playing && (typeof CFG === 'undefined' || CFG.stopColl !== false)) { sim.playing = false; UI.simBar(true); toast('⛔ ' + (LANG === 'en' ? 'Collision — simulation paused: ' : 'Va chạm — dừng mô phỏng: ') + msg, 'err', 6000); } }
  };
  const td0 = CAMV.toggleDev.bind(CAMV);
  CAMV.toggleDev = function () { const s = this.sim; if (!s?.vox) return td0();
    this._dev = !this._dev; if (this._dev && s.vox.model == null && !VOX.modelFill(s.vox)) { this._dev = false; return toast(LANG === 'en' ? 'Needs a 3D model (STEP/STL or 3D workspace) to compare' : 'Cần mô hình 3D (STEP/STL hoặc dựng 3D) để so sánh', 'err', 4000); }
    VOX.mesh(s); M3.dirty = true; if (this._dev) { const d = VOX.devStats(s.vox), u3 = UK() > 1 ? 16387.064 : 1, un = UK() > 1 ? 'in³' : 'mm³'; toast((LANG === 'en' ? `Deviation · blue = material left ${fmt(d.left / u3, 3)} ${un} · red = gouge ${fmt(d.gouge / u3, 3)} ${un} · green = on the model (± ${fmt(s.vox.h / UK(), 3)})` : `Sai lệch · xanh dương = còn dư ${fmt(d.left / u3, 3)} ${un} · đỏ = khoét lố ${fmt(d.gouge / u3, 3)} ${un} · xanh lá = đúng mô hình (± ${fmt(s.vox.h / UK(), 3)})`), d.gouge > 0 ? 'err' : 'ok', 7000); } };
  CAMV.resetStock = function (s) { if (s.vox) { VOX.reset(s.vox); s.vcoll = []; s.vcollAt = -1; return; } return rs0(s); };
  // axis readout (A / B / C) in the NC line box
  const sp0 = UI.simProgress.bind(UI);
  UI.simProgress = function (s) { sp0(s); const m = s.list[Math.min(s.i, s.list.length - 1)], el = $('#simT'); if (!el || !m?.q) return; const q = m.q, w = ['A', 'B', 'C'].filter(k => q[k] != null).map(k => `${k}${fmt(q[k], 1)}°`).join(' '); if (w) el.textContent += ' · ' + w; };
}
// ---------- rotary / travel limit checks (before posting) ----------
{
  const rc0 = runChecks;
  window.runChecks = runChecks = function (setup) {
    const out = rc0(setup); if (setup.kind === 'turn') return out; const M = MACHINES[setup.machine] || {};
    setup.ops.filter(o => o.on).forEach(op => { const r = CAM.paths.get(op.id); if (!r || r.err || !r.mx) return; let bmin = 1e9, bmax = -1e9, span = { X: [1e9, -1e9], Y: [1e9, -1e9], Z: [1e9, -1e9] };
      r.moves.forEach(m => { const q = m.q; if (!q) return; if (q.B != null) { bmin = Math.min(bmin, q.B); bmax = Math.max(bmax, q.B); } ['X', 'Y', 'Z'].forEach(k => { span[k][0] = Math.min(span[k][0], q[k]); span[k][1] = Math.max(span[k][1], q[k]); }); });
      if (M.b && bmax > -1e9 && (bmin < M.b[0] - 1e-6 || bmax > M.b[1] + 1e-6)) out.push({ lv: 'err', op: op.name, msg: LANG === 'en' ? `B ${fmt(bmin, 1)}…${fmt(bmax, 1)}° outside the machine range ${M.b[0]}…${M.b[1]}°` : `B ${fmt(bmin, 1)}…${fmt(bmax, 1)}° vượt giới hạn máy ${M.b[0]}…${M.b[1]}°` });
      if (bmax > -1e9 && !M.b) out.push({ lv: 'err', op: op.name, msg: LANG === 'en' ? 'this machine has no B axis' : 'máy này không có trục B' });
      [['X', M.x], ['Y', M.y], ['Z', M.z]].forEach(([k, lim]) => { if (lim && span[k][1] - span[k][0] > lim) out.push({ lv: 'err', op: op.name, msg: LANG === 'en' ? `${k} travel ${fmt(span[k][1] - span[k][0], 0)} mm exceeds the machine ${lim} mm` : `Hành trình ${k} ${fmt(span[k][1] - span[k][0], 0)} mm vượt máy ${lim} mm` }); });
    });
    return out;
  };
}
// ---------- rest stock between operations: moves that cut only air run at an air feed ----------
const REST = {
  KINDS: ['face', 'contour', 'pocket', 'adaptive', 'offset2d', 'rest', 'slot', 'troch', 'circular', 'bore', 'pocket3d', 'finish3d'],
  cache: new Map(),
  // voxel stock after all operations before `op` in the setup
  before(setup, op) {
    const prev = setup.ops.slice(0, setup.ops.indexOf(op)).filter(o => o.on && OPK[o.kind]?.g !== 'turn');
    const key = this.prevKey(setup, op);
    const hit = this.cache.get(op.id); if (hit && hit.key === key) return hit.v;
    const v = VOX.create(setup, 3e5), sim = { vox: v, setup, S: CAMX.stock(setup), cuts: true };
    prev.forEach(o => { const r = CAM.gen(o, setup); if (r.err || !r.T) return; sim.T = r.T; const m = r.moves; for (let i = 1; i < m.length; i++) if (m[i].t !== 0) VOX.seg(sim, m[i - 1], { ...m[i], oi: 0 }, m[i].ax); });
    this.cache.set(op.id, { key, v }); return v;
  },
  hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); },
  prevKey(setup, op) { const prev = setup.ops.slice(0, Math.max(0, setup.ops.indexOf(op))).filter(o => o.on && OPK[o.kind]?.g !== 'turn'); return this.hash(JSON.stringify(setup.stock) + prev.map(o => REST.k0(o, setup)).join('#')); },
  apply(op, setup, r) {
    if (!r || r.err || r._rest || op.airCut !== 'fast' || !setup.ops.includes(op) || setup.ops.indexOf(op) === 0) return r;
    r._rest = true; const v = this.before(setup, op), K = v.K, sh = VOX.toolShape(r.T), M = MACHINES[setup.machine] || {}, fAir = Math.min(M.feed || 5000, Math.max(op.feed * 3, 1500));
    let air = 0, saved = 0, total = 0;
    for (let i = 1; i < r.moves.length; i++) { const a = r.moves[i - 1], b = r.moves[i]; if (b.t !== 1 || !(b.f > 0)) continue; const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); total += L / b.f; if (L < v.h) continue;
      const A = b.ax || { x: 0, y: 0, z: 1 }, n = Math.max(1, Math.ceil(L / v.h)); let hit = false;
      for (let k = 0; k <= n && !hit; k++) { const t = k / n; hit = K.probe(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, A.x, A.y, A.z, 0, sh.L, sh.r + v.h * .5) > 0; }
      if (!hit && fAir > b.f) { saved += L / b.f - L / fAir; r.moves[i] = { ...b, f: fAir, air: true }; air += L; } }
    if (air > 0) { r.stats = pathStats(r.moves); r.notes = (r.notes || []).concat(LANG === 'en' ? [`Rest stock: ${fmt(air / UK(), 0)} ${UK() > 1 ? 'in' : 'mm'} already cut by earlier operations → air feed F${Math.round(fAir / UK())} · saves ${fmt(saved, 1)} min`] : [`Phôi còn lại: ${fmt(air / UK(), 0)} ${UK() > 1 ? 'in' : 'mm'} đã được nguyên công trước cắt → chạy F${Math.round(fAir / UK())} · tiết kiệm ${fmt(saved, 1)} phút`]); }
    return r;
  }
};
{
  const g0 = CAM.gen.bind(CAM), k0 = CAM.key.bind(CAM); REST.k0 = k0;
  CAM.key = function (op, setup) { const k = k0(op, setup); return op.airCut === 'fast' && setup?.ops?.includes(op) ? k + '|rest:' + REST.prevKey(setup, op) : k; };
  CAM.gen = function (op, setup = CAMX.setup()) { const r = g0(op, setup); try { return REST.apply(op, setup, r); } catch (e) { console.warn('REST', e); return r; } };
  OPF.push(F_('passes', 'airCut', 'Phôi còn lại (bỏ cắt gió)', 'sel', REST.KINDS, { opts: { fast: 'Chạy nhanh chỗ nguyên công trước đã cắt', off: 'Không' } }));
  const _n = window.newOp; window.newOp = function (kind, setup, tools) { const o = _n(kind, setup, tools); if (REST.KINDS.includes(kind)) o.airCut = o.airCut || 'fast'; return o; };
  if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Phôi còn lại (bỏ cắt gió)': 'Rest stock (skip air cutting)', 'Chạy nhanh chỗ nguyên công trước đã cắt': 'Fast where earlier operations already cut', 'Không': 'Off' });
}
