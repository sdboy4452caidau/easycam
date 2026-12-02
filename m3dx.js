// EasyCAM — 3D like Fusion 360 / SolidWorks: timeline + rollback marker, feature dialogs with live preview and a drag arrow,
// Press-Pull on a face, selection toolbar, marking menu (right-click / long-press), command search (S / Ctrl+K),
// mouse styles (EasyCAM / Fusion / SolidWorks), zoom to cursor, double-click to edit, ViewCube edges & corners, 3D shortcuts.
'use strict';
const M3X = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  dlg: null, last: null,
  IC: { extrude: 'extrude', cut: 'cutx', revolve: 'revolve', mesh: 'stl', hole: 'hole3', shell: 'shell3', pattern: 'pat3', mirror3: 'mir3', sweep: 'sweep3', loft: 'loft3', turnpart: 't_rough', rot4part: 'revolve' },
  on() { return UI.ws === 'm3d' && !M3.sketch; },
  norm: s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(),
  rollIdx() { const i = P.rollTo ? P.feats.findIndex(f => f.id === P.rollTo) : -1; return i < 0 ? P.feats.length - 1 : i; },
  setRoll(i) { i = clamp(i, 0, P.feats.length - 1); P.rollTo = i >= P.feats.length - 1 ? null : P.feats[i].id; M3.rebuild(true); UI.rightCards(); },
  run(n, fn) { this.last = { n, fn }; try { fn(); } catch (e) { console.warn(e); toast(String(e.message || e), 'err'); } },

  // ---------- timeline (Fusion style, bottom of the 3D view) ----------
  tl() {
    let el = $('#m3tl'); const show = this.on() && CFG.m3tl !== false && P.feats.length > 0;
    if (!el) { if (!show) return; el = document.createElement('div'); el.id = 'm3tl'; el.className = 'm3tl'; $('#view').appendChild(el); this.bindTl(el); }
    el.style.display = show ? '' : 'none'; if (!show) return;
    const T = this.tx, ri = this.rollIdx();
    const chips = P.feats.map((f, i) => `<button class="tlc${f.on ? '' : ' off'}${i > ri ? ' aft' : ''}${f.id === M3.selFeat ? ' on' : ''}" data-i="${i}" title="${esc(f.name)}">${icon(this.IC[f.type] || 'extrude')}</button>${i === ri ? '<i class="tlm" title="' + T('Kéo để lùi lịch sử', 'Drag to roll back') + '"></i>' : ''}`).join('');
    const sf = P.feats.find(f => f.id === M3.selFeat);
    el.innerHTML = `<div class="tlb"><button class="ib" data-tl="first" title="${T('Về đầu', 'To start')}">${icon('tlstart')}</button><button class="ib" data-tl="prev" title="${T('Lùi 1 bước', 'Step back')}">${icon('prev')}</button><button class="ib" data-tl="next" title="${T('Tới 1 bước', 'Step forward')}">${icon('next')}</button><button class="ib" data-tl="last" title="${T('Tới cuối', 'To end')}">${icon('tlend')}</button></div><div class="tlr scroll">${chips}</div><div class="tln">${sf ? esc(sf.name) : `${ri + 1}/${P.feats.length}`}</div>`;
    this.place();
    const on = el.querySelector('.tlc.on') || el.querySelector('.tlm'); if (on) { const r = el.querySelector('.tlr'); const x = on.offsetLeft - r.clientWidth / 2; if (x > r.scrollLeft + r.clientWidth / 2 - 40 || x < r.scrollLeft - r.clientWidth / 2 + 40) r.scrollLeft = Math.max(0, x); }
  },
  // keep the timeline above the command box, and the selection toolbar above the timeline
  place() {
    const v = $('#view'), tl = $('#m3tl'), cb = $('#cmdbox'); if (!v || !tl) return; const vr = v.getBoundingClientRect();
    let b = 8; if (cb && cb.offsetHeight && getComputedStyle(cb).display !== 'none' && cb.innerHTML.trim()) b = Math.max(b, vr.bottom - cb.getBoundingClientRect().top + 6);
    tl.style.bottom = b + 'px'; const cx = $('#m3ctx'); if (cx) cx.style.bottom = (b + (tl.style.display === 'none' ? 0 : tl.offsetHeight + 8)) + 'px';
  },
  bindTl(el) {
    let lp = null, tap = { t: 0, i: -1 }, drag = null;
    el.addEventListener('click', e => { const b = e.target.closest('[data-tl]'); if (!b) return; const ri = this.rollIdx(), k = b.dataset.tl; this.setRoll(k === 'first' ? 0 : k === 'prev' ? ri - 1 : k === 'next' ? ri + 1 : P.feats.length - 1); });
    el.addEventListener('pointerdown', e => {
      const m = e.target.closest('.tlm'); if (m) { e.preventDefault(); drag = { id: e.pointerId }; m.setPointerCapture?.(e.pointerId); return; }
      const c = e.target.closest('.tlc'); if (!c) return; const i = +c.dataset.i; clearTimeout(lp); lp = setTimeout(() => { lp = 'done'; this.chipMenu(i, c); }, 520);
      c._p = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointermove', e => {
      if (drag) { const cs = [...el.querySelectorAll('.tlc')]; let best = 0, bd = 1e9; cs.forEach((c, i) => { const r = c.getBoundingClientRect(), d = Math.abs(r.right - e.clientX); if (d < bd) { bd = d; best = i; } }); if (best !== this.rollIdx()) this.setRoll(best); return; }
      const c = e.target.closest('.tlc'); if (c && c._p && Math.hypot(e.clientX - c._p.x, e.clientY - c._p.y) > 8 && lp !== 'done') clearTimeout(lp);
    });
    el.addEventListener('pointerup', e => {
      if (drag) { drag = null; return; }
      const c = e.target.closest('.tlc'); if (lp === 'done') { lp = null; return; } clearTimeout(lp); lp = null; if (!c) return;
      const i = +c.dataset.i, f = P.feats[i]; if (!f) return; const now = performance.now();
      if (tap.i === i && now - tap.t < 340) { tap = { t: 0, i: -1 }; this.edit(f.id); return; }
      tap = { t: now, i }; M3.selFeat = f.id; UI.rightCards();
    });
    el.addEventListener('contextmenu', e => { const c = e.target.closest('.tlc'); e.preventDefault(); if (c) this.chipMenu(+c.dataset.i, c); });
  },
  chipMenu(i, anchor) {
    const f = P.feats[i]; if (!f) return; const T = this.tx; M3.selFeat = f.id;
    const items = [['edit', T('Sửa thông số', 'Edit feature'), () => this.edit(f.id)],
      ...(['extrude', 'cut', 'revolve'].includes(f.type) && typeof CAD3 !== 'undefined' ? [['sketch', T('Sửa phác thảo', 'Edit sketch'), () => { M3.selFeat = f.id; CAD3.editSketch(); }]] : []),
      [f.on ? 'eyeoff' : 'eye', f.on ? T('Tắt (suppress)', 'Suppress') : T('Bật lại', 'Unsuppress'), () => editSec(T('Bật/tắt khối', 'Suppress'), ['feats'], () => { const g = P.feats.find(x => x.id === f.id); if (g) g.on = !g.on; })],
      ['history', T('Lùi lịch sử về đây', 'Roll back to here'), () => this.setRoll(i)],
      ['edit', T('Đổi tên', 'Rename'), () => UI.ask(T('Đổi tên', 'Rename'), [{ k: 'n', l: T('Tên', 'Name'), v: f.name, t: 'text' }], v => { const n = String(v.n || '').trim(); if (n) editSec(T('Đổi tên', 'Rename'), ['feats'], () => { const g = P.feats.find(x => x.id === f.id); if (g) g.name = n; }); })],
      ['trash', T('Xóa', 'Delete'), () => { editSec(T('Xóa khối', 'Delete feature'), ['feats'], () => { P.feats = P.feats.filter(x => x.id !== f.id); }); if (P.rollTo === f.id) P.rollTo = null; M3.selFeat = null; }]];
    this.pop(items, anchor.getBoundingClientRect(), f.name); UI.rightCards();
  },
  // small list popup (timeline chip menu)
  pop(items, r, title) {
    this.unpop(); const d = document.createElement('div'); d.className = 'm3pop'; d.id = 'm3pop';
    d.innerHTML = (title ? `<b>${esc(title)}</b>` : '') + items.map(([ic, n], k) => `<button data-k="${k}">${icon(ic)}<span>${n}</span></button>`).join('');
    document.body.appendChild(d); const w = d.offsetWidth, h = d.offsetHeight;
    d.style.left = clamp(r.left + r.width / 2 - w / 2, 6, innerWidth - w - 6) + 'px'; d.style.top = clamp(r.top - h - 8, 6, innerHeight - h - 6) + 'px';
    d.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; this.unpop(); const it = items[+b.dataset.k]; this.run(it[1], it[2]); };
    setTimeout(() => { this._off = e => { if (!d.contains(e.target)) this.unpop(); }; addEventListener('pointerdown', this._off, true); }, 0);
  },
  unpop() { $('#m3pop')?.remove(); if (this._off) { removeEventListener('pointerdown', this._off, true); this._off = null; } },

  // ---------- feature dialog with live preview ----------
  edit(id) {
    const f = P.feats.find(x => x.id === id); if (!f) return; M3.selFeat = id;
    if (['extrude', 'cut', 'revolve'].includes(f.type) && CFG.m3dlg !== false) return this.open(id, { before: JSON.stringify(P.feats) });
    UI.rightCards(); const c = $('#right [data-c="feat"]'); if (c) { c.classList.remove('closed'); UI.closed.delete('m3d:feat'); } if (innerWidth <= 900) $('#right').classList.add('open');
  },
  open(id, o) {
    this.close(false); const f = P.feats.find(x => x.id === id); if (!f) return;
    this.dlg = { id, before: o.before, isNew: !!o.isNew, pp: !!o.pp || !!f.pp, raf: 0 }; M3.selFeat = id;
    let el = $('#m3dlg'); if (!el) { el = document.createElement('div'); el.id = 'm3dlg'; el.className = 'm3dlg'; $('#view').appendChild(el); }
    this.dlgHTML(); this.arrow(); UI.rightCards();
  },
  feat() { return this.dlg && P.feats.find(x => x.id === this.dlg.id); },
  dlgHTML() {
    const el = $('#m3dlg'), f = this.feat(), D = this.dlg, T = this.tx; if (!el || !f) return this.close(false);
    const seg = (k, opts, cur) => `<div class="seg">${opts.map(([v, n]) => `<button data-sg="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const title = D.pp ? T('Nhấn-Kéo', 'Press Pull') : { extrude: T('Đùn', 'Extrude'), cut: T('Cắt', 'Cut'), revolve: T('Xoay', 'Revolve') }[f.type];
    let body = '';
    if (f.type === 'revolve') body = `<label>${T('Góc (°)', 'Angle (°)')}</label><div class="num"><button data-st="-15">−</button><input type="number" id="m3v" step="any" value="${f.angle}"><button data-st="15">+</button></div><input type="range" id="m3r" min="1" max="360" step="1" value="${f.angle}">`;
    else {
      const sv = D.pp ? (f.type === 'cut' ? -f.dist : f.dist) : f.dist, mx = Math.max(50, Math.ceil(Math.abs(sv) * 2 / 10) * 10);
      body = (D.pp ? '' : `<label>${T('Thao tác', 'Operation')}</label>${seg('type', [['extrude', T('Nối thêm', 'Join')], ['cut', T('Cắt bỏ', 'Cut')]], f.type)}`) +
        `<label>${D.pp ? T('Khoảng cách (+ đắp / − khoét)', 'Distance (+ add / − cut)') : T('Khoảng cách (mm)', 'Distance (mm)')}</label><div class="num"><button data-st="-1">−</button><input type="number" id="m3v" step="any" value="${fmt(sv, 3)}"><button data-st="1">+</button></div><input type="range" id="m3r" min="${D.pp ? -mx : 0.5}" max="${mx}" step="0.5" value="${sv}">` +
        (D.pp ? '' : `<label>${T('Hướng', 'Direction')}</label>${seg('dir', [['1', T('Một phía', 'One side')], ['0', T('Đối xứng', 'Symmetric')], ['-1', T('Đảo chiều', 'Flip')]], f.dir)}`) +
        `<details class="adv"><summary>${T('Nâng cao', 'More')}</summary><div class="form2"><label>${T('Bo cạnh R', 'Fillet R')}<input type="number" step="any" data-fx="fillet" value="${f.fillet || 0}"></label><label>${T('Vát C', 'Chamfer C')}<input type="number" step="any" data-fx="chamfer" value="${f.chamfer || 0}"></label><label>${T('Góc thoát (°)', 'Draft (°)')}<input type="number" step="any" data-fx="draft" value="${f.draft || 0}"></label></div></details>`;
    }
    el.innerHTML = `<header>${icon(D.pp ? 'ppull' : this.IC[f.type])}<b>${title}</b><span class="mut">${esc(f.name)}</span></header>${body}<p class="hint">${M3.ok ? T('Kéo mũi tên trong hình hoặc thanh trượt — xem trước ngay', 'Drag the arrow or the slider — live preview') : ''}</p><div class="row gap"><button class="btn ghost sm" data-dx="no">${icon('close')}${T('Hủy', 'Cancel')}</button><button class="btn sm" data-dx="ok">${icon('check')}OK</button></div>`;
    const v = $('#m3v', el), r = $('#m3r', el);
    const setVal = (x, from) => { x = +x; if (!isFinite(x)) return; if (from !== 'v') v.value = fmt(x, 3); if (from !== 'r' && r) { if (Math.abs(x) > +r.max) { r.max = Math.ceil(Math.abs(x) * 1.5 / 10) * 10; if (D.pp) r.min = -r.max; } r.value = x; } this.setMain(x); };
    v.oninput = () => setVal(v.value, 'v'); if (r) r.oninput = () => setVal(r.value, 'r');
    v.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); this.close(true); } if (e.key === 'Escape') { e.preventDefault(); this.close(false); } };
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => setVal((+v.value || 0) + +b.dataset.st));
    el.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { const g = this.feat(); if (!g) return; const k = b.dataset.sg; if (k === 'type') { g.type = b.dataset.v; if (g.type === 'cut' && g.dir === 1) g.dir = -1; if (g.type === 'extrude' && g.dir === -1) g.dir = 1; } else g[k] = +b.dataset.v; this.live(); this.dlgHTML(); });
    el.querySelectorAll('[data-fx]').forEach(i => i.oninput = () => { const g = this.feat(); if (!g) return; g[i.dataset.fx] = Math.max(0, +i.value || 0); this.live(); });
    el.querySelectorAll('[data-dx]').forEach(b => b.onclick = () => this.close(b.dataset.dx === 'ok'));
  },
  setMain(x) {
    const f = this.feat(), D = this.dlg; if (!f) return;
    if (f.type === 'revolve') f.angle = clamp(x, 1, 360);
    else if (D.pp) { if (x < 0) { f.type = 'cut'; f.dir = -1; } else { f.type = 'extrude'; f.dir = 1; } f.dist = Math.max(0.05, Math.abs(x)); }
    else f.dist = Math.max(0.05, Math.abs(x));
    this.live();
  },
  live() { const D = this.dlg; if (!D) return; cancelAnimationFrame(D.raf); D.raf = requestAnimationFrame(() => { if (!this.dlg) return; try { M3.rebuild(true); } catch (e) { console.warn(e); } this.arrow(); this.tl(); }); },
  close(ok) {
    const D = this.dlg; if (!D) { $('#m3dlg')?.remove(); return; } cancelAnimationFrame(D.raf); this.dlg = null; $('#m3dlg')?.remove(); this.arrow(true);
    const after = JSON.stringify(P.feats);
    if (ok) { const f = P.feats.find(x => x.id === D.id); if (after !== D.before) { History.push(new SectionCommand(f ? f.name : this.tx('Sửa khối', 'Edit feature'), ['feats'], { feats: D.before }, { feats: after })); } this.last = D.pp ? { n: this.tx('Nhấn-Kéo', 'Press Pull'), fn: () => this.pressPull() } : this.last; }
    else { P.feats = JSON.parse(D.before); if (D.isNew) M3.selFeat = null; try { M3.rebuild(true); } catch (e) { } changed({ label: '3D' }); }
    UI.rightCards();
  },
  // 3D drag arrow (distance manipulator)
  arrow(clear) {
    if (!M3.ok) return; const T = THREE; if (!this.gMan) { this.gMan = new T.Group(); M3.scene.add(this.gMan); } this.gMan.clear(); this.man = null; M3.dirty = true;
    const f = !clear && this.feat(); if (!f || f.type === 'revolve' || !f.sketch?.loops?.length) return;
    const B = M3.basis(f.sketch), L = f.sketch.loops.find(l => !l.circle) || f.sketch.loops[0], c = L.circle ? L.circle.c : L.pts.reduce((a, p) => ({ x: a.x + p.x / L.pts.length, y: a.y + p.y / L.pts.length }), { x: 0, y: 0 });
    const base = B.o.clone().add(B.u.clone().multiplyScalar(c.x)).add(B.v.clone().multiplyScalar(c.y)), sgn = f.dir === -1 ? -1 : 1, len = f.dir === 0 ? f.dist / 2 : f.dist;
    const dir = B.n.clone().multiplyScalar(sgn), tip = base.clone().add(dir.clone().multiplyScalar(len)), col = new T.Color(Theme.css('--acc2') || '#ffb020');
    const sh = new T.Mesh(new T.CylinderGeometry(.5, .5, Math.max(len, .1), 10), new T.MeshBasicMaterial({ color: col, depthTest: false, transparent: true }));
    sh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); sh.position.copy(base.clone().add(dir.clone().multiplyScalar(len / 2))); sh.renderOrder = 999;
    const hs = Math.max(2.5, M3.pxWorld(M3.cam.position.distanceTo(tip)) * 16), hd = new T.Mesh(new T.ConeGeometry(hs * .55, hs * 1.4, 18), new T.MeshBasicMaterial({ color: col, depthTest: false, transparent: true }));
    hd.quaternion.copy(sh.quaternion); hd.position.copy(tip.clone().add(dir.clone().multiplyScalar(hs * .7))); hd.renderOrder = 999;
    this.gMan.add(sh, hd); this.man = { base, n: B.n.clone(), tip: tip.clone().add(dir.clone().multiplyScalar(hs * .7)) };
  },
  bindMan(host) {
    const ndc = e => { const r = M3.renderer.domElement.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1, w: r.width, h: r.height, sx: e.clientX - r.left, sy: e.clientY - r.top }; };
    let drag = null;
    host.addEventListener('pointerdown', e => {
      if (!this.man || !this.dlg || !M3.ok) return; const n = ndc(e), p = this.man.tip.clone().project(M3.cam), sx = (p.x + 1) / 2 * n.w, sy = (1 - p.y) / 2 * n.h;
      if (Math.hypot(sx - n.sx, sy - n.sy) > 34) return;
      e.stopPropagation(); e.preventDefault(); M3.controls.enabled = false; drag = { id: e.pointerId };
      const mv = ev => { if (!drag) return; const q = ndc(ev), ray = new THREE.Raycaster(); ray.setFromCamera(q, M3.cam); const O = ray.ray.origin, Dd = ray.ray.direction, N = this.man.n, w = this.man.base.clone().sub(O), b = N.dot(Dd), d = N.dot(w), ee = Dd.dot(w), den = 1 - b * b; if (Math.abs(den) < 1e-6) return;
        let t = (b * ee - d) / den; const f = this.feat(); if (!f) return; const st = ev.shiftKey ? 0.1 : 0.5; t = Math.round(t / st) * st;
        let x = this.dlg.pp ? t : f.dir === 0 ? 2 * Math.abs(t) : (f.dir === -1 ? -t : t); if (!this.dlg.pp) x = Math.max(0.5, x);
        const v = $('#m3v'), r = $('#m3r'); if (v) v.value = fmt(x, 3); if (r) { if (Math.abs(x) > +r.max) { r.max = Math.ceil(Math.abs(x) * 1.5 / 10) * 10; if (this.dlg.pp) r.min = -r.max; } r.value = x; } this.setMain(x); };
      const up = () => { drag = null; M3.controls.enabled = true; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }, true);
  },

  // ---------- Press-Pull: offset / pull a planar face (positive adds material, negative cuts) ----------
  pressPull(sel) {
    const s = sel || M3.sel, T = this.tx; if (!M3.ok) return toast(T('Cần thư viện 3D', 'Needs the 3D library'), 'err');
    if (!s || s.kind !== 'face') return toast(T('Chạm chọn một mặt phẳng trước, rồi Nhấn-Kéo', 'Select a planar face first'), 'err');
    const V3 = THREE.Vector3, n = new V3(...s.n), up = Math.abs(n.z) > .9 ? new V3(0, 1, 0) : new V3(0, 0, 1), u = new V3().crossVectors(up, n).normalize(), v = new V3().crossVectors(n, u).normalize(), o = n.clone().multiplyScalar(s.d);
    const loops = this.faceUV(M3.faceLoops(s), o, u, v); if (!loops.length) return toast(T('Không lấy được biên của mặt này', 'Could not read this face outline'), 'err');
    const before = JSON.stringify(P.feats), k = P.feats.filter(f => f.pp).length + 1;
    const f = { id: uid('f'), type: 'extrude', name: T('Nhấn-Kéo ', 'Press Pull ') + k, sketch: { plane: 'face', o: { x: o.x, y: o.y, z: o.z }, u: u.toArray(), v: v.toArray(), loops }, dist: 5, dir: 1, angle: 360, fillet: 0, chamfer: 0, on: true, pp: true };
    if (P.rollTo) { const i = this.rollIdx(); P.feats.splice(i + 1, 0, f); P.rollTo = f.id; } else P.feats.push(f);
    M3.sel = null; M3.showHl?.(); this.ctxHide(); this.open(f.id, { before, isNew: true, pp: true }); this.live();
  },
  faceUV(loops, o, u, v) {
    const out = [];
    loops.forEach(L => {
      let pts = L.map(p => { const q = new THREE.Vector3(p[0], p[1], p[2]).sub(o); return { x: +q.dot(u).toFixed(5), y: +q.dot(v).toFixed(5) }; });
      pts = pts.filter((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 1e-4; });
      for (let g = 0; g < 3; g++) pts = pts.filter((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; return Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) > 1e-5 * Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)); });
      if (pts.length >= 3 && Math.abs(polyArea(pts)) > 1e-4) out.push({ pts });
    });
    return out;
  },

  // ---------- selection toolbar (appears after picking a face / edge / vertex) ----------
  ctx(s) {
    if (!this.on() || CFG.m3ctx === false || this.dlg) return this.ctxHide(); if (!s) return this.ctxHide(); const T = this.tx;
    const it = s.kind === 'face' ? [['sketch', T('Phác thảo', 'Sketch'), () => M3.startSketch('face')], ['ppull', T('Nhấn-Kéo', 'Press Pull'), () => this.pressPull(s)], ['hole3', T('Lỗ', 'Hole'), () => CAD3.holeDlg()], ['shell3', T('Làm rỗng', 'Shell'), () => CAD3.shellDlg()]]
      : s.kind === 'edge' ? [['fillet3', T('Bo tròn', 'Fillet'), () => M3.edgeMod('fillet')], ['chamfer', T('Vát mép', 'Chamfer'), () => M3.edgeMod('chamfer')]] : [];
    const fid = s.mesh?.userData?.fids?.slice(-1)[0] || s.fid; if (fid) it.push(['edit', T('Sửa khối', 'Edit'), () => this.edit(fid)]);
    it.push(['meas3', T('Đo', 'Measure'), () => { if (typeof CAD3 !== 'undefined' && !CAD3.meas.on) CAD3.toggleMeasure(); UI.syncTools(); }]);
    let el = $('#m3ctx'); if (!el) { el = document.createElement('div'); el.id = 'm3ctx'; el.className = 'm3ctx'; $('#view').appendChild(el); el.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; if (b.dataset.k === 'x') { M3.sel = null; M3.showHl(); UI.selInfo3(null); return this.ctxHide(); } const a = this._ctx[+b.dataset.k]; this.ctxHide(); this.run(a[1], a[2]); }; }
    this._ctx = it; el.innerHTML = `<span class="mut">${{ face: T('Mặt', 'Face'), edge: T('Cạnh', 'Edge'), vertex: T('Đỉnh', 'Vertex') }[s.kind]}</span>` + it.map(([ic, n], k) => `<button data-k="${k}" title="${n}">${icon(ic)}<span>${n}</span></button>`).join('') + `<button data-k="x" class="x" title="${T('Bỏ chọn', 'Clear')}">${icon('close')}</button>`; el.style.display = '';
  },
  ctxHide() { const el = $('#m3ctx'); if (el) el.style.display = 'none'; },

  // ---------- marking menu (right-click / long-press in the 3D view) ----------
  ring(x, y) {
    if (!this.on()) return; this.ringHide(); const T = this.tx, s = M3.sel, face = s?.kind === 'face', edge = s?.kind === 'edge';
    const it = [['sketch', T('Phác thảo', 'Sketch'), () => M3.startSketch(face ? 'face' : 'XY')], ['extrude', T('Đùn', 'Extrude'), () => M3.addFeature('extrude')], ['ppull', T('Nhấn-Kéo', 'Press Pull'), () => this.pressPull()], [edge ? 'fillet3' : 'hole3', edge ? T('Bo tròn', 'Fillet') : T('Lỗ', 'Hole'), () => edge ? M3.edgeMod('fillet') : CAD3.holeDlg()],
      ['meas3', T('Đo', 'Measure'), () => { if (!CAD3.meas.on) CAD3.toggleMeasure(); UI.syncTools(); }], ['fit', T('Vừa màn', 'Fit'), () => M3.fit()], ['viso', 'Isometric', () => M3.setView('iso')], ['search', T('Tìm lệnh', 'Search'), () => this.search()]];
    const d = document.createElement('div'); d.id = 'm3ring'; d.className = 'm3ring'; const R = 94, W = innerWidth, H = innerHeight; x = clamp(x, R + 50, W - R - 50); y = clamp(y, R + 30, H - R - 60);
    d.innerHTML = `<i class="ctr" style="left:${x}px;top:${y}px"></i>` + it.map(([ic, n], k) => { const a = -Math.PI / 2 + k * TAU / it.length; return `<button data-k="${k}" style="left:${x + R * Math.cos(a)}px;top:${y + R * Math.sin(a)}px">${icon(ic)}<span>${n}</span></button>`; }).join('') + (this.last ? `<button class="rep" data-k="r" style="left:${x}px;top:${y + R + 58}px">${icon('redo')}<span>${T('Lặp lại', 'Repeat')}: ${esc(this.last.n)}</span></button>` : '');
    document.body.appendChild(d);
    d.onpointerdown = e => { if (e.target === d) { e.preventDefault(); this.ringHide(); } };
    d.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; this.ringHide(); if (b.dataset.k === 'r') return this.last && this.run(this.last.n, this.last.fn); const a = it[+b.dataset.k]; this.run(a[1], a[2]); };
  },
  ringHide() { $('#m3ring')?.remove(); },

  // ---------- command search (S in 3D, Ctrl/Cmd+K anywhere) ----------
  cmds() {
    const out = [], seen = new Set();
    try { (UI.groups() || []).forEach(g => (g.items || []).forEach(t => { if (!t || !t.act || seen.has(t.id)) return; seen.add(t.id); out.push({ n: t.n, g: g.n, ic: t.ic, act: t.act }); })); } catch (e) { console.warn(e); }
    if (UI.ws === 'm3d' && !M3.sketch) out.push({ n: this.tx('Nhấn-Kéo mặt', 'Press Pull face'), g: '3D', ic: 'ppull', act: () => this.pressPull() });
    UI.WS.forEach(w => out.push({ n: this.tx('Mở ', 'Go to ') + w.n, g: this.tx('Màn hình', 'Workspace'), ic: w.ic, act: () => UI.setWs(w.k) }));
    return out;
  },
  search() {
    this.unpop(); this.ringHide(); $('#m3cmd')?.remove(); const T = this.tx, all = this.cmds();
    const d = document.createElement('div'); d.id = 'm3cmd'; d.className = 'm3cmd';
    d.innerHTML = `<div class="box"><div class="in">${icon('search')}<input id="m3q" placeholder="${T('Tìm lệnh… (vd. đùn, bo, lỗ, mặt cắt)', 'Search commands… (e.g. extrude, fillet, hole)')}" autocomplete="off" enterkeyhint="go"><button class="ib" data-x>${icon('close')}</button></div><div class="ls" id="m3ql"></div><p class="hint">${T('↑↓ chọn · Enter chạy · Esc đóng', '↑↓ select · Enter run · Esc close')}</p></div>`;
    document.body.appendChild(d); const q = $('#m3q'), ls = $('#m3ql'); let hits = [], cur = 0;
    const draw = () => { const k = this.norm(q.value).trim().split(/\s+/).filter(Boolean); hits = all.filter(c => { const s = this.norm(c.n + ' ' + c.g); return k.every(w => s.includes(w)); }).slice(0, 40); cur = clamp(cur, 0, Math.max(0, hits.length - 1));
      ls.innerHTML = hits.length ? hits.map((c, i) => `<button data-i="${i}" class="${i === cur ? 'on' : ''}">${icon(c.ic || 'more')}<span>${esc(c.n)}</span><small>${esc(c.g || '')}</small></button>`).join('') : `<p class="empty">${T('Không thấy lệnh nào', 'No command found')}</p>`; ls.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); };
    const go = i => { const c = hits[i]; if (!c) return; d.remove(); this.run(c.n, c.act); };
    q.oninput = () => { cur = 0; draw(); }; q.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); cur++; draw(); } else if (e.key === 'ArrowUp') { e.preventDefault(); cur--; draw(); } else if (e.key === 'Enter') { e.preventDefault(); go(cur); } else if (e.key === 'Escape') { e.preventDefault(); d.remove(); } };
    ls.onclick = e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); }; d.onclick = e => { if (e.target === d || e.target.closest('[data-x]')) d.remove(); };
    draw(); setTimeout(() => q.focus(), 30);
  },

  // ---------- navigation styles, zoom to cursor, ViewCube edges/corners, double-click ----------
  applyNav() {
    if (!M3.ok || M3.sketch) return; const C = M3.controls, Mo = THREE.MOUSE, k = CFG.nav || 'easycam';
    C.mouseButtons = k === 'fusion' ? { LEFT: -1, MIDDLE: Mo.PAN, RIGHT: -1 } : k === 'sw' ? { LEFT: -1, MIDDLE: Mo.ROTATE, RIGHT: -1 } : { LEFT: Mo.ROTATE, MIDDLE: Mo.PAN, RIGHT: Mo.PAN };
  },
  zoomAt(e) {
    const T = THREE, el = M3.renderer.domElement, r = el.getBoundingClientRect(), n = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, ray = new T.Raycaster(); ray.setFromCamera(n, M3.cam);
    const objs = UI.ws === 'cam' ? [...M3.meshes(), ...M3.gCam.children.filter(o => o.isMesh)] : M3.meshes(); let P0 = ray.intersectObjects(objs, true)[0]?.point;
    if (!P0) { const C = M3.controls.target, nn = new T.Vector3().subVectors(M3.camP.position, C).normalize(), pl = new T.Plane().setFromNormalAndCoplanarPoint(nn, C), q = new T.Vector3(); P0 = ray.ray.intersectPlane(pl, q) ? q : C.clone(); }
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, f = clamp(Math.pow(1.0015, dy), .5, 2), cp = M3.camP.position, tg = M3.controls.target, dist = cp.distanceTo(tg) * f;
    if (dist < 0.5 || dist > 15000) return;
    cp.sub(P0).multiplyScalar(f).add(P0); tg.sub(P0).multiplyScalar(f).add(P0); M3.camO.position.copy(cp); M3._sync?.(); M3.updOrtho(); M3.dirty = true;
  },
  cubeDir(e) {
    const cr = M3.cubeRect; if (!cr) return null; const el = M3.renderer.domElement, r = el.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (!(sx > cr.x && sx < cr.x + cr.s && sy > cr.y && sy < cr.y + cr.s)) return null;
    const ray = new THREE.Raycaster(); ray.setFromCamera({ x: ((sx - cr.x) / cr.s) * 2 - 1, y: -((sy - cr.y) / cr.s) * 2 + 1 }, M3.cubeCam); const h = ray.intersectObject(M3.cube)[0]; if (!h) return { miss: true };
    const p = h.point, d = [p.x, p.y, p.z].map(c => Math.abs(c) > .58 ? Math.sign(c) : 0); return { d, k: d.filter(Boolean).length };
  },
  setDir(d) { const C = M3.controls, t = C.target, dist = Math.max(M3.cam.position.distanceTo(t), 50), v = new THREE.Vector3(d[0], d[1] || (d[2] && !d[0] ? 0.0001 : 0), d[2]).normalize().multiplyScalar(dist); M3.animCam(t.clone().add(v), t.clone()); },
  bindView() {
    if (!M3.ok) return; const host = $('#v3'), el = M3.renderer.domElement;
    this.bindMan(host);
    host.addEventListener('wheel', e => { if (CFG.zoomCur === false || !['m3d', 'cam'].includes(UI.ws)) return; e.preventDefault(); e.stopPropagation(); try { this.zoomAt(e); } catch (er) { console.warn(er); } }, { capture: true, passive: false });
    let dn = null, lp = 0, tap = { t: 0, x: 0, y: 0 }, ptrs = new Set();
    host.addEventListener('pointerdown', e => {
      ptrs.add(e.pointerId); dn = { x: e.clientX, y: e.clientY, b: e.button, t: performance.now() }; clearTimeout(lp);
      if (e.pointerType === 'touch' && ptrs.size === 1 && this.on()) lp = setTimeout(() => { if (dn && ptrs.size === 1) { dn.lp = true; this.ring(dn.x, dn.y); } }, 560);
      if (ptrs.size > 1) clearTimeout(lp);
    }, true);
    host.addEventListener('pointermove', e => { if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 8) clearTimeout(lp); }, true);
    const end = e => { ptrs.delete(e.pointerId); clearTimeout(lp); };
    host.addEventListener('pointercancel', end, true);
    host.addEventListener('pointerup', e => {
      end(e); const d0 = dn; dn = null; if (!d0) return; const moved = Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 6;
      if (d0.lp) return; // never stop pointerup: OrbitControls must see it
      if (!moved && d0.b === 0 && ['m3d', 'cam'].includes(UI.ws)) { const c = this.cubeDir(e); if (c && !c.miss && c.k > 1) { setTimeout(() => this.setDir(c.d), 0); return; } if (c) return; }
      if (!moved && d0.b === 2 && this.on() && (CFG.nav === 'fusion' || CFG.nav === 'sw' || CFG.ringR !== false)) { this.ring(e.clientX, e.clientY); return; }
      if (!moved && d0.b === 0 && this.on()) { const now = performance.now(); if (now - tap.t < 330 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26) { tap.t = 0; setTimeout(() => this.dbl(), 0); } else tap = { t: now, x: e.clientX, y: e.clientY }; }
    }, true);
    host.addEventListener('contextmenu', e => e.preventDefault());
    this.applyNav();
  },
  dbl() { const s = M3.sel; if (this.dlg) return; if (s) { const fid = s.mesh?.userData?.fids?.slice(-1)[0] || s.fid; if (fid) this.edit(fid); } else M3.fit(); },

  // ---------- shortcuts ----------
  key(e) {
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (mod && (k === 'k' || k === 'K')) { e.preventDefault(); this.search(); return true; }
    if ($('#m3cmd')) return k !== 'Escape' ? false : ($('#m3cmd').remove(), true);
    if (k === 'Escape' && ($('#m3ring') || $('#m3pop'))) { this.ringHide(); this.unpop(); return true; }
    if (UI.ws !== 'm3d') return false;
    if (this.dlg) { if (k === 'Escape') { this.close(false); return true; } if (k === 'Enter' && !isTyping()) { this.close(true); return true; } }
    if (mod || e.altKey || isTyping() || $('#modal').classList.contains('on')) return false;
    if (M3.sketch) { const m = { l: 'sk_line', r: 'sk_rect', c: 'sk_circle', p: 'sk_poly' }[k]; if (m) { M3.sketch.tool = m; M3.sketch.cur = null; UI.syncTools(); M3.drawSketch(); return true; } if (k === 'Enter' && !M3.sketch.cur) { M3.endSketch(true); return true; } return false; }
    const s = M3.sel, act = { s: () => this.search(), e: () => s?.kind === 'face' ? this.pressPull() : M3.addFeature('extrude'), q: () => this.pressPull(), f: () => M3.edgeMod('fillet'), h: () => CAD3.holeDlg(), m: () => { CAD3.toggleMeasure(); UI.syncTools(); }, z: () => M3.fit(), i: () => M3.setView('iso'), k: () => M3.startSketch(s?.kind === 'face' ? 'face' : 'XY'), Delete: () => UI.delFeat(), Backspace: () => UI.delFeat() }[k];
    if (act) { e.preventDefault(); this.run(k, act); return true; } return false;
  },

  // ---------- settings card ----------
  prefs(el) {
    const T = this.tx, host = el.querySelector('.pg') || el, sel = (k, o, v) => `<select data-m3p="${k}">${o.map(([a, b]) => `<option value="${a}" ${String(v) === String(a) ? 'selected' : ''}>${b}</option>`).join('')}</select>`, yn = k => sel(k, [['1', T('Bật', 'On')], ['0', T('Tắt', 'Off')]], CFG[k] === false ? 0 : 1);
    host.insertAdjacentHTML('beforeend', `<section class="pcard"><h3>${icon('cube')}${T('Thao tác 3D', '3D navigation')}</h3><div class="form2"><label>${T('Kiểu chuột', 'Mouse style')}${sel('nav', [['easycam', T('EasyCAM (trái xoay, phải kéo)', 'EasyCAM (left orbit, right pan)')], ['fusion', T('Fusion 360 (giữa kéo, Shift+giữa xoay)', 'Fusion 360 (middle pan, Shift+middle orbit)')], ['sw', T('SolidWorks (giữa xoay, Ctrl+giữa kéo)', 'SolidWorks (middle orbit, Ctrl+middle pan)')]], CFG.nav || 'easycam')}</label><label>${T('Thu phóng theo con trỏ', 'Zoom to cursor')}${yn('zoomCur')}</label><label>${T('Thanh thời gian (timeline)', 'Timeline')}${yn('m3tl')}</label><label>${T('Hộp thoại xem trước khi Đùn/Cắt', 'Feature dialog with preview')}${yn('m3dlg')}</label><label>${T('Thanh lệnh khi chọn mặt/cạnh', 'Selection toolbar')}${yn('m3ctx')}</label></div><p class="hint">${T('Phím tắt 3D: S tìm lệnh · E đùn (hoặc Nhấn-Kéo nếu đang chọn mặt) · Q Nhấn-Kéo · F bo cạnh · H lỗ · K phác thảo · M đo · Z vừa màn · I isometric · Del xóa khối · Ctrl+K tìm lệnh ở mọi màn. Chuột phải / giữ ngón tay: menu tròn. Chạm 2 lần vào khối: sửa thông số; vào nền: vừa màn.', '3D keys: S search · E extrude (Press Pull with a face) · Q Press Pull · F fillet · H hole · K sketch · M measure · Z fit · I iso · Del delete · Ctrl+K search anywhere. Right-click / long-press: marking menu. Double-tap a body: edit; background: fit.')}</p></section>`);
    host.querySelectorAll('[data-m3p]').forEach(s => s.onchange = () => { const k = s.dataset.m3p; CFG[k] = k === 'nav' ? s.value : s.value === '1'; Prefs.save(); this.applyNav(); this.tl(); toast(T('Đã lưu', 'Saved'), 'ok'); });
  }
};

