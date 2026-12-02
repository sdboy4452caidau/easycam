// EasyCAM — 3D / STEP feature recognition for Auto: top-view pockets, steps, holes (blind/through) with depths from the model,
// plus holes on the side faces (front/back/left/right) machined with A-index (4 axis) or 3+2 (5 axis).
'use strict';
const FEAT3D = {
  LAYER: 'Nhận dạng 3D',
  tris() { try { if (M3.ok && M3.allTris) { const t = M3.allTris(); if (t?.length) return t; } } catch (e) { }
    const a = []; P.feats.filter(f => f.on !== false && f.type === 'mesh' && f.pos?.length).forEach(f => { for (let i = 0; i < f.pos.length; i++) a.push(f.pos[i]); }); return new Float32Array(a); },
  bbox(t) { const b = { x0: 1e18, y0: 1e18, z0: 1e18, x1: -1e18, y1: -1e18, z1: -1e18 }; for (let i = 0; i < t.length; i += 3) { b.x0 = Math.min(b.x0, t[i]); b.x1 = Math.max(b.x1, t[i]); b.y0 = Math.min(b.y0, t[i + 1]); b.y1 = Math.max(b.y1, t[i + 1]); b.z0 = Math.min(b.z0, t[i + 2]); b.z1 = Math.max(b.z1, t[i + 2]); } return b; },
  // top-down height map (max z per cell centre); -1e9 = no material
  hmap(t, b, res) {
    const nx = Math.ceil((b.x1 - b.x0) / res) + 1, ny = Math.ceil((b.y1 - b.y0) / res) + 1, h = new Float32Array(nx * ny).fill(-1e9);
    for (let k = 0; k < t.length; k += 9) { const ax = t[k], ay = t[k + 1], az = t[k + 2], bx = t[k + 3], by = t[k + 4], bz = t[k + 5], cx = t[k + 6], cy = t[k + 7], cz = t[k + 8];
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-12) continue;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - b.x0) / res)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - b.x0) / res)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - b.y0) / res)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - b.y0) / res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = b.x0 + i * res, y = b.y0 + j * res, l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue; const z = l1 * az + l2 * bz + l3 * cz, id = j * nx + i; if (z > h[id]) h[id] = z; } }
    return { nx, ny, h, x0: b.x0, y0: b.y0, res };
  },
  // marching squares on a 0/1 grid (cell centres) → closed loops in world XY
  contours(M, nx, ny, x0, y0, res) {
    const v = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny) ? 0 : M[j * nx + i], segs = new Map(), key = p => Math.round(p.x * 1e3) + ',' + Math.round(p.y * 1e3), P_ = (i, j) => ({ x: x0 + i * res, y: y0 + j * res });
    const add = (a, b) => { const k = key(a); if (!segs.has(k)) segs.set(k, []); segs.get(k).push({ a, b }); };
    for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
      const c = v(i, j) | v(i + 1, j) << 1 | v(i + 1, j + 1) << 2 | v(i, j + 1) << 3; if (c === 0 || c === 15) continue;
      const B = P_(i + .5, j), Rr = P_(i + 1, j + .5), T = P_(i + .5, j + 1), L = P_(i, j + .5);
      const S = { 1: [[L, B]], 2: [[B, Rr]], 3: [[L, Rr]], 4: [[Rr, T]], 5: [[L, T], [Rr, B]], 6: [[B, T]], 7: [[L, T]], 8: [[T, L]], 9: [[T, B]], 10: [[B, L], [T, Rr]], 11: [[T, Rr]], 12: [[Rr, L]], 13: [[Rr, B]], 14: [[B, L]] }[c];
      S.forEach(([a, b]) => add(a, b)); }
    const loops = [], used = new Set();
    for (const [k0, list] of segs) for (const s0 of list) { if (used.has(s0)) continue; used.add(s0); const pts = [s0.a]; let cur = s0.b, guard = 0;
      while (guard++ < 1e6) { const k = key(cur); if (k === key(pts[0])) break; pts.push(cur); const nxt = (segs.get(k) || []).find(s => !used.has(s)); if (!nxt) break; used.add(nxt); cur = nxt.b; }
      if (pts.length > 3) loops.push(pts); }
    return loops;
  },
  simplify(pts, tol) { if (pts.length < 4) return pts; const dp = (a, b) => { let md = -1, mi = -1; const A = pts[a], B = pts[b], L = Math.hypot(B.x - A.x, B.y - A.y) || 1e-9; for (let i = a + 1; i < b; i++) { const d = Math.abs((B.x - A.x) * (A.y - pts[i].y) - (A.x - pts[i].x) * (B.y - A.y)) / L; if (d > md) { md = d; mi = i; } } return md > tol ? [...dp(a, mi).slice(0, -1), ...dp(mi, b)] : [A, B]; };
    const n = pts.length, h = Math.floor(n / 2); return [...dp(0, h).slice(0, -1), ...dp(h, n - 1)]; },
  area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; } return a / 2; },
  perim(p) { let l = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; l += Math.hypot(q.x - p[i].x, q.y - p[i].y); } return l; },
  circleOf(p, res = .3) { const A = Math.abs(this.area(p)), Pm = this.perim(p), c = p.reduce((s, q) => ({ x: s.x + q.x / p.length, y: s.y + q.y / p.length }), { x: 0, y: 0 }); const rs = p.map(q => Math.hypot(q.x - c.x, q.y - c.y)), rm = rs.reduce((a, b) => a + b, 0) / rs.length, dev = Math.max(...rs.map(r => Math.abs(r - rm)));
    const circ = 4 * Math.PI * A / (Pm * Pm); return circ > .75 && dev < Math.max(.12 * rm, res * 1.6) ? { c, r: Math.sqrt(A / Math.PI) } : null; },
  // connected regions of a mask (4-neighbour)
  regions(mask, nx, ny) { const lab = new Int32Array(nx * ny).fill(-1), out = []; for (let s = 0; s < mask.length; s++) { if (!mask[s] || lab[s] >= 0) continue; const st = [s], cells = []; lab[s] = out.length;
      while (st.length) { const c = st.pop(); cells.push(c); const i = c % nx, j = (c / nx) | 0; [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].forEach(([a, b]) => { if (a < 0 || b < 0 || a >= nx || b >= ny) return; const k = b * nx + a; if (mask[k] && lab[k] < 0) { lab[k] = out.length; st.push(k); } }); }
      out.push(cells); } return { out, lab }; },
  // analyse one height map: features below the top, recursive for deeper floors
  analyseMap(H, top, bot, tol = .05) {
    const { nx, ny, h, res } = H, feats = [], inPart = new Uint8Array(nx * ny), outside = new Uint8Array(nx * ny);
    // material footprint + outside (flood from border over empty cells)
    for (let k = 0; k < h.length; k++) inPart[k] = h[k] > -1e8 ? 1 : 0;
    const st = []; for (let i = 0; i < nx; i++) { st.push(i, (ny - 1) * nx + i); } for (let j = 0; j < ny; j++) { st.push(j * nx, j * nx + nx - 1); }
    while (st.length) { const c = st.pop(); if (outside[c] || inPart[c]) continue; outside[c] = 1; const i = c % nx, j = (c / nx) | 0; if (i > 0) st.push(c - 1); if (i < nx - 1) st.push(c + 1); if (j > 0) st.push(c - nx); if (j < ny - 1) st.push(c + nx); }
    const solid = new Uint8Array(nx * ny); for (let k = 0; k < h.length; k++) solid[k] = outside[k] ? 0 : 1;
    const outerLoops = this.contours(solid, nx, ny, H.x0, H.y0, res).map(p => this.simplify(p, res * .7)).sort((a, b) => Math.abs(this.area(b)) - Math.abs(this.area(a)));
    const walk = (cells, level, depthLevel) => {
      const mask = new Uint8Array(nx * ny); cells.forEach(c => { if (!outside[c] && (h[c] < level - tol)) mask[c] = 1; });
      const { out } = this.regions(mask, nx, ny);
      out.forEach(rc => { if (rc.length * res * res < Math.max(1, res * res * 6)) return;
        const through = rc.filter(c => h[c] < -1e8).length > rc.length * .5;
        const hist = new Map(); rc.forEach(c => { if (h[c] > -1e8) { const q = Math.round(h[c] / .05) * .05; hist.set(q, (hist.get(q) || 0) + 1); } });
        let floor = through ? bot : [...hist.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? bot; const thr = through || floor <= bot + tol; if (thr) floor = bot;
        const m2 = new Uint8Array(nx * ny); rc.forEach(c => m2[c] = 1);
        const lp = this.contours(m2, nx, ny, H.x0, H.y0, res).map(p => this.simplify(p, res * .7)).sort((a, b) => Math.abs(this.area(b)) - Math.abs(this.area(a)))[0]; if (!lp) return;
        const touchesOutside = rc.some(c => { const i = c % nx, j = (c / nx) | 0; return [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].some(([a, b]) => a < 0 || b < 0 || a >= nx || b >= ny || outside[b * nx + a]); });
        const circ = this.circleOf(lp, res);
        feats.push({ kind: circ ? 'hole' : touchesOutside ? 'step' : 'pocket', pts: lp, circle: circ, depth: +(top - floor).toFixed(3), floor, through: thr, area: rc.length * res * res, parentDepth: +(top - level).toFixed(3) });
        if (!thr && !circ) { const deeper = rc.filter(c => h[c] < floor - tol); if (deeper.length > 6) walk(deeper, floor, floor); }
      }); };
    walk([...Array(nx * ny).keys()], top, top);
    return { outer: outerLoops[0], feats };
  },
  // rotate triangles into a face frame (face becomes the top)
  faceTris(t, face, c) { const R = MAXP.rot({ orient: face }), o = new Float32Array(t.length); // local = c + R^T (w - c)
    for (let i = 0; i < t.length; i += 3) { const x = t[i] - c.x, y = t[i + 1] - c.y, z = t[i + 2] - c.z; o[i] = c.x + R[0][0] * x + R[1][0] * y + R[2][0] * z; o[i + 1] = c.y + R[0][1] * x + R[1][1] * y + R[2][1] * z; o[i + 2] = c.z + R[0][2] * x + R[1][2] * y + R[2][2] * z; } return o; },
  run() {
    const t = this.tris(); if (!t.length) throw new Error(LANG === 'en' ? 'No 3D model — import a STEP/STL or build one in 3D first' : 'Chưa có mô hình 3D — nhập STEP/STL hoặc dựng trong 3D trước');
    const b = this.bbox(t), res = clamp(Math.max(b.x1 - b.x0, b.y1 - b.y0) / 320, .1, 1.5), H = this.hmap(t, b, res), top = b.z1, bot = b.z0;
    const R = this.analyseMap(H, top, bot); R.bbox = b; R.res = res; R.thick = top - bot;
    // side faces: only enclosed round holes
    let c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 }; try { const sc = MAXP.center(CAMX.setup()); if (isFinite(sc.x)) c = sc; } catch (e) { } R.side = [];
    ['front', 'back', 'right', 'left'].forEach(face => { const ft = this.faceTris(t, face, c), fb = this.bbox(ft), r2 = clamp(Math.max(fb.x1 - fb.x0, fb.y1 - fb.y0) / 260, .1, 1.5), FH = this.hmap(ft, fb, r2), A = this.analyseMap(FH, fb.z1, fb.z0);
      A.feats.filter(f => f.kind === 'hole' && f.parentDepth < .06).forEach(f => R.side.push({ face, x: f.circle.c.x, y: f.circle.c.y, d: this.snapD(f.circle.r * 2), depth: f.through ? +(fb.z1 - fb.z0).toFixed(3) : f.depth, through: f.through, zf: fb.z1 })); });
    return R;
  },
  // write recognised loops as 2D entities on their own layer
  toDrawing(R) {
    let L = P.layers.find(l => l.name === this.LAYER); if (!L) { L = { id: uid('L'), name: this.LAYER, color: '#19d3b0', lw: 1, lt: 'solid', vis: true, lock: false }; P.layers.push(L); } L.vis = true;
    P.ents = P.ents.filter(e => e.layer !== L.id); const map = [];
    const pl = pts => { const e = { id: uid('e'), type: 'pline', layer: L.id, pts: pts.map(p => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4) })), closed: true }; P.ents.push(e); return e; };
    if (R.outer) map.push({ e: pl(R.outer), f: { kind: 'outer', depth: R.thick } });
    R.feats.forEach(f => { if (f.circle) { const d = this.snapD(f.circle.r * 2), e = { id: uid('e'), type: 'circle', layer: L.id, c: { x: +f.circle.c.x.toFixed(4), y: +f.circle.c.y.toFixed(4) }, r: d / 2 }; P.ents.push(e); map.push({ e, f }); } else map.push({ e: pl(f.pts), f }); });
    return { L, map };
  },
  snapD(d) { const tap = TAPS.find(t => Math.abs(t[2] - d) < .15); if (tap) return tap[2]; const inch = INCH?.DRILLS?.find?.(([, v]) => Math.abs(v * 25.4 - d) < .08); if (inch && P.units === 'in') return +(inch[1] * 25.4).toFixed(4); return Math.round(d * 10) / 10; }
};
// ---------- Auto: source "3D model / STEP" ----------
{
  const a0 = Auto.analyze.bind(Auto);
  Auto.analyze = function () {
    if (this.opt.src !== 'mesh') return a0();
    const R = FEAT3D.run(), { L, map } = FEAT3D.toDrawing(R), vis = P.layers.map(l => [l, l.vis]);
    P.layers.forEach(l => l.vis = l === L); let feats; try { this.opt.src = 'cad'; feats = a0(); } finally { this.opt.src = 'mesh'; vis.forEach(([l, v]) => l.vis = v); }
    const s = CAMX.setup(); s.partT = +R.thick.toFixed(3);
    const byId = new Map(map.map(m => [m.e.id, m.f]));
    feats.forEach(f => { if (f.type === 'outer') f.depth = R.thick; else if (f.loop?.ids?.length) { const g = byId.get(f.loop.ids[0]); if (g) { f.depth = g.depth; if (g.kind === 'step') f.n = f.n.replace(/^Hốc|^Pocket/, LANG === 'en' ? 'Step' : 'Bậc'); } }
      else if (f.holes?.length) { const g = map.find(m => m.f.circle && f.holes.some(h => Math.hypot(h.x - m.f.circle.c.x, h.y - m.f.circle.c.y) < R.res * 2)); if (g) { f.depth = g.f.through ? R.thick : g.f.depth; f.through = !!g.f.through; } } });
    // side holes
    const ax = MAXP.axes(s), groups = new Map(); R.side.forEach(h => { const k = h.face + '|' + h.d + '|' + h.depth; (groups.get(k) || groups.set(k, []).get(k)).push(h); });
    const FN = { front: LANG === 'en' ? 'front' : 'mặt trước', back: LANG === 'en' ? 'back' : 'mặt sau', right: LANG === 'en' ? 'right' : 'mặt phải', left: LANG === 'en' ? 'left' : 'mặt trái' };
    for (const [, hs] of groups) { const h0 = hs[0], tap = TAPS.find(t => Math.abs(t[2] - h0.d) < .15), ok = ax >= 5 || (ax === 4 && ['front', 'back'].includes(h0.face));
      feats.push({ id: uid('ft'), type: tap ? 'tapped' : h0.d > 13 ? 'bigHole' : 'hole', n: `${tap ? `Lỗ ren M${tap[0]}×${tap[1]}` : `Lỗ Ø${fmt(h0.d)}`} · ${FN[h0.face]}`, d: tap ? tap[2] : h0.d, tap, holes: hs.map(h => ({ x: h.x, y: h.y, d: h0.d })), size: `${hs.length} lỗ`, depth: h0.depth, through: h0.through, face: h0.face, zf: h0.zf, on: ok }); }
    const nSide = R.side.length;
    this.log = [LANG === 'en' ? `3D model: ${feats.length} features (top view + ${nSide} side holes) · thickness ${fmt(R.thick / UK(), 3)} · grid ${fmt(R.res / UK(), 3)}` : `Mô hình 3D: ${feats.length} đặc trưng (nhìn từ trên + ${nSide} lỗ mặt bên) · dày ${fmt(R.thick / UK(), 3)} · lưới ${fmt(R.res / UK(), 3)}`];
    if (nSide && ax < 4) this.log.push(LANG === 'en' ? 'Side holes need a 4/5-axis machine (or a second setup) — they are switched off' : 'Lỗ mặt bên cần máy 4/5 trục (hoặc lần gá thứ hai) — đã tắt');
    if (nSide && ax === 4) this.log.push(LANG === 'en' ? 'Left/right holes need 5 axes — front/back use A ±90°' : 'Lỗ mặt trái/phải cần 5 trục — mặt trước/sau dùng A ±90°');
    this.feats = feats; return feats;
  };
  const o0 = Auto.opFor.bind(Auto);
  Auto.opFor = function (p, setup) { const op = o0(p, setup), f = this.feats.find(x => x.id === p.feat); if (op.kind === 'adaptive' && !(op.load > 0 && op.load <= 45)) { const T = CAMX.tool(op.tool); op.load = 30; op.stepover = +((T?.d || 6) * .3).toFixed(3); } if (!f?.face) return op;
    const ax = MAXP.axes(setup), S = CAMX.stock(setup);
    if (ax >= 5) op.orient = f.face; else { op.orient = 'a'; op.idxA = f.face === 'front' ? -90 : 90; }
    Object.assign(op, { top: { ref: 'abs', off: f.zf }, bot: { ref: 'abs', off: f.zf - f.depth }, clear: Math.max(25, f.zf - S.z1 + 25), ret: Math.max(5, f.zf - S.z1 + 5) });
    return op; };
  const r0 = Auto.render.bind(Auto);
  Auto.render = function (el) { r0(el); const s = el.querySelector('[data-o="src"]'); if (s && !s.querySelector('option[value="mesh"]')) { s.insertAdjacentHTML('beforeend', `<option value="mesh" ${this.opt.src === 'mesh' ? 'selected' : ''}>${LANG === 'en' ? '3D model / STEP (auto recognise)' : 'Mô hình 3D / STEP (tự nhận dạng)'}</option>`); if (this.opt.src === 'mesh') s.value = 'mesh'; } };
  if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Nhận dạng 3D': '3D recognised' });
}
