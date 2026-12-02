// EasyCAM — standard inch tool library (common US shop tooling) + unit filter: in IN only inch tools are listed, in MM only metric
'use strict';
const INCHLIB = { NAME: 'Phay inch chuẩn',
  SET() { const L = { t: { lib: this.NAME } }, x = (o = {}) => ({ ...o, t: { lib: this.NAME, ...(o.t || {}) } });
    return [
      ['face', 2, x({ t: { name: 'Dao phay mặt 2" 45° 5 mảnh', z: 5 } })], ['face', 3, x({ t: { name: 'Dao phay mặt 3" 45° 6 mảnh', z: 6, sd: 25.4 } })],
      ...[1 / 8, 3 / 16, 1 / 4, 5 / 16, 3 / 8, 1 / 2, 5 / 8, 3 / 4].map(d => ['flat', d, L]),
      ['flat', 1 / 2, x({ t: { name: 'Phay ngón 1/2" 4F phá thô', z: 4, fl: 25.4 } })], ['flat', 3 / 4, x({ t: { name: 'Phay ngón 3/4" 4F phá thô', z: 4, fl: 38.1 } })], ['flat', 1, x({ t: { name: 'Phay ngón 1" 4F', z: 4, fl: 38.1, sd: 25.4 } })],
      ['bull', 3 / 8, x({ t: { name: 'Phay bo góc 3/8" R.030', cr: .762 } })], ['bull', 1 / 2, x({ t: { name: 'Phay bo góc 1/2" R.030', cr: .762 } })],
      ...[1 / 8, 1 / 4, 3 / 8, 1 / 2].map(d => ['ball', d, L]),
      ['spot', 1 / 4, L], ['spot', 1 / 2, L], ['chamfer', 1 / 4, L], ['chamfer', 1 / 2, L], ['chamfer', 3 / 4, L],
      ...INCH.UNC.map(([n, , , td]) => [td, n]).concat([[1 / 8, '1/8'], [3 / 16, '3/16'], [1 / 4, '1/4'], [3 / 8, '3/8'], [1 / 2, '1/2']]).filter((v, i, a) => a.findIndex(w => Math.abs(w[0] - v[0]) < 1e-4) === i)
        .map(([d, n]) => { const dl = INCH.DRILLS.find(([, v]) => Math.abs(v - d) < 1e-4); return ['drill', d, x({ label: dl ? dl[0] : n })]; }),
      ...INCH.UNC.map(([n, D, tpi]) => ['tap', D, x({ label: n, pitch: +(25.4 / tpi).toFixed(4) })]),
      ['threadmill', 1 / 4, L], ['bore', 1 / 2, x({ t: { name: 'Cán doa móc lỗ 1/2"', z: 1 } })]
    ]; },
  ensure(force) { return STDLIB.ensure(force); }, has() { return P.tools.some(t => t.lib === this.NAME); } };
