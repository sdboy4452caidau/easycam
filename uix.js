// EasyCAM — clearer & smoother UI: Simple mode with a 4-step bar, key numbers on top of each operation, fixed colours per
// operation type, "Fix" buttons on warnings, large text / high contrast, units beside every number, simulation quality,
// smooth camera / sheets and haptic feedback.
'use strict';
const ux_ = (v, e) => LANG === 'en' ? e : v;
const UXC = Object.assign({ simple: false, big: false, hc: false, simq: 'auto', haptic: true, typed: true }, (() => { try { return JSON.parse(localStorage.getItem('easycam.ux') || '{}'); } catch (e) { return {}; } })());
const UXS = { save() { try { localStorage.setItem('easycam.ux', JSON.stringify(UXC)); } catch (e) { } }, apply() { const b = document.body.classList; b.toggle('simple', !!UXC.simple); b.toggle('bigtext', !!UXC.big); b.toggle('hc', !!UXC.hc); STEPS.render(); } };
// ---------- simulation quality ----------
const SIMQ = { budget() { const q = UXC.simq, big = innerWidth > 900 && (navigator.hardwareConcurrency || 4) >= 6; return q === 'fast' ? 8e5 : q === 'fine' ? (big ? 4e6 : 3.2e6) : q === 'bal' ? 2e6 : (big ? 3.2e6 : (navigator.hardwareConcurrency || 4) >= 6 ? 2.2e6 : 1.4e6); } };
// ---------- colours by operation type ----------
const OPCLR = {
  rapid: '#9aa6b2',
  C: { rough: '#ff8a3d', finish: '#3ddc97', hole: '#b07cff', edge: '#ffd166', probe: '#5ad1ff', other: '#3d8bff' },
  on() { return UXC.typed !== false; },
  cat(op) { const k = op.kind;
    if (OPK[k]?.g === 'probe') return 'probe';
    if (['drill', 'bore', 'thread', 'circular', 't_thread'].includes(k)) return 'hole';
    if (['chamfer2d', 'deburr5', 'engrave', 'vcarve', 'trace', 'wrap4'].includes(k)) return 'edge';
    if (['finish3d', 'finish4', 'tilt5', 'swarf5', 't_finish'].includes(k) || (k === 'contour' && !((+op.stl || 0) > 0) && !op.finish)) return 'finish';
    if (['face', 'pocket', 'adaptive', 'offset2d', 'rest', 'slot', 'troch', 'pocket3d', 'rough4', 't_rough', 't_face', 't_groove', 't_part', 'contour'].includes(k)) return 'rough';
    return 'other'; },
  of(op) { return this.C[this.cat(op)]; },
  simCols(sim) { const base = new THREE.Color(0xd3dbe2); return sim.setup.ops.map(o => new THREE.Color(this.of(o)).lerp(base, .35)); },
  legend() { return Object.entries({ rough: ux_('Thô', 'Rough'), finish: ux_('Tinh', 'Finish'), hole: ux_('Lỗ', 'Holes'), edge: ux_('Vát / khắc', 'Edge / engrave'), probe: ux_('Đo', 'Probe') }).map(([k, n]) => `<span class="lg"><i style="background:${this.C[k]}"></i>${n}</span>`).join('') + `<span class="lg"><i class="dash"></i>G0</span>`; }
};
{ // simulation colours follow the operation type (index = operation index in the setup)
  const sim0 = CAMV.simStart.bind(CAMV);
  CAMV.simStart = function (...a) { if (OPCLR.on()) { const s = CAMX.setup(); this.OPCOL = s.ops.map(o => OPCLR.of(o)); if (!this.OPCOL.length) this.OPCOL = [OPCLR.C.other]; } return sim0(...a); };
}
// ---------- the 4-step bar (Simple mode) ----------
const STEPS = {
  L: [['cad', ['Vẽ', 'Draw'], 'draw'], ['auto', ['Auto', 'Auto'], 'auto'], ['sim', ['Mô phỏng', 'Simulate'], 'play'], ['nc', ['Xuất NC', 'Post NC'], 'nc']],
  cur() { return UI.ws === 'cam' && CAMV.sim ? 'sim' : UI.ws === 'cam' ? 'sim' : UI.ws; },
  render() { let el = $('#steps'); if (!UXC.simple) { if (el) el.remove(); return; } if (!el) { el = document.createElement('nav'); el.id = 'steps'; (document.querySelector('header') || document.body).insertAdjacentElement('afterend', el); }
    const c = this.cur(); el.innerHTML = this.L.map(([k, n, ic], i) => `<button data-step="${k}" class="${k === c ? 'on' : ''}"><b>${i + 1}</b>${icon(ic)}<span>${ux_(n[0], n[1])}</span></button>`).join('<i class="sep"></i>');
    el.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const k = b.dataset.step; haptic(); if (k === 'sim') { UI.setWs('cam'); setTimeout(() => { try { CAM.genAll(CAMX.setup()); CAMV.simStart(); UI.simBar(true); } catch (e) { } }, 60); } else UI.setWs(k); }); }
};
// ---------- haptics ----------
function haptic(ms = 8) { if (UXC.haptic && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } }
document.addEventListener('pointerdown', e => { if (e.target.closest?.('button,.chip,.li,[data-tab],[data-ws]')) haptic(6); }, { passive: true });
// ---------- operation card: key numbers, units, colours; warnings with a Fix button ----------
const FIXMAP = [
  [/nhô|stick|rung|chatter|thân dao|shank|đầu kẹp|holder/i, { lib: 'stick' }],
  [/an toàn|clearance|retract|rút dao|xuyên phôi|rapid|G0/i, { tab: 'heights', k: 'clear' }],
  [/đáy|bottom|depth|sâu hơn|too deep/i, { tab: 'heights', k: 'bot' }],
  [/bước xuống|stepdown/i, { tab: 'passes', k: 'stepdown' }],
  [/bước ngang|stepover|woc|ăn ngang|optimal load|tải/i, { tab: 'passes', k: 'stepover' }],
  [/tiến dao|feed\b|F\d/i, { tab: 'tool', k: 'feed' }],
  [/vòng quay|rpm|S\d|spindle/i, { tab: 'tool', k: 'rpm' }],
  [/máy|machine|trục|axis|hành trình|travel|êtô|jaw|vise|post/i, { setup: true }],
  [/dao|tool/i, { tab: 'tool', k: 'tool' }]
];
const UXFIX = {
  go(opName, msg) { const s = CAMX.setup(), op = s.ops.find(o => o.name === opName), m = (FIXMAP.find(([re]) => re.test(msg)) || [null, { tab: 'geo' }])[1]; haptic(12);
    if (m.setup || !op) { CAMV.selOp = null; UI.rightCards(); CAMV.build?.(); setTimeout(() => this.flash(document.querySelector('[data-su="machine"], #right select')), 80); return; }
    if (m.lib) { const T = CAMX.tool(op.tool); Lib.selT = T?.id; UI.setWs('lib'); setTimeout(() => { const i = document.querySelector('[data-tf="stick"], [data-k="stick"], input[name="stick"]'); this.flash(i); i?.focus(); }, 150); return; }
    CAMV.selOp = op.id; UI.opTab = m.tab; UI.rightCards(); CAMV.build?.(); setTimeout(() => { const i = document.querySelector(`[data-of="${m.k}"]`); this.flash(i); i?.focus?.(); i?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); }, 60); },
  flash(el) { if (!el) return; const t = el.closest('label') || el; t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); }
};
{
  const rc0 = UI.rightCards.bind(UI);
  UI.rightCards = function (...a) { const r = rc0(...a); try { UXP.after(); } catch (e) { console.warn(e); } return r; };
}
const UXP = {
  unit(k) { const u = UK() > 1; if (OPF_LEN.has(k)) return u ? 'in' : 'mm'; if (['feed', 'plunge', 'leadF', 'rampF'].includes(k) || (typeof OPF_FEED !== 'undefined' && OPF_FEED.has?.(k))) return u ? 'in/ph' : 'mm/ph'; if (k === 'rpm') return 'v/ph'; if (/ang|draft|lead5|tilt5a|idxA|oB|oC|rampAng/.test(k)) return '°'; if (/load|cornerF|finFeed/.test(k)) return '%'; return ''; },
  after() {
    if (UI.ws !== 'cam') return; const root = $('#right') || document; const s = CAMX.setup();
    // colour bar on each operation row
    root.querySelectorAll('[data-opn]').forEach(sel => { const op = s.ops.find(o => o.id === sel.dataset.opn), li = sel.closest('.li'); if (op && li && OPCLR.on()) li.style.boxShadow = `inset 4px 0 0 ${OPCLR.of(op)}`; });
    // legend under the operation list (once)
    const list = root.querySelector('[data-opn]')?.closest('.list'); if (list && OPCLR.on() && !list.nextElementSibling?.classList?.contains('oplegend')) list.insertAdjacentHTML('afterend', `<div class="oplegend">${OPCLR.legend()}</div>`);
    // key numbers on top of the selected operation
    const op = s.ops.find(o => o.id === CAMV.selOp), tabs = root.querySelector('.tabs [data-optab]')?.closest('.tabs');
    if (op && tabs && !root.querySelector('.opsum')) { const r = CAM.paths.get(op.id), T = CAMX.tool(op.tool), u = UK(), L = v => v == null || v === '' ? '—' : fmt(+v / u, u > 1 ? 4 : 2), un = u > 1 ? 'in' : 'mm';
      const chip = (lab, val, k, tab) => `<button class="kv" data-sumk="${k || ''}" data-sumt="${tab || ''}"><small>${lab}</small><b>${val}</b></button>`;
      tabs.insertAdjacentHTML('beforebegin', `<div class="opsum" style="--c:${OPCLR.of(op)}">${chip('S', `${Math.round(op.rpm || T?.rpm || 0)} <i>v/ph</i>`, 'rpm', 'tool')}${chip('F', `${Math.round((op.feed || T?.feed || 0) / u)} <i>${un}/ph</i>`, 'feed', 'tool')}${op.stepdown != null ? chip(ux_('Sâu', 'DOC'), `${L(op.stepdown)} <i>${un}</i>`, 'stepdown', 'passes') : ''}${op.stepover != null ? chip(ux_('Ngang', 'WOC'), `${L(op.stepover)} <i>${un}</i>`, 'stepover', 'passes') : ''}${chip(ux_('Thời gian', 'Time'), r && !r.err ? `${fmt(r.stats?.min || 0, 1)} <i>ph</i>` : '—', '', '')}${T ? chip(ux_('Dao', 'Tool'), `T${T.num} Ø${L(T.d)}`, 'tool', 'tool') : ''}</div>`);
      root.querySelectorAll('[data-sumk]').forEach(b => b.onclick = () => { if (!b.dataset.sumt) return; UI.opTab = b.dataset.sumt; UI.rightCards(); setTimeout(() => UXFIX.flash(document.querySelector(`[data-of="${b.dataset.sumk}"]`)), 50); }); }
    // unit badges beside numbers
    root.querySelectorAll('input[type=number][data-of]').forEach(i => { const lab = i.closest('label'); if (!lab || lab.querySelector('.ub')) return; const un = this.unit(i.dataset.of); if (!un) return; lab.classList.add('hasu'); i.insertAdjacentHTML('afterend', `<span class="ub">${un}</span>`); lab.childNodes.forEach(n => { if (n.nodeType === 3) n.textContent = n.textContent.replace(/\s*\((mm|in|°|mm\/ph|in\/ph|% ?F?)\)\s*$/i, ''); }); });
    this.fixes(root); },
  fixes(root) {
    root.querySelectorAll('.note.warn, .note.err').forEach(n => { if (n.querySelector('.fixb')) return; const b = n.querySelector('b'), msg = n.textContent; if (!b) return; n.insertAdjacentHTML('beforeend', `<button class="btn ghost sm fixb">${ux_('Sửa', 'Fix')}</button>`); n.querySelector('.fixb').onclick = () => { if (UI.ws !== 'cam') UI.setWs('cam'); setTimeout(() => UXFIX.go(b.textContent.trim().replace(/[:：—-]+$/, '').trim(), msg), 60); }; });
  }
};
{ const n0 = UI.renderNC.bind(UI); UI.renderNC = function (...a) { const r = n0(...a); try { UXP.fixes($('#page') || document); } catch (e) { } return r; }; }
// ---------- tray filtering in Simple mode ----------
{ const g0 = UI.groups.bind(UI); UI.groups = function () { const G = g0(); if (!UXC.simple) return G; const keep = { cam: ['setup', 'm2', 'hole', 'run'], cad: ['draw', 'mod', 'dims', 'autodim', 'vf', 'snap'] }[this.ws]; return keep ? G.filter(g => keep.includes(g.id)) : G; }; }
{ const sw0 = UI.setWs.bind(UI); UI.setWs = function (...a) { const r = sw0(...a); Promise.resolve(r).then(() => STEPS.render()); return r; }; }
// ---------- smooth camera on fit ----------
{ const f0 = M3.fit.bind(M3); M3.fit = function (...a) { if (!this.ok || !this.controls) return f0(...a); const p0 = this.camP.position.clone(), t0 = this.controls.target.clone(); f0(...a); const p1 = this.camP.position.clone(), t1 = this.controls.target.clone(); if (p0.distanceTo(p1) < 1e-6) return; this.camP.position.copy(p0); this.controls.target.copy(t0); this.animCam(p1, t1, 420); }; }
// ---------- settings ----------
{
  const pr0 = Prefs.render.bind(Prefs);
  Prefs.render = function (el, ...a) { const r = pr0(el, ...a); const host = el || $('#page'); if (!host || host.querySelector('#uxPrefs')) return r; const ck = (k, l, d) => `<label style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-ux="${k}" ${UXC[k] ? 'checked' : ''} style="width:22px;height:22px">${l}${d ? `<small class="mut" style="display:block">${d}</small>` : ''}</label>`;
    const box = document.createElement('section'); box.className = 'pcard'; box.id = 'uxPrefs'; box.innerHTML = `<h3>${icon('eye')}${ux_('Giao diện & mô phỏng', 'Display & simulation')}</h3><div class="form2">
      ${ck('simple', ux_('Chế độ Đơn giản', 'Simple mode'), ux_('Chỉ hiện 4 bước: Vẽ → Auto → Mô phỏng → Xuất NC', 'Only 4 steps: Draw → Auto → Simulate → Post'))}${ck('big', ux_('Chữ to (đứng máy)', 'Large text (at the machine)'))}${ck('hc', ux_('Tương phản cao (xưởng sáng)', 'High contrast (bright shop)'))}${ck('typed', ux_('Màu theo loại nguyên công', 'Colour by operation type'))}${ck('haptic', ux_('Rung khi chạm nút', 'Haptic feedback'))}
      <label>${ux_('Chất lượng mô phỏng', 'Simulation quality')}<select data-ux="simq"><option value="auto" ${UXC.simq === 'auto' ? 'selected' : ''}>${ux_('Tự động theo máy', 'Auto (by device)')}</option><option value="fast" ${UXC.simq === 'fast' ? 'selected' : ''}>${ux_('Nhanh', 'Fast')}</option><option value="bal" ${UXC.simq === 'bal' ? 'selected' : ''}>${ux_('Cân bằng', 'Balanced')}</option><option value="fine" ${UXC.simq === 'fine' ? 'selected' : ''}>${ux_('Đẹp nhất', 'Finest')}</option></select></label></div>`;
    (host.querySelector('.pg') || host).appendChild(box);
    box.querySelectorAll('[data-ux]').forEach(i => i.onchange = () => { UXC[i.dataset.ux] = i.type === 'checkbox' ? i.checked : i.value; UXS.save(); UXS.apply(); if (['typed'].includes(i.dataset.ux)) CAMV.build?.(); toast(ux_('Đã lưu', 'Saved'), 'ok'); });
    return r; };
}
// ---------- icons for the probing operations ----------
Object.assign(ICONS, { op_probewcs: '<path d="M12 3v9"/><circle cx="12" cy="14" r="2.2" class="d"/><path d="M4 21h16M6 21v-3h12v3M3 9h4M17 9h4"/>', op_toolset: '<path d="M10 3h4v8l-2 3-2-3z"/><rect x="7" y="16" width="10" height="5" rx="1" class="d"/><path d="M12 14v2"/>' });
if (OPK.probewcs) OPK.probewcs.ic = 'op_probewcs'; if (OPK.toolset) OPK.toolset.ic = 'op_toolset';
// ---------- styles ----------
{ const st = document.createElement('style'); st.textContent = `
#steps{display:flex;align-items:center;gap:2px;padding:4px;background:color-mix(in srgb,var(--panel) 92%,transparent);backdrop-filter:blur(10px);border:1px solid var(--line);border-radius:14px;position:fixed;z-index:30;top:calc(env(safe-area-inset-top,0px) + 62px);left:50%;transform:translateX(-50%);width:min(560px,calc(100% - 16px));box-shadow:0 6px 20px rgba(0,0,0,.25)}
#steps button{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:5px;padding:6px 4px;border-radius:11px;color:var(--mut);background:none;border:0;font:600 12.5px/1 inherit;min-height:40px;white-space:nowrap}#steps button span{overflow:hidden;text-overflow:ellipsis}
#steps button b{flex:none;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:var(--panel3);color:var(--ink);font-size:12px}
#steps button.on{background:color-mix(in srgb,var(--acc2) 18%,transparent);color:var(--ink)}#steps button.on b{background:var(--acc2);color:#04130f}
#steps button svg{width:16px;height:16px;flex:none}#steps .sep{width:6px;height:2px;background:var(--line);flex:none}@media (max-width:460px){#steps button svg{display:none}}body.simple #hud{top:62px!important}body.simple #toasts{top:122px!important}
body.simple #tabbar [data-tab="m3d"],body.simple #tabbar [data-tab="calc"],body.simple [data-optab="lead"],body.simple [data-optab="axes"]{display:none!important}
.opsum{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:4px 0 8px;padding:8px;border-radius:12px;background:var(--panel);box-shadow:inset 3px 0 0 var(--c)}
.opsum .kv{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:6px 8px;border-radius:9px;background:var(--panel2);border:0;color:var(--ink);text-align:left;min-height:44px}
.opsum .kv small{color:var(--mut);font-size:11px}.opsum .kv b{font:700 15px/1.1 ui-monospace,monospace}.opsum .kv i{font-style:normal;color:var(--mut);font-size:11px;font-weight:500}
label.hasu{position:relative}label.hasu input{padding-right:52px}label .ub{position:absolute;right:10px;bottom:11px;font:600 11px/1 ui-monospace,monospace;color:var(--mut);pointer-events:none}
.oplegend{display:flex;flex-wrap:wrap;gap:10px;padding:6px 4px 2px;font-size:11px;color:var(--mut)}.oplegend .lg{display:flex;align-items:center;gap:5px}.oplegend i{width:14px;height:4px;border-radius:2px;display:inline-block}.oplegend i.dash{background:repeating-linear-gradient(90deg,${OPCLR.rapid} 0 4px,transparent 4px 7px)}
.note .fixb{margin-left:auto;flex:none}.note{align-items:center}
.flash{animation:uxflash 1.1s ease}@keyframes uxflash{0%,60%{box-shadow:0 0 0 3px var(--acc2);border-radius:10px}100%{box-shadow:0 0 0 0 transparent}}
#modal.on>*{animation:uxup .24s cubic-bezier(.2,.8,.2,1)}@keyframes uxup{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
.card,.pcard{animation:uxfade .2s ease-out}@keyframes uxfade{from{opacity:.0;transform:translateY(6px)}to{opacity:1;transform:none}}
button,.chip,.li{transition:transform .12s ease,background-color .15s ease}button:active,.chip:active{transform:scale(.97)}
body.bigtext #right,body.bigtext #tray,body.bigtext #modal,body.bigtext #simbar,body.bigtext #simnc,body.bigtext #tabbar,body.bigtext #page,body.bigtext #steps{zoom:1.18}
body.hc{--bg:#000;--panel:#0b0b0b;--panel2:#141414;--panel3:#1e1e1e;--line:#8a8a8a;--ink:#fff;--mut:#d9d9d9;--canvas:#000;--acc:#4da3ff;--acc2:#00f0b5}
body.hc .card,body.hc .pcard,body.hc .li,body.hc input,body.hc select,body.hc button{border-color:#bdbdbd!important}body.hc .mut,body.hc small{color:#e6e6e6!important}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`; document.head.append(st); }
addEventListener('load', () => setTimeout(() => UXS.apply(), 50));
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Chế độ Đơn giản': 'Simple mode', 'Chữ to (đứng máy)': 'Large text (at the machine)', 'Tương phản cao (xưởng sáng)': 'High contrast (bright shop)' });
