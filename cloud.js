// EasyCAM — cloud sync of projects to the viewer's private store (works across phone & computer), chunked to the 256 KB document limit
'use strict';
const Cloud = {
  db: null, uid: null, ready: false, auto: false, busy: false, last: null,
  async init() {
    try {
      const c = window.claude; if (!c?.use) return;
      const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
      this.db = db; this.uid = user ? await user.id() : null; this.ready = !!(db && this.uid);
      try { this.auto = localStorage.getItem('easycam.autosync') === '1'; } catch (e) { }
      if (this.ready) Bus.on('change', () => { if (!this.auto) return; clearTimeout(this._t); this._t = setTimeout(() => this.save(true), 15000); });
    } catch (e) { this.ready = false; }
  },
  col() { return this.db.collection('data/users/' + this.uid); },
  async save(silent) {
    if (!this.ready || this.busy) return; this.busy = true;
    try {
      P.cloudId ||= uid('p').replace(/[^\w-]/g, ''); const json = JSON.stringify(P), CH = 200000, n = Math.ceil(json.length / CH), id = P.cloudId;
      for (let i = 0; i < n; i++) await this.col().doc(`${id}_c${i}`).set({ kind: 'chunk', p: id, i, s: json.slice(i * CH, (i + 1) * CH) });
      await this.col().doc(id).set({ kind: 'meta', name: P.name || 'Dự án', chunks: n, size: json.length, updated: new Date().toISOString() });
      this.last = new Date(); if (!silent) toast(`Đã lưu “${P.name}” lên tài khoản (${fmt(json.length / 1024, 0)} KB)`, 'ok');
    } catch (e) { toast('Không lưu được: ' + (e.code === 'quota_exceeded' ? 'hết dung lượng — xóa bớt dự án cũ' : e.message || e.code), 'err', 4500); }
    this.busy = false;
  },
  async list() { const q = await this.col().where('kind', '==', 'meta').get(); return q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.updated || '').localeCompare(a.updated || '')); },
  async load(id) {
    const m = await this.col().doc(id).get(); if (!m.exists) throw new Error('Không tìm thấy dự án'); const meta = m.data(); let json = '';
    for (let i = 0; i < meta.chunks; i++) { const c = await this.col().doc(`${id}_c${i}`).get(); if (!c.exists) throw new Error('Thiếu phần ' + (i + 1)); json += c.data().s; }
    const p = JSON.parse(json); p.cloudId = id; return p;
  },
  async remove(id) { const m = await this.col().doc(id).get(); const n = m.exists ? m.data().chunks : 0; for (let i = 0; i < n; i++) await this.col().doc(`${id}_c${i}`).delete(); await this.col().doc(id).delete(); }
};
Cloud.dlg = async function () {
  if (!Cloud.ready) { this.modal(`<h3>${icon('cloud')} Đồng bộ</h3><p>Đồng bộ cần mở EasyCAM khi đã đăng nhập Claude (trang được chia sẻ ở mức Contributor trở lên). Trong lúc này dự án vẫn tự lưu trong trình duyệt này; dùng <b>Tệp › Lưu dự án</b> để chuyển sang máy khác.</p><div class="acts"><button class="btn" onclick="UI.closeModal()">Đóng</button></div>`); return; }
  const d = this.modal(`<h3>${icon('cloud')} Đồng bộ dự án</h3><p class="mut" style="margin:0 0 10px;font-size:13px">Lưu vào kho riêng của bạn — chỉ bạn xem được, mở lại trên điện thoại hoặc máy tính.</p>
    <div class="row gap wrap"><button class="btn" id="cSave">${icon('save')}Lưu “${esc(P.name)}”</button><label style="flex-direction:row;align-items:center;gap:8px;color:var(--ink)"><input type="checkbox" id="cAuto" ${Cloud.auto ? 'checked' : ''} style="width:20px;height:20px">Tự đồng bộ khi sửa</label></div>
    <h4>Dự án đã lưu</h4><div id="cList" class="list"><p class="empty">Đang tải…</p></div><div class="acts"><button class="btn ghost" onclick="UI.closeModal()">Đóng</button></div>`);
  const draw = async () => { const el = $('#cList'); if (!el) return; const timer = setTimeout(() => { if (el.textContent.includes('Đang tải')) el.innerHTML = '<p class="empty">Chưa kết nối được kho — thử lại sau.</p>'; }, 10000);
    try { const L = await Cloud.list(); clearTimeout(timer); el.innerHTML = L.length ? L.map(p => `<div class="li"><span class="nm">${esc(p.name)}<small>${esc((p.updated || '').replace('T', ' ').slice(0, 16))} · ${fmt((p.size || 0) / 1024, 0)} KB${p.id === P.cloudId ? ' · đang mở' : ''}</small></span><button class="btn sm ghost" data-open="${esc(p.id)}">Mở</button><button class="ib" data-del="${esc(p.id)}">${icon('trash')}</button></div>`).join('') : '<p class="empty">Chưa có dự án nào trên tài khoản.</p>';
      el.querySelectorAll('[data-open]').forEach(b => b.onclick = async () => { try { const p = await Cloud.load(b.dataset.open); this.closeModal(); this.load(p); toast('Đã mở ' + p.name, 'ok'); } catch (e) { toast(e.message, 'err'); } });
      el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await Cloud.remove(b.dataset.del); draw(); });
    } catch (e) { clearTimeout(timer); el.innerHTML = `<p class="empty">Lỗi: ${esc(e.message || e.code)}</p>`; } };
  $('#cSave').onclick = async () => { await Cloud.save(); draw(); };
  $('#cAuto').onchange = e => { Cloud.auto = e.target.checked; try { localStorage.setItem('easycam.autosync', Cloud.auto ? '1' : '0'); } catch (er) { } };
  draw();
};
setTimeout(() => Cloud.init(), 0);