// ---------- icons ----------
Object.assign(ICONS, {
  ppull: '<path d="M4 15l8 4 8-4M4 15l8-4 8 4"/><path d="M12 11V3M9 6l3-3 3 3"/>',
  tlstart: '<path d="M6 6v12M18 6l-8 6 8 6z"/>', tlend: '<path d="M18 6v12M6 6l8 6-8 6z"/>',
  search: ICONS.search || '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'
});
{ const mount = () => { const sv = document.querySelector('body > div > svg'); if (!sv) return; ['ppull', 'tlstart', 'tlend', 'search'].forEach(k => { if (!document.getElementById('i-' + k)) sv.insertAdjacentHTML('beforeend', `<symbol id="i-${k}" viewBox="0 0 24 24">${ICONS[k]}</symbol>`); }); }; mount(); addEventListener('DOMContentLoaded', mount); addEventListener('load', mount); }

// ---------- wiring ----------
{
  const af0 = M3.addFeature.bind(M3);
  M3.addFeature = function (type) {
    if (CFG.m3dlg === false || !['extrude', 'cut', 'revolve'].includes(type)) return af0(type);
    const before = JSON.stringify(P.feats), n0 = History.u.length, c0 = P.feats.length; af0(type);
    if (History.u.length === n0 + 1 && P.feats.length === c0 + 1) { History.u.pop(); const f = P.feats[P.feats.length - 1]; M3X.last = { n: f.name.replace(/\s*\d+$/, ''), fn: () => M3.addFeature(type) }; M3X.open(f.id, { before, isNew: true }); M3X.live(); }
  };
  M3.animCam = function (pos, target, ms = 380) { // newest camera move wins (ViewCube corners, fit, views)
    const id = this._anId = (this._anId || 0) + 1, p0 = this.cam.position.clone(), t0 = this.controls.target.clone(), st = performance.now();
    const step = () => { if (id !== this._anId) return; const k = clamp((performance.now() - st) / ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
      this.camP.position.lerpVectors(p0, pos, e); this.controls.target.lerpVectors(t0, target, e); this.camO.position.copy(this.camP.position); this.updOrtho(); this.dirty = true;
      if (k < 1) requestAnimationFrame(step); };
    step(); };
  const ss0 = M3.startSketch.bind(M3); M3.startSketch = function (...a) { M3X.close(true); M3X.ctxHide(); const r = ss0(...a); M3X.tl(); return r; };
  const es0 = M3.endSketch.bind(M3); M3.endSketch = function (...a) { const r = es0(...a); M3X.applyNav(); M3X.tl(); return r; };
  const sw0 = UI.setWs.bind(UI); UI.setWs = function (...a) { if (M3X.dlg && a[0] !== 'm3d') M3X.close(false); M3X.ctxHide(); M3X.ringHide(); M3X.unpop(); const r = sw0(...a); try { M3X.tl(); } catch (e) { } return r; };
  const rc0 = UI.rightCards.bind(UI); UI.rightCards = function (...a) { const r = rc0(...a); try { M3X.tl(); } catch (e) { console.warn(e); } return r; };
  const k0 = UI.keys.bind(UI); UI.keys = function (e) { try { if (M3X.key(e)) return; } catch (er) { console.warn(er); } return k0(e); };
  const pr0 = Prefs.render.bind(Prefs); Prefs.render = function (el) { pr0(el); try { M3X.prefs(el); } catch (e) { console.warn(e); } };
  Bus.on('pick3', s => { try { M3X.ctx(s); } catch (e) { console.warn(e); } });
  Bus.on('change', () => { if (M3X.dlg && !M3X.feat()) M3X.close(false); M3X.tl(); });
  Bus.on('model', () => { M3X.tl(); if (!M3.sel) M3X.ctxHide(); });
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws === 'm3d' && !M3.sketch) { const f = G.find(g => g.id === 'feat'); if (f && !f.items.some(x => x.id === 'ppull')) f.items.splice(Math.min(2, f.items.length), 0, { id: 'ppull', n: M3X.tx('Nhấn-Kéo', 'Press Pull'), ic: 'ppull', act: () => M3X.pressPull() }); const v = G.find(g => g.id === 'view'); if (v && !v.items.some(x => x.id === 'cmdS')) v.items.unshift({ id: 'cmdS', n: M3X.tx('Tìm lệnh (S)', 'Search (S)'), ic: 'search', act: () => M3X.search() }); } return G; };
  const vt0 = UI.vtools.bind(UI); UI.vtools = function (...a) { const r = vt0(...a); if (this.ws === 'm3d') { const el = $('#vtools'); if (el && !el.querySelector('#vtSearch')) { const b = document.createElement('button'); b.className = 'ib'; b.id = 'vtSearch'; b.title = M3X.tx('Tìm lệnh (S)', 'Search (S)'); b.innerHTML = icon('search'); b.onclick = e => { e.stopPropagation(); M3X.search(); }; el.prepend(b); } } return r; };
  const boot = () => { try { new ResizeObserver(() => M3X.place()).observe($('#view')); M3X.bindView(); M3X.tl(); if (UI.ws === 'm3d') UI.vtools(); } catch (e) { console.warn(e); } };
  if (document.readyState === 'complete') setTimeout(boot, 0); else addEventListener('load', () => setTimeout(boot, 0));
  const st = document.createElement('style'); st.textContent = `
.m3tl{position:absolute;left:8px;right:64px;bottom:8px;display:flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--panel) 92%,transparent);border:1px solid var(--line);border-radius:12px;padding:4px 6px;z-index:6;box-shadow:var(--shadow);max-width:720px}
.m3tl .tlb{display:flex;gap:2px;flex:none}.m3tl .tlb .ib{width:30px;height:30px}
.m3tl .tlr{display:flex;align-items:center;gap:3px;overflow-x:auto;flex:1;min-width:0;padding:2px 2px;scrollbar-width:none}.m3tl .tlr::-webkit-scrollbar{display:none}
.m3tl .tlc{flex:none;width:32px;height:32px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);display:grid;place-items:center;padding:0;touch-action:none}
.m3tl .tlc .ic{width:18px;height:18px}.m3tl .tlc.on{border-color:var(--acc);box-shadow:0 0 0 2px color-mix(in srgb,var(--acc) 40%,transparent)}.m3tl .tlc.off{opacity:.45;text-decoration:line-through}.m3tl .tlc.aft{opacity:.3;filter:grayscale(1)}
.m3tl .tlm{flex:none;width:6px;height:34px;border-radius:3px;background:var(--acc2,#ffb020);cursor:ew-resize;touch-action:none;margin:0 1px}
.m3tl .tln{flex:none;max-width:120px;font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:560px){.m3tl .tln{display:none}.m3tl .tlb [data-tl=first],.m3tl .tlb [data-tl=last]{display:none}}
.m3dlg{position:absolute;left:8px;top:52px;width:min(300px,calc(100% - 84px));background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:10px 12px;z-index:8;box-shadow:var(--shadow);display:flex;flex-direction:column;gap:6px;max-height:calc(100% - 110px);overflow:auto}
.m3dlg header{display:flex;align-items:center;gap:8px}.m3dlg header .mut{margin-left:auto;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:45%}
.m3dlg>label{font-size:12px;color:var(--mut);margin-top:2px}.m3dlg .seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}.m3dlg .seg button{flex:1;border:0;background:none;color:var(--ink);padding:7px 4px;font:inherit;font-size:13px}.m3dlg .seg button.on{background:var(--acc);color:#fff}
.m3dlg .num{display:flex;gap:6px}.m3dlg .num input{flex:1;text-align:center;font-size:16px;font-weight:700}.m3dlg .num button{width:40px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);font-size:18px}
.m3dlg input[type=range]{width:100%}.m3dlg .row{justify-content:flex-end}.m3dlg .hint{margin:0;font-size:11.5px}.m3dlg details.adv summary{font-size:12px;color:var(--mut);cursor:pointer}
.m3ctx{position:absolute;left:50%;transform:translateX(-50%);bottom:56px;display:flex;align-items:center;gap:4px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:4px 6px;z-index:7;box-shadow:var(--shadow);max-width:calc(100% - 80px);overflow-x:auto;scrollbar-width:none}
.m3ctx>span{font-size:11px;padding:0 4px;flex:none}.m3ctx button{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;border:0;background:none;color:var(--ink);font:inherit;font-size:10.5px;padding:4px 6px;border-radius:10px;min-width:46px}.m3ctx button:hover{background:var(--panel3)}.m3ctx button .ic{width:20px;height:20px}.m3ctx button.x{min-width:30px}
.m3ring{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.08)}.m3ring .ctr{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--acc)}
.m3ring button{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;min-width:64px;padding:6px 6px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit;font-size:11px;box-shadow:var(--shadow)}.m3ring button .ic{width:20px;height:20px}.m3ring button.rep{flex-direction:row;font-size:12px}
.m3pop{position:fixed;z-index:61;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:6px;box-shadow:var(--shadow);display:flex;flex-direction:column;min-width:190px}.m3pop>b{font-size:12px;padding:4px 8px;color:var(--mut)}
.m3pop button{display:flex;align-items:center;gap:8px;border:0;background:none;color:var(--ink);font:inherit;padding:8px;border-radius:8px;text-align:left}.m3pop button:hover{background:var(--panel3)}.m3pop .ic{width:18px;height:18px}
.m3cmd{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.35);display:flex;justify-content:center;align-items:flex-start;padding-top:max(60px,env(safe-area-inset-top))}
.m3cmd .box{width:min(520px,calc(100% - 20px));background:var(--panel);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:8px}.m3cmd .in{display:flex;align-items:center;gap:8px;padding:2px 6px}.m3cmd .in input{flex:1;font-size:16px;border:0;background:none}
.m3cmd .ls{max-height:min(60vh,420px);overflow:auto;display:flex;flex-direction:column;margin-top:6px}.m3cmd .ls button{display:flex;align-items:center;gap:10px;border:0;background:none;color:var(--ink);font:inherit;padding:9px 8px;border-radius:10px;text-align:left}.m3cmd .ls button small{margin-left:auto;color:var(--mut);font-size:11px}.m3cmd .ls button.on,.m3cmd .ls button:hover{background:var(--panel3)}.m3cmd .hint{margin:6px 6px 2px;font-size:11px}`;
  document.head.appendChild(st);
}
