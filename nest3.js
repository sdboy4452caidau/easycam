// EasyCAM — Nesting v3 (MiniCAM-style): cards for sheet, 2D toolpath simulation, machining order, tab section & G-code,
// tab strength check, parts, stock & origin, tabs and G-code. CNC router / mill output with screw holes to a subplate,
// drilled / helical part holes, inner profiles and outer profiles that ramp over tabs. Laser / plasma / waterjet keep the
// thermal path from nest2. Everything is shown and typed in the app units (IN or MM).
'use strict';
Object.assign(ICONS, {
  fullscr: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', minus2: '<path d="M6 12h12"/>', hand: '<path class="d" d="M8 13V6.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7s-5-2-6.5-4.5L3 12.5a1.5 1.5 0 012.5-1.6L8 13"/><path d="M8 13V6.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7s-5-2-6.5-4.5L3 12.5a1.5 1.5 0 012.5-1.6L8 13"/>',
  restart: '<path d="M4 12a8 8 0 108-8 8 8 0 00-6.5 3.3"/><path d="M4 4v4h4"/>', skipnext: '<path class="d" d="M5 5l9 7-9 7z"/><path d="M5 5l9 7-9 7zM18 5v14"/>', wave: '<path d="M3 15c3-8 5-8 7 0s4 8 7 0 3-4 4-4"/>',
});
{ const host = document.querySelector('symbol[id^="i-"]')?.parentNode; if (host) ['fullscr', 'minus2', 'hand', 'restart', 'skipnext', 'wave'].forEach(k => { if (!document.getElementById('i-' + k)) host.insertAdjacentHTML('beforeend', `<symbol id="i-${k}" viewBox="0 0 24 24">${ICONS[k]}</symbol>`); }); }
const NC = () => { const c = k => (typeof Theme !== 'undefined' && Theme.css(k)) || ''; return { acc: c('--acc') || '#3d8bff', acc2: c('--acc2') || '#19d3b0', ink: c('--ink') || '#e8edf2', mut: c('--mut') || '#8b98a6', line: c('--line') || '#26313b', panel: c('--panel') || '#141a20', panel2: c('--panel2') || '#1a2129', panel3: c('--panel3') || '#212a33', canvas: c('--canvas') || '#0a0e12', cut: c('--cut') || '#3d8bff', rapid: c('--rapid') || '#ff8a3d', ok: '#3ecf8e', warn: '#f5a524' }; };
const NX = {
  u: () => UK() > 1 ? 'in' : 'mm', d: v => +(v / UK()).toFixed(UK() > 1 ? 4 : 2), f: (v, n) => fmt(v / UK(), n ?? (UK() > 1 ? 3 : 1)), mm: v => +v * UK(),
  tx: (vi, en) => LANG === 'en' ? en : vi,
  TOOLS: [{ id: 'v4', num: 4, name: '1/4 3FL end mill', d: 6.35, z: 3 }, { id: 'v5', num: 5, name: '1/8 2FL end mill', d: 3.175, z: 2 }, { id: 'v6', num: 6, name: '3/8 3FL end mill', d: 9.525, z: 3 }, { id: 'v7', num: 7, name: '1/2 3FL end mill', d: 12.7, z: 3 }, { id: 'v8', num: 8, name: '6 mm 3FL end mill', d: 6, z: 3 }, { id: 'v9', num: 9, name: '10 mm 3FL end mill', d: 10, z: 3 }],
  SCREW: { '1/4-20': { d: 6.747, drill: '17/64', tn: 17 }, '5/16-18': { d: 8.433, drill: '21/64', tn: 18 }, '#10-24': { d: 5.105, drill: '#7 (.201)', tn: 16 }, 'M6': { d: 6.6, drill: '6.6', tn: 17 }, 'M8': { d: 9.0, drill: '9.0', tn: 18 } },
};
Object.assign(Nest, {
  v3: true, open: (() => { try { return JSON.parse(localStorage.getItem('easycam.nest.ui') || '{}'); } catch (e) { return {}; } })(), fs: null,
  init3() {
    if (this._i3) return; this._i3 = true; const inch = P.units === 'in';
    let saved = null; try { saved = JSON.parse(localStorage.getItem('easycam.nest') || 'null'); } catch (e) { }
    this.E.mode = 'view';
    if (saved?.s) { Object.assign(this.s, saved.s); this.parts = saved.parts; }
    else {
      Object.assign(this.s, inch ? { W: 609.6, H: 304.8, t: 12.7, pt: 12.7, margin: 12.7, tabW: 6.35, tabT: 0.762, tabSp: 127, sd: 3.175, brk: 0.254 } : { W: 600, H: 300, t: 12, pt: 12, margin: 12, tabW: 6, tabT: 0.8, tabSp: 125, sd: 3, brk: 0.3 },
        { process: 'router', tool: inch ? 'v4' : 'v8', tabN: 0, rot: 4, hold: 'screw', tabCut: 'break', screw: inch ? '1/4-20' : 'M6', screwSp: inch ? 152.4 : 150, sf: 2, mode: 'flat', gapX: inch ? 0.762 : 1, tabPos: 'auto', tabs: true });
      this.parts = inch ? [{ id: uid('n'), name: NX.tx('Thanh', 'Rib'), src: 'rect', w: 254, h: 25.4, qty: 1, holes: 2, hd: 6.35 }, { id: uid('n'), name: NX.tx('Tấm', 'Plate'), src: 'rect', w: 76.2, h: 50.8, qty: 2, holes: 4, hd: 4.4 }]
        : [{ id: uid('n'), name: 'Gân', src: 'rect', w: 250, h: 25, qty: 1, holes: 2, hd: 6.6 }, { id: uid('n'), name: 'Tấm', src: 'rect', w: 75, h: 50, qty: 2, holes: 4, hd: 4.5 }];
    }
  },
  svgOf(L, sz = 52) { if (!L?.length) return `<svg viewBox="0 0 ${sz} ${sz}" width="${sz}" height="${sz}"><text x="50%" y="55%" text-anchor="middle" fill="var(--mut)" font-size="10">—</text></svg>`;
    const B = this.bbox(L[0]), k = (sz - 8) / Math.max(B.x1 - B.x0, B.y1 - B.y0, 1e-6), ox = (sz - (B.x1 - B.x0) * k) / 2, oy = (sz - (B.y1 - B.y0) * k) / 2;
    const d = L.map(l => 'M' + l.map(p => `${((p.x - B.x0) * k + ox).toFixed(1)} ${(sz - ((p.y - B.y0) * k + oy)).toFixed(1)}`).join('L') + 'Z').join('');
    return `<svg viewBox="0 0 ${sz} ${sz}" width="${sz}" height="${sz}"><path d="${d}" fill="color-mix(in srgb,var(--acc) 28%,transparent)" stroke="var(--acc)" stroke-width="1.4" fill-rule="evenodd"/></svg>`; },
  kinds() { const inch = UK() > 1, mm = v => inch ? v * 25.4 : v * 25;
    return [{ v: 'rect', n: NX.tx('Chữ nhật 4 lỗ', 'Plate, 4 holes'), p: { src: 'rect', w: mm(3), h: mm(2), holes: 4, hd: inch ? 4.4 : 4.5 } }, { v: 'rib', n: NX.tx('Thanh / gân 2 lỗ', 'Rib, 2 holes'), p: { src: 'rect', w: mm(10), h: mm(1), holes: 2, hd: inch ? 6.35 : 6.6 } }, { v: 'rect0', n: NX.tx('Chữ nhật trơn', 'Plain rectangle'), p: { src: 'rect', w: mm(4), h: mm(2), holes: 0, hd: 0 } }, { v: 'circle', n: NX.tx('Đĩa tròn', 'Disc'), p: { src: 'circle', d: mm(3), hole: 0 } },
      ...Object.entries(NLIB).map(([k, v]) => ({ v: 'lib:' + k, n: LANG === 'en' ? v.en : v.n, p: { src: 'lib', k, v: { ...v.v } } })), { v: 'cad', n: NX.tx('Từ bản vẽ 2D', 'From 2D drawing'), p: { src: 'cad' } }]; },
  picker(onPick) {
    const K = this.kinds(), d = UI.modal(`<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px"><h3 style="margin:0">${NX.tx('Chọn hình chi tiết', 'Pick a part shape')}</h3><button class="ib" id="npkX">${icon('close')}</button></div>
      <div class="npick">${K.map((k, i) => { let L = null; try { L = this.shapes({ id: 'pk' + i, ...k.p }); } catch (e) { } return `<button class="npk" data-k="${i}">${this.svgOf(L, 64)}<span>${esc(k.n)}</span></button>`; }).join('')}<button class="npk" data-k="dxf">${icon('import')}<span>${NX.tx('Nhập DXF…', 'Import DXF…')}</span></button></div>`);
    d.querySelector('#npkX').onclick = () => UI.closeModal();
    d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { UI.closeModal(); if (b.dataset.k === 'dxf') return pickFile('.dxf', txt => { try { onPick(this.fromDXF(txt)); } catch (e) { toast(e.message, 'err'); } }); const k = K[+b.dataset.k]; onPick({ name: k.n, ...JSON.parse(JSON.stringify(k.p)) }); });
  },
  _fix() { this.s.rlead ??= 'off'; this.s.rleadL ??= UK() > 1 ? 6.35 : 6; },
  persist() { try { localStorage.setItem('easycam.nest', JSON.stringify({ s: this.s, parts: this.parts })); localStorage.setItem('easycam.nest.ui', JSON.stringify(this.open)); } catch (e) { } },
  router() { return this.s.process === 'router'; },
  rtool() { const t = NX.TOOLS.find(x => x.id === this.s.tool) || P.tools.find(x => x.id === this.s.tool) || NX.TOOLS[0]; const M = MACHINES[CFG.mill] || MACHINES.vf3ss, mat = MATX.cur(), D = t.d, z = t.z || 3;
    const S = Math.round(Math.min(M.rpm || 10000, (mat.vc || 200) * 1000 / (Math.PI * D))), fz = (mat.fz10 || .05) * Math.max(.3, D / 10) * .6, F = Math.max(50, S * z * fz);
    return { ...t, num: t.num || 1, S, F, Fp: F / 3, fz, z }; },
  // part shapes incl. rectangles with holes and imported DXF loops
  rectLoops(p) { const o = [[{ x: 0, y: 0 }, { x: p.w, y: 0 }, { x: p.w, y: p.h }, { x: 0, y: p.h }]], n = +p.holes || 0, r = (+p.hd || 0) / 2; if (n && r > 0) { const e = Math.min(p.w, p.h) / 2 > 4 * r ? Math.max(2.5 * r, Math.min(p.w, p.h) * .18) : Math.min(p.w, p.h) / 2, C = (x, y) => arcPts({ x, y }, r, 0, TAU, .05).slice(0, -1);
      if (n === 1) o.push(C(p.w / 2, p.h / 2)); else if (n === 2) { if (p.w >= p.h) o.push(C(e, p.h / 2), C(p.w - e, p.h / 2)); else o.push(C(p.w / 2, e), C(p.w / 2, p.h - e)); } else o.push(C(e, e), C(p.w - e, e), C(p.w - e, p.h - e), C(e, p.h - e)); } return o; },
  // ---------------- router plan & G-code ----------------
  isCircle(l) { const c = l.reduce((a, p) => V.add(a, p), { x: 0, y: 0 }), cc = V.mul(c, 1 / l.length), rs = l.map(p => V.dist(p, cc)), R = rs.reduce((a, b) => a + b, 0) / rs.length; return l.length > 10 && rs.every(r => Math.abs(r - R) < Math.max(.02, R * .02)) ? { c: cc, R } : null; },
  plan(sh) {
    const s = this.s, T = this.rtool(), D = T.d, r = D / 2, inch = UK() > 1, k = inch ? 1 / 25.4 : 1, dp = inch ? 4 : 3, partT = +s.pt || +s.t, depth = partT + (+s.brk || 0), sd = Math.max(.1, +s.sd || r);
    const nP = Math.max(1, Math.ceil(depth / sd - 1e-6)), zs = Array.from({ length: nP }, (_, i) => -depth * (i + 1) / nP), tabTop = -partT + (+s.tabT || 0), clr = inch ? 5.08 : 5, rp = inch ? 2.54 : 2.5;
    const n = v => { let t = (v * k).toFixed(dp).replace(/0+$/, '').replace(/\.$/, '.'); if (t === '-0.' || t === '-.') t = '0.'; return t; }, fF = f => inch ? +(f * k).toFixed(1) : Math.round(f);
    const L = [], mv = [], ops = []; let ln = 0, cur = { x: 0, y: 0, z: clr }, op = -1, feedLen = 0, rapLen = 0, tmin = 0, lastF = null, lastG = '';
    const out = t => { const g = t.match(/^G0[0-3]\b/)?.[0]; if (g) { if (g === lastG && /[XYZ]/.test(t.slice(4))) t = t.slice(4); lastG = g; } else if (/^(G8|G9|T|M0|M3|G43|G28)/.test(t)) lastG = ''; L.push(`N${(++ln) * 10} ${t}`); }, cm = t => L.push(`(${ascii(t).toUpperCase()})`);
    const g0 = (x, y, z) => { const w = ['G00']; if (x != null && n(x) !== n(cur.x)) w.push('X' + n(x)); if (y != null && n(y) !== n(cur.y)) w.push('Y' + n(y)); if (z != null && n(z) !== n(cur.z)) w.push('Z' + n(z)); const p = { x: x ?? cur.x, y: y ?? cur.y, z: z ?? cur.z }; const d = Math.hypot(p.x - cur.x, p.y - cur.y, p.z - cur.z); rapLen += d; tmin += d / (inch ? 25400 : 20000); if (w.length > 1) out(w.join(' ')); mv.push({ ...p, t: 0, op }); cur = p; };
    const g1 = (x, y, z, f) => { const w = ['G01']; if (x != null && n(x) !== n(cur.x)) w.push('X' + n(x)); if (y != null && n(y) !== n(cur.y)) w.push('Y' + n(y)); if (z != null && n(z) !== n(cur.z)) w.push('Z' + n(z)); if (fF(f) !== lastF) { w.push('F' + fF(f)); lastF = fF(f); } const p = { x: x ?? cur.x, y: y ?? cur.y, z: z ?? cur.z }; const d = Math.hypot(p.x - cur.x, p.y - cur.y, p.z - cur.z); if (d < 1e-6) return; feedLen += d; tmin += d / f; if (w.length > 1) out(w.join(' ')); mv.push({ ...p, t: 1, op }); cur = p; };
    const arc = (cx, cy, z, f) => { // full helical circle CCW from current point
      const a0 = Math.atan2(cur.y - cy, cur.x - cx), R0 = Math.hypot(cur.x - cx, cur.y - cy), z0 = cur.z; out(`G03 X${n(cur.x)} Y${n(cur.y)}${Math.abs(z - z0) > 1e-6 ? ' Z' + n(z) : ''} I${n(cx - cur.x)} J${n(cy - cur.y)}${fF(f) !== lastF ? ' F' + fF(f) : ''}`); lastF = fF(f);
      for (let i = 1; i <= 24; i++) { const a = a0 + i / 24 * TAU; mv.push({ x: cx + R0 * Math.cos(a), y: cy + R0 * Math.sin(a), z: z0 + (z - z0) * i / 24, t: 1, op }); } const d = Math.hypot(TAU * R0, z - z0); feedLen += d; tmin += d / f; cur = { ...cur, z }; };
    const tool = (num, name, S, cool = true) => { out(`T${num} M06`); cm(`T${num} ${name}`); out(`S${S} M03`); out(`G54 G00 G90`); lastF = null; out(`G43 H${num} Z${n(clr)}`); cur = { ...cur, z: clr }; if (cool) out('M08'); tmin += .12; };
    const home = () => { out('M09'); out('M05'); out('G91 G28 Z0.'); out('G90'); cur = { ...cur, z: clr * 4 }; mv.push({ ...cur, t: 0, op }); };
    const startOp = (nm, en) => { op = ops.length; ops.push({ n: nm, en, t0: mv.length }); cm(en); };
    // header
    L.push('%'); L.push(`O2001 (${ascii(P.name || 'NEST').toUpperCase()} NEST)`); cm(`EASYCAM NEST ${new Date().toISOString().slice(0, 10)} - CREATED BY DUC NGUYEN`);
    cm(`MACHINE ${(MACHINES[CFG.mill] || MACHINES.vf3ss).n}`); cm(`MATERIAL ${MATX.cur().n}`); cm(`SHEET ${NX.f(s.W)} X ${NX.f(s.H)} X ${NX.f(s.t)} ${NX.u()}`); cm('X0 Y0 LOWER LEFT OF SHEET - Z0 TOP OF FINISHED PART');
    if (s.hold === 'screw') cm('SCREW SHEET TO SUBPLATE AFTER OP 1'); cm(`TABS ${NX.f(s.tabW)} W X ${NX.f(s.tabT)} T`); out(`${inch ? 'G20' : 'G21'} G17 G40 G49 G80 G90`);
    // 1) screw holes
    const SC = NX.SCREW[s.screw] || NX.SCREW['1/4-20'], screws = s.hold === 'screw' ? this.screwPts() : [];
    if (screws.length) {
      startOp(`Khoan lỗ bắt vít ${s.screw} trên khung tấm, rồi bắt vít xuống subplate`, `${screws.length} SCREW HOLES ${s.screw}`); cm(`T${SC.tn} ${SC.drill} DRILL ${s.screw} CLEARANCE D${n(SC.d)}`);
      const Sd = Math.round(Math.min((MACHINES[CFG.mill] || MACHINES.vf3ss).rpm, 80 * 1000 / (Math.PI * SC.d))), Fd = Sd * SC.d * .015 * 2;
      tool(SC.tn, `${SC.drill} DRILL`, Sd); const zD = -((+s.t) + (inch ? 1.27 : 1.5)), R = rp;
      screws.forEach((p, i) => { if (i === 0) { g0(p.x, p.y, null); g0(null, null, R); out(`G98 G83 X${n(p.x)} Y${n(p.y)} Z${n(zD)} R${n(R)} Q${n(SC.d)} F${fF(Fd)}`); } else { out(`X${n(p.x)} Y${n(p.y)}`); mv.push({ x: p.x, y: p.y, z: R, t: 0, op }); cur = { x: p.x, y: p.y, z: R }; } mv.push({ x: p.x, y: p.y, z: zD, t: 1, op }, { x: p.x, y: p.y, z: R, t: 0, op }); const d = (R - zD) * 2; feedLen += d / 2; tmin += (R - zD) / Fd * 1.5; });
      out('G80'); home(); out(`M00 (${NX.tx('BAT VIT TAM XUONG SUBPLATE', 'SCREW SHEET DOWN TO SUBPLATE')})`); ops[op].stop = true;
    }
    // collect part features
    const parts = sh.placed.slice(), drills = new Map(), helix = [], inner = [];
    parts.forEach(q => q.L.slice(1).forEach(l => { const ci = this.isCircle(l); if (ci && ci.R * 2 <= D * 1.05) { const key = +(ci.R * 2).toFixed(3); (drills.get(key) || drills.set(key, []).get(key)).push(ci.c); } else if (ci && ci.R - r > D * .06) helix.push(ci); else inner.push(l); }));
    // 2) drill small holes
    let tn = 20;
    for (const [dia, pts] of drills) { startOp(`Khoan lỗ Ø${NX.f(dia)} chi tiết (${pts.length})`, `DRILL ${pts.length} HOLES D${n(dia)}`); const Sd = Math.round(Math.min((MACHINES[CFG.mill] || MACHINES.vf3ss).rpm, 90 * 1000 / (Math.PI * dia))), Fd = Sd * dia * .015 * 2; tool(tn, `DRILL D${n(dia)}`, Sd); const zD = -(depth + dia * .35);
      pts.forEach((p, i) => { if (i === 0) { g0(p.x, p.y, null); g0(null, null, rp); out(`G98 G83 X${n(p.x)} Y${n(p.y)} Z${n(zD)} R${n(rp)} Q${n(Math.max(dia, 1))} F${fF(Fd)}`); } else { out(`X${n(p.x)} Y${n(p.y)}`); mv.push({ x: p.x, y: p.y, z: rp, t: 0, op }); cur = { x: p.x, y: p.y, z: rp }; } mv.push({ x: p.x, y: p.y, z: zD, t: 1, op }, { x: p.x, y: p.y, z: rp, t: 0, op }); tmin += (rp - zD) / Fd * 1.5; });
      out('G80'); home(); tn++; }
    // 3) end mill: helical holes, inner profiles, outer profiles with tabs
    const nTool = () => { if (!this._tl) { tool(T.num, T.name, T.S); this._tl = true; } }; this._tl = false;
    if (helix.length) { startOp(`Phay lỗ xoắn ốc (${helix.length})`, `HELICAL HOLES ${helix.length}`); nTool();
      helix.forEach(h => { const rh = h.R - r, pitch = Math.min(sd, TAU * rh * Math.tan(3 * Math.PI / 180) * 2); g0(h.c.x + rh, h.c.y, null); g0(null, null, rp); g1(null, null, 0, T.Fp); let z = 0; while (z > -depth + 1e-6) { z = Math.max(-depth, z - pitch); arc(h.c.x, h.c.y, z, T.F * .7); } arc(h.c.x, h.c.y, -depth, T.F * .7); g1(h.c.x, h.c.y, null, T.F); g0(null, null, clr); }); }
    const loopPass = (path, tabs, leadL = 0) => { // path: closed polyline (tool centre); tabs: [{d, hw}] along path → cut all levels with ramp entry and tab lifts
      const S = this.segs(path), Ltot = S.tot, Lr = Math.min(Ltot * .25, D * 4);
      let s0 = 0; if (tabs.length) { const ds = tabs.map(t => t.d).sort((a, b) => a - b); let bg = -1; ds.forEach((d, i) => { const nx = i + 1 < ds.length ? ds[i + 1] : ds[0] + Ltot, g = nx - d; if (g > bg) { bg = g; s0 = (d + g / 2) % Ltot; } }); }
      const tz = tabs.map(t => ({ c: ((t.d - s0) % Ltot + Ltot) % Ltot, hw: t.hw }));
      const P0 = this.at(path, s0, S).p;
      if (leadL > 0.01) { // lead-in / lead-out: plunge in scrap, enter tangent, full loop at each level, leave tangent
        const t0 = this.at(path, s0 + 1e-3, S).dir, nl = { x: -t0.y, y: t0.x }, arcL = s.rlead === 'arc', rr = leadL;
        const lin = arcL ? Array.from({ length: 9 }, (_, i) => { const f = i / 8 * Math.PI / 2, C = V.add(P0, V.mul(nl, rr)); return V.sub(C, V.add(V.mul(t0, rr * Math.cos(f)), V.mul(nl, rr * Math.sin(f)))); }) : [V.add(P0, V.mul(nl, rr)), P0];
        const lout = arcL ? Array.from({ length: 9 }, (_, i) => { const f = i / 8 * Math.PI / 2, C = V.add(P0, V.mul(nl, rr)); return V.add(C, V.sub(V.mul(t0, rr * Math.sin(f)), V.mul(nl, rr * Math.cos(f)))); }) : [P0, V.add(P0, V.mul(nl, rr))];
        const A = lin[0]; g0(A.x, A.y, null); g0(null, null, rp);
        zs.forEach(z => { g1(A.x, A.y, z, T.Fp); lin.slice(1).forEach(p => g1(p.x, p.y, z, T.F)); const bp = [0, Ltot]; S.o.forEach(g => { const d = ((g.st - s0) % Ltot + Ltot) % Ltot; if (d > 0 && d < Ltot) bp.push(d); }); tz.forEach(t => { const dz = Math.max(0, tabTop - z); [t.c - t.hw - dz, t.c - t.hw, t.c + t.hw, t.c + t.hw + dz].forEach(e => { if (e > 0 && e < Ltot) bp.push(e); }); });
          const lift = d => { if (z >= tabTop) return z; let m = z; tz.forEach(t => { const dz = tabTop - z, off = Math.min(Math.abs(d - t.c), Math.abs(d - t.c - Ltot), Math.abs(d - t.c + Ltot)); if (off <= t.hw) m = Math.max(m, tabTop); else if (off <= t.hw + dz) m = Math.max(m, tabTop - (off - t.hw)); }); return m; };
          [...new Set(bp)].sort((a, b) => a - b).forEach((d, i) => { if (i === 0) return; const p = this.at(path, s0 + d, S).p; g1(p.x, p.y, lift(d), T.F); }); lout.slice(1).forEach(p => g1(p.x, p.y, z, T.F)); g1(A.x, A.y, z, T.F); });
        g0(null, null, clr); return;
      }
      g0(P0.x, P0.y, null); g0(null, null, rp); g1(null, null, 0, T.Fp);
      const walk = (a, b, zf) => { const bp = new Set([a, b]); S.o.forEach(g => { const d = ((g.st - s0) % Ltot + Ltot) % Ltot; if (d > a && d < b) bp.add(d); }); tz.forEach(t => [t.c - t.hw, t.c + t.hw].forEach(e => [e, e - 1e-3].forEach(() => { })));
        tz.forEach(t => { const dz = Math.max(0, tabTop - Math.min(...zs)); [t.c - t.hw - dz, t.c - t.hw, t.c + t.hw, t.c + t.hw + dz].forEach(e => { const ee = ((e % Ltot) + Ltot) % Ltot; if (ee > a && ee < b) bp.add(ee); }); });
        [...bp].sort((x, y) => x - y).forEach((d, i) => { if (i === 0) return; const p = this.at(path, s0 + d, S).p; g1(p.x, p.y, zf(d), T.F); }); };
      const lift = (d, z) => { if (z >= tabTop) return z; let m = z; tz.forEach(t => { const dz = tabTop - z, off = Math.min(Math.abs(d - t.c), Math.abs(d - t.c - Ltot), Math.abs(d - t.c + Ltot)); if (off <= t.hw) m = Math.max(m, tabTop); else if (off <= t.hw + dz) m = Math.max(m, tabTop - (off - t.hw)); }); return m; };
      let zp = 0; zs.forEach((z, i) => { walk(0, Lr, d => lift(d, zp + (z - zp) * d / Lr)); walk(Lr, Ltot, d => lift(d, z)); if (i === zs.length - 1) walk(0, Lr, d => lift(d, z)); else { const p = this.at(path, s0, S).p; g1(p.x, p.y, lift(0, z), T.F); } zp = z; });
      g0(null, null, clr);
    };
    if (inner.length) { startOp(`Phay biên dạng trong (${inner.length})`, `INNER PROFILES ${inner.length}`); nTool(); inner.forEach(l => { let pl = l.slice(); if (polyArea(pl) < 0) pl.reverse(); const rect = this.bbox(pl); loopPass(EDM.offsetLeft(pl, r), [], s.rlead && s.rlead !== 'off' ? Math.min(+s.rleadL || D, Math.max(0, Math.min(rect.x1 - rect.x0, rect.y1 - rect.y0) / 2 - D)) : 0); }); }
    startOp(`Contour chừa tab`, `PROFILE WITH TABS`); nTool(); this._tabLine = null;
    parts.forEach(q => { let pl = q.L[0].slice(); const cw = polyArea(pl) < 0; if (!cw) pl.reverse(); const path = EDM.offsetLeft(pl, r); const tabs = s.tabs ? this.tabPtsQ(q).map(t => ({ d: this.project(path, t.p).d, hw: (t.w + D) / 2 })) : []; if (this._tabLine == null && tabs.length) this._tabLine = L.length; loopPass(path, tabs, s.rlead && s.rlead !== 'off' && +s.gapX >= D * .2 ? Math.min(+s.rleadL || D, +s.gapX) : 0); });
    home();
    startOp('Đo trên máy (M00)', 'MEASURE ON MACHINE (M00)'); out(`M00 (${NX.tx('DO KICH THUOC TREN MAY', 'MEASURE PARTS ON MACHINE')})`); ops[op].stop = true;
    ops.push({ n: s.tabCut === 'mill' ? 'Lật tấm / gá lại, phay bỏ tab (OP2)' : 'Bẻ tab và giũa chân tab', en: s.tabCut === 'mill' ? 'FLIP / REFIX, MILL OFF TABS (OP2)' : 'BREAK TABS AND FILE THE STUBS', manual: true });
    out('G91 G28 Y0.'); out('G90'); out('M30'); L.push('%');
    let tabSnip = []; if (this._tabLine != null) { const key = 'Z' + n(tabTop), ii = L.findIndex((l, i) => i > this._tabLine && l.includes(key)); if (ii > 0) tabSnip = L.slice(ii - 3, ii + 6); }
    return { L, mv, ops, T, tmin, feedLen, rapLen, screws, drills, helix, inner, depth, nP, tabTop, tabLine: this._tabLine, tabSnip };
  },
  screwPts() { const s = this.s, m = s.margin / 2, o = [], sp = Math.max(25, +s.screwSp || 150); const edge = (a, b) => { const L = V.dist(a, b), n = Math.max(1, Math.round(L / sp)); for (let i = 0; i < n; i++) o.push(V.lerp(a, b, i / n)); };
    const c = [{ x: m, y: m }, { x: s.W - m, y: m }, { x: s.W - m, y: s.H - m }, { x: m, y: s.H - m }]; for (let i = 0; i < 4; i++) edge(c[i], c[(i + 1) % 4]); return o; },
  strength(R) {
    const s = this.s, mat = MATX.cur(), T = R.T, w = +s.tabW, t = +s.tabT, D = T.d, kc = mat.kc || 800, ap = Math.min(+s.sd || D / 2, +s.pt || +s.t), fz = T.fz;
    const Fc = kc * ap * fz * Math.max(1, T.z / 2), Fl = .3 * Fc, tau = .6 * (mat.uts || 300), sy = mat.ys || .85 * (mat.uts || 300);
    const nMin = Math.max(1, ...[1], Math.min(...(this.result?.sheets.flatMap(sh => sh.placed.map(q => this.tabPtsQ(q).length)) || [2]))), ne = Math.max(1, nMin / 2);
    const capL = tau * w * t * ne, capV = 8 * sy * (w * t * t / 6) / D * ne, sfL = capL / Fc, sfV = capV / Fl;
    const tL = s.sf * Fc / (tau * w * ne), tV = Math.sqrt(s.sf * Fl * 6 * D / (8 * sy * w * ne));
    return { Fc, Fl, capL, capV, sfL, sfV, tL, tV, tau, sy, ne, nMin, mat, ap };
  },
  // ---------------- UI ----------------
  card(id, title, body, extra = '') { const closed = this.open[id] === false; return `<section class="pcard ncard ${this.fs === id ? 'nfs' : ''}" data-nc="${id}"><header class="nch"><h3>${title}</h3>${extra}<button class="ib" data-ncx="${id}" title="Thu gọn">${icon('minus2')}</button><button class="ib" data-ncf="${id}" title="Toàn màn hình">${icon('fullscr')}</button></header><div class="ncb" ${closed ? 'hidden' : ''}>${body}</div></section>`; },
  render(el) {
    this.init3(); this._fix(); this.stopSim(); const s = this.s, rt = this.router(); this.parts ||= this.defaultParts();
    s.gap = rt ? this.rtool().d + (+s.gapX || 0) : Math.max(+s.gap || 4, 1);
    if (!this.result) { try { this.run(); } catch (e) { console.error(e); } }
    const R = this.result, E = this.E; E.sh = Math.min(E.sh || 0, (R?.sheets.length || 1) - 1); const sh = R?.sheets[E.sh];
    let PL = null; if (sh) { try { PL = rt ? this.plan(sh) : null; } catch (e) { console.error(e); } } this.PL = PL;
    const U = NX.u(), num = (k, l, step = 'any', conv = true) => `<label>${l}<input type="number" step="${step}" data-n3="${k}" ${conv ? 'data-u="1"' : ''} value="${conv ? NX.d(s[k]) : s[k]}"></label>`;
    const sel = (k, l, o) => `<label>${l}<select data-n3s="${k}">${Object.entries(o).map(([v, n]) => `<option value="${v}" ${String(s[k]) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    const tools = [...NX.TOOLS, ...P.tools.filter(t => ['flat', 'bull'].includes(t.type))];
    const nParts = R ? R.count : 0, nTabs = R ? R.sheets.reduce((a, x) => a + x.placed.reduce((b, q) => b + (s.tabs ? this.tabPtsQ(q).length : 0), 0), 0) : 0;
    const typeOpts = { rect: NX.tx('Chữ nhật (+ lỗ)', 'Rectangle (+ holes)'), circle: NX.tx('Tròn', 'Circle'), ...Object.fromEntries(Object.entries(NLIB).map(([k, v]) => ['lib:' + k, LANG === 'en' ? v.en : v.n])), cad: NX.tx('Từ bản vẽ 2D', 'From 2D drawing') };
    const partRow = (p, i) => { const tv = p.src === 'lib' ? 'lib:' + p.k : p.src; const pc = ['#3d6fe0', '#8a5cd6', '#3c9a62', '#e0862f', '#d1497a', '#2fa3b5'][i % 6];
      let dims = ''; if (p.src === 'rect') dims = `<div class="nrow2"><span>${NX.tx('Cỡ', 'Size')}</span><input type="number" step="any" data-pp="${i}:w" value="${NX.d(p.w)}"><span>×</span><input type="number" step="any" data-pp="${i}:h" value="${NX.d(p.h)}"><span>${U}</span></div><div class="nrow2"><span>${NX.tx('Lỗ', 'Holes')}</span><select data-pp="${i}:holes">${[0, 1, 2, 4].map(v => `<option ${+p.holes === v ? 'selected' : ''}>${v}</option>`).join('')}</select><span>Ø</span><input type="number" step="any" data-pp="${i}:hd" value="${NX.d(p.hd || 0)}"><span>${U}</span></div>`;
      else if (p.src === 'circle') dims = `<div class="nrow2"><span>Ø</span><input type="number" step="any" data-pp="${i}:d" value="${NX.d(p.d)}"><span>${NX.tx('lỗ Ø', 'hole Ø')}</span><input type="number" step="any" data-pp="${i}:hole" value="${NX.d(p.hole || 0)}"><span>${U}</span></div>`;
      else if (p.src === 'lib') dims = `<div class="nrow2 wrap">${Object.keys(NLIB[p.k].v).map(k => `<span>${LANG === 'en' ? (I18N[NL_LBL[k]] || k) : NL_LBL[k] || k}</span><input type="number" step="any" data-lv="${i}:${k}" value="${['n', 'z', 'vents'].includes(k) ? p.v[k] : NX.d(p.v[k])}" data-nu="${['n', 'z', 'vents'].includes(k) ? 1 : ''}">`).join('')}</div>`;
      else if (p.src === 'loops') dims = `<div class="hint" style="margin:4px 0">DXF · ${p.L.length} ${NX.tx('biên dạng', 'loops')}</div>`;
      else dims = `<div class="hint" style="margin:4px 0">${NX.tx('Biên dạng ngoài của bản vẽ 2D (kể cả lỗ)', 'Outer profile of the 2D drawing (with holes)')}</div>`;
      let L = null; try { L = this.shapes(p); } catch (e) { } return `<div class="npart"><div class="nrow"><button class="npthumb" data-ppick="${i}" style="--pc:${pc}">${this.svgOf(L, 46)}<i class="ndot" style="background:${pc}">${i + 1}</i></button><div class="npname"><b>${esc(p.src === 'lib' ? (LANG === 'en' ? NLIB[p.k].en : NLIB[p.k].n) : p.name || '')}</b><small>${esc(tv === 'loops' ? 'DXF' : (typeOpts[tv] || ''))} · ${NX.tx('chạm hình để đổi', 'tap the picture to change')}</small></div><label class="nqtyl"><small>${NX.tx('SL', 'Qty')}</small><input type="number" min="0" data-pp="${i}:qty" value="${p.qty}" class="nqty"></label><button class="ib dng" data-pdel="${i}">${icon('trash')}</button></div>${dims}</div>`; };
    const St = PL ? this.strength(PL) : null, fN = v => UK() > 1 ? `${fmt(v * .2248, 0)} lbf` : `${fmt(v, 0)} N`;
    const tabPic = PL ? this.tabSVG(PL) : '', tabCode = PL ? PL.tabSnip : [];
    el.innerHTML = `<div class="pg nest3"><header class="pghead"><div><h2>${NX.tx('Xếp chi tiết trên tấm phôi', 'Nest parts on a sheet')}</h2></div><button class="btn" id="nRun">${icon('generate')}${NX.tx('Tự xếp', 'Auto nest')}</button></header>
    ${this.card('sheet', `${NX.tx('Xếp tấm', 'Sheet')} · ${NX.f(s.W, 2)} × ${NX.f(s.H, 2)}${R && R.sheets.length > 1 ? ` · ${NX.tx('tấm', 'sheet')} ${E.sh + 1}/${R.sheets.length}` : ''}`, `
      <div class="row gap wrap" style="margin-bottom:10px"><button class="btn ghost ${E.mode === 'tab' ? 'on' : ''}" data-nm3="tab">${icon('hand')}${NX.tx('Chọn chỗ tab', 'Pick tab spots')}</button><button class="btn ghost ${E.mode === 'move' ? 'on' : ''}" data-nm3="move">${icon('move')}${NX.tx('Sắp xếp tay', 'Arrange by hand')}</button><button class="btn ghost" id="nDxf3">${icon('plus')}${NX.tx('Thêm bản vẽ DXF', 'Add DXF drawing')}</button>
        ${R && R.sheets.length > 1 ? `<select id="nShSel" style="width:auto">${R.sheets.map((_, i) => `<option value="${i}" ${i === E.sh ? 'selected' : ''}>${NX.tx('Tấm', 'Sheet')} ${i + 1}</option>`).join('')}</select>` : ''}</div>
      ${E.mode === 'move' ? `<div class="row gap wrap" style="margin-bottom:8px"><button class="btn ghost sm" data-na3="r90" ${E.sel ? '' : 'disabled'}>${icon('rotate')}90°</button><button class="btn ghost sm" data-na3="dup" ${E.sel ? '' : 'disabled'}>${icon('copyobj')}${NX.tx('Nhân bản', 'Duplicate')}</button><button class="btn ghost sm" data-na3="del" ${E.sel ? '' : 'disabled'}>${icon('trash')}${NX.tx('Xoá', 'Delete')}</button><span class="hint" style="margin:0">${NX.tx('Chạm chi tiết rồi kéo. Viền đỏ = chồng / ra ngoài lề.', 'Tap a part and drag. Red = overlap / outside margin.')}</span></div>` : ''}
      ${E.mode === 'tab' ? `<div class="row gap wrap" style="margin-bottom:8px"><span class="hint" style="margin:0">${NX.tx('Chạm lên biên để thêm tab, kéo để dời, chạm tab để xoá.', 'Tap an edge to add a tab, drag to move, tap a tab to delete.')}</span><button class="btn ghost sm" data-na3="tabreset">${icon('undo')}${NX.tx('Tự động', 'Auto')}</button></div>` : ''}
      <canvas id="nCv3" style="touch-action:none;display:block;width:100%;border-radius:12px"></canvas>`)}
    ${this.card('sim', NX.tx('Mô phỏng 2D đường dao', '2D toolpath simulation'), PL || !rt ? `
      <div class="nsimwrap"><canvas id="nSim3" style="display:block;width:100%;border-radius:14px"></canvas><div class="nchip" id="nChip">—</div></div>
      <div class="nctrl"><button class="ib big" id="nRst3" title="${NX.tx('Về đầu', 'Restart')}">${icon('restart')}</button><button class="nplay" id="nPlay3">${icon('play')}</button><button class="ib big" id="nNext3" title="${NX.tx('Nguyên công kế', 'Next operation')}">${icon('skipnext')}</button><button class="ib big tall ${this.showPath !== false ? 'on' : ''}" id="nPath3">${icon('wave')}<span>${NX.tx('Đường dao', 'Toolpath')}</span></button></div>
      <div class="row gap" style="align-items:center"><span class="mut">←</span><input type="range" id="nProg3" min="0" max="1000" value="0" style="flex:1"><span class="mut">→</span><select id="nSpd3" style="width:auto;height:32px">${[1, 5, 20, 60, 200].map(v => `<option value="${v}" ${(this.spd3 || 20) == v ? 'selected' : ''}>×${v}</option>`).join('')}</select></div>
      <div class="ntiles"><div><small>${NX.tx('Chi tiết', 'Parts')}</small><b>${nParts}</b></div><div><small>tab</small><b>${nTabs}</b></div><div><small>${NX.tx('lỗ vít', 'screw holes')}</small><b>${PL ? PL.screws.length : 0}</b></div><div><small>${NX.tx('Chu trình', 'Cycle')}</small><b class="mono">${fmt(PL ? PL.tmin : (R?.minutes || 0), 1)} min</b></div></div>
      <div class="row gap wrap" style="margin-top:8px"><span class="nlg"><i style="background:var(--rapid)"></i>Tab</span><span class="nlg"><i style="background:#3ecf8e"></i>${NX.tx('Lỗ vít', 'Screw hole')}</span>${R?.unplaced ? `<span class="nlg" style="color:var(--err)">${R.unplaced} ${NX.tx('chi tiết không vừa tấm', 'parts did not fit')}</span>` : ''}</div>
      <p class="hint">${NX.tx(`Xếp đúng theo hình dạng chi tiết (true-shape), xoay ${s.rot == 4 ? '0/90/180/270°' : s.rot == 2 ? '0/90°' : '0°'}, khe giữa = Ø dao + ${NX.f(s.gapX || 0, 3)} ${U}.`, `True-shape nesting, rotation ${s.rot == 4 ? '0/90/180/270°' : s.rot == 2 ? '0/90°' : '0°'}, gap = tool Ø + ${NX.f(s.gapX || 0, 3)} ${U}.`)}</p>` : `<p class="hint">${NX.tx('Chưa có kết quả xếp.', 'No nesting result yet.')}</p>`)}
    ${PL ? this.card('order', NX.tx('Thứ tự gia công', 'Machining order'), `<ol class="norder">${PL.ops.map(o => `<li>${esc(LANG === 'en' ? o.en.charAt(0) + o.en.slice(1).toLowerCase() : o.n)}</li>`).join('')}</ol>`) : ''}
    ${PL ? this.card('tabsec', NX.tx('Mặt cắt tab & G-code', 'Tab section & G-code'), `${tabPic}<pre class="ncode3">${this.hl(tabCode.join('\n'))}</pre>`) : ''}
    ${PL && St ? this.card('str', NX.tx('Kiểm tra sức bền tab', 'Tab strength check'), `${[[NX.tx('Lực ngang khi cắt biên', 'Side load while profiling') + ` Ø${NX.f(PL.T.d, 3)}, ${NX.tx('sâu', 'depth')} ${NX.f(St.ap, 3)}, F${fmt(PL.T.F / UK(), 1)} S${PL.T.S}`, St.Fc, St.capL, St.sfL, St.tL], [NX.tx('Lực kéo lên (0.3 × lực ngang)', 'Lift load (0.3 × side load)'), St.Fl, St.capV, St.sfV, St.tV]].map(([n, F, C, sf, tm]) => `<div class="nstr"><div class="nstrn">${n}</div><div class="nstrg"><div><small>${NX.tx('Lực', 'Force')}</small><b class="nwarn">${fN(F)}</b></div><div><small>${NX.tx('Tab chịu được', 'Tabs hold')}</small><b class="nwarn">${fN(C)}</b></div><div><small>SF</small><b class="${sf >= s.sf ? 'nok' : 'nbad'}">${fmt(sf, 2)}</b></div><div><small>${NX.tx('Dày tối thiểu', 'Min thickness')}</small><b class="nwarn">${NX.f(tm, 3)}</b></div></div></div>`).join('')}
      <ul class="nul"><li>${esc(St.mat.n)}: ${NX.tx('giới hạn chảy', 'yield')} ${UK() > 1 ? fmt(St.sy * 145.04, 0) + ' psi' : fmt(St.sy, 0) + ' MPa'} · ${NX.tx('bền cắt', 'shear')} ${UK() > 1 ? fmt(St.tau * 145.04, 0) + ' psi' : fmt(St.tau, 0) + ' MPa'} · ${St.nMin} tab/${NX.tx('chi tiết', 'part')} (${NX.tx('một nửa chịu lực', 'half carry the load')})</li>
      ${Math.min(St.sfL, St.sfV) >= s.sf ? `<li class="nok">${NX.tx('Tab đủ chắc', 'Tabs are strong enough')} (SF ${fmt(Math.min(St.sfL, St.sfV), 2)} ≥ ${s.sf})</li>` : `<li class="nbad">${NX.tx('Tab sẽ cong hoặc gãy', 'Tabs may bend or break')} (${fmt(Math.min(St.sfL, St.sfV), 2)})</li><li>${NX.tx(`Làm tab dày ${NX.f(Math.max(St.tL, St.tV), 3)} (hoặc rộng hơn / thêm tab) để đạt hệ số ${s.sf}.`, `Make tabs ${NX.f(Math.max(St.tL, St.tV), 3)} thick (or wider / more tabs) to reach SF ${s.sf}.`)}</li>`}</ul>
      <p class="hint">${NX.tx('Ước lượng theo lực cắt riêng của vật liệu, chưa tính rung hay dao mòn — vì vậy cần hệ số an toàn ≥ 2. Hàng "lực kéo lên" là khi dao xoắn ốc kéo chi tiết lên.', 'Estimated from the material\'s specific cutting force, without vibration or tool wear — hence a safety factor ≥ 2. The "lift" row is the helix pulling the part up.')}</p>`) : ''}
    ${!rt ? `<div id="nThermTabs"></div>` : ''}
    ${this.card('parts', NX.tx('Chi tiết', 'Parts'), `${this.parts.map(partRow).join('')}<button class="btn ghost wide" id="nAdd3">${icon('plus')}${NX.tx('Chi tiết', 'Part')}</button><p class="hint">${NX.tx('Số lượng (0 = tối đa)', 'Quantity (0 = as many as fit)')}</p>`)}
    ${this.card('stock', NX.tx('Phôi & điểm 0', 'Stock & origin'), `<div class="form2">${num('W', `${NX.tx('Tấm X', 'Sheet X')} (${U})`)}${num('H', `${NX.tx('Tấm Y', 'Sheet Y')} (${U})`)}${num('t', `${NX.tx('Dày tấm', 'Sheet thickness')} (${U})`)}${num('pt', `${NX.tx('Dày chi tiết', 'Part thickness')} (${U})`)}${num('margin', `${NX.tx('Lề tấm', 'Sheet margin')} (${U})`)}${rt ? num('gapX', `${NX.tx('Khe thêm ngoài Ø dao', 'Extra gap over tool Ø')} (${U})`) : num('gap', `${NX.tx('Khe giữa chi tiết', 'Part gap')} (${U})`)}
      ${rt ? `<label>${NX.tx('Dao phay biên', 'Contour tool')}<select data-n3s="tool">${tools.map(t => `<option value="${t.id}" ${t.id === s.tool ? 'selected' : ''}>T${t.num} ${esc(LANG === 'en' ? t.name : t.name.replace('end mill', 'phay ngón'))}</option>`).join('')}</select></label>${num('sd', `${NX.tx('Bước xuống', 'Stepdown')} (${U})`)}` : ''}
      ${sel('rot', NX.tx('Xoay', 'Rotation'), { 1: NX.tx('Không', 'None'), 2: '0/90°', 4: '0/90/180/270°' })}</div><p class="hint">${NX.tx('Gốc X0 Y0 = góc dưới trái tấm · Z0 = mặt trên chi tiết đã hoàn thiện.', 'X0 Y0 = lower-left of sheet · Z0 = top of the finished part.')} ${esc(MATX.cur().n)}.</p>`)}
    ${this.card('tabs', 'Tab', `<div class="form2">${num('tabW', `${NX.tx('Rộng tab', 'Tab width')} (${U})`)}${num('tabT', `${NX.tx('Dày tab', 'Tab thickness')} (${U})`)}${num('tabSp', `${NX.tx('Mỗi tab cách', 'Tab spacing')} (${U})`)}${num('tabN', NX.tx('Số tab mỗi chi tiết (0 = tự động)', 'Tabs per part (0 = auto)'), '1', false)}
      ${sel('tabPos', NX.tx('Vị trí tab', 'Tab position'), { auto: NX.tx('Tự động', 'Auto'), manual: NX.tx('Chọn tay trên tấm', 'Picked on sheet') })}${sel('mode', NX.tx('Chế độ', 'Mode'), { flat: NX.tx('Tấm phẳng (nest on sheet)', 'Flat sheet (nest on sheet)') })}
      ${sel('process', NX.tx('Cách cắt', 'Cutting'), { router: NX.tx('Phay CNC / router', 'CNC mill / router'), laser: 'Laser', plasma: 'Plasma', water: NX.tx('Tia nước', 'Waterjet') })}${sel('hold', NX.tx('Giữ tấm', 'Hold sheet'), { screw: NX.tx('Bắt vít xuống subplate', 'Screw to subplate'), vac: NX.tx('Hút chân không', 'Vacuum table'), clamp: NX.tx('Kẹp mép', 'Edge clamps') })}
      ${sel('tabCut', NX.tx('Cắt tab', 'Tab removal'), { break: NX.tx('Bẻ & giũa', 'Break & file'), mill: NX.tx('Phay bỏ (OP2)', 'Mill off (OP2)') })}${s.hold === 'screw' ? sel('screw', NX.tx('Cỡ vít', 'Screw size'), Object.fromEntries(Object.keys(NX.SCREW).map(k => [k, k]))) + num('screwSp', `${NX.tx('Lỗ vít cách', 'Screw spacing')} (${U})`) : ''}${num('sf', NX.tx('Hệ số an toàn', 'Safety factor'), '0.5', false)}${sel('rlead', NX.tx('Lead-in/out', 'Lead-in/out'), { off: NX.tx('Không (ramp theo biên)', 'None (ramp along profile)'), line: NX.tx('Đường thẳng', 'Line'), arc: NX.tx('Cung tiếp tuyến', 'Tangent arc') })}${s.rlead && s.rlead !== 'off' ? num('rleadL', `${NX.tx('Dài lead', 'Lead length')} (${U})`) : ''}</div>${s.rlead && s.rlead !== 'off' ? `<p class="hint">${NX.tx('Lead dùng cho biên trong (lỗ, rãnh). Biên ngoài chỉ có lead khi khe thêm ≥ 20% Ø dao, vì khe giữa chi tiết chỉ bằng Ø dao + khe thêm.', 'Leads are used on inner profiles (holes, slots). Outer profiles get a lead only when the extra gap ≥ 20% of tool Ø, because the gap between parts is just tool Ø + extra gap.')}</p>` : ''}`)}
    ${this.card('gcode', 'G-code', `<div class="row gap" style="align-items:center;margin-bottom:10px"><button class="btn" id="nSave3">${icon('save')}${NX.tx('Lưu file', 'Save file')}</button><button class="btn ghost" id="nCopy3">${icon('copy')}${NX.tx('Sao chép', 'Copy')}</button><b class="nacc" id="nLines3"></b></div><pre class="ncode3 tall" id="nCode3"></pre>`)}
    </div>`;
    this.bind3(el);
  },
  tabSVG(PL) { // schematic (not to scale): part band, tab at the bottom, tool above it, dashed tool-centre path lifting over the tab zone
    const s = this.s, pt = +s.pt || +s.t, t = +s.tabT, X = 320, y0 = 52, y1 = 142, th = Math.max(8, Math.min(40, t / pt * (y1 - y0))), tw = 70, tl = 56, cx = X / 2, yt = y1 - th, zone = tw / 2 + tl / 2, rmp = 26;
    return `<svg viewBox="0 0 ${X} 196" class="ntabsvg"><text x="${cx}" y="24" text-anchor="middle" class="ntt">TAB ${NX.f(+s.tabW, 3)} × ${NX.f(t, 3)}</text>
      <rect x="12" y="${y0}" width="${X - 24}" height="${y1 - y0}" fill="var(--panel3)" stroke="var(--mut)" stroke-dasharray="5 4"/>
      <rect x="${cx - tw / 2}" y="${yt}" width="${tw}" height="${th}" fill="var(--rapid)"/>
      <rect x="${cx - tl / 2}" y="${y0 - 12}" width="${tl}" height="${yt - y0 + 12}" rx="3" fill="var(--mut)"/>
      <path d="M12 ${y1 + 8} H ${cx - zone - rmp} L ${cx - zone} ${yt - 2} H ${cx + zone} L ${cx + zone + rmp} ${y1 + 8} H ${X - 12}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-dasharray="9 5"/>
      <text x="${X / 2}" y="${y1 + 36}" text-anchor="middle" class="ntb">${NX.tx('Tâm dao nhấc lên qua tab (vùng = rộng tab + Ø dao)', 'Tool centre lifts over the tab (zone = tab width + tool Ø)')}</text></svg>`;
  },
  draw3(cv) {
    const R = this.result, s = this.s, E = this.E, sh = R?.sheets[E.sh]; if (!sh) return; const w = cv.clientWidth || 320, k = w / s.W, h = s.H * k + 0;
    if (cv.width !== Math.round(w * devicePixelRatio) || cv.height !== Math.round(h * devicePixelRatio)) { cv.width = Math.round(w * devicePixelRatio); cv.height = Math.round(h * devicePixelRatio); cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); this._k3 = k; this._h3 = h; const X = v => v.x * k, Y = v => h - v.y * k;
    const C = NC(); c.fillStyle = C.panel3; c.fillRect(0, 0, w, h); c.strokeStyle = C.mut; c.lineWidth = 1.5; c.strokeRect(.75, .75, w - 1.5, h - 1.5); c.setLineDash([5, 4]); c.strokeStyle = C.mut; c.lineWidth = 1; c.strokeRect(s.margin * k, s.margin * k, (s.W - 2 * s.margin) * k, (s.H - 2 * s.margin) * k); c.setLineDash([]);
    const pc = [C.acc, C.acc2, '#8a5cd6', '#e0862f', '#d1497a', '#3c9a62'];
    sh.placed.forEach(q => { const col = pc[this.parts.indexOf(q.p) % pc.length]; c.beginPath(); q.L[0].forEach((v, i) => i ? c.lineTo(X(v), Y(v)) : c.moveTo(X(v), Y(v))); c.closePath(); c.fillStyle = col + '44'; c.fill(); c.lineWidth = q === E.sel ? 3 : 2; c.strokeStyle = q.bad ? '#e5484d' : col; c.stroke();
      q.L.slice(1).forEach(l => { c.beginPath(); l.forEach((v, i) => i ? c.lineTo(X(v), Y(v)) : c.moveTo(X(v), Y(v))); c.closePath(); c.fillStyle = C.canvas; c.fill(); c.lineWidth = 1.6; c.strokeStyle = col; c.stroke(); });
      const B = this.bbox(q.L[0]), m = { x: (B.x0 + B.x1) / 2, y: (B.y0 + B.y1) / 2 }, idx = this.parts.indexOf(q.p) + 1; if (Math.min(B.x1 - B.x0, B.y1 - B.y0) * k > 18) { c.fillStyle = C.panel; c.beginPath(); c.arc(X(m), Y(m), 9, 0, TAU); c.fill(); c.strokeStyle = col; c.lineWidth = 1.5; c.stroke(); c.fillStyle = C.ink; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(idx, X(m), Y(m) + .5); } });
    if (s.tabs) sh.placed.forEach(q => this.tabPtsQ(q).forEach(t => { const n = { x: -t.dir.y, y: t.dir.x }, L = Math.max(t.w * k, 9), H = 6; c.save(); c.translate(X(t.p), Y(t.p)); c.rotate(-Math.atan2(t.dir.y, t.dir.x)); c.fillStyle = C.rapid; c.strokeStyle = C.panel; c.lineWidth = .8; c.beginPath(); c.roundRect ? c.roundRect(-L / 2, -H / 2, L, H, 3) : c.rect(-L / 2, -H / 2, L, H); c.fill(); c.stroke(); c.restore(); void n; }));
    if (this.router() && s.hold === 'screw') this.screwPts().forEach(p => { c.fillStyle = C.ok; c.strokeStyle = C.panel; c.beginPath(); c.arc(X(p), Y(p), 4.5, 0, TAU); c.fill(); c.stroke(); });
  },
  drawSim(cv, T) {
    const R = this.result, s = this.s, sh = R?.sheets[this.E.sh], PL = this.PL; if (!sh) return; const pad = 14, w = cv.clientWidth || 320, k = (w - 2 * pad) / s.W, h = s.H * k + 2 * pad + 46;
    if (cv.width !== Math.round(w * devicePixelRatio) || cv.height !== Math.round(h * devicePixelRatio)) { cv.width = Math.round(w * devicePixelRatio); cv.height = Math.round(h * devicePixelRatio); cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); const X = v => pad + v.x * k, Y = v => h - 46 - pad - v.y * k;
    const C = NC(); c.fillStyle = C.canvas; c.fillRect(0, 0, w, h); c.fillStyle = C.panel3; c.strokeStyle = C.mut; c.lineWidth = 1.2; c.fillRect(pad, Y({ y: s.H }), s.W * k, s.H * k); c.strokeRect(pad, Y({ y: s.H }), s.W * k, s.H * k);
    c.strokeStyle = C.line; c.lineWidth = 1; sh.placed.forEach(q => q.L.forEach(l => { c.beginPath(); l.forEach((v, i) => i ? c.lineTo(X(v), Y(v)) : c.moveTo(X(v), Y(v))); c.closePath(); c.stroke(); }));
    if (!PL) return; const mv = PL.mv, N = mv.length, upto = Math.floor((T ?? 0) * N), cols = [C.ok, C.acc2, '#8a5cd6', C.cut, C.acc, '#d1497a'];
    if (this.showPath !== false) { c.globalAlpha = .25; c.lineWidth = 1; for (let i = 1; i < N; i++) { const a = mv[i - 1], b = mv[i]; if (b.t === 0) continue; c.strokeStyle = cols[b.op % cols.length]; c.beginPath(); c.moveTo(X(a), Y(a)); c.lineTo(X(b), Y(b)); c.stroke(); } c.globalAlpha = 1; }
    for (let i = 1; i <= Math.min(upto, N - 1); i++) { const a = mv[i - 1], b = mv[i]; if (b.t === 0) { c.setLineDash([3, 3]); c.strokeStyle = C.rapid + '99'; c.lineWidth = 1; } else { c.setLineDash([]); c.strokeStyle = b.z > PL.tabTop + 1e-6 && b.z < 0 && b.op === PL.ops.length - 2 ? C.rapid : cols[b.op % cols.length]; c.lineWidth = Math.max(1.5, PL.T.d * k * .8); } c.beginPath(); c.moveTo(X(a), Y(a)); c.lineTo(X(b), Y(b)); c.stroke(); }
    c.setLineDash([]); const m = mv[Math.min(upto, N - 1)] || mv[0]; if (m) { c.fillStyle = C.acc + '40'; c.strokeStyle = C.acc; c.lineWidth = 2; c.beginPath(); c.arc(X(m), Y(m), Math.max(5, PL.T.d / 2 * k), 0, TAU); c.fill(); c.stroke(); }
    const chip = document.getElementById('nChip'); if (chip && m) { const o = PL.ops[m.op] || PL.ops[0]; chip.textContent = `${m.t === 0 ? NX.tx('Chạy nhanh G0', 'Rapid G0') : NX.tx('Cắt G1', 'Feed G1')} · Z${(m.z / UK()).toFixed(UK() > 1 ? 4 : 3)} · ${Math.round((T ?? 0) * 100)}%${o ? ' · ' + (LANG === 'en' ? o.en : o.n) : ''}`; }
  },
  bind3(el) {
    const s = this.s, E = this.E, re = () => { this.persist(); this.render(el); }, reset = () => { this.result = null; E.sel = null; re(); };
    el.querySelectorAll('[data-ncx]').forEach(b => b.onclick = () => { const id = b.dataset.ncx; this.open[id] = this.open[id] === false; this.persist(); const body = b.closest('.ncard').querySelector('.ncb'); body.hidden = this.open[id] === false; if (!body.hidden) { this.draw3($('#nCv3', el) || document.createElement('canvas')); this.drawSim($('#nSim3', el) || document.createElement('canvas'), this.simT); } });
    el.querySelectorAll('[data-ncf]').forEach(b => b.onclick = () => { this.fs = this.fs === b.dataset.ncf ? null : b.dataset.ncf; el.querySelectorAll('.ncard').forEach(c => c.classList.toggle('nfs', c.dataset.nc === this.fs)); document.body.classList.toggle('nfsopen', !!this.fs); const cv = $('#nCv3', el), sc = $('#nSim3', el); if (cv) { cv.width = 0; this.draw3(cv); } if (sc) { sc.width = 0; this.drawSim(sc, this.simT); } });
    el.querySelectorAll('[data-n3]').forEach(i => i.onchange = () => { const k = i.dataset.n3; s[k] = i.dataset.u ? NX.mm(+i.value) : +i.value; if (['tabW', 'tabT', 'tabSp', 'tabN', 'sf', 'sd', 'screwSp', 'rleadL'].includes(k)) { this.persist(); this.render(el); } else reset(); });
    el.querySelectorAll('[data-n3s]').forEach(i => i.onchange = () => { const k = i.dataset.n3s; s[k] = k === 'rot' ? +i.value : i.value; if (k === 'process' && i.value !== 'router') { s.gap = Math.max(+s.gap || 0, 3); } if (['tabPos', 'hold', 'tabCut', 'screw', 'mode', 'rlead'].includes(k)) { this.persist(); this.render(el); } else reset(); });
    el.querySelectorAll('[data-pp]').forEach(i => i.onchange = () => { const [n, f] = i.dataset.pp.split(':'), p = this.parts[+n]; p[f] = ['qty', 'holes'].includes(f) ? +i.value : NX.mm(+i.value); delete p.tabU; reset(); });
    el.querySelectorAll('[data-lv]').forEach(i => i.onchange = () => { const [n, f] = i.dataset.lv.split(':'), p = this.parts[+n]; p.v[f] = i.dataset.nu ? +i.value : NX.mm(+i.value); delete p.tabU; reset(); });
    el.querySelectorAll('[data-ppick]').forEach(b => b.onclick = () => this.picker(np => { const p = this.parts[+b.dataset.ppick]; Object.keys(p).forEach(k => { if (!['id', 'qty'].includes(k)) delete p[k]; }); Object.assign(p, np); reset(); }));
    el.querySelectorAll('[data-pt]').forEach(i => i.onchange = () => { const p = this.parts[+i.dataset.pt], v = i.value; delete p.tabU; if (v === 'rect') Object.assign(p, { src: 'rect', w: p.w || NX.mm(UK() > 1 ? 3 : 75), h: p.h || NX.mm(UK() > 1 ? 2 : 50), holes: p.holes ?? 0, hd: p.hd || 5 }); else if (v === 'circle') Object.assign(p, { src: 'circle', d: p.d || NX.mm(UK() > 1 ? 3 : 80), hole: p.hole || 0 }); else if (v === 'cad') p.src = 'cad'; else if (v.startsWith('lib:')) { const kk = v.slice(4); Object.assign(p, { src: 'lib', k: kk, v: { ...NLIB[kk].v }, name: NLIB[kk].n }); } reset(); });
    el.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => { this.parts.splice(+b.dataset.pdel, 1); reset(); });
    $('#nAdd3', el).onclick = () => this.picker(np => { this.parts.push({ id: uid('n'), qty: 1, ...np }); reset(); });
    $('#nRun', el).onclick = () => { this.result = null; E.sel = null; re(); toast(NX.tx(`Đã xếp ${this.result?.count || 0} chi tiết trên ${this.result?.sheets.length || 0} tấm`, `Nested ${this.result?.count || 0} parts on ${this.result?.sheets.length || 0} sheet(s)`), 'ok'); };
    $('#nShSel', el) && ($('#nShSel', el).onchange = e => { E.sh = +e.target.value; E.sel = null; re(); });
    $('#nDxf3', el).onclick = () => pickFile('.dxf', txt => { try { const p = this.fromDXF(txt); this.parts.push(p); toast(NX.tx(`Đã thêm ${p.name}`, `Added ${p.name}`), 'ok'); reset(); } catch (e) { toast(e.message, 'err'); } });
    el.querySelectorAll('[data-nm3]').forEach(b => b.onclick = () => { E.mode = E.mode === b.dataset.nm3 ? 'view' : b.dataset.nm3; re(); });
    el.querySelectorAll('[data-na3]').forEach(b => b.onclick = () => { const a = b.dataset.na3, sh = this.result?.sheets[E.sh], q = E.sel; if (!sh) return;
      if (a === 'r90' && q) this.rotate(q, Math.PI / 2); if (a === 'del' && q) { sh.placed.splice(sh.placed.indexOf(q), 1); E.sel = null; } if (a === 'dup' && q) { const n = { p: q.p, a: q.a, L: q.L.map(l => l.map(v => ({ ...v }))) }; const B = this.bbox(q.L[0]); this.move(n, B.x1 - B.x0 + s.gap, 0); sh.placed.push(n); E.sel = n; }
      if (a === 'tabreset') { this.parts.forEach(p => delete p.tabU); s.tabPos = 'auto'; } this.restat(); re(); });
    // sheet canvas interactions
    const cv = $('#nCv3', el); if (cv && this.result) { const sh = this.result.sheets[E.sh]; this.check(sh); this.draw3(cv); let drag = null;
      const W = ev => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / this._k3, y: (this._h3 - (ev.clientY - r.top)) / this._k3 }; };
      cv.onpointerdown = ev => { const w = W(ev), tol = 14 / this._k3;
        if (E.mode === 'tab') { let best = null; for (const q of sh.placed) { const pr = this.project(q.L[0], w); if (pr.dist < tol && (!best || pr.dist < best.dist)) best = { ...pr, q }; } if (!best) return; cv.setPointerCapture(ev.pointerId); const q = best.q, T = this.tabPlan(q.p, q.L); if (s.tabPos !== 'manual' || !q.p.tabU?.length) { q.p.tabU = this.tabUs(q, T).slice(); s.tabPos = 'manual'; }
          const us = q.p.tabU, ni = us.findIndex(u => { const dd = Math.abs(u * best.tot - best.d); return Math.min(dd, best.tot - dd) < tol; }); if (ni >= 0) drag = { q, idx: ni, moved: 0, tab: true }; else { us.push(best.d / best.tot); us.sort((a, b) => a - b); this.persist(); this.render(el); } return; }
        const q = sh.placed.slice().reverse().find(q => ptInPoly(w, q.L[0])); E.sel = q || null; if (E.mode === 'move' && q) { cv.setPointerCapture(ev.pointerId); drag = { q, w, moved: 0 }; } this.draw3(cv);
        if (E.mode !== 'move' && q) toast(`${esc(q.p.name)} · ${NX.f(this.bbox(q.L[0]).x1 - this.bbox(q.L[0]).x0, 3)} × ${NX.f(this.bbox(q.L[0]).y1 - this.bbox(q.L[0]).y0, 3)} ${NX.u()}`, 'info', 1500); };
      cv.onpointermove = ev => { if (!drag) return; const w = W(ev); if (drag.tab) { const pr = this.project(drag.q.L[0], w); drag.q.p.tabU[drag.idx] = pr.d / pr.tot; drag.moved++; this.draw3(cv); return; } this.move(drag.q, w.x - drag.w.x, w.y - drag.w.y); drag.w = w; drag.moved++; this.check(sh); this.draw3(cv); };
      cv.onpointerup = () => { if (!drag) return; const d = drag; drag = null; if (d.tab) { const us = d.q.p.tabU; if (d.moved < 3) { if (us.length > 1) us.splice(d.idx, 1); else toast(NX.tx('Cần ít nhất 1 tab', 'At least 1 tab is needed'), 'err'); } us.sort((a, b) => a - b); this.persist(); this.render(el); return; } if (d.moved) { this.check(sh); this.restat(); if (d.q.bad) toast(NX.tx('Chi tiết chồng lên chi tiết khác hoặc ra ngoài lề', 'Part overlaps another part or is outside the margin'), 'err'); this.render(el); } };
    }
    // simulation
    const sc = $('#nSim3', el); if (sc) { const PL = this.PL; this.simT = Math.min(this.simT || 0, 1); this.drawSim(sc, this.simT); const prog = $('#nProg3', el), show = () => { prog.value = Math.round(this.simT * 1000); this.drawSim(sc, this.simT); };
      prog.oninput = () => { this.simT = prog.value / 1000; this.drawSim(sc, this.simT); };
      $('#nSpd3', el).onchange = e => this.spd3 = +e.target.value;
      $('#nRst3', el).onclick = () => { this.stopSim(); this.simT = 0; $('#nPlay3', el).innerHTML = icon('play'); show(); };
      $('#nPath3', el).onclick = () => { this.showPath = this.showPath === false; $('#nPath3', el).classList.toggle('on', this.showPath !== false); show(); };
      $('#nNext3', el).onclick = () => { if (!PL) return; const i = Math.floor(this.simT * PL.mv.length), nx = PL.ops.map(o => o.t0).filter(t => t != null && t > i + 1)[0]; this.simT = nx != null ? nx / PL.mv.length : 1; show(); };
      $('#nPlay3', el).onclick = () => { if (this.E.raf) { this.stopSim(); $('#nPlay3', el).innerHTML = icon('play'); return; } if (!PL) return; if (this.simT >= 1) this.simT = 0; $('#nPlay3', el).innerHTML = icon('pause'); let last = performance.now();
        const step = now => { if (!sc.isConnected) return this.stopSim(); this.simT = Math.min(1, this.simT + (now - last) / 1000 * (this.spd3 || 20) / Math.max(200, PL.mv.length) * 8); last = now; show(); if (this.simT >= 1) { this.stopSim(); $('#nPlay3', el).innerHTML = icon('play'); return; } this.E.raf = requestAnimationFrame(step); }; this.E.raf = requestAnimationFrame(step); };
    }
    // G-code
    const code = this.router() ? (this.PL ? this.PL.L.join('\n') : '') : (this.result?.sheets[E.sh] ? this.gcode(this.result.sheets[E.sh]) : '');
    const cEl = $('#nCode3', el); if (cEl) { cEl.innerHTML = this.hl(code); $('#nLines3', el).textContent = `${code ? code.split('\n').length : 0} ${NX.tx('dòng', 'lines')}`; }
    $('#nSave3', el).onclick = () => saveFile(`${ascii(P.name || 'nest').replace(/\s+/g, '_')}_nest.nc`, code); $('#nCopy3', el).onclick = () => copyText(code);
    // thermal tab table (laser / plasma / waterjet)
    const th = $('#nThermTabs', el); if (th) { th.outerHTML = this.card('therm', NX.tx('Tab (cắt nhiệt)', 'Tabs (thermal)'), `<div class="scroll">${this.tabsHTML().replace(/^<section class="pcard">/, '').replace(/<\/section>$/, '')}</div>`); el.querySelectorAll('[data-nc="therm"] [data-s]').forEach(i => i.onchange = () => { const k = i.dataset.s; s[k] = ['tabType', 'tabPos', 'process'].includes(k) ? i.value : ['tabs', 'tabAuto'].includes(k) ? i.value === '1' : +i.value; this.persist(); this.render(el); }); }
  },
  hl(code) { return esc(code).split('\n').map(l0 => { const ci = l0.indexOf('('), cmt = ci >= 0 ? l0.slice(ci) : '', l = ci >= 0 ? l0.slice(0, ci) : l0; return l.replace(/^(N\d+)/, '<i class="n">$1</i>').replace(/\b(G0?0|G0?1|G0?2|G0?3|G8\d|G9\d|G4\d|G2\d|G17|G54)\b/g, '<i class="g">$1</i>').replace(/\b(M\d+|T\d+)\b/g, '<i class="m">$1</i>').replace(/\b(F[\d.]+|S\d+)\b/g, '<i class="f">$1</i>') + (cmt ? `<i class="c">${cmt}</i>` : ''); }).join('\n'); },
  fromDXF(txt) {
    const ins = (() => { const m = txt.match(/\$INSUNITS\s*\r?\n\s*70\s*\r?\n\s*(\d+)/); return m ? +m[1] : 0; })(), scale = ins === 1 ? 25.4 : ins === 4 ? 1 : ins === 5 ? 10 : (P.units === 'in' ? 25.4 : 1);
    const keep = { ents: P.ents, layers: P.layers }, fit = CAD.fit, e2 = window.edit2D; let got = [];
    try { P.ents = []; P.layers = keep.layers.slice(); CAD.fit = () => { }; window.edit2D = (n, fn) => fn(); DXF.import(txt); got = P.ents; } finally { P.ents = keep.ents; P.layers = keep.layers; CAD.fit = fit; window.edit2D = e2; }
    const sc = e => { const o = JSON.parse(JSON.stringify(e)); const S = p => p && (p.x *= scale, p.y *= scale); ['p1', 'p2', 'c', 'p'].forEach(k => S(o[k])); if (o.r) o.r *= scale; (o.pts || []).forEach(S); return o; };
    const { loops } = chainsFrom(got.map(sc)); if (!loops.length) throw new Error(NX.tx('DXF không có biên dạng kín', 'The DXF has no closed profile'));
    const outer = loops.filter(l => l.depth === 0).sort((a, b) => b.area - a.area)[0], L = [outer.pts, ...loops.filter(l => l.depth === 1 && ptInPoly(l.pts[0], outer.pts)).map(l => l.pts)], B = this.bbox(outer.pts);
    return { id: uid('n'), name: 'DXF ' + (loops.length), src: 'loops', L: L.map(l => l.map(p => ({ x: p.x - B.x0, y: p.y - B.y0 }))), qty: 1 };
  },
});
// shapes for rectangles with holes and imported DXF; qty 0 = as many as fit
{ const _sh = Nest.shapes.bind(Nest); Nest.shapes = p => p.src === 'rect' ? Nest.rectLoops(p) : p.src === 'loops' ? p.L : _sh(p); }
{ const _run = Nest.run.bind(Nest); Nest.run = function () { const zero = this.parts.filter(p => !+p.qty); zero.forEach(p => p.qty = 400); try { _run(); } finally { zero.forEach(p => p.qty = 0); } if (zero.length && this.result) { this.result.unplaced = 0; } }; }
// router tabs: fixed width / thickness from the Tab card, count from spacing (or set count)
{ const _tp = Nest.tabPlan.bind(Nest); Nest.tabPlan = function (p, L) { if (!this.router()) return _tp(p, L); const s = this.s, Lp = polyLen(L[0]), man = s.tabPos === 'manual' && p.tabU?.length ? p.tabU.length : 0; const n = man || (+s.tabN > 0 ? +s.tabN : Math.max(2, Math.ceil(Lp / Math.max(10, +s.tabSp || 125)))); return { n, w: +s.tabW, h: +s.tabT, type: s.tabCut === 'mill' ? 'mill' : 'break', Lp, ok: true }; }; }
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Thu gọn': 'Collapse', 'Toàn màn hình': 'Full screen', 'Tab (cắt nhiệt)': 'Tabs (thermal)' });
