// EasyCAM — wire EDM 3D simulation: plate with thickness, kerf on the top face, wire between upper / lower guides (taper),
// slugs and parts dropping out, orbit by dragging. Plain canvas (no WebGL) so it runs on any phone.
'use strict';
const EDM3D = {
  view: { yaw: -35, pitch: 38, zoom: 1 },
  proj(c, k, cx, cy) { const yw = this.view.yaw * DEG, e = this.view.pitch * DEG, cy_ = Math.cos(yw), sy = Math.sin(yw), se = Math.sin(e), ce = Math.cos(e);
    return p => { const x = p.x - c.x, y = p.y - c.y, z = p.z - c.z, X = x * cy_ - y * sy, Y0 = x * sy + y * cy_, Y = Y0 * se + z * ce, D = Y0 * ce - z * se; return { x: cx + X * k, y: cy - Y * k, d: D }; }; },
  draw(cv, R) {
    const E = EDM, s = E.s, H = Math.max(.5, +s.H || 10), w = cv.clientWidth || 320, hgt = Math.round(Math.min(innerHeight * .55, 520));
    if (cv.width !== Math.round(w * devicePixelRatio) || cv.height !== Math.round(hgt * devicePixelRatio)) { cv.width = Math.round(w * devicePixelRatio); cv.height = Math.round(hgt * devicePixelRatio); cv.style.height = hgt + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; R.ops.forEach(op => op.base.concat([op.hole]).forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }));
    const bb = Math.max(6, (x1 - x0) * .08); x0 -= bb; y0 -= bb; x1 += bb; y1 += bb;
    const ctr = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: H / 2 }, diag = Math.hypot(x1 - x0, y1 - y0, H * 3), k = Math.min(w, hgt) / diag * 1.05 * this.view.zoom, P_ = this.proj(ctr, k, w / 2, hgt / 2 + 6);
    const g = c.createLinearGradient(0, 0, 0, hgt); g.addColorStop(0, '#16324a'); g.addColorStop(1, '#0a141e'); c.fillStyle = g; c.fillRect(0, 0, w, hgt);
    const T = E.t, done = R.mv.filter(m => m.t0 + m.dur <= T), outAt = ci => { const m = R.mv.find(m => m.ci === ci && ((m.t === 'pause' && m.why === 'slug') || m.tab) && m.t0 + m.dur <= T); return m ? m.t0 + m.dur : null; };
    const poly = (pts, z) => pts.map(p => P_({ x: p.x, y: p.y, z })), path = (q, close = true) => { q.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); if (close) c.closePath(); };
    const wallsOf = (pts, za, zb, outward, fill, stroke) => { // vertical quads with back-face culling; outward: normal sign for CCW-left convention
      const A = polyArea(pts) > 0 ? 1 : -1, faces = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], t = V.norm(V.sub(b, a)), n = V.mul({ x: t.y, y: -t.x }, A * outward), m = V.lerp(a, b, .5), q0 = P_({ x: m.x, y: m.y, z: za }), q1 = P_({ x: m.x + n.x, y: m.y + n.y, z: za });
        if (q1.d - q0.d > 1e-9) continue; const qa = P_({ ...a, z: za }), qb = P_({ ...b, z: za }), qc = P_({ ...b, z: zb }), qd = P_({ ...a, z: zb }), sh = .55 + .45 * Math.abs(n.x * .6 + n.y * .8); faces.push({ d: (qa.d + qb.d) / 2, q: [qa, qb, qc, qd], sh }); }
      faces.sort((u, v) => v.d - u.d).forEach(f => { c.beginPath(); path(f.q); c.fillStyle = fill(f.sh); c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = .6; c.stroke(); } }); };
    const shade = (r, gg, b) => sh => `rgb(${Math.round(r * sh)},${Math.round(gg * sh)},${Math.round(b * sh)})`;
    // pieces that dropped out (drawn first, they are below / behind the plate)
    const pieces = []; R.ops.forEach((op, ci) => { const ta = outAt(ci); if (ta == null) return; const dz = Math.min(H * 6, (T - ta) * 60 + H * .02); pieces.push({ op, dz, punch: op.c.kind === 'punch' }); });
    pieces.forEach(pc => { if (pc.dz >= H * 6) return; const zt = H - pc.dz, zb = -pc.dz, a = Math.max(0, 1 - pc.dz / (H * 6)); c.globalAlpha = a; wallsOf(pc.op.base, zt, zb, 1, pc.punch ? shade(200, 210, 222) : shade(150, 160, 172), '#00000033'); c.beginPath(); path(poly(pc.op.base, zt)); if (pc.punch) R.ops.forEach((o2, cj) => { if (o2.c.kind === 'die' && outAt(cj) != null) path(poly(o2.base, zt)); }); c.fillStyle = pc.punch ? '#c9d4df' : '#9aa7b4'; c.fill('evenodd'); c.globalAlpha = 1; });
    // lower guide + wire below the plate
    let head = null, cur = null, dir = { x: 1, y: 0 }; for (const m of R.mv) { if (m.t0 > T) break; cur = m; if (!m.pts?.length) continue; const f = m.dur ? Math.min(1, (T - m.t0) / m.dur) : 1;
      if (m.pts.length < 2) { head = m.pts[0]; continue; } const Lm = (m.len || 0) * f; let acc = 0, p = m.pts[0]; for (let i = 1; i < m.pts.length; i++) { const d = V.dist(m.pts[i - 1], m.pts[i]); if (acc + d >= Lm) { p = V.lerp(m.pts[i - 1], m.pts[i], d ? (Lm - acc) / d : 0); if (d > 1e-9) dir = V.norm(V.sub(m.pts[i], m.pts[i - 1])); break; } acc += d; p = m.pts[i]; if (d > 1e-9) dir = V.norm(V.sub(m.pts[i], m.pts[i - 1])); } head = p; }
    const gap = Math.max(6, H * .5), tp = Math.tan((+s.taper || 0) * DEG), nl = { x: -dir.y, y: dir.x }, low = head ? V.add(head, V.mul(nl, tp * (H + gap) * (s.tdir === 'r' ? -1 : 1))) : null, up = head ? V.sub(head, V.mul(nl, tp * gap * (s.tdir === 'r' ? -1 : 1))) : null;
    const box = (p, z, sz, col) => { const q = poly([{ x: p.x - sz, y: p.y - sz }, { x: p.x + sz, y: p.y - sz }, { x: p.x + sz, y: p.y + sz }, { x: p.x - sz, y: p.y + sz }], z); c.beginPath(); path(q); c.fillStyle = col; c.fill(); };
    const wireCol = '#ffd166';
    if (head) { box(low, -gap, 3, '#8f9aa6'); const a = P_({ ...low, z: -gap }), b = P_({ ...V.lerp(low, head, gap / (H + gap)), z: 0 }); c.strokeStyle = wireCol; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
    // plate: side walls, walls of opened holes, top face with holes
    const rect = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    const holes = R.ops.filter((op, ci) => outAt(ci) != null); holes.forEach(op => wallsOf(op.base, H, 0, -1, shade(176, 186, 198), '#00000033'));
    wallsOf(rect, H, 0, 1, shade(120, 132, 146), '#00000044');
    c.beginPath(); path(poly(rect, H)); holes.forEach(op => path(poly(op.base, H))); const tg = c.createLinearGradient(0, 0, w, hgt); tg.addColorStop(0, '#9aa7b4'); tg.addColorStop(1, '#7c8996'); c.fillStyle = tg; c.fill('evenodd'); c.strokeStyle = '#d6dee6'; c.lineWidth = .8; c.stroke();
    // contours (thin), taper preview on the bottom is hidden; kerf so far on the top face
    c.strokeStyle = '#d0d9e255'; c.lineWidth = .8; R.ops.forEach(op => { c.beginPath(); path(poly(op.base, H)); c.stroke(); });
    R.ops.forEach(op => { const q = P_({ ...op.hole, z: H }); c.fillStyle = '#0b1118'; c.strokeStyle = '#ffd166'; c.lineWidth = 1; c.beginPath(); c.ellipse(q.x, q.y, Math.max(2, s.hole / 2 * k), Math.max(1.2, s.hole / 2 * k * Math.sin(this.view.pitch * DEG)), 0, 0, TAU); c.fill(); c.stroke(); });
    for (const m of R.mv) { if (m.t0 > T) break; if (!m.pts || m.pts.length < 2 || m.t === 'rapid') continue; const f = m.dur ? Math.min(1, (T - m.t0) / m.dur) : 1; let pts = m.pts;
      if (f < 1) { const Lm = m.len * f; let acc = 0; const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const d = V.dist(pts[i - 1], pts[i]); if (acc + d >= Lm) { o.push(V.lerp(pts[i - 1], pts[i], d ? (Lm - acc) / d : 0)); break; } acc += d; o.push(pts[i]); } pts = o; }
      const p = R.tech.passes[m.pass ?? 0]; c.setLineDash(m.t === 'dry' ? [3, 3] : []); c.strokeStyle = m.t === 'lead' ? '#19d3b0' : m.t === 'dry' ? '#8fd3ff' : m.tab ? '#ff5a3c' : p.col; c.lineWidth = m.t === 'cut' ? Math.max(1.4, R.tech.kerf * k) : 1.1; c.beginPath(); path(poly(pts, H + .01), false); c.stroke(); c.setLineDash([]); }
    // wire above the plate, upper guide, spark
    if (head) { const a = P_({ ...head, z: H }), b = P_({ ...up, z: H + gap }); c.strokeStyle = wireCol; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); box(up, H + gap, 3, '#c9d3dc');
      const cutting = cur && (cur.t === 'cut' || cur.t === 'lead') && T < cur.t0 + cur.dur, r = cutting ? 14 : 7, gg = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, r); gg.addColorStop(0, '#ffffff'); gg.addColorStop(.3, cutting ? '#9fe8ff' : '#ffd166'); gg.addColorStop(1, 'rgba(80,200,255,0)'); c.fillStyle = gg; c.beginPath(); c.arc(a.x, a.y, r, 0, TAU); c.fill();
      if (cutting) { c.strokeStyle = '#e8fbff'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { const an = Math.random() * TAU, l = 3 + Math.random() * 7; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + Math.cos(an) * l, a.y + Math.sin(an) * l); c.stroke(); } } }
    // axis triad + hint
    const o = { x: 26, y: hgt - 22 }, ax = (v, col, lb) => { const q0 = P_(ctr), q1 = P_({ x: ctr.x + v[0], y: ctr.y + v[1], z: ctr.z + v[2] }), dx = (q1.x - q0.x) / (10 * k), dy = (q1.y - q0.y) / (10 * k); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + dx * 16, o.y + dy * 16); c.stroke(); c.fillStyle = col; c.font = '700 9px sans-serif'; c.fillText(lb, o.x + dx * 21 - 3, o.y + dy * 21 + 3); };
    ax([10, 0, 0], '#ff5a6a', 'X'); ax([0, 10, 0], '#4fdc84', 'Y'); ax([0, 0, 10], '#4fa3ff', 'Z');
    c.fillStyle = '#cfd8e2aa'; c.font = '10px sans-serif'; c.textAlign = 'right'; c.fillText(EDM_TX(`Kéo để xoay · dày ${fmt(H, 1)} mm${+s.taper ? ` · côn ${fmt(+s.taper, 2)}°` : ''}`, `Drag to orbit · ${fmt(H, 1)} mm thick${+s.taper ? ` · taper ${fmt(+s.taper, 2)}°` : ''}`), w - 8, hgt - 8); c.textAlign = 'left';
  },
  bind(cv) { if (cv._e3) return; cv._e3 = true; let pd = null, pinch = null; const pts = new Map();
    cv.addEventListener('pointerdown', e => { if (!EDM.v3) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); pd = { x: e.clientX, y: e.clientY, yaw: this.view.yaw, pitch: this.view.pitch }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.view.zoom }; } });
    cv.addEventListener('pointermove', e => { if (!EDM.v3 || !pd) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; this.view.zoom = clamp(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, .4, 6); }
      else { this.view.yaw = pd.yaw + (e.clientX - pd.x) * .5; this.view.pitch = clamp(pd.pitch + (e.clientY - pd.y) * .4, 8, 89); } if (EDM.R) EDM.draw(cv, EDM.R); e.preventDefault(); });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) pd = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { if (!EDM.v3) return; e.preventDefault(); this.view.zoom = clamp(this.view.zoom * (e.deltaY < 0 ? 1.12 : .89), .4, 6); if (EDM.R) EDM.draw(cv, EDM.R); }, { passive: false });
    cv.addEventListener('dblclick', () => { if (!EDM.v3) return; this.view = { yaw: -35, pitch: 38, zoom: 1 }; if (EDM.R) EDM.draw(cv, EDM.R); }); }
};
{
  const d0 = EDM.draw.bind(EDM);
  EDM.draw = function (cv, R) { return this.v3 ? EDM3D.draw(cv, R) : d0(cv, R); };
  const r0 = EDM.render.bind(EDM);
  EDM.render = function (el) { r0(el); const cv = $('#eCv', el); if (!cv) return; const h3 = cv.closest('section')?.querySelector('h3'); if (h3 && !h3.querySelector('.e3seg')) {
      h3.insertAdjacentHTML('beforeend', `<span class="seg e3seg" style="margin-left:auto;display:inline-flex"><button class="${this.v3 ? '' : 'on'}" data-e3="0">2D</button><button class="${this.v3 ? 'on' : ''}" data-e3="1">3D</button></span>`); h3.style.display = 'flex'; h3.style.alignItems = 'center'; h3.style.gap = '8px';
      h3.querySelectorAll('[data-e3]').forEach(b => b.onclick = () => { this.v3 = b.dataset.e3 === '1'; try { localStorage.setItem('easycam.edm3', this.v3 ? '1' : '0'); } catch (e) { } h3.querySelectorAll('[data-e3]').forEach(x => x.classList.toggle('on', x === b)); cv.style.touchAction = this.v3 ? 'none' : ''; if (this.R) this.draw(cv, this.R); }); }
    EDM3D.bind(cv); if (this.R) this.draw(cv, this.R); };
  try { EDM.v3 = localStorage.getItem('easycam.edm3') === '1'; } catch (e) { }
  Object.assign(I18N, { 'Kéo để xoay': 'Drag to orbit' });
}
