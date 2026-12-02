// EasyCAM — 3D pack: standard holes (counterbore / countersink / tapped, ISO screw sizes), shell, linear / circular pattern, mirror,
// draft angle, sweep, loft, section view, measure (distance / angle / thinnest wall), edit a feature's sketch, rollback bar,
// project face edges into a sketch.
'use strict';
const SCREWS = { M3: { clr: 3.4, cb: 6.5, cbh: 3.3, cs: 6.72, tap: 2.5, p: .5 }, M4: { clr: 4.5, cb: 8, cbh: 4.4, cs: 8.96, tap: 3.3, p: .7 }, M5: { clr: 5.5, cb: 10, cbh: 5.4, cs: 11.2, tap: 4.2, p: .8 }, M6: { clr: 6.6, cb: 11, cbh: 6.4, cs: 13.44, tap: 5, p: 1 },
  M8: { clr: 9, cb: 15, cbh: 8.6, cs: 17.92, tap: 6.8, p: 1.25 }, M10: { clr: 11, cb: 18, cbh: 10.8, cs: 22.4, tap: 8.5, p: 1.5 }, M12: { clr: 13.5, cb: 20, cbh: 13, cs: 26.88, tap: 10.2, p: 1.75 }, M16: { clr: 17.5, cb: 26, cbh: 17.5, cs: 33.6, tap: 14, p: 2 },
  '#10-24': { clr: 5.1, cb: 8.7, cbh: 4.9, cs: 9.9, tap: 3.8, p: 25.4 / 24 }, '1/4-20': { clr: 6.8, cb: 11.1, cbh: 6.6, cs: 12.8, tap: 5.1, p: 1.27 }, '5/16-18': { clr: 8.4, cb: 13.5, cbh: 8.2, cs: 16, tap: 6.6, p: 25.4 / 18 }, '3/8-16': { clr: 10, cb: 15.9, cbh: 9.8, cs: 19.1, tap: 8, p: 25.4 / 16 }, '1/2-13': { clr: 13.5, cb: 20.6, cbh: 13, cs: 25.4, tap: 10.8, p: 25.4 / 13 } };
