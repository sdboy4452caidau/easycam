// EasyCAM — automatic updates: checks version.json (on start, every 30 min, when the app comes back to the screen or online),
// refreshes the offline cache and reloads into the new version once nothing is in progress. The project is saved first.
'use strict';
const UPD = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  newer(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; },
  busy() { return $('#modal')?.classList.contains('on') || !!M3?.sketch || !!M3X?.dlg || !!M3Y?.sk2d || !!M3Y?.ef || !!M3Y?.hp || !!$('#m3cmd') || (typeof CAMV !== 'undefined' && CAMV.sim?.playing) || document.activeElement?.matches?.('input,textarea,select'); },
  async check(manual) {
    const T = this.tx; if (this._busyChk) return; this._busyChk = true;
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); this.remote = j;
      if (!this.newer(j.version, APP.version)) { if (manual) toast(T(`Bạn đang dùng bản mới nhất (${APP.version})`, `You're up to date (${APP.version})`), 'ok'); return; }
      if (CFG.autoUpd === false && !manual) return this.banner(j, false);
      let tried = null; try { tried = localStorage.getItem('easycam.updTried'); } catch (e) { }
      this.banner(j, tried !== j.version); // never loop: one automatic attempt per new version
    } catch (e) { if (manual) toast(T('Không kiểm tra được bản mới (mất mạng?)', 'Could not check for updates (offline?)'), 'err'); }
    finally { this._busyChk = false; }
  },
  async apply() {
    const T = this.tx; $('#updbar')?.remove(); toast(T('Đang cập nhật…', 'Updating…'), 'info', 3000);
    try { localStorage.setItem('easycam.project', JSON.stringify(P)); localStorage.setItem('easycam.updFrom', APP.version); localStorage.setItem('easycam.updTried', this.remote?.version || ''); } catch (e) { }
    try { if (window.ECX && P.pid) await ECX.saveCur(true); } catch (e) { }
    try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) { await reg.update().catch(() => null); reg.waiting?.postMessage('skip'); } } catch (e) { }
    try { const ks = await caches.keys(); await Promise.all(ks.filter(k => k.startsWith('easycam-')).map(k => caches.delete(k))); } catch (e) { }
    const u = new URL(location.href); u.searchParams.set('v', this.remote?.version || Date.now()); location.replace(u.toString());
  },
  banner(j, auto) {
    const T = this.tx; let el = $('#updbar'); if (!el) { el = document.createElement('div'); el.id = 'updbar'; el.className = 'updbar'; document.body.appendChild(el); }
    el.innerHTML = `${icon('download')}<span><b>${T('Có bản mới', 'Update available')} ${esc(j.version)}</b><small>${T('đang dùng', 'current')} ${APP.version}${auto ? ' · ' + T('tự cập nhật khi rảnh', 'updates when idle') : ''}</small></span><button class="btn sm" data-u="go">${T('Cập nhật', 'Update')}</button><button class="ib" data-u="x">${icon('close')}</button>`;
    el.onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; if (b.dataset.u === 'go') this.apply(); else { el.remove(); this.snooze = Date.now(); } };
    clearInterval(this._w); if (auto) { let idle = 0; this._w = setInterval(() => { if (!$('#updbar')) return clearInterval(this._w); if (this.busy() || (this.snooze && Date.now() - this.snooze < 30 * 60e3)) { idle = 0; return; } if (++idle >= 8) { clearInterval(this._w); this.apply(); } }, 1000); }
  },
  after() {
    let from = null; try { from = localStorage.getItem('easycam.updFrom'); localStorage.removeItem('easycam.updFrom'); } catch (e) { }
    if (from && from !== APP.version) setTimeout(() => toast(this.tx(`Đã cập nhật ${from} → ${APP.version} · xem “Có gì mới” ở Giới thiệu`, `Updated ${from} → ${APP.version} · see “What's new” in About`), 'ok', 6000), 800);
    if (/[?&]v=/.test(location.search)) { try { const u = new URL(location.href); u.searchParams.delete('v'); history.replaceState(null, '', u.toString()); } catch (e) { } }
  }
};
{
  const go = () => { if (navigator.onLine !== false) UPD.check(); };
  addEventListener('load', () => { try { UPD.after(); } catch (e) { } setTimeout(go, 5000); });
  setInterval(go, 30 * 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (!UPD._last || Date.now() - UPD._last > 5 * 60e3)) { UPD._last = Date.now(); go(); } });
  addEventListener('online', go);
  // Settings: auto-update switch + manual check
  const pr0 = Prefs.render.bind(Prefs); Prefs.render = function (el) { pr0(el); try { const T = UPD.tx, host = el.querySelector('.pg') || el; host.insertAdjacentHTML('beforeend', `<section class="pcard"><h3>${icon('download')}${T('Cập nhật', 'Updates')}</h3><div class="form2"><label>${T('Tự cập nhật bản mới', 'Update automatically')}<select id="updAuto"><option value="1" ${CFG.autoUpd !== false ? 'selected' : ''}>${T('Bật (khuyên dùng)', 'On (recommended)')}</option><option value="0" ${CFG.autoUpd === false ? 'selected' : ''}>${T('Chỉ báo, tôi tự bấm', 'Notify only')}</option></select></label></div><p class="hint">${T(`Đang dùng ${APP.version} (${APP.build}). App kiểm tra khi mở, mỗi 30 phút và khi quay lại màn hình; tự lưu dự án rồi tải bản mới lúc bạn không thao tác.`, `Running ${APP.version}. Checks on start, every 30 min and when you come back; saves your project and reloads while idle.`)}</p><button class="btn ghost sm" id="updNow">${icon('download')}${T('Kiểm tra bản mới', 'Check for updates')}</button></section>`);
    $('#updAuto', el).onchange = e => { CFG.autoUpd = e.target.value === '1'; Prefs.save(); }; $('#updNow', el).onclick = () => UPD.check(true); } catch (e) { console.warn(e); } };
  const st = document.createElement('style'); st.textContent = '.updbar{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top) + 8px);z-index:80;display:flex;align-items:center;gap:10px;background:var(--panel);border:1px solid var(--acc);border-radius:14px;padding:8px 8px 8px 12px;box-shadow:var(--shadow);max-width:calc(100% - 16px)}.updbar span{display:flex;flex-direction:column;line-height:1.2}.updbar small{color:var(--mut);font-size:11px}'; document.head.appendChild(st);
}
