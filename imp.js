// EasyCAM — 2D import of PDF (vector), STL and STEP (top-view outline) + "new drawing"
// PDF vector reader ported from MINI CAM (same author).
const IMP = {
  loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không tải được ' + src)); document.head.appendChild(s); }); },
  async pdfjs() {
    if (window.pdfjsLib) return window.pdfjsLib;
    try { const B6 = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/6.5.438/'; const L6 = await import(B6 + 'pdf.min.mjs'); L6.GlobalWorkerOptions.workerSrc = B6 + 'pdf.worker.min.mjs'; window.pdfjsLib = L6; return L6; } catch (e) { console.warn('pdf.js 6 failed, using 3', e); }
    const B = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
    await this.loadScript(B + 'pdf.worker.min.js'); await this.loadScript(B + 'pdf.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = B + 'pdf.worker.min.js';
    return window.pdfjsLib;
  },
  // ---- read vector paths of one page (units: inch from page origin) ----
  async pdfPage(page, L) {
    const ol = await page.getOperatorList(), O = L.OPS, sc = 1 / 72; let m = [1, 0, 0, 1, 0, 0], gs = { lw: 1, dash: false, col: 'k' }; const st = [];
    const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    const Pt = (x, y) => [(m[0] * x + m[2] * y + m[4]) * sc, (m[1] * x + m[3] * y + m[5]) * sc];
    const pieces = []; let path = [], cur = null, last = [0, 0];
    const flush = c => { if (cur && cur.length > 1) path.push({ pts: cur, closed: !!c }); cur = null; };
    const bez = (p0, p1, p2, p3) => { for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t; cur.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); } };
    const paint = stroke => { flush(); const lw = gs.lw * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); if (stroke) path.forEach(q => pieces.push({ ...q, lw, dash: gs.dash, col: gs.col })); path = []; };
    const SK = new Set([O.stroke, O.closeStroke, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke]), FL = new Set([O.fill, O.eoFill, O.endPath]);
    const close = () => { if (cur && cur.length > 2 && Math.hypot(cur[0][0] - cur[cur.length - 1][0], cur[0][1] - cur[cur.length - 1][1]) < 1e-6) cur.pop(); flush(true); };
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      if (fn === O.save) st.push([m.slice(), { ...gs }]); else if (fn === O.restore) { const q = st.pop(); if (q) { m = q[0]; gs = q[1]; } }
      else if (fn === O.transform) m = mul(m, a);
      else if (fn === O.paintFormXObjectBegin) { st.push([m.slice(), { ...gs }]); if (a && a[0]) m = mul(m, a[0]); } else if (fn === O.paintFormXObjectEnd) { const q = st.pop(); if (q) { m = q[0]; gs = q[1]; } }
      else if (fn === O.setLineWidth) gs.lw = a[0]; else if (fn === O.setDash) gs.dash = !!(a[0] && a[0].length);
      else if (fn === O.setStrokeRGBColor) { let r, g2, b; if (typeof a[0] === 'string' && a[0][0] === '#') { const h = a[0]; r = parseInt(h.slice(1, 3), 16); g2 = parseInt(h.slice(3, 5), 16); b = parseInt(h.slice(5, 7), 16); } else [r, g2, b] = a; gs.col = Math.max(r, g2, b) - Math.min(r, g2, b) > 60 ? 'c' : 'k'; }
      else if (fn === O.setGState && a && a[0]) { for (const [k, v] of a[0]) { if (k === 'LW') gs.lw = v; if (k === 'D') gs.dash = !!(v && v[0] && v[0].length); } }
      else if (SK.has(fn)) paint(true); else if (FL.has(fn)) paint(false);
      else if (fn === O.constructPath && typeof a[0] === 'number') { // pdf.js 4+: [paintOp, [pathData], minMax]
        const d = a[1] && a[1][0];
        if (d && d.length != null) { let k = 0; while (k < d.length) { const op = d[k++];
          if (op === 0) { flush(); last = Pt(d[k], d[k + 1]); cur = [last]; k += 2; }
          else if (op === 1) { if (!cur) cur = [last]; last = Pt(d[k], d[k + 1]); cur.push(last); k += 2; }
          else if (op === 2) { if (!cur) cur = [last]; const p1 = Pt(d[k], d[k + 1]), p2 = Pt(d[k + 2], d[k + 3]), p3 = Pt(d[k + 4], d[k + 5]); bez(last, p1, p2, p3); last = p3; k += 6; }
          else if (op === 3) { if (!cur) cur = [last]; const q1 = Pt(d[k], d[k + 1]), p3 = Pt(d[k + 2], d[k + 3]); bez(last, [last[0] + 2 / 3 * (q1[0] - last[0]), last[1] + 2 / 3 * (q1[1] - last[1])], [p3[0] + 2 / 3 * (q1[0] - p3[0]), p3[1] + 2 / 3 * (q1[1] - p3[1])], p3); last = p3; k += 4; }
          else if (op === 4) close(); else break; } }
        flush(); if (SK.has(a[0])) paint(true); else paint(false);
      }
      else if (fn === O.constructPath) {
        const ops = a[0], c = a[1]; let k = 0;
        for (const op of ops) {
          if (op === O.moveTo) { flush(); last = Pt(c[k], c[k + 1]); cur = [last]; k += 2; }
          else if (op === O.lineTo) { if (!cur) cur = [last]; last = Pt(c[k], c[k + 1]); cur.push(last); k += 2; }
          else if (op === O.curveTo) { if (!cur) cur = [last]; const p1 = Pt(c[k], c[k + 1]), p2 = Pt(c[k + 2], c[k + 3]), p3 = Pt(c[k + 4], c[k + 5]); bez(last, p1, p2, p3); last = p3; k += 6; }
          else if (op === O.curveTo2) { if (!cur) cur = [last]; const p2 = Pt(c[k], c[k + 1]), p3 = Pt(c[k + 2], c[k + 3]); bez(last, last, p2, p3); last = p3; k += 4; }
          else if (op === O.curveTo3) { if (!cur) cur = [last]; const p1 = Pt(c[k], c[k + 1]), p3 = Pt(c[k + 2], c[k + 3]); bez(last, p1, p3, p3); last = p3; k += 4; }
          else if (op === O.closePath) close();
          else if (op === O.rectangle) { flush(); const x = c[k], y = c[k + 1], w = c[k + 2], h = c[k + 3]; path.push({ pts: [Pt(x, y), Pt(x + w, y), Pt(x + w, y + h), Pt(x, y + h)], closed: true }); k += 4; }
        }
        flush();
      }
    }
    const v = page.view; pieces.forEach(q => { q.pts = q.pts.map(p => [p[0] - v[0] * sc, p[1] - v[1] * sc]); });
    const texts = []; try { const tc = await page.getTextContent(); tc.items.forEach(it => { if (it.str && it.str.trim()) texts.push({ s: it.str.trim(), x: (it.transform[4] - v[0]) * sc, y: (it.transform[5] - v[1]) * sc, w: (it.width || 0) * sc }); }); } catch (e) { }
    return { pieces, texts, pw: (v[2] - v[0]) * sc, ph: (v[3] - v[1]) * sc };
  },
  async pdf(buf, name) {
    toast('Đang đọc PDF…', 'info');
    let L; try { L = await this.pdfjs(); } catch (e) { return toast('PDF cần mạng để tải bộ đọc pdf.js — thử lại khi có mạng.', 'err', 6000); }
    let doc; try { doc = await L.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise; } catch (e) { return toast('Không mở được PDF: ' + e.message, 'err', 6000); }
    const N = Math.min(doc.numPages, 12);
    const go = async n => { try { await this.pdfSheet(doc, L, n, name); } catch (e) { console.error(e); toast('Lỗi đọc PDF trang ' + n + ': ' + e.message, 'err', 6000); } };
    if (N === 1) return go(1);
    // several sheets: pick one (thumbnails)
    const thumbs = []; for (let n = 1; n <= N; n++) { try { const pg = await doc.getPage(n), vp = pg.getViewport({ scale: 0.5 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: cx, viewport: vp }).promise; thumbs.push(cv.toDataURL('image/jpeg', .75)); } catch (e) { thumbs.push(''); } }
    const d = UI.modal(`<h3>Chọn trang bản vẽ</h3><p class="mut" style="margin:0 0 10px;font-size:13px">${esc(name)} có ${doc.numPages} trang — chọn trang có hình chiếu cần lập trình.</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px">${thumbs.map((t, i) => `<button class="skin" data-pg="${i + 1}">${t ? `<img src="${t}" style="width:100%;border-radius:8px;background:#fff">` : ''}<b>Trang ${i + 1}</b></button>`).join('')}</div><div class="acts"><button class="btn ghost" id="pgX">Hủy</button></div>`);
    d.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { UI.closeModal(); go(+b.dataset.pg); }); $('#pgX').onclick = () => UI.closeModal();
  },
  // find the main orthographic view, its units and drawing scale, and import it
  async pdfSheet(doc, L, n, name) {
    const pg = await this.pdfPage(await doc.getPage(n), L);
    const allTxt = pg.texts.map(t => t.s).join(' ').toUpperCase(), inch = /INCH/.test(allTxt) || !/MILLIMET|\bMM\b/.test(allTxt) && pg.texts.some(t => /^\.\d{2,4}$|^\d\.\d{3}$/.test(t.s));
    const bb = pts => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); return { x0, y0, x1, y1 }; };
    let pcs = pg.pieces.filter(q => q.pts.length > 1).map(q => ({ ...q, b: bb(q.pts) }));
    pcs = pcs.filter(q => !((q.b.x1 - q.b.x0) > pg.pw * .6 || (q.b.y1 - q.b.y0) > pg.ph * .6)); // sheet border
    if (!pcs.length) return toast('PDF không có nét vector (có thể là ảnh quét)', 'err', 5000);
    const lws = pcs.filter(q => q.col !== 'c').map(q => q.lw).sort((a, b) => a - b), thick = (lws[Math.floor(lws.length * .7)] || 1) * .8;
    const isMain = q => !q.dash && q.col !== 'c' && q.lw >= thick;
    // main view: connected groups of main lines (touching ends / T-joints); biggest axis-aligned group that is not the title block
    const main = pcs.filter(isMain), nM = main.length, par = main.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i])), tolJ = 0.012;
    const onSeg = (p, q) => { for (let k = 1; k < q.pts.length; k++) { const a2 = q.pts[k - 1], b2 = q.pts[k], dx = b2[0] - a2[0], dy = b2[1] - a2[1], L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - a2[0]) * dx + (p[1] - a2[1]) * dy) / L2)); if (Math.hypot(a2[0] + dx * t - p[0], a2[1] + dy * t - p[1]) < tolJ) return true; } return false; };
    for (let i = 0; i < nM; i++) { const A = main[i], ends = [A.pts[0], A.pts[A.pts.length - 1]]; for (let j = 0; j < nM; j++) { if (i === j || f(i) === f(j)) continue; const Bq = main[j].b; if (ends.some(p => p[0] > Bq.x0 - tolJ && p[0] < Bq.x1 + tolJ && p[1] > Bq.y0 - tolJ && p[1] < Bq.y1 + tolJ && onSeg(p, main[j]))) par[f(i)] = f(j); } }
    const comps = new Map(); main.forEach((q, i) => { const r = f(i); (comps.get(r) || comps.set(r, []).get(r)).push(q); });
    const cands = [...comps.values()].map(ps => {
      const touches = (p, q) => ps.some(o => o !== q && p[0] > o.b.x0 - tolJ && p[0] < o.b.x1 + tolJ && p[1] > o.b.y0 - tolJ && p[1] < o.b.y1 + tolJ && onSeg(p, o));
      const solid = ps.filter(q => q.closed || (touches(q.pts[0], q) && touches(q.pts[q.pts.length - 1], q)));
      const segs = []; (solid.length ? solid : ps).forEach(q => { for (let k = 1; k < q.pts.length; k++) segs.push([q.pts[k - 1], q.pts[k]]); });
      let o = 0, t = 0; const op = []; segs.forEach(([a2, b2]) => { const dx = b2[0] - a2[0], dy = b2[1] - a2[1], l = Math.hypot(dx, dy); t += l; if (Math.abs(dx) < l * .03 || Math.abs(dy) < l * .03) { o += l; if (l > 0.05) op.push(a2, b2); } });
      const B2 = op.length ? bb(op) : bb(segs.flat()), nTxt = pg.texts.filter(tt => tt.x > B2.x0 && tt.x < B2.x1 && tt.y > B2.y0 && tt.y < B2.y1).length;
      return { ps, B: B2, w: B2.x1 - B2.x0, h: B2.y1 - B2.y0, ortho: t ? o / t : 0, nTxt };
    }).filter(c => c.w > 0.3 && c.h > 0.3 && c.w < pg.pw * .55 && c.h < pg.ph * .55 && c.ortho > 0.5 && c.nTxt < 6).sort((x, y) => y.w * y.h - x.w * x.h);
    let V;
    if (cands.length) { const B0 = cands[0].B, tol = 0.03; V = { B: B0, ps: main.filter(q => q.b.x0 >= B0.x0 - tol && q.b.x1 <= B0.x1 + tol && q.b.y0 >= B0.y0 - tol && q.b.y1 <= B0.y1 + tol) }; }
    else { toast('Không tìm thấy hình chiếu chính — nhập toàn bộ nét chính', 'info', 4000); V = { ps: main, B: bb(main.flatMap(q => q.pts)) }; }
    const B = V.B, W = B.x1 - B.x0, H = B.y1 - B.y0;
    // drawing scale from dimension numbers near the view (value / measured page length ≈ a nice scale)
    const nice = [0.25, 0.5, 2 / 3, 0.75, 1, 4 / 3, 1.5, 2, 3, 4, 5, 10], vote = new Map(), near = pg.texts.filter(t => t.x > B.x0 - 1.5 && t.x < B.x1 + 1.5 && t.y > B.y0 - 1.5 && t.y < B.y1 + 1.5);
    const bubbles = pcs.filter(q => q.col === 'c' && (q.b.x1 - q.b.x0) < 0.4 && (q.b.y1 - q.b.y0) < 0.4).map(q => q.b), inBubble = t => bubbles.some(b2 => t.x > b2.x0 - .05 && t.x < b2.x1 + .05 && t.y > b2.y0 - .05 && t.y < b2.y1 + .05);
    near.forEach(t => { const raw = t.s.replace(/^\d+X\s*/i, '').replace(/^[ØR⌀]|"$/g, '').trim(), m = /^(\d*\.\d+|\d+)$/.exec(raw); if (!m || inBubble(t)) return; if (inch && !raw.includes('.')) return; const val = +m[1]; if (!(val > 0.05)) return; [W, H].forEach(meas => { const r = (inch ? val : val / 25.4) / meas; const k = nice.find(x => Math.abs(r / x - 1) < 0.012); if (k) vote.set(k, (vote.get(k) || 0) + 1 + val / 100); }); });
    const user = +(localStorage.getItem('easycam.pdfScale') || 1) || 1;
    let k = [...vote.entries()].sort((a, b) => b[1] - a[1])[0]?.[0], how = 'tự nhận từ kích thước';
    if (!k) { k = user; how = 'theo Cài đặt'; }
    const toMM = 25.4 * k, ox = B.x0, oy = B.y0, tr = q => ({ pts: q.pts.map(p => ({ x: (p[0] - ox) * toMM, y: (p[1] - oy) * toMM })), closed: q.closed });
    const inView = q => q.b.x0 >= B.x0 - 0.3 && q.b.x1 <= B.x1 + 0.3 && q.b.y0 >= B.y0 - 0.3 && q.b.y1 <= B.y1 + 0.3;
    const others = main.filter(q => !V.ps.includes(q));
    // rebuild clean closed outlines (outer boundary of every connected group of lines)
    let outl = []; try { outl = IMP.planar(V.ps.map(tr), 0.02 * toMM / 25.4 + 0.005); } catch (e) { console.warn(e); }
    const onOut = q => { const pts = tr(q).pts; return pts.every(p => outl.some(l => l.some((a, i) => { const b = l[(i + 1) % l.length]; return distSeg(p, a, b) < 0.03; }))); };
    const inner = outl.length ? V.ps.filter(q => !onOut(q)) : [];
    const groups2 = { 'PDF · hình chiếu chính': outl.length ? outl.map(pts => ({ pts, closed: true })) : V.ps.map(tr), 'PDF · nét phụ (hình chính)': inner.map(tr), 'PDF · nét khuất / tâm (hình chính)': pcs.filter(q => q.dash && inView(q)).map(tr), 'PDF · hình chiếu khác': others.map(tr), 'PDF · kích thước & ghi chú': pcs.filter(q => !isMain(q) && !q.dash).map(tr) };
    try { P.tols = TOL.parse(pg.texts, inch, toMM); } catch (e) { console.warn(e); }
    P.layers = P.layers.filter(l => !/^PDF ·/.test(l.name) || P.ents.some(e => e.layer === l.id));
    const cnt = this.addPolys(groups2, { 'PDF · hình chiếu chính': true, 'PDF · nét phụ (hình chính)': true, 'PDF · nét khuất / tâm (hình chính)': true, 'PDF · hình chiếu khác': false, 'PDF · kích thước & ghi chú': false }, 'Nhập PDF');
    if (inch && P.units !== 'in') { P.units = 'in'; try { localStorage.setItem('easycam.units', 'in'); } catch (e) { } UI.syncTg?.(); }
    const fu = v => inch ? fmt(v / 25.4, 3) + '″' : fmt(v, 2) + ' mm';
    toast(`PDF trang ${n}: hình chiếu chính ${fu(W * toMM)} × ${fu(H * toMM)} · tỉ lệ ${k === 1 ? '1:1' : k > 1 ? '1:' + fmt(k, 2) : fmt(1 / k, 2) + ':1'} (${how}) · ${cnt} đối tượng. Hình chiếu khác, kích thước để ở lớp ẩn.`, 'ok', 7000);
  },
  // ---- STL / STEP → top-view outline (boundary of each horizontal face level) ----
  mesh2D(pos, name) {
    const lv = new Map();
    for (let i = 0; i + 8 < pos.length; i += 9) {
      const a = [pos[i], pos[i + 1], pos[i + 2]], b = [pos[i + 3], pos[i + 4], pos[i + 5]], c = [pos[i + 6], pos[i + 7], pos[i + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], nz = u[0] * w[1] - u[1] * w[0], nl = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], nz);
      if (!nl || nz / nl < .995) continue; // up-facing flat faces only
      const z = Math.round(a[2] * 100) / 100; if (!lv.has(z)) lv.set(z, []); lv.get(z).push(a, b, c);
    }
    if (!lv.size) return toast('Không tìm thấy mặt phẳng ngang để lấy biên dạng 2D', 'err', 4000);
    const K = p => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`, all = new Map();
    for (const tri of lv.values()) {
      const cnt = new Map();
      for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { const p = tri[i + k], q = tri[i + (k + 1) % 3], ka = K(p), kb = K(q), key = ka < kb ? ka + '|' + kb : kb + '|' + ka; const o = cnt.get(key); cnt.set(key, o ? { n: o.n + 1, a: o.a, b: o.b } : { n: 1, a: p, b: q }); }
      for (const [key, e] of cnt) if (e.n === 1 && !all.has(key)) all.set(key, e);
    }
    const polys = this.chain([...all.values()].map(e => ({ a: { x: e.a[0], y: e.a[1] }, b: { x: e.b[0], y: e.b[1] } })));
    const n = this.addPolys({ ['Mô hình · ' + name.replace(/\.\w+$/, '')]: polys }, {}, 'Lấy biên dạng 2D');
    toast(`Biên dạng 2D từ ${name}: ${n} đối tượng (${lv.size} mức Z)`, 'ok', 4500);
  },
  chain(segs, tol = 1e-3) {
    const K = p => `${Math.round(p.x / tol)},${Math.round(p.y / tol)}`, adj = new Map(), used = new Set();
    segs.forEach((s, i) => { [K(s.a), K(s.b)].forEach(k => { if (!adj.has(k)) adj.set(k, []); adj.get(k).push(i); }); });
    const out = [];
    segs.forEach((s0, i0) => {
      if (used.has(i0)) return; used.add(i0); const pts = [s0.a, s0.b];
      for (let dir = 0; dir < 2; dir++) {
        for (; ;) { const end = pts[pts.length - 1], nx = (adj.get(K(end)) || []).find(j => !used.has(j)); if (nx == null) break; used.add(nx); const s = segs[nx]; pts.push(K(s.a) === K(end) ? s.b : s.a); }
        pts.reverse();
      }
      const closed = pts.length > 3 && K(pts[0]) === K(pts[pts.length - 1]); if (closed) pts.pop();
      out.push({ pts, closed });
    });
    return out;
  },
  // simplify a polyline: drop collinear points; detect full circles
  toEnt(pl) {
    let pts = pl.pts; if (pts.length < 2) return null;
    if (!pl.closed && pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 1e-3) { pts = pts.slice(0, -1); pl = { pts, closed: true }; }
    if (pl.closed && pts.length >= 8) {
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length, rs = pts.map(p => Math.hypot(p.x - cx, p.y - cy)), r = rs.reduce((a, b) => a + b, 0) / rs.length;
      const an = pts.map(p => Math.atan2(p.y - cy, p.x - cx)).sort((a, b) => a - b); let gap = an[0] + TAU - an[an.length - 1]; for (let i = 1; i < an.length; i++) gap = Math.max(gap, an[i] - an[i - 1]);
      if (r > 1e-3 && gap < 0.7 && rs.every(x => Math.abs(x - r) < Math.max(r * .015, .005))) return { type: 'circle', c: { x: cx, y: cy }, r: Math.round(r * 1e4) / 1e4 };
    }
    const keep = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = keep[keep.length - 1], b = pts[i], c = pts[i + 1] || (pl.closed ? keep[0] : null);
      if (c) { const cr = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), L = Math.hypot(c.x - a.x, c.y - a.y) || 1; if (Math.abs(cr) / L < 1e-4) continue; }
      keep.push(b);
    }
    if (keep.length === 2 && !pl.closed) return { type: 'line', p1: keep[0], p2: keep[1] };
    if (keep.length < 2) return null;
    return { type: 'pline', pts: keep, closed: pl.closed };
  },
  addPolys(groups, vis, label) {
    let n = 0;
    const cols = ['#4aa3ff', '#9aa4b2', '#f5a524', '#3ecf8e'];
    edit2D(label, () => {
      Object.entries(groups).forEach(([nm, polys], gi) => {
        if (!polys.length) return;
        let L = P.layers.find(x => x.name === nm); if (!L) { L = { id: uid('L'), name: nm, color: cols[gi % cols.length], lw: 1, lt: 'solid', vis: vis[nm] !== false, lock: false }; P.layers.push(L); }
        polys.forEach(pl => { const e = this.toEnt(pl); if (e) { P.ents.push({ id: uid(), layer: L.id, ...e }); n++; } });
      });
    });
    Doc.reindex(); CAD.fit(); try { UI.rightCards(); } catch (e) { } return n;
  },
  // one picker for every 2D-importable format
  pick2D() {
    const inp = $('#fileIn'); inp.accept = ''; inp.value = ''; // any file: iOS greys out unknown extensions otherwise
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return; const ext = f.name.split('.').pop().toLowerCase();
      try {
        if (ext === 'dxf') DXF.import(await f.text());
        else if (ext === 'pdf') await this.pdf(await f.arrayBuffer(), f.name);
        else if (ext === 'step' || ext === 'stp') { const n0 = P.feats.length; STEP.import(await f.text(), f.name); const m = P.feats[P.feats.length - 1]; if (P.feats.length > n0 && m?.pos) this.mesh2D(m.pos, f.name); }
        else if (ext === 'stl' || ext === 'obj') { const n0 = P.feats.length; M3.importMesh(await f.arrayBuffer(), f.name); const m = P.feats[P.feats.length - 1]; if (P.feats.length > n0 && m?.pos) this.mesh2D(m.pos, f.name); }
        else if (ext === 'zip') await ZIPX.open(await f.arrayBuffer(), f.name);
        else if (ZIPX.IMG.includes(ext) || /^image\//.test(f.type)) await ZIPX.image(f, f.name);
        else toast('Định dạng chưa hỗ trợ: ' + ext, 'err');
      } catch (e) { console.error(e); toast('Lỗi đọc ' + f.name + ': ' + e.message, 'err', 5000); }
    };
    inp.click();
  },
  newDrawing() {
    if (!P.ents.length) return toast('Bản vẽ đang trống', 'info'); this._clear();
  },
  _clear() { edit2D('Bản vẽ mới', () => { P.ents = []; P.cons = []; }); Doc.reindex(); CAD.st = {}; CAD.sel.clear(); CAD.draw(); toast('Đã xoá bản vẽ — bấm ↶ để lấy lại', 'info', 4000); }
};
// ---------- planar graph: rebuild closed outlines from broken / T-joined PDF lines ----------
IMP.planar = function (polys, tol) {
  const segs = []; polys.forEach(pl => { const p = pl.pts; for (let i = 1; i < p.length; i++) segs.push([p[i - 1], p[i]]); if (pl.closed && p.length > 2) segs.push([p[p.length - 1], p[0]]); });
  const N = segs.length, cuts = segs.map(() => [0, 1]), bbx = segs.map(([a, b]) => [Math.min(a.x, b.x) - tol, Math.min(a.y, b.y) - tol, Math.max(a.x, b.x) + tol, Math.max(a.y, b.y) + tol]);
  const proj = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1e-12, t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2; return { t, d: Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) }; };
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const A = bbx[i], B = bbx[j]; if (A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) continue;
    const [a, b] = segs[i], [c, d] = segs[j];
    // endpoint on the other segment (T-joint)
    [[c, i, a, b], [d, i, a, b], [a, j, c, d], [b, j, c, d]].forEach(([p, k, s0, s1]) => { const r = proj(p, s0, s1); if (r.d < tol && r.t > 1e-6 && r.t < 1 - 1e-6) cuts[k].push(r.t); });
    // proper crossing
    const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x); if (Math.abs(den) < 1e-12) continue;
    const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den, u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
    if (t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6) { cuts[i].push(t); cuts[j].push(u); }
  }
  const vid = new Map(), V = [], key = p => `${Math.round(p.x / tol)},${Math.round(p.y / tol)}`;
  const vtx = p => { const k = key(p); for (const kk of [k]) if (vid.has(kk)) return vid.get(kk); const id = V.length; V.push({ x: p.x, y: p.y }); vid.set(k, id); return id; };
  const E = new Set(), adj = new Map(), addE = (u, v) => { if (u === v) return; const k = u < v ? u + '_' + v : v + '_' + u; if (E.has(k)) return; E.add(k); (adj.get(u) || adj.set(u, new Set()).get(u)).add(v); (adj.get(v) || adj.set(v, new Set()).get(v)).add(u); };
  segs.forEach(([a, b], i) => { const ts = [...new Set(cuts[i].map(t => +t.toFixed(9)))].sort((x, y) => x - y); let prev = vtx(a); for (let k = 1; k < ts.length; k++) { const t = ts[k], p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, id = vtx(p); addE(prev, id); prev = id; } });
  // prune dangling edges (leaders, centre-line stubs)
  let changed = true; while (changed) { changed = false; for (const [v, s] of adj) if (s.size === 1) { const u = [...s][0]; adj.get(u)?.delete(v); adj.delete(v); changed = true; } else if (!s.size) adj.delete(v); }
  const ang = (u, v) => Math.atan2(V[v].y - V[u].y, V[v].x - V[u].x), order = new Map(); for (const [u, s] of adj) order.set(u, [...s].sort((p, q) => ang(u, p) - ang(u, q)));
  const used = new Set(), outer = [];
  for (const [u0, s] of adj) for (const v0 of s) {
    if (used.has(u0 + '>' + v0)) continue; const cyc = []; let u = u0, v = v0, guard = 0;
    while (!used.has(u + '>' + v) && guard++ < 100000) { used.add(u + '>' + v); cyc.push(u); const L = order.get(v); if (!L) break; const i = L.indexOf(u); const w = L[(i - 1 + L.length) % L.length]; u = v; v = w; }
    if (cyc.length < 3) continue; let A = 0; for (let k = 0; k < cyc.length; k++) { const p = V[cyc[k]], q = V[cyc[(k + 1) % cyc.length]]; A += p.x * q.y - q.x * p.y; }
    if (A < -1e-9) outer.push(cyc.slice().reverse().map(k => ({ x: V[k].x, y: V[k].y }))); // outer boundary of a connected component (CW → CCW)
  }
  return outer;
};
