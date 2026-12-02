// EasyCAM — photo / scan of a paper drawing → 2D geometry (lines, polylines, circles) on its own layer, ready for DXF export.
// Threshold (Otsu) → noise removal → Zhang-Suen thinning → skeleton tracing → Douglas-Peucker → circle fit / axis snapping → scale.
'use strict';
const IMG2DXF = {
  LAYER: 'Ảnh → DXF',
  pick() { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.capture = 'environment'; inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => this.dlg(r.result, f.name); r.readAsDataURL(f); }; inp.click(); },
  load(src) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }); },
  gray(img, maxSide = 1100) { const k = Math.min(1, maxSide / Math.max(img.width, img.height)), W = Math.max(8, Math.round(img.width * k)), H = Math.max(8, Math.round(img.height * k)), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) g[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000; return { W, H, g }; },
  otsu(g) { const h = new Array(256).fill(0); g.forEach(v => h[v]++); const N = g.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * h[i]; let sB = 0, wB = 0, best = 0, th = 128; for (let t = 0; t < 256; t++) { wB += h[t]; if (!wB) continue; const wF = N - wB; if (!wF) break; sB += t * h[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = t; } } return th; },
  binarize({ W, H, g }, th, minBlob) { const B = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) B[i] = g[i] < th ? 1 : 0; let dark = 0; B.forEach(v => dark += v); if (dark > B.length * .5) for (let i = 0; i < B.length; i++) B[i] ^= 1;
    // drop tiny blobs (dust, specks)
    const seen = new Uint8Array(W * H); for (let s = 0; s < B.length; s++) { if (!B[s] || seen[s]) continue; const st = [s], comp = []; seen[s] = 1; while (st.length) { const c = st.pop(); comp.push(c); const x = c % W, y = (c / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const k = yy * W + xx; if (B[k] && !seen[k]) { seen[k] = 1; st.push(k); } } } if (comp.length < minBlob) comp.forEach(c => B[c] = 0); }
    return B; },
  thin(B, W, H) { const N = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : B[y * W + x]; let ch = true, it = 0;
    while (ch && it++ < 60) { ch = false; for (let pass = 0; pass < 2; pass++) { const del = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!B[y * W + x]) continue;
          const p2 = N(x, y - 1), p3 = N(x + 1, y - 1), p4 = N(x + 1, y), p5 = N(x + 1, y + 1), p6 = N(x, y + 1), p7 = N(x - 1, y + 1), p8 = N(x - 1, y), p9 = N(x - 1, y - 1), b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (b < 2 || b > 6) continue;
          const s = [p2, p3, p4, p5, p6, p7, p8, p9, p2]; let a = 0; for (let k = 0; k < 8; k++) if (!s[k] && s[k + 1]) a++; if (a !== 1) continue;
          if (pass === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue; del.push(y * W + x); }
        if (del.length) { ch = true; del.forEach(i => B[i] = 0); } } } return B; },
  trace(B, W, H) { const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && B[y * W + x];
    // m-connectivity: a diagonal neighbour counts only when neither shared 4-neighbour is set (removes staircase ambiguity)
    const nb = i => { const x = i % W, y = (i / W) | 0, o = []; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + dx, y + dy)) o.push((y + dy) * W + x + dx);
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (at(x + dx, y + dy) && !at(x + dx, y) && !at(x, y + dy)) o.push((y + dy) * W + x + dx); return o; };
    const deg = new Uint8Array(W * H); for (let i = 0; i < B.length; i++) if (B[i]) deg[i] = nb(i).length; const used = new Set(), ek = (a, b) => a < b ? a + ',' + b : b + ',' + a, paths = [];
    const walk = (s, n1) => { const p = [s, n1]; used.add(ek(s, n1)); let prev = s, cur = n1, g = 0; while (deg[cur] === 2 && g++ < 1e6) { const nx = nb(cur).find(q => q !== prev && !used.has(ek(cur, q))); if (nx == null) break; used.add(ek(cur, nx)); p.push(nx); prev = cur; cur = nx; if (cur === s) break; } return p; };
    for (let i = 0; i < B.length; i++) if (B[i] && deg[i] !== 2) nb(i).forEach(q => { if (!used.has(ek(i, q))) paths.push(walk(i, q)); });
    for (let i = 0; i < B.length; i++) if (B[i] && deg[i] === 2) { const q = nb(i)[0]; if (!used.has(ek(i, q))) paths.push(walk(i, q)); }
    const ends = new Map(), add = (k, p) => { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(p); }; paths.forEach(p => { add(p[0], p); add(p[p.length - 1], p); });
    let merged = true; while (merged) { merged = false; for (const [k, L] of ends) { const live = L.filter(p => !p.dead); if (live.length !== 2 || live[0] === live[1]) continue; let [a, b] = live; if (a[a.length - 1] !== k) a.reverse(); if (b[0] !== k) b.reverse(); const c = a.concat(b.slice(1)); a.dead = b.dead = true; ends.delete(k); add(c[0], c); add(c[c.length - 1], c); paths.push(c); merged = true; break; } }
    return paths.filter(p => !p.dead).map(p => p.map(i => ({ x: i % W, y: (i / W) | 0 }))); },
  dp(pts, tol) { if (pts.length < 3) return pts; let md = 0, mi = 0; const A = pts[0], Bp = pts[pts.length - 1], L = Math.hypot(Bp.x - A.x, Bp.y - A.y);
    for (let i = 1; i < pts.length - 1; i++) { const d = L < 1e-9 ? Math.hypot(pts[i].x - A.x, pts[i].y - A.y) : Math.abs((Bp.x - A.x) * (A.y - pts[i].y) - (A.x - pts[i].x) * (Bp.y - A.y)) / L; if (d > md) { md = d; mi = i; } }
    return md > tol ? [...this.dp(pts.slice(0, mi + 1), tol).slice(0, -1), ...this.dp(pts.slice(mi), tol)] : [A, Bp]; },
  circleFit(p) { const n = p.length; if (n < 10) return null; let cx = 0, cy = 0; p.forEach(q => { cx += q.x; cy += q.y; }); cx /= n; cy /= n; const rs = p.map(q => Math.hypot(q.x - cx, q.y - cy)), r = rs.reduce((a, b) => a + b, 0) / n; const dev = Math.max(...rs.map(v => Math.abs(v - r))); return r > 3 && dev < Math.max(1.6, r * .07) ? { c: { x: cx, y: cy }, r } : null; },
  vectorize(img, o = {}) {
    const G = this.gray(img), th = o.th ?? this.otsu(G.g), B = this.binarize(G, th, o.minBlob ?? 12); this.thin(B, G.W, G.H);
    let paths = this.trace(B, G.W, G.H).filter(p => p.length >= 3); const all = paths.flat(); if (!all.length) return { ents: [], th };
    const minX = Math.min(...all.map(p => p.x)), maxX = Math.max(...all.map(p => p.x)), minY = Math.min(...all.map(p => p.y)), maxY = Math.max(...all.map(p => p.y));
    const sc = (+o.width > 0 ? +o.width : (maxX - minX)) / Math.max(1, maxX - minX), minLen = (o.minLenPct ?? 2) / 100 * (maxX - minX);
    const X = p => +((p.x - minX) * sc).toFixed(3), Y = p => +((maxY - p.y) * sc).toFixed(3), ents = [];
    const plen = p => p.reduce((a, q, i) => i ? a + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0, 0);
    paths.forEach(p => { if (plen(p) < minLen) return; const closed = Math.hypot(p[0].x - p[p.length - 1].x, p[0].y - p[p.length - 1].y) < 3;
      const cf = closed && this.circleFit(p); if (cf) { ents.push({ type: 'circle', c: { x: X(cf.c), y: Y(cf.c) }, r: +(cf.r * sc).toFixed(3) }); return; }
      let q = this.dp(p, o.tol ?? 1.4);
      q = q.map((v, i) => { if (!i) return v; const a = q[i - 1], ang = Math.atan2(v.y - a.y, v.x - a.x) * 180 / Math.PI, m = ((ang % 90) + 90) % 90; if (m < 2.5 || m > 87.5) { if (Math.abs(v.y - a.y) < Math.abs(v.x - a.x)) return { x: v.x, y: a.y }; return { x: a.x, y: v.y }; } return v; });
      const pts = q.map(v => ({ x: X(v), y: Y(v) }));
      if (pts.length === 2) ents.push({ type: 'line', p1: pts[0], p2: pts[1] }); else ents.push(closed ? { type: 'pline', pts: pts.slice(0, -1), closed: true } : { type: 'pline', pts, closed: false }); });
    return { ents, th, sc, W: G.W, H: G.H, minX, maxY };
  },
  apply(ents) { let L = P.layers.find(l => l.name === this.LAYER); if (!L) { L = { id: uid('L'), name: this.LAYER, color: '#ffb347', lw: 1.2, lt: 'solid', vis: true, lock: false }; P.layers.push(L); }
    edit2D(LANG === 'en' ? 'Photo → DXF' : 'Ảnh → DXF', () => ents.forEach(e => P.ents.push({ ...e, id: uid(), layer: L.id }))); Doc.reindex(); UI.setWs('cad'); CAD.fit?.(); CAD.draw?.(); },
  async dlg(src, name) {
    const img = await this.load(src), tx = (v, e) => LANG === 'en' ? e : v; let res = null;
    const d = UI.modal(`<h3>${icon('import')}${tx('Ảnh bản vẽ → DXF', 'Drawing photo → DXF')}</h3><p class="mut" style="margin:0 0 6px">${esc(name || '')}</p>
      <canvas id="i2c" style="width:100%;max-height:42vh;object-fit:contain;background:#fff;border-radius:8px"></canvas>
      <div class="form2" style="margin-top:8px"><label>${tx('Chiều rộng thật (mm)', 'Real width (mm)')}<input type="number" step="any" id="i2w" placeholder="${tx('vd. 100', 'e.g. 100')}"></label><label>${tx('Ngưỡng đen/trắng', 'Threshold')}<input type="range" min="40" max="230" id="i2t"></label>
      <label>${tx('Bỏ nét ngắn hơn (% rộng)', 'Drop strokes shorter than (% width)')}<input type="number" step="any" id="i2m" value="2"></label><label>${tx('Độ mượt (px)', 'Smoothing (px)')}<input type="number" step="any" id="i2s" value="1.4"></label></div>
      <p class="hint" id="i2info">${tx('Chụp thẳng, đủ sáng, nền trắng. Chữ và mũi tên kích thước cũng thành nét — dùng “Bỏ nét ngắn” và xoá bớt sau. Số kích thước chưa được đọc tự động: nhập chiều rộng thật để đúng tỉ lệ.', 'Shoot straight on, well lit, white paper. Text and dimension arrows become strokes too — use “Drop short strokes” and delete leftovers. Dimension numbers are not read automatically: type the real width for the scale.')}</p>
      <div class="row gap" style="justify-content:flex-end"><button class="btn ghost" id="i2run">${icon('generate')}${tx('Vector hoá', 'Vectorise')}</button><button class="btn" id="i2ok" disabled>${icon('check')}${tx('Thêm vào bản vẽ', 'Add to drawing')}</button></div>`);
    const cv = d.querySelector('#i2c'), run = () => { const o = { width: +d.querySelector('#i2w').value || 0, th: +d.querySelector('#i2t').value, minLenPct: +d.querySelector('#i2m').value, tol: +d.querySelector('#i2s').value };
      res = this.vectorize(img, o); const k = Math.min(1, 1100 / Math.max(img.width, img.height)); cv.width = res.W || 10; cv.height = res.H || 10; const x = cv.getContext('2d'); x.globalAlpha = .35; x.drawImage(img, 0, 0, cv.width, cv.height); x.globalAlpha = 1;
      const s = res.sc ? 1 / res.sc : 1;
      if (res.ents.length) { x.strokeStyle = '#e5484d'; x.lineWidth = 2; const P2 = p => [p.x * s + res.minX, res.maxY - p.y * s];
        res.ents.forEach(e => { x.beginPath(); if (e.type === 'circle') { const [a, b] = P2(e.c); x.arc(a, b, e.r * s, 0, Math.PI * 2); } else { const pts = e.type === 'line' ? [e.p1, e.p2] : e.pts; pts.forEach((p, i) => { const [a, b] = P2(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); if (e.closed) x.closePath(); } x.stroke(); }); }
      const nc = res.ents.filter(e => e.type === 'circle').length; d.querySelector('#i2info').textContent = tx(`${res.ents.length} nét · ${nc} đường tròn · ngưỡng ${res.th}`, `${res.ents.length} strokes · ${nc} circles · threshold ${res.th}`); d.querySelector('#i2t').value = res.th; d.querySelector('#i2ok').disabled = !res.ents.length; };
    d.querySelector('#i2run').onclick = run; d.querySelector('#i2t').onchange = run; d.querySelector('#i2ok').onclick = () => { if (!res?.ents.length) return; UI.closeModal(); this.apply(res.ents); toast(tx(`Đã thêm ${res.ents.length} nét vào lớp “${this.LAYER}”`, `Added ${res.ents.length} strokes to the “${this.LAYER}” layer`), 'ok'); };
    setTimeout(run, 30);
  }
};
