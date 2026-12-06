// EasyCAM — open .zip files: drawings (DXF, PDF), 3D (STEP, STL, OBJ), projects (.easycam) and backups inside one archive.
'use strict';
const ZIPX = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  KIND: { png: 'img', jpg: 'img', jpeg: 'img', jpe: 'img', jfif: 'img', webp: 'img', bmp: 'img', gif: 'img', heic: 'img', heif: 'img', avif: 'img', tif: 'img', tiff: 'img', dxf: 'dxf', pdf: 'pdf', step: 'step', stp: 'step', stl: 'mesh', obj: 'mesh', easycam: 'proj', json: 'proj', 'easycam-backup': 'backup' },
  IMG: ['png', 'jpg', 'jpeg', 'jpe', 'jfif', 'webp', 'bmp', 'gif', 'heic', 'heif', 'avif', 'tif', 'tiff'],
  // picture of a drawing (photo, scan, screenshot) → the image-to-drawing tracer
  async image(blob, name) {
    const T = this.tx, url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
    try { await IMG2DXF.load(url); } catch (e) { const x = this.ext(name); return toast(/hei[cf]|tiff?/.test(x) ? T(`Trình duyệt này không đọc được ảnh .${x} — chụp màn hình ảnh đó hoặc lưu sang JPG/PNG rồi nhập lại`, `This browser can't read .${x} — save it as JPG/PNG`) : T('Không đọc được ảnh ', 'Could not read image ') + name, 'err', 6000); }
    UI.setWs('cad'); IMG2DXF.dlg(url, name);
  },
  ext(n) { const m = /\.(easycam-backup|[a-z0-9]+)$/i.exec(n); return m ? m[1].toLowerCase() : ''; },
  async inflate(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error(this.tx('Trình duyệt quá cũ để giải nén .zip — cập nhật trình duyệt', 'Browser too old to unzip — please update it'));
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer());
  },
  // read the central directory → [{ name, size, get() }]
  list(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error(this.tx('Không phải file .zip hợp lệ', 'Not a valid .zip file'));
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [], dec = new TextDecoder();
    if (p === 0xFFFFFFFF) throw new Error(this.tx('File .zip quá lớn (ZIP64) chưa hỗ trợ', 'ZIP64 archives are not supported'));
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break; const flag = dv.getUint16(p + 8, true), meth = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), us = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const raw = u8.subarray(p + 46, p + 46 + nl), name = (flag & 0x800) ? dec.decode(raw) : (() => { try { return new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch (er) { return Array.from(raw, c => String.fromCharCode(c)).join(''); } })(); p += 46 + nl + xl + cl;
      if (name.endsWith('/') || /(^|\/)(__MACOSX\/|\._)/.test(name)) continue;
      out.push({ name, base: name.split('/').pop(), size: us, enc: !!(flag & 1), get: async () => { if (flag & 1) throw new Error(this.tx('File .zip có mật khẩu — chưa hỗ trợ', 'Password-protected zip is not supported')); const ln = dv.getUint16(lo + 26, true), lx = dv.getUint16(lo + 28, true), d = u8.subarray(lo + 30 + ln + lx, lo + 30 + ln + lx + cs); if (meth === 0) return d.slice(); if (meth === 8) return this.inflate(d); throw new Error(this.tx('Kiểu nén chưa hỗ trợ: ', 'Unsupported compression: ') + meth); } });
    }
    return out;
  },
  async openEntry(f) {
    const T = this.tx, k = this.KIND[this.ext(f.base)], d = await f.get(), txt = () => new TextDecoder().decode(d), ab = () => d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength);
    if (k === 'dxf') { UI.setWs('cad'); DXF.import(txt()); }
    else if (k === 'pdf') { UI.setWs('cad'); await IMP.pdf(ab(), f.base); }
    else if (k === 'step') { UI.setWs('m3d'); STEP.import(txt(), f.base); }
    else if (k === 'mesh') { UI.setWs('m3d'); M3.importMesh(ab(), f.base); }
    else if (k === 'proj') { const p = JSON.parse(txt()); if (p.easycamBackup) return ECX.restoreText(txt()); if (!p.ents || !p.setups) throw new Error(T('File dự án không hợp lệ', 'Invalid project file')); UI.load(p); toast(T('Đã mở ', 'Opened ') + (p.name || f.base), 'ok'); }
    else if (k === 'backup') await ECX.restoreText(txt());
    else if (k === 'img') { const x = this.ext(f.base); await this.image(new Blob([d], { type: 'image/' + (x === 'jpg' || x === 'jpe' || x === 'jfif' ? 'jpeg' : x === 'tif' ? 'tiff' : x) }), f.base); }
  },
  async open(buf, name) {
    const T = this.tx; let L; try { L = this.list(buf); } catch (e) { return toast(e.message, 'err', 5000); }
    const ok = L.filter(f => this.KIND[this.ext(f.base)]), skip = L.length - ok.length;
    if (!ok.length) return toast(T(`Trong ${name} không có file EasyCAM đọc được (DXF, PDF, ảnh, STEP, STL, OBJ, .easycam)`, `No readable files in ${name}`), 'err', 5000);
    const run = async f => { try { await this.openEntry(f); } catch (e) { console.error(e); toast(T('Lỗi đọc ', 'Error reading ') + f.base + ': ' + e.message, 'err', 5000); } };
    if (ok.length === 1) return run(ok[0]);
    const kb = n => n > 1e6 ? fmt(n / 1e6, 1) + ' MB' : fmt(Math.max(1, n / 1e3), 0) + ' KB', projs = ok.filter(f => this.KIND[this.ext(f.base)] === 'proj');
    const d = UI.modal(`<div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${icon('open')}${esc(name)}</h3><button class="ib" data-z="x">${icon('close')}</button></div><p class="hint">${T(`${ok.length} file mở được`, `${ok.length} openable files`)}${skip ? T(` · bỏ qua ${skip} file khác`, ` · ${skip} other files skipped`) : ''}. ${T('Chạm để mở.', 'Tap to open.')}</p>
      <div class="list" style="max-height:55vh;overflow:auto">${ok.map((f, i) => `<button class="li" data-zi="${i}" style="width:100%;text-align:left">${icon({ img: 'image', dxf: 'cad', pdf: 'file', step: 'cube', mesh: 'stl', proj: 'open', backup: 'save' }[this.KIND[this.ext(f.base)]])}<span class="nm">${esc(f.base)}<small>${esc(f.name.includes('/') ? f.name.slice(0, f.name.lastIndexOf('/')) + ' · ' : '')}${kb(f.size)}</small></span></button>`).join('')}</div>
      ${projs.length > 1 ? `<div class="acts"><button class="btn ghost" data-z="all">${icon('save')}${T(`Đưa ${projs.length} dự án vào Dự án của tôi`, `Add ${projs.length} projects to My projects`)}</button></div>` : ''}`);
    d.onclick = async e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.z === 'x') return UI.closeModal();
      if (b.dataset.z === 'all') { let n = 0; for (const f of projs) { try { const t = new TextDecoder().decode(await f.get()), p = JSON.parse(t); if (!p.ents || !p.setups) continue; p.pid = uid('pj'); await ECX.put({ id: p.pid, name: p.name || f.base, t: Date.now(), thumb: '', data: JSON.stringify(p), size: t.length }); n++; } catch (er) { } } UI.closeModal(); toast(T(`Đã thêm ${n} dự án`, `${n} projects added`), 'ok'); return ECX.open(); }
      if (b.dataset.zi != null) { UI.closeModal(); await run(ok[+b.dataset.zi]); } };
  }
};
{
  // File menu: open a .zip directly; project "Open" also accepts .zip
  const fm0 = UI.fileMenu.bind(UI); UI.fileMenu = function (...a) { const r = fm0(...a); const m = document.querySelector('#modal .menu'); if (m && !m.querySelector('[data-zipm]')) { const b = document.createElement('button'); b.dataset.zipm = '1'; b.innerHTML = `${icon('open')}${ZIPX.tx('Mở file .zip', 'Open .zip')}`; b.onclick = e => { e.stopPropagation(); UI.closeModal(); pickFile('.zip,application/zip', (d, n) => ZIPX.open(d, n), true); }; m.querySelector('[data-f="open"]')?.after(b); const im = document.createElement('button'); im.dataset.zipm = '2'; im.innerHTML = `${icon('image')}${ZIPX.tx('Nhập ảnh → bản vẽ (PNG, JPG…)', 'Image → drawing (PNG, JPG…)')}`; im.onclick = e => { e.stopPropagation(); UI.closeModal(); const inp = $('#fileIn'); inp.accept = 'image/*,.heic,.heif,.tif,.tiff'; inp.value = ''; inp.onchange = () => { const f = inp.files[0]; if (f) ZIPX.image(f, f.name); }; inp.click(); }; m.querySelector('[data-f="idxf"]')?.before(im); } return r; };
}
ICONS.image ||= '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>';
{ const mount = () => { const sv = document.querySelector('body > div > svg'); if (sv && !document.getElementById('i-image')) sv.insertAdjacentHTML('beforeend', `<symbol id="i-image" viewBox="0 0 24 24">${ICONS.image}</symbol>`); }; mount(); addEventListener('DOMContentLoaded', mount); addEventListener('load', mount); }
