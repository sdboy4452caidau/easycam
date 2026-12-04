// EasyCAM core: state, command pattern (undo/redo), geometry, entities, storage, theme
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
let _uid = 1;
const uid = (p = 'e') => p + Date.now().toString(36).slice(-4) + (_uid++).toString(36);
const fmt = (v, d = 3) => { if (!isFinite(v)) return '—'; let s = (+v).toFixed(d); if (s.includes('.')) s = s.replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2, DEG = Math.PI / 180;

const I18N = {"Vẽ 2D": "2D Sketch", "3D": "3D", "CAM": "CAM", "Auto": "Auto", "Mài": "Grinding", "Dao & Gá": "Tools & Fixtures", "Vật liệu": "Materials", "Xếp tấm": "Nesting", "Tính": "Calc", "NC": "NC", "Hướng dẫn": "Guide", "Thêm": "More", "Vẽ": "Draw", "Sửa": "Modify", "Ràng buộc": "Constraints", "Kích thước": "Dimensions", "Bắt điểm": "Snaps", "Xem & tệp": "View & file", "Chọn": "Select", "Kéo": "Pan", "Điểm": "Point", "Đoạn thẳng": "Line", "Đa tuyến": "Polyline", "Chữ nhật": "Rectangle", "Đường tròn": "Circle", "Cung 3 điểm": "3-point arc", "Đa giác": "Polygon", "Di chuyển": "Move", "Sao chép": "Copy", "Xoay": "Rotate", "Đối xứng": "Mirror", "Cắt tỉa": "Trim", "Kéo dài": "Extend", "Bo góc": "Fillet", "Song song": "Offset", "Phá khối": "Explode", "Xóa": "Delete", "Nằm ngang": "Horizontal", "Thẳng đứng": "Vertical", "Vuông góc": "Perpendicular", "Bằng nhau": "Equal", "Bỏ hết": "Clear all", "Thẳng": "Linear", "Bán kính": "Radius", "Đường kính": "Diameter", "Điểm cuối": "Endpoint", "Trung điểm": "Midpoint", "Tâm": "Center", "Giao điểm": "Intersection", "Góc phần tư": "Quadrant", "Lưới": "Grid", "Ortho (F8)": "Ortho (F8)", "Vừa màn": "Zoom fit", "Nhập DXF": "Import DXF", "Bản vẽ mới": "New drawing", "Cài đặt": "Settings", "Nhập tệp": "Import file", "Xuất DXF": "Export DXF", "Phác thảo": "Sketch", "Mặt XY": "XY plane", "Mặt XZ": "XZ plane", "Mặt YZ": "YZ plane", "Trên mặt chọn": "On picked face", "Tạo khối": "Features", "Đùn": "Extrude", "Cắt": "Cut", "Hiệu chỉnh": "Modify", "Bo tròn cạnh": "Fillet edge", "Vát mép": "Chamfer", "Xóa khối chọn": "Delete feature", "Hướng nhìn": "Views", "Trước": "Front", "Trên": "Top", "Phải": "Right", "Trực giao": "Orthographic", "Tệp 3D": "3D files", "Nhập STL/OBJ": "Import STL/OBJ", "Xuất STL": "Export STL", "Xuất OBJ": "Export OBJ", "Nhập STEP": "Import STEP", "Xuất STEP": "Export STEP", "Đường / đa giác": "Line / polygon", "Đa giác đều": "Regular polygon", "Lấy từ 2D": "From 2D", "Hoàn tất": "Finish", "Xong": "Done", "Hủy": "Cancel", "Đùn ngay": "Extrude now", "Cắt ngay": "Cut now", "Xoay ngay": "Revolve now", "Thiết lập": "Setup", "Phay mới": "New mill", "Tiện mới": "New lathe", "Dao": "Tools", "Đồ gá": "Fixtures", "Phay 2D": "2D milling", "Lỗ & ren": "Holes & threads", "Phay 3D": "3D milling", "Tiện": "Turning", "Đo": "Probing", "Chạy": "Run", "Tạo tất cả": "Generate all", "Mô phỏng": "Simulate", "Mô phỏng NC chọn": "Simulate selected", "Hiện chi tiết": "Show part", "Xuất NC": "Post NC", "Phay mặt": "Face", "Phay biên dạng": "2D Contour", "Phay hốc": "2D Pocket", "Phay thô tải đều": "2D Adaptive", "Phay vòng offset": "2D Offset", "Phay rãnh": "Slot", "Rãnh trochoid": "Trochoidal slot", "Chạy theo cạnh": "Trace", "Khắc": "Engrave", "Khắc V": "V-Carve", "Vát mép 2D": "2D Chamfer", "Hốc tròn": "Circular", "Phay ren": "Thread mill", "Khoan / taro": "Drill / tap", "Phay lỗ xoắn": "Helical bore", "Phay thô 3D": "3D Pocket", "Phay tinh 3D": "3D Finish", "Tiện mặt đầu": "Facing", "Tiện thô": "Profile rough", "Tiện tinh": "Profile finish", "Tiện rãnh": "Groove", "Tiện ren": "Threading", "Cắt đứt": "Part off", "Đo dò": "Probe", "Thư viện": "Library", "Thêm dao": "Add tool", "Xuất JSON": "Export JSON", "Về CAM": "Back to CAM", "Lọc dao": "Filter", "Tất cả": "All", "Phay": "Milling", "Khoan & ren": "Drill & thread", "Đặc biệt": "Special", "Chương trình": "Program", "Post lại": "Re-post", "Tải xuống": "Download", "Bộ hậu xử lý": "Post processor", "Thuộc tính": "Properties", "Lớp (Layer)": "Layers", "Phím tắt & nhập lệnh": "Shortcuts & input", "Cây lịch sử": "History tree", "Thông số khối": "Feature parameters", "Lựa chọn": "Selection", "Nguyên công": "Operations", "Thông số nguyên công": "Operation parameters", "Không gian làm việc": "Workspaces", "Ứng dụng": "App", "Tệp & dự án": "File & project", "Màu & giao diện": "Colours & UI", "Đồng bộ": "Sync", "Giới thiệu": "About", "Thu gọn": "Collapse", "Tính toán": "Calculators", "Thư viện dao": "Tool library"};
let LANG = (() => { try { return localStorage.getItem('easycam.lang') || 'vi'; } catch (e) { return 'vi'; } })();
const L = s => LANG === 'en' ? (I18N[s] || s) : s;

// ---------- page registry (full-screen workspaces) ----------
const PAGES = {};

// ---------- event bus ----------
const Bus = { h: {}, on(e, f) { (this.h[e] ||= []).push(f); }, emit(e, d) { (this.h[e] || []).forEach(f => { try { f(d); } catch (err) { console.error(err); } }); } };

// ---------- toast ----------
function toast(msg, kind = 'info', ms = 2800) {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.innerHTML = icon(kind === 'err' ? 'warn' : kind === 'ok' ? 'check' : 'info') + `<span>${esc(msg)}</span>`;
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

// ---------- geometry ----------
const V = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, s) => ({ x: a.x * s, y: a.y * s }), dot: (a, b) => a.x * b.x + a.y * b.y,
  cross: (a, b) => a.x * b.y - a.y * b.x, len: a => Math.hypot(a.x, a.y),
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y), norm: a => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; },
  perp: a => ({ x: -a.y, y: a.x }), lerp: (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }),
  rot: (p, c, a) => { const s = Math.sin(a), k = Math.cos(a), dx = p.x - c.x, dy = p.y - c.y; return { x: c.x + dx * k - dy * s, y: c.y + dx * s + dy * k }; },
  ang: (a, b) => Math.atan2(b.y - a.y, b.x - a.x), polar: (c, r, a) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }),
  eq: (a, b, e = 1e-6) => Math.abs(a.x - b.x) < e && Math.abs(a.y - b.y) < e
};
const normA = a => { a %= TAU; return a < 0 ? a + TAU : a; };
const sweepOf = (a0, a1) => { const s = normA(a1 - a0); return s < 1e-12 ? TAU : s; };
const onArc = (a, a0, a1, e = 1e-9) => normA(a - a0) <= sweepOf(a0, a1) + e;
function projSeg(p, a, b) { const d = V.sub(b, a), L = V.dot(d, d); let t = L ? V.dot(V.sub(p, a), d) / L : 0; return { t, p: V.add(a, V.mul(d, t)) }; }
function distSeg(p, a, b) { const r = projSeg(p, a, b); const t = clamp(r.t, 0, 1); return V.dist(p, V.add(a, V.mul(V.sub(b, a), t))); }
function lineLine(a, b, c, d) { // infinite lines; returns {p,t,u}
  const r = V.sub(b, a), s = V.sub(d, c), den = V.cross(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const t = V.cross(V.sub(c, a), s) / den, u = V.cross(V.sub(c, a), r) / den;
  return { p: V.add(a, V.mul(r, t)), t, u };
}
function lineCircle(a, b, c, r) { // returns [{p,t}]
  const d = V.sub(b, a), f = V.sub(a, c), A = V.dot(d, d), B = 2 * V.dot(f, d), C = V.dot(f, f) - r * r;
  let disc = B * B - 4 * A * C; if (disc < -1e-9 || A < 1e-18) return [];
  disc = Math.sqrt(Math.max(0, disc));
  const out = [(-B - disc) / (2 * A), (-B + disc) / (2 * A)].map(t => ({ t, p: V.add(a, V.mul(d, t)) }));
  return disc < 1e-12 ? [out[0]] : out;
}
function circleCircle(c1, r1, c2, r2) {
  const d = V.dist(c1, c2); if (d < 1e-12 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const m = V.add(c1, V.mul(V.sub(c2, c1), a / d)), o = V.mul(V.perp(V.norm(V.sub(c2, c1))), h);
  return h < 1e-12 ? [m] : [V.add(m, o), V.sub(m, o)];
}
function arcFrom3(p1, p2, p3) {
  const ax = p1.x, ay = p1.y, bx = p2.x, by = p2.y, cx = p3.x, cy = p3.y;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)); if (Math.abs(d) < 1e-12) return null;
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  const c = { x: ux, y: uy }, r = V.dist(c, p1);
  let a0 = V.ang(c, p1), a1 = V.ang(c, p3); const am = V.ang(c, p2);
  if (!onArc(am, a0, a1)) [a0, a1] = [a1, a0];
  return { c, r, a0: normA(a0), a1: normA(a1) };
}
function polyArea(pts) { let s = 0; for (let i = 0, n = pts.length; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; s += a.x * b.y - b.x * a.y; } return s / 2; }
function ptInPoly(p, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
function polyLen(pts, closed = true) { let s = 0; for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) s += V.dist(pts[i], pts[(i + 1) % pts.length]); return s; }
function simplify(pts, tol) { // Douglas-Peucker for closed loops
  if (pts.length < 4) return pts;
  const dp = (a, b) => { let md = 0, mi = -1; for (let i = a + 1; i < b; i++) { const d = distSeg(pts[i], pts[a], pts[b]); if (d > md) { md = d; mi = i; } } return md > tol ? [...dp(a, mi), ...dp(mi, b).slice(1)] : [pts[a], pts[b]]; };
  const pp = pts.concat([pts[0]]); const save = pts; pts = pp; const r = dp(0, pp.length - 1); pts = save; r.pop(); return r.length >= 3 ? r : save;
}
function arcPts(c, r, a0, a1, tol = 0.01, ccw = true) {
  const sw = sweepOf(a0, a1), step = 2 * Math.acos(clamp(1 - tol / Math.max(r, 1e-9), -1, 1)) || 0.1;
  const n = Math.max(2, Math.ceil(sw / Math.min(step, 0.26)));
  const o = []; for (let i = 0; i <= n; i++) o.push(V.polar(c, r, a0 + sw * i / n));
  return ccw ? o : o.reverse();
}