const CAD3 = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  TYPES: ['hole', 'shell', 'pattern', 'mirror3', 'sweep', 'loft', 'turnpart', 'rot4part'],
  // ---------- pure geometry (Float32Array triangle soups) ----------
  basis(sk) { const pl = { XY: [[1, 0, 0], [0, 1, 0]], XZ: [[1, 0, 0], [0, 0, 1]], YZ: [[0, 1, 0], [0, 0, 1]] }[sk.plane]; const u = pl ? pl[0] : sk.u, v = pl ? pl[1] : sk.v, n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return { o: [sk.o?.x || 0, sk.o?.y || 0, sk.o?.z || 0], u, v, n: n.map(x => x / l) }; },
  toWorld(B, x, y, z) { return [B.o[0] + x * B.u[0] + y * B.v[0] + z * B.n[0], B.o[1] + x * B.u[1] + y * B.v[1] + z * B.n[1], B.o[2] + x * B.u[2] + y * B.v[2] + z * B.n[2]]; },
  toLocal(B, w) { const d = [w[0] - B.o[0], w[1] - B.o[1], w[2] - B.o[2]], dt = a => d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; return [dt(B.u), dt(B.v), dt(B.n)]; },
  revolve(prof, cx, cy, segs = 40) { // prof: [[r,z]...] open from axis to axis; returns triangles around local Z at (cx,cy)
    let a = 0; for (let i = 0; i < prof.length; i++) { const p = prof[i], q = prof[(i + 1) % prof.length]; a += p[0] * q[1] - q[0] * p[1]; } if (a < 0) prof = prof.slice().reverse();
    const o = []; const P = (r, t, z) => [cx + r * Math.cos(t), cy + r * Math.sin(t), z];
    for (let i = 0; i < prof.length - 1; i++) { const [r0, z0] = prof[i], [r1, z1] = prof[i + 1]; for (let j = 0; j < segs; j++) { const t0 = j / segs * TAU, t1 = (j + 1) / segs * TAU, A = P(r0, t0, z0), B = P(r0, t1, z0), C = P(r1, t1, z1), D = P(r1, t0, z1); if (r0 > 1e-9) o.push(...A, ...B, ...C); if (r1 > 1e-9) o.push(...A, ...C, ...D); } }
    return o; },
  holeProfile(f) { const R = f.d / 2, thru = !!f.thru, dep = +f.depth || 5, tip = thru ? 0 : R / Math.tan(59 * DEG), top = 0.2, end = thru ? -dep - 0.5 : -dep;
    if (f.kind === 'cbore') { const Rc = Math.max(R + .1, f.cbD / 2), h = Math.min(+f.cbH || 0, dep - .1); return [[0, top], [Rc, top], [Rc, -h], [R, -h], [R, end], [0, end - tip]]; }
    if (f.kind === 'csink') { const Rs = Math.max(R + .1, f.csD / 2), hs = (Rs - R) / Math.tan((+f.csA || 90) / 2 * DEG); return [[0, top], [Rs + top * Math.tan((+f.csA || 90) / 2 * DEG), top], [R, -hs], [R, end], [0, end - tip]]; }
    return [[0, top], [R, top], [R, end], [0, end - tip]]; },
  holeTris(f) { const B = this.basis(f.sketch), prof = this.holeProfile(f), out = [];
    (f.pts || []).forEach(p => { const t = this.revolve(prof, p.x, p.y, 40); for (let i = 0; i < t.length; i += 3) out.push(...this.toWorld(B, t[i], t[i + 1], t[i + 2])); }); return new Float32Array(out); },
  resample(pts, N) { const L = [0]; for (let i = 1; i <= pts.length; i++) L.push(L[i - 1] + V.dist(pts[i - 1], pts[i % pts.length])); const T = L[pts.length], o = []; let k = 0;
    for (let i = 0; i < N; i++) { const s = i / N * T; while (L[k + 1] < s) k++; const a = pts[k], b = pts[(k + 1) % pts.length], t = (s - L[k]) / ((L[k + 1] - L[k]) || 1); o.push(V.lerp(a, b, t)); } return o; },
  loftTris(A0, B0, h, N = 128) {
    const ccw = p => polyArea(p) < 0 ? p.slice().reverse() : p, A = this.resample(ccw(A0), N), B1 = this.resample(ccw(B0), N), cen = p => V.mul(p.reduce((s, q) => V.add(s, q), { x: 0, y: 0 }), 1 / p.length), ca = cen(A), cb = cen(B1);
    let best = 0, bd = 1e18; for (let k = 0; k < N; k++) { let s = 0; for (let i = 0; i < N; i += 4) s += V.dist(V.sub(A[i], ca), V.sub(B1[(i + k) % N], cb)); if (s < bd) { bd = s; best = k; } }
    const B = A.map((_, i) => B1[(i + best) % N]), o = [], a3 = (p, z) => [p.x, p.y, z];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, a0 = a3(A[i], 0), a1 = a3(A[j], 0), b0 = a3(B[i], h), b1 = a3(B[j], h); o.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0); }
    const cap = (P0, z, up) => { const c = cen(P0); for (let i = 0; i < N; i++) { const j = (i + 1) % N; up ? o.push(c.x, c.y, z, P0[i].x, P0[i].y, z, P0[j].x, P0[j].y, z) : o.push(c.x, c.y, z, P0[j].x, P0[j].y, z, P0[i].x, P0[i].y, z); } };
    if (this.starLike(A, cen(A)) && this.starLike(B, cen(B))) { cap(A, 0, false); cap(B, h, true); }
    else { const tri = (P0, z, up) => { const idx = THREE.ShapeUtils.triangulateShape(P0.map(p => new THREE.Vector2(p.x, p.y)), []); idx.forEach(([a, b, c]) => { const pa = P0[a], pb = P0[b], pc = P0[c], s = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x); const ord = (s > 0) === up ? [pa, pb, pc] : [pa, pc, pb]; ord.forEach(p => o.push(p.x, p.y, z)); }); }; tri(A, 0, false); tri(B, h, true); }
    return new Float32Array(o); },
  starLike(P0, c) { let last = null; for (let i = 0; i < P0.length; i++) { const a = Math.atan2(P0[i].y - c.y, P0[i].x - c.x); if (last != null) { let d = a - last; while (d < -Math.PI) d += TAU; while (d > Math.PI) d -= TAU; if (d < -1e-9) return false; } last = a; } return true; },
  xformTris(src, M, flip) { const o = new Float32Array(src.length); for (let i = 0; i < src.length; i += 3) { const x = src[i], y = src[i + 1], z = src[i + 2]; o[i] = M[0] * x + M[1] * y + M[2] * z + M[3]; o[i + 1] = M[4] * x + M[5] * y + M[6] * z + M[7]; o[i + 2] = M[8] * x + M[9] * y + M[10] * z + M[11]; }
    if (flip) for (let t = 0; t < o.length; t += 9) for (let k = 0; k < 3; k++) { const a = o[t + 3 + k]; o[t + 3 + k] = o[t + 6 + k]; o[t + 6 + k] = a; } return o; },
  patternTris(src, f) { const out = [], n = Math.max(2, Math.round(+f.n || 2));
    for (let i = 1; i < n; i++) { let M; if (f.mode === 'circ') { const tot = +f.ang || 360, st = (Math.abs(tot) >= 359.999 ? tot / n : tot / (n - 1)) * DEG * i, c = Math.cos(st), s = Math.sin(st), cx = +f.cx || 0, cy = +f.cy || 0; M = [c, -s, 0, cx - c * cx + s * cy, s, c, 0, cy - s * cx - c * cy, 0, 0, 1, 0]; } else M = [1, 0, 0, i * (+f.dx || 0), 0, 1, 0, i * (+f.dy || 0), 0, 0, 1, i * (+f.dz || 0)];
      out.push(...this.xformTris(src, M, false)); }
    return new Float32Array(out); },
  mirrorTris(src, f) { const a = +f.at || 0, M = f.plane === 'YZ' ? [-1, 0, 0, 2 * a, 0, 1, 0, 0, 0, 0, 1, 0] : f.plane === 'XZ' ? [1, 0, 0, 0, 0, -1, 0, 2 * a, 0, 0, 1, 0] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 2 * a]; return this.xformTris(src, M, true); },
  draftTris(pos, f) { // shrink the solid with distance from the sketch plane: wall taper of f.draft degrees
    const k = Math.tan((+f.draft || 0) * DEG); if (!k) return pos; const B = this.basis(f.sketch), loops = (f.sketch.loops || []).map(l => l.circle ? arcPts(l.circle.c, l.circle.r, 0, TAU, .02).slice(0, -1) : l.pts), segs = [];
    loops.forEach(L => L.forEach((a, i) => segs.push([a, L[(i + 1) % L.length]])));
    const inMat = p => loops.reduce((c, L) => c + (ptInPoly(p, L) ? 1 : 0), 0) % 2 === 1, cache = new Map();
    for (let i = 0; i < pos.length; i += 3) { const key = `${pos[i].toFixed(4)},${pos[i + 1].toFixed(4)},${pos[i + 2].toFixed(4)}`; let r = cache.get(key);
      if (!r) { const [x, y, z] = this.toLocal(B, [pos[i], pos[i + 1], pos[i + 2]]), off = Math.abs(z) * k; if (off < 1e-9) { cache.set(key, r = null); continue; }
        const p = { x, y }, cand = segs.map(([a, b]) => { const pr = projSeg(p, a, b), t = V.norm(V.sub(b, a)); let n = { x: t.y, y: -t.x }; if (inMat(V.add(pr.p, V.mul(n, 1e-3)))) n = V.mul(n, -1); return { d: V.dist(p, pr.p), n }; }).sort((q, w) => q.d - w.d);
        let bn = cand[0]?.n; const c2 = cand.find((q, j) => j > 0 && q.d - cand[0].d < 1e-5 && Math.abs(V.dot(q.n, bn)) < 0.999); if (bn && c2) { const k2 = 1 + V.dot(bn, c2.n); if (k2 > 1e-3) bn = V.mul(V.add(bn, c2.n), 1 / k2); }
        r = bn ? this.toWorld(B, x - bn.x * off, y - bn.y * off, z) : null; cache.set(key, r); }
      if (r) { pos[i] = r[0]; pos[i + 1] = r[1]; pos[i + 2] = r[2]; } }
    return pos; },
  // ---------- THREE geometry for custom features ----------
  geo(arr) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); return g; },
  srcTris(id) { const s = P.feats.find(x => x.id === id); if (!s) return null; const g = M3.featGeom(s); return g ? new Float32Array(g.attributes.position.array) : null; },
  geom(f) {
    if (f.type === 'hole') return this.geo(this.holeTris(f));
    if (f.type === 'turnpart' || f.type === 'rot4part') { const t = this.revolve(f.prof, 0, 0, 72), o = new Float32Array(t.length), oy = +f.oy || 0, oz = +f.oz || 0; for (let i = 0; i < t.length; i += 3) { o[i] = t[i + 2]; o[i + 1] = t[i + 1] + oy; o[i + 2] = -t[i] + oz; } return this.geo(o); }
    if (f.type === 'pattern') { const s = this.srcTris(f.src); return s ? this.geo(this.patternTris(s, f)) : null; }
    if (f.type === 'mirror3') { const s = this.srcTris(f.src); return s ? this.geo(this.mirrorTris(s, f)) : null; }
    if (f.type === 'loft') return this.geo(this.loftTris(f.a, f.b, +f.h || 10));
    if (f.type === 'shell') { const s = P.feats.find(x => x.id === f.src); if (!s || s.type !== 'extrude') return null; const t = +f.t || 2, d = +s.dist || 10, loops = s.sketch.loops.map(l => l.circle ? arcPts(l.circle.c, l.circle.r, 0, TAU, .02).slice(0, -1) : l.pts);
      const F = makeField(loops, 2), inner = isoLoops(F, t); if (!inner.length) return null; const shapes = M3.shapes({ loops: inner.map(p => ({ pts: p })) }); if (!shapes.length) return null;
      const z0 = s.dir === -1 ? -d : s.dir === 0 ? -d / 2 : 0, z1 = z0 + d, a = s.dir === -1 ? (f.open ? z0 - .1 : z0 + t) : z0 + t, b = s.dir === -1 ? z1 - t : (f.open ? z1 + .1 : z1 - t); if (b - a < .01) return null;
      let g = new THREE.ExtrudeGeometry(shapes, { depth: b - a, bevelEnabled: false, curveSegments: 32 }); if (g.index) g = g.toNonIndexed(); g.translate(0, 0, a); g.applyMatrix4(M3.basis(s.sketch).m); return g; }
    if (f.type === 'sweep') { const shapes = M3.shapes(f.sketch); if (!shapes.length) return null; const pts = f.path.map(p => new THREE.Vector3(p.x, p.y, p.z || 0)); let curve;
      if (pts.length > 8) curve = new THREE.CatmullRomCurve3(pts, !!f.closed, 'centripetal'); else { curve = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) curve.add(new THREE.LineCurve3(pts[i - 1], pts[i])); }
      let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]);
      let g = new THREE.ExtrudeGeometry(shapes[0], { steps: Math.min(600, Math.max(12, Math.round(L / 1.5))), bevelEnabled: false, extrudePath: curve, curveSegments: 32 }); if (g.index) g = g.toNonIndexed(); return g; }
    return null; },
  // ---------- commands ----------
  pendingOr2D() { if (M3.pending) return M3.pending; const { loops } = chainsFrom(P.ents.filter(e => Doc.layer(e.layer).vis && e.type !== 'dim')); return loops.length ? { plane: 'XY', o: { x: 0, y: 0, z: 0 }, loops: loops.map(l => l.circle ? { circle: l.circle } : { pts: l.pts }) } : null; },
  topZ() { const mb = M3.modelBox(); return mb ? mb.z1 : 0; },
  add(f, label) { f.id = uid('f'); f.on = true; editSec(label, ['feats'], () => P.feats.push(f)); M3.selFeat = f.id; M3.pending = null; UI.rightCards(); M3.fit?.(); },
  opOf(id) { const s = P.feats.find(x => x.id === id); return s && (s.type === 'cut' || s.op === 'cut') ? 'cut' : 'add'; },
  selFeatId() { return M3.selFeat || M3.sel?.mesh?.userData.fids?.slice(-1)[0] || P.feats[P.feats.length - 1]?.id; },
  holeDlg() {
    const T = this.tx; let sk = null, pts = [], d0 = null;
    if (M3.pending?.loops.some(l => l.circle)) { sk = clone(M3.pending); pts = sk.loops.filter(l => l.circle).map(l => ({ ...l.circle.c })); d0 = sk.loops.find(l => l.circle).circle.r * 2; sk.loops = []; }
    else if (M3.sel?.kind === 'face') { const n = new THREE.Vector3(...M3.sel.n), up = Math.abs(n.z) > .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), u = new THREE.Vector3().crossVectors(up, n).normalize(), v = new THREE.Vector3().crossVectors(n, u).normalize(), o = n.clone().multiplyScalar(M3.sel.d);
      sk = { plane: 'face', o: { x: o.x, y: o.y, z: o.z }, u: u.toArray(), v: v.toArray(), loops: [] }; const B = this.basis(sk), l = this.toLocal(B, M3.sel.p.toArray()); pts = [{ x: l[0], y: l[1] }]; }
    else { const { loops } = chainsFrom(P.ents.filter(e => Doc.layer(e.layer).vis && e.type === 'circle')); const cs = loops.filter(l => l.circle); if (!cs.length) return toast(T('Chọn một mặt (vị trí lỗ = điểm chạm), phác thảo đường tròn, hoặc vẽ tròn ở 2D', 'Pick a face (hole at the tapped point), sketch circles, or draw circles in 2D'), 'err', 4500);
      sk = { plane: 'XY', o: { x: 0, y: 0, z: this.topZ() }, loops: [] }; pts = cs.map(l => ({ ...l.circle.c })); d0 = cs[0].circle.r * 2; }
    const sizes = { custom: T('Tự nhập Ø', 'Custom Ø') }; Object.keys(SCREWS).forEach(k => sizes[k] = k); const mb = M3.modelBox(), H = mb ? +(mb.z1 - mb.z0).toFixed(2) : 10;
    UI.ask(T(`Lỗ chuẩn · ${pts.length} vị trí`, `Standard hole · ${pts.length} positions`), [{ k: 'kind', l: T('Kiểu', 'Type'), v: 'simple', opts: { simple: T('Lỗ trơn', 'Simple'), cbore: T('Khoét bậc (bu lông lục giác chìm)', 'Counterbore (SHCS)'), csink: T('Khoét côn 90°', 'Countersink 90°'), thread: T('Lỗ ren (taro)', 'Tapped') } },
      { k: 'size', l: T('Cỡ bu lông / ren', 'Screw / thread size'), v: d0 ? 'custom' : 'M6', opts: sizes }, { k: 'd', l: T('Ø lỗ khi tự nhập (mm)', 'Ø when custom (mm)'), v: +(d0 || 6).toFixed(3) },
      { k: 'depth', l: T('Sâu (mm)', 'Depth (mm)'), v: H }, { k: 'thru', l: T('Thông suốt', 'Through'), v: '1', opts: { 1: T('Có', 'Yes'), 0: T('Không (có mũi khoan 118°)', 'No (118° drill point)') } }], v => {
      const S = SCREWS[v.size], kind = v.kind, f = { type: 'hole', op: 'cut', name: '', kind, size: S ? v.size : '', pts, sketch: sk, depth: +v.depth || H, thru: v.thru === '1', dist: +v.depth || H };
      if (kind === 'thread') { f.d = S ? S.tap : +v.d; f.thread = S ? v.size : `Ø${v.d}`; f.pitch = S?.p || 1; } else if (S) { f.d = S.clr; if (kind === 'cbore') { f.cbD = S.cb; f.cbH = S.cbh; } if (kind === 'csink') { f.csD = S.cs; f.csA = 90; } } else { f.d = +v.d; f.cbD = +v.d * 1.7; f.cbH = +v.d; f.csD = +v.d * 2; f.csA = 90; }
      f.name = { simple: T('Lỗ', 'Hole'), cbore: T('Lỗ bậc', 'Cbore'), csink: T('Lỗ côn', 'Csink'), thread: T('Lỗ ren', 'Tapped') }[kind] + ` ${f.thread || f.size || 'Ø' + fmt(f.d, 2)} ×${pts.length}`;
      this.add(f, T('Lỗ chuẩn', 'Standard hole')); });
  },
  shellDlg() { const T = this.tx, id = this.selFeatId(), s = P.feats.find(x => x.id === id && x.type === 'extrude') || [...P.feats].reverse().find(x => x.type === 'extrude'); if (!s) return toast(T('Cần một khối Đùn để làm rỗng', 'Needs an Extrude feature'), 'err');
    UI.ask(T(`Làm rỗng “${s.name}”`, `Shell “${s.name}”`), [{ k: 't', l: T('Bề dày thành (mm)', 'Wall thickness (mm)'), v: 2 }, { k: 'open', l: T('Mở mặt trên', 'Open top face'), v: '1', opts: { 1: T('Có (hộp)', 'Yes (box)'), 0: T('Không (rỗng kín)', 'No (closed)') } }], v => this.add({ type: 'shell', op: 'cut', name: T('Làm rỗng ', 'Shell ') + fmt(+v.t, 2), src: s.id, t: +v.t, open: v.open === '1' ? 1 : 0, dist: +v.t, sketch: { plane: s.sketch.plane, o: s.sketch.o, loops: [] } }, T('Làm rỗng', 'Shell'))); },
  patDlg() { const T = this.tx, id = this.selFeatId(), s = P.feats.find(x => x.id === id); if (!s) return toast(T('Chọn một khối trong cây lịch sử', 'Pick a feature in the history tree'), 'err');
    UI.ask(T(`Lặp mẫu “${s.name}”`, `Pattern “${s.name}”`), [{ k: 'mode', l: T('Kiểu', 'Type'), v: 'lin', opts: { lin: T('Thẳng', 'Linear'), circ: T('Tròn quanh trục Z', 'Circular about Z') } }, { k: 'n', l: T('Số phần tử (kể cả gốc)', 'Count (incl. original)'), v: 4 },
      { k: 'dx', l: 'ΔX (mm)', v: 20 }, { k: 'dy', l: 'ΔY (mm)', v: 0 }, { k: 'cx', l: T('Tâm X (tròn)', 'Centre X (circular)'), v: 0 }, { k: 'cy', l: T('Tâm Y (tròn)', 'Centre Y (circular)'), v: 0 }, { k: 'ang', l: T('Tổng góc (°)', 'Total angle (°)'), v: 360 }], v => this.add({ type: 'pattern', op: this.opOf(s.id), name: T('Lặp ', 'Pattern ') + s.name, src: s.id, mode: v.mode, n: +v.n, dx: +v.dx, dy: +v.dy, dz: 0, cx: +v.cx, cy: +v.cy, ang: +v.ang, dist: +v.n, sketch: { plane: v.mode === 'circ' ? 'Z' : 'XY', loops: [] } }, T('Lặp mẫu 3D', 'Pattern'))); },
  mirDlg() { const T = this.tx, id = this.selFeatId(), s = P.feats.find(x => x.id === id); if (!s) return toast(T('Chọn một khối trong cây lịch sử', 'Pick a feature in the history tree'), 'err'); const mb = M3.modelBox();
    UI.ask(T(`Đối xứng “${s.name}”`, `Mirror “${s.name}”`), [{ k: 'plane', l: T('Mặt đối xứng', 'Mirror plane'), v: 'YZ', opts: { YZ: T('YZ (lật theo X)', 'YZ (flip X)'), XZ: T('XZ (lật theo Y)', 'XZ (flip Y)'), XY: T('XY (lật theo Z)', 'XY (flip Z)') } }, { k: 'at', l: T('Vị trí mặt (mm)', 'Plane position (mm)'), v: mb ? +(((mb.x0 + mb.x1) / 2)).toFixed(3) : 0 }],
      v => this.add({ type: 'mirror3', op: this.opOf(s.id), name: T('Đối xứng ', 'Mirror ') + s.name, src: s.id, plane: v.plane, at: +v.at, dist: +v.at, sketch: { plane: v.plane, loops: [] } }, T('Đối xứng 3D', 'Mirror'))); },
  sweepDlg() { const T = this.tx, ents = P.ents.filter(e => Doc.layer(e.layer).vis && e.type !== 'dim'), { loops, open } = chainsFrom(ents);
    const path = open.sort((a, b) => polyLen(b.pts) - polyLen(a.pts))[0]; if (!path) return toast(T('Vẽ đường dẫn hở ở 2D (đường thẳng/cung/spline) và một biên dạng kín nhỏ làm mặt cắt', 'Draw an open path in 2D plus a small closed profile'), 'err', 4500);
    const prof = M3.pending?.loops[0] || (loops.sort((a, b) => a.area - b.area)[0]); if (!prof) return toast(T('Thiếu biên dạng kín làm mặt cắt', 'Missing a closed profile'), 'err');
    const pts = prof.circle ? arcPts(prof.circle.c, prof.circle.r, 0, TAU, .02).slice(0, -1) : prof.pts, c = V.mul(pts.reduce((s, p) => V.add(s, p), { x: 0, y: 0 }), 1 / pts.length);
    UI.ask(T('Quét (sweep)', 'Sweep'), [{ k: 'op', l: T('Kiểu', 'Type'), v: 'add', opts: { add: T('Thêm khối', 'Add'), cut: T('Cắt', 'Cut') } }, { k: 'z', l: T('Cao độ đường dẫn Z (mm)', 'Path height Z (mm)'), v: 0 }], v => {
      const z = +v.z || 0; this.add({ type: 'sweep', op: v.op, name: T('Quét ', 'Sweep ') + fmt(polyLen(path.pts), 1), sketch: { plane: 'XY', o: { x: 0, y: 0, z: 0 }, loops: [prof.circle ? { circle: { c: { x: 0, y: 0 }, r: prof.circle.r } } : { pts: pts.map(p => V.sub(p, c)) }] }, path: path.pts.map(p => ({ x: p.x, y: p.y, z })), dist: polyLen(path.pts) }, T('Quét', 'Sweep')); }); },
  loftDlg() { const T = this.tx, ents = P.ents.filter(e => Doc.layer(e.layer).vis && e.type !== 'dim'), { loops } = chainsFrom(ents); if (loops.length < 2) return toast(T('Cần 2 biên dạng kín ở 2D (vd. vuông dưới, tròn trên)', 'Needs two closed 2D profiles (e.g. square bottom, circle top)'), 'err', 4500);
    const L2 = loops.sort((a, b) => b.area - a.area).slice(0, 2), P2 = l => l.circle ? arcPts(l.circle.c, l.circle.r, 0, TAU, .02).slice(0, -1) : l.pts;
    UI.ask(T('Chuyển tiếp (loft)', 'Loft'), [{ k: 'h', l: T('Chiều cao (mm)', 'Height (mm)'), v: 20 }, { k: 'which', l: T('Biên dạng dưới', 'Bottom profile'), v: 'big', opts: { big: T('Lớn hơn', 'Larger'), small: T('Nhỏ hơn', 'Smaller') } }, { k: 'op', l: T('Kiểu', 'Type'), v: 'add', opts: { add: T('Thêm khối', 'Add'), cut: T('Cắt', 'Cut') } }], v => {
      const [a, b] = v.which === 'big' ? L2 : [L2[1], L2[0]]; this.add({ type: 'loft', op: v.op, name: T('Chuyển tiếp ', 'Loft ') + fmt(+v.h, 1), a: P2(a), b: P2(b), h: +v.h, dist: +v.h, sketch: { plane: 'XY', loops: [] } }, T('Chuyển tiếp', 'Loft')); }); },
  // ---------- edit a feature's sketch / project face edges ----------
  editing: null, lastFace: null,
  editSketch() { const T = this.tx, f = P.feats.find(x => x.id === M3.selFeat); if (!f || !['extrude', 'cut', 'revolve'].includes(f.type)) return toast(T('Chọn khối Đùn / Cắt / Xoay trong cây lịch sử', 'Pick an Extrude / Cut / Revolve feature'), 'err');
    const sk = clone(f.sketch); M3.sketch = { sk, B: M3.basis(sk), cur: null, tool: 'sk_line', cursor: null }; this.editing = f.id;
    M3.savedCam = { p: M3.camP.position.clone(), t: M3.controls.target.clone(), ortho: M3.cam === M3.camO }; const B = M3.sketch.B; M3.toggleProj(true); M3.animCam(B.o.clone().add(B.n.clone().multiplyScalar(220)), B.o.clone()); M3.camP.up.copy(B.v); M3.camO.up.copy(B.v);
    M3.controls.enableRotate = false; M3.controls.mouseButtons.LEFT = -1; M3.controls.touches.ONE = -1; M3.shade = null; M3.applyShade(); M3.drawSketch(); UI.setLeft(); UI.rightCards(); UI.hud(); UI.vtools?.();
    UI.prompt(T(`Sửa phác thảo của “${f.name}”: xoá biên dạng trong thẻ Phác thảo, vẽ lại rồi bấm Xong — khối dựng lại`, `Editing the sketch of “${f.name}”: delete loops in the Sketch card, redraw, then Done`)); },
  projFace() { const T = this.tx, fc = this.lastFace; if (!M3.sketch || !fc) return toast(T('Chọn một mặt trước khi vào phác thảo', 'Pick a face before sketching'), 'err'); const B = this.basis(M3.sketch.sk);
    const loops = M3.faceLoops(fc).map(L => L.map(p => { const l = this.toLocal(B, p); return { x: +l[0].toFixed(5), y: +l[1].toFixed(5) }; })).filter(L => L.length > 2 && Math.abs(polyArea(L)) > 1e-6);
    M3.sketch.sk.loops.push(...loops.map(pts => ({ pts }))); M3.drawSketch(); UI.rightCards(); toast(T(`Đã chiếu ${loops.length} biên dạng của mặt`, `${loops.length} face loops projected`), 'ok'); },
  // ---------- section & measure ----------
  sec: { on: false, ax: 'z', at: 0, flip: false }, meas: { on: false, pts: [] },
  applySection() { const r = M3.renderer; if (!r) return; const s = this.sec; r.localClippingEnabled = s.on; const n = new THREE.Vector3(s.ax === 'x' ? 1 : 0, s.ax === 'y' ? 1 : 0, s.ax === 'z' ? 1 : 0).multiplyScalar(s.flip ? 1 : -1), pl = new THREE.Plane(n, s.flip ? -s.at : s.at);
    [M3.matSolid, M3.matEdge].forEach(m => { if (m) { m.clippingPlanes = s.on ? [pl] : []; m.clipShadows = true; m.needsUpdate = true; } }); M3.dirty = true; },
  panel() { let el = $('#m3x'); const T = this.tx; if (!this.sec.on && !this.meas.on) { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'm3x'; el.className = 'm3x'; document.body.appendChild(el); }
    const mb = M3.modelBox() || { x0: -50, x1: 50, y0: -50, y1: 50, z0: 0, z1: 20 }, s = this.sec, lo = mb[s.ax + '0'], hi = mb[s.ax + '1'];
    el.innerHTML = (s.on ? `<div class="row gap" style="align-items:center"><b>${icon('cutx')}${T('Mặt cắt', 'Section')}</b><select id="m3xa">${['x', 'y', 'z'].map(a => `<option ${a === s.ax ? 'selected' : ''} value="${a}">${a.toUpperCase()}</option>`).join('')}</select><button class="btn ghost sm" id="m3xf">⇅</button><button class="btn ghost sm" id="m3xo">${icon('close')}</button></div><input type="range" id="m3xr" min="${lo}" max="${hi}" step="${(hi - lo) / 200 || .1}" value="${clamp(s.at, lo, hi)}" style="width:100%"><small id="m3xv">${s.ax.toUpperCase()} = ${fmt(clamp(s.at, lo, hi) / UK(), 3)}</small>` : '')
      + (this.meas.on ? `<div class="row gap" style="align-items:center;margin-top:${s.on ? 8 : 0}px"><b>${icon('dim')}${T('Đo', 'Measure')}</b><button class="btn ghost sm" id="m3xt">${T('Thành mỏng nhất', 'Thinnest wall')}</button><button class="btn ghost sm" id="m3xc">${icon('close')}</button></div><div id="m3xm" class="mut" style="font-size:13px">${this.meas.txt || T('Chạm 2 điểm / mặt / cạnh để đo', 'Tap 2 points, faces or edges')}</div>` : '');
    const q = id => el.querySelector(id);
    if (s.on) { q('#m3xa').onchange = e => { s.ax = e.target.value; const b = M3.modelBox(); if (b) s.at = (b[s.ax + '0'] + b[s.ax + '1']) / 2; this.applySection(); this.panel(); }; q('#m3xf').onclick = () => { s.flip = !s.flip; this.applySection(); }; q('#m3xo').onclick = () => { s.on = false; this.applySection(); this.panel(); };
      q('#m3xr').oninput = e => { s.at = +e.target.value; q('#m3xv').textContent = `${s.ax.toUpperCase()} = ${fmt(s.at / UK(), 3)}`; this.applySection(); }; }
    if (this.meas.on) { q('#m3xc').onclick = () => { this.meas = { on: false, pts: [] }; M3.gHl?.clear(); this.panel(); }; q('#m3xt').onclick = () => this.thinnest(); } },
  toggleSection() { const s = this.sec; s.on = !s.on; const b = M3.modelBox(); if (s.on && b) s.at = (b[s.ax + '0'] + b[s.ax + '1']) / 2; this.applySection(); this.panel(); },
  toggleMeasure() { this.meas = { on: !this.meas.on, pts: [] }; this.panel(); },
  onPick(sel) { if (sel?.kind === 'face') this.lastFace = sel; if (!this.meas.on || !sel) return; const T = this.tx, u = UK(), un = u > 1 ? 'in' : 'mm', F = v => fmt(v / u, u > 1 ? 4 : 3);
    const it = sel.kind === 'vertex' ? { p: sel.p.clone(), k: 'v' } : sel.kind === 'edge' ? { p: sel.a.clone().add(sel.b).multiplyScalar(.5), dir: sel.b.clone().sub(sel.a).normalize(), len: sel.a.distanceTo(sel.b), k: 'e' } : { p: sel.p.clone(), n: new THREE.Vector3(...sel.n), dpl: sel.d, k: 'f' };
    const m = this.meas; m.pts.push(it); if (m.pts.length > 2) m.pts.shift();
    if (m.pts.length === 1) m.txt = it.k === 'e' ? T(`Cạnh dài ${F(it.len)} ${un} · chạm thêm 1 đối tượng`, `Edge ${F(it.len)} ${un} · tap one more`) : T('Chạm thêm 1 đối tượng', 'Tap one more');
    else { const [a, b] = m.pts, d = a.p.distanceTo(b.p), dx = b.p.x - a.p.x, dy = b.p.y - a.p.y, dz = b.p.z - a.p.z; let s = `${T('Khoảng cách', 'Distance')} <b>${F(d)} ${un}</b> · ΔX ${F(dx)} ΔY ${F(dy)} ΔZ ${F(dz)}`;
      if (a.k === 'f' && b.k === 'f') { const ang = Math.acos(clamp(a.n.dot(b.n), -1, 1)) / DEG; s += ` · ${T('góc giữa 2 mặt', 'angle')} <b>${fmt(Math.min(ang, 180 - ang) < 0.05 ? 0 : 180 - ang, 2)}°</b>`; if (Math.abs(Math.abs(a.n.dot(b.n)) - 1) < 1e-4) s += ` · ${T('hai mặt song song cách', 'parallel faces')} <b>${F(Math.abs(b.p.clone().sub(a.p).dot(a.n)))} ${un}</b>`; }
      if (a.k === 'e' && b.k === 'e') s += ` · ${T('góc 2 cạnh', 'edge angle')} <b>${fmt(Math.acos(clamp(Math.abs(a.dir.dot(b.dir)), 0, 1)) / DEG, 2)}°</b>`;
      m.txt = s; }
    this.panel(); },
  thinnest() { const T = this.tx, meshes = M3.meshes(); if (!meshes.length) return; const ray = new THREE.Raycaster(); let best = null; const t0 = performance.now();
    meshes.forEach(m => { const pos = m.geometry.attributes.position.array, nt = pos.length / 9, step = Math.max(1, Math.floor(nt / 1500)); m.material.side = THREE.DoubleSide;
      for (let t = 0; t < nt; t += step) { const i = t * 9, a = new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]), b = new THREE.Vector3(pos[i + 3], pos[i + 4], pos[i + 5]), c = new THREE.Vector3(pos[i + 6], pos[i + 7], pos[i + 8]); const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-12) continue; n.normalize(); const ctr = a.add(b).add(c).multiplyScalar(1 / 3);
        ray.set(ctr.clone().addScaledVector(n, -1e-3), n.clone().negate()); ray.far = 1e4; const h = ray.intersectObject(m, false).find(x => x.distance > 1e-3); if (h && (!best || h.distance < best.d)) best = { d: h.distance, a: ctr, b: h.point }; } });
    if (!best) { this.meas.txt = T('Không tìm thấy thành', 'No wall found'); return this.panel(); }
    const u = UK(); this.meas.txt = T(`Thành mỏng nhất <b>${fmt(best.d / u, u > 1 ? 4 : 3)} ${u > 1 ? 'in' : 'mm'}</b> tại (${fmt(best.a.x, 1)}, ${fmt(best.a.y, 1)}, ${fmt(best.a.z, 1)}) · ${Math.round(performance.now() - t0)} ms`, `Thinnest wall <b>${fmt(best.d / u, u > 1 ? 4 : 3)} ${u > 1 ? 'in' : 'mm'}</b> at (${fmt(best.a.x, 1)}, ${fmt(best.a.y, 1)}, ${fmt(best.a.z, 1)})`);
    M3.gHl.clear(); const g = new THREE.BufferGeometry().setFromPoints([best.a, best.b]); M3.gHl.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xff4f6d, depthTest: false }))); M3.dirty = true; this.panel(); }
};
Object.assign(ICONS, {
  hole3: '<rect x="3" y="9" width="18" height="11"/><path d="M9 9v4h-2v7M15 9v4h2v7" class="d"/>', shell3: '<path d="M4 8l8-4 8 4v10l-8 4-8-4z"/><path d="M7 10l5-2.5 5 2.5v6l-5 2.5-5-2.5z" class="d"/>',
  pat3: '<rect x="3" y="10" width="5" height="9"/><rect x="10" y="10" width="5" height="9" class="d"/><rect x="17" y="10" width="4" height="9" class="d"/>', mir3: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M10 6L4 18h6zM14 6l6 12h-6z"/>',
  sweep3: '<path d="M4 18c4-10 10-10 16-12"/><circle cx="4" cy="18" r="2.5" class="d"/>', loft3: '<rect x="4" y="16" width="16" height="4"/><ellipse cx="12" cy="5" rx="4" ry="1.5"/><path d="M4 16l4-11M20 16l-4-11" class="d"/>',
  sect3: '<path d="M4 8l8-4 8 4v10l-8 4-8-4z"/><path d="M2 13h20" stroke-dasharray="3 2" class="d"/>', meas3: '<path d="M3 17l14-14 4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2" class="d"/>', thin3: '<path d="M4 5h16M4 19h16"/><path d="M12 7v10M10 9l2-2 2 2M10 15l2 2 2-2" class="d"/>',
  edsk: '<path d="M4 20h4l11-11-4-4L4 16z"/><path d="M13 7l4 4" class="d"/>', roll: '<path d="M4 6h16M4 12h10M4 18h6"/><path d="M17 15l3 3-3 3" class="d"/>', proj: '<path d="M4 8l8-4 8 4-8 4z"/><path d="M12 12v8M8 18l4 2 4-2" class="d"/>'
});
Object.assign(I18N, { 'Khối nâng cao': 'More features', 'Lỗ chuẩn': 'Hole', 'Làm rỗng': 'Shell', 'Lặp mẫu': 'Pattern', 'Đối xứng 3D': 'Mirror', 'Quét': 'Sweep', 'Chuyển tiếp': 'Loft', 'Đo & cắt': 'Measure & section', 'Mặt cắt': 'Section', 'Đo': 'Measure', 'Thành mỏng nhất': 'Thinnest wall', 'Sửa phác thảo khối': 'Edit feature sketch', 'Chiếu cạnh mặt': 'Project face' });
{
  const fg0 = M3.featGeom.bind(M3);
  M3.featGeom = function (f) { if (CAD3.TYPES.includes(f.type)) return CAD3.geom(f); const g = fg0(f); if (g && ['extrude', 'cut'].includes(f.type) && +f.draft && !(+f.fillet || +f.chamfer)) { const a = g.attributes.position; CAD3.draftTris(a.array, f); a.needsUpdate = true; } return g; };
  const rb0 = M3.rebuild.bind(M3);
  M3.rebuild = function (force) { const all = P.feats, i = P.rollTo ? all.findIndex(f => f.id === P.rollTo) : -1; if (i < 0) return rb0(force); P.feats = all.slice(0, i + 1); try { rb0(force); } finally { P.feats = all; } };
  const es0 = M3.endSketch.bind(M3);
  M3.endSketch = function (keep) { const id = CAD3.editing; if (!id || !this.sketch) return es0(keep); const sk = clone(this.sketch.sk); CAD3.editing = null; es0(false);
    if (keep && sk.loops.length) { editSec(CAD3.tx('Sửa phác thảo', 'Edit sketch'), ['feats'], () => { const f = P.feats.find(x => x.id === id); if (f) f.sketch = sk; }); M3.selFeat = id; toast(CAD3.tx('Đã cập nhật phác thảo — các khối sau dựng lại', 'Sketch updated — later features rebuilt'), 'ok'); } UI.rightCards(); };
  Bus.on('pick3', s => CAD3.onPick(s));
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws !== 'm3d') return G; const T = (id, n, ic, act, x = {}) => ({ id, n, ic, act, ...x });
    if (M3.sketch) { const sk = G.find(g => g.id === 'sk'); if (sk && !sk.items.some(x => x.id === 'skproj')) sk.items.push(T('skproj', 'Chiếu cạnh mặt', 'proj', () => CAD3.projFace())); return G; }
    if (!G.some(g => g.id === 'feat2')) { const i = G.findIndex(g => g.id === 'mod3'); G.splice(i < 0 ? G.length : i + 1, 0,
      { id: 'feat2', n: 'Khối nâng cao', ic: 'hole3', items: [T('hole3', 'Lỗ chuẩn', 'hole3', () => CAD3.holeDlg()), T('shell3', 'Làm rỗng', 'shell3', () => CAD3.shellDlg()), T('pat3', 'Lặp mẫu', 'pat3', () => CAD3.patDlg()), T('mir3', 'Đối xứng 3D', 'mir3', () => CAD3.mirDlg()), T('sweep3', 'Quét', 'sweep3', () => CAD3.sweepDlg()), T('loft3', 'Chuyển tiếp', 'loft3', () => CAD3.loftDlg()), T('edsk', 'Sửa phác thảo khối', 'edsk', () => CAD3.editSketch())] },
      { id: 'meas3', n: 'Đo & cắt', ic: 'meas3', items: [T('sect3', 'Mặt cắt', 'sect3', () => { CAD3.toggleSection(); UI.syncTools(); }, { tog: true, on: () => CAD3.sec.on }), T('meas3', 'Đo', 'meas3', () => { CAD3.toggleMeasure(); UI.syncTools(); }, { tog: true, on: () => CAD3.meas.on }), T('thin3', 'Thành mỏng nhất', 'thin3', () => { if (!CAD3.meas.on) CAD3.toggleMeasure(); CAD3.thinnest(); })] }); }
    return G; };
  // history tree: icons for new types, rollback bar; feature card: params for new types + draft
  const tr0 = UI.treeHTML.bind(UI);
  UI.treeHTML = function () { const ic = { hole: 'hole3', shell: 'shell3', pattern: 'pat3', mirror3: 'mir3', sweep: 'sweep3', loft: 'loft3', efillet: 'fillet3', turnpart: 't_rough', rot4part: 'revolve' }; let h = tr0(); P.feats.filter(f => !['extrude', 'cut', 'revolve', 'mesh'].includes(f.type)).forEach(f => { h = h.replace('href="#i-undefined"', `href="#i-${ic[f.type] || 'extrude'}"`); });
    if (P.feats.length > 1) { const i = P.rollTo ? P.feats.findIndex(f => f.id === P.rollTo) : P.feats.length - 1; h += `<label style="margin-top:8px">${CAD3.tx('Thanh lùi lịch sử: dựng đến khối', 'Rollback: build up to')} <b>${esc(P.feats[i]?.name || '')}</b><input type="range" id="m3roll" min="0" max="${P.feats.length - 1}" step="1" value="${i}"></label>`; }
    return h; };
  const fh0 = UI.featHTML.bind(UI), T2 = CAD3.tx;
  UI.featHTML = function () { const f = P.feats.find(x => x.id === M3.selFeat); if (!f) return fh0(); const num = (k, l, st = 'any') => `<label>${l}<input type="number" step="${st}" data-ff="${k}" value="${f[k] ?? ''}"></label>`, nm = `<label>${T2('Tên', 'Name')}<input type="text" data-ff="name" value="${esc(f.name)}"></label>`;
    if (f.type === 'hole') return nm + `<div class="form2">${num('d', T2('Ø lỗ (mm)', 'Ø (mm)'))}${num('depth', T2('Sâu (mm)', 'Depth (mm)'))}${f.kind === 'cbore' ? num('cbD', T2('Ø bậc', 'Cbore Ø')) + num('cbH', T2('Sâu bậc', 'Cbore depth')) : ''}${f.kind === 'csink' ? num('csD', T2('Ø côn', 'Csink Ø')) + num('csA', T2('Góc côn (°)', 'Angle (°)')) : ''}<label>${T2('Thông suốt', 'Through')}<select data-ff="thru"><option value="1" ${f.thru ? 'selected' : ''}>${T2('Có', 'Yes')}</option><option value="0" ${!f.thru ? 'selected' : ''}>${T2('Không', 'No')}</option></select></label></div><p class="hint">${f.thread ? T2(`Ren ${f.thread} · bước ${fmt(f.pitch, 3)} — lỗ mô hình là lỗ khoan taro; Auto tự thêm khoan tâm → khoan → taro.`, `Thread ${f.thread} — the model shows the tap drill; Auto adds spot → drill → tap.`) : ''} ${f.pts.length} ${T2('vị trí', 'positions')}</p>`;
    if (f.type === 'shell') return nm + `<div class="form2">${num('t', T2('Bề dày (mm)', 'Thickness (mm)'))}<label>${T2('Mở mặt trên', 'Open top')}<select data-ff="open"><option value="1" ${f.open ? 'selected' : ''}>${T2('Có', 'Yes')}</option><option value="0" ${!f.open ? 'selected' : ''}>${T2('Không', 'No')}</option></select></label></div>`;
    if (f.type === 'pattern') return nm + `<div class="form2">${num('n', T2('Số phần tử', 'Count'), 1)}${f.mode === 'circ' ? num('cx', T2('Tâm X', 'Centre X')) + num('cy', T2('Tâm Y', 'Centre Y')) + num('ang', T2('Tổng góc (°)', 'Total angle (°)')) : num('dx', 'ΔX') + num('dy', 'ΔY') + num('dz', 'ΔZ')}</div>`;
    if (f.type === 'mirror3') return nm + `<div class="form2"><label>${T2('Mặt', 'Plane')}<select data-ff="plane">${['YZ', 'XZ', 'XY'].map(p => `<option ${p === f.plane ? 'selected' : ''}>${p}</option>`).join('')}</select></label>${num('at', T2('Vị trí (mm)', 'Position (mm)'))}</div>`;
    if (f.type === 'loft') return nm + `<div class="form2">${num('h', T2('Chiều cao (mm)', 'Height (mm)'))}</div>`;
    if (f.type === 'sweep') return nm + `<p class="hint">${T2('Đường dẫn', 'Path')} ${fmt(f.dist, 1)} mm · ${f.path.length} ${T2('điểm', 'points')}</p>`;
    let h = fh0(); if (['extrude', 'cut'].includes(f.type)) h = h.replace('</div><dl class="kv">', `${num('draft', T2('Góc thoát khuôn (°)', 'Draft angle (°)'))}</div><dl class="kv">`) + `<button class="btn ghost sm" id="m3edsk" style="margin-top:6px">${icon('edsk')}${T2('Sửa phác thảo', 'Edit sketch')}</button>`; return h; };
  const rc0 = UI.rightCards.bind(UI);
  UI.rightCards = function (...a) { const r = rc0(...a); if (this.ws === 'm3d') { const ro = $('#m3roll'); if (ro) ro.oninput = () => { const i = +ro.value; P.rollTo = i >= P.feats.length - 1 ? null : P.feats[i].id; M3.rebuild(true); UI.rightCards(); }; const ed = $('#m3edsk'); if (ed) ed.onclick = () => CAD3.editSketch(); } return r; };
  const st = document.createElement('style'); st.textContent = '.m3x{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 92px);max-width:460px;margin:0 auto;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:10px 12px;z-index:40;box-shadow:var(--shadow)}.m3x select{width:auto}.m3x b{display:inline-flex;gap:6px;align-items:center}'; document.head.appendChild(st);
}
// ---------- 3D part from the 2D drawing (kept in sync until the user edits the 3D features) ----------
const FROM2D = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  key() { return JSON.stringify(P.ents.filter(e => e.type !== 'dim' && !e.turn2d && !e.rot2d && Doc.layer(e.layer).vis).map(e => [e.type, e.p1, e.p2, e.pts, e.c, e.r, e.a0, e.a1, e.closed])) + '|' + (P.setups.find(s => s.kind !== 'turn')?.partT || 10); },
  depthOf(ids, T, circ) { let d = null; if (circ) { P.setups.forEach(s => { if (s.kind === 'turn') return; s.ops.forEach(o => { if (!o.on || o.kind !== 'drill' || o.through !== false || !o.bot) return; const z = o.bot.ref === 'mt' || o.bot.ref === 'abs' ? +o.bot.off : null; if (z != null && z < 0) d = Math.max(d || 0, -z); }); }); return d ?? T; } P.setups.forEach(s => { if (s.kind === 'turn') return; s.ops.forEach(o => { if (!o.on || !['pocket', 'adaptive', 'offset2d', 'rest', 'contour', 'circular'].includes(o.kind)) return; const pk = o.picks || {}; const hit = (pk.sel === 'ids' && (pk.ids || []).some(id => ids.includes(id))) || pk.sel === 'pocket' || (pk.sel === 'all' && o.kind !== 'contour'); if (!hit || !o.bot) return;
      const z = o.bot.ref === 'mt' || o.bot.ref === 'abs' ? +o.bot.off : o.bot.ref === 'mb' ? -T + (+o.bot.off || 0) : null; if (z != null && z < 0) d = Math.max(d || 0, Math.min(T, -z)); }); }); return d; },
  feats() { const ms = P.setups.find(s => s.kind !== 'turn'), T = +(ms?.partT || 10), ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis && !/kích thước|dim|tâm|center|^chữ$|^text$|khac|khắc|engrave|tiện|turn/i.test(Doc.layer(e.layer).name) && !e.turn2d && !e.rot2d), { loops } = chainsFrom(ents); if (!loops.length) return null;
    const outer = loops.filter(l => l.depth === 0).sort((a, b) => b.area - a.area)[0]; if (!outer) return null; const L = l => l.circle ? { circle: l.circle } : { pts: l.pts }, F = [], T2 = this.tx;
    F.push({ id: uid('f'), type: 'extrude', name: T2('Tấm từ 2D', 'Plate from 2D'), sketch: { plane: 'XY', o: { x: 0, y: 0, z: -T }, loops: [L(outer)] }, dist: T, dir: 1, angle: 360, fillet: 0, chamfer: 0, on: true, from2d: true });
    const inner = loops.filter(l => l !== outer && l.depth % 2 === 1 && ptInPoly((l.circle ? l.circle.c : l.pts[0]), outer.pts)), groups = new Map();
    inner.forEach(l => { const d = this.depthOf(l.ids || [], T, !!l.circle) ?? Math.min(T, 5), k = (l.circle ? 'h' : 'p') + fmt(d, 3); (groups.get(k) || groups.set(k, { d, hole: !!l.circle, loops: [] }).get(k)).loops.push(L(l)); });
    for (const g of groups.values()) { const thru = g.d >= T - 1e-6; F.push({ id: uid('f'), type: 'cut', name: g.hole ? T2(`Lỗ ×${g.loops.length}${thru ? ' thông' : ` sâu ${fmt(g.d, 2)}`}`, `Holes ×${g.loops.length}`) : T2(`Hốc sâu ${fmt(g.d, 2)}`, `Pocket ${fmt(g.d, 2)} deep`), sketch: { plane: 'XY', o: { x: 0, y: 0, z: 0 }, loops: g.loops }, dist: thru ? T + .2 : g.d, dir: -1, angle: 360, fillet: 0, chamfer: 0, on: true, from2d: true }); }
    return F; },
  sync(force) { try { if (!M3.ok && !force) return false; if (P.setups.some(st => st.kind !== 'turn' && st.ops.some(o => o.on && OPK[o.kind]?.g === '4x'))) return false; const keepT = P.feats.filter(f => ['turnpart', 'rot4part'].includes(f.type)), mine = P.feats.filter(f => !['turnpart', 'rot4part'].includes(f.type)), k = this.key(), only = mine.length && mine.every(f => f.from2d);
      if (mine.length && !only) return false; if (only && P.from2dKey === k && !force) return false; if (!mine.length && P.from2dKey && !force) return false; // the user removed the generated part on purpose
      const F = this.feats(); if (!F) return false; const first = !mine.length; editSec(this.tx('Dựng 3D từ bản vẽ 2D', '3D from the 2D drawing'), ['feats'], () => { P.feats = F.concat(keepT); P.from2dKey = k; });
      try { M3.rebuild(true); } catch (e) { } if (first) toast(this.tx(`Đã dựng khối 3D từ bản vẽ 2D (dày ${fmt((P.setups.find(s => s.kind !== 'turn')?.partT || 10) / UK(), UK() > 1 ? 3 : 1)}) — tự cập nhật khi sửa bản vẽ; hoàn tác nếu không cần`, '3D part built from the 2D drawing — updates with the drawing; undo if not needed'), 'ok', 4500); return true; } catch (e) { console.error(e); return false; } }
};
{
  const sw0 = UI.setWs.bind(UI);
  UI.setWs = function (k) { if (k === 'm3d' || k === 'cam') FROM2D.sync(); try { return sw0(k); } catch (e) { console.error(e); EASYERR.add(e); try { this.setLeft(); this.rightCards(); this.hud(); this.vtools(); } catch (e2) { } } };
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws === 'm3d' && !M3.sketch) { const f = G.find(g => g.id === 'feat'); if (f && !f.items.some(x => x.id === 'from2d')) f.items.push({ id: 'from2d', n: FROM2D.tx('Dựng lại từ 2D', 'Rebuild from 2D'), ic: 'cad', act: () => { if (P.feats.some(x => !x.from2d) && !confirm(FROM2D.tx('Thay toàn bộ khối 3D hiện có bằng khối dựng từ bản vẽ 2D?', 'Replace all 3D features with a part built from the 2D drawing?'))) return; P.feats = P.feats.filter(x => x.from2d); FROM2D.sync(true); UI.rightCards(); M3.fit?.(); } }); } return G; };
}
// ---------- error reporter: any script error shows up as a toast and is kept for "Settings › Report a bug" ----------
const EASYERR = {
  list: [], add(e) { const m = (e?.message || String(e)).slice(0, 200), st = (e?.stack || '').split('\n').slice(1, 3).join(' ').replace(/https?:\/\/[^ )]+\//g, '').slice(0, 200); if (this.list.some(x => x.m === m)) return; this.list.push({ m, st, t: new Date().toISOString(), ws: UI.ws, v: typeof APPV !== 'undefined' ? APPV : '' }); if (this.list.length > 20) this.list.shift(); try { localStorage.setItem('easycam.errlog', JSON.stringify(this.list)); } catch (x) { }
    toast(FROM2D.tx(`Lỗi: ${m} — chụp màn hình gửi Đức để sửa`, `Error: ${m}`), 'err', 6000); },
  text() { return this.list.map(x => `${x.t} [${x.ws}] ${x.m}\n   ${x.st}`).join('\n') || FROM2D.tx('Không có lỗi', 'No errors'); }
};
try { EASYERR.list = JSON.parse(localStorage.getItem('easycam.errlog') || '[]'); } catch (e) { }
window.addEventListener('error', e => { if (e.error && !/Script error|ResizeObserver/i.test(e.message || '')) EASYERR.add(e.error); });
window.addEventListener('unhandledrejection', e => { if (e.reason instanceof Error) EASYERR.add(e.reason); });
{ const pr0 = Prefs.render.bind(Prefs); Prefs.render = function (el) { pr0(el); const T = FROM2D.tx, host = el.querySelector('.pg') || el; host.insertAdjacentHTML('beforeend', `<section class="pcard"><h3>${icon('warn')}${T('Báo lỗi', 'Report a problem')} · ${EASYERR.list.length}</h3><p class="hint" style="margin-top:0">${T('Lỗi gần đây của app được ghi ở đây. Bấm Sao chép rồi gửi cho Đức để sửa nhanh.', 'Recent app errors are kept here. Copy and send them to get them fixed.')}</p><pre class="mono" style="white-space:pre-wrap;font-size:11px;max-height:180px;overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px;margin:0">${esc(EASYERR.text())}</pre><div class="row gap" style="margin-top:8px"><button class="btn ghost sm" id="errCp">${icon('copy')}${T('Sao chép', 'Copy')}</button><button class="btn ghost sm" id="errClr">${icon('trash')}${T('Xoá', 'Clear')}</button></div></section>`);
  $('#errCp', el).onclick = () => copyText(EASYERR.text()); $('#errClr', el).onclick = () => { EASYERR.list = []; try { localStorage.removeItem('easycam.errlog'); } catch (e) { } this.render(el); }; }; }

