// Compact BSP-tree CSG (after Evan Wallace's csg.js), works on flat triangle position arrays.
'use strict';
const CSG = (() => {
  const EPS = 1e-5;
  const v = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], unit: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, neg: a => [-a[0], -a[1], -a[2]] };
  class Plane {
    constructor(n, w) { this.n = n; this.w = w; }
    static from(a, b, c) { const n = v.unit(v.cross(v.sub(b, a), v.sub(c, a))); return new Plane(n, v.dot(n, a)); }
    flip() { this.n = v.neg(this.n); this.w = -this.w; }
    clone() { return new Plane(this.n.slice(), this.w); }
    split(poly, cf, cb, f, b) {
      const COP = 0, FR = 1, BK = 2, SP = 3; let pt = 0; const types = [];
      for (const p of poly.vs) { const t = v.dot(this.n, p) - this.w; const ty = t < -EPS ? BK : t > EPS ? FR : COP; pt |= ty; types.push(ty); }
      if (pt === COP) (v.dot(this.n, poly.pl.n) > 0 ? cf : cb).push(poly);
      else if (pt === FR) f.push(poly);
      else if (pt === BK) b.push(poly);
      else {
        const fs = [], bs = [];
        for (let i = 0; i < poly.vs.length; i++) {
          const j = (i + 1) % poly.vs.length, ti = types[i], tj = types[j], vi = poly.vs[i], vj = poly.vs[j];
          if (ti !== BK) fs.push(vi); if (ti !== FR) bs.push(vi);
          if ((ti | tj) === SP) { const t = (this.w - v.dot(this.n, vi)) / v.dot(this.n, v.sub(vj, vi)); const m = v.lerp(vi, vj, t); fs.push(m); bs.push(m.slice()); }
        }
        if (fs.length >= 3) f.push(new Poly(fs, poly.pl));
        if (bs.length >= 3) b.push(new Poly(bs, poly.pl));
      }
    }
  }
  class Poly {
    constructor(vs, pl) { this.vs = vs; this.pl = pl || Plane.from(vs[0], vs[1], vs[2]); }
    clone() { return new Poly(this.vs.map(p => p.slice()), this.pl.clone()); }
    flip() { this.vs.reverse(); this.pl.flip(); }
  }
  class Node {
    constructor(polys) { this.pl = null; this.f = null; this.b = null; this.ps = []; if (polys) this.build(polys); }
    invert() { this.ps.forEach(p => p.flip()); this.pl && this.pl.flip(); this.f && this.f.invert(); this.b && this.b.invert(); const t = this.f; this.f = this.b; this.b = t; }
    clip(polys) {
      if (!this.pl) return polys.slice();
      let f = [], b = []; for (const p of polys) this.pl.split(p, f, b, f, b);
      if (this.f) f = this.f.clip(f); b = this.b ? this.b.clip(b) : [];
      return f.concat(b);
    }
    clipTo(n) { this.ps = n.clip(this.ps); this.f && this.f.clipTo(n); this.b && this.b.clipTo(n); }
    all() { let o = this.ps.slice(); if (this.f) o = o.concat(this.f.all()); if (this.b) o = o.concat(this.b.all()); return o; }
    build(polys) {
      if (!polys.length) return;
      // iterative to avoid deep recursion on large meshes
      const stack = [[this, polys]];
      while (stack.length) {
        const [node, ps] = stack.pop(); if (!ps.length) continue;
        if (!node.pl) node.pl = ps[0].pl.clone();
        const f = [], b = []; for (const p of ps) node.pl.split(p, node.ps, node.ps, f, b);
        if (f.length) { node.f ||= new Node(); stack.push([node.f, f]); }
        if (b.length) { node.b ||= new Node(); stack.push([node.b, b]); }
      }
    }
  }
  const fromTris = arr => { const o = []; for (let i = 0; i + 8 < arr.length; i += 9) { const a = [arr[i], arr[i + 1], arr[i + 2]], b = [arr[i + 3], arr[i + 4], arr[i + 5]], c = [arr[i + 6], arr[i + 7], arr[i + 8]]; const n = v.cross(v.sub(b, a), v.sub(c, a)); if (Math.hypot(...n) < 1e-12) continue; o.push(new Poly([a, b, c])); } return o; };
  const toTris = polys => { const o = []; for (const p of polys) for (let i = 1; i + 1 < p.vs.length; i++) o.push(...p.vs[0], ...p.vs[i], ...p.vs[i + 1]); return new Float32Array(o); };
  function op(A, B, kind) {
    const a = new Node(fromTris(A)), b = new Node(fromTris(B));
    if (kind === 'sub') { a.invert(); a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.all()); a.invert(); }
    else if (kind === 'union') { a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.all()); }
    else { a.invert(); b.clipTo(a); b.invert(); a.clipTo(b); b.clipTo(a); a.build(b.all()); a.invert(); }
    return toTris(a.all());
  }
  return { subtract: (A, B) => op(A, B, 'sub'), union: (A, B) => op(A, B, 'union'), intersect: (A, B) => op(A, B, 'int') };
})();
if (typeof module !== 'undefined') module.exports = CSG;
