// EasyCAM — CAM viewport: stock, fixtures, toolpaths, tool models, material-removal simulation
'use strict';
const CAMV = {
  selOp: null, showModel: true, sim: null,
  build() {
    if (UI.cam2d && UI.ws === 'cam') CAD.draw();
    if (!M3.ok) return; const T = THREE, g = M3.gCam; g.clear(); const setup = CAMX.setup();
    if (!setup) return;
    setup.kind === 'turn' ? this.buildTurn(g, setup) : this.buildMill(g, setup);
    if (!this.sim) this.buildPaths(g, setup);
    if (this.sim) { ['toolObj', 'stockObj', 'trailObj', 'todoObj'].forEach(k => this.sim[k] && g.add(this.sim[k])); }
    M3.gModel.visible = UI.ws === 'm3d' || (setup.kind !== 'turn' && this.showModel && !this.sim?.stockObj);
    M3.gGrid.visible = UI.ws === 'm3d' || setup.kind === 'turn';
    M3.dirty = true; if (UI.cam2d && UI.ws === 'cam') CAD.draw();
  },
  mat(c, o = {}) { return new THREE.MeshStandardMaterial({ color: c, metalness: .4, roughness: .45, ...o }); },
  boxMesh(x0, y0, z0, x1, y1, z1, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m; },
  buildMill(g, setup) {
    const T = THREE, S = CAMX.stock(setup);
    if (!this.sim?.stockObj) {
      const sm = this.boxMesh(S.x0, S.y0, S.z0, S.x1, S.y1, S.z1, new T.MeshStandardMaterial({ color: 0xc9d3dc, transparent: true, opacity: .16, depthWrite: false, metalness: .2, roughness: .6 }));
      g.add(sm); const e = new T.LineSegments(new T.EdgesGeometry(sm.geometry), new T.LineBasicMaterial({ color: 0x9fb2c4, transparent: true, opacity: .6 })); e.position.copy(sm.position); g.add(e);
    }
    // fixture (realistic vise / plate & clamps / vacuum)
    try { FIX.toThree(g, FIX.prims(setup.fixture.kind, S, setup.fixture)); } catch (e) { console.warn(e); }
    // WCS triad
    const O = CAMX.origin(setup); this.triad(g, O);
  },
  triad(g, O) { const T = THREE; [[1, 0, 0, 0xff4d5a], [0, 1, 0, 0x4fdc84], [0, 0, 1, 0x3d8bff]].forEach(([x, y, z, c]) => { const a = new T.ArrowHelper(new T.Vector3(x, y, z), new T.Vector3(O.x, O.y, O.z), 18, c, 5, 3); g.add(a); }); },
  buildTurn(g, setup) {
    const T = THREE, R0 = setup.stock.d / 2, L = setup.stock.l, fc = +setup.stock.face || 1;
    if (!this.sim) {
    const bar = new T.Mesh(new T.CylinderGeometry(R0, R0, L + fc, 64, 1), new T.MeshStandardMaterial({ color: 0xc9d3dc, transparent: true, opacity: .18, depthWrite: false })); bar.geometry.rotateZ(-Math.PI / 2); bar.position.set((fc - L) / 2, 0, 0); g.add(bar);
      const prof = P.turnProfile.map(p => new T.Vector2(Math.max(p.r, 0.001), p.z));
      const part = new T.Mesh(new T.LatheGeometry(prof, 72), new T.MeshStandardMaterial({ color: 0xf4f6f8, metalness: .12, roughness: .42, side: T.DoubleSide })); part.geometry.rotateZ(-Math.PI / 2); g.add(part);
  }
    const chuck = new T.Mesh(new T.CylinderGeometry(70, 70, 50, 64), this.mat(0x3a424c)); chuck.geometry.rotateZ(-Math.PI / 2); chuck.position.set(-L - 25, 0, 0); g.add(chuck);
    const jm = this.mat(new T.Color(Theme.css('--acc'))), n = setup.fixture.kind === 'chuck4' ? 4 : 3, grip = +setup.fixture.grip || 15;
    for (let i = 0; i < n; i++) { const a = i * TAU / n + Math.PI / 2, j = this.boxMesh(-L, -8, R0, -L + grip, 8, R0 + 26, jm); const p = new T.Group(); p.add(j); p.rotation.x = a - Math.PI / 2; g.add(p); }
    const ax = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(20, 0, 0), new T.Vector3(-L - 60, 0, 0)]), new T.LineDashedMaterial({ color: 0x8a96a3, dashSize: 4, gapSize: 3 })); ax.computeLineDistances(); g.add(ax);
    this.triad(g, { x: 0, y: 0, z: 0 });
  },
  buildPaths(g, setup) {
    const T = THREE, cut = [], cc = [], rap = [], plg = [], hi = [], hc = [], typed = typeof OPCLR !== 'undefined' && OPCLR.on();
    setup.ops.forEach(op => {
      if (!op.on) return; const r = CAM.paths.get(op.id); if (!r || !r.moves.length || CAM.isStale(op, setup)) return;
      const col = new T.Color(typed ? OPCLR.of(op) : (Theme.s.cut || '#3d8bff'));
      const tgt = this.selOp && this.selOp !== op.id ? null : (this.selOp === op.id ? hi : cut), tc = tgt === hi ? hc : cc, m = r.moves;
      for (let i = 1; i < m.length; i++) { const a = m[i - 1], b = m[i]; if (this.selOp && this.selOp !== op.id) { if (b.t !== 0) { cut.push(a.x, a.y, a.z, b.x, b.y, b.z); cc.push(col.r, col.g, col.b, col.r, col.g, col.b); } continue; }
        if (b.t === 0) { rap.push(a.x, a.y, a.z, b.x, b.y, b.z); continue; } if ((b.t === 2 || b.t === 3) && !typed) { plg.push(a.x, a.y, a.z, b.x, b.y, b.z); continue; } (tgt || cut).push(a.x, a.y, a.z, b.x, b.y, b.z); (tgt ? tc : cc).push(col.r, col.g, col.b, col.r, col.g, col.b); }
    });
    const seg = (arr, mat, colr) => { if (!arr.length) return; const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); if (colr) geo.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); const l = new T.LineSegments(geo, mat); if (mat.isLineDashedMaterial) l.computeLineDistances(); g.add(l); };
    seg(cut, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: this.selOp ? .25 : .95 }), cc);
    seg(hi, new T.LineBasicMaterial({ vertexColors: true }), hc);
    seg(plg, new T.LineBasicMaterial({ color: new T.Color(Theme.css('--acc2')) }));
    seg(rap, new T.LineDashedMaterial({ color: new T.Color(typed ? OPCLR.rapid : (Theme.s.rapid || '#ff8a3d')), dashSize: 2.5, gapSize: 2, transparent: true, opacity: .85 }));
  },
  // ---------- tool 3D model (origin at tip) ----------
  OPCOL: ['#3d8bff', '#ff8a3d', '#19d3b0', '#c77dff', '#ffd166', '#ff5c8a', '#7bd88f', '#5ad1ff', '#f4a261', '#b5b9ff'],
  stripeTex(base, dark) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, 64, 64); x.strokeStyle = dark; x.lineWidth = 9;
    for (let i = -64; i < 128; i += 21) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 40, 0); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; for (let i = -60; i < 128; i += 21) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 40, 0); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5); return t;
  },
  toolModel(t) {
    const T = THREE, g = new T.Group(), spin = new T.Group(); g.add(spin); g.userData.spin = spin;
    const r = t.d / 2, coatC = { TiAlN: '#6c5f9a', AlTiN: '#40434b', TiN: '#d4a73a', DLC: '#5c7393', CVD: '#40434b', PVD: '#6c5f9a', Insert: '#8a929b', Ruby: '#ff3b5c' }[t.coat] || '#b7c0c8';
    const steel = this.mat(0xd5dce2, { metalness: .85, roughness: .25 }), coat = new T.MeshStandardMaterial({ map: this.stripeTex(coatC, '#15171c'), metalness: .6, roughness: .32 }), dark = this.mat(0x2b3038, { metalness: .6, roughness: .35 });
    const shank = new T.MeshStandardMaterial({ map: this.stripeTex('#cfd6dd', '#9aa4ae'), metalness: .8, roughness: .3 });
    const cyl = (rr, h, z0, m, seg = 32, parent = spin) => { const c = new T.Mesh(new T.CylinderGeometry(rr, rr, h, seg), m); c.rotation.x = Math.PI / 2; c.position.z = z0 + h / 2; parent.add(c); return c; };
    if (LATHE_TYPES.includes(t.type)) { const ins = new T.Mesh(new T.CylinderGeometry(6, 6, 4.8, 4), this.mat(new T.Color(coatC))); ins.rotation.x = Math.PI / 2; ins.position.set(4, 0, 3); g.add(ins); const sh = new T.Mesh(new T.BoxGeometry(25, 25, 120), dark); sh.position.set(14, 0, 64); g.add(sh); g.userData.lathe = true; return g; }
    const fl = +t.fl || 10, stick = Math.max(+t.stick || 30, fl + 1), sd = (+t.sd || t.d) / 2;
    if (t.type === 'ball' || t.type === 'lollipop') { const s = new T.Mesh(new T.SphereGeometry(r, 24, 16), coat); s.position.z = r; spin.add(s); cyl(r, Math.max(.1, fl - r), r, coat); }
    else if (['chamfer', 'spot', 'drill'].includes(t.type)) { const ha = (t.ang || 118) / 2 * DEG, ch = r / Math.tan(ha); const c = new T.Mesh(new T.ConeGeometry(r, ch, 32), coat); c.rotation.x = -Math.PI / 2; c.position.z = ch / 2; spin.add(c); cyl(r, Math.max(.1, fl - ch), ch, coat); }
    else if (t.type === 'probe') { const s = new T.Mesh(new T.SphereGeometry(r, 20, 14), this.mat(0xff3b5c, { metalness: .1, roughness: .2 })); s.position.z = r; g.add(s); cyl(1, stick - r, r, steel, 12, g); cyl(10, 60, stick, dark, 32, g); return g; }
    else if (t.type === 'face') { // shell mill: body + indexable inserts + arbor
      const hb = Math.max(8, Math.min(stick * .62, t.d * .45)), body = this.mat(0x3a4049, { metalness: .7, roughness: .38 }), insM = this.mat(new T.Color(coatC === '#8a929b' ? '#c9a94a' : coatC), { metalness: .75, roughness: .25 }), gul = this.mat(0x14171c, { metalness: .3, roughness: .7 });
      const bm = new T.Mesh(new T.CylinderGeometry(r * .82, r * .94, hb, 48), body); bm.rotation.x = Math.PI / 2; bm.position.z = hb / 2 + .6; spin.add(bm);
      const n = Math.max(2, Math.round(+t.z || +t.fl || 4)), iw = Math.max(1.6, Math.min(t.d * .2, 12)), ih = Math.max(1.5, iw * .85), it = Math.max(.8, iw * .3);
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, piv = new T.Group(); piv.rotation.z = a; spin.add(piv);
        const ins = new T.Mesh(new T.BoxGeometry(it, iw, ih), insM); ins.position.set(r - it / 2, 0, ih / 2); ins.rotation.y = -.12; piv.add(ins);
        const gp = new T.Mesh(new T.BoxGeometry(r * .32, iw * .9, ih * 1.6), gul); gp.position.set(r * .8, -iw * .75, ih * .8); piv.add(gp); }
      const top = new T.Mesh(new T.CylinderGeometry(r * .3, r * .3, 1.2, 32), steel); top.rotation.x = Math.PI / 2; top.position.z = 1; spin.add(top);
      cyl(Math.max(sd * .6, r * .42), Math.max(.1, stick - hb - .6), hb + .6, steel, 32); }
    else cyl(r, fl, 0, coat);
    if (t.type !== 'face') cyl(sd, stick - fl, fl, shank);
    cyl(Math.max(sd * 1.6, 9), 14, stick, steel, 6); cyl(Math.max(sd * 2.4, 16), 34, stick + 14, dark, 40, g);
    cyl(Math.max(sd * 2.45, 16.2), 1.2, stick + 30, this.mat(new T.Color(Theme.css('--acc'))), 40, g); return g;
  },
  // ---------- simulation ----------
  ncLine(m, i, turn) { const u = UK(), f = v => fmt(v / u, u > 1 ? 4 : 3), Fm = v => u > 1 ? fmt(v / u, 1) : Math.round(v); return turn ? `N${i} ${m.t === 0 ? 'G0' : 'G1'} X${f(m.z * 2)} Z${f(m.x)}${m.t ? ' F' + Fm(m.f || 0) : ''}` : `N${i} ${m.t === 0 ? 'G0' : m.t === 3 ? 'G31' : 'G1'} X${f(m.x)} Y${f(m.y)} Z${f(m.z)}${m.t ? ' F' + Fm(m.f || 0) : ''}`; },
  simStart(opId) {
    if (UI.cam2d && M3.ok) { UI.cam2d = false; UI.setWs('cam'); }
    if (!M3.ok) return toast('Cần thư viện 3D để mô phỏng', 'err');
    const setup = CAMX.setup(), list = [];
    const ops = setup.ops.filter(o => o.on && (!opId || o.id === opId));
    ops.forEach((op, oi) => { const r = CAM.gen(op, setup); if (r.err) return; const ci = setup.ops.indexOf(op); r.moves.forEach(m => list.push({ ...m, T: r.T, op: op.id, oi: ci, rpm: op.rpm || r.T?.rpm || 1000, name: op.name })); });
    if (list.length < 2) return toast('Chưa có đường chạy dao hợp lệ để mô phỏng', 'err');
    this.simStop(true);
    const turn = setup.kind === 'turn', S = turn ? null : CAMX.stock(setup);
    const sim = this.sim = { list, i: 1, u: 0, playing: true, speed: this._speed || 30, turn, S, curT: null, trail: this._trail ?? true, setup };
    let tot = 0; sim.cum = [0]; for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; tot += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / (b.t === 0 ? 8000 : Math.max(b.f || 1000, 1)); sim.cum.push(tot); } sim.total = tot;
    try { sim.coll = COLL.check(setup, list).filter(c => c.kind !== 'travel').sort((a, b) => a.i - b.i); } catch (e) { sim.coll = []; } sim.cn = 0;
    if (S) this.initStock(sim); else this.initBar(sim);
    this.buildTrail(sim);
    this.setTool(list[0].T); sim.pos = { ...list[0] }; this.placeTool();
    this.build(); UI.simBar(true); M3.dirty = true;
  },
  simStop(silent) { if (this.sim) { this.sim = null; if (!silent) { this.build(); UI.simBar(false); } } },
  setTool(T) {
    const sim = this.sim; if (!T || sim.curT === T.id) return; sim.curT = T.id;
    if (sim.toolObj) M3.gCam.remove(sim.toolObj); sim.toolObj = this.toolModel(T); M3.gCam.add(sim.toolObj);
    sim.T = T; sim.prof = this.profFn(T); sim.rad = T.d / 2; sim.cuts = !['probe'].includes(T.type);
  },
  profFn(t) { const r = t.d / 2; if (t.type === 'ball' || t.type === 'lollipop') return d => r - Math.sqrt(Math.max(0, r * r - d * d)); if (t.type === 'bull') { const c = +t.cr || 0; return d => d <= r - c ? 0 : c - Math.sqrt(Math.max(0, c * c - (d - r + c) ** 2)); } if (['chamfer', 'spot', 'drill'].includes(t.type)) { const ta = Math.tan((t.ang || 118) / 2 * DEG); return d => d / ta; } return () => 0; },
  // backplot: executed path in operation colours, remaining path faint
  buildTrail(sim) {
    const T = THREE, n = sim.list.length - 1, pos = new Float32Array(n * 6), col = new Float32Array(n * 6), c = new T.Color(), rap = new T.Color(Theme.s.rapid || '#ff8a3d');
    for (let i = 1; i <= n; i++) { const a = sim.list[i - 1], b = sim.list[i], k = (i - 1) * 6; pos.set([a.x, a.y, a.z, b.x, b.y, b.z], k); const cc = b.t === 0 ? rap : c.set(this.OPCOL[b.oi % this.OPCOL.length]); col.set([cc.r, cc.g, cc.b, cc.r, cc.g, cc.b], k); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setDrawRange(0, 0);
    sim.trailObj = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true }));
    const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(pos, 3));
    sim.todoObj = new T.LineSegments(g2, new T.LineBasicMaterial({ color: 0x8a96a3, transparent: true, opacity: .18 }));
  },
  // material left (blue) / gouge (red) vs. the 3D model, on the simulation grid
  devMap(sim) {
    if (sim._devMap) return sim._devMap; const hf = sim.hf, S = sim.S;
    let H = null; try { if (M3.ok && M3.solids?.length) H = GEN.heightmap(sim.setup, hf.res); } catch (e) { }
    const D = new Float32Array(hf.nx * hf.ny);
    for (let j = 0; j < hf.ny; j++) for (let i = 0; i < hf.nx; i++) { let z = S.z0; if (H) { const ii = Math.min(H.nx - 1, Math.round((S.x0 + i * hf.res - H.x0) / H.res)), jj = Math.min(H.ny - 1, Math.round((S.y0 + j * hf.resY - H.y0) / H.res)), v = H.h[jj * H.nx + ii]; if (v > -1e8) z = v; } D[j * hf.nx + i] = z; }
    if (!H) toast('Chưa có mô hình 3D — so với đáy phôi (xuyên suốt)', 'info', 3500);
    return (sim._devMap = D);
  },
  toggleDev() { this._dev = !this._dev; const s = this.sim; if (!s || s.turn) return; this.updStock(s, true); M3.dirty = true; if (this._dev && s.devStat) toast(`Sai lệch: ${fmt(s.devStat.pct, 0)}% trong dung sai ±0.05 · còn dư tối đa ${fmt(s.devStat.mx, 2)} mm · khoét lố ${fmt(-s.devStat.mn, 2)} mm`, s.devStat.mn < -0.05 ? 'err' : 'info', 6000); },
  applyVis(s) { if (!s) return; if (s.stockObj) s.stockObj.visible = !this._hideStock; if (s.toolObj) s.toolObj.visible = !this._hideTool; M3.dirty = true; },
  updTrail(s) { if (!s.trailObj) return; s.trailObj.visible = s.todoObj.visible = !!s.trail; s.trailObj.geometry.setDrawRange(0, Math.max(0, (s.i - 1) * 2)); },
  initStock(sim) {
    const T = THREE, S = sim.S, W = S.x1 - S.x0, Hh = S.y1 - S.y0, res = Math.max(W, Hh) / 200, nx = Math.ceil(W / res) + 1, ny = Math.ceil(Hh / res) + 1;
    sim.hf = { nx, ny, res: W / (nx - 1), resY: Hh / (ny - 1), h: new Float32Array(nx * ny).fill(S.z1), op: new Int8Array(nx * ny).fill(-1) };
    const nTop = nx * ny, perim = 2 * (nx + ny) - 4, pos = new Float32Array((nTop + perim * 2) * 3), col = new Float32Array(pos.length), idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3; pos[k] = S.x0 + i * sim.hf.res; pos[k + 1] = S.y0 + j * sim.hf.resY; pos[k + 2] = S.z1; }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, b, d, a, d, c); }
    const ring = []; for (let i = 0; i < nx; i++) ring.push(i); for (let j = 1; j < ny; j++) ring.push(j * nx + nx - 1); for (let i = nx - 2; i >= 0; i--) ring.push((ny - 1) * nx + i); for (let j = ny - 2; j > 0; j--) ring.push(j * nx);
    sim.ring = ring; const base = nTop;
    ring.forEach((t, q) => { const kt = (base + q * 2) * 3, kb = kt + 3; pos[kt] = pos[t * 3]; pos[kt + 1] = pos[t * 3 + 1]; pos[kt + 2] = S.z1; pos[kb] = pos[t * 3]; pos[kb + 1] = pos[t * 3 + 1]; pos[kb + 2] = S.z0; });
    for (let q = 0; q < ring.length; q++) { const a = base + q * 2, b = a + 1, c = base + ((q + 1) % ring.length) * 2, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(idx);
    sim.geo = geo; sim.base = base; sim.stockObj = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .5, side: T.DoubleSide }));
    sim.c0 = new T.Color(0xd3dbe2); sim.cols = this.OPCOL.map(c => new T.Color(c).lerp(new T.Color(0xd3dbe2), .35)); sim.dirtyGeo = true; this.updStock(sim, true);
  },
  // turning: bar radius profile R(z), rebuilt as a lathe surface while cutting
  initBar(sim) {
    const st = sim.setup.stock, L = +st.l, fc = +st.face || 1, res = 0.2, n = Math.ceil((L + fc) / res) + 1;
    sim.bar = { z0: fc, res, n, R: new Float32Array(n).fill(st.d / 2), op: new Int8Array(n).fill(-1) };
    sim.stockObj = new THREE.Group(); sim.dirtyGeo = true; this.updBar(sim, true);
  },
  updBar(sim, force) {
    if (!sim.dirtyGeo && !force) return; const T = THREE, b = sim.bar; sim.stockObj.traverse(o => o.geometry?.dispose?.()); sim.stockObj.clear();
    const pts = [new T.Vector2(0.001, b.z0)]; for (let i = 0; i < b.n; i += 2) pts.push(new T.Vector2(Math.max(0.001, b.R[i]), b.z0 - i * b.res)); pts.push(new T.Vector2(0.001, b.z0 - (b.n - 1) * b.res)); pts.reverse(); // ascending height → outward normals (no inside-out look)
    const g = new T.LatheGeometry(pts, 64); g.rotateZ(-Math.PI / 2);
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xf4f6f8, metalness: .12, roughness: .42, side: T.DoubleSide })); sim.stockObj.add(m); sim.barMesh = m; sim.dirtyGeo = false;
  },
  stampTurn(sim, z, r) {
    const b = sim.bar, T = sim.T, nr = Math.max(+T.cr || 0.4, 0.2), w = ['groove', 'part'].includes(T.type) ? T.d : 0;
    const i0 = Math.max(0, Math.floor((b.z0 - (z + nr)) / b.res)), i1 = Math.min(b.n - 1, Math.ceil((b.z0 - (z - w - nr)) / b.res));
    for (let i = i0; i <= i1; i++) {
      const zz = b.z0 - i * b.res; let rr;
      if (w) rr = zz <= z + 1e-6 && zz >= z - w - 1e-6 ? r : r + nr - Math.sqrt(Math.max(0, nr * nr - Math.min(Math.abs(zz - z), Math.abs(zz - z + w)) ** 2));
      else { const dz = zz - z; if (Math.abs(dz) > nr) continue; rr = r + nr - Math.sqrt(nr * nr - dz * dz); }
      if (rr < b.R[i]) { b.R[i] = Math.max(0, rr); sim.dirtyGeo = true; }
    }
  },
  stamp(sim, x, y, z, oi) {
    const hf = sim.hf, S = sim.S, r = sim.rad; if (!sim.cuts || z >= S.z1) return;
    const i0 = Math.max(0, Math.floor((x - r - S.x0) / hf.res)), i1 = Math.min(hf.nx - 1, Math.ceil((x + r - S.x0) / hf.res)), j0 = Math.max(0, Math.floor((y - r - S.y0) / hf.resY)), j1 = Math.min(hf.ny - 1, Math.ceil((y + r - S.y0) / hf.resY));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = S.x0 + i * hf.res - x, dy = S.y0 + j * hf.resY - y, d = Math.hypot(dx, dy); if (d > r) continue; const nh = Math.max(z + sim.prof(d), S.z0), k = j * hf.nx + i; if (nh < hf.h[k] - 1e-4) { hf.h[k] = nh; hf.op[k] = oi; sim.dirtyGeo = true; } }
  },
  stampSeg(sim, a, b) {
    if (!sim.cuts) return;
    if (sim.turn) { if (b.t === 0) return; const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / .2)); for (let k = 1; k <= n; k++) { const t = k / n; this.stampTurn(sim, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); } return; }
    if (b.t === 0 && Math.min(a.z, b.z) >= sim.S.z1) return; const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / Math.max(sim.hf.res * .7, .1)));
    for (let k = 1; k <= n; k++) { const t = k / n; this.stamp(sim, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, b.oi ?? -1); }
  },
  updStock(sim, force) {
    if (sim.turn) return this.updBar(sim, force);
    if (!sim.geo || !sim.dirtyGeo && !force) return; const pos = sim.geo.attributes.position.array, col = sim.geo.attributes.color.array, hf = sim.hf, S = sim.S, dz = Math.max(S.z1 - S.z0, 1), dk = new THREE.Color(0x3a4450);
    const D = this._dev && this.devMap(sim), tol = 0.05, cG = new THREE.Color(0x3ddc97), cB = new THREE.Color(0x2f6bff), cR = new THREE.Color(0xff3b4a), cN = new THREE.Color(0x9aa4ae);
    if (D) { let mx = 0, mn = 0, inT = 0, n = 0; for (let k = 0; k < hf.nx * hf.ny; k++) { const z = hf.h[k], zp = D[k]; pos[k * 3 + 2] = z; const dv = z - zp; let c; if (dv < -tol) { c = cR.clone().lerp(new THREE.Color(0x7a0010), clamp(-dv / 1, 0, 1)); mn = Math.min(mn, dv); } else if (dv > tol) { c = cN.clone().lerp(cB, clamp(dv / 2, .25, 1)); mx = Math.max(mx, dv); } else { c = cG; inT++; } n++; col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; } sim.devStat = { mx, mn, pct: inT / n * 100 }; }
    else for (let k = 0; k < hf.nx * hf.ny; k++) { const z = hf.h[k]; pos[k * 3 + 2] = z; const t = clamp((S.z1 - z) / dz, 0, 1), o = hf.op[k]; const c = o < 0 ? sim.c0 : sim.cols[o % sim.cols.length].clone().lerp(dk, t * .45); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
    sim.ring.forEach((t, q) => { const kt = (sim.base + q * 2) * 3; pos[kt + 2] = hf.h[t]; col[kt] = col[kt + 3] = .62; col[kt + 1] = col[kt + 4] = .67; col[kt + 2] = col[kt + 5] = .72; });
    sim.geo.attributes.position.needsUpdate = true; sim.geo.attributes.color.needsUpdate = true; sim.geo.computeVertexNormals(); sim.dirtyGeo = false;
  },
  placeTool() { const s = this.sim; if (!s?.toolObj) return; s.toolObj.position.set(s.pos.x, s.pos.y, s.pos.z); },
  spin(s, cutting) {
    // tools and the turning bar rotate while the spindle runs (slowed to stay readable)
    const w = Math.min(0.9, (s.list[Math.min(s.i, s.list.length - 1)].rpm || 1000) / 2500) * (cutting ? 1 : .4);
    if (s.turn) { if (s.barMesh) s.barMesh.rotation.x += w; } else if (s.toolObj?.userData.spin) s.toolObj.userData.spin.rotation.z -= w;
  },
  tick() {
    const s = this.sim; if (!s) return;
    if (!s.playing) { this.spin(s, false); M3.dirty = true; return; }
    let budget = s.speed / 60 / 60; // minutes of machine time per frame
    while (budget > 0 && s.i < s.list.length) {
      const a = s.list[s.i - 1], b = s.list[s.i]; this.setTool(b.T);
      const segT = s.cum[s.i] - s.cum[s.i - 1], rem = segT * (1 - s.u);
      if (rem <= budget || segT <= 1e-12) { budget -= rem; this.stampSeg(s, { ...s.pos, t: b.t }, b); s.pos = { x: b.x, y: b.y, z: b.z }; s.i++; s.u = 0; if (s.stepMode) { s.playing = false; s.stepMode = false; break; } }
      else { const u2 = s.u + budget / segT, p = { x: a.x + (b.x - a.x) * u2, y: a.y + (b.y - a.y) * u2, z: a.z + (b.z - a.z) * u2, t: b.t, oi: b.oi }; this.stampSeg(s, { ...s.pos, t: b.t }, p); s.pos = p; s.u = u2; budget = 0; }
    }
    if (s.coll && (typeof CFG === 'undefined' || CFG.stopColl !== false)) { while (s.cn < s.coll.length && s.coll[s.cn].i < s.i) { const c = s.coll[s.cn++]; if (s.playing) { s.playing = false; UI.simBar(true); toast('⛔ Va chạm — dừng mô phỏng: ' + c.msg, 'err', 6000); } } }
    if (s.i >= s.list.length) { s.playing = false; UI.simBar(true); toast('Mô phỏng xong' + (s.coll?.length ? ` · ${s.coll.length} va chạm` : ''), s.coll?.length ? 'err' : 'ok'); }
    this.spin(s, true); this.updStock(s); this.placeTool(); this.updTrail(s); this.applyVis(s); UI.simProgress(s); M3.dirty = true;
    if (!s.playing) UI.simBar(true);
  },
  resetStock(s) { if (s.S) { s.hf.h.fill(s.S.z1); s.hf.op.fill(-1); } else { s.bar.R.fill(s.setup.stock.d / 2); } },
  seekIdx(i) {
    const s = this.sim; if (!s) return; i = clamp(i, 1, s.list.length - 1);
    this.resetStock(s);
    for (let k = 1; k < i; k++) { this.setTool(s.list[k].T); this.stampSeg(s, s.list[k - 1], s.list[k]); }
    s.i = i; s.u = 0; const p = s.list[i - 1]; s.pos = { x: p.x, y: p.y, z: p.z }; this.setTool(s.list[i].T);
    s.dirtyGeo = true; this.updStock(s); this.placeTool(); this.updTrail(s); this.applyVis(s); UI.simProgress(s); M3.dirty = true;
  },
  seek(frac) { const s = this.sim; if (!s) return; const target = frac * s.total; let i = 1; while (i < s.list.length && s.cum[i] < target) i++; this.seekIdx(i); },
  step(d) { const s = this.sim; if (!s) return; s.playing = false; if (d > 0) { if (s.u > 0) { this.seekIdx(s.i + 1); } else { s.stepMode = true; s.playing = true; } } else this.seekIdx(s.i - 1); UI.simBar(true); }
};
CAM.simTick = () => CAMV.tick();
