// EasyCAM — CAD 2D viewport: infinite grid, pan/zoom at cursor, drawing, object snap, editing, dimensions, DXF
'use strict';
const View2 = { cx: 50, cy: 30, s: 5, W: 0, H: 0, dpr: 1 };
const Snap = { end: true, mid: true, cen: true, int: true, perp: true, quad: false, grid: false, ortho: false };
function distSeg(p, a, b) { const ab = V.sub(b, a), L2 = V.dot(ab, ab) || 1e-12, t = Math.max(0, Math.min(1, V.dot(V.sub(p, a), ab) / L2)); return V.dist(p, V.add(a, V.mul(ab, t))); }
const CAD = {
  cv: null, ctx: null, tool: 'select', st: {}, sel: new Set(), hover: null, mouse: { x: 0, y: 0 }, wm: { x: 0, y: 0 }, snapPt: null,
  showGrid: true, params: { fillet: 5, offset: 3, polySides: 6 },
  init() {
    this.cv = $('#c2d'); this.ctx = this.cv.getContext('2d');
    new ResizeObserver(() => this.resize()).observe(this.cv.parentElement);
    this.bindInput();
    Bus.on('change', () => { this.sel.forEach(id => { if (!Doc.get(id)) this.sel.delete(id); }); this.draw(); });
    Bus.on('theme', () => this.draw());
  },
  resize() {
    const r = this.cv.parentElement.getBoundingClientRect(), d = devicePixelRatio || 1;
    View2.W = r.width; View2.H = r.height; View2.dpr = d;
    this.cv.width = Math.max(1, r.width * d); this.cv.height = Math.max(1, r.height * d);
    this.cv.style.width = r.width + 'px'; this.cv.style.height = r.height + 'px';
    this.draw();
  },
  w2s(p) { return { x: (p.x - View2.cx) * View2.s + View2.W / 2, y: View2.H / 2 - (p.y - View2.cy) * View2.s }; },
  s2w(x, y) { return { x: (x - View2.W / 2) / View2.s + View2.cx, y: (View2.H / 2 - y) / View2.s + View2.cy }; },
  zoomAt(sx, sy, f) { const w = this.s2w(sx, sy); View2.s = clamp(View2.s * f, 0.005, 5000); const w2 = this.s2w(sx, sy); View2.cx += w.x - w2.x; View2.cy += w.y - w2.y; this.draw(); },
  fit() {
    if (View2.W < 60 || View2.H < 60) return;
    const ents = P.ents.filter(e => Doc.layer(e.layer).vis); if (!ents.length) { View2.cx = 0; View2.cy = 0; View2.s = 5; return this.draw(); }
    const B = ents.map(E.bbox).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));
    View2.cx = (B.x0 + B.x1) / 2; View2.cy = (B.y0 + B.y1) / 2;
    View2.s = Math.max(0.01, Math.min((View2.W - 80) / Math.max(B.x1 - B.x0, 1), (View2.H - 80) / Math.max(B.y1 - B.y0, 1)));
    this.draw();
  },
  // ---------- input ----------
  bindInput() {
    const cv = this.cv, ptrs = new Map(); let pan = null, pinch = null, down = null, spaceHeld = false;
    addEventListener('keydown', e => { if (e.code === 'Space' && !isTyping()) spaceHeld = true; });
    addEventListener('keyup', e => { if (e.code === 'Space') spaceHeld = false; });
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      ptrs.set(e.pointerId, { x, y });
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; down = null; this.st.box = null; return; }
      if (e.button === 1 || e.button === 2 && this.tool === 'select' && false || spaceHeld || this.tool === 'pan') { pan = { x, y }; return; }
      if (e.button === 2) { this.cancel(); return; }
      down = { x, y, t: Date.now(), touch: e.pointerType === 'touch' };
      this.move(x, y, e);
      if (this.tool === 'select') this.st.box = { x0: x, y0: y, x1: x, y1: y, act: false };
    });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x, y });
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        View2.cx -= (m.x - pinch.m.x) / View2.s; View2.cy += (m.y - pinch.m.y) / View2.s; this.zoomAt(m.x, m.y, d / pinch.d); pinch = { d, m }; return;
      }
      if (pan) { View2.cx -= (x - pan.x) / View2.s; View2.cy += (y - pan.y) / View2.s; pan = { x, y }; this.draw(); return; }
      if (this.st.box && down) { const b = this.st.box; b.x1 = x; b.y1 = y; if (Math.hypot(x - b.x0, y - b.y0) > 6) b.act = true; }
      this.move(x, y, e);
    });
    const up = e => {
      ptrs.delete(e.pointerId);
      if (pinch) { if (ptrs.size < 2) pinch = null; return; }
      if (pan) { pan = null; return; }
      if (!down) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (this.st.box?.act) this.boxSelect(this.st.box, e.shiftKey || e.ctrlKey || e.metaKey);
      else this.click(x, y, e);
      this.st.box = null; down = null; this.draw();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; pan = null; down = null; this.st.box = null; });
    cv.addEventListener('dblclick', () => { if (['line', 'pline'].includes(this.tool)) this.finishChain(); });
  },
  move(x, y, e) {
    this.mouse = { x, y };
    let w = this.s2w(x, y);
    this.snapPt = this.computeSnap(w);
    if (this.snapPt) w = this.snapPt.p;
    else if (Snap.grid) { const g = gridStep(); w = { x: Math.round(w.x / g) * g, y: Math.round(w.y / g) * g }; }
    const base = this.st.pts?.[this.st.pts.length - 1] || this.st.base;
    if (Snap.ortho && base && !this.snapPt) { const d = V.sub(w, base); w = Math.abs(d.x) > Math.abs(d.y) ? { x: w.x, y: base.y } : { x: base.x, y: w.y }; }
    this.wm = w;
    this.hover = this.tool === 'select' || ['trim', 'extend', 'offset', 'fillet', 'erase', 'dimr', 'dimd', 'chor', 'cver', 'cpar', 'cperp', 'ceq', 'explode'].includes(this.tool) ? this.pick(this.s2w(x, y)) : null;
    UI.coords(w);
    this.draw();
  },
  pick(w, filter) {
    const tol = 8 / View2.s; let best = null, bd = tol;
    for (const e of P.ents) { const L = Doc.layer(e.layer); if (!L.vis || L.lock) continue; if (filter && !filter(e)) continue; const d = E.hit(e, w); if (d < bd) { bd = d; best = e; } }
    return best;
  },
  computeSnap(w) {
    if (['select', 'pan', 'trim', 'extend', 'erase', 'explode'].includes(this.tool)) return null;
    const tol = 14 / View2.s; let best = null, bd = tol;
    const consider = (c) => { const d = V.dist(c.p, w); if (d < bd) { bd = d; best = c; } };
    const near = P.ents.filter(e => { if (!Doc.layer(e.layer).vis || e.type === 'dim') return false; const B = E.bbox(e); return w.x > B.x0 - tol && w.x < B.x1 + tol && w.y > B.y0 - tol && w.y < B.y1 + tol; });
    for (const e of near) for (const s of E.snaps(e)) if (Snap[s.k]) consider(s);
    if (Snap.int) for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) for (const p of E.inter(near[i], near[j])) consider({ p, k: 'int' });
    const base = this.st.pts?.[this.st.pts.length - 1] || this.st.base;
    if (Snap.perp && base && !best) for (const e of near) {
      if (e.type === 'line') { const r = projSeg(base, e.p1, e.p2); if (r.t >= 0 && r.t <= 1) consider({ p: r.p, k: 'perp' }); }
      if (e.type === 'circle' || e.type === 'arc') { const p = V.add(e.c, V.mul(V.norm(V.sub(base, e.c)), e.r)); consider({ p, k: 'perp' }); }
    }
    return best;
  },
  setTool(t) {
    this.cancel(true); this.tool = t;
    const needsSel = ['move', 'copyobj', 'rotate', 'mirror'];
    if (needsSel.includes(t) && !this.sel.size) this.st.needSel = true;
    UI.prompt(this.promptText()); UI.syncTools(); this.draw();
  },
  cancel(silent) {
    const keepSel = this.tool === 'select'; this.st = {};
    if (!silent && this.tool !== 'select') { this.tool = 'select'; UI.syncTools(); }
    UI.prompt(this.promptText()); this.draw();
  },
  promptText() {
    const t = this.tool, s = this.st;
    const P_ = {
      select: 'Chạm/nhấp để chọn · kéo để chọn vùng · Shift để chọn thêm', pan: 'Kéo để di chuyển bản vẽ',
      point: 'Chọn vị trí điểm', line: s.pts ? 'Điểm tiếp theo · nhập @dx,dy hoặc @dài<góc · Enter để kết thúc' : 'Điểm đầu đoạn thẳng (nhập x,y)',
      pline: s.pts ? 'Đỉnh tiếp · chạm điểm đầu để đóng · Enter kết thúc' : 'Đỉnh đầu tiên', rect: s.pts ? 'Góc đối diện (hoặc @rộng,cao)' : 'Góc thứ nhất',
      circle: s.pts ? 'Bán kính (chạm hoặc nhập số)' : 'Tâm đường tròn', arc: !s.pts ? 'Điểm đầu cung' : s.pts.length === 1 ? 'Điểm giữa cung' : 'Điểm cuối cung',
      polygon: s.pts ? `Bán kính ngoại tiếp (${this.params.polySides} cạnh)` : 'Tâm đa giác',
      move: s.needSel ? 'Chọn đối tượng trước (công cụ Chọn), rồi chọn lại Di chuyển' : s.base ? 'Điểm đích' : 'Điểm gốc', copyobj: s.needSel ? 'Chọn đối tượng trước' : s.base ? 'Điểm đích (chạm nhiều lần để chép thêm)' : 'Điểm gốc',
      rotate: s.needSel ? 'Chọn đối tượng trước' : s.base ? 'Góc xoay: chạm điểm hoặc nhập độ' : 'Tâm xoay', mirror: s.needSel ? 'Chọn đối tượng trước' : s.base ? 'Điểm thứ hai của trục đối xứng' : 'Điểm thứ nhất của trục đối xứng',
      trim: 'Chạm vào phần cần cắt bỏ', extend: 'Chạm gần đầu đoạn thẳng cần kéo dài', fillet: s.first ? 'Chọn đoạn thẳng thứ hai' : `Chọn đoạn thẳng thứ nhất · R = ${this.params.fillet}`,
      offset: `Chọn đối tượng, rồi chạm phía cần song song · d = ${this.params.offset}`, erase: 'Chạm đối tượng để xóa', explode: 'Chạm đa tuyến để phá thành đoạn thẳng',
      dim: s.one ? 'Kéo ra rồi chạm để đặt kích thước' : !s.pts ? 'Chạm 1 cạnh / đường tròn (hoặc điểm gốc thứ nhất)' : s.pts.length === 1 ? 'Điểm gốc thứ hai' : 'Vị trí đường kích thước', dimr: 'Chọn đường tròn/cung', dimd: 'Chọn đường tròn/cung',
      chor: 'Chọn đoạn thẳng → nằm ngang', cver: 'Chọn đoạn thẳng → thẳng đứng', cpar: s.first ? 'Chọn đoạn thẳng thứ hai (sẽ song song)' : 'Chọn đoạn thẳng gốc', cperp: s.first ? 'Chọn đoạn thẳng thứ hai (sẽ vuông góc)' : 'Chọn đoạn thẳng gốc', ceq: s.first ? 'Chọn đoạn thẳng thứ hai (bằng nhau)' : 'Chọn đoạn thẳng gốc'
    };
    return P_[t] || '';
  },
  click(x, y, e) {
    const raw = this.s2w(x, y), w = this.wm, t = this.tool, s = this.st, add = e.shiftKey || e.ctrlKey || e.metaKey;
    const layer = P.cur;
    if (t === 'select' && UI.ws === 'cam') {
      const h = this.pick(raw); if (!h) return;
      let ids = [h.id]; if (h.type !== 'point') { const { loops, open } = chainsFrom(CAMSEL.ents()); const ch = [...loops, ...open].find(l => l.ids.includes(h.id)); if (ch) ids = ch.ids; }
      const on = this.sel.has(h.id); ids.forEach(id => on ? this.sel.delete(id) : this.sel.add(id));
      this.draw(); CAMSEL.bar(); return;
    }
    if (t === 'select') {
      const h = this.pick(raw);
      if (!h) { if (!add) this.sel.clear(); }
      else if (add || e.pointerType === 'touch' && this.sel.size && UI.multi) { this.sel.has(h.id) ? this.sel.delete(h.id) : this.sel.add(h.id); }
      else { this.sel.clear(); this.sel.add(h.id); }
      UI.props(); return;
    }
    switch (t) {
      case 'point': edit2D('Vẽ điểm', () => P.ents.push({ id: uid(), type: 'point', layer, p: w })); break;
      case 'line': case 'pline':
        if (!s.pts) { s.pts = [w]; break; }
        if (t === 'pline' && s.pts.length > 2 && V.dist(w, s.pts[0]) < 10 / View2.s) { s.closed = true; this.finishChain(); return; }
        if (V.dist(w, s.pts[s.pts.length - 1]) < 1e-9) break;
        if (t === 'line') { const a = s.pts[s.pts.length - 1]; edit2D('Vẽ đoạn thẳng', () => P.ents.push({ id: uid(), type: 'line', layer, p1: a, p2: w })); }
        s.pts.push(w); break;
      case 'rect': if (!s.pts) { s.pts = [w]; break; } this.addRect(s.pts[0], w); this.st = {}; break;
      case 'circle': if (!s.pts) { s.pts = [w]; break; } { const r = V.dist(s.pts[0], w); if (r > 1e-9) edit2D('Vẽ đường tròn', () => P.ents.push({ id: uid(), type: 'circle', layer, c: s.pts[0], r })); } this.st = {}; break;
      case 'polygon': if (!s.pts) { s.pts = [w]; break; } this.addPolygon(s.pts[0], V.dist(s.pts[0], w), V.ang(s.pts[0], w)); this.st = {}; break;
      case 'arc': (s.pts ||= []).push(w); if (s.pts.length === 3) { const a = arcFrom3(...s.pts); if (a) edit2D('Vẽ cung tròn', () => P.ents.push({ id: uid(), type: 'arc', layer, ...a })); this.st = {}; } break;
      case 'move': case 'copyobj':
        if (s.needSel) return; if (!s.base) { s.base = w; break; }
        this.xformSel(t === 'copyobj' ? 'Sao chép' : 'Di chuyển', p => V.add(p, V.sub(w, s.base)), 0, null, t === 'copyobj');
        if (t === 'move') this.st = {}; break;
      case 'rotate': if (s.needSel) return; if (!s.base) { s.base = w; break; } { const a = V.ang(s.base, w); this.xformSel('Xoay', p => V.rot(p, s.base, a), a); this.st = {}; } break;
      case 'mirror': if (s.needSel) return; if (!s.base) { s.base = w; break; } { const c = s.base, ax = V.ang(c, w); this.xformSel('Đối xứng', p => mirrorPt(p, c, ax), 0, ax, true); this.st = {}; } break;
      case 'erase': { const h = this.pick(raw); if (h) edit2D('Xóa', () => { P.ents = P.ents.filter(x => x.id !== h.id); }); } break;
      case 'explode': { const h = this.pick(raw, e => e.type === 'pline'); if (h) edit2D('Phá đa tuyến', () => { P.ents = P.ents.filter(x => x.id !== h.id); E.prims(h).forEach(p => P.ents.push({ id: uid(), type: 'line', layer: h.layer, p1: p.a, p2: p.b })); }); } break;
      case 'trim': this.trim(raw); break;
      case 'extend': this.extend(raw); break;
      case 'fillet': { const h = this.pick(raw, e => e.type === 'line'); if (!h) break; if (!s.first) { s.first = { id: h.id, p: raw }; break; } if (h.id !== s.first.id) this.fillet(s.first, { id: h.id, p: raw }); this.st = {}; } break;
      case 'offset': { if (!s.ent) { const h = this.pick(raw, e => ['line', 'circle', 'arc', 'pline'].includes(e.type)); if (h) s.ent = h.id; break; } this.offset(Doc.get(s.ent), raw, this.params.offset); this.st = {}; } break;
      case 'dim': {
        // smart dimension: tap ONE line / polyline edge / circle → drag out → tap to place
        if (s.one) {
          if (s.one.circ) edit2D('Ghi kích thước', () => P.ents.push({ id: uid(), type: 'dim', layer: dimLayer(), kind: s.one.circ.type === 'arc' ? 'rad' : 'dia', refs: [{ id: s.one.circ.id }], ang: V.ang(s.one.circ.c, w) }));
          else { const [a, b] = s.pts, n = V.perp(V.norm(V.sub(b, a))), off = V.dot(V.sub(w, a), n); edit2D('Ghi kích thước', () => P.ents.push({ id: uid(), type: 'dim', layer: dimLayer(), kind: 'lin', refs: s.refs.slice(0, 2), off })); }
          this.st = {}; break;
        }
        if (!s.pts && !(this.snapPt && ['end', 'int', 'cen'].includes(this.snapPt.k))) {
          const h = this.pick(raw, e => ['line', 'pline', 'circle', 'arc'].includes(e.type));
          if (h) {
            if (h.type === 'circle' || h.type === 'arc') { this.st = { one: { circ: h } }; break; }
            let seg; if (h.type === 'line') seg = { a: h.p1, b: h.p2, ra: { id: h.id, k: 'p1' }, rb: { id: h.id, k: 'p2' } };
            else { let best = 1e18; E.prims(h).forEach(pr => { const d = distSeg(raw, pr.a, pr.b); if (d < best) { best = d; const n = h.pts.length; seg = { a: pr.a, b: pr.b, ra: { id: h.id, k: 'v' + pr.i }, rb: { id: h.id, k: 'v' + ((pr.i + 1) % n) } }; } }); }
            if (seg) { this.st = { one: { seg: true }, pts: [seg.a, seg.b], refs: [{ ...seg.ra, p: seg.a }, { ...seg.rb, p: seg.b }] }; break; }
          }
        }
        (s.pts ||= []).push(w); (s.refs ||= []).push(this.snapPt?.ref ? { ...this.snapPt.ref, p: w } : { p: w });
        if (s.pts.length === 3) { const [a, b] = s.pts, n = V.perp(V.norm(V.sub(b, a))), off = V.dot(V.sub(w, a), n); edit2D('Ghi kích thước', () => P.ents.push({ id: uid(), type: 'dim', layer: dimLayer(), kind: 'lin', refs: s.refs.slice(0, 2), off })); this.st = {}; }
        break; }
      case 'dimr': case 'dimd': { const h = this.pick(raw, e => e.type === 'circle' || e.type === 'arc'); if (h) edit2D('Ghi kích thước', () => P.ents.push({ id: uid(), type: 'dim', layer: dimLayer(), kind: t === 'dimr' ? 'rad' : 'dia', refs: [{ id: h.id }], ang: V.ang(h.c, raw) })); } break;
      case 'chor': case 'cver': { const h = this.pick(raw, e => e.type === 'line'); if (h) edit2D('Ràng buộc', () => P.cons.push({ id: uid('c'), type: t === 'chor' ? 'hor' : 'ver', a: h.id })); } break;
      case 'cpar': case 'cperp': case 'ceq': { const h = this.pick(raw, e => e.type === 'line'); if (!h) break; if (!s.first) { s.first = { id: h.id }; break; } if (h.id !== s.first.id) edit2D('Ràng buộc', () => P.cons.push({ id: uid('c'), type: { cpar: 'par', cperp: 'perp', ceq: 'eq' }[t], a: s.first.id, b: h.id })); this.st = {}; } break;
    }
    UI.prompt(this.promptText()); this.draw();
  },
  finishChain() {
    const s = this.st;
    if (this.tool === 'pline' && s.pts?.length > 1) edit2D('Vẽ đa tuyến', () => P.ents.push({ id: uid(), type: 'pline', layer: P.cur, pts: s.pts, closed: !!s.closed }));
    this.st = {}; UI.prompt(this.promptText()); this.draw();
  },
  addRect(a, b) { if (Math.abs(a.x - b.x) < 1e-9 || Math.abs(a.y - b.y) < 1e-9) return; edit2D('Vẽ chữ nhật', () => P.ents.push({ id: uid(), type: 'pline', layer: P.cur, closed: true, pts: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }] })); },
  addPolygon(c, r, a0) { const n = this.params.polySides; if (r < 1e-9) return; edit2D('Vẽ đa giác', () => P.ents.push({ id: uid(), type: 'pline', layer: P.cur, closed: true, pts: [...Array(n)].map((_, i) => V.polar(c, r, a0 + i * TAU / n)) })); },
  xformSel(label, f, da, mir, copy) {
    const ids = [...this.sel]; if (!ids.length) return;
    edit2D(label, () => {
      const news = [];
      ids.forEach(id => { const e = Doc.get(id); if (!e) return; const n = E.xform(e, f, da, mir); if (copy) { n.id = uid(); news.push(n); } else Object.assign(e, n); });
      P.ents.push(...news);
    });
  },
  boxSelect(b, add) {
    if (!add) this.sel.clear();
    const p0 = this.s2w(Math.min(b.x0, b.x1), Math.max(b.y0, b.y1)), p1 = this.s2w(Math.max(b.x0, b.x1), Math.min(b.y0, b.y1)), cross = b.x1 < b.x0;
    for (const e of P.ents) {
      if (!Doc.layer(e.layer).vis) continue; const B = E.bbox(e);
      const inside = B.x0 >= p0.x && B.x1 <= p1.x && B.y0 >= p0.y && B.y1 <= p1.y;
      const touch = !(B.x1 < p0.x || B.x0 > p1.x || B.y1 < p0.y || B.y0 > p1.y);
      if (inside || cross && touch) this.sel.add(e.id);
    }
    UI.props();
  },
  // ---------- modify ----------
  trim(w) {
    const e = this.pick(w, e => ['line', 'circle', 'arc'].includes(e.type)); if (!e) return toast('Chạm vào đoạn thẳng, cung hoặc đường tròn');
    const pts = []; for (const o of P.ents) if (o !== e && Doc.layer(o.layer).vis && o.type !== 'dim') pts.push(...E.inter(e, o));
    if (e.type === 'line') {
      const d = V.sub(e.p2, e.p1), L2 = V.dot(d, d), tt = pts.map(p => V.dot(V.sub(p, e.p1), d) / L2).filter(t => t > 1e-6 && t < 1 - 1e-6), tc = projSeg(w, e.p1, e.p2).t;
      const lo = Math.max(0, ...tt.filter(t => t < tc)), hi = Math.min(1, ...tt.filter(t => t > tc));
      edit2D('Cắt tỉa', () => {
        P.ents = P.ents.filter(x => x.id !== e.id);
        if (lo > 1e-6) P.ents.push({ ...clone(e), id: uid(), p2: V.add(e.p1, V.mul(d, lo)) });
        if (hi < 1 - 1e-6) P.ents.push({ ...clone(e), id: uid(), p1: V.add(e.p1, V.mul(d, hi)) });
      });
    } else {
      const ac = V.ang(e.c, w), base = e.type === 'arc' ? e.a0 : ac, sw = e.type === 'arc' ? sweepOf(e.a0, e.a1) : TAU;
      const us = pts.map(p => normA(V.ang(e.c, p) - base)).filter(u => u > 1e-6 && u < sw - 1e-6), uc = normA(ac - base);
      if (e.type === 'circle') {
        if (us.length < 2) return toast('Cần ít nhất 2 giao điểm để cắt đường tròn', 'err');
        const s = us.sort((a, b) => a - b); let lo = s[s.length - 1] - TAU, hi = s[0];
        for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length] + (i + 1 === s.length ? TAU : 0); const u = uc < a ? uc + TAU : uc; if (u >= a && u <= b) { lo = a; hi = b; } }
        edit2D('Cắt tỉa', () => { const i = P.ents.findIndex(x => x.id === e.id); P.ents[i] = { id: e.id, type: 'arc', layer: e.layer, c: e.c, r: e.r, a0: normA(base + hi), a1: normA(base + lo) }; });
      } else {
        const lo = Math.max(0, ...us.filter(u => u < uc)), hi = Math.min(sw, ...us.filter(u => u > uc));
        edit2D('Cắt tỉa', () => {
          P.ents = P.ents.filter(x => x.id !== e.id);
          if (lo > 1e-6) P.ents.push({ ...clone(e), id: uid(), a1: normA(e.a0 + lo) });
          if (hi < sw - 1e-6) P.ents.push({ ...clone(e), id: uid(), a0: normA(e.a0 + hi) });
        });
      }
    }
  },
  extend(w) {
    const e = this.pick(w, e => e.type === 'line'); if (!e) return toast('Kéo dài áp dụng cho đoạn thẳng');
    const end = V.dist(w, e.p1) < V.dist(w, e.p2) ? 'p1' : 'p2', from = end === 'p1' ? e.p2 : e.p1, to = e[end];
    const ray = { t: 's', a: from, b: to }; let best = null, bt = 1 + 1e-6;
    for (const o of P.ents) {
      if (o === e || o.type === 'dim' || !Doc.layer(o.layer).vis) continue;
      for (const q of E.prims(o)) {
        let hits = [];
        if (q.t === 's') { const r = lineLine(from, to, q.a, q.b); if (r && r.u >= -1e-9 && r.u <= 1 + 1e-9) hits = [r]; }
        else hits = lineCircle(from, to, q.c, q.r).filter(h => q.full || onArc(V.ang(q.c, h.p), q.a0, q.a1, 1e-7));
        for (const h of hits) if (h.t > bt && (!best || h.t < best.t)) best = h;
      }
    }
    if (!best) return toast('Không có đối tượng nào để kéo dài tới', 'err');
    edit2D('Kéo dài', () => { Doc.get(e.id)[end] = best.p; });
  },
  fillet(f1, f2) {
    const A = Doc.get(f1.id), B = Doc.get(f2.id), r = this.params.fillet;
    const X = lineLine(A.p1, A.p2, B.p1, B.p2); if (!X) return toast('Hai đoạn thẳng song song', 'err');
    const P0 = X.p;
    const keepA = projSeg(f1.p, A.p1, A.p2).t > X.t ? 1 : -1, keepB = projSeg(f2.p, B.p1, B.p2).t > X.u ? 1 : -1;
    const u1 = V.mul(V.norm(V.sub(A.p2, A.p1)), keepA), u2 = V.mul(V.norm(V.sub(B.p2, B.p1)), keepB);
    const th = Math.acos(clamp(V.dot(u1, u2), -1, 1)); if (th < 1e-6 || Math.abs(th - Math.PI) < 1e-6) return toast('Không bo góc được', 'err');
    const d = r / Math.tan(th / 2), T1 = V.add(P0, V.mul(u1, d)), T2 = V.add(P0, V.mul(u2, d));
    const setEnd = (L, u, T) => { const k = V.dot(V.sub(L.p1, P0), u) < V.dot(V.sub(L.p2, P0), u) ? 'p1' : 'p2'; L[k] = T; };
    edit2D('Bo góc', () => {
      const a = Doc.get(A.id), b = Doc.get(B.id);
      setEnd(a, u1, r > 0 ? T1 : P0); setEnd(b, u2, r > 0 ? T2 : P0);
      if (r > 0) {
        const bis = V.norm(V.add(u1, u2)), c = V.add(P0, V.mul(bis, r / Math.sin(th / 2)));
        let a0 = V.ang(c, T1), a1 = V.ang(c, T2); if (sweepOf(a0, a1) > Math.PI) [a0, a1] = [a1, a0];
        P.ents.push({ id: uid(), type: 'arc', layer: a.layer, c, r, a0: normA(a0), a1: normA(a1) });
      }
    });
  },
  offset(e, side, d) {
    if (!e) return;
    edit2D('Song song', () => {
      const n = clone(e); n.id = uid();
      if (e.type === 'line') { const nn = V.perp(V.norm(V.sub(e.p2, e.p1))), s = Math.sign(V.dot(V.sub(side, e.p1), nn)) || 1; n.p1 = V.add(e.p1, V.mul(nn, d * s)); n.p2 = V.add(e.p2, V.mul(nn, d * s)); }
      else if (e.type === 'circle' || e.type === 'arc') { const out = V.dist(side, e.c) > e.r; n.r = e.r + (out ? d : -d); if (n.r <= 0) return; }
      else if (e.type === 'pline') {
        const pts = e.pts, N = pts.length, cl = e.closed; let sgn = 1;
        if (cl) sgn = ptInPoly(side, pts) ? -1 : 1, sgn *= polyArea(pts) > 0 ? -1 : 1;
        else { const nn = V.perp(V.norm(V.sub(pts[1], pts[0]))); sgn = Math.sign(V.dot(V.sub(side, pts[0]), nn)) || 1; }
        const segs = []; for (let i = 0; i < N - (cl ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % N], nn = V.mul(V.perp(V.norm(V.sub(b, a))), d * sgn); segs.push([V.add(a, nn), V.add(b, nn)]); }
        const out = [];
        for (let i = 0; i < segs.length; i++) {
          const prev = segs[(i - 1 + segs.length) % segs.length], cur = segs[i];
          if (!cl && i === 0) { out.push(cur[0]); continue; }
          const X = lineLine(prev[0], prev[1], cur[0], cur[1]); out.push(X ? X.p : cur[0]);
        }
        if (!cl) out.push(segs[segs.length - 1][1]);
        n.pts = out;
      }
      P.ents.push(n);
    });
  },
  // typed input: "x,y", "@dx,dy", "@L<ang", number
  typed(str) {
    str = str.trim(); if (!str) { if (['line', 'pline'].includes(this.tool)) this.finishChain(); return; }
    const s = this.st, base = s.pts?.[s.pts.length - 1] || s.base || { x: 0, y: 0 };
    let p = null, num = null, m; const k = UK();
    if ((m = str.match(/^@\s*(-?[\d.]+)\s*<\s*(-?[\d.]+)$/))) p = V.polar(base, +m[1] * k, +m[2] * DEG);
    else if ((m = str.match(/^@\s*(-?[\d.]+)\s*[, ]\s*(-?[\d.]+)$/))) p = { x: base.x + m[1] * k, y: base.y + m[2] * k };
    else if ((m = str.match(/^(-?[\d.]+)\s*[, ]\s*(-?[\d.]+)$/))) p = { x: m[1] * k, y: m[2] * k };
    else if ((m = str.match(/^-?[\d.]+$/))) num = +str;
    if (num != null) { const raw0 = num; num *= k;
      if (this.tool === 'fillet') { this.params.fillet = Math.max(0, num); UI.prompt(this.promptText()); return; }
      if (this.tool === 'offset') { this.params.offset = Math.abs(num); UI.prompt(this.promptText()); return; }
      if (this.tool === 'circle' && s.pts) { edit2D('Vẽ đường tròn', () => P.ents.push({ id: uid(), type: 'circle', layer: P.cur, c: s.pts[0], r: Math.abs(num) })); this.st = {}; UI.prompt(this.promptText()); return this.draw(); }
      if (this.tool === 'polygon' && !s.pts) { this.params.polySides = clamp(Math.round(raw0), 3, 64); UI.prompt(this.promptText()); return; }
      if (this.tool === 'polygon' && s.pts) { this.addPolygon(s.pts[0], Math.abs(num), Math.PI / 2); this.st = {}; UI.prompt(this.promptText()); return; }
      if (this.tool === 'rotate' && s.base) { const a = raw0 * DEG; this.xformSel('Xoay', q => V.rot(q, s.base, a), a); this.st = {}; UI.prompt(this.promptText()); return; }
      if (s.pts || s.base) { const dir = V.norm(V.sub(this.wm, base)); p = V.add(base, V.mul(dir.x || dir.y ? dir : { x: 1, y: 0 }, num)); }
    }
    if (!p) return toast('Không hiểu lệnh nhập: ' + str, 'err');
    this.wm = p; this.snapPt = null;
    const sc = this.w2s(p); const save = this.computeSnap; this.computeSnap = () => null;
    this.click(sc.x, sc.y, { pointerType: 'mouse' }); this.computeSnap = save;
  },
  deleteSel() { if (!this.sel.size) return; const ids = new Set(this.sel); edit2D('Xóa', () => { P.ents = P.ents.filter(e => !ids.has(e.id)); }); this.sel.clear(); UI.props(); },
  // ---------- render ----------
  draw() {
    if (!this.ctx || !(UI.ws === 'cad' || (UI.ws === 'cam' && UI.cam2d)) || View2.W < 2) return;
    const c = this.ctx, { W, H, dpr, s } = View2; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = n => Theme.css(n);
    c.fillStyle = css('--canvas'); c.fillRect(0, 0, W, H);
    if (this.showGrid) this.drawGrid(c);
    // axes
    const o = this.w2s({ x: 0, y: 0 }); c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(255,80,90,.55)'; c.beginPath(); c.moveTo(0, o.y); c.lineTo(W, o.y); c.stroke();
    c.strokeStyle = 'rgba(80,220,120,.55)'; c.beginPath(); c.moveTo(o.x, 0); c.lineTo(o.x, H); c.stroke();
    const acc = css('--acc');
    for (const e of P.ents) {
      const L = Doc.layer(e.layer); if (!L.vis) continue; if (e.type === 'dim' && CFG.dims === false) continue;
      const sel = this.sel.has(e.id), hov = this.hover?.id === e.id;
      c.strokeStyle = sel ? acc : L.color; c.fillStyle = c.strokeStyle; c.lineWidth = L.lw * (sel || hov ? 1.6 : 1) + (hov ? .8 : 0);
      c.setLineDash(e.type === 'dim' ? [] : LT[L.lt] || []); this.drawEnt(c, e, L);
      c.setLineDash([]);
      if (sel) { c.fillStyle = acc; E.snaps(e).filter(q => q.k !== 'quad').forEach(q => { const p = this.w2s(q.p); c.fillRect(p.x - 3.5, p.y - 3.5, 7, 7); }); }
    }
    if (UI.ws === 'cam') CAMSEL.overlay(c); else this.drawCons(c);
    this.drawPreview(c, acc);
    if (this.st.box?.act) { const b = this.st.box, cr = b.x1 < b.x0; c.fillStyle = cr ? 'rgba(80,220,120,.1)' : 'rgba(61,139,255,.1)'; c.strokeStyle = cr ? '#4fdc84' : acc; c.setLineDash(cr ? [5, 4] : []); c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); c.setLineDash([]); }
    if (this.snapPt) this.drawSnapGlyph(c, this.snapPt);
    if (this.tool !== 'select' && this.tool !== 'pan') { const p = this.w2s(this.wm); c.strokeStyle = css('--mut'); c.lineWidth = 1; c.beginPath(); c.moveTo(p.x - 14, p.y); c.lineTo(p.x + 14, p.y); c.moveTo(p.x, p.y - 14); c.lineTo(p.x, p.y + 14); c.stroke(); }
  },
  drawGrid(c) {
    const { W, H, s } = View2, g = gridStep(), maj = g * 5;
    const a = this.s2w(0, H), b = this.s2w(W, 0);
    const line = (x0, y0, x1, y1) => { c.moveTo(x0, y0); c.lineTo(x1, y1); };
    c.lineWidth = 1;
    for (const [step, col] of [[g, Theme.css('--grid')], [maj, Theme.css('--grid2')]]) {
      c.strokeStyle = col; c.beginPath();
      for (let x = Math.ceil(a.x / step) * step; x <= b.x; x += step) { const X = Math.round(this.w2s({ x, y: 0 }).x) + .5; line(X, 0, X, H); }
      for (let y = Math.ceil(a.y / step) * step; y <= b.y; y += step) { const Y = Math.round(this.w2s({ x: 0, y }).y) + .5; line(0, Y, W, Y); }
      c.stroke();
    }
  },
  drawEnt(c, e, L) {
    const w = p => this.w2s(p);
    c.beginPath();
    switch (e.type) {
      case 'point': { const p = w(e.p); c.arc(p.x, p.y, 3, 0, TAU); c.fill(); c.beginPath(); c.moveTo(p.x - 6, p.y); c.lineTo(p.x + 6, p.y); c.moveTo(p.x, p.y - 6); c.lineTo(p.x, p.y + 6); break; }
      case 'line': { const a = w(e.p1), b = w(e.p2); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); break; }
      case 'pline': { e.pts.forEach((p, i) => { const q = w(p); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }); if (e.closed) c.closePath(); break; }
      case 'circle': { const p = w(e.c); c.arc(p.x, p.y, e.r * View2.s, 0, TAU); break; }
      case 'arc': { const p = w(e.c); c.arc(p.x, p.y, e.r * View2.s, -e.a0, -e.a1, true); break; }
      case 'dim': return this.drawDim(c, e);
    }
    c.stroke();
  },
  drawDim(c, d) {
    const g = Dim.geom(d); if (!g) return; const w = p => this.w2s(p);
    const seg = (a, b) => { const A = w(a), B = w(b); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); };
    const arrow = (tip, dir) => { const T = w(tip), u = { x: dir.x, y: -dir.y }, n = { x: -u.y, y: u.x }, L = 10, Wd = 3.2; c.moveTo(T.x, T.y); c.lineTo(T.x - u.x * L + n.x * Wd, T.y - u.y * L + n.y * Wd); c.lineTo(T.x - u.x * L - n.x * Wd, T.y - u.y * L - n.y * Wd); c.closePath(); };
    c.lineWidth = 1; c.beginPath();
    if (g.kind === 'lin') { seg(g.e1a, g.e1b); seg(g.e2a, g.e2b); seg(g.d1, g.d2); c.stroke(); c.beginPath(); arrow(g.d1, V.mul(g.u, -1)); arrow(g.d2, g.u); c.fill(); }
    else { seg(g.d1, g.out); c.stroke(); c.beginPath(); arrow(g.d2, g.u); if (g.kind === 'dia') arrow(g.d1, V.mul(g.u, -1)); c.fill(); }
    const T = w(g.tp), txt = Dim.text(d, g);
    c.save(); c.translate(T.x, T.y); c.rotate(-g.ang); c.font = '600 12px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = c.measureText(txt).width; c.fillStyle = Theme.css('--canvas'); c.fillRect(-tw / 2 - 3, -8, tw + 6, 16);
    c.fillStyle = c.strokeStyle; c.fillText(txt, 0, 0); c.restore();
  },
  drawCons(c) {
    c.font = '700 10px "Be Vietnam Pro",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const sym = { hor: '═', ver: '║', par: '∥', perp: '⟂', eq: '=' };
    P.cons.forEach((k, i) => {
      [k.a, k.b].filter(Boolean).forEach((id, j) => {
        const e = Doc.get(id); if (!e || e.type !== 'line') return; const m = this.w2s(V.lerp(e.p1, e.p2, .5)), n = V.perp(V.norm(V.sub(e.p2, e.p1)));
        const p = { x: m.x - n.x * 14 + j * 4, y: m.y + n.y * 14 };
        c.fillStyle = Theme.css('--panel2'); c.beginPath(); c.arc(p.x, p.y, 8, 0, TAU); c.fill(); c.fillStyle = Theme.css('--acc2'); c.fillText(sym[k.type], p.x, p.y + .5);
      });
    });
  },
  drawPreview(c, acc) {
    const s = this.st, w = this.wm, ws = p => this.w2s(p);
    if (s.one) { const d = s.one.circ ? { type: 'dim', kind: s.one.circ.type === 'arc' ? 'rad' : 'dia', refs: [{ id: s.one.circ.id }], ang: V.ang(s.one.circ.c, w) } : (() => { const [a, b] = s.pts, n = V.perp(V.norm(V.sub(b, a))); return { type: 'dim', kind: 'lin', refs: s.refs, off: V.dot(V.sub(w, a), n) }; })(); c.save(); c.strokeStyle = c.fillStyle = acc; c.setLineDash([]); this.drawDim(c, d); c.restore(); return; }
    if (!s.pts && !s.base && !s.first && !s.ent) return;
    c.strokeStyle = acc; c.lineWidth = 1.4; c.setLineDash([6, 4]); c.beginPath();
    const pts = s.pts || [];
    const t = this.tool;
    if (t === 'line' || t === 'pline') { [...pts, w].forEach((p, i) => { const q = ws(p); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }); }
    if (t === 'rect' && pts[0]) { const a = ws(pts[0]), b = ws(w); c.rect(a.x, a.y, b.x - a.x, b.y - a.y); }
    if (t === 'circle' && pts[0]) { const a = ws(pts[0]); c.arc(a.x, a.y, V.dist(pts[0], w) * View2.s, 0, TAU); c.moveTo(a.x, a.y); const b = ws(w); c.lineTo(b.x, b.y); }
    if (t === 'polygon' && pts[0]) { const n = this.params.polySides, r = V.dist(pts[0], w), a0 = V.ang(pts[0], w); for (let i = 0; i <= n; i++) { const q = ws(V.polar(pts[0], r, a0 + i * TAU / n)); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } }
    if (t === 'arc' && pts.length === 2) { const a = arcFrom3(pts[0], pts[1], w); if (a) { const p = ws(a.c); c.arc(p.x, p.y, a.r * View2.s, -a.a0, -a.a1, true); } }
    if (t === 'arc' && pts.length === 1) { const a = ws(pts[0]), b = ws(w); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
    if (t === 'dim' && pts.length) { const a = ws(pts[0]), b = ws(pts[1] || w); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
    if (s.base && ['move', 'copyobj', 'rotate', 'mirror'].includes(t)) {
      const a = ws(s.base), b = ws(w); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); c.globalAlpha = .55;
      const ang = V.ang(s.base, w);
      for (const id of this.sel) { const e = Doc.get(id); if (!e) continue; let n;
        if (t === 'rotate') n = E.xform(e, p => V.rot(p, s.base, ang), ang); else if (t === 'mirror') n = E.xform(e, p => mirrorPt(p, s.base, ang), 0, ang); else n = E.xform(e, p => V.add(p, V.sub(w, s.base)));
        this.drawEnt(c, n, Doc.layer(e.layer)); }
      c.globalAlpha = 1; return;
    }
    c.stroke(); c.setLineDash([]);
    if (pts.length && (t === 'line' || t === 'pline')) { const a = pts[pts.length - 1], q = ws(w); c.fillStyle = acc; c.font = '500 11px "JetBrains Mono",monospace'; c.textAlign = 'left'; c.fillText(`${fmt(V.dist(a, w), 2)} < ${fmt(normA(V.ang(a, w)) / DEG, 1)}°`, q.x + 14, q.y - 12); }
  },
  drawSnapGlyph(c, sp) {
    const p = this.w2s(sp.p), r = 7; c.strokeStyle = Theme.css('--acc2'); c.lineWidth = 2; c.beginPath();
    if (sp.k === 'end') c.rect(p.x - r, p.y - r, 2 * r, 2 * r);
    else if (sp.k === 'mid') { c.moveTo(p.x, p.y - r); c.lineTo(p.x + r, p.y + r * .8); c.lineTo(p.x - r, p.y + r * .8); c.closePath(); }
    else if (sp.k === 'cen' || sp.k === 'quad') { c.arc(p.x, p.y, r, 0, TAU); if (sp.k === 'quad') { c.moveTo(p.x - r, p.y); c.lineTo(p.x, p.y - r); c.lineTo(p.x + r, p.y); c.lineTo(p.x, p.y + r); c.closePath(); } }
    else if (sp.k === 'int') { c.moveTo(p.x - r, p.y - r); c.lineTo(p.x + r, p.y + r); c.moveTo(p.x + r, p.y - r); c.lineTo(p.x - r, p.y + r); }
    else if (sp.k === 'perp') { c.moveTo(p.x - r, p.y + r); c.lineTo(p.x + r, p.y + r); c.moveTo(p.x - r, p.y + r); c.lineTo(p.x - r, p.y - r); c.moveTo(p.x - r, p.y); c.lineTo(p.x, p.y); c.lineTo(p.x, p.y + r); }
    c.stroke();
    const names = { end: 'Điểm cuối', mid: 'Trung điểm', cen: 'Tâm', int: 'Giao điểm', perp: 'Vuông góc', quad: 'Góc phần tư' };
    c.font = '600 11px "Be Vietnam Pro",sans-serif'; c.fillStyle = Theme.css('--acc2'); c.textAlign = 'left'; c.fillText(names[sp.k], p.x + 11, p.y + 18);
  }
};
function mirrorPt(p, c, ax) { const q = V.rot(p, c, -ax); return V.rot({ x: q.x, y: 2 * c.y - q.y }, c, ax); }
function gridStep() { const target = 14 / View2.s; if (!(target > 1e-9) || !isFinite(target)) return 1; const e = Math.pow(10, Math.floor(Math.log10(target))); return [1, 2, 5, 10].map(m => m * e).find(v => v >= target); }
function dimLayer() { return (P.layers.find(l => /kích thước|dim/i.test(l.name)) || Doc.layer(P.cur)).id; }
function isTyping() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable); }

