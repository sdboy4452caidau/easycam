// EasyCAM — Auto pack: standard stock + safe fixture grip, shop-only tools, tolerance holes (ISO fit → drill undersize + ream),
// 3D hole features (tapped / counterbore / countersink), deburr of pockets & holes, three strategies to compare, learning from your edits.
'use strict';
const AUTO2 = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  log: [],
  // ---------- learning ----------
  LK: 'easycam.learn',
  store() { try { return JSON.parse(localStorage.getItem(this.LK) || '{}'); } catch (e) { return {}; } },
  save(s) { try { localStorage.setItem(this.LK, JSON.stringify(s)); } catch (e) { } },
  key(kind, ttype) { const m = MATX.cur(); return `${kind}|${ttype}|${m.g || m.n}`; },
  PARAMS: ['rpm', 'feed', 'plunge', 'stepdown', 'stepover'],
  snap(op) { const o = {}; this.PARAMS.forEach(k => { if (+op[k] > 0) o[k] = +op[k]; }); return o; },
  collect() { const st = this.store(); let n = 0;
    P.setups.forEach(s => s.ops.forEach(op => { const a = op._auto; if (!a) return; const T = P.tools.find(t => t.id === op.tool); if (!T) return; const k = this.key(op.kind, T.type), e = st[k] ||= {};
      this.PARAMS.forEach(p => { if (!(a[p] > 0) || !(+op[p] > 0)) return; const r = +op[p] / a[p]; if (Math.abs(r - 1) < 0.02 || r < 0.3 || r > 3) return; const c = e[p] || { r: 1, n: 0 }; c.r = (c.r * c.n + r) / (c.n + 1); c.n = Math.min(c.n + 1, 20); e[p] = c; n++; });
      op._auto = this.snap(op); }));
    if (n) this.save(st); return n; },
  learned() { const st = this.store(); return Object.entries(st).filter(([, e]) => Object.keys(e).length); },
  applyLearn(plan) { if (!Auto.opt.learn) return; const st = this.store(), M = MACHINES[CAMX.setup().machine] || {}, msgs = [];
    plan.forEach(p => { const T = P.tools.find(t => t.id === p.tool); if (!T) return; const e = st[this.key(p.kind, T.type)]; if (!e) return; const cd = p.cd, map = { rpm: 'rpm', feed: 'feed', plunge: 'plunge', stepdown: 'ap', stepover: 'ae' };
      Object.entries(map).forEach(([k, c]) => { const v = e[k]; if (v?.n && cd[c] > 0) { cd[c] *= v.r; msgs.push(`${OPK[p.kind]?.[LANG === 'en' ? 'n' : 'vi'] || p.kind} ${k} ×${fmt(v.r, 2)}`); } });
      if (M.rpm) cd.rpm = Math.min(cd.rpm, M.rpm); if (M.feed) cd.feed = Math.min(cd.feed, M.feed); cd.rpm = Math.round(cd.rpm); cd.feed = Math.round(cd.feed); if (T.fl) cd.ap = Math.min(cd.ap, T.fl * .95); p.learned = true; });
    if (msgs.length) this.log.push(this.tx('Áp dụng thói quen của bạn: ', 'Applied your habits: ') + [...new Set(msgs)].slice(0, 6).join(', ')); },
  // ---------- tolerance holes and 3D hole features ----------
  fitOf(h) { // dims on a circle at this hole position
    for (const d of P.ents) { if (d.type !== 'dim' || !['dia', 'rad'].includes(d.kind)) continue; const e = Doc.get(d.refs[0]?.id); if (!e || e.type !== 'circle') continue;
      if (h.holes.some(p => V.dist(p, e.c) < 1e-3) && Math.abs(e.r * 2 - h.d) < 1e-3 && (d.fit || d.tolU || d.tolL)) { const u = +(d.tolU || 0), l = +(d.tolL || 0); return { fit: d.fit || '', tolU: u, tolL: l, band: Math.abs(u - l) }; } }
    return null; },
  holes3d() { const out = [];
    P.feats.filter(f => f.on && f.type === 'hole').forEach(f => { const B = CAD3.basis(f.sketch); if (B.n[2] < .99) return; const pts = f.pts.map(p => { const w = CAD3.toWorld(B, p.x, p.y, 0); return { x: w[0], y: w[1], d: f.d }; }), base = { holes: pts, depth: +f.depth, through: !!f.thru, on: true };
      if (f.kind === 'thread') { const tp = TAPS.find(t => Math.abs(t[2] - f.d) < .06); out.push({ ...base, id: uid('ft'), type: 'tapped', n: this.tx(`Lỗ ren ${f.thread}`, `Tapped ${f.thread}`), d: f.d, tap: tp || [Math.round(f.d + f.pitch), f.pitch, f.d], size: `${pts.length} ${this.tx('lỗ', 'holes')}` }); return; }
      out.push({ ...base, id: uid('ft'), type: f.d > 13 ? 'bigHole' : 'hole', n: `${this.tx('Lỗ', 'Hole')} Ø${fmt(f.d, 2)}`, d: f.d, size: `${pts.length} ${this.tx('lỗ', 'holes')}` });
      if (f.kind === 'cbore') out.push({ ...base, id: uid('ft'), type: 'bigHole', n: this.tx(`Bậc Ø${fmt(f.cbD, 2)} sâu ${fmt(f.cbH, 2)}`, `Cbore Ø${fmt(f.cbD, 2)} × ${fmt(f.cbH, 2)}`), d: f.cbD, depth: f.cbH, through: false, extra: true, size: `${pts.length}` });
      if (f.kind === 'csink') out.push({ ...base, id: uid('ft'), type: 'csk', n: this.tx(`Côn Ø${fmt(f.csD, 2)}`, `Csink Ø${fmt(f.csD, 2)}`), d: f.csD, depth: f.csD / 2, through: false, extra: true, size: `${pts.length}` }); });
    return out; },
  // ---------- tools ----------
  _made: [], newTool(o) { const t = { id: uid('t'), num: Math.max(0, ...P.tools.map(x => x.num), ...this._made.map(x => x.num)) + 1, cr: 0, ang: 0, z: 2, pitch: 0, holder: 'BT40 ER25', coat: 'TiAlN', ...o }; t.sd ||= t.d; t.fl ||= t.d * 3; t.oal ||= t.d * 8; t.stick ||= Math.max(t.d * 5, 25); this._made.push(t); return t; },
  findOrMake(pred, make, made) { let t = P.tools.find(pred); if (!t) { t = make(); made.push(t); } return t; },
  // ---------- stock & fixture ----------
  stdStock(s) { const m = CAMX.model(s), u = UK(), step = u > 1 ? 3.175 : 5, up = v => Math.ceil(v / step - 1e-6) * step, side = u > 1 ? 3.175 : 2, top = u > 1 ? 1.5875 : 1;
    const x = up(m.x1 - m.x0 + 2 * side), y = up(m.y1 - m.y0 + 2 * side), z = up(m.z1 - m.z0 + top + (u > 1 ? 1.5875 : 1));
    const viseOK = y <= 160 && x <= 320 && z >= 10, grip = viseOK ? clamp(Math.round(z * .3), 3, 8) : 0;
    s.stock = { mode: 'manual', side: 2, top, bot: 0, x, y, z }; s.fixture = viseOK ? { ...s.fixture, kind: 'vise', grip } : { ...s.fixture, kind: 'plate' };
    const F = v => fmt(v / u, u > 1 ? 3 : 0), un = u > 1 ? 'in' : 'mm';
    this.log.push(this.tx(`Phôi chuẩn ${F(x)}×${F(y)}×${F(z)} ${un} (lượng dư cạnh ≥ ${F(side)}, mặt trên ${F(top)}) · ${viseOK ? `kẹp êtô sâu ${F(grip)} ${un}, phôi nhô ${F(z - grip)} ${un}` : 'bàn gá + kẹp (phôi lớn hoặc mỏng)'}`, `Standard stock ${F(x)}×${F(y)}×${F(z)} ${un} · ${viseOK ? `vise grip ${F(grip)} ${un}, ${F(z - grip)} ${un} above the jaws` : 'fixture plate + clamps'}`)); },
  // ---------- three strategies ----------
  variant(kind) { const base = Auto.plan.map(p => ({ ...p, cd: { ...p.cd }, extra: { ...p.extra } })), M = MACHINES[CAMX.setup().machine] || {}, tl = id => P.tools.find(t => t.id === id);
    if (kind === 'fast') base.forEach(p => { if (['drill'].includes(p.kind)) return; p.cd.feed = Math.round(Math.min(p.cd.feed * 1.2, M.feed || 1e9)); const T = tl(p.tool); p.cd.ap = Math.min(p.cd.ap * 1.25, (T?.fl || p.cd.ap * 2) * .9); });
    if (kind === 'life') base.forEach(p => { if (p.extra.cycle === 'tap') return; p.cd.feed = Math.round(p.cd.feed * .8); p.cd.rpm = Math.round(p.cd.rpm * .85); p.cd.ap *= .7; p.cd.ae *= .8; });
    if (kind === 'few') { const mills = base.filter(p => ['adaptive', 'pocket', 'contour'].includes(p.kind)); const one = mills.map(p => tl(p.tool)).filter(Boolean).sort((a, b) => a.d - b.d)[0];
      if (one) mills.forEach(p => { if (p.tool !== one.id) { p.tool = one.id; p.cd = cutData(one, MATX.cur(), p.strat, M); } }); return base.filter(p => p.extra.cycle !== 'spot'); }
    return base; },
  evalPlan(plan) { const s = clone(CAMX.setup()); s.id = uid('s'); s.ops = []; let min = 0; const tools = new Set(); let prev = null, tc = 0;
    plan.filter(p => p.on).forEach(p => { try { const op = Auto.opFor(p, s); s.ops.push(op); const r = CAM.gen(op, s); if (r && !r.err && r.moves) min += pathStats(r.moves).min; else if (r?.cycle) min += r.cycle.holes.length * 0.08; } catch (e) { } tools.add(p.tool); if (p.tool !== prev) tc++; prev = p.tool; });
    return { min: min + tc * 0.1, tools: tools.size, tc }; },
  compare() { if (!Auto.plan) return; const T = this.tx, res = {}; const cur = Auto.plan;
    for (const k of ['fast', 'life', 'few']) { const pl = this.variant(k); res[k] = { plan: pl, ...this.evalPlan(pl) }; }
    res.base = { plan: cur, ...this.evalPlan(cur) }; this.cmp = res; return res; },
  cmpHTML() { const r = this.cmp; if (!r) return ''; const T = this.tx, N = { base: T('Hiện tại', 'Current'), fast: T('Nhanh nhất', 'Fastest'), life: T('Bền dao nhất', 'Longest tool life'), few: T('Ít dao nhất', 'Fewest tools') }, life = { base: '★★★', fast: '★★', life: '★★★★★', few: '★★★' }, t0 = r.base.min || 1;
    return `<section class="pcard"><h3>${icon('chart')}${T('So sánh phương án', 'Compare strategies')}</h3><div class="tblw"><table class="tbl"><tr><th></th><th>${T('Thời gian', 'Time')}</th><th>${T('Số dao', 'Tools')}</th><th>${T('Thay dao', 'Changes')}</th><th>${T('Tuổi dao', 'Tool life')}</th><th></th></tr>${['base', 'fast', 'life', 'few'].map(k => `<tr><td><b>${N[k]}</b></td><td>${fmt(r[k].min, 1)} ${T('ph', 'min')} <small class="mut">${k === 'base' ? '' : (r[k].min <= t0 ? '−' : '+') + fmt(Math.abs(r[k].min / t0 - 1) * 100, 0) + '%'}</small></td><td>${r[k].tools}</td><td>${r[k].tc}</td><td>${life[k]}</td><td>${k === 'base' ? '' : `<button class="btn sm" data-a2use="${k}">${T('Chọn', 'Use')}</button>`}</td></tr>`).join('')}</table></div><p class="hint">${T('Thời gian tính từ đường chạy dao thật của từng phương án (chưa gồm gá đặt). Ít dao nhất: một dao phay cho mọi hốc / biên, bỏ khoan tâm.', 'Times come from the generated toolpaths (setup time excluded). Fewest tools: one end mill for every pocket / profile, no spot drilling.')}</p></section>`; }
};
Object.assign(Auto.opt, { shop: false, stockStd: true, deburr: true, learn: true });
{
  const T = AUTO2.tx;
  // shop-only tool picking
  const pk0 = Auto.pickTool.bind(Auto);
  Auto.pickTool = function (types, maxD, prefD, created) { if (!this.opt.shop) return pk0(types, maxD, prefD, created); const hid = P.tools.filter(t => !t.onHand && !t.need && types.includes(t.type)); hid.forEach(t => { t._ty = t.type; t.type = '_off'; }); let t; const n0 = created.length;
    try { t = pk0(types, maxD, prefD, created); } finally { hid.forEach(x => { x.type = x._ty; delete x._ty; }); }
    if (created.length > n0) { t.need = true; AUTO2.log.push(T(`Xưởng thiếu dao ${TOOL_TYPES[t.type]} Ø${fmt(t.d / UK(), UK() > 1 ? 4 : 2)} — Auto tạo T${t.num} (cần mua / mượn)`, `Shop lacks ${t.type} Ø${fmt(t.d / UK(), UK() > 1 ? 4 : 2)} — Auto created T${t.num} (to buy)`)); }
    return t; };
  // analysis: 3D hole features + ISO fits from dimensions
  const an0 = Auto.analyze.bind(Auto);
  Auto.analyze = function (...a) { const feats = an0(...a);
    try { const h3 = AUTO2.holes3d(); if (h3.length) { h3.filter(h => !h.extra).forEach(h => { for (let i = feats.length - 1; i >= 0; i--) { const f = feats[i]; if (['hole', 'tapped', 'bigHole'].includes(f.type) && f.holes?.length === h.holes.length && f.holes.every(p => h.holes.some(q => V.dist(p, q) < .01))) feats.splice(i, 1); } });
        feats.push(...h3); this.log.push(T(`Thêm ${h3.length} đặc trưng lỗ từ khối Lỗ chuẩn 3D`, `${h3.length} hole features from 3D Hole features`)); }
      feats.forEach(f => { if (!['hole', 'bigHole'].includes(f.type) || !f.holes) return; const ft = AUTO2.fitOf(f); if (ft && ft.band > 0 && ft.band <= 0.06) { Object.assign(f, ft); f.precise = true; f.n += ` ${ft.fit || '±' + fmt(ft.band / 2, 3)}`; } }); } catch (e) { console.warn(e.stack || e); }
    return feats; };
  // plan: learning, precise holes, countersinks, deburr; stock at apply
  const bp0 = Auto.buildPlan.bind(Auto);
  Auto.buildPlan = function (...a) { AUTO2.log = []; try { const n = AUTO2.collect(); if (n) AUTO2.log.push(T(`Đã học ${n} chỉnh sửa của bạn từ lần Auto trước`, `Learned ${n} of your edits since the last Auto run`)); } catch (e) { }
    if (this.feats) this.feats = this.feats.filter(f => f.type !== 'deburr');
    AUTO2._made = []; const plan = bp0(...a); const mat = MATX.cur(), M = MACHINES[CAMX.setup().machine] || MACHINES[MDEF.mill], made = [], add = (kind, feat, tool, strat, extra, at) => { const it = { id: uid('ap'), kind, feat: feat.id, fn: feat.n, tool: tool.id, cd: cutData(tool, mat, strat, M), strat, on: true, extra }; at == null ? plan.push(it) : plan.splice(at, 0, it); return it; };
    try {
      // precise holes: drill undersize, then ream (G85)
      this.feats.filter(f => f.on && f.precise && f.type === 'hole').forEach(f => { const allow = f.d <= 6 ? .15 : f.d <= 20 ? .25 : .4, dd = +(f.d - allow).toFixed(2), i = plan.findIndex(p => p.feat === f.id && p.kind === 'drill' && ['drill', 'peck'].includes(p.extra.cycle)); if (i < 0) return;
        const dr = AUTO2.findOrMake(t => t.type === 'drill' && Math.abs(t.d - dd) < .01, () => AUTO2.newTool({ type: 'drill', name: T(`Mũi khoan Ø${dd} (doa)`, `Drill Ø${dd} (pre-ream)`), d: dd, ang: 118, fl: dd * 6, oal: dd * 10, stick: dd * 7 }), made);
        plan[i].tool = dr.id; plan[i].cd = cutData(dr, mat, 'drill', M);
        const rm = AUTO2.findOrMake(t => t.type === 'bore' && Math.abs(t.d - f.d) < .005, () => AUTO2.newTool({ type: 'bore', name: T(`Mũi doa Ø${fmt(f.d, 3)} ${f.fit || ''}`.trim(), `Reamer Ø${fmt(f.d, 3)} ${f.fit || ''}`.trim()), d: f.d, z: 6, fl: f.d * 4, oal: f.d * 12, stick: f.d * 8, coat: 'TiN' }), made);
        const it = add('drill', f, rm, 'drill', { cycle: 'bore' }, i + 1); it.cd.rpm = Math.round(it.cd.rpm * .4); it.cd.feed = Math.round(it.cd.feed * .8);
        AUTO2.log.push(T(`${f.n}: khoan Ø${dd} chừa ${allow} rồi doa G85`, `${f.n}: drill Ø${dd} (${allow} allowance) then ream G85`)); });
      // countersinks from 3D
      this.feats.filter(f => f.on && f.type === 'csk').forEach(f => { const sp = AUTO2.findOrMake(t => ['spot', 'chamfer'].includes(t.type) && t.ang === 90 && t.d >= f.d, () => AUTO2.newTool({ type: 'chamfer', name: T(`Dao vát 90° Ø${Math.ceil(f.d + 2)}`, `90° chamfer Ø${Math.ceil(f.d + 2)}`), d: Math.ceil(f.d + 2), ang: 90, z: 3 }), made); add('drill', f, sp, 'drill', { cycle: 'spot' }); });
      // deburr pockets & holes
      if (this.opt.deburr) { const { loops } = chainsFrom(P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis)), ids = [];
        this.feats.filter(f => f.on && ['pocket', 'slot'].includes(f.type) && f.loop?.ids).forEach(f => ids.push(...f.loop.ids));
        this.feats.filter(f => f.on && ['hole', 'tapped', 'bigHole'].includes(f.type)).forEach(f => f.holes?.forEach(h => { const l = loops.find(l => l.circle && V.dist(l.circle.c, h) < .01); if (l) ids.push(...l.ids); }));
        if (ids.length) { const df = { id: uid('ft'), type: 'deburr', n: T('Vát cạnh hốc & lỗ', 'Deburr pockets & holes'), loop: { ids: [...new Set(ids)], pts: [] }, depth: 0, size: `${ids.length}`, on: true }; this.feats.push(df);
          const ct = P.tools.find(t => t.type === 'chamfer' && t.ang === 90 && t.d <= 16 && (!this.opt.shop || t.onHand)) || this.pickTool(['chamfer'], 12, 6, made); if (ct.ang === 90) { const it = add('chamfer2d', df, ct, 'finish', { cw: .3 }); const ci = plan.findIndex(p => p.kind === 'chamfer2d' && p !== it); if (ci >= 0) { plan.splice(plan.indexOf(it), 1); plan.splice(ci + 1, 0, it); } } } }
      if (made.length) { const nt = P.tools.concat(made.filter(t => !P.tools.includes(t))); editSec(T('Auto tạo dao', 'Auto tools'), ['tools'], () => { P.tools = nt; }); this.log.push(T(`Thêm ${made.length} dao: `, `${made.length} tools added: `) + made.map(t => 'T' + t.num + ' ' + t.name).join(', ')); }
      AUTO2.applyLearn(plan);
    } catch (e) { console.warn(e.stack || e); }
    this.plan = plan; this.log.push(...AUTO2.log); AUTO2.cmp = null; return plan; };
  const ap0 = Auto.apply.bind(Auto);
  Auto.apply = function (...a) { const r = ap0(...a); try { const s = P.setups.find(x => x.name === 'Auto · Phay'); if (s) { if (this.opt.stockStd) { AUTO2.log = []; AUTO2.stdStock(s); this.log.push(...AUTO2.log); toast(AUTO2.log[0], 'ok', 5000); CAM.genAll(s); } s.ops.forEach(op => { op._auto = AUTO2.snap(op); }); } } catch (e) { console.warn(e.stack || e); } return r; };
  // UI
  const rn0 = Auto.render.bind(Auto);
  Auto.render = function (el) { rn0(el); const o = this.opt, f3 = el.querySelector('.form3'); if (!f3) return; const ck = (k, l) => `<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-a2="${k}" ${o[k] ? 'checked' : ''} style="width:22px;height:22px">${l}</label>`;
    f3.insertAdjacentHTML('beforeend', ck('stockStd', T('Tự chọn phôi chuẩn & độ kẹp an toàn', 'Standard stock & safe grip')) + ck('shop', T('Chỉ dùng dao có sẵn trong xưởng', 'Only tools on hand')) + ck('deburr', T('Vát cạnh hốc & lỗ 0.3', 'Deburr pockets & holes 0.3')) + ck('learn', T('Áp dụng thói quen chỉnh sửa của tôi', 'Apply my editing habits')));
    f3.querySelectorAll('[data-a2]').forEach(i => i.onchange = () => { o[i.dataset.a2] = i.checked; if (this.plan) this.buildPlan(); this.render(el); });
    const opt = f3.closest('section'), mills = P.tools.filter(t => !LATHE_TYPES.includes(t.type) && t.type !== 'probe'), L = AUTO2.learned();
    opt.insertAdjacentHTML('afterend', `${o.shop ? `<section class="pcard"><h3>${icon('tools')}${T('Dao có sẵn trong xưởng', 'Tools on hand')} · ${mills.filter(t => t.onHand).length}/${mills.length}</h3><div class="row gap wrap" style="margin-bottom:6px"><button class="btn ghost sm" id="a2all">${T('Chọn tất cả', 'All')}</button><button class="btn ghost sm" id="a2none">${T('Bỏ hết', 'None')}</button></div><div class="list" style="max-height:260px;overflow:auto">${mills.map(t => `<label class="li" style="flex-direction:row;gap:8px"><input type="checkbox" data-oh="${t.id}" ${t.onHand ? 'checked' : ''} style="width:20px;height:20px"><span class="nm">T${t.num} ${esc(t.name)}<small>${TOOL_TYPES[t.type]} · Ø${fmt(t.d / UK(), UK() > 1 ? 4 : 2)}</small></span></label>`).join('')}</div></section>` : ''}
      ${L.length ? `<section class="pcard"><h3>${icon('learn')}${T('Thói quen đã học', 'Learned habits')} · ${L.length}</h3><div class="list">${L.slice(0, 8).map(([k, e]) => { const [kind, tt, mg] = k.split('|'); return `<div class="li"><span class="nm">${esc(OPK[kind]?.[LANG === 'en' ? 'n' : 'vi'] || kind)} · ${esc(TOOL_TYPES[tt] || tt)} · ${esc(mg)}<small>${Object.entries(e).map(([p, v]) => `${p} ×${fmt(v.r, 2)} (${v.n})`).join(' · ')}</small></span></div>`; }).join('')}</div><button class="btn ghost sm" id="a2forget" style="margin-top:6px">${icon('trash')}${T('Quên hết', 'Forget all')}</button></section>` : ''}`);
    el.querySelectorAll('[data-oh]').forEach(i => i.onchange = () => { const t = P.tools.find(x => x.id === i.dataset.oh); editSec(T('Dao có sẵn', 'Tools on hand'), ['tools'], () => { t.onHand = i.checked; }); });
    const all = v => { editSec(T('Dao có sẵn', 'Tools on hand'), ['tools'], () => mills.forEach(t => { t.onHand = v; })); this.render(el); }; $('#a2all', el) && ($('#a2all', el).onclick = () => all(true)); $('#a2none', el) && ($('#a2none', el).onclick = () => all(false));
    $('#a2forget', el) && ($('#a2forget', el).onclick = () => { localStorage.removeItem(AUTO2.LK); toast(T('Đã quên các thói quen', 'Habits cleared'), 'ok'); this.render(el); });
    const ap = $('#aApply', el); if (ap && !$('#a2cmp', el)) { ap.insertAdjacentHTML('beforebegin', `<button class="btn ghost" id="a2cmp">${icon('chart')}${T('So sánh 3 phương án', 'Compare 3 strategies')}</button>`); $('#a2cmp', el).onclick = () => { const b = $('#a2cmp', el); b.disabled = true; b.textContent = T('Đang tính…', 'Computing…'); setTimeout(() => { try { AUTO2.compare(); } catch (e) { toast(e.message, 'err'); } this.render(el); }, 30); }; }
    if (AUTO2.cmp) { const sec = [...el.querySelectorAll('section.pcard')].pop(); sec.insertAdjacentHTML('afterend', AUTO2.cmpHTML()); el.querySelectorAll('[data-a2use]').forEach(b => b.onclick = () => { const k = b.dataset.a2use; this.plan = AUTO2.cmp[k].plan; this.log = [T(`Đã chọn phương án: ${b.closest('tr').querySelector('b').textContent}`, `Strategy selected: ${b.closest('tr').querySelector('b').textContent}`)]; AUTO2.cmp = null; this.render(el); }); } };
  Object.assign(I18N, { 'Vát cạnh hốc & lỗ': 'Deburr pockets & holes' });
  if (!ICONS.learn) ICONS.learn = '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c3 2 7 2 10 0v-5" class="d"/>';
  if (!ICONS.chart) ICONS.chart = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
}
