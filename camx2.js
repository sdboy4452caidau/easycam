// EasyCAM — CAM pack: 3D pencil / 3D rest finishing, project curves onto the model, 3D edge deburr, back-chamfer,
// plunge roughing, lathe live tooling (axial / radial drilling, Y-axis flat, keyway), M98/M97 subprograms,
// entry from outside the stock, automatic coolant + chip breaking, layer-name rules.
'use strict';
const CX2 = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  // ---------- drop-cutter surface for a tool profile ----------
  prof(T, r) { r = r ?? T.d / 2; if (T.type === 'ball' || T.type === 'lollipop') return d => r - Math.sqrt(Math.max(0, r * r - d * d)); if (T.type === 'bull' && T.cr > 0) { const cr = Math.min(T.cr, r); return d => d <= r - cr ? 0 : cr - Math.sqrt(Math.max(0, cr * cr - (d - (r - cr)) ** 2)); }
    if (['chamfer', 'spot', 'engrave'].includes(T.type) && T.ang > 0) { const k = 1 / Math.tan(T.ang / 2 * DEG); return d => d * k; } return () => 0; },
  drop(HM, r, pf) { const { nx, ny, h, res } = HM, kr = Math.ceil(r / res), ker = []; for (let dj = -kr; dj <= kr; dj++) for (let di = -kr; di <= kr; di++) { const dd = Math.hypot(di, dj) * res; if (dd <= r) ker.push(di, dj, pf(dd)); }
    const zt = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let m = -1e9; for (let q = 0; q < ker.length; q += 3) { const ii = i + ker[q], jj = j + ker[q + 1]; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue; const v = h[jj * nx + ii] - ker[q + 2]; if (v > m) m = v; } zt[j * nx + i] = m < -1e8 ? NaN : m; } return zt; },
  hm(setup, S, div = 300) { if (!M3.ok || !M3.solids?.length) R(this.tx('cần một khối 3D (dựng ở tab 3D hoặc nhập STL/STEP)', 'needs a 3D model')); const res = clamp(Math.max(S.x1 - S.x0, S.y1 - S.y0) / div, 0.15, 1.5); return GEN.heightmap(setup, res); },
  at(HM, A, x, y) { const i = Math.round((x - HM.x0) / HM.res), j = Math.round((y - HM.y0) / HM.res); return i < 0 || j < 0 || i >= HM.nx || j >= HM.ny ? NaN : A[j * HM.nx + i]; },
  emitRuns(B, pts, link) { const runs = []; let cur = []; pts.forEach(p => { if (isNaN(p.z)) { if (cur.length) runs.push(cur); cur = []; } else cur.push(p); }); if (cur.length) runs.push(cur);
    runs.forEach(run => { if (run.length < 2) return; const k = run; if (!B.cur || !(link && V.dist(B.cur, k[0]) < link)) B.goto(k[0].x, k[0].y, k[0].z); else { const lift = Math.max(B.cur.z, k[0].z) + 0.5; B.feed(B.cur.x, B.cur.y, lift); B.feed(k[0].x, k[0].y, lift); B.feed(k[0].x, k[0].y, k[0].z); } k.forEach(p => B.feed(p.x, p.y, p.z)); }); },
  // ---------- 3D edges (convex top edges between an up-facing face and a wall) ----------
  edges3d() { const tris = M3.allTris(), key = (a, b, c) => `${Math.round(a * 1e3)},${Math.round(b * 1e3)},${Math.round(c * 1e3)}`, E = new Map();
    for (let t = 0; t < tris.length; t += 9) { const P0 = [tris[t], tris[t + 1], tris[t + 2]], P1 = [tris[t + 3], tris[t + 4], tris[t + 5]], P2 = [tris[t + 6], tris[t + 7], tris[t + 8]], u = P1.map((v, i) => v - P0[i]), w = P2.map((v, i) => v - P0[i]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map(x => x / l); const c = [0, 1, 2].map(i => (P0[i] + P1[i] + P2[i]) / 3);
      [[P0, P1], [P1, P2], [P2, P0]].forEach(([a, b]) => { const ka = key(...a), kb = key(...b), k = ka < kb ? ka + '|' + kb : kb + '|' + ka; const e = E.get(k); if (e) e.f.push({ n, c }); else E.set(k, { a, b, f: [{ n, c }] }); }); }
    const segs = []; for (const e of E.values()) { if (e.f.length !== 2) continue; const up = e.f.find(f => f.n[2] > .95), wall = e.f.find(f => Math.abs(f.n[2]) < .25); if (!up || !wall || Math.abs(e.a[2] - e.b[2]) > 1e-3) continue;
      const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], nw = V.norm({ x: wall.n[0], y: wall.n[1] }); if ((up.c[0] - mid[0]) * nw.x + (up.c[1] - mid[1]) * nw.y > -1e-6) continue; // concave → skip
      segs.push({ a: { x: e.a[0], y: e.a[1] }, b: { x: e.b[0], y: e.b[1] }, z: e.a[2], n: nw }); }
    // chain
    const K = p => `${Math.round(p.x * 1e3)},${Math.round(p.y * 1e3)}`, at = new Map(); segs.forEach((s, i) => { [K(s.a), K(s.b)].forEach(k => { (at.get(k) || at.set(k, []).get(k)).push(i); }); });
    const used = new Set(), chains = [];
    segs.forEach((s0, i0) => { if (used.has(i0)) return; used.add(i0); let pts = [{ p: s0.a, n: [s0.n] }, { p: s0.b, n: [s0.n] }], z = s0.z;
      for (const end of [1, 0]) { for (let g = 0; g < 1e5; g++) { const tip = end ? pts[pts.length - 1] : pts[0], nx = (at.get(K(tip.p)) || []).find(j => !used.has(j) && Math.abs(segs[j].z - z) < 1e-3); if (nx == null) break; used.add(nx); const s = segs[nx], other = K(s.a) === K(tip.p) ? s.b : s.a; tip.n.push(s.n); const np = { p: other, n: [s.n] }; end ? pts.push(np) : pts.unshift(np); } }
      const closed = pts.length > 2 && K(pts[0].p) === K(pts[pts.length - 1].p); if (closed) { pts[0].n.push(...pts[pts.length - 1].n); pts[pts.length - 1].n = pts[0].n; }
      chains.push({ z, closed, pts: pts.map(q => ({ ...q.p, n: V.norm(q.n.reduce((a, b) => V.add(a, b), { x: 0, y: 0 })), k: q.n.length > 1 ? Math.max(.5, (V.dot(q.n[0], q.n[1]) + 1) / 2) : 1 })) }); });
    return chains; },
  // ---------- outside entry ----------
  outsideEntry(r, op, setup) { if (!['pocket', 'adaptive', 'offset2d'].includes(op.kind) || !r.moves?.length || r.mx || setup.kind === 'turn' || op.outEntry === false || TSAFE.cfg(setup).outEntry === false) return r;
    const S = CAMX.stock(setup), T = r.T || CAMX.tool(op.tool); if (!T) return r; const R0 = T.d / 2, H = CAMX.H(op, setup); let F = null;
    try { const L = pickedLoops(op, setup).loops; if (!L.length) return r; F = makeField(L.map(l => l.circle ? arcPts(l.circle.c, l.circle.r, 0, TAU, .05).slice(0, -1) : l.pts), R0 + 4); } catch (e) { return r; }
    const inS = p => p.x > S.x0 && p.x < S.x1 && p.y > S.y0 && p.y < S.y1, rr = R0 + (+op.stl || 0), ok = p => { if (fieldAt(F, p) >= rr - .05) return true; for (let k = 0; k <= 24; k++) { const q = k === 24 ? p : { x: p.x + rr * Math.cos(k * TAU / 24), y: p.y + rr * Math.sin(k * TAU / 24) }; if (inS(q) && fieldAt(F, q) < -.01) return false; } return true; };
    const m = r.moves, out = [m[0]]; let n = 0;
    for (let i = 1; i < m.length; i++) { if (m[i].t !== 2) { out.push(m[i]); continue; } let j = i; while (j + 1 < m.length && m[j + 1].t === 2) j++; const E = m[j], prev = out[out.length - 1];
      const grip = ['vise', 'vise2'].includes(setup.fixture?.kind) ? (+setup.fixture.grip || 5) : 0, Zs = TSAFE.zones(setup);
      if (j - i < 2 || E.z >= S.z1 || fieldAt(F, E) < R0 + (+op.stl || 0) - .05 || E.z < S.z0 + grip + 1) { for (let k = i; k <= j; k++) out.push(m[k]); i = j; continue; }
      const sides = [{ d: E.x - S.x0, o: { x: S.x0 - R0 - 2, y: E.y } }, { d: S.x1 - E.x, o: { x: S.x1 + R0 + 2, y: E.y } }, { d: E.y - S.y0, o: { x: E.x, y: S.y0 - R0 - 2 } }, { d: S.y1 - E.y, o: { x: E.x, y: S.y1 + R0 + 2 } }].sort((a, b) => a.d - b.d);
      let O = null; for (const s of sides) { if (s.d > Math.max(3 * T.d, 40)) break; if (Zs.some(Z => TSAFE.segHitsBox(s.o, s.o, Z, R0 + 2) && E.z < Z.z)) continue; const L = V.dist(s.o, E), N = Math.ceil(L / 0.5); let good = true; for (let k = 0; k <= N && good; k++) good = ok(V.lerp(s.o, E, k / N)); if (good) { O = s.o; break; } }
      if (!O) { for (let k = i; k <= j; k++) out.push(m[k]); i = j; continue; }
      const zr = Math.max(prev.z, H.ret); out.push({ t: 0, x: prev.x, y: prev.y, z: zr }, { t: 0, x: O.x, y: O.y, z: zr }, { t: 0, x: O.x, y: O.y, z: E.z }, { t: 1, x: E.x, y: E.y, z: E.z, f: +op.feed }); n++; i = j; }
    if (!n) return r; return { ...r, moves: out, notes: (r.notes || []).concat([this.tx(`${n} lần vào dao từ ngoài phôi thay cho xoắn ốc/ramp`, `${n} entries from outside the stock instead of helix/ramp`)]) }; },
  // ---------- coolant & chip breaking ----------
  coolFor(op, T, setup) { const m = MATX.cur(), g = `${m.g || ''} ${m.n || ''}`, H = (() => { try { return CAMX.H(op, setup); } catch (e) { return null; } })(), depth = H ? H.top - H.bot : 0;
    if (!T || T.type === 'probe' || OPK[op.kind]?.g === 'probe') return 'off';
    if (/gang|cast|graphit|nhựa|plastic|pom|delrin/i.test(g)) return 'air';
    if (['drill', 'tap'].includes(T.type) && depth > 5 * T.d) return 'tsc';
    if (['engrave', 'vcarve', 'chamfer2d', 'deburr3d', 'project3d'].includes(op.kind) || (T.d <= 3 && !/nhôm|alu/i.test(g))) return 'mist';
    if (/HRC|tôi|hardened|SKD|cứng/i.test(g) && ['flat', 'ball', 'bull'].includes(T.type)) return 'air';
    return 'flood'; },
  COOLN: { flood: 'tưới tràn', tsc: 'tưới xuyên trục', mist: 'phun sương', air: 'thổi khí', off: 'tắt' },
  // ---------- subprograms ----------
  subprog(text, post, setup) { if (!['fanuc', 'haas'].includes(post) || TSAFE.cfg(setup).sub === false) return { text, n: 0 }; const L = text.split('\n'), body = l => l.replace(/^N\d+\s*/, '').trim();
    const isW = l => /^G5[4-9](\.1\s*P\d+)?$|^G54\.1\s*P\d+$/.test(body(l)), isEnd = l => /\bM0?6\b|\bM30\b|^\(|G28|G53/.test(body(l)) || /^M0?5$/.test(body(l)), segs = [];
    for (let i = 0; i < L.length; i++) if (isW(L[i])) { let j = i + 1; while (j < L.length && !isW(L[j]) && !isEnd(L[j])) j++; if (j - i - 1 >= 8) segs.push({ a: i + 1, b: j, k: L.slice(i + 1, j).map(body).join('\n') }); }
    const groups = new Map(); segs.forEach(s => (groups.get(s.k) || groups.set(s.k, []).get(s.k)).push(s)); const subs = []; let num = 9001;
    for (const [k, g] of groups) if (g.length >= 2) { const id = num++; subs.push({ id, k, g }); }
    if (!subs.length) return { text, n: 0 };
    const repl = new Map(); subs.forEach(s => s.g.forEach(seg => repl.set(seg.a, { b: seg.b, id: s.id })));
    const out = []; for (let i = 0; i < L.length; i++) { const r = repl.get(i); if (r) { const m = /^N(\d+)/.exec(L[i]); out.push((m ? `N${m[1]} ` : '') + (post === 'haas' ? `M97 P${r.id}` : `M98 P${r.id}`)); i = r.b - 1; continue; } out.push(L[i]); }
    const endI = out.map(body).lastIndexOf('%'), tail = []; subs.forEach(s => { tail.push(post === 'haas' ? `N${s.id} (SUB ${s.g.length}X)` : `O${s.id} (SUB ${s.g.length}X)`, ...s.k.split('\n'), 'M99'); });
    if (endI > 0) out.splice(endI, 0, ...tail); else out.push(...tail);
    return { text: out.join('\n'), n: subs.length, saved: L.length - out.length }; },
  // ---------- layer rules ----------
  RK: 'easycam.lrules',
  DEF: [['KHOAN|DRILL|LO_', 'drill'], ['TARO|TAP|REN', 'tap'], ['DOA|REAM|H7|H8', 'ream'], ['HOC|POCKET', 'pocket'], ['BIEN|OUTLINE|PROFILE|NGOAI', 'contour'], ['KHAC|ENGRAVE|TEXT|CHU', 'engrave'], ['VAT|CHAMFER', 'chamfer'], ['RANH|SLOT', 'pocket']],
  rules() { try { const r = JSON.parse(localStorage.getItem(this.RK) || 'null'); if (Array.isArray(r) && r.length) return r; } catch (e) { } return this.DEF; },
  depthOf(name) { const u = UK(), m = /(?:_D|SAU|DEPTH|_)(\d+(?:[.,]\d+)?)\s*$/i.exec(name) || /D(\d+(?:[.,]\d+)?)/i.exec(name); return m ? +m[1].replace(',', '.') * u : null; },
  plan() { const rules = this.rules(), res = []; P.layers.forEach(Ly => { const ents = P.ents.filter(e => e.layer === Ly.id && e.type !== 'dim'); if (!ents.length) return; const nm = (Ly.name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toUpperCase();
      const r = rules.find(([re]) => { try { return new RegExp(re, 'i').test(nm); } catch (e) { return false; } }); if (!r) return; res.push({ layer: Ly, kind: r[1], ents, depth: this.depthOf(nm), tap: /M(\d+)/.exec(nm) }); }); return res; },
  tool(type, d, name) { let t = P.tools.find(x => x.type === type && (d == null || Math.abs(x.d - d) < .02)); if (!t && d == null) t = P.tools.find(x => x.type === type); if (t) return t; t = AUTO2.newTool({ type, name, d: d || 6, ang: type === 'drill' ? 118 : ['spot', 'chamfer'].includes(type) ? 90 : 0, z: type === 'drill' ? 2 : 3, pitch: 0 }); AUTO2._made = []; P.tools.push(t); this.madeT.push(t); return t; },
  applyRules(items) { const s = CAMX.setup(), T = this.tx, ops = [], mat = MATX.cur(), M = MACHINES[s.machine] || {}; this.madeT = [];
    const mk = (kind, t, extra) => { const o = newOp(kind, s); o.tool = t.id; const cd = cutData(t, mat, kind === 'drill' ? 'drill' : 'rough', M); Object.assign(o, { rpm: cd.rpm, feed: cd.feed, plunge: cd.plunge }, extra); ops.push(o); return o; };
    const toolsBefore = JSON.stringify(P.tools);
    items.forEach(it => { const ids = it.ents.map(e => e.id), holes = it.ents.filter(e => e.type === 'circle').map(e => ({ x: e.c.x, y: e.c.y, d: e.r * 2 })), dep = it.depth, bot = dep ? { ref: 'mt', off: -dep } : { ref: 'mb', off: 0 }, nm = it.layer.name;
      const byD = new Map(); holes.forEach(h => { const k = +h.d.toFixed(3); (byD.get(k) || byD.set(k, []).get(k)).push(h); });
      if (it.kind === 'drill') byD.forEach((hs, d) => { mk('drill', this.tool('spot', null, 'Spot'), { name: `${T('Khoan tâm', 'Spot')} · ${nm}`, picks: { src: 'holes', holes: hs }, cycle: 'spot', bot: { ref: 'mt', off: -Math.min(1, d / 4) } }); mk('drill', this.tool('drill', d, `${T('Mũi khoan', 'Drill')} Ø${d}`), { name: `${T('Khoan', 'Drill')} Ø${fmt(d, 2)} · ${nm}`, picks: { src: 'holes', holes: hs }, cycle: 'auto', bot, through: !dep }); });
      if (it.kind === 'tap') byD.forEach((hs, d) => { const tp = (it.tap && TAPS.find(t => t[0] === +it.tap[1])) || TAPS.find(t => Math.abs(t[2] - d) < .1) || TAPS.find(t => Math.abs(t[0] - d) < .1); if (!tp) return; const tdep = dep || CAMX.H({ ...newOp('drill', s), bot }, s).top - CAMX.H({ ...newOp('drill', s), bot }, s).bot;
        mk('drill', this.tool('spot', null, 'Spot'), { name: `${T('Khoan tâm', 'Spot')} M${tp[0]} · ${nm}`, picks: { src: 'holes', holes: hs }, cycle: 'spot', bot: { ref: 'mt', off: -Math.min(1.5, tp[0] / 4) } });
        mk('drill', this.tool('drill', tp[2], `${T('Mũi khoan', 'Drill')} Ø${tp[2]}`), { name: `${T('Khoan', 'Drill')} Ø${tp[2]} · ${nm}`, picks: { src: 'holes', holes: hs }, cycle: 'auto', bot: dep ? { ref: 'mt', off: -(dep + tp[1] * 3) } : bot, through: !dep });
        let tt = P.tools.find(x => x.type === 'tap' && Math.abs(x.d - tp[0]) < .01 && Math.abs(x.pitch - tp[1]) < .01); if (!tt) { tt = AUTO2.newTool({ type: 'tap', name: `Taro M${tp[0]}×${tp[1]}`, d: tp[0], pitch: tp[1], z: 3 }); AUTO2._made = []; P.tools.push(tt); this.madeT.push(tt); }
        mk('drill', tt, { name: `Taro M${tp[0]}×${tp[1]} · ${nm}`, picks: { src: 'holes', holes: hs }, cycle: 'tap', bot, through: false }); });
      if (it.kind === 'ream') byD.forEach((hs, d) => { const al = d <= 6 ? .15 : d <= 20 ? .25 : .4, dd = +(d - al).toFixed(2); mk('drill', this.tool('drill', dd, `${T('Mũi khoan', 'Drill')} Ø${dd}`), { name: `${T('Khoan', 'Drill')} Ø${dd} · ${nm}`, picks: { src: 'holes', holes: hs }, cycle: 'auto', bot, through: !dep }); mk('drill', this.tool('bore', d, `${T('Mũi doa', 'Reamer')} Ø${d}`), { name: `${T('Doa', 'Ream')} Ø${d} · ${nm}`, picks: { src: 'holes', holes: hs }, cycle: 'bore', bot, through: !dep }); });
      if (it.kind === 'pocket') { const t = this.tool('flat', null, 'End mill'); mk('adaptive', t, { name: `${T('Phá thô', 'Rough')} · ${nm}`, picks: { src: 'loops', sel: 'ids', ids }, bot, stl: .2 }); mk('contour', t, { name: `${T('Tinh vách', 'Finish walls')} · ${nm}`, picks: { src: 'loops', sel: 'ids', ids }, side: 'inside', bot, stepdown: 99, stl: 0 }); }
      if (it.kind === 'contour') { const t = this.tool('flat', null, 'End mill'); mk('contour', t, { name: `${T('Biên ngoài', 'Outside profile')} · ${nm}`, picks: { src: 'loops', sel: 'ids', ids }, side: 'outside', bot }); }
      if (it.kind === 'engrave') { const t = P.tools.find(x => ['engrave', 'chamfer'].includes(x.type) && x.ang <= 90) || this.tool('chamfer', null, 'V-bit'); mk('engrave', t, { name: `${T('Khắc', 'Engrave')} · ${nm}`, picks: { src: 'loops', sel: 'ids', ids }, bot: { ref: 'mt', off: -(dep || .3) } }); }
      if (it.kind === 'chamfer') { const t = P.tools.find(x => x.type === 'chamfer' && x.ang === 90) || this.tool('chamfer', null, 'Chamfer'); mk('chamfer2d', t, { name: `${T('Vát', 'Chamfer')} · ${nm}`, picks: { src: 'loops', sel: 'ids', ids }, cw: dep || .5 }); } });
    const nt = JSON.parse(JSON.stringify(P.tools)); P.tools = JSON.parse(toolsBefore); if (JSON.stringify(nt) !== toolsBefore) editSec(T('Quy tắc layer tạo dao', 'Layer rules tools'), ['tools'], () => { P.tools = nt; });
    editSec(T('Quy tắc layer', 'Layer rules'), ['setups'], () => { s.ops.push(...ops); }); CAM.genAll(s); UI.rightCards?.(); CAMV.build?.();
    toast(T(`Đã tạo ${ops.length} nguyên công từ ${items.length} layer${this.madeT.length ? ` · thêm ${this.madeT.length} dao` : ''}`, `${ops.length} operations from ${items.length} layers`), 'ok', 4000); return ops; },
  rulesDlg() { const T = this.tx, items = this.plan(), KN = { drill: T('Khoan', 'Drill'), tap: T('Khoan tâm + khoan + taro', 'Spot + drill + tap'), ream: T('Khoan chừa + doa', 'Drill + ream'), pocket: T('Phá thô + tinh vách', 'Rough + finish walls'), contour: T('Biên ngoài', 'Outside profile'), engrave: T('Khắc', 'Engrave'), chamfer: T('Vát mép', 'Chamfer') }, u = UK();
    const d = UI.modal(`<h3>${icon('layers')}${T('Quy tắc theo tên layer', 'Layer-name rules')}</h3><p class="hint" style="margin-top:0">${T('Tên layer quyết định nguyên công; số ở cuối là chiều sâu (vd. HOC_D5 = hốc sâu 5, TARO_M8 = ren M8). Không dấu, không phân biệt hoa thường.', 'The layer name sets the operation; a trailing number is the depth (e.g. POCKET_D5, TAP_M8).')}</p>
      ${items.length ? `<div class="list">${items.map((it, i) => `<label class="li" style="flex-direction:row;gap:8px"><input type="checkbox" data-lr="${i}" checked style="width:20px;height:20px"><span class="nm">${esc(it.layer.name)} → <b>${KN[it.kind] || it.kind}</b><small>${it.ents.length} ${T('đối tượng', 'objects')}${it.depth ? ` · ${T('sâu', 'depth')} ${fmt(it.depth / u, u > 1 ? 4 : 2)}` : ` · ${T('xuyên / theo đáy', 'through / to bottom')}`}${it.tap ? ` · M${it.tap[1]}` : ''}</small></span></label>`).join('')}</div>` : `<p class="empty">${T('Không layer nào khớp quy tắc', 'No layer matches a rule')}</p>`}
      <details style="margin-top:10px"><summary>${T('Sửa quy tắc', 'Edit rules')}</summary><textarea id="lrT" rows="8" style="width:100%;font-family:var(--mono,monospace);font-size:12px">${esc(this.rules().map(r => r.join(' = ')).join('\n'))}</textarea><p class="hint">${T('Mỗi dòng: biểu thức tên layer = drill / tap / ream / pocket / contour / engrave / chamfer', 'One per line: layer-name regex = drill / tap / ream / pocket / contour / engrave / chamfer')}</p><button class="btn ghost sm" id="lrS">${T('Lưu quy tắc', 'Save rules')}</button> <button class="btn ghost sm" id="lrR">${T('Mặc định', 'Defaults')}</button></details>
      <div class="acts"><button class="btn ghost" id="lrC">${T('Đóng', 'Close')}</button>${items.length ? `<button class="btn" id="lrA">${icon('check')}${T('Tạo nguyên công', 'Create operations')}</button>` : ''}</div>`);
    $('#lrC', d).onclick = () => UI.closeModal();
    $('#lrS', d).onclick = () => { const r = $('#lrT', d).value.split('\n').map(l => l.split('=').map(x => x.trim())).filter(x => x.length === 2 && x[0] && x[1]); localStorage.setItem(this.RK, JSON.stringify(r)); UI.closeModal(); this.rulesDlg(); };
    $('#lrR', d).onclick = () => { localStorage.removeItem(this.RK); UI.closeModal(); this.rulesDlg(); };
    const a = $('#lrA', d); if (a) a.onclick = () => { const sel = items.filter((_, i) => d.querySelector(`[data-lr="${i}"]`).checked); UI.closeModal(); if (sel.length) this.applyRules(sel); }; }
};
Object.assign(OPK, {
  pencil3d: { n: '3D Pencil / rest', vi: 'Vét góc 3D / tinh phần còn lại', ic: 'op_pencil3d', g: '3d', tools: ['ball', 'bull', 'flat'] },
  project3d: { n: 'Project on surface', vi: 'Chiếu chữ / đường lên mặt cong', ic: 'op_project3d', g: '3d', tools: ['chamfer', 'engrave', 'ball', 'flat'] },
  deburr3d: { n: '3D edge deburr', vi: 'Vát cạnh 3D theo mô hình', ic: 'op_deburr3d', g: '3d', tools: ['chamfer', 'spot'] },
  backchamfer: { n: 'Back chamfer', vi: 'Vát mặt sau lỗ', ic: 'op_backch', g: '2d', tools: ['lollipop', 'tslot', 'dovetail'] },
  plunge: { n: 'Plunge rough', vi: 'Phá thô kiểu đâm', ic: 'op_plunge', g: '2d', tools: ['flat', 'bull', 'drill'] },
  lt_drill: { n: 'Live drill (C axis)', vi: 'Khoan dao động lực (trục C)', ic: 'op_ltdrill', g: 'turn', tools: ['drill', 'spot', 'tap', 'flat'] },
  lt_flat: { n: 'Live flat (Y axis)', vi: 'Phay mặt phẳng trên trục (trục Y)', ic: 'op_ltflat', g: 'turn', tools: ['flat', 'bull'] },
  lt_slot: { n: 'Live keyway', vi: 'Phay rãnh then (dao động lực)', ic: 'op_ltslot', g: 'turn', tools: ['flat'] }
});
Object.assign(ICONS, {
  op_pencil3d: '<path d="M3 6c5 0 6 12 9 12s4-12 9-12"/><path d="M8 13l4 5 4-5" class="d"/>', op_project3d: '<path d="M3 17c4-4 14-4 18 0"/><path d="M8 4v6M12 3v9M16 4v6" class="d"/>',
  op_deburr3d: '<path d="M4 20V9h7l3-4h6"/><path d="M11 9l3-4" class="d"/>', op_backch: '<path d="M8 3v10h8V3"/><path d="M4 18h5l1-2h4l1 2h5" class="d"/><circle cx="12" cy="16" r="1.5"/>',
  op_plunge: '<path d="M5 4v12M10 4v14M15 4v12M20 4v14"/><path d="M3 20h18" class="d"/>', op_ltdrill: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 12h5M8 3v6" class="d"/>',
  op_ltflat: '<rect x="3" y="7" width="15" height="10" rx="5"/><path d="M3 9h15" class="d"/>', op_ltslot: '<rect x="3" y="7" width="15" height="10" rx="5"/><path d="M6 7h8v2H6z" class="d"/>', layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5" class="d"/>'
});
Object.assign(GEN, {
  pencil3d(op, T, H) { const setup = CAM._gs || CAMX.setup(), S = H.S, r = T.d / 2, HM = CX2.hm(setup, S, 320), res = HM.res, stl = +op.stl || 0;
    const zt = CX2.drop(HM, r, CX2.prof(T, r)), rp = Math.max(r * 1.6, (+op.prevD || T.d * 2) / 2), zp = CX2.drop(HM, rp, CX2.prof({ type: 'ball' }, rp)), { nx, ny } = HM, floor = Math.max(H.m.z0, H.bot);
    const mask = new Uint8Array(nx * ny); let cnt = 0; for (let k = 0; k < nx * ny; k++) if (HM.h[k] > -1e8 && zp[k] - zt[k] > 0.02 + stl && zt[k] > floor - 1e-6) { mask[k] = 1; cnt++; }
    if (!cnt) R(CX2.tx('không có góc / phần còn lại nào cho dao này — dao trước đã tới hết', 'nothing left for this tool — the previous tool reached everywhere'));
    const B = new PathB(H, op), Z = (x, y) => { const v = CX2.at(HM, zt, x, y); return isNaN(v) ? NaN : Math.max(v + stl, floor); };
    if (op.pmode === 'rest') { const so = Math.max(+op.stepover || r * .3, res), dil = new Uint8Array(mask), dk = Math.ceil(r * .5 / res); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (mask[j * nx + i]) for (let dj = -dk; dj <= dk; dj++) for (let di = -dk; di <= dk; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx && jj < ny) dil[jj * nx + ii] = 1; }
      let row = 0; for (let y = HM.y0; y <= HM.y0 + (ny - 1) * res; y += so, row++) { const pts = []; for (let i = 0; i < nx; i++) { const x = HM.x0 + i * res, j = Math.round((y - HM.y0) / res); pts.push({ x, y, z: dil[j * nx + i] ? Z(x, y) : NaN }); } if (row % 2) pts.reverse(); CX2.emitRuns(B, pts, so * 3); }
      B.retract(); B.notes.push(CX2.tx(`Tinh phần còn lại sau dao Ø${fmt(rp * 2, 2)} · ${cnt} ô lưới ${fmt(res, 2)} mm`, `Rest finishing after Ø${fmt(rp * 2, 2)} · ${cnt} cells`)); return B; }
    const W = nx, Hh = ny, Bm = new Uint8Array(mask); IMG2DXF.thin(Bm, W, Hh); const paths = IMG2DXF.trace(Bm, W, Hh).filter(p => p.length * res > r * .6);
    paths.forEach(p => { const pts = IMG2DXF.dp(p.map(q => ({ x: HM.x0 + q.x * res, y: HM.y0 + q.y * res })), res * .5).flatMap((q, i, a) => { if (!i) return [q]; const s = a[i - 1], L = V.dist(s, q), n = Math.max(1, Math.ceil(L / res)); return [...Array(n)].map((_, k) => V.lerp(s, q, (k + 1) / n)); }).map(q => ({ ...q, z: Z(q.x, q.y) })); CX2.emitRuns(B, pts, r * 2); });
    B.retract(); B.notes.push(CX2.tx(`Vét góc: ${paths.length} đường theo góc lõm (dao trước Ø${fmt(rp * 2, 2)})`, `Pencil: ${paths.length} corner paths (previous Ø${fmt(rp * 2, 2)})`)); return B; },
  project3d(op, T, H) { const setup = CAM._gs || CAMX.setup(), S = H.S, HM = CX2.hm(setup, S, 360), dep = Math.max(0, +op.pdep || .2), V_ = ['chamfer', 'engrave', 'spot'].includes(T.type), r = T.d / 2;
    const zt = V_ ? HM.h : CX2.drop(HM, r, CX2.prof(T, r)), Z = (x, y) => { const v = CX2.at(HM, zt, x, y); return v < -1e8 || isNaN(v) ? NaN : v - dep; };
    const { loops, open } = pickedLoops(op, setup), all = [...loops.map(l => ({ pts: l.circle ? arcPts(l.circle.c, l.circle.r, 0, TAU, .02).slice(0, -1) : l.pts, closed: true })), ...open.map(o => ({ pts: o.pts, closed: false }))]; if (!all.length) R(CX2.tx('chọn chữ / đường ở bản vẽ 2D', 'pick text or curves in the 2D drawing'));
    const B = new PathB(H, op), st = Math.min(HM.res, .5); let n = 0;
    all.forEach(c => { const P0 = c.closed ? c.pts.concat([c.pts[0]]) : c.pts, pts = []; P0.forEach((q, i) => { if (!i) return pts.push(q); const s = P0[i - 1], L = V.dist(s, q), k = Math.max(1, Math.ceil(L / st)); for (let j = 1; j <= k; j++) pts.push(V.lerp(s, q, j / k)); }); CX2.emitRuns(B, pts.map(q => ({ ...q, z: Z(q.x, q.y) })), 0); n++; });
    B.retract(); B.notes.push(CX2.tx(`Chiếu ${n} đường lên mặt · sâu ${fmt(dep, 3)} mm`, `${n} curves projected · depth ${fmt(dep, 3)} mm`)); return B; },
  deburr3d(op, T, H) { if (!M3.ok || !M3.solids?.length) R(CX2.tx('cần một khối 3D', 'needs a 3D model')); const h = Math.max(.05, +op.cw || .5), tA = Math.tan((T.ang || 90) / 2 * DEG), ua = Math.max(.1, h * .5), dz = h + ua / tA;
    if (h * tA + ua > T.d / 2 + 1e-6) R(CX2.tx(`dao vát Ø${fmt(T.d, 2)} quá nhỏ cho cạnh vát ${fmt(h, 2)}`, `chamfer tool too small for ${fmt(h, 2)}`));
    const ch = CX2.edges3d().filter(c => c.z <= H.top + 1e-6 && c.z >= H.bot - 1e-6); if (!ch.length) R(CX2.tx('không tìm thấy cạnh lồi nào giữa mặt trên và vách', 'no convex top edges found'));
    const B = new PathB(H, op); let L = 0;
    ch.sort((a, b) => b.z - a.z).forEach(c => { const pts = c.pts.map(p => { const off = ua / Math.sqrt(Math.max(.25, p.k)); return { x: p.x + p.n.x * off, y: p.y + p.n.y * off, z: c.z - dz }; }); B.goto(pts[0].x, pts[0].y, pts[0].z); pts.forEach(p => B.feed(p.x, p.y, p.z)); for (let i = 1; i < pts.length; i++) L += V.dist(pts[i - 1], pts[i]); });
    B.retract(); B.notes.push(CX2.tx(`Vát ${ch.length} chuỗi cạnh · ${fmt(L, 0)} mm · vát ${fmt(h, 2)} mm`, `${ch.length} edge chains · ${fmt(L, 0)} mm · chamfer ${fmt(h, 2)} mm`)); return B; },
  backchamfer(op, T, H) { const holes = pickedHoles(op); if (!holes.length) R(CX2.tx('chọn lỗ (đường tròn) cần vát mặt sau', 'pick holes'));
    const R0 = T.d / 2, cw = Math.max(.05, +op.cw || .5), zb = H.bot, B = new PathB(H, op), bad = []; let n = 0;
    holes.forEach(h => { const hr = h.d / 2; if (h.d < T.d + .2) { bad.push(fmt(h.d, 2)); return; }
      let rc, zt; if (T.type === 'lollipop') { rc = hr + cw / 2 - R0 / Math.SQRT2; zt = zb + cw / 2 - R0 / Math.SQRT2 - R0; } else { rc = hr + cw - R0; zt = zb + cw - (+T.fl || R0); }
      if (rc < 0 || rc > hr - (T.sd || T.d * .5) / 2 + R0) { bad.push(fmt(h.d, 2)); return; }
      B.goto(h.x, h.y, zt); const N = 48, dir = op.climb !== false ? 1 : -1; B.feed(h.x + rc, h.y, zt);
      for (let i = 1; i <= N; i++) { const a = dir * TAU * i / N; B.feed(h.x + rc * Math.cos(a), h.y + rc * Math.sin(a), zt); }
      B.feed(h.x, h.y, zt); B.feed(h.x, h.y, H.top + 1); n++; });
    if (!n) R(CX2.tx(`dao không lọt / không với tới lỗ Ø${bad.join(', Ø')}`, `tool does not fit holes Ø${bad.join(', Ø')}`));
    B.retract(); B.notes.push(CX2.tx(`Vát mặt sau ${n} lỗ · ${fmt(cw, 2)} mm tại Z${fmt(zb, 3)}${bad.length ? ` · bỏ lỗ Ø${bad.join(', Ø')} (dao không lọt)` : ''}`, `Back chamfer ${n} holes · ${fmt(cw, 2)} mm${bad.length ? ` · skipped Ø${bad.join(', Ø')}` : ''}`)); return B; },
  plunge(op, T, H) { const setup = CAM._gs || CAMX.setup(), { loops } = pickedLoops(op, setup); if (!loops.length) R(CX2.tx('chọn biên dạng kín của vùng cần phá thô', 'pick the closed boundary to rough'));
    const r = T.d / 2, stl = +op.stl || 0, F = makeField(loops.map(l => l.circle ? arcPts(l.circle.c, l.circle.r, 0, TAU, .05).slice(0, -1) : l.pts), r + 2), so = clamp(+op.stepover || T.d * .7, T.d * .2, T.d * .9), dy = so * Math.sqrt(3) / 2;
    const B = new PathB(H, op), pts = []; let row = 0; for (let y = F.y0; y <= F.y0 + F.ny * F.res; y += dy, row++) { const line = []; for (let x = F.x0 + (row % 2) * so / 2; x <= F.x0 + F.nx * F.res; x += so) { const p = { x, y }; if (fieldAt(F, p) >= r + stl) line.push(p); } if (row % 2) line.reverse(); pts.push(...line); }
    isoLoops(F, r + stl).forEach(l => { let acc = 0; l.forEach((p, i) => { if (i) acc += V.dist(l[i - 1], p); if (!i || acc >= so * .8) { acc = 0; if (!pts.some(q => V.dist(q, p) < so * .5)) pts.push(p); } }); });
    if (!pts.length) R(CX2.tx('vùng hẹp hơn dao', 'region narrower than the tool'));
    const pk = +op.peck || 0; pts.forEach(p => { if (pk > 0) { let z = H.top; B.goto(p.x, p.y, Math.max(H.bot, H.top - pk)); z = Math.max(H.bot, H.top - pk); while (z > H.bot + 1e-6) { B.push(0, p.x, p.y, z + .5); z = Math.max(H.bot, z - pk); B.push(2, p.x, p.y, z, op.plunge); } } else B.goto(p.x, p.y, H.bot); B.push(0, p.x, p.y, H.ret); });
    B.retract(); B.notes.push(CX2.tx(`${pts.length} lần đâm · bước ${fmt(so, 2)} mm (lưới lục giác) · chừa ${fmt(stl, 2)}`, `${pts.length} plunges · step ${fmt(so, 2)} mm (hex) · stock ${fmt(stl, 2)}`)); return B; },
  // ---------- lathe live tooling: raw blocks for the control, simple moves for the view ----------
  lt_drill(op, T, H) { const s = CAM._gs || CAMX.setup(), D = +s.stock?.d || 40, n = Math.max(1, Math.round(+op.ln || 4)), a0 = +op.la0 || 0, dep = Math.max(.1, +op.ldep || 10), radial = op.lmode === 'radial', br = radial ? D / 2 : Math.max(0, +op.lbr || D / 4), zp = +op.lz || -10, pk = +op.peck || 0;
    const m = [], A = i => a0 + 360 / n * i; if (radial) for (let i = 0; i < n; i++) m.push({ t: 0, x: zp, z: D / 2 + 3 }, { t: 1, x: zp, z: D / 2 - dep, f: op.feed }, { t: 0, x: zp, z: D / 2 + 3 }); else for (let i = 0; i < n; i++) m.push({ t: 0, x: 3, z: br }, { t: 1, x: -dep, z: br, f: op.feed }, { t: 0, x: 3, z: br });
    const tap = T.type === 'tap';
    return { m, notes: [CX2.tx(`${n} lỗ ${radial ? 'hướng kính' : 'mặt đầu'} · C${fmt(a0, 1)}° +${fmt(360 / n, 2)}°`, `${n} ${radial ? 'radial' : 'axial'} holes`)], raw: (post, nn, fF) => { const L = [`(DAO DONG LUC - ${radial ? 'KHOAN HUONG KINH' : 'KHOAN MAT DAU'})`, 'M154 (C AXIS ON)', 'G98', `M133 P${Math.round(+op.rpm || 1500)}`, 'M08'];
      for (let i = 0; i < n; i++) { if (radial) { L.push(`G0 Z${nn(zp)} C${fmt(A(i), 3)}`, `G0 X${nn(D + 6)}`); L.push(tap ? `G195 X${nn(D - 2 * dep)} F${fF(T.pitch || 1)}` : `G241 X${nn(D - 2 * dep)} R${nn(D + 2)}${pk ? ` Q${nn(pk)}` : ''} F${fF(op.feed)}`); }
        else { L.push(`G0 C${fmt(A(i), 3)}`, `G0 X${nn(br * 2)} Z${nn(3)}`); L.push(tap ? `G186 Z${nn(-dep)} R${nn(2)} F${fF(T.pitch || 1)}` : `G83 Z${nn(-dep)} R${nn(2)}${pk ? ` Q${nn(pk)}` : ''} F${fF(op.feed)}`); } L.push('G80'); }
      L.push('M09', 'M135', 'G0 X' + nn(D + 10), 'M155 (C AXIS OFF)', 'G99'); return L; } }; },
  lt_flat(op, T, H) { const s = CAM._gs || CAMX.setup(), D = +s.stock?.d || 40, R0 = D / 2, hh = clamp(+op.lh || R0 * .8, 0, R0 - .05), w = 2 * Math.sqrt(R0 * R0 - hh * hh), r = T.d / 2, z0 = +op.lz0 || -5, z1 = +op.lz1 || -25, sd = Math.max(.1, +op.stepdown || 1), so = Math.max(.1, +op.stepover || r), C = +op.la0 || 0;
    const lv = []; for (let x = R0 - sd; x > hh + 1e-6; x -= sd) lv.push(x); lv.push(hh); const zs = []; for (let z = Math.max(z0, z1) - r * 0 ; z >= Math.min(z0, z1) - 1e-6; z -= so) zs.push(z);
    const m = []; lv.forEach(x => zs.forEach(z => { m.push({ t: 0, x: z, z: R0 + 2 }, { t: 1, x: z, z: x, f: op.feed }); }));
    return { m, notes: [CX2.tx(`Mặt phẳng cách tâm ${fmt(hh, 3)} · rộng ${fmt(w, 2)} · ${lv.length} lớp`, `Flat at ${fmt(hh, 3)} from centre · width ${fmt(w, 2)}`)], raw: (post, nn, fF) => { const L = ['(DAO DONG LUC - PHAY MAT PHANG TRUC Y)', 'M154 (C AXIS ON)', `G0 C${fmt(C, 3)}`, 'M14 (KHOA TRUC CHINH)', 'G98 G19', `M133 P${Math.round(+op.rpm || 3000)}`, 'M08'];
      lv.forEach((x, li) => zs.forEach((z, zi) => { const ya = (zi + li) % 2 ? -(w / 2 + r + 1) : (w / 2 + r + 1); L.push(`G0 X${nn(2 * R0 + 4)} Y${nn(-ya)} Z${nn(z)}`, `G1 X${nn(2 * x)} F${fF(op.plunge || op.feed)}`, `G1 Y${nn(ya)} F${fF(op.feed)}`); }));
      L.push(`G0 X${nn(2 * R0 + 10)}`, 'G0 Y0', 'M09', 'M135', 'M15 (MO KHOA)', 'M155 (C AXIS OFF)', 'G18 G99'); return L; } }; },
  lt_slot(op, T, H) { const s = CAM._gs || CAMX.setup(), D = +s.stock?.d || 40, R0 = D / 2, dep = Math.max(.1, +op.ldep || 3), z0 = +op.lz0 || -5, z1 = +op.lz1 || -25, sd = Math.max(.1, +op.stepdown || .5), C = +op.la0 || 0;
    const lv = []; for (let x = R0 - sd; x > R0 - dep + 1e-6; x -= sd) lv.push(x); lv.push(R0 - dep); const m = []; lv.forEach((x, i) => m.push({ t: 0, x: i % 2 ? z1 : z0, z: R0 + 2 }, { t: 1, x: i % 2 ? z1 : z0, z: x, f: op.plunge || op.feed }, { t: 1, x: i % 2 ? z0 : z1, z: x, f: op.feed }));
    return { m, notes: [CX2.tx(`Rãnh then rộng ${fmt(T.d, 2)} sâu ${fmt(dep, 2)} dài ${fmt(Math.abs(z1 - z0), 2)} tại C${fmt(C, 1)}°`, `Keyway ${fmt(T.d, 2)} × ${fmt(dep, 2)}`)], raw: (post, nn, fF) => { const L = ['(DAO DONG LUC - PHAY RANH THEN)', 'M154 (C AXIS ON)', `G0 C${fmt(C, 3)}`, 'M14 (KHOA TRUC CHINH)', 'G98', `M133 P${Math.round(+op.rpm || 3000)}`, 'M08', `G0 X${nn(D + 4)} Z${nn(z0)}`];
      lv.forEach((x, i) => { const za = i % 2 ? z1 : z0, zb2 = i % 2 ? z0 : z1; L.push(`G0 Z${nn(za)}`, `G1 X${nn(2 * x)} F${fF(op.plunge || op.feed)}`, `G1 Z${nn(zb2)} F${fF(op.feed)}`, `G0 X${nn(D + 4)}`); });
      L.push('M09', 'M135', 'M15 (MO KHOA)', 'M155 (C AXIS OFF)', 'G99'); return L; } }; }
});
{
  const T2 = CX2.tx;
  // defaults
  const n0 = window.newOp; window.newOp = function (kind, setup, tools) { const o = n0(kind, setup, tools), s = setup || CAMX.setup(); let D = 40; try { D = +s.stock?.d || 40; } catch (e) { }
    const X = { pencil3d: { picks: { src: 'model' }, pmode: 'pencil', prevD: 10, stepover: .3, stl: 0 }, project3d: { picks: { src: 'loops', sel: 'all' }, pdep: .2 }, deburr3d: { picks: { src: 'model' }, cw: .5, top: { ref: 'mt', off: 0 }, bot: { ref: 'mb', off: 0 } },
      backchamfer: { picks: { src: 'holes' }, cw: .5, bot: { ref: 'mb', off: 0 } }, plunge: { picks: { src: 'loops', sel: 'pocket' }, stepover: 7, stl: .3, peck: 0, bot: { ref: 'abs', off: -10 } },
      lt_drill: { picks: { src: 'none' }, lmode: 'axial', ln: 4, la0: 0, lbr: +(D / 4).toFixed(2), ldep: 10, lz: -10, peck: 0, rpm: 1500, feed: 100 }, lt_flat: { picks: { src: 'none' }, lh: +(D * .4).toFixed(2), lz0: -5, lz1: -25, la0: 0, stepdown: 1, stepover: 4, rpm: 3000, feed: 300 }, lt_slot: { picks: { src: 'none' }, ldep: 3, lz0: -5, lz1: -25, la0: 0, stepdown: .5, rpm: 3000, feed: 200 } }[kind];
    if (X) Object.assign(o, X); if (o.coolant === 'flood' && OPK[kind]?.g !== 'probe') o.coolant = 'auto'; return o; };
  // fields
  const F = (tab, k, l, t, kinds, x) => OPF.push(F_(tab, k, l, t, kinds, x));
  F('geo', 'pmode', 'Kiểu', 'sel', ['pencil3d'], { opts: { pencil: 'Vét góc (pencil)', rest: 'Tinh phần còn lại (raster)' } }); F('geo', 'prevD', 'Ø dao trước (mm)', 'num', ['pencil3d']);
  F('passes', 'pdep', 'Sâu khắc dưới mặt (mm)', 'num', ['project3d']); F('passes', 'cw', 'Cạnh vát (mm)', 'num', ['deburr3d', 'backchamfer']); F('passes', 'peck', 'Đâm từng nấc (0 = một lần)', 'num', ['plunge', 'lt_drill']);
  F('geo', 'lmode', 'Hướng khoan', 'sel', ['lt_drill'], { opts: { axial: 'Mặt đầu (dọc trục Z)', radial: 'Hướng kính (trục X)' } }); F('geo', 'ln', 'Số lỗ chia đều', 'num', ['lt_drill']); F('geo', 'la0', 'Góc C bắt đầu (°)', 'num', ['lt_drill', 'lt_flat', 'lt_slot']);
  F('geo', 'lbr', 'Bán kính vòng lỗ (mặt đầu)', 'num', ['lt_drill']); F('geo', 'lz', 'Vị trí Z (hướng kính)', 'num', ['lt_drill']); F('geo', 'ldep', 'Sâu', 'num', ['lt_drill', 'lt_slot']); F('geo', 'lh', 'Mặt phẳng cách tâm', 'num', ['lt_flat']); F('geo', 'lz0', 'Z bắt đầu', 'num', ['lt_flat', 'lt_slot']); F('geo', 'lz1', 'Z kết thúc', 'num', ['lt_flat', 'lt_slot']);
  F('passes', 'outEntry', 'Vào dao từ ngoài phôi khi hốc hở', 'bool', ['pocket', 'adaptive', 'offset2d']);
  ['pdep', 'cw', 'prevD', 'lbr', 'lz', 'ldep', 'lh', 'lz0', 'lz1'].forEach(k => OPF_LEN.add(k));
  OPF.forEach(f => { if (!Array.isArray(f.kinds)) return; if (f.tab === 'heights' && f.kinds.includes('pocket')) f.kinds.push('plunge', 'backchamfer'); if (f.tab === 'heights' && f.kinds.includes('finish3d') && f.k.startsWith('bot')) f.kinds.push('pencil3d', 'deburr3d');
    if (f.k === 'stepover' && f.kinds.includes('pocket')) f.kinds.push('plunge', 'pencil3d', 'lt_flat'); if (f.k === 'stl' && f.kinds.includes('pocket')) f.kinds.push('plunge', 'pencil3d'); if (f.k === 'stepdown' && f.kinds.includes('pocket')) f.kinds.push('lt_flat', 'lt_slot');
    if (f.k === 'coolant' && f.opts && !f.opts.auto) f.opts = { auto: 'Tự động theo dao & vật liệu', ...f.opts }; });
  Object.assign(I18N, { 'Vào dao từ ngoài phôi khi hốc hở': 'Enter from outside the stock (open pockets)', 'Tự động theo dao & vật liệu': 'Auto by tool & material', 'Kiểu': 'Mode', 'Ø dao trước (mm)': 'Previous tool Ø (mm)', 'Sâu khắc dưới mặt (mm)': 'Depth below surface (mm)', 'Cạnh vát (mm)': 'Chamfer (mm)', 'Đâm từng nấc (0 = một lần)': 'Peck (0 = single)', 'Hướng khoan': 'Direction', 'Số lỗ chia đều': 'Hole count', 'Góc C bắt đầu (°)': 'Start C angle (°)', 'Bán kính vòng lỗ (mặt đầu)': 'Bolt radius (face)', 'Vị trí Z (hướng kính)': 'Z position (radial)', 'Sâu': 'Depth', 'Mặt phẳng cách tâm': 'Flat distance from centre', 'Z bắt đầu': 'Start Z', 'Z kết thúc': 'End Z' });
  // menu
  const g0 = UI.groups.bind(UI);
  UI.groups = function () { const G = g0(); if (this.ws !== 'cam') return G; const add = k => ({ id: 'op_' + k, n: OPK[k][LANG === 'en' ? 'n' : 'vi'], ic: OPK[k].ic, act: () => UI.addOp(k) }), put = (id, ks) => { const g = G.find(x => x.id === id); if (g) ks.forEach(k => { if (!g.items.some(x => x.id === 'op_' + k)) g.items.push(add(k)); }); };
    put('m2', ['plunge']); put('hole', ['backchamfer']); put('m3', ['pencil3d', 'project3d', 'deburr3d']); put('tn', ['lt_drill', 'lt_flat', 'lt_slot']);
    const pg = G.find(x => x.id === 'pg'); if (pg && !pg.items.some(x => x.id === 'lrules')) pg.items.push({ id: 'lrules', n: T2('Quy tắc layer', 'Layer rules'), ic: 'layers', act: () => CX2.rulesDlg() });
    return G; };
  // drill: chip breaking by material
  const dr0 = GEN.drill; GEN.drill = function (op, T, H) { if (op.cycle === 'auto' && T.type === 'drill') { const ratio = (H.top - H.bot) / T.d, g = `${MATX.cur().g || ''} ${MATX.cur().n || ''}`;
      if (/nhôm|alu|đồng|copper|brass|inox|stainless/i.test(g) && ratio > 2.5 && ratio <= 5) return dr0.call(this, { ...op, cycle: 'chip', peck: op.peck || +(T.d * .75).toFixed(2) }, T, H);
      if (ratio > 5) return dr0.call(this, { ...op, cycle: 'peck', peck: op.peck || +(T.d * (ratio > 8 ? .5 : .8)).toFixed(2) }, T, H); }
    return dr0.call(this, op, T, H); };
  // outside entry
  const cg0 = CAM.gen.bind(CAM), oxm = new WeakMap(); CAM.gen = function (op, setup = CAMX.setup()) { const r = cg0(op, setup); if (!r || r.err || r._ox) return r; const k = JSON.stringify(TSAFE.cfg(setup)) + (op.outEntry !== false); const c = oxm.get(r); if (c && c.k === k) return c.v; let v = r; try { v = CX2.outsideEntry(r, op, setup); if (v !== r) v._ox = true; } catch (e) { console.warn(e); } oxm.set(r, { k, v }); return v; };
  // post: auto coolant + subprograms
  const pp0 = postProgram; window.postProgram = postProgram = function (setup) { const set = []; try { setup.ops.forEach(o => { if (o.coolant === 'auto') { set.push(o); o.coolant = CX2.coolFor(o, CAMX.tool(o.tool), setup); } }); } catch (e) { }
    let r; try { r = pp0(setup); } finally { set.forEach(o => { o.coolant = 'auto'; }); }
    try { if (r?.text && setup.kind !== 'turn') { const s = CX2.subprog(r.text, setup.post, setup); if (s.n) { r.text = s.text; r.sub = s; } } } catch (e) { console.warn(e); } return r; };
  // checks: report auto coolant & subprograms
  const rc0 = runChecks; window.runChecks = runChecks = function (setup) { const out = rc0(setup); try { const auto = setup.ops.filter(o => o.on && o.coolant === 'auto'); if (auto.length) { const c = {}; auto.forEach(o => { const k = CX2.coolFor(o, CAMX.tool(o.tool), setup); (c[k] ||= []).push(o.name); }); out.push({ lv: 'ok', op: T2('Tưới nguội tự động', 'Auto coolant'), msg: Object.entries(c).map(([k, v]) => `${LANG === 'en' ? k : CX2.COOLN[k]}: ${v.length}`).join(' · ') }); } } catch (e) { } return out; };
  // TSAFE card: subprograms + outside entry
  Object.assign(TSAFE.DEF, { sub: true, outEntry: true });
  const th0 = TSAFE.html.bind(TSAFE); TSAFE.html = function (s) { let h = th0(s); if (!h) return h; const c = this.cfg(s), yn = k => `<select data-ts="${k}"><option value="true" ${c[k] ? 'selected' : ''}>${this.tx('Có', 'On')}</option><option value="false" ${!c[k] ? 'selected' : ''}>${this.tx('Không', 'Off')}</option></select>`;
    return h.replace(`<label>${this.tx('Tự né kẹp của bàn gá', 'Avoid fixture-plate clamps')}`, `<label>${this.tx('Chương trình con M98 / M97 cho khối lặp', 'M98 / M97 subprograms for repeated blocks')}${yn('sub')}</label><label>${this.tx('Vào dao từ ngoài phôi (hốc hở)', 'Enter from outside the stock')}${yn('outEntry')}</label><label>${this.tx('Tự né kẹp của bàn gá', 'Avoid fixture-plate clamps')}`); };
  // lathe post: raw blocks for live tooling
  // vise / clamp collision → one-tap fixes (stock below the part, or stop above the jaws)
  const tc0 = TSAFE.checks.bind(TSAFE); TSAFE.checks = function (setup, out) { tc0(setup, out); if (setup.kind === 'turn') return;
    out.filter(c => c.lv === 'err' && /hàm êtô|vise jaw|chạm kẹp|clamp/i.test(c.msg)).forEach(c => { const op = setup.ops.find(o => o.name === c.op); if (!op) return; const grip = +setup.fixture?.grip || 5;
      c.msg += T2(` — Sửa: thêm phôi dư ${fmt((grip + 1) / UK(), UK() > 1 ? 3 : 1)} dưới đáy chi tiết để êtô kẹp phần dư`, ` — Fix: add ${fmt((grip + 1) / UK(), UK() > 1 ? 3 : 1)} of stock under the part so the vise grips the extra`);
      this.fx.set(c.op + '|' + c.msg, () => { editSec(T2('Thêm phôi dư dưới đáy', 'Stock under the part'), ['setups'], () => { setup.stock = { ...setup.stock, mode: setup.stock.mode || 'auto', bot: grip + 1 }; }); CAM.genAll(setup); toast(T2('Đã thêm phôi dư dưới đáy — êtô kẹp phần dư, dao không chạm má', 'Stock added under the part — the vise grips the extra'), 'ok', 4000); }); }); };
  // compact simulation bar
  const sb0 = UI.simBar.bind(UI); UI.simBar = function (on) { sb0(on); const el = $('#simbar'); if (!el || el.style.display === 'none') return; el.classList.add('cmp'); const rows = el.querySelectorAll('.simrow'), play = el.querySelector('#simPlay'); if (rows[0] && play && play.parentElement !== rows[0]) rows[0].prepend(play); const x = el.querySelector('#simX'); if (rows[0] && x && x.parentElement !== rows[0]) rows[0].append(x); };
  const st = document.createElement('style'); st.textContent = `#simbar.cmp{left:8px;right:8px;transform:none;width:auto;min-width:0;max-width:540px;margin:0 auto;padding:6px 8px;gap:2px;box-sizing:border-box}
#simbar.cmp .simrow{gap:3px}#simbar.cmp .simrow:nth-child(2){overflow-x:auto;scrollbar-width:none;justify-content:space-between}#simbar.cmp .simrow:nth-child(2)::-webkit-scrollbar{display:none}
#simbar.cmp .ib{width:30px;height:32px;min-width:30px;flex:none;border-radius:9px;padding:0}#simbar.cmp .ib .ic{width:18px;height:18px}#simbar.cmp .ib.play{width:40px;height:40px;min-width:40px;border-radius:50%}
#simbar.cmp select{-webkit-appearance:none;appearance:none;background-image:none;width:44px;min-width:44px;height:32px;padding:0 2px;text-align:center;text-align-last:center;font:600 13px var(--mono,monospace);flex:none;border-radius:9px}#simbar.cmp .t{font-size:11px}
@media (max-width:700px){#simbar.cmp{right:62px}}`; document.head.appendChild(st);
  // lathe: moves into the chuck jaws → error with a one-tap Fix (longer bar)
  const rc1 = runChecks; window.runChecks = runChecks = function (setup) { const out = rc1(setup); try { if (setup.kind === 'turn') { const L = +setup.stock.l || 60, grip = +setup.fixture?.grip || 15, jz = -L + grip; let worst = null;
      setup.ops.filter(o => o.on).forEach(op => { const r = CAM.gen(op, setup); (r.moves || []).forEach(m => { if (m.t !== 0 && m.x < jz - 1e-3 && (!worst || m.x < worst.z)) worst = { z: m.x, op }; }); });
      if (worst) { const need = Math.ceil(-worst.z + grip + 3), msg = T2(`dao chạm chấu mâm cặp tại Z${fmt(worst.z / UK(), UK() > 1 ? 3 : 1)} — chấu kẹp tới Z${fmt(jz / UK(), UK() > 1 ? 3 : 1)}. Sửa: phôi dài ${fmt(need / UK(), UK() > 1 ? 3 : 0)} (nhô khỏi chấu đủ cho cả chi tiết + cắt đứt)`, `tool reaches the chuck jaws at Z${fmt(worst.z / UK(), 3)} — Fix: bar length ${fmt(need / UK(), 2)}`);
        out.push({ lv: 'err', op: worst.op.name, msg }); TSAFE.fx.set(worst.op.name + '|' + msg, () => { editSec(T2('Phôi dài hơn', 'Longer bar'), ['setups'], () => { setup.stock.l = need; }); CAM.genAll(setup); toast(T2(`Phôi dài ${fmt(need / UK(), UK() > 1 ? 3 : 0)} — chi tiết nằm ngoài chấu`, `Bar length ${fmt(need / UK(), 2)}`), 'ok'); }); } } } catch (e) { console.warn(e); } return out; };
  // lathe simulation easier to see: side view, see-through chuck / jaws / turret
  const see = () => { const s = CAMV.sim; if (!s || !M3.ok) return; s.stockObj?.traverse(o => { const m = o.material; if (o.isMesh && m && (m.transparent || m.opacity < 1)) { m.transparent = false; m.opacity = 1; m.depthWrite = true; m.needsUpdate = true; } }); if (!s.turn) return; const keep = new Set(); [s.stockObj, s.trailObj, s.trail3].forEach(o => o && o.traverse(x => keep.add(x)));
    M3.gCam.traverse(o => { if (!o.isMesh || keep.has(o)) return; const tool = s.toolObj && (() => { let p = o; while (p) { if (p === s.toolObj) return true; p = p.parent; } return false; })(); const op = tool ? .55 : .38;
      if (o.material && !o.material._see) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = op; o.material.depthWrite = false; o.material._see = true; } }); M3.dirty = true; };
  const ss0 = CAMV.simStart.bind(CAMV); CAMV.simStart = function (...a) { const r = ss0(...a); try { const s = this.sim; if (s?.turn && M3.ok) { see(); const b = new THREE.Box3(); if (s.stockObj) b.expandByObject(s.stockObj); if (!b.isEmpty()) { const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()).length(), d = new THREE.Vector3(.15, -1, .35).normalize(); M3.animCam(c.clone().add(d.multiplyScalar(sz * 1.1 + 25)), c); } } } catch (e) { console.warn(e); } return r; };
  const bd0 = CAMV.build.bind(CAMV); CAMV.build = function (...a) { const r = bd0(...a); try { see(); } catch (e) { } return r; };
  const st0 = CAMV.setTool.bind(CAMV); CAMV.setTool = function (...a) { const r = st0(...a); try { see(); } catch (e) { } return r; };
  // toolpath on/off (view buttons + simulation), remembered
  try { CAMV._hidePaths = localStorage.getItem('easycam.hidepaths') === '1'; } catch (e) { }
  const bp0 = CAMV.buildPaths.bind(CAMV); CAMV.buildPaths = function (g, setup) { const n0 = g.children.length; const r = bp0(g, setup); if (this._hidePaths) for (let i = n0; i < g.children.length; i++) g.children[i].visible = false; return r; };
  CAMV.togglePaths = function () { this._hidePaths = !this._hidePaths; try { localStorage.setItem('easycam.hidepaths', this._hidePaths ? '1' : '0'); } catch (e) { } const s = this.sim; if (s) { s.trail = this._trail = !this._hidePaths; this.updTrail?.(s); } this.build(); M3.dirty = true; UI.vtools(); if (s) UI.simBar(true); toast(this._hidePaths ? T2('Ẩn đường dao', 'Toolpaths hidden') : T2('Hiện đường dao', 'Toolpaths shown')); };
  const vt0 = UI.vtools.bind(UI); UI.vtools = function () { vt0(); if (this.ws !== 'cam' || this.cam2d) return; const el = $('#vtools'); if (!el || el.querySelector('#vtPaths')) return; el.insertAdjacentHTML('afterbegin', `<button class="ib ${CAMV._hidePaths ? '' : 'on'}" id="vtPaths" title="${T2('Tắt / mở đường dao', 'Toolpaths on / off')}">${icon('trail')}</button>`); $('#vtPaths').onclick = e => { e.stopPropagation(); CAMV.togglePaths(); }; };
  const ss1 = CAMV.simStart.bind(CAMV); CAMV.simStart = function (...a) { const r = ss1(...a); if (this.sim && this._hidePaths) { this.sim.trail = false; this.updTrail?.(this.sim); } return r; };
  // simulation bar: the trail button is the toolpath toggle; compact layout kept whatever re-renders the bar
  const cmp = () => { const el = $('#simbar'); if (!el || el.style.display === 'none') return; el.classList.add('cmp'); const rows = el.querySelectorAll('.simrow'), play = el.querySelector('#simPlay'), x = el.querySelector('#simX'), tr = el.querySelector('#simTrail');
    if (rows[0] && play && play.parentElement !== rows[0]) rows[0].prepend(play); if (rows[0] && x && x.parentElement !== rows[0]) rows[0].append(x);
    if (tr && !tr._px) { tr._px = true; tr.title = T2('Tắt / mở đường dao', 'Toolpaths on / off'); tr.onclick = e => { e.stopPropagation(); CAMV.togglePaths(); }; tr.classList.toggle('on', !CAMV._hidePaths); } };
  const sb1 = UI.simBar.bind(UI); UI.simBar = function (on) { sb1(on); cmp(); };
  try { new MutationObserver(() => cmp()).observe($('#simbar'), { childList: true }); } catch (e) { }
  // ---------- 4 / 5-axis fixtures ----------
  Object.assign(FIXTURES, { rotary4: LANG === 'en' ? '4th axis: rotary table + chuck + tailstock' : 'Trục 4: mâm xoay + mâm cặp + ụ động', trunnion5: LANG === 'en' ? '5 axis: trunnion + dovetail vise' : 'Trục 5: bàn nghiêng xoay + êtô đuôi én' });
  const fp0 = FIX.prims.bind(FIX); FIX.prims = function (kind, S, fx = {}, setup) {
    if (kind !== 'rotary4' && kind !== 'trunnion5') return fp0(kind, S, fx); const C = this.C, o = [], B = (x0, y0, z0, x1, y1, z1, c) => o.push({ t: 'box', a: [x0, y0, z0, x1, y1, z1], c }), Y = (ax, A, len, r, c, seg) => o.push({ t: 'cyl', ax, A, len, r, c, seg });
    const cy = (S.y0 + S.y1) / 2, cz = (S.z0 + S.z1) / 2, R = Math.max(S.y1 - S.y0, S.z1 - S.z0) / 2;
    if (kind === 'rotary4') { const g = +fx.grip || 15, x0 = S.x0, x1 = S.x1, D = CX2.rotDim(S, fx), Rc = D.Rc, tb = D.tb;
      B(x0 - 260, cy - 200, tb - 22, x1 + 200, cy + 200, tb, C.plate); // machine table
      B(x0 - 190, cy - 95, tb, x0 - 70, cy + 95, D.hTop, C.body); Y('x', [x0 - 70, cy, cz], 14, Rc * .9, C.base, 48); // rotary table housing + face plate
      Y('x', [x0 - 56, cy, cz], 56 - 2, Rc, C.dark, 48); // 3-jaw chuck body
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI / 2, rr = R + 7, yy = cy + Math.cos(a) * rr, zz = cz + Math.sin(a) * rr; B(x0 - 4, yy - 7, zz - 7, x0 + g, yy + 7, zz + 7, C.steel); }
      Y('x', [x1 + 1, cy, cz], 16, 5, C.steel, 16); Y('x', [x1 + 17, cy, cz], 30, 14, C.screw, 24); // live centre
      B(x1 + 47, cy - 45, tb, x1 + 120, cy + 45, cz + 22, C.body); B(x1 + 20, cy - 70, tb, x1 + 150, cy + 70, tb + 18, C.base); // tailstock
    } else { const W = S.x1 - S.x0, H = S.y1 - S.y0, cx = (S.x0 + S.x1) / 2, Rt = Math.max(W, H) / 2 + 55, zt = S.z0 - 34;
      B(cx - Rt - 90, cy - Rt - 30, zt - 150, cx + Rt + 90, cy + Rt + 30, zt - 128, C.plate); // machine table
      [-1, 1].forEach(sg => B(sg < 0 ? cx - Rt - 80 : cx + Rt + 30, cy - 70, zt - 128, sg < 0 ? cx - Rt - 30 : cx + Rt + 80, cy + 70, zt + 10, C.body)); // trunnion cradle sides
      B(cx - Rt - 30, cy - Rt * .9, zt - 60, cx + Rt + 30, cy + Rt * .9, zt - 40, C.base); // cradle
      Y('z', [cx, cy, zt - 40], 18, Rt, C.dark, 64); // C rotary table
      B(cx - Math.min(W, 90) / 2, cy - 30, zt - 22, cx + Math.min(W, 90) / 2, cy + 30, zt + 4, C.body); // dovetail vise body
      B(S.x0 + 4, S.y0 - 6, zt + 4, S.x1 - 4, S.y0, S.z0 + 4, C.steel); B(S.x0 + 4, S.y1, zt + 4, S.x1 - 4, S.y1 + 6, S.z0 + 4, C.steel); // dovetail jaws (4 mm grip)
    }
    return o; };
  CX2.rotDim = (S, fx) => { const cz = (S.z0 + S.z1) / 2, R = Math.max(S.y1 - S.y0, S.z1 - S.z0) / 2, Rc = Math.max(R + 22, 60); return { Rc, tb: cz - Math.max(Rc + 40, 110), hTop: cz + Math.max(Rc, 80), cz, R }; };
  // the machine model (collision boxes) follows the drawn 4/5-axis fixture
  if (typeof MACH !== 'undefined') { const mb0 = MACH.boxes.bind(MACH); MACH.boxes = function (s) { const k = s.fixture?.kind; if (k !== 'rotary4' && k !== 'trunnion5') return mb0(s); const r = mb0(s), S = CAMX.stock(s), cy = (S.y0 + S.y1) / 2, cz = (S.z0 + S.z1) / 2, B = [r.B[0]];
    if (k === 'rotary4') { const D = CX2.rotDim(S, s.fixture); B[0] = { ...B[0], b: [B[0].b[0], B[0].b[1], D.tb - 60, B[0].b[3], B[0].b[4], D.tb] }; B.push({ n: T2('mâm xoay A', 'A rotary'), b: [S.x0 - 190, cy - 95, D.tb, S.x0 - 70, cy + 95, D.hTop] }, { n: T2('mâm cặp', 'chuck'), b: [S.x0 - 56, cy - D.Rc, cz - D.Rc, S.x0 - 2, cy + D.Rc, cz + D.Rc] }, { n: T2('ụ động', 'tailstock'), b: [S.x1 + 47, cy - 45, D.tb, S.x1 + 120, cy + 45, cz + 22] }); r.p.tableZ = D.tb; }
    else { const W = S.x1 - S.x0, H = S.y1 - S.y0, cx = (S.x0 + S.x1) / 2, Rt = Math.max(W, H) / 2 + 55, zt = S.z0 - 34; B.push({ n: T2('mâm C', 'C table'), b: [cx - Rt, cy - Rt, zt - 40, cx + Rt, cy + Rt, zt - 22] }, { n: T2('giá trunnion', 'trunnion cradle'), b: [cx - Rt - 80, cy - 70, zt - 128, cx - Rt - 30, cy + 70, zt + 10] }, { n: T2('giá trunnion', 'trunnion cradle'), b: [cx + Rt + 30, cy - 70, zt - 128, cx + Rt + 80, cy + 70, zt + 10] }); }
    return { p: r.p, B }; }; }
  // 4-axis: the part (and the chuck) turn with A — check the spindle in the machine frame, tool axis vertical
  if (typeof MACH !== 'undefined') { const mc0 = MACH.check.bind(MACH); MACH.check = function (sim, m) { const s = sim.setup; if (s?.fixture?.kind !== 'rotary4' || !m.ax) return mc0(sim, m); const a = m.ax, th = Math.atan2(a.y, a.z), c = Math.cos(th), sn = Math.sin(th), S = CAMX.stock(s), cy = (S.y0 + S.y1) / 2, cz = (S.z0 + S.z1) / 2, y = m.y - cy, z = m.z - cz;
    return mc0(sim, { ...m, y: cy + y * c - z * sn, z: cz + y * sn + z * c, ax: { x: a.x, y: 0, z: Math.hypot(a.y, a.z) } }); }; }
  const isRot = s => s && s.kind !== 'turn' && s.ops.some(o => o.on && OPK[o.kind]?.g === '4x'), is5 = s => s && s.kind !== 'turn' && s.ops.some(o => o.on && (OPK[o.kind]?.g === '5x' || ['front', 'right', 'back', 'left', 'custom'].includes(o.orient))) && (MACHINES[s.machine]?.axes || 3) >= 5;
  CX2.autoFix = s => { if (!s || s.kind === 'turn' || s.fixture?.kind === 'none') return; const want = isRot(s) ? 'rotary4' : is5(s) ? 'trunnion5' : null; if (!want || s.fixture.kind === want || s.fixture._manual) return; s.fixture = { ...s.fixture, kind: want, grip: want === 'rotary4' ? 15 : 4 }; toast(T2(`Đồ gá: ${FIXTURES[want]}`, `Fixture: ${FIXTURES[want]}`), 'ok', 3000); };
  const bm0 = CAMV.buildMill.bind(CAMV); CAMV.buildMill = function (g, setup) { try { CX2.autoFix(setup); } catch (e) { } return bm0(g, setup); };
  // 4-axis checks: tool inside the chuck jaws → error + Fix (start the rotary ops after the jaws)
  const rc2 = runChecks; window.runChecks = runChecks = function (setup) { const out = rc2(setup); try { if (setup.fixture?.kind === 'rotary4') { const S = CAMX.stock(setup), g = +setup.fixture.grip || 15, xj = S.x0 + g;
      setup.ops.filter(o => o.on && OPK[o.kind]?.g === '4x').forEach(op => { const r = CAM.gen(op, setup), T = r.T || CAMX.tool(op.tool), rr = (T?.d || 6) / 2; const bad = (r.moves || []).find(m => m.t !== 0 && m.x - rr < xj - 1e-3);
        if (bad) { const msg = T2(`dao chạm chấu mâm cặp trục A tại X${fmt(bad.x / UK(), UK() > 1 ? 3 : 1)} — chấu kẹp tới X${fmt(xj / UK(), UK() > 1 ? 3 : 1)}. ${op.ax0 != null ? `Sửa: bắt đầu từ X${fmt((xj + rr + 2) / UK(), UK() > 1 ? 3 : 1)}` : 'Dời hình quấn ở bản vẽ 2D ra xa mâm cặp'}`, `tool reaches the A-axis chuck jaws at X${fmt(bad.x, 1)} — Fix: start at X${fmt(xj + rr + 2, 1)}`); out.push({ lv: 'err', op: op.name, msg });
          TSAFE.fx.set(op.name + '|' + msg, () => { editSec(T2('Bắt đầu sau chấu', 'Start after the jaws'), ['setups'], () => { if (op.ax0 != null) op.ax0 = +(xj + rr + 2).toFixed(2); }); CAM.genAll(setup); }); } }); } } catch (e) { console.warn(e); } return out; };
  // 2D: unwrapped surface of the A-axis cylinder; 3D: the rotary part; keep generated helpers out of the picks
  const pl0 = pickedLoops; window.pickedLoops = pickedLoops = function (...a) { const all = P.ents; if (!all.some(e => e.rot2d || e.turn2d === 'ghost')) return pl0(...a); P.ents = all.filter(e => !e.rot2d && e.turn2d !== 'ghost'); try { return pl0(...a); } finally { P.ents = all; } };
  const cm0 = CAMX.model.bind(CAMX); CAMX.model = function (setup) { const all = P.ents; if (!all.some(e => e.rot2d || e.turn2d)) return cm0(setup); P.ents = all.filter(e => !e.rot2d && !e.turn2d); try { return cm0(setup); } finally { P.ents = all; } };
  const ROT4 = {
    sync() { const s = P.setups.find(isRot); if (!s) return; const ops = s.ops.filter(o => o.on && OPK[o.kind]?.g === '4x'), S = CAMX.stock(s), c = MAXP.center(s), u = UK();
      // 2D helper: unwrapped wrap surface
      const w = ops.find(o => o.kind === 'wrap4'), k2 = w ? JSON.stringify([w.cylD, S.x0, S.x1, c.y]) : '';
      if (k2 !== P.rot2dKey) { P.ents = P.ents.filter(e => !e.rot2d); if (w) { let L = P.layers.find(l => /^(Mặt trải 4 trục|4-axis unwrap)$/.test(l.name)); if (!L) { L = { id: uid('L'), name: T2('Mặt trải 4 trục', '4-axis unwrap'), color: '#c77dff', lw: 1, lt: 'dashed', vis: true, lock: false }; P.layers.push(L); }
          const Rw = (+w.cylD || 30) / 2, h = Math.PI * Rw, y0 = c.y - h, y1 = c.y + h; [[S.x0, y0, S.x1, y0], [S.x1, y0, S.x1, y1], [S.x1, y1, S.x0, y1], [S.x0, y1, S.x0, y0], [S.x0 - 4, c.y, S.x1 + 4, c.y]].forEach(([a, b, c2, d]) => P.ents.push({ id: uid(), type: 'line', layer: L.id, p1: { x: a, y: b }, p2: { x: c2, y: d }, rot2d: true })); }
        P.rot2dKey = k2; Doc.reindex(); }
      // 3D: rotary part (stock Ø with the roughed Ø between X start / end)
      const rough = ops.find(o => o.kind === 'rough4' || o.kind === 'finish4'), Rs = Math.max(S.y1 - S.y0, S.z1 - S.z0) / 2, Rt = rough ? (+rough.tgtD || +rough.cylD || Rs * 2) / 2 : Rs, a0 = rough ? +rough.ax0 : S.x0, a1 = rough ? +rough.ax1 : S.x1;
      const k3 = JSON.stringify([S.x0, S.x1, Rs, Rt, a0, a1, c.y, c.z]), f = P.feats.find(x => x.type === 'rot4part'); if (f?.key === k3 || (!f && P.rot3dKey && P.rot3dKey !== 'x' && P.rot3dGone)) return;
      const prof = [[0, S.x0], [Rs, S.x0]]; if (rough && Rt < Rs) prof.push([Rs, Math.max(S.x0, a0)], [Rt, Math.max(S.x0, a0)], [Rt, Math.min(S.x1, a1)], [Rs, Math.min(S.x1, a1)]); prof.push([Rs, S.x1], [0, S.x1]);
      const nf = { id: f?.id || uid('f'), type: 'rot4part', name: T2('Chi tiết 4 trục', '4-axis part'), prof, oy: c.y, oz: c.z, key: k3, dist: S.x1 - S.x0, sketch: { plane: T2('trục A', 'A axis'), o: { x: 0, y: 0, z: 0 }, loops: [] }, on: true };
      if (f) Object.assign(f, nf); else P.feats.push(nf); P.rot3dKey = k3; try { M3.rebuild(true); } catch (e) { } }
  };
  const sw2 = UI.setWs.bind(UI); UI.setWs = function (k) { if (['cad', 'm3d', 'cam'].includes(k)) { try { ROT4.sync(); } catch (e) { console.warn(e); } } return sw2(k); };
  window.ROT4 = ROT4;
}