// ---------- entities ----------
const E = {
  arcEnds(e) { return [V.polar(e.c, e.r, e.a0), V.polar(e.c, e.r, e.a1)]; },
  prims(e) {
    switch (e.type) {
      case 'line': return [{ t: 's', a: e.p1, b: e.p2 }];
      case 'pline': { const o = [], n = e.pts.length; for (let i = 0; i < n - (e.closed ? 0 : 1); i++) o.push({ t: 's', a: e.pts[i], b: e.pts[(i + 1) % n], i }); return o; }
      case 'circle': return [{ t: 'c', c: e.c, r: e.r, full: true }];
      case 'arc': return [{ t: 'c', c: e.c, r: e.r, a0: e.a0, a1: e.a1 }];
      default: return [];
    }
  },
  primInter(p, q, ext = false) {
    const onP = (pr, pt, t) => pr.t === 's' ? (ext || (t >= -1e-9 && t <= 1 + 1e-9)) : (pr.full || onArc(V.ang(pr.c, pt), pr.a0, pr.a1, 1e-7));
    if (p.t === 's' && q.t === 's') { const r = lineLine(p.a, p.b, q.a, q.b); return r && onP(p, r.p, r.t) && r.u >= -1e-9 && r.u <= 1 + 1e-9 ? [r.p] : []; }
    if (p.t === 's' && q.t === 'c') return lineCircle(p.a, p.b, q.c, q.r).filter(o => onP(p, o.p, o.t) && onP(q, o.p)).map(o => o.p);
    if (p.t === 'c' && q.t === 's') return E.primInter(q, p).filter(pt => p.full || onArc(V.ang(p.c, pt), p.a0, p.a1, 1e-7));
    return circleCircle(p.c, p.r, q.c, q.r).filter(pt => onP(p, pt) && onP(q, pt));
  },
  inter(e1, e2) { const o = []; for (const p of E.prims(e1)) for (const q of E.prims(e2)) o.push(...E.primInter(p, q)); return o; },
  hit(e, p) {
    switch (e.type) {
      case 'point': return V.dist(p, e.p);
      case 'line': return distSeg(p, e.p1, e.p2);
      case 'pline': return Math.min(...E.prims(e).map(s => distSeg(p, s.a, s.b)));
      case 'circle': return Math.abs(V.dist(p, e.c) - e.r);
      case 'arc': { const a = V.ang(e.c, p); if (onArc(a, e.a0, e.a1)) return Math.abs(V.dist(p, e.c) - e.r); const [s, t] = E.arcEnds(e); return Math.min(V.dist(p, s), V.dist(p, t)); }
      case 'dim': { const g = Dim.geom(e); if (!g) return 1e9; return Math.min(distSeg(p, g.d1, g.d2), V.dist(p, g.tp) - 3 / View2.s); }
    }
    return 1e9;
  },
  snaps(e) { // {p,k:'end'|'mid'|'cen',ref}
    const id = e.id, o = [];
    switch (e.type) {
      case 'point': o.push({ p: e.p, k: 'end', ref: { id, k: 'p' } }); break;
      case 'line': o.push({ p: e.p1, k: 'end', ref: { id, k: 'p1' } }, { p: e.p2, k: 'end', ref: { id, k: 'p2' } }, { p: V.lerp(e.p1, e.p2, .5), k: 'mid' }); break;
      case 'pline': e.pts.forEach((p, i) => { o.push({ p, k: 'end', ref: { id, k: 'v' + i } }); const q = e.pts[(i + 1) % e.pts.length]; if (e.closed || i < e.pts.length - 1) o.push({ p: V.lerp(p, q, .5), k: 'mid' }); }); break;
      case 'circle': o.push({ p: e.c, k: 'cen', ref: { id, k: 'c' } }); [0, 1, 2, 3].forEach(i => o.push({ p: V.polar(e.c, e.r, i * Math.PI / 2), k: 'quad' })); break;
      case 'arc': { const [s, t] = E.arcEnds(e); o.push({ p: e.c, k: 'cen', ref: { id, k: 'c' } }, { p: s, k: 'end', ref: { id, k: 'a0' } }, { p: t, k: 'end', ref: { id, k: 'a1' } }, { p: V.polar(e.c, e.r, e.a0 + sweepOf(e.a0, e.a1) / 2), k: 'mid' }); break; }
    }
    return o;
  },
  ref(r) { // resolve associative ref
    if (!r) return null; if (r.p && !r.id) return r.p;
    const e = Doc.get(r.id); if (!e) return r.p || null;
    if (r.k === 'p') return e.p; if (r.k === 'p1') return e.p1; if (r.k === 'p2') return e.p2; if (r.k === 'c') return e.c;
    if (r.k === 'a0') return V.polar(e.c, e.r, e.a0); if (r.k === 'a1') return V.polar(e.c, e.r, e.a1);
    if (r.k[0] === 'v') return e.pts?.[+r.k.slice(1)] || r.p;
    return r.p || null;
  },
  xform(e, f, da = 0, mir = null) { // f: point->point; da: rotation angle; mir: mirror axis angle
    const n = clone(e);
    switch (n.type) {
      case 'point': n.p = f(n.p); break;
      case 'line': n.p1 = f(n.p1); n.p2 = f(n.p2); break;
      case 'pline': n.pts = n.pts.map(f); break;
      case 'circle': n.c = f(n.c); break;
      case 'arc': n.c = f(n.c); if (mir != null) { const a0 = 2 * mir - n.a1, a1 = 2 * mir - n.a0; n.a0 = normA(a0); n.a1 = normA(a1); } else { n.a0 = normA(n.a0 + da); n.a1 = normA(n.a1 + da); } break;
      case 'dim': n.refs = n.refs.map(r => ({ p: f(E.ref(r)) })); if (mir != null) n.off = -n.off; break;
    }
    return n;
  },
  bbox(e) {
    const B = { x0: 1e18, y0: 1e18, x1: -1e18, y1: -1e18 }, add = p => { B.x0 = Math.min(B.x0, p.x); B.y0 = Math.min(B.y0, p.y); B.x1 = Math.max(B.x1, p.x); B.y1 = Math.max(B.y1, p.y); };
    switch (e.type) {
      case 'point': add(e.p); break; case 'line': add(e.p1); add(e.p2); break; case 'pline': e.pts.forEach(add); break;
      case 'circle': add({ x: e.c.x - e.r, y: e.c.y - e.r }); add({ x: e.c.x + e.r, y: e.c.y + e.r }); break;
      case 'arc': arcPts(e.c, e.r, e.a0, e.a1, 0.05).forEach(add); break;
      case 'dim': { const g = Dim.geom(e); if (g) { add(g.d1); add(g.d2); add(g.tp); } break; }
    }
    return B;
  },
  label: { point: 'Điểm', line: 'Đoạn thẳng', pline: 'Đa tuyến', circle: 'Đường tròn', arc: 'Cung tròn', dim: 'Kích thước' }
};

