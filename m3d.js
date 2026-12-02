// EasyCAM — 3D: Three.js scene, ViewCube, orbit, sketch mode, extrude/cut/revolve, face/edge/vertex picking, fillet/chamfer, history, STL/OBJ
'use strict';
const M3 = {
  ok: false, dirty: true, sel: null, hov: null, sketch: null, pending: null, tool: null, solids: [], featKey: '',
  init() {
    const host = $('#v3');
    if (!window.THREE) { host.innerHTML = `<div class="nolib">${icon('warn')}<b>Không tải được thư viện 3D</b><span>Cần mạng để tải Three.js từ CDN. Phần Vẽ 2D, Dao &amp; Gá và NC vẫn dùng được.</span></div>`; return; }
    const T = THREE; this.ok = true;
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); host.append(r.domElement); r.autoClear = false;
    const sc = this.scene = new T.Scene();
    this.camP = new T.PerspectiveCamera(40, 1, 0.1, 20000); this.camO = new T.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);
    [this.camP, this.camO].forEach(c => c.up.set(0, 0, 1)); this.cam = this.camP;
    this.camP.position.set(160, -200, 160);
    sc.add(new T.HemisphereLight(0xdfe8ff, 0x30343a, 0.85));
    const d1 = new T.DirectionalLight(0xffffff, 0.85); d1.position.set(120, -160, 260); sc.add(d1);
    const d2 = new T.DirectionalLight(0x9fc4ff, 0.35); d2.position.set(-200, 150, 80); sc.add(d2);
    this.gGrid = new T.Group(); this.gModel = new T.Group(); this.gHl = new T.Group(); this.gSketch = new T.Group(); this.gCam = new T.Group();
    sc.add(this.gGrid, this.gModel, this.gHl, this.gSketch, this.gCam);
    this.buildGrid();
    const C = this.controls = new T.OrbitControls(this.camP, r.domElement);
    C.enableDamping = true; C.dampingFactor = 0.12; C.screenSpacePanning = true; C.target.set(50, 30, 0);
    C.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.PAN };
    C.addEventListener('change', () => this.dirty = true);
    this.buildCube();
    new ResizeObserver(() => this.resize()).observe(host);
    this.bindPick(r.domElement);
    Bus.on('change', () => { this.rebuild(); UI.ws === 'm3d' && UI.rightCards(); });
    Bus.on('theme', () => { this.applyTheme(); });
    this.applyTheme(); this.rebuild(); this.fit();
    const loop = () => { requestAnimationFrame(loop); if (!['m3d', 'cam'].includes(UI.ws)) return; this.controls.update(); CAM.simTick?.(); if (this.dirty) { this.render(); this.dirty = false; } };
    loop();
  },
  applyTheme() {
    if (!this.ok) return; const bg = new THREE.Color(Theme.css('--canvas') || '#0b0f13'); this.scene.background = bg;
    this.matGrid && this.matGrid.color.set(Theme.css('--grid2')); this.matGrid2 && this.matGrid2.color.set(Theme.css('--grid'));
    this.dirty = true;
  },
  resize() {
    if (!this.ok) return; const host = $('#v3'), w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.camP.aspect = w / h; this.camP.updateProjectionMatrix(); this.updOrtho(); this.dirty = true;
  },
  updOrtho() {
    const host = $('#v3'), a = host.clientWidth / Math.max(1, host.clientHeight), d = this.camP.position.distanceTo(this.controls.target), hh = d * Math.tan(20 * DEG);
    Object.assign(this.camO, { left: -hh * a, right: hh * a, top: hh, bottom: -hh }); this.camO.updateProjectionMatrix();
  },
  render() {
    const r = this.renderer, host = $('#v3'), w = host.clientWidth, h = host.clientHeight;
    r.setViewport(0, 0, w, h); r.setScissorTest(false); r.clear(); r.render(this.scene, this.cam);
    // view cube in corner
    const cz = { S: .75, M: 1, L: 1.35 }[(typeof CFG !== 'undefined' && CFG.cube) || 'M'] || 1, S = (UI.ws === 'cam' ? Math.min(64, w * .16) : Math.min(84, w * .2)) * cz; r.clearDepth(); r.setScissorTest(true); r.setScissor(w - S - 8, h - S - 8, S, S); r.setViewport(w - S - 8, h - S - 8, S, S);
    const dir = new THREE.Vector3().subVectors(this.cam.position, this.controls.target).normalize();
    this.cubeCam.position.copy(dir.multiplyScalar(4)); this.cubeCam.up.copy(this.cam.up); this.cubeCam.lookAt(0, 0, 0);
    r.render(this.cubeScene, this.cubeCam); r.setScissorTest(false);
    this.cubeRect = { x: w - S - 8, y: 8, s: S };
  },
  buildGrid() {
    const T = THREE, g = this.gGrid; g.clear();
    this.matGrid2 = new T.LineBasicMaterial({ color: 0x1a222b, transparent: true, opacity: .9 });
    this.matGrid = new T.LineBasicMaterial({ color: 0x26313c });
    const mk = (size, step, mat) => { const p = []; for (let x = -size; x <= size + 1e-9; x += step) { p.push(x, -size, 0, x, size, 0, -size, x, 0, size, x, 0); } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return new T.LineSegments(geo, mat); };
    g.add(mk(300, 10, this.matGrid2), mk(300, 50, this.matGrid)); g.visible = typeof CFG === "undefined" || CFG.grid !== false;
    const ax = (to, col) => { const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), to]); return new T.Line(geo, new T.LineBasicMaterial({ color: col })); };
    g.add(ax(new T.Vector3(60, 0, 0), 0xff4d5a), ax(new T.Vector3(0, 60, 0), 0x4fdc84), ax(new T.Vector3(0, 0, 60), 0x3d8bff));
    // faint XZ / YZ planes
    const plane = (rot, col) => { const m = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .045, side: T.DoubleSide, depthWrite: false })); m.rotation.set(...rot); m.position.set(rot[1] ? 0 : 40, rot[0] && !rot[1] ? 0 : 40, 40); return m; };
    const pXZ = plane([Math.PI / 2, 0, 0], 0x4fdc84); pXZ.position.set(40, 0, 40); const pYZ = plane([0, Math.PI / 2, 0], 0xff4d5a); pYZ.position.set(0, 40, 40);
  },
  buildCube() {
    const T = THREE; this.cubeScene = new T.Scene(); this.cubeCam = new T.OrthographicCamera(-1.6, 1.6, 1.6, -1.6, 0.1, 10); this.cubeCam.up.set(0, 0, 1);
    const lab = (t, rot = 0) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#2b3542'); g.addColorStop(1, '#1b222b'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#5b6b7c'; x.lineWidth = 6; x.strokeRect(3, 3, 122, 122); x.translate(64, 64); x.rotate(rot); x.fillStyle = '#e8edf2'; x.font = '700 24px "Be Vietnam Pro",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 2); const tx = new T.CanvasTexture(c); return new T.MeshBasicMaterial({ map: tx }); };
    this.cubeFaces = ['right', 'left', 'back', 'front', 'top', 'bottom'];
    const mats = [lab('PHẢI', 0), lab('TRÁI', 0), lab('SAU', Math.PI), lab('TRƯỚC', 0), lab('TRÊN', 0), lab('DƯỚI', Math.PI)];
    // BoxGeometry face UV orientation: +X/-X/+Y/-Y texture up = +Z for side faces when Z is up? adjust by rotating geometry
    const geo = new T.BoxGeometry(2, 2, 2); geo.rotateX(Math.PI / 2);
    // after rotateX: +Y face → +Z, -Y → -Z, +Z → -Y, -Z → +Y. Reassign materials by group order
    const order = [0, 1, 4, 5, 3, 2]; // groups: +X,-X,+Y(old)->top,-Y(old)->bottom,+Z(old)->front(-Y),-Z(old)->back(+Y)
    const m2 = [mats[0], mats[1], mats[4], mats[5], mats[3], mats[2]];
    this.cubeMap = ['right', 'left', 'top', 'bottom', 'front', 'back'];
    this.cube = new T.Mesh(geo, m2); this.cubeScene.add(this.cube);
    const e = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineBasicMaterial({ color: 0x8fa3b8 })); this.cubeScene.add(e);
  },
  setView(v) {
    if (!this.ok) return; const C = this.controls, t = C.target, d = Math.max(this.cam.position.distanceTo(t), 50);
    const dirs = { front: [0, -1, 0], back: [0, 1, 0], right: [1, 0, 0], left: [-1, 0, 0], top: [0, 0.0001, 1], bottom: [0, 0.0001, -1], iso: [1, -1, 0.9] };
    const k = new THREE.Vector3(...dirs[v]).normalize().multiplyScalar(d);
    this.animCam(t.clone().add(k), t.clone());
  },
  animCam(pos, target, ms = 380) {
    const p0 = this.cam.position.clone(), t0 = this.controls.target.clone(), st = performance.now();
    const step = () => { const k = clamp((performance.now() - st) / ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
      this.camP.position.lerpVectors(p0, pos, e); this.controls.target.lerpVectors(t0, target, e); this.camO.position.copy(this.camP.position); this.updOrtho(); this.dirty = true;
      if (k < 1) requestAnimationFrame(step); };
    step();
  },
  toggleProj(force) {
    if (!this.ok) return; const ortho = force ?? this.cam === this.camP;
    this.camO.position.copy(this.camP.position); this.updOrtho();
    this.cam = ortho ? this.camO : this.camP; this.controls.object = this.cam; this.camO.zoom = 1; this.camO.updateProjectionMatrix();
    if (ortho) { // keep ortho in sync with orbit changes
      this.controls.object = this.camP; this._sync ||= () => { this.camO.position.copy(this.camP.position); this.camO.quaternion.copy(this.camP.quaternion); this.updOrtho(); };
      this.controls.addEventListener('change', this._sync); this._sync();
    } else if (this._sync) this.controls.removeEventListener('change', this._sync);
    this.dirty = true; UI.syncTools(); toast(ortho ? 'Góc nhìn trực giao' : 'Góc nhìn phối cảnh');
  },
  bbox(objs) { const b = new THREE.Box3(); (objs || this.gModel.children).forEach(o => b.expandByObject(o)); return b; },
  fit(group) {
    if (!this.ok) return; const b = this.bbox(group); if (b.isEmpty()) b.set(new THREE.Vector3(-50, -50, 0), new THREE.Vector3(50, 50, 20));
    const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()).length();
    const dir = new THREE.Vector3().subVectors(this.camP.position, this.controls.target).normalize();
    this.animCam(c.clone().add(dir.multiplyScalar(sz * 1.5 + 20)), c);
  },
  // ---------- features → solids ----------
  basis(sk) {
    const T = THREE, o = new T.Vector3(sk.o?.x || 0, sk.o?.y || 0, sk.o?.z || 0);
    const pl = { XY: [[1, 0, 0], [0, 1, 0]], XZ: [[1, 0, 0], [0, 0, 1]], YZ: [[0, 1, 0], [0, 0, 1]] }[sk.plane];
    const u = new T.Vector3(...(pl ? pl[0] : sk.u)), v = new T.Vector3(...(pl ? pl[1] : sk.v)), n = new T.Vector3().crossVectors(u, v).normalize();
    return { o, u, v, n, m: new T.Matrix4().makeBasis(u, v, n).setPosition(o) };
  },
  shapes(sk) {
    const T = THREE, loops = sk.loops.map(l => l.circle ? { ...l, pts: arcPts(l.circle.c, l.circle.r, 0, TAU, 0.02).slice(0, -1) } : l);
    loops.forEach(l => { l.area = Math.abs(polyArea(l.pts)); });
    loops.forEach(l => { l.depth = loops.filter(o => o !== l && o.area > l.area && ptInPoly(l.pts[0], o.pts)).length; });
    const mkPath = (l, P) => { if (l.circle) { P.absarc(l.circle.c.x, l.circle.c.y, l.circle.r, 0, TAU, false); } else { l.pts.forEach((p, i) => i ? P.lineTo(p.x, p.y) : P.moveTo(p.x, p.y)); P.closePath(); } return P; };
    const outs = loops.filter(l => l.depth % 2 === 0);
    return outs.map(o => { const S = mkPath(o, new T.Shape()); loops.filter(h => h.depth === o.depth + 1 && ptInPoly(h.pts[0], o.pts)).forEach(h => S.holes.push(mkPath(h, new T.Path()))); return S; });
  },
  featGeom(f) {
    const T = THREE;
    if (f.type === 'mesh') { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(f.pos, 3)); return g; }
    const B = this.basis(f.sketch), shapes = this.shapes(f.sketch); if (!shapes.length) return null;
    let g;
    if (f.type === 'revolve') {
      const loop = f.sketch.loops.find(l => !l.circle) || f.sketch.loops[0]; let pts = loop.circle ? arcPts(loop.circle.c, loop.circle.r, 0, TAU, .05) : loop.pts.concat([loop.pts[0]]);
      g = new T.LatheGeometry(pts.map(p => new T.Vector2(Math.abs(p.x), p.y)), 72, 0, (f.angle || 360) * DEG).toNonIndexed();
      g.applyMatrix4(B.m); return g;
    }
    const cut = f.type === 'cut', d = Math.max(0.01, +f.dist || 1), fr = Math.min(+f.fillet || 0, +f.chamfer || 0) ? 0 : (+f.fillet || +f.chamfer || 0);
    const bt = Math.min(fr, d / 2 - 0.01);
    const opts = { depth: Math.max(0.01, d - 2 * Math.max(0, bt)), curveSegments: 48, bevelEnabled: bt > 0, bevelThickness: bt, bevelSize: bt, bevelOffset: -bt, bevelSegments: (+f.fillet > 0) ? 6 : 1 };
    g = new T.ExtrudeGeometry(shapes, opts); if (g.index) g = g.toNonIndexed();
    let z0 = f.dir === -1 ? -d : f.dir === 0 ? -d / 2 : 0; g.translate(0, 0, z0 + Math.max(0, bt));
    if (cut) { // extend the cut past its sketch plane so the faces never sit coplanar
      const pos = g.attributes.position; const top = f.dir === -1 ? 0 : d, bot = f.dir === -1 ? -d : 0;
      for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i); if (f.dir === -1 && Math.abs(z - top) < 1e-6) pos.setZ(i, top + 0.05); if (f.dir === 1 && Math.abs(z - bot) < 1e-6) pos.setZ(i, bot - 0.05); }
    }
    g.applyMatrix4(B.m); return g;
  },
  rebuild(force) {
    if (!this.ok) return; const key = JSON.stringify(P.feats); if (!force && key === this.featKey) return; this.featKey = key;
    const T = THREE; this.gModel.clear(); this.gHl.clear(); this.sel = null; this.hov = null;
    const solids = []; const errs = [];
    for (const f of P.feats) {
      if (!f.on) continue;
      try {
        const g = this.featGeom(f); if (!g) continue; const pos = g.attributes.position.array;
        if (f.type === 'cut' || f.op === 'cut') {
          const bb = new T.Box3().setFromBufferAttribute(g.attributes.position);
          for (const s of solids) { if (!s.bb.intersectsBox(bb)) continue; s.pos = CSG.subtract(s.pos, pos); s.bb = this.bbOf(s.pos); s.fids.push(f.id); }
        } else solids.push({ pos: new Float32Array(pos), bb: this.bbOf(pos), fids: [f.id], fid: f.id });
      } catch (e) { console.error(e); errs.push(f.name); }
    }
    if (errs.length) toast('Không dựng được: ' + errs.join(', '), 'err');
    this.solids = solids;
    const mat = new T.MeshStandardMaterial({ color: 0xb8c2cc, metalness: 0.35, roughness: 0.42, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const em = new T.LineBasicMaterial({ color: 0x1b2229 }); this.matSolid = mat; this.matEdge = em;
    solids.forEach(s => {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3)); g.computeVertexNormals();
      const m = new T.Mesh(g, mat); m.userData = { fid: s.fid, fids: s.fids }; this.gModel.add(m);
      const eg = this.cleanEdges(s.pos, 25); const el = new T.LineSegments(eg, em); el.userData = { edges: true, fid: s.fid, mesh: m }; m.userData.edges = el; this.gModel.add(el);
    });
    this.applyShade(); this.dirty = true; Bus.emit('model');
  },
  // shading: solid / ghost (see-through) / wire — sketch mode defaults to ghost so the sketch stays readable
  shadeMode() { return this.shade || (this.sketch ? 'ghost' : 'solid'); },
  applyShade() {
    const m = this.matSolid; if (!m) return; const k = this.shadeMode();
    m.transparent = k !== 'solid'; m.opacity = k === 'ghost' ? .22 : 1; m.depthWrite = k === 'solid'; m.needsUpdate = true;
    if (this.matEdge) this.matEdge.color.set(k === 'solid' ? 0x1b2229 : Theme.css('--ink') || 0xdde3ea);
    this.gModel.children.forEach(o => { if (o.isMesh) o.visible = k !== 'wire'; }); this.dirty = true;
  },
  cycleShade() { const L = ['solid', 'ghost', 'wire'], k = this.shadeMode(); this.shade = L[(L.indexOf(k) + 1) % 3]; this.applyShade(); toast({ solid: 'Tô bóng', ghost: 'Trong suốt', wire: 'Khung dây' }[this.shade]); },
  // feature edges that ignore CSG slivers and T-junctions (THREE.EdgesGeometry draws them as stray fans / grid lines)
  cleanEdges(pos, angDeg) {
    const T = THREE, nt = pos.length / 9, cosA = Math.cos(angDeg * Math.PI / 180), N = [], A = [], q = 1e3, out = [];
    for (let t = 0; t < nt; t++) { const i = t * 9, ux = pos[i + 3] - pos[i], uy = pos[i + 4] - pos[i + 1], uz = pos[i + 5] - pos[i + 2], vx = pos[i + 6] - pos[i], vy = pos[i + 7] - pos[i + 1], vz = pos[i + 8] - pos[i + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); A.push(l / 2); N.push(l > 1e-12 ? [nx / l, ny / l, nz / l] : [0, 0, 0]); }
    // group triangle edges by their infinite line
    const lines = new Map();
    for (let t = 0; t < nt; t++) {
      if (A[t] < 1e-6) continue; const i = t * 9;
      for (let k = 0; k < 3; k++) {
        const a = [pos[i + k * 3], pos[i + k * 3 + 1], pos[i + k * 3 + 2]], b = [pos[i + ((k + 1) % 3) * 3], pos[i + ((k + 1) % 3) * 3 + 1], pos[i + ((k + 1) % 3) * 3 + 2]];
        let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const L = Math.hypot(...d); if (L < 1e-6) continue; d = d.map(x => x / L);
        if (d[0] < -1e-9 || (Math.abs(d[0]) < 1e-9 && (d[1] < -1e-9 || (Math.abs(d[1]) < 1e-9 && d[2] < 0)))) d = d.map(x => -x);
        const s0 = a[0] * d[0] + a[1] * d[1] + a[2] * d[2], s1 = b[0] * d[0] + b[1] * d[1] + b[2] * d[2], o = [a[0] - s0 * d[0], a[1] - s0 * d[1], a[2] - s0 * d[2]];
        const key = d.map(x => Math.round(x * q)).join(',') + '|' + o.map(x => Math.round(x * 100)).join(',');
        (lines.get(key) || lines.set(key, []).get(key)).push({ t, lo: Math.min(s0, s1), hi: Math.max(s0, s1), d, o });
      }
    }
    for (const segs of lines.values()) {
      // split the line at every endpoint, then test each piece: draw where the faces on it disagree (crease) or only one side exists (border)
      const cuts = [...new Set(segs.flatMap(e => [+e.lo.toFixed(4), +e.hi.toFixed(4)]))].sort((x, y) => x - y), d = segs[0].d, o = segs[0].o;
      for (let k = 1; k < cuts.length; k++) {
        const m = (cuts[k - 1] + cuts[k]) / 2; if (cuts[k] - cuts[k - 1] < 1e-4) continue;
        const fs = segs.filter(e => e.lo <= m && e.hi >= m).map(e => N[e.t]); if (!fs.length) continue;
        let crease = fs.length === 1; for (let i = 0; i < fs.length && !crease; i++) for (let j = i + 1; j < fs.length; j++) { const c = fs[i][0] * fs[j][0] + fs[i][1] * fs[j][1] + fs[i][2] * fs[j][2]; if (c < cosA) { crease = true; break; } }
        if (crease) out.push(o[0] + d[0] * cuts[k - 1], o[1] + d[1] * cuts[k - 1], o[2] + d[2] * cuts[k - 1], o[0] + d[0] * cuts[k], o[1] + d[1] * cuts[k], o[2] + d[2] * cuts[k]);
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3)); return g;
  },
  bbOf(pos) { const b = new THREE.Box3(); for (let i = 0; i < pos.length; i += 3) b.expandByPoint(new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2])); return b; },
  meshes() { return this.gModel.children.filter(o => o.isMesh); },
  // all triangles of the model (world) as flat array — used by CAM heightmaps
  allTris() { let n = 0; this.solids.forEach(s => n += s.pos.length); const o = new Float32Array(n); let k = 0; this.solids.forEach(s => { o.set(s.pos, k); k += s.pos.length; }); return o; },
  modelBox() { if (!this.ok || !this.solids.length) return null; const b = new THREE.Box3(); this.solids.forEach(s => b.union(s.bb)); return { x0: b.min.x, y0: b.min.y, z0: b.min.z, x1: b.max.x, y1: b.max.y, z1: b.max.z }; },
  // ---------- picking ----------
  pxWorld(dist) { const h = $('#v3').clientHeight || 1; return this.cam.isOrthographicCamera ? (this.camO.top - this.camO.bottom) / this.camO.zoom / h : 2 * dist * Math.tan(this.camP.fov * DEG / 2) / h; },
  bindPick(el) {
    const T = THREE, ray = new T.Raycaster(); let down = null;
    const ndc = e => { const r = el.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1, sx: e.clientX - r.left, sy: e.clientY - r.top }; };
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, b: e.button }; });
    el.addEventListener('pointermove', e => {
      const n = ndc(e);
      if (this.sketch) { this.skMove(n); return; }
      if (UI.ws !== 'm3d') return;
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
      this.hov = this.pickAt(n, ray); this.showHl(); UI.hoverInfo(this.hov);
    });
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || down.b !== 0) { down = null; return; }
      down = null; const n = ndc(e);
      // view cube click
      const cr = this.cubeRect; if (cr && n.sx > cr.x && n.sy < cr.y + cr.s && n.sy > cr.y) {
        const cx = ((n.sx - cr.x) / cr.s) * 2 - 1, cy = -((n.sy - cr.y) / cr.s) * 2 + 1; ray.setFromCamera({ x: cx, y: cy }, this.cubeCam);
        const h = ray.intersectObject(this.cube)[0]; if (h) this.setView(this.cubeMap[h.face.materialIndex]); return;
      }
      if (this.sketch) { this.skClick(n); return; }
      if (UI.ws !== 'm3d' && UI.ws !== 'cam') return;
      this.sel = this.pickAt(n, ray); this.showHl(); UI.selInfo3(this.sel);
      Bus.emit('pick3', this.sel);
    });
  },
  pickAt(n, ray) {
    ray.setFromCamera(n, this.cam);
    const hits = ray.intersectObjects(this.meshes(), false); const hit = hits[0];
    const dist = hit ? hit.distance : this.cam.position.distanceTo(this.controls.target);
    const px = this.pxWorld(dist);
    // vertex / edge candidates
    let bv = null, be = null;
    for (const m of this.meshes()) {
      const el = m.userData.edges, a = el.geometry.attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), cp = new THREE.Vector3(), cs = new THREE.Vector3();
      for (let i = 0; i < a.count; i += 2) {
        A.fromBufferAttribute(a, i); B.fromBufferAttribute(a, i + 1);
        const d2 = ray.ray.distanceSqToSegment(A, B, cp, cs); const thr = this.pxWorld(ray.ray.origin.distanceTo(cs)) * 7;
        if (d2 > thr * thr) continue;
        if (hit && cp.distanceTo(ray.ray.origin) > hit.distance + px * 4) continue; // hidden behind a face
        if (!be || d2 < be.d) be = { kind: 'edge', mesh: m, a: A.clone(), b: B.clone(), d: d2 };
        for (const Q of [A, B]) { const dv = ray.ray.distanceSqToPoint(Q), tv = this.pxWorld(ray.ray.origin.distanceTo(Q)) * 9; if (dv < tv * tv && (!bv || dv < bv.d)) bv = { kind: 'vertex', mesh: m, p: Q.clone(), d: dv }; }
      }
    }
    const best = bv || be;
    if (best) { best.fid = best.mesh.userData.fid; return best; }
    if (!hit) return null;
    const reg = this.faceRegion(hit.object, hit.faceIndex);
    return { kind: 'face', mesh: hit.object, fid: hit.object.userData.fid, tris: reg.tris, n: reg.n, d: reg.d, p: hit.point.clone() };
  },
  faceRegion(mesh, fi) {
    const pos = mesh.geometry.attributes.position.array, ud = mesh.userData;
    if (!ud.tn) { // per-triangle normals + edge adjacency
      const nt = pos.length / 9; ud.tn = new Float32Array(nt * 4); const ek = new Map(), key = i => `${Math.round(pos[i] * 1e3)},${Math.round(pos[i + 1] * 1e3)},${Math.round(pos[i + 2] * 1e3)}`;
      ud.adj = Array.from({ length: nt }, () => []);
      for (let t = 0; t < nt; t++) {
        const i = t * 9, a = [pos[i], pos[i + 1], pos[i + 2]], b = [pos[i + 3], pos[i + 4], pos[i + 5]], c = [pos[i + 6], pos[i + 7], pos[i + 8]];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
        ud.tn.set([...n, n[0] * a[0] + n[1] * a[1] + n[2] * a[2]], t * 4);
        const ks = [key(i), key(i + 3), key(i + 6)];
        for (let k = 0; k < 3; k++) { const e = [ks[k], ks[(k + 1) % 3]].sort().join('|'); if (ek.has(e)) { const o = ek.get(e); ud.adj[t].push(o); ud.adj[o].push(t); } else ek.set(e, t); }
      }
    }
    const tn = ud.tn, n0 = [tn[fi * 4], tn[fi * 4 + 1], tn[fi * 4 + 2]], d0 = tn[fi * 4 + 3];
    // the whole planar face = every triangle lying in the same plane (robust to CSG T-junctions and slivers)
    const seen = []; for (let o = 0; o < tn.length / 4; o++) { const dn = tn[o * 4] * n0[0] + tn[o * 4 + 1] * n0[1] + tn[o * 4 + 2] * n0[2]; if (dn > 0.999 && Math.abs(tn[o * 4 + 3] - d0) < 0.02) seen.push(o); }
    return { tris: seen.length ? seen : [fi], n: n0, d: d0 };
  },
  faceLoops(sel) { // boundary loops of a planar face region, world coords
    const pos = sel.mesh.geometry.attributes.position.array, cnt = new Map(), key = i => `${Math.round(pos[i] * 1e3)},${Math.round(pos[i + 1] * 1e3)},${Math.round(pos[i + 2] * 1e3)}`, pt = {};
    for (const t of sel.tris) { const i = t * 9; const ks = [key(i), key(i + 3), key(i + 6)]; [i, i + 3, i + 6].forEach((j, k) => pt[ks[k]] = [pos[j], pos[j + 1], pos[j + 2]]);
      for (let k = 0; k < 3; k++) { const a = ks[k], b = ks[(k + 1) % 3], e = a < b ? a + '|' + b : b + '|' + a; const c = cnt.get(e); cnt.set(e, c ? { n: c.n + 1 } : { n: 1, a, b }); } }
    const nxt = new Map(); for (const v of cnt.values()) if (v.n === 1) { (nxt.get(v.a) || nxt.set(v.a, []).get(v.a)).push(v.b); (nxt.get(v.b) || nxt.set(v.b, []).get(v.b)).push(v.a); }
    const used = new Set(), loops = [];
    for (const s of nxt.keys()) {
      if (used.has(s)) continue; const loop = [s]; used.add(s); let prev = null, cur = s;
      for (let g = 0; g < 100000; g++) { const n = (nxt.get(cur) || []).find(x => x !== prev && !used.has(x)); if (!n) break; used.add(n); loop.push(n); prev = cur; cur = n; }
      if (loop.length > 2) loops.push(loop.map(k => pt[k]));
    }
    return loops;
  },
  showHl() {
    const T = THREE; this.gHl.clear();
    const add = (s, col, op) => {
      if (!s) return;
      if (s.kind === 'face') { const pos = s.mesh.geometry.attributes.position.array, out = []; for (const t of s.tris) for (let k = 0; k < 9; k++) out.push(pos[t * 9 + k] + s.n[k % 3] * 0.02); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3)); this.gHl.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false }))); }
      if (s.kind === 'edge') { const g = new T.BufferGeometry().setFromPoints([s.a, s.b]); this.gHl.add(new T.Line(g, new T.LineBasicMaterial({ color: col, linewidth: 3 }))); const tube = new T.Mesh(new T.CylinderGeometry(.35, .35, s.a.distanceTo(s.b), 8), new T.MeshBasicMaterial({ color: col })); tube.position.copy(s.a).lerp(s.b, .5); tube.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), s.b.clone().sub(s.a).normalize()); this.gHl.add(tube); }
      if (s.kind === 'vertex') { const m = new T.Mesh(new T.SphereGeometry(1.1, 16, 12), new T.MeshBasicMaterial({ color: col })); m.position.copy(s.p); this.gHl.add(m); }
    };
    const acc = Theme.css('--acc'), acc2 = Theme.css('--acc2');
    add(this.sel, acc, .45); if (this.hov && this.hov !== this.sel) add(this.hov, acc2, .25);
    this.dirty = true;
  },
  // ---------- sketch mode ----------
  startSketch(plane) {
    if (!this.ok) return;
    let sk;
    if (plane === 'face') {
      if (!this.sel || this.sel.kind !== 'face') return toast('Chọn một mặt phẳng của khối trước', 'err');
      const n = new THREE.Vector3(...this.sel.n), up = Math.abs(n.z) > .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
      const u = new THREE.Vector3().crossVectors(up, n).normalize(), v = new THREE.Vector3().crossVectors(n, u).normalize(); const o = n.clone().multiplyScalar(this.sel.d);
      sk = { plane: 'face', o: { x: o.x, y: o.y, z: o.z }, u: u.toArray(), v: v.toArray(), loops: [] };
    } else sk = { plane, o: { x: 0, y: 0, z: 0 }, loops: [] };
    this.sketch = { sk, B: this.basis(sk), cur: null, tool: 'sk_line', cursor: null };
    this.savedCam = { p: this.camP.position.clone(), t: this.controls.target.clone(), ortho: this.cam === this.camO };
    const B = this.sketch.B, d = 220; this.toggleProj(true); this.animCam(B.o.clone().add(B.n.clone().multiplyScalar(d)), B.o.clone());
    this.camP.up.copy(B.v); this.camO.up.copy(B.v);
    this.controls.enableRotate = false; this.controls.mouseButtons.LEFT = -1; this.controls.touches.ONE = -1;
    this.shade = null; this.applyShade(); this.drawSketch(); UI.setLeft(); UI.rightCards(); UI.hud(); UI.vtools(); UI.prompt('Phác thảo: chọn công cụ Đường/Chữ nhật/Tròn rồi chạm vào lưới · nhập x,y để chính xác');
  },
  endSketch(keep) {
    if (!this.sketch) return; const sk = this.sketch.sk;
    if (keep) { if (!sk.loops.length) toast('Phác thảo chưa có biên dạng kín nào', 'err'); else { this.pending = sk; toast(`Phác thảo có ${sk.loops.length} biên dạng kín — chọn Đùn, Cắt hoặc Xoay`, 'ok', 3800); } }
    this.sketch = null; this.gSketch.clear(); this.shade = null; this.applyShade(); UI.vtools();
    this.camP.up.set(0, 0, 1); this.camO.up.set(0, 0, 1); this.controls.enableRotate = true; this.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE; this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    if (this.savedCam) { this.animCam(this.savedCam.p, this.savedCam.t); if (!this.savedCam.ortho) this.toggleProj(false); }
    UI.setLeft(); UI.rightCards(); UI.prompt('');
  },
  skStep() { return gridNice(this.pxWorld(220) * 12); },
  skUV(n) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(n, this.cam); const B = this.sketch.B;
    const pl = new THREE.Plane(B.n, -B.n.dot(B.o)), p = new THREE.Vector3(); if (!ray.ray.intersectPlane(pl, p)) return null;
    const d = p.sub(B.o); let uv = { x: d.dot(B.u), y: d.dot(B.v) };
    const tol = this.pxWorld(220) * 12; let snapped = false;
    for (const l of this.sketch.sk.loops.concat(this.sketch.cur ? [{ pts: this.sketch.cur.pts }] : [])) for (const q of (l.pts || (l.circle ? [l.circle.c] : []))) if (V.dist(q, uv) < tol) { uv = { ...q }; snapped = true; }
    if (!snapped) { const g = this.skStep(); uv = { x: Math.round(uv.x / g) * g, y: Math.round(uv.y / g) * g }; }
    return uv;
  },
  skMove(n) { const uv = this.skUV(n); if (!uv) return; this.sketch.cursor = uv; UI.coords(uv); this.drawSketch(); },
  skClick(n) { const uv = this.skUV(n); if (uv) this.skPoint(uv); },
  skPoint(uv) {
    const S = this.sketch, t = S.tool;
    if (t === 'sk_line') {
      if (!S.cur) S.cur = { pts: [uv] };
      else if (S.cur.pts.length > 2 && V.dist(uv, S.cur.pts[0]) < 1e-6) { S.sk.loops.push({ pts: S.cur.pts }); S.cur = null; toast('Đã đóng biên dạng', 'ok'); }
      else if (V.dist(uv, S.cur.pts[S.cur.pts.length - 1]) > 1e-9) S.cur.pts.push(uv);
    } else if (t === 'sk_rect') {
      if (!S.cur) S.cur = { a: uv }; else { const a = S.cur.a; if (Math.abs(a.x - uv.x) > 1e-6 && Math.abs(a.y - uv.y) > 1e-6) S.sk.loops.push({ pts: [a, { x: uv.x, y: a.y }, uv, { x: a.x, y: uv.y }] }); S.cur = null; }
    } else if (t === 'sk_circle') {
      if (!S.cur) S.cur = { c: uv }; else { const r = V.dist(S.cur.c, uv); if (r > 1e-6) S.sk.loops.push({ circle: { c: S.cur.c, r } }); S.cur = null; }
    } else if (t === 'sk_poly') {
      if (!S.cur) S.cur = { c: uv }; else { const r = V.dist(S.cur.c, uv), a0 = V.ang(S.cur.c, uv), n = CAD.params.polySides; if (r > 1e-6) S.sk.loops.push({ pts: [...Array(n)].map((_, i) => V.polar(S.cur.c, r, a0 + i * TAU / n)) }); S.cur = null; }
    }
    this.drawSketch(); UI.rightCards();
  },
  skTyped(str) {
    const S = this.sketch; let m;
    if ((m = str.match(/^(-?[\d.]+)\s*[, ]\s*(-?[\d.]+)$/))) { this.skPoint({ x: +m[1], y: +m[2] }); return; }
    if ((m = str.match(/^@\s*(-?[\d.]+)\s*[, ]\s*(-?[\d.]+)$/))) { const b = S.cur?.pts?.[S.cur.pts.length - 1] || S.cur?.a || S.cur?.c || { x: 0, y: 0 }; this.skPoint({ x: b.x + +m[1], y: b.y + +m[2] }); return; }
    if ((m = str.match(/^-?[\d.]+$/)) && S.cur?.c) { const r = Math.abs(+str); this.skPoint({ x: S.cur.c.x + r, y: S.cur.c.y }); return; }
    toast('Nhập x,y hoặc @dx,dy hoặc bán kính', 'err');
  },
  skFrom2D() {
    const { loops } = chainsFrom(P.ents.filter(e => Doc.layer(e.layer).vis && e.type !== 'dim'));
    if (!loops.length) return toast('Bản vẽ 2D chưa có biên dạng kín', 'err');
    loops.forEach(l => this.sketch.sk.loops.push(l.circle ? { circle: l.circle } : { pts: l.pts }));
    this.drawSketch(); UI.rightCards(); toast(`Đã lấy ${loops.length} biên dạng từ bản vẽ 2D`, 'ok');
  },
  drawSketch() {
    const T = THREE, g = this.gSketch; g.clear(); const S = this.sketch; if (!S) return; const B = S.B;
    const w = p => B.o.clone().add(B.u.clone().multiplyScalar(p.x)).add(B.v.clone().multiplyScalar(p.y)).add(B.n.clone().multiplyScalar(0.05));
    const step = this.skStep(), ext = 200, gp = [];
    for (let x = -ext; x <= ext; x += step * 5) gp.push(w({ x, y: -ext }), w({ x, y: ext }), w({ x: -ext, y: x }), w({ x: ext, y: x }));
    g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(gp), new T.LineBasicMaterial({ color: Theme.css('--acc'), transparent: true, opacity: .18 })));
    const pl = new T.Mesh(new T.PlaneGeometry(2 * ext, 2 * ext), new T.MeshBasicMaterial({ color: Theme.css('--acc'), transparent: true, opacity: .05, side: T.DoubleSide, depthWrite: false })); pl.position.copy(B.o); pl.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(B.u, B.v, B.n)); g.add(pl);
    const mat = new T.LineBasicMaterial({ color: Theme.css('--acc2') }), matC = new T.LineDashedMaterial({ color: Theme.css('--acc'), dashSize: 2, gapSize: 1.5 });
    const line = (pts, closed, m = mat) => { const a = pts.map(w); if (closed) a.push(a[0]); const L = new T.Line(new T.BufferGeometry().setFromPoints(a), m); L.computeLineDistances(); g.add(L); };
    S.sk.loops.forEach(l => line(l.circle ? arcPts(l.circle.c, l.circle.r, 0, TAU, .05) : l.pts, !l.circle));
    const c = S.cursor, cur = S.cur;
    if (cur && c) {
      if (cur.pts) line([...cur.pts, c], false, matC);
      if (cur.a) line([cur.a, { x: c.x, y: cur.a.y }, c, { x: cur.a.x, y: c.y }], true, matC);
      if (cur.c && S.tool === 'sk_circle') line(arcPts(cur.c, Math.max(V.dist(cur.c, c), 1e-3), 0, TAU, .05), false, matC);
      if (cur.c && S.tool === 'sk_poly') { const n = CAD.params.polySides, r = V.dist(cur.c, c), a0 = V.ang(cur.c, c); line([...Array(n)].map((_, i) => V.polar(cur.c, r, a0 + i * TAU / n)), true, matC); }
    }
    if (c) { const m = new T.Mesh(new T.SphereGeometry(this.pxWorld(220) * 4, 10, 8), new T.MeshBasicMaterial({ color: Theme.css('--acc2') })); m.position.copy(w(c)); g.add(m); }
    this.dirty = true;
  },
  // ---------- feature commands ----------
  addFeature(type) {
    let sk = this.pending;
    if (this.sketch) { this.endSketch(true); sk = this.pending; }
    if (!sk) {
      const { loops } = chainsFrom(P.ents.filter(e => Doc.layer(e.layer).vis && e.type !== 'dim'));
      if (!loops.length) return toast('Cần một phác thảo có biên dạng kín (Phác thảo → vẽ → Xong) hoặc bản vẽ 2D', 'err');
      sk = { plane: 'XY', o: { x: 0, y: 0, z: 0 }, loops: loops.map(l => l.circle ? { circle: l.circle } : { pts: l.pts }) };
      toast('Dùng các biên dạng kín từ bản vẽ 2D (mặt XY)');
    }
    const names = { extrude: 'Đùn', cut: 'Cắt', revolve: 'Xoay' }, n = P.feats.filter(f => f.type === type).length + 1;
    const f = { id: uid('f'), type, name: `${names[type]} ${n}`, sketch: clone(sk), dist: type === 'cut' ? 5 : 10, dir: type === 'cut' ? -1 : 1, angle: 360, fillet: 0, chamfer: 0, on: true };
    if (type === 'cut' && P.feats.length) { const mb = this.modelBox(); if (mb && sk.plane === 'XY') { f.sketch.o.z = mb.z1; } }
    editSec(names[type], ['feats'], () => P.feats.push(f)); this.pending = null; this.selFeat = f.id; UI.rightCards(); this.fit();
  },
  edgeMod(kind) {
    const s = this.sel; if (!s || s.kind !== 'edge') return toast('Chọn một cạnh của khối trước (chạm vào cạnh)', 'err');
    const fid = s.mesh.userData.fids?.[s.mesh.userData.fids.length - 1], f = P.feats.find(x => x.id === fid);
    if (!f || !['extrude', 'cut'].includes(f.type)) return toast('Cạnh này thuộc khối không hỗ trợ bo/vát', 'err');
    UI.ask(kind === 'fillet' ? 'Bo tròn cạnh (Fillet)' : 'Vát mép (Chamfer)', [{ k: 'r', l: kind === 'fillet' ? 'Bán kính R (mm)' : 'Cạnh vát (mm)', v: 2 }], v => {
      const r = +v.r; if (!(r > 0)) return;
      editSec(kind === 'fillet' ? 'Bo tròn cạnh' : 'Vát mép', ['feats'], () => { const g = P.feats.find(x => x.id === fid); g.fillet = kind === 'fillet' ? r : 0; g.chamfer = kind === 'chamfer' ? r : 0; });
      toast(`${kind === 'fillet' ? 'Bo R' : 'Vát'} ${r} áp dụng cho các cạnh biên của “${f.name}”`, 'ok', 3600); this.selFeat = fid; UI.rightCards();
    });
  },
  // ---------- import / export ----------
  exportSTL() {
    const tris = this.allTris(); if (!tris.length) return toast('Chưa có khối 3D', 'err');
    const n = tris.length / 9, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
    const hdr = 'EasyCAM by Duc Nguyen'; for (let i = 0; i < hdr.length; i++) dv.setUint8(i, hdr.charCodeAt(i));
    dv.setUint32(80, n, true);
    for (let t = 0; t < n; t++) { const i = t * 9, o = 84 + t * 50; const a = tris.subarray(i, i + 3), b = tris.subarray(i + 3, i + 6), c = tris.subarray(i + 6, i + 9);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...nn) || 1;
      nn.forEach((x, k) => dv.setFloat32(o + k * 4, x / l, true)); for (let k = 0; k < 9; k++) dv.setFloat32(o + 12 + k * 4, tris[i + k], true); }
    saveFile((P.name || 'easycam') + '.stl', buf, 'model/stl');
  },
  exportOBJ() {
    const tris = this.allTris(); if (!tris.length) return toast('Chưa có khối 3D', 'err');
    const o = ['# EasyCAM by Đức Nguyễn', 'o part']; for (let i = 0; i < tris.length; i += 3) o.push(`v ${fmt(tris[i], 4)} ${fmt(tris[i + 1], 4)} ${fmt(tris[i + 2], 4)}`);
    for (let t = 0; t < tris.length / 9; t++) o.push(`f ${t * 3 + 1} ${t * 3 + 2} ${t * 3 + 3}`);
    saveFile((P.name || 'easycam') + '.obj', o.join('\n'), 'text/plain');
  },
  importMesh(data, name) {
    let pos = [];
    if (/\.obj$/i.test(name)) {
      const txt = new TextDecoder().decode(data), vs = [];
      txt.split(/\r?\n/).forEach(l => { const p = l.trim().split(/\s+/); if (p[0] === 'v') vs.push([+p[1], +p[2], +p[3]]); if (p[0] === 'f') { const ix = p.slice(1).map(s => { const k = parseInt(s); return k < 0 ? vs.length + k : k - 1; }); for (let i = 1; i + 1 < ix.length; i++) pos.push(...vs[ix[0]], ...vs[ix[i]], ...vs[ix[i + 1]]); } });
    } else {
      const dv = new DataView(data), n = dv.getUint32(80, true);
      if (84 + n * 50 === data.byteLength) { for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) pos.push(dv.getFloat32(84 + t * 50 + 12 + k * 4, true)); }
      else { const txt = new TextDecoder().decode(data); const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g; let m; while ((m = re.exec(txt))) pos.push(+m[1], +m[2], +m[3]); }
    }
    if (!pos.length) return toast('Không đọc được lưới tam giác', 'err');
    pos = pos.map(x => Math.round(x * 1e4) / 1e4);
    editSec('Nhập ' + name, ['feats'], () => P.feats.push({ id: uid('f'), type: 'mesh', name: name.replace(/\.\w+$/, ''), pos, on: true }));
    toast(`Đã nhập ${pos.length / 9} tam giác`, 'ok'); this.fit();
  }
};
function gridNice(target) { if (!(target > 1e-6) || !isFinite(target)) return 1; const e = Math.pow(10, Math.floor(Math.log10(target))); return [1, 2, 5, 10].map(m => m * e).find(v => v >= target); }
