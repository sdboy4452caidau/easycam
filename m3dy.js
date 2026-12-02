// EasyCAM — 3D part 2: sketch with the full 2D editor, Join / New body + Bodies list, fillet / chamfer of picked edges,
// construction planes (offset / angled / 3 points), holes placed by tapping a face + cosmetic threads, named parameters,
// display styles (edges, hidden edges dashed, material colours) and the rebuild that drives all of it.
'use strict';
const M3Y = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  // ---------- helpers ----------
  auxL(id) { const L = P.layers.find(l => l.id === id); return !!(L && L.aux); },
  isAux(e) { return !!(e.aux || this.auxL(e.layer)); },
  withoutAux(fn, allow) { const all = P.ents, bad = e => { const a = e.aux || P.layers.find(l => l.id === e.layer)?.aux; return a && !(Array.isArray(allow) ? allow.includes(a) : a === allow); }; if (!all.some(bad)) return fn(); P.ents = all.filter(e => !bad(e)); try { return fn(); } finally { P.ents = all; } },
  V: (a) => new THREE.Vector3(a[0], a[1], a[2]),
  volume(pos) { let s = 0; for (let i = 0; i < pos.length; i += 9) s += (pos[i] * (pos[i + 4] * pos[i + 8] - pos[i + 5] * pos[i + 7]) - pos[i + 1] * (pos[i + 3] * pos[i + 8] - pos[i + 5] * pos[i + 6]) + pos[i + 2] * (pos[i + 3] * pos[i + 7] - pos[i + 4] * pos[i + 6])) / 6; return s; },
  flip(pos) { for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; } return pos; },

  // ---------- 1. sketch with the full 2D editor ----------
  sk2d: null,
  start2D(target) {
    const T = this.tx; let sk, f = null;
    if (target.fid) { f = P.feats.find(x => x.id === target.fid); if (!f?.sketch) return toast(T('Khối này không có phác thảo', 'This feature has no sketch'), 'err'); sk = clone(f.sketch); }
    else if (M3.sketch) { sk = clone(M3.sketch.sk); M3.endSketch(false); }
    else sk = { plane: 'XY', o: { x: 0, y: 0, z: 0 }, loops: [] };
    let L = f?.sk2dL && P.layers.find(l => l.id === f.sk2dL);
    const prev = { cur: P.cur, vis: Object.fromEntries(P.layers.map(l => [l.id, l.vis])) };
    edit2D(T('Phác thảo 3D bằng bộ vẽ 2D', '3D sketch in the 2D editor'), () => {
      if (!L) { L = { id: uid('L'), name: T('Phác thảo 3D', '3D sketch') + (f ? ': ' + f.name : ' ' + (P.layers.filter(l => l.aux).length + 1)), color: '#ffb020', lw: 1.6, lt: 'solid', vis: true, lock: false, aux: 'sk3d' }; P.layers.push(L);
        (sk.loops || []).forEach(l => P.ents.push(l.circle ? { id: uid(), type: 'circle', layer: L.id, c: { ...l.circle.c }, r: l.circle.r } : { id: uid(), type: 'pline', layer: L.id, pts: l.pts.map(p => ({ ...p })), closed: true })); }
      P.layers.forEach(l => l.vis = l.id === L.id); P.cur = L.id; });
    this.sk2d = { L: L.id, sk, fid: f?.id || null, prev }; UI.setWs('cad'); setTimeout(() => { try { CAD.fit(); } catch (e) { } }, 60); this.bar();
    toast(T('Vẽ bằng mọi công cụ 2D (cung, bo, cắt, offset, ràng buộc, kích thước) rồi bấm “Xong → 3D”', 'Use any 2D tool, then tap “Done → 3D”'), 'info', 4500);
  },
  bar() {
    let el = $('#sk2dbar'); const on = this.sk2d && UI.ws === 'cad'; if (!on) { el?.remove(); return; } const T = this.tx;
    if (!el) { el = document.createElement('div'); el.id = 'sk2dbar'; el.className = 'sk2dbar'; $('#view').appendChild(el); }
    el.innerHTML = `${icon('sketch')}<b>${T('Đang vẽ phác thảo 3D', 'Editing a 3D sketch')}</b><button class="btn ghost sm" data-k="no">${T('Hủy', 'Cancel')}</button><button class="btn sm" data-k="ok">${icon('check')}${T('Xong → 3D', 'Done → 3D')}</button>`;
    el.onclick = e => { const b = e.target.closest('[data-k]'); if (b) this.end2D(b.dataset.k === 'ok'); };
  },
  end2D(ok) {
    const S = this.sk2d, T = this.tx; if (!S) return;
    const ents = P.ents.filter(e => e.layer === S.L && e.type !== 'dim' && e.type !== 'text'), loops = ents.length ? chainsFrom(ents).loops : [];
    if (ok && !loops.length) return toast(T('Chưa có biên dạng kín nào trên lớp phác thảo', 'No closed profile on the sketch layer'), 'err');
    P.layers.forEach(l => { if (l.id in S.prev.vis) l.vis = S.prev.vis[l.id]; }); const L = P.layers.find(l => l.id === S.L); if (L) L.vis = false; P.cur = P.layers.some(l => l.id === S.prev.cur) ? S.prev.cur : P.layers[0].id; Doc.reindex?.();
    this.sk2d = null; this.bar(); UI.setWs('m3d');
    if (!ok) { CAD.draw?.(); return; }
    const lp = loops.map(l => l.circle ? { circle: { c: { ...l.circle.c }, r: l.circle.r } } : { pts: l.pts.map(p => ({ x: p.x, y: p.y })) });
    if (S.fid) { editSec(T('Sửa phác thảo (2D)', 'Edit sketch (2D)'), ['feats'], () => { const f = P.feats.find(x => x.id === S.fid); if (f) { f.sketch.loops = lp; f.sk2dL = S.L; } }); M3.selFeat = S.fid; toast(T('Đã cập nhật phác thảo — các khối sau dựng lại', 'Sketch updated'), 'ok'); }
    else { M3.pending = { ...S.sk, loops: lp, sk2dL: S.L }; this._pendL = S.L; UI.rightCards(); toast(T(`Phác thảo có ${lp.length} biên dạng — chọn Đùn, Cắt hoặc Xoay`, `${lp.length} profiles — pick Extrude, Cut or Revolve`), 'ok', 4000); }
  },

  // ---------- 3. fillet / chamfer of picked edges ----------
  ef: null,
  edgeInfo(sel) {
    const pos = sel.mesh.geometry.attributes.position.array, A = sel.a.toArray(), B = sel.b.toArray(), d = this.V(B).sub(this.V(A)), Ln = d.length(); if (Ln < 1e-6) return null; d.normalize();
    const a = this.V(A), on = p => { const w = p.clone().sub(a), t = w.dot(d); return { dist: w.sub(d.clone().multiplyScalar(t)).length(), t }; }, got = [];
    for (let i = 0; i < pos.length; i += 9) {
      const P3 = [0, 1, 2].map(k => new THREE.Vector3(pos[i + k * 3], pos[i + k * 3 + 1], pos[i + k * 3 + 2])), o = P3.map(on), inL = o.map(x => x.dist < 2e-3);
      if (inL.filter(Boolean).length !== 2) continue; const ts = o.filter((x, k) => inL[k]).map(x => x.t); if (Math.max(...ts) < 1e-3 || Math.min(...ts) > Ln - 1e-3) continue;
      const w = P3[inL.indexOf(false)], wt = w.clone().sub(a), t = wt.clone().sub(d.clone().multiplyScalar(wt.dot(d))).normalize();
      const n = new THREE.Vector3().crossVectors(P3[1].clone().sub(P3[0]), P3[2].clone().sub(P3[0])).normalize(); if (!got.some(g => g.n.dot(n) > .999)) got.push({ n, t });
    }
    if (got.length < 2) return null; const [f1, f2] = got; if (f1.t.dot(f2.n) > -1e-4) return { concave: true };
    return { a: A, b: B, t1: f1.t.toArray().map(v => +v.toFixed(6)), t2: f2.t.toArray().map(v => +v.toFixed(6)) };
  },
  cutter(E, r, kind) {
    const a = this.V(E.a), b = this.V(E.b), d = b.clone().sub(a).normalize(), t1 = this.V(E.t1), t2 = this.V(E.t2), phi = Math.acos(clamp(t1.dot(t2), -1, 1)); if (phi < .05 || phi > Math.PI - .05) return null;
    const bis = t1.clone().add(t2).normalize(), out = bis.clone().multiplyScalar(-Math.max(.05, r * .05)), sec = [out];
    if (kind === 'chamfer') sec.push(t1.clone().multiplyScalar(r), t2.clone().multiplyScalar(r));
    else { const s = r / Math.tan(phi / 2), cen = bis.clone().multiplyScalar(r / Math.sin(phi / 2)), q1 = t1.clone().multiplyScalar(s).sub(cen), q2 = t2.clone().multiplyScalar(s).sub(cen), ax = new THREE.Vector3().crossVectors(q1, q2).normalize(), ang = q1.angleTo(q2), n = Math.max(4, Math.ceil(ang / (Math.PI / 24)));
      for (let k = 0; k <= n; k++) sec.push(cen.clone().add(q1.clone().applyAxisAngle(ax, ang * k / n))); }
    const ext = .02, A0 = a.clone().sub(d.clone().multiplyScalar(ext)), B0 = b.clone().add(d.clone().multiplyScalar(ext)), S0 = sec.map(p => p.clone().add(A0)), S1 = sec.map(p => p.clone().add(B0)), out3 = [], tri = (p, q, w) => out3.push(p.x, p.y, p.z, q.x, q.y, q.z, w.x, w.y, w.z), m = sec.length;
    for (let k = 1; k + 1 < m; k++) { tri(S0[0], S0[k + 1], S0[k]); tri(S1[0], S1[k], S1[k + 1]); }
    for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; tri(S0[k], S0[k2], S1[k2]); tri(S0[k], S1[k2], S1[k]); }
    const pos = new Float32Array(out3); if (this.volume(pos) < 0) this.flip(pos); return pos;
  },
  efStart(kind) {
    const T = this.tx; if (!M3.ok) return toast(T('Cần thư viện 3D', 'Needs the 3D library'), 'err');
    this.ef = { kind, edges: [], r: kind === 'fillet' ? 2 : 1 }; if (M3.sel?.kind === 'edge') this.efToggle(M3.sel); M3X.ctxHide(); this.efUI();
  },
  efToggle(s) {
    const E = this.ef, T = this.tx; if (!E) return; const key = e => [...e.a, ...e.b].map(v => Math.round(v * 100)).join(','), keyR = e => [...e.b, ...e.a].map(v => Math.round(v * 100)).join(',');
    const info = this.edgeInfo(s); if (!info) return toast(T('Cạnh này không đủ 2 mặt phẳng kề', 'Edge needs two flat neighbouring faces'), 'err'); if (info.concave) return toast(T('Cạnh lõm — dùng bo của khối (Nâng cao) thay thế', 'Concave edge — not supported here'), 'err');
    const k = key(info), i = E.edges.findIndex(e => key(e) === k || keyR(e) === k); if (i >= 0) E.edges.splice(i, 1); else E.edges.push(info); this.efUI();
  },
  efUI() {
    const E = this.ef, T = this.tx; let el = $('#m3ef'); if (!E) { el?.remove(); this.efHl(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'm3ef'; el.className = 'm3dlg'; $('#view').appendChild(el); }
    el.innerHTML = `<header>${icon(E.kind === 'fillet' ? 'fillet3' : 'chamfer')}<b>${E.kind === 'fillet' ? T('Bo tròn cạnh', 'Fillet edges') : T('Vát mép cạnh', 'Chamfer edges')}</b><span class="mut">${E.edges.length} ${T('cạnh', 'edges')}</span></header><p class="hint">${T('Chạm từng cạnh để thêm / bỏ. Cạnh lồi giữa 2 mặt phẳng.', 'Tap edges to add / remove (convex, between two flat faces).')}</p><label>${E.kind === 'fillet' ? T('Bán kính R (mm)', 'Radius R (mm)') : T('Cạnh vát (mm)', 'Distance (mm)')}</label><div class="num"><button data-st="-0.5">−</button><input type="number" id="efr" step="any" value="${E.r}"><button data-st="0.5">+</button></div><div class="row gap"><button class="btn ghost sm" data-k="no">${icon('close')}${T('Hủy', 'Cancel')}</button><button class="btn sm" data-k="ok" ${E.edges.length ? '' : 'disabled'}>${icon('check')}OK</button></div>`;
    const r = $('#efr', el); r.oninput = () => { E.r = Math.max(.05, +r.value || E.r); };
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { E.r = Math.max(.05, +(E.r + +b.dataset.st).toFixed(3)); r.value = E.r; });
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => b.dataset.k === 'ok' ? this.efOk() : (this.ef = null, this.efUI()));
    this.efHl();
  },
  efHl() {
    if (!M3.ok) return; const T3 = THREE; if (!this.gEf) { this.gEf = new T3.Group(); M3.scene.add(this.gEf); } this.gEf.clear(); M3.dirty = true; if (!this.ef) return;
    const m = new T3.MeshBasicMaterial({ color: new T3.Color(Theme.css('--acc') || '#19d3b0'), depthTest: false }); this.ef.edges.forEach(e => { const a = this.V(e.a), b = this.V(e.b), L = a.distanceTo(b), c = new T3.Mesh(new T3.CylinderGeometry(.6, .6, L, 8), m); c.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), b.clone().sub(a).normalize()); c.position.copy(a.clone().add(b).multiplyScalar(.5)); c.renderOrder = 998; this.gEf.add(c); });
  },
  efOk() {
    const E = this.ef, T = this.tx; if (!E?.edges.length) return; const n = P.feats.filter(f => f.type === 'efillet').length + 1;
    const f = { id: uid('f'), type: 'efillet', op: 'cut', kind: E.kind, r: E.r, dist: E.r, sketch: { plane: E.kind === 'fillet' ? 'R' : 'C', loops: [] }, edges: E.edges, on: true, name: (E.kind === 'fillet' ? T('Bo cạnh R', 'Fillet R') : T('Vát cạnh C', 'Chamfer C')) + fmt(E.r, 2) + ` ×${E.edges.length}` };
    this.ef = null; this.efUI(); editSec(f.name, ['feats'], () => { if (P.rollTo) { const i = M3X.rollIdx(); P.feats.splice(i + 1, 0, f); P.rollTo = f.id; } else P.feats.push(f); }); M3.selFeat = f.id; UI.rightCards();
  },

  // ---------- 4. construction planes ----------
  planeOf(f) { const p = P.planes?.find(x => x.id === f); return p; },
  addPlane(pl, name) { pl = { id: uid('pl'), name, o: pl.o, u: pl.u, v: pl.v }; editSec(this.tx('Mặt phẳng phụ', 'Construction plane'), ['planes'], () => { (P.planes ||= []).push(pl); }); this.drawPlanes(); UI.rightCards(); toast(this.tx(`Đã tạo ${name} — bấm Phác thảo trong thẻ Mặt phẳng phụ`, `${name} created`), 'ok'); return pl; },
  baseOf(k) { if (k === 'face' && M3.sel?.kind === 'face') { const n = this.V(M3.sel.n), up = Math.abs(n.z) > .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), u = new THREE.Vector3().crossVectors(up, n).normalize(), v = new THREE.Vector3().crossVectors(n, u).normalize(); return { o: n.clone().multiplyScalar(M3.sel.d), u, v, n }; }
    const B = M3.basis({ plane: k === 'face' ? 'XY' : k, o: { x: 0, y: 0, z: 0 } }); return { o: B.o, u: B.u, v: B.v, n: B.n }; },
  planeDlg(mode) {
    const T = this.tx; if (!M3.ok) return toast(T('Cần thư viện 3D', 'Needs the 3D library'), 'err');
    if (mode === '3p') { this.p3 = []; M3X.ctxHide(); return toast(T('Chạm 3 đỉnh (điểm góc) của khối', 'Tap 3 vertices'), 'info', 4000); }
    const face = M3.sel?.kind === 'face', base = { XY: 'XY', XZ: 'XZ', YZ: 'YZ' }; if (face) base.face = T('Mặt đang chọn', 'Selected face');
    UI.ask(mode === 'off' ? T('Mặt phẳng cách đều', 'Offset plane') : T('Mặt phẳng nghiêng', 'Angled plane'), [{ k: 'b', l: T('Mặt gốc', 'Base'), v: face ? 'face' : 'XY', opts: base }, { k: 'd', l: T('Khoảng cách (mm)', 'Offset (mm)'), v: mode === 'off' ? 10 : 0 }, ...(mode === 'ang' ? [{ k: 'ax', l: T('Xoay quanh trục', 'Rotate about'), v: 'u', opts: { u: T('Trục ngang (u)', 'Horizontal axis (u)'), v: T('Trục dọc (v)', 'Vertical axis (v)') } }, { k: 'a', l: T('Góc (°)', 'Angle (°)'), v: 30 }] : [])], v => {
      const B = this.baseOf(v.b); let { o, u, v: w, n } = B; o = o.clone().add(n.clone().multiplyScalar(+v.d || 0));
      if (mode === 'ang') { const ax = v.ax === 'v' ? w : u, a = (+v.a || 0) * DEG; u = u.clone().applyAxisAngle(ax, a); w = w.clone().applyAxisAngle(ax, a); }
      this.addPlane({ o: o.toArray().map(x => +x.toFixed(5)), u: u.toArray().map(x => +x.toFixed(6)), v: w.toArray().map(x => +x.toFixed(6)) }, (mode === 'off' ? T('Mặt cách ', 'Offset ') + fmt(+v.d || 0, 2) : T('Mặt nghiêng ', 'Angled ') + fmt(+v.a || 0, 1) + '°'));
    });
  },
  onPick3(s) {
    if (this.ef) { if (s?.kind === 'edge') this.efToggle(s); return true; }
    if (this.p3) { if (s?.kind !== 'vertex') { toast(this.tx('Chạm vào đỉnh (điểm góc)', 'Tap a vertex'), 'err'); return true; } this.p3.push(s.p.clone()); toast(`${this.p3.length}/3`);
      if (this.p3.length === 3) { const [a, b, c] = this.p3; this.p3 = null; const u = b.clone().sub(a).normalize(), n = new THREE.Vector3().crossVectors(u, c.clone().sub(a)).normalize(); if (!(n.length() > .5)) return toast(this.tx('3 điểm thẳng hàng', 'Points are collinear'), 'err'), true; const v = new THREE.Vector3().crossVectors(n, u); this.addPlane({ o: a.toArray(), u: u.toArray(), v: v.toArray() }, this.tx('Mặt qua 3 điểm', '3-point plane')); }
      return true; }
    if (this.hp) { if (s?.kind !== 'face') return true; const H = this.hp; if (!H.n) { H.n = s.n; H.d = s.d; H.sel = s; } if (Math.abs(s.d - H.d) > .02 || s.n.some((x, k) => Math.abs(x - H.n[k]) > .001)) { toast(this.tx('Chạm trên cùng một mặt', 'Tap on the same face'), 'err'); return true; } H.pts.push(s.p.clone()); this.hpUI(); return true; }
    return false;
  },
  drawPlanes() {
    if (!M3.ok) return; const T3 = THREE; if (!this.gPl) { this.gPl = new T3.Group(); M3.scene.add(this.gPl); } this.gPl.clear(); M3.dirty = true;
    (P.planes || []).forEach(p => { if (p.hide) return; const o = this.V(p.o), u = this.V(p.u), v = this.V(p.v), n = new T3.Vector3().crossVectors(u, v), S = 40, c = Theme.css('--acc2') || '#ffb020';
      const m = new T3.Mesh(new T3.PlaneGeometry(2 * S, 2 * S), new T3.MeshBasicMaterial({ color: new T3.Color(c), transparent: true, opacity: .1, side: T3.DoubleSide, depthWrite: false })); m.quaternion.setFromRotationMatrix(new T3.Matrix4().makeBasis(u, v, n)); m.position.copy(o); this.gPl.add(m);
      const q = [[-S, -S], [S, -S], [S, S], [-S, S], [-S, -S]].map(([a, b]) => o.clone().add(u.clone().multiplyScalar(a)).add(v.clone().multiplyScalar(b))); this.gPl.add(new T3.Line(new T3.BufferGeometry().setFromPoints(q), new T3.LineBasicMaterial({ color: new T3.Color(c) }))); });
  },
  sketchOn(id) { const p = (P.planes || []).find(x => x.id === id); if (!p) return; M3.startSketch({ plane: 'face', o: { x: p.o[0], y: p.o[1], z: p.o[2] }, u: p.u, v: p.v, loops: [] }); },

  // ---------- 5. holes by tapping points on a face ----------
  hp: null,
  holeStart() { const T = this.tx; if (!M3.ok) return toast(T('Cần thư viện 3D', 'Needs the 3D library'), 'err'); this.hp = { pts: [] }; M3X.ctxHide(); if (M3.sel?.kind === 'face') this.onPick3(M3.sel); this.hpUI(); },
  hpUI() {
    const H = this.hp, T = this.tx; let el = $('#m3hp'); if (!H) { el?.remove(); return; } if (!el) { el = document.createElement('div'); el.id = 'm3hp'; el.className = 'm3dlg'; $('#view').appendChild(el); }
    let rows = ''; if (H.n) { const fb = this.hpFrame(); rows = H.pts.map((p, i) => { const l = fb.uv(p); return `<div class="form2" style="grid-template-columns:auto 1fr 1fr auto;align-items:end"><b>${i + 1}</b><label>X<input type="number" step="any" data-hx="${i}" value="${fmt(l.x, 3)}"></label><label>Y<input type="number" step="any" data-hy="${i}" value="${fmt(l.y, 3)}"></label><button class="ib" data-del="${i}">${icon('trash')}</button></div>`; }).join(''); }
    el.innerHTML = `<header>${icon('hole3')}<b>${T('Lỗ theo điểm chạm', 'Holes at tapped points')}</b><span class="mut">${H.pts.length}</span></header><p class="hint">${T('Chạm các vị trí trên cùng một mặt. X/Y đo từ góc dưới-trái của mặt — sửa số để đặt chính xác.', 'Tap positions on one face. X/Y are measured from the face’s lower-left corner — edit to place exactly.')}</p>${rows}<div class="row gap"><button class="btn ghost sm" data-k="no">${icon('close')}${T('Hủy', 'Cancel')}</button><button class="btn sm" data-k="ok" ${H.pts.length ? '' : 'disabled'}>${icon('check')}${T('Tiếp: chọn cỡ lỗ', 'Next: hole size')}</button></div>`;
    el.querySelectorAll('[data-hx],[data-hy]').forEach(i => i.onchange = () => { const k = +(i.dataset.hx ?? i.dataset.hy), fb = this.hpFrame(), l = fb.uv(H.pts[k]); if (i.dataset.hx != null) l.x = +i.value; else l.y = +i.value; H.pts[k] = fb.xyz(l); });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { H.pts.splice(+b.dataset.del, 1); this.hpUI(); });
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (b.dataset.k !== 'ok') { this.hp = null; return this.hpUI(); } this.hpOk(); });
  },
  hpFrame() {
    const H = this.hp, n = this.V(H.n), up = Math.abs(n.z) > .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), u = new THREE.Vector3().crossVectors(up, n).normalize(), v = new THREE.Vector3().crossVectors(n, u).normalize(), o = n.clone().multiplyScalar(H.d);
    if (!H.min) { let mx = 1e9, my = 1e9; M3.faceLoops(H.sel).forEach(L => L.forEach(p => { const q = this.V(p).sub(o); mx = Math.min(mx, q.dot(u)); my = Math.min(my, q.dot(v)); })); H.min = { x: mx < 1e8 ? mx : 0, y: my < 1e8 ? my : 0 }; }
    return { o, u, v, n, uv: p => { const q = p.clone().sub(o); return { x: q.dot(u) - H.min.x, y: q.dot(v) - H.min.y }; }, xyz: l => o.clone().add(u.clone().multiplyScalar(l.x + H.min.x)).add(v.clone().multiplyScalar(l.y + H.min.y)), loc: p => { const q = p.clone().sub(o); return { x: q.dot(u), y: q.dot(v) }; } };
  },
  hpOk() {
    const H = this.hp, fb = this.hpFrame(); this.hp = null; this.hpUI();
    M3.pending = { plane: 'face', o: { x: fb.o.x, y: fb.o.y, z: fb.o.z }, u: fb.u.toArray(), v: fb.v.toArray(), loops: H.pts.map(p => ({ circle: { c: fb.loc(p), r: 3 } })) };
    try { CAD3.holeDlg(); } finally { const id = setInterval(() => { if (!$('#modal').classList.contains('on')) { clearInterval(id); M3.pending = null; UI.rightCards(); } }, 300); }
  },
  threads(g) {
    const T3 = THREE, m = new T3.LineBasicMaterial({ color: 0xd9a441 });
    P.feats.forEach(f => { if (f.type !== 'hole' || !f.thread || !f.on || !f.sketch) return; const B = M3.basis(f.sketch), S = SCREWS?.[f.thread], D = S ? (S.d || parseFloat(String(f.thread).replace(/[^\d.]/g, '')) || f.d * 1.15) : f.d * 1.15, R = D / 2, p = +f.pitch || 1, H = Math.min(f.thru ? +f.depth : +f.depth * .9, 200), n = Math.min(400, Math.ceil(H / p) * 16);
      (f.pts || []).forEach(c => { const o = B.o.clone().add(B.u.clone().multiplyScalar(c.x)).add(B.v.clone().multiplyScalar(c.y)), pts = []; for (let k = 0; k <= n; k++) { const a = k / 16 * TAU, z = -k / 16 * p; pts.push(o.clone().add(B.u.clone().multiplyScalar(R * Math.cos(a))).add(B.v.clone().multiplyScalar(R * Math.sin(a))).add(B.n.clone().multiplyScalar(z))); } const l = new T3.Line(new T3.BufferGeometry().setFromPoints(pts), m); l.userData.cosm = true; g.add(l); }); });
  },

  // ---------- 6. named parameters ----------
  pvals() { const out = {}; (P.params || []).forEach(p => { const v = this.evalE(p.e, out); out[p.n] = isFinite(v) ? v : NaN; }); return out; },
  evalE(e, vars) {
    vars = vars || this.pvals(); let s = String(e ?? '').trim().replace(/,/g, '.'); if (s === '') return NaN; if (!isNaN(+s)) return +s; let bad = false;
    s = s.replace(/[A-Za-z_À-ỹ][\wÀ-ỹ]*/g, w => { if (w in vars) return '(' + vars[w] + ')'; if (/^(sqrt|sin|cos|tan|abs|min|max|round|floor|ceil|PI|pow)$/.test(w)) return 'Math.' + w; bad = true; return '0'; });
    if (bad || /[^\d.+\-*/()\s]/.test(s.replace(/Math\.\w+/g, '').replace(/;/g, '#'))) return NaN; try { return +Function('"use strict";return (' + s + ')')(); } catch (er) { return NaN; }
  },
  init() { P.planes ||= []; P.params ||= []; P.bodyHide ||= {}; P.bodyCol ||= {}; },
  applyParams(label) {
    const vars = this.pvals(); let bad = 0;
    editSec(label || this.tx('Cập nhật theo biến', 'Update from parameters'), ['feats', 'params'], () => { P.feats.forEach(f => { if (!f.expr) return; Object.entries(f.expr).forEach(([k, e]) => { const v = this.evalE(e, vars); if (isFinite(v)) f[k] = +v.toFixed(6); else bad++; }); }); });
    if (bad) toast(this.tx(`${bad} biểu thức lỗi`, `${bad} bad expressions`), 'err');
  },
  paramsHTML() {
    const T = this.tx, vars = this.pvals(), L = P.params || [];
    return `<p class="hint" style="margin-top:0">${T('Đặt tên số (vd. dai = 100, day = dai/10) rồi dùng trong ô ƒx của hộp thoại Đùn/Cắt. Sửa biến → mô hình tự đổi.', 'Name values (e.g. len = 100, t = len/10) and use them via ƒx in feature dialogs.')}</p>${L.map((p, i) => `<div class="form2" style="grid-template-columns:1fr 1.4fr auto auto;align-items:end;gap:6px"><label>${T('Tên', 'Name')}<input type="text" data-pn="${i}" value="${esc(p.n)}"></label><label>${T('Giá trị / công thức', 'Value / formula')}<input type="text" data-pe="${i}" value="${esc(p.e)}"></label><b style="padding-bottom:9px">${isFinite(vars[p.n]) ? fmt(vars[p.n], 4) : '⚠'}</b><button class="ib" data-pd="${i}">${icon('trash')}</button></div>`).join('')}<button class="btn ghost sm" id="pAdd" style="margin-top:6px">${icon('plus')}${T('Thêm biến', 'Add parameter')}</button>${P.feats.some(f => f.expr) ? `<p class="hint">${T('Khối dùng biến', 'Driven features')}: ${P.feats.filter(f => f.expr).map(f => esc(f.name) + ' (' + Object.entries(f.expr).map(([k, e]) => k + '=' + esc(e)).join(', ') + ')').join(' · ')}</p>` : ''}`;
  },
  bindParams(el) {
    const ok = n => /^[A-Za-z_À-ỹ][\wÀ-ỹ]*$/.test(n);
    el.querySelectorAll('[data-pn]').forEach(i => i.onchange = () => { const k = +i.dataset.pn, n = i.value.trim(); if (!ok(n)) return toast(this.tx('Tên chỉ gồm chữ, số, _', 'Letters, digits, _ only'), 'err'); const old = P.params[k].n; editSec('Biến', ['params', 'feats'], () => { P.params[k].n = n; const re = new RegExp('\\b' + old + '\\b', 'g'); P.params.forEach(p => p.e = String(p.e).replace(re, n)); P.feats.forEach(f => f.expr && Object.keys(f.expr).forEach(q => f.expr[q] = String(f.expr[q]).replace(re, n))); }); UI.rightCards(); });
    el.querySelectorAll('[data-pe]').forEach(i => i.onchange = () => { const k = +i.dataset.pe; const before = JSON.stringify(P.params); P.params[k].e = i.value.trim(); const after = JSON.stringify(P.params); P.params = JSON.parse(before); editSec('Biến', ['params'], () => { P.params = JSON.parse(after); }); this.applyParams(); UI.rightCards(); });
    el.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => { editSec('Xóa biến', ['params'], () => P.params.splice(+b.dataset.pd, 1)); UI.rightCards(); });
    const a = $('#pAdd', el); if (a) a.onclick = () => { const L = P.params || []; let i = L.length + 1; while (L.some(p => p.n === 'p' + i)) i++; editSec('Thêm biến', ['params'], () => { (P.params ||= []).push({ n: 'p' + i, e: '10' }); }); UI.rightCards(); };
  },
  fxAsk(f, key, cb) {
    const T = this.tx; UI.ask(T('Công thức (dùng tên biến)', 'Formula (use parameter names)'), [{ k: 'e', l: `${Object.keys(this.pvals()).join(', ') || T('Chưa có biến — thêm ở thẻ Biến', 'No parameters yet')}`, v: String(f.expr?.[key] ?? f[key]) }], v => {
      const e = String(v.e || '').trim(), x = this.evalE(e); if (!isFinite(x)) return toast(T('Công thức không hợp lệ', 'Invalid formula'), 'err');
      if (!isNaN(+e)) { if (f.expr) delete f.expr[key]; } else (f.expr ||= {})[key] = e; if (f.expr && !Object.keys(f.expr).length) delete f.expr; cb(x); });
  },

  // ---------- 7. display styles & colours ----------
  DISP: ['solid', 'shaded', 'hidden', 'ghost', 'wire'],
  dispName(k) { const T = this.tx; return { solid: T('Tô bóng + cạnh', 'Shaded + edges'), shaded: T('Tô bóng', 'Shaded'), hidden: T('Cạnh khuất nét đứt', 'Hidden edges dashed'), ghost: T('Trong suốt', 'See-through'), wire: T('Khung dây', 'Wireframe') }[k]; },
  matColor() { if (CFG.matCol === false) return null; try { const m = MATX.cur(); return { c: m.col, metal: /Nhôm|Thép|Inox|Gang|Đồng|Hợp kim/.test(m.g) ? .55 : .05, rough: /Nhựa/.test(m.g) ? .7 : .38 }; } catch (e) { return null; } },
  bodiesHTML() {
    const T = this.tx, S = M3.solids || [];
    if (!S.length) return `<p class="empty">${T('Chưa có khối', 'No bodies yet')}</p>`;
    return `<div class="list">${S.map((s, i) => { const f = P.feats.find(x => x.id === s.fid), h = P.bodyHide?.[s.fid], c = P.bodyCol?.[s.fid] || '#b8c2cc'; return `<div class="li" style="${h ? 'opacity:.5' : ''}">${icon('cube')}<span class="nm">${T('Khối', 'Body')} ${i + 1}<small>${esc(f?.name || '')} · ${s.fids.length} ${T('thao tác', 'ops')}</small></span><input type="color" data-bc="${s.fid}" value="${c}" style="width:34px;height:30px;padding:0;border:0;background:none"><button class="ib" data-bh="${s.fid}">${icon(h ? 'eyeoff' : 'eye')}</button></div>`; }).join('')}</div><label style="margin-top:8px">${T('Kiểu hiển thị', 'Display style')}<select id="m3disp">${this.DISP.map(k => `<option value="${k}" ${M3.shadeMode() === k ? 'selected' : ''}>${this.dispName(k)}</option>`).join('')}</select></label><label>${T('Màu theo vật liệu', 'Colour from material')}<select id="m3mc"><option value="1" ${CFG.matCol !== false ? 'selected' : ''}>${T('Bật', 'On')}</option><option value="0" ${CFG.matCol === false ? 'selected' : ''}>${T('Tắt', 'Off')}</option></select></label>`;
  },
  planesHTML() {
    const T = this.tx, L = P.planes || [];
    return `${L.length ? `<div class="list">${L.map(p => `<div class="li" style="${p.hide ? 'opacity:.5' : ''}">${icon('plane')}<span class="nm">${esc(p.name)}</span><button class="ib" data-pls="${p.id}" title="${T('Phác thảo', 'Sketch')}">${icon('sketch')}</button><button class="ib" data-plh="${p.id}">${icon(p.hide ? 'eyeoff' : 'eye')}</button><button class="ib" data-pld="${p.id}">${icon('trash')}</button></div>`).join('')}</div>` : `<p class="empty">${T('Chưa có — tạo ở nhóm Mặt phẳng phụ', 'None yet')}</p>`}<div class="row gap wrap" style="margin-top:6px"><button class="btn ghost sm" data-pln="off">${T('Cách đều', 'Offset')}</button><button class="btn ghost sm" data-pln="ang">${T('Nghiêng', 'Angled')}</button><button class="btn ghost sm" data-pln="3p">${T('Qua 3 điểm', '3 points')}</button></div>`;
  },
  bindCards(el) {
    el.querySelectorAll('[data-bh]').forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.bh; editSec(this.tx('Ẩn/hiện khối', 'Show/hide body'), ['bodyHide'], () => { P.bodyHide ||= {}; P.bodyHide[id] = !P.bodyHide[id]; }); M3.rebuild(true); UI.rightCards(); });
    el.querySelectorAll('[data-bc]').forEach(i => i.onchange = () => { editSec(this.tx('Màu khối', 'Body colour'), ['bodyCol'], () => { (P.bodyCol ||= {})[i.dataset.bc] = i.value; }); M3.rebuild(true); });
    const d = $('#m3disp', el); if (d) d.onchange = () => { M3.shade = d.value; M3.applyShade(); };
    const mc = $('#m3mc', el); if (mc) mc.onchange = () => { CFG.matCol = mc.value === '1'; Prefs.save(); M3.rebuild(true); };
    el.querySelectorAll('[data-pls]').forEach(b => b.onclick = e => { e.stopPropagation(); this.sketchOn(b.dataset.pls); });
    el.querySelectorAll('[data-plh]').forEach(b => b.onclick = e => { e.stopPropagation(); editSec('Mặt phẳng', ['planes'], () => { const p = P.planes.find(x => x.id === b.dataset.plh); p.hide = !p.hide; }); this.drawPlanes(); UI.rightCards(); });
    el.querySelectorAll('[data-pld]').forEach(b => b.onclick = e => { e.stopPropagation(); editSec('Xóa mặt phẳng', ['planes'], () => { P.planes = P.planes.filter(x => x.id !== b.dataset.pld); }); this.drawPlanes(); UI.rightCards(); });
    el.querySelectorAll('[data-pln]').forEach(b => b.onclick = e => { e.stopPropagation(); this.planeDlg(b.dataset.pln); });
    this.bindParams(el);
  }
};

