// EasyCAM — cutting formulas for 2D pockets / adaptive / contours: stepover, stepdown, feed = RPM × flutes × chip load,
// entry ramps 3–10°, corner feed reduction and plain-language checks with a one-tap "apply recommended" button.
'use strict';
const CUTFX = {
  KINDS: ['pocket', 'offset2d', 'adaptive', 'rest', 'contour', 'slot', 'troch', 'circular', 'face'],
  tx: (vi, en) => LANG === 'en' ? en : vi,
  rec(op) {
    const T = CAMX.tool(op.tool); if (!T) return null; const mat = MATX.cur(), M = (CAMX.machine?.() || MACHINES[CAMX.setup().machine] || {}), D = T.d, z = T.z || 3, fl = T.fl || D * 2;
    const vc = (mat.vc || 200) * (T.coat === 'TiAlN' || T.coat === 'AlTiN' ? 1 : .9), S = Math.round(Math.min(M.rpm || 12000, vc * 1000 / (Math.PI * D))), fzR = (mat.fz10 || .05) * Math.max(.3, D / 10);
    const hard = /thép|steel|inox|stainless|titan|inconel|gang|cast/i.test(mat.n || '') , ramp = hard ? 3 : 5;
    const k = op.kind, ad = k === 'adaptive' || k === 'troch';
    const ae = ad ? D * (+op.load || 10) / 100 : (+op.stepover || D * .4), rctf = ae < D / 2 ? 1 / Math.sqrt(1 - Math.pow(1 - 2 * ae / D, 2)) : 1;
    const so = { pocket: [.3, .4, .5], offset2d: [.3, .4, .5], rest: [.2, .3, .4], face: [.6, .7, .8], contour: [0, 0, 0], slot: [0, 0, 0], circular: [.3, .4, .5] }[k] || [.03, .10, .20];
    const sd = ad ? [.5 * fl, Math.min(.8 * fl, 3 * D), Math.min(.9 * fl, 3 * D)] : k === 'face' ? [.5, 1.5, 3] : [.25 * D, Math.min(D, fl * .8) * (hard ? .6 : 1), Math.min(D, fl * .9)];
    const fzUse = fzR * (ad ? Math.min(rctf, 2.5) : 1), F = S * z * fzUse;
    return { T, D, z, fl, S, fzR, fzUse, rctf, F, ae, so, sd, ramp, ad, hard, mat, M };
  },
  html(op) {
    const r = this.rec(op); if (!r) return ''; const tx = this.tx, U = UK(), f = (v, n) => fmt(v / U, n ?? (U > 1 ? 4 : 2)), fu = U > 1 ? 'in/min' : 'mm/min', lu = U > 1 ? 'in' : 'mm';
    const fzNow = (+op.feed || 0) / Math.max(1, (+op.rpm || 1) * r.z), row = (ok, a, b, c) => `<tr><td>${ok === null ? '·' : ok ? '<b class="nok">✓</b>' : '<b class="nbad">!</b>'}</td><td>${a}</td><td class="mono">${b}</td><td class="mut">${c}</td></tr>`;
    const soNow = r.ad ? (+op.load || 0) : (+op.stepover || 0) / r.D * 100, sdNow = +op.stepdown || 0, ra = +op.rampAng || 3;
    const rows = [];
    if (r.ad) rows.push(row(soNow >= 3 && soNow <= 20, tx('Tải ngang (stepover)', 'Radial load (stepover)'), `${fmt(soNow, 1)} % D`, tx('Adaptive 3–20 % Ø dao', 'Adaptive 3–20 % of tool Ø')));
    else if (r.so[1]) rows.push(row(soNow >= r.so[0] * 100 - .5 && soNow <= r.so[2] * 100 + .5, tx('Bước ngang (stepover)', 'Stepover'), `${f(op.stepover)} ${lu} = ${fmt(soNow, 0)} % D`, `${tx('nên', 'aim')} ${fmt(r.so[0] * 100, 0)}–${fmt(r.so[2] * 100, 0)} % · ${f(r.D * r.so[1])} ${lu}`));
    rows.push(row(sdNow <= r.sd[2] + 1e-6 && sdNow >= Math.min(r.sd[0], r.sd[1]) * .5, tx('Bước xuống (stepdown)', 'Stepdown'), `${f(sdNow)} ${lu} = ${fmt(sdNow / r.D, 2)} × D`, r.ad ? tx(`50–90 % dài lưỡi (${f(r.fl)}) · nên ${f(r.sd[1])}`, `50–90 % of flute length (${f(r.fl)}) · aim ${f(r.sd[1])}`) : tx(`tối đa 1 × D · nên ${f(r.sd[1])}`, `up to 1 × D · aim ${f(r.sd[1])}`)));
    rows.push(row(Math.abs(fzNow - r.fzUse) / r.fzUse < .35, tx('Tiến dao F = S × Z × fz', 'Feed F = RPM × flutes × chip load'), `${op.rpm} × ${r.z} × ${fmt(fzNow / U, U > 1 ? 4 : 3)} = ${fmt(op.feed / U, 1)} ${fu}`, `${tx('nên', 'aim')} ${r.S} × ${r.z} × ${fmt(r.fzUse / U, U > 1 ? 4 : 3)} = ${fmt(r.F / U, 1)}${r.ad && r.rctf > 1.05 ? ` (${tx('bù mỏng phoi', 'chip thinning')} ×${fmt(Math.min(r.rctf, 2.5), 2)})` : ''}`));
    if (['pocket', 'offset2d', 'adaptive', 'rest', 'circular'].includes(op.kind) || op.entry === 'ramp') rows.push(row(op.entry === 'plunge' ? null : ra >= 2 && ra <= 10, tx('Vào dao', 'Entry'), op.entry === 'plunge' ? tx('thẳng xuống', 'plunge') : `${op.entry} · ${fmt(ra, 1)}°${op.entry === 'helix' ? ` · Ø${f((+op.helixR || r.D * .4) * 2)}` : ''}`, tx(`ramp/helix 3–10° (${r.hard ? 'thép/inox 3°' : 'nhôm 5°'}), Ø helix ≈ 0.8 D, F vào = 50 % F`, `ramp/helix 3–10° (${r.hard ? 'steel 3°' : 'aluminium 5°'}), helix Ø ≈ 0.8 D, entry F = 50 % F`)));
    rows.push(row(null, tx('Góc nhọn', 'Sharp corners'), `${op.cornerF ?? 70} % F`, tx('giảm tiến dao khi đổi hướng > 60°', 'feed reduced where the path turns > 60°')));
    if (op.kind === 'pocket') rows.push(row(null, tx('Chiến lược', 'Strategy'), op.strategy === 'zigzag' ? tx('Song song (zigzag)', 'Parallel (zigzag)') : tx('Offset theo biên', 'Offset (contour-parallel)'), tx('Offset: vách & đảo chi tiết · Song song: vùng rộng, mở', 'Offset: walls & islands · Parallel: broad, open areas')));
    return `<div class="pcard cutfx" style="padding:10px;margin-top:10px"><b>${icon('calc')} ${tx('Công thức cắt', 'Cutting formulas')} · ${esc(r.mat.n)}</b><div class="scroll"><table class="tbl" style="font-size:12.5px;margin-top:6px"><tbody>${rows.join('')}</tbody></table></div>
      <div class="row gap wrap" style="margin-top:8px"><button class="btn sm" data-cutfx="${op.id}">${icon('check')}${tx('Áp dụng giá trị khuyến nghị', 'Apply recommended values')}</button><span class="hint" style="margin:0">S ${r.S} ${tx('v/ph', 'rpm')} (${tx('máy tối đa', 'machine max')} ${r.M.rpm || '—'})</span></div></div>`;
  },
  apply(op) {
    const r = this.rec(op); if (!r) return; const k = op.kind;
    editSec(LANG === 'en' ? 'Apply recommended cutting data' : 'Áp dụng chế độ cắt khuyến nghị', ['setups'], () => {
      op.rpm = r.S; op.feed = Math.round(r.F); op.plunge = Math.round(Math.max(r.F * .3, 50)); op.rampAng = r.ramp; op.cornerF = 70;
      if (r.ad) { op.load = 10; op.stepdown = +r.sd[1].toFixed(2); } else if (r.so[1]) op.stepover = +(r.D * r.so[1]).toFixed(2);
      if (!r.ad) op.stepdown = +r.sd[1].toFixed(2);
      if (['pocket', 'offset2d', 'adaptive', 'rest'].includes(k)) { if (op.entry === 'plunge') op.entry = 'helix'; op.helixR = +(r.D * .4).toFixed(2); }
    });
    toast(LANG === 'en' ? 'Recommended values applied — regenerate the toolpath' : 'Đã áp dụng — tạo lại đường chạy', 'ok');
  },
  // corner slow-down + formula checks on every generated path
  post(op, r) {
    if (!r || r.err || !r.moves || !this.KINDS.includes(op.kind)) return r;
    const pc = (op.cornerF ?? 70) / 100; let mv = r.moves;
    if (pc < .999 && op.kind !== 'face') { // slow only the stretch near a sharp corner (≈ tool radius each side), never compounded
      const T = CAMX.tool(op.tool), L = Math.max(.5, (T?.d || 6) / 2), src = mv, corner = new Set();
      for (let i = 1; i < src.length - 1; i++) { const a = src[i - 1], b = src[i], c = src[i + 1]; if (b.t !== 1 || c.t !== 1 || Math.abs(a.z - b.z) > 1e-6 || Math.abs(b.z - c.z) > 1e-6) continue; const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y, lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); if (lu < 1e-6 || lv < 1e-6) continue; if ((ux * vx + uy * vy) / (lu * lv) < .5) corner.add(i); }
      if (corner.size) { mv = [src[0]]; for (let i = 1; i < src.length; i++) { const a = src[i - 1], b = src[i]; if (b.t !== 1) { mv.push(b); continue; } const F0 = b.f || op.feed, Fs = Math.round(F0 * pc), len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), endC = corner.has(i), startC = corner.has(i - 1);
        if (!endC && !startC) { mv.push(b); continue; }
        if (len <= 2.5 * L) { mv.push({ ...b, f: Fs }); continue; }
        const at = d => ({ ...b, x: a.x + (b.x - a.x) * d / len, y: a.y + (b.y - a.y) * d / len, z: a.z + (b.z - a.z) * d / len });
        if (startC) mv.push({ ...at(L), f: Fs });
        if (endC) { mv.push({ ...at(len - L), f: F0 }); mv.push({ ...b, f: Fs }); } else mv.push({ ...b, f: F0 }); } } }
    const rc = this.rec(op), notes = (r.notes || []).slice(), tx = this.tx;
    if (rc) { const soP = rc.ad ? +op.load : (+op.stepover / rc.D) * 100;
      if (!rc.ad && rc.so[1] && soP > 55) notes.push(tx(`⚠ Stepover ${fmt(soP, 0)} % D — lớn hơn 50 %, dao chịu tải cao`, `⚠ Stepover ${fmt(soP, 0)} % D — above 50 %, heavy tool load`));
      if (rc.ad && (soP < 3 || soP > 20)) notes.push(tx(`⚠ Tải adaptive ${fmt(soP, 1)} % — nên 3–20 %`, `⚠ Adaptive load ${fmt(soP, 1)} % — keep 3–20 %`));
      if (!rc.ad && +op.stepdown > rc.D * 1.01 && op.kind !== 'face') notes.push(tx(`⚠ Stepdown ${fmt(op.stepdown / rc.D, 2)} × D — tối đa 1 × D cho hốc 2D`, `⚠ Stepdown ${fmt(op.stepdown / rc.D, 2)} × D — max 1 × D for 2D pockets`));
      if (rc.ad && +op.stepdown > rc.fl * .9) notes.push(tx('⚠ Stepdown vượt 90 % chiều dài lưỡi', '⚠ Stepdown exceeds 90 % of flute length'));
      if (op.entry !== 'plunge' && (+op.rampAng > 10 || +op.rampAng < 2)) notes.push(tx('⚠ Góc ramp/helix nên 3–10°', '⚠ Ramp/helix angle should be 3–10°')); }
    return { ...r, moves: mv, notes };
  },
};
{ const _g = CAM.gen.bind(CAM); CAM.gen = function (op, setup) { return CUTFX.post(op, _g(op, setup)); }; }
{ const _o = UI.opHTML.bind(UI); UI.opHTML = function (s) { let h = _o(s); const op = this.curOp?.(); if (op && this.opTab === 'passes' && CUTFX.KINDS.includes(op.kind)) { const i = h.indexOf('<div class="wearcalc'); const c = CUTFX.html(op); h = i > 0 ? h.slice(0, i) + c + h.slice(i) : h + c; } return h; }; }
document.addEventListener('click', e => { const b = e.target.closest?.('[data-cutfx]'); if (!b) return; const s = CAMX.setup(), op = s.ops.find(o => o.id === b.dataset.cutfx); if (op) CUTFX.apply(op); });
if (typeof OPF !== 'undefined') OPF.push(F_('lead', 'rampAng', 'Góc ramp / helix (°)', 'num', ['pocket', 'offset2d', 'adaptive', 'rest', 'circular', 'contour']), F_('passes', 'cornerF', 'Tiến dao ở góc nhọn (% F)', 'num', CUTFX.KINDS));
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Góc ramp / helix (°)': 'Ramp / helix angle (°)', 'Tiến dao ở góc nhọn (% F)': 'Feed in sharp corners (% F)', 'Offset theo biên': 'Offset', 'Song song (zigzag)': 'Parallel (zigzag)' });
