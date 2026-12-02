// EasyCAM — CAM 2D view: pick geometry → operation, feature recognition ("Đặc trưng tìm thấy"), overlay
'use strict';
const FCOL = { outer: '#4aa3ff', pocket: '#f5a524', slot: '#e879f9', hole: '#3ecf8e', bigHole: '#22d3ee', tapped: '#a3e635', open: '#fb7185', point: '#fbbf24' };
const CAMSEL = {
  feats: [],
  ents() { return P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis); },
  // ---- feature recognition ----
  find() {
    const out = [], ents = this.ents().filter(e => !/tâm|center|kích thước|dim|phụ/i.test(Doc.layer(e.layer).name)); if (!ents.length) return (this.feats = out);
    const { loops, open } = chainsFrom(ents);
    const outer = loops.filter(l => l.depth === 0 && !l.circle).sort((a, b) => b.area - a.area)[0];
    if (outer) out.push({ type: 'outer', n: 'Biên dạng ngoài', ids: outer.ids, op: 'contour', info: `chu vi ${this.len(polyLen(outer.pts))}` });
    const groups = new Map();
    loops.filter(l => l.circle && (l.depth >= 1 || !outer)).forEach(l => { const d = +(l.circle.r * 2).toFixed(3); (groups.get(d) || groups.set(d, []).get(d)).push(l); });
    [...groups].sort((a, b) => a[0] - b[0]).forEach(([d, hs]) => {
      const tap = typeof TAPS !== 'undefined' ? TAPS.find(t => Math.abs(t[2] - d) < .06) : null, big = d > 13;
      out.push({ type: tap ? 'tapped' : big ? 'bigHole' : 'hole', n: tap ? `Lỗ ren M${tap[0]}×${tap[1]}` : `Lỗ Ø${this.len(d)}`, ids: hs.flatMap(h => h.ids), op: big ? 'bore' : 'drill', info: `${hs.length} lỗ` });
    });
    let np = 0, ns = 0;
    loops.filter(l => !l.circle && l !== outer && l.depth % 2 === 1).forEach(l => {
      let w = 0; try { const F = makeField([l.pts], 1); w = Math.max(...F.d) * 2; } catch (e) { }
      const slot = w && w < Math.sqrt(l.area) * .45;
      out.push({ type: slot ? 'slot' : 'pocket', n: slot ? `Rãnh ${++ns}` : `Hốc ${++np}`, ids: l.ids, op: slot ? 'adaptive' : 'pocket', info: `${fmt(UK() === 1 ? l.area : l.area / 645.16, UK() === 1 ? 0 : 3)} ${UK() === 1 ? 'mm²' : 'in²'}${w ? ' · rộng ' + this.len(w) : ''}` });
    });
    open.forEach((o, i) => out.push({ type: 'open', n: `Đường hở ${i + 1}`, ids: o.ids, op: 'contour', info: `dài ${this.len(polyLen(o.pts))}` }));
    const pts = ents.filter(e => e.type === 'point'); if (pts.length) out.push({ type: 'point', n: 'Điểm khoan', ids: pts.map(e => e.id), op: 'drill', info: `${pts.length} điểm` });
    return (this.feats = out);
  },
  len(v) { return P.units === 'in' ? fmt(v / 25.4, 3) + '″' : fmt(v, 2) + ' mm'; },
  // ---- what operation fits the current selection ----
  suggest(ids) {
    const es = ids.map(id => Doc.get(id)).filter(Boolean); if (!es.length) return null;
    if (es.every(e => e.type === 'point')) return 'drill';
    if (es.every(e => e.type === 'circle')) return es.length === 1 && es[0].r * 2 > 13 ? 'circular' : 'drill';
    if (es.length === 1 && es[0].type === 'line') return 'slot';
    const { loops } = chainsFrom(es);
    if (loops.length && loops.every(l => !l.circle) && loops.length === 1 && this.isOuter(loops[0])) return 'contour';
    if (loops.length) return 'pocket';
    return 'contour';
  },
  isOuter(l) { const f = this.feats.find(x => x.type === 'outer'); return f && f.ids.length === l.ids.length && f.ids.every(i => l.ids.includes(i)); },
  // ---- create the operation from selected entity ids ----
  makeOp(kind, ids) {
    const s = CAMX.setup(); if (s.kind === 'turn') return toast('Thiết lập tiện — chọn thiết lập phay để lập trình từ bản vẽ', 'err', 3600);
    ids = ids.filter(id => Doc.get(id)); if (!ids.length && !['face'].includes(kind)) return toast('Chọn hình trước (chạm vào đường, hình tròn, hình chữ nhật hoặc điểm)', 'info', 3200);
    const op = newOp(kind, s), es = ids.map(id => Doc.get(id));
    if (OPK[kind].g === 'hole') op.picks = { src: 'holes', sel: 'ids', ids };
    else if (kind === 'circular') { const c = es.find(e => e.type === 'circle'); if (c) Object.assign(op, { cx: +c.c.x.toFixed(4), cy: +c.c.y.toFixed(4), r: +c.r.toFixed(4) }); }
    else if (kind === 'slot' || kind === 'troch') { const l = es.find(e => e.type === 'line'); if (l) Object.assign(op, { ax: +l.p1.x.toFixed(4), ay: +l.p1.y.toFixed(4), bx: +l.p2.x.toFixed(4), by: +l.p2.y.toFixed(4) }); }
    else if (kind !== 'face') op.picks = { src: 'loops', sel: 'ids', ids };
    delete op._shopHit; delete op._learnHit;
    const f = this.feats.find(x => x.ids.length === ids.length && x.ids.every(i => ids.includes(i)));
    op.name = OPK[kind].vi + (f ? ' · ' + f.n : '');
    editSec('Thêm ' + OPK[kind].vi, ['setups'], () => s.ops.push(op)); CAMV.selOp = op.id; UI.opTab = 'geo';
    const r = CAM.gen(op, s); CAD.sel.clear(); UI.rightCards(); CAMV.build(); CAD.draw(); this.bar();
    r.err ? toast('Cần chỉnh: ' + r.err, 'err', 4500) : toast(`${op.name}: ${r.moves.length} điểm`, 'ok');
  },
  // ---- floating action bar in CAM 2D view ----
  bar() {
    let el = $('#camsel'); if (!el) { el = document.createElement('div'); el.id = 'camsel'; $('#view').append(el); }
    const on = UI.ws === 'cam' && UI.cam2d && !CAMV.sim; el.style.display = on ? 'flex' : 'none'; if (!on) return;
    const ids = [...CAD.sel], sg = this.suggest(ids), trim = CAD.tool === 'trim';
    const B = [['pocket', 'Hốc'], ['adaptive', 'Tải đều'], ['rest', 'Còn lại'], ['contour', 'Biên dạng'], ['chamfer2d', 'Vát mép'], ['drill', 'Khoan'], ['circular', 'Hốc tròn'], ['slot', 'Rãnh'], ['engrave', 'Khắc']];
    el.innerHTML = `<span class="cs-n">${trim ? 'Cắt tỉa: chạm đoạn cần bỏ' : ids.length ? `<b>${ids.length}</b> đã chọn` : 'Chạm hình để chọn'}</span>
      ${B.map(([k, n]) => `<button class="cs-b ${k === sg ? 'pri' : ''}" data-mk="${k}" ${ids.length ? '' : 'disabled'}>${icon(OPK[k].ic)}<span>${n}</span></button>`).join('')}
      <button class="cs-b ${trim ? 'pri' : ''}" data-cs="trim">${icon('trim')}<span>${trim ? 'Xong' : 'Cắt tỉa'}</span></button>
      <button class="cs-b" data-cs="all">${icon('select')}<span>Chọn hết</span></button><button class="cs-b" data-cs="none" ${ids.length ? '' : 'disabled'}>${icon('close')}<span>Bỏ chọn</span></button>`;
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.mk) return this.makeOp(b.dataset.mk, [...CAD.sel]);
      const a = b.dataset.cs;
      if (a === 'trim') { CAD.setTool(trim ? 'select' : 'trim'); }
      if (a === 'none') CAD.sel.clear();
      if (a === 'all') this.ents().forEach(x => CAD.sel.add(x.id));
      CAD.draw(); this.bar();
    };
  },
  pickFeat(i) {
    const f = this.feats[i]; if (!f) return;
    if (!UI.cam2d) UI.setCamView(true);
    CAD.sel.clear(); f.ids.forEach(id => CAD.sel.add(id)); CAD.draw(); this.bar();
  },
  // ---- overlay on the 2D canvas while in CAM ----
  overlay(c) {
    const s = CAMX.setup(); if (!s || s.kind === 'turn') return; const w = p => CAD.w2s(p);
    // stock outline + 9-point origin
    try {
      const S = CAMX.stock(s), a = w({ x: S.x0, y: S.y0 }), b = w({ x: S.x1, y: S.y1 });
      c.save(); c.setLineDash([6, 4]); c.strokeStyle = 'rgba(160,175,190,.7)'; c.lineWidth = 1; c.strokeRect(a.x, b.y, b.x - a.x, a.y - b.y); c.restore();
      const O = CAMX.origin(s), o = w(O); c.save(); c.lineWidth = 2; c.strokeStyle = '#ff4d5a'; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + 26, o.y); c.stroke(); c.strokeStyle = '#4fdc84'; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x, o.y - 26); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y, 4, 0, TAU); c.fill(); c.font = '700 11px "JetBrains Mono",monospace'; c.fillText('X0 Y0', o.x + 6, o.y + 14); c.restore();
    } catch (e) { }
    // geometry of the selected op in op colour + its toolpath
    const op = s.ops.find(o => o.id === CAMV.selOp);
    if (op && op.picks?.ids) { c.save(); c.strokeStyle = '#f5a524'; c.lineWidth = 3.2; c.globalAlpha = .9; op.picks.ids.forEach(id => { const e = Doc.get(id); if (e) { c.beginPath(); CAD.drawEnt(c, e, Doc.layer(e.layer)); } }); c.restore(); }
    s.ops.forEach((o, k) => {
      if (!o.on) return; const r = CAM.paths.get(o.id); if (!r || !r.moves?.length) return; const sel = o.id === CAMV.selOp;
      if (CAMV.selOp && !sel) return;
      c.save(); c.lineWidth = sel ? 1.6 : 1; c.strokeStyle = sel ? Theme.css('--acc') : 'rgba(61,139,255,.55)'; c.beginPath(); let started = false;
      for (const m of r.moves) { const p = w(m); if (!started || m.t === 0) { c.moveTo(p.x, p.y); started = true; } else c.lineTo(p.x, p.y); }
      c.stroke(); c.restore();
    });
    // feature colour dots (feature found)
    if (typeof CFG !== 'undefined' && !CFG.featCol) return;
    this.feats.forEach(f => f.ids.forEach(id => { const e = Doc.get(id); if (!e || CAD.sel.has(id)) return; c.save(); c.strokeStyle = FCOL[f.type]; c.globalAlpha = .55; c.lineWidth = 2; c.beginPath(); CAD.drawEnt(c, e, Doc.layer(e.layer)); c.restore(); }));
  },
  cardHTML() {
    const F = this.find();
    if (!F.length) return '<p class="empty">Chưa có bản vẽ 2D — vẽ ở tab Vẽ 2D hoặc nhập DXF / PDF / STL / STEP.</p>';
    return `<div class="feats">${F.map((f, i) => `<button class="feat" data-fi="${i}"><i class="dot" style="background:${FCOL[f.type]}"></i><span>${esc(f.n)}<small>${esc(f.info)}</small></span><span class="fop" data-fop="${i}" title="Tạo nguyên công">+ ${OPK[f.op].vi}</span></button>`).join('')}</div>
      <p class="hint">Chạm đặc trưng để chọn trong khung 2D · bấm “+” để tạo nguyên công ngay.</p>`;
  },
  bindCard(el) {
    el.querySelectorAll('[data-fop]').forEach(b => b.onclick = e => { e.stopPropagation(); const f = this.feats[+b.dataset.fop]; if (f) this.makeOp(f.op, f.ids); });
    el.querySelectorAll('[data-fi]').forEach(b => b.onclick = () => this.pickFeat(+b.dataset.fi));
  }
};