// ---------- rebuild: Join / New body, edge fillets, body colours, hidden edges, threads ----------
{
  const T3 = () => THREE;
  M3.rebuild = function (force) {
    if (!this.ok) return; M3Y.init(); const all = P.feats, ri = P.rollTo ? all.findIndex(f => f.id === P.rollTo) : -1, list = ri < 0 ? all : all.slice(0, ri + 1);
    const key = JSON.stringify(list) + '|' + JSON.stringify([P.bodyHide, P.bodyCol, CFG.matCol, CFG.matCol !== false && P.material]); if (!force && key === this.featKey) return; this.featKey = key;
    const T = T3(); this.gModel.clear(); this.gHl.clear(); this.sel = null; this.hov = null; const solids = [], errs = [];
    const save = P.feats; P.feats = list;
    try {
      for (const f of list) {
        if (!f.on) continue;
        try {
          if (f.type === 'efillet') { for (const E of f.edges || []) { const c = M3Y.cutter(E, +f.r || 1, f.kind); if (!c) continue; const bb = this.bbOf(c); for (const s of solids) { if (!s.bb.intersectsBox(bb)) continue; s.pos = CSG.subtract(s.pos, c); s.bb = this.bbOf(s.pos); if (!s.fids.includes(f.id)) s.fids.push(f.id); } } continue; }
          const g = this.featGeom(f); if (!g) continue; const pos = g.attributes.position.array;
          if (f.type === 'cut' || f.op === 'cut') { const bb = new T.Box3().setFromBufferAttribute(g.attributes.position); for (const s of solids) { if (!s.bb.intersectsBox(bb)) continue; s.pos = CSG.subtract(s.pos, pos); s.bb = this.bbOf(s.pos); s.fids.push(f.id); } }
          else if (f.body === 'join' && solids.length) { const bb = new T.Box3().setFromBufferAttribute(g.attributes.position).expandByScalar(1e-3), hit = solids.filter(s => s.bb.intersectsBox(bb));
            if (!hit.length) solids.push({ pos: new Float32Array(pos), bb: this.bbOf(pos), fids: [f.id], fid: f.id });
            else { const s0 = hit[0]; let p = CSG.union(s0.pos, new Float32Array(pos)); hit.slice(1).forEach(s => { p = CSG.union(p, s.pos); s0.fids.push(...s.fids); solids.splice(solids.indexOf(s), 1); }); s0.pos = p; s0.bb = this.bbOf(p); s0.fids.push(f.id); } }
          else solids.push({ pos: new Float32Array(pos), bb: this.bbOf(pos), fids: [f.id], fid: f.id });
        } catch (e) { console.error(e); errs.push(f.name); }
      }
    } finally { P.feats = save; }
    if (errs.length) toast((LANG === 'en' ? 'Could not build: ' : 'Không dựng được: ') + errs.join(', '), 'err');
    this.solids = solids; const mc = M3Y.matColor();
    const base = new T.MeshStandardMaterial({ color: mc ? new T.Color(mc.c) : 0xb8c2cc, metalness: mc ? mc.metal : .35, roughness: mc ? mc.rough : .42, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const em = new T.LineBasicMaterial({ color: 0x1b2229 }), hm = new T.LineDashedMaterial({ color: 0x8a96a3, dashSize: 1.6, gapSize: 1.2, transparent: true, opacity: .75, depthFunc: T.GreaterDepth, depthWrite: false });
    this.matSolid = base; this.matEdge = em; this.matHid = hm; this.mats = [base];
    solids.forEach(s => {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3)); g.computeVertexNormals();
      const col = P.bodyCol?.[s.fid]; let mat = base; if (col) { mat = base.clone(); mat.color = new T.Color(col); this.mats.push(mat); }
      const m = new T.Mesh(g, mat); m.userData = { fid: s.fid, fids: s.fids, hidden: !!P.bodyHide?.[s.fid] }; this.gModel.add(m);
      const eg = this.cleanEdges(s.pos, 25), el = new T.LineSegments(eg, em); el.userData = { edges: true, fid: s.fid, mesh: m }; m.userData.edges = el; this.gModel.add(el);
      const hl = new T.LineSegments(eg, hm); hl.computeLineDistances(); hl.userData = { hid: true, mesh: m }; m.userData.hidl = hl; this.gModel.add(hl);
    });
    try { M3Y.threads(this.gModel); } catch (e) { console.warn(e); }
    this.applyShade(); this.dirty = true; Bus.emit('model');
  };
  M3.applyShade = function () {
    const k = this.shadeMode(); if (!this.matSolid) return;
    (this.mats || [this.matSolid]).forEach(m => { m.transparent = k === 'ghost' || k === 'wire'; m.opacity = k === 'ghost' ? .22 : 1; m.depthWrite = !(k === 'ghost' || k === 'wire'); m.needsUpdate = true; });
    if (this.matEdge) this.matEdge.color.set(k === 'ghost' || k === 'wire' ? (Theme.css('--ink') || 0xdde3ea) : 0x1b2229);
    this.gModel.children.forEach(o => { const h = o.userData.mesh?.userData.hidden ?? o.userData.hidden;
      if (o.isMesh) o.visible = k !== 'wire' && !h; else if (o.userData.hid) o.visible = k === 'hidden' && !h; else if (o.userData.edges) o.visible = k !== 'shaded' && !h; });
    this.dirty = true;
  };
  M3.cycleShade = function () { const L = M3Y.DISP, k = this.shadeMode(); this.shade = L[(L.indexOf(k) + 1) % L.length]; this.applyShade(); toast(M3Y.dispName(this.shade)); if (UI.ws === 'm3d') UI.rightCards(); };
  M3.meshes = function () { return this.gModel.children.filter(o => o.isMesh && !o.userData.hidden); };
  // new extrudes / revolves join the body they touch (Fusion "Join"); the dialog can switch to New body
  const af0 = M3.addFeature; M3.addFeature = function (type) { const n0 = P.feats.length, had = (this.solids || []).length > 0, pl = this.pending; const r = af0.call(this, type); const f = P.feats.length > n0 ? P.feats[P.feats.length - 1] : null;
    if (f && ['extrude', 'revolve'].includes(f.type) && had && !f.body) { f.body = 'join'; if (M3X.dlg) { M3X.dlgHTML(); M3X.live(); } } if (f && pl?.sk2dL) f.sk2dL = pl.sk2dL; return r; };
  M3.edgeMod = function (kind) { M3Y.efStart(kind); };
  // start a sketch on a plane object {plane:'face', o, u, v}
  const ss0 = M3.startSketch; M3.startSketch = function (plane) { if (plane && typeof plane === 'object') { const r = ss0.call(this, 'XY'); if (!this.sketch) return r; this.sketch.sk = { ...plane, loops: [] }; this.sketch.B = this.basis(this.sketch.sk); const B = this.sketch.B; this.animCam(B.o.clone().add(B.n.clone().multiplyScalar(220)), B.o.clone()); this.camP.up.copy(B.v); this.camO.up.copy(B.v); this.drawSketch(); UI.hud?.(); return r; } return ss0.call(this, plane); };
  // aux 2D layers (3D sketches, drawing views, flat patterns) never feed CAM, Auto or the 2D→3D part
  const pl0 = pickedLoops; window.pickedLoops = pickedLoops = function (...a) { return M3Y.withoutAux(() => pl0(...a), ['cam3d', 'edmhole']); };
  const cm0 = CAMX.model.bind(CAMX); CAMX.model = function (...a) { return M3Y.withoutAux(() => cm0(...a), ['cam3d', 'edmhole']); };
  ['key', 'feats'].forEach(k => { const f0 = FROM2D[k].bind(FROM2D); FROM2D[k] = function (...a) { return M3Y.withoutAux(() => f0(...a)); }; });
  ['analyze', 'buildPlan', 'apply'].forEach(k => { if (typeof Auto !== 'undefined' && Auto[k]) { const f0 = Auto[k].bind(Auto); Auto[k] = function (...a) { return M3Y.withoutAux(() => f0(...a)); }; } });
  if (typeof CAMSEL !== 'undefined' && CAMSEL.find) { const cf0 = CAMSEL.find.bind(CAMSEL); CAMSEL.find = function (...a) { return M3Y.withoutAux(() => cf0(...a), ['cam3d', 'edmhole']); }; }
  const sf0 = M3.skFrom2D.bind(M3); M3.skFrom2D = function () { return M3Y.withoutAux(() => sf0()); };
  // feature dialog: Join / New body / Cut + ƒx on the distance
  const dh0 = M3X.dlgHTML.bind(M3X); M3X.dlgHTML = function () {
    dh0(); const el = $('#m3dlg'), f = this.feat(); if (!el || !f || this.dlg.pp) return; const T = M3Y.tx;
    const sg = el.querySelector('.seg [data-sg=type]')?.parentElement; if (sg && f.type !== 'revolve') { sg.innerHTML = [['join', T('Nối', 'Join')], ['new', T('Khối mới', 'New body')], ['cut', T('Cắt', 'Cut')]].map(([v, n]) => `<button data-bd="${v}" class="${(f.type === 'cut' ? 'cut' : f.body === 'join' ? 'join' : 'new') === v ? 'on' : ''}">${n}</button>`).join('');
      sg.querySelectorAll('[data-bd]').forEach(b => b.onclick = () => { const g = this.feat(), v = b.dataset.bd; if (v === 'cut') { g.type = 'cut'; if (g.dir === 1) g.dir = -1; } else { g.type = 'extrude'; g.body = v; if (g.dir === -1) g.dir = 1; } this.live(); this.dlgHTML(); }); }
    if (f.type === 'revolve' && (M3.solids || []).length) { const hd = el.querySelector('header'); hd.insertAdjacentHTML('afterend', `<div class="seg">${[['join', T('Nối', 'Join')], ['new', T('Khối mới', 'New body')]].map(([v, n]) => `<button data-bd="${v}" class="${(f.body === 'join' ? 'join' : 'new') === v ? 'on' : ''}">${n}</button>`).join('')}</div>`); el.querySelectorAll('[data-bd]').forEach(b => b.onclick = () => { this.feat().body = b.dataset.bd; this.live(); this.dlgHTML(); }); }
    const num = el.querySelector('.num'); if (num) { const k = f.type === 'revolve' ? 'angle' : 'dist'; num.insertAdjacentHTML('beforeend', `<button data-fx2 title="${T('Công thức / biến', 'Formula / parameter')}" class="${f.expr?.[k] ? 'on' : ''}" style="font-style:italic;font-size:15px">ƒx</button>`);
      num.querySelector('[data-fx2]').onclick = () => M3Y.fxAsk(this.feat(), k, x => { const g = this.feat(); if (!g) return; if (k === 'angle') g.angle = clamp(x, 1, 360); else g.dist = Math.max(.05, Math.abs(x)); this.live(); this.dlgHTML(); });
      if (f.expr?.[k]) num.insertAdjacentHTML('afterend', `<p class="hint" style="margin:0">ƒx = ${esc(f.expr[k])}</p>`); }
    const pp = el.querySelector('.hint'); if (pp && M3.ok && !M3Y.sk2d) pp.insertAdjacentHTML('afterend', `<button class="btn ghost sm" data-s2 style="align-self:flex-start">${icon('cad')}${T('Sửa phác thảo bằng bộ vẽ 2D', 'Edit sketch in the 2D editor')}</button>`);
    el.querySelector('[data-s2]')?.addEventListener('click', () => { const id = this.dlg.id; this.close(true); M3Y.start2D({ fid: id }); });
  };
  // typed edits of a driven value drop its formula
  const sm0 = M3X.setMain.bind(M3X); M3X.setMain = function (x) { const f = this.feat(); if (f?.expr) { const k = f.type === 'revolve' ? 'angle' : 'dist'; if (f.expr[k] && Math.abs(M3Y.evalE(f.expr[k]) - Math.abs(x)) > 1e-6) { delete f.expr[k]; if (!Object.keys(f.expr).length) delete f.expr; } } return sm0(x); };
  // picking modes take the pick first
  const ctx0 = M3X.ctx.bind(M3X); M3X.ctx = function (s) { if (M3Y.ef || M3Y.p3 || M3Y.hp) return this.ctxHide(); return ctx0(s); };
  Bus.on('pick3', s => { try { M3Y.onPick3(s); } catch (e) { console.warn(e); } });
  // timeline icon, chip menu: edit 2D sketch
  M3X.IC.efillet = 'fillet3';
  const th0 = UI.treeHTML.bind(UI); UI.treeHTML = function () { P.feats.forEach(f => { if (!f.sketch && f.type !== 'mesh') f.sketch = { plane: '', loops: [] }; }); return th0(); };
  const cm1 = M3X.chipMenu.bind(M3X); M3X.chipMenu = function (i, anchor) { cm1(i, anchor); const f = P.feats[i], d = $('#m3pop'); if (!d || !f?.sketch || !['extrude', 'cut', 'revolve'].includes(f.type)) return; const b = document.createElement('button'); b.innerHTML = `${icon('cad')}<span>${M3Y.tx('Sửa phác thảo bằng 2D', 'Edit sketch in 2D')}</span>`; b.onclick = e => { e.stopPropagation(); this.unpop(); M3Y.start2D({ fid: f.id }); }; d.insertBefore(b, d.children[2] || null); };
  // tray groups
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws !== 'm3d') return G; const T = M3Y.tx, I = (id, n, ic, act) => ({ id, n, ic, act });
    if (M3.sketch) { const sk = G.find(g => g.id === 'sk'); if (sk && !sk.items.some(x => x.id === 'sk2dfull')) sk.items.unshift(I('sk2dfull', T('Vẽ bằng bộ 2D đầy đủ', 'Draw with full 2D tools'), 'cad', () => M3Y.start2D({}))); return G; }
    const md = G.find(g => g.id === 'mod3'); if (md) md.items.forEach(x => { if (x.id === 'fil') x.n = T('Bo tròn cạnh chọn', 'Fillet edges'); if (x.id === 'cha') x.n = T('Vát mép cạnh chọn', 'Chamfer edges'); });
    const sk = G.find(g => g.id === 'sk'); if (sk && !sk.items.some(x => x.id === 'sk2dnew')) sk.items.push(I('sk2dnew', T('Phác thảo XY bằng bộ 2D', 'XY sketch in 2D editor'), 'cad', () => M3Y.start2D({})));
    if (!G.some(g => g.id === 'cpl')) { const i = G.findIndex(g => g.id === 'sk'); G.splice(i + 1, 0, { id: 'cpl', n: T('Mặt phẳng phụ', 'Planes'), ic: 'plane', items: [I('plo', T('Cách đều', 'Offset'), 'plane', () => M3Y.planeDlg('off')), I('pla', T('Nghiêng', 'Angled'), 'plane', () => M3Y.planeDlg('ang')), I('pl3', T('Qua 3 điểm', '3 points'), 'point', () => M3Y.planeDlg('3p'))] }); }
    const f2 = G.find(g => g.id === 'feat2'); if (f2 && !f2.items.some(x => x.id === 'holep')) f2.items.splice(1, 0, I('holep', T('Lỗ theo điểm chạm', 'Holes at points'), 'hole3', () => M3Y.holeStart()));
    return G; };
  // right panel cards: Bodies, Planes, Parameters
  const rc0 = UI.rightCards.bind(UI); UI.rightCards = function (...a) { M3Y.init(); const r = rc0(...a); if (this.ws === 'm3d') { const el = $('#rightBody'); if (el) { const T = M3Y.tx; el.insertAdjacentHTML('beforeend', this.card('bodies', T('Khối (Bodies) & hiển thị', 'Bodies & display'), 'cube', M3Y.bodiesHTML(), (M3.solids || []).length) + this.card('planes', T('Mặt phẳng phụ', 'Construction planes'), 'plane', M3Y.planesHTML(), (P.planes || []).length) + this.card('params', T('Biến (tham số)', 'Parameters'), 'calc', M3Y.paramsHTML(), (P.params || []).length));
    ['bodies', 'planes', 'params'].forEach(k => { const c = el.querySelector(`[data-c="${k}"]`), h = c?.querySelector('header'); if (h) h.onclick = () => { c.classList.toggle('closed'); const kk = 'm3d:' + k; c.classList.contains('closed') ? this.closed.add(kk) : this.closed.delete(kk); }; }); M3Y.bindCards(el); } } return r; };
  const sw0 = UI.setWs.bind(UI); UI.setWs = function (...a) { const r = sw0(...a); try { M3Y.bar(); if (a[0] !== 'm3d') { M3Y.ef = null; M3Y.efUI(); M3Y.hp = null; M3Y.hpUI(); M3Y.p3 = null; } } catch (e) { } return r; };
  Bus.on('change', () => { try { M3Y.drawPlanes(); } catch (e) { } });
  const kk0 = UI.keys.bind(UI); UI.keys = function (e) { if (e.key === 'Escape' && (M3Y.ef || M3Y.hp || M3Y.p3)) { M3Y.ef = null; M3Y.efUI(); M3Y.hp = null; M3Y.hpUI(); M3Y.p3 = null; return; } return kk0(e); };
  ['efillet'].forEach(t => { if (typeof CAD3 !== 'undefined' && !CAD3.TYPES.includes(t)) { /* efillet handled in rebuild */ } });
  UI.closed.add('m3d:planes'); UI.closed.add('m3d:params');
  const boot = () => { try { M3Y.drawPlanes(); if (M3.ok) M3.rebuild(true); } catch (e) { console.warn(e); } };
  if (document.readyState === 'complete') setTimeout(boot, 0); else addEventListener('load', () => setTimeout(boot, 0));
  const st = document.createElement('style'); st.textContent = `.sk2dbar{position:absolute;left:50%;transform:translateX(-50%);top:8px;z-index:9;display:flex;align-items:center;gap:8px;background:var(--panel);border:1px solid var(--acc2,#ffb020);border-radius:14px;padding:6px 8px 6px 12px;box-shadow:var(--shadow);white-space:nowrap;max-width:calc(100% - 16px)}.sk2dbar b{font-size:13px;overflow:hidden;text-overflow:ellipsis}.m3dlg .num [data-fx2].on{background:var(--acc);color:#fff}`; document.head.appendChild(st);
}
