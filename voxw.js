// EasyCAM — voxel stock simulation in a Web Worker: cutting (WASM kernel), collision probes and the smooth surface
// (surface nets + smoothing) all run off the main thread; the main thread only draws. Falls back to the in-page kernel.
'use strict';
function VOXWORKER() {
  let e = null, h = 1, nx = 0, ny = 0, nz = 0, box = null, sh = null, T = null, dirty = true, colBase = [.83, .86, .89], cols = [[.5, .5, .5]], hasModel = false;
  const DEV = { G: [.24, .86, .59], B: [.18, .42, 1], R: [1, .23, .29] };
  const shape = t => { const r = Math.max(.05, (+t.d || 1) / 2), L = Math.max(r, Math.min(+t.fl || t.d * 2.5, +t.stick || 1e9)); if (['ball', 'lollipop'].includes(t.type)) return { r, L, type: 1, cr: 0 }; if (t.type === 'bull') return { r, L, type: 2, cr: Math.min(r, +t.cr || 0) }; if (['chamfer', 'spot', 'drill'].includes(t.type)) { const half = (t.type === 'drill' ? (+t.ang || 118) : (+t.ang || 90)) / 2; return { r, L, type: 3, cr: 1 / Math.tan(half * Math.PI / 180) }; } return { r, L, type: 0, cr: 0 }; };
  function seg(a, b, ax, oi, i, en) { const A = ax || { x: 0, y: 0, z: 1 }, L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / (h * .6)));
    const shR = Math.max(sh.r * .9, (+T.sd || T.d) / 2), hoR = Math.max(shR + 4, ((+T.sd || T.d) * 1.6 + 8) / 2), st = Math.max(sh.L, +T.stick || sh.L * 1.5); let msg = null;
    const up = L > 1e-9 && ((b.x - a.x) * A.x + (b.y - a.y) * A.y + (b.z - a.z) * A.z) / L > .9;
    for (let k = 1; k <= n; k++) { const t = k / n, px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t, pz = a.z + (b.z - a.z) * t;
      if (b.t === 0) { if (!msg && !up && e.probe(px, py, pz, A.x, A.y, A.z, 0, sh.L, sh.r * .95) > 2) msg = en ? 'rapid move into the stock' : 'chạy nhanh G0 xuyên phôi'; continue; }
      if (e.stamp(px, py, pz, A.x, A.y, A.z, sh.r, sh.L, sh.type, sh.cr, oi) > 0) dirty = true;
      if (!msg && (k === n || k % 4 === 0)) { if (st > sh.L + .5 && e.probe(px, py, pz, A.x, A.y, A.z, sh.L + .3, st, shR) > 2) msg = en ? `shank of T${T.num} rubs the stock` : `thân dao T${T.num} cọ phôi`; else if (e.probe(px, py, pz, A.x, A.y, A.z, st, st + 60, hoR) > 2) msg = en ? `holder of T${T.num} hits the stock` : `đầu kẹp T${T.num} đụng phôi`; } }
    return msg; }
  function mesh(dev, smoothN) { const nq = e.snets(); if (!(nq > 0)) return null; const m = e.memory.buffer, nv = e.sv_count(), pos = new Float32Array(m, e.svpos_ptr(), nv * 3).slice(), q = new Int32Array(m, e.sq_ptr(), nq * 4).slice(), info = new Int32Array(m, e.sqinfo_ptr(), nq * 3).slice(), edge = new Uint8Array(m, e.svedge_ptr(), nv).slice();
    if (smoothN > 0) { const deg = new Uint16Array(nv), acc = new Float32Array(nv * 3); const pass = lam => { acc.fill(0); deg.fill(0); for (let f = 0; f < nq; f++) for (let k = 0; k < 4; k++) { const a = q[f * 4 + k], c = q[f * 4 + (k + 1) % 4]; acc[a * 3] += pos[c * 3]; acc[a * 3 + 1] += pos[c * 3 + 1]; acc[a * 3 + 2] += pos[c * 3 + 2]; deg[a]++; acc[c * 3] += pos[a * 3]; acc[c * 3 + 1] += pos[a * 3 + 1]; acc[c * 3 + 2] += pos[a * 3 + 2]; deg[c]++; }
        for (let i = 0; i < nv; i++) { if (!deg[i] || edge[i]) continue; for (let j = 0; j < 3; j++) pos[i * 3 + j] += lam * (acc[i * 3 + j] / deg[i] - pos[i * 3 + j]); } }; for (let it = 0; it < smoothN; it++) { pass(.3); pass(-.31); } }
    const vc = (id, a) => a === 0 ? box.x0 + ((id % nx) + .5) * h : a === 1 ? box.y0 + (((id / nx) | 0) % ny + .5) * h : box.z0 + (((id / (nx * ny)) | 0) + .5) * h;
    const idx = new Uint32Array(nq * 6), col = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) col.set(colBase, i * 3);
    const mo = dev && hasModel ? new Uint8Array(m, e.mocc_ptr(), nx * ny * nz) : null, oc = mo ? new Uint8Array(m, e.occ_ptr(), nx * ny * nz) : null;
    for (let f = 0; f < nq; f++) { const a = q[f * 4], c1 = q[f * 4 + 1], c2 = q[f * 4 + 2], c3 = q[f * 4 + 3], op = info[f * 3], sol = info[f * 3 + 1], emp = info[f * 3 + 2];
      const ux = pos[c1 * 3] - pos[a * 3], uy = pos[c1 * 3 + 1] - pos[a * 3 + 1], uz = pos[c1 * 3 + 2] - pos[a * 3 + 2], wx = pos[c2 * 3] - pos[a * 3], wy = pos[c2 * 3 + 1] - pos[a * 3 + 1], wz = pos[c2 * 3 + 2] - pos[a * 3 + 2], Nx = uy * wz - uz * wy, Ny = uz * wx - ux * wz, Nz = ux * wy - uy * wx;
      let dx = 0, dy = 0, dz = 0; if (sol >= 0 && emp >= 0) { dx = vc(emp, 0) - vc(sol, 0); dy = vc(emp, 1) - vc(sol, 1); dz = vc(emp, 2) - vc(sol, 2); } else if (sol >= 0) { dx = (pos[a * 3] + pos[c2 * 3]) / 2 - vc(sol, 0); dy = (pos[a * 3 + 1] + pos[c2 * 3 + 1]) / 2 - vc(sol, 1); dz = (pos[a * 3 + 2] + pos[c2 * 3 + 2]) / 2 - vc(sol, 2); }
      const o = f * 6; if (Nx * dx + Ny * dy + Nz * dz >= 0) { idx[o] = a; idx[o + 1] = c1; idx[o + 2] = c2; idx[o + 3] = a; idx[o + 4] = c2; idx[o + 5] = c3; } else { idx[o] = a; idx[o + 1] = c2; idx[o + 2] = c1; idx[o + 3] = a; idx[o + 4] = c3; idx[o + 5] = c2; }
      let c = null; if (mo) c = sol >= 0 && !mo[sol] ? DEV.B : (emp >= 0 && mo[emp] && !oc[emp] ? DEV.R : DEV.G); else if (op >= 0) c = cols[op % cols.length];
      if (c) { col.set(c, a * 3); col.set(c, c1 * 3); col.set(c, c2 * 3); col.set(c, c3 * 3); } }
    dirty = false; return { pos, idx, col, nq }; }
  function modelFill(t) { const cl = new Array(nx * ny); for (let k = 0; k < t.length; k += 9) { const ax = t[k], ay = t[k + 1], az = t[k + 2], bx = t[k + 3], by = t[k + 4], bz = t[k + 5], cx = t[k + 6], cy = t[k + 7], cz = t[k + 8], den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-12) continue;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - box.x0) / h - .5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - box.x0) / h - .5)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - box.y0) / h - .5)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - box.y0) / h - .5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = box.x0 + (i + .5) * h + 1e-7, y = box.y0 + (j + .5) * h + 1.3e-7, l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue; (cl[j * nx + i] ||= []).push(l1 * az + l2 * bz + l3 * cz); } }
    const M = new Uint8Array(e.memory.buffer, e.mocc_ptr(), nx * ny * nz); M.fill(0); let n = 0;
    for (let c = 0; c < cl.length; c++) { const z = cl[c]; if (!z || z.length < 2) continue; z.sort((a, b) => a - b); const i = c % nx, j = (c / nx) | 0; for (let q = 0; q + 1 < z.length; q += 2) { const k0 = Math.max(0, Math.ceil((z[q] - box.z0) / h - .5)), k1 = Math.min(nz - 1, Math.floor((z[q + 1] - box.z0) / h - .5)); for (let k = k0; k <= k1; k++) { M[(k * ny + j) * nx + i] = 1; n++; } } }
    hasModel = n > 0; return hasModel; }
  let args = null;
  onmessage = async ({ data: d }) => {
    try {
      if (d.k === 'boot') { const bin = Uint8Array.from(atob(d.wasm), c => c.charCodeAt(0)); e = (await WebAssembly.instantiate(bin, {})).instance.exports; postMessage({ k: 'ready' }); return; }
      if (d.k === 'init') { args = d.args; [nx, ny, nz] = d.args; h = d.args[6]; box = d.box; colBase = d.base; cols = d.cols; hasModel = false; const v = e.init(...d.args); dirty = true; postMessage({ k: 'inited', vol0: v }); return; }
      if (d.k === 'reset') { e.init(...args); dirty = true; hasModel = false; return; }
      if (d.k === 'tool') { T = d.T; sh = shape(T); return; }
      if (d.k === 'segs') { const coll = []; for (const s of d.list) { if (s.T) { T = s.T; sh = shape(T); continue; } const msg = seg(s.a, s.b, s.ax, s.oi, s.i, d.en); if (msg) coll.push({ i: s.i, msg }); } if (coll.length) postMessage({ k: 'coll', coll }); return; }
      if (d.k === 'mesh') { if (!dirty && !d.force) { postMessage({ k: 'mesh', none: true }); return; } const t0 = performance.now(), r = mesh(d.dev, d.smooth ?? 1); if (!r) { postMessage({ k: 'mesh', none: true }); return; } postMessage({ k: 'mesh', ...r, ms: performance.now() - t0 }, [r.pos.buffer, r.idx.buffer, r.col.buffer]); return; }
      if (d.k === 'model') { const ok = modelFill(d.tris); postMessage({ k: 'model', ok }); return; }
      if (d.k === 'dev') { e.deviation(); const dv = new Int32Array(e.memory.buffer, e.dev_ptr(), 2); postMessage({ k: 'dev', left: dv[0] * h ** 3, gouge: dv[1] * h ** 3 }); return; }
    } catch (err) { postMessage({ k: 'err', msg: String(err && err.message || err) }); }
  };
}
const VOXW = {
  w: null, ok: false, wait: null,
  start() { if (this.w || typeof Worker === 'undefined' || typeof VOX_WASM === 'undefined') return; try { const url = URL.createObjectURL(new Blob(['(' + VOXWORKER.toString() + ')()'], { type: 'text/javascript' })); this.w = new Worker(url);
      this.w.onmessage = ({ data }) => this.on(data); this.w.onerror = () => { this.ok = false; }; this.w.postMessage({ k: 'boot', wasm: VOX_WASM }); } catch (e) { this.w = null; } },
  on(d) { const s = CAMV.sim;
    if (d.k === 'ready') { this.ok = true; return; }
    if (d.k === 'err') { console.warn('VOXW', d.msg); return; }
    if (!s || !s.vw) return;
    if (d.k === 'mesh') { s.vw.pending = false; if (d.none) return; this.draw(s, d); s.vw.ms = d.ms; s.vw.last = performance.now(); return; }
    if (d.k === 'coll') { const c = d.coll[0]; if (s.vcollAt !== c.i) { s.vcollAt = c.i; s.vcoll = (s.vcoll || []).concat(d.coll); if (s.playing && (typeof CFG === 'undefined' || CFG.stopColl !== false)) { s.playing = false; UI.simBar(true); toast('⛔ ' + (LANG === 'en' ? 'Collision — simulation paused: ' : 'Va chạm — dừng mô phỏng: ') + c.msg, 'err', 6000); } } return; }
    if (d.k === 'model') { s.vw.model = d.ok; if (!d.ok) { CAMV._dev = false; toast(LANG === 'en' ? 'Needs a 3D model to compare' : 'Cần mô hình 3D để so sánh', 'err'); } else this.mesh(s, true); return; }
    if (d.k === 'dev') { const u3 = UK() > 1 ? 16387.064 : 1, un = UK() > 1 ? 'in³' : 'mm³'; toast(LANG === 'en' ? `Deviation · blue = left ${fmt(d.left / u3, 3)} ${un} · red = gouge ${fmt(d.gouge / u3, 3)} ${un}` : `Sai lệch · xanh dương = còn dư ${fmt(d.left / u3, 3)} ${un} · đỏ = khoét lố ${fmt(d.gouge / u3, 3)} ${un}`, d.gouge > 0 ? 'err' : 'ok', 7000); return; } },
  draw(s, d) { const T = THREE, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(d.pos, 3)); g.setAttribute('color', new T.BufferAttribute(d.col, 3)); g.setIndex(new T.BufferAttribute(d.idx, 1)); g.computeVertexNormals();
    if (!s.voxMesh) { s.voxMesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .45, side: T.DoubleSide })); s.voxMesh.userData.smooth = true; s.stockObj.add(s.voxMesh); } else { s.voxMesh.geometry.dispose(); s.voxMesh.geometry = g; } M3.dirty = true; },
  post(m, tr) { this.w.postMessage(m, tr); },
  flush(s) { if (!s.vw?.buf.length) return; this.post({ k: 'segs', list: s.vw.buf, en: LANG === 'en' }); s.vw.buf = []; s.vw.dirty = true; },
  mesh(s, force) { if (!s.vw || s.vw.pending) return; if (!force && (!s.vw.dirty || performance.now() - (s.vw.last || 0) < Math.max(220, (s.vw.ms || 0) * 2.5))) return; this.flush(s); s.vw.pending = true; s.vw.dirty = false; this.post({ k: 'mesh', dev: !!CAMV._dev, smooth: 1, force: !!force }); }
};
VOXW.start();
{
  const is0 = CAMV.initStock.bind(CAMV), us0 = CAMV.updStock.bind(CAMV), ss0 = CAMV.stampSeg.bind(CAMV), rs0 = CAMV.resetStock.bind(CAMV), td0 = CAMV.toggleDev.bind(CAMV);
  const useW = s => VOXW.ok && !(typeof CFG !== 'undefined' && CFG.voxWorker === false) && VOX.want(s.setup, s.list);
  CAMV.initStock = function (sim) {
    if (!useW(sim)) return is0(sim);
    const budget = typeof SIMQ !== 'undefined' ? SIMQ.budget() : innerWidth > 900 ? 3.2e6 : 2.2e6, G = VOX.layout(sim.setup, budget);
    sim.vw = { buf: [], pending: false, dirty: true, h: G.h, dims: G.dims, box: G.box, kind: G.kind };
    sim.vox = null; sim.vcoll = []; sim.stockObj = new THREE.Group(); sim.voxMesh = null;
    const base = new THREE.Color(0xd3dbe2), cols = (typeof OPCLR !== 'undefined' ? OPCLR.simCols(sim) : this.OPCOL.map(c => new THREE.Color(c).lerp(base, .35)));
    VOXW.post({ k: 'init', args: G.args, box: G.box, base: [base.r, base.g, base.b], cols: cols.map(c => [c.r, c.g, c.b]) }); VOXW.mesh(sim, true);
    toast((LANG === 'en' ? 'Simulation in background · ' : 'Mô phỏng chạy nền · ') + `${G.dims.join('×')} · ${fmt(G.h / UK(), 3)} ${UK() > 1 ? 'in' : 'mm'}`, 'info', 2500);
  };
  CAMV.updStock = function (sim, force) { if (!sim.vw) return us0(sim, force); VOXW.flush(sim); VOXW.mesh(sim, force); };
  CAMV.stampSeg = function (sim, a, b) { if (!sim.vw) return ss0(sim, a, b); if (!sim.T || !sim.cuts) return;
    if (sim.vw.tid !== sim.T.id) { sim.vw.tid = sim.T.id; const T = sim.T; sim.vw.buf.push({ T: { id: T.id, num: T.num, type: T.type, d: T.d, cr: T.cr, ang: T.ang, fl: T.fl, stick: T.stick, sd: T.sd } }); }
    const tgt = sim.list[Math.min(sim.i, sim.list.length - 1)], ax = b.ax || tgt?.ax || null; sim.vw.buf.push({ a: { x: a.x, y: a.y, z: a.z }, b: { x: b.x, y: b.y, z: b.z, t: b.t }, ax, oi: b.oi ?? -1, i: sim.i });
    if (sim.vw.buf.length > 4000) VOXW.flush(sim);
    const st = Math.max(+sim.T.fl || 0, +sim.T.stick || 0), jm = VOX.jaws({ ...sim, vox: { kind: sim.vw.kind } }, b, ax || { x: 0, y: 0, z: 1 }, st);
    if (jm && sim.vcollAt !== sim.i) { sim.vcollAt = sim.i; if (sim.playing && (typeof CFG === 'undefined' || CFG.stopColl !== false)) { sim.playing = false; UI.simBar(true); toast('⛔ ' + jm, 'err', 6000); } } };
  CAMV.resetStock = function (s) { if (s.vw) { s.vw.buf = []; s.vw.tid = null; VOXW.post({ k: 'reset' }); s.vw.dirty = true; s.vw.model = null; s.vcoll = []; s.vcollAt = -1; return; } return rs0(s); };
  CAMV.toggleDev = function () { const s = this.sim; if (!s?.vw) return td0(); this._dev = !this._dev;
    if (this._dev && s.vw.model == null) { const t = typeof FEAT3D !== 'undefined' ? FEAT3D.tris() : []; if (!t.length) { this._dev = false; return toast(LANG === 'en' ? 'Needs a 3D model (STEP/STL or 3D workspace) to compare' : 'Cần mô hình 3D (STEP/STL hoặc dựng 3D) để so sánh', 'err', 4000); } VOXW.flush(s); VOXW.post({ k: 'model', tris: t }); s.vw.model = true; VOXW.post({ k: 'dev' }); return; }
    VOXW.flush(s); if (this._dev) VOXW.post({ k: 'dev' }); VOXW.mesh(s, true); };
}
// grid layout shared by the worker and the in-page kernel
VOX.layout = function (setup, budget) { const S = CAMX.stock(setup), r4 = setup.ops.find(o => o.on && OPK[o.kind]?.g === '4x'); let x0 = S.x0, x1 = S.x1, y0 = S.y0, y1 = S.y1, z0 = S.z0, z1 = S.z1, kind = 0, cy = 0, cz = 0, R = 0;
  if (r4) { const c = MAXP.center(setup); R = (+r4.cylD || 50) / 2; cy = c.y; cz = c.z; y0 = cy - R; y1 = cy + R; z0 = cz - R; z1 = cz + R; kind = 1; }
  const V = (x1 - x0) * (y1 - y0) * (z1 - z0); let h = Math.max(.1, Math.cbrt(V / budget)), nx, ny, nz; for (let it = 0; it < 12; it++) { nx = Math.max(2, Math.ceil((x1 - x0) / h)); ny = Math.max(2, Math.ceil((y1 - y0) / h)); nz = Math.max(2, Math.ceil((z1 - z0) / h)); if (nx * ny * nz <= Math.min(budget * 1.05, 4194304) && (nx + 1) * (ny + 1) * (nz + 1) <= 4600000) break; h *= 1.06; }
  return { h, kind, dims: [nx, ny, nz], box: { x0, y0, z0, x1: x0 + nx * h, y1: y0 + ny * h, z1: z0 + nz * h }, args: [nx, ny, nz, x0, y0, z0, h, kind, cy, cz, R, x1, y1, z1] }; };