// ---------- lathe part: turning profile ↔ 2D drawing ↔ 3D solid ----------
const TURNX = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  layer() { let L = P.layers.find(l => /^(Biên dạng tiện|Turn profile)$/.test(l.name)); if (!L) { L = { id: uid('L'), name: this.tx('Biên dạng tiện', 'Turn profile'), color: '#7ee0c0', lw: 1.4, lt: 'solid', vis: true, lock: false }; P.layers.push(L); } return L; },
  prof() { const p = (P.turnProfile || []).filter(q => isFinite(q.z) && isFinite(q.r)); return p.length >= 2 ? p : null; },
  sync2d() { const pr = this.prof(); if (!pr || !P.setups.some(s => s.kind === 'turn')) return; const ent = P.ents.find(e => e.turn2d === 'prof');
    if (ent) { const ek = JSON.stringify(ent.pts); if (P.turn2dEnt && ek !== P.turn2dEnt) { P.turnProfile = ent.pts.map(p => ({ z: +p.x.toFixed(4), r: +Math.abs(p.y).toFixed(4) })); P.turn2dEnt = ek; P.turn2dProf = JSON.stringify(P.turnProfile); this.ghost(ent); return 'read'; } if (JSON.stringify(pr) === P.turn2dProf) return; }
    else if (P.turn2dEnt) return; // the user deleted it
    const L = this.layer(), pts = pr.map(q => ({ x: q.z, y: q.r })); let e = ent; if (!e) { e = { id: uid(), type: 'pline', layer: L.id, closed: false, pts, turn2d: 'prof' }; P.ents.push(e); } else e.pts = pts;
    P.turn2dEnt = JSON.stringify(e.pts); P.turn2dProf = JSON.stringify(pr); this.ghost(e); Doc.reindex(); return 'write'; },
  ghost(e) { P.ents = P.ents.filter(x => x.turn2d !== 'ghost'); const g = { id: uid(), type: 'pline', layer: e.layer, closed: false, pts: e.pts.map(p => ({ x: p.x, y: -p.y })), turn2d: 'ghost' }, zs = e.pts.map(p => p.x), ax = { id: uid(), type: 'line', layer: e.layer, p1: { x: Math.max(...zs) + 3, y: 0 }, p2: { x: Math.min(...zs) - 3, y: 0 }, turn2d: 'ghost' }; const l = e.pts[e.pts.length - 1], f = e.pts[0], ends = [l, f].filter(q => Math.abs(q.y) > 1e-6).map(q => ({ id: uid(), type: 'line', layer: e.layer, p1: { x: q.x, y: q.y }, p2: { x: q.x, y: -q.y }, turn2d: 'ghost' })); P.ents.push(g, ax, ...ends); Doc.reindex(); },
  sync3d() { const pr = this.prof(); if (!pr || !P.setups.some(s => s.kind === 'turn')) return; const f = P.feats.find(x => x.type === 'turnpart'), k = JSON.stringify(pr);
    if (!f && P.turn3dKey) return; if (f && f.key === k) return;
    const end = pr[pr.length - 1], prof = pr.map(q => [Math.max(0, q.r), q.z]); if (end.r > 0) prof.push([0, end.z]); if (pr[0].r > 0) prof.unshift([0, pr[0].z]);
    if (f) { f.prof = prof; f.key = k; } else P.feats.push({ id: uid('f'), type: 'turnpart', name: this.tx('Chi tiết tiện', 'Turned part'), prof, key: k, dist: Math.abs(end.z), sketch: { plane: this.tx('trục X', 'X axis'), o: { x: 0, y: 0, z: 0 }, loops: [] }, on: true });
    P.turn3dKey = k; try { M3.rebuild(true); } catch (e) { } return true; },
  sync() { try { const a = this.sync2d(), b = this.sync3d(); if (a === 'read' || a === 'write' || b) { changed?.({ label: 'turn sync' }); } } catch (e) { console.warn(e); } }
};
{
  const sw1 = UI.setWs.bind(UI); UI.setWs = function (k) { if (['cad', 'm3d', 'cam'].includes(k)) TURNX.sync(); return sw1(k); };
  const tr1 = UI.treeHTML.bind(UI); UI.treeHTML = function () { return tr1().replace(/href="#i-extrude"([^]*?)Chi tiết tiện|href="#i-extrude"([^]*?)Turned part/, m => m.replace('#i-extrude', '#i-t_rough')); };
  const fh1 = UI.featHTML.bind(UI); UI.featHTML = function () { const f = P.feats.find(x => x.id === M3.selFeat); if (f?.type === 'turnpart') return `<label>${TURNX.tx('Tên', 'Name')}<input type="text" data-ff="name" value="${esc(f.name)}"></label><p class="hint">${TURNX.tx('Khối xoay từ biên dạng tiện (CAM › Thiết lập tiện). Sửa đường biên dạng ở tab Vẽ 2D (lớp “Biên dạng tiện”) — khối 3D và CAM tiện cập nhật theo.', 'Revolved from the turning profile. Edit the profile in the 2D tab (layer “Turn profile”) — the 3D solid and turning CAM follow.')}</p>`; return fh1(); };
}
