// EasyCAM — Wire EDM (cắt dây): Sodick ALN400G / Mitsubishi MV2400R, punch/die contours from the 2D drawing or the part library,
// automatic wire offset per pass (wire radius + spark gap + skim stock), skim count from target Ra, feeds, time, wire usage,
// start holes, lead-in/out (line / arc), overcut, tab (chừa cầu) for punches, slug stop for dies, taper, NC post and animated simulation.
'use strict';
const EDMM = {
  aln400g: { n: 'Sodick ALN400G', ctl: 'Sodick SPW / SPWE', X: 400, Y: 300, Z: 250, UV: 150, tmax: 25, tH: 130, maxW: '600 × 470 × 240 mm', maxKg: 500, maxH: 240, wire: [0.1, 0.3], hole: 0.5, f: 1.15, drive: 'Động cơ tuyến tính X/Y/U/V, thước quang tuyệt đối',
    post: { cond: 'C', off: 'H', defs: true, thread: 'M60', cut: 'M50', pumpOn: 'T84', pumpOff: 'T85', pause: 'M00', end: 'M02', tl: 'G51', tr: 'G52', tc: 'G50' } },
  mv2400r: { n: 'Mitsubishi MV2400R', ctl: 'Advance Plus (M800)', X: 600, Y: 400, Z: 310, UV: 150, tmax: 15, tH: 260, maxW: '1050 × 820 × 305 mm', maxKg: 1500, maxH: 305, wire: [0.1, 0.3], hole: 0.5, f: 1.05, drive: 'Bàn máy dạng tank cố định, nâng hạ bồn tự động',
    post: { cond: 'E', off: 'D', defs: false, thread: 'M60', cut: 'M50', pumpOn: 'T84', pumpOff: 'T85', pause: 'M00', end: 'M02', tl: 'G51', tr: 'G52', tc: 'G50' } },
};
const EDM_MAT = { tool: ['Thép dụng cụ (SKD11 / D2)', 1.0], mild: ['Thép thường (S45C / 1045)', 1.1], ss: ['Inox (SUS304)', 0.85], carbide: ['Hợp kim cứng (carbide)', 0.4], cu: ['Đồng (Cu)', 0.55], al: ['Nhôm', 1.8], ti: ['Titan', 0.7], gr: ['Graphite', 1.25] };
const EDM_TX = (vi, en) => LANG === 'en' ? en : vi;
const EDM = {
  s: Object.assign({ mc: 'aln400g', src: 'cad', H: 25, mat: 'tool', d: 0.25, wire: 'brass', ra: 0.8, skAuto: true, sk: 2, taper: 0, lead: 'line', leadL: 3, ov: 0.3, hole: 1.5, holeAt: 'edge', tab: 2, slugStop: true, alt: true, kind: {}, units: 'auto', post: {} },
    (() => { try { return JSON.parse(localStorage.getItem('easycam.edm') || '{}'); } catch (e) { return {}; } })()),
  t: 0, raf: null, speed: 300,
  save() { try { localStorage.setItem('easycam.edm', JSON.stringify(this.s)); } catch (e) { } },
  M() { return EDMM[this.s.mc] || EDMM.aln400g; },
  post() { return Object.assign({}, this.M().post, this.s.post[this.s.mc] || {}); },
  // ---------- source contours ----------
  contours() {
    const s = this.s; let loops = [];
    if (s.src === 'cad') { try { const ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis && !/tâm|center|kích thước|dim|phụ/i.test(Doc.layer(e.layer).name)); const r = chainsFrom(ents); loops = r.loops.filter(l => l.depth <= 1).map(l => ({ pts: l.pts.slice(), depth: l.depth })); } catch (e) { } }
    else if (typeof NLIB !== 'undefined' && NLIB[s.src]) { const L = NLIB[s.src].g(NLIB[s.src].v); loops = L.map((pts, i) => ({ pts, depth: i ? 1 : 0 })); }
    return loops.filter(l => l.pts.length > 2 && Math.abs(polyArea(l.pts)) > 0.01).map((l, i) => { // clean duplicate closing point
      let pts = l.pts; if (V.dist(pts[0], pts[pts.length - 1]) < 1e-6) pts = pts.slice(0, -1);
      const kind = s.kind[i] || (l.depth ? 'die' : 'punch'); return { i, pts, kind, depth: l.depth };
    }).sort((a, b) => { const o = Array.isArray(s.ord) ? s.ord : null; if (!o) return (a.kind === 'die' ? 0 : 1) - (b.kind === 'die' ? 0 : 1) || a.i - b.i; const ia = o.indexOf(a.i), ib = o.indexOf(b.i); return (ia < 0 ? 999 + a.i : ia) - (ib < 0 ? 999 + b.i : ib); });
  },
  // ---------- technology ----------
  tech() {
    const s = this.s, M = this.M(), d = +s.d, r = d / 2, matF = (EDM_MAT[s.mat] || EDM_MAT.tool)[1], H = Math.max(1, +s.H);
    const RA = [3.2, 1.6, 0.8, 0.45, 0.3], ACC = [0.010, 0.006, 0.004, 0.003, 0.002], STK = [0.03, 0.01, 0.005, 0.002], GAP = [0.012, 0.008, 0.005, 0.003];
    let k = s.skAuto ? RA.findIndex(x => x <= +s.ra + 1e-9) : Math.max(0, Math.min(4, Math.round(s.sk))); if (k < 0) k = 4;
    const g0 = 0.015 + 0.08 * d, R0 = 150 * Math.pow(d / 0.25, 0.9) * (s.wire === 'coated' ? 1.3 : 1) * matF * M.f; // rough removal mm²/min
    const fr = Math.min(40, R0 / H), passes = [];
    passes.push({ n: 'Thô', en: 'Rough', off: r + g0 + STK.slice(0, k).reduce((a, b) => a + b, 0), F: fr, ra: RA[0], ws: 10 * d / 0.25 + 2, col: '#ff5a3c' });
    for (let j = 0; j < k; j++) passes.push({ n: `Tinh ${j + 1}`, en: `Skim ${j + 1}`, off: r + GAP[j] + STK.slice(j + 1, k).reduce((a, b) => a + b, 0), F: Math.min(60, fr * [2.5, 4, 6, 8][j]), ra: RA[j + 1], ws: 6, col: ['#ffa24a', '#ffd166', '#7bd88f', '#5cc8ff'][j] });
    passes.forEach((p, i) => { p.H = i + 1; p.C = i + 1; });
    return { passes, k, ra: RA[k], acc: ACC[k], R0, g0, kerf: d + 2 * g0 };
  },
  // ---------- geometry ----------
  offsetLeft(pts, dd) { // closed polyline offset to the left of travel, arcs on convex corners
    const n = pts.length, out = [], N = (a, b) => { const t = V.norm(V.sub(b, a)); return { x: -t.y, y: t.x }; };
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p = pts[i], p1 = pts[(i + 1) % n], n1 = N(p0, p), n2 = N(p, p1), cr = (p.x - p0.x) * (p1.y - p.y) - (p.y - p0.y) * (p1.x - p.x);
      if (cr < -1e-9) { const a1 = Math.atan2(n1.y, n1.x); let sw = Math.atan2(n2.y, n2.x) - a1; while (sw > 0) sw -= TAU; while (sw < -TAU) sw += TAU; const m = Math.max(1, Math.ceil(Math.abs(sw) / (Math.PI / 12))); for (let j = 0; j <= m; j++) { const a = a1 + sw * j / m; out.push({ x: p.x + dd * Math.cos(a), y: p.y + dd * Math.sin(a) }); } }
      else { const dn = 1 + n1.x * n2.x + n1.y * n2.y; const f = dn > 0.05 ? dd / dn : dd; out.push({ x: p.x + (n1.x + n2.x) * f, y: p.y + (n1.y + n2.y) * f }); }
    }
    return out;
  },
  prep(c) { // orient (punch CW, die CCW → wire always on the left, G41) and start at the middle of the longest straight edge
    let pts = c.pts.slice(); const A = polyArea(pts); if ((c.kind === 'punch' && A > 0) || (c.kind === 'die' && A < 0)) pts.reverse();
    let bi = 0, bl = -1; for (let i = 0; i < pts.length; i++) { const l = V.dist(pts[i], pts[(i + 1) % pts.length]); if (l > bl) { bl = l; bi = i; } }
    const m = V.lerp(pts[bi], pts[(bi + 1) % pts.length], .5); pts = [m, ...pts.slice(bi + 1), ...pts.slice(0, bi + 1)];
    return pts;
  },
  plan(nominal) {
    const s = this.s, T = this.tech(), C = this.contours(); if (!C.length) return null; const mv = [], ops = []; let cur = null, T0 = 0;
    const add = (t, pts, extra = {}) => { mv.push({ t, pts, ...extra }); };
    const order = C.filter(c => c.kind !== 'skip'); // cut order = list order (default: dies first, punch outline last; hold & drag to change)
    order.forEach((c, ci) => {
      const base = this.prep(c), t0 = V.norm(V.sub(base[1], base[0])), nl = { x: -t0.y, y: t0.x }, L0 = polyLen(base);
      let hole; if (c.kind === 'die' && s.holeAt === 'center') { const B = base.reduce((a, p) => V.add(a, p), { x: 0, y: 0 }), cc = V.mul(B, 1 / base.length); hole = ptInPoly(cc, base) ? cc : V.add(base[0], V.mul(nl, s.leadL)); } else hole = V.add(base[0], V.mul(nl, Math.max(+s.leadL, +s.hole / 2 + T.passes[0].off + .2)));
      if (cur) { add('wirecut', [cur]); add('rapid', [cur, hole]); } add('thread', [hole]); cur = hole;
      const tabOn = c.kind === 'punch' && +s.tab > 0, loops = T.passes.map(p => nominal ? base.slice() : this.offsetLeft(base, p.off));
      const leadIn = (P0, lp) => { const S = lp[0], t = V.norm(V.sub(lp[1], S)), n = { x: -t.y, y: t.x }; if (s.lead === 'arc') { const rr = Math.min(+s.leadL * .45, V.dist(P0, S) * .45); const Cc = V.add(S, V.mul(n, rr)), A = V.sub(Cc, V.mul(t, rr)), arc = []; for (let i = 0; i <= 8; i++) { const f = i / 8 * Math.PI / 2; arc.push(V.sub(Cc, V.add(V.mul(t, rr * Math.cos(f)), V.mul(n, rr * Math.sin(f))))); } return [P0, A, ...arc.slice(1)]; } return [P0, S]; };
      const along = (lp, d0, d1) => { const o = [], S = []; let acc = 0; for (let i = 0; i < lp.length; i++) { S.push(acc); acc += V.dist(lp[i], lp[(i + 1) % lp.length]); } const tot = acc, at = d => { d = Math.max(0, Math.min(tot, d)); let i = S.findIndex((v, j) => d >= v && d <= (j + 1 < S.length ? S[j + 1] : tot)); if (i < 0) i = S.length - 1; const a = lp[i], b = lp[(i + 1) % lp.length], l = V.dist(a, b) || 1; return V.lerp(a, b, (d - S[i]) / l); };
        const fwd = d1 >= d0, lo = Math.min(d0, d1), hi = Math.max(d0, d1); o.push(at(lo)); for (let i = 1; i <= lp.length; i++) { const sd = i < S.length ? S[i] : tot; if (sd > lo && sd < hi) o.push(lp[i % lp.length]); } o.push(at(hi)); return { pts: fwd ? o : o.reverse(), tot }; };
      T.passes.forEach((p, k) => {
        const lp = loops[k], tot = polyLen(lp), tabS = tabOn ? Math.max(0, tot - s.tab) : tot;
        if (!tabOn) {
          add('lead', leadIn(cur, lp), { pass: k, ci }); add('cut', along(lp, 0, tot).pts, { pass: k, ci }); let end = lp[0];
          if (+s.ov > 0 && s.lead !== 'off') { const o = along(lp, 0, Math.min(+s.ov, tot)).pts; add('cut', o, { pass: k, ci, ov: true }); end = o[o.length - 1]; }
          add('lead', [end, cur], { pass: k, ci, out: true });
          if (k === 0 && c.kind === 'die' && s.slugStop) add('pause', [cur], { ci, why: 'slug' });
        } else {
          const rev = s.alt && k % 2 === 1; // skims run back and forth on the cut part, the tab stays until the end
          if (!rev) { add('lead', leadIn(cur, lp), { pass: k, ci }); add('cut', along(lp, 0, tabS).pts, { pass: k, ci }); const e = along(lp, 0, tabS).pts.slice(-1)[0];
            if (k === T.passes.length - 1 || !s.alt) { add('dry', along(lp, tabS, 0).pts, { pass: k, ci }); add('lead', [lp[0], cur], { pass: k, ci, out: true }); } void e; }
          else { add('cut', along(lp, tabS, 0).pts, { pass: k, ci, rev: true }); add('lead', [lp[0], cur], { pass: k, ci, out: true }); }
        }
      });
      if (tabOn) { // cut the tab with the rough condition, the slug drops
        if (s.slugStop) add('pause', [cur], { ci, why: 'tab' });
        const lp = loops[0], tot = polyLen(lp); add('lead', leadIn(cur, lp), { pass: 0, ci }); add('dry', along(lp, 0, tot - s.tab).pts, { pass: 0, ci }); add('cut', along(lp, tot - s.tab, tot + 0).pts, { pass: 0, ci, tab: true }); add('lead', [lp[0], cur], { pass: 0, ci, out: true });
      }
      ops.push({ c, hole, base, loops, L: L0 });
    });
    add('wirecut', [cur]);
    // timing
    mv.forEach(m => { m.len = m.pts && m.pts.length > 1 ? polyLen(m.pts, false) : 0; const p = T.passes[m.pass ?? 0];
      m.dur = m.t === 'thread' ? 0.5 : m.t === 'wirecut' ? 0.1 : m.t === 'pause' ? 0.5 : m.t === 'rapid' ? m.len / 1500 : m.t === 'dry' ? m.len / 300 : m.t === 'lead' ? m.len / Math.max(1, p.F) : m.len / Math.max(.1, m.tab ? T.passes[0].F : p.F); m.t0 = T0; T0 += m.dur; });
    const cutLen = T.passes.map((p, k) => mv.filter(m => m.pass === k && (m.t === 'cut' || m.t === 'lead')).reduce((a, m) => a + m.len, 0));
    const tPass = T.passes.map((p, k) => mv.filter(m => m.pass === k && (m.t === 'cut' || m.t === 'lead')).reduce((a, m) => a + m.dur, 0));
    const wireM = T.passes.reduce((a, p, k) => a + p.ws * tPass[k], 0), wireKg = Math.PI * (s.d / 2) ** 2 * wireM * 1000 * 8.5e-6, cost = wireKg * (s.wire === 'coated' ? 18 : 12);
    return { mv, T: T0, ops, tech: T, cutLen, tPass, wireM, wireKg, cost, threads: mv.filter(m => m.t === 'thread').length };
  },
  checks(R) {
    const s = this.s, M = this.M(), o = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; R.ops.forEach(op => op.base.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }));
    const w = x1 - x0, h = y1 - y0, ok = (c, t) => o.push([c, t]);
    ok(w <= M.X && h <= M.Y, EDM_TX(`Kích thước ${fmt(w, 1)} × ${fmt(h, 1)} mm ${w <= M.X && h <= M.Y ? '≤' : '>'} hành trình X/Y ${M.X} × ${M.Y} mm`, `Size ${fmt(w, 1)} × ${fmt(h, 1)} mm ${w <= M.X && h <= M.Y ? '≤' : '>'} X/Y travel ${M.X} × ${M.Y} mm`));
    ok(+s.H <= M.maxH, EDM_TX(`Chiều dày ${s.H} mm ${+s.H <= M.maxH ? '≤' : '>'} chiều cao phôi tối đa ${M.maxH} mm`, `Thickness ${s.H} mm ${+s.H <= M.maxH ? '≤' : '>'} max workpiece height ${M.maxH} mm`));
    ok(+s.d >= M.wire[0] && +s.d <= M.wire[1], EDM_TX(`Dây Ø${s.d} trong khoảng máy Ø${M.wire[0]}–${M.wire[1]} mm`, `Wire Ø${s.d} within machine range Ø${M.wire[0]}–${M.wire[1]} mm`));
    ok(+s.hole >= M.hole, EDM_TX(`Lỗ mồi Ø${s.hole} ${+s.hole >= M.hole ? '≥' : '<'} tối thiểu Ø${M.hole} mm`, `Start hole Ø${s.hole} ${+s.hole >= M.hole ? '≥' : '<'} minimum Ø${M.hole} mm`));
    if (+s.taper) { const lim = M.tmax * Math.min(1, M.tH / Math.max(1, +s.H)); ok(Math.abs(+s.taper) <= M.tmax && Math.abs(+s.taper) * 1 <= Math.max(lim, M.tmax), EDM_TX('Côn', 'Taper') + ` ${s.taper}° — ±${M.tmax}° @ ${M.tH} mm; U/V ${fmt(Math.tan(Math.abs(+s.taper) * Math.PI / 180) * +s.H, 2)} mm ${Math.tan(Math.abs(+s.taper) * Math.PI / 180) * +s.H <= M.UV / 2 ? '≤' : '>'} ${M.UV / 2} mm`); }
    R.ops.filter(op => op.c.kind === 'die').forEach((op, i) => { let mn = 1e9; const b = op.base, S = [0]; for (let i = 1; i <= b.length; i++) S.push(S[i - 1] + V.dist(b[i - 1], b[i % b.length])); const tot = S[b.length]; for (let a = 0; a < b.length; a++) for (let j = a + 1; j < b.length; j++) { const d = V.dist(b[a], b[j]), al = Math.min(S[j] - S[a], tot - S[j] + S[a]); if (al > 3 * d) mn = Math.min(mn, d); } if (mn < R.tech.kerf * 1.2) ok(false, EDM_TX(`Lỗ ${i + 1}: chỗ hẹp ~${fmt(mn, 2)} mm gần bằng khe cắt ${fmt(R.tech.kerf, 3)} mm`, `Hole ${i + 1}: narrow spot ~${fmt(mn, 2)} mm close to the kerf ${fmt(R.tech.kerf, 3)} mm`)); });
    return o;
  },
  // ---------- NC ----------
  nc(R) {
    R = this.plan(true) || R; // NC is programmed on the part contour; the control applies the wire offset (G41/G42 + register)
    const s = this.s, M = this.M(), Q = this.post(), inch = s.units === 'in' || (s.units === 'auto' && P.units === 'in'), k = inch ? 1 / 25.4 : 1, dp = inch ? 4 : 3, f = v => (v * k).toFixed(dp), T = R.tech;
    const o = ['%', `O5001 (${ascii(P.name || 'PART').toUpperCase()} - WIRE EDM)`, `(EASYCAM - CREATED BY DUC NGUYEN)`, `(MACHINE ${M.n.toUpperCase()} - ${M.ctl.toUpperCase()})`, `(WIRE D${s.d} MM ${s.wire === 'coated' ? 'COATED' : 'BRASS'} - ${ascii(EDM_MAT[s.mat][0]).toUpperCase()} T=${s.H} MM)`, `(PASSES ${T.passes.length} - RA ${T.ra} UM - ${inch ? 'INCH' : 'MM'})`];
    T.passes.forEach(p => o.push(Q.defs ? `${Q.off}${String(p.H).padStart(3, '0')}=+${f(p.off)} (${p.en.toUpperCase()})` : `(${Q.off}${String(p.H).padStart(2, '0')} = ${f(p.off)} ${p.en.toUpperCase()} F${f(p.F)})`));
    o.push(inch ? 'G20' : 'G21', 'G90'); let first = true, lastPass = -1, comp = '';
    const reg = p => Q.defs ? `${Q.off}${String(p.H).padStart(3, '0')}` : `${Q.off}${String(p.H).padStart(2, '0')}`, cond = p => `${Q.cond}${String(p.C).padStart(3, '0')}`;
    R.mv.forEach(m => {
      if (m.t === 'thread') { const h = m.pts[0]; if (first) { o.push(`G92 X${f(h.x)} Y${f(h.y)} (START HOLE 1 - WIRE THREADED)`, `${Q.pumpOn} (PUMP ON)`); first = false; } else o.push(`${Q.thread} (THREAD WIRE)`, `${Q.pumpOn}`); if (+s.taper) o.push(`${+s.taper > 0 ? Q.tl : Q.tr} A${Math.abs(+s.taper).toFixed(3)} (TAPER)`); }
      else if (m.t === 'wirecut') { if (+s.taper) o.push(Q.tc); o.push(`${Q.pumpOff}`, `${Q.cut} (CUT WIRE)`); }
      else if (m.t === 'rapid') o.push(`G00 X${f(m.pts[1].x)} Y${f(m.pts[1].y)}`);
      else if (m.t === 'pause') o.push(`${Q.pause} (${m.why === 'slug' ? 'REMOVE SLUG' : 'SECURE PART BEFORE TAB CUT'})`);
      else { const p = T.passes[m.tab ? 0 : m.pass], g = m.rev ? 'G42' : 'G41';
        if (m.t === 'lead' && !m.out) { if (lastPass !== (m.tab ? 0 : m.pass) || m.tab) { o.push(`(${(m.tab ? 'TAB CUT' : p.en).toUpperCase()})`, `${cond(p)}`); lastPass = m.tab ? 0 : m.pass; } m.pts.slice(1).forEach((q, i) => o.push(i === 0 ? `${g} ${reg(p)} G01 X${f(q.x)} Y${f(q.y)}` : `G01 X${f(q.x)} Y${f(q.y)}`)); comp = g; }
        else if (m.t === 'lead' && m.out) { o.push(`G40 G01 X${f(m.pts[1].x)} Y${f(m.pts[1].y)}`); comp = ''; }
        else if (m.t === 'dry') { o.push(`(DRY RUN IN KERF)`); m.pts.slice(1).forEach(q => o.push(`G01 X${f(q.x)} Y${f(q.y)}`)); }
        else { if (m.rev && comp !== 'G42') { o.push(`(${p.en.toUpperCase()} - REVERSE)`, `${cond(p)}`, `G42 ${reg(p)} G01 X${f(m.pts[0].x)} Y${f(m.pts[0].y)}`); comp = 'G42'; lastPass = m.pass; } m.pts.slice(1).forEach(q => o.push(`G01 X${f(q.x)} Y${f(q.y)}`)); }
      }
    });
    o.push(`${Q.end}`, '%'); return o.join('\n');
  },
  // ---------- UI ----------
  render(el) {
    this.stop(); const s = this.s, M = this.M(); let R = null, err = ''; try { R = this.plan(); } catch (e) { err = e.message; console.error(e); } this.R = R; const T = R?.tech || this.tech();
    const opt = (k, o) => Object.entries(o).map(([v, n]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('');
    const fmtT = m => m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)}′` : `${fmt(m, 1)}′`;
    const C = this.contours(), Q = this.post();
    el.innerHTML = `<div class="pg"><header class="pghead"><div><h2>EDM cắt dây</h2><p class="mut">Chày / cối từ bản vẽ 2D hoặc thư viện · bù dây tự động · cắt tinh theo Ra · lead-in/out · mô phỏng · NC</p></div><button class="btn" id="eNC">${icon('nc')}Tải NC</button></header>
    <div class="pgrid">
      <section class="pcard"><h3>${icon('edm')}Máy cắt dây</h3><div class="seg" style="margin-bottom:10px">${Object.entries(EDMM).map(([k, m]) => `<button class="${s.mc === k ? 'on' : ''}" data-mc="${k}">${m.n}</button>`).join('')}</div>
        <div class="ekv">${[['Bộ điều khiển', M.ctl], ['Hành trình X/Y/Z', `${M.X} / ${M.Y} / ${M.Z} mm`], ['U/V', `${M.UV} × ${M.UV} mm`], ['Côn tối đa', `±${M.tmax}° @ ${M.tH} mm`], ['Phôi tối đa', `${M.maxW} · ${M.maxKg} kg`], ['Dây', `Ø${M.wire[0]}–${M.wire[1]} mm · ${EDM_TX('lỗ mồi', 'start hole')} ≥ Ø${M.hole}`], ['Kết cấu', M.drive]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div></section>
      <section class="pcard"><h3>${icon('cad')}Chi tiết</h3><div class="form3">
        <label>Nguồn<select data-e="src"><option value="cad" ${s.src === 'cad' ? 'selected' : ''}>Bản vẽ 2D</option>${typeof NLIB !== 'undefined' ? Object.entries(NLIB).map(([k, v]) => `<option value="${k}" ${s.src === k ? 'selected' : ''}>${EDM_TX('Mẫu: ' + v.n, 'Sample: ' + v.en)}</option>`).join('') : ''}</select></label>
        <label>Chiều dày (mm)<input type="number" step="any" data-e="H" value="${s.H}"></label><label>Vật liệu<select data-e="mat">${opt('mat', Object.fromEntries(Object.entries(EDM_MAT).map(([k, v]) => [k, v[0]])))}</select></label></div>
        <p class="hint" style="margin:4px 0 6px">${EDM_TX('Thứ tự cắt = thứ tự danh sách. Giữ & kéo để đổi.', 'Cut order = list order. Hold & drag to change.')}${Array.isArray(s.ord) ? ` <button class="btn ghost sm" id="eOrdR">${EDM_TX('Tự động (cối trước)', 'Auto (dies first)')}</button>` : ''}</p><div class="list">${C.map((c, i) => `<div class="li"><b class="apn">${i + 1}</b><span class="sw2" style="background:${c.kind === 'punch' ? '#3d8bff' : '#ff8a3d'}"></span><span class="nm">${EDM_TX('Biên dạng', 'Profile')} ${c.i + 1}<small>${c.depth ? L('Lỗ trong') : L('Biên ngoài')} · ${fmt(polyLen(c.pts), 1)} mm</small></span><select data-kind="${c.i}" style="width:auto;height:32px"><option value="punch" ${c.kind === 'punch' ? 'selected' : ''}>Chày (giữ phần trong)</option><option value="die" ${c.kind === 'die' ? 'selected' : ''}>Cối / lỗ (giữ phần ngoài)</option><option value="skip" ${c.kind === 'skip' ? 'selected' : ''}>Bỏ qua</option></select></div>`).join('') || `<p class="hint">Chưa có biên dạng kín — vẽ ở Vẽ 2D hoặc chọn mẫu.</p>`}</div></section>
      <section class="pcard"><h3>${icon('settings')}Dây & chất lượng</h3><div class="form3">
        <label>Đường kính dây<select data-e="d">${opt('d', { 0.1: 'Ø0.10 mm', 0.15: 'Ø0.15 mm', 0.2: 'Ø0.20 mm', 0.25: 'Ø0.25 mm', 0.3: 'Ø0.30 mm' })}</select></label>
        <label>Loại dây<select data-e="wire">${opt('wire', { brass: 'Đồng thau', coated: 'Phủ kẽm (nhanh)' })}</select></label>
        <label>Số lần tinh<select data-e="skAuto">${opt('skAuto', { true: 'Tự động theo Ra', false: 'Tự chọn' })}</select></label>
        ${s.skAuto ? `<label>Ra yêu cầu (µm)<select data-e="ra">${opt('ra', { 3.2: 'Ra 3.2 (chỉ cắt thô)', 1.6: 'Ra 1.6', 0.8: 'Ra 0.8', 0.45: 'Ra 0.45', 0.3: 'Ra 0.3' })}</select></label>` : `<label>Số lần tinh<input type="number" min="0" max="4" data-e="sk" value="${s.sk}"></label>`}
        <label>Góc côn (°)<input type="number" step="0.1" data-e="taper" value="${s.taper}"></label>
        <label>Đơn vị NC<select data-e="units">${opt('units', { auto: EDM_TX('Theo app', 'Follow app') + ' (' + (P.units === 'in' ? 'IN' : 'MM') + ')', mm: 'MM (G21)', in: 'IN (G20)' })}</select></label></div></section>
      <section class="pcard"><h3>${icon('move')}Lỗ mồi & lead-in/out</h3><div class="form3">
        <label>Lead-in/out<select data-e="lead">${opt('lead', { off: 'Không (vào thẳng)', line: 'Đường thẳng', arc: 'Cung tiếp tuyến' })}</select></label>
        <label>Dài lead (mm)<input type="number" step="0.5" data-e="leadL" value="${s.leadL}"></label><label>Chạy chồng (mm)<input type="number" step="0.1" data-e="ov" value="${s.ov}"></label>
        <label>Ø lỗ mồi (mm)<input type="number" step="0.1" data-e="hole" value="${s.hole}"></label><label>Lỗ mồi cối<select data-e="holeAt">${opt('holeAt', { edge: 'Gần biên', center: 'Giữa lỗ' })}</select></label>
        <label>Chừa cầu chày (mm)<input type="number" step="0.5" data-e="tab" value="${s.tab}"></label>
        <label>Dừng lấy lõi / giữ chi tiết<select data-e="slugStop">${opt('slugStop', { true: 'Có (M00)', false: 'Không' })}</select></label><label>Cắt tinh đảo chiều<select data-e="alt">${opt('alt', { true: 'Có', false: 'Không' })}</select></label></div>
        <p class="hint">${EDM_TX(`Chày: lỗ mồi ở ngoài, chừa cầu ${s.tab} mm cho các lần tinh rồi mới cắt cầu. Cối: cắt thô, dừng lấy lõi, rồi cắt tinh. Lead-in vào giữa cạnh thẳng dài nhất để vết dừng không nằm ở góc.`, `Punch: start hole outside, a ${s.tab} mm tab holds the part during skims, then the tab is cut. Die: rough cut, stop to remove the slug, then skim. Lead-in enters at the middle of the longest straight edge so the witness mark is not on a corner.`)}</p></section>
    </div>
    ${err ? `<p class="hint" style="color:var(--err)">${esc(err)}</p>` : ''}
    ${R ? `<div class="stat" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))"><div><b>${fmtT(R.T)}</b><small>${EDM_TX(`Tổng thời gian · ${R.threads} lần xỏ dây`, `Total time · ${R.threads} threadings`)}</small></div><div><b>${fmt(R.cutLen.reduce((a, b) => a + b, 0) / 1000, 2)} m</b><small>Chiều dài cắt (mọi lượt)</small></div><div><b>Ra ${T.ra}</b><small>±${T.acc} mm · ${T.passes.length} ${EDM_TX('lượt', 'passes')}</small></div><div><b>${fmt(T.kerf, 3)} mm</b><small>Khe cắt (dây + khe phóng điện)</small></div><div><b>${fmt(R.wireM, 0)} m</b><small>${EDM_TX('Dây', 'Wire')} ${fmt(R.wireKg, 2)} kg ≈ $${fmt(R.cost, 2)}</small></div></div>
    <section class="pcard"><h3>${icon('calc')}Thông số tự tính từng lượt</h3><div class="scroll"><table class="tbl"><thead><tr><th>Lượt</th><th>Điều kiện</th><th>${EDM_TX('Bù dây', 'Wire offset')} ${Q.off}</th><th>Tốc độ (mm/ph)</th><th>Ra (µm)</th><th>Dài (mm)</th><th>Thời gian</th></tr></thead><tbody>${T.passes.map((p, k) => `<tr><td><i class="lg" style="background:${p.col}"></i>${EDM_TX(p.n, p.en)}</td><td>${Q.cond}${String(p.C).padStart(3, '0')}</td><td>${Q.off}${String(p.H).padStart(3, '0')} = ${fmt(p.off, 4)}</td><td>${fmt(p.F, 2)}</td><td>${p.ra}</td><td>${fmt(R.cutLen[k], 1)}</td><td>${fmtT(R.tPass[k])}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">${EDM_TX(`<b>Cách tính:</b> bù dây = bán kính dây ${fmt(s.d / 2, 3)} + khe phóng điện + lượng chừa cho các lần tinh sau. Tốc độ thô = năng suất ${fmt(T.R0, 0)} mm²/ph (theo dây, vật liệu, máy) ÷ chiều dày ${s.H} mm. Số lần tinh chọn theo Ra yêu cầu. Thông số điều kiện thật (${Q.cond}…) lấy theo bảng công nghệ của máy — các số ở đây để ước lượng.`, `<b>How it is calculated:</b> wire offset = wire radius ${fmt(s.d / 2, 3)} + spark gap + stock left for the following skims. Rough speed = removal rate ${fmt(T.R0, 0)} mm²/min (wire, material, machine) ÷ thickness ${s.H} mm. Skim count follows the required Ra. Real condition settings (${Q.cond}…) come from the machine's technology tables — these numbers are estimates.`)}</p>
      <div class="checks">${this.checks(R).map(([ok, t]) => `<div class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${t}</div>`).join('')}</div></section>
    <section class="pcard"><h3>${icon('play')}Mô phỏng cắt dây</h3>
      <div class="row gap" style="align-items:center;margin-bottom:8px"><button class="btn sm" id="ePlay">${icon('play')}Chạy</button><button class="ib" id="eRst" title="Về đầu">${icon('undo')}</button><input type="range" id="eProg" min="0" max="1000" value="0" style="flex:1"><select id="eSpd" style="width:auto;height:34px">${[60, 300, 1000, 3000].map(v => `<option value="${v}" ${this.speed == v ? 'selected' : ''}>${v}×</option>`).join('')}</select></div>
      <div class="row gap hint" style="justify-content:space-between;margin:0 0 6px"><span id="eNow">—</span><span id="eTime" class="mono"></span></div>
      <canvas id="eCv" style="width:100%;display:block;border-radius:12px;touch-action:none"></canvas>
      <div class="row gap wrap hint" style="margin-top:6px">${T.passes.map(p => `<span><i class="lg" style="background:${p.col}"></i>${EDM_TX(p.n, p.en)}</span>`).join('')}<span><i class="lg" style="background:#19d3b0"></i>Lead-in/out</span><span><i class="lg" style="background:#8fd3ff"></i>Chạy không</span></div></section>
    <section class="pcard"><h3>${icon('nc')}${EDM_TX('Chương trình NC', 'NC program')} · ${M.n}</h3><div class="row gap wrap" style="margin-bottom:8px"><button class="btn ghost sm" id="eCopy">${icon('copy')}Sao chép</button><button class="btn ghost sm" id="eDl">${icon('download')}Tải .nc</button></div>
      <pre class="nc mono" id="eCode" style="max-height:320px;overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px;font-size:12px;margin:0"></pre>
      <details style="margin-top:10px"><summary><b>Mã máy (sửa cho đúng máy của bạn)</b></summary><div class="form3" style="margin-top:8px">${[['cond', 'Mã điều kiện'], ['off', 'Thanh ghi bù'], ['thread', 'Xỏ dây'], ['cut', 'Cắt dây'], ['pumpOn', 'Bật bơm'], ['pumpOff', 'Tắt bơm'], ['pause', 'Dừng'], ['end', 'Kết thúc'], ['tl', 'Côn trái'], ['tr', 'Côn phải'], ['tc', 'Huỷ côn']].map(([k, n]) => `<label>${n}<input type="text" data-pq="${k}" value="${esc(Q[k])}" style="font-family:var(--mono)"></label>`).join('')}</div><p class="hint">Mã M/T mặc định là mã phổ biến — kiểm tra lại với sách hướng dẫn máy trước khi chạy.</p></details></section>` : ''}
    </div>`;
    const re = () => { this.save(); this.render(el); };
    el.querySelectorAll('[data-mc]').forEach(b => b.onclick = () => { s.mc = b.dataset.mc; re(); });
    el.querySelectorAll('[data-e]').forEach(i => i.onchange = () => { const k = i.dataset.e, v = i.value; s[k] = v === 'true' ? true : v === 'false' ? false : ['src', 'mat', 'wire', 'lead', 'holeAt', 'units'].includes(k) ? v : +v; if (k === 'src') { s.kind = {}; delete s.ord; } re(); });
    el.querySelectorAll('[data-kind]').forEach(i => i.onchange = () => { s.kind[+i.dataset.kind] = i.value; re(); });
    const orr = $('#eOrdR', el); if (orr) orr.onclick = () => { delete s.ord; re(); };
    el.querySelectorAll('[data-pq]').forEach(i => i.onchange = () => { (s.post[s.mc] ||= {})[i.dataset.pq] = i.value.trim(); re(); });
    if (!R) return;
    const code = this.nc(R); $('#eCode', el).textContent = code;
    const fn = `${ascii(P.name || 'part').replace(/\s+/g, '_')}_${s.mc}.nc`;
    $('#eNC', el).onclick = $('#eDl', el).onclick = () => saveFile(fn, code); $('#eCopy', el).onclick = () => copyText(code);
    const cv = $('#eCv', el), prog = $('#eProg', el), tm = $('#eTime', el), now = $('#eNow', el);
    const show = () => { prog.value = Math.round(this.t / R.T * 1000); tm.textContent = `${fmtT(this.t)} / ${fmtT(R.T)}`; const m = R.mv.filter(m => m.t0 <= this.t).slice(-1)[0]; now.textContent = m ? this.label(m, R) : '—'; this.draw(cv, R); };
    prog.oninput = () => { this.t = prog.value / 1000 * R.T; show(); };
    $('#eSpd', el).onchange = e => this.speed = +e.target.value;
    $('#eRst', el).onclick = () => { this.stop(); this.t = 0; $('#ePlay', el).innerHTML = icon('play') + 'Chạy'; show(); };
    $('#ePlay', el).onclick = () => { if (this.raf) { this.stop(); $('#ePlay', el).innerHTML = icon('play') + 'Chạy'; return; } if (this.t >= R.T) this.t = 0; $('#ePlay', el).innerHTML = icon('pause') + 'Dừng'; let last = performance.now();
      const step = n => { if (!cv.isConnected) return this.stop(); this.t = Math.min(R.T, this.t + (n - last) / 60000 * this.speed); last = n; show(); if (this.t >= R.T) { this.stop(); $('#ePlay', el).innerHTML = icon('play') + 'Chạy'; return; } this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); };
    this.t = Math.min(this.t, R.T); show();
  },
  label(m, R) { const p = R.tech.passes[m.pass ?? 0]; return { thread: 'Xỏ dây tại lỗ mồi', wirecut: 'Cắt dây', rapid: 'Chạy nhanh tới lỗ mồi kế', pause: m.why === 'slug' ? 'M00 — lấy lõi ra' : 'M00 — giữ chi tiết trước khi cắt cầu', dry: 'Chạy không trong rãnh cắt', lead: m.out ? 'Lead-out về lỗ mồi' : `Lead-in · ${EDM_TX(p.n, p.en)}`, cut: m.tab ? 'Cắt cầu — chi tiết rời ra' : `${EDM_TX(p.n, p.en)}${m.rev ? EDM_TX(' (đảo chiều)', ' (reverse)') : ''} · F${fmt(p.F, 1)} ${EDM_TX('mm/ph', 'mm/min')} · ${EDM_TX('bù', 'offset')} ${fmt(p.off, 3)}` }[m.t] || ''; },
  draw(cv, R) {
    const s = this.s, w = cv.clientWidth || 320; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; R.ops.forEach(op => op.base.concat([op.hole]).forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }));
    const pad = 18, k = Math.min((w - 2 * pad) / Math.max(1, x1 - x0), (Math.min(innerHeight * .55, 520) - 2 * pad) / Math.max(1, y1 - y0)), h = (y1 - y0) * k + 2 * pad;
    if (cv.width !== Math.round(w * devicePixelRatio) || cv.height !== Math.round(h * devicePixelRatio)) { cv.width = Math.round(w * devicePixelRatio); cv.height = Math.round(h * devicePixelRatio); cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); const ox = (w - (x1 - x0) * k) / 2;
    const X = p => ox + (p.x - x0) * k, Y = p => h - pad - (p.y - y0) * k, line = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p), Y(p)) : c.moveTo(X(p), Y(p))); };
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#16324a'); g.addColorStop(1, '#0c1824'); c.fillStyle = g; c.fillRect(0, 0, w, h); // dielectric water
    const T = this.t, done = R.mv.filter(m => m.t0 + m.dur <= T);
    // workpiece (slugs drop out when finished)
    const punch = R.ops.find(o => o.c.kind === 'punch'), slugOut = ci => done.some(m => m.ci === ci && m.t === 'pause' && m.why === 'slug') || (R.ops[ci]?.c.kind === 'punch' && done.some(m => m.ci === ci && m.tab));
    c.beginPath(); const bb = 12 / k; [[x0 - bb, y0 - bb], [x1 + bb, y0 - bb], [x1 + bb, y1 + bb], [x0 - bb, y1 + bb]].forEach(([x, y], i) => i ? c.lineTo(X({ x, y }), Y({ x, y })) : c.moveTo(X({ x, y }), Y({ x, y }))); c.closePath();
    R.ops.forEach((op, ci) => { if (op.c.kind === 'die' && slugOut(ci)) { op.base.forEach((p, i) => i ? c.lineTo(X(p), Y(p)) : c.moveTo(X(p), Y(p))); c.closePath(); } });
    c.fillStyle = punch ? '#5d6a77' : '#7d8a97'; c.fill('evenodd');
    if (punch) { const pi = R.ops.indexOf(punch); c.beginPath(); punch.base.forEach((p, i) => i ? c.lineTo(X(p), Y(p)) : c.moveTo(X(p), Y(p))); c.closePath(); R.ops.forEach((op, ci) => { if (op.c.kind === 'die' && slugOut(ci)) { op.base.forEach((p, i) => i ? c.lineTo(X(p), Y(p)) : c.moveTo(X(p), Y(p))); c.closePath(); } }); c.fillStyle = slugOut(pi) ? '#a9b6c3' : '#8b98a5'; c.fill('evenodd'); }
    c.strokeStyle = '#cfd8e2'; c.lineWidth = 1; R.ops.forEach(op => { line(op.base); c.closePath(); c.stroke(); });
    if (+s.taper) { c.setLineDash([3, 3]); c.strokeStyle = '#c77dff'; R.ops.forEach(op => { const d = Math.tan(+s.taper * Math.PI / 180) * +s.H; line(this.offsetLeft(op.base, d)); c.closePath(); c.stroke(); }); c.setLineDash([]); }
    R.ops.forEach(op => { c.fillStyle = '#0b1118'; c.strokeStyle = '#ffd166'; c.beginPath(); c.arc(X(op.hole), Y(op.hole), Math.max(2.5, s.hole / 2 * k), 0, TAU); c.fill(); c.stroke(); });
    let head = null, cur = null;
    for (const m of R.mv) { if (m.t0 > T) break; cur = m; const f = m.dur ? Math.min(1, (T - m.t0) / m.dur) : 1;
      if (!m.pts || m.pts.length < 2) { head = m.pts?.[0] || head; continue; }
      let pts = m.pts; if (f < 1) { const Lm = m.len * f; let acc = 0; const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const d = V.dist(pts[i - 1], pts[i]); if (acc + d >= Lm) { o.push(V.lerp(pts[i - 1], pts[i], d ? (Lm - acc) / d : 0)); break; } acc += d; o.push(pts[i]); } pts = o; }
      const p = R.tech.passes[m.pass ?? 0]; c.setLineDash(m.t === 'rapid' || m.t === 'dry' ? [4, 4] : []); c.strokeStyle = m.t === 'lead' ? '#19d3b0' : m.t === 'rapid' || m.t === 'dry' ? '#8fd3ff' : m.tab ? '#ff5a3c' : p.col; c.lineWidth = m.t === 'cut' ? Math.max(1.5, R.tech.kerf * k) : 1.3; line(pts); c.stroke(); c.setLineDash([]); head = pts[pts.length - 1];
    }
    if (head) { const cutting = cur && (cur.t === 'cut' || cur.t === 'lead') && T < cur.t0 + cur.dur; const r = cutting ? 16 : 9, gg = c.createRadialGradient(X(head), Y(head), 0, X(head), Y(head), r); gg.addColorStop(0, '#ffffff'); gg.addColorStop(.25, cutting ? '#9fe8ff' : '#ffd166'); gg.addColorStop(1, 'rgba(80,200,255,0)'); c.fillStyle = gg; c.beginPath(); c.arc(X(head), Y(head), r, 0, TAU); c.fill();
      if (cutting) { c.strokeStyle = '#e8fbff'; c.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, l = 4 + Math.random() * 8; c.beginPath(); c.moveTo(X(head), Y(head)); c.lineTo(X(head) + Math.cos(a) * l, Y(head) + Math.sin(a) * l); c.stroke(); } } }
    // side view inset: upper/lower guide, wire through the workpiece (shows taper)
    const iw = 74, ih = 92, ix = w - iw - 8, iy = 8; c.fillStyle = 'rgba(8,14,20,.78)'; c.fillRect(ix, iy, iw, ih); c.strokeStyle = '#ffffff22'; c.strokeRect(ix + .5, iy + .5, iw - 1, ih - 1);
    c.fillStyle = '#8b98a5'; c.fillRect(ix + 10, iy + 34, iw - 20, 26); c.fillStyle = '#c9d3dc'; c.fillRect(ix + iw / 2 - 9, iy + 8, 18, 12); c.fillRect(ix + iw / 2 - 9, iy + ih - 20, 18, 12);
    const tx = Math.max(-14, Math.min(14, Math.tan((+s.taper || 0) * Math.PI / 180) * 34)); c.strokeStyle = '#ffd166'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(ix + iw / 2 + tx, iy + 20); c.lineTo(ix + iw / 2 - tx, iy + ih - 20); c.stroke();
    c.fillStyle = '#cfd8e2'; c.font = '9px sans-serif'; c.fillText(`T ${s.H} · ${s.taper || 0}°`, ix + 6, iy + ih - 3);
  },
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; },
};
PAGES.edm = { hint: 'Cắt dây EDM: bù dây, cắt tinh theo Ra, lead-in/out, mô phỏng, NC', render: el => EDM.render(el), leave: () => EDM.stop() };
if (typeof I18N !== 'undefined') Object.assign(I18N, {
  'EDM cắt dây': 'Wire EDM', 'Chày / cối từ bản vẽ 2D hoặc thư viện · bù dây tự động · cắt tinh theo Ra · lead-in/out · mô phỏng · NC': 'Punch / die from the 2D drawing or library · automatic wire offset · skims from Ra · lead-in/out · simulation · NC',
  'Tải NC': 'Download NC', 'Máy cắt dây': 'Wire EDM machine', 'Bộ điều khiển': 'Control', 'Hành trình X/Y/Z': 'Travel X/Y/Z', 'Côn tối đa': 'Max taper', 'Phôi tối đa': 'Max workpiece', 'Dây': 'Wire', 'Kết cấu': 'Build',
  'Động cơ tuyến tính X/Y/U/V, thước quang tuyệt đối': 'Linear motors X/Y/U/V, absolute glass scales', 'Bàn máy dạng tank cố định, nâng hạ bồn tự động': 'Fixed table, automatic rising work tank',
  'Nguồn': 'Source', 'Bản vẽ 2D': '2D drawing', 'Chiều dày (mm)': 'Thickness (mm)', 'Vật liệu': 'Material', 'Thép dụng cụ (SKD11 / D2)': 'Tool steel (SKD11 / D2)', 'Thép thường (S45C / 1045)': 'Carbon steel (S45C / 1045)', 'Inox (SUS304)': 'Stainless (304)', 'Hợp kim cứng (carbide)': 'Carbide', 'Đồng (Cu)': 'Copper', 'Nhôm': 'Aluminium', 'Titan': 'Titanium',
  'Lỗ trong': 'Inner hole', 'Biên ngoài': 'Outer profile', 'Chày (giữ phần trong)': 'Punch (keep inside)', 'Cối / lỗ (giữ phần ngoài)': 'Die / hole (keep outside)', 'Bỏ qua': 'Skip', 'Chưa có biên dạng kín — vẽ ở Vẽ 2D hoặc chọn mẫu.': 'No closed profile — draw in 2D or pick a sample.',
  'Dây & chất lượng': 'Wire & quality', 'Đường kính dây': 'Wire diameter', 'Loại dây': 'Wire type', 'Đồng thau': 'Brass', 'Phủ kẽm (nhanh)': 'Zinc-coated (faster)', 'Số lần tinh': 'Skim passes', 'Tự động theo Ra': 'Auto from Ra', 'Tự chọn': 'Manual', 'Ra yêu cầu (µm)': 'Required Ra (µm)', 'Ra 3.2 (chỉ cắt thô)': 'Ra 3.2 (rough only)', 'Góc côn (°)': 'Taper angle (°)', 'Đơn vị NC': 'NC units',
  'Lỗ mồi & lead-in/out': 'Start holes & lead-in/out', 'Không (vào thẳng)': 'None (direct)', 'Cung tiếp tuyến': 'Tangent arc', 'Chạy chồng (mm)': 'Overcut (mm)', 'Ø lỗ mồi (mm)': 'Start hole Ø (mm)', 'Lỗ mồi cối': 'Die start hole', 'Gần biên': 'Near the edge', 'Giữa lỗ': 'Hole centre', 'Chừa cầu chày (mm)': 'Punch tab (mm)', 'Dừng lấy lõi / giữ chi tiết': 'Stop for slug / part', 'Có (M00)': 'Yes (M00)', 'Cắt tinh đảo chiều': 'Reverse skims', 'Có': 'Yes',
  'Tổng thời gian': 'Total time', 'Chiều dài cắt (mọi lượt)': 'Cut length (all passes)', 'Khe cắt (dây + khe phóng điện)': 'Kerf (wire + spark gap)', 'Thông số tự tính từng lượt': 'Auto-calculated passes', 'Lượt': 'Pass', 'Điều kiện': 'Condition', 'Tốc độ (mm/ph)': 'Speed (mm/min)', 'Dài (mm)': 'Length (mm)', 'Thời gian': 'Time', 'Thô': 'Rough',
  'Mô phỏng cắt dây': 'Wire EDM simulation', 'Chạy không': 'Dry run', 'Mã máy (sửa cho đúng máy của bạn)': 'Machine codes (edit to match your machine)', 'Mã điều kiện': 'Condition code', 'Thanh ghi bù': 'Offset register', 'Xỏ dây': 'Thread wire', 'Cắt dây': 'Cut wire', 'Bật bơm': 'Pump on', 'Tắt bơm': 'Pump off', 'Kết thúc': 'End', 'Côn trái': 'Taper left', 'Côn phải': 'Taper right', 'Huỷ côn': 'Taper cancel',
  'Mã M/T mặc định là mã phổ biến — kiểm tra lại với sách hướng dẫn máy trước khi chạy.': 'Default M/T codes are common ones — check them against the machine manual before running.',
  'Xỏ dây tại lỗ mồi': 'Threading at start hole', 'Chạy nhanh tới lỗ mồi kế': 'Rapid to next start hole', 'M00 — lấy lõi ra': 'M00 — remove slug', 'M00 — giữ chi tiết trước khi cắt cầu': 'M00 — secure part before tab cut', 'Chạy không trong rãnh cắt': 'Dry run in the kerf', 'Lead-out về lỗ mồi': 'Lead-out to start hole', 'Cắt cầu — chi tiết rời ra': 'Tab cut — part drops out',
  'Cắt dây EDM: bù dây, cắt tinh theo Ra, lead-in/out, mô phỏng, NC': 'Wire EDM: wire offset, skims from Ra, lead-in/out, simulation, NC', 'Auto': 'Auto',
});
