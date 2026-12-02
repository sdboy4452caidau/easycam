// EasyCAM — STEP (ISO 10303-21): built-in importer for prismatic parts (planes, cylinders, cones; lines, circles, splines sampled)
// and faceted AP214 exporter. Runs fully in the page (no external WASM), so it works offline and inside the artifact sandbox.
'use strict';
const STEP = {
  parse(text) {
    const data = text.slice(text.indexOf('DATA;') + 5, text.lastIndexOf('ENDSEC')), E = new Map();
    const re = /#(\d+)\s*=\s*([\s\S]*?);\s*(?=#\d+\s*=|$)/g; let m;
    while ((m = re.exec(data))) { const body = m[2].trim(); const t = body.match(/^([A-Z0-9_]+)\s*\(/); E.set(+m[1], t ? { t: t[1], a: this.args(body.slice(t[0].length - 1)) } : { t: 'COMPLEX', raw: body }); }
    return E;
  },
  args(s) { // parse "( ... )" into nested arrays; refs as {r:n}
    let i = 0; const val = () => { while (s[i] === ' ' || s[i] === '\n' || s[i] === '\r') i++; const c = s[i];
      if (c === '(') { i++; const o = []; while (true) { while (/\s/.test(s[i])) i++; if (s[i] === ')') { i++; return o; } o.push(val()); while (/\s/.test(s[i])) i++; if (s[i] === ',') i++; } }
      if (c === "'") { let j = i + 1; while (j < s.length && !(s[j] === "'" && s[j + 1] !== "'")) j += s[j] === "'" ? 2 : 1; const v = s.slice(i + 1, j); i = j + 1; return v; }
      if (c === '#') { const mm = s.slice(i).match(/^#(\d+)/); i += mm[0].length; return { r: +mm[1] }; }
      if (c === '.') { const mm = s.slice(i).match(/^\.([A-Z_]+)\./); i += mm[0].length; return mm[1]; }
      if (c === '$' || c === '*') { i++; return null; }
      const mm = s.slice(i).match(/^[A-Z_]+\s*\(/); if (mm) { i += mm[0].length - 1; return { typed: mm[0].slice(0, -1).trim(), v: val() }; }
      const n = s.slice(i).match(/^[-+]?[\d.]+(E[-+]?\d+)?/i); i += n[0].length; return +n[0]; };
    return val();
  },
  import(text, name = 'step') {
    if (!/ISO-10303-21/.test(text)) return toast('Không phải file STEP', 'err');
    const E = this.parse(text), g = id => E.get(id?.r ?? id);
    const unit = /CONVERSION_BASED_UNIT\s*\(\s*'INCH'/i.test(text) ? 25.4 : /SI_UNIT\s*\(\s*\$\s*,\s*\.METRE\./.test(text) && !/\.MILLI\./.test(text) ? 1000 : 1;
    const pt = r => { const e = g(r); return e.a[1].map(v => v * unit); }, dir = r => { const e = g(r); const v = e.a[1]; const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    const ax = r => { const e = g(r), o = pt(e.a[1]), z = e.a[2] ? dir(e.a[2]) : [0, 0, 1]; let x = e.a[3] ? dir(e.a[3]) : (Math.abs(z[2]) < .9 ? [0, 0, 1] : [1, 0, 0]); const d = x[0] * z[0] + x[1] * z[1] + x[2] * z[2]; x = x.map((v, k) => v - d * z[k]); const l = Math.hypot(...x); x = x.map(v => v / l); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return { o, x, y, z }; };
    const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add3 = (a, b, s = 1) => a.map((v, k) => v + b[k] * s);
    const edgePts = (oe) => { // oriented edge → polyline (3D)
      const O = g(oe), ec = g(O.a[3]), fwd = O.a[4] !== 'F', v1 = pt(g(ec.a[1]).a[1]), v2 = pt(g(ec.a[2]).a[1]), cur = g(ec.a[3]), same = ec.a[4] !== 'F';
      let pts;
      if (cur.t === 'CIRCLE' || cur.t === 'ELLIPSE') { const A = ax(cur.a[1]), R = cur.a[2] * unit, R2 = cur.t === 'ELLIPSE' ? cur.a[3] * unit : R; const ang = p => { const d = sub(p, A.o); return Math.atan2(dot(d, A.y) / R2, dot(d, A.x) / R); };
        let a0 = ang(v1), a1 = ang(v2); if (!same) [a0, a1] = [a1, a0]; let sw = a1 - a0; while (sw <= 1e-9) sw += TAU; if (Math.hypot(...sub(v1, v2)) < 1e-6) sw = TAU; const n = Math.max(4, Math.ceil(sw / (TAU / 64)));
        pts = []; for (let k = 0; k <= n; k++) { const a = a0 + sw * k / n; pts.push(add3(add3(A.o, A.x, R * Math.cos(a)), A.y, R2 * Math.sin(a))); } if (!same) pts.reverse(); }
      else if (cur.t === 'B_SPLINE_CURVE_WITH_KNOTS' || cur.t === 'B_SPLINE_CURVE') { const cps = cur.a[2].map(r => pt(r)); pts = [v1, ...cps.slice(1, -1), v2]; if (!same) pts = [v1, ...cps.slice(1, -1).reverse(), v2]; }
      else pts = [v1, v2];
      if (!fwd) pts.reverse(); return pts;
    };
    const tris = []; let ok = 0, skip = {};
    for (const [, e] of E) {
      if (e.t === 'FACE') { try { e.a[1].forEach(b => { const B = g(b), L = g(B.a[1]); if (L?.t !== 'POLY_LOOP') return; const q = L.a[1].map(pt); for (let k = 1; k + 1 < q.length; k++) tris.push(...q[0], ...q[k], ...q[k + 1]); }); ok++; } catch (err) { skip['lỗi'] = (skip['lỗi'] || 0) + 1; } continue; }
      if (e.t !== 'ADVANCED_FACE' && e.t !== 'FACE_SURFACE') continue;
      try {
        const surf = g(e.a[2]), same = e.a[3] !== 'F';
        const loops = e.a[1].map(b => { const B = g(b), L = g(B.a[1]); if (L.t !== 'EDGE_LOOP') return null; let pts = []; L.a[1].forEach(oe => { const q = edgePts(oe); pts = pts.concat(pts.length ? q.slice(1) : q); }); if (pts.length > 1 && Math.hypot(...sub(pts[0], pts[pts.length - 1])) < 1e-6) pts.pop(); return { pts, outer: B.t === 'FACE_OUTER_BOUND', ori: B.a[2] !== 'F' }; }).filter(Boolean);
        if (!loops.length) continue;
        if (surf.t === 'PLANE') {
          const A = ax(surf.a[1]), to2 = p => { const d = sub(p, A.o); return new THREE.Vector2(dot(d, A.x), dot(d, A.y)); };
          let outer = loops.find(l => l.outer) || loops.reduce((a, b) => Math.abs(polyArea(b.pts.map(to2))) > Math.abs(polyArea(a.pts.map(to2))) ? b : a);
          const o2 = outer.pts.map(to2), holes = loops.filter(l => l !== outer).map(l => l.pts.map(to2));
          const all = [...outer.pts, ...loops.filter(l => l !== outer).flatMap(l => l.pts)];
          const fs = THREE.ShapeUtils.triangulateShape(o2, holes); const flip = (same ? 1 : -1) * (THREE.ShapeUtils.isClockWise(o2) ? -1 : 1) < 0;
          fs.forEach(([a, b, c]) => tris.push(...all[a], ...(flip ? all[c] : all[b]), ...(flip ? all[b] : all[c]))); ok++;
        } else if (surf.t === 'CYLINDRICAL_SURFACE' || surf.t === 'CONICAL_SURFACE') {
          const A = ax(surf.a[1]), R0 = surf.a[2] * unit, semi = surf.t === 'CONICAL_SURFACE' ? surf.a[3] * (Math.abs(surf.a[3]) > 6.3 ? DEG : 1) : 0;
          const prm = p => { const d = sub(p, A.o); return { th: Math.atan2(dot(d, A.y), dot(d, A.x)), h: dot(d, A.z) }; };
          const P3 = (th, h) => { const r = R0 + h * Math.tan(semi); return add3(add3(add3(A.o, A.z, h), A.x, r * Math.cos(th)), A.y, r * Math.sin(th)); };
          const pp = loops.flatMap(l => l.pts.map(prm)); let h0 = Math.min(...pp.map(q => q.h)), h1 = Math.max(...pp.map(q => q.h));
          // angular extent: unwrap the outer loop's angles
          const ths = pp.map(q => q.th).sort((a, b) => a - b); let gap = 0, gi = -1; for (let k = 0; k < ths.length; k++) { const d = (k + 1 < ths.length ? ths[k + 1] : ths[0] + TAU) - ths[k]; if (d > gap) { gap = d; gi = k; } }
          let t0, t1; if (gap < .3) { t0 = 0; t1 = TAU; } else { t0 = (gi + 1 < ths.length ? ths[gi + 1] : ths[0] + TAU); t1 = ths[gi] + TAU; if (t1 < t0) t1 += TAU; }
          const n = Math.max(2, Math.ceil((t1 - t0) / (TAU / 48))), out = (same ? 1 : -1);
          for (let k = 0; k < n; k++) { const a = t0 + (t1 - t0) * k / n, b = t0 + (t1 - t0) * (k + 1) / n, p1 = P3(a, h0), p2 = P3(b, h0), p3 = P3(b, h1), p4 = P3(a, h1); if (out > 0) tris.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4); else tris.push(...p1, ...p3, ...p2, ...p1, ...p4, ...p3); }
          ok++;
        } else skip[surf.t] = (skip[surf.t] || 0) + 1;
      } catch (err) { skip['lỗi'] = (skip['lỗi'] || 0) + 1; this.lastErr = err; }
    }
    if (!tris.length) return toast('Không dựng được mặt nào từ file STEP', 'err', 4000);
    const pos = tris.map(v => Math.round(v * 1e4) / 1e4);
    editSec('Nhập STEP', ['feats'], () => P.feats.push({ id: uid('f'), type: 'mesh', name: name.replace(/\.\w+$/, ''), pos, on: true }));
    const sk = Object.entries(skip).map(([k, v]) => `${k}×${v}`).join(', ');
    toast(`STEP: dựng ${ok} mặt (${pos.length / 9} tam giác)${unit !== 1 ? ` · đổi đơn vị ×${unit}` : ''}${sk ? ` · bỏ qua: ${sk}` : ''}`, sk ? 'info' : 'ok', 5000); M3.fit?.();
  },
  export() {
    const t = M3.ok ? M3.allTris() : null; if (!t || !t.length) return toast('Chưa có khối 3D để xuất STEP', 'err');
    const L = [], f = v => { let s = (+v).toFixed(5).replace(/0+$/, ''); if (s.endsWith('.')) s += '0'; return s; }; let n = 17; const id = () => ++n;
    const pts = new Map(), pid = (x, y, z) => { const k = `${f(x)},${f(y)},${f(z)}`; if (!pts.has(k)) { const i = id(); pts.set(k, i); L.push(`#${i}=CARTESIAN_POINT('',(${k}));`); } return pts.get(k); };
    const faces = [];
    for (let i = 0; i < t.length; i += 9) {
      const a = pid(t[i], t[i + 1], t[i + 2]), b = pid(t[i + 3], t[i + 4], t[i + 5]), c = pid(t[i + 6], t[i + 7], t[i + 8]); if (a === b || b === c || a === c) continue;
      const pl = id(); L.push(`#${pl}=POLY_LOOP('',(#${a},#${b},#${c}));`); const fb = id(); L.push(`#${fb}=FACE_OUTER_BOUND('',#${pl},.T.);`); const fc = id(); L.push(`#${fc}=FACE('',(#${fb}));`); faces.push(fc);
    }
    const sh = id(), br = id(), rp = id(), sd = id();
    L.push(`#${sh}=CLOSED_SHELL('',(${faces.map(x => '#' + x).join(',')}));`, `#${br}=FACETED_BREP('${ascii(P.name)}',#${sh});`, `#${rp}=FACETED_BREP_SHAPE_REPRESENTATION('',(#17,#${br}),#13);`, `#${sd}=SHAPE_DEFINITION_REPRESENTATION(#8,#${rp});`);
    const date = new Date().toISOString().slice(0, 19), nm = ascii(P.name || 'part').replace(/'/g, '');
    const head = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('EasyCAM faceted solid'),'2;1');
FILE_NAME('${nm}.stp','${date}',('Duc Nguyen'),('EasyCAM'),'EasyCAM by Duc Nguyen','EasyCAM','');
FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));
ENDSEC;
DATA;
#1=APPLICATION_CONTEXT('automotive design');
#2=APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#1);
#3=PRODUCT_CONTEXT('',#1,'mechanical');
#4=PRODUCT('${nm}','${nm}','',(#3));
#5=PRODUCT_DEFINITION_CONTEXT('part definition',#1,'design');
#6=PRODUCT_DEFINITION_FORMATION('','',#4);
#7=PRODUCT_DEFINITION('design','',#6,#5);
#8=PRODUCT_DEFINITION_SHAPE('','',#7);
#9=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));
#10=(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.));
#11=(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT());
#12=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),#9,'distance_accuracy_value','');
#13=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#12))GLOBAL_UNIT_ASSIGNED_CONTEXT((#9,#10,#11))REPRESENTATION_CONTEXT('',''));
#14=CARTESIAN_POINT('',(0.,0.,0.));
#15=DIRECTION('',(0.,0.,1.));
#16=DIRECTION('',(1.,0.,0.));
#17=AXIS2_PLACEMENT_3D('',#14,#15,#16);
`;
    saveFile(`${nm.replace(/\s+/g, '_')}.stp`, head + L.join('\n') + '\nENDSEC;\nEND-ISO-10303-21;\n', 'application/step');
  }
};