// ---------- dimensions (associative, annotative) ----------
const UK = () => (typeof P !== 'undefined' && P && P.units === 'in') ? 25.4 : 1;
const Dim = {
  geom(d) {
    const s = View2.s || 1;
    if (d.kind === 'lin' && (d.axis === 'x' || d.axis === 'y')) { // horizontal / vertical dimension between two points
      const a = E.ref(d.refs[0]), b = E.ref(d.refs[1]); if (!a || !b) return null;
      const L0 = d.axis === 'x' ? b.x - a.x : b.y - a.y; if (Math.abs(L0) < 1e-9) return null;
      const u = d.axis === 'x' ? { x: Math.sign(L0), y: 0 } : { x: 0, y: Math.sign(L0) }, n = V.perp(u), s0 = V.dot(a, n) + d.off;
      const d1 = V.add(a, V.mul(n, s0 - V.dot(a, n))), d2 = V.add(b, V.mul(n, s0 - V.dot(b, n))), ext = 4 / s, gap = 3 / s, sa = Math.sign(s0 - V.dot(a, n)) || 1, sb = Math.sign(s0 - V.dot(b, n)) || 1;
      let ang = Math.atan2(u.y, u.x); if (ang > Math.PI / 2 + 1e-6 || ang <= -Math.PI / 2 + 1e-6) ang += Math.PI;
      const tp = V.add(V.lerp(d1, d2, .5), V.mul(n, sa * 9 / s));
      return { kind: 'lin', a, b, d1, d2, e1a: V.add(a, V.mul(n, sa * gap)), e1b: V.add(d1, V.mul(n, sa * ext)), e2a: V.add(b, V.mul(n, sb * gap)), e2b: V.add(d2, V.mul(n, sb * ext)), u, tp, ang, val: Math.abs(L0) };
    }
    if (d.kind === 'lin') {
      const a = E.ref(d.refs[0]), b = E.ref(d.refs[1]); if (!a || !b) return null;
      const L = V.dist(a, b); if (L < 1e-9) return null;
      const u = V.norm(V.sub(b, a)), n = V.perp(u);
      const d1 = V.add(a, V.mul(n, d.off)), d2 = V.add(b, V.mul(n, d.off));
      const ext = 4 / s, gap = 3 / s, sg = Math.sign(d.off) || 1;
      let ang = Math.atan2(u.y, u.x); if (ang > Math.PI / 2 + 1e-6 || ang <= -Math.PI / 2 + 1e-6) ang += Math.PI; // readable text
      const tp = V.add(V.lerp(d1, d2, .5), V.mul(n, sg * 9 / s));
      return { kind: 'lin', a, b, d1, d2, e1a: V.add(a, V.mul(n, sg * gap)), e1b: V.add(d1, V.mul(n, sg * ext)), e2a: V.add(b, V.mul(n, sg * gap)), e2b: V.add(d2, V.mul(n, sg * ext)), u, tp, ang, val: L };
    }
    const e = Doc.get(d.refs[0]?.id); if (!e || !e.r) return null;
    const dir = { x: Math.cos(d.ang || 0.7), y: Math.sin(d.ang || 0.7) }, c = e.c;
    const d2 = V.add(c, V.mul(dir, e.r)), d1 = d.kind === 'dia' ? V.sub(c, V.mul(dir, e.r)) : c;
    const out = V.add(d2, V.mul(dir, 18 / s));
    let ang = d.ang || 0.7; if (Math.cos(ang) < 0) ang += Math.PI;
    return { kind: d.kind, d1, d2, out, u: dir, tp: V.add(out, V.mul(dir, 18 / s)), ang, val: d.kind === 'dia' ? e.r * 2 : e.r };
  },
  text(d, g) {
    const pre = d.kind === 'rad' ? 'R' : d.kind === 'dia' ? 'Ø' : '';
    let t = (d.n > 1 ? d.n + '× ' : '') + pre + (P.units === 'in' ? fmt(g.val / 25.4, 3) : fmt(g.val, 2));
    const k = P.units === 'in' ? 25.4 : 1, dg = k > 1 ? 4 : 3; if (d.tolU || d.tolL) t += (Math.abs((+d.tolU || 0) + (+d.tolL || 0)) < 1e-9 ? ' ±' + fmt(Math.abs(d.tolU || 0) / k, dg) : ` +${fmt((d.tolU || 0) / k, dg)}/${fmt((d.tolL || 0) / k, dg)}`);
    return d.textOverride || t;
  }
};

