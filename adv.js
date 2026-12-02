// EasyCAM — advanced: wire-EDM 4-axis taper (different upper/lower profile, XYUV), manual toolpath editing,
// feed optimisation from the real engagement (voxel stock), machine model in the simulation (head, table, rotary/trunnion,
// travel envelope, machine collisions), and measuring on the simulated stock.
'use strict';
const ax_ = (v, e) => LANG === 'en' ? e : v;
const HSH = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
// ======================= 1. wire EDM: upper ≠ lower profile (4-axis UV) =======================
const EDM4 = {
  LAYER: /trên|upper|top|\bUV\b/i,
  upperLayer() { return P.layers.find(l => this.LAYER.test(l.name)); },
  upperLoops() { const L = this.upperLayer(); if (!L) return []; try { return chainsFrom(P.ents.filter(e => e.layer === L.id && e.type !== 'dim')).loops.map(l => { let p = l.pts; if (V.dist(p[0], p[p.length - 1]) < 1e-6) p = p.slice(0, -1); return p; }); } catch (e) { return []; } },
  cum(p) { const c = [0]; for (let i = 1; i <= p.length; i++) c.push(c[i - 1] + V.dist(p[i - 1], p[i % p.length])); return c; },
  at(p, c, s) { const L = c[p.length]; s = ((s % L) + L) % L; let i = 0; while (i < p.length - 1 && c[i + 1] < s) i++; const t = (s - c[i]) / Math.max(1e-12, c[i + 1] - c[i]); return V.lerp(p[i], p[(i + 1) % p.length], t); },
  proj(p, c, q) { let best = 1e18, bs = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ab = V.sub(b, a), L2 = ab.x * ab.x + ab.y * ab.y || 1e-12, t = clamp(((q.x - a.x) * ab.x + (q.y - a.y) * ab.y) / L2, 0, 1), d = V.dist(q, { x: a.x + ab.x * t, y: a.y + ab.y * t }); if (d < best) { best = d; bs = c[i] + t * Math.sqrt(L2); } } return { s: bs, d: best }; },
  // pair a lower contour (oriented, from EDM.prep) with its upper loop; returns map(point) → upper point
  pair(lower, uppers) { if (!uppers.length) return null; const cen = p => p.reduce((a, q) => ({ x: a.x + q.x / p.length, y: a.y + q.y / p.length }), { x: 0, y: 0 }), cl = cen(lower);
    let up = uppers.slice().sort((a, b) => V.dist(cen(a), cl) - V.dist(cen(b), cl))[0]; const A0 = Math.abs(polyArea(lower)), A1 = Math.abs(polyArea(up)); if (V.dist(cen(up), cl) > .5 * Math.sqrt(A0) || A1 / A0 > 2 || A1 / A0 < .5) return null; { const cU0 = this.cum(up); let md = 0; lower.forEach(q => md += this.proj(up, cU0, q).d); if (md / lower.length > .15 * Math.sqrt(A0)) return null; } if (Math.sign(polyArea(up)) !== Math.sign(polyArea(lower))) up = up.slice().reverse();
    const cL = this.cum(lower), cU = this.cum(up), s0 = this.proj(up, cU, lower[0]).s, kL = cU[up.length] / cL[lower.length];
    return q => { const s = this.proj(lower, cL, q).s; return this.at(up, cU, s0 + s * kL); }; }
};
whenLazy(() => typeof EDM !== 'undefined', () => {
  // keep the upper-profile layer out of the lower contours
  const c0 = EDM.contours.bind(EDM);
  EDM.contours = function () { const L = EDM4.upperLayer(); if (!L || this.s.taperMode !== 'ul') return c0(); const v = L.vis; L.vis = false; try { return c0(); } finally { L.vis = v; } };
  // NC: XYUV moves when the upper profile differs
  const n0 = EDM.nc.bind(EDM);
  EDM.nc = function (R) { const s = this.s; if (s.taperMode !== 'ul') return n0(R);
    const U = EDM4.upperLoops(); if (!U.length) return n0(R) + `\n(${ax_('THIEU LOP "TREN" CHO BIEN DANG TREN', 'MISSING "UPPER" LAYER FOR THE UPPER PROFILE')})`;
    const txt = n0(R).split('\n'), RR = this.plan(true), maps = RR.ops.map(op => EDM4.pair(op.base, U)), inch = s.units === 'in' || (s.units === 'auto' && P.units === 'in'), k = inch ? 1 / 25.4 : 1, dp = inch ? 4 : 3, f = v => (v * k).toFixed(dp);
    const H = Math.max(1, +s.H), out = []; let ci = -1, opIdx = 0, uvOn = false;
    txt.forEach(line => { if (/G92 X/.test(line) || /\(THREAD WIRE\)/.test(line)) { ci = opIdx++; }
      const m = /^(G4[12] \S+ )?G01 X(-?[\d.]+) Y(-?[\d.]+)\s*$/.exec(line) || /^G01 X(-?[\d.]+) Y(-?[\d.]+)\s*$/.exec(line);
      const map = maps[Math.max(0, ci)]; if (m && map) { const x = +(m[2] ?? m[1]) / k, y = +(m[3] ?? m[2]) / k, up = map({ x, y }); if (!uvOn) { out.push(`(${ax_('4 TRUC UV - BIEN DANG TREN KHAC DUOI', '4-AXIS UV - UPPER PROFILE DIFFERS')} H=${f(H)})`, `(${ax_('KIEM TRA LENH BAT 4 TRUC VA MAT LAP TRINH TREN MAY', 'CHECK THE 4-AXIS MODE CODE AND PROGRAM PLANES ON THE MACHINE')})`); uvOn = true; } out.push(`${line} U${f(up.x - x)} V${f(up.y - y)}`); return; }
      if (m && uvOn) { out.push(`${line} U${f(0)} V${f(0)}`); return; }
      if (/^G(5[012]) A/.test(line) || line === EDM.post().tc) return; // UV replaces constant taper
      out.push(line); });
    return out.join('\n'); };
  // checks: taper angle per point
  const k0 = EDM.checks.bind(EDM);
  EDM.checks = function (R) { const o = k0(R); if (this.s.taperMode !== 'ul') return o; const U = EDM4.upperLoops(), M = this.M(), H = Math.max(1, +this.s.H);
    if (!U.length) { o.push([false, ax_('Côn 4 trục: tạo lớp tên “Trên” và vẽ biên dạng trên', '4-axis taper: make a layer named “Upper” and draw the upper profile')]); return o; }
    let mx = 0; R.ops.forEach(op => { const map = EDM4.pair(op.base, U); if (map) op.base.forEach(p => { const u = map(p); mx = Math.max(mx, Math.atan(V.dist(u, p) / H) / DEG); }); });
    o.push([mx <= M.tmax, ax_(`Côn lớn nhất ${fmt(mx, 2)}° (giới hạn ±${M.tmax}°) · UV tối đa ${fmt(Math.tan(mx * DEG) * H, 2)} / ${M.UV} mm`, `Max taper ${fmt(mx, 2)}° (limit ±${M.tmax}°) · UV max ${fmt(Math.tan(mx * DEG) * H, 2)} / ${M.UV} mm`)]); return o; };
  // UI: mode selector + upper profile overlay
  const r0 = EDM.render.bind(EDM);
  EDM.render = function (el) { r0(el); const inp = el.querySelector('[data-e="taper"]'); if (!inp) return; const s = this.s;
    inp.closest('label').insertAdjacentHTML('beforebegin', `<label>${ax_('Kiểu côn', 'Taper mode')}<select data-e4="taperMode"><option value="const" ${s.taperMode !== 'ul' ? 'selected' : ''}>${ax_('Góc côn không đổi (G51/G52)', 'Constant angle (G51/G52)')}</option><option value="ul" ${s.taperMode === 'ul' ? 'selected' : ''}>${ax_('4 trục: biên dạng trên khác dưới (UV)', '4-axis: upper ≠ lower profile (UV)')}</option></select></label>`);
    if (s.taperMode === 'ul') { inp.closest('label').style.display = 'none'; inp.closest('label').insertAdjacentHTML('afterend', `<p class="hint" style="grid-column:1/-1">${ax_('Vẽ biên dạng dưới ở lớp thường và biên dạng trên ở lớp tên “Trên”. Mỗi đường dưới ghép với đường trên gần nhất; điểm tương ứng theo tỉ lệ chiều dài. NC ra G01 X Y U V.', 'Draw the lower profile on a normal layer and the upper profile on a layer named “Upper”. Each lower loop pairs with the nearest upper loop; points match by length ratio. NC outputs G01 X Y U V.')} ${EDM4.upperLayer() ? '' : `<button class="btn ghost sm" id="e4mk">${icon('plus')}${ax_('Tạo lớp “Trên”', 'Create “Upper” layer')}</button>`}</p>`); }
    el.querySelector('[data-e4="taperMode"]').onchange = e => { s.taperMode = e.target.value; this.save(); this.render(el); };
    const mk = el.querySelector('#e4mk'); if (mk) mk.onclick = () => { editSec('Lớp Trên', ['layers'], () => { const L = { id: uid('L'), name: LANG === 'en' ? 'Upper' : 'Trên', color: '#ff8ad8', lw: 1.2, lt: 'dash', vis: true, lock: false }; P.layers.push(L); P.cur = L.id; }); toast(ax_('Đã tạo lớp “Trên” — vẽ biên dạng trên vào lớp này', 'Created the “Upper” layer — draw the upper profile on it'), 'ok'); this.render(el); }; };
  const d0 = EDM.draw.bind(EDM);
  EDM.draw = function (cv, R) { d0(cv, R); if (this.s.taperMode !== 'ul') return; const U = EDM4.upperLoops(); if (!U.length) return;
    const w = cv.clientWidth || 320; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; R.ops.forEach(op => op.base.concat([op.hole]).forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }));
    const pad = 18, k = Math.min((w - 2 * pad) / Math.max(1, x1 - x0), (Math.min(innerHeight * .55, 520) - 2 * pad) / Math.max(1, y1 - y0)), h = (y1 - y0) * k + 2 * pad, ox = (w - (x1 - x0) * k) / 2, X = p => ox + (p.x - x0) * k, Y = p => h - pad - (p.y - y0) * k, c = cv.getContext('2d');
    c.save(); c.setLineDash([6, 4]); c.strokeStyle = '#ff8ad8'; c.lineWidth = 1.5; U.forEach(p => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(X(q), Y(q)) : c.moveTo(X(q), Y(q))); c.closePath(); c.stroke(); });
    c.setLineDash([]); c.strokeStyle = 'rgba(255,214,102,.55)'; R.ops.forEach(op => { const map = EDM4.pair(op.base, U); if (!map) return; const n = Math.max(6, Math.floor(op.base.length / 3)); for (let i = 0; i < op.base.length; i += Math.max(1, Math.floor(op.base.length / n))) { const p = op.base[i], u = map(p); c.beginPath(); c.moveTo(X(p), Y(p)); c.lineTo(X(u), Y(u)); c.stroke(); } }); c.restore(); };
});
// ======================= 2. manual toolpath editing =======================
const PEDIT = {
  stripKey(op, setup) { const { pedits, peditBase, ...o } = op; return REST.k0 ? REST.k0(o, setup) : JSON.stringify(o); },
  apply(r, op, setup) {
    if (!r || r.err || r._ped || !op.pedits?.length) return r; r._ped = true;
    const base = HSH(this.stripKey(op, setup)); if (op.peditBase && op.peditBase !== base) { r.notes = (r.notes || []).concat(ax_('⚠ Đã đổi thông số — các sửa tay cũ bị bỏ (mở “Sửa đường chạy” để làm lại)', '⚠ Parameters changed — the old manual edits were dropped (open “Edit toolpath” to redo)')); return r; }
    let m = r.moves.map(x => ({ ...x })); const H = CAMX.H(op, setup); op.pedits.forEach(e => { m = this.one(m, e, H, op); }); r.moves = m; r.stats = pathStats(m);
    r.notes = (r.notes || []).concat(ax_(`✎ ${op.pedits.length} sửa tay`, `✎ ${op.pedits.length} manual edits`)); return r; },
  safeLink(a, b, H, op) { // retract → travel → plunge between two cut points
    return [{ t: 0, x: a.x, y: a.y, z: Math.max(H.ret, a.z) }, { t: 0, x: b.x, y: b.y, z: Math.max(H.ret, b.z) }, { t: 2, x: b.x, y: b.y, z: b.z, f: op.plunge }]; },
  one(m, e, H, op) {
    const i0 = clamp(Math.min(e.i0 ?? e.i, e.i1 ?? e.i), 0, m.length - 1), i1 = clamp(Math.max(e.i0 ?? e.i, e.i1 ?? e.i), 0, m.length - 1);
    if (e.k === 'move') { m[e.i] = { ...m[e.i], x: m[e.i].x + (e.dx || 0), y: m[e.i].y + (e.dy || 0), z: m[e.i].z + (e.dz || 0) }; return m; }
    if (e.k === 'feed') { for (let i = i0; i <= i1; i++) if (m[i].t === 1) m[i] = { ...m[i], f: e.f }; return m; }
    if (e.k === 'del') { const a = m[i0 - 1], b = m[i1 + 1]; const mid = a && b ? this.safeLink(a, b, H, op) : []; return m.slice(0, i0).concat(mid, b ? [{ ...b }] : [], m.slice(i1 + 2)); }
    if (e.k === 'rev') { const seg = m.slice(i0, i1 + 1).reverse().map((x, k, A) => ({ ...x, t: k === 0 ? x.t : (A[k - 1].t === 0 ? 0 : 1), f: x.f || op.feed })); const a = m[i0 - 1], b = m[i1 + 1];
      const pre = a ? this.safeLink(a, seg[0], H, op) : [], post = b ? this.safeLink(seg[seg.length - 1], b, H, op) : []; return m.slice(0, i0).concat(pre, seg, post, m.slice(i1 + 1)); }
    if (e.k === 'leadin' || e.k === 'leadout') { const i = e.i, p = m[i], q = e.k === 'leadin' ? m[i + 1] : m[i - 1]; if (!p || !q) return m; let ux = (e.k === 'leadin' ? q.x - p.x : p.x - q.x), uy = (e.k === 'leadin' ? q.y - p.y : p.y - q.y); const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L; const R = Math.max(.1, e.r || 3), sgn = e.side === 'right' ? -1 : 1, nx = -uy * sgn, ny = ux * sgn;
      const c = { x: p.x + nx * R, y: p.y + ny * R }, a0 = Math.atan2(p.y - c.y, p.x - c.x), arc = []; const N = 12;
      if (e.k === 'leadin') { for (let k = N; k >= 0; k--) { const a = a0 - sgn * (Math.PI / 2) * k / N; arc.push({ t: 1, x: c.x + R * Math.cos(a), y: c.y + R * Math.sin(a), z: p.z, f: p.f || op.feed }); } const st = arc[0]; return m.slice(0, i).concat([{ t: 0, x: st.x, y: st.y, z: Math.max(H.ret, p.z) }, { t: 2, x: st.x, y: st.y, z: p.z, f: op.plunge }], arc.slice(1, -1), m.slice(i)); }
      for (let k = 1; k <= N; k++) { const a = a0 + sgn * (Math.PI / 2) * k / N; arc.push({ t: 1, x: c.x + R * Math.cos(a), y: c.y + R * Math.sin(a), z: p.z, f: p.f || op.feed }); } const en = arc[arc.length - 1]; return m.slice(0, i + 1).concat(arc, [{ t: 0, x: en.x, y: en.y, z: Math.max(H.ret, p.z) }], m.slice(i + 1)); }
    return m; },
  // ---------- editor ----------
  open() {
    const s = CAMX.setup(), op = s.ops.find(o => o.id === CAMV.selOp); if (!op) return toast(ax_('Chạm chọn một nguyên công trước', 'Tap an operation first'), 'info'); if (OPK[op.kind]?.g === 'turn') return toast(ax_('Chỉ cho nguyên công phay', 'Milling operations only'), 'err');
    const st = { sel: -1, a: -1, drag: null, view: null }; const u = UK(), un = u > 1 ? 'in' : 'mm';
    const d = UI.modal(`<h3>${icon('edit')}${ax_('Sửa đường chạy', 'Edit toolpath')} · ${esc(op.name)}</h3>
      <canvas id="peC" style="width:100%;height:46vh;background:var(--panel2,#111);border-radius:10px;touch-action:none"></canvas>
      <p class="hint" id="peI" style="min-height:2.4em">${ax_('Chạm gần một điểm để chọn · kéo để dời · “Chọn tới đây” để chọn đoạn.', 'Tap near a point to select · drag to move · “Select to here” for a range.')}</p>
      <div class="row gap wrap"><button class="btn ghost sm" data-pe="range">${ax_('Chọn tới đây', 'Select to here')}</button><button class="btn ghost sm" data-pe="del">${icon('trash')}${ax_('Xoá đoạn', 'Delete')}</button><button class="btn ghost sm" data-pe="rev">⇄ ${ax_('Đảo hướng', 'Reverse')}</button>
      <button class="btn ghost sm" data-pe="leadin">↪ ${ax_('Vào cung', 'Arc in')}</button><button class="btn ghost sm" data-pe="leadout">↩ ${ax_('Ra cung', 'Arc out')}</button><button class="btn ghost sm" data-pe="zup">Z+</button><button class="btn ghost sm" data-pe="zdn">Z−</button><button class="btn ghost sm" data-pe="feed">F</button></div>
      <div class="form2" style="margin-top:6px"><label>${ax_(`Bán kính cung (${un})`, `Arc radius (${un})`)}<input type="number" step="any" id="peR" value="${fmt(3 / u, u > 1 ? 3 : 1)}"></label><label>${ax_(`Bước Z (${un})`, `Z step (${un})`)}<input type="number" step="any" id="peZ" value="${fmt(.1 / u, u > 1 ? 4 : 2)}"></label></div>
      <div class="row gap" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost sm" data-pe="undo">↶ ${ax_('Bỏ sửa cuối', 'Undo last')}</button><button class="btn ghost sm" data-pe="clear">${ax_('Xoá mọi sửa', 'Clear edits')}</button><button class="btn sm" data-pe="close">${icon('check')}${ax_('Xong', 'Done')}</button></div>`);
    const cv = d.querySelector('#peC'), info = d.querySelector('#peI');
    const cur = () => CAM.gen(op, s).moves || [];
    const draw = () => { const m = cur(), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; const c = cv.getContext('2d'); c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); c.clearRect(0, 0, w, h);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; m.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); const k = Math.min((w - 30) / Math.max(1e-3, x1 - x0), (h - 30) / Math.max(1e-3, y1 - y0)), ox = (w - (x1 - x0) * k) / 2, oy = (h + (y1 - y0) * k) / 2;
      st.view = { X: p => ox + (p.x - x0) * k, Y: p => oy - (p.y - y0) * k, k, ox, oy, x0, y0 };
      const { X, Y } = st.view, lo = Math.min(st.a < 0 ? st.sel : st.a, st.sel), hi = Math.max(st.a < 0 ? st.sel : st.a, st.sel);
      for (let i = 1; i < m.length; i++) { const a = m[i - 1], b = m[i]; c.beginPath(); c.moveTo(X(a), Y(a)); c.lineTo(X(b), Y(b)); c.setLineDash(b.t === 0 ? [4, 3] : []); c.strokeStyle = i >= lo && i <= hi && lo >= 0 ? '#ffd166' : b.t === 0 ? '#ff8a3d' : b.t === 2 ? '#c77dff' : '#3d8bff'; c.lineWidth = i >= lo && i <= hi && lo >= 0 ? 2.5 : 1.2; c.stroke(); }
      c.setLineDash([]); [st.a, st.sel].forEach((i, n) => { if (i < 0 || !m[i]) return; c.beginPath(); c.arc(X(m[i]), Y(m[i]), n ? 6 : 4, 0, 7); c.fillStyle = n ? '#19d3b0' : '#ffd166'; c.fill(); });
      if (st.sel >= 0 && m[st.sel]) { const p = m[st.sel]; info.textContent = `#${st.sel} · ${['G0', 'G1', ax_('xuống', 'plunge')][p.t] || 'G1'} · X${fmt(p.x / u, 4)} Y${fmt(p.y / u, 4)} Z${fmt(p.z / u, 4)}${p.f ? ' F' + Math.round(p.f / u) : ''}${st.a >= 0 ? ` · ${ax_('đoạn', 'range')} ${lo}–${hi}` : ''}`; } };
    const near = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, m = cur(), { X, Y } = st.view; let bi = -1, bd = 22; m.forEach((p, i) => { const dd = Math.hypot(X(p) - x, Y(p) - y); if (dd < bd) { bd = dd; bi = i; } }); return bi; };
    const add = e => { const base = HSH(this.stripKey(op, s)); editSec(ax_('Sửa đường chạy', 'Edit toolpath'), ['setups'], () => { op.pedits = (op.pedits || []).concat([e]); op.peditBase = base; }); draw(); };
    cv.addEventListener('pointerdown', e => { const i = near(e); if (i >= 0) { st.sel = i; st.drag = { i, x: e.clientX, y: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId); } draw(); });
    cv.addEventListener('pointermove', e => { if (!st.drag) return; const dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y; if (Math.hypot(dx, dy) > 6) st.drag.moved = true; if (st.drag.moved) { const c = cv.getContext('2d'); draw(); c.beginPath(); c.arc(e.clientX - cv.getBoundingClientRect().left, e.clientY - cv.getBoundingClientRect().top, 6, 0, 7); c.strokeStyle = '#19d3b0'; c.stroke(); } });
    cv.addEventListener('pointerup', e => { if (st.drag?.moved) { const k = st.view.k; add({ k: 'move', i: st.drag.i, dx: (e.clientX - st.drag.x) / k, dy: -(e.clientY - st.drag.y) / k }); } st.drag = null; });
    d.querySelectorAll('[data-pe]').forEach(b => b.onclick = () => { const a = b.dataset.pe, R = +d.querySelector('#peR').value * u, dz = +d.querySelector('#peZ').value * u, i = st.sel, lo = st.a < 0 ? i : Math.min(st.a, i), hi = st.a < 0 ? i : Math.max(st.a, i);
      if (a === 'close') { UI.closeModal(); UI.rightCards?.(); CAMV.build?.(); return; }
      if (a === 'undo') { if (op.pedits?.length) { editSec('↶', ['setups'], () => op.pedits.pop()); st.sel = st.a = -1; draw(); } return; }
      if (a === 'clear') { editSec('↶', ['setups'], () => { delete op.pedits; delete op.peditBase; }); st.sel = st.a = -1; draw(); return; }
      if (i < 0) return toast(ax_('Chọn một điểm trước', 'Select a point first'), 'info');
      if (a === 'range') { st.a = st.a < 0 ? i : -1; if (st.a >= 0) { info.textContent = ax_('Giờ chạm điểm cuối của đoạn', 'Now tap the end of the range'); } draw(); return; }
      if (a === 'del') { add({ k: 'del', i0: lo, i1: hi }); st.sel = st.a = -1; }
      else if (a === 'rev') { if (hi - lo < 1) return toast(ax_('Chọn một đoạn (Chọn tới đây)', 'Select a range (Select to here)'), 'info'); add({ k: 'rev', i0: lo, i1: hi }); st.a = -1; }
      else if (a === 'leadin' || a === 'leadout') { add({ k: a, i, r: R, side: 'left' }); st.sel = -1; }
      else if (a === 'zup' || a === 'zdn') add({ k: 'move', i, dz: a === 'zup' ? dz : -dz });
      else if (a === 'feed') { const v = prompt(ax_(`Tiến dao cho đoạn ${lo}–${hi} (${u > 1 ? 'in' : 'mm'}/ph)`, `Feed for ${lo}–${hi} (${u > 1 ? 'in' : 'mm'}/min)`), String(Math.round(op.feed / u))); if (v && +v > 0) add({ k: 'feed', i0: lo, i1: hi, f: +v * u }); } });
    setTimeout(draw, 30);
  }
};
// ======================= 3. feed from the real engagement =======================
const CHIPF = {
  KINDS: ['pocket', 'adaptive', 'contour', 'offset2d', 'rest', 'slot', 'troch', 'face', 'circular', 'bore'],
  apply(r, op, s) {
    if (!r || r.err || r._chip || op.feedOpt3 !== 'chip' || typeof VOX === 'undefined' || !VOX.wasm && !VOX.jsKernel) return r; r._chip = true;
    const T = r.T || CAMX.tool(op.tool); if (!T) return r; const v = VOX.create(s, 4e5), sim = { vox: v, setup: s, S: CAMX.stock(s), cuts: true }, K = v.K, b = v.box, h = v.h, [nx, ny, nz] = v.dims, M = MACHINES[s.machine] || {};
    s.ops.slice(0, s.ops.indexOf(op)).filter(o => o.on && OPK[o.kind]?.g !== 'turn').forEach(o => { const rr = CAM.gen(o, s); if (rr.err || !rr.T) return; sim.T = rr.T; const m = rr.moves; for (let i = 1; i < m.length; i++) if (m[i].t !== 0) VOX.seg(sim, m[i - 1], { ...m[i], oi: 0 }, m[i].ax); });
    sim.T = T; const occ = () => K.occ, at = (x, y, z) => { const i = Math.floor((x - b.x0) / h), j = Math.floor((y - b.y0) / h), k = Math.floor((z - b.z0) / h); return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && occ()[(k * ny + j) * nx + i]; };
    const D = T.d, R = D / 2, aeN = clamp(+op.stepover || D * .4, D * .02, D), phiN = Math.acos(clamp(1 - 2 * aeN / D, -1, 1)), sinN = Math.max(.15, Math.sin(Math.min(phiN, Math.PI / 2))), out = [r.moves[0]], fMax = Math.min(M.feed || 1e9, op.feed * 2);
    let slow = 0, fast = 0, tot = 0;
    for (let i = 1; i < r.moves.length; i++) { const a = out[out.length - 1], m = r.moves[i]; if (m.t !== 1 || m.ma || Math.abs(m.z - a.z) > 1e-6) { out.push(m); VOX.seg(sim, a, { ...m, oi: 0 }, m.ax); continue; }
      const L = Math.hypot(m.x - a.x, m.y - a.y), n = Math.max(1, Math.ceil(L / Math.max(.8, R * .5))), ux = (m.x - a.x) / (L || 1), uy = (m.y - a.y) / (L || 1);
      let prev = a; for (let k = 1; k <= n; k++) { const t = k / n, p = { ...m, x: a.x + (m.x - a.x) * t, y: a.y + (m.y - a.y) * t };
        // engagement: material on the front half of the cutter circle, at 1/3 of the cut depth
        const zc = prev.z + Math.min(R * .6, .5); let hit = 0; const NS = 16; for (let q = 0; q < NS; q++) { const ang = -Math.PI / 2 + Math.PI * (q + .5) / NS, cx = Math.cos(ang), cy = Math.sin(ang), dx = ux * cx - uy * cy, dy = uy * cx + ux * cy; if (at(prev.x + dx * R * .97, prev.y + dy * R * .97, zc)) hit++; }
        const phi = Math.PI * hit / NS; let f = m.f || op.feed; if (hit > 0) { const sn = Math.max(.2, Math.sin(Math.min(phi, Math.PI / 2))); let fac = sinN / sn; if (phi > Math.PI * .85) fac *= .8; f = clamp(Math.round(f * clamp(fac, .5, 2) / 10) * 10, op.feed * .5, fMax); }
        if (f < (m.f || op.feed) - 1) slow += L / n; else if (f > (m.f || op.feed) + 1) fast += L / n; tot += L / n;
        const seg = { ...p, f }; VOX.seg(sim, prev, { ...seg, oi: 0 }, null); out.push(seg); prev = seg; } }
    r.moves = out; r.stats = pathStats(out);
    if (tot > 0) r.notes = (r.notes || []).concat(ax_(`Phoi đều theo phôi thật: giảm F ${fmt(slow / tot * 100, 0)} % quãng cắt (ăn dao nhiều), tăng F ${fmt(fast / tot * 100, 0)} % (ăn ít)`, `Constant chip from the real stock: slower on ${fmt(slow / tot * 100, 0)} % of the cut (heavy engagement), faster on ${fmt(fast / tot * 100, 0)} % (light)`));
    return r; }
};
{
  const g0 = CAM.gen.bind(CAM), k0 = CAM.key.bind(CAM);
  CAM.key = function (op, setup) { let k = k0(op, setup); if (op.feedOpt3 === 'chip' && setup?.ops?.includes(op) && typeof REST !== 'undefined' && op.airCut !== 'fast') k += '|chip:' + REST.prevKey(setup, op); return k; };
  CAM.gen = function (op, setup = CAMX.setup()) { let r = g0(op, setup); try { r = CHIPF.apply(r, op, setup); } catch (e) { console.warn('CHIPF', e); } try { r = PEDIT.apply(r, op, setup); } catch (e) { console.warn('PEDIT', e); } return r; };
  OPF.push(F_('passes', 'feedOpt3', 'Tiến dao theo lượng ăn thật', 'sel', CHIPF.KINDS, { opts: { off: 'Không', chip: 'Giữ phoi đều (đọc phôi voxel)' } }));
  if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Tiến dao theo lượng ăn thật': 'Feed from real engagement', 'Giữ phoi đều (đọc phôi voxel)': 'Constant chip (reads the voxel stock)' });
}
// ======================= 4. machine model in the simulation =======================
const MACH = {
  par(s) { const M = MACHINES[s.machine] || MACHINES[MDEF.mill], S = CAMX.stock(s), c = { x: (S.x0 + S.x1) / 2, y: (S.y0 + S.y1) / 2, z: (S.z0 + S.z1) / 2 }, fx = s.fixture || {}, r4 = s.ops.find(o => o.on && OPK[o.kind]?.g === '4x'), oc = s.travelC || { x: 0, y: 0 };
    const tableZ = M.axes === 4 || r4 ? c.z - 150 : ['vise', 'vise2'].includes(fx.kind) ? S.z0 + (+fx.grip || 5) - (+fx.jawH || 40) - 12 - 80 : S.z0 - 20;
    return { M, S, c, tableZ, r4, five: M.axes >= 5, env: { x0: c.x + oc.x - M.x / 2, x1: c.x + oc.x + M.x / 2, y0: c.y + oc.y - (M.y || 400) / 2, y1: c.y + oc.y + (M.y || 400) / 2, z0: tableZ + 40, z1: tableZ + 40 + (M.z || 500) } }; },
  boxes(s) { const p = this.par(s), { S, c, tableZ, M } = p, B = [];
    B.push({ n: ax_('bàn máy', 'machine table'), b: [c.x - Math.max(M.x * .6, 400), c.y - Math.max((M.y || 400) * .5, 250), tableZ - 60, c.x + Math.max(M.x * .6, 400), c.y + Math.max((M.y || 400) * .5, 250), tableZ] });
    if (M.axes === 4 || p.r4) { const R = (+p.r4?.cylD || 50) / 2; B.push({ n: ax_('mâm xoay A', 'A rotary'), b: [S.x0 - 190, c.y - 110, c.z - 130, S.x0 - 40, c.y + 110, c.z + 110] }); B.push({ n: ax_('ụ động', 'tailstock'), b: [S.x1 + 30, c.y - 40, c.z - 130, S.x1 + 110, c.y + 40, c.z + 40] }); B.push({ n: ax_('mâm cặp', 'chuck'), b: [S.x0 - 40, c.y - R - 25, c.z - R - 25, S.x0 - 5, c.y + R + 25, c.z + R + 25] }); }
    if (p.five) { const Rt = Math.max(S.x1 - S.x0, S.y1 - S.y0) * .75 + 40; B.push({ n: ax_('mâm C', 'C table'), b: [c.x - Rt, c.y - Rt, S.z0 - 60, c.x + Rt, c.y + Rt, S.z0 - 25] }); B.push({ n: ax_('giá trunnion', 'trunnion cradle'), b: [c.x - Rt - 70, c.y - Rt, S.z0 - 160, c.x - Rt - 20, c.y + Rt, S.z0 + 40] }); B.push({ n: ax_('giá trunnion', 'trunnion cradle'), b: [c.x + Rt + 20, c.y - Rt, S.z0 - 160, c.x + Rt + 70, c.y + Rt, S.z0 + 40] }); }
    return { p, B }; },
  // spindle head / holder vs machine parts and the stock box; travel envelope
  check(sim, m) {
    const s = sim.setup; if (!sim.mach) sim.mach = this.boxes(s); const { p, B } = sim.mach, T = sim.T; if (!T) return null; const a = m.ax || { x: 0, y: 0, z: 1 }, st = Math.max(+T.stick || T.d * 3, 10), Rh = 70, Rk = ((+T.sd || T.d) * 1.6 + 16) / 2;
    const e = p.env; if (m.x < e.x0 || m.x > e.x1 || m.y < e.y0 || m.y > e.y1 || m.z > e.z1) return ax_(`vượt hành trình máy (${m.x < e.x0 || m.x > e.x1 ? 'X' : m.y < e.y0 || m.y > e.y1 ? 'Y' : 'Z'})`, `machine over-travel (${m.x < e.x0 || m.x > e.x1 ? 'X' : m.y < e.y0 || m.y > e.y1 ? 'Y' : 'Z'})`);
    for (let t = 0; t <= st + 320; t += t < st ? 4 : 10) { const x = m.x + a.x * t, y = m.y + a.y * t, z = m.z + a.z * t, r = t < st ? (+T.d || 1) / 2 : t < st + 60 ? Rk : Rh;
      for (const o of B) { const b = o.b; if (x > b[0] - r && x < b[3] + r && y > b[1] - r && y < b[4] + r && z > b[2] && z < b[5] + (t < st ? 0 : r * .2)) return t < st ? ax_(`dao đụng ${o.n}`, `tool hits the ${o.n}`) : t < st + 60 ? ax_(`đầu kẹp đụng ${o.n}`, `holder hits the ${o.n}`) : ax_(`đầu trục chính đụng ${o.n}`, `spindle head hits the ${o.n}`); }
      if (t >= st + 60) { const S = p.S; if (x > S.x0 - r && x < S.x1 + r && y > S.y0 - r && y < S.y1 + r && z < S.z1 && z > S.z0) return ax_('đầu trục chính đụng phôi', 'spindle head hits the stock'); } }
    if (m.z < e.z0) return ax_('vượt hành trình Z (xuống)', 'Z over-travel (down)'); return null; },
  build(sim) { if (typeof THREE === 'undefined') return null; const T = THREE, g = new T.Group(), s = sim.setup, { p, B } = this.boxes(s), mat = c => new T.MeshStandardMaterial({ color: c, metalness: .5, roughness: .5, transparent: true, opacity: .55 });
    B.forEach((o, i) => { const b = o.b, m = new T.Mesh(new T.BoxGeometry(b[3] - b[0], b[4] - b[1], b[5] - b[2]), mat(i === 0 ? 0x5a6573 : 0x7d8a99)); m.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); g.add(m); });
    const e = p.env, env = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(e.x1 - e.x0, e.y1 - e.y0, e.z1 - e.z0)), new T.LineDashedMaterial({ color: 0xffb347, dashSize: 8, gapSize: 6, transparent: true, opacity: .5 })); env.position.set((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, (e.z0 + e.z1) / 2); env.computeLineDistances(); g.add(env);
    g.userData.mach = true; return g; },
  head(T) { if (typeof THREE === 'undefined' || !T) return null; const TH = THREE, g = new TH.Group(), st = Math.max(+T.stick || T.d * 3, 10), body = new TH.Mesh(new TH.CylinderGeometry(70, 70, 260, 36), new TH.MeshStandardMaterial({ color: 0x3a4049, metalness: .6, roughness: .4, transparent: true, opacity: .45 }));
    body.rotation.x = Math.PI / 2; body.position.z = st + 60 + 130; g.add(body); const nose = new TH.Mesh(new TH.CylinderGeometry(48, 60, 30, 36), new TH.MeshStandardMaterial({ color: 0x2b3038, metalness: .7, roughness: .3, transparent: true, opacity: .6 })); nose.rotation.x = Math.PI / 2; nose.position.z = st + 60 + 15; g.add(nose); g.userData.head = true; return g; }
};
{
  // show the machine (toggle) and check head / table / rotary collisions and travel during the simulation
  const st0 = CAMV.setTool.bind(CAMV);
  CAMV.setTool = function (T) { const s = this.sim, was = s?.curT; st0(T); if (!s || !s.toolObj || was === s.curT || !this._mach) return; const h = MACH.head(T); if (h) s.toolObj.add(h); };
  const ss0 = CAMV.stampSeg.bind(CAMV);
  CAMV.stampSeg = function (sim, a, b) { ss0(sim, a, b); if (!this._mach || sim.turn || !sim.playing) return; sim._mk = (sim._mk || 0) + 1; if (sim._mk % 3) return; const tgt = sim.list[Math.min(sim.i, sim.list.length - 1)], msg = MACH.check(sim, { ...b, ax: b.ax || tgt?.ax });
    if (msg && sim.mcollAt !== sim.i) { sim.mcollAt = sim.i; if (typeof CFG === 'undefined' || CFG.stopColl !== false) { sim.playing = false; UI.simBar(true); toast('⛔ ' + ax_('Máy: ', 'Machine: ') + msg, 'err', 6000); } } };
  const sb0 = UI.simBar.bind(UI);
  UI.simBar = function (on) { sb0(on); const el = $('#simbar'); if (!on || !el || el.style.display === 'none' || !CAMV.sim) return; const row = el.querySelectorAll('.simrow')[1]; if (!row || row.querySelector('#simMach')) return;
    row.insertAdjacentHTML('beforeend', `<button class="ib ${CAMV._mach ? 'on' : ''}" id="simMach" title="${ax_('Mô hình máy: bàn, trục chính, mâm xoay, hành trình', 'Machine model: table, spindle, rotary, travel')}">${icon('machine')}</button><button class="ib ${CAMV._meas ? 'on' : ''}" id="simMeas" title="${ax_('Đo trên phôi mô phỏng', 'Measure the simulated stock')}">📏</button>`);
    $('#simMach').onclick = () => { CAMV._mach = !CAMV._mach; const s = CAMV.sim; if (s) { if (s.machObj) { s.stockObj?.remove(s.machObj); s.machObj = null; } if (CAMV._mach) { s.machObj = MACH.build(s); if (s.machObj) s.stockObj.add(s.machObj); const h = MACH.head(s.T); if (h && s.toolObj) s.toolObj.add(h); } else s.toolObj?.children.filter(c => c.userData.head).forEach(c => s.toolObj.remove(c)); s.mach = null; M3.dirty = true; } toast(CAMV._mach ? ax_('Mô hình máy: bật — dừng khi đầu trục chính, bàn, mâm xoay va chạm hoặc vượt hành trình', 'Machine model on — stops on head / table / rotary collisions and over-travel') : ax_('Mô hình máy: tắt', 'Machine model off'), 'info', 3500); this.simBar(true); };
    $('#simMeas').onclick = () => { if (!CAMV._meas) { CAMV._meas = true; MEAS.mode = 'dist'; } else if (MEAS.mode === 'dist') MEAS.mode = 'hole'; else CAMV._meas = false; MEAS.reset(); if (CAMV._meas && CAMV.sim) CAMV.sim.playing = false;
      toast(!CAMV._meas ? ax_('Tắt đo', 'Measure off') : MEAS.mode === 'hole' ? ax_('Đo Ø lỗ: chạm 3 điểm trên thành lỗ (bấm 📏 lần nữa để tắt)', 'Hole Ø: tap 3 points on the wall (tap 📏 again to stop)') : ax_('Đo khoảng cách: chạm 2 điểm trên phôi (bấm 📏 lần nữa để đo Ø lỗ)', 'Distance: tap 2 points on the stock (tap 📏 again for hole Ø)'), 'info', 5000); this.simBar(true); }; };
}
// ======================= 5. measure on the simulated stock =======================
const MEAS = {
  pts: [], mode: 'dist', marks: null,
  reset() { this.pts = []; if (this.marks && CAMV.sim?.stockObj) CAMV.sim.stockObj.remove(this.marks); this.marks = null; M3.dirty = true; },
  bind() { const el = M3.renderer?.domElement; if (!el || el._meas) return; el._meas = true; let down = null;
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; } down = null; if (!CAMV._meas || !CAMV.sim || UI.ws !== 'cam') return;
      const r = el.getBoundingClientRect(), n = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), ray = new THREE.Raycaster(); ray.setFromCamera(n, M3.cam);
      const obj = CAMV.sim.voxMesh || CAMV.sim.stockObj; const hit = ray.intersectObject(obj, true).find(h => !h.object.userData?.mach && !h.object.parent?.userData?.mach); if (!hit) return toast(ax_('Chạm vào phôi', 'Tap on the stock'), 'info');
      this.add(hit.point); }); },
  mark(p, col = 0x19d3b0) { const T = THREE; if (!this.marks) { this.marks = new T.Group(); CAMV.sim.stockObj.add(this.marks); } const s = new T.Mesh(new T.SphereGeometry(Math.max(.25, CAMV.sim.vox?.h || .4), 12, 8), new T.MeshBasicMaterial({ color: col, depthTest: false })); s.position.copy(p); s.renderOrder = 9; this.marks.add(s); M3.dirty = true; },
  line(a, b) { const T = THREE, l = new T.Line(new T.BufferGeometry().setFromPoints([a, b]), new T.LineBasicMaterial({ color: 0xffd166, depthTest: false })); l.renderOrder = 9; this.marks.add(l); },
  add(p) { const u = UK(), un = u > 1 ? 'in' : 'mm', F = v => fmt(v / u, u > 1 ? 4 : 3), O = CAMX.origin(CAMV.sim.setup);
    if (this.pts.length >= (this.mode === 'hole' ? 3 : 2)) this.reset(); this.pts.push(p.clone()); this.mark(p);
    if (this.mode === 'dist' && this.pts.length === 1) toast(`P1 X${F(p.x - O.x)} Y${F(p.y - O.y)} Z${F(p.z - O.z)} ${un}`, 'info', 4000);
    if (this.mode === 'dist' && this.pts.length === 2) { const [a, b] = this.pts; this.line(a, b); toast(ax_(`Khoảng cách ${F(a.distanceTo(b))} ${un} · ΔX ${F(b.x - a.x)} · ΔY ${F(b.y - a.y)} · ΔZ ${F(b.z - a.z)}`, `Distance ${F(a.distanceTo(b))} ${un} · ΔX ${F(b.x - a.x)} · ΔY ${F(b.y - a.y)} · ΔZ ${F(b.z - a.z)}`), 'ok', 8000); }
    if (this.mode === 'hole' && this.pts.length === 3) { const c = this.circle(this.pts); if (!c) return toast(ax_('3 điểm thẳng hàng — chạm lại', 'Points are collinear — try again'), 'err');
      let ref = null; try { P.ents.filter(e => e.type === 'circle').forEach(e => { const d = Math.hypot(e.c.x - c.x, e.c.y - c.y); if (!ref || d < ref.d) ref = { d, D: e.r * 2 }; }); } catch (e) { }
      const cmp = ref && ref.d < c.r ? ax_(` · bản vẽ Ø${F(ref.D)} → lệch ${(c.r * 2 - ref.D >= 0 ? '+' : '')}${F(c.r * 2 - ref.D)}`, ` · drawing Ø${F(ref.D)} → off by ${(c.r * 2 - ref.D >= 0 ? '+' : '')}${F(c.r * 2 - ref.D)}`) : '';
      toast(ax_(`Lỗ Ø${F(c.r * 2)} ${un} · tâm X${F(c.x - O.x)} Y${F(c.y - O.y)}${cmp} (± ${F(CAMV.sim.vox?.h || .5)})`, `Hole Ø${F(c.r * 2)} ${un} · centre X${F(c.x - O.x)} Y${F(c.y - O.y)}${cmp} (± ${F(CAMV.sim.vox?.h || .5)})`), 'ok', 9000); } },
  circle([a, b, c]) { const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)); if (Math.abs(d) < 1e-9) return null; const A = a.x * a.x + a.y * a.y, B = b.x * b.x + b.y * b.y, C = c.x * c.x + c.y * c.y, x = (A * (b.y - c.y) + B * (c.y - a.y) + C * (a.y - b.y)) / d, y = (A * (c.x - b.x) + B * (a.x - c.x) + C * (b.x - a.x)) / d; return { x, y, r: Math.hypot(a.x - x, a.y - y) }; }
};
{
  const ss = CAMV.simStart.bind(CAMV); CAMV.simStart = function (...a) { const r = ss(...a); try { MEAS.bind(); MEAS.pts = []; MEAS.marks = null; if (this._mach && this.sim) { this.sim.machObj = MACH.build(this.sim); if (this.sim.machObj) this.sim.stockObj.add(this.sim.machObj); const h = MACH.head(this.sim.T); if (h && this.sim.toolObj) this.sim.toolObj.add(h); this.build(); } } catch (e) { console.warn(e); } return r; };
}
// toolbar entries
{ const g0 = UI.groups.bind(UI); UI.groups = function () { const G = g0(); if (this.ws === 'cam') { const pg = G.find(g => g.id === 'pg'); if (pg && !pg.items.some(i => i.id === 'pedit')) pg.items.splice(1, 0, { id: 'pedit', n: ax_('Sửa đường chạy', 'Edit toolpath'), ic: 'edit', act: () => PEDIT.open() }); } return G; }; }
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Sửa đường chạy': 'Edit toolpath' });