// ---------- DXF ----------
const ACI = { 1: '#ff3b3b', 2: '#ffe14d', 3: '#4fdc84', 4: '#4fe0ff', 5: '#4f7bff', 6: '#ff4fe0', 7: '#e8edf2', 8: '#808890', 9: '#c0c6cc', 30: '#ff8a3d', 40: '#ffb547', 140: '#4fc3ff', 200: '#b38cff' };
function hexToACI(h) { let best = 7, bd = 1e9; const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); const a = rgb(h); for (const [k, v] of Object.entries(ACI)) { const b = rgb(v), d = a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0); if (d < bd) { bd = d; best = +k; } } return best; }
const DXF = {
  export() {
    const o = [], g = (c, v) => o.push(c, v), n = v => (+v).toFixed(6);
    g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 4); g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 4);
    [['CONTINUOUS', 'Solid', []], ['DASHED', 'Dashed', [5, -3]], ['CENTER', 'Center', [12, -3, 2, -3]], ['HIDDEN', 'Hidden', [3, -2]]].forEach(([nm, d, pat]) => { g(0, 'LTYPE'); g(2, nm); g(70, 0); g(3, d); g(72, 65); g(73, pat.length); g(40, pat.reduce((s, x) => s + Math.abs(x), 0)); pat.forEach(x => g(49, x)); });
    g(0, 'ENDTAB'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, P.layers.length);
    P.layers.forEach(l => { g(0, 'LAYER'); g(2, l.name); g(70, 0); g(62, hexToACI(l.color) * (l.vis ? 1 : -1)); g(6, { solid: 'CONTINUOUS', dashed: 'DASHED', center: 'CENTER', hidden: 'HIDDEN' }[l.lt]); });
    g(0, 'ENDTAB'); g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'ENTITIES');
    for (const e of P.ents) {
      const L = Doc.layer(e.layer).name;
      const line = (a, b) => { g(0, 'LINE'); g(8, L); g(10, n(a.x)); g(20, n(a.y)); g(30, 0); g(11, n(b.x)); g(21, n(b.y)); g(31, 0); };
      if (e.type === 'line') line(e.p1, e.p2);
      else if (e.type === 'point') { g(0, 'POINT'); g(8, L); g(10, n(e.p.x)); g(20, n(e.p.y)); g(30, 0); }
      else if (e.type === 'circle') { g(0, 'CIRCLE'); g(8, L); g(10, n(e.c.x)); g(20, n(e.c.y)); g(30, 0); g(40, n(e.r)); }
      else if (e.type === 'arc') { g(0, 'ARC'); g(8, L); g(10, n(e.c.x)); g(20, n(e.c.y)); g(30, 0); g(40, n(e.r)); g(50, n(e.a0 / DEG)); g(51, n(e.a1 / DEG)); }
      else if (e.type === 'pline') { g(0, 'POLYLINE'); g(8, L); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, e.closed ? 1 : 0); e.pts.forEach(p => { g(0, 'VERTEX'); g(8, L); g(10, n(p.x)); g(20, n(p.y)); g(30, 0); }); g(0, 'SEQEND'); g(8, L); }
      else if (e.type === 'dim') { // exploded dimension
        const gm = Dim.geom(e); if (!gm) continue;
        if (gm.kind === 'lin') { line(gm.a, gm.d1); line(gm.b, gm.d2); line(gm.d1, gm.d2); } else line(gm.d1, gm.out);
        g(0, 'TEXT'); g(8, L); g(10, n(gm.tp.x)); g(20, n(gm.tp.y)); g(30, 0); g(40, n(12 / View2.s * .8)); g(1, Dim.text(e, gm)); g(50, n(gm.ang / DEG)); g(72, 1); g(11, n(gm.tp.x)); g(21, n(gm.tp.y)); g(31, 0); g(73, 2);
      }
    }
    g(0, 'ENDSEC'); g(0, 'EOF');
    return o.join('\n') + '\n';
  },
  import(text) {
    const lines = text.split(/\r?\n/); const pairs = [];
    for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([+lines[i].trim(), lines[i + 1].trim()]);
    let i = 0, section = null; const layers = {}, ents = [], skipped = {};
    const read = () => { const o = { _t: pairs[i][1], g: [] }; i++; while (i < pairs.length && pairs[i][0] !== 0) { o.g.push(pairs[i]); i++; } return o; };
    const val = (o, c, d) => { const f = o.g.find(p => p[0] === c); return f ? f[1] : d; };
    const vals = (o, c) => o.g.filter(p => p[0] === c).map(p => +p[1]);
    let poly = null;
    while (i < pairs.length) {
      const [c, v] = pairs[i];
      if (c === 0 && v === 'SECTION') { i++; section = pairs[i]?.[1]; i++; continue; }
      if (c === 0 && v === 'ENDSEC') { section = null; i++; continue; }
      if (c !== 0) { i++; continue; }
      const o = read();
      if (section === 'TABLES' && o._t === 'LAYER') { const nm = val(o, 2, '0'); const col = Math.abs(+val(o, 62, 7)); const lt = (val(o, 6, 'CONTINUOUS') || '').toUpperCase(); layers[nm] = { col: ACI[col] || '#c9d2dc', lt: lt.includes('CENTER') ? 'center' : lt.includes('HIDDEN') ? 'hidden' : lt.includes('DASH') ? 'dashed' : 'solid' }; }
      if (section !== 'ENTITIES' && section !== 'BLOCKS') continue;
      if (section === 'BLOCKS') continue;
      const L = val(o, 8, '0'); layers[L] ||= { col: '#c9d2dc', lt: 'solid' };
      const P2 = (cx, cy) => ({ x: +val(o, cx, 0), y: +val(o, cy, 0) });
      switch (o._t) {
        case 'LINE': ents.push({ type: 'line', L, p1: P2(10, 20), p2: P2(11, 21) }); break;
        case 'POINT': ents.push({ type: 'point', L, p: P2(10, 20) }); break;
        case 'CIRCLE': ents.push({ type: 'circle', L, c: P2(10, 20), r: +val(o, 40, 1) }); break;
        case 'ARC': ents.push({ type: 'arc', L, c: P2(10, 20), r: +val(o, 40, 1), a0: normA(+val(o, 50, 0) * DEG), a1: normA(+val(o, 51, 0) * DEG) }); break;
        case 'LWPOLYLINE': {
          const xs = vals(o, 10), ys = vals(o, 20), closed = (+val(o, 70, 0) & 1) === 1; const bul = []; let vi = -1;
          o.g.forEach(([cc, vv]) => { if (cc === 10) vi++; if (cc === 42) bul[vi] = +vv; });
          const pts = xs.map((x, k) => ({ x, y: ys[k] }));
          if (bul.some(b => b && Math.abs(b) > 1e-9)) DXF.bulgeExplode(pts, bul, closed, L, ents); else ents.push({ type: 'pline', L, pts, closed });
          break;
        }
        case 'POLYLINE': poly = { type: 'pline', L, pts: [], closed: (+val(o, 70, 0) & 1) === 1 }; break;
        case 'VERTEX': if (poly) poly.pts.push(P2(10, 20)); break;
        case 'SEQEND': if (poly) { ents.push(poly); poly = null; } break;
        default: skipped[o._t] = (skipped[o._t] || 0) + 1;
      }
    }
    edit2D('Nhập DXF', () => {
      for (const [nm, l] of Object.entries(layers)) if (!P.layers.find(x => x.name === nm)) P.layers.push({ id: uid('L'), name: nm, color: l.col, lw: 1, lt: l.lt, vis: true, lock: false });
      ents.forEach(e => { const lid = P.layers.find(x => x.name === e.L).id; delete e.L; P.ents.push({ id: uid(), layer: lid, ...e }); });
    });
    const sk = Object.entries(skipped).map(([k, v]) => `${k}×${v}`).join(', ');
    toast(`Đã nhập ${ents.length} đối tượng` + (sk ? ` · bỏ qua: ${sk}` : ''), 'ok', 4200);
    CAD.fit();
  },
  bulgeExplode(pts, bul, closed, L, ents) {
    const n = pts.length;
    for (let k = 0; k < n - (closed ? 0 : 1); k++) {
      const a = pts[k], b = pts[(k + 1) % n], bg = bul[k] || 0;
      if (Math.abs(bg) < 1e-9) { ents.push({ type: 'line', L, p1: a, p2: b }); continue; }
      const th = 4 * Math.atan(bg), chord = V.dist(a, b), r = chord / (2 * Math.sin(Math.abs(th) / 2));
      const mid = V.lerp(a, b, .5), h = r * Math.cos(th / 2), nrm = V.perp(V.norm(V.sub(b, a)));
      const c = V.add(mid, V.mul(nrm, h * Math.sign(bg)));
      let a0 = V.ang(c, a), a1 = V.ang(c, b); if (bg < 0) [a0, a1] = [a1, a0];
      ents.push({ type: 'arc', L, c, r: Math.abs(r), a0: normA(a0), a1: normA(a1) });
    }
  }
};
