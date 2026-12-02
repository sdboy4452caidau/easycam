// EasyCAM — pocket finishing: rough leaves a radial stock (default .010"), then one full-depth wall pass per wall/island
// with tangent arc lead-in / lead-out (radius editable), climb by default, optional finishing feed %.
'use strict';
const POCKFIN = {
  KINDS: ['pocket', 'offset2d', 'adaptive'],
  finish(B, op, T, H) {
    const { loops } = pickedLoops(op, CAM._gs || CAMX.setup()); if (!loops.length) return;
    const r = T.d / 2, L0 = r + (+op.stl || 0), F = makeField(loops.map(l => l.pts), 2 + T.d * 0.2), walls = isoLoops(F, L0); if (!walls.length) return;
    const z = H.bot, f = Math.round((+op.feed || 1000) * (+op.finFeed || 100) / 100), want = Math.max(0.1, +op.finLead || T.d * 0.5); let n = 0;
    for (let pts of walls) {
      if (op.climb === false) pts = pts.slice().reverse();
      // start at the middle of the longest straight-ish segment (no witness mark in a corner)
      let bi = 0, bl = -1; for (let i = 0; i < pts.length; i++) { const l = V.dist(pts[i], pts[(i + 1) % pts.length]); if (l > bl) { bl = l; bi = i; } }
      const p0 = V.lerp(pts[bi], pts[(bi + 1) % pts.length], .5); pts = [p0, ...pts.slice(bi + 1), ...pts.slice(0, bi + 1)];
      const t = V.norm(V.sub(pts[1], p0)), nl = { x: -t.y, y: t.x }, ni = fieldAt(F, V.add(p0, V.mul(nl, .3))) > fieldAt(F, V.sub(p0, V.mul(nl, .3))) ? nl : V.mul(nl, -1);
      let rl = want; const ok = rr => { for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2, C = V.add(p0, V.mul(ni, rr)); const q1 = V.sub(C, V.add(V.mul(t, rr * Math.cos(a)), V.mul(ni, rr * Math.sin(a)))), q2 = V.add(C, V.sub(V.mul(t, rr * Math.sin(a)), V.mul(ni, rr * Math.cos(a)))); if (fieldAt(F, q1) < L0 - .02 || fieldAt(F, q2) < L0 - .02) return false; } return true; };
      while (rl > .1 && !ok(rl)) rl *= .75; const C = V.add(p0, V.mul(ni, rl));
      const lin = rl > .1 ? Array.from({ length: 13 }, (_, k) => { const a = k / 12 * Math.PI / 2; return V.sub(C, V.add(V.mul(t, rl * Math.cos(a)), V.mul(ni, rl * Math.sin(a)))); }) : [p0];
      const lout = rl > .1 ? Array.from({ length: 13 }, (_, k) => { const a = k / 12 * Math.PI / 2; return V.add(C, V.sub(V.mul(t, rl * Math.sin(a)), V.mul(ni, rl * Math.cos(a)))); }) : [p0];
      B.goto(lin[0].x, lin[0].y, z); lin.slice(1).forEach(q => B.feed(q.x, q.y, z, f)); pts.slice(1).forEach(q => B.feed(q.x, q.y, z, f)); B.feed(p0.x, p0.y, z, f); lout.slice(1).forEach(q => B.feed(q.x, q.y, z, f)); n++;
    }
    B.retract(); B.notes.push(LANG === 'en' ? `Finish: ${n} wall pass(es) at full depth, arc lead R${fmt((rl => rl)(want) / UK(), UK() > 1 ? 3 : 2)}, rough left ${fmt((+op.finStock || 0) / UK(), UK() > 1 ? 4 : 3)} on the walls` : `Tinh: ${n} vòng vách sâu toàn phần, lead cung R${fmt(want / UK(), UK() > 1 ? 3 : 2)}, thô chừa ${fmt((+op.finStock || 0) / UK(), UK() > 1 ? 4 : 3)} ở vách`);
  },
};
POCKFIN.KINDS.forEach(k => { const g = GEN[k]; GEN[k] = function (op, T, H) {
  if (!op.finish) return g.call(GEN, op, T, H);
  const rough = g.call(GEN, { ...op, stl: (+op.stl || 0) + Math.max(0, op.finStock == null ? 0.254 : +op.finStock) }, T, H); POCKFIN.finish(rough, op, T, H); return rough;
}; });
if (typeof OPF !== 'undefined') {
  OPF.push(F_('passes', 'finish', 'Tinh vách (thô chừa rồi chạy biên sâu toàn phần)', 'bool', POCKFIN.KINDS), F_('passes', 'finStock', 'Thô chừa vách cho tinh (mm)', 'num', POCKFIN.KINDS), F_('passes', 'finLead', 'Lead in/out cung R (mm)', 'num', POCKFIN.KINDS), F_('passes', 'finFeed', 'Tiến dao tinh (% F)', 'num', POCKFIN.KINDS), F_('passes', 'trochCore', 'Phay lõi bằng trochoid', 'sel', POCKFIN.KINDS, { opts: { auto: 'Tự động (WOC < 25% D)', on: 'Luôn', off: 'Không' } }));
  ['finStock', 'finLead'].forEach(k => OPF_LEN.add(k));
}
// defaults for new pocket-type operations: .010" (0.25 mm) stock, lead R = ½ D, 100 % feed
{ const _n = window.newOp; window.newOp = function (kind, setup, tools) { const o = _n(kind, setup, tools); if (POCKFIN.KINDS.includes(kind)) { const T = (tools || P.tools).find(t => t.id === o.tool); Object.assign(o, { finish: o.finish ?? false, finStock: o.finStock ?? (P.units === 'in' ? 0.254 : 0.25), finLead: o.finLead ?? +((T?.d || 10) * 0.5).toFixed(3), finFeed: o.finFeed ?? 100 }); } return o; }; }
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Tinh vách (thô chừa rồi chạy biên sâu toàn phần)': 'Finish walls (rough with stock, then one full-depth wall pass)', 'Thô chừa vách cho tinh (mm)': 'Rough wall stock for finish (mm)', 'Thô chừa vách cho tinh (in)': 'Rough wall stock for finish (in)', 'Lead in/out cung R (mm)': 'Arc lead in/out R (mm)', 'Lead in/out cung R (in)': 'Arc lead in/out R (in)', 'Tiến dao tinh (% F)': 'Finish feed (% F)', 'Phay lõi bằng trochoid': 'Trochoidal core', 'Tự động (WOC < 25% D)': 'Auto (WOC < 25% D)', 'Luôn': 'Always' });
