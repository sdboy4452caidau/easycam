// EasyCAM — 2D Contour: depth passes or full depth, optional finish pass (rough leaves stock, then one full-depth wall pass, arc lead in/out)
'use strict';
{
  const g = GEN.contour;
  GEN.contour = function (op, T, H) {
    const full = op.depthMode === 'full', base = full ? { ...op, stepdown: 1e6 } : op;
    if (!op.finish) { const B = g.call(GEN, base, T, H); if (full) B.notes.push(LANG === 'en' ? 'Full depth in one pass' : 'Sâu toàn phần 1 lượt'); return B; }
    const fs = Math.max(0, op.finStock == null ? 0.254 : +op.finStock), stl = +op.stl || 0;
    const rough = g.call(GEN, { ...base, stl: stl + fs }, T, { ...H });
    const R0 = op.finLead == null ? T.d / 2 : Math.max(0, +op.finLead);
    const fin = g.call(GEN, { ...op, stl, stepdown: 1e6, entry: 'plunge', lead: R0 > 0 ? 'arc' : 'none', leadLen: R0 * 2, feed: Math.round((+op.feed || 0) * (op.finFeed == null ? 100 : +op.finFeed) / 100) || op.feed }, T, { ...H });
    rough.m.push(...fin.m); rough.cur = fin.cur;
    const nLv = rough.notes.length;
    rough.notes.push(LANG === 'en' ? `Finish: 1 full-depth wall pass, arc lead R${fmt(R0 / UK(), UK() > 1 ? 3 : 2)}, rough left ${fmt(fs / UK(), UK() > 1 ? 3 : 2)} on the wall` : `Tinh: 1 vòng sâu toàn phần, lead cung R${fmt(R0 / UK(), UK() > 1 ? 3 : 2)}, thô chừa ${fmt(fs / UK(), UK() > 1 ? 3 : 2)} ở vách`);
    return rough;
  };
  const K = ['contour'];
  OPF.push(F_('passes', 'depthMode', 'Chiều sâu', 'sel', K, { opts: { passes: 'Nhiều lớp (theo bước xuống)', full: 'Toàn phần 1 lượt' } }),
    F_('passes', 'finish', 'Chạy tinh (thô chừa rồi tinh sâu toàn phần)', 'bool', K), F_('passes', 'finStock', 'Thô chừa vách cho tinh (mm)', 'num', K),
    F_('passes', 'finLead', 'Lead in/out cung R (mm)', 'num', K), F_('passes', 'finFeed', 'Tiến dao tinh (% F)', 'num', K));
  const _n = window.newOp; window.newOp = function (kind, setup, tools) { const o = _n(kind, setup, tools); if (kind === 'contour') { const T = (tools || P.tools).find(t => t.id === o.tool); Object.assign(o, { depthMode: o.depthMode ?? 'passes', finish: o.finish ?? false, finStock: o.finStock ?? (P.units === 'in' ? 0.254 : 0.25), finLead: o.finLead ?? +((T?.d || 10) * 0.5).toFixed(3), finFeed: o.finFeed ?? 100 }); } return o; };
  const defs = o => { if (o?.kind !== 'contour' || o.depthMode) return; const T = P.tools.find(t => t.id === o.tool); Object.assign(o, { depthMode: 'passes', finish: o.finish ?? false, finStock: o.finStock ?? (P.units === 'in' ? 0.254 : 0.25), finLead: o.finLead ?? +((T?.d || 10) * 0.5).toFixed(3), finFeed: o.finFeed ?? 100 }); };
  { const _o = UI.opHTML.bind(UI); UI.opHTML = function (s) { try { defs(this.curOp?.()); } catch (e) { } return _o(s); }; }
  Object.assign(I18N, { 'Chiều sâu': 'Depth', 'Nhiều lớp (theo bước xuống)': 'Depth passes (by stepdown)', 'Toàn phần 1 lượt': 'Full depth, one pass', 'Chạy tinh (thô chừa rồi tinh sâu toàn phần)': 'Finish pass (rough leaves stock, then full-depth finish)' });
}
