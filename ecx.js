// EasyCAM — projects library (many projects with thumbnails, kept in IndexedDB, duplicate / rename / share),
// CAM straight from the 3D model (tap a flat face → face / pocket / adaptive / contour to that depth),
// and a customer quote (quantity breaks, PDF) built from CAM time, material and shop rates.
'use strict';
const ECX = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  // ---------- projects library ----------
  db() { return this._db ||= new Promise((ok, no) => { const r = indexedDB.open('easycam', 1); r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
  async st(mode) { const d = await this.db(); return d.transaction('projects', mode).objectStore('projects'); },
  req: r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }),
  async all() { const s = await this.st('readonly'); return (await this.req(s.getAll())).sort((a, b) => b.t - a.t); },
  async put(rec) { const s = await this.st('readwrite'); return this.req(s.put(rec)); },
  async del(id) { const s = await this.st('readwrite'); return this.req(s.delete(id)); },
  thumb() {
    try { const src = (UI.ws === 'm3d' || UI.ws === 'cam') && M3.ok && M3.meshes().length ? M3.renderer.domElement : $('#c2d'); if (M3.ok && src === M3.renderer.domElement) M3.render(); const c = document.createElement('canvas'), w = 200, h = Math.round(w * src.height / Math.max(1, src.width)) || 130; c.width = w; c.height = Math.min(h, 160); c.getContext('2d').drawImage(src, 0, 0, src.width, src.height * Math.min(1, 160 / h), 0, 0, w, Math.min(h, 160)); return c.toDataURL('image/jpeg', .7); } catch (e) { return ''; }
  },
  async saveCur(silent) { P.pid ||= uid('pj'); const rec = { id: P.pid, name: P.name || 'EasyCAM', t: Date.now(), thumb: this.thumb(), data: JSON.stringify(P) }; rec.size = rec.data.length; try { await this.put(rec); if (!silent) toast(this.tx('Đã lưu vào Dự án của tôi', 'Saved to My projects'), 'ok'); } catch (e) { toast(this.tx('Không lưu được: ', 'Could not save: ') + e.message, 'err'); } },
  async open() {
    const T = this.tx; let L = []; try { L = await this.all(); } catch (e) { return toast(T('Trình duyệt chặn bộ nhớ dự án', 'Project storage blocked'), 'err'); }
    const kb = n => n > 1e6 ? fmt(n / 1e6, 1) + ' MB' : fmt(n / 1e3, 0) + ' KB', dt = t => new Date(t).toLocaleString(LANG === 'en' ? 'en-US' : 'vi-VN', { dateStyle: 'short', timeStyle: 'short' });
    const d = UI.modal(`<div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${icon('open')}${T('Dự án của tôi', 'My projects')}</h3><button class="ib" data-pj="x">${icon('close')}</button></div><p class="hint">${T('Lưu nhiều dự án trên máy này (kèm ảnh). Dự án đang mở tự lưu lại khi sửa.', 'Keep many projects on this device. The open project auto-saves.')}</p>
      <div class="row gap wrap"><button class="btn sm" data-pj="save">${icon('save')}${T('Lưu dự án đang mở', 'Save current')}</button><button class="btn ghost sm" data-pj="new">${icon('file')}${T('Dự án trống', 'New')}</button><button class="btn ghost sm" data-pj="imp">${icon('import')}${T('Nhập file .easycam', 'Import file')}</button></div>
      <div class="pjg">${L.map(p => `<div class="pj ${p.id === P.pid ? 'on' : ''}"><button class="th" data-po="${p.id}">${p.thumb ? `<img src="${p.thumb}" alt="">` : icon('cube')}</button><b>${esc(p.name)}</b><small>${dt(p.t)} · ${kb(p.size || 0)}</small><div class="row gap"><button class="ib" data-pr="${p.id}" title="${T('Đổi tên', 'Rename')}">${icon('edit')}</button><button class="ib" data-pc="${p.id}" title="${T('Nhân bản', 'Duplicate')}">${icon('copy')}</button><button class="ib" data-ps="${p.id}" title="${T('Chia sẻ / tải về', 'Share / download')}">${icon('export')}</button><button class="ib" data-pd="${p.id}" title="${T('Xóa', 'Delete')}">${icon('trash')}</button></div></div>`).join('') || `<p class="empty">${T('Chưa có dự án nào được lưu', 'No saved projects yet')}</p>`}</div>`);
    const get = id => L.find(p => p.id === id), re = () => { UI.closeModal(); this.open(); };
    d.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const ds = b.dataset;
      if (ds.pj === 'x') return UI.closeModal(); if (ds.pj === 'save') { await this.saveCur(); return re(); } if (ds.pj === 'new') { await this.saveCur(true); UI.closeModal(); const p = sampleProject(); p.ents = []; p.feats = []; p.name = T('Dự án mới', 'New project'); p.pid = uid('pj'); p.setups.forEach(s => s.ops = []); UI.load(p); return; }
      if (ds.pj === 'imp') return pickFile('.easycam,.json', async t => { try { const p = JSON.parse(t); if (!p.ents || !p.setups) throw 0; p.pid = uid('pj'); await this.put({ id: p.pid, name: p.name, t: Date.now(), thumb: '', data: t, size: t.length }); re(); } catch (er) { toast(T('File không hợp lệ', 'Invalid file'), 'err'); } });
      if (ds.po) { const p = get(ds.po); if (!p) return; if (p.id !== P.pid) await this.saveCur(true); try { const q = JSON.parse(p.data); q.pid = p.id; UI.closeModal(); UI.load(q); toast(T('Đã mở ', 'Opened ') + p.name, 'ok'); } catch (er) { toast(T('Dự án hỏng', 'Corrupt project'), 'err'); } return; }
      if (ds.pr) { const p = get(ds.pr); UI.ask(T('Đổi tên', 'Rename'), [{ k: 'n', l: T('Tên', 'Name'), v: p.name }], async v => { p.name = v.n || p.name; try { const q = JSON.parse(p.data); q.name = p.name; p.data = JSON.stringify(q); } catch (er) { } if (p.id === P.pid) { P.name = p.name; changed({ label: 'name' }); } await this.put(p); this.open(); }); return; }
      if (ds.pc) { const p = get(ds.pc); const q = JSON.parse(p.data); q.pid = uid('pj'); q.name = p.name + T(' (bản sao)', ' (copy)'); await this.put({ ...p, id: q.pid, name: q.name, t: Date.now(), data: JSON.stringify(q) }); return re(); }
      if (ds.ps) { const p = get(ds.ps), fn = `${ascii(p.name).replace(/\s+/g, '_')}.easycam`; try { const f = new File([p.data], fn, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: p.name }); return; } } catch (er) { } saveFile(fn, p.data, 'application/json'); return; }
      if (ds.pd) { const p = get(ds.pd); if (!confirm(T(`Xóa dự án “${p.name}”?`, `Delete “${p.name}”?`))) return; await this.del(p.id); if (p.id === P.pid) delete P.pid; return re(); } };
  },
  // ---------- CAM from a tapped 3D face ----------
  camPick(s) {
    const T = this.tx; let el = $('#camface'); const hide = () => el && (el.style.display = 'none');
    if (UI.ws !== 'cam' || UI.cam2d || !s || s.kind !== 'face' || CAMX.setup().kind === 'turn' || s.n[2] < .995) return hide();
    const mb = M3.modelBox(); if (!mb) return hide(); const z = s.d / s.n[2], top = Math.abs(z - mb.z1) < .02, u = UK(), Z = fmt(z / u, u > 1 ? 4 : 3);
    const it = top ? [['op_face', T('Phay mặt trên', 'Face top'), () => this.mkOp('face', s, z)], ['op_contour', T('Biên dạng ngoài', 'Outside contour'), () => this.mkOp('contour', s, mb.z0)]]
      : [['op_pocket', T('Phay hốc tới đây', 'Pocket to here'), () => this.mkOp('pocket', s, z)], ['op_adaptive', T('Adaptive tới đây', 'Adaptive to here'), () => this.mkOp('adaptive', s, z)], ['op_contour', T('Biên dạng tới đây', 'Contour to here'), () => this.mkOp('contour', s, z)]];
    if (!el) { el = document.createElement('div'); el.id = 'camface'; el.className = 'm3ctx'; $('#view').appendChild(el); }
    this._it = it; el.innerHTML = `<span class="mut">${T('Mặt', 'Face')} Z ${Z}</span>` + it.map(([ic, n], k) => `<button data-k="${k}">${icon(ic)}<span>${n}</span></button>`).join('') + `<button data-k="x" class="x">${icon('close')}</button>`; el.style.display = ''; el.style.bottom = '60px';
    el.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; hide(); if (b.dataset.k !== 'x') this._it[+b.dataset.k][2](); };
  },
  mkOp(kind, s, z) {
    const T = this.tx, st = CAMX.setup(); let ids = [];
    if (kind !== 'face') { const loops = M3.faceLoops(s).map(L => L.map(p => ({ x: +p[0].toFixed(4), y: +p[1].toFixed(4) }))).filter(L => L.length > 2 && Math.abs(polyArea(L)) > .01); if (!loops.length) return toast(T('Không lấy được biên mặt', 'No face outline'), 'err');
      const use = kind === 'contour' ? [loops.reduce((a, b) => Math.abs(polyArea(a)) > Math.abs(polyArea(b)) ? a : b)] : loops;
      let L = P.layers.find(l => l.aux === 'cam3d'); edit2D(T('Biên từ mặt 3D', 'Outline from 3D face'), () => { if (!L) { L = { id: uid('L'), name: T('CAM từ 3D', 'CAM from 3D'), color: '#7bd88f', lw: 1, lt: 'solid', vis: true, lock: false, aux: 'cam3d' }; P.layers.push(L); } use.forEach(pts => { const id = uid(); ids.push(id); P.ents.push({ id, type: 'pline', layer: L.id, closed: true, pts }); }); }); }
    const n0 = st.ops.length; CAMSEL.makeOp(kind, ids); const op = st.ops[st.ops.length - 1]; if (st.ops.length === n0 || !op) return;
    if (kind !== 'face') { editSec(T('Đáy theo mặt 3D', 'Bottom from 3D face'), ['setups'], () => { op.bot = { ref: 'abs', off: +z.toFixed(4) }; if (kind === 'contour' && Math.abs(z - (M3.modelBox()?.z0 ?? z)) < .02) op.bot = { ref: 'mb', off: 0 }; op.name += ' · Z' + fmt(z / UK(), 3); }); CAM.gen(op, st); UI.rightCards(); CAMV.build(); }
  },
  // ---------- quote ----------
  quote() {
    const T = this.tx, s = CAMX.setup(); CAM.genAll?.(s); const stats = s.ops.filter(o => o.on).map(o => CAM.paths.get(o.id)).filter(r => r && !r.err).reduce((a, r) => ({ t: a.t + (r.stats?.min || 0) }), { t: 0 });
    const Q = { co: '', cust: '', qty: '1, 10, 50, 100', valid: 15, note: T('Giá chưa gồm VAT. Thời gian giao 5–7 ngày làm việc.', 'Prices exclude tax. Lead time 5–7 working days.'), cur: 'USD', fx: 1, ...(P.quote || {}) };
    UI.ask(T('Báo giá cho khách', 'Customer quote'), [{ k: 'co', l: T('Tên xưởng / công ty', 'Your company'), v: Q.co }, { k: 'cust', l: T('Khách hàng', 'Customer'), v: Q.cust }, { k: 'qty', l: T('Các mức số lượng', 'Quantity breaks'), v: Q.qty }, { k: 'cur', l: T('Tiền tệ', 'Currency'), v: Q.cur, opts: { USD: 'USD', VND: 'VND' } }, { k: 'fx', l: T('Tỷ giá (1 USD = ?)', 'Rate (1 USD = ?)'), v: Q.cur === 'VND' ? Q.fx : 1 }, { k: 'valid', l: T('Hiệu lực (ngày)', 'Valid (days)'), v: Q.valid }, { k: 'note', l: T('Ghi chú', 'Notes'), v: Q.note }], v => {
      const q = { ...Q, ...v, fx: +v.fx || 1, valid: +v.valid || 15 }; editSec(T('Báo giá', 'Quote'), ['quote'], () => { P.quote = q; });
      const qs = String(q.qty).split(/[,;\s]+/).map(Number).filter(n => n > 0).slice(0, 6), rows = qs.map(n => { const save = P.cost; P.cost = { ...(P.cost || {}), qty: n }; const k = UI.costCalc(s, stats); P.cost = save; return { n, per: k.per, tot: k.per * n, k }; });
      const cv = x => q.cur === 'VND' ? Math.round(x * q.fx / 1000) * 1000 : x, money = x => q.cur === 'VND' ? Math.round(cv(x)).toLocaleString('vi-VN') + ' ₫' : '$' + fmt(cv(x), 2), k0 = rows[0]?.k, today = new Date(), no = 'BG-' + today.toISOString().slice(2, 10).replace(/-/g, '') + '-' + String(Math.floor(Math.random() * 900 + 100));
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(no)}</title><style>body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:28px;font-size:13px}h1{font-size:22px;margin:0}table{border-collapse:collapse;width:100%;margin-top:14px}td,th{border:1px solid #bbb;padding:7px 9px;text-align:left}th{background:#f0f3f6}.r{text-align:right}.mut{color:#666}.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0a7;padding-bottom:10px}</style></head><body>
        <div class="hd"><div><h1>${T('BÁO GIÁ GIA CÔNG', 'MACHINING QUOTE')}</h1><div class="mut">${esc(q.co || 'EasyCAM')}</div></div><div class="r"><b>${no}</b><br>${today.toLocaleDateString(LANG === 'en' ? 'en-US' : 'vi-VN')}<br><span class="mut">${T('Hiệu lực', 'Valid')} ${q.valid} ${T('ngày', 'days')}</span></div></div>
        <p><b>${T('Kính gửi', 'To')}:</b> ${esc(q.cust || '—')}<br><b>${T('Chi tiết', 'Part')}:</b> ${esc(P.name || '')} · ${esc(MATX.cur().n)}${k0 ? ` · ${T('phôi', 'stock')} ${fmt(k0.kg, 3)} kg` : ''}<br><b>${T('Nguyên công', 'Operations')}:</b> ${s.ops.filter(o => o.on).map(o => esc(o.name)).join(', ') || '—'}<br><b>${T('Thời gian máy / chi tiết', 'Machine time / part')}:</b> ${fmt(k0?.cyc || 0, 1)} ${T('phút', 'min')}</p>
        <table><tr><th>${T('Số lượng', 'Quantity')}</th><th class="r">${T('Đơn giá', 'Unit price')}</th><th class="r">${T('Thành tiền', 'Total')}</th></tr>${rows.map(r => `<tr><td>${r.n}</td><td class="r">${money(r.per)}</td><td class="r"><b>${money(r.tot)}</b></td></tr>`).join('')}</table>
        <p class="mut" style="margin-top:14px">${esc(q.note)}</p><p class="mut">${T('Lập bằng EasyCAM', 'Prepared with EasyCAM')}</p></body></html>`;
      const d = UI.modal(`<div class="row" style="justify-content:space-between"><h3 style="margin:0">${T('Báo giá', 'Quote')} ${no}</h3><button class="ib" id="qX">${icon('close')}</button></div><iframe id="qF" style="width:100%;height:60vh;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:8px"></iframe><div class="acts"><button class="btn ghost" id="qH">${icon('download')}HTML</button><button class="btn" id="qP">${icon('file')}PDF</button></div>`);
      $('#qF').srcdoc = html; $('#qX').onclick = () => UI.closeModal(); $('#qH').onclick = () => saveFile(no + '.html', html, 'text/html'); $('#qP').onclick = () => { try { SheetPDF.make(html, no + '.pdf'); } catch (e) { saveFile(no + '.html', html, 'text/html'); } };
    });
  }
};
{
  const fm0 = UI.fileMenu.bind(UI); UI.fileMenu = function (...a) { const r = fm0(...a); const m = document.querySelector('#modal .menu'); if (m && !m.querySelector('[data-pjm]')) { const b = document.createElement('button'); b.dataset.pjm = '1'; b.style.gridColumn = '1/-1'; b.style.fontWeight = '700'; b.innerHTML = `${icon('open')}${ECX.tx('Dự án của tôi (nhiều dự án, có ảnh)', 'My projects (library)')}`; b.onclick = e => { e.stopPropagation(); UI.closeModal(); ECX.open(); }; m.prepend(b); const q = document.createElement('button'); q.dataset.pjm = '2'; q.innerHTML = `${icon('cost')}${ECX.tx('Báo giá cho khách', 'Customer quote')}`; q.onclick = e => { e.stopPropagation(); UI.closeModal(); ECX.quote(); }; m.querySelector('hr')?.before(q); } return r; };
  // auto-save the open project into the library when it has been saved there once
  let tm = 0; Bus.on('change', () => { if (!P.pid) return; clearTimeout(tm); tm = setTimeout(() => ECX.saveCur(true), 4000); });
  Bus.on('pick3', s => { try { ECX.camPick(s); } catch (e) { console.warn(e); } });
  const sw0 = UI.setWs.bind(UI); UI.setWs = function (...a) { const el = $('#camface'); if (el) el.style.display = 'none'; return sw0(...a); };
  const st = document.createElement('style'); st.textContent = '.pjg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:12px;max-height:56vh;overflow:auto}.pj{border:1px solid var(--line);border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:4px;background:var(--panel2)}.pj.on{border-color:var(--acc)}.pj .th{border:0;padding:0;background:var(--bg);border-radius:8px;height:96px;display:grid;place-items:center;overflow:hidden}.pj .th img{width:100%;height:100%;object-fit:cover}.pj b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pj small{color:var(--mut);font-size:11px}'; document.head.appendChild(st);
}