// ---------- project ----------
const LT = { solid: [], dashed: [8, 5], center: [16, 4, 3, 4], hidden: [4, 3] };
function sampleProject() {
  const L = id => id;
  const ents = [];
  const add = e => { e.id = uid(); ents.push(e); return e; };
  const W = 100, H = 60;
  const o = add({ type: 'pline', layer: 'L1', pts: [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], closed: true });
  // rounded pocket 56 x 26 r6 centered
  const px = 22, py = 17, pw = 56, ph = 26, r = 6;
  const pl = add({ type: 'line', layer: 'L1', p1: { x: px + r, y: py }, p2: { x: px + pw - r, y: py } });
  add({ type: 'arc', layer: 'L1', c: { x: px + pw - r, y: py + r }, r, a0: -Math.PI / 2 + TAU, a1: 0 });
  add({ type: 'line', layer: 'L1', p1: { x: px + pw, y: py + r }, p2: { x: px + pw, y: py + ph - r } });
  add({ type: 'arc', layer: 'L1', c: { x: px + pw - r, y: py + ph - r }, r, a0: 0, a1: Math.PI / 2 });
  add({ type: 'line', layer: 'L1', p1: { x: px + pw - r, y: py + ph }, p2: { x: px + r, y: py + ph } });
  add({ type: 'arc', layer: 'L1', c: { x: px + r, y: py + ph - r }, r, a0: Math.PI / 2, a1: Math.PI });
  add({ type: 'line', layer: 'L1', p1: { x: px, y: py + ph - r }, p2: { x: px, y: py + r } });
  add({ type: 'arc', layer: 'L1', c: { x: px + r, y: py + r }, r, a0: Math.PI, a1: Math.PI * 1.5 });
  const holes = [[8, 8], [92, 8], [92, 52], [8, 52]].map(([x, y]) => add({ type: 'circle', layer: 'L1', c: { x, y }, r: 3.4 }));
  add({ type: 'line', layer: 'L2', p1: { x: -6, y: 30 }, p2: { x: 106, y: 30 } });
  add({ type: 'line', layer: 'L2', p1: { x: 50, y: -6 }, p2: { x: 50, y: 66 } });
  add({ type: 'dim', layer: 'L3', kind: 'lin', refs: [{ id: o.id, k: 'v0' }, { id: o.id, k: 'v1' }], off: -12 });
  add({ type: 'dim', layer: 'L3', kind: 'lin', refs: [{ id: o.id, k: 'v1' }, { id: o.id, k: 'v2' }], off: -12 });
  add({ type: 'dim', layer: 'L3', kind: 'dia', refs: [{ id: holes[2].id }], ang: 0.8, tolU: 0.05, tolL: -0.05 });
  add({ type: 'dim', layer: 'L3', kind: 'lin', refs: [{ id: pl.id, k: 'p1' }, { id: pl.id, k: 'p2' }], off: 7 });
  const sk = (loops) => ({ plane: 'XY', o: { x: 0, y: 0, z: 0 }, loops });
  const rr = []; // rounded rect polygon
  [[px + pw - r, py + r, -90], [px + pw - r, py + ph - r, 0], [px + r, py + ph - r, 90], [px + r, py + r, 180]].forEach(([cx, cy, a]) => { for (let i = 0; i <= 8; i++) { const t = (a + i * 90 / 8) * DEG; rr.push({ x: +(cx + r * Math.cos(t)).toFixed(4), y: +(cy + r * Math.sin(t)).toFixed(4) }); } });
  const feats = [
    { id: uid('f'), type: 'extrude', name: 'Đế 100×60', sketch: sk([{ pts: [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }] }]), dist: 12, dir: -1, fillet: 0, chamfer: 0, on: true },
    { id: uid('f'), type: 'cut', name: 'Hốc 56×26', sketch: sk([{ pts: rr }]), dist: 5, dir: -1, fillet: 0, chamfer: 0, on: true },
    { id: uid('f'), type: 'cut', name: 'Lỗ Ø6.8 ×4', sketch: sk([[8, 8], [92, 8], [92, 52], [8, 52]].map(([x, y]) => ({ circle: { c: { x, y }, r: 3.4 } }))), dist: 12, dir: -1, fillet: 0, chamfer: 0, on: true }
  ];
  const tools = defaultTools();
  const setup = newSetup('mill');
  setup.ops = [
    newOp('face', setup, tools), newOp('pocket', setup, tools), newOp('contour', setup, tools), newOp('drill', setup, tools)
  ];
  setup.ops[1].picks = { src: 'loops', sel: 'pocket' };
  setup.ops[2].picks = { src: 'loops', sel: 'outer' }; setup.ops[2].bot = { ref: 'mt', off: -6 };
  setup.ops[3].picks = { src: 'holes' };
  const turn = newSetup('turn'); turn.name = 'Thiết lập 2 · Tiện';
  turn.ops = ['t_face', 't_rough', 't_finish', 't_groove', 't_thread', 't_part'].map(k => newOp(k, turn, tools));
  return {
    v: 1, name: 'Tấm đế mẫu', units: (()=>{try{return localStorage.getItem('easycam.units')||'in'}catch(e){return 'in'}})(),
    layers: [
      { id: 'L0', name: '0', color: '#c9d2dc', lw: 1, lt: 'solid', vis: true, lock: false },
      { id: 'L1', name: 'Biên dạng', color: '#4fc3ff', lw: 1.6, lt: 'solid', vis: true, lock: false },
      { id: 'L2', name: 'Đường tâm', color: '#8a96a3', lw: 1, lt: 'center', vis: true, lock: false },
      { id: 'L3', name: 'Kích thước', color: '#f2b45a', lw: 1, lt: 'solid', vis: true, lock: false },
      { id: 'L4', name: 'Nét khuất', color: '#b38cff', lw: 1, lt: 'hidden', vis: true, lock: false }
    ],
    cur: 'L1', ents, cons: [], feats, tools, setups: [setup, turn], cs: setup.id,
    turnProfile: [{ z: 0, r: 0 }, { z: 0, r: 9 }, { z: -2, r: 11 }, { z: -18, r: 11 }, { z: -18, r: 14 }, { z: -30, r: 14 }, { z: -34, r: 18 }, { z: -48, r: 18 }]
  };
}
function emptyProject() { const p = sampleProject(); p.name = 'Dự án mới'; p.ents = []; p.feats = []; p.cons = []; p.setups.forEach(s => s.ops = []); delete p.turnProfile; return p; }

