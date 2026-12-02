// EasyCAM — 4th & 5th axis: indexed (3+2 / A-index) orientation for every milling strategy,
// plus simultaneous strategies: rotary wrap, rotary rough/finish (4 axis), swarf, 5-axis edge deburr, 5-axis tilted 3D finish.
// Moves keep display coordinates (part frame) in x/y/z; posted coordinates go in m.q {X,Y,Z,A,B,C}; tool axis in m.ax.
'use strict';
// ---------- machines ----------
Object.assign(MACHINES, {
  vf2a: { n: 'Haas VF-2 + HRT210 (4 trục A)', kind: 'mill', axes: 4, rot: 'A', x: 762, y: 406, z: 508, rpm: 8100, feed: 25400, atc: true, post: 'haas', taper: 'CT40', load: 1361, kw: 22.4, aDia: 210, note: '4 trục: mâm xoay HRT210 trục A (quanh X) · Ø mâm 210 mm · kẹp phanh M10/M11.' },
  umc750: { n: 'Haas UMC-750 (5 trục B/C)', kind: 'mill', axes: 5, x: 762, y: 508, z: 508, rpm: 8100, feed: 25400, atc: true, post: 'haas', taper: 'CT40', load: 300, b: [-35, 120], c: 360, kw: 22.4, tcpm: 'G234', note: '5 trục trunnion: B −35°/+120°, C 360° · TCPC G234 · DWO G254.' }
});
// ---------- strategies ----------
Object.assign(OPK, {
  wrap4: { n: 'Rotary wrap (4X)', vi: 'Quấn trục A (4 trục)', ic: 'op_wrap4', g: '4x', tools: ['flat', 'ball', 'bull', 'chamfer'] },
  rough4: { n: 'Rotary rough (4X)', vi: 'Phá thô xoay A (4 trục)', ic: 'op_rough4', g: '4x', tools: ['flat', 'bull'] },
  finish4: { n: 'Rotary finish (4X)', vi: 'Tinh xoay A (4 trục)', ic: 'op_finish4', g: '4x', tools: ['ball', 'bull', 'flat'] },
  swarf5: { n: 'Swarf (5X)', vi: 'Swarf vách nghiêng (5 trục)', ic: 'op_swarf5', g: '5x', tools: ['flat', 'bull'] },
  deburr5: { n: '5-axis deburr', vi: 'Vát mép / khử bavia 5 trục', ic: 'op_deburr5', g: '5x', tools: ['ball', 'flat', 'bull'] },
  tilt5: { n: '5-axis tilt finish', vi: 'Tinh 3D nghiêng dao (5 trục)', ic: 'op_tilt5', g: '5x', tools: ['ball', 'bull'] }
});
Object.assign(ICONS, {
  op_wrap4: '<ellipse cx="12" cy="12" rx="9" ry="5"/><path d="M3 12v0M6 9.5c2 3 4 3 6 0s4-3 6 0"/><path class="d" d="M12 3v18"/>',
  op_rough4: '<rect x="3" y="7" width="18" height="10" rx="5"/><path class="d" d="M7 7v10M11 7v10M15 7v10"/>',
  op_finish4: '<rect x="3" y="7" width="18" height="10" rx="5"/><path class="d" d="M5 9l3 6M9 9l3 6M13 9l3 6M17 9l2 4"/>',
  op_swarf5: '<path d="M4 20h16M7 20l3-14h4l3 14"/><path class="d" d="M15 4l4 13"/><circle cx="17" cy="3.5" r="1.5"/>',
  op_deburr5: '<path d="M4 20V9l5-5h11v16z"/><path class="d" d="M4 9l5-5"/><path d="M13 2l-5 7"/>',
  op_tilt5: '<path d="M3 18c4-6 8-8 18-8"/><path class="d" d="M9 4l4 9"/><circle cx="13.5" cy="14" r="2"/>'
});
const MAXP = {
  DEG: Math.PI / 180,
  ang(v, plain) { let s = (+v).toFixed(3).replace(/\.?0+$/, ''); if (s === '-0') s = '0'; return plain || s.includes('.') ? s : s + '.'; },
  axes(setup) { return (MACHINES[setup?.machine] || {}).axes || 3; },
  showTab(op, s) { return s.kind !== 'turn' && (this.axes(s) >= 4 || ['4x', '5x'].includes(OPK[op.kind]?.g)); },
  // posted coordinates of a move
  q(m, O) { if (m.q) return m.q; return { X: m.x - O.x, Y: m.y - O.y, Z: m.z - O.z }; },
  f(r, m) { if (r.mx?.inv && m.fi) return (Math.min(99999, m.fi)).toFixed(3).replace(/\.?0+$/, ''); return m.f; },
  g43(r, post, z, T) {
    if (r.mx?.tcpm) { if (post === 'haas') return `G234 H${T.num} Z${z}`; return `G43.4 H${T.num} Z${z}`; }
    return `G43 Z${z} H${T.num}`;
  },
  start(r, post) { const o = []; if (!r.mx) return o;
    if (r.mx.tcpm && post === 'siemens') o.push('TRAORI');
    if (r.mx.tcpm && post === 'heidenhain') o.push('FUNCTION TCPM F TCP AXIS POS PATHCTRL AXIS');
    if (r.mx.inv && ['fanuc', 'haas', 'mach3', 'linuxcnc'].includes(post)) o.push('G93');
    return o; },
  end(r, post) { const o = []; if (!r.mx) return o;
    if (r.mx.inv && ['fanuc', 'haas', 'mach3', 'linuxcnc'].includes(post)) o.push('G94');
    if (r.mx.tcpm) o.push(post === 'siemens' ? 'TRAFOOF' : post === 'heidenhain' ? 'FUNCTION RESET TCPM' : 'G49');
    return o; },
  // ---------- frames ----------
  center(setup) { const S = CAMX.stock(setup); return { x: (S.x0 + S.x1) / 2, y: (S.y0 + S.y1) / 2, z: (S.z0 + S.z1) / 2, S }; },
  rot(o) { // rotation matrix (rows) mapping local (machined as top) to part frame
    const c = Math.cos, s = Math.sin, D = this.DEG;
    const Rx = a => [[1, 0, 0], [0, c(a), -s(a)], [0, s(a), c(a)]], Ry = a => [[c(a), 0, s(a)], [0, 1, 0], [-s(a), 0, c(a)]], Rz = a => [[c(a), -s(a), 0], [s(a), c(a), 0], [0, 0, 1]];
    const mul = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    switch (o.orient) {
      case 'a': return Rx(-(+o.idxA || 0) * D);
      case 'front': return Rx(90 * D); case 'back': return Rx(-90 * D); case 'right': return Ry(90 * D); case 'left': return Ry(-90 * D);
      case 'bc': return mul(Rz((+o.oC || 0) * D), Ry((+o.oB || 0) * D));
      default: return null;
    }
  },
  bc(o) { // B/C (deg) for a 3+2 face on a B/C trunnion
    return { front: [90, 0], back: [90, 180], right: [90, 90], left: [90, 270], bc: [+o.oB || 0, +o.oC || 0] }[o.orient] || [0, 0]; },
  ap(R, v) { return { x: R[0][0] * v.x + R[0][1] * v.y + R[0][2] * v.z, y: R[1][0] * v.x + R[1][1] * v.y + R[1][2] * v.z, z: R[2][0] * v.x + R[2][1] * v.y + R[2][2] * v.z }; },
  // B/C angles from a tool-axis vector (table-table B/C with TCPM), C unwound to stay continuous
  axisBC(a, prevC) { const B = Math.acos(clamp(a.z, -1, 1)) / this.DEG; let C = Math.hypot(a.x, a.y) < 1e-6 ? (prevC ?? 0) : Math.atan2(a.y, a.x) / this.DEG; if (prevC != null) { while (C - prevC > 180) C -= 360; while (C - prevC < -180) C += 360; } return { B, C }; }
};
// ---------- orientation fields for every milling strategy ----------
{
  const MILL = Object.keys(OPK).filter(k => !['turn', 'probe', '4x', '5x'].includes(OPK[k].g) && k !== 'ncfile');
  OPF.push(F_('axes', 'orient', 'Hướng gia công (3+2 / chia độ)', 'sel', MILL, { opts: { none: 'Mặt trên (3 trục)', a: 'Chia độ trục A (4 trục)', front: 'Mặt trước (5 trục)', right: 'Mặt phải (5 trục)', back: 'Mặt sau (5 trục)', left: 'Mặt trái (5 trục)', bc: 'Tuỳ chỉnh B/C (5 trục)' } }),
    F_('axes', 'idxA', 'Góc A (°)', 'num', MILL), F_('axes', 'oB', 'Góc B (°)', 'num', MILL), F_('axes', 'oC', 'Góc C (°)', 'num', MILL));
  const K4 = ['wrap4', 'rough4', 'finish4'], K5 = ['swarf5', 'deburr5', 'tilt5'];
  OPF.push(F_('geo', 'cylD', 'Ø phôi tròn trục A (mm)', 'num', K4), F_('geo', 'ax0', 'X bắt đầu (mm)', 'num', ['rough4', 'finish4']), F_('geo', 'ax1', 'X kết thúc (mm)', 'num', ['rough4', 'finish4']),
    F_('geo', 'tgtD', 'Ø cần đạt (mm)', 'num', ['rough4', 'finish4']), F_('geo', 'useProf', 'Theo biên dạng tiện (Tiện › biên dạng)', 'bool', ['rough4', 'finish4']),
    F_('passes', 'wdepth', 'Sâu quấn (mm)', 'num', ['wrap4']), F_('passes', 'pitch', 'Bước xoắn / vòng (mm)', 'num', ['rough4', 'finish4']),
    F_('passes', 'draft', 'Góc nghiêng vách (°)', 'num', ['swarf5']), F_('passes', 'cw', 'Bề rộng vát (mm)', 'num', ['deburr5']),
    F_('passes', 'lead5', 'Góc lead (°)', 'num', ['tilt5']), F_('passes', 'tilt5a', 'Góc tilt (°)', 'num', ['tilt5']));
  ['cylD', 'ax0', 'ax1', 'tgtD', 'wdepth', 'pitch', 'cw'].forEach(k => OPF_LEN.add(k));
  // stepdown / stepover / stl / heights / feeds already exist with kinds lists: extend them
  OPF.forEach(f => { if (f.kinds === '*' || !Array.isArray(f.kinds)) return;
    if (['stepdown', 'stl'].includes(f.k) && f.kinds.includes('contour')) f.kinds.push(...K4.filter(k => k !== 'wrap4' || f.k === 'stepdown'), ...K5.filter(k => k !== 'deburr5' && (f.k === 'stl' || k === 'swarf5')));
    if (f.k === 'stepover' && f.kinds.includes('finish3d')) f.kinds.push('tilt5');
    if (['side', 'picks.sel'].includes(f.k) && f.kinds.includes('contour')) f.kinds.push('swarf5', 'deburr5');
  });
}
// ---------- defaults ----------
{
  const _n = window.newOp;
  window.newOp = function (kind, setup, tools) {
    const o = _n(kind, setup, tools), s = setup || CAMX.setup(), T = (tools || P.tools).find(t => t.id === o.tool);
    if (OPK[kind]?.g !== 'turn' && kind !== 'probe') Object.assign(o, { orient: o.orient || 'none', idxA: o.idxA ?? 90, oB: o.oB ?? 90, oC: o.oC ?? 0 });
    let S = null; try { S = CAMX.stock(s); } catch (e) { }
    const D0 = S ? +Math.min(S.y1 - S.y0, S.z1 - S.z0).toFixed(3) : 50;
    const X = {
      wrap4: { cylD: D0, wdepth: 0.5, stepdown: 0.5, picks: { src: 'loops', sel: 'all' } },
      rough4: { cylD: D0, tgtD: +(D0 * .7).toFixed(2), ax0: S ? +S.x0.toFixed(3) : 0, ax1: S ? +S.x1.toFixed(3) : 100, pitch: T ? +(T.d * .5).toFixed(3) : 3, stepdown: T ? +Math.min(T.d * .5, 3).toFixed(3) : 2, stl: 0.3, useProf: false, picks: { src: 'none' } },
      finish4: { cylD: D0, tgtD: +(D0 * .7).toFixed(2), ax0: S ? +S.x0.toFixed(3) : 0, ax1: S ? +S.x1.toFixed(3) : 100, pitch: T ? +(T.d * .15).toFixed(3) : 1, stl: 0, useProf: false, picks: { src: 'none' } },
      swarf5: { draft: 10, stepdown: 50, stl: 0, side: 'auto', picks: { src: 'loops', sel: 'outer' }, bot: { ref: 'mb', off: 0 } },
      deburr5: { cw: 0.5, side: 'auto', picks: { src: 'loops', sel: 'all' } },
      tilt5: { picks: { src: 'model' }, pattern: 'x', stepover: 0.5, stl: 0, lead5: 10, tilt5a: 0 }
    }[kind];
    if (X) Object.assign(o, X);
    return o;
  };
}
// ---------- generators ----------
{
  const D = MAXP.DEG;
  const R_ = msg => { throw new Refuse(msg); };
  const need = (op, n) => { const s = CAM._gs || CAMX.setup(); if (MAXP.axes(s) < n) R_(LANG === 'en' ? `needs a ${n}-axis machine — pick one in the setup (e.g. ${n === 4 ? 'Haas VF-2 + HRT210' : 'Haas UMC-750 / DMU 50'})` : `cần máy ${n} trục — chọn máy trong Thiết lập (vd. ${n === 4 ? 'Haas VF-2 + HRT210' : 'Haas UMC-750 / DMU 50'})`); return s; };
  // rotary frame: axis along X through stock centre (y,z)
  const rotFrame = (op, s) => { const c = MAXP.center(s), R = Math.max(1, (+op.cylD || 50) / 2); return { yc: c.y, zc: c.z, R, O: CAMX.origin(s) }; };
  // push a rotary move: x axial, r radius from axis, A degrees
  const rpush = (B, F, t, x, r, A, f, last) => {
    const ph = A * D, y = F.yc + r * Math.sin(ph), z = F.zc + r * Math.cos(ph), m = { t, x, y, z, f: f || B.op.feed, ma: true, ax: { x: 0, y: Math.sin(ph), z: Math.cos(ph) }, q: { X: x - F.O.x, Y: 0, Z: r, A } };
    if (last && t !== 0) { const dA = (A - last.q.A) * D, dist = Math.hypot(x - last.x, r - last.q.Z, ((r + last.q.Z) / 2) * dA); m.fi = dist > 1e-6 ? (m.f / dist) : 99999; }
    B.m.push(m); B.cur = { x, y, z, q: m.q }; return m;
  };
  // --- 4X wrap: 2D drawing (X along axis, Y = arc length) wrapped on the cylinder
  GEN.wrap4 = function (op, T, H) {
    const s = need(op, 4), F = rotFrame(op, s), B = new PathB(H, op), dep = Math.max(0, +op.wdepth || 0.5), sd = Math.max(0.05, +op.stepdown || dep);
    const { loops, open } = pickedLoops(op, s), paths = loops.map(l => l.pts.concat([l.pts[0]])).concat(open.map(o => o.pts));
    if (!paths.length) R_(LANG === 'en' ? 'no 2D geometry to wrap' : 'chưa có hình 2D để quấn');
    const rClr = F.R + Math.max(2, +op.ret || 5), lv = []; for (let d = Math.min(sd, dep); d < dep - 1e-6; d += sd) lv.push(d); lv.push(dep);
    let last = null, A0 = 0;
    const angOf = y => (y - F.yc) / F.R / D;
    paths.forEach(pts => lv.forEach(d => {
      const r = F.R - d, p0 = pts[0];
      last = rpush(B, F, 0, p0.x, rClr, angOf(p0.y), 0, null); last = rpush(B, F, 2, p0.x, r, angOf(p0.y), op.plunge, last);
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 1)); for (let k = 1; k <= n; k++) { const t = k / n; last = rpush(B, F, 1, a.x + (b.x - a.x) * t, r, angOf(a.y + (b.y - a.y) * t), op.feed, last); } }
      last = rpush(B, F, 0, last.x, rClr, last.q.A, 0, null);
    }));
    B.mx = { rot: 'A', inv: true }; B.notes.push(LANG === 'en' ? `Wrapped on Ø${fmt(F.R * 2 / UK(), 3)} · A = Y / R · WCS Y0 Z0 on the A-axis centreline · G93 inverse-time feed` : `Quấn trên Ø${fmt(F.R * 2 / UK(), 3)} · A = Y / R · gốc Y0 Z0 tại tâm trục A · tiến dao nghịch thời gian G93`);
    return B;
  };
  // target radius along X for rotary rough/finish
  const target = (op, F) => { const x0 = Math.min(+op.ax0, +op.ax1), x1 = Math.max(+op.ax0, +op.ax1);
    const prof = op.useProf && P.turnProfile?.length > 1 ? P.turnProfile : null; const rt = (+op.tgtD || 0) / 2;
    return { x0, x1, r: x => { if (prof) { const z = x - x1; let best = null; for (let i = 1; i < prof.length; i++) { const a = prof[i - 1], b = prof[i]; const lo = Math.min(a.z, b.z), hi = Math.max(a.z, b.z); if (z >= lo - 1e-9 && z <= hi + 1e-9) { const t = hi - lo < 1e-9 ? 0 : (z - a.z) / (b.z - a.z); const rr = Math.max(a.r, b.r) * (hi - lo < 1e-9 ? 1 : 0) || a.r + (b.r - a.r) * t; best = Math.max(best ?? 0, rr); } } return best ?? F.R; } return rt; } }; };
  const envelope = (tg, T, x, stl) => { const Rt = T.d / 2, n = 8; let m = 0; for (let k = -n; k <= n; k++) { const dx = Rt * k / n, rr = tg.r(clamp(x + dx, tg.x0, tg.x1)) + stl; const lift = T.type === 'ball' ? Math.sqrt(Math.max(0, Rt * Rt - dx * dx)) - Rt : 0; m = Math.max(m, rr + lift); } return m; };
  GEN.rough4 = function (op, T, H) {
    const s = need(op, 4), F = rotFrame(op, s), B = new PathB(H, op), tg = target(op, F), sd = Math.max(0.1, +op.stepdown || 2), p = Math.max(0.05, +op.pitch || T.d * .5), stl = +op.stl || 0;
    let rmin = F.R; for (let x = tg.x0; x <= tg.x1; x += 0.5) rmin = Math.min(rmin, envelope(tg, T, x, stl)); if (rmin >= F.R - 1e-3) R_(LANG === 'en' ? 'nothing to remove — target Ø is not below the stock Ø' : 'không có gì để phá — Ø cần đạt không nhỏ hơn Ø phôi');
    const rClr = F.R + Math.max(2, +op.ret || 5); let last = null, A = 0, dir = 1, nLv = 0;
    for (let L = F.R - sd; ; L -= sd) { L = Math.max(L, rmin); nLv++;
      const xa = dir > 0 ? tg.x0 : tg.x1, xb = dir > 0 ? tg.x1 : tg.x0, turns = Math.abs(xb - xa) / p, steps = Math.max(2, Math.ceil(turns * 36));
      last = rpush(B, F, 0, xa, rClr, A, 0, last ? null : null); last = rpush(B, F, 2, xa, Math.max(L, envelope(tg, T, xa, stl)), A, op.plunge, last);
      for (let k = 1; k <= steps; k++) { const x = xa + (xb - xa) * k / steps; A += dir * 360 * turns / steps; last = rpush(B, F, 1, x, Math.min(F.R + .5, Math.max(L, envelope(tg, T, x, stl))), A, op.feed, last); }
      last = rpush(B, F, 0, last.x, rClr, A, 0, null); dir = -dir;
      if (L <= rmin + 1e-6) break; }
    B.mx = { rot: 'A', inv: true }; B.notes.push(LANG === 'en' ? `${nLv} radial levels · helix pitch ${fmt(p / UK(), 3)} / rev · leaves ${fmt(stl / UK(), 3)}` : `${nLv} lớp theo bán kính · bước xoắn ${fmt(p / UK(), 3)} / vòng · chừa ${fmt(stl / UK(), 3)}`);
    return B;
  };
  GEN.finish4 = function (op, T, H) {
    const s = need(op, 4), F = rotFrame(op, s), B = new PathB(H, op), tg = target(op, F), p = Math.max(0.02, +op.pitch || T.d * .15), stl = +op.stl || 0;
    const rClr = F.R + Math.max(2, +op.ret || 5), turns = (tg.x1 - tg.x0) / p, steps = Math.max(2, Math.ceil(turns * 72)); let last = null, A = 0;
    last = rpush(B, F, 0, tg.x0, rClr, 0, 0, null); last = rpush(B, F, 2, tg.x0, envelope(tg, T, tg.x0, stl), 0, op.plunge, last);
    for (let k = 1; k <= steps; k++) { const x = tg.x0 + (tg.x1 - tg.x0) * k / steps; A += 360 * turns / steps; last = rpush(B, F, 1, x, Math.min(F.R + .5, envelope(tg, T, x, stl)), A, op.feed, last); }
    rpush(B, F, 0, last.x, rClr, A, 0, null);
    B.mx = { rot: 'A', inv: true }; B.notes.push(LANG === 'en' ? `Helical finish · ${fmt(turns, 1)} turns · pitch ${fmt(p / UK(), 4)}` : `Tinh xoắn · ${fmt(turns, 1)} vòng · bước ${fmt(p / UK(), 4)}`);
    return B;
  };
  // 5-axis helpers: push a move with tool axis a (unit), TCPM tip coordinates
  const tpush = (B, O, t, p, a, f, st) => { const bc = MAXP.axisBC(a, st.C); st.C = bc.C; const m = { t, x: p.x, y: p.y, z: p.z, f: f || B.op.feed, ma: true, ax: a, q: { X: p.x - O.x, Y: p.y - O.y, Z: p.z - O.z, B: bc.B, C: bc.C } }; B.m.push(m); B.cur = { x: p.x, y: p.y, z: p.z }; return m; };
  const norm = v => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
  const signedArea = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.y - q.x * p.y; } return a / 2; };
  // outward (away from material) unit normals at vertices
  const vnormals = (pts, outside) => { const ccw = signedArea(pts) > 0, n = pts.length, e = []; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; let nx = dy / l, ny = -dx / l; if (!ccw) { nx = -nx; ny = -ny; } if (!outside) { nx = -nx; ny = -ny; } e.push({ x: nx, y: ny }); }
    return pts.map((_, i) => { const a = e[(i - 1 + n) % n], b = e[i], v = { x: a.x + b.x, y: a.y + b.y }, l = Math.hypot(v.x, v.y) || 1, cosh = Math.max(.35, (a.x * b.x + a.y * b.y + 1) / 2) ** .5; return { x: v.x / l, y: v.y / l, m: 1 / cosh }; }); };
  const densify = (pts, step) => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step)); for (let k = 0; k < n; k++) o.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }); } return o; };
  GEN.swarf5 = function (op, T, H) {
    const s = need(op, 5), B = new PathB(H, op), O = CAMX.origin(s), al = clamp(+op.draft || 0, 0, 45) * D, Rt = T.d / 2, stl = +op.stl || 0;
    const { loops } = pickedLoops(op, s); if (!loops.length) R_(LANG === 'en' ? 'pick a closed contour' : 'chọn biên dạng kín');
    const zb = H.bot, zt = H.top, h = zt - zb; if (h <= 0) R_(LANG === 'en' ? 'top must be above bottom' : 'đỉnh phải cao hơn đáy');
    if (h / Math.cos(al) > (T.fl || T.d * 3) + 1e-6) B.notes.push(LANG === 'en' ? `Wall ${fmt(h / UK(), 3)} longer than flute — several levels` : `Vách ${fmt(h / UK(), 3)} dài hơn lưỡi cắt — chia nhiều lớp`);
    const sd = Math.min(Math.max(0.5, +op.stepdown || h), (T.fl || T.d * 3) * Math.cos(al)), lv = []; for (let z = zt - sd; z > zb + 1e-6; z -= sd) lv.push(z); lv.push(zb);
    const st = { C: null };
    loops.forEach(l => { const outside = op.side === 'inside' ? false : op.side === 'outside' ? true : l.depth % 2 === 0, pts = densify(l.pts, Math.max(.5, Rt / 2)), N = vnormals(pts, outside);
      lv.forEach(zl => { const path = pts.map((P0, i) => { const n = N[i], k = n.m, hz = zl - zb, wall = { x: P0.x + n.x * k * (stl - hz * Math.tan(al)), y: P0.y + n.y * k * (stl - hz * Math.tan(al)) }, a = norm({ x: -n.x * Math.sin(al), y: -n.y * Math.sin(al), z: Math.cos(al) }); return { p: { x: wall.x + n.x * k * Rt / Math.cos(al), y: wall.y + n.y * k * Rt / Math.cos(al), z: zl }, a }; });
        const f0 = path[0]; tpush(B, O, 0, { ...f0.p, z: H.clear }, f0.a, 0, st); tpush(B, O, 0, { ...f0.p, z: H.ret }, f0.a, 0, st); tpush(B, O, 2, f0.p, f0.a, op.plunge, st);
        path.concat([f0]).forEach(q => tpush(B, O, 1, q.p, q.a, op.feed, st)); tpush(B, O, 0, { ...f0.p, z: H.clear }, f0.a, 0, st); }); });
    B.mx = { tcpm: true }; B.notes.push(LANG === 'en' ? `Swarf: tool side on a ${fmt(al / D, 1)}° wall · ${lv.length} level(s) · TCPM (G43.4 / G234 / TRAORI / M128)` : `Swarf: cạnh dao ép vách nghiêng ${fmt(al / D, 1)}° · ${lv.length} lớp · TCPM (G43.4 / G234 / TRAORI / M128)`);
    return B;
  };
  GEN.deburr5 = function (op, T, H) {
    const s = need(op, 5), B = new PathB(H, op), O = CAMX.origin(s), cw = Math.max(0.05, +op.cw || 0.5), zt = H.top;
    const { loops } = pickedLoops(op, s); if (!loops.length) R_(LANG === 'en' ? 'pick edges (closed contours)' : 'chọn cạnh (biên kín)');
    const st = { C: null };
    loops.forEach(l => { const outside = op.side === 'inside' ? false : op.side === 'outside' ? true : l.depth % 2 === 0, pts = densify(l.pts, .5), N = vnormals(pts, outside);
      const path = pts.map((P0, i) => { const n = N[i], a = norm({ x: n.x, y: n.y, z: 1 }); return { p: { x: P0.x - n.x * n.m * cw / 2, y: P0.y - n.y * n.m * cw / 2, z: zt - cw / 2 }, a }; });
      const f0 = path[0], up = q => ({ x: q.p.x + q.a.x * 5, y: q.p.y + q.a.y * 5, z: q.p.z + q.a.z * 5 });
      tpush(B, O, 0, { ...up(f0), z: H.clear }, f0.a, 0, st); tpush(B, O, 0, up(f0), f0.a, 0, st); tpush(B, O, 2, f0.p, f0.a, op.plunge, st);
      path.concat([f0]).forEach(q => tpush(B, O, 1, q.p, q.a, op.feed, st)); tpush(B, O, 0, up(f0), f0.a, 0, st); tpush(B, O, 0, { ...up(f0), z: H.clear }, f0.a, 0, st); });
    B.mx = { tcpm: true }; B.notes.push(LANG === 'en' ? `45° edge break ${fmt(cw / UK(), 3)} · tool normal to the chamfer · TCPM` : `Vát 45° × ${fmt(cw / UK(), 3)} · trục dao vuông góc mặt vát · TCPM`);
    return B;
  };
  GEN.tilt5 = function (op, T, H) {
    const s = need(op, 5), O = CAMX.origin(s); const base = GEN.finish3d({ ...op, kind: 'finish3d' }, T, H), B = new PathB(H, op); B.notes = base.notes.slice();
    const lam = clamp(+op.lead5 || 0, 0, 45) * D, tau = clamp(+op.tilt5a || 0, -45, 45) * D, Rt = T.type === 'ball' ? T.d / 2 : (+T.cr || 0), st = { C: null }; let dir = { x: 1, y: 0 };
    base.m.forEach((m, i) => { const nx = base.m[i + 1] || m, pv = base.m[i - 1] || m; let dx = (nx.x - pv.x), dy = (nx.y - pv.y); const L = Math.hypot(dx, dy); if (L > 1e-6 && m.t !== 0) dir = { x: dx / L, y: dy / L };
      let a = { x: 0, y: 0, z: 1 }; if (m.t !== 0) a = norm({ x: -dir.x * Math.sin(lam) + -dir.y * Math.sin(tau), y: -dir.y * Math.sin(lam) + dir.x * Math.sin(tau), z: Math.cos(lam) * Math.cos(tau) });
      const c = { x: m.x, y: m.y, z: m.z + Rt }, p = { x: c.x - a.x * Rt, y: c.y - a.y * Rt, z: c.z - a.z * Rt };
      tpush(B, O, m.t, p, a, m.f, st); });
    B.mx = { tcpm: true }; B.notes.push(LANG === 'en' ? `Tool tilted lead ${fmt(lam / D, 1)}° / tilt ${fmt(tau / D, 1)}° — no zero-speed ball tip · TCPM` : `Nghiêng dao lead ${fmt(lam / D, 1)}° / tilt ${fmt(tau / D, 1)}° — tránh cắt bằng tâm bi · TCPM`);
    return B;
  };
}
// ---------- index / 3+2 per operation: transform for display, keep local coords for the post ----------
{
  const _g = CAM.gen.bind(CAM);
  CAM.gen = function (op, setup = CAMX.setup()) {
    const r = _g(op, setup); if (!r || r.err || r._mx || !op.orient || op.orient === 'none' || OPK[op.kind]?.g === 'turn' || ['4x', '5x'].includes(OPK[op.kind]?.g)) return r;
    const ax = MAXP.axes(setup);
    if ((op.orient === 'a' && ax < 4) || (op.orient !== 'a' && ax < 5)) { r.notes = (r.notes || []).concat(LANG === 'en' ? [`⚠ ${op.orient === 'a' ? '4' : '5'}-axis orientation ignored — the machine has ${ax} axes`] : [`⚠ Bỏ qua hướng ${op.orient === 'a' ? '4' : '5'} trục — máy chỉ có ${ax} trục`]); r._mx = true; return r; }
    const R = MAXP.rot(op), c = MAXP.center(setup), O = CAMX.origin(setup), A = op.orient === 'a', a = MAXP.ap(R, { x: 0, y: 0, z: 1 });
    r.moves = r.moves.map(m => { const w = MAXP.ap(R, { x: m.x - c.x, y: m.y - c.y, z: m.z - c.z }); return { ...m, x: c.x + w.x, y: c.y + w.y, z: c.z + w.z, ma: true, ax: a, q: A ? { X: m.x - O.x, Y: m.y - c.y, Z: m.z - c.z } : { X: m.x - O.x, Y: m.y - O.y, Z: m.z - O.z } }; });
    if (A && r.cycle) r.cycle = { ...r.cycle, holes: r.cycle.holes.map(h => ({ ...h, y: h.y - c.y + O.y })), z: r.cycle.z - c.z + O.z, R: r.cycle.R - c.z + O.z };
    r.mx = { index: op.orient, rot: A ? 'A' : null }; r._mx = true;
    r.notes = (r.notes || []).concat(A ? (LANG === 'en' ? [`A index ${+op.idxA || 0}° · WCS Y0 Z0 on the A-axis centreline`] : [`Chia độ A ${+op.idxA || 0}° · gốc Y0 Z0 tại tâm trục A`]) : (LANG === 'en' ? [`3+2: B ${MAXP.bc(op)[0]}° C ${MAXP.bc(op)[1]}°`] : [`3+2: B ${MAXP.bc(op)[0]}° C ${MAXP.bc(op)[1]}°`]));
    return r;
  };
  // per-operation planes in the post
  const on0 = PLANE.on.bind(PLANE), off0 = PLANE.off.bind(PLANE);
  const n = v => MAXP.ang(v);
  PLANE.on = function (setup, post, op) {
    if (op && OPK[op.kind]?.g === '4x') return ['fanuc', 'haas', 'mach3', 'linuxcnc'].includes(post) ? [LANG === 'en' ? '(4X SIMULTANEOUS - WCS Y0 Z0 ON A-AXIS CENTRE)' : '(4 TRUC DONG THOI - GOC Y0 Z0 TAI TAM TRUC A)', 'M11'] : post === 'heidenhain' ? ['M11'] : [];
    if (!op || !op.orient || op.orient === 'none' || ['4x', '5x'].includes(OPK[op.kind]?.g)) return post === 'heidenhain' ? [] : on0(setup, post);
    const ax = MAXP.axes(setup);
    if (op.orient === 'a') { if (ax < 4) return []; const a = +op.idxA || 0;
      if (post === 'siemens') return [`; CHIA DO A${n(a)}`, `G0 A${MAXP.ang(a, true)}`];
      if (post === 'heidenhain') return [`L A${a >= 0 ? '+' : ''}${MAXP.ang(a, true)} R0 FMAX M11`, 'M10'];
      return [`(CHIA DO TRUC A ${n(a)} - GOC Y0 Z0 TAI TAM TRUC A)`, 'M11', `G0 A${n(a)}`, 'M10']; }
    if (ax < 5) return [];
    const [b, c] = MAXP.bc(op);
    if (post === 'siemens') return [`; 3+2 B${n(b)} C${n(c)}`, `CYCLE800(1,"TC1",200000,57,0,0,0,${n(c)},${n(b)},0,0,0,0,-1,100,1)`];
    if (post === 'heidenhain') return [`PLANE SPATIAL SPA+0 SPB${b >= 0 ? '+' : ''}${MAXP.ang(b, true)} SPC${c >= 0 ? '+' : ''}${MAXP.ang(c, true)} TURN MB MAX FMAX`];
    if (['fanuc', 'haas'].includes(post)) return [`(3+2 B${n(b)} C${n(c)})`, `G68.2 X0. Y0. Z0. I${n(c)} J${n(b)} K0.`, 'G53.1'];
    return [`(CANH BAO: POST NAY KHONG HO TRO 3+2 - QUAY B${n(b)} C${n(c)} BANG TAY)`];
  };
  PLANE.off = function (setup, post, op) {
    if (!op || !op.orient || op.orient === 'none' || op.orient === 'a' || ['4x', '5x'].includes(OPK[op.kind]?.g)) return post === 'heidenhain' ? [] : off0(setup, post);
    if (MAXP.axes(setup) < 5) return [];
    return post === 'siemens' ? ['CYCLE800()'] : post === 'heidenhain' ? ['PLANE RESET STAY'] : ['fanuc', 'haas'].includes(post) ? ['G69'] : [];
  };
}
// ---------- simulation: tilted / rotated tool, no top-down stock removal for multi-axis moves ----------
{
  const st0 = CAMV.stampSeg.bind(CAMV), pl0 = CAMV.placeTool.bind(CAMV);
  CAMV.stampSeg = function (sim, a, b) { if (b?.ma || (sim.list?.[sim.i]?.ma && !sim.turn)) return; return st0(sim, a, b); };
  CAMV.placeTool = function () { pl0(); const s = this.sim; if (!s?.toolObj || typeof THREE === 'undefined') return; const m = s.list[Math.min(s.i, s.list.length - 1)], a = m?.ax;
    if (a) s.toolObj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(a.x, a.y, a.z).normalize()); else s.toolObj.quaternion.identity(); };
  if (typeof COLL !== 'undefined' && COLL.check) { const c0 = COLL.check.bind(COLL); COLL.check = function (setup, list) { const r = c0(setup, list); return Array.isArray(r) ? r.filter(c => !list?.[c.i]?.ma) : r; }; }
  // show the rotary stock cylinder for 4-axis operations
  const bp0 = CAMV.buildPaths.bind(CAMV);
  CAMV.buildPaths = function (g, setup) { bp0(g, setup); try { if (typeof THREE === 'undefined') return; const ops = setup.ops.filter(o => o.on && OPK[o.kind]?.g === '4x'); if (!ops.length) return; const c = MAXP.center(setup), S = c.S;
      ops.slice(0, 1).forEach(o => { const R = (+o.cylD || 50) / 2, L = S.x1 - S.x0, geo = new THREE.CylinderGeometry(R, R, L, 48, 1, true); geo.rotateZ(Math.PI / 2); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8fb3d9, transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false })); m.position.set((S.x0 + S.x1) / 2, c.y, c.z); g.add(m);
        const ax = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(S.x0 - 20, c.y, c.z), new THREE.Vector3(S.x1 + 20, c.y, c.z)]), new THREE.LineDashedMaterial({ color: 0xffb347, dashSize: 4, gapSize: 3 })); ax.computeLineDistances(); g.add(ax); }); } catch (e) { } };
}
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Trục 4/5': 'Axes 4/5', '4/5 trục': '4/5 axis', 'Hướng gia công (3+2 / chia độ)': 'Orientation (3+2 / index)', 'Mặt trên (3 trục)': 'Top (3 axis)', 'Chia độ trục A (4 trục)': 'A-axis index (4 axis)', 'Mặt trước (5 trục)': 'Front (5 axis)', 'Mặt phải (5 trục)': 'Right (5 axis)', 'Mặt sau (5 trục)': 'Back (5 axis)', 'Mặt trái (5 trục)': 'Left (5 axis)', 'Tuỳ chỉnh B/C (5 trục)': 'Custom B/C (5 axis)', 'Góc A (°)': 'A angle (°)', 'Góc B (°)': 'B angle (°)', 'Góc C (°)': 'C angle (°)',
  'Quấn trục A (4 trục)': 'Rotary wrap (4 axis)', 'Phá thô xoay A (4 trục)': 'Rotary rough (4 axis)', 'Tinh xoay A (4 trục)': 'Rotary finish (4 axis)', 'Swarf vách nghiêng (5 trục)': 'Swarf (5 axis)', 'Vát mép / khử bavia 5 trục': '5-axis deburr', 'Tinh 3D nghiêng dao (5 trục)': '5-axis tilt finish',
  'Ø phôi tròn trục A (mm)': 'A-axis round stock Ø (mm)', 'X bắt đầu (mm)': 'X start (mm)', 'X kết thúc (mm)': 'X end (mm)', 'Ø cần đạt (mm)': 'Target Ø (mm)', 'Theo biên dạng tiện (Tiện › biên dạng)': 'Follow the turning profile', 'Sâu quấn (mm)': 'Wrap depth (mm)', 'Bước xoắn / vòng (mm)': 'Helix pitch / rev (mm)', 'Góc nghiêng vách (°)': 'Wall draft (°)', 'Bề rộng vát (mm)': 'Chamfer width (mm)', 'Góc lead (°)': 'Lead angle (°)', 'Góc tilt (°)': 'Tilt angle (°)' });
// post settings for the new machines (Haas style)
if (typeof POSTCFG !== 'undefined') { POSTCFG.DEF.vf2a = { ...POSTCFG.DEF.vf3ss, head: 'G00 G17 G40 G49 G80 G90\nG28 A0.' }; POSTCFG.DEF.umc750 = { ...POSTCFG.DEF.vf3ss, head: 'G00 G17 G40 G49 G80 G90 G69\nG28 B0. C0.', foot: 'G53 Y0.\nG28 B0. C0.' }; }
