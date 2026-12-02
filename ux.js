// EasyCAM — shared UX helpers: drag to reorder (handle = immediate, long-press anywhere on the row = 350 ms hold)
'use strict';
const DragSort = {
  attach(box, sel, onMove) {
    const rows = () => [...box.querySelectorAll(sel)];
    let st = null, timer = null;
    const start = (row, y) => { const R = rows(); st = { row, from: R.indexOf(row), y0: y, rects: R.map(r => r.getBoundingClientRect()), to: R.indexOf(row) }; row.classList.add('dragging'); box.classList.add('sorting'); navigator.vibrate?.(15); };
    const move = y => { if (!st) return; const dy = y - st.y0; st.row.style.transform = `translateY(${dy}px)`; const R = rows(), mid = st.rects[st.from].top + st.rects[st.from].height / 2 + dy; let to = 0; st.rects.forEach((r, i) => { if (mid > r.top + r.height / 2) to = i; }); if (mid < st.rects[0].top + st.rects[0].height / 2) to = 0; st.to = to;
      R.forEach((r, i) => { if (r === st.row) return; const h = st.rects[st.from].height + 6; r.style.transform = st.from < to && i > st.from && i <= to ? `translateY(${-h}px)` : st.from > to && i < st.from && i >= to ? `translateY(${h}px)` : ''; }); };
    const end = () => { clearTimeout(timer); timer = null; if (!st) return; const { from, to } = st; rows().forEach(r => r.style.transform = ''); st.row.classList.remove('dragging'); box.classList.remove('sorting'); st = null; const block = ev => { ev.stopPropagation(); ev.preventDefault(); }; box.addEventListener('click', block, true); setTimeout(() => box.removeEventListener('click', block, true), 350); if (from !== to) onMove(from, to); };
    box.addEventListener('pointerdown', e => { const row = rows().find(r => r.contains(e.target)); if (!row || e.target.closest('input,textarea')) return; const y = e.clientY;
      if (e.target.closest('.dsh')) { e.preventDefault(); row.setPointerCapture?.(e.pointerId); start(row, y); return; }
      const x0 = e.clientX; timer = setTimeout(() => { start(row, y); }, 350); const cancel = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y) > 8 && !st) { clearTimeout(timer); timer = null; } }; box.addEventListener('pointermove', cancel, { once: false }); setTimeout(() => box.removeEventListener('pointermove', cancel), 400); });
    box.addEventListener('pointermove', e => { if (st) { e.preventDefault(); move(e.clientY); } });
    box.addEventListener('touchmove', e => { if (st) { e.preventDefault(); move(e.touches[0].clientY); } }, { passive: false });
    ['pointerup', 'pointercancel', 'touchend'].forEach(ev => box.addEventListener(ev, () => end()));
    box.addEventListener('contextmenu', e => { if (st || timer) e.preventDefault(); });
  },
};
// auto-attach drag-to-reorder to lists that appear anywhere (CAM operations, nesting parts, EDM profiles…)
DragSort.rules = [];
DragSort.when = function (listTest, row, fn) { this.rules.push({ listTest, row, fn }); this.scan(document); };
DragSort.scan = function (root) { if (!root.querySelectorAll) return; for (const r of this.rules) root.querySelectorAll('.list, .ncb, .aplist').forEach(l => { if (l.dataset.ds || !r.listTest(l)) return; l.dataset.ds = '1'; this.attach(l, r.row, (a, b) => r.fn(l, a, b)); }); };
new MutationObserver(ms => { if (!DragSort.rules.length) return; for (const m of ms) m.addedNodes.forEach(n => { if (n.nodeType === 1) DragSort.scan(n.parentElement || n); }); }).observe(document.documentElement, { childList: true, subtree: true });
// CAM operations list
DragSort.when(l => l.classList.contains('list') && !!l.querySelector(':scope > .li [data-opn]'), ':scope > .li', (l, a, b) => editSec(LANG === 'en' ? 'Reorder' : 'Đổi thứ tự', ['setups'], () => { const s = CAMX.setup(); const [o] = s.ops.splice(a, 1); s.ops.splice(b, 0, o); }));
// nesting parts
DragSort.when(l => l.classList.contains('ncb') && !!l.closest('[data-nc="parts"]'), '.npart', (l, a, b) => { const [p] = Nest.parts.splice(a, 1); Nest.parts.splice(b, 0, p); Nest.result = null; Nest.persist(); UI.setWs('nest'); });
// EDM profiles (cut order)
DragSort.when(l => l.classList.contains('list') && !!l.querySelector('[data-kind]'), '.li', (l, a, b) => { const ids = [...l.querySelectorAll('[data-kind]')].map(s => +s.dataset.kind); const [x] = ids.splice(a, 1); ids.splice(b, 0, x); EDM.s.ord = ids; EDM.save(); UI.setWs('edm'); });
