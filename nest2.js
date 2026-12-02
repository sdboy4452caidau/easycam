// EasyCAM — Nesting v2: popular-part library, tab type (break / mill), auto & manual tab positions,
// interactive sheet editor (move / rotate / duplicate / delete / add) and cutting-path simulation with lead-in/out.
'use strict';
const NLIB = (() => {
  const C = (x, y, r) => arcPts({ x, y }, Math.max(r, .1), 0, TAU, .15).slice(0, -1);
  const RR = (x0, y0, w, h, r) => { r = Math.max(0, Math.min(r, w / 2 - .01, h / 2 - .01)); if (r <= .01) return [{ x: x0, y: y0 }, { x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h }];
    const o = [], cn = [[x0 + w - r, y0 + r, -Math.PI / 2], [x0 + w - r, y0 + h - r, 0], [x0 + r, y0 + h - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]];
    cn.forEach(([cx, cy, a]) => { for (let i = 0; i <= 8; i++) { const t = a + i / 8 * Math.PI / 2; o.push({ x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) }); } }); return o; };
  const SL = (x1, y1, x2, y2, r) => { const a = Math.atan2(y2 - y1, x2 - x1), o = []; for (let i = 0; i <= 12; i++) { const t = a - Math.PI / 2 + i / 12 * Math.PI; o.push({ x: x2 + r * Math.cos(t), y: y2 + r * Math.sin(t) }); } for (let i = 0; i <= 12; i++) { const t = a + Math.PI / 2 + i / 12 * Math.PI; o.push({ x: x1 + r * Math.cos(t), y: y1 + r * Math.sin(t) }); } return o; };
  return {
    base4: { n: 'Bản mã 4 lỗ', en: 'Base plate 4 holes', v: { W: 200, H: 200, d: 18, e: 30, R: 0 }, g: v => [RR(0, 0, v.W, v.H, v.R), C(v.e, v.e, v.d / 2), C(v.W - v.e, v.e, v.d / 2), C(v.W - v.e, v.H - v.e, v.d / 2), C(v.e, v.H - v.e, v.d / 2)] },
    flange: { n: 'Mặt bích', en: 'Flange', v: { OD: 160, ID: 80, n: 6, PCD: 125, d: 14 }, g: v => [C(0, 0, v.OD / 2), ...(v.ID > 0 ? [C(0, 0, v.ID / 2)] : []), ...Array.from({ length: Math.max(0, Math.round(v.n)) }, (_, i) => C(v.PCD / 2 * Math.cos(i * TAU / v.n), v.PCD / 2 * Math.sin(i * TAU / v.n), v.d / 2))] },
    gusset: { n: 'Gân tam giác', en: 'Gusset', v: { a: 120, b: 120, c: 15 }, g: v => [[{ x: v.c, y: 0 }, { x: v.a, y: 0 }, { x: 0, y: v.b }, { x: 0, y: v.c }]] },
    lug: { n: 'Tai cẩu', en: 'Lifting lug', v: { W: 100, H: 130, d: 32 }, g: v => { const r = v.W / 2, cy = v.H - r, o = [{ x: 0, y: 0 }, { x: v.W, y: 0 }]; for (let i = 0; i <= 24; i++) { const t = i / 24 * Math.PI; o.push({ x: r + r * Math.cos(t), y: cy + r * Math.sin(t) }); } return [o, C(r, cy, v.d / 2)]; } },
    washer: { n: 'Long đen', en: 'Washer', v: { OD: 50, ID: 22 }, g: v => [C(0, 0, v.OD / 2), C(0, 0, v.ID / 2)] },
    lbrk: { n: 'Ke chữ L', en: 'L bracket', v: { A: 120, B: 80, w: 30, d: 9 }, g: v => [[{ x: 0, y: 0 }, { x: v.A, y: 0 }, { x: v.A, y: v.w }, { x: v.w, y: v.w }, { x: v.w, y: v.B }, { x: 0, y: v.B }], C(v.A - v.w / 2, v.w / 2, v.d / 2), C(v.w / 2, v.B - v.w / 2, v.d / 2)] },
    slotb: { n: 'Pát lỗ oval', en: 'Slotted strap', v: { W: 140, H: 50, L: 30, sw: 10, R: 6 }, g: v => [RR(0, 0, v.W, v.H, v.R), SL(v.W * .22 - v.L / 2, v.H / 2, v.W * .22 + v.L / 2, v.H / 2, v.sw / 2), SL(v.W * .78 - v.L / 2, v.H / 2, v.W * .78 + v.L / 2, v.H / 2, v.sw / 2)] },
    hex: { n: 'Tấm lục giác', en: 'Hex plate', v: { S: 80, d: 20 }, g: v => { const R = v.S / Math.sqrt(3); return [Array.from({ length: 6 }, (_, i) => ({ x: R * Math.cos(i * Math.PI / 3), y: R * Math.sin(i * Math.PI / 3) })), ...(v.d > 0 ? [C(0, 0, v.d / 2)] : [])]; } },
    cover: { n: 'Nắp hộp điện', en: 'Enclosure cover', v: { W: 250, H: 180, R: 8, d: 6, e: 10, vents: 4 }, g: v => { const o = [RR(0, 0, v.W, v.H, v.R), C(v.e, v.e, v.d / 2), C(v.W - v.e, v.e, v.d / 2), C(v.W - v.e, v.H - v.e, v.d / 2), C(v.e, v.H - v.e, v.d / 2)]; const n = Math.max(0, Math.round(v.vents)); for (let i = 0; i < n; i++) { const y = v.H * .3 + (n > 1 ? i * v.H * .4 / (n - 1) : v.H * .2); o.push(SL(v.W * .3, y, v.W * .7, y, 3)); } return o; } },
    tag: { n: 'Thẻ tên / nhãn', en: 'Name tag', v: { W: 80, H: 40, R: 6, d: 6 }, g: v => [RR(0, 0, v.W, v.H, v.R), C(v.d + 3, v.H / 2, v.d / 2)] },
    clamp: { n: 'Kẹp ống (nửa)', en: 'Pipe clamp half', v: { D: 60, t: 8, w: 30, d: 11 }, g: v => { const r = v.D / 2, R = r + v.t, L = R + v.w, o = [{ x: -L, y: 0 }, { x: -r, y: 0 }]; for (let i = 0; i <= 24; i++) { const a = Math.PI - i / 24 * Math.PI; o.push({ x: r * Math.cos(a), y: r * Math.sin(a) }); } o.push({ x: L, y: 0 }, { x: L, y: v.t * 1.6 }, { x: R, y: v.t * 1.6 }); for (let i = 0; i <= 24; i++) { const a = Math.asin(Math.min(1, v.t * 1.6 / R)) + i / 24 * (Math.PI - 2 * Math.asin(Math.min(1, v.t * 1.6 / R))); o.push({ x: R * Math.cos(a), y: R * Math.sin(a) }); } o.push({ x: -L, y: v.t * 1.6 }); return [o, C(-(R + L) / 2, v.t * .8, v.d / 2), C((R + L) / 2, v.t * .8, v.d / 2)]; } },
    sprocket: { n: 'Đĩa xích (thô)', en: 'Sprocket blank', v: { z: 20, p: 12.7, bore: 20 }, g: v => { const z = Math.max(6, Math.round(v.z)), Rp = v.p / (2 * Math.sin(Math.PI / z)), Ro = Rp + v.p * .3, Rr = Rp - v.p * .32, o = []; for (let i = 0; i < z; i++) { const a = i * TAU / z; for (let k = 0; k <= 6; k++) { const t = a + k / 6 * TAU / z, f = Math.abs(k - 3) / 3; o.push({ x: (Rr + (Ro - Rr) * f) * Math.cos(t), y: (Rr + (Ro - Rr) * f) * Math.sin(t) }); } } return [o, C(0, 0, v.bore / 2)]; } },
  };
})();
const NL_LBL = { W: 'Rộng', H: 'Cao', d: 'Ø lỗ', e: 'Cách mép', R: 'R góc', OD: 'Ø ngoài', ID: 'Ø trong', n: 'Số lỗ', PCD: 'PCD', a: 'Cạnh a', b: 'Cạnh b', c: 'Vát góc', A: 'Dài A', B: 'Dài B', w: 'Bản rộng', L: 'Dài oval', sw: 'Rộng oval', S: 'Cạnh đối', vents: 'Khe gió', D: 'Ø ống', t: 'Dày bản', z: 'Số răng', p: 'Bước xích', bore: 'Ø lỗ trục' };

