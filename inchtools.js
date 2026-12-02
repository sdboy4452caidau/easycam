// EasyCAM — inch tooling: when the app is in IN, operations and Auto pick inch-size tools; if the library has none that fit,
// standard inch tools are created automatically and saved to the tool library under the part name. UNC tapped holes are recognised.
'use strict';
const INCH = {
  frac(inch) { const n = Math.round(inch * 64); if (Math.abs(inch * 64 - n) > .02) return fmt(inch, 4) + '"'; let a = n, b = 64; while (a % 2 === 0 && b > 1) { a /= 2; b /= 2; } const w = Math.floor(a / b), r = a % b; return (w ? w + (r ? '-' : '') : '') + (r ? `${r}/${b}` : '') + '"'; },
  isInch(t) { if (t.u) return t.u === 'in'; if (LATHE_TYPES.includes(t.type)) return /"|\bIR\b|\bER\b/.test(t.name || ''); const i = t.d / 25.4; return Math.abs(i * 64 - Math.round(i * 64)) < .01 || this.DRILLS.some(([, v]) => Math.abs(v - i) < .0006) || /"|UNC|UNF|#\d/.test(t.name || ''); },
  DRILLS: [['#43', .089], ['#36', .1065], ['#29', .136], ['#25', .1495], ['#21', .159], ['#7', .201], ['F', .257], ['5/16', .3125], ['U', .368], ['27/64', .4219], ['17/64', .2656], ['#3', .213]],
  UNC: [['#4-40', .112, 40, .089], ['#6-32', .138, 32, .1065], ['#8-32', .164, 32, .136], ['#10-24', .19, 24, .1495], ['#10-32', .19, 32, .159], ['1/4-20', .25, 20, .201], ['5/16-18', .3125, 18, .257], ['3/8-16', .375, 16, .3125], ['1/2-13', .5, 13, .4219]],
  EM: [1 / 16, 1 / 8, 3 / 16, 1 / 4, 5 / 16, 3 / 8, 1 / 2, 5 / 8, 3 / 4, 1],
  on() { return typeof P !== 'undefined' && P.units === 'in'; },
  num() { return Math.max(0, ...P.tools.map(x => x.num)) + 1; },
  feeds(t) { try { const cd = cutData(t, MATX.cur(), t.type === 'drill' || t.type === 'spot' ? 'drill' : 'rough', MACHINES[CAMX.setup().machine] || {}); return { rpm: Math.round(cd.rpm), feed: Math.round(cd.feed), plunge: Math.round(cd.plunge || cd.feed * .3) }; } catch (e) { return { rpm: 8000, feed: 1000, plunge: 300 }; } },
  make(type, inch, extra = {}) {
    const d = inch * 25.4, nm = { flat: `Phay ngón ${this.frac(inch)} 3F`, bull: `Phay bo góc ${this.frac(inch)}`, ball: `Phay cầu ${this.frac(inch)}`, face: `Dao phay mặt ${this.frac(inch)}`, spot: `Khoan tâm ${this.frac(inch)} 90°`, chamfer: `Vát mép ${this.frac(inch)} 90°`, drill: `Mũi khoan ${extra.label || this.frac(inch)} (${fmt(inch, 4)}")`, tap: `Taro ${extra.label || ''} UNC`, threadmill: `Phay ren ${this.frac(inch)}` }[type] || `${TOOL_TYPES[type]} ${this.frac(inch)}`;
    const t = { id: uid('t'), num: this.num(), type, name: nm, d, cr: type === 'ball' ? d / 2 : type === 'bull' ? .762 : 0, ang: type === 'drill' ? 118 : ['spot', 'chamfer'].includes(type) ? 90 : 0, fl: type === 'face' ? 6 : d * (type === 'drill' ? 5 : 2.5), sd: type === 'face' ? 25.4 : Math.max(d, 3.175), oal: Math.max(50.8, d * 6), stick: Math.max(25.4, d * 3.5), z: type === 'face' ? 5 : type === 'drill' || type === 'spot' ? 2 : type === 'tap' ? 4 : 3, pitch: extra.pitch || 0, holder: 'CAT40 ER32', coat: type === 'face' ? 'Insert' : 'AlTiN', mat: 'Carbide', lib: P.name || 'EasyCAM', u: 'in', ...extra.t };
    delete t.label; Object.assign(t, this.feeds(t)); P.tools.push(t); return t;
  },
  // default inch tool for an operation kind
  forKind(kind) { const K = OPK[kind], types = K.tools; const pick = { face: ['face', 2], contour: ['flat', .375], pocket: ['flat', .375], adaptive: ['flat', .375], offset2d: ['flat', .25], slot: ['flat', .25], troch: ['flat', .25], circular: ['flat', .375], drill: ['drill', .201], bore: ['flat', .375], pocket3d: ['flat', .375], finish3d: ['ball', .25], chamfer2d: ['chamfer', .5], vcarve: ['chamfer', .5], engrave: ['chamfer', .25], trace: ['flat', .125], thread: ['threadmill', .25], rest: ['flat', .125] }[kind];
    if (!pick || !types.includes(pick[0])) return null; return this.make(pick[0], pick[1], pick[0] === 'drill' ? { label: '#7' } : {}); },
};
// manual "add operation": in IN mode prefer inch tools, create one if the library has none of the right type
{ const _n = window.newOp; window.newOp = function (kind, setup, tools) {
    if (!INCH.on() || tools || !OPK[kind] || OPK[kind].g === 'turn' || OPK[kind].g === 'probe') return _n(kind, setup, tools);
    const K = OPK[kind], inch = P.tools.filter(t => K.tools.includes(t.type) && INCH.isInch(t));
    let list = inch; if (!list.length) { const t = INCH.forKind(kind); if (t) { list = [t]; setTimeout(() => toast(LANG === 'en' ? `Created inch tool T${t.num} ${t.name} in library “${t.lib}”` : `Đã tạo dao inch T${t.num} ${t.name} vào thư viện “${t.lib}”`, 'ok', 3500), 50); } }
    return _n(kind, setup, list.length ? list : undefined);
  }; }
// Auto: inch end mills / drills / UNC taps
if (typeof Auto !== 'undefined') {
  INCH.UNC.forEach(([n, D, tpi, td]) => TAPS.push([+(D * 25.4).toFixed(3), +(25.4 / tpi).toFixed(4), +(td * 25.4).toFixed(3), n]));
  const _p = Auto.pickTool.bind(Auto);
  Auto.pickTool = function (types, maxD, prefD, created) {
    if (!INCH.on()) return _p(types, maxD, prefD, created);
    const fit = ty => P.tools.filter(t => ty.includes(t.type) && t.d <= maxD + 1e-6 && INCH.isInch(t)).sort((a, b) => Math.abs(a.d - prefD) - Math.abs(b.d - prefD) || b.d - a.d); let c = fit([types[0]]); if (!c.length && types[0] !== 'face') c = fit(types); if (c.length) return c[0];
    const sizes = types[0] === 'face' ? [1, 1.5, 2, 2.5, 3] : types[0] === 'spot' || types[0] === 'chamfer' ? [.25, .375, .5] : INCH.EM, d = [...sizes].reverse().find(x => x * 25.4 <= Math.min(maxD, prefD * 1.05) + 1e-6) || sizes[0];
    const t = INCH.make(types[0], d); t.name += ' (Auto)'; created.push(t); return t;
  };
  const _b = Auto.buildPlan.bind(Auto);
  Auto.buildPlan = function () { // rename drills / taps made for UNC holes and use inch drill sizes
    const before = new Set(P.tools.map(t => t.id)), r = _b();
    if (INCH.on()) P.tools.filter(t => !before.has(t.id)).forEach(t => { t.lib = P.name || 'EasyCAM'; const i = t.d / 25.4;
      if (t.type === 'drill') { const dl = INCH.DRILLS.find(([, v]) => Math.abs(v - i) < .002); t.name = `Mũi khoan ${dl ? dl[0] + ' ' : ''}(${fmt(i, 4)}") (Auto)`; }
      if (t.type === 'tap') { const u = INCH.UNC.find(([, D]) => Math.abs(D * 25.4 - t.d) < .05); if (u) t.name = `Taro ${u[0]} UNC (Auto)`; } });
    return r;
  };
}
// feature names for UNC tapped holes
{ const fixName = () => { if (typeof Auto === 'undefined' || !Auto.feats) return; Auto.feats.forEach(f => { if (f.tap && f.tap[3]) f.n = (LANG === 'en' ? 'Tapped hole ' : 'Lỗ ren ') + f.tap[3]; }); };
  if (typeof Auto !== 'undefined') { const _a = Auto.analyze.bind(Auto); Auto.analyze = function (...a) { const r = _a(...a); fixName(); return r; }; } }
// library: badge + filter by library (part) name
{ const _r = Lib.render.bind(Lib); Lib.render = function () { _r(); const g = document.querySelector('.toolgrid'); if (!g) return; const libs = [...new Set(P.tools.map(t => t.lib).filter(Boolean))];
    g.querySelectorAll('.tcard').forEach(c => { const t = P.tools.find(x => x.id === c.dataset.t); if (t?.lib) c.querySelector('.tmeta')?.insertAdjacentHTML('beforeend', `<small class="tlib">📁 ${esc(t.lib)}</small>`); if (this.libF && t?.lib !== this.libF) c.style.display = 'none'; });
    if (libs.length) { const bar = document.querySelector('.libmain .chips'); bar?.insertAdjacentHTML('afterend', `<div class="chips scroll" style="margin-top:6px"><button class="chip ${!this.libF ? 'on' : ''}" data-libf="">${LANG === 'en' ? 'All libraries' : 'Mọi thư viện'}</button>${libs.map(l => `<button class="chip ${this.libF === l ? 'on' : ''}" data-libf="${esc(l)}">📁 ${esc(l)}</button>`).join('')}</div>`); document.querySelectorAll('[data-libf]').forEach(b => b.onclick = () => { this.libF = b.dataset.libf || null; this.render(); }); }
    document.querySelectorAll('[data-inchset]').forEach(b => b.onclick = () => edit2D(LANG === 'en' ? 'Inch tool set' : 'Bộ dao inch', () => { [['face', 2], ['flat', .5], ['flat', .375], ['flat', .25], ['flat', .125], ['bull', .375], ['ball', .25], ['spot', .5], ['chamfer', .5]].forEach(([k, d]) => { if (!P.tools.some(t => t.type === k && Math.abs(t.d - d * 25.4) < .01)) INCH.make(k, d); });
      [['#7', .201], ['F', .257], ['#25', .1495], ['17/64', .2656]].forEach(([l, d]) => { if (!P.tools.some(t => t.type === 'drill' && Math.abs(t.d - d * 25.4) < .01)) INCH.make('drill', d, { label: l }); });
      [['1/4-20', .25, 20], ['#10-24', .19, 24], ['5/16-18', .3125, 18]].forEach(([l, d, tpi]) => { if (!P.tools.some(t => t.type === 'tap' && Math.abs(t.d - d * 25.4) < .01)) INCH.make('tap', d, { label: l, pitch: +(25.4 / tpi).toFixed(4) }); }); this.render(); toast(LANG === 'en' ? 'Standard inch tools added' : 'Đã thêm bộ dao inch chuẩn', 'ok'); }));
  }; }
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Mọi thư viện': 'All libraries' });
