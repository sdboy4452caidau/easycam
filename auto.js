// EasyCAM — Auto: feature recognition (2D/3D), automatic process plan, tool selection/creation, feeds & speeds, fixture choice
'use strict';
const TAPS = [[3, .5, 2.5], [4, .7, 3.3], [5, .8, 4.2], [6, 1, 5], [8, 1.25, 6.8], [10, 1.5, 8.5], [12, 1.75, 10.2], [14, 2, 12], [16, 2, 14], [20, 2.5, 17.5], [24, 3, 21]];
const STD_EM = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25];
const Auto = {
  opt: { src: 'cad', depth: 5, chamfer: true, finish: true, stl: .2, strat: 'adaptive', spot: true }, feats: null, plan: null, log: [],
  // ---------- feature recognition ----------
  analyze() {
    const o = this.opt, feats = [], ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis && !/tâm|center|kích thước|dim/i.test(Doc.layer(e.layer).name));
    const { loops } = chainsFrom(ents); if (!loops.length) throw new Error('Bản vẽ 2D chưa có biên dạng kín — vẽ hoặc nhập DXF trước');
    const mb = M3.modelBox?.(), T = mb ? mb.z1 - mb.z0 : (CAMX.setup().partT || 10);
    let HM = null; if (o.src === '3d' && M3.ok && M3.solids?.length) { try { HM = GEN.heightmap(CAMX.setup(), Math.max((mb.x1 - mb.x0), (mb.y1 - mb.y0)) / 200); } catch (e) { } }
    const depthAt = (pts) => { if (!HM) return null; let best = null; const c = pts.reduce((a, p) => V.add(a, p), { x: 0, y: 0 }); const cc = V.mul(c, 1 / pts.length); const i = Math.round((cc.x - HM.x0) / HM.res), j = Math.round((cc.y - HM.y0) / HM.res); const h = HM.h[j * HM.nx + i]; if (h > -1e8) best = mb.z1 - h; else best = T; return best; };
    const outer = loops.filter(l => l.depth === 0).sort((a, b) => b.area - a.area)[0];
    feats.push({ id: uid('ft'), type: 'top', n: 'Mặt trên', size: `${fmt(outer.area, 0)} mm²`, depth: 0, on: true });
    feats.push({ id: uid('ft'), type: 'outer', n: 'Biên dạng ngoài', loop: outer, size: `chu vi ${fmt(polyLen(outer.pts), 1)} mm`, depth: T, on: true });
    const holes = loops.filter(l => l.circle && l.depth >= 1), groups = new Map();
    holes.forEach(h => { const d = +(h.circle.r * 2).toFixed(3); (groups.get(d) || groups.set(d, []).get(d)).push(h); });
    for (const [d, hs] of groups) {
      const tap = TAPS.find(t => Math.abs(t[2] - d) < .06), dep = depthAt(hs[0].pts) ?? T;
      feats.push({ id: uid('ft'), type: tap ? 'tapped' : d > 13 ? 'bigHole' : 'hole', n: tap ? `Lỗ ren M${tap[0]}×${tap[1]}` : `Lỗ Ø${fmt(d)}`, d, tap, holes: hs.map(h => ({ x: h.circle.c.x, y: h.circle.c.y, d })), size: `${hs.length} lỗ`, depth: dep, through: Math.abs(dep - T) < .01, on: true });
    }
    loops.filter(l => !l.circle && l.depth % 2 === 1).forEach((l, i) => {
      const F = makeField([l.pts], 1), maxD = F.d.reduce((a, b) => b > a ? b : a, -1e18); const w = maxD * 2, dep = depthAt(l.pts) ?? Math.min(o.depth, T);
      const isSlot = w < Math.sqrt(l.area) * .45;
      feats.push({ id: uid('ft'), type: isSlot ? 'slot' : 'pocket', n: `${isSlot ? 'Rãnh' : 'Hốc'} ${i + 1}`, loop: l, inscribed: w, size: `${fmt(l.area, 0)} mm² · rộng ${fmt(w, 1)}`, depth: dep, on: true });
    });
    this.feats = feats; this.log = [`Nhận dạng ${feats.length} đặc trưng từ ${HM ? 'mô hình 3D' : 'bản vẽ 2D'} · dày chi tiết ${fmt(T, 2)} mm`];
    return feats;
  },
  // ---------- tool selection / creation ----------
  pickTool(types, maxD, prefD, created) {
    let c = P.tools.filter(t => types.includes(t.type) && t.d <= maxD + 1e-6).sort((a, b) => Math.abs(a.d - prefD) - Math.abs(b.d - prefD) || b.d - a.d);
    if (c.length) return c[0];
    const d = [...STD_EM].reverse().find(x => x <= Math.min(maxD, prefD * 1.01)) || STD_EM[0], type = types[0];
    const t = { id: uid('t'), num: Math.max(0, ...P.tools.map(x => x.num)) + 1, type, name: `${TOOL_TYPES[type]} Ø${d} (Auto)`, d, cr: type === 'ball' ? d / 2 : 0, ang: type === 'drill' ? 118 : ['spot', 'chamfer'].includes(type) ? 90 : 0, fl: d * 2.5, sd: d, oal: d * 7, stick: Math.max(d * 4, 25), z: type === 'drill' || type === 'spot' ? 2 : 3, pitch: 0, holder: 'BT40 ER32', coat: MATX.cur().g === 'Nhôm' ? 'DLC' : 'TiAlN', mat: 'Carbide', rpm: 8000, feed: 1000, plunge: 300 };
    P.tools.push(t); created.push(t); return t;
  },
  // ---------- process plan ----------
  buildPlan() {
    if (!this.feats) this.analyze();
    const o = this.opt, mat = MATX.cur(), setup = CAMX.setup(), M = MACHINES[setup.machine] || MACHINES[MDEF.mill], plan = [], created = [];
    const toolsBefore = JSON.stringify(P.tools);
    const add = (kind, feat, tool, strat, extra = {}) => { const cd = cutData(tool, mat, strat, M); plan.push({ id: uid('ap'), kind, feat: feat?.id, fn: feat?.n || '', tool: tool.id, cd, strat, on: true, extra }); };
    const F = this.feats.filter(f => f.on), pockets = F.filter(f => f.type === 'pocket' || f.type === 'slot');
    const minW = Math.min(30, ...pockets.map(p => p.inscribed));
    // face
    if (F.some(f => f.type === 'top')) { const t = this.pickTool(['face', 'flat'], 80, 50, created); add('face', F.find(f => f.type === 'top'), t, 'face'); }
    // pockets: rough + finish
    pockets.forEach(p => { const tr = this.pickTool(['flat', 'bull'], p.inscribed * .7, clamp(p.inscribed * .55, 3, 16), created); add(o.strat === 'adaptive' ? 'adaptive' : 'pocket', p, tr, o.strat === 'adaptive' ? 'adaptive' : 'rough', { stl: o.finish ? o.stl : 0 });
      if (o.finish) { const tf = this.pickTool(['flat'], Math.min(tr.d, p.inscribed * .45), Math.min(tr.d, 8), created); add('contour', p, tf, 'finish', { side: 'inside', fin: true }); } });
    // outer contour rough + finish
    const outer = F.find(f => f.type === 'outer'); if (outer) { const t = this.pickTool(['flat', 'bull'], 20, 10, created); add('contour', outer, t, o.finish ? 'rough' : 'finish', { side: 'outside', stl: o.finish ? o.stl : 0 }); if (o.finish) add('contour', outer, t, 'finish', { side: 'outside', fin: true }); }
    // holes
    F.filter(f => ['hole', 'tapped', 'bigHole'].includes(f.type)).forEach(h => {
      if (h.type === 'bigHole') { const t = this.pickTool(['flat'], h.d * .7, Math.min(h.d * .6, 12), created); add('bore', h, t, 'rough'); return; }
      if (o.spot) { const sp = this.pickTool(['spot'], 12, 6, created); add('drill', h, sp, 'drill', { cycle: 'spot' }); }
      const drillD = h.tap ? h.tap[2] : h.d, dr = P.tools.find(t => t.type === 'drill' && Math.abs(t.d - drillD) < .01) || (() => { const t = { id: uid('t'), num: Math.max(0, ...P.tools.map(x => x.num)) + 1, type: 'drill', name: `Mũi khoan Ø${drillD} (Auto)`, d: drillD, cr: 0, ang: 118, fl: drillD * 6, sd: drillD, oal: drillD * 10, stick: drillD * 7, z: 2, pitch: 0, holder: 'BT40 ER25', coat: 'TiN', mat: 'Carbide', rpm: 3000, feed: 300, plunge: 300 }; P.tools.push(t); created.push(t); return t; })();
      add('drill', h, dr, 'drill', { cycle: h.depth / drillD > 3 ? 'peck' : 'drill' });
      if (h.tap) { const tp = P.tools.find(t => t.type === 'tap' && Math.abs(t.d - h.tap[0]) < .01 && Math.abs(t.pitch - h.tap[1]) < .01) || (() => { const t = { id: uid('t'), num: Math.max(0, ...P.tools.map(x => x.num)) + 1, type: 'tap', name: `Taro M${h.tap[0]}×${h.tap[1]} (Auto)`, d: h.tap[0], cr: 0, ang: 0, fl: h.tap[0] * 2.2, sd: h.tap[0] * .8, oal: h.tap[0] * 10, stick: h.tap[0] * 7, z: 3, pitch: h.tap[1], holder: 'BT40 Tap chuck', coat: 'TiN', mat: 'HSS-E', rpm: 500, feed: 600, plunge: 600 }; P.tools.push(t); created.push(t); return t; })(); add('drill', h, tp, 'tap', { cycle: 'tap' }); }
    });
    if (o.chamfer && outer) { const t = this.pickTool(['chamfer'], 12, 10, created); if (t.ang === 90) add('chamfer2d', outer, t, 'finish', { cw: .5 }); }
    // order: face, roughing, finishing, drilling (spot → drill → tap), chamfer
    const rank = p => p.kind === 'face' ? 0 : ['adaptive', 'pocket'].includes(p.kind) ? 1 : p.kind === 'contour' && !p.extra.fin ? 2 : p.kind === 'contour' ? 3 : p.kind === 'bore' ? 4 : p.extra.cycle === 'spot' ? 5 : p.extra.cycle === 'tap' ? 7 : p.kind === 'drill' ? 6 : 8;
    plan.sort((a, b) => rank(a) - rank(b));
    const toolsAfter = JSON.stringify(P.tools); if (toolsAfter !== toolsBefore) { const nt = JSON.parse(toolsAfter); P.tools = JSON.parse(toolsBefore); editSec('Auto tạo dao', ['tools'], () => P.tools = nt); }
    // fixture
    const S = CAMX.stock(setup), w = S.y1 - S.y0, l = S.x1 - S.x0;
    this.fixture = w <= 150 && l <= 300 ? 'vise' : 'plate';
    this.plan = plan; this.created = created;
    if (['vise', 'vise2'].includes(w <= 150 && l <= 300 ? 'vise' : 'plate') && plan.some(p => p.kind === 'contour' && p.extra.side === 'outside')) this.log.push(`Biên ngoài dừng cách đáy ${fmt((+setup.fixture?.grip || 5) + .5, 1)} mm để không chạm hàm êtô — phần kẹp cắt ở lần gá lật mặt.`);
    this.log.push(`${plan.length} nguyên công · ${created.length ? `tự tạo ${created.length} dao: ${created.map(t => 'T' + t.num + ' ' + t.name).join(', ')}` : 'dùng dao có sẵn'} · đồ gá: ${FIXTURES[this.fixture]} (phôi ${fmt(l, 0)}×${fmt(w, 0)} mm)`);
    return plan;
  },
  opFor(p, setup) {
    const f = this.feats.find(x => x.id === p.feat), t = P.tools.find(x => x.id === p.tool), op = newOp(p.kind, setup), cd = p.cd;
    Object.assign(op, { tool: t.id, rpm: cd.rpm, feed: cd.feed, plunge: cd.plunge, name: `${OPK[p.kind].vi} · ${f?.n || ''}`.trim() });
    const holes = f?.holes; const ids = f?.loop?.ids;
    if (['adaptive', 'pocket'].includes(p.kind)) { Object.assign(op, { picks: { src: 'loops', sel: 'ids', ids }, bot: { ref: 'mt', off: -f.depth }, stl: p.extra.stl || 0, stepdown: +fmt(cd.ap, 2), stepover: +fmt(cd.ae, 2), entry: 'helix' }); if (p.kind === 'adaptive') op.load = +fmt(cd.ae / t.d * 100, 1); }
    const grip = p.kind === 'contour' && p.extra.side === 'outside' && ['vise', 'vise2'].includes(this.fixture) ? (+setup.fixture?.grip || 5) + .5 : 0;
    if (p.kind === 'contour') Object.assign(op, { picks: { src: 'loops', sel: 'ids', ids }, side: p.extra.side, bot: grip ? { ref: 'mb', off: grip } : { ref: 'mt', off: -f.depth }, stl: p.extra.fin ? 0 : (p.extra.stl || 0), stepdown: p.extra.fin ? f.depth + 1 : +fmt(Math.min(cd.ap, f.depth), 2), lead: 'arc', leadLen: Math.max(2, t.d * .6), name: `${p.extra.fin ? 'Tinh' : 'Thô'} biên · ${f.n}` });
    if (p.kind === 'drill') Object.assign(op, { picks: { src: 'holes', holes }, cycle: p.extra.cycle, bot: { ref: 'mt', off: -f.depth }, through: !!f.through, name: `${{ spot: 'Khoan tâm', drill: 'Khoan', peck: 'Khoan mổ', tap: 'Taro' }[p.extra.cycle]} · ${f.n}` });
    if (p.kind === 'bore') Object.assign(op, { picks: { src: 'holes', holes }, bot: { ref: 'mt', off: -f.depth } });
    if (p.kind === 'chamfer2d') Object.assign(op, { picks: { src: 'loops', sel: 'ids', ids }, cw: p.extra.cw || .5, top: { ref: 'mt', off: 0 } });
    if (p.kind === 'face') op.cut = { ref: 'mt', off: 0 };
    return op;
  },
  apply() {
    if (!this.plan) return; const name = 'Auto · Phay';
    const s = newSetup('mill'); s.name = name; s.fixture.kind = this.fixture; const cur = CAMX.setup(); s.machine = cur.machine || MDEF.mill; s.post = cur.post; s.partT = cur.partT; s.stock = clone(cur.stock);
    s.ops = this.plan.filter(p => p.on).map(p => this.opFor(p, s));
    editSec('Áp dụng Auto', ['setups'], () => { P.setups = P.setups.filter(x => x.name !== name); P.setups.push(s); P.cs = s.id; });
    CAM.genAll(s); const bad = s.ops.filter(o => CAM.paths.get(o.id)?.err);
    UI.setWs('cam'); toast(`Đã tạo thiết lập “${name}” với ${s.ops.length} nguyên công${bad.length ? ` · ${bad.length} cần chỉnh` : ''}`, bad.length ? 'err' : 'ok', 4500);
  },
  render(el) {
    const o = this.opt, mat = MATX.cur(), setup = CAMX.setup(), M = MACHINES[setup.machine] || MACHINES[MDEF.mill];
    const ficon = { top: 'op_face', outer: 'op_contour', pocket: 'op_pocket', slot: 'op_slot', hole: 'op_drill', tapped: 'op_thread', bigHole: 'op_bore' };
    let totalMin = 0; (this.plan || []).filter(p => p.on).forEach(p => { const f = this.feats.find(x => x.id === p.feat); totalMin += ((f?.loop ? polyLen(f.loop.pts) : 50) * Math.max(1, Math.ceil((f?.depth || 1) / Math.max(p.cd.ap, .1)))) / Math.max(p.cd.feed, 1); });
    el.innerHTML = `<div class="pg"><header class="pghead"><div><h2>Auto</h2><p class="mut">Tự lập trình theo bản vẽ: nhận dạng → chọn dao → tính chế độ cắt → chọn đồ gá → áp dụng vào CAM</p></div><div class="row gap wrap"><button class="btn ghost" id="aImp">${icon('import')}Nhập DXF/STL/STEP</button><button class="btn" id="aRun">${icon('auto')}Phân tích & lập kế hoạch</button></div></header>
    <section class="pcard"><h3>${icon('settings')}Tùy chọn</h3><div class="form3">
      <label>Nguồn hình học<select data-o="src"><option value="cad" ${o.src === 'cad' ? 'selected' : ''}>Bản vẽ 2D</option><option value="3d" ${o.src === '3d' ? 'selected' : ''}>Bản vẽ 2D + chiều sâu từ 3D</option></select></label>
      <label>Chiến lược phá thô<select data-o="strat"><option value="adaptive" ${o.strat === 'adaptive' ? 'selected' : ''}>Adaptive (tải đều)</option><option value="pocket" ${o.strat === 'pocket' ? 'selected' : ''}>Pocket thường</option></select></label>
      <label>Sâu hốc mặc định (khi không có 3D)<input type="number" step="any" data-o="depth" value="${o.depth}"></label>
      <label>Lượng chừa tinh<input type="number" step="any" data-o="stl" value="${o.stl}"></label>
      <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-o="finish" ${o.finish ? 'checked' : ''} style="width:22px;height:22px">Tách thô / tinh</label>
      <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-o="spot" ${o.spot ? 'checked' : ''} style="width:22px;height:22px">Khoan tâm trước khi khoan</label>
      <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-o="chamfer" ${o.chamfer ? 'checked' : ''} style="width:22px;height:22px">Vát mép cạnh ngoài 0.5</label>
    </div><p class="hint">Vật liệu <b>${esc(mat.n)}</b> · máy <b>${esc(M.n)}</b> (S ≤ ${M.rpm}, F ≤ ${M.feed}).<span> Đổi ở tab Vật liệu và thẻ Thiết lập của CAM.</span></p></section>
    ${this.log.length ? `<div class="note ok">${icon('info')}<span>${this.log.map(esc).join('<br>')}</span></div>` : ''}
    ${this.feats ? `<section class="pcard"><h3>${icon('holes')}Đặc trưng nhận dạng được</h3><div class="list">${this.feats.map((f, i) => `<div class="li"><input type="checkbox" data-f="${i}" ${f.on ? 'checked' : ''} style="width:20px;height:20px">${icon(ficon[f.type] || 'op_pocket')}<span class="nm">${esc(f.n)}<small>${esc(f.size)}${f.type !== 'top' ? ` · sâu` : ''}</small></span>${f.type !== 'top' ? `<input type="number" step="any" data-fd="${i}" value="${fmt(f.depth, 3)}" style="width:80px;height:32px">` : ''}</div>`).join('')}</div></section>` : ''}
    ${this.plan ? `<section class="pcard"><h3>${icon('op_pocket')}Kế hoạch gia công · ước tính ~${fmt(totalMin, 1)} phút</h3><p class="hint" style="margin-top:0">Đổi thứ tự: bấm ▲ ▼, kéo tay nắm ⋮⋮, hoặc giữ ngón tay lên nguyên công rồi kéo lên/xuống.</p><div class="aplist">
      ${this.plan.map((p, i) => { const t = P.tools.find(x => x.id === p.tool); return `<div class="aprow ${p.on ? '' : 'off'}" data-row="${i}"><span class="dsh" title="Kéo để đổi thứ tự">${icon('grip')}</span><b class="apn">${i + 1}</b><input type="checkbox" data-p="${i}" ${p.on ? 'checked' : ''}><div class="apm"><div class="apt">${icon(OPK[p.kind].ic)} ${esc(OPK[p.kind].vi)}${p.extra.fin ? ' (tinh)' : ''}${p.extra.cycle ? ' · ' + (LANG === 'en' ? p.extra.cycle : ({ spot: 'khoan tâm', drill: 'khoan', peck: 'khoan mổ', chip: 'bẻ phoi', tap: 'taro', bore: 'doa' })[p.extra.cycle] || p.extra.cycle) : ''}</div><small class="mut">${esc(p.fn)} · T${t.num} Ø${fmt(t.d / UK(), UK() > 1 ? 4 : 2)}${t.name.includes('(Auto)') ? ' <i class="badge">mới</i>' : ''} · S${p.cd.rpm} F${fmt(p.cd.feed / UK(), 1)}</small></div><div class="apb"><button class="ib" data-up="${i}" ${i ? '' : 'disabled'} title="Lên">${icon('up')}</button><button class="ib" data-dn="${i}" ${i < this.plan.length - 1 ? '' : 'disabled'} title="Xuống">${icon('down')}</button><button class="ib" data-del="${i}" title="Xoá">${icon('trash')}</button></div></div>`; }).join('')}
      </div>
      <div class="row gap wrap" style="margin-top:10px"><select id="aAdd" style="width:auto"><option value="">+ Thêm nguyên công…</option>${Object.entries(OPK).filter(([, k]) => k.g !== 'turn').map(([k, v]) => `<option value="${k}">${v.vi}</option>`).join('')}</select><button class="btn" id="aApply">${icon('check')}Áp dụng vào CAM</button></div>
      <p class="hint">S/F tính theo vật liệu, lớp phủ dao, kiểu cắt (Adaptive bù mỏng phoi) và bị giới hạn theo máy. Đồ gá đề xuất: <b>${FIXTURES[this.fixture]}</b>.</p></section>` : `<section class="pcard"><p class="empty">Nhấn “Phân tích & lập kế hoạch”. Auto dùng bản vẽ đang có ở tab Vẽ 2D (mẫu: tấm đế có hốc và 4 lỗ Ø6.8 → nhận ra lỗ ren M8).</p></section>`}
    </div>`;
    const re = () => this.render(el);
    el.querySelectorAll('[data-o]').forEach(i => i.onchange = () => { o[i.dataset.o] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value; this.plan = null; re(); });
    el.querySelectorAll('[data-f]').forEach(i => i.onchange = () => { this.feats[+i.dataset.f].on = i.checked; this.buildPlan(); re(); });
    el.querySelectorAll('[data-fd]').forEach(i => i.onchange = () => { this.feats[+i.dataset.fd].depth = +i.value; this.buildPlan(); re(); });
    el.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { this.plan[+i.dataset.p].on = i.checked; re(); });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { this.plan.splice(+b.dataset.del, 1); re(); });
    el.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) [this.plan[i - 1], this.plan[i]] = [this.plan[i], this.plan[i - 1]]; re(); });
    el.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; if (i < this.plan.length - 1) [this.plan[i + 1], this.plan[i]] = [this.plan[i], this.plan[i + 1]]; re(); });
    const apl = el.querySelector('.aplist'); if (apl) DragSort.attach(apl, '.aprow', (from, to) => { const [x] = this.plan.splice(from, 1); this.plan.splice(to, 0, x); re(); });
    $('#aRun', el).onclick = () => { try { this.analyze(); this.buildPlan(); } catch (e) { this.log = [e.message]; toast(e.message, 'err', 4000); } re(); };
    $('#aImp', el).onclick = () => pickFile('.dxf,.stl,.obj,.step,.stp', (d, n) => { if (/\.dxf$/i.test(n)) DXF.import(new TextDecoder().decode(d)); else if (/\.(step|stp)$/i.test(n)) STEP.import(new TextDecoder().decode(d), n); else M3.importMesh(d, n); this.feats = null; this.plan = null; toast('Đã nhập ' + n + ' — nhấn Phân tích', 'ok'); re(); }, true);
    const ad = $('#aAdd', el); if (ad) ad.onchange = () => { const k = ad.value; if (!k) return; const t = P.tools.find(x => OPK[k].tools.includes(x.type)); if (!t) return toast('Thư viện chưa có dao cho ' + OPK[k].n, 'err'); const f = this.feats.find(x => x.type === 'outer'); this.plan.push({ id: uid('ap'), kind: k, feat: f?.id, fn: f?.n || '', tool: t.id, cd: cutData(t, MATX.cur(), 'rough', MACHINES[CAMX.setup().machine]), strat: 'rough', on: true, extra: {} }); re(); };
    const ap = $('#aApply', el); if (ap) ap.onclick = () => this.apply();
  }
};
PAGES.auto = { hint: 'Tự động lập trình theo bản vẽ — chọn, xóa, thêm, đổi thứ tự nguyên công', render: el => Auto.render(el) };