let P = null;
const Doc = {
  map: new Map(),
  reindex() { this.map = new Map(P.ents.map(e => [e.id, e])); },
  get(id) { return this.map.get(id); },
  layer(id) { return P.layers.find(l => l.id === id) || P.layers[0]; }
};

// ---------- Command pattern ----------
class Command { constructor(label) { this.label = label; } execute() { } undo() { } }
class EntityCommand extends Command { // diff of entity states: before/after maps id -> entity|null
  constructor(label, before, after, consB, consA) { super(label); this.b = before; this.a = after; this.cb = consB; this.ca = consA; }
  apply(state, cons) {
    for (const [id, e] of Object.entries(state)) {
      const i = P.ents.findIndex(x => x.id === id);
      if (e === null) { if (i >= 0) P.ents.splice(i, 1); }
      else if (i >= 0) P.ents[i] = clone(e); else P.ents.push(clone(e));
    }
    if (cons) P.cons = clone(cons);
    Doc.reindex();
  }
  execute() { this.apply(this.a, this.ca); }
  undo() { this.apply(this.b, this.cb); }
}
class SectionCommand extends Command { // snapshot of project sections (3D features, CAM, layers…)
  constructor(label, keys, b, a) { super(label); this.keys = keys; this.b = b; this.a = a; }
  execute() { this.keys.forEach(k => P[k] = JSON.parse(this.a[k])); Doc.reindex(); }
  undo() { this.keys.forEach(k => P[k] = JSON.parse(this.b[k])); Doc.reindex(); }
}
const History = {
  u: [], r: [],
  push(c) { this.u.push(c); if (this.u.length > 300) this.u.shift(); this.r = []; changed(c); },
  run(c) { c.execute(); this.push(c); },
  undo() { const c = this.u.pop(); if (!c) return toast('Không còn gì để hoàn tác'); c.undo(); this.r.push(c); changed(c); toast('Hoàn tác: ' + c.label); },
  redo() { const c = this.r.pop(); if (!c) return toast('Không còn gì để làm lại'); c.execute(); this.u.push(c); changed(c); toast('Làm lại: ' + c.label); }
};
// wrap a mutation of 2D entities into an undoable command (with constraint solve)
function edit2D(label, fn) {
  const before = new Map(P.ents.map(e => [e.id, JSON.stringify(e)])); const cb = JSON.stringify(P.cons);
  fn(); Doc.reindex(); Solver.solve(); Doc.reindex();
  const after = new Map(P.ents.map(e => [e.id, JSON.stringify(e)]));
  const b = {}, a = {}; let n = 0;
  for (const [id, s] of before) { const t = after.get(id); if (t !== s) { b[id] = JSON.parse(s); a[id] = t ? JSON.parse(t) : null; n++; } }
  for (const [id, t] of after) if (!before.has(id)) { b[id] = null; a[id] = JSON.parse(t); n++; }
  const ca = JSON.stringify(P.cons);
  if (!n && ca === cb) return false;
  History.push(new EntityCommand(label, b, a, ca !== cb ? JSON.parse(cb) : null, ca !== cb ? JSON.parse(ca) : null));
  return true;
}
function editSec(label, keys, fn) {
  const b = {}, a = {}; keys.forEach(k => b[k] = JSON.stringify(P[k]));
  const r = fn(); keys.forEach(k => a[k] = JSON.stringify(P[k]));
  if (keys.some(k => a[k] !== b[k])) History.push(new SectionCommand(label, keys, b, a));
  return r;
}
let _saveT = 0;
function changed(c) {
  Bus.emit('change', c);
  clearTimeout(_saveT); _saveT = setTimeout(() => { try { localStorage.setItem('easycam.project', JSON.stringify(P)); } catch (e) { } }, 600);
}

