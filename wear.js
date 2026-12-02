// EasyCAM — tool wear offsets for 2D, 3D and lathe operations.
//  · CAM wear (all ops): radial wear is added to stock-to-leave, Z / X wear shift the toolpath — works for 3D surfaces too.
//  · Machine wear (2D contours, lathe profiles): the toolpath stays at tool centre and the post adds G41/G42 + D (wear-only
//    register, "computer + wear" style) on the first cutting move and G40 on the next rapid, so the operator trims size on the control.
'use strict';
const WEAR = {
  COMPK: ['contour', 'pocket', 'rest', 'adaptive', 'offset2d', 'slot', 'troch', 'circular', 'bore', 'chamfer2d', 'trace', 't_finish', 't_rough', 't_face'],
  side(op) { if (op.compSide === 'G41' || op.compSide === 'G42') return op.compSide; if (OPK[op.kind]?.g === 'turn' || /^t_/.test(op.kind)) return 'G42'; return op.climb === false ? 'G42' : 'G41'; },
  mark(op, moves, turn) { // tag the activation / cancel moves
    let on = false, prev = null; const out = moves.map(m => ({ ...m }));
    for (const m of out) {
      if (m.t === 0) { if (on) { m.cc = 'G40'; on = false; } }
      else if (!on && prev) { const xy = turn ? Math.abs(m.x - prev.x) + Math.abs(m.z - prev.z) > 1e-6 : Math.hypot(m.x - prev.x, m.y - prev.y) > 1e-4 && Math.abs(m.z - prev.z) < 1e-6; if (xy) { m.cc = this.side(op); on = true; } }
      prev = m;
    }
    return out;
  },
  code(m, base, post, T) {
    if (!m.cc || ['grbl', 'prototrak', 'heidenhain'].includes(post)) return base;
    if (m.cc === 'G40') return `G40 ${base}`;
    const turn = T && LATHE_TYPES?.includes?.(T.type);
    return post === 'siemens' || turn ? `${m.cc} ${base}` : `${m.cc} D${T?.num ?? 1} ${base}`;
  },
  // measured-size calculator → value to type into the wear page
  calcHTML(op) {
    const turn = /^t_/.test(op.kind), u = UK() > 1 ? 'in' : 'mm';
    return `<div class="wearcalc pcard" style="padding:10px;margin-top:10px"><b>${icon('calc')} Tính bù mòn từ kích thước đo</b>
      <div class="form3" style="margin-top:6px"><label>Đo gì<select data-wc="k">${(turn ? [['od', 'Ø ngoài (tiện)'], ['id', 'Ø lỗ (tiện)'], ['z', 'Chiều dài Z']] : [['out', 'Bề rộng ngoài / vấu'], ['in', 'Lỗ / hốc / rãnh'], ['depth', 'Chiều sâu Z']]).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>
      <label>Danh nghĩa (${u})<input type="number" step="any" data-wc="nom"></label><label>Đo được (${u})<input type="number" step="any" data-wc="meas"></label></div>
      <div class="note" data-wc="out">${icon('info')}<span>Nhập kích thước danh nghĩa và kích thước đo để biết số cần nhập vào trang bù mòn của máy.</span></div></div>`;
  },
  calc(box) {
    const g = k => box.querySelector(`[data-wc="${k}"]`), k = g('k').value, nom = +g('nom').value, meas = +g('meas').value, o = g('out'); if (!g('nom').value || !g('meas').value) return;
    const e = meas - nom, dp = UK() > 1 ? 4 : 3, s = v => (v >= 0 ? '+' : '') + v.toFixed(dp), op = UI.curOp?.(), T = op ? CAMX.tool(op.tool) : null, reg = T ? T.num : '?';
    let t;
    if (k === 'out') t = `Lệch ${s(e)} → nhập <b>D${reg} mòn ${s(-e / 2)}</b> (bán kính). Hoặc trong CAM: Bù mòn bán kính ${s(-e / 2)}.`;
    else if (k === 'in') t = `Lệch ${s(e)} → nhập <b>D${reg} mòn ${s(e / 2)}</b> (bán kính). Hoặc trong CAM: Bù mòn bán kính ${s(e / 2)}.`;
    else if (k === 'depth') t = `Lệch ${s(e)} → nhập <b>H${reg} mòn ${s(e)}</b> (âm = cắt sâu hơn). Hoặc trong CAM: Bù mòn Z ${s(-e)}.`;
    else if (k === 'od') t = `Lệch Ø ${s(e)} → nhập <b>X mòn (T${String(reg).padStart(2, '0')}) ${s(-e)}</b> (theo đường kính). Hoặc trong CAM: Bù mòn X ${s(-e)}.`;
    else if (k === 'id') t = `Lệch Ø ${s(e)} → nhập <b>X mòn (T${String(reg).padStart(2, '0')}) ${s(-e)}</b> (theo đường kính, lỗ nhỏ → số dương). Hoặc trong CAM: Bù mòn X ${s(-e)}.`;
    else t = `Lệch ${s(e)} → nhập <b>Z mòn ${s(-e)}</b>. Hoặc trong CAM: Bù mòn Z ${s(-e)}.`;
    o.innerHTML = `${icon('check')}<span>${LANG === 'en' ? t.replace('Lệch', 'Off by').replace('nhập', 'enter').replace(/mòn/g, 'wear').replace('Hoặc trong CAM: Bù wear bán kính', 'Or in CAM: radial wear').replace('Hoặc trong CAM: Bù wear Z', 'Or in CAM: Z wear').replace('Hoặc trong CAM: Bù wear X', 'Or in CAM: X wear').replace('(bán kính)', '(radius)').replace('(theo đường kính)', '(on diameter)').replace('(âm = cắt sâu hơn)', '(negative = deeper)').replace(', lỗ nhỏ → số dương', ', small bore → positive') : t}</span>`; o.className = 'note ok';
  },
};
// op editor fields (Đường chạy tab)
if (typeof OPF !== 'undefined') OPF.push(
  F_('passes', 'comp', 'Bù mòn dao', 'sel', WEAR.COMPK, { opts: { computer: 'CAM tính (không G41/G42)', wear: 'Mòn trên máy (G41/G42 + D)' } }),
  F_('passes', 'compSide', 'Hướng bù', 'sel', WEAR.COMPK, { opts: { auto: 'Tự động (thuận → G41)', G41: 'Trái G41', G42: 'Phải G42' } }),
  F_('passes', 'wearR', 'Bù mòn bán kính CAM (mm)', 'num', [...ALLMILL.filter(k => !['drill', 'probe'].includes(k)), 't_rough', 't_finish', 't_face']),
  F_('passes', 'wearZ', 'Bù mòn Z CAM (mm)', 'num', [...ALLMILL.filter(k => k !== 'probe'), 't_rough', 't_finish', 't_face', 't_groove', 't_part']),
  F_('passes', 'wearX', 'Bù mòn X Ø CAM (mm)', 'num', ['t_rough', 't_finish', 't_face', 't_groove', 't_thread']),
);
// CAM side: stock-to-leave + shifts
{ const _g = CAM.gen.bind(CAM);
  CAM.gen = function (op, setup = CAMX.setup()) {
    const wr = +op.wearR || 0, wz = +op.wearZ || 0, wx = +op.wearX || 0, comp = op.comp === 'wear' && WEAR.COMPK.includes(op.kind);
    if (!wr && !wz && !wx && !comp) return _g(op, setup);
    const o2 = wr ? new Proxy(op, { get: (t, k) => k === 'stl' ? (+t.stl || 0) + wr : t[k] }) : op;
    const r = _g(o2, setup); if (r.err || !r.moves) return r;
    const turn = /^t_/.test(op.kind); let mv = r.moves;
    if (wz || wx) mv = mv.map(m => turn ? { ...m, x: m.x + wz, z: m.z + wx / 2 } : { ...m, z: m.t === 0 && m.z >= (r.moves[0]?.z ?? 0) - 1e-6 ? m.z : m.z + wz });
    if (comp) mv = WEAR.mark(op, mv, turn);
    const cyc = r.cycle && wz ? { ...r.cycle, z: r.cycle.z + wz } : r.cycle;
    return { ...r, moves: mv, cycle: cyc };
  };
}
// UI: calculator under the pass fields
{ const _o = UI.opHTML.bind(UI);
  UI.opHTML = function (s) { let h = _o(s); const op = this.curOp?.(); if (op && this.opTab === 'passes' && (WEAR.COMPK.includes(op.kind) || /^t_|^(drill|pocket3d|finish3d)$/.test(op.kind))) { const i = h.lastIndexOf('<div class="row gap" style="margin-top:10px"><button class="btn sm" data-act="opgen">'); h = i > 0 ? h.slice(0, i) + WEAR.calcHTML(op) + h.slice(i) : h + WEAR.calcHTML(op); } return h; };
}
document.addEventListener('input', e => { const b = e.target.closest?.('.wearcalc'); if (b) WEAR.calc(b); });
document.addEventListener('change', e => { const b = e.target.closest?.('.wearcalc'); if (b) { e.stopPropagation(); WEAR.calc(b); } }, true);
if (typeof I18N !== 'undefined') Object.assign(I18N, {
  'Bù mòn dao': 'Tool wear comp', 'CAM tính (không G41/G42)': 'Computer (no G41/G42)', 'Mòn trên máy (G41/G42 + D)': 'Wear on control (G41/G42 + D)', 'Hướng bù': 'Comp side', 'Tự động (thuận → G41)': 'Auto (climb → G41)', 'Trái G41': 'Left G41', 'Phải G42': 'Right G42',
  'Bù mòn bán kính CAM (mm)': 'CAM radial wear (mm)', 'Bù mòn Z CAM (mm)': 'CAM Z wear (mm)', 'Bù mòn X Ø CAM (mm)': 'CAM X wear Ø (mm)', 'Bù mòn bán kính CAM (in)': 'CAM radial wear (in)', 'Bù mòn Z CAM (in)': 'CAM Z wear (in)', 'Bù mòn X Ø CAM (in)': 'CAM X wear Ø (in)',
  'Tính bù mòn từ kích thước đo': 'Wear offset from a measured size', 'Đo gì': 'Measured', 'Bề rộng ngoài / vấu': 'Outside width / boss', 'Lỗ / hốc / rãnh': 'Hole / pocket / slot', 'Chiều sâu Z': 'Depth Z', 'Ø ngoài (tiện)': 'OD (turning)', 'Ø lỗ (tiện)': 'Bore (turning)', 'Chiều dài Z': 'Length Z',
  'Nhập kích thước danh nghĩa và kích thước đo để biết số cần nhập vào trang bù mòn của máy.': 'Enter the nominal and the measured size to get the value for the machine wear page.',
});
