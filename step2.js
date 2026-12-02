// EasyCAM — STEP import with real curved surfaces: planes, cylinders, cones, spheres, tori (fillets), B-spline / NURBS
// surfaces and curves (incl. rational complex entities), surfaces of revolution / linear extrusion. Each face is trimmed by
// its own edge loops in (u,v) space, triangulated (ear clipping with holes) and refined so curved faces stay smooth.
'use strict';
const STEP2 = {
  // ---------- B-spline ----------
  knots(mults, ks) { const K = []; mults.forEach((m, i) => { for (let k = 0; k < m; k++) K.push(ks[i]); }); return K; },
  span(n, p, u, K) { if (u >= K[n + 1]) return n; if (u <= K[p]) return p; let lo = p, hi = n + 1, mid = (lo + hi) >> 1; while (u < K[mid] || u >= K[mid + 1]) { if (u < K[mid]) hi = mid; else lo = mid; mid = (lo + hi) >> 1; } return mid; },
  basis(i, u, p, K) { const N = [1], L = [], R = []; for (let j = 1; j <= p; j++) { L[j] = u - K[i + 1 - j]; R[j] = K[i + j] - u; let s = 0; for (let r = 0; r < j; r++) { const d = R[r + 1] + L[j - r], t = d ? N[r] / d : 0; N[r] = s + R[r + 1] * t; s = L[j - r] * t; } N[j] = s; } return N; },
  curvePt(C, u) { const n = C.P.length - 1, p = C.deg, i = this.span(n, p, u, C.K), N = this.basis(i, u, p, C.K); let x = 0, y = 0, z = 0, w = 0; for (let k = 0; k <= p; k++) { const q = C.P[i - p + k], ww = (C.W ? C.W[i - p + k] : 1) * N[k]; x += q[0] * ww; y += q[1] * ww; z += q[2] * ww; w += ww; } return [x / w, y / w, z / w]; },
  surfPt(S, u, v) { const nu = S.P.length - 1, nv = S.P[0].length - 1, iu = this.span(nu, S.du, u, S.KU), iv = this.span(nv, S.dv, v, S.KV), Nu = this.basis(iu, u, S.du, S.KU), Nv = this.basis(iv, v, S.dv, S.KV); let x = 0, y = 0, z = 0, w = 0;
    for (let a = 0; a <= S.du; a++) for (let b = 0; b <= S.dv; b++) { const q = S.P[iu - S.du + a][iv - S.dv + b], ww = (S.W ? S.W[iu - S.du + a][iv - S.dv + b] : 1) * Nu[a] * Nv[b]; x += q[0] * ww; y += q[1] * ww; z += q[2] * ww; w += ww; } return [x / w, y / w, z / w]; },
  // complex (multi-part) entities: (B_SPLINE_SURFACE(...) B_SPLINE_SURFACE_WITH_KNOTS(...) RATIONAL_B_SPLINE_SURFACE(...) ...)
  complex(e) { if (e.parts) return e.parts; const raw = e.raw || '', parts = {}, re = /([A-Z_]+)\s*\(/g; let m; while ((m = re.exec(raw))) { let d = 0, j = m.index + m[0].length - 1; for (; j < raw.length; j++) { if (raw[j] === '(') d++; else if (raw[j] === ')') { d--; if (!d) break; } } try { parts[m[1]] = STEP.args(raw.slice(m.index + m[0].length - 1, j + 1)); } catch (er) { } re.lastIndex = j + 1; } return e.parts = parts; },
  // ---------- triangulation (ear clipping, holes bridged to the outer loop) ----------
  area(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return a / 2; },
  earcut(outer, holes) {
    if (typeof THREE !== 'undefined' && THREE.ShapeUtils && !this.noThree) { const V2 = q => new THREE.Vector2(q[0], q[1]); return THREE.ShapeUtils.triangulateShape(outer.map(V2), holes.map(h => h.map(V2))); }
    let P = outer.map((q, i) => ({ x: q[0], y: q[1], i })), off = outer.length; if (this.area(outer) < 0) P.reverse(); // outer CCW (positive with this formula)
    const hs = holes.map(h => { const o = off; off += h.length; let H = h.map((q, i) => ({ x: q[0], y: q[1], i: o + i })); if (this.area(h) > 0) H.reverse(); return H; }).sort((a, b) => Math.max(...b.map(q => q.x)) - Math.max(...a.map(q => q.x)));
    const segX = (a, b, p) => { if ((a.y > p.y) === (b.y > p.y)) return null; const x = a.x + (p.y - a.y) * (b.x - a.x) / (b.y - a.y); return x >= p.x - 1e-12 ? x : null; };
    hs.forEach(H => { let mi = 0; H.forEach((q, i) => { if (q.x > H[mi].x) mi = i; }); const m = H[mi]; let best = -1, bx = Infinity;
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = segX(a, b, m); if (x != null && x < bx) { bx = x; best = a.x > b.x ? i : (i + 1) % P.length; } }
      if (best < 0) { let d = Infinity; P.forEach((q, i) => { const dd = Math.hypot(q.x - m.x, q.y - m.y); if (dd < d) { d = dd; best = i; } }); }
      const ring = H.slice(mi).concat(H.slice(0, mi)); P = P.slice(0, best + 1).concat(ring, [ring[0], P[best]], P.slice(best + 1)); });
    const tris = [], V = P.slice(), cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), inT = (p, a, b, c) => cross(a, b, p) >= -1e-12 && cross(b, c, p) >= -1e-12 && cross(c, a, p) >= -1e-12;
    let guard = 0; while (V.length > 3 && guard++ < 1e5) { let cut = false;
      for (let i = 0; i < V.length; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (cross(a, b, c) <= 1e-14) continue; let ok = true;
        for (const q of V) { if (q === a || q === b || q === c || (q.x === a.x && q.y === a.y) || (q.x === b.x && q.y === b.y) || (q.x === c.x && q.y === c.y)) continue; if (inT(q, a, b, c)) { ok = false; break; } }
        if (ok) { tris.push([a.i, b.i, c.i]); V.splice(i, 1); cut = true; break; } }
      if (!cut) { const a = V[V.length - 1], b = V[0], c = V[1]; tris.push([a.i, b.i, c.i]); V.splice(0, 1); } }
    if (V.length === 3) tris.push([V[0].i, V[1].i, V[2].i]); return tris;
  },
  // ---------- surfaces: forward map F(u,v), inverse G(p) → [u,v], periodic flags ----------
  surface(surf, g, pt, ax, unit) {
    const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ad = (a, b, s = 1) => a.map((v, k) => v + b[k] * s);
    const t = surf.t;
    if (t === 'CYLINDRICAL_SURFACE' || t === 'CONICAL_SURFACE') { const A = ax(surf.a[1]), R0 = surf.a[2] * unit, sa = t === 'CONICAL_SURFACE' ? surf.a[3] * (Math.abs(surf.a[3]) > 6.3 ? DEG : 1) : 0, tn = Math.tan(sa);
      return { pu: true, F: (u, v) => { const r = R0 + v * tn; return ad(ad(ad(A.o, A.z, v), A.x, r * Math.cos(u)), A.y, r * Math.sin(u)); }, G: p => { const d = sub(p, A.o); return [Math.atan2(dot(d, A.y), dot(d, A.x)), dot(d, A.z)]; }, apex: tn ? -R0 / tn : null, step: [TAU / 64, Infinity] }; }
    if (t === 'SPHERICAL_SURFACE') { const A = ax(surf.a[1]), R = surf.a[2] * unit;
      return { pu: true, F: (u, v) => ad(A.o, ad(ad(A.x.map(x => x * Math.cos(v) * Math.cos(u)), A.y, Math.cos(v) * Math.sin(u)), A.z, Math.sin(v)).map(x => x), R), G: p => { const d = sub(p, A.o), x = dot(d, A.x), y = dot(d, A.y), z = dot(d, A.z); return [Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y))]; }, poles: [-Math.PI / 2, Math.PI / 2], step: [TAU / 48, TAU / 48] }; }
    if (t === 'TOROIDAL_SURFACE') { const A = ax(surf.a[1]), Rm = surf.a[2] * unit, rm = surf.a[3] * unit;
      return { pu: true, pv: true, F: (u, v) => { const r = Rm + rm * Math.cos(v); return ad(ad(ad(A.o, A.x, r * Math.cos(u)), A.y, r * Math.sin(u)), A.z, rm * Math.sin(v)); }, G: p => { const d = sub(p, A.o), x = dot(d, A.x), y = dot(d, A.y), z = dot(d, A.z); return [Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y) - Rm)]; }, step: [TAU / 48, TAU / 24] }; }
    if (t === 'SURFACE_OF_LINEAR_EXTRUSION') { const C = this.curveFn(g(surf.a[1]), g, pt, ax, unit), vv = g(surf.a[2]), D = g(vv.a[1]).a[1], L = Math.hypot(...D) || 1, dir = D.map(x => x / L);
      if (!C) return null; return { F: (u, v) => ad(C.f(u), dir, v), G: p => { const u = C.inv(p); return [u, dot(sub(p, C.f(u)), dir)]; }, step: [C.step, Infinity] }; }
    if (t === 'SURFACE_OF_REVOLUTION') { const C = this.curveFn(g(surf.a[1]), g, pt, ax, unit), A1 = g(surf.a[2]), o = pt(A1.a[1]), z0 = g(A1.a[2]).a[1], zl = Math.hypot(...z0), z = z0.map(x => x / zl); if (!C) return null;
      const rot = (p, a) => { const d = sub(p, o), c = Math.cos(a), s = Math.sin(a), k = z, cr = [k[1] * d[2] - k[2] * d[1], k[2] * d[0] - k[0] * d[2], k[0] * d[1] - k[1] * d[0]], kd = dot(k, d); return ad(o, d.map((x, i) => x * c + cr[i] * s + k[i] * kd * (1 - c))); };
      const x0 = (() => { const p = sub(C.f(C.t0), o), pz = dot(p, z), r = p.map((x, i) => x - z[i] * pz), l = Math.hypot(...r); return l > 1e-9 ? r.map(x => x / l) : (Math.abs(z[2]) < .9 ? [0, 0, 1] : [1, 0, 0]); })(), y0 = [z[1] * x0[2] - z[2] * x0[1], z[2] * x0[0] - z[0] * x0[2], z[0] * x0[1] - z[1] * x0[0]];
      return { pu: true, F: (u, v) => rot(C.f(v), u), G: p => { const d = sub(p, o), a = Math.atan2(dot(d, y0), dot(d, x0)); return [a, C.inv(rot(p, -a))]; }, step: [TAU / 48, C.step] }; }
    const bs = this.bsSurf(surf, pt, unit); if (bs) { const S = bs, u0 = S.KU[S.du], u1 = S.KU[S.KU.length - S.du - 1], v0 = S.KV[S.dv], v1 = S.KV[S.KV.length - S.dv - 1], N = 24, grid = [];
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = u0 + (u1 - u0) * i / N, v = v0 + (v1 - v0) * j / N; grid.push([u, v, this.surfPt(S, u, v)]); }
      const F = (u, v) => this.surfPt(S, clamp(u, u0, u1), clamp(v, v0, v1)), hu = (u1 - u0) * 1e-4, hv = (v1 - v0) * 1e-4;
      const G = p => { let b = grid[0], bd = Infinity; for (const q of grid) { const d = (q[2][0] - p[0]) ** 2 + (q[2][1] - p[1]) ** 2 + (q[2][2] - p[2]) ** 2; if (d < bd) { bd = d; b = q; } } let [u, v] = b;
        for (let it = 0; it < 8; it++) { const P0 = F(u, v), Pu = sub(F(u + hu, v), P0).map(x => x / hu), Pv = sub(F(u, v + hv), P0).map(x => x / hv), r = sub(p, P0), a = dot(Pu, Pu), bb = dot(Pu, Pv), c = dot(Pv, Pv), d1 = dot(Pu, r), d2 = dot(Pv, r), det = a * c - bb * bb; if (Math.abs(det) < 1e-14) break; const du = (c * d1 - bb * d2) / det, dv = (a * d2 - bb * d1) / det; u = clamp(u + du, u0, u1); v = clamp(v + dv, v0, v1); if (Math.abs(du) < 1e-9 && Math.abs(dv) < 1e-9) break; } return [u, v]; };
      return { F, G, step: [S.du > 1 ? (u1 - u0) / Math.min(24, 4 * S.P.length) : Infinity, S.dv > 1 ? (v1 - v0) / Math.min(24, 4 * S.P[0].length) : Infinity] }; }
    return null;
  },
  bsSurf(surf, pt, unit) {
    let a = null, W = null; if (surf.t === 'B_SPLINE_SURFACE_WITH_KNOTS') a = { du: surf.a[1], dv: surf.a[2], P: surf.a[3], um: surf.a[8], vm: surf.a[9], uk: surf.a[10], vk: surf.a[11] };
    else if (surf.t === 'COMPLEX') { const c = this.complex(surf), B = c.B_SPLINE_SURFACE, K = c.B_SPLINE_SURFACE_WITH_KNOTS; if (!B || !K) return null; a = { du: B[0], dv: B[1], P: B[2], um: K[0], vm: K[1], uk: K[2], vk: K[3] }; W = c.RATIONAL_B_SPLINE_SURFACE?.[0] || null; }
    else return null;
    return { du: a.du, dv: a.dv, P: a.P.map(r => r.map(q => pt(q))), W, KU: this.knots(a.um, a.uk), KV: this.knots(a.vm, a.vk) };
  },
  // 3D curve as a function of its parameter (for extrusion / revolution generatrix and B-spline edges)
  curveFn(cur, g, pt, ax, unit) {
    const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ad = (a, b, s = 1) => a.map((v, k) => v + b[k] * s);
    if (!cur) return null;
    if (cur.t === 'LINE') { const o = pt(cur.a[1]), V = g(cur.a[2]), d = g(V.a[1]).a[1], L = Math.hypot(...d) || 1, D = d.map(x => x / L); return { f: u => ad(o, D, u), inv: p => dot(sub(p, o), D), t0: 0, step: Infinity }; }
    if (cur.t === 'CIRCLE' || cur.t === 'ELLIPSE') { const A = ax(cur.a[1]), R = cur.a[2] * unit, R2 = cur.t === 'ELLIPSE' ? cur.a[3] * unit : R; return { f: u => ad(ad(A.o, A.x, R * Math.cos(u)), A.y, R2 * Math.sin(u)), inv: p => { const d = sub(p, A.o); return Math.atan2(dot(d, A.y) / R2, dot(d, A.x) / R); }, t0: 0, step: TAU / 64, periodic: true }; }
    let B = null; if (cur.t === 'B_SPLINE_CURVE_WITH_KNOTS') B = { deg: cur.a[1], P: cur.a[2].map(pt), K: this.knots(cur.a[6], cur.a[7]) };
    else if (cur.t === 'COMPLEX') { const c = this.complex(cur), b = c.B_SPLINE_CURVE, k = c.B_SPLINE_CURVE_WITH_KNOTS; if (b && k) B = { deg: b[0], P: b[1].map(pt), K: this.knots(k[0], k[1]), W: c.RATIONAL_B_SPLINE_CURVE?.[0] || null }; }
    if (B) { const t0 = B.K[B.deg], t1 = B.K[B.K.length - B.deg - 1], N = Math.max(32, B.P.length * 8), S = []; for (let i = 0; i <= N; i++) { const u = t0 + (t1 - t0) * i / N; S.push([u, this.curvePt(B, u)]); }
      return { f: u => this.curvePt(B, clamp(u, t0, t1)), inv: p => { let b = S[0], bd = Infinity; for (const q of S) { const d = (q[1][0] - p[0]) ** 2 + (q[1][1] - p[1]) ** 2 + (q[1][2] - p[2]) ** 2; if (d < bd) { bd = d; b = q; } } return b[0]; }, t0, t1, step: (t1 - t0) / N, S }; }
    if (cur.t === 'TRIMMED_CURVE' || cur.t === 'SURFACE_CURVE' || cur.t === 'SEAM_CURVE' || cur.t === 'PCURVE') return this.curveFn(g(cur.a[1]), g, pt, ax, unit);
    return null;
  },
  // ---------- one trimmed face ----------
  face(S, loops, same) {
    const per = S.pu, unwrap = arr => { for (let i = 1; i < arr.length; i++) { while (arr[i][0] - arr[i - 1][0] > Math.PI) arr[i][0] -= TAU; while (arr[i][0] - arr[i - 1][0] < -Math.PI) arr[i][0] += TAU; if (S.pv) { while (arr[i][1] - arr[i - 1][1] > Math.PI) arr[i][1] -= TAU; while (arr[i][1] - arr[i - 1][1] < -Math.PI) arr[i][1] += TAU; } } return arr; };
    let L = loops.map(l => { const uv = l.pts.map(p => S.G(p)); if (per || S.pv) unwrap(uv); return { uv, p3: l.pts }; }).filter(l => l.uv.length > 1);
    // apex / pole points have an undefined u: take it from the neighbours
    L.forEach(l => l.uv.forEach((q, i) => { const P3 = l.p3[i]; if (S.apex != null && Math.abs(q[1] - S.apex) < 1e-6) { const a = l.uv[(i + l.uv.length - 1) % l.uv.length], b = l.uv[(i + 1) % l.uv.length]; q[0] = (a[0] + b[0]) / 2; } }));
    const rings = per ? L.filter(l => { const d = l.uv[l.uv.length - 1][0] - l.uv[0][0]; return Math.abs(Math.abs(d) - TAU) < .35 || (Math.abs(d) > TAU * .8); }) : [];
    let outer, holes;
    if (rings.length >= 1) {
      const asc = l => { let u = l.uv.slice(); if (u[u.length - 1][0] < u[0][0]) u.reverse(); return u; }, A = asc(rings[0]), t0 = A[0][0], norm = l => l.map(q => { let u = q[0]; while (u < t0 - 1e-9) u += TAU; while (u > t0 + TAU + 1e-9) u -= TAU; return [u, q[1]]; });
      const top = A.concat([[t0 + TAU, A[0][1]]]);
      if (rings.length >= 2) { let B = norm(asc(rings[1])); B.sort((a, b) => a[0] - b[0]); const bl = B[0][1], br = B[B.length - 1][1]; outer = top.concat([[t0 + TAU, br], ...B.slice().reverse(), [t0, bl]]); this._band = [top, [[t0, bl], ...B, [t0 + TAU, br]]]; }
      else { const d = rings[0].uv[rings[0].uv.length - 1][0] - rings[0].uv[0][0], up = (d > 0) === same, vp = S.poles ? (up ? S.poles[1] : S.poles[0]) : S.apex != null ? S.apex : null; if (vp == null) return null; outer = top.concat([[t0 + TAU, vp], [t0, vp]]); this._band = [top, top.map(q => [q[0], vp])]; }
      holes = L.filter(l => !rings.includes(l)).map(l => norm(l.uv));
    } else { const ar = L.map(l => Math.abs(this.area(l.uv))); const oi = ar.indexOf(Math.max(...ar)); outer = L[oi].uv; holes = L.filter((_, i) => i !== oi).map(l => l.uv);
      if (per) { const o0 = outer[0][0]; holes = holes.map(h => { const c = h.reduce((a, q) => a + q[0], 0) / h.length; let s = 0; while (c + s < o0 - Math.PI) s += TAU; while (c + s > o0 + Math.PI) s -= TAU; return h.map(q => [q[0] + s, q[1]]); }); } }
    const clean = r => r.filter((q, i) => { const p = r[(i + r.length - 1) % r.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-9; });
    outer = clean(outer); holes = holes.map(clean).filter(h => h.length > 2); if (outer.length < 3) return null;
    let all = outer.concat(...holes), T;
    if (this._band && !holes.length) { const [A, B] = this._band, n1 = A.length; all = A.concat(B); T = []; let i = 0, j = 0; // zipper between the two rings (both ascending in u)
      while (i < n1 - 1 || j < B.length - 1) { if (j >= B.length - 1 || (i < n1 - 1 && A[i + 1][0] <= B[j + 1][0])) { T.push([i, i + 1, n1 + j]); i++; } else { T.push([i, n1 + j + 1, n1 + j]); j++; } } }
    else T = this.earcut(outer, holes); this._band = null;
    // refine by chordal deviation: bisect the worst edge until every edge stays within tol of the true surface
    const tol = this.tol || .03, out = [], mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], dev = (p, q) => { const A = S.F(...p), B = S.F(...q), M = S.F(...mid(p, q)); return Math.hypot(M[0] - (A[0] + B[0]) / 2, M[1] - (A[1] + B[1]) / 2, M[2] - (A[2] + B[2]) / 2); };
    let budget = 60000; const ref = (a, b, c, d) => { const e = [dev(a, b), dev(b, c), dev(c, a)], m = Math.max(...e); if (m <= tol || d > 16 || budget <= 0) { out.push([a, b, c]); budget--; return; } const k = e.indexOf(m);
      if (k === 0) { const x = mid(a, b); ref(a, x, c, d + 1); ref(x, b, c, d + 1); } else if (k === 1) { const x = mid(b, c); ref(a, b, x, d + 1); ref(a, x, c, d + 1); } else { const x = mid(c, a); ref(a, b, x, d + 1); ref(x, b, c, d + 1); } };
    T.forEach(([i, j, k]) => ref(all[i], all[j], all[k], 0));
    // orientation from the surface normal (∂u × ∂v) and the face sense
    const tris = []; out.forEach(([a, b, c]) => { const A = S.F(...a), B = S.F(...b), C = S.F(...c), n = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
      const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3], h = 1e-5, P0 = S.F(...m), Pu = S.F(m[0] + h, m[1]).map((x, k) => x - P0[k]), Pv = S.F(m[0], m[1] + h).map((x, k) => x - P0[k]), sn = [Pu[1] * Pv[2] - Pu[2] * Pv[1], Pu[2] * Pv[0] - Pu[0] * Pv[2], Pu[0] * Pv[1] - Pu[1] * Pv[0]];
      const dd = n[0] * sn[0] + n[1] * sn[1] + n[2] * sn[2], flip = (dd < 0) === same; if (flip) tris.push(...A, ...C, ...B); else tris.push(...A, ...B, ...C); });
    return tris;
  }
};
{
  // new importer: same entry point, all surface kinds go through STEP2.face; planes keep the fast exact path
  const imp0 = STEP.import.bind(STEP);
  STEP.import = function (text, name = 'step') {
    if (!/ISO-10303-21/.test(text)) return toast(LANG === 'en' ? 'Not a STEP file' : 'Không phải file STEP', 'err');
    try {
      const E = this.parse(text), g = id => E.get(id?.r ?? id), unit = /CONVERSION_BASED_UNIT\s*\(\s*'INCH'/i.test(text) ? 25.4 : /SI_UNIT\s*\(\s*\$\s*,\s*\.METRE\./.test(text) && !/\.MILLI\./.test(text) ? 1000 : 1;
      const pt = r => { const e = g(r); return e.a[1].map(v => v * unit); }, dir = r => { const v = g(r).a[1], l = Math.hypot(...v) || 1; return v.map(x => x / l); };
      const ax = r => { const e = g(r), o = pt(e.a[1]), z = e.a[2] ? dir(e.a[2]) : [0, 0, 1]; let x = e.a[3] ? dir(e.a[3]) : (Math.abs(z[2]) < .9 ? [0, 0, 1] : [1, 0, 0]); const d = x[0] * z[0] + x[1] * z[1] + x[2] * z[2]; x = x.map((v, k) => v - d * z[k]); const l = Math.hypot(...x); x = x.map(v => v / l); return { o, z, x, y: [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]] }; };
      const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const edgePts = oe => { const O = g(oe), ec = g(O.a[3]), fwd = O.a[4] !== 'F', v1 = pt(g(ec.a[1]).a[1]), v2 = pt(g(ec.a[2]).a[1]), same = ec.a[4] !== 'F', C = STEP2.curveFn(g(ec.a[3]), g, pt, ax, unit); let pts;
        if (C && C.periodic) { let a0 = C.inv(same ? v1 : v2), a1 = C.inv(same ? v2 : v1), sw = a1 - a0; while (sw <= 1e-9) sw += TAU; if (Math.hypot(...sub(v1, v2)) < 1e-6) sw = TAU; const n = Math.max(4, Math.ceil(sw / C.step)); pts = []; for (let k = 0; k <= n; k++) pts.push(C.f(a0 + sw * k / n)); if (!same) pts.reverse(); }
        else if (C && C.S) { let a = C.inv(v1), b = C.inv(v2); const n = Math.max(2, Math.ceil(Math.abs(b - a) / C.step)); pts = []; for (let k = 0; k <= n; k++) pts.push(C.f(a + (b - a) * k / n)); pts[0] = v1; pts[pts.length - 1] = v2; }
        else pts = [v1, v2];
        if (!fwd) pts.reverse(); return pts; };
      const tris = []; let ok = 0; const skip = {};
      for (const [, e] of E) {
        if (e.t === 'FACE') { try { e.a[1].forEach(b => { const L = g(g(b).a[1]); if (L?.t !== 'POLY_LOOP') return; const q = L.a[1].map(pt); for (let k = 1; k + 1 < q.length; k++) tris.push(...q[0], ...q[k], ...q[k + 1]); }); ok++; } catch (er) { skip.err = (skip.err || 0) + 1; } continue; }
        if (e.t !== 'ADVANCED_FACE' && e.t !== 'FACE_SURFACE') continue;
        try {
          const surf = g(e.a[2]), same = e.a[3] !== 'F';
          const loops = e.a[1].map(b => { const B = g(b), L = g(B.a[1]); if (L.t !== 'EDGE_LOOP') return null; let pts = []; L.a[1].forEach(oe => { const q = edgePts(oe); pts = pts.concat(pts.length ? q.slice(1) : q); }); if (pts.length > 1 && Math.hypot(...sub(pts[0], pts[pts.length - 1])) < 1e-6) pts.pop(); return { pts: B.a[2] === 'F' ? pts.slice().reverse() : pts, outer: B.t === 'FACE_OUTER_BOUND' }; }).filter(Boolean);
          if (!loops.length) continue; let S;
          if (surf.t === 'PLANE') { const A = ax(surf.a[1]); S = { F: (u, v) => A.o.map((o, k) => o + A.x[k] * u + A.y[k] * v), G: p => { const d = sub(p, A.o); return [dot(d, A.x), dot(d, A.y)]; }, step: [Infinity, Infinity] }; }
          else S = STEP2.surface(surf, g, pt, ax, unit);
          const t = S && STEP2.face(S, loops, same); if (t && t.length) { for (let i = 0; i < t.length; i++) tris.push(t[i]); ok++; } else skip[surf.t] = (skip[surf.t] || 0) + 1;
        } catch (er) { skip.err = (skip.err || 0) + 1; this.lastErr = er; console.warn(er); }
      }
      if (!tris.length) return imp0(text, name);
      const pos = tris.map(v => Math.round(v * 1e4) / 1e4);
      editSec(LANG === 'en' ? 'Import STEP' : 'Nhập STEP', ['feats'], () => P.feats.push({ id: uid('f'), type: 'mesh', name: name.replace(/\.\w+$/, ''), pos, on: true }));
      const sk = Object.entries(skip).map(([k, v]) => `${k}×${v}`).join(', ');
      toast(`STEP: ${ok} ${LANG === 'en' ? 'faces' : 'mặt'} (${pos.length / 9} ${LANG === 'en' ? 'triangles' : 'tam giác'})${unit !== 1 ? ` · ×${unit}` : ''}${sk ? ` · ${LANG === 'en' ? 'skipped' : 'bỏ qua'}: ${sk}` : ''}`, sk ? 'info' : 'ok', 5000); M3.fit?.();
    } catch (er) { console.error(er); return imp0(text, name); }
  };
}