// ---------- constraint solver (parametric 2D: parallel/perpendicular/horizontal/vertical/equal) ----------
const Solver = {
  solve() {
    if (!P.cons.length) return;
    P.cons = P.cons.filter(c => Doc.get(c.a) && (!c.b || Doc.get(c.b)));
    for (let it = 0; it < 8; it++) {
      let worst = 0;
      for (const c of P.cons) {
        const A = Doc.get(c.a), B = c.b ? Doc.get(c.b) : null;
        if (!A || A.type !== 'line') continue;
        const angA = V.ang(A.p1, A.p2);
        let target = null, line = A, len = null;
        if (c.type === 'hor') target = Math.abs(Math.cos(angA)) >= 0 ? (Math.cos(angA) >= 0 ? 0 : Math.PI) : 0;
        else if (c.type === 'ver') target = Math.sin(angA) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        else if (B && B.type === 'line') {
          line = B; const angB = V.ang(B.p1, B.p2);
          if (c.type === 'par') target = angA + Math.round((angB - angA) / Math.PI) * Math.PI;
          else if (c.type === 'perp') target = angA + Math.PI / 2 + Math.round((angB - angA - Math.PI / 2) / Math.PI) * Math.PI;
          else if (c.type === 'eq') { target = angB; len = V.dist(A.p1, A.p2); }
        }
        if (target == null) continue;
        const cur = V.ang(line.p1, line.p2), L = len ?? V.dist(line.p1, line.p2);
        const err = Math.abs(Math.atan2(Math.sin(target - cur), Math.cos(target - cur))) + (len != null ? Math.abs(L - V.dist(line.p1, line.p2)) : 0);
        if (err < 1e-9) continue; worst = Math.max(worst, err);
        const old = { ...line.p2 }; line.p2 = V.polar(line.p1, L, target);
        // keep connectivity: endpoints that coincided with the moved one follow it
        for (const e of P.ents) {
          if (e === line) continue;
          if (e.type === 'line') { if (V.eq(e.p1, old, 1e-5)) e.p1 = { ...line.p2 }; if (V.eq(e.p2, old, 1e-5)) e.p2 = { ...line.p2 }; }
          if (e.type === 'pline') e.pts = e.pts.map(p => V.eq(p, old, 1e-5) ? { ...line.p2 } : p);
        }
      }
      if (worst < 1e-9) break;
    }
  }
};

// ---------- loops / chains from 2D geometry ----------
function chainsFrom(ents, tol = 0.01) {
  const loops = [], open = [];
  const segs = [];
  for (const e of ents) {
    if (e.type === 'circle') loops.push({ pts: arcPts(e.c, e.r, 0, TAU, tol).slice(0, -1), circle: { c: e.c, r: e.r }, ids: [e.id] });
    else if (e.type === 'pline' && e.closed) loops.push({ pts: e.pts.map(p => ({ ...p })), ids: [e.id] });
    else if (e.type === 'pline') segs.push({ pts: e.pts.map(p => ({ ...p })), id: e.id });
    else if (e.type === 'line') segs.push({ pts: [e.p1, e.p2], id: e.id });
    else if (e.type === 'arc') segs.push({ pts: arcPts(e.c, e.r, e.a0, e.a1, tol), id: e.id });
  }
  const used = new Set(), key = p => Math.round(p.x / 1e-3) + ',' + Math.round(p.y / 1e-3);
  const near = (a, b) => V.dist(a, b) < 1e-3;
  for (let i = 0; i < segs.length; i++) {
    if (used.has(i)) continue; used.add(i);
    let chain = segs[i].pts.slice(), ids = [segs[i].id], grown = true;
    while (grown) {
      grown = false;
      for (let j = 0; j < segs.length; j++) {
        if (used.has(j)) continue; const s = segs[j].pts, h = chain[0], t = chain[chain.length - 1];
        if (near(t, s[0])) chain = chain.concat(s.slice(1));
        else if (near(t, s[s.length - 1])) chain = chain.concat(s.slice(0, -1).reverse());
        else if (near(h, s[s.length - 1])) chain = s.slice(0, -1).concat(chain);
        else if (near(h, s[0])) chain = s.slice(1).reverse().concat(chain);
        else continue;
        used.add(j); ids.push(segs[j].id); grown = true;
      }
    }
    if (chain.length > 2 && near(chain[0], chain[chain.length - 1])) loops.push({ pts: chain.slice(0, -1), ids });
    else open.push({ pts: chain, ids });
  }
  // nesting depth (even = outer)
  loops.forEach(l => { l.area = Math.abs(polyArea(l.pts)); });
  loops.forEach(l => { l.depth = loops.filter(o => o !== l && o.area > l.area && ptInPoly(l.pts[0], o.pts)).length; });
  return { loops, open };
}

