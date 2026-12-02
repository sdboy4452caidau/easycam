// EasyCAM — shop-floor extras: Renishaw work-offset probing + automatic tool setting, real machine-time model for quotes,
// setup sheet with a picture of every operation and a QR code of the tool list.
'use strict';
// ---------- Renishaw probing ----------
Object.assign(OPK, {
  probewcs: { n: 'Probe WCS (Renishaw)', vi: 'Đo dò đặt gốc (Renishaw)', ic: 'probe', g: 'probe', tools: ['probe'] },
  toolset: { n: 'Tool setter (Renishaw)', vi: 'Đo dao tự động (Renishaw)', ic: 'probe', g: 'probe', tools: Object.keys(TOOL_TYPES).filter(k => !LATHE_TYPES.includes(k)) }
});
{
  const K = ['probewcs'];
  OPF.push(F_('geo', 'pcyc', 'Chu trình đo', 'sel', K, { opts: { z: 'Mặt Z (đỉnh phôi)', bore: 'Tâm lỗ tròn', boss: 'Tâm trụ tròn', pocketX: 'Tâm hốc theo X', pocketY: 'Tâm hốc theo Y', webX: 'Tâm gân theo X', webY: 'Tâm gân theo Y', corner: 'Góc ngoài XY' } }),
    F_('geo', 'px', 'Điểm đo X (mm)', 'num', K), F_('geo', 'py', 'Điểm đo Y (mm)', 'num', K), F_('geo', 'pd', 'Kích thước danh nghĩa (mm)', 'num', K), F_('geo', 'pdep', 'Sâu chạm cạnh (mm)', 'num', K),
    F_('geo', 'pwcs', 'Ghi vào gốc', 'sel', K, { opts: { G54: 'G54', G55: 'G55', G56: 'G56', G57: 'G57', G58: 'G58', G59: 'G59' } }),
    F_('geo', 'tsMode', 'Đo dao', 'sel', ['toolset'], { opts: { len: 'Chiều dài', lendia: 'Chiều dài + đường kính', broken: 'Kiểm tra gãy dao' } }), F_('geo', 'tsAll', 'Đo mọi dao trong thiết lập', 'bool', ['toolset']));
  ['px', 'py', 'pd', 'pdep'].forEach(k => OPF_LEN.add(k));
  const _n = window.newOp; window.newOp = function (kind, setup, tools) { const o = _n(kind, setup, tools), s = setup || CAMX.setup();
    if (kind === 'probewcs') { let c = { x: 0, y: 0 }; try { const S = CAMX.stock(s); c = { x: +((S.x0 + S.x1) / 2).toFixed(3), y: +((S.y0 + S.y1) / 2).toFixed(3) }; } catch (e) { } Object.assign(o, { picks: { src: 'none' }, pcyc: 'z', px: c.x, py: c.y, pd: 20, pdep: 5, pwcs: s.wcs || 'G54', feed: 100 }); }
    if (kind === 'toolset') Object.assign(o, { picks: { src: 'none' }, tsMode: 'len', tsAll: true });
    return o; };
  const S_ = w => +(String(w || 'G54').match(/G5(\d)/)?.[1] || 4) - 3; // G54 → S1
  const chk = (LANG, post) => { const t = LANG === 'en' ? 'CHECK MACRO NUMBERS AND ARGUMENTS WITH THE MACHINE' : 'KIEM TRA SO MACRO VA THAM SO VOI MAY'; return post === 'siemens' || post === 'heidenhain' ? '; ' + t : `(${t})`; }, sg = v => (String(v).startsWith('-') ? '' : '+') + v;
  GEN.probewcs = function (op, T, H) {
    const B = new PathB(H, op), x = +op.px || 0, y = +op.py || 0, ez = H.m.z1, d = Math.max(1, +op.pd || 20), dep = Math.max(1, +op.pdep || 5), cyc = op.pcyc || 'z';
    B.rapid(x, y, H.clear); B.rapid(x, y, ez + 5);
    if (cyc === 'z') { B.push(3, x, y, ez - 2, op.feed || 100); B.push(0, x, y, ez + 5); }
    else { const pts = { bore: [[1, 0], [-1, 0], [0, 1], [0, -1]], boss: [[1, 0], [-1, 0], [0, 1], [0, -1]], pocketX: [[1, 0], [-1, 0]], pocketY: [[0, 1], [0, -1]], webX: [[1, 0], [-1, 0]], webY: [[0, 1], [0, -1]], corner: [[1, 0], [0, 1]] }[cyc] || [];
      const zt = ['boss', 'webX', 'webY', 'corner'].includes(cyc) ? ez - dep : ez - dep, r = d / 2;
      if (!['boss', 'webX', 'webY', 'corner'].includes(cyc)) B.push(3, x, y, zt, op.feed || 100);
      pts.forEach(([a, b]) => { const out = ['boss', 'webX', 'webY'].includes(cyc), px = x + a * (out ? r + 6 : r - 2), py = y + b * (out ? r + 6 : r - 2);
        if (out || cyc === 'corner') { B.push(0, px, py, ez + 5); B.push(3, px, py, zt, op.feed || 100); B.push(3, x + a * r, y + b * r, zt, op.feed || 100); B.push(3, px, py, zt, op.feed || 100); B.push(0, px, py, ez + 5); }
        else { B.push(3, x + a * r, y + b * r, zt, op.feed || 100); B.push(3, x, y, zt, op.feed || 100); } });
      B.push(0, x, y, ez + 5); }
    B.retract();
    const sN = S_(op.pwcs), z = ez - dep;
    B.raw = (post, n, fF, O) => { const X = n(x - O.x), Y = n(y - O.y), Zs = n(ez + 5 - O.z), Zt = n((cyc === 'z' ? ez - 2 : z) - O.z), D = n(d), F = fF ? fF(op.feed || 100) : Math.round(op.feed || 100);
      if (post === 'siemens') return [`; RENISHAW / SINUMERIK - ${cyc} -> ${op.pwcs}`, `G0 X${X} Y${Y}`, `G0 Z${Zs}`, cyc === 'z' ? `; CYCLE978 - SURFACE Z${Zt} -> ${op.pwcs}` : cyc === 'corner' ? `; CYCLE961 - CORNER -> ${op.pwcs}` : `; CYCLE977 - ${cyc.toUpperCase()} D${D} -> ${op.pwcs}`, chk(LANG, post), 'M0'];
      if (post === 'heidenhain') { const q = { z: 'TCH PROBE 417 DATUM IN TS AXIS', bore: 'TCH PROBE 412 DATUM INSIDE CIRCLE', boss: 'TCH PROBE 413 DATUM OUTSIDE CIRCLE', pocketX: 'TCH PROBE 408 SLOT CENTER REF PT', pocketY: 'TCH PROBE 408 SLOT CENTER REF PT', webX: 'TCH PROBE 409 RIDGE CENTER REF PT', webY: 'TCH PROBE 409 RIDGE CENTER REF PT', corner: 'TCH PROBE 414 DATUM INSIDE CORNER' }[cyc];
        return [chk(LANG, post), `; RENISHAW / TNC -> ${op.pwcs}`, `${q} ~`, `  Q321=${sg(X)} ;CENTER 1ST AXIS ~`, `  Q322=${sg(Y)} ;CENTER 2ND AXIS ~`, ...(cyc === 'z' ? [] : [`  Q262=${sg(D)} ;NOMINAL SIZE ~`, `  Q261=${sg(n(z - O.z))} ;MEASURING HEIGHT ~`]), `  Q305=${sN} ;NUMBER IN TABLE`]; }
      const L = [chk(LANG, post), `G65 P9832 ${LANG === 'en' ? '(SPINDLE PROBE ON)' : '(BAT DAU DO)'}`, `G65 P9810 X${X} Y${Y} F${F} ${LANG === 'en' ? '(PROTECTED MOVE)' : '(DI CHUYEN CO BAO VE)'}`, `G65 P9810 Z${Zs} F${F}`];
      if (cyc === 'z') L.push(`G65 P9811 Z${Zt} S${sN}.`);
      else if (cyc === 'bore') L.push(`G65 P9810 Z${n(z - O.z)} F${F}`, `G65 P9814 D${D} S${sN}.`);
      else if (cyc === 'boss') L.push(`G65 P9814 D${D} Z${n(z - O.z)} S${sN}.`);
      else if (cyc === 'pocketX') L.push(`G65 P9810 Z${n(z - O.z)} F${F}`, `G65 P9812 X${D} S${sN}.`);
      else if (cyc === 'pocketY') L.push(`G65 P9810 Z${n(z - O.z)} F${F}`, `G65 P9812 Y${D} S${sN}.`);
      else if (cyc === 'webX') L.push(`G65 P9812 X${D} Z${n(z - O.z)} S${sN}.`);
      else if (cyc === 'webY') L.push(`G65 P9812 Y${D} Z${n(z - O.z)} S${sN}.`);
      else if (cyc === 'corner') L.push(`G65 P9815 X${X} Y${Y} I${n(6)} J${n(6)} S${sN}.`);
      L.push(`G65 P9810 Z${Zs} F${F}`, `G65 P9833 ${LANG === 'en' ? '(SPINDLE PROBE OFF)' : '(TAT DAU DO)'}`); return L; };
    B.notes.push(LANG === 'en' ? `Renishaw ${cyc} → ${op.pwcs} (Inspection Plus 9810–9815 · CYCLE97x · TCH PROBE 4xx)` : `Renishaw ${cyc} → ${op.pwcs} (Inspection Plus 9810–9815 · CYCLE97x · TCH PROBE 4xx)`);
    return B;
  };
  GEN.toolset = function (op, T, H) {
    const B = new PathB(H, op), s = CAM._gs || CAMX.setup(), list = op.tsAll ? [...new Map(s.ops.filter(o => o.on && o.id !== op.id && OPK[o.kind]?.g !== 'probe').map(o => [o.tool, CAMX.tool(o.tool)])).values()].filter(Boolean) : [T];
    if (!list.length) list.push(T);
    const m = op.tsMode || 'len';
    B.raw = (post, n) => { const L = [];
      list.forEach((t, i) => { if (i > 0 || t.id !== T.id) L.push(post === 'siemens' ? `T="${ascii(t.name)}" D1` : post === 'heidenhain' ? `TOOL CALL ${t.num} Z` : `T${t.num} M06`, ...(post === 'siemens' || post === 'heidenhain' ? (post === 'siemens' ? ['M6'] : []) : []));
        if (post === 'siemens') L.push(`; CYCLE982 - ${m === 'broken' ? 'BROKEN TOOL' : m === 'lendia' ? 'LENGTH + RADIUS' : 'LENGTH'} T${t.num}`);
        else if (post === 'heidenhain') L.push(`TCH PROBE ${m === 'broken' ? '483' : m === 'lendia' ? '483' : '481'} ${m === 'lendia' ? 'MEASURE TOOL' : 'CAL. TOOL LENGTH'} ~`, `  Q340=${m === 'broken' ? 2 : 1} ;CHECK ~`, `  Q260=+100 ;CLEARANCE HEIGHT`);
        else if (post === 'haas') L.push(`G65 P9023 A${m === 'broken' ? 22 : m === 'lendia' ? 13 : 12}. T${t.num}. ${m === 'broken' ? '(KIEM TRA GAY)' : '(DO DAO)'}`);
        else L.push(m === 'broken' ? `G65 P9853 T${t.num}.` : `G65 P9852 T${t.num}. B${m === 'lendia' ? 3 : 1}.`); });
      return [chk(LANG, post), ...L]; };
    B.notes.push(LANG === 'en' ? `${list.length} tool(s) on the setter · ${m}` : `${list.length} dao lên đầu đo dao · ${m === 'broken' ? 'kiểm tra gãy' : m === 'lendia' ? 'dài + Ø' : 'chiều dài'}`);
    return B;
  };
  if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Đo dò đặt gốc (Renishaw)': 'Probe WCS (Renishaw)', 'Đo dao tự động (Renishaw)': 'Tool setter (Renishaw)', 'Chu trình đo': 'Probing cycle', 'Mặt Z (đỉnh phôi)': 'Z surface (stock top)', 'Tâm lỗ tròn': 'Bore centre', 'Tâm trụ tròn': 'Boss centre', 'Tâm hốc theo X': 'Pocket centre X', 'Tâm hốc theo Y': 'Pocket centre Y', 'Tâm gân theo X': 'Web centre X', 'Tâm gân theo Y': 'Web centre Y', 'Góc ngoài XY': 'Outside corner XY', 'Điểm đo X (mm)': 'Probe X (mm)', 'Điểm đo Y (mm)': 'Probe Y (mm)', 'Kích thước danh nghĩa (mm)': 'Nominal size (mm)', 'Sâu chạm cạnh (mm)': 'Touch depth (mm)', 'Ghi vào gốc': 'Write to offset', 'Đo dao': 'Measure', 'Chiều dài': 'Length', 'Chiều dài + đường kính': 'Length + diameter', 'Kiểm tra gãy dao': 'Broken tool check', 'Đo mọi dao trong thiết lập': 'Measure every tool in the setup' });
}
// add to the CAM tray
{ const g0 = UI.groups.bind(UI); UI.groups = function () { const G = g0(); if (this.ws === 'cam') { const pr = G.find(g => g.id === 'pr'); if (pr && !pr.items.some(i => i.id === 'op_probewcs')) { const add = k => ({ id: 'op_' + k, n: OPK[k].vi, ic: OPK[k].ic, act: () => this.addOp(k) }); pr.items.push(add('probewcs'), add('toolset')); } } return G; }; }
// ---------- real machine time ----------
const MTIME = {
  par(setup) { const M = MACHINES[setup.machine] || {}, inch = /prototrak/.test(setup.post);
    return { rapid: M.rapid || Math.min(M.feed || 25000, 30000), feedMax: M.feed || 10000, acc: M.acc || (M.axes >= 4 ? 2000 : 2500), tc: M.atc === false ? 45 : (M.tcSec || 4), spin: M.spinSec || 1.2, rot: M.rotDeg || 10800 }; },
  // seconds for one move list, trapezoidal speed profile, full stop at corners > 30°
  moves(m, p) { let t = 0, cut = 0, rap = 0, acc = 0, prevDir = null, prevV = 0;
    for (let i = 1; i < m.length; i++) { const a = m[i - 1], b = m[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz); if (L < 1e-9) continue;
      const v = (b.t === 0 ? p.rapid : Math.min(b.f || 1000, p.feedMax)) / 60, dir = { x: dx / L, y: dy / L, z: dz / L };
      const stop = !prevDir || prevDir.x * dir.x + prevDir.y * dir.y + prevDir.z * dir.z < .866 || Math.abs(v - prevV) / Math.max(v, prevV) > .3;
      let tm = L / v; const ramp = v * v / p.acc;
      if (stop) { if (L >= ramp) tm += v / p.acc; else tm = 2 * Math.sqrt(L / p.acc); acc += tm - L / v; }
      if (b.t === 0) rap += tm; else cut += tm; t += tm; prevDir = dir; prevV = v; }
    return { t, cut, rap, acc }; },
  est(setup) { const p = this.par(setup), ops = setup.ops.filter(o => o.on); let cut = 0, rap = 0, acc = 0, tc = 0, spin = 0, lastT = null;
    ops.forEach(o => { const r = CAM.gen(o, setup); if (r.err) return; const e = this.moves(r.moves || [], p); cut += e.cut; rap += e.rap; acc += e.acc; if (r.T?.id !== lastT) { tc += p.tc; lastT = r.T?.id; } spin += p.spin; });
    const f = (P.mtcal || {})[setup.machine] || 1, sec = (cut + rap + tc + spin) * f;
    return { cut: cut / 60, rap: rap / 60, acc: acc / 60, tc: tc / 60, spin: spin / 60, f, min: sec / 60, raw: (cut + rap + tc + spin) / 60 }; }
};
{
  const cc0 = UI.costCalc.bind(UI);
  UI.costCalc = function (s, stats) { try { if (s.kind !== 'turn') { const e = MTIME.est(s), n = s.ops.filter(o => o.on).length; const k = cc0(s, { ...stats, t: e.min - n * .15 }); k.mt = e; return k; } } catch (e) { console.warn(e); } return cc0(s, stats); };
  const ch0 = UI.costHTML.bind(UI);
  UI.costHTML = function (s, stats) { const h = ch0(s, stats), k = this.costCalc(s, stats), e = k.mt; if (!e) return h; const tx = (v, en) => LANG === 'en' ? en : v, mm = x => fmt(x, 2);
    const box = `<div class="pcard" style="margin-top:8px;padding:10px"><b>${icon('machine')} ${tx('Thời gian máy thật', 'Real machine time')}</b><dl class="kv"><dt>${tx('Cắt (gồm tăng/giảm tốc)', 'Cutting (incl. accel/decel)')}</dt><dd>${mm(e.cut)} ph</dd><dt>${tx('Chạy nhanh G0', 'Rapids G0')}</dt><dd>${mm(e.rap)} ph</dd><dt>${tx('Thay dao', 'Tool changes')}</dt><dd>${mm(e.tc)} ph</dd><dt>${tx('Trục chính lên tốc', 'Spindle start')}</dt><dd>${mm(e.spin)} ph</dd><dt>${tx('Hệ số hiệu chỉnh máy', 'Machine calibration factor')}</dt><dd>×${fmt(e.f, 3)}</dd><dt><b>${tx('Tổng 1 chi tiết', 'Total per part')}</b></dt><dd><b>${mm(e.min)} ph</b></dd></dl>
      <div class="row gap" style="align-items:flex-end"><label style="flex:1">${tx('Thời gian đo thật trên máy (phút)', 'Measured time on the machine (min)')}<input type="number" step="any" id="mtMeas" placeholder="${mm(e.min)}"></label><button class="btn sm" id="mtCal">${icon('check')}${tx('Hiệu chỉnh', 'Calibrate')}</button></div><p class="hint">${tx('Chạy thử 1 chi tiết, nhập thời gian đồng hồ máy — EasyCAM lưu hệ số cho máy này để báo giá sau sát thực tế.', 'Run one part, type the machine cycle time — EasyCAM keeps a factor for this machine so later quotes match reality.')}</p></div>`;
    return h.replace(/(<\/div><\/section>)\s*$/, box + '$1') === h ? h + box : h.replace(/(<\/div><\/section>)\s*$/, box + '$1'); };
  document.addEventListener('click', ev => { if (!ev.target.closest('#mtCal')) return; const s = CAMX.setup(), v = +$('#mtMeas')?.value; if (!(v > 0)) return toast(LANG === 'en' ? 'Type the measured minutes first' : 'Nhập số phút đo được trước', 'err'); const e = MTIME.est(s); P.mtcal = P.mtcal || {}; P.mtcal[s.machine] = +(v / Math.max(1e-6, e.raw)).toFixed(4); changed(); toast((LANG === 'en' ? 'Calibration factor ×' : 'Hệ số hiệu chỉnh ×') + fmt(P.mtcal[s.machine], 3), 'ok'); UI.setWs(UI.ws); });
}
// ---------- setup sheet: picture of every operation + QR code of the tool list ----------
const SHEETX = {
  pic(s, op, r) { const S = CAMX.stock(s), W = 300, Hh = 190, pad = 10, sc = Math.min((W - 2 * pad) / Math.max(1, S.x1 - S.x0), (Hh - 2 * pad) / Math.max(1, S.y1 - S.y0)), X = x => pad + (x - S.x0) * sc, Y = y => Hh - pad - (y - S.y0) * sc;
    let part = ''; try { const ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis); chainsFrom(ents).loops.forEach(l => part += `<path d="M${l.pts.map(p => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('L')}Z" fill="${l.depth % 2 ? '#fff' : '#e9eef3'}" stroke="#7b8794" stroke-width=".8"/>`); } catch (e) { }
    let cut = '', rap = ''; const m = r.moves || []; const step = Math.max(1, Math.floor(m.length / 4000)); let lastP = null;
    for (let i = 0; i < m.length; i += step) { const p = m[i], q = p.q && op.orient && op.orient !== 'none' ? null : p; if (!q) continue; const pt = `${X(q.x).toFixed(1)},${Y(q.y).toFixed(1)}`; if (lastP) (p.t === 0 ? (rap += `M${lastP}L${pt}`) : (cut += `M${lastP}L${pt}`)); lastP = pt; }
    if (r.cycle) r.cycle.holes.forEach(h => cut += `M${(X(h.x) - 4).toFixed(1)},${Y(h.y).toFixed(1)}h8M${X(h.x).toFixed(1)},${(Y(h.y) - 4).toFixed(1)}v8`);
    return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="max-width:${W}px;overflow:hidden"><clipPath id="c${op.id}"><rect width="${W}" height="${Hh}"/></clipPath><g clip-path="url(#c${op.id})"><rect x="${X(S.x0)}" y="${Y(S.y1)}" width="${(S.x1 - S.x0) * sc}" height="${(S.y1 - S.y0) * sc}" fill="#f7f9fb" stroke="#cfd6dd"/>${part}<path d="${rap}" stroke="#f5a524" stroke-width=".6" stroke-dasharray="2 2" fill="none"/><path d="${cut}" stroke="#2f6bff" stroke-width=".9" fill="none"/></g></svg>`; },
  toolText(s) { const tools = [...new Map(s.ops.filter(o => o.on).map(o => [o.tool, CAMX.tool(o.tool)])).values()].filter(Boolean).sort((a, b) => a.num - b.num), inch = P.units === 'in';
    return `EasyCAM | ${P.name} | ${s.name}\n` + tools.map(t => `T${t.num} ${t.name} D${inch ? fmt(t.d / 25.4, 4) + 'in' : fmt(t.d, 2) + 'mm'} stick ${inch ? fmt((t.stick || 0) / 25.4, 3) : fmt(t.stick || 0, 1)} ${t.holder || ''}`).join('\n'); },
  section(s) { const tx = (v, e) => LANG === 'en' ? e : v, ops = s.ops.filter(o => o.on).map(o => ({ o, r: CAM.gen(o, s), T: CAMX.tool(o.tool) })); if (s.kind === 'turn') return '';
    let qr = ''; try { qr = QR.svg(this.toolText(s), 3, 3).replace(/width="\d+" height="\d+"/, 'width="160" height="160"'); } catch (e) { qr = ''; }
    return `<h2>${tx('Hình từng nguyên công', 'Every operation')}</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${ops.map((x, i) => `<div class="card" style="page-break-inside:avoid"><b>${i + 1}. ${esc(x.o.name)}</b><br><small>T${x.T?.num ?? '?'} ${esc(x.T?.name || '')} · S${Math.round(x.o.rpm || 0)} F${Math.round(x.o.feed || 0)}${x.o.orient && x.o.orient !== 'none' ? ` · ${x.o.orient === 'a' ? 'A' + (x.o.idxA || 0) + '°' : '3+2 ' + x.o.orient}` : ''}</small>${x.r.err ? `<p class="bad">${esc(x.r.err)}</p>` : this.pic(s, x.o, x.r)}</div>`).join('')}</div>
      <div class="two" style="margin-top:10px"><div><h2>${tx('Mã QR danh sách dao', 'Tool list QR code')}</h2><div class="card" style="display:flex;gap:12px;align-items:center"><div style="width:160px;flex:0 0 160px">${qr}</div><small style="white-space:pre-line">${esc(this.toolText(s))}</small></div></div><div></div></div>`; }
};
{ const h0 = SheetPDF.html; SheetPDF.html = function (s) { const h = h0.call(SheetPDF, s); try { const sec = SHEETX.section(s); const at = h.indexOf('<div class="two"><div><h2>'), at2 = h.lastIndexOf('<div class="two"><div><h2>'); const i = at2 > at ? at2 : -1; return i > 0 ? h.slice(0, i) + sec + h.slice(i) : h.replace('</body>', sec + '</body>'); } catch (e) { console.warn(e); return h; } }; }
