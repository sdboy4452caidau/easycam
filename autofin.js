// EasyCAM — Auto: finish passes after roughing (inside & outside), finish order, part tool library
'use strict';
{
  const tx = (v, e) => LANG === 'en' ? e : v;
  Object.assign(Auto.opt, { finOrder: 'each', finStl: null, finLead: null });
  const stl = () => Auto.opt.finStl ?? (UK() > 1 ? .254 : .2);
  // ---- plan: every rough (pocket / slot / outer) gets its finish; order right after its rough or after all roughs
  const _b = Auto.buildPlan.bind(Auto);
  Auto.buildPlan = function () {
    const o = this.opt; o.stl = stl();
    const before = new Set(P.tools.map(t => t.id)), plan = _b();
    // tools created for this part go into a library named after the part
    const lib = P.name || 'EasyCAM', made = P.tools.filter(t => !before.has(t.id));
    made.forEach(t => t.lib = lib);
    if (made.length) this.log.push(tx(`Dao mới lưu vào thư viện “${lib}” (${made.length} dao)`, `New tools saved to library “${lib}” (${made.length})`));
    if (o.finish) {
      // make sure every rough has a finish (slots, adaptive, pocket, outer)
      plan.filter(p => !p.extra.fin && (['adaptive', 'pocket'].includes(p.kind) || (p.kind === 'contour' && p.extra.side === 'outside'))).forEach(r => {
        if (plan.some(q => q.extra.fin && q.feat === r.feat)) return;
        const f = this.feats.find(x => x.id === r.feat), t = P.tools.find(x => x.id === r.tool), M = MACHINES[CAMX.setup().machine] || MACHINES[MDEF.mill];
        plan.push({ id: uid('ap'), kind: 'contour', feat: r.feat, fn: f?.n || '', tool: t.id, cd: cutData(t, MATX.cur(), 'finish', M), strat: 'finish', on: true, extra: { side: r.kind === 'contour' ? 'outside' : 'inside', fin: true } });
      });
      plan.forEach(p => { if (!p.extra.fin && p.kind !== 'face' && ['adaptive', 'pocket', 'contour'].includes(p.kind)) p.extra.stl = o.stl; });
      if (o.finOrder === 'each') { // finish directly after its own rough
        const fins = plan.filter(p => p.extra.fin), rest = plan.filter(p => !p.extra.fin);
        fins.forEach(f => { const i = rest.map(p => p.feat === f.feat && !p.extra.fin && ['adaptive', 'pocket', 'contour'].includes(p.kind)).lastIndexOf(true); rest.splice(i >= 0 ? i + 1 : rest.length, 0, f); });
        plan.length = 0; plan.push(...rest);
      }
      this.log.push(tx(`Thô chừa ${fmt(o.stl / UK(), UK() > 1 ? 3 : 2)} ${UK() > 1 ? 'in' : 'mm'} · tinh vách ${o.finOrder === 'each' ? 'ngay sau mỗi nguyên công thô' : 'sau khi phá thô hết'} (sâu toàn phần, lead in/out cung)`, `Rough leaves ${fmt(o.stl / UK(), UK() > 1 ? 3 : 2)} ${UK() > 1 ? 'in' : 'mm'} · wall finish ${o.finOrder === 'each' ? 'right after each rough' : 'after all roughing'} (full depth, arc lead in/out)`));
    }
    this.plan = plan; return plan;
  };
  // ---- op: finish contour = full depth, arc lead, no stock; rough keeps the finish stock
  const _o = Auto.opFor.bind(Auto);
  Auto.opFor = function (p, setup) {
    const op = _o(p, setup), t = P.tools.find(x => x.id === p.tool);
    if (p.kind === 'contour' && p.extra.fin) Object.assign(op, { stl: 0, lead: 'arc', leadLen: this.opt.finLead ?? Math.max(1, t.d * .5), finish: false, name: `${tx('Tinh', 'Finish')} ${p.extra.side === 'outside' ? tx('biên ngoài', 'outside') : tx('vách hốc', 'pocket walls')} · ${this.feats.find(x => x.id === p.feat)?.n || ''}` });
    if (p.kind === 'contour' && !p.extra.fin && this.opt.finish) op.stl = this.opt.stl;
    if (['adaptive', 'pocket'].includes(p.kind)) op.finish = false; // Auto adds a separate finish op instead
    return op;
  };
  // ---- options UI (unit aware)
  const _r = Auto.render.bind(Auto);
  Auto.render = function (el) {
    _r(el); const o = this.opt, u = UK(), un = u > 1 ? 'in' : 'mm', f3 = el.querySelector('.form3'); if (!f3) return;
    const st = f3.querySelector('[data-o="stl"]'); if (st) { st.value = fmt(stl() / u, u > 1 ? 4 : 3); st.closest('label').firstChild.textContent = tx(`Thô chừa cho tinh (${un})`, `Rough stock for finish (${un})`); st.onchange = () => { o.finStl = +st.value * u; this.plan && this.buildPlan(); this.render(el); }; }
    const dp = f3.querySelector('[data-o="depth"]'); if (dp) { dp.value = fmt(o.depth / u, u > 1 ? 4 : 3); dp.onchange = () => { o.depth = +dp.value * u; this.plan = null; this.render(el); }; }
    f3.insertAdjacentHTML('beforeend', `<label>${tx('Tinh vách chạy', 'Run wall finish')}<select data-af="finOrder"><option value="each" ${o.finOrder === 'each' ? 'selected' : ''}>${tx('Ngay sau mỗi nguyên công thô', 'Right after each rough')}</option><option value="all" ${o.finOrder === 'all' ? 'selected' : ''}>${tx('Sau khi phá thô hết', 'After all roughing')}</option></select></label>
      <label>${tx(`Lead in/out cung R (${un})`, `Arc lead in/out R (${un})`)}<input type="number" step="any" data-af="finLead" placeholder="${tx('½ Ø dao', '½ tool Ø')}" value="${o.finLead == null ? '' : fmt(o.finLead / u, u > 1 ? 4 : 3)}"></label>`);
    f3.querySelector('[data-af="finOrder"]').onchange = e => { o.finOrder = e.target.value; if (this.plan) this.buildPlan(); this.render(el); };
    f3.querySelector('[data-af="finLead"]').onchange = e => { o.finLead = e.target.value === '' ? null : +e.target.value * u; };
  };
  Object.assign(I18N, { 'Tinh vách chạy': 'Run wall finish', 'Ngay sau mỗi nguyên công thô': 'Right after each rough', 'Sau khi phá thô hết': 'After all roughing' });
}
