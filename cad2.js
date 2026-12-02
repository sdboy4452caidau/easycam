// EasyCAM — 2D drawing pack: slot, ellipse, spline, 2D chamfer, text (any font, straight or on an arc), linear / circular patterns,
// tangent / concentric / coincident / fix constraints, driving dimensions, angle dimension, ISO 286 fits on dimensions,
// tangent snap and alignment tracking.
'use strict';
const ISOFIT = {
  R: [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500],
  IT: { 6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40], 7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63], 8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97], 9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155] },
  F: { f: [-6, -10, -13, -16, -20, -25, -30, -36, -43, -50, -56, -62, -68], g: [-2, -4, -5, -6, -7, -9, -10, -12, -14, -15, -17, -18, -20], k: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5], m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23], p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68] },
  LIST: ['H6', 'H7', 'H8', 'H9', 'h6', 'h7', 'h9', 'g6', 'f7', 'k6', 'm6', 'p6'],
  // returns [upper, lower] deviation in mm for nominal size D (mm)
  dev(fit, D) { const m = /^([A-Za-z])(\d+)$/.exec(fit || ''); if (!m) return null; const i = this.R.findIndex(r => D <= r); if (i < 0) return null; const it = this.IT[m[2]]?.[i]; if (it == null) return null; const L = m[1];
    let u, l; if (L === 'H') { l = 0; u = it; } else if (L === 'h') { u = 0; l = -it; } else if ('fg'.includes(L)) { u = this.F[L][i]; l = u - it; } else if ('kmp'.includes(L)) { l = this.F[L][i]; u = l + it; } else return null;
    return [u / 1000, l / 1000]; }
};
const CAD2 = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  p: { slotW: 10, cham: 1, nx: 4, dx: 20, ny: 1, dy: 20, nc: 6, ang: 360 },
  trk: [],
  MINE: ['slot', 'ellipse', 'spline', 'cham2', 'text', 'parr', 'pcirc', 'ctan', 'ccon', 'ccoin', 'cfix', 'dima', 'dimset'],
  PICK: ['cham2', 'ctan', 'ccon', 'ccoin', 'cfix', 'dima', 'dimset'],
  // ---------- geometry builders ----------
  slotEnts(a, b, w, layer) { const r = w / 2, u = V.norm(V.sub(b, a)), n = V.perp(u), an = Math.atan2(n.y, n.x), am = an + Math.PI;
    return [{ id: uid(), type: 'line', layer, p1: V.add(a, V.mul(n, r)), p2: V.add(b, V.mul(n, r)) }, { id: uid(), type: 'arc', layer, c: { ...b }, r, a0: normA(am), a1: normA(an) }, { id: uid(), type: 'line', layer, p1: V.sub(b, V.mul(n, r)), p2: V.sub(a, V.mul(n, r)) }, { id: uid(), type: 'arc', layer, c: { ...a }, r, a0: normA(an), a1: normA(am) }]; },
  ellPts(c, ax, b, N = 96) { const a = Math.hypot(ax.x, ax.y), t = Math.atan2(ax.y, ax.x), o = []; for (let i = 0; i < N; i++) { const s = i / N * TAU, x = a * Math.cos(s), y = b * Math.sin(s); o.push({ x: c.x + x * Math.cos(t) - y * Math.sin(t), y: c.y + x * Math.sin(t) + y * Math.cos(t) }); } return o; },
  spline(P0, closed) { const pts = closed ? P0.slice(0, -1) : P0, n = pts.length; if (n < 3) return P0.slice(); const g = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)], out = [];
    const seg = closed ? n : n - 1; for (let i = 0; i < seg; i++) { const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), L = Math.max(4, Math.ceil(V.dist(p1, p2) * View2.s / 6));
      const t0 = 0, t1 = t0 + Math.sqrt(V.dist(p0, p1) || 1e-6), t2 = t1 + Math.sqrt(V.dist(p1, p2) || 1e-6), t3 = t2 + Math.sqrt(V.dist(p2, p3) || 1e-6);
      for (let k = 0; k < L; k++) { const t = t1 + (t2 - t1) * k / L, A = (pa, pb, ta, tb) => V.add(V.mul(pa, (tb - t) / (tb - ta)), V.mul(pb, (t - ta) / (tb - ta))); const A1 = A(p0, p1, t0, t1), A2 = A(p1, p2, t1, t2), A3 = A(p2, p3, t2, t3), B1 = A(A1, A2, t0, t2), B2 = A(A2, A3, t1, t3); out.push(A(B1, B2, t1, t2)); } }
    if (!closed) out.push(pts[n - 1]); return out; },
  // ---------- text → outlines ----------
  fs(font, FS) { const m = /^(\d{3}|bold|normal)\s+(.*)$/.exec(font); return m ? `${m[1]} ${FS}px ${m[2]}` : `${FS}px ${font}`; },
  textLoops(str, font, hgt) {
    const FS = 160, cv = document.createElement('canvas'), cx = cv.getContext('2d'); cx.font = this.fs(font, FS); const capH = cx.measureText('H').actualBoundingBoxAscent || FS * 0.72, k = hgt / capH, glyphs = []; let xs = 0;
    for (const ch of [...str]) { const adv = cx.measureText(ch).width; if (ch.trim()) glyphs.push({ x: xs, adv, loops: this.glyph(ch, font, FS) }); xs += adv; }
    return { glyphs, width: xs, k };
  },
  glyph(ch, font, FS) {
    const pad = 8, c = document.createElement('canvas'), x = c.getContext('2d'); x.font = this.fs(font, FS); const m = x.measureText(ch), W = Math.ceil((m.actualBoundingBoxRight || m.width) + (m.actualBoundingBoxLeft || 0)) + pad * 2, asc = Math.ceil(m.actualBoundingBoxAscent || FS), desc = Math.ceil(m.actualBoundingBoxDescent || FS * .25), H = asc + desc + pad * 2;
    c.width = Math.max(4, W); c.height = Math.max(4, H); x.font = this.fs(font, FS); x.fillStyle = '#000'; x.textBaseline = 'alphabetic'; const ox = pad + (m.actualBoundingBoxLeft || 0), oy = pad + asc; x.fillText(ch, ox, oy);
    const d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 127;
    const E = new Map(), key = (i, j) => i + ',' + j, addE = (a, b) => { (E.get(key(...a)) || E.set(key(...a), []).get(key(...a))).push(b); };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (!on(i, j)) continue; // directed boundary edges, inside on the left (y down)
      if (!on(i, j - 1)) addE([i + 1, j], [i, j]); if (!on(i, j + 1)) addE([i, j + 1], [i + 1, j + 1]); if (!on(i - 1, j)) addE([i, j], [i, j + 1]); if (!on(i + 1, j)) addE([i + 1, j + 1], [i + 1, j]); }
    const loops = [];
    for (const [k0] of E) { while ((E.get(k0) || []).length) { const start = k0.split(',').map(Number); let cur = start, prev = null; const L = [];
        for (let g = 0; g < 1e6; g++) { const lst = E.get(key(...cur)); if (!lst || !lst.length) break; let ix = 0; if (lst.length > 1 && prev) { const dx = cur[0] - prev[0], dy = cur[1] - prev[1]; ix = lst.findIndex(n => (n[0] - cur[0]) * dy - (n[1] - cur[1]) * dx > 0); if (ix < 0) ix = 0; } const nx = lst.splice(ix, 1)[0]; L.push(cur); prev = cur; cur = nx; if (cur[0] === start[0] && cur[1] === start[1]) break; }
        if (L.length > 6) loops.push(L); } }
    return loops.map(L => { let p = L.map(([i, j]) => ({ x: i - ox, y: oy - j })); for (let it = 0; it < 2; it++) { const q = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; q.push(V.lerp(a, b, .25), V.lerp(a, b, .75)); }); p = q; }
      const s = IMG2DXF.dp(p.concat([p[0]]), 0.35); s.pop(); return s; }).filter(l => l.length > 2);
  },
  placeText(o) { // o: {text, font, h, at, mode:'line'|'arc', R, ang}
    const T = this.textLoops(o.text, o.font, o.h), k = T.k, out = [], tw = T.width * k;
    T.glyphs.forEach(g => g.loops.forEach(L => { out.push(L.map(p => { const x = (g.x + p.x) * k, y = p.y * k;
      if (o.mode === 'arc') { const R = o.R, th0 = Math.PI / 2 + tw / (2 * R), th = th0 - x / R, r = R + y; return { x: o.at.x + r * Math.cos(th), y: o.at.y + r * Math.sin(th) }; }
      const a = (o.ang || 0) * DEG; return { x: o.at.x + x * Math.cos(a) - y * Math.sin(a), y: o.at.y + x * Math.sin(a) + y * Math.cos(a) }; })); }));
    return out;
  },
  textDlg(at) {
    const T = this.tx, u = UK();
    UI.ask(T('Chữ khắc', 'Engraving text'), [{ k: 't', l: T('Nội dung', 'Text'), v: 'EASYCAM' }, { k: 'h', l: T('Cao chữ', 'Letter height') + (u > 1 ? ' (in)' : ' (mm)'), v: +(8 / u).toFixed(3) },
      { k: 'f', l: T('Phông', 'Font'), v: 'sans-serif', opts: { 'sans-serif': 'Sans', 'serif': 'Serif', 'monospace': 'Mono', '"Be Vietnam Pro", sans-serif': 'Be Vietnam Pro', 'Impact, sans-serif': 'Impact', '"Arial Black", sans-serif': 'Arial Black', 'cursive': T('Viết tay', 'Script') } },
      { k: 'b', l: T('Kiểu', 'Weight'), v: '700', opts: { '400': T('Thường', 'Regular'), '700': T('Đậm', 'Bold') } },
      { k: 'm', l: T('Bố trí', 'Layout'), v: 'line', opts: { line: T('Thẳng (điểm chạm = gốc trái)', 'Straight (tap = left baseline)'), arc: T('Theo cung (điểm chạm = tâm)', 'On an arc (tap = centre)') } },
      { k: 'R', l: T('Bán kính cung', 'Arc radius'), v: +(30 / u).toFixed(3) }, { k: 'a', l: T('Góc chữ thẳng (°)', 'Straight angle (°)'), v: 0 }], v => {
      if (!v.t?.trim()) return; const loops = this.placeText({ text: v.t, font: `${v.b} ${v.f}`, h: +v.h * u, at, mode: v.m, R: +v.R * u, ang: +v.a });
      if (!loops.length) return toast(T('Không dựng được chữ', 'Could not build the text'), 'err');
      let L = P.layers.find(l => /^(Chữ|Text)$/.test(l.name)); const g = uid('tx');
      edit2D(T('Chữ khắc', 'Text'), () => { if (!L) { L = { id: uid('L'), name: T('Chữ', 'Text'), color: '#ffd166', lw: 1, lt: 'solid', vis: true, lock: false }; P.layers.push(L); } loops.forEach(pts => P.ents.push({ id: uid(), type: 'pline', layer: L.id, closed: true, pts, grp: g })); });
      toast(T(`Đã tạo ${loops.length} đường bao chữ — dùng Phay hốc / Khắc V`, `${loops.length} outlines created — use Pocket or V-Carve`), 'ok'); });
  },
  // ---------- patterns ----------
  linArr() { const T = this.tx, u = UK(), p = this.p, ids = [...CAD.sel]; if (!ids.length) return toast(T('Chọn đối tượng trước', 'Select objects first'), 'err');
    UI.ask(T('Lặp mẫu thẳng', 'Linear pattern'), [{ k: 'nx', l: T('Số cột (X)', 'Columns (X)'), v: p.nx }, { k: 'dx', l: T('Khoảng X', 'Spacing X'), v: +(p.dx / u).toFixed(4) }, { k: 'ny', l: T('Số hàng (Y)', 'Rows (Y)'), v: p.ny }, { k: 'dy', l: T('Khoảng Y', 'Spacing Y'), v: +(p.dy / u).toFixed(4) }], v => {
      Object.assign(p, { nx: Math.max(1, Math.round(+v.nx)), ny: Math.max(1, Math.round(+v.ny)), dx: +v.dx * u, dy: +v.dy * u });
      edit2D(T('Lặp mẫu thẳng', 'Linear pattern'), () => { for (let j = 0; j < p.ny; j++) for (let i = 0; i < p.nx; i++) { if (!i && !j) continue; const d = { x: i * p.dx, y: j * p.dy }; ids.forEach(id => { const e = Doc.get(id); if (e) P.ents.push({ ...E.xform(e, q => V.add(q, d)), id: uid() }); }); } });
      toast(T(`Đã lặp ${p.nx}×${p.ny}`, `${p.nx}×${p.ny} pattern`), 'ok'); }); },
  circArr(c) { const T = this.tx, p = this.p, ids = [...CAD.sel];
    UI.ask(T('Lặp mẫu tròn', 'Circular pattern'), [{ k: 'n', l: T('Số phần tử (kể cả gốc)', 'Count (incl. original)'), v: p.nc }, { k: 'a', l: T('Tổng góc (°)', 'Total angle (°)'), v: p.ang }], v => {
      p.nc = Math.max(2, Math.round(+v.n)); p.ang = +v.a || 360; const st = (Math.abs(p.ang) >= 359.999 ? p.ang / p.nc : p.ang / (p.nc - 1)) * DEG;
      edit2D(T('Lặp mẫu tròn', 'Circular pattern'), () => { for (let i = 1; i < p.nc; i++) { const a = st * i; ids.forEach(id => { const e = Doc.get(id); if (e) P.ents.push({ ...E.xform(e, q => V.rot(q, c, a), a), id: uid() }); }); } });
      toast(T(`Đã lặp ${p.nc} phần tử`, `${p.nc} copies`), 'ok'); }); },
  // ---------- 2D chamfer ----------
  chamfer(A, B, d) { const r = lineLine(A.p1, A.p2, B.p1, B.p2); if (!r) return toast(this.tx('Hai đoạn song song', 'Lines are parallel'), 'err'); const I = r.p;
    edit2D(this.tx('Vát góc', 'Chamfer'), () => { const cut = e => { const near = V.dist(e.p1, I) < V.dist(e.p2, I) ? 'p1' : 'p2', far = near === 'p1' ? 'p2' : 'p1', u = V.norm(V.sub(e[far], I)); e[near] = V.add(I, V.mul(u, d)); return e[near]; };
      const a = cut(Doc.get(A.id)), b = cut(Doc.get(B.id)); P.ents.push({ id: uid(), type: 'line', layer: A.layer, p1: { ...a }, p2: { ...b } }); }); },
  // ---------- constraints & driving dimensions ----------
  refKeyNear(e, p) { let best = null, bd = 1e18; E.snaps(e).forEach(s => { if (!s.ref) return; const d = V.dist(s.p, p); if (d < bd) { bd = d; best = s.ref.k; } }); return best; },
  getRef(e, k) { return E.ref({ id: e.id, k }); },
  setRef(e, k, p) { const old = this.getRef(e, k); if (!old) return;
    if (k === 'p1' || k === 'p2' || k === 'p') e[k] = { ...p }; else if (k === 'c') e.c = { ...p }; else if (k[0] === 'v') e.pts[+k.slice(1)] = { ...p }; else if (k === 'a0' || k === 'a1') e[k] = normA(V.ang(e.c, p));
    if (['p1', 'p2'].includes(k) || k[0] === 'v') for (const o of P.ents) { if (o === e) continue; if (o.type === 'line') { if (V.eq(o.p1, old, 1e-5)) o.p1 = { ...p }; if (V.eq(o.p2, old, 1e-5)) o.p2 = { ...p }; } if (o.type === 'pline') o.pts = o.pts.map(q => V.eq(q, old, 1e-5) ? { ...p } : q); } },
  translate(e, d) { Object.assign(e, E.xform(e, q => V.add(q, d))); },
  solve() {
    let worst = 0; const fixed = new Map(); P.cons.filter(c => c.type === 'fix').forEach(c => { const e = Doc.get(c.a); if (e) fixed.set(e.id, c.snap); });
    for (const c of P.cons) { const A = Doc.get(c.a), B = c.b ? Doc.get(c.b) : null; if (!A) continue;
      if (c.type === 'conc' && B && A.c && B.c) { const e = V.dist(A.c, B.c); if (e > 1e-9) { worst = Math.max(worst, e); if (!fixed.has(B.id)) B.c = { ...A.c }; else A.c = { ...B.c }; } }
      if (c.type === 'coin' && B) { const pa = this.getRef(A, c.ka), pb = this.getRef(B, c.kb); if (pa && pb && V.dist(pa, pb) > 1e-9) { worst = Math.max(worst, V.dist(pa, pb)); if (!fixed.has(B.id)) this.setRef(B, c.kb, pa); else this.setRef(A, c.ka, pb); } }
      if (c.type === 'tan' && B) { let L = A.type === 'line' ? A : B.type === 'line' ? B : null, C = L === A ? B : A;
        if (L && C.c) { const pr = projSeg(C.c, L.p1, L.p2), n = V.sub(C.c, pr.p), dd = V.len ? V.len(n) : Math.hypot(n.x, n.y), e = Math.abs(dd - C.r); if (e > 1e-9) { worst = Math.max(worst, e); const u = dd > 1e-12 ? V.mul(n, 1 / dd) : V.perp(V.norm(V.sub(L.p2, L.p1))); if (!fixed.has(C.id)) C.c = V.add(pr.p, V.mul(u, C.r)); } }
        else if (A.c && B.c) { const dd = V.dist(A.c, B.c), ext = A.r + B.r, int = Math.abs(A.r - B.r), tgt = Math.abs(dd - ext) <= Math.abs(dd - int) ? ext : int, e = Math.abs(dd - tgt); if (e > 1e-9) { worst = Math.max(worst, e); const u = dd > 1e-12 ? V.norm(V.sub(B.c, A.c)) : { x: 1, y: 0 }; if (!fixed.has(B.id)) B.c = V.add(A.c, V.mul(u, tgt)); else A.c = V.sub(B.c, V.mul(u, tgt)); } } } }
    // driving dimensions
    for (const d of P.ents) { if (d.type !== 'dim' || d.drive == null || !(d.drive > 0 || d.kind === 'ang')) continue;
      if (d.kind === 'rad' || d.kind === 'dia') { const e = Doc.get(d.refs[0]?.id); if (!e || fixed.has(e.id)) continue; const r = d.kind === 'dia' ? d.drive / 2 : d.drive; if (Math.abs(e.r - r) > 1e-9) { worst = Math.max(worst, Math.abs(e.r - r)); e.r = r; } continue; }
      if (d.kind === 'ang') { const A = Doc.get(d.refs[0]?.id), B = Doc.get(d.refs[1]?.id), g = Dim.geom(d); if (!A || !B || !g || fixed.has(B.id)) continue; const err = (d.drive - g.val) * DEG; if (Math.abs(err) > 1e-9) { worst = Math.max(worst, Math.abs(err)); const rot = g.flip ? -err : err; B.p1 = V.rot(B.p1, g.c, rot); B.p2 = V.rot(B.p2, g.c, rot); } continue; }
      if (d.kind !== 'lin') continue; const [ra, rb] = d.refs; if (!rb?.id) continue; const a = E.ref(ra), b = E.ref(rb), eb = Doc.get(rb.id); if (!a || !b || !eb || fixed.has(eb.id)) continue;
      const u = d.axis === 'x' ? { x: Math.sign(b.x - a.x) || 1, y: 0 } : d.axis === 'y' ? { x: 0, y: Math.sign(b.y - a.y) || 1 } : V.norm(V.sub(b, a)), cur = d.axis === 'x' ? Math.abs(b.x - a.x) : d.axis === 'y' ? Math.abs(b.y - a.y) : V.dist(a, b), err = d.drive - cur;
      if (Math.abs(err) < 1e-9) continue; worst = Math.max(worst, Math.abs(err)); const delta = V.mul(u, err);
      if (ra.id === rb.id && eb.type === 'line') { this.setRef(eb, rb.k, V.add(b, delta)); continue; }
      if (eb.type === 'pline' && rb.k?.[0] === 'v') { const ax = d.axis || (Math.abs(u.x) > Math.abs(u.y) ? 'x' : 'y'), v0 = b[ax]; eb.pts = eb.pts.map(q => Math.abs(q[ax] - v0) < 1e-6 ? { ...q, [ax]: q[ax] + delta[ax] } : q); continue; }
      if (eb.type === 'line' && ra.id !== rb.id) { this.setRef(eb, rb.k, V.add(b, delta)); continue; }
      this.translate(eb, delta); }
    // fixed entities win
    fixed.forEach((snap, id) => { const e = Doc.get(id); if (e && snap) { const o = JSON.parse(snap); Object.keys(o).forEach(k => { if (k !== 'layer' && k !== 'id') e[k] = o[k]; }); } });
    return worst;
  },
  // ---------- angle dimension geometry ----------
  angGeom(d) { const A = Doc.get(d.refs[0]?.id), B = Doc.get(d.refs[1]?.id); if (!A || !B || A.type !== 'line' || B.type !== 'line') return null; const r0 = lineLine(A.p1, A.p2, B.p1, B.p2); if (!r0) return null; const I = r0.p, s = View2.s || 1, pos = d.pos || V.add(I, { x: 10, y: 10 });
    const u1 = V.norm(V.sub(A.p2, A.p1)), u2 = V.norm(V.sub(B.p2, B.p1)), pa = V.ang(I, pos); let best = null;
    for (const s1 of [1, -1]) for (const s2 of [1, -1]) { const a1 = Math.atan2(u1.y * s1, u1.x * s1), a2 = Math.atan2(u2.y * s2, u2.x * s2); for (const [x0, x1, fl] of [[a1, a2, false], [a2, a1, true]]) { const sw = sweepOf(x0, x1); if (sw <= Math.PI + 1e-9 && onArc(pa, x0, x1, 1e-7) && (!best || sw < best.sw)) best = { a0: x0, a1: x1, sw, flip: fl }; } }
    if (!best) return null; const r = Math.max(V.dist(I, pos), 4 / s), mid = best.a0 + best.sw / 2;
    return { kind: 'ang', c: I, r, a0: best.a0, a1: best.a1, flip: best.flip, d1: V.polar(I, r, best.a0), d2: V.polar(I, r, best.a1), tp: V.polar(I, r + 12 / s, mid), out: V.polar(I, r, mid), ang: 0, u: { x: 1, y: 0 }, val: best.sw / DEG }; },
  // ---------- dimension properties: value (driving), fit, tolerance ----------
  dimDlg(d) { const T = this.tx, g = Dim.geom(d); if (!g) return; const u = d.kind === 'ang' ? 1 : UK(), dig = u > 1 ? 4 : 3, dia = d.kind === 'dia' || (d.kind === 'lin');
    const fits = { '': T('— không —', '— none —') }; ISOFIT.LIST.forEach(f => fits[f] = f);
    UI.ask(T('Kích thước', 'Dimension'), [{ k: 'v', l: T('Giá trị', 'Value') + (d.kind === 'ang' ? ' (°)' : u > 1 ? ' (in)' : ' (mm)'), v: +(g.val / u).toFixed(dig) },
      { k: 'drv', l: T('Điều khiển hình (đổi số → hình đổi)', 'Driving (change value → geometry follows)'), v: d.drive != null ? '1' : '0', opts: { 0: T('Không — chỉ ghi', 'No — reference'), 1: T('Có', 'Yes') } },
      { k: 'fit', l: T('Lắp ghép ISO 286', 'ISO 286 fit'), v: d.fit || '', opts: fits },
      { k: 'tu', l: T('Sai lệch trên', 'Upper deviation') + (u > 1 ? ' (in)' : ' (mm)'), v: +((d.tolU || 0) / (d.kind === 'ang' ? 1 : UK())).toFixed(dig) }, { k: 'tl', l: T('Sai lệch dưới', 'Lower deviation') + (u > 1 ? ' (in)' : ' (mm)'), v: +((d.tolL || 0) / (d.kind === 'ang' ? 1 : UK())).toFixed(dig) }], v => {
      const val = +v.v * u, k = d.kind === 'ang' ? 1 : UK(); edit2D(T('Sửa kích thước', 'Edit dimension'), () => { const e = Doc.get(d.id); e.drive = v.drv === '1' && val > 0 ? val : undefined; e.fit = v.fit || undefined;
        if (e.fit && e.kind !== 'ang') { const dv = ISOFIT.dev(e.fit, val); if (dv) { e.tolU = dv[0]; e.tolL = dv[1]; } } else { e.tolU = +v.tu * k || 0; e.tolL = +v.tl * k || 0; } });
      CAD.draw(); }); },
  // ---------- snaps ----------
  tanPts(base, e) { const d = V.dist(base, e.c); if (d <= e.r + 1e-9) return []; const a = V.ang(e.c, base), b = Math.acos(e.r / d); return [V.polar(e.c, e.r, a + b), V.polar(e.c, e.r, a - b)].filter(p => e.type === 'circle' || onArc(V.ang(e.c, p), e.a0, e.a1, 1e-7)); }
};
Object.assign(Snap, { tan: true, track: true });
Object.assign(ICONS, {
  slot: '<rect x="3" y="8" width="18" height="8" rx="4"/><circle cx="7" cy="12" r=".8" class="d"/><circle cx="17" cy="12" r=".8" class="d"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="5.5"/><circle cx="12" cy="12" r=".9" class="d"/>',
  spline: '<path d="M3 17c3-9 6-9 9-3s6 6 9-4"/><circle cx="3" cy="17" r="1.3" class="d"/><circle cx="21" cy="10" r="1.3" class="d"/>',
  cham2: '<path d="M4 20V9l5-5h11"/><path d="M4 9l5-5" class="d"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  parr: '<rect x="3" y="3" width="5" height="5"/><rect x="10" y="3" width="5" height="5" class="d"/><rect x="17" y="3" width="4" height="5" class="d"/><rect x="3" y="12" width="5" height="5" class="d"/><rect x="10" y="12" width="5" height="5" class="d"/>',
  pcirc: '<circle cx="12" cy="12" r="7" stroke-dasharray="2 2"/><circle cx="12" cy="5" r="1.8"/><circle cx="19" cy="12" r="1.8" class="d"/><circle cx="12" cy="19" r="1.8" class="d"/><circle cx="5" cy="12" r="1.8" class="d"/>',
  ctan: '<circle cx="12" cy="10" r="6"/><path d="M3 16h18"/>', ccon: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".9" class="d"/>',
  ccoin: '<path d="M3 20l9-8M12 12l9-8"/><circle cx="12" cy="12" r="2" class="d"/>', cfix: '<rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 016 0v3"/>',
  dima: '<path d="M4 20h16M4 20l12-12"/><path d="M12 20a8 8 0 00-2.5-5.8" class="d"/>', dimset: '<path d="M3 12h18M3 9v6M21 9v6"/><path d="M9 6h6" class="d"/>',
  s_tan: '<circle cx="12" cy="11" r="6"/><path d="M3 17h18"/>', s_track: '<path d="M3 12h18M12 3v18" stroke-dasharray="2 2"/><circle cx="12" cy="12" r="2"/>'
});
Object.assign(I18N, { 'Rãnh': 'Slot', 'Elip': 'Ellipse', 'Spline': 'Spline', 'Vát góc': 'Chamfer', 'Chữ': 'Text', 'Lặp thẳng': 'Linear pattern', 'Lặp tròn': 'Circular pattern', 'Tiếp tuyến': 'Tangent', 'Đồng tâm': 'Concentric', 'Trùng điểm': 'Coincident', 'Cố định': 'Fix', 'Góc': 'Angle', 'Sửa / điều khiển': 'Edit / drive', 'Gióng': 'Tracking' });
{
  const T = (id, n, ic) => ({ id, n, ic, act: () => CAD.setTool(id), on: () => CAD.tool === id });
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws !== 'cad') return G; const f = id => G.find(g => g.id === id), has = (g, id) => g?.items.some(x => x.id === id);
    const dr = f('draw'); if (dr && !has(dr, 'slot')) dr.items.push(T('slot', 'Rãnh', 'slot'), T('ellipse', 'Elip', 'ellipse'), T('spline', 'Spline', 'spline'), T('text', 'Chữ', 'text'));
    const md = f('mod'); if (md && !has(md, 'cham2')) md.items.splice(md.items.findIndex(x => x.id === 'fillet') + 1, 0, T('cham2', 'Vát góc', 'cham2')), md.items.push({ id: 'parr', n: 'Lặp thẳng', ic: 'parr', act: () => CAD2.linArr(), on: () => false }, T('pcirc', 'Lặp tròn', 'pcirc'));
    const cs = f('cons'); if (cs && !has(cs, 'ctan')) cs.items.splice(cs.items.length - 1, 0, T('ctan', 'Tiếp tuyến', 'ctan'), T('ccon', 'Đồng tâm', 'ccon'), T('ccoin', 'Trùng điểm', 'ccoin'), T('cfix', 'Cố định', 'cfix'));
    const dm = f('dims'); if (dm && !has(dm, 'dima')) dm.items.splice(3, 0, T('dima', 'Góc', 'dima'), T('dimset', 'Sửa / điều khiển', 'dimset'));
    const sn = f('snap'); if (sn && !has(sn, 'snap_tan')) sn.items.splice(sn.items.length - 2, 0, ...[['tan', 'Tiếp tuyến', 's_tan'], ['track', 'Gióng', 's_track']].map(([k, n, ic]) => ({ id: 'snap_' + k, n, ic, act: () => { Snap[k] = !Snap[k]; UI.syncTools(); UI.snapBar?.(); }, tog: true, on: () => Snap[k] })));
    return G; };
  // snapping: tangent + tracking
  const cs0 = CAD.computeSnap.bind(CAD);
  CAD.computeSnap = function (w) { let best = cs0(w); if (['select', 'pan', 'trim', 'extend', 'erase', 'explode'].includes(this.tool)) return best; const tol = 14 / View2.s;
    const base = this.st.pts?.[this.st.pts.length - 1] || this.st.base;
    if (Snap.tan && base && (!best || best.k === 'perp')) { let bd = best ? V.dist(best.p, w) : tol; for (const e of P.ents) { if (!(e.type === 'circle' || e.type === 'arc') || !Doc.layer(e.layer).vis) continue; for (const p of CAD2.tanPts(base, e)) { const d = V.dist(p, w); if (d < bd) { bd = d; best = { p, k: 'tan' }; } } } }
    if (best && ['end', 'mid', 'cen', 'int'].includes(best.k)) { const t = CAD2.trk; if (!t.some(q => V.dist(q, best.p) < 1e-6)) { t.push({ ...best.p }); if (t.length > 4) t.shift(); } return best; }
    if (!best && Snap.track && CAD2.trk.length) { let gx = null, gy = null; for (const q of CAD2.trk) { if (Math.abs(w.x - q.x) < tol * .6 && (!gx || Math.abs(w.x - q.x) < Math.abs(w.x - gx.x))) gx = q; if (Math.abs(w.y - q.y) < tol * .6 && (!gy || Math.abs(w.y - q.y) < Math.abs(w.y - gy.y))) gy = q; }
      if (gx || gy) return { p: { x: gx ? gx.x : w.x, y: gy ? gy.y : w.y }, k: 'track', g: [gx, gy].filter(Boolean) }; }
    return best; };
  const sg0 = CAD.drawSnapGlyph.bind(CAD);
  CAD.drawSnapGlyph = function (c, sp) { if (sp.k !== 'tan' && sp.k !== 'track') return sg0(c, sp); const p = this.w2s(sp.p), r = 7, acc = Theme.css('--acc2'); c.strokeStyle = acc; c.lineWidth = 2; c.beginPath();
    if (sp.k === 'tan') { c.arc(p.x, p.y - 2, r - 1, 0, TAU); c.moveTo(p.x - r - 2, p.y + r - 1); c.lineTo(p.x + r + 2, p.y + r - 1); c.stroke(); }
    else { c.stroke(); c.save(); c.setLineDash([4, 4]); c.lineWidth = 1; c.beginPath(); sp.g.forEach(q => { const a = this.w2s(q); c.moveTo(a.x, a.y); c.lineTo(p.x, p.y); }); c.stroke(); c.restore(); c.beginPath(); c.moveTo(p.x - r, p.y); c.lineTo(p.x + r, p.y); c.moveTo(p.x, p.y - r); c.lineTo(p.x, p.y + r); c.stroke(); }
    c.font = '600 11px "Be Vietnam Pro",sans-serif'; c.fillStyle = acc; c.textAlign = 'left'; c.fillText(sp.k === 'tan' ? L('Tiếp tuyến') : L('Gióng'), p.x + 11, p.y + 18); };
  // tool clicks
  const ck0 = CAD.click.bind(CAD);
  CAD.click = function (x, y, e) { const t = this.tool; if (!CAD2.MINE.includes(t)) return ck0(x, y, e); const raw = this.s2w(x, y), w = this.wm, s = this.st, layer = P.cur, TX = CAD2.tx;
    const pk = f => this.pick(raw, f), circ = q => q.type === 'circle' || q.type === 'arc';
    switch (t) {
      case 'slot': (s.pts ||= []).push(w); if (s.pts.length === 2) { if (V.dist(s.pts[0], s.pts[1]) > 1e-9) { const es = CAD2.slotEnts(s.pts[0], s.pts[1], CAD2.p.slotW, layer); edit2D(TX('Vẽ rãnh', 'Slot'), () => P.ents.push(...es)); } this.st = {}; } break;
      case 'ellipse': (s.pts ||= []).push(w); if (s.pts.length === 3) { const [c0, a] = s.pts, ax = V.sub(a, c0), L0 = Math.hypot(ax.x, ax.y); if (L0 > 1e-9) { const n = V.perp(V.mul(ax, 1 / L0)), b = Math.max(1e-3, Math.abs(V.dot(V.sub(w, c0), n))); edit2D(TX('Vẽ elip', 'Ellipse'), () => P.ents.push({ id: uid(), type: 'pline', layer, closed: true, pts: CAD2.ellPts(c0, ax, b) })); } this.st = {}; } break;
      case 'spline': { const pts = (s.pts ||= []); if (pts.length > 2 && V.dist(w, pts[0]) < 10 / View2.s) { pts.push({ ...pts[0] }); CAD2.finishSpline(true); return; } if (pts.length && V.dist(w, pts[pts.length - 1]) < 4 / View2.s) { CAD2.finishSpline(false); return; } pts.push(w); break; }
      case 'cham2': { const h = pk(q => q.type === 'line'); if (!h) break; if (!s.first) { s.first = h; break; } if (h.id !== s.first.id) CAD2.chamfer(s.first, h, CAD2.p.cham); this.st = {}; break; }
      case 'text': this.st = {}; CAD2.textDlg(w); break;
      case 'pcirc': if (!this.sel.size) { toast(TX('Chọn đối tượng trước (công cụ Chọn)', 'Select objects first'), 'err'); break; } CAD2.circArr(w); this.st = {}; break;
      case 'ctan': case 'ccon': { const h = pk(q => t === 'ccon' ? circ(q) : (q.type === 'line' || circ(q))); if (!h) break; if (!s.first) { s.first = h; break; } if (h.id !== s.first.id) edit2D(TX('Ràng buộc', 'Constraint'), () => P.cons.push({ id: uid('c'), type: t === 'ctan' ? 'tan' : 'conc', a: s.first.id, b: h.id })); this.st = {}; break; }
      case 'ccoin': { const h = pk(q => ['line', 'pline', 'arc', 'circle', 'point'].includes(q.type)); if (!h) break; const k = CAD2.refKeyNear(h, raw); if (!k) break; if (!s.first) { s.first = { id: h.id, k }; break; } if (h.id !== s.first.id) edit2D(TX('Ràng buộc', 'Constraint'), () => P.cons.push({ id: uid('c'), type: 'coin', a: s.first.id, ka: s.first.k, b: h.id, kb: k })); this.st = {}; break; }
      case 'cfix': { const h = pk(q => q.type !== 'dim'); if (h) edit2D(TX('Cố định', 'Fix'), () => P.cons.push({ id: uid('c'), type: 'fix', a: h.id, snap: JSON.stringify(h) })); break; }
      case 'dima': { if (s.second) { const d = { id: uid(), type: 'dim', layer: dimLayer(), kind: 'ang', refs: [{ id: s.first.id }, { id: s.second.id }], pos: w }; edit2D(TX('Ghi kích thước góc', 'Angle dimension'), () => P.ents.push(d)); this.st = {}; break; }
        const h = pk(q => q.type === 'line'); if (!h) break; if (!s.first) s.first = h; else if (h.id !== s.first.id) { if (!lineLine(s.first.p1, s.first.p2, h.p1, h.p2)) toast(TX('Hai đoạn song song', 'Lines are parallel'), 'err'); else s.second = h; } break; }
      case 'dimset': { const h = pk(q => q.type === 'dim'); if (h) CAD2.dimDlg(h); break; }
    }
    UI.prompt(this.promptText()); this.draw(); };
  CAD2.finishSpline = function (closed) { const s = CAD.st; if (s.pts?.length > 1) { const pts = CAD2.spline(s.pts, closed); edit2D(CAD2.tx('Vẽ spline', 'Spline'), () => P.ents.push({ id: uid(), type: 'pline', layer: P.cur, closed: !!closed, pts: closed ? pts.slice(0, -1) : pts, spl: s.pts.map(p => ({ ...p })) })); } CAD.st = {}; UI.prompt(CAD.promptText()); CAD.draw(); };
  const ty0 = CAD.typed.bind(CAD);
  CAD.typed = function (str) { const t = this.tool, v = String(str).trim(), k = UK(); if (t === 'spline' && !v) return CAD2.finishSpline(false);
    if (t === 'slot' && /^-?[\d.]+$/.test(v) && !this.st.pts?.length) { CAD2.p.slotW = Math.abs(+v) * k; UI.prompt(this.promptText()); return; }
    if (t === 'cham2' && /^-?[\d.]+$/.test(v)) { CAD2.p.cham = Math.abs(+v) * k; UI.prompt(this.promptText()); return; }
    if (t === 'ellipse' && /^-?[\d.]+$/.test(v) && this.st.pts?.length === 2) { const [c0, a] = this.st.pts, ax = V.sub(a, c0); edit2D(CAD2.tx('Vẽ elip', 'Ellipse'), () => P.ents.push({ id: uid(), type: 'pline', layer: P.cur, closed: true, pts: CAD2.ellPts(c0, ax, Math.abs(+v) * k) })); this.st = {}; UI.prompt(this.promptText()); return this.draw(); }
    return ty0(str); };
  const mv0 = CAD.move.bind(CAD);
  CAD.move = function (x, y, e) { mv0(x, y, e); if (CAD2.PICK.includes(this.tool)) { this.hover = this.pick(this.s2w(x, y), this.tool === 'dimset' ? q => q.type === 'dim' : q => q.type !== 'dim'); this.draw(); } };
  const pt0 = CAD.promptText.bind(CAD);
  CAD.promptText = function () { const t = this.tool, s = this.st, TX = CAD2.tx, u = UK(), un = u > 1 ? 'in' : 'mm', v = x => fmt(x / u, u > 1 ? 4 : 3);
    const M = { slot: s.pts ? TX('Tâm cuối rãnh', 'Second centre') : TX(`Tâm đầu rãnh · rộng ${v(CAD2.p.slotW)} ${un} (gõ số để đổi)`, `First centre · width ${v(CAD2.p.slotW)} ${un} (type to change)`),
      ellipse: !s.pts ? TX('Tâm elip', 'Ellipse centre') : s.pts.length === 1 ? TX('Đầu trục lớn', 'End of major axis') : TX('Bán trục nhỏ (chạm hoặc gõ số)', 'Minor radius (tap or type)'),
      spline: s.pts ? TX('Điểm tiếp · chạm lại điểm cuối hoặc Enter để xong · chạm điểm đầu để đóng', 'Next point · tap the last point again or Enter to finish · tap the first point to close') : TX('Điểm đầu spline', 'First spline point'),
      cham2: s.first ? TX('Chọn đoạn thẳng thứ hai', 'Pick the second line') : TX(`Chọn đoạn thẳng thứ nhất · vát ${v(CAD2.p.cham)} ${un} (gõ số để đổi)`, `Pick the first line · chamfer ${v(CAD2.p.cham)} ${un} (type to change)`),
      text: TX('Chạm điểm đặt chữ (gốc trái hoặc tâm cung)', 'Tap where the text goes (left baseline or arc centre)'), pcirc: TX('Chạm tâm lặp tròn', 'Tap the pattern centre'),
      ctan: s.first ? TX('Chọn đối tượng thứ hai (sẽ tiếp xúc)', 'Pick the second object (made tangent)') : TX('Chọn đoạn thẳng / đường tròn', 'Pick a line or circle'), ccon: s.first ? TX('Chọn đường tròn thứ hai (dời về cùng tâm)', 'Pick the second circle') : TX('Chọn đường tròn / cung gốc', 'Pick the reference circle'),
      ccoin: s.first ? TX('Chạm gần điểm thứ hai (sẽ dời vào điểm thứ nhất)', 'Tap near the second point') : TX('Chạm gần điểm gốc', 'Tap near the reference point'), cfix: TX('Chạm đối tượng để cố định vị trí', 'Tap an object to fix it'),
      dima: s.second ? TX('Chạm vị trí cung kích thước', 'Place the arc') : s.first ? TX('Chọn đoạn thẳng thứ hai', 'Pick the second line') : TX('Chọn đoạn thẳng thứ nhất', 'Pick the first line'), dimset: TX('Chạm kích thước để sửa số, đặt điều khiển, lắp ghép H7…', 'Tap a dimension to edit, drive, add a fit…') };
    return M[t] ?? pt0(); };
  const pv0 = CAD.drawPreview.bind(CAD);
  CAD.drawPreview = function (c, acc) { const t = this.tool, s = this.st, w = this.wm, ws = p => this.w2s(p); if (!CAD2.MINE.includes(t)) return pv0(c, acc);
    c.save(); c.strokeStyle = acc; c.lineWidth = 1.4; c.setLineDash([6, 4]); c.beginPath(); const poly = (pts, cl) => pts.forEach((p, i) => { const q = ws(p); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }) || (cl && c.closePath());
    if (t === 'slot' && s.pts?.[0] && V.dist(s.pts[0], w) > 1e-9) { CAD2.slotEnts(s.pts[0], w, CAD2.p.slotW, P.cur).forEach(e => { if (e.type === 'line') poly([e.p1, e.p2]); else { const p = ws(e.c); c.moveTo(p.x + e.r * View2.s * Math.cos(-e.a0), p.y + e.r * View2.s * Math.sin(-e.a0)); c.arc(p.x, p.y, e.r * View2.s, -e.a0, -e.a1, true); } }); }
    if (t === 'ellipse' && s.pts?.length === 1) poly([s.pts[0], w]);
    if (t === 'ellipse' && s.pts?.length === 2) { const ax = V.sub(s.pts[1], s.pts[0]), L0 = Math.hypot(ax.x, ax.y); if (L0 > 1e-9) { const n = V.perp(V.mul(ax, 1 / L0)); poly(CAD2.ellPts(s.pts[0], ax, Math.max(1e-3, Math.abs(V.dot(V.sub(w, s.pts[0]), n)))).concat([V.add(s.pts[0], ax)])); } }
    if (t === 'spline' && s.pts?.length) { poly(CAD2.spline([...s.pts, w], false)); c.stroke(); c.setLineDash([]); c.fillStyle = acc; [...s.pts].forEach(p => { const q = ws(p); c.fillRect(q.x - 3, q.y - 3, 6, 6); }); }
    if (t === 'dima' && s.second) { const g = CAD2.angGeom({ refs: [{ id: s.first.id }, { id: s.second.id }], pos: w }); if (g) { const p = ws(g.c); c.moveTo(p.x + g.r * View2.s * Math.cos(-g.a0), p.y + g.r * View2.s * Math.sin(-g.a0)); c.arc(p.x, p.y, g.r * View2.s, -g.a0, -g.a1, true); c.stroke(); c.fillStyle = acc; c.font = '600 12px "JetBrains Mono",monospace'; const tp = ws(g.tp); c.fillText(fmt(g.val, 2) + '°', tp.x, tp.y); } }
    c.stroke(); c.restore(); };
  // constraint glyphs
  const dc0 = CAD.drawCons.bind(CAD);
  CAD.drawCons = function (c) { const keep = P.cons; P.cons = keep.filter(k => ['hor', 'ver', 'par', 'perp', 'eq'].includes(k.type)); try { dc0(c); } finally { P.cons = keep; }
    const sym = { tan: 'T', conc: '◎', coin: '•', fix: '⚓' }; c.font = '700 10px "Be Vietnam Pro",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    keep.forEach(k => { if (!sym[k.type]) return; [k.a, k.b].filter(Boolean).forEach((id, j) => { const e = Doc.get(id); if (!e) return; const B = E.bbox(e), m = this.w2s({ x: (B.x0 + B.x1) / 2, y: B.y1 }), p = { x: m.x + j * 18, y: m.y - 12 };
      c.fillStyle = Theme.css('--panel2'); c.beginPath(); c.arc(p.x, p.y, 8, 0, TAU); c.fill(); c.fillStyle = Theme.css('--acc2'); c.fillText(sym[k.type], p.x, p.y + .5); }); }); };
  // dimensions: angle kind, fit text, driven marker
  const dg0 = Dim.geom.bind(Dim); Dim.geom = function (d) { return d.kind === 'ang' ? CAD2.angGeom(d) : dg0(d); };
  const dt0 = Dim.text.bind(Dim);
  Dim.text = function (d, g) { if (d.textOverride) return d.textOverride; let t;
    if (d.kind === 'ang') { t = fmt(g.val, 2) + '°'; if (d.tolU || d.tolL) t += ` +${fmt(d.tolU || 0, 2)}/${fmt(d.tolL || 0, 2)}°`; }
    else if (d.fit) { const k = UK(), dg = k > 1 ? 4 : 3; t = dt0({ ...d, tolU: 0, tolL: 0 }, g) + ' ' + d.fit + ` (${(d.tolU || 0) >= 0 ? '+' : ''}${fmt((d.tolU || 0) / k, dg)}/${(d.tolL || 0) >= 0 ? '+' : ''}${fmt((d.tolL || 0) / k, dg)})`; }
    else t = dt0(d, g);
    return d.drive != null ? t + ' ◆' : t; };
  const dd0 = CAD.drawDim.bind(CAD);
  CAD.drawDim = function (c, d) { if (d.kind !== 'ang') return dd0(c, d); const g = Dim.geom(d); if (!g) return; const p = this.w2s(g.c), R = g.r * View2.s;
    c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, R, -g.a0, -g.a1, true); c.stroke();
    const arrow = (a, sgn) => { const T = this.w2s(V.polar(g.c, g.r, a)), tx = -Math.sin(a) * sgn, ty = Math.cos(a) * sgn, u = { x: tx, y: -ty }, n = { x: -u.y, y: u.x }, L0 = 10, Wd = 3.2; c.moveTo(T.x, T.y); c.lineTo(T.x - u.x * L0 + n.x * Wd, T.y - u.y * L0 + n.y * Wd); c.lineTo(T.x - u.x * L0 - n.x * Wd, T.y - u.y * L0 - n.y * Wd); c.closePath(); };
    c.beginPath(); arrow(g.a0, -1); arrow(g.a1, 1); c.fill();
    const T = this.w2s(g.tp), txt = Dim.text(d, g); c.save(); c.font = '600 12px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; const tw = c.measureText(txt).width; c.fillStyle = Theme.css('--canvas'); c.fillRect(T.x - tw / 2 - 3, T.y - 8, tw + 6, 16); c.fillStyle = c.strokeStyle; c.fillText(txt, T.x, T.y); c.restore(); };
  // solver
  const sv0 = Solver.solve.bind(Solver);
  Solver.solve = function () { for (let i = 0; i < 12; i++) { sv0(); Doc.reindex(); if (CAD2.solve() < 1e-7) break; } };
  // DXF export of angle dims: skip (handled as reference only)
}
