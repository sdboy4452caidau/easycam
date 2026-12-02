// EasyCAM — 3D part 3: mass properties, draft analysis, 2D drawing (front / top / left / iso views with hidden lines,
// frame and title block, first-angle TCVN/ISO-E) generated from the 3D model into the 2D editor.
'use strict';
const M3Z = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  // ---------- mass properties ----------
  props() {
    const T = this.tx, S = (M3.solids || []).filter(s => !P.bodyHide?.[s.fid]); if (!S.length) return toast(T('Chưa có khối 3D', 'No 3D body'), 'err');
    let V = 0, A = 0, cx = 0, cy = 0, cz = 0; const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    S.forEach(s => { const p = s.pos; for (let i = 0; i < p.length; i += 9) { const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], c = [p[i + 6], p[i + 7], p[i + 8]];
      const v = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; V += v; cx += v * (a[0] + b[0] + c[0]) / 4; cy += v * (a[1] + b[1] + c[1]) / 4; cz += v * (a[2] + b[2] + c[2]) / 4;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; A += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      [a, b, c].forEach(q => { for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], q[k]); bb[k + 3] = Math.max(bb[k + 3], q[k]); } }); } });
    const m = MATX.cur(), g = Math.abs(V) / 1000 * m.rho, Vc = Math.abs(V) || 1, u = UK(), L = x => fmt(x / u, u > 1 ? 4 : 2) + (u > 1 ? ' in' : ' mm');
    const kv = [[T('Vật liệu', 'Material'), m.n], [T('Thể tích', 'Volume'), fmt(Math.abs(V) / 1000, 3) + ' cm³'], [T('Diện tích bề mặt', 'Surface area'), fmt(A / 100, 2) + ' cm²'], [T('Khối lượng', 'Mass'), g >= 1000 ? fmt(g / 1000, 3) + ' kg' : fmt(g, 2) + ' g'],
      [T('Trọng tâm X, Y, Z', 'Centre of mass X, Y, Z'), [cx, cy, cz].map(x => L(x / V)).join(', ')], [T('Kích thước bao', 'Bounding box'), [0, 1, 2].map(k => L(bb[k + 3] - bb[k])).join(' × ')], [T('Giá phôi ước tính', 'Material cost (est.)'), '$' + fmt(g / 1000 * m.cost, 2)]];
    UI.modal(`<h3>${icon('meas3')}${T('Tính chất khối lượng', 'Mass properties')}</h3><dl class="kv">${kv.map(([a, b]) => `<dt>${a}</dt><dd>${esc(String(b))}</dd>`).join('')}</dl><p class="hint">${T('Tính từ lưới tam giác của các khối đang hiện. Đổi vật liệu ở trang Vật liệu.', 'From the visible bodies. Change the material on the Materials page.')}</p><div class="acts"><button class="btn" onclick="UI.closeModal()">OK</button></div>`);
  },
  // ---------- draft analysis (pull direction +Z) ----------
  draftOn: false,
  draft(on = !this.draftOn) {
    const T = this.tx; if (!M3.ok) return; this.draftOn = on; const lim = +(CFG.draftMin ?? 1);
    M3.meshes().forEach(m => { if (on) { const g = m.geometry, p = g.attributes.position.array, col = new Float32Array(p.length), C = (r, gg, b, i) => { col[i] = r; col[i + 1] = gg; col[i + 2] = b; };
        for (let i = 0; i < p.length; i += 9) { const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], w = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, a = Math.asin(clamp(n[2] / l, -1, 1)) / DEG;
          const c = a >= lim ? [.2, .78, .45] : a > -lim ? [.98, .78, .2] : [.95, .3, .3]; for (let k = 0; k < 3; k++) C(...c, i + k * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.userData.mat0 = m.material; m.material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, metalness: .1, roughness: .6, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); }
      else if (m.userData.mat0) { m.material = m.userData.mat0; delete m.userData.mat0; } });
    M3.dirty = true; UI.syncTools?.(); if (on) toast(T(`Góc thoát theo trục Z: xanh ≥ ${lim}° · vàng gần 0° (vách đứng) · đỏ = lẹm (không rút khuôn được)`, `Draft vs +Z: green ≥ ${lim}° · yellow ~0° · red = undercut`), 'info', 5000);
  },

  // ---------- 2D drawing from the 3D model ----------
  VIEWS: { front: { D: [0, -1, 0], R: [1, 0, 0], U: [0, 0, 1] }, top: { D: [0, 0, 1], R: [1, 0, 0], U: [0, 1, 0] }, left: { D: [-1, 0, 0], R: [0, -1, 0], U: [0, 0, 1] }, right: { D: [1, 0, 0], R: [0, 1, 0], U: [0, 0, 1] },
    iso: { D: [1, -1, 1], R: [1, 1, 0], U: [-1, 1, 2] } },
  edges(view, hidden) {
    const T3 = THREE, V = this.VIEWS[view], n = x => new T3.Vector3(...x).normalize(), D = n(V.D), R = n(V.R), U = n(V.U), out = { vis: [], hid: [] }, ray = new T3.Raycaster(), meshes = M3.meshes(), q = 1e3;
    meshes.forEach(m => {
      const p = m.geometry.attributes.position.array, segs = [], eg = m.userData.edges.geometry.attributes.position.array;
      for (let i = 0; i < eg.length; i += 6) segs.push([eg[i], eg[i + 1], eg[i + 2], eg[i + 3], eg[i + 4], eg[i + 5]]);
      // silhouette: shared triangle edges whose faces turn from front-facing to back-facing
      const map = new Map(), key = (i) => `${Math.round(p[i] * q)},${Math.round(p[i + 1] * q)},${Math.round(p[i + 2] * q)}`;
      for (let t = 0; t < p.length; t += 9) { const u = [p[t + 3] - p[t], p[t + 4] - p[t + 1], p[t + 5] - p[t + 2]], w = [p[t + 6] - p[t], p[t + 7] - p[t + 1], p[t + 8] - p[t + 2]], nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...nn); if (l < 1e-9) continue; const s = Math.sign((nn[0] * D.x + nn[1] * D.y + nn[2] * D.z) / l * 1e6 | 0);
        for (let k = 0; k < 3; k++) { const a = t + k * 3, b = t + ((k + 1) % 3) * 3, ka = key(a), kb = key(b), kk = ka < kb ? ka + '|' + kb : kb + '|' + ka, e = map.get(kk); if (e) e.s.push(s); else map.set(kk, { a, b, s: [s] }); } }
      for (const e of map.values()) if (e.s.length === 2 && e.s[0] * e.s[1] < 0) segs.push([p[e.a], p[e.a + 1], p[e.a + 2], p[e.b], p[e.b + 1], p[e.b + 2]]);
      segs.forEach(s => {
        const A = new T3.Vector3(s[0], s[1], s[2]), B = new T3.Vector3(s[3], s[4], s[5]), L = A.distanceTo(B); if (L < 1e-4) return; const N = hidden ? clamp(Math.ceil(L / 2.5), 2, 10) : 1; let cur = null, t0 = 0;
        const pr = P3 => ({ x: P3.dot(R), y: P3.dot(U) });
        for (let k = 0; k < N; k++) { const tm = (k + .5) / N, M = A.clone().lerp(B, tm); let vis = true;
          if (hidden) { ray.set(M.clone().add(D.clone().multiplyScalar(1e-3 + L * 1e-6)), D); ray.far = 1e5; const h = ray.intersectObjects(meshes, false).find(x => x.distance > 2e-3); vis = !h; }
          if (cur === null) cur = vis; else if (vis !== cur) { const tc = k / N; (cur ? out.vis : out.hid).push([pr(A.clone().lerp(B, t0)), pr(A.clone().lerp(B, tc))]); t0 = tc; cur = vis; } }
        (cur ? out.vis : out.hid).push([pr(A.clone().lerp(B, t0)), pr(B)]);
      });
    });
    // merge collinear duplicates (same segment drawn twice)
    const seen = new Set(), dd = a => `${Math.round(a.x * 100)},${Math.round(a.y * 100)}`; ['vis', 'hid'].forEach(k => out[k] = out[k].filter(([a, b]) => { const s = dd(a) < dd(b) ? dd(a) + dd(b) : dd(b) + dd(a); if (seen.has(s) || Math.hypot(a.x - b.x, a.y - b.y) < 1e-3) return false; seen.add(s); return true; }));
    return out;
  },
  // closed chains of short segments that lie on a circle → one circle (so they can carry Ø dimensions)
  circles(segs) {
    const q = p => `${Math.round(p.x * 500)},${Math.round(p.y * 500)}`, adj = new Map(); segs.forEach((s, i) => [q(s[0]), q(s[1])].forEach(k => (adj.get(k) || adj.set(k, []).get(k)).push(i)));
    const used = new Set(), out = [], drop = new Set();
    segs.forEach((s0, i0) => { if (used.has(i0)) return; const chain = [i0]; used.add(i0); let end = q(s0[1]), start = q(s0[0]), ok = true;
      for (let g = 0; g < 2000 && end !== start; g++) { const nx = (adj.get(end) || []).filter(j => !used.has(j)); if (adj.get(end)?.length !== 2 || nx.length !== 1) { ok = false; break; } const j = nx[0]; used.add(j); chain.push(j); end = q(segs[j][0]) === end ? q(segs[j][1]) : q(segs[j][0]); }
      if (!ok || end !== start || chain.length < 10) return; const pts = chain.map(j => segs[j][0]), cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length, rs = pts.map(p => Math.hypot(p.x - cx, p.y - cy)), r = rs.reduce((a, b) => a + b, 0) / rs.length;
      if (r > 1e-3 && rs.every(x => Math.abs(x - r) < r * .02 + .01)) { out.push({ c: { x: cx, y: cy }, r }); chain.forEach(j => drop.add(j)); } });
    return { circ: out, rest: segs.filter((_, i) => !drop.has(i)) };
  },
  drawingDlg() {
    const T = this.tx; if (!M3.ok) return toast(T('Cần thư viện 3D', 'Needs the 3D library'), 'err'); if (!M3.meshes().length) return toast(T('Chưa có khối 3D', 'No 3D body'), 'err');
    UI.ask(T('Bản vẽ 2D từ 3D', '2D drawing from 3D'), [{ k: 'sheet', l: T('Khổ giấy', 'Sheet'), v: 'auto', opts: { auto: T('Tự chọn', 'Auto'), A4: 'A4 (297×210)', A3: 'A3 (420×297)', A2: 'A2 (594×420)' } }, { k: 'sc', l: T('Tỷ lệ', 'Scale'), v: 'auto', opts: { auto: T('Tự chọn', 'Auto'), '5': '5:1', '2': '2:1', '1': '1:1', '0.5': '1:2', '0.2': '1:5', '0.1': '1:10' } },
      { k: 'hid', l: T('Nét khuất', 'Hidden lines'), v: '1', opts: { 1: T('Vẽ nét đứt', 'Dashed'), 0: T('Không vẽ', 'Off') } }, { k: 'iso', l: T('Hình chiếu trục đo', 'Isometric view'), v: '1', opts: { 1: T('Có', 'Yes'), 0: T('Không', 'No') } }, { k: 'dims', l: T('Kích thước tự động', 'Auto dimensions'), v: '1', opts: { 1: T('Có (kích thước bao + Ø lỗ)', 'Yes (overall + hole Ø)'), 0: T('Không', 'No') } }, { k: 'tt', l: T('Tên bản vẽ', 'Title'), v: P.name || 'EasyCAM' }], v => {
      toast(T('Đang dựng hình chiếu…', 'Projecting views…'), 'info', 1500); setTimeout(() => { try { this.make(v); } catch (e) { console.error(e); toast(String(e.message || e), 'err'); } }, 60); });
  },
  make(o) {
    const T = this.tx, hid = o.hid !== '0', names = ['front', 'top', 'left'].concat(o.iso !== '0' ? ['iso'] : []), V = {};
    names.forEach(k => { const e = this.edges(k, hid && k !== 'iso'); if (k !== 'iso') { const a = this.circles(e.vis), b = this.circles(e.hid); e.vis = a.rest; e.hid = b.rest; e.cv = a.circ; e.ch = b.circ; } let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; [...e.vis, ...e.hid].forEach(s => s.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); })); V[k] = { ...e, x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; });
    const SH = { A4: [297, 210], A3: [420, 297], A2: [594, 420] }, gap = 18, needW = s => (V.front.w + V.left.w + (V.iso ? V.iso.w : 0)) * s + gap * (V.iso ? 4 : 3) + 20, needH = s => (V.front.h + V.top.h) * s + gap * 3 + 40;
    let sc = +o.sc || 0, sheet = SH[o.sheet] ? o.sheet : null; const scales = [10, 5, 2, 1, .5, .2, .1, .05];
    if (!sc) { const sh = SH[sheet || 'A3']; sc = scales.find(s => needW(s) <= sh[0] - 20 && needH(s) <= sh[1] - 20) || .05; }
    if (!sheet) sheet = ['A4', 'A3', 'A2'].find(k => needW(sc) <= SH[k][0] - 20 && needH(sc) <= SH[k][1] - 20) || 'A2'; const [W, H] = SH[sheet];
    // place the sheet to the right of the existing drawing
    let ex = 0; P.ents.forEach(e => { if (M3Y.isAux(e) && Doc.layer(e.layer).aux === 'views') return; (e.pts || [e.p1, e.p2, e.c].filter(Boolean)).forEach(p => { if (p && isFinite(p.x)) ex = Math.max(ex, p.x + (e.r || 0)); }); });
    const OX = Math.ceil((ex + 40) / 10) * 10, OY = 0, put = [];
    const at = (k, x, y) => { const v = V[k]; if (!v || !isFinite(v.x0)) return; const tf = p => ({ x: +(OX + x + (p.x - v.x0) * sc).toFixed(4), y: +(OY + y + (p.y - v.y0) * sc).toFixed(4) }); v.vis.forEach(([a, b]) => put.push(['v', tf(a), tf(b), k])); v.hid.forEach(([a, b]) => put.push(['h', tf(a), tf(b), k])); (v.cv || []).forEach(c => put.push(['cv', tf(c.c), c.r * sc, k])); (v.ch || []).forEach(c => put.push(['ch', tf(c.c), c.r * sc, k])); v.px = x; v.py = y; };
    const fy = 40 + V.top.h * sc + gap * 1.5, fx = 14; at('front', fx, fy); at('top', fx, fy - gap - V.top.h * sc); at('left', fx + V.front.w * sc + gap, fy); if (V.iso) at('iso', Math.max(fx + (V.front.w + V.left.w) * sc + gap * 2.5, W - 12 - V.iso.w * sc * .9), Math.min(H - 12 - V.iso.h * sc, fy + V.front.h * sc - V.iso.h * sc));
    const ok = this.layers(); const Lv = ok.v, Lh = ok.h, Lf = ok.f;
    edit2D(T('Bản vẽ từ 3D', 'Drawing from 3D'), () => {
      P.ents = P.ents.filter(e => !(Doc.layer(e.layer).aux === 'views'));
      const made = {}; put.forEach(([t, a, b, k]) => { const e = t[0] === 'c' ? { id: uid(), type: 'circle', layer: t === 'cv' ? Lv : Lh, c: a, r: +b.toFixed(4) } : { id: uid(), type: 'line', layer: t === 'v' ? Lv : Lh, p1: a, p2: b }; P.ents.push(e); if (t === 'v' || t === 'cv') (made[k] ||= []).push(e); });
      if (o.dims !== '0') ['front', 'top', 'left'].forEach(k => { const es = made[k] || [], R = es.filter(e => e.type === 'line').flatMap(e => [{ id: e.id, k: 'p1', p: e.p1 }, { id: e.id, k: 'p2', p: e.p2 }]); if (R.length < 2) return; const tol = 1e-3, pick = f => R.reduce((b, r) => !b || f(r.p, b.p) ? r : b, null), ref = r => ({ id: r.id, k: r.k }), add = d => P.ents.push({ id: uid(), type: 'dim', layer: ok.d, auto: true, scl: +(1 / sc).toFixed(6), ...d });
        const L = pick((p, q) => p.x < q.x - tol || (Math.abs(p.x - q.x) <= tol && p.y < q.y)), Rr = pick((p, q) => p.x > q.x + tol || (Math.abs(p.x - q.x) <= tol && p.y < q.y)), B = pick((p, q) => p.y < q.y - tol || (Math.abs(p.y - q.y) <= tol && p.x < q.x)), Tt = pick((p, q) => p.y > q.y + tol || (Math.abs(p.y - q.y) <= tol && p.x < q.x));
        const y0 = Math.min(...R.map(r => r.p.y)), x1 = Math.max(...R.map(r => r.p.x)), st = 7;
        if (Rr.p.x - L.p.x > tol) add({ kind: 'lin', axis: 'x', refs: [ref(L), ref(Rr)], off: (y0 - L.p.y) - st });
        if (Tt.p.y - B.p.y > tol) add({ kind: 'lin', axis: 'y', refs: [ref(B), ref(Tt)], off: -((x1 - B.p.x) + st) });
        const gs = []; es.filter(e => e.type === 'circle').forEach(c => { const g = gs.find(g => Math.abs(g.r - c.r) < 1e-3); if (g) g.l.push(c); else gs.push({ r: c.r, l: [c] }); }); gs.slice(0, 6).forEach(g => add({ kind: 'dia', refs: [{ id: g.l[0].id }], ang: Math.PI / 4, n: g.l.length })); });
      const R = (x0, y0, x1, y1, L) => P.ents.push({ id: uid(), type: 'pline', layer: L, closed: true, pts: [{ x: OX + x0, y: OY + y0 }, { x: OX + x1, y: OY + y0 }, { x: OX + x1, y: OY + y1 }, { x: OX + x0, y: OY + y1 }] });
      R(0, 0, W, H, Lf); R(10, 5, W - 5, H - 5, Lf); const tw = 130, th = 28; R(W - 5 - tw, 5, W - 5, 5 + th, Lf);
      P.ents.push({ id: uid(), type: 'line', layer: Lf, p1: { x: OX + W - 5 - tw, y: OY + 5 + th / 2 }, p2: { x: OX + W - 5, y: OY + 5 + th / 2 } }, { id: uid(), type: 'line', layer: Lf, p1: { x: OX + W - 5 - 45, y: OY + 5 }, p2: { x: OX + W - 5 - 45, y: OY + 5 + th / 2 } });
      const txt = (s, x, y, h) => { try { const L = CAD2.placeText({ text: s, font: '500 sans-serif', h, at: { x: OX + x, y: OY + y }, mode: 'line', R: 0, ang: 0 }); L.forEach(pts => P.ents.push({ id: uid(), type: 'pline', layer: Lf, closed: true, pts })); } catch (e) { } };
      const r = sc >= 1 ? `${fmt(sc, 2)}:1` : `1:${fmt(1 / sc, 2)}`; txt(String(o.tt || 'EasyCAM').slice(0, 26), W - 5 - tw + 3, 5 + th / 2 + 4, 5); txt(`${T('TỶ LỆ', 'SCALE')} ${r}  ${sheet}`, W - 5 - 42, 5 + 3.5, 3); txt((MATX.cur().n || '').slice(0, 24), W - 5 - tw + 3, 5 + 3.5, 3);
      [['front', T('HÌNH CHIẾU ĐỨNG', 'FRONT')], ['top', T('HÌNH CHIẾU BẰNG', 'TOP')], ['left', T('HÌNH CHIẾU CẠNH', 'LEFT')]].forEach(([k, s]) => { const v = V[k]; if (v?.px != null) txt(s, v.px, v.py - 7, 3); });
    });
    UI.setWs('cad'); setTimeout(() => { try { CAD.fit(); } catch (e) { } }, 80);
    toast(T(`Đã tạo bản vẽ ${sheet} tỷ lệ ${sc >= 1 ? fmt(sc, 2) + ':1' : '1:' + fmt(1 / sc, 2)} (góc chiếu thứ nhất) — thêm kích thước bằng công cụ Kích thước, in bằng menu In`, `${sheet} drawing created (first-angle) — add dimensions, print from the Print menu`), 'ok', 6000);
  },
  layers() {
    const T = this.tx, mk = (nm, col, lt, lw) => { let L = P.layers.find(l => l.aux === 'views' && l.name === nm); if (!L) { L = { id: uid('L'), name: nm, color: col, lw, lt, vis: true, lock: false, aux: 'views' }; P.layers.push(L); } return L.id; };
    return { d: mk(T('Bản vẽ: kích thước', 'Drawing: dimensions'), '#f2b45a', 'solid', 1), v: mk(T('Bản vẽ: nét thấy', 'Drawing: visible'), '#e8edf2', 'solid', 1.6), h: mk(T('Bản vẽ: nét khuất', 'Drawing: hidden'), '#8fa3b8', 'hidden', 1), f: mk(T('Bản vẽ: khung tên', 'Drawing: frame'), '#c9d2dc', 'solid', 1) };
  }
};
{
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws !== 'm3d' || M3.sketch) return G; const T = M3Z.tx, I = (id, n, ic, act, x = {}) => ({ id, n, ic, act, ...x }); const m = G.find(g => g.id === 'meas3');
    if (m && !m.items.some(x => x.id === 'mprop')) m.items.push(I('mprop', T('Khối lượng & trọng tâm', 'Mass properties'), 'calc', () => M3Z.props()), I('draft3', T('Phân tích góc thoát', 'Draft analysis'), 'shade', () => M3Z.draft(), { tog: true, on: () => M3Z.draftOn }));
    const f = G.find(g => g.id === 'f3'); if (f && !f.items.some(x => x.id === 'dwg3')) f.items.unshift(I('dwg3', T('Bản vẽ 2D từ 3D', '2D drawing from 3D'), 'sheet', () => M3Z.drawingDlg()));
    return G; };
  const dt0 = Dim.text.bind(Dim); Dim.text = function (d, g) { return d.scl && d.scl !== 1 ? dt0(d, { ...g, val: g.val * d.scl }) : dt0(d, g); };
  Bus.on('model', () => { if (M3Z.draftOn) setTimeout(() => M3Z.draft(true), 0); });
}