// standard libraries: milling + turning, inch + metric (common shop tooling)
const STDLIB = {
  L: { mi: 'Phay inch chuẩn', mm: 'Phay mm chuẩn', ti: 'Tiện inch chuẩn', tm: 'Tiện mm chuẩn' },
  num() { return Math.max(0, ...P.tools.map(x => +x.num || 0)) + 1; },
  // generic maker (d in mm); mill tools get S/F from the material table
  mk(type, d, o, lib, u) {
    const lathe = LATHE_TYPES.includes(type), t = { id: uid('t'), num: this.num(), type, name: o.name, d, cr: 0, ang: 0, fl: lathe ? 12 : d * 2.5, sd: lathe ? (u === 'in' ? 25.4 : 25) : d, oal: lathe ? 150 : Math.max(50, d * 6), stick: lathe ? 40 : Math.max(25, d * 3.5), z: lathe ? 1 : 3, pitch: 0, holder: u === 'in' ? 'CAT40 ER32' : 'BT40 ER32', coat: lathe ? 'CVD' : 'AlTiN', mat: 'Carbide', rpm: 8000, feed: 1000, plunge: 300, lib, u, ...o };
    if (!lathe && !o.rpm) Object.assign(t, INCH.feeds(t)); P.tools.push(t); return t;
  },
  millMM() { const L = this.L.mm, o = [];
    o.push(['face', 50, { name: 'Dao phay mặt Ø50 45° 5 mảnh', z: 5, fl: 6, sd: 22, stick: 45, coat: 'Insert', holder: 'BT40 Shell mill' }], ['face', 80, { name: 'Dao phay mặt Ø80 45° 6 mảnh', z: 6, fl: 6, sd: 27, stick: 50, coat: 'Insert', holder: 'BT40 Shell mill' }]);
    [2, 3, 4, 5, 6, 8, 10, 12, 16, 20].forEach(d => o.push(['flat', d, { name: `Phay ngón Ø${d} 3F` }]));
    [10, 12, 16, 20].forEach(d => o.push(['flat', d, { name: `Phay ngón Ø${d} 4F phá thô`, z: 4, fl: d * 2 }]));
    [[6, .5], [10, 1], [12, 1]].forEach(([d, r]) => o.push(['bull', d, { name: `Phay bo góc Ø${d} R${r}`, cr: r, z: 4 }]));
    [2, 4, 6, 8, 10, 12].forEach(d => o.push(['ball', d, { name: `Phay cầu Ø${d} 2F`, cr: d / 2, z: 2 }]));
    [6, 10].forEach(d => o.push(['spot', d, { name: `Khoan tâm Ø${d} 90°`, ang: 90, z: 2, fl: 4 }]));
    [6, 10, 16].forEach(d => o.push(['chamfer', d, { name: `Vát mép Ø${d} 90°`, ang: 90, z: 4, fl: 5 }]));
    [2.5, 3, 3.3, 4, 4.2, 5, 5.5, 6, 6.6, 6.8, 8, 8.5, 9, 10, 10.2, 11, 12, 14].forEach(d => o.push(['drill', d, { name: `Mũi khoan Ø${d}`, ang: 118, z: 2, fl: d * 6, holder: 'BT40 ER25', coat: 'TiN' }]));
    [[3, .5], [4, .7], [5, .8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [16, 2]].forEach(([d, p]) => o.push(['tap', d, { name: `Taro M${d}×${p}`, pitch: p, z: 3, fl: d * 2.2, sd: d * .8, coat: 'TiN', mat: 'HSS-E', holder: 'BT40 Tap chuck', rpm: Math.round(6000 / d), feed: Math.round(6000 / d * p), plunge: Math.round(6000 / d * p) }]));
    o.push(['threadmill', 6, { name: 'Phay ren Ø6 P1.25 (M8+)', pitch: 1.25 }], ['threadmill', 8, { name: 'Phay ren Ø8 P1.5 (M10+)', pitch: 1.5 }]);
    o.push(['bore', 12, { name: 'Bar móc lỗ Ø12', z: 1, coat: 'Insert', holder: 'BT40 Boring head' }], ['bore', 20, { name: 'Bar móc lỗ Ø20', z: 1, coat: 'Insert', holder: 'BT40 Boring head' }]);
    return o.map(a => [...a, L, 'mm']); },
  millIN() { let k = 0; INCHLIB.SET().forEach(([type, d, ex]) => { const name = ex.t?.name; if (P.tools.some(t => t.type === type && Math.abs(t.d - d * 25.4) < .01 && (!name || t.name === name) && (type !== 'tap' || t.name.includes(ex.label)))) return; INCH.make(type, d, ex); k++; }); return k; },
  lathe(u) { const inch = u === 'in', L = inch ? this.L.ti : this.L.tm, o = [], R = (mm, i) => inch ? i * 25.4 : mm, nm = (m, i) => inch ? i : m;
    const T = (type, name, o2) => o.push([type, o2.d, { name, ...o2 }]);
    T('turn', nm('Tiện ngoài thô CNMG 120408', 'Tiện ngoài thô CNMG 432'), { d: 12.7, cr: R(.8, 1 / 32), ang: 80, holder: inch ? 'MCLNR 16-4D' : 'PCLNR 2525M12', coat: 'CVD', rpm: 220, feed: 300, plunge: 100 });
    T('turn', nm('Tiện ngoài tinh CNMG 120404', 'Tiện ngoài tinh CNMG 431'), { d: 12.7, cr: R(.4, 1 / 64), ang: 80, holder: inch ? 'MCLNR 16-4D' : 'PCLNR 2525M12', coat: 'CVD', rpm: 260, feed: 150, plunge: 60 });
    T('turn', nm('Tiện ngoài DNMG 150608', 'Tiện ngoài DNMG 432'), { d: 12.7, cr: R(.8, 1 / 32), ang: 55, holder: inch ? 'MDJNR 16-4D' : 'PDJNR 2525M15', coat: 'CVD', rpm: 230, feed: 250, plunge: 80 });
    T('turn', nm('Tiện biên dạng VNMG 160404', 'Tiện biên dạng VNMG 331'), { d: 9.525, cr: R(.4, 1 / 64), ang: 35, holder: inch ? 'MVJNR 16-3D' : 'PVJNR 2525M16', coat: 'PVD', rpm: 250, feed: 150, plunge: 60 });
    T('turn', nm('Tiện ngoài WNMG 080408', 'Tiện ngoài WNMG 432'), { d: 12.7, cr: R(.8, 1 / 32), ang: 80, holder: inch ? 'MWLNR 16-4D' : 'PWLNR 2525M08', coat: 'CVD', rpm: 220, feed: 280, plunge: 90 });
    (inch ? [[.062, '.062"'], [.094, '.094"'], [.125, '.125"']] : [[2, '2mm'], [3, '3mm'], [4, '4mm']]).forEach(([w, l]) => T('groove', `Tiện rãnh ngoài ${l}`, { d: inch ? w * 25.4 : w, cr: R(.2, .008), holder: inch ? 'MGEHR 1616' : 'MGEHR 2525', coat: 'PVD', rpm: 150, feed: 80, plunge: 60 }));
    T('groove', nm('Tiện rãnh trong 3mm', 'Tiện rãnh trong .094"'), { d: R(3, .094), cr: R(.2, .008), holder: inch ? 'MGIVR 16' : 'MGIVR 2016', coat: 'PVD', rpm: 120, feed: 60, plunge: 40, sd: R(20, .75) });
    T('lthread', nm('Tiện ren ngoài 60° 16ER AG60', 'Tiện ren ngoài 60° 16ER AG60 (UN)'), { d: 6, ang: 60, pitch: inch ? 25.4 / 13 : 1.5, holder: inch ? 'SER 1616 H16' : 'SER 2525 M16', coat: 'PVD', rpm: 900, feed: 1350 });
    T('lthread', nm('Tiện ren trong 60° 16IR AG60', 'Tiện ren trong 60° 16IR AG60 (UN)'), { d: 6, ang: 60, pitch: inch ? 25.4 / 13 : 1.5, holder: inch ? 'SNR 0750 R16' : 'SNR 0020 R16', coat: 'PVD', rpm: 700, feed: 1050, sd: R(20, .75) });
    (inch ? [[.094, '.094"'], [.125, '.125"']] : [[2, '2mm'], [3, '3mm']]).forEach(([w, l]) => T('part', `Cắt đứt ${l}`, { d: inch ? w * 25.4 : w, fl: R(20, .8), holder: inch ? 'Blade 1"' : 'Blade 26mm', coat: 'PVD', rpm: 120, feed: 50, plunge: 40 }));
    T('lbore', nm('Tiện lỗ CCMT 060204 S10 (lỗ ≥ 12)', 'Tiện lỗ CCMT 21.51 bar 3/8" (lỗ ≥ .500")'), { d: R(6.35, .25), cr: R(.4, 1 / 64), ang: 80, sd: R(10, .375), holder: inch ? 'A06-SCLCR2' : 'S10K-SCLCR06', coat: 'PVD', rpm: 180, feed: 100, plunge: 40 });
    T('lbore', nm('Tiện lỗ CCMT 09T304 S16 (lỗ ≥ 20)', 'Tiện lỗ CCMT 32.51 bar 3/4" (lỗ ≥ 1.0")'), { d: R(9.525, .375), cr: R(.4, 1 / 64), ang: 80, sd: R(16, .75), holder: inch ? 'A12-SCLCR3' : 'S16Q-SCLCR09', coat: 'PVD', rpm: 200, feed: 120, plunge: 50 });
    T('lbore', nm('Tiện lỗ DCMT 11T304 S25 (lỗ ≥ 32)', 'Tiện lỗ DCMT 32.51 bar 1" (lỗ ≥ 1.25")'), { d: R(9.525, .375), cr: R(.4, 1 / 64), ang: 55, sd: R(25, 1), holder: inch ? 'A16-SDUCR3' : 'S25T-SDUCR11', coat: 'PVD', rpm: 200, feed: 120, plunge: 50 });
    return o.map(a => [...a, L, u]); },
  sets(u) { return u === 'in' ? [[this.L.mi, () => this.millIN()], [this.L.ti, () => this.lathe('in')]] : [[this.L.mm, () => this.millMM()], [this.L.tm, () => this.lathe('mm')]]; },
  // create the libraries for the current unit once (deleted libraries are not re-created unless forced)
  ensure(force) {
    P.tools.forEach(t => { if (t.lib === 'Inch chuẩn') t.lib = this.L.mi; });
    P.libDone = P.libDone || {}; if (P._inchLibDone || P.tools.some(t => t.lib === this.L.mi)) P.libDone[this.L.mi] = 1;
    const u = INCH.on() ? 'in' : 'mm'; let n = 0, libs = [];
    this.sets(u).forEach(([lib, fn]) => { if (!force && P.libDone[lib]) return; let k = 0;
      const r = fn(); if (typeof r === 'number') k = r; else r.forEach(([type, d, o, L, uu]) => { if (P.tools.some(t => t.type === type && Math.abs(t.d - d) < .01 && t.name === o.name)) return; this.mk(type, d, { ...o }, L, uu); k++; });
      P.libDone[lib] = 1; if (k) { n += k; libs.push(lib); } });
    if (n) { try { changed(); } catch (e) { } setTimeout(() => toast(LANG === 'en' ? `Created ${n} standard tools: ${libs.join(', ')}` : `Đã tạo ${n} dao chuẩn: ${libs.join(', ')}`, 'ok', 3500), 60); }
    return n;
  },
  // delete a whole library (tools still used by an operation are kept)
  del(lib) {
    const used = new Set(P.setups.flatMap(s => s.ops.map(o => o.tool))), all = P.tools.filter(t => t.lib === lib), keep = all.filter(t => used.has(t.id));
    editSec(LANG === 'en' ? 'Delete library' : 'Xoá thư viện', ['tools'], () => { P.tools = P.tools.filter(t => t.lib !== lib || used.has(t.id)); keep.forEach(t => delete t.lib); });
    P.libDone = P.libDone || {}; P.libDone[lib] = 1;
    toast(LANG === 'en' ? `Deleted library “${lib}”: ${all.length - keep.length} tools${keep.length ? ` · kept ${keep.length} in use` : ''}` : `Đã xoá thư viện “${lib}”: ${all.length - keep.length} dao${keep.length ? ` · giữ ${keep.length} dao đang dùng` : ''}`, 'ok', 4000);
  }
};
// tool lists follow the unit: IN → inch tools only, MM → metric only (lathe / probe always). keepId stays listed.
function toolsU(list, keepId, strict) {
  const inch = INCH.on();
  return list.filter(t => t.id === keepId || (!strict && t.type === 'probe') || INCH.isInch(t) === inch);
}
{ const _s = UI.setWs.bind(UI); UI.setWs = function (...a) { try { INCHLIB.ensure(); } catch (e) { console.warn(e); } return _s(...a); }; }
// library page: unit chip + rebuild inch library
{ const _r = Lib.render.bind(Lib); Lib.render = function () { _r(); const bar = document.querySelector('.libmain .chips'); if (!bar) return; const inch = INCH.on(), tx = (v, e) => LANG === 'en' ? e : v;
    const shown = toolsU(P.tools, null, true).length, p = document.querySelector('.libhead .mut'); if (p && !this.allU) p.innerHTML = tx(`${shown} dao ${inch ? 'inch' : 'mm'} (trong ${P.tools.length}) · chạm để sửa`, `${shown} ${inch ? 'inch' : 'metric'} tools (of ${P.tools.length}) · tap to edit`);
    bar.insertAdjacentHTML('afterend', `<div class="chips scroll" style="margin-top:6px"><button class="chip ${!this.allU ? 'on' : ''}" data-allu="0">${inch ? tx('Chỉ dao inch', 'Inch tools only') : tx('Chỉ dao mm', 'Metric tools only')}</button><button class="chip ${this.allU ? 'on' : ''}" data-allu="1">${tx('Mọi đơn vị', 'All units')}</button><button class="chip" data-inchlib="1">↻ ${tx(`Thư viện chuẩn ${inch ? 'inch' : 'mm'} (phay + tiện)`, `Standard ${inch ? 'inch' : 'metric'} libraries (mill + lathe)`)}</button></div><p class="hint" style="margin:4px 2px 0">${tx('Bấm giữ chip 📁 thư viện để xoá thư viện đó.', 'Press and hold a 📁 library chip to delete that library.')}</p>`);
    document.querySelectorAll('[data-allu]').forEach(b => b.onclick = () => { this.allU = b.dataset.allu === '1'; this.render(); });
    const ib = document.querySelector('[data-inchlib]'); if (ib) ib.onclick = () => { const n = INCHLIB.ensure(true); if (!n) toast(LANG === 'en' ? 'Standard libraries are complete' : 'Thư viện chuẩn đã đủ', 'info'); this.libF = null; this.render(); };
    // library chips: only libraries that have tools in this unit; press & hold to delete
    document.querySelectorAll('[data-libf]').forEach(c => { const lib = c.dataset.libf; if (!lib) return;
      if (!this.allU && !toolsU(P.tools, null, true).some(t => t.lib === lib)) { c.remove(); return; }
      let tm = null, fired = false; const cancel = () => { clearTimeout(tm); c.classList.remove('holding'); };
      c.addEventListener('pointerdown', () => { fired = false; c.classList.add('holding'); tm = setTimeout(() => { fired = true; cancel(); navigator.vibrate?.(30); this.libDelDlg(lib); }, 600); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => c.addEventListener(ev, cancel));
      c.addEventListener('click', e => { if (fired) { e.stopImmediatePropagation(); e.preventDefault(); fired = false; } }, true);
      c.addEventListener('contextmenu', e => e.preventDefault()); });
  }; }
Lib.libDelDlg = function (lib) { const tx = (v, e) => LANG === 'en' ? e : v, all = P.tools.filter(t => t.lib === lib), used = new Set(P.setups.flatMap(s => s.ops.map(o => o.tool))), nu = all.filter(t => used.has(t.id)).length;
  const d = UI.modal(`<h3>${icon('trash')}${tx('Xoá thư viện', 'Delete library')} “${esc(lib)}”?</h3><p>${tx(`Xoá ${all.length - nu} dao trong thư viện này.`, `Deletes ${all.length - nu} tools in this library.`)}${nu ? `<br><span class="mut">${tx(`Giữ lại ${nu} dao đang được nguyên công dùng.`, `Keeps ${nu} tools that operations still use.`)}</span>` : ''}</p><p class="hint">${tx('Hoàn tác được bằng nút ↶. Tạo lại bằng “↻ Thư viện chuẩn”.', 'Undo with ↶. Re-create with “↻ Standard libraries”.')}</p><div class="row gap" style="justify-content:flex-end"><button class="btn ghost" id="ldC">${tx('Huỷ', 'Cancel')}</button><button class="btn danger" id="ldOk">${icon('trash')}${tx('Xoá', 'Delete')}</button></div>`);
  d.querySelector('#ldC').onclick = () => UI.closeModal(); d.querySelector('#ldOk').onclick = () => { UI.closeModal(); STDLIB.del(lib); if (Lib.libF === lib) Lib.libF = null; Lib.render(); }; };
// turning ops pick lathe tools of the current unit
{ const _n = window.newOp; window.newOp = function (kind, setup, tools) { if (tools || !OPK[kind] || OPK[kind].g !== 'turn') return _n(kind, setup, tools); const m = toolsU(P.tools).filter(t => OPK[kind].tools.includes(t.type)); return _n(kind, setup, m.length ? m : undefined); }; }
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Phay inch chuẩn': 'Mill inch standard', 'Phay mm chuẩn': 'Mill metric standard', 'Tiện inch chuẩn': 'Lathe inch standard', 'Tiện mm chuẩn': 'Lathe metric standard', 'Inch chuẩn': 'Standard inch', 'Chỉ dao inch': 'Inch tools only', 'Chỉ dao mm': 'Metric tools only', 'Mọi đơn vị': 'All units' });
// MM mode: new operations and Auto pick metric tools first
{ const _n = window.newOp; window.newOp = function (kind, setup, tools) { if (INCH.on() || tools || !OPK[kind]) return _n(kind, setup, tools); const m = toolsU(P.tools).filter(t => OPK[kind].tools.includes(t.type)); return _n(kind, setup, m.length ? m : undefined); }; }
if (typeof Auto !== 'undefined') { const _p = Auto.pickTool.bind(Auto); Auto.pickTool = function (...a) { if (INCH.on()) return _p(...a); const all = P.tools; P.tools = toolsU(all); let t; try { t = _p(...a); } finally { const add = P.tools.filter(x => !all.includes(x)); P.tools = all; all.push(...add); } return t; }; }
