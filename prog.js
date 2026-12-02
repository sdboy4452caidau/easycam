// EasyCAM — faster programming & safety: shop templates, operation order optimiser, multi-part tables (G54–G59 / G54.1 Pn),
// chatter check, G-code read-back per tool, in-app assistant, 5-minute lessons with sample parts.
'use strict';
const tx_ = (v, e) => LANG === 'en' ? e : v;
// ======================= 1. shop templates =======================
const TPL = {
  key: 'easycam.tpl',
  list() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch (e) { return []; } },
  put(L) { try { localStorage.setItem(this.key, JSON.stringify(L)); } catch (e) { toast(tx_('Không lưu được mẫu', 'Could not save the template'), 'err'); } },
  role(op, s) {
    const k = op.kind, src = op.picks?.src;
    if (k === 'face' || src === 'stock') return { role: 'top' };
    if (['drill', 'bore', 'thread'].includes(k) || src === 'holes') { let d = null; try { d = pickedHoles(op)[0]?.d || null; } catch (e) { } const T = CAMX.tool(op.tool); return { role: 'holes', d: d ? +d.toFixed(3) : null, tap: T?.type === 'tap' ? +T.d : null }; }
    if (['pocket', 'adaptive', 'offset2d', 'rest'].includes(k)) return { role: 'pocket' };
    if (k === 'contour') return { role: op.side === 'inside' || op.picks?.sel === 'pocket' ? 'inner' : 'outer' };
    if (k === 'chamfer2d') return { role: op.picks?.sel === 'pocket' ? 'inner' : 'outer' };
    return { role: 'any' };
  },
  toolSpec(T) { if (!T) return null; const { type, d, cr, ang, pitch, z, fl, sd, oal, stick, name, coat, mat, holder, u } = T; return { type, d, cr, ang, pitch, z, fl, sd, oal, stick, name, coat, mat, holder, u }; },
  save(name, scope) {
    const s = CAMX.setup(), ops = scope === 'op' ? s.ops.filter(o => o.id === CAMV.selOp) : s.ops.filter(o => o.on); if (!ops.length) return toast(tx_('Chưa có nguyên công để lưu', 'No operations to save'), 'err');
    const L = this.list(); L.unshift({ id: uid('tp'), name: name || `${tx_('Mẫu', 'Template')} ${L.length + 1}`, mat: P.material || 'al6061', units: P.units, t: Date.now(),
      ops: ops.map(o => { const c = clone(o); delete c.id; delete c.tool; delete c.picks; return { ...this.role(o, s), tool: this.toolSpec(CAMX.tool(o.tool)), op: c }; }) });
    this.put(L); toast(tx_(`Đã lưu mẫu “${L[0].name}” (${ops.length} nguyên công)`, `Saved template “${L[0].name}” (${ops.length} operations)`), 'ok');
  },
  tool(spec, made) { if (!spec) return null; let t = P.tools.find(x => x.type === spec.type && Math.abs(x.d - spec.d) < .011 && (spec.type !== 'tap' || Math.abs((x.pitch || 0) - (spec.pitch || 0)) < .01)); if (t) return t;
    t = { ...spec, id: uid('t'), num: Math.max(0, ...P.tools.map(x => +x.num || 0)) + 1, lib: tx_('Mẫu xưởng', 'Shop templates') }; t.rpm = t.rpm || 3000; t.feed = t.feed || 500; t.plunge = t.plunge || 150; P.tools.push(t); made.push(t); return t; },
  apply(id) {
    const tp = this.list().find(x => x.id === id); if (!tp) return; const s = CAMX.setup(); if (s.kind === 'turn') return toast(tx_('Chọn thiết lập phay', 'Pick a milling setup'), 'err');
    let feats = []; try { Auto.feats = null; feats = Auto.analyze(); } catch (e) { return toast(e.message, 'err', 4000); }
    const add = [], made = [], skipped = [];
    tp.ops.forEach(x => { const base = () => { const o = { ...newOp(x.op.kind, s), ...clone(x.op), id: uid('o') }; const T = this.tool(x.tool, made); if (T) o.tool = T.id; return o; };
      if (x.role === 'top') { const o = base(); o.picks = { src: 'stock' }; add.push(o); return; }
      if (x.role === 'outer') { const f = feats.find(f => f.type === 'outer'); if (!f) return skipped.push(x.op.name); const o = base(); o.picks = { src: 'loops', sel: 'ids', ids: f.loop.ids }; o.side = x.op.side === 'inside' ? 'outside' : (x.op.side || 'outside'); if (o.kind === 'contour') o.side = 'outside'; add.push(o); return; }
      if (x.role === 'pocket' || x.role === 'inner') { const ps = feats.filter(f => f.type === 'pocket' || f.type === 'slot'); if (!ps.length) return skipped.push(x.op.name);
        ps.forEach(f => { const o = base(); o.picks = { src: 'loops', sel: 'ids', ids: f.loop.ids }; o.name = `${x.op.name} · ${f.n}`; if (x.role === 'inner') o.side = 'inside'; if (o.bot?.ref === 'mt' || o.bot?.ref === 'abs') o.bot = { ref: 'mt', off: -f.depth }; add.push(o); }); return; }
      if (x.role === 'holes') { const hs = feats.filter(f => ['hole', 'tapped', 'bigHole'].includes(f.type) && (!x.d || Math.abs(f.d - x.d) < .06 || (x.tap && f.tap && Math.abs(f.tap[0] - x.tap) < .01)));
        if (!hs.length) return skipped.push(x.op.name); hs.forEach(f => { const o = base(); o.picks = { src: 'holes', holes: f.holes }; o.name = `${x.op.name} · ${f.n}`; if (o.kind === 'drill') o.bot = { ref: 'mt', off: -f.depth }; add.push(o); }); return; }
      const o = base(); o.picks = clone(x.op.picks || { src: 'loops', sel: 'all' }); add.push(o); });
    editSec(tx_('Áp mẫu ', 'Apply template ') + tp.name, ['setups', 'tools'], () => s.ops.push(...add));
    CAM.genAll(s); UI.rightCards?.(); CAMV.build?.();
    toast(tx_(`“${tp.name}”: thêm ${add.length} nguyên công${made.length ? `, tạo ${made.length} dao` : ''}${skipped.length ? ` · bỏ qua ${skipped.length} (không có đặc trưng phù hợp)` : ''}`, `“${tp.name}”: added ${add.length} operations${made.length ? `, created ${made.length} tools` : ''}${skipped.length ? ` · skipped ${skipped.length} (no matching feature)` : ''}`), 'ok', 4500);
  },
  dlg() {
    const L = this.list(), role = { top: tx_('mặt trên', 'top'), pocket: tx_('mọi hốc', 'every pocket'), inner: tx_('vách hốc', 'pocket walls'), outer: tx_('biên ngoài', 'outside'), holes: tx_('lỗ', 'holes'), any: tx_('giữ nguyên', 'as saved') };
    const d = UI.modal(`<h3>${icon('copy')}${tx_('Mẫu nguyên công của xưởng', 'Shop operation templates')}</h3>
      <div class="row gap" style="margin-bottom:8px"><input type="text" id="tpName" placeholder="${tx_('Tên mẫu, vd. Hốc nhôm 6061', 'Template name, e.g. Aluminium pocket')}" style="flex:1"><select id="tpScope"><option value="setup">${tx_('Cả thiết lập', 'Whole setup')}</option><option value="op" ${CAMV.selOp ? 'selected' : ''}>${tx_('Nguyên công đang chọn', 'Selected operation')}</option></select><button class="btn sm" id="tpSave">${icon('save')}${tx_('Lưu', 'Save')}</button></div>
      ${L.length ? `<div class="list">${L.map(t => `<div class="li"><span class="nm">${esc(t.name)}<small>${t.ops.map(o => `${esc(OPK[o.op.kind] ? (LANG === 'en' ? OPK[o.op.kind].n : OPK[o.op.kind].vi) : o.op.kind)} → ${role[o.role] || o.role}${o.d ? ' Ø' + fmt(o.d) : ''}`).join(' · ')}</small></span><button class="btn sm" data-tpa="${t.id}">${tx_('Áp', 'Apply')}</button><button class="btn ghost sm" data-tpd="${t.id}" title="${tx_('Xoá', 'Delete')}">${icon('trash')}</button></div>`).join('')}</div>` : `<p class="empty">${tx_('Chưa có mẫu. Làm xong một chi tiết, đặt tên rồi bấm Lưu.', 'No templates yet. Finish a part, name it and press Save.')}</p>`}
      <p class="hint">${tx_('Khi áp: hốc / lỗ / biên được nhận dạng lại trên bản vẽ mới; lỗ khớp theo Ø; dao lấy từ thư viện hoặc tự tạo.', 'When applied, pockets / holes / outlines are recognised again on the new drawing; holes match by Ø; tools come from the library or are created.')}</p>`);
    d.querySelector('#tpSave').onclick = () => { this.save(d.querySelector('#tpName').value.trim(), d.querySelector('#tpScope').value); UI.closeModal(); this.dlg(); };
    d.querySelectorAll('[data-tpa]').forEach(b => b.onclick = () => { UI.closeModal(); this.apply(b.dataset.tpa); });
    d.querySelectorAll('[data-tpd]').forEach(b => b.onclick = () => { this.put(this.list().filter(x => x.id !== b.dataset.tpd)); UI.closeModal(); this.dlg(); });
  }
};
// ======================= 2. operation order optimiser =======================
const OPTORD = {
  stage(o) { const k = o.kind, T = CAMX.tool(o.tool);
    if (OPK[k]?.g === 'probe') return -1; if (k === 'face') return 0;
    if (k === 'drill') return o.cycle === 'spot' || T?.type === 'spot' ? 3 : o.cycle === 'tap' || T?.type === 'tap' ? 5 : 4;
    if (['thread', 'bore'].includes(k)) return 5; if (['chamfer2d', 'deburr5', 'engrave', 'vcarve', 'trace'].includes(k)) return 6;
    if (['finish3d', 'tilt5', 'finish4', 'swarf5'].includes(k)) return 2; if (k === 'contour') return (+o.stl || 0) > 0 || o.finish ? 1 : 2; return 1; },
  geom(o) { const g = new Set(); (o.picks?.ids || []).forEach(i => g.add('e' + i)); try { if (['drill', 'bore', 'thread'].includes(o.kind)) pickedHoles(o).forEach(h => g.add(`h${Math.round(h.x * 100)},${Math.round(h.y * 100)}`)); } catch (e) { }
    if (o.picks?.sel && o.picks.sel !== 'ids') g.add('sel:' + o.picks.sel); if (o.picks?.src === 'model') g.add('model'); return g; },
  plan(s) {
    const ops = s.ops.filter(o => o.on), info = ops.map((o, i) => ({ o, i, st: this.stage(o), g: this.geom(o), T: o.tool })), n = info.length;
    const share = (a, b) => { if (!a.g.size || !b.g.size) return true; for (const x of a.g) if (b.g.has(x)) return true; if ((a.g.has('sel:all') || b.g.has('sel:all'))) return true; return false; };
    const pre = info.map(b => info.filter(a => a !== b && (a.st < b.st) && (a.st <= 0 || b.st >= 6 || share(a, b)) || (a !== b && a.st === b.st && a.st === 1 && a.o.kind === 'contour' && b.o.kind === 'contour' && share(a, b) && a.i < b.i && (+a.o.stl || 0) > (+b.o.stl || 0))));
    const done = new Set(), out = []; let cur = null, pos = null;
    const startOf = x => { const r = CAM.gen(x.o, s); return r.moves?.[1] || r.moves?.[0] || null; }, endOf = x => { const r = CAM.gen(x.o, s); const m = r.moves || []; return m[m.length - 1] || null; };
    while (out.length < n) { const av = info.filter((x, k) => !done.has(x) && pre[k].every(p => done.has(p))); if (!av.length) { info.filter(x => !done.has(x)).forEach(x => { done.add(x); out.push(x); }); break; }
      let cand = av.filter(x => x.T === cur); if (!cand.length) { const cnt = new Map(); av.forEach(x => cnt.set(x.T, (cnt.get(x.T) || 0) + 1)); const minSt = Math.min(...av.map(x => x.st)); const pool = av.filter(x => x.st === minSt); const best = [...new Set(pool.map(x => x.T))].sort((a, b) => cnt.get(b) - cnt.get(a))[0]; cand = pool.filter(x => x.T === best); }
      if (pos && cand.length > 1) cand.sort((a, b) => { const sa = startOf(a), sb = startOf(b); return (sa ? Math.hypot(sa.x - pos.x, sa.y - pos.y) : 1e9) - (sb ? Math.hypot(sb.x - pos.x, sb.y - pos.y) : 1e9); }); else cand.sort((a, b) => a.i - b.i);
      const x = cand[0]; done.add(x); out.push(x); cur = x.T; pos = endOf(x) || pos; }
    return out.map(x => x.o);
  },
  cost(s, ops) { let tc = 0, g0 = 0, last = null, end = null; ops.forEach(o => { const r = CAM.gen(o, s); if (o.tool !== last) tc++; last = o.tool; const m = r.moves || []; if (end && m[1]) g0 += Math.hypot(m[1].x - end.x, m[1].y - end.y); end = m[m.length - 1] || end; }); return { tc, g0 }; },
  run() { const s = CAMX.setup(); if (s.kind === 'turn') return toast(tx_('Chỉ cho thiết lập phay', 'Milling setups only'), 'err'); const on = s.ops.filter(o => o.on); if (on.length < 3) return toast(tx_('Cần ít nhất 3 nguyên công', 'Needs at least 3 operations'), 'info');
    const a = this.cost(s, on), np = this.plan(s), b = this.cost(s, np);
    if (np.every((o, i) => o === on[i])) return toast(tx_(`Thứ tự đã tối ưu · ${a.tc} lần thay dao`, `Order is already optimal · ${a.tc} tool changes`), 'ok');
    const off = s.ops.filter(o => !o.on); editSec(tx_('Tối ưu thứ tự', 'Optimise order'), ['setups'], () => { s.ops = np.concat(off); });
    UI.rightCards?.(); CAMV.build?.();
    toast(tx_(`Thay dao ${a.tc} → ${b.tc} · G0 giữa nguyên công ${fmt(a.g0 / UK(), 0)} → ${fmt(b.g0 / UK(), 0)} ${UK() > 1 ? 'in' : 'mm'} · ↶ để hoàn tác`, `Tool changes ${a.tc} → ${b.tc} · rapids between ops ${fmt(a.g0 / UK(), 0)} → ${fmt(b.g0 / UK(), 0)} ${UK() > 1 ? 'in' : 'mm'} · ↶ to undo`), 'ok', 5000); }
};
// ======================= 3. several parts on one table =======================
const MULTI = {
  of(s) { const m = s.multi; return m?.on && s.kind !== 'turn' ? { nx: Math.max(1, +m.nx || 1), ny: Math.max(1, +m.ny || 1), dx: +m.dx || 0, dy: +m.dy || 0, mode: m.mode || 'g5x', order: m.order || 'op' } : null; },
  wcs(s, k, post) { const m = this.of(s); const base = +(String(s.wcs || 'G54').match(/G5(\d)/)?.[1] || 4);
    if (m.mode === 'g541') return post === 'siemens' ? `G${505 + k}` : `G54.1 P${k + 1}`; const n = base + k; return n <= 9 ? `G5${n}` : (post === 'siemens' ? `G${505 + n - 10}` : `G54.1 P${n - 9}`); },
  copies(s) { const m = this.of(s); if (!m) return [{ dx: 0, dy: 0, k: 0 }]; const c = []; for (let j = 0; j < m.ny; j++) for (let i = 0; i < m.nx; i++) c.push({ dx: i * m.dx, dy: j * m.dy, k: c.length }); return c; },
  html(s) { if (s.kind === 'turn') return ''; const m = s.multi || {}, n = (Math.max(1, +m.nx || 1)) * (Math.max(1, +m.ny || 1)), u = UK(), un = u > 1 ? 'in' : 'mm';
    return `<div class="pcard" style="margin:8px 0;padding:10px"><b>${icon('nest')} ${tx_('Nhiều chi tiết trên bàn', 'Several parts on the table')}</b>
      <div class="form2" style="margin-top:6px"><label>${tx_('Bật', 'On')}<select data-multi="on"><option value="0">${tx_('Không', 'Off')}</option><option value="1" ${m.on ? 'selected' : ''}>${tx_('Có', 'On')}</option></select></label>
      <label>${tx_('Gốc cho từng chi tiết', 'Offset per part')}<select data-multi="mode"><option value="g5x" ${m.mode !== 'g541' ? 'selected' : ''}>G54–G59</option><option value="g541" ${m.mode === 'g541' ? 'selected' : ''}>G54.1 P1–P48</option></select></label>
      <label>${tx_('Số cột (X)', 'Columns (X)')}<input type="number" min="1" data-multi="nx" value="${m.nx || 2}"></label><label>${tx_('Số hàng (Y)', 'Rows (Y)')}<input type="number" min="1" data-multi="ny" value="${m.ny || 1}"></label>
      <label>${tx_(`Bước X (${un})`, `Pitch X (${un})`)}<input type="number" step="any" data-multi="dx" value="${fmt((m.dx ?? 120) / u, u > 1 ? 4 : 2)}"></label><label>${tx_(`Bước Y (${un})`, `Pitch Y (${un})`)}<input type="number" step="any" data-multi="dy" value="${fmt((m.dy ?? 0) / u, u > 1 ? 4 : 2)}"></label>
      <label>${tx_('Thứ tự chạy', 'Run order')}<select data-multi="order"><option value="op" ${m.order !== 'part' ? 'selected' : ''}>${tx_('Theo nguyên công (ít thay dao)', 'By operation (fewer tool changes)')}</option><option value="part" ${m.order === 'part' ? 'selected' : ''}>${tx_('Xong từng chi tiết', 'Part by part')}</option></select></label></div>
      ${m.on ? `<p class="hint">${n} ${tx_('chi tiết', 'parts')}: ${this.copies(s).slice(0, 8).map(c => `${this.wcs(s, c.k, s.post)} = ${s.wcs} + X${fmt(c.dx / u, 3)} Y${fmt(c.dy / u, 3)}`).join(' · ')}${n > 8 ? ' …' : ''}</p>` : ''}</div>`; },
  expand(s) { const m = this.of(s); if (!m) return null; const cs = this.copies(s), ops = s.ops.filter(o => o.on), out = [];
    const mk = (o, c, prev) => ({ ...o, id: `${o.id}~${c.k}`, wcs: this.wcs(s, c.k, s.post), _same: prev && prev.tool === o.tool, name: `${o.name} · #${c.k + 1}` });
    if (m.order === 'part') cs.forEach(c => ops.forEach(o => out.push(mk(o, c, out[out.length - 1])))); else ops.forEach(o => cs.forEach(c => out.push(mk(o, c, out[out.length - 1]))));
    return { ...s, ops: out }; }
};
{
  const pp0 = postProgram;
  window.postProgram = postProgram = function (setup) { const X = MULTI.expand(setup); if (!X) return pp0(setup); try { const r = pp0(X); return r; } finally { X.ops.forEach(o => CAM.paths.delete(o.id)); } };
  const ph0 = PLANE.html.bind(PLANE); PLANE.html = function (setup, M) { return ph0(setup, M) + MULTI.html(setup); };
  document.addEventListener('change', e => { const el = e.target.closest?.('[data-multi]'); if (!el) return; const s = CAMX.setup(), k = el.dataset.multi; editSec(tx_('Nhiều chi tiết', 'Several parts'), ['setups'], () => { s.multi ||= { on: false, nx: 2, ny: 1, dx: 120, dy: 0, mode: 'g5x', order: 'op' }; s.multi[k] = k === 'on' ? el.value === '1' : ['dx', 'dy'].includes(k) ? +el.value * UK() : ['nx', 'ny'].includes(k) ? Math.max(1, Math.round(+el.value)) : el.value; }); UI.rightCards?.(); CAMV.build?.(); });
  // show the extra parts in the CAM view
  const bp0 = CAMV.buildPaths.bind(CAMV);
  CAMV.buildPaths = function (g, setup) { bp0(g, setup); const m = MULTI.of(setup); if (!m || typeof THREE === 'undefined') return; try { const T = THREE, S = CAMX.stock(setup), arr = [];
      setup.ops.filter(o => o.on).forEach(o => { const r = CAM.paths.get(o.id); if (!r?.moves) return; const mv = r.moves, step = Math.max(1, Math.floor(mv.length / 3000)); for (let i = step; i < mv.length; i += step) { const a = mv[i - step], b = mv[i]; if (b.t === 0) continue; MULTI.copies(setup).slice(1).forEach(c => arr.push(a.x + c.dx, a.y + c.dy, a.z, b.x + c.dx, b.y + c.dy, b.z)); } });
      MULTI.copies(setup).slice(1).forEach(c => { const bx = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(S.x1 - S.x0, S.y1 - S.y0, S.z1 - S.z0)), new T.LineBasicMaterial({ color: 0x8a96a3, transparent: true, opacity: .6 })); bx.position.set((S.x0 + S.x1) / 2 + c.dx, (S.y0 + S.y1) / 2 + c.dy, (S.z0 + S.z1) / 2); g.add(bx); });
      if (arr.length) { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); g.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: new T.Color(Theme.s.cut || '#3d8bff'), transparent: true, opacity: .35 }))); } } catch (e) { } };
}
// ======================= 4. chatter check =======================
const CHAT = {
  // first bending mode of the tool as a cantilever (flutes ≈ 0.8·D core), softened ×0.6 for the holder / spindle
  fn(T) { const L = Math.max(1, +T.stick || (+T.d * 3)) / 1000, De = Math.max(.5, +T.d * .8) / 1000, hss = /HSS/i.test(T.mat || ''), c = hss ? 5092 : 6433; return .6 * .5596 * (De / 4) * c / (L * L); },
  check(op, s) { const T = CAMX.tool(op.tool); if (!T || OPK[op.kind]?.g === 'turn' || ['drill', 'tap', 'spot', 'probe'].includes(T.type) || OPK[op.kind]?.g === 'probe') return null;
    const LD = (+T.stick || T.d * 3) / T.d; if (LD < 3.5) return null; const z = Math.max(1, +T.z || 2), fn = this.fn(T), M = MACHINES[s.machine] || {}, rpm = +op.rpm || +T.rpm || 1000, max = Math.min(M.rpm || 1e9, rpm * 1.3);
    const lobes = []; for (let N = 0; N < 40; N++) { const S = 60 * fn / (z * (N + 1)); if (S <= max && S >= rpm * .5) lobes.push(Math.round(S)); }
    const best0 = lobes.sort((a, b) => Math.abs(a - rpm) - Math.abs(b - rpm))[0], near = best0 && Math.abs(best0 - rpm) / rpm < .03, best = near ? null : best0;
    return { LD, fn, best, lv: LD > 6 ? 'err' : 'warn', msg: tx_(`Dao nhô ${fmt(LD, 1)}×Ø — dễ rung (tần số riêng ≈ ${fmt(fn, 0)} Hz). ${best ? `Thử S ${best}` : near ? 'S hiện tại gần vùng ổn định; giữ S, rút ngắn nhô dao nếu được' : 'Giảm nhô dao'}${LD > 5 ? ', giảm ăn ngang/sâu 30–50 %' : ''}.`, `Tool sticks out ${fmt(LD, 1)}×Ø — chatter risk (natural freq ≈ ${fmt(fn, 0)} Hz). ${best ? `Try S ${best}` : near ? 'current S sits near a stable pocket; keep it and shorten the stick-out if you can' : 'Shorten the stick-out'}${LD > 5 ? ', cut WOC/DOC by 30–50 %' : ''}.`) }; }
};
{ const rc0 = runChecks; window.runChecks = runChecks = function (setup) { const out = rc0(setup); if (setup.kind === 'turn') return out; setup.ops.filter(o => o.on).forEach(o => { const c = CHAT.check(o, setup); if (c) out.push({ lv: 'warn', op: o.name, msg: c.msg }); }); return out; }; }
// ======================= 5. G-code read-back, one operation per tool =======================
const NCREAD = {
  open() { pickFile('.nc,.tap,.ngc,.txt,.gcode,.mpf,.h,.eia,*', (text, name) => this.import(text, name)); },
  import(text, name = 'program.nc') {
    const s0 = CAMX.setup(); if (s0.kind === 'turn') return toast(tx_('Chọn thiết lập phay trước', 'Pick a milling setup first'), 'err');
    const r = GCODE.parse(text, { startZ: 50 }), seq = []; r.moves.forEach(m => { if (m.T != null && !seq.includes(m.T)) seq.push(m.T); }); if (!seq.length) seq.push(null);
    const inch = r.inch, comments = {}; text.split(/\r?\n/).forEach(l => { const m = /\(\s*T(\d+)\s+([^)]*)\)/i.exec(l); if (m) comments[+m[1]] = m[2]; });
    const s = newSetup('mill'); s.name = 'NC · ' + name; s.machine = s0.machine; s.post = s0.post; s.stock = clone(s0.stock); s.origin = s0.origin; s.ops = []; const made = [];
    seq.forEach(tn => { let T = tn != null ? P.tools.find(t => +t.num === +tn && !LATHE_TYPES.includes(t.type)) : null;
      if (!T) { const dIn = NCLEARN?.toolDia?.(comments[tn] || '', inch), d = dIn ? +(dIn * 25.4).toFixed(3) : 10, cm = (comments[tn] || '').toUpperCase(), type = /DRILL|KHOAN/.test(cm) ? 'drill' : /TAP|TARO/.test(cm) ? 'tap' : /SPOT|CENTER/.test(cm) ? 'spot' : /BALL|CAU/.test(cm) ? 'ball' : /FACE|MAT/.test(cm) ? 'face' : /CHAM|VAT/.test(cm) ? 'chamfer' : 'flat';
        T = { id: uid('t'), num: tn ?? Math.max(0, ...P.tools.map(t => +t.num || 0)) + 1, type, name: `T${tn ?? ''} ${comments[tn] || 'NC'}`.trim(), d, cr: type === 'ball' ? d / 2 : 0, ang: type === 'drill' ? 118 : 90, fl: d * 3, sd: d, oal: d * 8, stick: d * 4, z: 3, rpm: 3000, feed: 500, plunge: 150, lib: 'NC · ' + name }; P.tools.push(T); made.push(T); }
      const o = newOp('ncfile', s); Object.assign(o, { code: text, ncT: tn, tool: T.id, name: `T${tn ?? '?'} · ${T.name}` }); s.ops.push(o); });
    editSec(tx_('Đọc NC ', 'Read NC ') + name, ['setups', 'tools'], () => { P.setups.push(s); P.cs = s.id; });
    UI.setWs('cam'); toast(tx_(`${name}: ${seq.length} dao → ${seq.length} nguyên công${made.length ? ` · tạo ${made.length} dao từ ghi chú` : ''}. Bấm Mô phỏng để kiểm tra va chạm.`, `${name}: ${seq.length} tools → ${seq.length} operations${made.length ? ` · ${made.length} tools created from comments` : ''}. Press Simulate to check collisions.`), 'ok', 5000);
  }
};
{
  const g0 = GEN.ncfile;
  GEN.ncfile = function (op, T, H) { if (op.ncT === undefined) return g0(op, T, H);
    if (!op.code?.trim()) R('dán chương trình G-code vào nguyên công này'); const setup = CAM._gs || CAMX.setup(), O = CAMX.origin(setup), r = GCODE.parse(op.code, { startZ: H.clear - O.z }), B = new PathB(H, op);
    const mv = r.moves.filter(m => op.ncT === null ? true : +m.T === +op.ncT); if (!mv.length) R(tx_('không có chuyển động cho dao này', 'no motion for this tool'));
    mv.forEach((m, i) => B.push(i === 0 ? 0 : m.t, m.x + O.x, m.y + O.y, m.z + O.z, m.f || op.feed));
    B.notes.push(tx_(`T${op.ncT ?? '?'}: ${mv.length} điểm · ${r.inch ? 'inch' : 'mm'}`, `T${op.ncT ?? '?'}: ${mv.length} points · ${r.inch ? 'inch' : 'mm'}`)); r.errs.slice(0, 4).forEach(e => B.notes.push('⚠ ' + e)); return B; };
}
// ======================= 6. assistant =======================
const ASK = {
  MAT: [[/nh[oô]m|alu|6061|7075|2024|5052/i, null], [/7075/i, 'al7075'], [/6061/i, 'al6061'], [/2024/i, 'al2024'], [/inox|stainless|sus|304/i, 'ss304'], [/316/i, 'ss316'], [/303/i, 'ss303'], [/17-?4/i, 'ss174'], [/4140|scm/i, 's4140'], [/1045|c45|s45/i, 's1045'], [/1018|ct3|s20c|th[eé]p th[uư][oờ]ng|mild/i, 's1018'], [/d2|skd11/i, 'd2'], [/titan|ti-?6/i, 'ti64'], [/inconel|718/i, 'in718'], [/gang|cast iron|fc/i, 'ci30'], [/đồng thau|brass|c360/i, 'c360'], [/đồng|copper/i, 'c110'], [/pom|delrin/i, 'pom'], [/nylon|pa66/i, 'pa66'], [/peek/i, 'peek'], [/mica|acrylic|pmma/i, 'pmma']],
  mat(q) { let id = null; this.MAT.forEach(([re, m]) => { if (re.test(q) && m) id = id || m; }); if (!id && /nh[oô]m|alu/i.test(q)) id = 'al6061'; if (!id && /th[eé]p|steel/i.test(q)) id = 's1045'; return id ? MATX.get(id) : null; },
  dia(q) { let m; const inch = /\binch\b|\bin\b|"/i.test(q);
    if ((m = /(?:^|[\s,(])[Mm]\s?(\d{1,2}(?:[.,]\d+)?)(?![\d.])/.exec(q))) return +m[1].replace(',', '.');
    if ((m = /(\d+)\s*\/\s*(\d+)/.exec(q))) return +m[1] / +m[2] * 25.4;
    if ((m = /(\d*[.,]?\d+)\s*mm/i.exec(q))) return +m[1].replace(',', '.');
    if ((m = /[ØøD⌀]\s*(\d*[.,]?\d+)/.exec(q)) || (m = /(?:dao|tool|khoan|drill|mill|phay|ngón)\D{0,6}(\d*[.,]?\d+)/i.exec(q)) || (m = /(?:^|\s)(\d*[.,]?\d+)(?=\s|$)/.exec(q))) { const v = +m[1].replace(',', '.'); return inch || (v < 1.01 && /^\s*\.|0\./.test(m[1])) ? v * 25.4 : v; }
    return null; },
  kind(q) { if (/taro|tap/i.test(q)) return ['tap', 'tap']; if (/khoan|drill/i.test(q)) return ['drill', 'drill']; if (/c[aầ]u|ball/i.test(q)) return ['ball', 'ball']; if (/m[aặ]t|face/i.test(q)) return ['face', 'face']; if (/r[aã]nh|slot/i.test(q)) return ['flat', 'slot']; if (/tinh|finish/i.test(q)) return ['flat', 'finish']; if (/adaptive|t[aả]i đều|hsm/i.test(q)) return ['flat', 'adaptive']; if (/ti[eệ]n|turn/i.test(q)) return ['turn', 'turn']; return ['flat', 'rough']; },
  answer(q) {
    const s = CAMX.setup(), u = UK(), un = u > 1 ? 'in' : 'mm', fU = v => u > 1 ? `${fmt(v / 25.4, 1)} in/ph` : `${Math.round(v)} mm/ph`;
    if (/l[oỗ]i|error|sai|t[aạ]i sao|why|c[aả]nh b[aá]o|warning|kh[oô]ng ch[aạ]y/i.test(q) && !/s\s*\/\s*f|t[oố]c độ|speed|feed/i.test(q)) {
      const C = runChecks(s).filter(c => c.lv !== 'ok'); if (!C.length) return tx_('Thiết lập hiện tại không có lỗi hay cảnh báo nào. 👍', 'The current setup has no errors or warnings. 👍');
      const fix = m => /clearance|an toàn/i.test(m) ? tx_('Tăng “Cao an toàn” trong tab Độ cao.', 'Raise “Clearance” in the Heights tab.') : /rapid|xuyên phôi/i.test(m) ? tx_('Tăng độ cao rút dao hoặc đổi điểm vào dao.', 'Raise the retract height or move the entry point.') : /shank|thân dao|holder|đầu kẹp|nhô/i.test(m) ? tx_('Dùng dao dài hơn / tăng “nhô dao” trong thư viện, hoặc giảm chiều sâu.', 'Use a longer tool / raise stick-out in the library, or cut shallower.') : /êtô|jaw|vise/i.test(m) ? tx_('Nâng phôi (kẹp sâu ít hơn) hoặc dừng đáy cao hơn.', 'Raise the part in the vise or stop higher.') : /rung|chatter/i.test(m) ? tx_('Rút ngắn nhô dao, dùng S gợi ý, giảm ăn ngang.', 'Shorten stick-out, use the suggested S, reduce WOC.') : /máy|machine|axis|trục/i.test(m) ? tx_('Chọn máy phù hợp trong Thiết lập.', 'Pick a suitable machine in the Setup.') : /narrower|nhỏ hơn dao|bore/i.test(m) ? tx_('Chọn dao nhỏ hơn hoặc đổi phía cắt.', 'Pick a smaller tool or change the side.') : tx_('Mở nguyên công, xem tab Dao / Độ cao / Đường chạy.', 'Open the operation and check the Tool / Heights / Passes tabs.');
      return C.slice(0, 6).map(c => `• <b>${esc(c.op)}</b>: ${esc(c.msg)}<br><span class="mut">→ ${fix(c.msg)}</span>`).join('<br>');
    }
    const mat = this.mat(q), d = this.dia(q);
    if (mat || d || /s\s*\/\s*f|t[oố]c độ|v[oò]ng quay|speed|feed|rpm/i.test(q)) {
      const M0 = mat || MATX.cur(), D = d || 10, [type, strat] = this.kind(q), T = P.tools.find(t => t.type === type && Math.abs(t.d - D) < .05) || { type, d: D, z: type === 'drill' ? 2 : type === 'face' ? 5 : 3, fl: D * 2.5, coat: type === 'drill' || type === 'tap' ? 'TiN' : 'AlTiN', mat: type === 'tap' ? 'HSS-E' : 'Carbide', pitch: TAPS.find(t => Math.abs(t[0] - D) < .01)?.[1] || 1 };
      const c = cutData(T, M0, strat, MACHINES[s.machine]);
      const feed = type === 'tap' ? c.rpm * (T.pitch || 1) : c.feed;
      return `<b>${esc(M0.n)} · ${type === 'tap' ? 'Taro' : type === 'drill' ? tx_('Khoan', 'Drill') : type === 'ball' ? tx_('Dao cầu', 'Ball mill') : type === 'face' ? tx_('Phay mặt', 'Face mill') : tx_('Phay ngón', 'End mill')} Ø${fmt(D / u, u > 1 ? 4 : 2)} ${un}</b> (${strat})<br>S <b>${Math.round(c.rpm)}</b> · F <b>${fU(feed)}</b>${c.ap && !['drill', 'tap'].includes(type) ? ` · ${tx_('sâu', 'DOC')} ${fmt(c.ap / u, u > 1 ? 3 : 2)} · ${tx_('ngang', 'WOC')} ${fmt(c.ae / u, u > 1 ? 3 : 2)} ${un}` : ''}${c.fz && type !== 'tap' ? ` · ${type === 'drill' ? 'f' : 'fz'} ${fmt(c.fz / u, 4)}${type === 'drill' ? (u > 1 ? ' in/v' : ' mm/v') : ''}` : ''}<br><span class="mut">Vc ≈ ${Math.round(c.vc || 0)} m/ph · ${esc(c.note || '')}</span><br><span class="mut">${tx_('Theo bảng vật liệu của app; S giới hạn theo máy đang chọn.', 'From the app’s material table; S capped by the selected machine.')}</span>`;
    }
    const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 2), hits = [];
    try { Guide.topics().forEach(g => { const t = (g.n || '') + ' ' + String(g.html || '').replace(/<[^>]+>/g, ' '); const sc = words.reduce((a, w) => a + (t.toLowerCase().includes(w) ? 1 : 0), 0); if (sc) hits.push([sc, g]); }); } catch (e) { }
    if (hits.length) return tx_('Trong Hướng dẫn có:', 'In the Guide:') + '<br>' + hits.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, g]) => `• <a href="#" data-gotoguide="${g.id || ''}">${esc(g.n || '')}</a>`).join('<br>');
    return tx_('Mình chưa hiểu câu hỏi. Thử: “S/F inox 304 dao Ø6”, “khoan Ø8.5 thép 1045”, “taro M8 nhôm”, hoặc “tại sao lỗi?”.', 'I did not get that. Try: “S/F 304 stainless 1/4 end mill”, “drill 8.5 mm 1045”, “tap M8 aluminium”, or “why the error?”.');
  },
  dlg() { const d = UI.modal(`<h3>${icon('guide')}${tx_('Trợ lý EasyCAM', 'EasyCAM assistant')}</h3><div id="askLog" style="max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:8px"><div class="pcard" style="padding:8px">${tx_('Hỏi về S/F, dao, vật liệu, hoặc “tại sao lỗi?”. Mình trả lời từ dữ liệu trong app (bảng vật liệu, thư viện dao, kiểm tra thiết lập, hướng dẫn) — không cần mạng.', 'Ask about speeds & feeds, tools, materials or “why the error?”. Answers come from the app’s own data (material table, tool library, setup checks, guide) — works offline.')}</div></div>
      <div class="row gap"><input type="text" id="askQ" placeholder="${tx_('vd. S/F inox 304 dao Ø6', 'e.g. S/F 304 stainless 1/4 end mill')}" style="flex:1"><button class="btn sm" id="askGo">${icon('next')}</button></div><div class="chips scroll" style="margin-top:6px">${[tx_('S/F nhôm 6061 dao Ø10', 'S/F 6061 aluminium Ø10 end mill'), tx_('khoan Ø6.8 thép 1045', 'drill 6.8 mm 1045 steel'), tx_('taro M8 inox', 'tap M8 stainless'), tx_('tại sao lỗi?', 'why the error?')].map(t => `<button class="chip" data-askq="${esc(t)}">${esc(t)}</button>`).join('')}</div>`);
    const go = q => { if (!q.trim()) return; const log = d.querySelector('#askLog'); log.insertAdjacentHTML('beforeend', `<div style="align-self:flex-end;max-width:85%" class="pcard"><b>${esc(q)}</b></div><div class="pcard" style="padding:8px;max-width:95%">${this.answer(q)}</div>`); log.scrollTop = 1e9; d.querySelector('#askQ').value = '';
      log.querySelectorAll('[data-gotoguide]').forEach(a => a.onclick = e => { e.preventDefault(); UI.closeModal(); UI.setWs('guide'); }); };
    d.querySelector('#askGo').onclick = () => go(d.querySelector('#askQ').value); d.querySelector('#askQ').onkeydown = e => { if (e.key === 'Enter') go(e.target.value); };
    d.querySelectorAll('[data-askq]').forEach(b => b.onclick = () => go(b.dataset.askq)); setTimeout(() => d.querySelector('#askQ')?.focus(), 50); }
};
// ======================= 7. five-minute lessons with sample parts =======================
const TUTOR = {
  L: {
    mill2d: { t: ['Phay 2D: tấm có hốc và lỗ ren', '2D milling: plate with pocket and tapped holes'], steps: [['Mở bài: chi tiết 80×50, hốc 40×20 sâu 5, 4 lỗ M6.', 'Open: 80×50 part, 40×20 pocket 5 deep, 4 × M6 holes.'], ['CAM › Tạo tất cả, rồi chạm từng nguyên công xem Dao / Độ cao / Đường chạy.', 'CAM › Generate all, then tap each operation to see Tool / Heights / Passes.'], ['Mô phỏng: xem phôi bị cắt, dừng ở mỗi lần thay dao.', 'Simulate: watch the stock being cut, pause at each tool change.'], ['NC: chọn post máy bạn, xuất chương trình.', 'NC: pick your machine’s post and export.'], ['Thử Auto: xoá nguyên công, Auto › Phân tích › Áp dụng.', 'Try Auto: delete the ops, Auto › Analyse › Apply.']] },
    turn: { t: ['Tiện: trục bậc có ren', 'Turning: stepped shaft with a thread'], steps: [['Mở bài: trục Ø40 dài 60, bậc Ø22/Ø28/Ø36, ren M22.', 'Open: Ø40 × 60 bar, steps Ø22/Ø28/Ø36, M22 thread.'], ['Thiết lập Tiện có 6 nguyên công: mặt đầu → thô → tinh → rãnh → ren → cắt đứt.', 'The lathe setup has 6 ops: face → rough → finish → groove → thread → part off.'], ['Chạm Tiện thô: đổi chiều sâu cắt (ap) và lượng chừa.', 'Tap Profile Rough: change depth of cut (ap) and stock to leave.'], ['Mô phỏng: phôi tròn bị tiện theo biên dạng.', 'Simulate: the bar is turned to the profile.'], ['NC: G96 (tốc độ cắt không đổi), G76 ren.', 'NC: G96 constant surface speed, G76 threading.']] },
    axis4: { t: ['4 trục: phá thô xoay và khắc quấn trục A', '4-axis: rotary rough and wrapped engraving'], steps: [['Mở bài: phôi Ø40 dài 100 trên mâm xoay A (Haas HRT210).', 'Open: Ø40 × 100 bar on the A rotary (Haas HRT210).'], ['Phá thô xoay A: xoắn quanh trục A xuống Ø30.', 'Rotary rough: helix around A down to Ø30.'], ['Quấn trục A: đường zigzag 2D quấn lên mặt trụ sâu 0.5 mm.', 'Rotary wrap: a 2D zigzag wrapped on the cylinder 0.5 mm deep.'], ['Mô phỏng: phôi tròn voxel bị cắt khi trục A quay.', 'Simulate: the round voxel stock is cut while A turns.'], ['NC: M11, G93 tiến dao nghịch thời gian, gốc Y0 Z0 tại tâm trục A.', 'NC: M11, G93 inverse-time feed, WCS Y0 Z0 on the A-axis centre.']] }
  },
  build(k) {
    const p = emptyProject(); p.name = tx_(this.L[k].t[0], this.L[k].t[1]); const ents = p.ents, add = e => { e.id = uid(); e.layer = e.layer || 'L1'; ents.push(e); return e; };
    const ml = p.setups.find(s => s.kind === 'mill'), tn = p.setups.find(s => s.kind === 'turn');
    const prevP = P; P = p; try {
      if (k === 'mill2d') { add({ type: 'pline', pts: [{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 50 }, { x: 0, y: 50 }], closed: true }); add({ type: 'pline', pts: [{ x: 20, y: 15 }, { x: 60, y: 15 }, { x: 60, y: 35 }, { x: 20, y: 35 }], closed: true }); [[8, 8], [72, 8], [72, 42], [8, 42]].forEach(([x, y]) => add({ type: 'circle', c: { x, y }, r: 2.5 }));
        ml.stock = { ...ml.stock, bot: (+ml.fixture?.grip || 5) + 1 }; ml.ops = [newOp('face', ml), newOp('pocket', ml), newOp('contour', ml), newOp('drill', ml)]; ml.ops[1].picks = { src: 'loops', sel: 'pocket' }; ml.ops[1].bot = { ref: 'mt', off: -5 }; ml.ops[2].picks = { src: 'loops', sel: 'outer' }; ml.ops[3].picks = { src: 'holes' }; p.cs = ml.id; }
      if (k === 'turn') { p.turnProfile = [{ z: 0, r: 0 }, { z: 0, r: 10 }, { z: -1, r: 11 }, { z: -20, r: 11 }, { z: -20, r: 14 }, { z: -35, r: 14 }, { z: -37, r: 18 }, { z: -55, r: 18 }]; tn.stock = { d: 40, l: 80, face: 1 }; tn.ops = ['t_face', 't_rough', 't_finish', 't_groove', 't_thread', 't_part'].map(x => newOp(x, tn)); tn.ops[5].pz = -58; p.cs = tn.id; }
      if (k === 'axis4') { ml.machine = 'vf2a'; ml.post = 'haas'; ml.stock = { mode: 'manual', x: 100, y: 40, z: 40, top: 0 }; for (let i = 0; i < 5; i++) add({ type: 'line', p1: { x: 35 + i * 8, y: i % 2 ? 10 : -10 }, p2: { x: 43 + i * 8, y: i % 2 ? -10 : 10 } });
        const r4 = newOp('rough4', ml), w4 = newOp('wrap4', ml), S4 = CAMX.stock(ml); ml.fixture = { ...ml.fixture, kind: 'rotary4', grip: 15 }; Object.assign(r4, { cylD: 40, tgtD: 30, ax0: +(S4.x0 + 15 + 6).toFixed(2), ax1: +(S4.x1 - 5).toFixed(2) }); Object.assign(w4, { cylD: 30, wdepth: .5 }); ml.ops = [r4, w4]; p.setups = [ml]; p.cs = ml.id; }
    } finally { P = prevP; }
    return p; },
  open(k) { UI.load(this.build(k)); UI.setWs('cam'); toast(tx_('Đã mở bài: ', 'Lesson opened: ') + tx_(this.L[k].t[0], this.L[k].t[1]), 'ok'); },
  html() { return Object.entries(this.L).map(([k, l]) => `<div class="pcard" style="padding:10px;margin:8px 0"><b>${esc(tx_(l.t[0], l.t[1]))}</b><ol style="margin:6px 0 8px;padding-left:20px">${l.steps.map(s => `<li>${esc(tx_(s[0], s[1]))}</li>`).join('')}</ol><button class="btn sm" data-tutor="${k}">${icon('play')}${tx_('Mở bài + chi tiết mẫu', 'Open lesson + sample part')}</button></div>`).join(''); }
};
document.addEventListener('click', e => { const b = e.target.closest?.('[data-tutor]'); if (b) { e.preventDefault(); TUTOR.open(b.dataset.tutor); } });
// ======================= UI hooks =======================
{
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); const T = (id, n, ic, act) => ({ id, n, ic, act });
    if (this.ws === 'cam' && !G.some(g => g.id === 'pg')) { const i = G.findIndex(g => g.id === 'run'); G.splice(i < 0 ? G.length : i, 0, { id: 'pg', n: tx_('Lập trình nhanh', 'Fast programming'), ic: 'auto', items: [T('tpl', tx_('Mẫu xưởng', 'Templates'), 'copy', () => TPL.dlg()), T('ord', tx_('Tối ưu thứ tự', 'Optimise order'), 'generate', () => OPTORD.run()), T('ncr', tx_('Đọc NC cũ', 'Read old NC'), 'nc', () => NCREAD.open()), T('ask', tx_('Trợ lý', 'Assistant'), 'guide', () => ASK.dlg())] }); }
    if (this.ws === 'cad') { const vf = G.find(g => g.id === 'vf'); if (vf && !vf.items.some(x => x.id === 'img2dxf') && typeof IMG2DXF !== 'undefined') vf.items.push(T('img2dxf', tx_('Ảnh → DXF', 'Photo → DXF'), 'import', () => IMG2DXF.pick())); }
    return G; };
  if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Lập trình nhanh': 'Fast programming', 'Mẫu xưởng': 'Templates', 'Tối ưu thứ tự': 'Optimise order', 'Đọc NC cũ': 'Read old NC', 'Trợ lý': 'Assistant', 'Ảnh → DXF': 'Photo → DXF' });
}
whenLazy(() => typeof Guide !== 'undefined', () => { const t0 = Guide.topics.bind(Guide); Guide.topics = function () { const T = t0(); if (!T.some(t => t.id === 'lessons')) T.unshift({ id: 'lessons', cat: T[0]?.cat, n: tx_('Bài học 5 phút + chi tiết mẫu', '5-minute lessons + sample parts'), ic: 'guide', html: TUTOR.html(), img: '' }); return T; }; });
