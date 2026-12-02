// EasyCAM — Settings tab (Cài đặt): app preferences kept in this browser
'use strict';
const CFG = Object.assign({ dlay: 'mirror', pinch: true, stopColl: true, camView: 'auto', cube: 'M', mill: 'dmv200', lathe: 'st30l', pdfScale: 1, featCol: true, grid: true, multi: false, simSpeed: 30, nestSF: 3, decimals: 'auto' }, (() => { try { return JSON.parse(localStorage.getItem('easycam.cfg') || '{}'); } catch (e) { return {}; } })());
const Prefs = {
  save() { try { localStorage.setItem('easycam.cfg', JSON.stringify(CFG)); localStorage.setItem('easycam.pdfScale', CFG.pdfScale); } catch (e) { } },
  applyViewport() {
    const m = document.querySelector('meta[name=viewport]'); if (!m) return;
    m.setAttribute('content', CFG.pinch ? 'width=device-width, initial-scale=1, viewport-fit=cover' : 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
  },
  apply() {
    this.applyViewport();
    if (MACHINES[CFG.mill]?.kind === 'mill') MDEF.mill = CFG.mill; if (MACHINES[CFG.lathe]?.kind === 'turn') MDEF.turn = CFG.lathe;
    try { if (CFG.camView !== 'auto' && localStorage.getItem('easycam.cam2d') == null) localStorage.setItem('easycam.cam2d', CFG.camView === '2d' ? '1' : ''); } catch (e) { }
    if (typeof CAD !== 'undefined') CAD.showGrid = CFG.grid; if (typeof M3 !== 'undefined' && M3.gGrid) M3.gGrid.visible = CFG.grid;
    if (typeof UI !== 'undefined') UI.multi = CFG.multi;
    if (typeof CAMV !== 'undefined') CAMV._speed = CFG.simSpeed;
    if (typeof Nest !== 'undefined') Nest.s.sf = CFG.nestSF;
  },
  render(el) {
    const tg = (k, on, a, b) => `<div class="seg" style="max-width:280px"><button class="${on ? 'on' : ''}" data-cf="${k}" data-v="1">${a}</button><button class="${on ? '' : 'on'}" data-cf="${k}" data-v="0">${b}</button></div>`;
    const sel = (k, opts) => `<select data-cs="${k}">${Object.entries(opts).map(([v, n]) => `<option value="${v}" ${String(CFG[k]) === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    const mills = Object.fromEntries(Object.entries(MACHINES).filter(([, m]) => m.kind === 'mill').map(([k, m]) => [k, m.n])), lathes = Object.fromEntries(Object.entries(MACHINES).filter(([, m]) => m.kind === 'turn').map(([k, m]) => [k, m.n]));
    el.innerHTML = `<div class="pg"><header class="pghead"><div><h2>Cài đặt</h2><p class="mut">Tuỳ chọn của app — lưu trong trình duyệt này</p></div></header>
    <div class="pgrid">
      <section class="pcard" style="grid-column:1/-1"><h3>${icon('theme')}Giao diện mẫu</h3><div class="skins">${Object.entries(SKINS).map(([k, v]) => `<button class="skin ${(Theme.s.skin || 'pendant') === k ? 'on' : ''}" data-skin="${k}">${Theme.preview(k)}<b>${v.n}</b><small>${v.d}</small></button>`).join('')}</div>
        <div class="row gap wrap"><div class="seg" style="max-width:300px">${[['dark', 'Tối'], ['light', 'Sáng'], ['auto', 'Theo máy']].map(([k, n]) => `<button class="${Theme.s.mode === k ? 'on' : ''}" data-tm="${k}">${n}</button>`).join('')}</div><button class="btn ghost sm" id="cfTheme2">${icon('theme')}Chỉnh màu nhấn…</button></div></section>
      <section class="pcard"><h3>${icon('unit')}Đơn vị & ngôn ngữ</h3>
        <label>Đơn vị</label>${tg('units', P.units === 'in', 'IN (inch)', 'MM')}
        <label style="margin-top:10px">Ngôn ngữ / Language</label>${tg('lang', LANG === 'vi', 'Tiếng Việt', 'English')}
        <label style="margin-top:10px">Số lẻ hiển thị<select data-cs="decimals"><option value="auto" ${CFG.decimals === 'auto' ? 'selected' : ''}>Tự động (mm 2–3 · inch 3–4)</option></select></label></section>
      <section class="pcard"><h3>${icon('fit')}Cảm ứng & hiển thị</h3>
        <label>Chụm 2 ngón để zoom cả trang</label>${tg('pinch', CFG.pinch, 'Bật', 'Tắt')}
        <p class="hint">Tắt nếu hay lỡ phóng to trang khi thao tác. Trong khung vẽ 2D/3D, chụm 2 ngón luôn zoom bản vẽ.</p>
        <label style="margin-top:6px">Chạm để chọn nhiều (Vẽ 2D)</label>${tg('multi', CFG.multi, 'Bật', 'Tắt')}
        <label style="margin-top:10px">Lưới bản vẽ</label>${tg('grid', CFG.grid, 'Hiện', 'Ẩn')}
        <label style="margin-top:10px">Khối lập phương góc nhìn 3D${sel('cube', { S: 'Nhỏ', M: 'Vừa', L: 'Lớn' })}</label>
        <label style="margin-top:6px">Màu nhận dạng đặc trưng trong CAM 2D</label>${tg('featCol', CFG.featCol, 'Hiện', 'Ẩn')}
        <button class="btn ghost sm" style="margin-top:12px" id="cfTheme">${icon('theme')}Màu sắc & giao diện…</button></section>
      <section class="pcard"><h3>${icon('machine')}CAM & máy</h3>
        <label>Máy phay mặc định${sel('mill', mills)}</label><label>Máy tiện mặc định${sel('lathe', lathes)}</label>
        <label>Khung CAM khi mở${sel('camView', { auto: 'Nhớ lần trước', '2d': '2D (chọn hình)', '3d': '3D' })}</label>
        <label>Dừng mô phỏng khi va chạm</label>${tg('stopColl', CFG.stopColl !== false, 'Bật', 'Tắt')}
        <label style="margin-top:8px">Tốc độ mô phỏng mặc định${sel('simSpeed', { 1: '1×', 5: '5×', 15: '15×', 30: '30×', 60: '60×', 120: '120×' })}</label></section>
      <section class="pcard"><h3>${icon('import')}Nhập tệp & xếp tấm</h3>
        <label>Tỉ lệ bản vẽ PDF 1 :<input type="number" step="any" min="0.01" data-cn="pdfScale" value="${CFG.pdfScale}"></label>
        <p class="hint">PDF vẽ tỉ lệ 1:2 thì nhập 2 — kích thước nhập vào sẽ nhân lên.</p>
        <label>Hệ số an toàn tabs xếp tấm<input type="number" step="0.5" min="1" data-cn="nestSF" value="${CFG.nestSF}"></label></section>
      <section class="pcard" id="postcard"><h3>${icon('post')}Post riêng từng máy</h3>${POSTCFG.html()}</section>
      <section class="pcard"><h3>${icon('history')}Phiên bản dự án</h3>${Versions.html()}</section>
      <section class="pcard"><h3>${icon('download')}Dùng không cần mạng</h3><p class="hint">Tải EasyCAM thành 1 file HTML, mở bằng trình duyệt trên máy tính/điện thoại khi không có mạng (vẽ 2D, CAM 2D, NC, tính toán, mài, xếp tấm chạy offline; 3D, đọc PDF và tạo PDF cần mạng). Trên điện thoại: mở file rồi “Thêm vào MH chính”.</p><button class="btn sm" id="cfOff">${icon('download')}Tải bản offline</button></section>
      <section class="pcard"><h3>${icon('trash')}Dữ liệu</h3>
        <p class="hint">Dự án tự lưu trong trình duyệt. Xoá dữ liệu sẽ đưa app về mặc định (không đụng tới dự án đã đồng bộ lên tài khoản).</p>
        <button class="btn ghost sm" id="cfReset">${icon('trash')}Đặt lại cài đặt</button> <button class="btn ghost sm" id="cfWipe" style="margin-top:6px">${icon('warn')}Xoá toàn bộ dữ liệu app…</button><div id="cfConfirm"></div></section>
    </div></div>`;
    const re = () => { this.save(); this.apply(); this.render(el); };
    el.querySelectorAll('[data-cf]').forEach(b => b.onclick = () => {
      const k = b.dataset.cf, v = b.dataset.v === '1';
      if (k === 'units') { P.units = v ? 'in' : 'mm'; try { localStorage.setItem('easycam.units', P.units); } catch (e) { } changed(); UI.syncTg(); return this.render(el); }
      if (k === 'lang') return UI.setLang(v ? 'vi' : 'en');
      CFG[k] = v; re(); if (k === 'pinch') toast(v ? 'Đã bật zoom 2 ngón cho cả trang' : 'Đã tắt zoom 2 ngón cho cả trang', 'info');
    });
    el.querySelectorAll('[data-cs]').forEach(s => s.onchange = () => { const k = s.dataset.cs; CFG[k] = k === 'simSpeed' ? +s.value : s.value; if (k === 'camView' && s.value !== 'auto') { try { localStorage.setItem('easycam.cam2d', s.value === '2d' ? '1' : ''); } catch (e) { } UI.cam2d = s.value === '2d'; } re(); });
    el.querySelectorAll('[data-cn]').forEach(i => i.onchange = () => { CFG[i.dataset.cn] = Math.max(+i.min || 0.01, +i.value || 1); re(); });
    $('#cfTheme', el).onclick = $('#cfTheme2', el).onclick = () => UI.themeDlg();
    el.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => { Theme.useSkin(b.dataset.skin); this.render(el); toast('Giao diện: ' + SKINS[b.dataset.skin].n, 'ok'); });
    el.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { Theme.s.mode = b.dataset.tm; Theme.apply(); Theme.save(); this.render(el); }); $('#cfOff', el).onclick = () => Offline.make(); Versions.bind(el, () => this.render(el)); POSTCFG.bind(el, () => this.render(el));
    $('#cfReset', el).onclick = () => { try { localStorage.removeItem('easycam.cfg'); } catch (e) { } Object.assign(CFG, { pinch: true, stopColl: true, camView: 'auto', cube: 'M', mill: 'dmv200', lathe: 'st30l', pdfScale: 1, featCol: true, grid: true, multi: false, simSpeed: 30, nestSF: 3 }); re(); toast('Đã đặt lại cài đặt', 'ok'); };
    $('#cfWipe', el).onclick = () => { $('#cfConfirm', el).innerHTML = `<div class="note err" style="margin-top:8px">${icon('warn')}<span>Xoá hết dự án, cài đặt, màu sắc trong trình duyệt này? <button class="btn sm" id="cfYes">Xoá hết</button> <button class="btn ghost sm" id="cfNo">Thôi</button></span></div>`; $('#cfNo', el).onclick = () => $('#cfConfirm', el).innerHTML = ''; $('#cfYes', el).onclick = () => { try { Object.keys(localStorage).filter(k => k.startsWith('easycam')).forEach(k => localStorage.removeItem(k)); } catch (e) { } location.reload(); }; };
  }
};
Prefs.applyViewport();
PAGES.prefs = { hint: 'Cài đặt app: đơn vị, ngôn ngữ, zoom 2 ngón, máy mặc định, nhập tệp', render: el => Prefs.render(el) };
