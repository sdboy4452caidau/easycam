// EasyCAM — lazy pages: EDM, grinding, nesting, calculators, guide and Fusion load after the first paint (app.lazy.min.js).
'use strict';
function whenLazy(ready, fn) { if (ready()) { fn(); return; } addEventListener('easycam:lazy', () => { try { fn(); } catch (e) { console.warn(e); } }, { once: true }); }
{
  const LAZYWS = ['calc', 'edm', 'fusion', 'grind', 'guide', 'nest'];
  const s0 = UI.setWs.bind(UI);
  UI.setWs = function (k, ...a) {
    if (LAZYWS.includes(k) && window.LAZY && !window.LAZY.done) { const pg = $('#page'); if (pg) pg.innerHTML = `<div class="pg"><p class="mut" style="padding:24px;text-align:center">${LANG === 'en' ? 'Loading…' : 'Đang tải…'}</p></div>`;
      return window.LAZY.load().then(() => s0(k, ...a)); }
    return s0(k, ...a); };
}
