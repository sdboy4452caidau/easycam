// EasyCAM — 3D part 4: simple assembly (components, move / rotate, face-to-face mate, interference check, BOM),
// sheet metal (bent profile from flange lengths + angles, flat pattern with bend lines and K-factor), 3MF export.
'use strict';
const M3W = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  COLS: ['#5ad1ff', '#ffb020', '#c77dff', '#7bd88f', '#ff8a8a', '#f4d35e'],
  // ---------- assembly ----------
  init() { P.comps ||= []; },
  world(c) { const p = c.pos, m = new THREE.Matrix4().fromArray(c.m), v = new THREE.Vector3(), o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(m); o[i] = v.x; o[i + 1] = v.y; o[i + 2] = v.z; } return o; },
  addCopy() { const T = this.tx, tris = M3.allTris?.() || []; if (!tris.length) return toast(T('Chưa có khối 3D để chèn', 'No 3D body to insert'), 'err'); const mb = M3.modelBox(); this.add({ name: (P.name || T('Chi tiết', 'Part')) + ' #' + ((P.comps || []).length + 1), pos: Array.from(tris, x => +x.toFixed(4)) }, [(mb.x1 - mb.x0) + 20, 0, 0]); },
  addFile() { pickFile('.stl,.obj', (d, n) => { const save = P.feats.length; M3.importMesh(d, n); if (P.feats.length > save) { const f = P.feats[P.feats.length - 1]; History.undo(); this.add({ name: f.name, pos: f.pos }, [0, 0, 0]); } }, true); },
  add(c, off) { this.init(); const m = new THREE.Matrix4().makeTranslation(...off); const comp = { id: uid('c'), name: c.name, pos: c.pos, m: m.toArray(), col: this.COLS[P.comps.length % this.COLS.length] }; editSec(this.tx('Chèn chi tiết', 'Insert component'), ['comps'], () => P.comps.push(comp)); this.draw(); UI.rightCards(); },
  draw() {
    if (!M3.ok) return; const T3 = THREE; if (!this.g) { this.g = new T3.Group(); M3.scene.add(this.g); } this.g.clear(); M3.dirty = true; this.init();
    P.comps.forEach(c => { if (c.hide) return; const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(c.pos, 3)); g.computeVertexNormals();
      const m = new T3.Mesh(g, new T3.MeshStandardMaterial({ color: new T3.Color(c.col || '#5ad1ff'), metalness: .3, roughness: .45, side: T3.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); m.matrixAutoUpdate = false; m.matrix.fromArray(c.m); m.userData.comp = c.id; this.g.add(m);
      const e = new T3.LineSegments(M3.cleanEdges(new Float32Array(c.pos), 25), new T3.LineBasicMaterial({ color: 0x1b2229 })); e.matrixAutoUpdate = false; e.matrix.fromArray(c.m); this.g.add(e); });
  },
  moveDlg(id) {
    const c = P.comps.find(x => x.id === id), T = this.tx; if (!c) return;
    UI.ask(T('Dời / xoay chi tiết', 'Move / rotate component'), [{ k: 'x', l: 'ΔX', v: 0 }, { k: 'y', l: 'ΔY', v: 0 }, { k: 'z', l: 'ΔZ', v: 0 }, { k: 'ax', l: T('Xoay quanh', 'Rotate about'), v: 'z', opts: { x: 'X', y: 'Y', z: 'Z' } }, { k: 'a', l: T('Góc (°)', 'Angle (°)'), v: 0 }], v => {
      const M = new THREE.Matrix4().fromArray(c.m), bb = new THREE.Box3(); const w = this.world(c); for (let i = 0; i < w.length; i += 3) bb.expandByPoint(new THREE.Vector3(w[i], w[i + 1], w[i + 2])); const ctr = bb.getCenter(new THREE.Vector3());
      const R = new THREE.Matrix4()[{ x: 'makeRotationX', y: 'makeRotationY', z: 'makeRotationZ' }[v.ax]]((+v.a || 0) * DEG), Tm = new THREE.Matrix4().makeTranslation(+v.x || 0, +v.y || 0, +v.z || 0);
      const N = Tm.multiply(new THREE.Matrix4().makeTranslation(ctr.x, ctr.y, ctr.z)).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -ctr.y, -ctr.z)).multiply(M);
      editSec(T('Dời chi tiết', 'Move component'), ['comps'], () => { P.comps.find(x => x.id === id).m = N.toArray().map(x => +x.toFixed(6)); }); this.draw(); });
  },
  mate: null,
  mateStart() { const T = this.tx; if (!M3.ok) return; if (!(P.comps || []).length) return toast(T('Chèn ít nhất một chi tiết trước', 'Insert a component first'), 'err'); this.mate = { a: null }; M3X.ctxHide(); toast(T('Ghép mặt: 1) chạm mặt của chi tiết cần dời  2) chạm mặt đích', 'Mate: 1) tap a face on the component to move  2) tap the target face'), 'info', 5000); },
  hit(e) {
    const el = M3.renderer.domElement, r = el.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, M3.cam);
    const objs = [...this.g.children.filter(o => o.isMesh), ...M3.meshes()], h = ray.intersectObjects(objs, false)[0]; if (!h || !h.face) return null;
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize(); return { comp: h.object.userData.comp || null, p: h.point.clone(), n };
  },
  onUp(e) {
    const M = this.mate, T = this.tx; if (!M) return; const h = this.hit(e); if (!h) return;
    if (!M.a) { if (!h.comp) return toast(T('Chạm vào mặt của chi tiết đã chèn (màu)', 'Tap a face of an inserted (coloured) component'), 'err'); M.a = h; return toast(T('Giờ chạm mặt đích', 'Now tap the target face'), 'info'); }
    if (h.comp === M.a.comp) return toast(T('Mặt đích phải thuộc chi tiết khác', 'Target must be another part'), 'err'); this.mate = null;
    const c = P.comps.find(x => x.id === M.a.comp), q = new THREE.Quaternion().setFromUnitVectors(M.a.n, h.n.clone().negate()), R = new THREE.Matrix4().makeRotationFromQuaternion(q), p1 = M.a.p.clone().applyMatrix4(R);
    const N = new THREE.Matrix4().makeTranslation(h.p.x - p1.x, h.p.y - p1.y, h.p.z - p1.z).multiply(R).multiply(new THREE.Matrix4().fromArray(c.m));
    editSec(T('Ghép mặt', 'Mate faces'), ['comps'], () => { P.comps.find(x => x.id === c.id).m = N.toArray().map(x => +x.toFixed(6)); }); this.draw(); toast(T('Đã ghép mặt kề mặt — dùng Dời/xoay để chỉnh vị trí trên mặt', 'Faces mated — use Move to slide along the face'), 'ok', 4000);
  },
  interfere() {
    const T = this.tx, items = [{ n: T('Chi tiết chính', 'Main part'), pos: M3.allTris?.() || new Float32Array() }, ...(P.comps || []).filter(c => !c.hide).map(c => ({ n: c.name, pos: this.world(c) }))].filter(x => x.pos.length), out = [];
    const bbOf = p => M3.bbOf(p); items.forEach(x => x.bb = bbOf(x.pos));
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { if (!items[i].bb.intersectsBox(items[j].bb)) continue; let v = 0; try { const I = CSG.intersect(items[i].pos, items[j].pos); v = Math.abs(M3Y.volume(I)); } catch (e) { v = -1; } if (v > .01 || v < 0) out.push(`${items[i].n} ↔ ${items[j].n}: ${v < 0 ? T('không tính được', 'n/a') : fmt(v, 2) + ' mm³'}`); }
    UI.modal(`<h3>${icon('warn')}${T('Kiểm tra va chạm lắp ráp', 'Interference check')}</h3>${out.length ? `<div class="note err">${out.map(esc).join('<br>')}</div>` : `<div class="note ok">${T('Không có chi tiết nào chồng lấn nhau', 'No interference found')} (${items.length} ${T('chi tiết', 'parts')})</div>`}<div class="acts"><button class="btn" onclick="UI.closeModal()">OK</button></div>`);
  },
  asmHTML() {
    const T = this.tx, L = P.comps || [];
    return `${L.length ? `<div class="list">${L.map(c => `<div class="li" style="${c.hide ? 'opacity:.5' : ''}"><i style="width:12px;height:12px;border-radius:3px;background:${c.col};flex:none"></i><span class="nm">${esc(c.name)}<small>${c.pos.length / 9} ${T('tam giác', 'tris')}</small></span><button class="ib" data-cm="${c.id}" title="${T('Dời / xoay', 'Move')}">${icon('move')}</button><button class="ib" data-ch="${c.id}">${icon(c.hide ? 'eyeoff' : 'eye')}</button><button class="ib" data-cd="${c.id}">${icon('trash')}</button></div>`).join('')}</div>` : `<p class="empty">${T('Chưa có chi tiết lắp — Chèn bản sao hoặc STL/OBJ', 'No components yet')}</p>`}<div class="row gap wrap" style="margin-top:6px"><button class="btn ghost sm" data-ca="copy">${icon('copyobj')}${T('Chèn bản sao', 'Insert copy')}</button><button class="btn ghost sm" data-ca="file">${icon('import')}STL/OBJ</button><button class="btn ghost sm" data-ca="mate">${icon('face')}${T('Ghép mặt', 'Mate')}</button><button class="btn ghost sm" data-ca="int">${icon('warn')}${T('Va chạm', 'Interference')}</button></div>${L.length ? `<p class="hint">${T('Bảng kê (BOM)', 'BOM')}: ${T('chi tiết chính', 'main part')} ×1${L.length ? ' · ' + Object.entries(L.reduce((a, c) => { const k = c.name.replace(/\s*#\d+$/, ''); a[k] = (a[k] || 0) + 1; return a; }, {})).map(([k, n]) => esc(k) + ' ×' + n).join(' · ') : ''}</p>` : ''}`;
  },
  bind(el) {
    el.querySelectorAll('[data-cm]').forEach(b => b.onclick = e => { e.stopPropagation(); this.moveDlg(b.dataset.cm); });
    el.querySelectorAll('[data-ch]').forEach(b => b.onclick = e => { e.stopPropagation(); editSec('Ẩn/hiện', ['comps'], () => { const c = P.comps.find(x => x.id === b.dataset.ch); c.hide = !c.hide; }); this.draw(); UI.rightCards(); });
    el.querySelectorAll('[data-cd]').forEach(b => b.onclick = e => { e.stopPropagation(); editSec(this.tx('Xóa chi tiết', 'Delete component'), ['comps'], () => { P.comps = P.comps.filter(x => x.id !== b.dataset.cd); }); this.draw(); UI.rightCards(); });
    el.querySelectorAll('[data-ca]').forEach(b => b.onclick = e => { e.stopPropagation(); ({ copy: () => this.addCopy(), file: () => this.addFile(), mate: () => this.mateStart(), int: () => this.interfere() })[b.dataset.ca](); });
  },

  // ---------- sheet metal ----------
  sheetDlg(fid) {
    const T = this.tx, f0 = fid && P.feats.find(x => x.id === fid), s = f0?.sheet || { fl: '40, 90, 30, 90, 40', t: 2, r: 2, w: 60, k: .44 };
    UI.ask(T('Kim loại tấm (chấn / gấp)', 'Sheet metal (bent)'), [{ k: 'fl', l: T('Đoạn thẳng và góc gấp: dài, góc, dài, góc, dài… (mm, °; góc âm = gấp xuống)', 'Lengths and bend angles: len, angle, len, … (mm, °; negative = down)'), v: s.fl }, { k: 't', l: T('Bề dày tấm t (mm)', 'Thickness t (mm)'), v: s.t }, { k: 'r', l: T('Bán kính gấp trong r (mm)', 'Inside bend radius r (mm)'), v: s.r }, { k: 'w', l: T('Chiều rộng tấm (mm)', 'Width (mm)'), v: s.w }, { k: 'k', l: T('Hệ số K (0.3–0.5)', 'K-factor (0.3–0.5)'), v: s.k }], v => {
      const sh = { fl: String(v.fl), t: Math.max(.1, +v.t || 2), r: Math.max(0, +v.r || 0), w: Math.max(.1, +v.w || 50), k: clamp(+v.k || .44, 0, 1) }, g = this.sheetGeo(sh); if (!g) return toast(T('Nhập dạng: 40, 90, 30, 90, 40', 'Format: 40, 90, 30, 90, 40'), 'err');
      const f = { id: f0?.id || uid('f'), type: 'extrude', name: f0?.name || T('Tấm gấp ', 'Sheet ') + (P.feats.filter(x => x.sheet).length + 1), sketch: { plane: 'XZ', o: { x: 0, y: 0, z: 0 }, loops: [{ pts: g.outline }] }, dist: sh.w, dir: -1, angle: 360, fillet: 0, chamfer: 0, on: true, sheet: sh };
      editSec(T('Kim loại tấm', 'Sheet metal'), ['feats'], () => { if (f0) Object.assign(P.feats.find(x => x.id === f0.id), f); else P.feats.push(f); }); M3.selFeat = f.id; UI.rightCards(); M3.fit?.();
      toast(T(`Chiều dài trải phẳng ${fmt(g.flat, 2)} mm — bấm “Trải phẳng” để ra bản vẽ cắt`, `Flat length ${fmt(g.flat, 2)} mm`), 'ok', 4500); });
  },
  sheetGeo(s) {
    const a = String(s.fl).split(/[,;\s]+/).filter(Boolean).map(Number); if (a.length < 1 || a.some(x => !isFinite(x)) || a.length % 2 === 0) return null;
    const L = a.filter((_, i) => i % 2 === 0), A = a.filter((_, i) => i % 2 === 1), rm = s.r + s.t / 2, mid = [{ x: 0, y: 0 }], tang = [];
    let x = 0, y = 0, h = 0, flat = 0; const bends = [];
    L.forEach((len, i) => { x += len * Math.cos(h); y += len * Math.sin(h); mid.push({ x, y }); flat += len;
      if (i < A.length) { const th = A[i] * DEG, sg = Math.sign(th) || 1, cx = x - sg * rm * Math.sin(h), cy = y + sg * rm * Math.cos(h), n = Math.max(4, Math.ceil(Math.abs(th) / (Math.PI / 18)));
        for (let k = 1; k <= n; k++) { const hh = h + th * k / n; mid.push({ x: cx + sg * rm * Math.sin(hh), y: cy - sg * rm * Math.cos(hh) }); } h += th; x = mid[mid.length - 1].x; y = mid[mid.length - 1].y; const ba = Math.abs(th) * (s.r + s.k * s.t); bends.push({ at: flat + ba / 2, ba, ang: A[i] }); flat += ba; } });
    const nrm = i => { const p = mid[Math.max(0, i - 1)], q = mid[Math.min(mid.length - 1, i + 1)], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return { x: -dy / l, y: dx / l }; };
    const up = mid.map((p, i) => { const n = nrm(i); return { x: +(p.x + n.x * s.t / 2).toFixed(4), y: +(p.y + n.y * s.t / 2).toFixed(4) }; }), dn = mid.map((p, i) => { const n = nrm(i); return { x: +(p.x - n.x * s.t / 2).toFixed(4), y: +(p.y - n.y * s.t / 2).toFixed(4) }; });
    return { outline: up.concat(dn.reverse()), flat, bends };
  },
  flat(fid) {
    const T = this.tx, f = P.feats.find(x => x.id === fid) || P.feats.find(x => x.sheet); if (!f?.sheet) return toast(T('Chọn một khối Tấm gấp', 'Pick a sheet-metal feature'), 'err'); const g = this.sheetGeo(f.sheet), W = f.sheet.w;
    let ex = 0; P.ents.forEach(e => (e.pts || [e.p1, e.p2, e.c].filter(Boolean)).forEach(p => { if (p && isFinite(p.x)) ex = Math.max(ex, p.x + (e.r || 0)); })); const ox = Math.ceil((ex + 30) / 10) * 10;
    let Lc = P.layers.find(l => l.name === T('Trải phẳng', 'Flat pattern')), Lb = P.layers.find(l => l.aux === 'bend');
    edit2D(T('Trải phẳng', 'Flat pattern'), () => { if (!Lc) { Lc = { id: uid('L'), name: T('Trải phẳng', 'Flat pattern'), color: '#4fc3ff', lw: 1.6, lt: 'solid', vis: true, lock: false }; P.layers.push(Lc); } if (!Lb) { Lb = { id: uid('L'), name: T('Đường gấp', 'Bend lines'), color: '#ffb020', lw: 1, lt: 'center', vis: true, lock: false, aux: 'bend' }; P.layers.push(Lb); }
      P.ents.push({ id: uid(), type: 'pline', layer: Lc.id, closed: true, pts: [{ x: ox, y: 0 }, { x: ox + g.flat, y: 0 }, { x: ox + g.flat, y: W }, { x: ox, y: W }] });
      g.bends.forEach(b => P.ents.push({ id: uid(), type: 'line', layer: Lb.id, p1: { x: ox + b.at, y: -4 }, p2: { x: ox + b.at, y: W + 4 } })); });
    UI.setWs('cad'); setTimeout(() => CAD.fit(), 60); toast(T(`Trải phẳng ${fmt(g.flat, 2)} × ${fmt(W, 2)} mm · ${g.bends.length} đường gấp (lớp riêng, không bị cắt) · K=${f.sheet.k}`, `Flat ${fmt(g.flat, 2)} × ${fmt(W, 2)} mm · ${g.bends.length} bend lines`), 'ok', 6000);
  },

  // ---------- 3MF export (zip, stored) ----------
  crc(b) { let c, t = this._t; if (!t) { t = this._t = new Uint32Array(256); for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } } c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; },
  zip(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    files.forEach(([name, txt]) => { const d = enc.encode(txt), n = enc.encode(name), crc = this.crc(d), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
      parts.push(new Uint8Array(h.buffer), n, d); const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true); cen.push(new Uint8Array(c.buffer), n); off += 30 + n.length + d.length; });
    const cs = cen.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'model/3mf' });
  },
  export3mf() {
    const T = this.tx, tris = M3.allTris?.() || []; if (!tris.length) return toast(T('Chưa có khối 3D', 'No 3D body'), 'err'); const vm = new Map(), vs = [], ts = [];
    const vi = i => { const k = `${tris[i].toFixed(4)} ${tris[i + 1].toFixed(4)} ${tris[i + 2].toFixed(4)}`; let j = vm.get(k); if (j == null) { j = vs.length; vm.set(k, j); vs.push(`<vertex x="${tris[i].toFixed(4)}" y="${tris[i + 1].toFixed(4)}" z="${tris[i + 2].toFixed(4)}"/>`); } return j; };
    for (let i = 0; i < tris.length; i += 9) { const a = vi(i), b = vi(i + 3), c = vi(i + 6); if (a !== b && b !== c && a !== c) ts.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`); }
    const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">EasyCAM by Đức Nguyễn</metadata><resources><object id="1" type="model"><mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
    const blob = this.zip([['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'], ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'], ['3D/3dmodel.model', model]]);
    blob.arrayBuffer().then(b => saveFile((P.name || 'easycam') + '.3mf', b, 'model/3mf')); toast(T(`Xuất 3MF: ${vs.length} đỉnh · ${ts.length} tam giác`, `3MF: ${vs.length} vertices · ${ts.length} triangles`), 'ok');
  }
};
{
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws !== 'm3d' || M3.sketch) return G; const T = M3W.tx, I = (id, n, ic, act) => ({ id, n, ic, act });
    if (!G.some(g => g.id === 'asm3')) { const i = G.findIndex(g => g.id === 'meas3'); G.splice(i < 0 ? G.length : i, 0, { id: 'asm3', n: T('Lắp ráp & tấm', 'Assembly & sheet'), ic: 'layers', items: [I('acopy', T('Chèn bản sao', 'Insert copy'), 'copyobj', () => M3W.addCopy()), I('afile', T('Chèn STL/OBJ', 'Insert STL/OBJ'), 'import', () => M3W.addFile()), I('amate', T('Ghép mặt', 'Mate faces'), 'face', () => M3W.mateStart()), I('aint', T('Kiểm tra va chạm', 'Interference'), 'warn', () => M3W.interfere()), I('sheet', T('Tấm gấp', 'Sheet metal'), 'extrude', () => M3W.sheetDlg()), I('flat', T('Trải phẳng', 'Flat pattern'), 'sheet', () => M3W.flat(M3.selFeat))] }); }
    const f = G.find(g => g.id === 'f3'); if (f && !f.items.some(x => x.id === 'e3mf')) f.items.push(I('e3mf', T('Xuất 3MF (in 3D)', 'Export 3MF'), 'export', () => M3W.export3mf()));
    return G; };
  const rc0 = UI.rightCards.bind(UI); UI.rightCards = function (...a) { const r = rc0(...a); if (this.ws === 'm3d') { const el = $('#rightBody'); if (el) { el.insertAdjacentHTML('beforeend', this.card('asm', M3W.tx('Lắp ráp', 'Assembly'), 'layers', M3W.asmHTML(), (P.comps || []).length)); const c = el.querySelector('[data-c="asm"]'); c.querySelector('header').onclick = () => { c.classList.toggle('closed'); const k = 'm3d:asm'; c.classList.contains('closed') ? this.closed.add(k) : this.closed.delete(k); }; M3W.bind(c); } } return r; };
  UI.closed.add('m3d:asm');
  // sheet-metal features open their own dialog
  const ed0 = M3X.edit.bind(M3X); M3X.edit = function (id) { const f = P.feats.find(x => x.id === id); if (f?.sheet) return M3W.sheetDlg(id); return ed0(id); };
  Bus.on('change', () => { try { M3W.draw(); } catch (e) { } });
  const boot = () => { try { M3W.draw(); const h = $('#v3'); let dn = null; h.addEventListener('pointerdown', e => { dn = { x: e.clientX, y: e.clientY }; }, true); h.addEventListener('pointerup', e => { if (M3W.mate && dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 6) setTimeout(() => M3W.onUp(e), 0); }, true); } catch (e) { console.warn(e); } };
  if (document.readyState === 'complete') setTimeout(boot, 0); else addEventListener('load', () => setTimeout(boot, 0));
  const kk0 = UI.keys.bind(UI); UI.keys = function (e) { if (e.key === 'Escape' && M3W.mate) { M3W.mate = null; return; } return kk0(e); };
  const ctx0 = M3X.ctx.bind(M3X); M3X.ctx = function (s) { if (M3W.mate) return this.ctxHide(); return ctx0(s); };
}