Object.assign(Nest, {
  E: { sh: 0, sel: null, mode: 'move', sim: null, speed: 100 },
  libRow(p, i) { const L = NLIB[p.k]; if (!L) return ''; return `${LANG === 'en' ? L.en : L.n}<br>` + Object.keys(L.v).map(k => `<span style="white-space:nowrap;margin-right:6px">${(typeof I18N !== 'undefined' && LANG === 'en' && I18N[NL_LBL[k]]) || NL_LBL[k] || k} <input type="number" step="any" data-lp="${i}:${k}" value="${p.v[k]}" style="width:58px;height:24px"></span>`).join(''); },
  thumb(k) {
    const L = NLIB[k].g(NLIB[k].v); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; L[0].forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
    const s = 40 / Math.max(x1 - x0, y1 - y0), d = L.map(l => 'M' + l.map(p => `${((p.x - x0) * s + 4 + (40 - (x1 - x0) * s) / 2).toFixed(1)} ${(44 - (p.y - y0) * s - (40 - (y1 - y0) * s) / 2).toFixed(1)}`).join('L') + 'Z').join('');
    return `<svg viewBox="0 0 48 48" width="48" height="48"><path d="${d}" fill="color-mix(in srgb,var(--acc) 30%,transparent)" stroke="var(--acc)" stroke-width="1.3" fill-rule="evenodd"/></svg>`;
  },
  libHTML() {
    return `<section class="pcard"><h3>${icon('lib')}Chi tiết phổ biến</h3><p class="hint" style="margin-top:0">Chạm để thêm vào danh sách — sửa kích thước ngay trong danh sách chi tiết.</p>
      <div class="nlib">${Object.entries(NLIB).map(([k, v]) => `<button class="nlibb" data-nlib="${k}">${this.thumb(k)}<span>${v.n}</span></button>`).join('')}</div></section>`;
  },
  // ---------------- tabs ----------------
  tabPlan(p, L) {
    const s = this.s, mat = MATX.cur(), t = +s.t || 1, A = this.area(L), Lp = polyLen(L[0]), type = s.tabType === 'mill' ? 'mill' : 'break';
    const proc = s.process, tau = 0.6 * (mat.uts || 400);
    const h = proc === 'router' ? Math.max(0.5, Math.min(t * 0.35, 3)) : t;
    const wMin = { laser: 0.3, plasma: 1.0, water: 0.8, router: 3 }[proc], wMax = { laser: 1.5, plasma: 3, water: 2.5, router: 10 }[proc] * (type === 'mill' ? 3 : 1);
    const m = A * t * (mat.rho || 7.85) / 1e6, Wg = m * 9.81;
    const Fp = { laser: 3, plasma: 8, water: 60 + 10 * t, router: (mat.kc || 1500) * Math.min(t, 6) * 0.05 }[proc];
    const Fd = s.sf * (s.dyn * Wg + Fp), manualN = s.tabPos === 'manual' && p.tabU?.length ? p.tabU.length : 0;
    let n, w; const need = n => Fd / (n * tau * h), wBreak = s.breakMax / (tau * h);
    if (s.tabAuto) {
      n = manualN || Math.max(L[0].length > 30 ? 3 : 2, Math.min(16, Math.ceil(Lp / (proc === 'router' ? 200 : 300))));
      w = Math.max(wMin, need(n));
      if (!manualN) while ((w > wMax || (type === 'break' && w > wBreak)) && n < 32) { n++; w = Math.max(wMin, need(n)); }
      w = +Math.min(Math.max(w, wMin), wMax).toFixed(2);
    } else { n = manualN || Math.max(1, Math.round(s.tabN)); w = Math.max(0.1, +s.tabW); }
    const Ft = tau * w * h, cap = n * Ft, sfReal = cap / Math.max(1e-6, s.dyn * Wg + Fp);
    return { n, w, h, m, Wg, Fp, Fd, Ft, cap, sfReal, ok: sfReal >= s.sf * 0.999, hard: type === 'break' && Ft > s.breakMax, tau, Lp, type };
  },
  segs(loop) { const o = []; let tot = 0; for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length], l = V.dist(a, b); o.push({ a, b, l, st: tot, i }); tot += l; } return { o, tot }; },
  at(loop, d, S) { S ||= this.segs(loop); d = ((d % S.tot) + S.tot) % S.tot; const g = S.o.find(q => d >= q.st && d <= q.st + q.l) || S.o[S.o.length - 1]; const u = g.l ? (d - g.st) / g.l : 0; return { p: V.lerp(g.a, g.b, u), dir: V.norm(V.sub(g.b, g.a)) }; },
  project(loop, w) { const S = this.segs(loop); let best = { dist: 1e9 }; for (const g of S.o) { const ab = V.sub(g.b, g.a), L2 = g.l * g.l || 1e-9; const u = Math.max(0, Math.min(1, V.dot(V.sub(w, g.a), ab) / L2)); const p = V.lerp(g.a, g.b, u), d = V.dist(p, w); if (d < best.dist) best = { dist: d, d: g.st + u * g.l, p, tot: S.tot }; } return best; },
  autoU(loop, n, w) { // spread evenly, then slide each tab onto a straight segment away from corners
    const S = this.segs(loop), m = Math.max(2, w * 2), good = S.o.filter(g => g.l > 2 * m + w); const out = [];
    for (let k = 0; k < n; k++) { const d = (k + .5) * S.tot / n; if (!good.length) { out.push(d / S.tot); continue; }
      let bd = null, bv = 1e18; for (const g of good) { const lo = g.st + m, hi = g.st + g.l - m, c = Math.max(lo, Math.min(hi, d)); const dd = Math.min(Math.abs(c - d), S.tot - Math.abs(c - d)); if (dd < bv) { bv = dd; bd = c; } }
      out.push(bd / S.tot); }
    return out.sort((a, b) => a - b);
  },
  tabUs(q, T) { T ||= this.tabPlan(q.p, q.L); return this.s.tabPos === 'manual' && q.p.tabU?.length ? q.p.tabU : this.autoU(q.L[0], T.n, T.w); },
  tabPtsQ(q) { const T = this.tabPlan(q.p, q.L), S = this.segs(q.L[0]); return this.tabUs(q, T).map(u => ({ ...this.at(q.L[0], u * S.tot, S), d: u * S.tot, w: T.w })); },
  // ---------------- editing helpers ----------------
  bbox(L) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; L.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); return { x0, y0, x1, y1 }; },
  segX(a, b, c, d) { const r = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x); if (Math.abs(r) < 1e-12) return false; const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / r, u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / r; return t > 0 && t < 1 && u > 0 && u < 1; },
  inPart(p, q) { return ptInPoly(p, q.L[0]) && !q.L.slice(1).some(h => ptInPoly(p, h)); },
  overlap(a, b) {
    const g = this.s.gap * .5, A = this.bbox(a.L[0]), B = this.bbox(b.L[0]); if (A.x1 + g < B.x0 || B.x1 + g < A.x0 || A.y1 + g < B.y0 || B.y1 + g < A.y0) return false;
    if (this.inPart(a.L[0][0], b) || this.inPart(b.L[0][0], a)) return true;
    const P = a.L[0], Q = b.L[0]; for (let i = 0; i < P.length; i++) { const p1 = P[i], p2 = P[(i + 1) % P.length]; for (let j = 0; j < Q.length; j++) if (this.segX(p1, p2, Q[j], Q[(j + 1) % Q.length])) return true; }
    return false;
  },
  outside(q) { const s = this.s, B = this.bbox(q.L[0]); return B.x0 < s.margin - .01 || B.y0 < s.margin - .01 || B.x1 > s.W - s.margin + .01 || B.y1 > s.H - s.margin + .01; },
  check(sh) { sh.placed.forEach(q => q.bad = this.outside(q)); for (let i = 0; i < sh.placed.length; i++) for (let j = i + 1; j < sh.placed.length; j++) if (this.overlap(sh.placed[i], sh.placed[j])) sh.placed[i].bad = sh.placed[j].bad = true; },
  move(q, dx, dy) { q.L = q.L.map(l => l.map(v => ({ x: v.x + dx, y: v.y + dy }))); },
  rotate(q, ang) { const B = this.bbox(q.L[0]), c = { x: (B.x0 + B.x1) / 2, y: (B.y0 + B.y1) / 2 }; q.L = q.L.map(l => l.map(v => V.rot(v, c, ang))); },
  restat() {
    const R = this.result, s = this.s; if (!R) return; const partA = R.sheets.reduce((a, sh) => a + sh.placed.reduce((b, q) => b + q.a, 0), 0);
    let cut = 0, pierce = 0; R.sheets.forEach(sh => sh.placed.forEach(q => q.L.forEach(l => { cut += polyLen(l); pierce++; })));
    Object.assign(R, { util: partA / (R.sheets.length * s.W * s.H) * 100, cut, pierce, count: R.sheets.reduce((a, sh) => a + sh.placed.length, 0), minutes: cut / R.spd + pierce * (s.process === 'laser' ? .02 : .05) });
  },
  addTo(sh, p) { // first free spot, bottom-left, on a coarse grid
    const L = this.shapes(p); if (!L) return false; const s = this.s, B = this.bbox(L[0]), w = B.x1 - B.x0, h = B.y1 - B.y0, step = Math.max(2, Math.min(w, h, 20) / 2);
    for (const rot of [0, Math.PI / 2]) { const LL = rot ? L.map(l => l.map(v => V.rot(v, { x: 0, y: 0 }, rot))) : L, b = this.bbox(LL[0]);
      for (let y = s.margin; y + (b.y1 - b.y0) <= s.H - s.margin; y += step) for (let x = s.margin; x + (b.x1 - b.x0) <= s.W - s.margin; x += step) {
        const q = { p, a: this.area(L), L: LL.map(l => l.map(v => ({ x: v.x - b.x0 + x, y: v.y - b.y0 + y }))) };
        if (!sh.placed.some(o => this.overlap(q, o))) { sh.placed.push(q); return q; } } }
    return false;
  },
  // ---------------- cutting path (order, lead-in/out, tab gaps) ----------------
  path(sh) {
    const s = this.s, mv = [], spd = this.result.spd, todo = sh.placed.slice(); let cur = { x: 0, y: 0 };
    const leadL = Math.max(0, +s.leadL || 0), tabsOn = s.tabs;
    const cent = q => { const B = this.bbox(q.L[0]); return { x: (B.x0 + B.x1) / 2, y: (B.y0 + B.y1) / 2 }; };
    const contour = (loop, outer, gaps) => {
      const S = this.segs(loop), area = polyArea(loop); let k0 = 0, bd = 1e18;
      loop.forEach((v, i) => { const st = S.o[i].st; if (gaps.some(([a, b]) => st > a - 1 && st < b + 1)) return; const d = V.dist(v, cur) + (outer ? 0 : 0); if (d < bd) { bd = d; k0 = i; } });
      const S0 = loop[k0], tdir = V.norm(V.sub(loop[(k0 + 1) % loop.length], S0)), nl = { x: -tdir.y, y: tdir.x }, out = area > 0 ? V.mul(nl, -1) : nl, off = outer ? out : V.mul(out, -1);
      let lead = [S0];
      if (s.lead !== 'off' && leadL > 0) { if (s.lead === 'arc') { const C = V.add(S0, V.mul(off, leadL)); lead = []; for (let i = 0; i <= 8; i++) { const f = i / 8 * Math.PI / 2; lead.push(V.sub(C, V.add(V.mul(tdir, leadL * Math.cos(f)), V.mul(off, leadL * Math.sin(f))))); } } else lead = [V.add(S0, V.mul(off, leadL)), S0]; }
      mv.push({ t: 'rapid', pts: [cur, lead[0]] }); mv.push({ t: 'pierce', p: lead[0] }); if (lead.length > 1) mv.push({ t: 'lead', pts: lead });
      const st0 = S.o[k0].st, G = gaps.map(([a, b]) => [((a - st0) % S.tot + S.tot) % S.tot, ((b - st0) % S.tot + S.tot) % S.tot]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
      let d = 0, piece = [S0]; const ptAt = dd => this.at(loop, st0 + dd, S).p;
      const verts = []; for (let i = 1; i <= loop.length; i++) { const v = loop[(k0 + i) % loop.length]; verts.push({ v, d: ((S.o[(k0 + i) % loop.length].st - st0) % S.tot + S.tot) % S.tot || S.tot }); }
      let gi = 0;
      for (const { v, d: dv } of verts) {
        while (gi < G.length && G[gi][0] < dv) { piece.push(ptAt(G[gi][0])); mv.push({ t: 'cut', pts: piece }); const e = ptAt(G[gi][1]); mv.push({ t: 'tab', pts: [piece[piece.length - 1], e] }); piece = [e]; gi++; }
        piece.push(v);
      }
      mv.push({ t: 'cut', pts: piece });
      if (s.lead !== 'off' && leadL > 0) { const e = piece[piece.length - 1]; mv.push({ t: 'lead', pts: [e, V.add(e, V.mul(off, leadL * .5))] }); cur = V.add(e, V.mul(off, leadL * .5)); } else cur = piece[piece.length - 1];
    };
    while (todo.length) {
      let bi = 0, bd = 1e18; todo.forEach((q, i) => { const d = V.dist(cent(q), cur); if (d < bd) { bd = d; bi = i; } }); const q = todo.splice(bi, 1)[0];
      q.L.slice(1).forEach(h => contour(h, false, []));
      const gaps = tabsOn ? this.tabPtsQ(q).map(t => [t.d - t.w / 2, t.d + t.w / 2]) : [];
      contour(q.L[0], true, gaps);
    }
    mv.push({ t: 'rapid', pts: [cur, { x: 0, y: 0 }] });
    let T = 0; const pierceMin = s.process === 'laser' ? .02 : s.process === 'plasma' ? .03 : .05;
    mv.forEach(m => { m.len = m.pts ? polyLen(m.pts, false) : 0; m.dur = m.t === 'pierce' ? pierceMin : m.t === 'rapid' ? m.len / 20000 : m.len / spd; m.t0 = T; T += m.dur; });
    return { mv, T };
  },
  gcode(sh) {
    const s = this.s, { mv } = this.path(sh), F = Math.round(this.result.spd), o = ['%', 'O3001 (EASYCAM NEST - ' + s.process.toUpperCase() + ')', `(SHEET ${s.W}X${s.H}X${s.t} MM - ${ascii(MATX.cur().n).toUpperCase()})`, `(TABS ${s.tabs ? (s.tabType === 'mill' ? 'MILL-OFF' : 'BREAK-OFF') : 'NONE'} - LEAD ${String(s.lead).toUpperCase()} ${s.leadL} MM)`, 'G21 G90 G17', 'G92 X0 Y0'];
    const f = v => (+v).toFixed(3); let on = false;
    mv.forEach(m => { if (m.t === 'rapid') { if (on) { o.push('M08 (BEAM OFF)'); on = false; } o.push(`G00 X${f(m.pts[1].x)} Y${f(m.pts[1].y)}`); }
      else if (m.t === 'pierce') { o.push('M07 (PIERCE / BEAM ON)'); on = true; }
      else if (m.t === 'tab') { o.push('M08 (TAB)'); o.push(`G00 X${f(m.pts[1].x)} Y${f(m.pts[1].y)}`); o.push('M07'); }
      else m.pts.slice(1).forEach(p => o.push(`G01 X${f(p.x)} Y${f(p.y)} F${F}`)); });
    if (on) o.push('M08'); o.push('M30', '%'); return o.join('\n');
  },
  // ---------------- editor + simulation UI ----------------
  editorHTML() {
    const R = this.result, E = this.E, s = this.s; E.sh = Math.min(E.sh, R.sheets.length - 1); const q = E.sel;
    return `<section class="pcard" id="nEdit"><h3>${icon('move')}Sửa tấm & mô phỏng đường cắt</h3>
      <div class="chips scroll" style="margin-bottom:8px">${R.sheets.map((sh, i) => `<button class="chip ${i === E.sh ? 'on' : ''}" data-nsh="${i}">${LANG === 'en' ? 'Sheet' : 'Tấm'} ${i + 1} · ${sh.placed.length}</button>`).join('')}</div>
      <div class="seg" style="margin-bottom:8px"><button class="${E.mode === 'move' ? 'on' : ''}" data-nm="move">${icon('move')}Di chuyển</button><button class="${E.mode === 'tab' ? 'on' : ''}" data-nm="tab">${icon('lock')}Sửa tab</button><button class="${E.mode === 'sim' ? 'on' : ''}" data-nm="sim">${icon('play')}Mô phỏng</button></div>
      ${E.mode === 'move' ? `<div class="row gap wrap" style="margin-bottom:8px"><button class="btn ghost sm" data-na="r90" ${q ? '' : 'disabled'}>${icon('rotate')}Xoay 90°</button><label class="row gap" style="align-items:center">Góc<input type="number" id="nAng" value="15" style="width:62px;height:32px"></label><button class="btn ghost sm" data-na="ra" ${q ? '' : 'disabled'}>${icon('rotate')}Xoay</button><button class="btn ghost sm" data-na="dup" ${q ? '' : 'disabled'}>${icon('copyobj')}Nhân bản</button><button class="btn ghost sm" data-na="del" ${q ? '' : 'disabled'}>${icon('trash')}Xoá</button></div>
        <div class="row gap wrap" style="margin-bottom:8px"><select id="nAddP" style="flex:1;min-width:140px">${this.parts.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('')}</select><button class="btn ghost sm" data-na="add">${icon('plus')}Thêm vào tấm</button></div>
        <p class="hint" style="margin:0 0 6px">Chạm chọn chi tiết rồi kéo để di chuyển. Viền đỏ = chồng nhau hoặc ra ngoài lề.</p>` : ''}
      ${E.mode === 'tab' ? `<p class="hint" style="margin:0 0 6px">Chạm lên đường biên ngoài để <b>thêm tab</b>, kéo tab để <b>di chuyển</b>, chạm tab để <b>xoá</b>. Tab áp dụng cho mọi chi tiết cùng loại.</p><div class="row gap wrap" style="margin-bottom:8px"><button class="btn ghost sm" data-na="tabreset">${icon('undo')}Về vị trí tự động</button></div>` : ''}
      ${E.mode === 'sim' ? `<div class="form3" style="margin-bottom:8px"><label>Lead-in/out<select data-s2="lead"><option value="off" ${s.lead === 'off' ? 'selected' : ''}>Không</option><option value="line" ${s.lead === 'line' ? 'selected' : ''}>Đường thẳng</option><option value="arc" ${s.lead === 'arc' ? 'selected' : ''}>Cung tròn</option></select></label><label>Dài lead (mm)<input type="number" step="0.5" data-s2="leadL" value="${s.leadL}"></label><label>Tốc độ mô phỏng<select id="nSpd">${[10, 30, 100, 300, 1000].map(v => `<option value="${v}" ${E.speed == v ? 'selected' : ''}>${v}×</option>`).join('')}</select></label></div>
        <div class="row gap" style="align-items:center;margin-bottom:8px"><button class="btn sm" id="nPlay">${icon('play')}Chạy</button><button class="ib" id="nRst" title="Về đầu">${icon('undo')}</button><input type="range" id="nProg" min="0" max="1000" value="0" style="flex:1"><span id="nTime" class="mono" style="min-width:92px;text-align:right">0′</span></div>
        <div class="row gap wrap" style="margin-bottom:8px"><button class="btn ghost sm" id="nG">${icon('nc')}Xuất G-code tấm này</button><span class="hint" id="nSimInfo" style="margin:0"></span></div>` : ''}
      <div class="row gap" style="justify-content:flex-end;margin-bottom:6px"><button class="btn ghost sm" data-na="full">${icon('fit')}${E.full ? 'Phóng vùng xếp' : 'Xem cả tấm'}</button></div><div class="ncv"><canvas id="nCv" style="touch-action:none;display:block;margin:0 auto;border-radius:10px"></canvas></div>
      <div class="row gap wrap hint" style="margin-top:6px"><span><i class="lg" style="background:#ffd166"></i>Tab</span><span><i class="lg" style="background:#ff5a3c"></i>Đường cắt</span><span><i class="lg" style="background:#8fd3ff"></i>Chạy nhanh</span><span><i class="lg" style="background:#19d3b0"></i>Lead-in/out</span></div></section>`;
  },
  draw(cv, simT) {
    const R = this.result, s = this.s, E = this.E, sh = R.sheets[E.sh]; if (!sh) return; const avail = (cv.parentElement?.clientWidth || 320), maxH = Math.max(260, innerHeight * .62), my = sh.placed.reduce((a, q) => Math.max(a, this.bbox(q.L[0]).y1), 0), Hv = E.full ? s.H : Math.min(s.H, Math.max(s.H * .25, my + s.margin * 4)), k = Math.min(avail / s.W, maxH / Hv), w = s.W * k, h = Hv * k;
    if (cv.width !== Math.round(w * devicePixelRatio) || cv.height !== Math.round(h * devicePixelRatio)) { cv.width = Math.round(w * devicePixelRatio); cv.height = Math.round(h * devicePixelRatio); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); this._k = k; this._h = h;
    const X = v => v.x * k, Y = v => h - v.y * k, line = pts => { c.beginPath(); pts.forEach((v, i) => i ? c.lineTo(X(v), Y(v)) : c.moveTo(X(v), Y(v))); };
    c.fillStyle = '#4f5a66'; c.fillRect(0, 0, w, h); c.fillStyle = '#65717d'; c.fillRect(s.margin * k, h - (s.H - s.margin) * k, (s.W - 2 * s.margin) * k, (s.H - 2 * s.margin) * k); if (Hv < s.H) { c.fillStyle = '#ffffff99'; c.font = '11px sans-serif'; c.fillText(`↑ ${fmt(s.H - Hv, 0)} mm tấm trống`, 6, 14); }
    const pc = ['#3d8bff', '#ff8a3d', '#19d3b0', '#c77dff', '#ffd166', '#ff5c8a', '#7bd88f'], sim = E.mode === 'sim';
    sh.placed.forEach(q => { c.beginPath(); q.L.forEach(l => { l.forEach((v, i) => i ? c.lineTo(X(v), Y(v)) : c.moveTo(X(v), Y(v))); c.closePath(); }); c.fillStyle = pc[this.parts.indexOf(q.p) % pc.length]; c.globalAlpha = sim ? .28 : .8; c.fill('evenodd'); c.globalAlpha = 1;
      c.lineWidth = q === E.sel ? 2.4 : 1; c.strokeStyle = q.bad ? '#ff3b3b' : q === E.sel ? '#ffffff' : '#0b0f14'; c.stroke(); });
    if (s.tabs) sh.placed.forEach(q => this.tabPtsQ(q).forEach(t => { const n = { x: -t.dir.y, y: t.dir.x }, a = V.add(t.p, V.mul(t.dir, -Math.max(t.w, 2.5 / k) / 2)), b = V.add(t.p, V.mul(t.dir, Math.max(t.w, 2.5 / k) / 2)); c.strokeStyle = '#ffd166'; c.lineWidth = E.mode === 'tab' ? 6 : 3.5; line([a, b]); c.stroke(); if (E.mode === 'tab') { c.fillStyle = '#ffd166'; c.beginPath(); c.arc(X(t.p), Y(t.p), 4, 0, TAU); c.fill(); } void n; }));
    if (sim && E.path) {
      const { mv } = E.path, T = simT ?? E.t ?? 0; let head = null;
      for (const m of mv) { if (m.t0 > T) break; const f = m.dur ? Math.min(1, (T - m.t0) / m.dur) : 1;
        if (m.t === 'pierce') { if (T - m.t0 < m.dur) { c.fillStyle = '#fff3'; c.beginPath(); c.arc(X(m.p), Y(m.p), 9, 0, TAU); c.fill(); } head = m.p; continue; }
        let pts = m.pts; if (f < 1) { const Lm = m.len * f; let acc = 0; const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const d = V.dist(pts[i - 1], pts[i]); if (acc + d >= Lm) { o.push(V.lerp(pts[i - 1], pts[i], d ? (Lm - acc) / d : 0)); break; } acc += d; o.push(pts[i]); } pts = o; }
        c.setLineDash(m.t === 'rapid' || m.t === 'tab' ? [4, 4] : []); c.strokeStyle = m.t === 'cut' ? '#ff5a3c' : m.t === 'lead' ? '#19d3b0' : m.t === 'tab' ? '#ffd166' : '#8fd3ff'; c.lineWidth = m.t === 'cut' ? 2 : 1.2; c.globalAlpha = m.t === 'rapid' ? .7 : 1; line(pts); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; head = pts[pts.length - 1];
      }
      if (head) { const g = c.createRadialGradient(X(head), Y(head), 0, X(head), Y(head), 14); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffb347'); g.addColorStop(1, 'rgba(255,90,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(X(head), Y(head), 14, 0, TAU); c.fill(); }
    }
  },
  bindEditor(el) {
    const R = this.result, E = this.E, s = this.s, cv = $('#nCv', el); if (!cv) return; const re = () => this.render(el);
    const W = ev => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / this._k, y: (this._h - (ev.clientY - r.top)) / this._k }; };
    this.check(R.sheets[E.sh]); this.draw(cv);
    el.querySelectorAll('[data-nsh]').forEach(b => b.onclick = () => { E.sh = +b.dataset.nsh; E.sel = null; E.path = null; E.t = 0; re(); });
    el.querySelectorAll('[data-nm]').forEach(b => b.onclick = () => { this.stopSim(); E.mode = b.dataset.nm; E.path = null; E.t = 0; re(); });
    el.querySelectorAll('[data-s2]').forEach(i => i.onchange = () => { s[i.dataset.s2] = i.tagName === 'SELECT' ? i.value : +i.value; E.path = null; E.t = 0; re(); });
    const sh = () => R.sheets[E.sh];
    el.querySelectorAll('[data-na]').forEach(b => b.onclick = () => { const a = b.dataset.na, q = E.sel;
      if (a === 'r90' && q) this.rotate(q, Math.PI / 2); if (a === 'ra' && q) this.rotate(q, (+$('#nAng', el).value || 0) * Math.PI / 180);
      if (a === 'del' && q) { sh().placed.splice(sh().placed.indexOf(q), 1); E.sel = null; }
      if (a === 'dup' && q) { const n = { p: q.p, a: q.a, L: q.L.map(l => l.map(v => ({ ...v }))) }; const B = this.bbox(q.L[0]); this.move(n, B.x1 - B.x0 + s.gap, 0); sh().placed.push(n); E.sel = n; }
      if (a === 'add') { const n = this.addTo(sh(), this.parts[+$('#nAddP', el).value]); if (n) { E.sel = n; toast('Đã thêm vào chỗ trống', 'ok'); } else toast('Tấm không còn chỗ trống cho chi tiết này', 'err'); }
      if (a === 'full') E.full = !E.full;
      if (a === 'tabreset') { this.parts.forEach(p => delete p.tabU); s.tabPos = 'auto'; }
      this.restat(); re(); });
    // pointer: move parts / edit tabs
    let drag = null;
    cv.onpointerdown = ev => { if (E.mode === 'sim') return; cv.setPointerCapture(ev.pointerId); const w = W(ev), tol = 14 / this._k;
      if (E.mode === 'move') { const q = sh().placed.slice().reverse().find(q => this.inPart(w, q)) || sh().placed.slice().reverse().find(q => ptInPoly(w, q.L[0])); E.sel = q || null; drag = q ? { q, w, moved: 0 } : null; this.draw(cv); return; }
      // tab mode
      let best = null; for (const q of sh().placed) { const pr = this.project(q.L[0], w); if (pr.dist < tol && (!best || pr.dist < best.dist)) best = { ...pr, q }; } if (!best) return;
      const q = best.q, T = this.tabPlan(q.p, q.L); if (s.tabPos !== 'manual' || !q.p.tabU?.length) { q.p.tabU = this.autoU(q.L[0], T.n, T.w); s.tabPos = 'manual'; }
      const us = q.p.tabU, near = us.findIndex(u => { const dd = Math.abs(u * best.tot - best.d); return Math.min(dd, best.tot - dd) < tol; });
      if (near >= 0) drag = { q, idx: near, moved: 0, tab: true }; else { us.push(best.d / best.tot); us.sort((a, b) => a - b); drag = null; toast(`Thêm tab · ${us.length} tab`, 'ok', 1200); this.renderTabsOnly(el); }
      this.draw(cv);
    };
    cv.onpointermove = ev => { if (!drag) return; const w = W(ev);
      if (drag.tab) { const pr = this.project(drag.q.L[0], w); drag.q.p.tabU[drag.idx] = pr.d / pr.tot; drag.moved++; this.draw(cv); return; }
      this.move(drag.q, w.x - drag.w.x, w.y - drag.w.y); drag.w = w; drag.moved++; this.check(sh()); this.draw(cv); };
    cv.onpointerup = () => { if (!drag) return; const d = drag; drag = null;
      if (d.tab) { const us = d.q.p.tabU; if (d.moved < 3) { if (us.length > 1) { us.splice(d.idx, 1); toast(`Xoá tab · còn ${us.length}`, 'ok', 1200); } else toast('Cần ít nhất 1 tab', 'err'); } us.sort((a, b) => a - b); this.renderTabsOnly(el); this.draw(cv); return; }
      if (d.moved) { this.check(sh()); this.restat(); if (d.q.bad) toast('Chi tiết chồng lên chi tiết khác hoặc ra ngoài lề', 'err'); re(); } };
    // simulation
    if (E.mode === 'sim') {
      E.path ||= this.path(sh()); const P = E.path, prog = $('#nProg', el), tm = $('#nTime', el), fmtT = m => `${Math.floor(m)}′${String(Math.round((m % 1) * 60)).padStart(2, '0')}″`;
      const cutL = P.mv.filter(m => m.t === 'cut').reduce((a, m) => a + m.len, 0), rap = P.mv.filter(m => m.t === 'rapid').reduce((a, m) => a + m.len, 0), pc = P.mv.filter(m => m.t === 'pierce').length;
      $('#nSimInfo', el).textContent = LANG === 'en' ? `Cut ${fmt(cutL / 1000, 2)} m · rapid ${fmt(rap / 1000, 2)} m · ${pc} pierces · total ${fmtT(P.T)}` : `Cắt ${fmt(cutL / 1000, 2)} m · chạy nhanh ${fmt(rap / 1000, 2)} m · ${pc} lỗ mồi · tổng ${fmtT(P.T)}`;
      const show = () => { prog.value = Math.round((E.t || 0) / P.T * 1000); tm.textContent = `${fmtT(E.t || 0)} / ${fmtT(P.T)}`; this.draw(cv); };
      prog.oninput = () => { E.t = prog.value / 1000 * P.T; show(); };
      $('#nSpd', el).onchange = e => E.speed = +e.target.value;
      $('#nRst', el).onclick = () => { this.stopSim(); E.t = 0; show(); };
      $('#nPlay', el).onclick = () => { if (E.raf) { this.stopSim(); $('#nPlay', el).innerHTML = icon('play') + 'Chạy'; return; } if ((E.t || 0) >= P.T) E.t = 0; $('#nPlay', el).innerHTML = icon('pause') + 'Dừng'; let last = performance.now();
        const step = now => { if (!cv.isConnected) return this.stopSim(); E.t = Math.min(P.T, (E.t || 0) + (now - last) / 60000 * E.speed); last = now; show(); if (E.t >= P.T) { this.stopSim(); $('#nPlay', el).innerHTML = icon('play') + 'Chạy'; return; } E.raf = requestAnimationFrame(step); }; E.raf = requestAnimationFrame(step); };
      $('#nG', el).onclick = () => saveFile(`easycam-nest-sheet${E.sh + 1}.nc`, this.gcode(sh()));
      show();
    }
  },
  stopSim() { if (this.E.raf) cancelAnimationFrame(this.E.raf); this.E.raf = null; },
  renderTabsOnly(el) { const old = el.querySelector('#nTabs'); if (!old) return; const t = document.createElement('div'); t.innerHTML = this.tabsHTML(); const n = t.firstElementChild; n.id = 'nTabs'; old.replaceWith(n); this.bindTabs(el); },
  bindTabs(el) { const s = this.s, keep = ['tabs', 'tabType', 'tabPos', 'tabAuto', 'sf', 'dyn', 'tabN', 'tabW', 'breakMax'];
    el.querySelectorAll('#nTabs [data-s]').forEach(i => { if (!keep.includes(i.dataset.s)) return; i.onchange = () => { const k = i.dataset.s; s[k] = ['tabType', 'tabPos'].includes(k) ? i.value : ['tabs', 'tabAuto'].includes(k) ? i.value === '1' : +i.value; this.E.path = null; this.render(el); }; }); },
});
// shapes from the library
{ const _sh = Nest.shapes.bind(Nest); Nest.shapes = p => p.src === 'lib' ? (NLIB[p.k] ? NLIB[p.k].g(p.v) : null) : _sh(p); }
// DXF with the real tab positions (auto or manual)
Nest.dxf = function () {
  const o = [], g = (c, v) => o.push(c, v), R = this.result, s = this.s; g(0, 'SECTION'); g(2, 'ENTITIES');
  R.sheets.forEach((sh, si) => { const ox = si * (s.W + 100); const pl = pts => { g(0, 'POLYLINE'); g(8, 'SHEET' + (si + 1)); g(66, 1); g(70, 1); pts.forEach(v => { g(0, 'VERTEX'); g(8, 'SHEET' + (si + 1)); g(10, (v.x + ox).toFixed(4)); g(20, v.y.toFixed(4)); }); g(0, 'SEQEND'); };
    pl([{ x: 0, y: 0 }, { x: s.W, y: 0 }, { x: s.W, y: s.H }, { x: 0, y: s.H }]);
    sh.placed.forEach(q => { q.L.forEach(pl); if (s.tabs) this.tabPtsQ(q).forEach(({ p, dir, w }) => { const a = V.add(p, V.mul(dir, -w / 2)), b = V.add(p, V.mul(dir, w / 2)); g(0, 'LINE'); g(8, 'TABS'); g(10, (a.x + ox).toFixed(4)); g(20, a.y.toFixed(4)); g(11, (b.x + ox).toFixed(4)); g(21, b.y.toFixed(4)); }); }); });
  g(0, 'ENDSEC'); g(0, 'EOF'); return o.join('\n') + '\n';
};
// render wrapper: library card, lib param inputs, tab card id, editor replaces the static sheet previews
{ const _r = Nest.render.bind(Nest);
  Nest.render = function (el) {
    this.stopSim(); _r(el); const R = this.result;
    const cards = el.querySelectorAll('.pgrid > .pcard'); if (cards[1]) cards[1].insertAdjacentHTML('afterend', this.libHTML());
    const tabCard = [...el.querySelectorAll('.pcard')].find(c => c.querySelector('[data-s="tabType"]')); if (tabCard) { tabCard.id = 'nTabs'; this.bindTabs(el); }
    el.querySelectorAll('[data-nlib]').forEach(b => b.onclick = () => { const k = b.dataset.nlib, L = NLIB[k]; this.parts.push({ id: uid('n'), name: L.n, src: 'lib', k, v: { ...L.v }, qty: 10 }); this.result = null; this.render(el); toast(`Đã thêm ${L.n}`, 'ok'); });
    el.querySelectorAll('[data-lp]').forEach(i => i.onchange = () => { const [k, f] = i.dataset.lp.split(':'); const p = this.parts[+k]; p.v[f] = +i.value; delete p.tabU; this.result = null; });
    if (R) { const sv = el.querySelector('.sheets'); if (sv) { sv.insertAdjacentHTML('beforebegin', '<div id="nEditHost"></div>'); sv.style.display = 'none'; } const host = el.querySelector('#nEditHost'); if (host) { host.outerHTML = this.editorHTML(); this.bindEditor(el); } }
  };
}
if (typeof I18N !== 'undefined') Object.assign(I18N, Object.fromEntries(Object.values(NLIB).map(v => [v.n, v.en])), {
  'Chi tiết phổ biến': 'Popular parts', 'Chạm để thêm vào danh sách — sửa kích thước ngay trong danh sách chi tiết.': 'Tap to add to the list — edit sizes right in the part list.',
  'Kiểu tab': 'Tab type', 'Bẻ tay (micro-joint)': 'Break-off (micro-joint)', 'Phay / mài bỏ sau': 'Mill / grind off later', 'Phay / mài bỏ': 'Mill / grind off', 'Vị trí tab': 'Tab position', 'Tự động (đoạn thẳng dài)': 'Auto (long straight edges)', 'Chọn bằng tay trên tấm': 'Pick by hand on the sheet',
  'Sửa tấm & mô phỏng đường cắt': 'Edit sheet & simulate cut path', 'Di chuyển': 'Move', 'Sửa tab': 'Edit tabs', 'Mô phỏng': 'Simulate', 'Xoay 90°': 'Rotate 90°', 'Góc': 'Angle', 'Xoay': 'Rotate', 'Nhân bản': 'Duplicate', 'Xoá': 'Delete', 'Thêm vào tấm': 'Add to sheet',
  'Chạm chọn chi tiết rồi kéo để di chuyển. Viền đỏ = chồng nhau hoặc ra ngoài lề.': 'Tap a part and drag to move it. Red outline = overlapping or outside the margin.',
  'Về vị trí tự động': 'Reset to auto positions', 'Lead-in/out': 'Lead-in/out', 'Không': 'None', 'Đường thẳng': 'Line', 'Cung tròn': 'Arc', 'Dài lead (mm)': 'Lead length (mm)', 'Tốc độ mô phỏng': 'Sim speed', 'Chạy': 'Play', 'Dừng': 'Pause', 'Xuất G-code tấm này': 'Export G-code for this sheet',
  'Tab': 'Tab', 'Đường cắt': 'Cut path', 'Chạy nhanh': 'Rapid', 'Phóng vùng xếp': 'Zoom to parts', 'Xem cả tấm': 'Whole sheet', 'Lead-in/out ': 'Lead-in/out', 'Đã thêm vào chỗ trống': 'Added in a free spot', 'Tấm không còn chỗ trống cho chi tiết này': 'No free space on this sheet for that part', 'Cần ít nhất 1 tab': 'At least 1 tab is needed',
  'Chi tiết chồng lên chi tiết khác hoặc ra ngoài lề': 'Part overlaps another part or is outside the margin', 'Tô bóng': 'Shaded', 'Trong suốt': 'See-through', 'Khung dây': 'Wireframe', 'Tô bóng / trong suốt / khung dây': 'Shaded / see-through / wireframe', 'Tắt/mở kích thước': 'Dimensions on/off', 'Tắt/mở lưới': 'Grid on/off', 'Hiện kích thước': 'Dimensions shown', 'Ẩn kích thước': 'Dimensions hidden', 'Hiện lưới': 'Grid shown', 'Ẩn lưới': 'Grid hidden',
}, Object.fromEntries(Object.entries(NL_LBL).map(([k, v]) => [v, { W: 'Width', H: 'Height', d: 'Hole Ø', e: 'Edge dist', R: 'Corner R', OD: 'OD', ID: 'ID', n: 'Holes', PCD: 'PCD', a: 'Side a', b: 'Side b', c: 'Corner snipe', A: 'Length A', B: 'Length B', w: 'Leg width', L: 'Slot length', sw: 'Slot width', S: 'Across flats', vents: 'Vents', D: 'Pipe Ø', t: 'Strap thk', z: 'Teeth', p: 'Chain pitch', bore: 'Bore Ø' }[k]])));
