// EasyCAM — Fusion tab: export part, fixture, tools, setups and operations as a ready-to-run Autodesk Fusion script
'use strict';
const FUSION = {
  opt: { tools: 'used', fixture: true, geometry: 'create', generate: true, saveLib: true, newDoc: true, setups: 'all' },
  tx(v, e) { return LANG === 'en' ? e : v; },
  MAP: { face: 'Face', adaptive: '2D Adaptive', pocket: '2D Pocket', offset2d: '2D Pocket', rest: '2D Adaptive (rest)', contour: '2D Contour', slot: 'Slot', troch: 'Slot / 2D Adaptive', chamfer2d: '2D Chamfer', drill: 'Drill', bore: 'Bore', circular: 'Circular', thread: 'Thread', engrave: 'Engrave', vcarve: 'Engrave', trace: 'Trace', pocket3d: 'Adaptive Clearing', finish3d: 'Parallel', t_face: 'Turning Face', t_rough: 'Turning Profile Roughing', t_finish: 'Turning Profile Finishing', t_groove: 'Turning Groove', t_thread: 'Turning Thread', t_part: 'Turning Part' },
  // ---------- data ----------
  part(setup) {
    const ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis && !/tâm|center|kích thước|dim/i.test(Doc.layer(e.layer).name) && ['line', 'arc', 'circle', 'pline'].includes(e.type));
    if (!ents.length) return null;
    const { loops } = chainsFrom(ents); if (!loops.length) return null;
    const m = CAMX.model(setup), box = pts => { let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; pts.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); return [x0, y0, x1, y1].map(v => +v.toFixed(4)); };
    const outer = loops.filter(l => l.depth === 0).sort((a, b) => b.area - a.area)[0]; if (!outer) return null;
    const thick = +(m.z1 - m.z0).toFixed(4);
    // cut depth of each inner loop from the ops that machine it
    const depthOf = l => { let best = null; P.setups.filter(s => s.kind !== 'turn').forEach(s => s.ops.filter(o => o.on !== false).forEach(o => { try {
        const H = CAMX.H(o, s); if (l.circle && ['drill', 'bore', 'circular', 'thread'].includes(o.kind)) { const hs = pickedHoles(o); if (hs.some(h => Math.hypot(h.x - l.circle.c.x, h.y - l.circle.c.y) < .01)) best = Math.max(best ?? 0, o.through ? thick : m.z1 - H.bot); }
        else if (['pocket', 'adaptive', 'offset2d', 'rest', 'contour'].includes(o.kind)) { const pl = pickedLoops(o, s).loops; if (pl.some(q => q.ids?.some(i => l.ids.includes(i)) && Math.abs(q.area - l.area) < 1e-3 * Math.max(1, l.area))) best = Math.max(best ?? 0, m.z1 - H.bot); } } catch (e) { } }));
      return best; };
    const inner = loops.filter(l => l !== outer && l.depth >= 1).map((l, i) => { const isl = l.depth % 2 === 0; let d = isl ? 0 : depthOf(l); if (d == null) d = l.circle ? thick : Math.min(thick, Auto?.opt?.depth || 5);
      return { name: (l.circle ? 'Hole Ø' + fmt(l.circle.r * 2) : isl ? 'Island ' + (i + 1) : 'Pocket ' + (i + 1)), kind: isl ? 'island' : l.circle ? 'hole' : 'pocket', depth: +Math.min(d, thick).toFixed(4), box: box(l.pts), ids: l.ids }; });
    const usedIds = new Set(loops.flatMap(l => l.ids));
    return { z0: +m.z0.toFixed(4), thick, outer: { box: box(outer.pts), ids: outer.ids }, inner, ents: ents.filter(e => usedIds.has(e.id)).map(e => ({ id: e.id, type: e.type, p1: e.p1, p2: e.p2, c: e.c, r: e.r, a0: e.a0, a1: e.a1, pts: e.pts, closed: e.closed })) };
  },
  opData(o, s) {
    const T = CAMX.tool(o.tool) || {}, d = { kind: o.kind, name: o.name, tool: o.tool, rpm: o.rpm || T.rpm, feed: o.feed || T.feed, plunge: o.plunge || T.plunge };
    ['stepdown', 'stepover', 'stl', 'side', 'lead', 'leadLen', 'tabs', 'tabW', 'tabH', 'finish', 'finStock', 'finLead', 'finFeed', 'depthMode', 'cycle', 'peck', 'through', 'entry', 'helixR', 'rampAng'].forEach(k => { if (o[k] != null && o[k] !== '') d[k] = o[k]; });
    if (o.kind === 'adaptive' && o.load) d.load = +(T.d * o.load / 100).toFixed(4);
    if (s.kind !== 'turn') { try { const H = CAMX.H(o, s); d.bot = +H.bot.toFixed(4); d.top = +H.top.toFixed(4); } catch (e) { } }
    if (['drill', 'bore', 'circular', 'thread'].includes(o.kind)) { try { d.holes = pickedHoles(o).map(h => ({ x: +h.x.toFixed(4), y: +h.y.toFixed(4), d: +(h.d || T.d || 0).toFixed(4) })); } catch (e) { } }
    else if (o.picks?.src === 'loops' || o.picks?.src === 'stock' || !o.picks) { try { d.loops = pickedLoops(o, s).loops.map(l => { let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; l.pts.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); return { box: [x0, y0, x1, y1].map(v => +v.toFixed(4)), ids: l.ids || [] }; }); if (o.kind === 'face') delete d.loops; } catch (e) { } }
    return d;
  },
  setupList() { return P.setups.filter(s => this.opt.setups === 'all' || s.id === P.cs); },
  data() {
    const ss = this.setupList(), cur = ss.find(s => s.kind !== 'turn') || CAMX.setup();
    const used = new Set(ss.flatMap(s => s.ops.filter(o => o.on !== false).map(o => o.tool)));
    const tl = this.opt.tools === 'all' ? toolsU(P.tools, null, true).concat(P.tools.filter(t => used.has(t.id) && !toolsU(P.tools, null, true).includes(t))) : P.tools.filter(t => used.has(t.id));
    const box9 = s => ({ 0: 'top 4', 1: 'top back', 2: 'top 3', 3: 'top left', 4: 'top center', 5: 'top right', 6: 'top 1', 7: 'top front', 8: 'top 2' })[CAMX.org9(s.origin)] || 'top 1';
    return { app: 'EasyCAM', version: (typeof APP !== 'undefined' ? APP.version : ''), name: P.name || 'EasyCAM', units: P.units, opt: { tools: this.opt.tools !== 'none', fixture: this.opt.fixture, geometry: this.opt.geometry, generate: this.opt.generate, saveLib: this.opt.saveLib, newDoc: this.opt.newDoc },
      part: this.part(cur),
      tools: tl.map(t => ({ id: t.id, num: t.num, type: t.type, name: t.name, d: t.d, cr: t.cr, ang: t.ang, fl: t.fl, sd: t.sd, oal: t.oal, stick: t.stick, z: t.z, pitch: t.pitch, holder: t.holder, coat: t.coat, mat: t.mat, rpm: t.rpm, feed: t.feed, plunge: t.plunge, u: t.u || (INCH.isInch(t) ? 'in' : 'mm') })),
      setups: ss.map(s => { const turn = s.kind === 'turn', S = turn ? null : CAMX.stock(s), m = turn ? null : CAMX.model(s), o = turn ? null : CAMX.origin(s);
        return { id: s.id, name: s.name, kind: s.kind, wcs: s.wcs, wcsN: +(String(s.wcs || 'G54').match(/G5(\d)/)?.[1] || 4) - 3, machine: MACHINES[s.machine]?.n, fixture: s.fixture, boxPoint: turn ? null : box9(s),
          stock: S && { x0: S.x0, y0: S.y0, z0: S.z0, x1: S.x1, y1: S.y1, z1: S.z1 }, model: m && { x0: m.x0, y0: m.y0, z0: m.z0, x1: m.x1, y1: m.y1, z1: m.z1 }, origin: o, turnProfile: turn ? P.turnProfile : null, bar: turn ? s.stock : null,
          ops: s.ops.filter(op => op.on !== false && op.kind !== 'probe' && op.kind !== 'ncfile').map(op => this.opData(op, s)) }; }) };
  },
  // Fusion tool-library JSON (import in Fusion: Manufacture > Tool Library > Import)
  toolLib(D) {
    const TY = { flat: 'flat end mill', ball: 'ball end mill', bull: 'bull nose end mill', face: 'face mill', chamfer: 'chamfer mill', spot: 'spot drill', drill: 'drill', tap: 'tap right hand', threadmill: 'thread mill', bore: 'boring bar', tslot: 'slot mill', dovetail: 'dovetail mill', lollipop: 'lollipop mill', probe: 'probe' };
    const g = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
    return { data: D.tools.filter(t => TY[t.type]).map(t => { const inch = t.u === 'in', k = inch ? 25.4 : 1, L = v => +((v || 0) / k).toFixed(5);
      const geo = { DC: L(t.d), NOF: t.z || 1, LCF: L(t.fl), OAL: L(t.oal), LB: L(t.stick), SFDM: L(t.sd || t.d), 'shoulder-length': L(t.fl), RE: t.type === 'ball' ? L(t.d / 2) : L(t.cr), CSP: false, HAND: true };
      if (['drill', 'spot'].includes(t.type)) geo.SIG = t.ang || 118; if (['chamfer', 'dovetail'].includes(t.type)) geo.TA = (t.ang || 90) / 2; if (['tap', 'threadmill'].includes(t.type)) { geo.TP = L(t.pitch); geo['thread-profile-angle'] = 60; }
      return { guid: g(), type: TY[t.type], unit: inch ? 'inches' : 'millimeters', description: t.name, vendor: 'EasyCAM', 'product-id': '', BMC: t.mat === 'HSS' || t.mat === 'HSS-E' ? 'hss' : 'carbide', GRADE: t.coat || 'Mill Generic', geometry: geo,
        'post-process': { number: t.num, 'diameter-offset': t.num, 'length-offset': t.num, turret: 0, 'break-control': false, 'manual-tool-change': false, comment: t.holder || '' },
        'start-values': { presets: [{ guid: g(), name: 'EasyCAM', description: '', n: Math.round(t.rpm || 1000), v_f: L(t.feed), v_f_plunge: L(t.plunge), v_f_ramp: L(t.plunge), v_f_leadIn: L(t.feed), v_f_leadOut: L(t.feed), 'tool-coolant': 'flood', 'use-stepdown': false, 'use-stepover': false }] } }; }), version: 2 };
  },
  // ---------- tiny zip (store) ----------
  crcT: null,
  crc(b) { if (!this.crcT) { this.crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; this.crcT[n] = c >>> 0; } } let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = this.crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; },
  zip(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    files.forEach(([name, text]) => { const nb = enc.encode(name), db = typeof text === 'string' ? enc.encode(text) : text, c = this.crc(db);
      const lh = [0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(db.length), ...u32(db.length), ...u16(nb.length), ...u16(0)];
      parts.push(new Uint8Array(lh), nb, db);
      cen.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(db.length), ...u32(db.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
      off += lh.length + nb.length + db.length; });
    const cl = cen.reduce((a, b) => a + b.length, 0), end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cl), ...u32(off), ...u16(0)]);
    const all = [...parts, ...cen, end], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; all.forEach(b => { out.set(b, p); p += b.length; }); return out;
  },
  files() {
    const D = this.data(), dir = 'EasyCAM_Fusion/';
    const man = { autodeskProduct: 'Fusion', type: 'script', author: 'Đức Nguyễn (EasyCAM)', description: { '': `EasyCAM ${(typeof APP !== 'undefined' ? APP.version : '') || ''}: ${D.name} — part, fixture, tools, setups and operations` }, supportedOS: 'windows|mac', editEnabled: true };
    return { D, list: [[dir + 'EasyCAM_Fusion.py', FUSION_PY], [dir + 'EasyCAM_Fusion.manifest', JSON.stringify(man, null, 2)], [dir + 'easycam_data.json', JSON.stringify(D, null, 1)], [dir + 'EasyCAM_tools.json', JSON.stringify(this.toolLib(D), null, 1)], [dir + 'README.txt', this.readme(D)]] };
  },
  readme(D) { return `EasyCAM -> Autodesk Fusion  (${D.name})\r\n\r\n1. Unzip. Keep the folder name EasyCAM_Fusion.\r\n2. Fusion: Utilities > Add-Ins > Scripts and Add-Ins (Shift+S) > + > Script or add-in from device > pick the EasyCAM_Fusion folder.\r\n3. Select EasyCAM_Fusion > Run.\r\n   It builds the part body, fixture, tool library "EasyCAM - ${D.name}", the setups and operations, then generates toolpaths.\r\n   A log at the end lists anything Fusion did not accept.\r\n\r\nTool library only: Manufacture > Manage > Tool Library > Import > EasyCAM_tools.json\r\n\r\nGạch đầu dòng tiếng Việt:\r\n1. Giải nén, giữ tên thư mục EasyCAM_Fusion.\r\n2. Fusion: Utilities > Add-Ins > Scripts and Add-Ins (Shift+S) > + > chọn thư mục EasyCAM_Fusion.\r\n3. Chọn EasyCAM_Fusion > Run. Cuối cùng có bảng log liệt kê phần Fusion không nhận.\r\n` },
  safe(n) { return ascii(n || 'easycam').replace(/[^\w-]+/g, '_'); },
  dlZip() { const { D, list } = this.files(); saveFile(`EasyCAM_Fusion_${this.safe(D.name)}.zip`, new Blob([this.zip(list)], { type: 'application/zip' }), 'application/zip'); },
  dlTools() { const D = this.data(); saveFile(`EasyCAM_tools_${this.safe(D.name)}.json`, JSON.stringify(this.toolLib(D), null, 1), 'application/json'); },
  dlPy() { const { D } = this.files(); saveFile('easycam_data.json', JSON.stringify(D, null, 1), 'application/json'); },
  // ---------- page ----------
  render(el) {
    const o = this.opt, tx = this.tx, D = this.data(), u = UK(), un = u > 1 ? 'in' : 'mm', ss = D.setups;
    const nOps = ss.reduce((a, s) => a + s.ops.length, 0), ok = k => !!this.MAP[k];
    const chk = (k, l) => `<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-fo="${k}" ${o[k] ? 'checked' : ''} style="width:22px;height:22px">${l}</label>`;
    const sel = (k, l, opts) => `<label>${l}<select data-fo="${k}">${Object.entries(opts).map(([a, b]) => `<option value="${a}" ${o[k] === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
    el.innerHTML = `<div class="pg"><header class="pghead"><div><h2>Fusion</h2><p class="mut">${tx('Tạo tự động bên Autodesk Fusion: chi tiết, đồ gá, thư viện dao, thiết lập và nguyên công — một lần bấm Run.', 'Builds everything in Autodesk Fusion: part, fixture, tool library, setups and operations — one Run.')}</p></div>
      <div class="row gap wrap"><button class="btn" id="fzZip">${icon('download')}${tx('Tải script Fusion (.zip)', 'Download Fusion script (.zip)')}</button><button class="btn ghost" id="fzTools">${icon('lib')}${tx('Chỉ thư viện dao (.json)', 'Tool library only (.json)')}</button></div></header>
    <section class="pcard"><h3>${icon('info')}${tx('Cách chạy bên Fusion', 'How to run it in Fusion')}</h3><ol class="fzsteps">
      <li>${tx('Bấm <b>Tải script Fusion</b>, giải nén (giữ tên thư mục <code>EasyCAM_Fusion</code>).', 'Tap <b>Download Fusion script</b> and unzip it (keep the folder name <code>EasyCAM_Fusion</code>).')}</li>
      <li>${tx('Trong Fusion: <b>Utilities › Add-Ins › Scripts and Add-Ins</b> (Shift+S) › <b>+</b> › chọn thư mục <code>EasyCAM_Fusion</code>.', 'In Fusion: <b>Utilities › Add-Ins › Scripts and Add-Ins</b> (Shift+S) › <b>+</b> › pick the <code>EasyCAM_Fusion</code> folder.')}</li>
      <li>${tx('Chọn <b>EasyCAM_Fusion</b> › <b>Run</b>. Script dựng chi tiết, đồ gá, nạp dao, tạo thiết lập + nguyên công rồi tính đường chạy dao. Cuối cùng hiện log những gì Fusion không nhận.', 'Select <b>EasyCAM_Fusion</b> › <b>Run</b>. It builds the part and fixture, loads the tools, creates setups + operations and generates toolpaths, then shows a log of anything Fusion did not accept.')}</li>
      <li>${tx('Sửa bên EasyCAM rồi muốn cập nhật: tải lại zip, chép đè <code>easycam_data.json</code>, chạy lại (tạo tài liệu mới).', 'Changed something in EasyCAM? Download again, replace <code>easycam_data.json</code> and run again (it makes a new document).')}</li></ol>
      <p class="hint">${tx('Fusion chỉ nhận lệnh từ script chạy bên trong Fusion, nên trình duyệt không thể đẩy thẳng sang. Script làm mọi bước tự động; bạn chỉ cần bấm Run.', 'Fusion only takes commands from scripts running inside Fusion, so a browser cannot push into it directly. The script does every step; you only press Run.')}</p></section>
    <section class="pcard"><h3>${icon('settings')}${tx('Tùy chọn', 'Options')}</h3><div class="form3">
      ${sel('setups', tx('Thiết lập', 'Setups'), { all: tx(`Tất cả (${P.setups.length})`, `All (${P.setups.length})`), cur: tx('Chỉ thiết lập đang mở', 'Current setup only') })}
      ${sel('tools', tx('Dao', 'Tools'), { used: tx('Dao đang dùng', 'Tools in use'), all: tx(`Cả thư viện ${un}`, `Whole ${un} library`), none: tx('Không gửi dao', 'No tools') })}
      ${sel('geometry', tx('Hình học', 'Geometry'), { create: tx('Dựng chi tiết từ bản vẽ', 'Build part from the drawing'), existing: tx('Dùng mô hình đang mở trong Fusion', 'Use the model open in Fusion') })}
      ${chk('fixture', tx('Dựng đồ gá (êtô / tấm kẹp)', 'Build fixture (vise / plate)'))}${chk('saveLib', tx('Lưu thư viện dao vào Local', 'Save tool library to Local'))}${chk('newDoc', tx('Tạo tài liệu Fusion mới', 'New Fusion document'))}${chk('generate', tx('Tính đường chạy dao sau khi tạo', 'Generate toolpaths after creating'))}
    </div></section>
    <section class="pcard"><h3>${icon('cam')}${tx('Sẽ tạo bên Fusion', 'Will be created in Fusion')}</h3>
      <p class="mut">${D.part ? tx(`Chi tiết dày ${fmt(D.part.thick / u, u > 1 ? 4 : 2)} ${un} · ${D.part.inner.length} hốc/lỗ/đảo`, `Part ${fmt(D.part.thick / u, u > 1 ? 4 : 2)} ${un} thick · ${D.part.inner.length} pockets/holes/islands`) : tx('Chưa có bản vẽ 2D kín — chọn “Dùng mô hình đang mở trong Fusion”.', 'No closed 2D drawing — choose “Use the model open in Fusion”.')} · ${D.tools.length} ${tx('dao', 'tools')} · ${ss.length} ${tx('thiết lập', 'setups')} · ${nOps} ${tx('nguyên công', 'operations')}</p>
      ${ss.map(s => `<div class="fzset"><b>${icon(s.kind === 'turn' ? 'machine' : 'cam')} ${esc(s.name)}</b> <small class="mut">${esc(s.wcs || 'G54')} · ${esc(FIXTURES[s.fixture?.kind] || s.fixture?.kind || '')}</small><div class="list">${s.ops.map(op => { const t = D.tools.find(x => x.id === op.tool); return `<div class="li"><span class="nm">${esc(op.name)}<small>${t ? 'T' + t.num + ' ' + esc(t.name) : tx('dao mặc định', 'default tool')}</small></span><i class="badge ${ok(op.kind) ? '' : 'warn'}">${ok(op.kind) ? '→ ' + this.MAP[op.kind] : tx('bỏ qua', 'skipped')}</i></div>`; }).join('') || `<p class="empty">${tx('Không có nguyên công', 'No operations')}</p>`}</div></div>`).join('')}
    </section>
    <section class="pcard"><h3>${icon('warn')}${tx('Lưu ý', 'Notes')}</h3><ul class="fzsteps">
      <li>${tx('Đường chạy dao do Fusion tính lại theo thông số (bước xuống, bước ngang, chừa, lead, tab, chu trình khoan, S/F) — không chép G-code của EasyCAM.', 'Fusion recalculates the toolpaths from the parameters (stepdown, stepover, stock, lead, tabs, drill cycle, S/F) — EasyCAM G-code is not copied.')}</li>
      <li>${tx('Chi tiết 2D được đùn theo bề dày, hốc có đáy theo chiều sâu nguyên công, lỗ xuyên. Chi tiết 3D phức tạp: mở mô hình trong Fusion rồi chọn “Dùng mô hình đang mở”.', '2D parts are extruded to thickness, pockets get floors at the operation depth, holes go through. For complex 3D parts open the model in Fusion and choose “Use the model open in Fusion”.')}</li>
      <li>${tx('Dao tiện cần insert/holder của Fusion; nếu Fusion từ chối, log sẽ báo và nguyên công dùng dao mặc định.', 'Lathe tools need Fusion inserts/holders; if Fusion refuses one, the log says so and the operation uses a default tool.')}</li></ul></section></div>`;
    el.querySelectorAll('[data-fo]').forEach(i => i.onchange = () => { o[i.dataset.fo] = i.type === 'checkbox' ? i.checked : i.value; this.render(el); });
    $('#fzZip', el).onclick = () => this.dlZip(); $('#fzTools', el).onclick = () => this.dlTools();
  }
};
if (!ICONS.fusion) ICONS.fusion = '<path class="d" d="M4 5h9l-2 4H6v10H4z"/><path d="M4 5h9l-2 4H6v10H4zM8 12h6l-2 4H8z"/><path d="M15 14l5 0M18 11l3 3-3 3"/>';
UI.WS.splice(UI.WS.findIndex(w => w.k === 'nc') + 1, 0, { k: 'fusion', n: 'Fusion', ic: 'fusion' });
PAGES.fusion = { hint: 'Xuất sang Autodesk Fusion — chi tiết, đồ gá, dao, thiết lập, nguyên công', render: el => FUSION.render(el), onChange: () => { if (UI.ws === 'fusion') FUSION.render($('#page')); } };
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Xuất sang Autodesk Fusion — chi tiết, đồ gá, dao, thiết lập, nguyên công': 'Export to Autodesk Fusion — part, fixture, tools, setups, operations' });
{ const st = document.createElement('style'); st.textContent = '.fzsteps{margin:6px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:8px;line-height:1.45}.fzsteps code{background:var(--panel);padding:1px 5px;border-radius:5px;font-size:12px}.fzset{margin-top:12px}.fzset>b{display:flex;align-items:center;gap:6px}.fzset .li .badge{white-space:nowrap;font-style:normal}.badge.warn{background:rgba(255,170,60,.18);color:#ffb347}'; document.head.append(st); }
