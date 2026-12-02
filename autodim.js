// EasyCAM — automatic dimensioning (baseline from the lower-left datum): overall size, hole positions and sizes
// (grouped "4× Ø6.8"), corner radii, and the size of inner pockets. Dimensions stay linked to the geometry.
'use strict';
const AUTODIM = {
  skipLayer(e) { const L = Doc.layer(e.layer); return !L.vis || /tâm|center|kích thước|dim|khuất|hidden|phụ|ghi chú|text/i.test(L.name); },
  refs(e) { // candidate point refs of an entity
    if (e.type === 'line') return [{ id: e.id, k: 'p1', p: e.p1 }, { id: e.id, k: 'p2', p: e.p2 }];
    if (e.type === 'pline') return (e.pts || []).map((p, i) => ({ id: e.id, k: 'v' + i, p }));
    if (e.type === 'arc') return [{ id: e.id, k: 'a0', p: V.polar(e.c, e.r, e.a0) }, { id: e.id, k: 'a1', p: V.polar(e.c, e.r, e.a1) }];
    if (e.type === 'point') return [{ id: e.id, k: 'p', p: e.p }];
    return [];
  },
  run() {
    const G = P.ents.filter(e => e.type !== 'dim' && !this.skipLayer(e)); if (!G.length) return toast(LANG === 'en' ? 'Nothing to dimension' : 'Chưa có hình để ghi kích thước', 'err');
    const R = G.flatMap(e => this.refs(e)), C = G.filter(e => e.type === 'circle'), A = G.filter(e => e.type === 'arc');
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; G.forEach(e => { const B = E.bbox(e); x0 = Math.min(x0, B.x0); y0 = Math.min(y0, B.y0); x1 = Math.max(x1, B.x1); y1 = Math.max(y1, B.y1); });
    const W = x1 - x0, H = y1 - y0, step = Math.max(W, H) * .075 || 5, tol = Math.max(W, H) * 1e-4 + 1e-6;
    const pick = f => R.reduce((b, r) => !b || f(r.p, b.p) ? r : b, null), ref = r => ({ id: r.id, k: r.k });
    const L = pick((p, q) => p.x < q.x - tol || (Math.abs(p.x - q.x) <= tol && p.y < q.y)), Rt = pick((p, q) => p.x > q.x + tol || (Math.abs(p.x - q.x) <= tol && p.y < q.y)), B = pick((p, q) => p.y < q.y - tol || (Math.abs(p.y - q.y) <= tol && p.x < q.x)), T = pick((p, q) => p.y > q.y + tol || (Math.abs(p.y - q.y) <= tol && p.x < q.x));
    if (!L && !C.length) return;
    const lay = (P.layers.find(l => /kích thước|dim/i.test(l.name)) || P.layers[0]).id, out = [], add = d => out.push({ id: uid(), type: 'dim', layer: lay, auto: true, ...d });
    const lx = L ? L.p : { x: x0, y: y0 }, by = B ? B.p : { x: x0, y: y0 };
    // hole positions — baseline from the left edge (below the part) and from the bottom edge (left of the part)
    const uniq = (vals, k) => { const o = []; vals.forEach(v => { if (!o.some(w => Math.abs(w[k] - v[k]) < tol * 10)) o.push(v); }); return o; };
    const holes = C.map(c => ({ c, x: c.c.x, y: c.c.y })), hx = uniq(holes, 'x').filter(h => Math.abs(h.x - lx.x) > tol * 10).sort((a, b) => a.x - b.x).slice(0, 8), hy = uniq(holes, 'y').filter(h => Math.abs(h.y - by.y) > tol * 10).sort((a, b) => a.y - b.y).slice(0, 8);
    if (L) hx.forEach((h, i) => add({ kind: 'lin', axis: 'x', refs: [ref(L), { id: h.c.id, k: 'c' }], off: (y0 - lx.y) - step * (i + 1) }));
    if (B) hy.forEach((h, i) => add({ kind: 'lin', axis: 'y', refs: [ref(B), { id: h.c.id, k: 'c' }], off: (by.x - x0) + step * (i + 1) }));
    // overall size: width below everything, height on the right
    if (L && Rt && W > tol) add({ kind: 'lin', axis: 'x', refs: [ref(L), ref(Rt)], off: (y0 - lx.y) - step * (hx.length + 1) });
    if (B && T && H > tol) add({ kind: 'lin', axis: 'y', refs: [ref(B), ref(T)], off: -((x1 - by.x) + step) });
    // hole sizes, grouped
    const groups = []; C.forEach(c => { const g = groups.find(g => Math.abs(g.r - c.r) < tol * 10); if (g) g.list.push(c); else groups.push({ r: c.r, list: [c] }); });
    groups.forEach(g => { const c = g.list.reduce((b, x) => (x.c.x + x.c.y > b.c.x + b.c.y ? x : b)); add({ kind: 'dia', refs: [{ id: c.id }], ang: Math.PI / 4, n: g.list.length }); });
    // corner / fillet radii, grouped
    const rg = []; A.forEach(a => { const g = rg.find(g => Math.abs(g.r - a.r) < tol * 10); if (g) g.list.push(a); else rg.push({ r: a.r, list: [a] }); });
    rg.slice(0, 4).forEach(g => { const a = g.list[0], mid = (a.a0 + (((a.a1 - a.a0) % TAU) + TAU) % TAU / 2); add({ kind: 'rad', refs: [{ id: a.id }], ang: mid, n: g.list.length }); });
    // inner closed polylines (pockets / slots): their width and height
    const outerId = L?.id; G.filter(e => e.type === 'pline' && e.closed && e.id !== outerId).slice(0, 4).forEach(e => { const rr = this.refs(e); const lf = rr.reduce((b, r) => r.p.x < b.p.x - tol ? r : b), rt = rr.reduce((b, r) => r.p.x > b.p.x + tol ? r : b), bt = rr.reduce((b, r) => r.p.y < b.p.y - tol ? r : b), tp = rr.reduce((b, r) => r.p.y > b.p.y + tol ? r : b), bb = E.bbox(e);
      if (rt.p.x - lf.p.x > tol) add({ kind: 'lin', axis: 'x', refs: [ref(lf), ref(rt)], off: (bb.y1 - lf.p.y) + step * .6 });
      if (tp.p.y - bt.p.y > tol) add({ kind: 'lin', axis: 'y', refs: [ref(bt), ref(tp)], off: -((bb.x1 - bt.p.x) + step * .6) }); });
    // inner closed profiles made of lines + arcs (pockets / slots): width and height from their extreme points
    try { const ch = chainsFrom(G.filter(e => e.type !== 'circle')); (ch.loops || []).filter(l => l.depth >= 1).slice(0, 4).forEach(l => { let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9; l.pts.forEach(p => { a0 = Math.min(a0, p.x); b0 = Math.min(b0, p.y); a1 = Math.max(a1, p.x); b1 = Math.max(b1, p.y); });
      const inn = R.filter(r => r.p.x >= a0 - tol * 10 && r.p.x <= a1 + tol * 10 && r.p.y >= b0 - tol * 10 && r.p.y <= b1 + tol * 10); if (inn.length < 2) return;
      const lf = inn.reduce((b, r) => r.p.x < b.p.x - tol ? r : b), rt = inn.reduce((b, r) => r.p.x > b.p.x + tol ? r : b), bt = inn.reduce((b, r) => r.p.y < b.p.y - tol ? r : b), tp = inn.reduce((b, r) => r.p.y > b.p.y + tol ? r : b);
      if (out.some(d => d.axis && d.refs.some(r => r.id === lf.id))) return;
      if (rt.p.x - lf.p.x > tol) add({ kind: 'lin', axis: 'x', refs: [ref(lf), ref(rt)], off: (b1 - lf.p.y) + step * .6 });
      if (tp.p.y - bt.p.y > tol) add({ kind: 'lin', axis: 'y', refs: [ref(bt), ref(tp)], off: -((a1 - bt.p.x) + step * .6) }); }); } catch (e) { console.warn(e); }
    edit2D(LANG === 'en' ? 'Auto dimension' : 'Kích thước tự động', () => { P.ents = P.ents.filter(e => !(e.type === 'dim' && e.auto)); P.ents.push(...out); });
    CFG.dims = true; CAD.fit?.(); CAD.draw(); toast(LANG === 'en' ? `Added ${out.length} dimensions` : `Đã ghi ${out.length} kích thước`, 'ok');
  },
  clear() { edit2D(LANG === 'en' ? 'Remove auto dimensions' : 'Xoá kích thước tự động', () => { P.ents = P.ents.filter(e => !(e.type === 'dim' && e.auto)); }); CAD.draw(); },
};
if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Tự động': 'Auto', 'Xoá tự động': 'Clear auto', 'Kích thước tự động': 'Auto dimension' });
