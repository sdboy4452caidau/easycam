// EasyCAM — toolpath quality & safety pack:
//  low links, keep-out (clamp) zones, G0-into-stock → G1, arc fitting G2/G3 + point compression, high-speed modes per control,
//  air-cut feed boost and reduced entry feed (stock height map), minimum stick-out, tool deflection estimate,
//  safe restart blocks, dry-run export, broken-tool checks, thin-wall interleaving, adaptive suggestion.
const TSAFE = {
  tx: (v, e) => (LANG === 'en' ? e : v),
  DEF: { link: 'low', g0fix: true, arc: true, hsm: 'auto', air: 2, entry: 50, restart: true, brk: 'off', brkCmd: '', keep: '', autoClamp: true },
  cfg(s) { return { ...this.DEF, ...(s?.ts || {}) }; },
  mill(s) { return s && s.kind !== 'turn'; },
  ok(r, op, s) { return this.mill(s) && r && !r.err && r.moves?.length > 1 && !r.mx && !r.cycle && !r.raw && !r.probe && !r.thread && OPK[op.kind]?.g !== 'probe'; },
  base(id) { return String(id).split('~')[0]; },
  restart(s) { return this.mill(s) && !!this.cfg(s).restart; },
  g(m) { return m.t === 0 ? 'G0' : m.arc || 'G1'; },

  // ---------- keep-out zones (clamps) ----------
  zones(s) {
    const c = this.cfg(s), S = CAMX.stock(s), O = CAMX.origin(s), u = UK(), Z = [];
    String(c.keep || '').split(/[;\n]/).forEach(t => { const v = t.split(/[,\s]+/).filter(Boolean).map(Number); if (v.length >= 5 && v.every(Number.isFinite)) Z.push({ x0: Math.min(v[0], v[2]) * u + O.x, x1: Math.max(v[0], v[2]) * u + O.x, y0: Math.min(v[1], v[3]) * u + O.y, y1: Math.max(v[1], v[3]) * u + O.y, z: v[4] * u + O.z, src: 'user' }); });
    if (c.autoClamp && s.fixture?.kind === 'plate') { const yc = (S.y0 + S.y1) / 2; [[S.x0, -1], [S.x1, 1]].forEach(([xe, d]) => { const xs = xe + d * 45, a = Math.min(xe - d * 14, xs + d * 22), b = Math.max(xe - d * 14, xs + d * 22); Z.push({ x0: a, x1: b, y0: yc - 13, y1: yc + 13, z: S.z1 + 26, src: 'clamp' }); }); }
    return Z;
  },
  segHitsBox(a, b, Z, inf) { // 2D segment vs inflated rectangle (Liang–Barsky)
    const x0 = Z.x0 - inf, x1 = Z.x1 + inf, y0 = Z.y0 - inf, y1 = Z.y1 + inf, dx = b.x - a.x, dy = b.y - a.y; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]]) { if (Math.abs(p) < 1e-12) { if (q < 0) return false; } else { const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } }
    return true;
  },

  // ---------- per-operation fixes applied to the generated path ----------
  fixMoves(r, op, s) {
    const c = this.cfg(s), S = CAMX.stock(s), H = CAMX.H(op, s), T = r.T || CAMX.tool(op.tool), R = (T?.d || 6) / 2, Zs = this.zones(s);
    let m = r.moves.slice(); const st = { low: 0, g0: 0, keep: 0, hit: null };
    const comp = op.comp === 'wear';
    // 1) low links: lift only to stock top + gap between cuts instead of the clearance plane
    const relink = (zfor) => { const res = [m[0]]; let i = 1; while (i < m.length) { if (m[i].t !== 0) { res.push(m[i]); i++; continue; } let j = i; while (j + 1 < m.length && m[j + 1].t === 0) j++; const a = res[res.length - 1], b = m[j], run = m.slice(i, j + 1); const z = zfor(a, b, run, i, j); if (z != null) { res.push({ t: 0, x: a.x, y: a.y, z }, { t: 0, x: b.x, y: b.y, z }); if (Math.abs(b.z - z) > 1e-9) res.push(b); } else res.push(...run); i = j + 1; } m = res; };
    const horiz = (a, run) => run.some((q, k) => Math.hypot(q.x - (k ? run[k - 1] : a).x, q.y - (k ? run[k - 1] : a).y) > 1e-6);
    if (c.link === 'low' && !comp) { const zl0 = S.z1 + Math.max(2, Math.min(5, H.ret - S.z1 || 2));
      relink((a, b, run, i, j) => { const zmax = Math.max(...run.map(q => q.z)), zl = Math.max(zl0, a.z, b.z); if (i > 1 && j < m.length - 1 && horiz(a, run) && zmax > zl + 0.5) { st.low++; return zl; } return null; }); }
    // 2) keep-out zones: rapids crossing a clamp go over it; cuts inside are reported
    if (Zs.length) {
      relink((a, b, run) => { let zk = -1e9; let p = a; run.forEach(q => { Zs.forEach(Z => { if (Math.min(p.z, q.z) < Z.z + 2 && this.segHitsBox(p, q, Z, R + 3)) zk = Math.max(zk, Z.z + 5); }); p = q; }); if (zk < -1e8) return null; Zs.forEach(Z => { if (this.segHitsBox(a, b, Z, R + 3)) zk = Math.max(zk, Z.z + 5); }); st.keep++; return Math.max(zk, a.z, b.z); });
      for (let i = 1; i < m.length && !st.hit; i++) { const q = m[i]; if (q.t === 0) continue; const Z = Zs.find(Z => q.z < Z.z && this.segHitsBox(m[i - 1], q, Z, R)); if (Z) st.hit = q; }
    }
    // 3) rapid moves through the stock become feed moves
    if (c.g0fix) { const inXY = p => p.x > S.x0 && p.x < S.x1 && p.y > S.y0 && p.y < S.y1;
      for (let i = 1; i < m.length; i++) { const a = m[i - 1], b = m[i]; if (b.t !== 0) continue; const hz = Math.hypot(b.x - a.x, b.y - a.y) > 1e-6;
        if ((hz && Math.min(a.z, b.z) < S.z1 - 1e-3 && (inXY(a) || inXY(b))) || (!hz && b.z < a.z && b.z < S.z1 - 1e-3 && inXY(b))) { m[i] = { ...b, t: 1, f: hz ? (+op.feed || 500) : (+op.plunge || Math.round((+op.feed || 500) * 0.3)) }; st.g0++; } } }
    const notes = (r.notes || []).slice();
    if (st.low) notes.push(this.tx(`Liên kết thấp: ${st.low} lần nhấc dao chỉ lên mặt phôi + khe hở thay vì mặt an toàn`, `Low links: ${st.low} lifts stop just above the stock instead of the clearance plane`));
    if (st.keep) notes.push(this.tx(`Né vùng cấm/kẹp: ${st.keep} đoạn chạy nhanh được nhấc qua`, `Keep-out: ${st.keep} rapid links lifted over clamps`));
    if (st.g0) notes.push(this.tx(`${st.g0} đoạn G0 xuyên phôi đã đổi thành G1`, `${st.g0} rapid moves through the stock changed to G1`));
    return { ...r, moves: m, notes, _ts: st };
  },

  // ---------- stock height map: air cuts, entry feed, stick-out, deflection ----------
  _scan: null,
  prof(T) { const R = T.d / 2; if (T.type === 'ball') return d => R - Math.sqrt(Math.max(0, R * R - d * d)); if (T.type === 'bull' && T.cr > 0) { const cr = Math.min(T.cr, R); return d => d <= R - cr ? 0 : cr - Math.sqrt(Math.max(0, cr * cr - (d - (R - cr)) ** 2)); }
    if (['chamfer', 'spot', 'engrave', 'vbit', 'drill'].includes(T.type) && T.ang > 0) { const k = 1 / Math.tan(T.ang * Math.PI / 360); return d => d * k; } return () => 0; },
  holderR(T) { if (+T.holderD) return T.holderD / 2; const m = /ER\s?(\d+)/i.exec(T.holder || ''); if (m) return ({ 8: 6, 11: 9, 16: 14, 20: 17, 25: 21, 32: 25, 40: 31, 50: 39 })[+m[1]] || 25; if (/shrink|nhiệt/i.test(T.holder || '')) return Math.max(T.sd || T.d, 6) / 2 + 6; return Math.max(22, (T.sd || T.d) / 2 + 10); },
  scan(s) {
    if (!this.mill(s)) return null;
    const ops = []; const seen = new Set(); s.ops.filter(o => o.on).forEach(o => { const b = this.base(o.id); if (!seen.has(b)) { seen.add(b); ops.push(o); } });
    const key = JSON.stringify(this.cfg(s)) + JSON.stringify(s.stock) + ops.map(o => CAM.key(o, s)).join('|');
    if (this._scan?.key === key) return this._scan;
    const S = CAMX.stock(s), M = MACHINES[s.machine] || {}, c = this.cfg(s), mat = (typeof MATX !== 'undefined' && MATX.cur?.()) || {};
    let pad = 4; const res = ops.map(o => ({ op: o, r: CAM.gen(o, s) })); res.forEach(({ r }) => { if (r.T) pad = Math.max(pad, r.T.d / 2 + 2); });
    const gx0 = S.x0 - pad, gy0 = S.y0 - pad, W = S.x1 - S.x0 + 2 * pad, Hh = S.y1 - S.y0 + 2 * pad, cs = Math.max(0.25, Math.max(W, Hh) / 360), nx = Math.ceil(W / cs) + 1, ny = Math.ceil(Hh / cs) + 1;
    const h = new Float32Array(nx * ny).fill(-1e9); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = gx0 + i * cs, y = gy0 + j * cs; if (x >= S.x0 && x <= S.x1 && y >= S.y0 && y <= S.y1) h[j * nx + i] = S.z1; }
    const BS = 8, bx = Math.ceil(nx / BS), by = Math.ceil(ny / BS), bmax = new Float32Array(bx * by), dirty = new Uint8Array(bx * by).fill(1);
    const bget = (I, J) => { const k = J * bx + I; if (dirty[k]) { let mx = -1e9; for (let j = J * BS; j < Math.min(ny, J * BS + BS); j++) for (let i = I * BS; i < Math.min(nx, I * BS + BS); i++) if (h[j * nx + i] > mx) mx = h[j * nx + i]; bmax[k] = mx; dirty[k] = 0; } return bmax[k]; };
    const maxNear = (x, y, Rr) => { const I0 = Math.max(0, Math.floor((x - Rr - gx0) / cs / BS)), I1 = Math.min(bx - 1, Math.floor((x + Rr - gx0) / cs / BS)), J0 = Math.max(0, Math.floor((y - Rr - gy0) / cs / BS)), J1 = Math.min(by - 1, Math.floor((y + Rr - gy0) / cs / BS)); let mx = -1e9; for (let J = J0; J <= J1; J++) for (let I = I0; I <= I1; I++) mx = Math.max(mx, bget(I, J)); return mx; };
    const out = { key, ops: new Map(), cs, broken: false };
    for (const { op, r } of res) {
      const T = r.T || CAMX.tool(op.tool); if (!T || r.err) continue;
      if (r.mx || OPK[op.kind]?.g === 'turn') { out.broken = true; break; }
      const R = T.d / 2, pf = this.prof(T), Ri = R + cs, rc = Math.ceil(Ri / cs);
      const touch = (x, y, z, cut) => { const ci = Math.round((x - gx0) / cs), cj = Math.round((y - gy0) / cs); let contact = false, vol = 0;
        for (let j = Math.max(0, cj - rc); j <= Math.min(ny - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(nx - 1, ci + rc); i++) { const k = j * nx + i, hv = h[k]; if (hv < -1e8) continue; const d = Math.hypot(gx0 + i * cs - x, gy0 + j * cs - y); if (d > Ri) continue; const hz = z + pf(Math.min(d, R));
          if (hv > hz - 0.3) contact = true; if (cut && d <= R && hv > hz) { vol += (hv - hz) * cs * cs; h[k] = hz; dirty[Math.floor(j / BS) * bx + Math.floor(i / BS)] = 1; } }
        return { contact, vol }; };
      if (r.cycle) { r.cycle.holes.forEach(p => touch(p.x, p.y, r.cycle.z, true)); continue; }
      if (r.raw || r.probe || r.thread || OPK[op.kind]?.g === 'probe') continue;
      const m = r.moves, d = { air: new Set(), entry: new Map(), req: 0, Amax: 0, airN: 0, entryN: 0 }, step = Math.max(cs, Math.min(R * 0.3, 2 * cs)), Rh = this.holderR(T);
      let prevAir = true, lastQ = -1e9, trav = 0;
      for (let i = 1; i < m.length; i++) { const a = m[i - 1], b = m[i]; if (b.t === 0) { prevAir = true; continue; }
        const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / step)); let contact = false, vol = 0;
        for (let k = 0; k <= n; k++) { const t = k / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t, q = touch(x, y, z, true); contact ||= q.contact; vol += q.vol;
          trav += L / n; if (trav - lastQ > Rh / 3 || k === n) { lastQ = trav; const mh = maxNear(x, y, Rh); if (mh > -1e8) d.req = Math.max(d.req, mh - z + 2); } }
        const hz = Math.hypot(b.x - a.x, b.y - a.y);
        if (!contact && L > 0.01) { d.air.add(i); d.airN++; }
        else if (contact && prevAir && hz > 1e-3 && (c.entry || 100) < 100) { d.entry.set(i, Math.min(L, T.d)); d.entryN++; }
        if (contact && L > R * 0.5) d.Amax = Math.max(d.Amax, vol / L);
        prevAir = !contact; }
      out.ops.set(this.base(op.id), d);
    }
    // deflection & stick summary
    out.ops.forEach((d, id) => { const op = ops.find(o => this.base(o.id) === id), T = CAMX.tool(op.tool); if (!T) return; const rpm = +op.rpm || T.rpm || 1000, vf = +op.feed || 500, kc = mat.kc || 1500, D = T.d, E = /HSS/i.test(T.mat || '') ? 210000 : 600000, I = Math.PI * (0.8 * D) ** 4 / 64;
      d.F = d.Amax * vf * kc / (Math.PI * D * rpm); const L = +T.stick || D * 3; d.defl = d.F * L ** 3 / (3 * E * I); d.deflAt = Lx => d.F * Lx ** 3 / (3 * E * I); });
    return (this._scan = out);
  },

  // ---------- moves as posted: feed overrides, entry split, arcs, compression ----------
  moves(r, op, s, post) {
    if (!this.ok(r, op, s)) return r.moves;
    const c = this.cfg(s), M = MACHINES[s.machine] || {}, T = r.T || CAMX.tool(op.tool); let m = r.moves;
    const sc = this.scan(s), d = sc?.ops.get(this.base(op.id));
    if (d && d.air.size + d.entry.size && m.length === r.moves.length) {
      const fmax = Math.min(M.feed || 1e9, 20000), out = [m[0]];
      for (let i = 1; i < m.length; i++) { const q = m[i]; if (q.t === 0) { out.push(q); continue; }
        if (d.air.has(i) && c.air > 1) { out.push({ ...q, f: Math.max(q.f || 0, Math.min((q.f || +op.feed || 500) * c.air, fmax)) }); continue; }
        if (d.entry.has(i)) { const a = m[i - 1], L = Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z), Ls = d.entry.get(i), fe = Math.round((q.f || +op.feed || 500) * c.entry / 100); if (Ls < L - 0.01 && !q.cc) { const t = Ls / L; out.push({ ...q, x: a.x + (q.x - a.x) * t, y: a.y + (q.y - a.y) * t, z: a.z + (q.z - a.z) * t, f: fe }); out.push(q); } else out.push({ ...q, f: fe }); continue; }
        out.push(q); }
      m = out; }
    if (c.arc && !['heidenhain', 'prototrak'].includes(post)) m = this.compress(m, OPCLR.cat(op) === 'finish' ? 0.005 : 0.01);
    return m;
  },
  compress(m, tol) {
    const same = (a, b) => a.t === 1 && b.t === 1 && !a.cc && !b.cc && !a.arc && (a.f || 0) === (b.f || 0);
    const circ = (a, b, c) => { const ax = b.x - a.x, ay = b.y - a.y, bx = c.x - a.x, by = c.y - a.y, D = 2 * (ax * by - ay * bx); if (Math.abs(D) < 1e-9) return null; const A = ax * ax + ay * ay, B = bx * bx + by * by, ux = (by * A - ay * B) / D, uy = (ax * B - bx * A) / D; return { x: a.x + ux, y: a.y + uy, r: Math.hypot(ux, uy) }; };
    const out = [m[0]]; let i = 1;
    while (i < m.length) {
      const a = out[out.length - 1], b = m[i];
      if (b.t === 1 && !b.cc && i + 1 < m.length && same(b, m[i + 1]) && Math.abs(b.z - a.z) < 1e-6) { // try arc a → m[i..j]
        let best = -1, bc = null, bcw = 0;
        for (let j = i + 2; j < Math.min(m.length, i + 400); j++) { const q = m[j]; if (!same(m[j - 1], q) || Math.abs(q.z - a.z) > 1e-6) break;
          const C = circ(a, m[Math.floor((i + j) / 2)], q); if (!C || C.r < 0.05 || C.r > 5000) break;
          let ok = true, sw = 0, sgn = 0, p = a;
          for (let k = i; k <= j && ok; k++) { const pk = m[k]; if (Math.abs(Math.hypot(pk.x - C.x, pk.y - C.y) - C.r) > tol) ok = false; 
            const cr = (p.x - C.x) * (pk.y - C.y) - (p.y - C.y) * (pk.x - C.x), dt = (p.x - C.x) * (pk.x - C.x) + (p.y - C.y) * (pk.y - C.y), ang = Math.atan2(cr, dt); if (Math.abs(ang) > Math.PI / 6) ok = false; if (C.r - Math.hypot((p.x + pk.x) / 2 - C.x, (p.y + pk.y) / 2 - C.y) > tol * 4) ok = false; if (Math.abs(ang) > 1e-9) { const sg = Math.sign(ang); if (sgn && sg !== sgn) ok = false; sgn = sg; } sw += Math.abs(ang); p = pk; }
          if (!ok || sw > Math.PI * 1.9) break; best = j; bc = C; bcw = sgn < 0; }
        if (best > 0) { const q = m[best]; out.push({ ...q, arc: bcw ? 'G2' : 'G3', I: bc.x - a.x, J: bc.y - a.y }); i = best + 1; continue; }
      }
      // collinear point removal (3D)
      const prev = out.length > 1 ? out[out.length - 2] : null;
      if (prev && same(a, b) && !a.arc && !b.arc) { const vx = b.x - prev.x, vy = b.y - prev.y, vz = b.z - prev.z, L = Math.hypot(vx, vy, vz); if (L > 1e-9) { const wx = a.x - prev.x, wy = a.y - prev.y, wz = a.z - prev.z, t = (wx * vx + wy * vy + wz * vz) / (L * L), dd = Math.hypot(wx - vx * t, wy - vy * t, wz - vz * t); if (t > 0 && t < 1 && dd < tol) { out[out.length - 1] = b; i++; continue; } } }
      out.push(b); i++;
    }
    return out;
  },

  // ---------- control-specific high-speed modes ----------
  hsMode(s, post) { const h = this.cfg(s).hsm; if (h === 'off' || !this.mill(s)) return false; if (['grbl', 'prototrak'].includes(post)) return false; if (post === 'fanuc' || post === 'mach3') return h === 'on'; return true; },
  hsOn(s, op, r, post, n) {
    if (!this.ok(r, op, s) || r.moves.length < 30 || !this.hsMode(s, post)) return [];
    const rough = OPCLR.cat(op) === 'rough', tol = rough ? 0.05 : op.kind === 'finish3d' ? 0.005 : 0.01, nt = n(tol);
    if (post === 'fanuc') return ['G05.1 Q1'];
    if (post === 'haas') return [`G187 P${rough ? 1 : 3} E${nt}`];
    if (post === 'siemens') return [`CYCLE832(${nt},${rough ? '_ROUGH' : '_FINISH'},1)`];
    if (post === 'linuxcnc') return [`G64 P${nt}`];
    if (post === 'mach3') return ['G64'];
    if (post === 'heidenhain') return ['CYCL DEF 32.0 TOLERANCE', `CYCL DEF 32.1 T${nt}`, `CYCL DEF 32.2 HSC-MODE:${rough ? 1 : 0}`];
    return [];
  },
  hsOff(s, op, r, post) { if (!this.ok(r, op, s) || r.moves.length < 30 || !this.hsMode(s, post)) return []; return { fanuc: ['G05.1 Q0'], haas: ['G187'], siemens: ['CYCLE832()'], linuxcnc: ['G61'], mach3: ['G61'] }[post] || []; },

  // ---------- broken-tool check after a tool finishes ----------
  brk(s, op, T, next, post) {
    const c = this.cfg(s); if (c.brk === 'off' || !this.mill(s) || !T || ['probe', 'face'].includes(T.type) || OPK[op.kind]?.g === 'probe') return [];
    if (next && next.r?.T?.id === T.id) return [];
    if (c.brk === 'small' && !(T.d <= 3.2 || T.type === 'tap')) return [];
    const def = { fanuc: 'G65 P9853 T{T} B0.1', haas: 'G65 P9853 T{T} B0.1', mach3: 'M0 (KIEM TRA DAO T{T})', linuxcnc: 'M0 (KIEM TRA DAO T{T})', grbl: 'M0', prototrak: 'M0', siemens: 'M0 ; KIEM TRA DAO T{T}', heidenhain: 'STOP ; KIEM TRA DAO T{T}' }[post] || 'M0';
    const cm = ['siemens', 'heidenhain'].includes(post) ? `; KIEM TRA GAY DAO T${T.num}` : `(KIEM TRA GAY DAO T${T.num})`;
    return [cm, ...String(c.brkCmd || def).replace(/\{T\}/g, T.num).replace(/\{D\}/g, fmt(T.d, 3)).split(/\n|\|/).map(x => x.trim()).filter(Boolean)];
  },

  // ---------- thin walls: interleave depth levels of consecutive flagged operations ----------
  levels(m) { const ch = []; let cur = []; for (let i = 1; i < m.length; i++) { if (m[i].t === 0 && cur.length && cur.some(q => q.t !== 0)) { ch.push(cur); cur = []; } cur.push(m[i]); } if (cur.length) ch.push(cur);
    const lv = []; ch.forEach(c => { const z = Math.min(...c.filter(q => q.t !== 0).map(q => q.z).concat([1e9])); const L = lv[lv.length - 1]; if (L && Math.abs(L.z - z) < 0.01) L.m.push(...c); else lv.push({ z, m: c.slice() }); }); return lv; },
  group(res, s) {
    if (!this.mill(s)) return res; const out = [];
    for (let i = 0; i < res.length; i++) { const e = res[i]; if (!e.op.thinWall || !this.ok(e.r, e.op, s)) { out.push(e); continue; }
      let j = i; while (j + 1 < res.length && res[j + 1].op.thinWall && this.ok(res[j + 1].r, res[j + 1].op, s) && res[j + 1].r.T?.id === e.r.T?.id) j++;
      if (j === i) { out.push(e); continue; }
      const grp = res.slice(i, j + 1), clr = Math.max(...grp.map(g => CAMX.H(g.op, s).clear)), L = [];
      grp.forEach((g, gi) => this.levels(g.r.moves).forEach((l, li) => L.push({ ...l, gi, li })));
      L.sort((a, b) => b.z - a.z || a.gi - b.gi || a.li - b.li);
      const m = [{ ...grp[0].r.moves[0] }]; L.forEach(l => { const p = m[m.length - 1], f = l.m[0]; m.push({ t: 0, x: p.x, y: p.y, z: Math.max(clr, p.z) }, { t: 0, x: f.x, y: f.y, z: Math.max(clr, p.z) }); m.push(...l.m); });
      const p = m[m.length - 1]; m.push({ t: 0, x: p.x, y: p.y, z: clr });
      out.push({ op: { ...grp[0].op, name: grp.map(g => g.op.name).join(' + ') + this.tx(' (xen kẽ vách mỏng)', ' (thin-wall interleave)') }, r: { ...grp[0].r, moves: m, _grp: true } });
      i = j; }
    return out;
  },

  // ---------- checks with one-tap fixes ----------
  fx: new Map(),
  checks(s, out) {
    if (!this.mill(s)) return; this.fx.clear(); const c = this.cfg(s), add = (lv, op, msg, fn) => { out.push({ lv, op, msg }); if (fn) this.fx.set(op + '|' + msg, fn); };
    const u = UK(), un = u > 1 ? 'in' : 'mm', L = v => fmt(v / u, u > 1 ? 3 : 1), ops = s.ops.filter(o => o.on), mat = (typeof MATX !== 'undefined' && MATX.cur?.()) || {}, hard = /thép|steel|inox|stainless|titan|inconel|gang|cast/i.test(mat.n || '');
    ops.forEach(op => { const r = CAM.gen(op, s); if (!r || r.err) return; const st = r._ts;
      if (st?.hit) add('err', op.name, this.tx(`dao cắt vào vùng cấm/kẹp tại (${fmt(st.hit.x, 1)}, ${fmt(st.hit.y, 1)}, ${fmt(st.hit.z, 1)}) — đổi vùng cắt hoặc dời kẹp`, `tool cuts into a keep-out/clamp zone at (${fmt(st.hit.x, 1)}, ${fmt(st.hit.y, 1)}, ${fmt(st.hit.z, 1)})`));
      if (st?.g0) add('warn', op.name, this.tx(`${st.g0} đoạn chạy nhanh xuyên phôi đã tự đổi thành G1 (an toàn) — nên kiểm tra mặt an toàn`, `${st.g0} rapid moves through the stock were changed to G1 — check the clearance plane`));
      const T = r.T || CAMX.tool(op.tool);
      if (T && ['pocket', 'offset2d'].includes(op.kind) && (+op.stepover / T.d > 0.5 || (hard && +op.stepdown > T.d * 0.5)) && !op.thinWall)
        add('warn', op.name, this.tx(`hốc thô ăn ngang ${fmt(op.stepover / T.d * 100, 0)} % Ø dao${hard ? ' trên vật liệu cứng' : ''} — đổi sang Phay thô tải đều (adaptive) để dao chịu tải đều, bền hơn`, `pocket stepover ${fmt(op.stepover / T.d * 100, 0)} % of tool Ø — switch to 2D Adaptive for constant engagement`), () => this.toAdaptive(op, T));
    });
    // thin-wall groups with different tools
    ops.forEach((o, i) => { const n = ops[i + 1]; if (o.thinWall && n?.thinWall && o.tool !== n.tool) add('warn', n.name, this.tx('vách mỏng xen kẽ cần cùng một dao với nguyên công trước — chọn cùng dao', 'thin-wall interleave needs the same tool as the previous operation')); });
    const sc = this.scan(s); if (!sc) return;
    const byT = new Map(); let air = 0, ent = 0;
    sc.ops.forEach((d, id) => { const op = ops.find(o => this.base(o.id) === id); const T = op && CAMX.tool(op.tool); if (!T) return; air += d.airN; ent += d.entryN;
      const e = byT.get(T.id) || { T, req: 0, op: op.name }; e.req = Math.max(e.req, d.req); byT.set(T.id, e);
      const tol = OPCLR.cat(op) === 'finish' ? 0.01 : 0.05;
      if (d.defl > tol && +op.stepdown > 0) { const sd = Math.max(0.05, +op.stepdown * tol / d.defl), sdr = +(sd).toFixed(u > 1 ? 3 : 2);
        add('warn', op.name, this.tx(`T${T.num} ước lượng cong ~${fmt(d.defl / u, u > 1 ? 4 : 3)} ${un} (lực ~${Math.round(d.F)} N, nhô ${L(T.stick)} ${un}) — vượt ${fmt(tol / u, u > 1 ? 4 : 2)} ${un}; giảm bước xuống còn ${L(sdr)} ${un}`, `T${T.num} estimated deflection ~${fmt(d.defl / u, u > 1 ? 4 : 3)} ${un} (force ~${Math.round(d.F)} N, stick-out ${L(T.stick)} ${un}) — above ${fmt(tol / u, u > 1 ? 4 : 2)} ${un}; reduce stepdown to ${L(sdr)} ${un}`),
          () => editSec(this.tx('Giảm bước xuống', 'Reduce stepdown'), ['setups'], () => { op.stepdown = sdr; })); }
    });
    byT.forEach(({ T, req, op }) => { if (req <= 0 || ['face', 'probe'].includes(T.type)) return; const need = Math.ceil(Math.max(req, (+T.fl || T.d * 2) + 1)), st = +T.stick || 0, oal = +T.oal || 0;
      if (oal && need > oal - Math.min(oal * 0.4, Math.max(1.5 * (+T.sd || T.d), 12))) add('err', op, this.tx(`T${T.num} quá ngắn: cần nhô ${L(need)} ${un} nhưng dao chỉ dài ${L(oal)} ${un} — dùng dao dài hơn hoặc bầu kẹp nhỏ (co nhiệt)`, `T${T.num} too short: needs ${L(need)} ${un} stick-out, tool is ${L(oal)} ${un} long — longer tool or slim holder`));
      if (need > st + 0.5) add('err', op, this.tx(`bầu kẹp T${T.num} chạm phôi — cần nhô dao tối thiểu ${L(need)} ${un} (đang ${L(st)} ${un})`, `holder of T${T.num} hits the stock — minimum stick-out ${L(need)} ${un} (now ${L(st)} ${un})`), () => this.setStick(T, need));
      else if (st - need > Math.max(5, st * 0.15)) { const gain = (st / need) ** 3; add('warn', op, this.tx(`T${T.num} có thể nhô ngắn còn ${L(need)} ${un} (đang ${L(st)} ${un}) — cứng hơn ~${fmt(gain, 1)} lần, ít rung`, `T${T.num} can stick out only ${L(need)} ${un} (now ${L(st)} ${un}) — ~${fmt(gain, 1)}× stiffer`), () => this.setStick(T, need)); } });
    if (air || ent) add('ok', this.tx('Đường chạy', 'Toolpath'), this.tx(`${air} đoạn cắt gió chạy F ×${c.air} · ${ent} lần vào phôi giảm F còn ${c.entry} %`, `${air} air-cut moves at F ×${c.air} · ${ent} entries at ${c.entry} % F`));
    if (sc.broken) add('ok', this.tx('Đường chạy', 'Toolpath'), this.tx('sau nguyên công 4/5 trục không tính cắt gió / nhô dao (cần mô phỏng voxel)', 'air-cut and stick-out analysis stops after a 4/5-axis operation'));
  },
  setStick(T, v) { editSec(this.tx('Đặt độ nhô dao', 'Set stick-out'), ['tools'], () => { T.stick = v; }); toast(this.tx(`T${T.num}: nhô dao = ${fmt(v / UK(), UK() > 1 ? 3 : 1)}`, `T${T.num}: stick-out = ${fmt(v / UK(), UK() > 1 ? 3 : 1)}`), 'ok'); },
  toAdaptive(op, T) { editSec(this.tx('Đổi sang adaptive', 'Switch to adaptive'), ['setups'], () => { Object.assign(op, { kind: 'adaptive', load: 10, stepdown: +Math.min((T.fl || T.d * 2) * 0.8, T.d * 2).toFixed(2), passStart: 'auto', entry: 'helix', method: 'spiral', feedOpt: true, keepDown: true, rampAng: op.rampAng || 3, helixR: op.helixR || +(T.d * 0.4).toFixed(2) }); op.name = OPK.adaptive[LANG === 'en' ? 'n' : 'vi'] + (op.name.includes('·') ? ' ·' + op.name.split('·').slice(1).join('·') : ''); }); CAM.genAll(); toast(this.tx('Đã đổi sang Phay thô tải đều', 'Switched to 2D Adaptive'), 'ok'); },

  // ---------- dry run ----------
  dryRun() {
    const s = CAMX.setup(); if (!this.mill(s)) return toast(this.tx('Chạy thử chỉ cho phay', 'Dry run is for milling'), 'err');
    const X = { ...s, ops: s.ops.filter(o => OPK[o.kind]?.g !== 'probe') }; const o0 = CAMX.origin; let pr;
    CAMX.origin = function (st) { const O = o0.call(CAMX, st); return { ...O, z: O.z - 50 }; };
    try { pr = postProgram(X); } finally { CAMX.origin = o0; }
    if (!pr?.text) return toast(this.tx('Chương trình chưa hợp lệ', 'Program not valid'), 'err');
    const cmt = ['siemens', 'heidenhain'].includes(s.post), hd = cmt ? '; CHAY THU: Z+50 MM - F 50% - TAT NUOC - DUNG M01 TRUOC MOI DAO' : '(CHAY THU: Z+50 MM - F 50% - TAT NUOC - DUNG M01 TRUOC MOI DAO)';
    const L = pr.text.split('\n'), out = []; let hdOk = false;
    L.forEach((l, i) => { let t = l; const code = t.replace(/\(.*?\)|;.*$/g, '');
      if (/\bM0?6\b/.test(code) || /TOOL CALL/.test(code) || (s.post === 'siemens' && /^T\d|T="/.test(code.trim()))) out.push(s.post === 'heidenhain' ? 'STOP' : 'M01');
      t = t.replace(/\bM0?[78]\b/g, 'M9').replace(/\bM8\b/, 'M9');
      if (!/^\s*[(;]/.test(t)) t = t.replace(/(\(.*?\)|;.*$)|F(\d+(?:\.\d+)?)/g, (w, cm, f) => cm ? cm : 'F' + (s.post === 'heidenhain' ? Math.round(+f / 2) : fmt(+f / 2, P.units === 'in' ? 1 : 0)));
      out.push(t); if (!hdOk && !/^%/.test(l)) { out.push(hd); hdOk = true; } });
    saveFile(`${ascii(P.name || 'easycam').replace(/\s+/g, '_')}_DRYRUN.${UI.ncExt(s)}`, out.join('\n'));
    const M = MACHINES[s.machine]; toast(this.tx('Đã xuất bản chạy thử: Z cao hơn 50 mm, F 50 %, tắt nước, M01 trước mỗi dao, bỏ đo dò', 'Dry-run program saved: Z +50 mm, F 50 %, coolant off, M01 before each tool, probing removed') + (M && M.z < (CAMX.stock(s).z1 - CAMX.stock(s).z0) + 150 ? this.tx(' — kiểm tra hành trình Z', ' — check Z travel') : ''), 'ok', 4500);
  },

  // ---------- setup card ----------
  html(s) { if (!this.mill(s)) return ''; const c = this.cfg(s), T = this.tx, sel = (k, o) => `<select data-ts="${k}">${o.map(([v, l]) => `<option value="${v}" ${String(c[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`, yn = k => sel(k, [['true', T('Có', 'On')], ['false', T('Không', 'Off')]]), u = UK();
    return `<div class="pcard tscard" style="margin:8px 0;padding:10px"><b>${icon('checks')} ${T('Đường chạy an toàn & mượt', 'Safe & smooth toolpaths')}</b>
      <div class="form2" style="margin-top:6px">
      <label>${T('Liên kết giữa các đoạn cắt', 'Links between cuts')}${sel('link', [['low', T('Nhấc thấp (mặt phôi + 2–5 mm)', 'Low (stock top + 2–5 mm)')], ['safe', T('Luôn về mặt an toàn', 'Always to clearance')]])}</label>
      <label>${T('G0 xuyên phôi → G1', 'Rapid through stock → G1')}${yn('g0fix')}</label>
      <label>${T('Gộp cung G2/G3, nén điểm', 'Arc fit G2/G3, compress')}${yn('arc')}</label>
      <label>${T('Chế độ tốc độ cao', 'High-speed mode')}${sel('hsm', [['auto', T('Tự động theo máy', 'Auto per control')], ['on', T('Bật cả Fanuc G05.1 Q1 (máy có AICC)', 'Also Fanuc G05.1 Q1 (AICC)')], ['off', T('Tắt', 'Off')]])}</label>
      <label>${T('Cắt gió: tăng F', 'Air cuts: feed ×')}${sel('air', [[1, T('Tắt', 'Off')], [1.5, '×1.5'], [2, '×2'], [3, '×3']])}</label>
      <label>${T('F khi dao vào phôi', 'Feed when entering material')}${sel('entry', [[100, '100 %'], [70, '70 %'], [50, '50 %'], [30, '30 %']])}</label>
      <label>${T('Khối chạy lại từng nguyên công', 'Safe restart block per operation')}${yn('restart')}</label>
      <label>${T('Kiểm tra gãy dao', 'Broken-tool check')}${sel('brk', [['off', T('Tắt', 'Off')], ['small', T('Dao ≤ Ø3 và taro', 'Tools ≤ Ø3 and taps')], ['all', T('Mọi dao (trừ dao mặt)', 'All tools (not face mills)')]])}</label>
      <label style="grid-column:1/-1">${T('Lệnh kiểm tra gãy dao ({T} = số dao, | = xuống dòng)', 'Broken-tool command ({T} = tool no., | = new line)')}<input data-ts="brkCmd" placeholder="G65 P9853 T{T} B0.1" value="${esc(c.brkCmd || '')}"></label>
      <label style="grid-column:1/-1">${T(`Vùng cấm / kẹp theo gốc phôi: x0,y0,x1,y1,zĐỉnh; … (${u > 1 ? 'in' : 'mm'})`, `Keep-out zones from the work origin: x0,y0,x1,y1,zTop; … (${u > 1 ? 'in' : 'mm'})`)}<input data-ts="keep" placeholder="-30,10,-5,40,25; 105,10,130,40,25" value="${esc(c.keep || '')}"></label>
      <label>${T('Tự né kẹp của bàn gá', 'Avoid fixture-plate clamps')}${yn('autoClamp')}</label></div>
      <p class="hint" style="margin:6px 0 0">${T('Cắt gió, vào phôi, nhô dao và độ cong được tính từ bản đồ chiều cao phôi sau từng nguyên công. Tốc độ cao tự động: Haas G187, Siemens CYCLE832, Heidenhain chu trình 32, LinuxCNC G64. Xem kết quả và nút Sửa ở trang Xuất NC › Kiểm tra.', 'Air cuts, entries, stick-out and deflection come from a stock height map updated after every operation. Auto high-speed: Haas G187, Siemens CYCLE832, Heidenhain cycle 32, LinuxCNC G64. See the results and Fix buttons under Post › Checks.')}</p></div>`; }
};
{
  const g0 = CAM.gen.bind(CAM), memo = new Map();
  CAM.gen = function (op, setup = CAMX.setup()) { const r = g0(op, setup); if (!TSAFE.ok(r, op, setup)) return r;
    const k = CAM.key(op, setup) + JSON.stringify(TSAFE.cfg(setup)) + JSON.stringify(setup.stock) + (setup.fixture?.kind || '') + r.moves.length; const c = memo.get(op.id); if (c && c.k === k && c.n === r.moves.length) return c.v;
    const v = TSAFE.fixMoves(r, op, setup); memo.set(op.id, { k, n: r.moves.length, v }); if (memo.size > 400) memo.delete(memo.keys().next().value); return v; };
  const rc0 = runChecks; window.runChecks = runChecks = function (setup) { const out = rc0(setup); try { TSAFE.checks(setup, out); } catch (e) { console.warn(e); } return out; };
  const pp0 = postProgram; window.postProgram = postProgram = function (setup) { const r = pp0(setup); try { if (r?.text && TSAFE.restart(setup) && ['fanuc', 'haas', 'mach3', 'linuxcnc'].includes(setup.post)) { const L = r.text.split('\n'), idx = []; let from = 0;
      (r.res || []).forEach(({ op }) => { const key = ascii(op.name + ' - ' + OPK[op.kind].n); for (let i = from; i < L.length; i++) if (L[i].includes('(' + key + ')')) { const m = /^N(\d+)/.exec(L[i]); if (m) idx.push(`(KHOI DONG LAI ${ascii(op.name).slice(0, 28)} = N${m[1]})`); from = i + 1; break; } });
      if (idx.length) { const h = L.findIndex(l => /\(POST /.test(l)); L.splice(h + 1, 0, ...idx); r.text = L.join('\n'); } } } catch (e) { console.warn(e); } return r; };
  const ph0 = PLANE.html.bind(PLANE); PLANE.html = function (setup, M) { return ph0(setup, M) + TSAFE.html(setup); };
  document.addEventListener('change', e => { const el = e.target.closest?.('[data-ts]'); if (!el) return; const s = CAMX.setup(), k = el.dataset.ts; editSec(TSAFE.tx('Đường chạy an toàn', 'Safe toolpaths'), ['setups'], () => { s.ts ||= {}; const v = el.value; s.ts[k] = v === 'true' ? true : v === 'false' ? false : ['air', 'entry'].includes(k) ? +v : v; }); TSAFE._scan = null; UI.rightCards?.(); CAMV.build?.(); });
  if (typeof UXFIX !== 'undefined') { const go0 = UXFIX.go.bind(UXFIX); UXFIX.go = function (opName, msg) { for (const [k, fn] of TSAFE.fx) { const [o, m] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)]; if (o === opName && msg.includes(m)) { haptic?.(12); fn(); TSAFE._scan = null; const s = CAMX.setup(), op = s.ops.find(x => x.name === opName); if (op) CAMV.selOp = op.id; UI.rightCards(); CAMV.build?.(); return; } } return go0(opName, msg); }; }
  const n0 = UI.renderNC.bind(UI); UI.renderNC = function (...a) { const r = n0(...a); try { const dl = $('#ncDl'); if (dl && !$('#ncDry') && TSAFE.mill(CAMX.setup())) { dl.insertAdjacentHTML('afterend', `<button class="btn ghost sm" id="ncDry">${icon('play')}${TSAFE.tx('Chạy thử Z+50', 'Dry run Z+50')}</button>`); $('#ncDry').onclick = () => TSAFE.dryRun(); } } catch (e) { } return r; };
  if (typeof OPF !== 'undefined') OPF.push(F_('passes', 'thinWall', 'Vách mỏng: xen kẽ từng mức với nguyên công kề (cùng dao)', 'bool', ['pocket', 'offset2d', 'adaptive', 'contour', 'rest']));
  if (typeof I18N !== 'undefined') Object.assign(I18N, { 'Vách mỏng: xen kẽ từng mức với nguyên công kề (cùng dao)': 'Thin wall: interleave depth levels with the adjacent operation (same tool)' });
}
// mount icons that modules added after the sprite was built
(function remountIcons() { const go = () => { const svg = document.querySelector('body > div > svg'); if (!svg) return; let h = ''; Object.entries(ICONS).forEach(([k, v]) => { if (!document.getElementById('i-' + k)) h += `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`; }); if (h) svg.insertAdjacentHTML('beforeend', h); }; go(); document.addEventListener('DOMContentLoaded', go); window.addEventListener('load', go); })();
