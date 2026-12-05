// EasyCAM — backup / restore of every saved project in one file, and the concentric (axis-to-axis) mate for assemblies.
'use strict';
// ---------- backup / restore ----------
Object.assign(ECX, {
  async backup() {
    const T = this.tx; await this.saveCur(true); let L = []; try { L = await this.all(); } catch (e) { }
    const pack = { easycamBackup: 1, app: APP?.version, t: Date.now(), projects: L.map(p => ({ id: p.id, name: p.name, t: p.t, thumb: p.thumb, data: p.data })), cfg: (() => { try { return { cfg: localStorage.getItem('easycam.cfg'), edm: localStorage.getItem('easycam.edm'), learn: localStorage.getItem('easycam.learn'), theme: localStorage.getItem('easycam.theme') }; } catch (e) { return {}; } })() };
    const d = new Date(), fn = `EasyCAM-backup-${d.toISOString().slice(0, 10)}.easycam-backup`, txt = JSON.stringify(pack);
    try { const f = new File([txt], fn, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'EasyCAM backup' }); return; } } catch (e) { }
    saveFile(fn, txt, 'application/json'); toast(T(`Đã sao lưu ${L.length} dự án + cài đặt (${fmt(txt.length / 1e6, 2)} MB)`, `Backed up ${L.length} projects + settings`), 'ok', 4000);
  },
  restore() { pickFile('.easycam-backup,.json', t => this.restoreText(t)); },
  async restoreText(t) {
    const T = this.tx; {
      let pk; try { pk = JSON.parse(t); } catch (e) { return toast(T('File sao lưu hỏng', 'Corrupt backup'), 'err'); } if (!pk?.easycamBackup || !Array.isArray(pk.projects)) return toast(T('Không phải file sao lưu EasyCAM', 'Not an EasyCAM backup'), 'err');
      const have = new Map((await this.all().catch(() => [])).map(p => [p.id, p])); let add = 0, upd = 0;
      for (const p of pk.projects) { const h = have.get(p.id); if (h && h.t >= p.t) continue; await this.put({ ...p, size: (p.data || '').length }); h ? upd++ : add++; }
      if (pk.cfg && confirm(T('Khôi phục cả cài đặt (giao diện, EDM, bài học xưởng)?', 'Also restore settings?'))) { try { Object.entries({ cfg: 'easycam.cfg', edm: 'easycam.edm', learn: 'easycam.learn', theme: 'easycam.theme' }).forEach(([k, key]) => { if (pk.cfg[k]) localStorage.setItem(key, pk.cfg[k]); }); toast(T('Cài đặt sẽ áp dụng khi mở lại app', 'Settings apply after restart'), 'info'); } catch (e) { } }
      toast(T(`Khôi phục: thêm ${add}, cập nhật ${upd} dự án (bản mới hơn được giữ)`, `Restored: ${add} added, ${upd} updated`), 'ok', 4500); if ($('#modal').classList.contains('on')) { UI.closeModal(); this.open(); }
    }
  }
});
{
  const op0 = ECX.open.bind(ECX); ECX.open = async function (...a) { await op0(...a); const r = document.querySelector('#modal .row.gap.wrap'); if (r && !r.querySelector('[data-bk]')) { const T = this.tx; r.insertAdjacentHTML('beforeend', `<button class="btn ghost sm" data-bk="b">${icon('download')}${T('Sao lưu tất cả', 'Back up all')}</button><button class="btn ghost sm" data-bk="r">${icon('import')}${T('Khôi phục', 'Restore')}</button>`); r.querySelectorAll('[data-bk]').forEach(b => b.onclick = e => { e.stopPropagation(); b.dataset.bk === 'b' ? this.backup() : this.restore(); }); } };
}

