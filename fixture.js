// EasyCAM — realistic fixtures (machinist vise, self-centering vise, fixture plate + strap clamps, vacuum table)
// one primitive list → drawn by the isometric painter (art, setup sheet) and by Three.js (CAM view)
'use strict';
const FIX = {
  C: { body: '#4f6b8c', base: '#34404c', steel: '#c6ced6', ways: '#a3adb7', dark: '#262c33', screw: '#6b747e', plate: '#3b4652', stud: '#b5bcc4', clamp: '#d06a2a', vac: '#2e3843', gasket: '#e05252', part: '#dfe5eb' },
  prims(kind, S, fx = {}) {
    const C = this.C, o = [], B = (x0, y0, z0, x1, y1, z1, c) => o.push({ t: 'box', a: [x0, y0, z0, x1, y1, z1], c }), Y = (ax, A, len, r, c, seg) => o.push({ t: 'cyl', ax, A, len, r, c, seg });
    const W = S.x1 - S.x0, cx = (S.x0 + S.x1) / 2, grip = +fx.grip || 5, jt = S.z0 + grip;
    if (kind === 'vise' || kind === 'vise2') {
      const jw = Math.max(+fx.jawW || 152, W + 16), jh = Math.min(Math.max(+fx.jawH || 44, 30), 60), bw = jw + 18, bed = jt - jh, pl = 12;
      const yF = S.y0, yM = S.y1, self = kind === 'vise2';
      const bodyF0 = self ? yF - 95 : yF - 80, rear = yM + 260;
      // base casting with mounting flanges
      B(cx - bw / 2, bodyF0 - 10, bed - 70, cx + bw / 2, rear, bed - 22, C.base);
      [bodyF0 + 10, rear - 40].forEach(y => { B(cx - bw / 2 - 26, y, bed - 70, cx - bw / 2, y + 32, bed - 52, C.base); B(cx + bw / 2, y, bed - 70, cx + bw / 2 + 26, y + 32, bed - 52, C.base); B(cx - bw / 2 - 19, y + 10, bed - 52.2, cx - bw / 2 - 7, y + 22, bed - 52, C.dark); B(cx + bw / 2 + 7, y + 10, bed - 52.2, cx + bw / 2 + 19, y + 22, bed - 52, C.dark); });
      // ground ways between jaws
      B(cx - bw / 2, bodyF0, bed - 22, cx + bw / 2, rear - 20, bed, C.ways);
      // fixed (or front moving) jaw body + plate
      B(cx - bw / 2, bodyF0, bed, cx + bw / 2, yF - pl, jt - 3, C.body);
      B(cx - jw / 2, yF - pl, bed, cx + jw / 2, yF, jt, C.steel);
      // moving jaw body + plate
      B(cx - jw / 2, yM, bed, cx + jw / 2, yM + pl, jt, C.steel);
      B(cx - bw / 2, yM + pl, bed, cx + bw / 2, yM + pl + 80, jt - 3, C.body);
      // jaw plate cap screws
      [-0.3, 0.3].forEach(f => { Y('y', [cx + f * jw, yF - pl - 0.5, jt - jh * 0.45], 0.6, 5.5, C.dark, 16); Y('y', [cx + f * jw, yM + pl, jt - jh * 0.45], 0.6, 5.5, C.dark, 16); });
      // parallels under the part
      const ph = Math.max(0, S.z0 - bed); if (ph > 0.5) { B(S.x0 - 12, yF + 1, bed, S.x1 + 12, yF + 7, S.z0, C.steel); B(S.x0 - 12, yM - 7, bed, S.x1 + 12, yM - 1, S.z0, C.steel); }
      // screw housing, lead screw, crank handle
      B(cx - bw * 0.32, rear - 20, bed - 22, cx + bw * 0.32, rear + 18, jt - 10, C.body);
      Y('y', [cx, rear + 18, bed + 18], 30, 16, C.dark, 6);
      Y('x', [cx - 70, rear + 40, bed + 18], 140, 7, C.dark, 12);
      [cx - 70, cx + 62].forEach(x => Y('x', [x, rear + 40, bed + 18], 8, 11, C.screw, 12));
      if (self) { B(cx - bw * 0.32, bodyF0 - 40, bed - 22, cx + bw * 0.32, bodyF0, jt - 10, C.body); Y('y', [cx, bodyF0 - 70, bed + 18], 30, 16, C.dark, 6); }
    } else if (kind === 'plate') {
      const m = 50, x0 = S.x0 - m - 40, x1 = S.x1 + m + 40, y0 = S.y0 - m - 30, y1 = S.y1 + m + 30, zt = S.z0;
      B(x0, y0, zt - 20, x1, y1, zt, C.plate);
      for (let x = x0 + 25; x < x1 - 10; x += 50) for (let y = y0 + 25; y < y1 - 10; y += 50) Y('z', [x, y, zt - 0.4], 0.5, 4.5, C.dark, 12);
      const yc = (S.y0 + S.y1) / 2, H = S.z1 - S.z0;
      [[S.x0, -1], [S.x1, 1]].forEach(([xe, d]) => { // strap clamp: step block, strap, stud, nut, washer
        const xs = xe + d * 45; B(xs + d * 10 - 10, yc - 14, zt, xs + d * 10 + 10, yc + 14, zt + H - 2, C.steel);
        const a = Math.min(xe - d * 14, xs + d * 22), b = Math.max(xe - d * 14, xs + d * 22); B(a, yc - 11, zt + H, b, yc + 11, zt + H + 12, C.clamp);
        Y('z', [xs - d * 6, yc, zt], H + 40, 6, C.stud, 12); Y('z', [xs - d * 6, yc, zt + H + 12], 3, 13, C.stud, 16); Y('z', [xs - d * 6, yc, zt + H + 15], 10, 11, C.dark, 6);
      });
    } else if (kind === 'vacuum') {
      const x0 = S.x0 - 70, x1 = S.x1 + 70, y0 = S.y0 - 60, y1 = S.y1 + 60, zt = S.z0;
      B(x0, y0, zt - 40, x1, y1, zt, C.vac);
      for (let x = x0 + 20; x < x1; x += 20) { if (x > S.x0 - 2 && x < S.x1 + 2) { B(x - 0.8, y0 + 8, zt - 0.3, x + 0.8, S.y0 - 2, zt, C.dark); B(x - 0.8, S.y1 + 2, zt - 0.3, x + 0.8, y1 - 8, zt, C.dark); } else B(x - 0.8, y0 + 8, zt - 0.3, x + 0.8, y1 - 8, zt, C.dark); }
      B(S.x0 + 4, S.y0 + 4, zt - 0.2, S.x1 - 4, S.y0 + 7, zt + 0.4, C.gasket); B(S.x0 + 4, S.y1 - 7, zt - 0.2, S.x1 - 4, S.y1 - 4, zt + 0.4, C.gasket);
      B(S.x0 + 4, S.y0 + 4, zt - 0.2, S.x0 + 7, S.y1 - 4, zt + 0.4, C.gasket); B(S.x1 - 7, S.y0 + 4, zt - 0.2, S.x1 - 4, S.y1 - 4, zt + 0.4, C.gasket);
      Y('x', [x1, (y0 + y1) / 2, zt - 20], 60, 9, C.dark, 14); B(x1 + 60, (y0 + y1) / 2 - 18, zt - 40, x1 + 100, (y0 + y1) / 2 + 18, zt, C.screw);
    }
    return o;
  },
  toIso(Sc, prims, rot) {
    const R = rot ? (x, y) => [-y, x] : (x, y) => [x, y];
    prims.forEach(p => {
      if (p.t === 'box') { const [x0, y0, z0, x1, y1, z1] = p.a; if (rot) ISO.box(Sc, -y1, x0, z0, -y0, x1, z1, p.c); else ISO.box(Sc, x0, y0, z0, x1, y1, z1, p.c); }
      else { let { ax, A } = p; let a = A; if (rot) { a = [-A[1], A[0], A[2]]; if (ax === 'y') { ax = 'x'; a = [-A[1] - p.len, A[0], A[2]]; } else if (ax === 'x') ax = 'y'; } ISO.cyl(Sc, ax, a, p.len, p.r, p.c, { seg: p.seg || 24, rim: false }); }
    });
  },
  toThree(g, prims) {
    const T = THREE, mat = c => new T.MeshStandardMaterial({ color: c, metalness: /c6ced6|a3adb7|b5bcc4|6b747e/.test(c) ? .75 : .35, roughness: /c6ced6|b5bcc4/.test(c) ? .28 : .55 });
    prims.forEach(p => {
      if (p.t === 'box') { const [x0, y0, z0, x1, y1, z1] = p.a; const m = new T.Mesh(new T.BoxGeometry(Math.max(x1 - x0, .01), Math.max(y1 - y0, .01), Math.max(z1 - z0, .01)), mat(p.c)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(m); }
      else { const geo = new T.CylinderGeometry(p.r, p.r, p.len, p.seg || 24); const m = new T.Mesh(geo, mat(p.c)); const [x, y, z] = p.A, h = p.len / 2; if (p.ax === 'x') { geo.rotateZ(-Math.PI / 2); m.position.set(x + h, y, z); } else if (p.ax === 'y') m.position.set(x, y + h, z); else { geo.rotateX(Math.PI / 2); m.position.set(x, y, z + h); } g.add(m); }
    });
  },
  // library / setup-sheet picture (canvas → image), cached
  _art: {},
  art(kind, w = 360, h = 230) {
    const key = kind + w; if (this._art[key]) return this._art[key];
    const S = { x0: 0, x1: 100, y0: 0, y1: 60, z0: 0, z1: 25 }, cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const g = cv.getContext('2d'); g.scale(2, 2);
    const Sc = ISO.scene();
    if (kind === 'none') ISO.box(Sc, -60, -40, -12, 160, 100, 0, '#5d6772');
    else if (kind === 'chuck3' || kind === 'chuck4') { ISO.cyl(Sc, 'x', [-60, 30, 60], 60, 75, '#4f5864', { seg: 48 }); ISO.cyl(Sc, 'x', [0, 30, 60], 90, 22, this.C.part, { seg: 32 }); const n = kind === 'chuck4' ? 4 : 3; for (let i = 0; i < n; i++) { const a = i * TAU / n + 0.6, yy = 30 + Math.cos(a) * 42, zz = 60 + Math.sin(a) * 42; ISO.box(Sc, 0, yy - 9, zz - 9, 22, yy + 9, zz + 9, this.C.clamp); } ISO.box(Sc, -100, -60, -20, 130, 120, 0, '#3a434d'); }
    else this.toIso(Sc, this.prims(kind, S, { grip: 5, jawH: 40 }), true);
    if (kind !== 'none' && !kind.startsWith('chuck')) { if (kind === 'vise' || kind === 'vise2' || kind === 'plate' || kind === 'vacuum') ISO.box(Sc, -S.y1, S.x0, S.z0, -S.y0, S.x1, S.z1, this.C.part); }
    ISO.draw(g, Sc, w, h);
    return (this._art[key] = cv.toDataURL('image/png'));
  }
};
// library cards + setup sheet use the new art
document.addEventListener('DOMContentLoaded', () => { if (typeof ART === 'undefined') return; const old = ART.fixture.bind(ART); ART.fixture = kind => { try { return `<img src="${FIX.art(kind)}" alt="" style="width:100%;height:auto;display:block">`; } catch (e) { return old(kind); } }; });
