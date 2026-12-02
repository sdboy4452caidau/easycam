// EasyCAM — tiny isometric painter renderer (no WebGL): shaded boxes, cylinders, tubes, cut-away quarters
'use strict';
const ISO = {
  L: (() => { const v = [0.35, 0.6, 0.85], l = Math.hypot(...v); return v.map(x => x / l); })(),
  rgb(h) { if (h[0] !== '#') return [180, 180, 180]; if (h.length === 4) h = '#' + [...h.slice(1)].map(c => c + c).join(''); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); },
  shade(col, n, k = 1) { const [r, g, b] = this.rgb(col), d = Math.max(0, n[0] * this.L[0] + n[1] * this.L[1] + n[2] * this.L[2]), f = (0.52 + 0.5 * d) * k; return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`; },
  scene() { return { polys: [], marks: [] }; },
  p2(x, y, z) { return [(x - y) * 0.8660254, (x + y) * 0.5 - z]; },
  add(S, pts, col, o = {}) { // pts: [[x,y,z],...] (planar, CCW seen from outside)
    const a = pts[0], b = pts[1], c = pts[2]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l);
    if (o.n) n = o.n; if (!o.two && n[0] + n[1] + n[2] <= 0) return; if (o.two && n[0] + n[1] + n[2] < 0) n = n.map(q => -q);
    const cz = pts.reduce((s, p) => s + p[0] + p[1] + p[2], 0) / pts.length + (o.bias || 0);
    S.polys.push({ pts, col, n, d: cz, o });
  },
  quad(S, a, b, c, d, col, o) { // a→b→c→d, split into tiles so the painter sorts big faces correctly
    const lu = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), lv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), t = this.tile || 40;
    const nu = Math.min(10, Math.max(1, Math.ceil(lu / t))), nv = Math.min(10, Math.max(1, Math.ceil(lv / t)));
    const P = (u, v) => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * u + (d[k] - a[k]) * v);
    if (nu === 1 && nv === 1) return this.add(S, [a, b, c, d], col, o);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.add(S, [P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv)], col, { ...o, noEdge: true });
    if (nu > 1 || nv > 1) S.marks.unshift({ t: 'rim', pts: [] });
  },
  box(S, x0, y0, z0, x1, y1, z1, col, o = {}) {
    const P = (x, y, z) => [x, y, z], Q = (p, c) => this.quad(S, p[0], p[1], p[2], p[3], c, o);
    Q([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], col); // top
    Q([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], col); // +x
    Q([P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1)], col); // +y
    Q([P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1)], col); // -x
    Q([P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], col); // -y
    Q([P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0), P(x0, y0, z0)], col); // bottom
    // crisp outline of the visible silhouette edges
    S.marks.unshift({ t: 'edges', box: [x0, y0, z0, x1, y1, z1] });
  },
  // cylinder / tube along axis ('x'|'y'|'z') from point A, length len (+ along axis), radius r, inner radius ri
  cyl(S, ax, A, len, r, col, o = {}) {
    const seg = o.seg || 40, ri = o.ri || 0, cut = o.cut, rot = o.rot || 0, stripe = o.stripe || 0;
    const map = (along, c, s) => ax === 'x' ? [A[0] + along, A[1] + c, A[2] + s] : ax === 'y' ? [A[0] + s, A[1] + along, A[2] + c] : [A[0] + c, A[1] + s, A[2] + along];
    const inCut = t => { if (!cut) return false; const a = ((t % TAU) + TAU) % TAU; return cut[0] < cut[1] ? a > cut[0] && a < cut[1] : a > cut[0] || a < cut[1]; };
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg * TAU, t1 = (i + 1) / seg * TAU, tm = (t0 + t1) / 2; if (inCut(tm)) continue;
      const k = stripe ? (Math.floor(((tm + rot) / TAU * stripe) % 2) ? 0.9 : 1.04) : 1;
      const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1), nm = map(0, Math.cos(tm), Math.sin(tm)), nn = [nm[0] - A[0], nm[1] - A[1], nm[2] - A[2]];
      this.add(S, [map(0, r * c0, r * s0), map(0, r * c1, r * s1), map(len, r * c1, r * s1), map(len, r * c0, r * s0)], o.side || col, { n: nn, two: true, k, bias: o.bias, noEdge: true });
      if (ri) { this.add(S, [map(0, ri * c1, ri * s1), map(0, ri * c0, ri * s0), map(len, ri * c0, ri * s0), map(len, ri * c1, ri * s1)], o.inner || col, { n: nn.map(q => -q), two: true, k: 0.8, bias: o.bias }); }
      // end caps as ring segments
      [[0, -1], [len, 1]].forEach(([at, sg]) => {
        const nc = ax === 'x' ? [sg, 0, 0] : ax === 'y' ? [0, sg, 0] : [0, 0, sg];
        if (ri) this.add(S, [map(at, ri * c0, ri * s0), map(at, r * c0, r * s0), map(at, r * c1, r * s1), map(at, ri * c1, ri * s1)], o.cap || col, { n: nc, two: true, k: 1.05, bias: o.bias, noEdge: true });
        else this.add(S, [map(at, 0, 0), map(at, r * c0, r * s0), map(at, r * c1, r * s1)], o.cap || col, { n: nc, two: true, k: 1.05 * (o.capStripe && k !== 1 ? (k < 1 ? .93 : 1) : 1), bias: o.bias, noEdge: true });
      });
    }
    if (o.rim !== false) [0, len].forEach(at => S.marks.unshift({ t: 'rim', pts: Array.from({ length: seg + 1 }, (_, i) => { const t = i / seg * TAU; return inCut(t) ? null : map(at, r * Math.cos(t), r * Math.sin(t)); }), d: 0 }));
    if (cut) [cut[0], cut[1]].forEach(t => { const c = Math.cos(t), s = Math.sin(t); this.add(S, [map(0, ri * c, ri * s), map(0, r * c, r * s), map(len, r * c, r * s), map(len, ri * c, ri * s)], '#dfe3e7', { two: true, hatch: true, bias: o.bias }); });
  },
  arrow(S, a, b, col, both) { S.marks.push({ t: 'arrow', a, b, col, both }); },
  arc(S, c, r, a0, a1, ax, col) { S.marks.push({ t: 'arc', c, r, a0, a1, ax, col }); },
  hatch: null,
  draw(g, S, w, h, fit) {
    const P = p => this.p2(...p);
    if (!fit) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; S.polys.forEach(q => q.pts.forEach(p => { const [x, y] = P(p); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); })); const k = Math.min((w - 36) / (x1 - x0 || 1), (h - 70) / (y1 - y0 || 1)); fit = { k, ox: (w - (x1 - x0) * k) / 2 - x0 * k, oy: 30 + (h - 70 - (y1 - y0) * k) / 2 - y0 * k }; }
    const T = p => { const [x, y] = P(p); return [fit.ox + x * fit.k, fit.oy + y * fit.k]; };
    if (!this.hatch) { const c = document.createElement('canvas'); c.width = c.height = 8; const q = c.getContext('2d'); q.fillStyle = '#e9ecef'; q.fillRect(0, 0, 8, 8); q.strokeStyle = '#7d8790'; q.lineWidth = 1; q.beginPath(); q.moveTo(0, 8); q.lineTo(8, 0); q.stroke(); this.hatch = g.createPattern(c, 'repeat'); }
    S.polys.sort((a, b) => a.d - b.d).forEach(q => {
      g.beginPath(); q.pts.forEach((p, i) => { const [x, y] = T(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
      g.fillStyle = q.o.hatch ? this.hatch : this.shade(q.col, q.n, q.o.k || 1); g.fill();
      if (!q.o.noEdge) { g.strokeStyle = q.o.edge || 'rgba(20,28,36,.22)'; g.lineWidth = 0.6; g.stroke(); } else { g.strokeStyle = g.fillStyle; g.lineWidth = 0.6; g.stroke(); }
    });
    S.marks.forEach(m => {
      g.strokeStyle = g.fillStyle = m.col; g.lineWidth = 3; g.lineCap = 'round';
      if (m.t === 'rim' || m.t === 'edges') return;
      if (m.t === 'dot') { const [x, y] = T(m.p); g.beginPath(); g.arc(x, y, m.r || 4, 0, TAU); g.fillStyle = m.col; g.fill(); if (m.ring) { g.lineWidth = 2; g.strokeStyle = m.ring; g.beginPath(); g.arc(x, y, (m.r || 4) + 4, 0, TAU); g.stroke(); } if (m.txt) { g.font = '700 12px monospace'; g.fillStyle = m.tcol || '#111'; g.fillText(m.txt, x + 9, y - 6); } return; }
      if (m.t === 'arrow') { const a = T(m.a), b = T(m.b); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); const head = (p, q) => { const an = Math.atan2(p[1] - q[1], p[0] - q[0]); g.beginPath(); g.moveTo(...p); g.lineTo(p[0] - 11 * Math.cos(an - .45), p[1] - 11 * Math.sin(an - .45)); g.lineTo(p[0] - 11 * Math.cos(an + .45), p[1] - 11 * Math.sin(an + .45)); g.closePath(); g.fill(); }; head(b, a); if (m.both) head(a, b); }
      else { g.beginPath(); for (let i = 0; i <= 24; i++) { const t = m.a0 + (m.a1 - m.a0) * i / 24, c = Math.cos(t) * m.r, s = Math.sin(t) * m.r, p = m.ax === 'z' ? [m.c[0] + c, m.c[1] + s, m.c[2]] : m.ax === 'x' ? [m.c[0], m.c[1] + c, m.c[2] + s] : [m.c[0] + s, m.c[1], m.c[2] + c]; const [x, y] = T(p); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    });
    g.lineCap = 'butt';
    return { fit, T };
  }
};