// ---------- theme ----------
const THEMES = {
  Cobalt: '#3d8bff', 'Coolant': '#12c2a3', 'Titan': '#a77bff', 'Ruby': '#ff4d6d', 'Lime': '#8bd450', 'Tangerine': '#ff7a2f', 'Sky': '#2bb8ff', 'Steel': '#9aa7b4'
};
// giao diện mẫu — palettes per mode; 'shop' follows MINI CAM's graphite + orange look
const VARS = ['--bg', '--panel', '--panel2', '--panel3', '--line', '--ink', '--mut', '--canvas', '--grid', '--grid2', '--acc2', '--font', '--shadow'];
const SKINS = {
  pendant: { n: 'Bảng điều khiển', d: 'Mặc định EasyCAM: than chì, nhấn xanh cobalt', mode: 'dark', acc: '#3d8bff', cut: '#3d8bff', rapid: '#ff8a3d', radius: 12, v: {} },
  shop: { n: 'Xưởng (MiniCAM)', d: 'Than chì ấm, nhấn cam, tab màu, chữ Barlow', mode: 'dark', acc: '#ff6a13', cut: '#2f6bff', rapid: '#ff6a13', radius: 14,
    v: { dark: { '--bg': '#0f1215', '--panel': '#181c20', '--panel2': '#1f2429', '--panel3': '#262c32', '--line': '#2b3137', '--ink': '#e9edf0', '--mut': '#97a1aa', '--canvas': '#0c0f12', '--grid': '#151a1f', '--grid2': '#20262c', '--acc2': '#2f6bff', '--font': 'Barlow,"Be Vietnam Pro",system-ui,sans-serif' },
         light: { '--bg': '#eef0f1', '--panel': '#ffffff', '--panel2': '#f6f7f8', '--panel3': '#eceef0', '--line': '#d9dde1', '--ink': '#14181c', '--mut': '#5b646c', '--canvas': '#fbfcfc', '--grid': '#eef1f3', '--grid2': '#dfe4e8', '--acc2': '#2457d6', '--font': 'Barlow,"Be Vietnam Pro",system-ui,sans-serif' } } },
  blue: { n: 'Bản vẽ kỹ thuật', d: 'Nền giấy sáng, nét xanh bản vẽ — dễ đọc ngoài xưởng', mode: 'light', acc: '#2457d6', cut: '#2457d6', rapid: '#e0471b', radius: 10,
    v: { light: { '--bg': '#e8edf3', '--panel': '#ffffff', '--panel2': '#f3f6fa', '--panel3': '#e6ecf3', '--line': '#cfd9e4', '--ink': '#0f1c2b', '--mut': '#4f6074', '--canvas': '#f7fafd', '--grid': '#e3ebf4', '--grid2': '#c9d7e6', '--acc2': '#0f9d8a', '--font': 'Barlow,"Be Vietnam Pro",system-ui,sans-serif' },
         dark: { '--bg': '#0b1a2e', '--panel': '#10243d', '--panel2': '#14304f', '--panel3': '#183a5e', '--line': '#24496f', '--ink': '#e6f0fb', '--mut': '#93abc6', '--canvas': '#0a1b31', '--grid': '#11294a', '--grid2': '#1a3a63', '--acc2': '#5fd1ff', '--font': 'Barlow,"Be Vietnam Pro",system-ui,sans-serif' } } },
  cnc: { n: 'Màn hình CNC', d: 'Đen tuyền, chữ máy, nhấn vàng như bảng Fanuc', mode: 'dark', acc: '#ffc400', cut: '#ffc400', rapid: '#33d17a', radius: 6,
    v: { dark: { '--bg': '#050607', '--panel': '#0d0f11', '--panel2': '#14171a', '--panel3': '#1b1f23', '--line': '#262b30', '--ink': '#f1f3f4', '--mut': '#9aa3ab', '--canvas': '#030405', '--grid': '#0c1013', '--grid2': '#161c21', '--acc2': '#33d17a', '--font': 'Inter,"Be Vietnam Pro",system-ui,sans-serif' },
         light: { '--bg': '#e4e6e8', '--panel': '#ffffff', '--panel2': '#f1f2f3', '--panel3': '#e6e8ea', '--line': '#c9cdd1', '--ink': '#0d0f11', '--mut': '#545b62', '--canvas': '#fafafa', '--grid': '#eceeef', '--grid2': '#d6dadd', '--acc2': '#14833f', '--font': 'Inter,"Be Vietnam Pro",system-ui,sans-serif' } } },
  glass: { n: 'Kính mờ', d: 'Thanh trong suốt mờ, nền ánh màu — đẹp trên máy tính', mode: 'dark', acc: '#12c2a3', cut: '#12c2a3', rapid: '#ff8a3d', radius: 16,
    v: { dark: { '--bg': '#0a0f14', '--panel': '#121a22', '--panel2': '#18222c', '--line': '#263340', '--acc2': '#7c5cff', '--font': 'Inter,"Be Vietnam Pro",system-ui,sans-serif' }, light: { '--bg': '#eef3f6', '--acc2': '#7c5cff', '--font': 'Inter,"Be Vietnam Pro",system-ui,sans-serif' } } },
  hc: { n: 'Tương phản cao', d: 'Đen/trắng rõ, viền dày, chữ to — đeo găng, nắng gắt', mode: 'light', acc: '#0047ff', cut: '#0047ff', rapid: '#d40000', radius: 8,
    v: { light: { '--bg': '#ffffff', '--panel': '#ffffff', '--panel2': '#f2f2f2', '--panel3': '#e6e6e6', '--line': '#111111', '--ink': '#000000', '--mut': '#333333', '--canvas': '#ffffff', '--grid': '#eeeeee', '--grid2': '#cccccc', '--acc2': '#007a3d' },
         dark: { '--bg': '#000000', '--panel': '#000000', '--panel2': '#111111', '--panel3': '#1c1c1c', '--line': '#ffffff', '--ink': '#ffffff', '--mut': '#e0e0e0', '--canvas': '#000000', '--grid': '#141414', '--grid2': '#333333', '--acc2': '#00e676' } } }
};
const Theme = {
  s: { skin: 'glass', mode: 'dark', acc: '#12c2a3', canvas: 'auto', radius: 16, density: 'touch', cut: '#12c2a3', rapid: '#ff8a3d' },
  useSkin(k) { const S = SKINS[k]; if (!S) return; Object.assign(this.s, { skin: k, mode: S.mode, acc: S.acc, cut: S.cut, rapid: S.rapid, radius: S.radius }); this.apply(); this.save(); },
  preview(k) {
    const S = SKINS[k], md = S.mode, base = md === 'light' ? { '--bg': '#e9edf1', '--panel': '#ffffff', '--panel2': '#f3f6f8', '--line': '#dbe2e8', '--ink': '#131a21', '--mut': '#5b6875', '--canvas': '#fbfcfd' } : { '--bg': '#0c1014', '--panel': '#141a20', '--panel2': '#1a2129', '--line': '#26313b', '--ink': '#e8edf2', '--mut': '#8b98a6', '--canvas': '#0a0e12' }, v = { ...base, ...(S.v[md] || {}) }, a = S.acc, r = Math.min(S.radius, 10) / 2;
    const tabs = k === 'shop' ? ['#2457d6', '#7c5cff', '#ff6a13', '#1c9b5f'] : [a, v['--mut'], v['--mut'], v['--mut']];
    return `<svg viewBox="0 0 160 100" aria-hidden="true"><rect width="160" height="100" fill="${v['--bg']}"/><rect x="0" y="0" width="160" height="14" fill="${v['--panel']}"/><rect x="5" y="3.5" width="7" height="7" rx="2" fill="${a}"/><rect x="15" y="5" width="28" height="4" rx="1.5" fill="${v['--ink']}"/><rect x="128" y="3.5" width="12" height="7" rx="2" fill="none" stroke="${a}" stroke-width=".8"/><rect x="143" y="3.5" width="12" height="7" rx="2" fill="${v['--panel2']}"/>
      <rect x="5" y="18" width="98" height="64" rx="${r}" fill="${v['--canvas']}" stroke="${v['--line']}" stroke-width=".6"/><rect x="20" y="30" width="66" height="40" fill="none" stroke="${a}" stroke-width="1.6"/><circle cx="30" cy="40" r="4" fill="none" stroke="${S.cut}" stroke-width="1"/><circle cx="76" cy="60" r="4" fill="none" stroke="${S.cut}" stroke-width="1"/><path d="M40 50h26" stroke="${S.rapid}" stroke-dasharray="2 1.5" stroke-width="1"/>
      <rect x="107" y="18" width="48" height="64" rx="${r}" fill="${v['--panel']}" stroke="${v['--line']}" stroke-width=".6"/><rect x="111" y="23" width="26" height="3.5" rx="1" fill="${v['--ink']}"/><rect x="111" y="31" width="40" height="7" rx="${r / 2}" fill="${v['--panel2']}"/><rect x="111" y="41" width="40" height="7" rx="${r / 2}" fill="${v['--panel2']}"/><rect x="111" y="70" width="40" height="8" rx="${r / 2}" fill="${a}"/>
      <rect x="0" y="86" width="160" height="14" fill="${v['--panel']}"/>${tabs.map((c, i) => `<rect x="${14 + i * 36}" y="88.5" width="14" height="9" rx="3" fill="${c}" opacity="${k === 'shop' || i === 0 ? 1 : .35}"/>`).join('')}</svg>`;
  },
  load() { try { Object.assign(this.s, JSON.parse(localStorage.getItem('easycam.theme') || '{}')); if (!localStorage.getItem('easycam.studio1')) { localStorage.setItem('easycam.studio1', '1'); localStorage.setItem('easycam.fanuc1', '1'); const S = SKINS.glass; Object.assign(this.s, { skin: 'glass', mode: 'dark', acc: S.acc, cut: S.cut, rapid: S.rapid, radius: S.radius }); this.save(); try { const c = JSON.parse(localStorage.getItem('easycam.cfg') || '{}'); c.dlay = 'mirror'; localStorage.setItem('easycam.cfg', JSON.stringify(c)); if (typeof CFG !== 'undefined') CFG.dlay = 'mirror'; } catch (e) { } } } catch (e) { } this.apply(); },
  save() { try { localStorage.setItem('easycam.theme', JSON.stringify(this.s)); } catch (e) { } },
  apply() {
    const r = document.documentElement, s = this.s;
    const mode = s.mode === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : s.mode;
    r.dataset.theme = mode; r.dataset.density = s.density; r.dataset.skin = s.skin || 'pendant';
    const sv = (SKINS[s.skin] || SKINS.pendant).v[mode] || {}; VARS.forEach(k => { if (sv[k]) r.style.setProperty(k, sv[k]); else r.style.removeProperty(k); });
    r.style.setProperty('--acc', s.acc); r.style.setProperty('--rad', s.radius + 'px');
    r.style.setProperty('--cut', s.cut); r.style.setProperty('--rapid', s.rapid);
    Bus.emit('theme');
  },
  css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
};

// ---------- file helpers ----------
let Downloads = null;
async function saveFile(name, text, mime = 'text/plain') {
  try {
    if (Downloads) { await Downloads.save({ filename: name, data: new Blob([text], { type: mime }) }); toast('Đã lưu ' + name, 'ok'); return; }
  } catch (e) { if (e?.name !== 'AbortError') console.warn(e); }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Đang tải ' + name + ' — nếu không thấy, dùng nút Sao chép', 'info', 3600);
  } catch (e) { toast('Trình xem chặn tải file. Dùng nút Sao chép.', 'err'); }
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Đã sao chép', 'ok'); } catch (e) { toast('Không sao chép được', 'err'); } }
function pickFile(accept, cb, binary = false) {
  const inp = $('#fileIn'); inp.accept = accept; inp.value = '';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => cb(r.result, f.name); binary ? r.readAsArrayBuffer(f) : r.readAsText(f); };
  inp.click();
}
