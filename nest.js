// EasyCAM — sheet nesting (true-shape raster bottom-left fill with rotations), utilisation, cut estimate, DXF/CAD export
'use strict';
const Nest = {
  s: { W: 1220, H: 2440, t: 3, gap: 4, margin: 10, rot: 4, process: 'laser', maxSheets: 10, tabs: true, tabAuto: true, sf: 3, dyn: 2.5, tabN: 4, tabW: 0.5, breakMax: 300, tabType: 'break', tabPos: 'auto', lead: 'line', leadL: 3, pierceAt: 'corner' },
  parts: null, result: null, busy: false,
  defaultParts() { return [{ id: uid('n'), name: 'Tấm đế (từ bản vẽ)', src: 'cad', qty: 12 }, { id: uid('n'), name: 'Pát L 80×40', src: 'rect', w: 80, h: 40, qty: 30 }, { id: uid('n'), name: 'Mặt bích Ø120', src: 'circle', d: 120, hole: 60, qty: 8 }]; },
  shapes(p) { // returns loops (outer first, then holes) in local coords
    if (p.src === 'rect') return [[{ x: 0, y: 0 }, { x: p.w, y: 0 }, { x: p.w, y: p.h }, { x: 0, y: p.h }]];
    if (p.src === 'circle') { const o = [arcPts({ x: 0, y: 0 }, p.d / 2, 0, TAU, .2).slice(0, -1)]; if (p.hole > 0) o.push(arcPts({ x: 0, y: 0 }, p.hole / 2, 0, TAU, .2).slice(0, -1)); return o; }
    const { loops } = chainsFrom(P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis)); if (!loops.length) return null;
    const outer = loops.filter(l => l.depth === 0).sort((a, b) => b.area - a.area)[0]; return [outer.pts, ...loops.filter(l => l.depth === 1 && ptInPoly(l.pts[0], outer.pts)).map(l => l.pts)];
  },
  area(loops) { return Math.abs(polyArea(loops[0])) - loops.slice(1).reduce((a, l) => a + Math.abs(polyArea(l)), 0); },
  run() {
    const s = this.s, res = Math.max(s.W, s.H) / 360, nx = Math.ceil(s.W / res), ny = Math.ceil(s.H / res), pad = Math.ceil(s.gap / 2 / res);
    const insts = [];
    for (const p of this.parts) { const L = this.shapes(p); if (!L) continue; for (let q = 0; q < p.qty; q++) insts.push({ p, L, a: this.area(L) }); }
    insts.sort((a, b) => b.a - a.a);
    const masks = new Map(); // per part+rotation raster
    const mask = (p, L, rot) => { const key = p.id + ':' + rot; if (masks.has(key)) return masks.get(key);
      const ang = rot * Math.PI / 2, pts = L[0].map(v => V.rot(v, { x: 0, y: 0 }, ang)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(v => { x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y); });
      const w = Math.ceil((x1 - x0) / res) + 1 + 2 * pad, h = Math.ceil((y1 - y0) / res) + 1 + 2 * pad, m = new Uint8Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = { x: x0 + (i - pad) * res, y: y0 + (j - pad) * res }; if (ptInPoly(c, pts)) for (let dj = -pad; dj <= pad; dj++) for (let di = -pad; di <= pad; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < w && jj < h) m[jj * w + ii] = 1; } }
      const o = { w, h, m, x0: x0 - pad * res, y0: y0 - pad * res, ang }; masks.set(key, o); return o; };
    const sheets = []; const mg = Math.ceil(s.margin / res);
    const newSheet = () => { const occ = new Uint8Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i < mg || j < mg || i >= nx - mg || j >= ny - mg) occ[j * nx + i] = 1; const sh = { occ, placed: [] }; sheets.push(sh); return sh; };
    const fits = (occ, M, ox, oy) => { if (ox + M.w > nx || oy + M.h > ny) return false; for (let j = 0; j < M.h; j++) { const r = (oy + j) * nx + ox, mr = j * M.w; for (let i = 0; i < M.w; i++) if (M.m[mr + i] && occ[r + i]) return false; } return true; };
    let unplaced = 0;
    for (const it of insts) {
      let done = false;
      for (const sh of sheets.length ? sheets : [newSheet()]) { if (this.place(sh, it, mask, fits, nx, ny, res)) { done = true; break; } }
      if (!done) { if (sheets.length >= s.maxSheets) { unplaced++; continue; } const sh = newSheet(); if (!this.place(sh, it, mask, fits, nx, ny, res)) unplaced++; }
    }
    const partA = sheets.reduce((a, sh) => a + sh.placed.reduce((b, q) => b + q.a, 0), 0), sheetA = sheets.length * s.W * s.H;
    let cut = 0, pierce = 0; sheets.forEach(sh => sh.placed.forEach(q => { q.L.forEach(l => { cut += polyLen(l); pierce++; }); }));
    const spd = { laser: Math.max(400, 9000 / Math.max(s.t, .5)), plasma: Math.max(500, 6000 / Math.max(s.t, .5) ** .6), router: 1500, water: Math.max(80, 1200 / Math.max(s.t, .5)) }[s.process];
    this.result = { sheets, util: sheetA ? partA / sheetA * 100 : 0, cut, pierce, minutes: cut / spd + pierce * (s.process === 'laser' ? .02 : .05), unplaced, res, spd, count: insts.length - unplaced };
  },
  place(sh, it, mask, fits, nx, ny, res) {
    let best = null; const rots = [0, 1, 2, 3].slice(0, this.s.rot === 4 ? 4 : this.s.rot === 2 ? 2 : 1);
    for (const r of rots) { const M = mask(it.p, it.L, r);
      outer: for (let oy = 0; oy + M.h <= ny; oy++) for (let ox = 0; ox + M.w <= nx; ox++) { if (best && (oy > best.oy || oy === best.oy && ox >= best.ox)) break outer; if (sh.occ[oy * nx + ox] && sh.occ[(oy + M.h - 1) * nx + ox + M.w - 1]) { } if (fits(sh.occ, M, ox, oy)) { best = { ox, oy, M, r }; break outer; } } }
    if (!best) return false; const { ox, oy, M } = best;
    for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) if (M.m[j * M.w + i]) sh.occ[(oy + j) * nx + ox + i] = 1;
    const dx = ox * res - M.x0, dy = oy * res - M.y0; sh.placed.push({ p: it.p, a: it.a, L: it.L.map(l => l.map(v => V.add(V.rot(v, { x: 0, y: 0 }, M.ang), { x: dx, y: dy }))) });
    return true;
  },
  // ---- tabs / micro-joints: hold the part in the sheet, but still break out by hand ----
  tabPlan(p, L) {
    const s = this.s, mat = MATX.cur(), t = +s.t || 1, A = this.area(L), Lp = polyLen(L[0]);
    const proc = s.process, tau = 0.6 * (mat.uts || 400); // shear strength ≈ 0.6 × UTS (MPa = N/mm²)
    const h = proc === 'router' ? Math.max(0.5, Math.min(t * 0.35, 3)) : t; // router: partial-height bridge; thermal/water: full thickness
    const wMin = { laser: 0.3, plasma: 1.0, water: 0.8, router: 3 }[proc], wMax = { laser: 1.5, plasma: 3, water: 2.5, router: 10 }[proc];
    const m = A * t * (mat.rho || 7.85) / 1e6, Wg = m * 9.81;                                   // kg, N
    const Fp = { laser: 3, plasma: 8, water: 60 + 10 * t, router: (mat.kc || 1500) * Math.min(t, 6) * 0.05 }[proc]; // process side force on the part, N
    const Fd = s.sf * (s.dyn * Wg + Fp);                                                          // design load, N
    let n, w;
    if (s.tabAuto) {
      n = Math.max(L[0].length > 30 ? 3 : 2, Math.min(16, Math.ceil(Lp / (proc === 'router' ? 200 : 300))));
      w = Math.max(wMin, Fd / (n * tau * h));
      while (w > wMax && n < 24) { n++; w = Math.max(wMin, Fd / (n * tau * h)); }
      // too strong to break by hand? use the minimum width that is still safe
      w = +Math.min(Math.max(w, wMin), wMax).toFixed(2);
    } else { n = Math.max(1, Math.round(s.tabN)); w = Math.max(0.1, +s.tabW); }
    const Ft = tau * w * h, cap = n * Ft, sfReal = cap / Math.max(1e-6, s.dyn * Wg + Fp);
    const ok = sfReal >= s.sf * 0.999, hard = Ft > s.breakMax;
    return { n, w, h, m, Wg, Fp, Fd, Ft, cap, sfReal, ok, hard, tau, Lp };
  },
  tabPts(loop, n) { // evenly spaced by arc length, half a pitch in from the start
    const seg = [], P0 = loop; let tot = 0; for (let i = 0; i < P0.length; i++) { const a = P0[i], b = P0[(i + 1) % P0.length], l = V.dist(a, b); seg.push([a, b, l, tot]); tot += l; }
    const out = []; for (let k = 0; k < n; k++) { const d = (k + .5) * tot / n; const sg = seg.find(q => d >= q[3] && d <= q[3] + q[2]) || seg[seg.length - 1]; const u = sg[2] ? (d - sg[3]) / sg[2] : 0; out.push({ p: V.lerp(sg[0], sg[1], u), dir: V.norm(V.sub(sg[1], sg[0])) }); }
    return out;
  },
  whyMetal() {
    const m = MATX.cur(), g = m.g || '';
    if (/Nhôm/.test(g)) return 'Nhôm mềm, bền cắt thấp → cần cầu rộng hơn; khi cắt laser nhôm dễ chảy dính làm cầu dày ra, nên chọn cầu hẹp nhất còn an toàn.';
    if (/không gỉ|Inox/i.test(g + m.n)) return 'Inox bền và dẻo → cầu rất nhỏ đã đủ giữ; cầu to sẽ khó bẻ và để lại vết lồi cứng, phải mài.';
    if (/Đồng/.test(g)) return 'Đồng / đồng thau dẻo, phản xạ laser → cầu dễ bị cháy đứt; tăng số cầu thay vì tăng bề rộng.';
    if (/Titan/i.test(g + m.n)) return 'Titan bền rất cao → cầu nhỏ đủ giữ; cầu to gần như không bẻ tay được.';
    if (/Nhựa/i.test(g)) return 'Nhựa bền thấp và dễ mỏi → dùng nhiều cầu hơn, cầu cao hơn khi phay router.';
    return 'Thép: bền cắt ≈ 0,6 × giới hạn bền kéo; tấm càng dày, chi tiết càng nặng thì càng cần nhiều cầu.';
  },
  tabsHTML() {
    const s = this.s, mat = MATX.cur(); if (!this.parts?.length) return '';
    const rows = this.parts.map(p => { const L = this.shapes(p); if (!L) return ''; const T = this.tabPlan(p, L); return `<tr><td>${esc(p.name)}</td><td>${fmt(T.m, 3)} kg</td><td><b>${T.n}</b></td><td>${fmt(T.w, 2)} × ${fmt(T.h, 2)}</td><td>${fmt(T.Ft, 0)} N</td><td style="color:${T.ok ? 'var(--ok,#3ecf8e)' : 'var(--err,#e5484d)'}">${fmt(T.sfReal, 1)}${T.ok ? ' ✓' : ' ✗'}</td><td style="color:${T.hard ? 'var(--warn,#f5a524)' : 'inherit'}">${T.type === 'mill' ? 'Phay / mài bỏ' : T.hard ? 'Khó bẻ tay' : 'Bẻ tay được'}</td></tr>`; }).join('');
    return `<section class="pcard"><h3>${icon('lock')}Tabs (cầu nối giữ chi tiết)</h3>
      <div class="form3"><label>Dùng tabs<select data-s="tabs"><option value="1" ${s.tabs ? 'selected' : ''}>Có</option><option value="0" ${s.tabs ? '' : 'selected'}>Không</option></select></label>
      <label>Kiểu tab<select data-s="tabType"><option value="break" ${s.tabType !== 'mill' ? 'selected' : ''}>Bẻ tay (micro-joint)</option><option value="mill" ${s.tabType === 'mill' ? 'selected' : ''}>Phay / mài bỏ sau</option></select></label>
      <label>Vị trí tab<select data-s="tabPos"><option value="auto" ${s.tabPos !== 'manual' ? 'selected' : ''}>Tự động (đoạn thẳng dài)</option><option value="manual" ${s.tabPos === 'manual' ? 'selected' : ''}>Chọn bằng tay trên tấm</option></select></label>
      <label>Tính tabs<select data-s="tabAuto"><option value="1" ${s.tabAuto ? 'selected' : ''}>Tự động</option><option value="0" ${s.tabAuto ? '' : 'selected'}>Tự nhập</option></select></label>
      <label>Hệ số an toàn<input type="number" step="0.5" min="1" data-s="sf" value="${s.sf}"></label>
      <label>Hệ số rung / bốc tấm<input type="number" step="0.5" min="1" data-s="dyn" value="${s.dyn}"></label>
      ${s.tabAuto ? '' : `<label>Số tab / chi tiết<input type="number" min="1" data-s="tabN" value="${s.tabN}"></label><label>Rộng tab (mm)<input type="number" step="0.1" data-s="tabW" value="${s.tabW}"></label>`}
      <label>Lực bẻ tay tối đa / tab (N)<input type="number" step="10" data-s="breakMax" value="${s.breakMax}"></label></div>
      <div class="scroll"><table class="tbl"><thead><tr><th>Chi tiết</th><th>Khối lượng</th><th>Số tab</th><th>Rộng × cao (mm)</th><th>Sức giữ 1 tab</th><th>Hệ số an toàn</th><th>Tháo</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint"><b>Cách tính:</b> sức giữ 1 tab = τ × rộng × cao, với τ ≈ 0,6 × bền kéo ${esc(mat.n)} = ${fmt(0.6 * (mat.uts || 400), 0)} MPa. Tải thiết kế = hệ số an toàn × (hệ số rung × trọng lượng + lực quá trình cắt: khí laser/plasma, tia nước, lực dao router). Tự động: chọn số tab theo chu vi rồi lấy bề rộng nhỏ nhất vẫn đủ an toàn, để vừa giữ chắc vừa bẻ tay được. Router: tab chỉ cao một phần chiều dày.</p>
      <p class="hint"><b>Vì sao theo kim loại:</b> ${esc(this.whyMetal())}</p></section>`;
  },
  render(el) {
    this.parts ||= this.defaultParts(); const s = this.s, R = this.result, mat = MATX.cur();
    const pc = ['#3d8bff', '#ff8a3d', '#19d3b0', '#c77dff', '#ffd166', '#ff5c8a', '#7bd88f'];
    el.innerHTML = `<div class="pg"><header class="pghead"><div><h2>Xếp tấm</h2><p class="mut">Xếp chi tiết theo đúng hình dạng lên tấm, xoay 90°, tính % sử dụng, chiều dài cắt và thời gian</p></div><button class="btn" id="nRun">${icon('generate')}Xếp tấm</button></header>
    <div class="pgrid">
      <section class="pcard"><h3>${icon('nest')}Tấm & quy trình</h3><div class="form3">
        <label>Rộng tấm (mm)<input type="number" data-s="W" value="${s.W}"></label><label>Dài tấm (mm)<input type="number" data-s="H" value="${s.H}"></label><label>Dày (mm)<input type="number" step="any" data-s="t" value="${s.t}"></label>
        <label>Khe giữa chi tiết<input type="number" step="any" data-s="gap" value="${s.gap}"></label><label>Lề tấm<input type="number" data-s="margin" value="${s.margin}"></label><label>Xoay<select data-s="rot"><option value="1" ${s.rot == 1 ? 'selected' : ''}>Không</option><option value="2" ${s.rot == 2 ? 'selected' : ''}>0/90°</option><option value="4" ${s.rot == 4 ? 'selected' : ''}>0/90/180/270°</option></select></label>
        <label>Cắt bằng<select data-s="process">${Object.entries({ laser: 'Laser', plasma: 'Plasma', water: 'Tia nước', router: 'Router' }).map(([k, v]) => `<option value="${k}" ${s.process === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Số tấm tối đa<input type="number" data-s="maxSheets" value="${s.maxSheets}"></label><label>Khổ chuẩn<select id="nStd"><option value="">—</option><option>1220x2440</option><option>1500x3000</option><option>1000x2000</option><option>600x1200</option></select></label>
      </div><p class="hint">Vật liệu: ${esc(mat.n)} (đổi ở tab Vật liệu).</p></section>
      <section class="pcard"><h3>${icon('layers')}Chi tiết cần xếp</h3><div class="list">${this.parts.map((p, i) => `<div class="li"><span class="sw2" style="background:${pc[i % pc.length]}"></span><span class="nm"><input type="text" data-p="${i}:name" value="${esc(p.name)}" style="height:30px;border-color:transparent;background:transparent;padding:0 2px"><small>${p.src === 'cad' ? 'Biên dạng ngoài của bản vẽ 2D (kể cả lỗ)' : p.src === 'rect' ? `Chữ nhật <input type="number" data-p="${i}:w" value="${p.w}" style="width:64px;height:24px"> × <input type="number" data-p="${i}:h" value="${p.h}" style="width:64px;height:24px">` : p.src === 'lib' ? Nest.libRow(p, i) : `Tròn Ø<input type="number" data-p="${i}:d" value="${p.d}" style="width:64px;height:24px"> lỗ Ø<input type="number" data-p="${i}:hole" value="${p.hole || 0}" style="width:56px;height:24px">`}</small></span><label style="width:70px">SL<input type="number" min="0" data-p="${i}:qty" value="${p.qty}" style="height:32px"></label><button class="ib" data-del="${i}">${icon('trash')}</button></div>`).join('')}</div>
        <div class="row gap wrap" style="margin-top:8px"><button class="btn ghost sm" data-add="cad">${icon('cad')}Từ bản vẽ 2D</button><button class="btn ghost sm" data-add="rect">${icon('rect')}Chữ nhật</button><button class="btn ghost sm" data-add="circle">${icon('circle')}Tròn</button></div></section>
    </div>
    ${this.tabsHTML()}
    ${R ? `<div class="stat" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div><b>${fmt(R.util, 1)}%</b><small>Sử dụng tấm</small></div><div><b>${R.sheets.length}</b><small>Số tấm</small></div><div><b>${R.count}${R.unplaced ? ` <span style="color:var(--err)">(+${R.unplaced} không vừa)</span>` : ''}</b><small>Chi tiết đã xếp</small></div><div><b>${fmt(R.cut / 1000, 1)} m</b><small>Chiều dài cắt · ${R.pierce} lỗ mồi</small></div><div><b>${fmt(R.minutes, 1)}′</b><small>Thời gian cắt ~${fmt(R.spd, 0)} mm/ph</small></div><div><b>${fmt(R.sheets.length * s.W * s.H * s.t * mat.rho / 1e6, 1)} kg</b><small>Khối lượng tấm</small></div></div>
    <section class="pcard"><h3>${icon('nest')}Kết quả</h3><div class="row gap wrap" style="margin-bottom:10px"><button class="btn ghost sm" id="nDxf">${icon('export')}Xuất DXF</button><button class="btn ghost sm" id="nCad">${icon('cad')}Đưa tấm 1 sang bản vẽ 2D</button></div><div class="sheets">${R.sheets.map((_, i) => `<figure><canvas class="cv" data-sh="${i}"></canvas><figcaption>Tấm ${i + 1} · ${R.sheets[i].placed.length} chi tiết</figcaption></figure>`).join('')}</div></section>` : `<section class="pcard"><p class="empty">Nhấn “Xếp tấm” để chạy.</p></section>`}
    </div>`;
    const re = () => this.render(el);
    el.querySelectorAll('[data-s]').forEach(i => i.onchange = () => { s[i.dataset.s] = i.tagName === 'SELECT' && ['process', 'tabType', 'tabPos'].includes(i.dataset.s) ? i.value : ['tabs', 'tabAuto'].includes(i.dataset.s) ? i.value === '1' : +i.value; this.result = null; re(); });
    $('#nStd', el).onchange = e => { const [w, h] = e.target.value.split('x').map(Number); if (w) { s.W = w; s.H = h; this.result = null; re(); } };
    el.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { const [k, f] = i.dataset.p.split(':'); this.parts[+k][f] = i.type === 'number' ? +i.value : i.value; this.result = null; });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { this.parts.splice(+b.dataset.del, 1); this.result = null; re(); });
    el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const k = b.dataset.add; this.parts.push(k === 'rect' ? { id: uid('n'), name: 'Chữ nhật', src: 'rect', w: 100, h: 50, qty: 5 } : k === 'circle' ? { id: uid('n'), name: 'Đĩa tròn', src: 'circle', d: 80, hole: 0, qty: 5 } : { id: uid('n'), name: 'Chi tiết từ bản vẽ', src: 'cad', qty: 5 }); re(); });
    $('#nRun', el).onclick = () => { const b = $('#nRun', el); b.textContent = 'Đang xếp…'; setTimeout(() => { const t0 = performance.now(); try { this.run(); toast(`Xếp ${this.result.count} chi tiết trên ${this.result.sheets.length} tấm (${fmt(performance.now() - t0, 0)} ms)`, 'ok'); } catch (e) { toast('Lỗi xếp tấm: ' + e.message, 'err'); } re(); }, 30); };
    if (R) {
      el.querySelectorAll('[data-sh]').forEach(cv => { const sh = R.sheets[+cv.dataset.sh], w = cv.clientWidth || 300, k = w / s.W, h = s.H * k; cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; cv.style.height = h + 'px'; const c = cv.getContext('2d'); c.scale(devicePixelRatio, devicePixelRatio);
        c.fillStyle = '#5b6672'; c.fillRect(0, 0, w, h); c.fillStyle = '#6d7884'; c.fillRect(s.margin * k, s.margin * k, (s.W - 2 * s.margin) * k, (s.H - 2 * s.margin) * k);
        sh.placed.forEach(q => { const col = pc[this.parts.indexOf(q.p) % pc.length]; c.beginPath(); q.L.forEach(l => { l.forEach((v, i) => i ? c.lineTo(v.x * k, h - v.y * k) : c.moveTo(v.x * k, h - v.y * k)); c.closePath(); }); c.fillStyle = col; c.globalAlpha = .85; c.fill('evenodd'); c.globalAlpha = 1; c.strokeStyle = '#0b0f13'; c.lineWidth = 1; c.stroke(); if (s.tabs) { const T = this.tabPlan(q.p, q.L); c.fillStyle = '#fff'; this.tabPts(q.L[0], T.n).forEach(({ p }) => { c.beginPath(); c.arc(p.x * k, h - p.y * k, Math.max(2, Math.min(4, T.w * k * 3)), 0, TAU); c.fill(); }); } }); });
      $('#nDxf', el).onclick = () => saveFile('easycam-nest.dxf', this.dxf(), 'application/dxf');
      $('#nCad', el).onclick = () => { const sh = R.sheets[0]; let lid; edit2D('Đưa kết quả xếp tấm', () => { let L = P.layers.find(l => l.name === 'Xếp tấm'); if (!L) { L = { id: uid('L'), name: 'Xếp tấm', color: '#ffd166', lw: 1, lt: 'solid', vis: true, lock: false }; P.layers.push(L); } lid = L.id; const off = { x: 0, y: -s.H - 50 }; P.ents.push({ id: uid(), type: 'pline', layer: lid, closed: true, pts: [{ x: 0, y: 0 }, { x: s.W, y: 0 }, { x: s.W, y: s.H }, { x: 0, y: s.H }].map(v => V.add(v, off)) }); sh.placed.forEach(q => q.L.forEach(l => P.ents.push({ id: uid(), type: 'pline', layer: lid, closed: true, pts: l.map(v => V.add(v, off)) }))); }); toast('Đã thêm vào layer “Xếp tấm” bên dưới bản vẽ', 'ok'); };
    }
  },
  dxf() {
    const o = [], g = (c, v) => o.push(c, v), R = this.result, s = this.s; g(0, 'SECTION'); g(2, 'ENTITIES');
    R.sheets.forEach((sh, si) => { const ox = si * (s.W + 100); const pl = pts => { g(0, 'POLYLINE'); g(8, 'SHEET' + (si + 1)); g(66, 1); g(70, 1); pts.forEach(v => { g(0, 'VERTEX'); g(8, 'SHEET' + (si + 1)); g(10, (v.x + ox).toFixed(4)); g(20, v.y.toFixed(4)); }); g(0, 'SEQEND'); };
      pl([{ x: 0, y: 0 }, { x: s.W, y: 0 }, { x: s.W, y: s.H }, { x: 0, y: s.H }]); sh.placed.forEach(q => { q.L.forEach(pl); if (s.tabs) { const T = this.tabPlan(q.p, q.L); this.tabPts(q.L[0], T.n).forEach(({ p, dir }) => { const a = V.add(p, V.mul(dir, -T.w / 2)), b = V.add(p, V.mul(dir, T.w / 2)); g(0, 'LINE'); g(8, 'TABS'); g(10, (a.x + ox).toFixed(4)); g(20, a.y.toFixed(4)); g(11, (b.x + ox).toFixed(4)); g(21, b.y.toFixed(4)); }); } }); });
    g(0, 'ENDSEC'); g(0, 'EOF'); return o.join('\n') + '\n';
  }
};
PAGES.nest = { hint: 'Xếp chi tiết lên tấm: true-shape, xoay, % sử dụng, thời gian cắt', render: el => Nest.render(el) };