// ---------- concentric mate: align the axis of a cylindrical face of a component with another cylinder ----------
Object.assign(M3W, {
  cyl(obj, fi) {
    const g = obj.geometry, p = g.attributes.position.array, mw = obj.matrixWorld, V3 = THREE.Vector3, nt = p.length / 9;
    const ud = g.userData; if (!ud.adj) { const key = i => `${Math.round(p[i] * 1e3)},${Math.round(p[i + 1] * 1e3)},${Math.round(p[i + 2] * 1e3)}`, ek = new Map(); ud.adj = Array.from({ length: nt }, () => []); ud.tn = [];
      for (let t = 0; t < nt; t++) { const i = t * 9, a = new V3(p[i], p[i + 1], p[i + 2]), b = new V3(p[i + 3], p[i + 4], p[i + 5]), c = new V3(p[i + 6], p[i + 7], p[i + 8]); ud.tn.push(new V3().crossVectors(b.sub(a), c.sub(a)).normalize()); const ks = [key(i), key(i + 3), key(i + 6)];
        for (let k = 0; k < 3; k++) { const e = [ks[k], ks[(k + 1) % 3]].sort().join('|'); if (ek.has(e)) { const o = ek.get(e); ud.adj[t].push(o); ud.adj[o].push(t); } else ek.set(e, t); } } }
    // grow the smooth region around the tapped triangle (neighbour normals within 20°)
    const seen = new Set([fi]), st = [fi]; while (st.length && seen.size < 20000) { const t = st.pop(); for (const o of ud.adj[t]) { if (seen.has(o)) continue; if (ud.tn[t].dot(ud.tn[o]) > Math.cos(20 * DEG)) { seen.add(o); st.push(o); } } }
    const ns = [...seen].map(t => ud.tn[t].clone().transformDirection(mw)); let a = null, best = 0; for (let i = 0; i < ns.length; i += Math.max(1, ns.length >> 6)) for (let j = i + 1; j < ns.length; j += Math.max(1, ns.length >> 6)) { const c = new V3().crossVectors(ns[i], ns[j]), l = c.length(); if (l > best) { best = l; a = c.normalize(); } }
    if (!a || best < .2) return null; if (ns.some(n => Math.abs(n.dot(a)) > .2)) return null; // not a cylinder
    const pts = []; [...seen].forEach(t => { for (let k = 0; k < 3; k++) pts.push(new V3(p[t * 9 + k * 3], p[t * 9 + k * 3 + 1], p[t * 9 + k * 3 + 2]).applyMatrix4(mw)); });
    const u = Math.abs(a.z) < .9 ? new V3(0, 0, 1).cross(a).normalize() : new V3(1, 0, 0).cross(a).normalize(), v = new V3().crossVectors(a, u), q = pts.map(P3 => [P3.dot(u), P3.dot(v)]);
    let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0; const n = q.length; q.forEach(([x, y]) => { const z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z; });
    const M = [[Sxx, Sxy, Sx], [Sxy, Syy, Sy], [Sx, Sy, n]], bv = [Sxz, Syz, Sz], det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(M); if (Math.abs(D) < 1e-12) return null;
    const sol = [0, 1, 2].map(k => det(M.map((r, i) => r.map((x, j) => j === k ? bv[i] : x))) / D), cx = sol[0] / 2, cy = sol[1] / 2, r = Math.sqrt(Math.max(0, sol[2] + cx * cx + cy * cy)), h = pts.reduce((s, P3) => s + P3.dot(a), 0) / pts.length;
    return { a, c: u.clone().multiplyScalar(cx).add(v.clone().multiplyScalar(cy)).add(a.clone().multiplyScalar(h)), r };
  },
  coaxStart() { const T = this.tx; if (!M3.ok) return; if (!(P.comps || []).length) return toast(T('Chèn ít nhất một chi tiết trước', 'Insert a component first'), 'err'); this.mate = { a: null, coax: true }; M3X.ctxHide(); toast(T('Đồng trục: 1) chạm mặt trụ (lỗ/trục) của chi tiết cần dời  2) chạm mặt trụ đích', 'Concentric: 1) tap a cylindrical face on the component  2) tap the target cylinder'), 'info', 5000); }
});
{
  const hit0 = M3W.hit.bind(M3W); M3W.hit = function (e) { const h = hit0(e); if (!h) return h; const el = M3.renderer.domElement, r = el.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, M3.cam); const x = ray.intersectObjects([...this.g.children.filter(o => o.isMesh), ...M3.meshes()], false)[0]; if (x) { h.obj = x.object; h.fi = x.faceIndex; } return h; };
  const up0 = M3W.onUp.bind(M3W); M3W.onUp = function (e) {
    const M = this.mate, T = this.tx; if (!M?.coax) return up0(e); const h = this.hit(e); if (!h) return; const C = h.obj && this.cyl(h.obj, h.fi); if (!C) return toast(T('Chạm vào mặt trụ (lỗ tròn hoặc trục)', 'Tap a cylindrical face'), 'err');
    if (!M.a) { if (!h.comp) return toast(T('Chạm mặt trụ của chi tiết đã chèn (màu)', 'Tap a cylinder on an inserted (coloured) component'), 'err'); M.a = { ...h, C }; return toast(T(`Trục Ø${fmt(C.r * 2, 3)} — giờ chạm mặt trụ đích`, `Axis Ø${fmt(C.r * 2, 3)} — now tap the target`), 'info'); }
    if (h.comp === M.a.comp) return toast(T('Mặt đích phải thuộc chi tiết khác', 'Target must be another part'), 'err'); this.mate = null;
    const A = M.a.C, B = C, a1 = A.a.dot(B.a) < 0 ? A.a.clone().negate() : A.a.clone(), q = new THREE.Quaternion().setFromUnitVectors(a1, B.a), R = new THREE.Matrix4().makeRotationFromQuaternion(q);
    const rotAt = new THREE.Matrix4().makeTranslation(A.c.x, A.c.y, A.c.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-A.c.x, -A.c.y, -A.c.z)), c1 = A.c.clone(), on = B.c.clone().add(B.a.clone().multiplyScalar(c1.clone().sub(B.c).dot(B.a))), d = on.sub(c1);
    const c = P.comps.find(x => x.id === M.a.comp), N = new THREE.Matrix4().makeTranslation(d.x, d.y, d.z).multiply(rotAt).multiply(new THREE.Matrix4().fromArray(c.m));
    editSec(T('Đồng trục', 'Concentric'), ['comps'], () => { P.comps.find(x => x.id === c.id).m = N.toArray().map(x => +x.toFixed(6)); }); this.draw();
    const fit = B.r - A.r; toast(T(`Đã đồng trục · Ø${fmt(A.r * 2, 3)} vào Ø${fmt(B.r * 2, 3)} · ${Math.abs(fit) < .005 ? 'lắp khít' : fit > 0 ? 'khe hở ' + fmt(fit * 2, 3) : 'dôi ' + fmt(-fit * 2, 3)} — dời dọc trục bằng Dời/xoay`, `Concentric · fit ${fmt(fit * 2, 3)}`), 'ok', 5000);
  };
  const g0 = UI.groups.bind(UI); UI.groups = function () { const G = g0(); const a = this.ws === 'm3d' && !M3.sketch && G.find(g => g.id === 'asm3'); if (a && !a.items.some(x => x.id === 'acoax')) a.items.splice(3, 0, { id: 'acoax', n: M3W.tx('Đồng trục', 'Concentric'), ic: 'circle', act: () => M3W.coaxStart() }); return G; };
  const bd0 = M3W.bind.bind(M3W); M3W.bind = function (el) { bd0(el); const r = el.querySelector('[data-ca="mate"]'); if (r && !el.querySelector('[data-ca2]')) { r.insertAdjacentHTML('afterend', `<button class="btn ghost sm" data-ca2="1">${icon('circle')}${M3W.tx('Đồng trục', 'Concentric')}</button>`); el.querySelector('[data-ca2]').onclick = e => { e.stopPropagation(); M3W.coaxStart(); }; } };
}
