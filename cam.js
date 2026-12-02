// EasyCAM — CAM: tools, setups, operations, toolpath generation (distance-field offsetting), checks and post processors
'use strict';
const TOOL_TYPES = {
  flat: 'Dao phay ngón đầu bằng', ball: 'Dao phay cầu', bull: 'Dao phay bo góc (bull-nose)', face: 'Dao phay mặt', chamfer: 'Dao vát mép / V-bit', drill: 'Mũi khoan', spot: 'Mũi khoan tâm', tap: 'Mũi taro', threadmill: 'Dao phay ren', bore: 'Dao doa / bar móc lỗ', tslot: 'Dao phay rãnh T', dovetail: 'Dao phay đuôi én', lollipop: 'Dao phay cầu cổ dài', probe: 'Đầu dò', turn: 'Dao tiện ngoài', groove: 'Dao tiện rãnh', lthread: 'Dao tiện ren', part: 'Dao cắt đứt', lbore: 'Dao tiện lỗ'
};
const LATHE_TYPES = ['turn', 'groove', 'lthread', 'part', 'lbore'];
function defaultTools() {
  const t = (num, type, name, o) => ({ id: uid('t'), num, type, name, d: 10, cr: 0, ang: 0, fl: 20, sd: 10, oal: 75, stick: 40, z: 3, pitch: 0, holder: 'BT40 ER32', coat: 'TiAlN', mat: 'Carbide', rpm: 8000, feed: 1200, plunge: 300, ...o });
  return [
    t(1, 'face', 'Dao phay mặt Ø50', { d: 50, fl: 6, sd: 22, oal: 50, stick: 45, z: 5, holder: 'BT40 Shell mill', coat: 'Insert', rpm: 3000, feed: 1500, plunge: 400 }),
    t(2, 'flat', 'Phay ngón Ø10 3F', { d: 10, fl: 22, sd: 10, oal: 72, stick: 35, rpm: 8000, feed: 1200 }),
    t(3, 'flat', 'Phay ngón Ø6 3F', { d: 6, fl: 16, sd: 6, oal: 57, stick: 28, rpm: 10000, feed: 900 }),
    t(4, 'ball', 'Phay cầu Ø6 2F', { d: 6, cr: 3, fl: 12, sd: 6, oal: 57, z: 2, rpm: 12000, feed: 1500, coat: 'AlTiN' }),
    t(5, 'bull', 'Bull-nose Ø8 R1', { d: 8, cr: 1, fl: 20, sd: 8, oal: 63, z: 4, rpm: 9000, feed: 1400 }),
    t(6, 'chamfer', 'Vát mép 90° Ø10', { d: 10, ang: 90, fl: 5, sd: 10, oal: 60, z: 4, rpm: 7000, feed: 800, coat: 'TiN' }),
    t(7, 'spot', 'Khoan tâm Ø6 90°', { d: 6, ang: 90, fl: 4, sd: 6, oal: 50, z: 2, rpm: 3000, feed: 300, coat: 'TiN' }),
    t(8, 'drill', 'Mũi khoan Ø6.8', { d: 6.8, ang: 118, fl: 40, sd: 6.8, oal: 79, z: 2, rpm: 2800, feed: 280, coat: 'TiN', holder: 'BT40 ER25' }),
    t(9, 'tap', 'Taro M8×1.25', { d: 8, fl: 18, sd: 6.2, oal: 90, z: 3, pitch: 1.25, rpm: 500, feed: 625, coat: 'TiN', mat: 'HSS-E', holder: 'BT40 Tap chuck' }),
    t(10, 'threadmill', 'Phay ren M8 P1.25', { d: 6, fl: 14, sd: 6, oal: 57, z: 3, pitch: 1.25, rpm: 6000, feed: 300 }),
    t(11, 'bore', 'Bar móc lỗ Ø12', { d: 12, fl: 30, sd: 12, oal: 100, z: 1, rpm: 1500, feed: 120, coat: 'Insert', holder: 'BT40 Boring head' }),
    t(12, 'tslot', 'Phay rãnh T Ø20', { d: 20, fl: 6, sd: 8, oal: 70, z: 6, rpm: 2500, feed: 300 }),
    t(13, 'chamfer', 'V-bit 60° Ø6', { d: 6, ang: 60, fl: 6, sd: 6, oal: 50, z: 2, rpm: 14000, feed: 600, coat: 'DLC' }),
    t(14, 'probe', 'Đầu dò Ø2', { d: 2, fl: 30, sd: 4, oal: 100, z: 0, rpm: 0, feed: 100, coat: 'Ruby', holder: 'Probe RMP' }),
    t(15, 'dovetail', 'Đuôi én 60° Ø16', { d: 16, ang: 60, fl: 6, sd: 8, oal: 60, z: 6, rpm: 3000, feed: 250 }),
    t(21, 'turn', 'Tiện ngoài CNMG 120408', { d: 12.7, cr: 0.8, ang: 80, fl: 12, sd: 25, oal: 150, z: 1, holder: 'PCLNR 2525', coat: 'CVD', rpm: 200, feed: 250, plunge: 100 }),
    t(22, 'groove', 'Tiện rãnh 3mm', { d: 3, cr: 0.2, fl: 10, sd: 25, oal: 150, z: 1, holder: 'MGEHR 2525', coat: 'PVD', rpm: 150, feed: 80, plunge: 60 }),
    t(23, 'lthread', 'Tiện ren 60° ngoài', { d: 6, ang: 60, fl: 4, sd: 25, oal: 150, z: 1, pitch: 2, holder: 'SER 2525', coat: 'PVD', rpm: 900, feed: 1800 }),
    t(24, 'part', 'Cắt đứt 3mm', { d: 3, fl: 20, sd: 25, oal: 150, z: 1, holder: 'Blade 26mm', coat: 'PVD', rpm: 120, feed: 50, plunge: 40 })
  ];
}
const OPK = {
  face: { n: 'Face', vi: 'Phay mặt', ic: 'op_face', g: '2d', tools: ['face', 'flat', 'bull'] },
  contour: { n: '2D Contour', vi: 'Phay biên dạng', ic: 'op_contour', g: '2d', tools: ['flat', 'bull'] },
  pocket: { n: '2D Pocket', vi: 'Phay hốc', ic: 'op_pocket', g: '2d', tools: ['flat', 'bull'] },
  adaptive: { n: '2D Adaptive', vi: 'Phay thô tải đều', ic: 'op_adaptive', g: '2d', tools: ['flat', 'bull'] },
  rest: { n: 'Rest machining', vi: 'Phay phần còn lại', ic: 'op_pocket', g: '2d', tools: ['flat', 'bull'] },
  offset2d: { n: '2D Offset', vi: 'Phay vòng offset', ic: 'op_offset', g: '2d', tools: ['flat', 'bull'] },
  slot: { n: 'Slot', vi: 'Phay rãnh', ic: 'op_slot', g: '2d', tools: ['flat', 'bull'] },
  troch: { n: 'Trochoidal slot', vi: 'Rãnh trochoid', ic: 'op_troch', g: '2d', tools: ['flat', 'bull'] },
  trace: { n: 'Trace', vi: 'Chạy theo cạnh', ic: 'op_trace', g: '2d', tools: ['flat', 'ball', 'bull', 'chamfer'] },
  engrave: { n: 'Engrave', vi: 'Khắc', ic: 'op_engrave', g: '2d', tools: ['flat', 'ball', 'bull', 'chamfer'] },
  vcarve: { n: 'V-Carve', vi: 'Khắc V', ic: 'op_vcarve', g: '2d', tools: ['chamfer'] },
  chamfer2d: { n: '2D Chamfer', vi: 'Vát mép 2D', ic: 'op_chamfer2d', g: '2d', tools: ['chamfer'] },
  circular: { n: 'Circular', vi: 'Hốc tròn', ic: 'op_circular', g: '2d', tools: ['flat', 'bull'] },
  thread: { n: 'Thread', vi: 'Phay ren', ic: 'op_thread', g: 'hole', tools: ['threadmill'] },
  drill: { n: 'Drill', vi: 'Khoan / taro', ic: 'op_drill', g: 'hole', tools: ['drill', 'spot', 'tap', 'bore'] },
  bore: { n: 'Bore', vi: 'Phay lỗ xoắn', ic: 'op_bore', g: 'hole', tools: ['flat', 'bull'] },
  pocket3d: { n: '3D Pocket', vi: 'Phay thô 3D', ic: 'op_pocket3d', g: '3d', tools: ['flat', 'bull', 'ball'] },
  finish3d: { n: '3D Finish', vi: 'Phay tinh 3D', ic: 'op_finish3d', g: '3d', tools: ['ball', 'bull', 'flat'] },
  t_face: { n: 'Facing', vi: 'Tiện mặt đầu', ic: 't_face', g: 'turn', tools: ['turn'] },
  t_rough: { n: 'Profile Rough', vi: 'Tiện thô', ic: 't_rough', g: 'turn', tools: ['turn'] },
  t_finish: { n: 'Profile Finish', vi: 'Tiện tinh', ic: 't_finish', g: 'turn', tools: ['turn'] },
  t_groove: { n: 'Groove', vi: 'Tiện rãnh', ic: 't_groove', g: 'turn', tools: ['groove', 'part'] },
  t_thread: { n: 'Threading', vi: 'Tiện ren', ic: 't_thread', g: 'turn', tools: ['lthread'] },
  t_part: { n: 'Part', vi: 'Cắt đứt', ic: 't_part', g: 'turn', tools: ['part', 'groove'] },
  probe: { n: 'Probe', vi: 'Đo dò', ic: 'probe', g: 'probe', tools: ['probe'] }
};
const POSTS = { fanuc: 'Fanuc', haas: 'Haas', siemens: 'Siemens 840D', prototrak: 'ProtoTRAK RMX', linuxcnc: 'LinuxCNC', mach3: 'Mach3', grbl: 'GRBL', heidenhain: 'Heidenhain TNC' };
// machine library: travels in mm (ProtoTRAK data from Southwestern Industries spec sheets, converted from inches)
const MACHINES = {
  dmv200: { n: 'DMG MORI DMV 200', kind: 'mill', axes: 3, x: 2000, y: 700, z: 550, rpm: 12000, feed: 30000, atc: true, post: 'siemens', taper: 'SK40', load: 3000, note: 'Phay đứng 3 trục · bàn 3.000 kg · hành trình 2.000 × 700 × 550 mm. Trục chính 12.000 v/ph.' },
  dmu50: { n: 'DMG MORI DMU 50 (5 trục)', kind: 'mill', axes: 5, x: 650, y: 520, z: 475, rpm: 15000, feed: 42000, atc: true, post: 'siemens', taper: 'SK40 / HSK-A63', load: 300, b: [-35, 110], c: 360, kw: 21, note: '5 trục: bàn xoay nghiêng B −35°/+110°, C 360° · bàn Ø630 · 300 kg · speedMASTER 15.000 rpm (tuỳ chọn 20.000).' },
  vf3ss: { n: 'Haas VF-3SS', kind: 'mill', axes: 3, x: 1016, y: 508, z: 635, rpm: 12000, feed: 35560, atc: true, post: 'haas', taper: 'CT40', load: 794, kw: 22.4, note: 'Super-Speed · 12.000 rpm direct-drive · 30+1 dao · bàn 1219 × 457 mm.' },
  rx3: { n: 'TRAK DPM RX3 · ProtoTRAK RMX', kind: 'mill', axes: 3, x: 800, y: 432, z: 648, rpm: 5000, feed: 5080, atc: false, post: 'prototrak', taper: '40', hp: 5, note: 'Máy TRAK duy nhất: DPM RX3 với điều khiển ProtoTRAK RMX (thay dao bằng tay).' },
  st30l: { n: 'Haas ST-30L (tiện)', kind: 'turn', axes: 2, x: 239, y: 0, z: 1588, rpm: 3400, feed: 24000, atc: true, post: 'haas', taper: 'A2-6', dmax: 381, bar: 76, kw: 22.4, note: 'Tiện băng dài · Ø cắt max 381 mm (đài BOT) · bar 76 mm · 12 dao.' }
};
const MDEF = { mill: 'dmv200', turn: 'st30l' };
// grinding machines (UNITED GRINDING · Studer)
const GMACHINES = {
  s33: { n: 'Studer S33 · tròn ngoài/vạn năng', kind: 'cyl', ctr: [400, 650, 1000, 1600], ch: 175, dmax: 349, kg: 150, x: 370, wheelW: 80, bSwing: 255, note: 'Khoảng cách tâm 400/650/1000/1600 mm · cao tâm 175 mm · Ø phôi ≤ 349 mm · 150 kg.' },
  j600: { n: 'JUNG J600 · mài phẳng / biên dạng', kind: 'surf', tableX: 600, tableY: 300, kg: 400, x: 700, y: 450, z: 345, kw: 8.5, rpm: 5000, wheelD: 300, wheelW: 50, dresser: 'PA-K37 3 trục', note: 'Mài phẳng & biên dạng (UNITED GRINDING · JUNG) · vùng mài 600 × 300 mm (bàn từ) · 400 kg · X 700 / Y 450 / Z 345 mm · trục 8,5 kW tới 5.000 v/ph · đá Ø300 × 50 · sửa đá kim cương PA-K37 3 trục · tuỳ chọn trục 4 bàn xoay + phần mềm Polygon.' },
  s110: { n: 'Studer S110 · mài lỗ (trong)', kind: 'int', ch: 102, dmax: 120, len: 230, glen: 120, kg: 50, x: 450, z: 188, wheelD: 300, rpmMax: 120000, note: 'Cao tâm 102 mm · dài phôi ≤ 230 mm · chiều dài mài ≤ 120 mm · Ø phôi ≤ 120 mm · tối đa 3 trục mài.' }
};
const FIXTURES = { vise: 'Êtô kẹp 6"', vise2: 'Êtô tự định tâm', plate: 'Bàn gá + kẹp', vacuum: 'Bàn hút chân không', chuck3: 'Mâm cặp 3 chấu', chuck4: 'Mâm cặp 4 chấu', none: 'Không đồ gá' };
function newSetup(kind = 'mill') {
  return kind === 'turn'
    ? { id: uid('s'), kind, name: 'Thiết lập · Tiện', machine: 'st30l', wcs: 'G54', post: 'fanuc', fixture: { kind: 'chuck3', grip: 15 }, stock: { d: 40, l: 60, face: 1 }, ops: [] }
    : { id: uid('s'), kind, name: 'Thiết lập 1 · Phay', machine: 'dmv200', wcs: 'G54', post: 'fanuc', origin: 'top-corner', fixture: { kind: 'vise', grip: 5, jawH: 40, jawW: 150 }, stock: { mode: 'auto', side: 2, top: 1, bot: 0, x: 104, y: 64, z: 13 }, partT: 12, ops: [] };
}
function newOp(kind, setup, tools) {
  const K = OPK[kind], tl = (tools || P.tools).find(t => K.tools.includes(t.type) && (kind !== 'vcarve' || t.ang <= 90)) || null;
  const pref = { face: 1, contour: 2, pocket: 2, adaptive: 2, offset2d: 3, slot: 3, troch: 3, circular: 2, drill: 8, bore: 3, pocket3d: 2, finish3d: 4, chamfer2d: 6, vcarve: 13, engrave: 13, trace: 3, thread: 10, probe: 14 }[kind];
  const t = (tools || P.tools).find(x => x.num === pref && K.tools.includes(x.type)) || tl;
  const o = {
    id: uid('o'), kind, name: K.vi, tool: t?.id || null, on: true,
    feed: t?.feed || 1200, plunge: t?.plunge || 300, rpm: t?.rpm || 8000, climb: true, coolant: 'flood',
    clear: 25, ret: 10, top: { ref: 'mt', off: 0 }, bot: { ref: 'mb', off: 0 }, stepdown: 5, stepover: 3, stl: 0,
    entry: 'plunge', helixR: t ? +(t.d * 0.4).toFixed(2) : 2, rampAng: 3, cornerF: 70, picks: { src: 'loops', sel: 'all' }
  };
  const X = {
    face: { picks: { src: 'stock' }, cut: { ref: 'mt', off: 0 }, staged: false, stepover: t ? +(t.d * 0.7).toFixed(1) : 3 },
    contour: { side: 'auto', lead: 'arc', leadLen: 8, tabs: 0, tabW: 5, tabH: 1, stepdown: 4, entry: 'plunge', rampAng: 3 },
    pocket: { strategy: 'auto', passStart: 'auto', entry: 'helix', bot: { ref: 'abs', off: -5 }, stepover: t ? +(t.d * 0.4).toFixed(2) : 3, stepdown: t ? +Math.min(t.d, 5).toFixed(2) : 5 },
    rest: { prevD: 10, entry: 'ramp', rampAng: 3, bot: { ref: 'abs', off: -5 } },
    adaptive: { load: 10, stepdown: t ? +Math.min((t.fl || t.d * 2) * 0.8, t.d * 2).toFixed(2) : 8, passStart: 'auto', entry: 'helix', method: 'spiral', feedOpt: true, smooth: 0, keepDown: true, rampAng: 3, bot: { ref: 'abs', off: -5 } },
    offset2d: { passStart: 'auto', entry: 'helix', bot: { ref: 'abs', off: -5 } },
    slot: { picks: { src: 'none' }, ax: 10, ay: 30, bx: 90, by: 30, width: t?.d || 4, extA: 0, extB: 0, bot: { ref: 'mt', off: -3 } },
    troch: { picks: { src: 'none' }, ax: 10, ay: 30, bx: 90, by: 30, width: 16, fwd: 1, bot: { ref: 'mt', off: -3 } },
    trace: { bot: { ref: 'mt', off: -0.5 } }, engrave: { bot: { ref: 'mt', off: -0.3 } },
    vcarve: { bot: { ref: 'mt', off: -2 }, flat: false, floorSo: 0.25, picks: { src: 'loops', sel: 'all' } },
    chamfer2d: { cw: 0.8, cang: 45, side: 'auto', picks: { src: 'loops', sel: 'outer' } },
    circular: { picks: { src: 'none' }, cx: 50, cy: 30, r: 12, entry: 'helix', bot: { ref: 'mt', off: -4 } },
    thread: { picks: { src: 'holes' }, infeed: 0.1 },
    drill: { picks: { src: 'holes' }, cycle: 'auto', peck: 0, dwell: 0, through: true },
    bore: { picks: { src: 'holes' }, stepdown: 1 },
    pocket3d: { picks: { src: 'model' }, stepdown: 2, stepover: t ? +(t.d * 0.4).toFixed(1) : 3, stl: 0.3 },
    finish3d: { picks: { src: 'model' }, pattern: 'x', stepover: 0.5, stl: 0 },
    t_face: { picks: { src: 'profile' }, stepdown: 0.5, feed: 120, rpm: 200 },
    t_rough: { picks: { src: 'profile' }, doc: 1.5, stl: 0.3, feed: 250, rpm: 200 },
    t_finish: { picks: { src: 'profile' }, stl: 0, feed: 120, rpm: 260 },
    t_groove: { picks: { src: 'profile' }, gz: -22, gw: 4, gd: 18, feed: 60 },
    t_thread: { picks: { src: 'profile' }, tz0: -2, tz1: -16, tdia: 22, tpitch: 2, passes: 6 },
    t_part: { picks: { src: 'profile' }, pz: -48, feed: 40, peck: 3 },
    ncfile: { picks: { src: 'none' }, code: '' },
    probe: { picks: { src: 'none' }, px: 50, py: 30, pdist: 5, feed: 100 }
  }[kind] || {};
  Object.assign(o, X);
  try { if (typeof SHOP !== 'undefined' && SHOP.apply(o, t)) o._shopHit = true; else if (typeof LEARN !== 'undefined' && LEARN.apply(o, t, setup)) o._learnHit = true; } catch (e) { }
  return o;
}

// ---------- context helpers ----------
const CAMX = {
  setup() { return P.setups.find(s => s.id === P.cs) || P.setups[0]; },
  tool(id) { return P.tools.find(t => t.id === id); },
  model(setup) { // model box (3D model, else 2D drawing extruded by partT)
    const mb = M3.modelBox?.();
    if (mb) return mb;
    const ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis);
    if (!ents.length) return { x0: 0, y0: 0, z0: -10, x1: 100, y1: 60, z1: 0 };
    const B = ents.map(E.bbox).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));
    return { ...B, z0: -(setup.partT || 10), z1: 0 };
  },
  stock(setup) {
    const m = this.model(setup), s = setup.stock;
    if (s.mode === 'manual') { const cx = (m.x0 + m.x1) / 2, cy = (m.y0 + m.y1) / 2; return { x0: cx - s.x / 2, x1: cx + s.x / 2, y0: cy - s.y / 2, y1: cy + s.y / 2, z1: m.z1 + (+s.top || 0), z0: m.z1 + (+s.top || 0) - s.z }; }
    return { x0: m.x0 - s.side, x1: m.x1 + s.side, y0: m.y0 - s.side, y1: m.y1 + s.side, z0: m.z0 - (+s.bot || 0), z1: m.z1 + (+s.top || 0) };
  },
  origin(setup) {
    const S = this.stock(setup);
    if (setup.origin === 'model') return { x: 0, y: 0, z: 0 };
    const i = this.org9(setup.origin), col = i % 3, row = Math.floor(i / 3);
    return { x: [S.x0, (S.x0 + S.x1) / 2, S.x1][col], y: [S.y1, (S.y0 + S.y1) / 2, S.y0][row], z: setup.originZ === 'bottom' ? S.z0 : S.z1 };
  },
  // 9-point X0 Y0: 0 1 2 = back-left/centre/right · 3 4 5 = middle · 6 7 8 = front
  org9(o) { if (o === 'top-center') return 4; if (o === 'top-corner' || o == null) return 6; const m = /^p(\d)$/.exec(o); return m ? +m[1] : 6; },
  ORGN: ['Sau-trái', 'Sau-giữa', 'Sau-phải', 'Giữa-trái', 'Tâm', 'Giữa-phải', 'Trước-trái', 'Trước-giữa', 'Trước-phải'],
  H(op, setup, faceZ) {
    const S = this.stock(setup), m = this.model(setup);
    const ref = r => ({ st: S.z1, mt: m.z1, mb: m.z0, sb: S.z0, face: faceZ ?? m.z0, abs: 0 }[r.ref] ?? 0) + (+r.off || 0);
    return { st: S.z1, clear: S.z1 + (+op.clear), ret: S.z1 + (+op.ret), top: ref(op.top), bot: ref(op.bot), S, m };
  }
};
class Refuse extends Error { }
const R = m => { throw new Refuse(m); };

// ---------- distance field ----------
function makeField(loops, pad, resHint) {
  let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18;
  loops.forEach(l => l.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }));
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const ext = Math.max(x1 - x0, y1 - y0), res = resHint || clamp(ext / 420, 0.02, 1.2);
  const nx = Math.ceil((x1 - x0) / res) + 1, ny = Math.ceil((y1 - y0) / res) + 1, N = nx * ny;
  const segs = []; loops.forEach(l => { for (let i = 0; i < l.length; i++) segs.push([l[i], l[(i + 1) % l.length]]); });
  const inside = new Uint8Array(N);
  for (let j = 0; j < ny; j++) {
    const y = y0 + j * res, xs = [];
    for (const [a, b] of segs) if ((a.y > y) !== (b.y > y)) xs.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y));
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - x0) / res)), i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / res)); for (let i = i0; i <= i1; i++) inside[j * nx + i] = 1; }
  }
  const seed = new Int32Array(N).fill(-1);
  segs.forEach(([a, b], si) => { const L = V.dist(a, b), n = Math.ceil(L / (res * 0.4)) + 1; for (let k = 0; k <= n; k++) { const p = V.lerp(a, b, k / n), i = Math.round((p.x - x0) / res), j = Math.round((p.y - y0) / res); if (i >= 0 && j >= 0 && i < nx && j < ny) seed[j * nx + i] = si; } });
  const near = edtArg(seed.map(s => s >= 0 ? 1 : 0), nx, ny);
  const d = new Float32Array(N);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, s = near[k]; const p = { x: x0 + i * res, y: y0 + j * res };
    let dd = s >= 0 ? distSeg(p, ...segs[seed[s]]) : 1e9;
    // also check segments of the 4-neighbourhood seeds for accuracy
    d[k] = inside[k] ? dd : -dd;
  }
  return { x0, y0, res, nx, ny, d };
}
// exact Euclidean distance transform returning nearest seed index (Felzenszwalb–Huttenlocher)
function edtArg(mask, nx, ny) {
  const INF = 1e20, N = nx * ny, f1 = new Float64Array(N), a1 = new Int32Array(N), out = new Int32Array(N).fill(-1);
  const n = Math.max(nx, ny), f = new Float64Array(n), d = new Float64Array(n), arg = new Int32Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (len) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; arg[q] = v[k]; }
  };
  for (let j = 0; j < ny; j++) { for (let i = 0; i < nx; i++) f[i] = mask[j * nx + i] ? 0 : INF; pass(nx); for (let i = 0; i < nx; i++) { f1[j * nx + i] = d[i]; a1[j * nx + i] = arg[i]; } }
  for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) f[j] = f1[j * nx + i]; pass(ny); for (let j = 0; j < ny; j++) { const jj = arg[j]; if (f1[jj * nx + i] < INF / 2) out[j * nx + i] = jj * nx + a1[jj * nx + i]; } }
  return out;
}
function fieldAt(F, p) { const fx = (p.x - F.x0) / F.res, fy = (p.y - F.y0) / F.res, i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= F.nx - 1 || j >= F.ny - 1) return -1e9; const tx = fx - i, ty = fy - j, k = j * F.nx + i, d = F.d; return (d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + F.nx] * (1 - tx) + d[k + F.nx + 1] * tx) * ty; }
// marching squares: closed loops of {d > level}, oriented with the region on the left
function isoLoops(F, level) {
  const { nx, ny, d, x0, y0, res } = F, segs = [], pt = {};
  const val = (i, j) => d[j * nx + i] - level;
  const ep = (key, i0, j0, i1, j1) => { if (!pt[key]) { const a = val(i0, j0), b = val(i1, j1), t = a / (a - b); pt[key] = { x: x0 + (i0 + (i1 - i0) * t) * res, y: y0 + (j0 + (j1 - j0) * t) * res }; } return key; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const bl = val(i, j) > 0, br = val(i + 1, j) > 0, tr = val(i + 1, j + 1) > 0, tl = val(i, j + 1) > 0;
    const c = (bl ? 1 : 0) | (br ? 2 : 0) | (tr ? 4 : 0) | (tl ? 8 : 0); if (c === 0 || c === 15) continue;
    const B = () => ep(`h${i},${j}`, i, j, i + 1, j), Rr = () => ep(`v${i + 1},${j}`, i + 1, j, i + 1, j + 1), T = () => ep(`h${i},${j + 1}`, i, j + 1, i + 1, j + 1), L = () => ep(`v${i},${j}`, i, j, i, j + 1);
    const ctr = (val(i, j) + val(i + 1, j) + val(i + 1, j + 1) + val(i, j + 1)) > 0;
    switch (c) {
      case 1: case 14: segs.push([L(), B()]); break; case 2: case 13: segs.push([B(), Rr()]); break; case 3: case 12: segs.push([L(), Rr()]); break;
      case 4: case 11: segs.push([Rr(), T()]); break; case 6: case 9: segs.push([B(), T()]); break; case 7: case 8: segs.push([L(), T()]); break;
      case 5: if (ctr) { segs.push([L(), T()], [B(), Rr()]); } else { segs.push([L(), B()], [Rr(), T()]); } break;
      case 10: if (ctr) { segs.push([L(), B()], [Rr(), T()]); } else { segs.push([B(), Rr()], [L(), T()]); } break;
    }
  }
  const adj = new Map(); segs.forEach((s, k) => s.forEach(e => (adj.get(e) || adj.set(e, []).get(e)).push(k)));
  const used = new Uint8Array(segs.length), loops = [];
  for (let k = 0; k < segs.length; k++) {
    if (used[k]) continue; used[k] = 1; const start = segs[k][0]; let cur = segs[k][1]; const keys = [start, cur];
    for (let g = 0; g < 1e6; g++) { const nxt = (adj.get(cur) || []).find(m => !used[m]); if (nxt == null) break; used[nxt] = 1; const s = segs[nxt]; cur = s[0] === cur ? s[1] : s[0]; if (cur === start) break; keys.push(cur); }
    if (keys.length < 4) continue;
    let pts = keys.map(q => pt[q]);
    pts = simplify(pts, res * 0.08);
    if (polyLen(pts) < res * 6) continue;
    // orient: region (value > level) on the left
    const a = pts[0], b = pts[1], m = V.lerp(a, b, .5), nl = V.perp(V.norm(V.sub(b, a)));
    if (fieldAt(F, V.add(m, V.mul(nl, res * 0.6))) - level < fieldAt(F, V.sub(m, V.mul(nl, res * 0.6))) - level) pts.reverse();
    loops.push(pts);
  }
  return loops;
}
function negField(F) { return { ...F, d: F.d.map(v => -v) }; }

// ---------- path builder ----------
// trochoidal pass along a path: small loops of radius rho advancing p per loop — keeps radial engagement ≈ p when the
// path would otherwise be a full-width slot (pocket core, first zigzag row). rho is clamped so the tool stays inside the region.
function useTroch(op, so, T) { const m = op.trochCore || 'auto'; return m === 'on' || (m === 'auto' && so < T.d * 0.25); }
function trochPass(B, F, L0, pts, z, rho, p, closed = true) {
  const L = closed ? polyLen(pts) : polyLen(pts, false); if (L < 1e-6) return; const ds = Math.max(p / 16, F ? F.res * .25 : .05), n = Math.ceil(L / ds);
  const at = s => closed ? (() => { const r = alongLoop(pts, s); return { p: r.p, dir: V.norm(V.sub(pts[(r.i + 1) % pts.length], pts[r.i])) }; })() : (() => { let acc = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = V.dist(a, b); if (acc + d >= s || i === pts.length - 1) { const u = d ? Math.min(1, (s - acc) / d) : 0; return { p: V.lerp(a, b, u), dir: V.norm(V.sub(b, a)) }; } acc += d; } return { p: pts[0], dir: { x: 1, y: 0 } }; })();
  for (let i = 0; i <= n; i++) { const s = Math.min(L, i * ds), q = at(s), d = q.dir || { x: 1, y: 0 }, nl = { x: -d.y, y: d.x }, th = TAU * s / p, room = F ? fieldAt(F, q.p) - L0 - 0.02 : rho, rr = Math.max(0, Math.min(rho, room)) * Math.min(1, i / 16);
    const c = { x: q.p.x + rr * (Math.cos(th) * nl.x + Math.sin(th) * d.x), y: q.p.y + rr * (Math.cos(th) * nl.y + Math.sin(th) * d.y) }; B.feed(c.x, c.y, z); }
}
// entry feed for ramps / helixes: 50 % of the cutting feed (or the tool's plunge feed if that is higher), never above the cutting feed
function rampFeed(op) { return Math.min(+op.feed || 1000, Math.max(+op.plunge || 0, (+op.rampF > 0 ? +op.rampF : (+op.feed || 1000) * 0.5))); }
class PathB {
  constructor(H, op) { this.m = []; this.H = H; this.op = op; this.cur = null; this.notes = []; }
  push(t, x, y, z, f) { const c = this.cur; if (c && Math.abs(c.x - x) < 1e-7 && Math.abs(c.y - y) < 1e-7 && Math.abs(c.z - z) < 1e-7) return; this.m.push({ t, x, y, z, f }); this.cur = { x, y, z }; }
  rapid(x, y, z) { if (!this.cur) { this.push(0, x, y, this.H.clear); } this.push(0, x, y, z); }
  feed(x, y, z, f) { this.push(1, x, y, z, f || this.op.feed); }
  plungeTo(z) { this.push(2, this.cur.x, this.cur.y, z, this.op.plunge); }
  // retract, travel, descend to (x,y,z) using plunge feed below the retract plane
  goto(x, y, z) {
    const H = this.H;
    if (!this.cur) { this.push(0, x, y, H.clear); this.push(0, x, y, H.ret); }
    else { if (this.cur.z < H.ret) this.push(0, this.cur.x, this.cur.y, H.ret); this.push(0, x, y, H.ret); }
    if (z < H.ret) this.push(2, x, y, z, this.op.plunge); else this.push(0, x, y, z);
  }
  retract() { if (this.cur) this.push(0, this.cur.x, this.cur.y, this.H.clear); }
  helix(c, r, z0, z1) { // descend from z0 to z1 around c (start at angle 0)
    const ang = clamp(+this.op.rampAng || 3, 0.5, 30), turns = clamp(Math.ceil((z0 - z1) / Math.max(0.05, TAU * r * Math.tan(ang * DEG))), 1, 60), n = turns * 24, dir = this.op.climb !== false ? 1 : -1, f = rampFeed(this.op);
    for (let i = 0; i <= n; i++) { const a = dir * TAU * i / 24; this.push(2, c.x + r * Math.cos(a), c.y + r * Math.sin(a), z0 + (z1 - z0) * i / n, f); }
    for (let i = 1; i <= 24; i++) { const a = dir * TAU * i / 24; this.push(1, c.x + r * Math.cos(a), c.y + r * Math.sin(a), z1, f); } // clean-up turn at full depth
  }
  loop(pts, z, closeIt = true) { pts.forEach(p => this.feed(p.x, p.y, z)); if (closeIt) this.feed(pts[0].x, pts[0].y, z); }
}
function levels(top, bot, step) { const o = []; if (bot > top - 1e-9) return [bot]; const n = Math.max(1, Math.ceil((top - bot) / Math.max(step, 0.01) - 1e-9)); for (let i = 1; i <= n; i++) o.push(top - (top - bot) * i / n); return o; }
function rotateTo(pts, p) { let bi = 0, bd = 1e18; pts.forEach((q, i) => { const d = V.dist(q, p); if (d < bd) { bd = d; bi = i; } }); return pts.slice(bi).concat(pts.slice(0, bi)); }
// point at arc-length s along a closed loop (wrapping); returns {p, i} where i = segment index
function alongLoop(pts, s) { const L = polyLen(pts); s = ((s % L) + L) % L; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], d = V.dist(a, b); if (s <= d) return { p: V.lerp(a, b, d ? s / d : 0), i }; s -= d; } return { p: pts[0], i: 0 }; }
// resample a closed loop to n points evenly spaced by arc length, starting at pts[0]
function resample(pts, n) { const L = polyLen(pts), o = []; for (let k = 0; k < n; k++) o.push(alongLoop(pts, L * k / n).p); return o; }
// round sharp corners of a closed loop with tangent arcs (radius limited by neighbouring segments)
function roundCorners(pts, rc) {
  if (!(rc > 0) || pts.length < 3) return pts; const n = pts.length, o = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n], u = V.norm(V.sub(a, b)), w = V.norm(V.sub(c, b));
    const th = Math.acos(clamp(V.dot(u, w), -1, 1)); if (th > Math.PI * 0.86 || th < 1e-3) { o.push(b); continue; }
    const t = Math.min(rc / Math.tan(th / 2), V.dist(a, b) * .45, V.dist(c, b) * .45), r = t * Math.tan(th / 2);
    const p1 = V.add(b, V.mul(u, t)), p2 = V.add(b, V.mul(w, t)), bis = V.norm(V.add(u, w)), cc = V.add(b, V.mul(bis, Math.hypot(t, r)));
    let a0 = V.ang(cc, p1), a1 = V.ang(cc, p2), sw = a1 - a0; while (sw > Math.PI) sw -= TAU; while (sw < -Math.PI) sw += TAU;
    const m = Math.max(2, Math.ceil(Math.abs(sw) / 0.2)); for (let k = 0; k <= m; k++) o.push(V.polar(cc, r, a0 + sw * k / m));
  }
  return o;
}
// entry into a closed ring at depth z: plunge, helix (at the roomiest point) or ramp along the ring; returns the ring re-ordered to start where the entry ends
function enterRing(B, F, L0, pts, zFrom, z, op) {
  const kind = op.entry || 'plunge';
  if (kind === 'helix' && F) {
    let best = pts[0], bd = -1; pts.forEach(q => { const v = fieldAt(F, q); if (v > bd) { bd = v; best = q; } }); pts = rotateTo(pts, best);
    const p = pts[0], hr = Math.min(+op.helixR || 1, fieldAt(F, p) - L0 - 0.05);
    if (hr >= 0.2) { B.goto(p.x, p.y, Math.min(zFrom, B.H.ret)); B.helix({ x: p.x - hr, y: p.y }, hr, Math.min(zFrom, B.H.ret), z); return pts; }
    B.notes.push('Không đủ chỗ cho helix → plunge');
  }
  if (kind === 'ramp') {
    const ang = clamp(+op.rampAng || 3, 0.5, 45) * DEG, Lr = (zFrom - z) / Math.tan(ang), Lp = polyLen(pts);
    if (Lp > 4 * (+op.stepover || 1)) {
      B.goto(pts[0].x, pts[0].y, Math.min(zFrom, B.H.ret)); const n = Math.max(4, Math.ceil(Lr / Math.max(F ? F.res : .2, .3)));
      for (let k = 1; k <= n; k++) { const q = alongLoop(pts, Lr * k / n).p; B.push(2, q.x, q.y, zFrom + (z - zFrom) * k / n, rampFeed(op)); }
      const end = alongLoop(pts, Lr), seg = end.i; const out = [end.p, ...pts.slice(seg + 1), ...pts.slice(0, seg + 1)]; return out;
    }
    B.notes.push('Vòng quá ngắn cho ramp → plunge');
  }
  B.goto(pts[0].x, pts[0].y, z); return pts;
}
// engagement-aware feed optimisation over a material grid (slows heavy bites, never speeds up)
function feedOptimize(B, F, r, so, startIdx, z) {
  const N = F.nx * F.ny, mat = new Uint8Array(N); for (let k = 0; k < N; k++) mat[k] = F.d[k] > 0 ? 1 : 0;
  const thT = Math.acos(clamp(1 - 2 * so / (2 * r), -1, 1)) * 2, ring = 48; let worst = 0, slowL = 0, totL = 0;
  const cell = p => { const i = Math.round((p.x - F.x0) / F.res), j = Math.round((p.y - F.y0) / F.res); return i < 0 || j < 0 || i >= F.nx || j >= F.ny ? -1 : j * F.nx + i; };
  const clear = p => { const rr = Math.ceil(r / F.res), ci = Math.round((p.x - F.x0) / F.res), cj = Math.round((p.y - F.y0) / F.res); for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) { if ((di * di + dj * dj) * F.res * F.res > r * r) continue; const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < F.nx && j < F.ny) mat[j * F.nx + i] = 0; } };
  const out = B.m.slice(0, startIdx), base = B.op.feed;
  for (let k = startIdx; k < B.m.length; k++) {
    const m = B.m[k], prev = B.m[k - 1] || m;
    if (m.t !== 1 || Math.abs(m.z - z) > 1e-6 || Math.abs(prev.z - z) > 1e-6) { out.push(m); if (m.t !== 0 && Math.abs(m.z - z) < 1e-6) clear(m); continue; }
    const L = V.dist(prev, m), n = Math.max(1, Math.ceil(L / Math.max(F.res, .15))), dir = V.norm(V.sub(m, prev)); let cur = null;
    for (let s = 1; s <= n; s++) {
      const p = V.lerp(prev, m, s / n); let c = 0; for (let q = 0; q < ring; q++) { const a = TAU * q / ring, v = { x: Math.cos(a), y: Math.sin(a) }; if (V.dot(v, dir) < -0.05) continue; const id = cell(V.add(p, V.mul(v, r + F.res * .5))); if (id >= 0 && mat[id]) c++; }
      const th = c / ring * TAU; worst = Math.max(worst, th); const f = th > thT * 1.15 ? Math.round(base * Math.max(0.35, thT / th) / 10) * 10 : base;
      clear(p); totL += L / n; if (f < base) slowL += L / n;
      if (cur && cur.f === f) { cur.x = p.x; cur.y = p.y; } else { cur = { t: 1, x: p.x, y: p.y, z, f }; out.push(cur); }
    }
  }
  B.m = out; return { worst: worst / DEG, slowPct: totL ? slowL / totL * 100 : 0 };
}
function segSafe(F, a, b, lvl) { const n = Math.ceil(V.dist(a, b) / (F.res * 0.7)) + 1; for (let k = 0; k <= n; k++) if (fieldAt(F, V.lerp(a, b, k / n)) < lvl - F.res * 0.6 - 0.005) return false; return true; }

// ---------- geometry picks ----------
function pickedLoops(op, setup) {
  const src = op.picks || {};
  if (src.src === 'face') return { loops: (src.faces || []).flatMap(f => f.loops.map(pts => ({ pts, depth: 0 }))), faceZ: src.faces?.[0]?.z };
  const ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis && (src.sel !== 'ids' || (src.ids || []).includes(e.id)));
  const { loops, open } = chainsFrom(ents);
  const sg = (typeof CAM !== 'undefined' && CAM._gs) || setup; if (sg?.flip && typeof FLIP !== 'undefined') { loops.forEach(l => { l.pts = FLIP.mirror(sg, l.pts); if (l.circle) l.circle = { ...l.circle, c: FLIP.mirror(sg, [l.circle.c])[0] }; }); open.forEach(o => { o.pts = FLIP.mirror(sg, o.pts); }); }
  let L = loops;
  if (src.sel === 'outer') L = loops.filter(l => l.depth === 0);
  if (src.sel === 'pocket') L = loops.filter(l => l.depth >= 1 && !l.circle);
  return { loops: L, open };
}
function pickedHoles(op) {
  const src = op.picks || {};
  if (src.holes?.length) return src.holes;
  const ents = P.ents.filter(e => (e.type === 'circle' || (e.type === 'point' && src.sel === 'ids')) && Doc.layer(e.layer).vis && (src.sel !== 'ids' || (src.ids || []).includes(e.id)));
  const hs = ents.map(e => e.type === 'point' ? { x: e.p.x, y: e.p.y, d: 0 } : { x: e.c.x, y: e.c.y, d: e.r * 2 }); const sg = (typeof CAM !== 'undefined' && CAM._gs) || CAMX.setup(); return sg?.flip && typeof FLIP !== 'undefined' ? FLIP.mirror(sg, hs).reverse() : hs;
}

// ---------- generators ----------
const GEN = {
  face(op, T, H) {
    const S = H.S, r = T.d / 2, so = +op.stepover; if (!(so > 0) || so >= T.d) R('stepover phải lớn hơn 0 và nhỏ hơn đường kính dao');
    const cutZ = (op.cut.ref === 'st' ? S.z1 : H.m.z1) + (+op.cut.off || 0);
    if (H.clear <= S.z1) R('clearance plane not above the first cut level');
    const lv = op.staged ? levels(S.z1, cutZ, +op.stepdown) : [cutZ];
    if (op.staged && !(op.stepdown > 0)) R('staged facing needs a positive stepdown');
    const B = new PathB(H, op), xa = S.x0 - r - 2, xb = S.x1 + r + 2;
    for (const z of lv) {
      let dir = 1, first = true;
      for (let y = S.y0 - r + so; y - r < S.y1 + 1e-9; y += so) {
        const [xs, xe] = dir > 0 ? [xa, xb] : [xb, xa];
        if (first) { B.goto(xs, y, z); first = false; } else B.feed(xs, y, z);
        B.feed(xe, y, z); dir = -dir;
      }
      B.retract();
    }
    B.notes.push(`${lv.length} mức · cắt tại Z ${fmt(cutZ)}`); return B;
  },
  rings(op, T, H, regionLoops, so, opts = {}) { // generic offset-ring pocketing over a region (even-odd loops)
    const r = T.d / 2, L0 = r + (+op.stl || 0);
    const F = makeField(regionLoops, 2 + T.d * 0.2);
    let rings = [], k = 0;
    for (; k < 600; k++) { const lp = isoLoops(F, L0 + k * so); if (!lp.length) break; rings.push(lp.map(p => ({ pts: p, k }))); }
    if (!rings.length) R(opts.narrow || 'pocket is narrower than the tool');
    let order = rings.slice(); const ps = op.passStart || 'auto';
    if (ps === 'auto' || ps === 'inside' && !opts.hasIslands) order.reverse();
    const flat = order.flat(); if (op.climb === false) flat.forEach(o => o.pts.reverse()); if (op.smooth > 0) flat.forEach(o => { if (o.k > 0) o.pts = roundCorners(o.pts, +op.smooth); });
    const B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown), kMax = Math.max(...flat.map(o => o.k)); let trochN = 0;
    if (H.bot >= H.top) R('bottom phải thấp hơn top');
    let prevZ = H.top;
    for (const z of lv) {
      let first = true;
      for (const ring of flat) {
        let pts = B.cur ? rotateTo(ring.pts, B.cur) : ring.pts;
        if (first) { pts = enterRing(B, F, L0, pts, Math.min(prevZ + 1, H.ret), z, op); first = false;
        } else if (!(V.dist(B.cur, pts[0]) < so * 1.6 && segSafe(F, B.cur, pts[0], L0))) B.goto(pts[0].x, pts[0].y, z);
        if (ring.k === kMax && useTroch(op, so, T) && opts.troch !== false) { trochPass(B, F, L0, pts, z, T.d * 0.35, so); B.loop(pts, z); trochN++; } else B.loop(pts, z);
      }
      prevZ = z;
    }
    B.retract(); B.notes.push(`${flat.length} vòng × ${lv.length} mức`); if (trochN) B.notes.push(LANG === 'en' ? 'Core cleared with trochoidal loops so the radial engagement stays ≈ stepover (no full-width slot)' : 'Lõi hốc phay bằng vòng trochoid để bề rộng ăn dao ≈ stepover (không cắt rãnh toàn dao)'); B.field = F;
    return B;
  },
  zigzag(op, T, H, regionLoops, so) {
    const r = T.d / 2, L0 = r + (+op.stl || 0), F = makeField(regionLoops, 2 + T.d * 0.2);
    const bound = isoLoops(F, L0); if (!bound.length) R('pocket is narrower than the tool');
    const B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown);
    let ymin = 1e9, ymax = -1e9; bound.forEach(l => l.forEach(p => { ymin = Math.min(ymin, p.y); ymax = Math.max(ymax, p.y); }));
    let prevZ = H.top;
    for (const z of lv) {
      let dir = 1;
      if (op.entry === 'ramp') { // ramp back and forth along the widest row
        let bi = 0; for (let k = 1; k < F.d.length; k++) if (F.d[k] > F.d[bi]) bi = k;
        const cy = F.y0 + Math.floor(bi / F.nx) * F.res, xs = []; bound.forEach(l => { for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if ((a.y > cy) !== (b.y > cy)) xs.push(a.x + (cy - a.y) * (b.x - a.x) / (b.y - a.y)); } }); xs.sort((a, b) => a - b);
        if (xs.length >= 2 && xs[1] - xs[0] > T.d * .5) { const zs = Math.min(prevZ + 1, H.ret), Lr = (zs - z) / Math.tan(clamp(+op.rampAng || 3, .5, 45) * DEG), span = xs[1] - xs[0]; B.goto(xs[0], cy, zs); let d = 0, x = xs[0], dirn = 1; while (d < Lr - 1e-6) { const step = Math.min(span, Lr - d); x += dirn * step; d += step; B.push(2, x, cy, zs + (z - zs) * d / Lr, op.plunge); dirn = -dirn; } }
        else B.notes.push('Không đủ chỗ cho ramp → plunge');
      }
      if (op.entry === 'helix') { // helix down next to where the first row starts, so the tool never slots across uncut stock
        const y1 = ymin + so * 0.5, xs1 = []; bound.forEach(l => { for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if ((a.y > y1) !== (b.y > y1)) xs1.push(a.x + (y1 - a.y) * (b.x - a.x) / (b.y - a.y)); } }); xs1.sort((a, b) => a - b);
        const s0 = { x: xs1[0] ?? F.x0, y: y1 }, want = Math.min(+op.helixR || T.d * 0.4, T.d * 0.45);
        let bi = -1, bd = 1e18; for (let k = 0; k < F.d.length; k++) { if (F.d[k] < L0 + Math.max(0.2, want * 0.5) + 0.05) continue; const q = { x: F.x0 + (k % F.nx) * F.res, y: F.y0 + Math.floor(k / F.nx) * F.res }, dd = V.dist(q, s0); if (dd < bd) { bd = dd; bi = k; } }
        if (bi < 0) { bi = 0; for (let k = 1; k < F.d.length; k++) if (F.d[k] > F.d[bi]) bi = k; }
        const c0 = { x: F.x0 + (bi % F.nx) * F.res, y: F.y0 + Math.floor(bi / F.nx) * F.res }, hr = Math.min(want, F.d[bi] - L0 - 0.05);
        if (hr >= 0.2) { const zs = Math.min(prevZ + 1, H.ret); B.goto(c0.x + hr, c0.y, zs); B.helix({ x: c0.x, y: c0.y }, hr, zs, z); } else B.notes.push('Không đủ chỗ cho helix → plunge');
      }
      prevZ = z; let firstRow = true;
      if (useTroch(op, so, T)) { // small stepover: open a trochoidal band along the first row so no pass is a full-width slot
        const rho = Math.min(T.d * 0.35, (ymax - ymin) / 2), yt = ymin + rho, xs = []; bound.forEach(l => { for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if ((a.y > yt) !== (b.y > yt)) xs.push(a.x + (yt - a.y) * (b.x - a.x) / (b.y - a.y)); } }); xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) { const s0 = { x: xs[k], y: yt }, e0 = { x: xs[k + 1], y: yt }; if (B.cur && Math.abs(B.cur.z - z) < 1e-9 && segSafe(F, B.cur, s0, L0)) B.feed(s0.x, s0.y, z); else B.goto(s0.x, s0.y, z); trochPass(B, F, L0, [s0, e0], z, rho, so, false); B.feed(e0.x, e0.y, z); }
        firstRow = true; B.notes.push(LANG === 'en' ? 'First band cut with trochoidal loops (engagement ≈ stepover)' : 'Dải đầu phay bằng vòng trochoid (ăn ngang ≈ stepover)');
      }
      for (let y = ymin + so * 0.5; y < ymax; y += so) {
        const xs = []; bound.forEach(l => { for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if ((a.y > y) !== (b.y > y)) xs.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y)); } });
        xs.sort((a, b) => a - b); const iv = []; for (let k = 0; k + 1 < xs.length; k += 2) iv.push([xs[k], xs[k + 1]]);
        if (dir < 0) iv.reverse();
        for (const [a, b] of iv) { const s = { x: dir > 0 ? a : b, y }, e = { x: dir > 0 ? b : a, y }; if (B.cur && Math.abs(B.cur.z - z) < 1e-9 && (V.dist(B.cur, s) < so * 2 || iv.length === 1 || firstRow) && segSafe(F, B.cur, s, L0)) B.feed(s.x, s.y, z); else B.goto(s.x, s.y, z); B.feed(e.x, e.y, z); firstRow = false; }
        dir = -dir;
      }
      bound.forEach(l => { const pts = rotateTo(op.climb === false ? l.slice().reverse() : l, B.cur || l[0]); if (B.cur && segSafe(F, B.cur, pts[0], L0)) B.feed(pts[0].x, pts[0].y, z); else B.goto(pts[0].x, pts[0].y, z); B.loop(pts, z); });
    }
    B.retract(); B.notes.push('Zigzag + vòng hoàn thiện biên'); return B;
  },
  pocketLike(op, T, H, so) {
    const { loops, faceZ } = pickedLoops(op, CAMX.setup()); if (!loops.length) R('chưa chọn biên dạng kín nào cho hốc (Hình học → Chọn)');
    if (faceZ != null && op.bot.ref === 'face') H.bot = faceZ + (+op.bot.off || 0);
    const islands = loops.some(l => l.depth % 2 === 1);
    const strat = op.strategy === 'auto' ? 'rings' : op.strategy; // offset rings from the centre outwards keep the radial engagement = stepover
    if (strat === 'zigzag') return GEN.zigzag(op, T, H, loops.map(l => l.pts), so);
    return GEN.rings(op, T, H, loops.map(l => l.pts), so, { hasIslands: islands });
  },
  rest(op, T, H) { // only where the previous (larger) tool could not reach: corners and narrow gaps
    const { loops } = pickedLoops(op, CAMX.setup()); if (!loops.length) R('chưa chọn biên dạng kín nào (Hình học → Chọn)');
    const r2 = T.d / 2 + (+op.stl || 0), R1 = (+op.prevD || T.d * 2) / 2 + (+op.stl || 0); if (R1 <= r2 + 0.01) R('Ø dao trước phải lớn hơn dao này');
    const F = makeField(loops.map(l => l.pts), 2 + T.d * 0.2), { nx, ny, res } = F, so = Math.max(+op.stepover || T.d * 0.3, res);
    const mask = new Uint8Array(nx * ny); for (let k = 0; k < nx * ny; k++) mask[k] = F.d[k] >= R1 ? 1 : 0;
    const near = edtArg(mask, nx, ny), distM = p => { const i = clamp(Math.round((p.x - F.x0) / res), 0, nx - 1), j = clamp(Math.round((p.y - F.y0) / res), 0, ny - 1), k = j * nx + i, q = near[k]; return q < 0 ? 1e9 : Math.hypot(i - q % nx, j - Math.floor(q / nx)) * res; };
    const B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown); let n = 0;
    const rings = []; for (let l = r2; l < R1 + so; l += so) isoLoops(F, l).forEach(lp => rings.push({ lp, l }));
    for (const z of lv) for (const { lp } of rings.reverse()) {
      const runs = []; let cur = []; lp.concat([lp[0]]).forEach(p => { if (distM(p) > R1 - r2 + 0.02) cur.push(p); else { if (cur.length > 1) runs.push(cur); cur = []; } }); if (cur.length > 1) runs.push(cur);
      for (const run of runs) { B.goto(run[0].x, run[0].y, z); run.forEach(p => B.feed(p.x, p.y, z)); n++; }
    }
    if (!n) R('không còn vật liệu sót — dao trước đã phay hết');
    B.retract(); B.notes.push(`Phần còn lại sau dao Ø${fmt(R1 * 2 - 2 * (+op.stl || 0))} · ${n} đoạn`); return B;
  },
  pocket(op, T, H) { if (!(op.stepover > 0) || op.stepover > T.d * 0.95) R('stepover leaves bands the tool cannot reach'); return GEN.pocketLike(op, T, H, +op.stepover); },
  offset2d(op, T, H) { return GEN.pocketLike({ ...op, strategy: 'rings' }, T, H, +op.stepover); },
  adaptive(op, T, H) {
    const so = T.d * (+op.load || 14.6) / 100; if (!(op.load > 0 && op.load <= 50)) R('optimal load must be in (0, 50] % of the tool diameter');
    const { loops, faceZ } = pickedLoops(op, CAMX.setup()); if (!loops.length) R('chưa chọn biên dạng kín nào cho hốc (Hình học → Chọn)');
    if (faceZ != null && op.bot.ref === 'face') H.bot = faceZ + (+op.bot.off || 0);
    if (H.bot >= H.top) R('bottom phải thấp hơn top');
    const r = T.d / 2, L0 = r + (+op.stl || 0), F = makeField(loops.map(l => l.pts), 2 + T.d * 0.2), rc = op.smooth > 0 ? +op.smooth : T.d * 0.1;
    const lvRings = []; for (let k = 0; k < 2000; k++) { const lp = isoLoops(F, L0 + k * so); if (!lp.length) break; lvRings.push(lp.map(p => k ? roundCorners(op.climb === false ? p.reverse() : p, rc) : (op.climb === false ? p.reverse() : p))); }
    if (!lvRings.length) R(`pocket is narrower than the ${fmt(T.d)} mm tool with ${fmt(+op.stl || 0)} mm stock to leave`);
    const B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown); let prevZ = H.top, spiralLv = 0, ringLv = 0, eng = null;
    const order = lvRings.slice().reverse(); // core first, spiral outwards (constant engagement)
    for (const z of lv) {
      const st = B.m.length; let first = true;
      for (let k = 0; k < order.length; k++) {
        const set = order[k];
        if (op.method === 'troch' && k < order.length - 1) { if ((order.length - 1 - k) % 3) continue; for (const ring of set) { const pts = B.cur ? rotateTo(ring, B.cur) : ring; if (first) { enterRing(B, F, L0, pts, Math.min(prevZ + 1, H.ret), z, { ...op, entry: 'helix' }); first = false; } else if (!(segSafe(F, B.cur, pts[0], L0) && V.dist(B.cur, pts[0]) < so * 3)) B.goto(pts[0].x, pts[0].y, z); GEN.trochAlong(B, F, L0, pts, z, so, op); } continue; }
        const single = set.length === 1 && k > 0 && order[k - 1].length === 1 && op.method !== 'troch';
        if (single) { // blend the previous ring into this one over one revolution: a true spiral
          const prevRing = rotateTo(order[k - 1][0], B.cur), nxt = rotateTo(set[0], B.cur), N = clamp(Math.ceil(polyLen(nxt) / Math.max(F.res, .25)), 24, 1500);
          const P0 = resample(prevRing, N), P1 = resample(nxt, N), sp = [];
          let ok = polyLen(nxt) < polyLen(prevRing) * 1.8 + so * 8 && Math.abs(polyArea(prevRing)) < Math.abs(polyArea(nxt)) + 1e-6;
          for (let q = 1; q <= N && ok; q++) { const u = q / N, p = V.lerp(P0[q % N], P1[q % N], u); if (fieldAt(F, p) < L0 - F.res) ok = false; sp.push(p); }
          if (ok) { sp.forEach(p => B.feed(p.x, p.y, z)); if (k === order.length - 1) B.loop(rotateTo(nxt, B.cur), z); spiralLv++; continue; }
        }
        for (const ring of set) {
          let pts = B.cur ? rotateTo(ring, B.cur) : ring;
          if (first) { pts = enterRing(B, F, L0, pts, Math.min(prevZ + 1, H.ret), z, op); first = false; }
          else if (!(V.dist(B.cur, pts[0]) < so * 2.2 && segSafe(F, B.cur, pts[0], L0))) { if (op.keepDown && segSafe(F, B.cur, pts[0], L0)) B.feed(pts[0].x, pts[0].y, z); else B.goto(pts[0].x, pts[0].y, z); }
          else B.feed(pts[0].x, pts[0].y, z);
          if (k === 0 && useTroch(op, so, T)) trochPass(B, F, L0, pts, z, T.d * 0.35, so);
          B.loop(pts, z); ringLv++;
        }
      }
      if (op.feedOpt !== false) eng = feedOptimize(B, F, r, so, st, z);
      prevZ = z;
    }
    B.retract();
    B.notes.push(`${op.method === 'troch' ? 'Trochoidal' : 'Xoắn ốc tải đều'} · tải ${op.load}% D = ${fmt(so, 2)} mm · bo góc R${fmt(rc, 2)}`);
    if (ringLv && op.method !== 'troch') B.notes.push(`${ringLv} vòng riêng (vùng có đảo/nhánh) + ${spiralLv} vòng xoắn`);
    if (eng) B.notes.push(`Ăn dao lớn nhất ${fmt(eng.worst, 0)}° · giảm feed trên ${fmt(eng.slowPct, 0)}% quãng cắt`);
    return B;
  },
  trochAlong(B, F, L0, pts, z, so, op) { // trochoidal loops riding a ring, radius limited by the room to the wall
    const L = polyLen(pts), fwd = Math.max(0.05, so * 0.5), n = Math.ceil(L / fwd), dir = op.climb === false ? -1 : 1;
    for (let i = 0; i <= n; i++) { const a = alongLoop(pts, i * fwd), b = alongLoop(pts, i * fwd + 0.01), t = V.norm(V.sub(b.p, a.p)), nl = V.perp(t), room = Math.max(0, fieldAt(F, a.p) - L0 - 0.02), rho = Math.min(so * 1.4, room);
      if (rho < 0.1) { B.feed(a.p.x, a.p.y, z); continue; }
      const c = V.add(a.p, V.mul(nl, rho)); for (let q = 0; q <= 16; q++) { const th = -Math.PI / 2 + dir * TAU * q / 16, p = V.add(c, V.add(V.mul(t, rho * Math.cos(th)), V.mul(nl, rho * Math.sin(th)))); B.feed(p.x, p.y, z); } }
  },
  circular(op, T, H) {
    if (!(op.r > 0)) R('circle radius must be positive'); if (op.stepover > T.d / 2) R('stepover must stay within the cutter radius - the last ring could leave an uncut core');
    if (H.clear <= H.top) R('clearance plane below the first cut level');
    return GEN.rings({ ...op, passStart: 'auto' }, T, H, [arcPts({ x: +op.cx, y: +op.cy }, +op.r, 0, TAU, 0.005).slice(0, -1)], +op.stepover);
  },
  contour(op, T, H) {
    const { loops, open, faceZ } = pickedLoops(op, CAMX.setup()); if (!loops.length) R('chưa chọn biên dạng kín nào');
    if (faceZ != null && op.bot.ref === 'face') H.bot = faceZ + (+op.bot.off || 0);
    const r = T.d / 2, L0 = r + (+op.stl || 0), B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown), ll = +op.leadLen || 0;
    for (const lp of loops) {
      const side = op.side === 'auto' ? (lp.depth % 2 === 0 ? 'outside' : 'inside') : op.side;
      let F = makeField([lp.pts], L0 + ll + 4); if (side === 'outside') F = negField(F);
      const rs = isoLoops(F, L0); if (!rs.length) R(side === 'inside' ? 'the bore is narrower than the tool - switch Side to Outside or pick a smaller tool' : 'không tạo được đường offset');
      for (let ring of rs) {
        if (op.climb === false) ring = ring.slice().reverse();
        const p = ring[0], t = V.norm(V.sub(ring[1], ring[0])), nl = V.perp(t);
        const lead = [];
        if (op.lead === 'arc' && ll > 0) { const Rr = ll / 2, c = V.add(p, V.mul(nl, Rr)), a = V.ang(c, p); for (let i = 0; i <= 8; i++) lead.push(V.polar(c, Rr, a - Math.PI / 2 + Math.PI / 2 * i / 8)); }
        else if (op.lead === 'linear' && ll > 0) lead.push(V.add(p, V.mul(nl, ll)), p);
        else if (op.lead === 'tangent' && ll > 0) lead.push(V.sub(p, V.mul(t, ll)), p);
        else lead.push(p);
        const out = op.lead === 'arc' && ll > 0 ? (() => { const Rr = ll / 2, c = V.add(p, V.mul(nl, Rr)), a = V.ang(c, p); const o = []; for (let i = 0; i <= 8; i++) o.push(V.polar(c, Rr, a + Math.PI / 2 * i / 8)); return o; })() : op.lead === 'linear' && ll > 0 ? [p, V.add(p, V.mul(nl, ll))] : op.lead === 'tangent' && ll > 0 ? [p, V.add(p, V.mul(t, ll))] : [p];
        const tabs = +op.tabs || 0, Ltot = polyLen(ring), tw = (+op.tabW || 5) + T.d;
        lv.forEach((z, li) => {
          const last = li === lv.length - 1;
          if (op.entry === 'ramp' && side === 'inside') { const pr = li ? lv[li - 1] : H.top; const r2 = enterRing(B, F, L0, ring, pr, z, op); B.loop(r2, z); return; }
          B.goto(lead[0].x, lead[0].y, z); lead.forEach(q => B.feed(q.x, q.y, z));
          if (last && tabs > 0) { // raise over tabs
            const tz = Math.min(H.bot + (+op.tabH || 1), H.top); let acc = 0; const pts = ring.concat([ring[0]]);
            for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = V.dist(a, b), n = Math.max(1, Math.ceil(L / 0.5));
              for (let k = 1; k <= n; k++) { const s = acc + L * k / n, q = V.lerp(a, b, k / n); const ph = (s % (Ltot / tabs)); const inTab = ph < tw; B.feed(q.x, q.y, inTab ? Math.max(z, tz) : z); } acc += L; }
          } else B.loop(ring, z);
          out.forEach(q => B.feed(q.x, q.y, z));
        });
        B.notes.push(`${side === 'inside' ? 'Trong' : 'Ngoài'} · ${lv.length} mức${tabs ? ` · ${tabs} tab` : ''}`);
      }
    }
    B.retract(); return B;
  },
  slot(op, T, H) {
    const w = +op.width; if (!(w > 0)) R('slot width must be positive'); if (w < T.d - 1e-6) R('slot is narrower than the tool');
    const A = { x: +op.ax, y: +op.ay }, Bp = { x: +op.bx, y: +op.by }, u = V.norm(V.sub(Bp, A)), a = V.sub(A, V.mul(u, +op.extA || 0)), b = V.add(Bp, V.mul(u, +op.extB || 0));
    if (Math.abs(w - T.d) < 0.01) { const B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown); B.goto(a.x, a.y, H.ret); lv.forEach((z, i) => { const [s, e] = i % 2 ? [b, a] : [a, b]; B.feed(s.x, s.y, z, op.plunge); B.feed(e.x, e.y, z); }); B.retract(); B.notes.push('Rãnh đúng bằng dao: chạy theo tâm'); return B; }
    const hw = w / 2, n = V.perp(u), ang = V.ang(a, b), st = [];
    arcPts(b, hw, ang - Math.PI / 2, ang + Math.PI / 2, 0.005).forEach(p => st.push(p)); arcPts(a, hw, ang + Math.PI / 2, ang - Math.PI / 2 + TAU, 0.005).forEach(p => st.push(p));
    return GEN.rings({ ...op, entry: 'plunge', passStart: 'auto' }, T, H, [st], Math.min(+op.stepover, T.d * 0.45));
  },
  troch(op, T, H) {
    const w = +op.width, rl = (w - T.d) / 2; if (rl < 0.2) R(`the channel ${fmt(w)} mm is too narrow for a ${fmt(T.d)} mm tool to loop in - cut it as a plain Slot`);
    const A = { x: +op.ax, y: +op.ay }, Bp = { x: +op.bx, y: +op.by }, L = V.dist(A, Bp), u = V.norm(V.sub(Bp, A)), n = V.perp(u), fwd = Math.max(0.05, +op.fwd || 1);
    const B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown), turns = Math.ceil(L / fwd), dir = op.climb === false ? -1 : 1;
    lv.forEach(z => {
      B.goto(A.x, A.y, z);
      for (let i = 0; i <= turns * 24; i++) { const t = i / 24, a = dir * TAU * t, c = V.add(A, V.mul(u, Math.min(L, fwd * t))), p = V.add(c, V.add(V.mul(u, rl * Math.cos(a) - rl), V.mul(n, rl * Math.sin(a)))); B.feed(p.x, p.y, z); }
      B.feed(Bp.x, Bp.y, z);
    });
    B.retract(); B.notes.push(`${turns} vòng loop · bước tiến ${fwd} mm`); return B;
  },
  trace(op, T, H) {
    const { loops, open } = pickedLoops(op, CAMX.setup()); const chains = [...loops.map(l => ({ pts: l.pts, closed: true })), ...(open || []).map(o => ({ pts: o.pts, closed: false }))];
    if (!chains.length) R('empty trace region'); const B = new PathB(H, op), lv = levels(H.top, H.bot, +op.stepdown);
    chains.forEach(c => lv.forEach((z, i) => { const pts = !c.closed && i % 2 ? c.pts.slice().reverse() : c.pts; if (!B.cur || V.dist(B.cur, pts[0]) > 1e-6) B.goto(pts[0].x, pts[0].y, z); else B.plungeTo(z); B.loop(pts, z, c.closed); }));
    B.retract(); B.notes.push(`${chains.length} chuỗi cạnh`); return B;
  },
  engrave(op, T, H) { return GEN.trace(op, T, H); },
  vcarve(op, T, H) {
    if (!(T.ang > 0)) R('V-Carve cuts with the cone of a V-bit - it needs a chamfer mill (V-bit)');
    const { loops } = pickedLoops(op, CAMX.setup()); if (!loops.length) R('V-Carve cần các biên dạng kín');
    const ta = Math.tan(T.ang / 2 * DEG), maxD = H.top - H.bot; if (!(maxD > 0)) R('V-Carve needs Top of Part Z: set the height');
    const coneLen = (T.d / 2) / ta; if (coneLen < maxD) R(`the cone of '${T.name}' has ${fmt(coneLen, 2)} mm of flute, short of the ${fmt(maxD, 2)} mm maximum depth of this V-Carve`);
    const F = makeField(loops.map(l => l.pts), 1), B = new PathB(H, op), sCap = maxD * ta, ds = Math.max(F.res, 0.12);
    let maxS = 0; for (const v of F.d) if (v > maxS) maxS = v;
    const list = []; for (let s = maxS - ds * 0.5; s > 0.02; s -= (s > sCap && op.flat ? +op.floorSo || 0.25 : ds)) { if (s > sCap && !op.flat) continue; list.push(s); }
    for (const s of list) { const z = Math.max(H.top - s / ta, H.bot); for (let lp of isoLoops(F, s)) { if (op.climb === false) lp = lp.reverse(); lp = rotateTo(lp, B.cur || lp[0]); B.goto(lp[0].x, lp[0].y, z); B.loop(lp, z); } }
    B.retract(); B.notes.push(`Độ sâu tối đa ${fmt(Math.min(maxD, maxS / ta), 2)} mm · ${list.length} mức offset`); return B;
  },
  chamfer2d(op, T, H) {
    if (!(T.ang > 0)) R('2D Chamfer rides its face on a cone - it needs a chamfer mill');
    if (Math.abs(T.ang / 2 - op.cang) > 0.5) R(`a ${op.cang}-degree chamfer takes a ${op.cang * 2}-degree cone; '${T.name}' has ${T.ang} degrees`);
    const ta = Math.tan(T.ang / 2 * DEG), tip = 0.3, depth = +op.cw + tip, coneLen = (T.d / 2) / ta;
    if (coneLen < depth) R(`the cone of '${T.name}' is ${fmt(coneLen, 2)} mm of flute, short of the ${fmt(depth, 2)} mm depth this face stands at`);
    const { loops } = pickedLoops(op, CAMX.setup()); if (!loops.length) R('chưa chọn cạnh/biên dạng'); const B = new PathB(H, op), z = H.top - depth, off = tip * ta;
    for (const lp of loops) { const side = op.side === 'auto' ? (lp.depth % 2 === 0 ? 'outside' : 'inside') : op.side; let F = makeField([lp.pts], off + 3); if (side === 'outside') F = negField(F); for (let ring of isoLoops(F, off)) { if (op.climb === false) ring = ring.reverse(); B.goto(ring[0].x, ring[0].y, z); B.loop(ring, z); } }
    B.retract(); B.notes.push(`Vát ${op.cw}×${op.cang}° · Z ${fmt(z)}`); return B;
  },
  drill(op, T, H) {
    const holes = pickedHoles(op); if (!holes.length) R('no holes to drill');
    let cyc = op.cycle; const depth = H.top - H.bot;
    if (cyc === 'auto') cyc = T.type === 'tap' ? 'tap' : T.type === 'bore' ? 'bore' : T.type === 'spot' ? 'spot' : depth / T.d > 3 ? 'peck' : 'drill';
    const tipLen = T.ang ? (T.d / 2) / Math.tan(T.ang / 2 * DEG) : 0;
    let zb = cyc === 'spot' ? H.top - ((Math.max(...holes.map(h => h.d)) / 2 + 0.1) / Math.tan((T.ang || 90) / 2 * DEG)) : H.bot - (op.through && cyc !== 'tap' ? tipLen + 1 : 0);
    if (cyc === 'tap' && T.type !== 'tap') R(`'${T.name}' is a ${TOOL_TYPES[T.type]}; a Tap cycle cuts with a tap`);
    if (cyc === 'tap' && T.d * 0.75 > Math.min(...holes.map(h => h.d)) + 2) R('tap leaves no thread core');
    const Rz = H.st + 2, B = new PathB(H, op), peck = +op.peck || T.d;
    holes.forEach(h => {
      B.rapid(h.x, h.y, B.cur ? Rz : H.clear); B.rapid(h.x, h.y, Rz);
      if (cyc === 'peck' || cyc === 'chip') { let z = Rz; while (z > zb + 1e-6) { z = Math.max(zb, z - peck); B.push(2, h.x, h.y, z, op.feed); B.push(0, h.x, h.y, cyc === 'peck' ? Rz : z + 0.5); if (z > zb + 1e-6 && cyc === 'peck') B.push(0, h.x, h.y, z + 0.5); } }
      else { B.push(2, h.x, h.y, zb, cyc === 'tap' ? T.rpm * T.pitch : op.feed); B.push(cyc === 'tap' || cyc === 'bore' ? 2 : 0, h.x, h.y, Rz, op.feed); }
    });
    B.retract(); B.cycle = { cyc, holes, R: Rz, z: zb, peck, dwell: +op.dwell || 0, f: cyc === 'tap' ? T.rpm * T.pitch : op.feed };
    B.notes.push(`${holes.length} lỗ · chu trình ${({ spot: 'khoan tâm', drill: 'khoan', peck: 'khoan mổ', chip: 'bẻ phoi', tap: 'taro cứng', bore: 'doa' })[cyc] || cyc} · Z ${fmt(zb, 2)}`); return B;
  },
  bore(op, T, H) {
    const holes = pickedHoles(op); if (!holes.length) R('no holes to bore'); const B = new PathB(H, op), r = T.d / 2;
    holes.forEach(h => {
      const hr = h.d / 2 - r - (+op.stl || 0); if (hr < 0.05) R(`lỗ Ø${fmt(h.d)} nhỏ hơn dao Ø${fmt(T.d)} - chọn dao nhỏ hơn hoặc dùng Drill`);
      const c = { x: h.x, y: h.y }; B.goto(c.x + hr, c.y, H.top + 1);
      const pitch = Math.min(+op.stepdown || 1, TAU * hr * Math.tan(3 * DEG)), turns = Math.max(1, Math.ceil((H.top + 1 - H.bot) / pitch)), dir = op.climb === false ? -1 : 1;
      for (let i = 0; i <= turns * 36; i++) { const a = dir * TAU * i / 36; B.feed(c.x + hr * Math.cos(a), c.y + hr * Math.sin(a), Math.max(H.bot, H.top + 1 - (H.top + 1 - H.bot) * i / (turns * 36))); }
      for (let i = 0; i <= 36; i++) { const a = dir * TAU * i / 36; B.feed(c.x + hr * Math.cos(a), c.y + hr * Math.sin(a), H.bot); }
      B.feed(c.x, c.y, H.bot); B.push(0, c.x, c.y, H.ret);
    });
    B.retract(); B.notes.push(`${holes.length} lỗ phay xoắn`); return B;
  },
  thread(op, T, H) {
    const holes = pickedHoles(op); if (!holes.length) R('thread milling needs at least one hole'); if (!(T.pitch > 0)) R('a thread mill needs a positive pitch to time its helix against');
    const h = 0.5413 * T.pitch, inf = +op.infeed || 0.1; if (inf <= 0 || inf > h) R(`infeed must sit between 0 and the ${fmt(h, 3)} mm thread depth this pitch stands at`);
    const passes = clamp(Math.ceil(h / inf), 1, 6), B = new PathB(H, op), r = T.d / 2;
    holes.forEach(hl => {
      const majR = hl.d / 2 + h * 0.85; // nominal from drilled minor
      for (let p = 1; p <= passes; p++) {
        const rr = majR - r - h * (1 - p / passes), c = { x: hl.x, y: hl.y };
        B.goto(c.x, c.y, H.bot); B.feed(c.x + rr / 2, c.y - rr / 2, H.bot);
        const turns = Math.ceil((H.top - H.bot) / T.pitch);
        for (let i = 0; i <= turns * 36; i++) { const a = -Math.PI / 2 + TAU * i / 36; B.feed(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a), H.bot + T.pitch * i / 36); }
        B.feed(c.x, c.y, B.cur.z); B.push(0, c.x, c.y, H.ret);
      }
    });
    B.retract(); B.notes.push(`${holes.length} lỗ · ${passes} lượt · P${T.pitch}`); return B;
  },
  heightmap(setup, res) {
    const S = CAMX.stock(setup), tris = M3.ok ? M3.allTris() : new Float32Array(0);
    const nx = Math.ceil((S.x1 - S.x0) / res) + 1, ny = Math.ceil((S.y1 - S.y0) / res) + 1, h = new Float32Array(nx * ny).fill(-1e9);
    for (let t = 0; t < tris.length; t += 9) {
      const ax = tris[t], ay = tris[t + 1], az = tris[t + 2], bx = tris[t + 3], by = tris[t + 4], bz = tris[t + 5], cx = tris[t + 6], cy = tris[t + 7], cz = tris[t + 8];
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-12) continue;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - S.x0) / res)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - S.x0) / res));
      const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - S.y0) / res)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - S.y0) / res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = S.x0 + i * res, y = S.y0 + j * res, l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue; const z = l1 * az + l2 * bz + l3 * cz, k = j * nx + i; if (z > h[k]) h[k] = z;
      }
    }
    return { x0: S.x0, y0: S.y0, res, nx, ny, h, S };
  },
  pocket3d(op, T, H) {
    if (!M3.ok || !M3.solids.length) R('3D Pocket cần một khối 3D (dựng ở tab 3D hoặc nhập STL)');
    const setup = CAMX.setup(), r = T.d / 2, L0 = r + (+op.stl || 0), so = +op.stepover, S = H.S;
    const res = clamp(Math.max(S.x1 - S.x0, S.y1 - S.y0) / 260, 0.25, 2), HM = GEN.heightmap(setup, res);
    const pad = Math.ceil((r + 3) / res), nx = HM.nx + 2 * pad, ny = HM.ny + 2 * pad, x0 = HM.x0 - pad * res, y0 = HM.y0 - pad * res;
    const B = new PathB(H, op), bottom = Math.max(H.m.z0, H.bot);
    const lv0 = levels(S.z1, bottom, +op.stepdown), hist = new Map();
    for (const v of HM.h) if (v > -1e8 && v < S.z1 && v > bottom) { const k = Math.round(v * 100) / 100; hist.set(k, (hist.get(k) || 0) + 1); }
    for (const [z, c] of hist) if (c > HM.h.length * 0.01) lv0.push(z + (+op.stl || 0));
    const lv = [...new Set(lv0.map(z => Math.round(z * 1000) / 1000))].filter(z => z < S.z1).sort((a, b) => b - a).filter((z, i, a) => i === 0 || a[i - 1] - z > 0.05); let nRings = 0;
    for (const z of lv) {
      const mask = new Uint8Array(nx * ny);
      for (let j = 0; j < HM.ny; j++) for (let i = 0; i < HM.nx; i++) if (HM.h[j * HM.nx + i] >= z - 1e-6) mask[(j + pad) * nx + i + pad] = 1;
      const near = edtArg(mask, nx, ny), d = new Float32Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i, s = near[k], px = x0 + i * res, py = y0 + j * res;
        const dp = s < 0 ? 1e6 : Math.hypot((s % nx - i) * res, (Math.floor(s / nx) - j) * res) - res * 0.5;
        const ds = Math.min(px - S.x0, S.x1 - px, py - S.y0, S.y1 - py);
        d[k] = Math.min(dp, L0 + ds);
      }
      const F = { x0, y0, res, nx, ny, d };
      const rings = []; for (let k = 0; k < 400; k++) { const lp = isoLoops(F, L0 + k * so); if (!lp.length) break; rings.push(...lp); }
      for (let ring of rings) { if (op.climb === false) ring = ring.reverse(); ring = rotateTo(ring, B.cur || ring[0]); if (B.cur && B.cur.z === z && V.dist(B.cur, ring[0]) < so * 1.6 && segSafe(F, B.cur, ring[0], L0)) B.feed(ring[0].x, ring[0].y, z); else B.goto(ring[0].x, ring[0].y, z); B.loop(ring, z); nRings++; }
    }
    B.retract(); B.notes.push(`${lv.length} mức · ${nRings} vòng · lưới ${fmt(res, 2)} mm · chừa ${op.stl} mm`); return B;
  },
  finish3d(op, T, H) {
    if (!M3.ok || !M3.solids.length) R('3D Finish cần một khối 3D');
    const setup = CAMX.setup(), r = T.d / 2, cr = T.type === 'ball' ? r : T.type === 'bull' ? (+T.cr || 0) : 0, S = H.S;
    const res = clamp(Math.max(S.x1 - S.x0, S.y1 - S.y0) / 300, 0.2, 1.5), HM = GEN.heightmap(setup, res), { nx, ny, h } = HM;
    const prof = dd => dd <= r - cr ? 0 : cr - Math.sqrt(Math.max(0, cr * cr - (dd - (r - cr)) ** 2));
    const kr = Math.ceil(r / res), ker = []; for (let dj = -kr; dj <= kr; dj++) for (let di = -kr; di <= kr; di++) { const dd = Math.hypot(di, dj) * res; if (dd <= r) ker.push([di, dj, prof(dd)]); }
    const zt = new Float32Array(nx * ny), floor = Math.max(H.m.z0, H.bot) + (+op.stl || 0);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let m = -1e9; for (const [di, dj, p] of ker) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue; const v = h[jj * nx + ii] - p; if (v > m) m = v; } zt[j * nx + i] = m < -1e8 ? NaN : Math.max(m + (+op.stl || 0), floor); }
    const B = new PathB(H, op), so = Math.max(+op.stepover || 0.5, res * 0.5);
    const zAt = (x, y) => { const i = Math.round((x - HM.x0) / res), j = Math.round((y - HM.y0) / res); return i < 0 || j < 0 || i >= nx || j >= ny ? NaN : zt[j * nx + i]; };
    const slope = new Float32Array(nx * ny); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i, gx = (zt[k + 1] - zt[k - 1]) / (2 * res), gy = (zt[k + nx] - zt[k - nx]) / (2 * res); slope[k] = Math.atan(Math.hypot(gx, gy)) / DEG; }
    const slopeAt = (x, y) => { const i = Math.round((x - HM.x0) / res), j = Math.round((y - HM.y0) / res); return i < 0 || j < 0 || i >= nx || j >= ny ? 0 : slope[j * nx + i]; };
    const steepA = +op.steepAng || 45;
    const emit = (pts) => { // pts with z (NaN = gap) → linked feed runs
      const runs = []; let cur = []; pts.forEach(p => { if (isNaN(p.z)) { if (cur.length) runs.push(cur); cur = []; } else cur.push(p); }); if (cur.length) runs.push(cur);
      for (const run of runs) {
        if (run.length < 2) continue;
        const keep = [run[0]]; for (let k = 1; k < run.length - 1; k++) { const p0 = keep[keep.length - 1], p1 = run[k], p2 = run[k + 1], L = Math.hypot(p2.x - p0.x, p2.y - p0.y) || 1, t = Math.hypot(p1.x - p0.x, p1.y - p0.y) / L, cr = Math.abs((p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x)) / L; if (cr > 0.004 || Math.abs(p0.z + (p2.z - p0.z) * t - p1.z) > 0.005) keep.push(p1); } keep.push(run[run.length - 1]);
        if (!B.cur) B.goto(keep[0].x, keep[0].y, keep[0].z);
        else if (V.dist(B.cur, keep[0]) < so * 3) { const lift = Math.max(B.cur.z, keep[0].z) + 0.5; B.feed(B.cur.x, B.cur.y, lift); B.feed(keep[0].x, keep[0].y, lift); B.feed(keep[0].x, keep[0].y, keep[0].z); }
        else B.goto(keep[0].x, keep[0].y, keep[0].z);
        keep.forEach(p => B.feed(p.x, p.y, p.z));
      }
    };
    const line = (a, b, filt) => { const n = Math.max(2, Math.ceil(V.dist(a, b) / res)); const o = []; for (let k = 0; k <= n; k++) { const p = V.lerp(a, b, k / n); let z = zAt(p.x, p.y); if (filt && !isNaN(z) && !filt(p)) z = NaN; o.push({ x: p.x, y: p.y, z }); } return o; };
    const X0 = HM.x0, Y0 = HM.y0, X1 = HM.x0 + (nx - 1) * res, Y1 = HM.y0 + (ny - 1) * res, cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2, Rmax = Math.hypot(X1 - X0, Y1 - Y0) / 2;
    const parallel = (angDeg, filt) => { const a = angDeg * DEG, u = { x: Math.cos(a), y: Math.sin(a) }, nrm = { x: -u.y, y: u.x }; let dir = 1; for (let off = -Rmax; off <= Rmax; off += so) { const c = { x: cx + nrm.x * off, y: cy + nrm.y * off }; let A = V.add(c, V.mul(u, -Rmax)), Bp = V.add(c, V.mul(u, Rmax)); if (dir < 0) [A, Bp] = [Bp, A]; emit(line(A, Bp, filt)); dir = -dir; } };
    const waterline = (filt) => {
      const F = { nx, ny, res, x0: HM.x0, y0: HM.y0, d: Float32Array.from(zt, v => isNaN(v) ? -1e9 : v) };
      let top = -1e9; zt.forEach(v => { if (!isNaN(v) && v > top) top = v; });
      const dz = Math.max(+op.stepdown || so, 0.05);
      for (let z = top - dz * 0.5; z > floor + 1e-3; z -= dz) {
        for (const lp of isoLoops(F, z)) { const pts = lp.concat([lp[0]]).map(p => ({ x: p.x, y: p.y, z: filt && !filt(p) ? NaN : z })); emit(pts); }
      }
    };
    const pat = op.pattern || 'x';
    if (pat === 'x' || pat === 'y') parallel(pat === 'x' ? 0 : 90);
    else if (pat === 'xy') { parallel(0); parallel(90); }
    else if (pat === 'angle') parallel(+op.angle || 45);
    else if (pat === 'spiral') { const o = []; for (let th = 0; ; th += Math.min(0.2, res / Math.max(so * th / TAU, res))) { const r = so * th / TAU; if (r > Rmax) break; const x = cx + r * Math.cos(th), y = cy + r * Math.sin(th); o.push({ x, y, z: zAt(x, y) }); } emit(o); }
    else if (pat === 'circular') { for (let r = so; r <= Rmax; r += so) { const n = Math.max(12, Math.ceil(TAU * r / res)), o = []; for (let k = 0; k <= n; k++) { const t = k / n * TAU, x = cx + r * Math.cos(t), y = cy + r * Math.sin(t); o.push({ x, y, z: zAt(x, y) }); } emit(o); } }
    else if (pat === 'radial') { const n = Math.max(8, Math.ceil(TAU * Rmax / so)); for (let k = 0; k < n; k++) { const t = k / n * TAU, e = { x: cx + Rmax * Math.cos(t), y: cy + Rmax * Math.sin(t) }; emit(k % 2 ? line(e, { x: cx, y: cy }) : line({ x: cx, y: cy }, e)); } }
    else if (pat === 'waterline') waterline();
    else if (pat === 'steep') { parallel(+op.angle || 0, p => slopeAt(p.x, p.y) < steepA); waterline(p => slopeAt(p.x, p.y) >= steepA - 5); }
    else if (pat === 'scallop') { // constant-stepover offsets of the flat-area boundary (morphed rings)
      const F = { nx, ny, res, x0: HM.x0, y0: HM.y0, d: new Float32Array(nx * ny) }; const mask = new Uint8Array(nx * ny); zt.forEach((v, k) => { mask[k] = isNaN(v) ? 1 : 0; }); for (let i = 0; i < nx; i++) { mask[i] = 1; mask[(ny - 1) * nx + i] = 1; } for (let j = 0; j < ny; j++) { mask[j * nx] = 1; mask[j * nx + nx - 1] = 1; }
      const near = edtArg(mask, nx, ny); for (let k = 0; k < nx * ny; k++) { const q = near[k]; F.d[k] = q < 0 ? 0 : Math.hypot((k % nx) - (q % nx), Math.floor(k / nx) - Math.floor(q / nx)) * res; }
      for (let lv = so * 0.5; lv < 1e4; lv += so) { const L = isoLoops(F, lv); if (!L.length) break; L.forEach(lp => emit(lp.concat([lp[0]]).map(p => ({ x: p.x, y: p.y, z: zAt(p.x, p.y) })))); }
    }
    else parallel(0);
    B.retract(); B.notes.push(`${{ x: 'Song song X', y: 'Song song Y', xy: 'Chéo XY', angle: 'Song song ' + (+op.angle || 45) + '°', spiral: 'Xoắn ốc', circular: 'Vòng tròn', radial: 'Hướng tâm', waterline: 'Waterline (đường đồng mức)', steep: 'Dốc & phẳng', scallop: 'Bước đều (scallop)' }[pat] || pat} · bước ${op.stepover} mm · lưới ${fmt(res, 2)} mm`); return B;
  },
  // ---------- turning (x = axial Z, z = radius) ----------
  turnCtx(op) { const s = CAMX.setup(), prof = P.turnProfile; const R0 = s.stock.d / 2; return { s, prof, R0, face: +s.stock.face || 1, zEnd: prof[prof.length - 1].z }; },
  rAt(prof, z) { for (let i = 1; i < prof.length; i++) { const a = prof[i - 1], b = prof[i]; if (z <= a.z + 1e-9 && z >= b.z - 1e-9) { if (Math.abs(a.z - b.z) < 1e-9) return Math.max(a.r, b.r); return a.r + (b.r - a.r) * (z - a.z) / (b.z - a.z); } } return null; },
  tb(op) { const H = { clear: 0, ret: 0, st: 0 }; const B = new PathB(H, op); B.turn = true; return B; },
  t_face(op, T) { const c = GEN.turnCtx(op), B = GEN.tb(op); const lv = levels(c.face, 0, +op.stepdown || 0.5); lv.forEach(z => { B.push(0, z + 2, 0, c.R0 + 2); B.push(0, z, 0, c.R0 + 2); B.push(1, z, 0, -(+T.cr || 0.8), op.feed); B.push(0, z + 1, 0, 0); B.push(0, z + 2, 0, c.R0 + 2); }); B.notes.push(`${lv.length} lượt mặt đầu`); return B; },
  t_rough(op, T) {
    const c = GEN.turnCtx(op), B = GEN.tb(op), doc = +op.doc || 1.5, stl = +op.stl || 0; let n = 0;
    const minR = Math.min(...c.prof.filter(p => p.r > 0).map(p => p.r));
    for (let rp = c.R0 - doc; rp > minR + stl - 1e-6; rp -= doc) {
      let ze = c.zEnd; for (let z = 0; z >= c.zEnd; z -= 0.05) { const r = GEN.rAt(c.prof, z); if (r != null && r + stl >= rp) { ze = z; break; } }
      if (ze >= -0.05) continue;
      B.push(0, 2, 0, c.R0 + 2); B.push(0, 2, 0, rp); B.push(1, ze, 0, rp, op.feed); B.push(1, ze + 0.5, 0, rp + 0.5, op.feed); B.push(0, 2, 0, rp + 0.5); n++;
    }
    B.push(0, 2, 0, c.R0 + 2); B.notes.push(`${n} lượt thô · chừa ${stl} mm`); return B;
  },
  t_finish(op, T) { const c = GEN.turnCtx(op), B = GEN.tb(op), stl = +op.stl || 0, pts = c.prof.filter((p, i) => i > 0); B.push(0, 2, 0, c.R0 + 2); B.push(0, 2, 0, pts[0].r - 1 + stl); B.push(1, 0, 0, pts[0].r - 1 + stl, op.feed); pts.forEach(p => B.push(1, p.z, 0, p.r + stl, op.feed)); B.push(1, B.cur.x, 0, c.R0 + 1, op.feed); B.push(0, 2, 0, c.R0 + 2); B.notes.push(`Chạy theo biên dạng ${pts.length} điểm`); return B; },
  t_groove(op, T) {
    const c = GEN.turnCtx(op), B = GEN.tb(op), w = +op.gw, tw = T.d, rr = +op.gd / 2; if (w < tw) R(`groove ${w} mm is too narrow for the ${tw} mm insert`);
    const zs = []; for (let z = +op.gz; z >= +op.gz - w + tw - 1e-6; z -= tw * 0.8) zs.push(z); if (zs[zs.length - 1] > +op.gz - w + tw + 1e-6) zs.push(+op.gz - w + tw);
    zs.forEach(z => { B.push(0, z, 0, c.R0 + 2); B.push(1, z, 0, rr, op.feed); B.push(0, z, 0, c.R0 + 2); });
    B.notes.push(`${zs.length} lần cắt · rãnh ${w}×Ø${op.gd}`); return B;
  },
  t_thread(op, T) {
    const c = GEN.turnCtx(op), B = GEN.tb(op), p = +op.tpitch || T.pitch || 2, Rm = +op.tdia / 2, h = 0.6134 * p, N = clamp(+op.passes || 6, 1, 30), z0 = +op.tz0 + 2 * p, z1 = +op.tz1;
    for (let n = 1; n <= N; n++) { const d = h * Math.sqrt(n / N); B.push(0, z0, 0, Rm + 1); B.push(0, z0, 0, Rm - d); B.push(1, z1, 0, Rm - d, p * (op.rpm || T.rpm)); B.push(0, z1, 0, Rm + 1); }
    B.push(0, z0, 0, c.R0 + 2); B.thread = { p, Rm, h, N, z0, z1 }; B.notes.push(`Ren M${fmt(+op.tdia)}×${p} · ${N} lượt`); return B;
  },
  t_part(op, T) { const c = GEN.turnCtx(op), B = GEN.tb(op), z = +op.pz - T.d; B.push(0, z, 0, c.R0 + 2); let r = c.R0 + 0.5; const pk = +op.peck || 3; while (r > -0.5) { r = Math.max(-0.5, r - pk); B.push(1, z, 0, r, op.feed); if (r > -0.5) { B.push(0, z, 0, r + 0.5); B.push(1, z, 0, r + 0.2, op.feed); } } B.push(0, z, 0, c.R0 + 2); B.notes.push(`Cắt đứt tại Z ${fmt(z)}`); return B; },
  probe(op, T, H) {
    const B = new PathB(H, op), x = +op.px, y = +op.py, ez = H.m.z1; B.rapid(x, y, H.clear); B.rapid(x, y, ez + 5); B.push(3, x, y, ez - (+op.pdist || 5), +op.feed || 100); B.push(0, x, y, ez + 5); B.retract();
    B.probe = { x, y, ez, dist: +op.pdist || 5 }; B.notes.push(`Chạm mặt Z tại (${fmt(x)}, ${fmt(y)})`); return B;
  }
};

// ---------- generate / cache ----------
const CAM = {
  paths: new Map(),
  key(op, setup) { return JSON.stringify([op, setup.stock, setup.partT, setup.kind === 'turn' ? P.turnProfile : 0, M3.featKey || '', op.picks?.src === 'loops' || op.picks?.src === 'holes' ? P.ents.length + ':' + JSON.stringify(P.ents).length : 0, CAMX.tool(op.tool)]); },
  gen(op, setup = CAMX.setup()) {
    const K = OPK[op.kind], T = CAMX.tool(op.tool), key = this.key(op, setup);
    const old = this.paths.get(op.id); if (old && old.key === key) return old;
    let res;
    try {
      if (!T) R('chưa chọn dao — thêm dao phù hợp trong Thư viện dao');
      if (!K.tools.includes(T.type)) R(`'T${T.num} ${T.name}' là ${TOOL_TYPES[T.type].toLowerCase()}; nguyên công ${K.n} cắt bằng ${K.tools.map(t => TOOL_TYPES[t].toLowerCase()).join(' hoặc ')}`);
      if ((setup.kind === 'turn') !== (K.g === 'turn')) R(setup.kind === 'turn' ? 'thiết lập tiện chỉ nhận nguyên công tiện' : 'nguyên công tiện cần thiết lập Tiện');
      const H = CAMX.H(op, setup);
      if (K.g !== 'turn' && K.g !== 'probe' && op.kind !== 'face' && H.clear <= H.top) R('clearance plane not above the first cut level');
      if (K.g !== 'turn' && H.ret > H.clear) R('retract plane sits above the clearance plane');
      const t0 = performance.now(); CAM._gs = setup; let B; try { B = GEN[op.kind](op, T, H); } finally { CAM._gs = null; }
      res = { key, moves: B.m, notes: B.notes, cycle: B.cycle, thread: B.thread, probe: B.probe, turn: !!B.turn, mx: B.mx, raw: B.raw, ms: performance.now() - t0, T };
      res.stats = pathStats(res.moves);
    } catch (e) { if (!(e instanceof Refuse)) console.error(e); res = { key, err: e.message || String(e), moves: [] }; }
    this.paths.set(op.id, res); return res;
  },
  genAll(setup = CAMX.setup()) { let ok = 0, bad = 0; setup.ops.filter(o => o.on).forEach(o => { const r = this.gen(o, setup); r.err ? bad++ : ok++; }); return { ok, bad }; },
  isStale(op, setup = CAMX.setup()) { const p = this.paths.get(op.id); return !p || p.key !== this.key(op, setup); }
};
function pathStats(m) { let feed = 0, rapid = 0, t = 0; for (let i = 1; i < m.length; i++) { const a = m[i - 1], b = m[i], L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (b.t === 0) { rapid += L; t += L / 8000; } else { feed += L; t += L / Math.max(1, b.f || 1000); } } return { feed, rapid, min: t, n: m.length }; }

// ---------- checks ----------
function runChecks(setup) {
  const out = []; const S = setup.kind === 'turn' ? null : CAMX.stock(setup);
  setup.ops.filter(o => o.on).forEach(op => {
    const r = CAM.gen(op, setup), T = r.T || CAMX.tool(op.tool), nm = `${op.name}`;
    if (r.err) { out.push({ lv: 'err', op: nm, msg: r.err }); return; }
    if (r.mx && setup.kind !== 'turn') { out.push({ lv: 'warn', op: nm, msg: LANG === 'en' ? '4/5-axis path: top-down stock/vise checks skipped — verify clearances with the machine simulation' : 'Đường chạy 4/5 trục: bỏ qua kiểm tra phôi/êtô kiểu 3 trục — kiểm tra khoảng hở bằng mô phỏng máy' }); }
    else if (setup.kind !== 'turn') {
      const H = CAMX.H(op, setup);
      if (H.clear <= H.st) out.push({ lv: 'err', op: nm, msg: 'clearance plane not above the stock top' });
      let bad = null; const m = r.moves;
      for (let i = 1; i < m.length && !bad; i++) { const a = m[i - 1], b = m[i]; if (b.t !== 0) continue; const horiz = Math.hypot(b.x - a.x, b.y - a.y) > 1e-6; const inXY = p => p.x > S.x0 && p.x < S.x1 && p.y > S.y0 && p.y < S.y1; if (horiz && Math.min(a.z, b.z) < S.z1 - 1e-3 && (inXY(a) || inXY(b))) bad = b; if (!horiz && b.z < a.z && b.z < S.z1 - 1e-3 && inXY(b) && !r.cycle) bad = b; }
      if (bad) out.push({ lv: 'err', op: nm, msg: `rapid move into the stock at (${fmt(bad.x, 2)}, ${fmt(bad.y, 2)}, ${fmt(bad.z, 2)}) — refused, not posted` });
      const minZ = Math.min(...m.map(q => q.z)), depth = H.st - minZ;
      if (T && T.type !== 'probe' && depth > T.fl + 0.01 && !['face'].includes(op.kind)) out.push({ lv: 'warn', op: nm, msg: `chiều sâu ${fmt(depth, 2)} mm vượt chiều dài lưỡi ${T.fl} mm của T${T.num}` });
      if (T && depth > T.stick + 0.01) out.push({ lv: 'err', op: nm, msg: `shank/holder of T${T.num} collides with the uncut stock (sâu ${fmt(depth, 1)} > nhô dao ${T.stick})` });
      const fx = setup.fixture; if (fx.kind === 'vise' || fx.kind === 'vise2') { const jt = S.z0 + (+fx.grip || 5), rr = (T?.d || 0) / 2; const hit = m.find(q => q.t !== 0 && q.z < jt && (q.y + rr > S.y1 + 0.01 || q.y - rr < S.y0 - 0.01) && q.x > S.x0 - 75 && q.x < S.x1 + 75); if (hit) out.push({ lv: 'err', op: nm, msg: `dao chạm hàm êtô tại (${fmt(hit.x, 1)}, ${fmt(hit.y, 1)}, ${fmt(hit.z, 1)}) — hàm cao tới Z ${fmt(jt, 1)}` }); }
      if (r.cycle?.cyc === 'bore' && ['heidenhain', 'grbl'].includes(setup.post)) out.push({ lv: 'err', op: nm, msg: 'bore (G86) requires a spindle stop before rapid retract - expanded boring is not supported by this post; refused, not posted' });
    } else {
      const R0 = setup.stock.d / 2; if (T && ['t_rough', 't_finish'].includes(op.kind) && T.cr > 1.6) out.push({ lv: 'warn', op: nm, msg: 'bán kính mũi dao lớn — biên dạng sẽ bị bo góc' });
      if (op.kind === 't_part' && setup.post === 'grbl') out.push({ lv: 'err', op: nm, msg: 'GRBL không hỗ trợ tiện — chọn post Fanuc/Haas' });
    }
    if (!out.some(o => o.op === nm)) out.push({ lv: 'ok', op: nm, msg: `${r.stats.n} điểm · ${fmt(r.stats.min, 2)} phút` });
  });
  machineChecks(setup, out);
  return out;
}
function machineChecks(setup, out) {
  const M = MACHINES[setup.machine]; if (!M) return;
  if ((M.kind === 'turn') !== (setup.kind === 'turn')) out.push({ lv: 'err', op: M.n, msg: setup.kind === 'turn' ? 'máy phay không chạy được thiết lập tiện — chọn máy tiện' : 'máy tiện không chạy được thiết lập phay' });
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  setup.ops.filter(o => o.on).forEach(op => { const r = CAM.paths.get(op.id); if (!r || r.err) return; const T = CAMX.tool(op.tool);
    if (T && (op.rpm || T.rpm) > M.rpm && !(setup.kind === 'turn' && ['t_face', 't_rough', 't_finish'].includes(op.kind))) out.push({ lv: 'err', op: op.name, msg: `S${Math.round(op.rpm || T.rpm)} vượt tốc độ tối đa ${M.rpm} v/ph của ${M.n} — giảm tốc độ` });
    if ((op.feed || 0) > M.feed) out.push({ lv: 'warn', op: op.name, msg: `F${Math.round(op.feed)} lớn hơn tiến dao tối đa ${M.feed} mm/ph — máy sẽ chạy chậm hơn` });
    r.moves.forEach(m => { x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x); y0 = Math.min(y0, m.y); y1 = Math.max(y1, m.y); z0 = Math.min(z0, m.z); z1 = Math.max(z1, m.z); }); });
  if (x1 > x0 && setup.kind !== 'turn') {
    if (x1 - x0 > M.x) out.push({ lv: 'err', op: M.n, msg: `đường chạy dài ${fmt(x1 - x0, 1)} mm theo X, vượt hành trình ${M.x} mm` });
    if (y1 - y0 > M.y) out.push({ lv: 'err', op: M.n, msg: `đường chạy rộng ${fmt(y1 - y0, 1)} mm theo Y, vượt hành trình ${M.y} mm` });
    if (z1 - z0 > M.z) out.push({ lv: 'err', op: M.n, msg: `đường chạy cao ${fmt(z1 - z0, 1)} mm theo Z, vượt hành trình ${M.z} mm` });
  }
  if (!M.atc) out.push({ lv: 'ok', op: M.n, msg: 'máy đổi dao bằng tay — chương trình dừng ở mỗi T… M6 để thợ thay dao' });
  if (setup.post !== M.post && !(M.post === 'prototrak' && setup.post === 'fanuc')) out.push({ lv: 'warn', op: M.n, msg: `máy này thường dùng post ${POSTS[M.post]}, đang chọn ${POSTS[setup.post]}` });
}

// ---------- post processors ----------
const ascii = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[()]/g, '').replace(/[^\x20-\x7E]/g, '').toUpperCase();
function postProgram(setup) {
  const post = setup.post, turn = setup.kind === 'turn', L = [], O = turn ? { x: 0, y: 0, z: 0 } : CAMX.origin(setup);
  const inch = P.units === 'in', k = inch ? 1 / 25.4 : 1, dp = inch ? 4 : 3;
  const n = (v) => { let s = (+v * k).toFixed(dp).replace(/\.?0+$/, ''); if (s === '-0') s = '0'; if (!['heidenhain', 'siemens'].includes(post) && !s.includes('.')) s += '.'; return s; };
  const fF = f => inch ? (+f * k).toFixed(1).replace(/\.0$/, '') : String(Math.round(f));
  const cm = t => ['heidenhain', 'siemens'].includes(post) ? `; ${ascii(t)}` : `(${ascii(t)})`;
  const ops = setup.ops.filter(o => o.on);
  let res = ops.map(o => ({ op: o, r: CAM.gen(o, setup) }));
  const errs = runChecks(setup).filter(c => c.lv === 'err');
  if (errs.length) return { err: errs, text: '' };
  if (typeof TSAFE !== 'undefined') res = TSAFE.group(res, setup);
  if (post === 'heidenhain') return postHeidenhain(setup, res, O, n);
  if (post === 'siemens') return postSiemens(setup, res, O, n, fF, inch);
  const M = MACHINES[setup.machine] || MACHINES[MDEF.mill], trak = post === 'prototrak', PC = POSTCFG.get(setup.machine);
  const out = s => String(s).split('\n').forEach(l => l !== '' && L.push(l));
  if (!['grbl', 'prototrak'].includes(post)) { out('%'); out(`O${PC.prog || (turn ? '2001' : '1001')} ${cm(P.name || 'EASYCAM')}`); }
  out(cm('EASYCAM - CREATED BY DUC NGUYEN')); out(cm(`POST ${POSTS[post]} - ${ascii(M.n)} - ${new Date().toISOString().slice(0, 10)}`));
  const used = [...new Map(res.map(x => [x.r.T?.id, x.r.T]).filter(x => x[0])).values()];
  used.forEach(t => out(cm(`T${t.num} ${t.name} D=${inch ? fmt(t.d / 25.4, 4) + ' IN' : t.d}`)));
  const G2x = inch ? 'G20' : 'G21';
  if (turn) out(`G18 ${G2x} G40 G98`); else out(trak ? `G90 ${G2x} G17 G40 G80` : `G90 G94 G17 ${G2x} G40 G49 G80`); if (PC.head) out(PC.head);
  let last = {}; const mv = (code, p, f) => { const w = [code]; ['X', 'Y', 'Z', 'A', 'B', 'C'].forEach(a => { const v = p[a]; if (v == null) return; const sv = 'ABC'.includes(a) ? MAXP.ang(v) : n(v); if (last[a] !== sv) { w.push(a + sv); last[a] = sv; } }); if (p.I != null) w.push('I' + n(p.I), 'J' + n(p.J)); if (f != null) { const fs = typeof f === 'string' ? f : fF(f); if (last.F !== fs) { w.push('F' + fs); last.F = fs; } } if (w.length > 1) out(w.join(' ')); };
  res.forEach(({ op, r }, ri) => {
    const T = r.T, nextT = res[ri + 1]?.r.T; out(cm(op.name + ' - ' + OPK[op.kind].n)); last = {};
    const rpm = Math.min(Math.round(op.rpm || T.rpm), M.rpm || 1e9);
    if (post === 'grbl') { out(`M5`); out(cm(`TOOL CHANGE T${T.num} - ${T.name}`)); out('M0'); }
    else if (trak || !M.atc) { out(cm(`DOI DAO TAY: T${T.num} ${T.name}`)); POSTCFG.toolLines(PC, T).forEach(out); }
    else if (!op._same || TSAFE?.restart(setup)) { if (TSAFE?.restart(setup) && !turn) out(`G0 G17 G40 G80 G90 G94 ${G2x}`); POSTCFG.toolLines(PC, T, nextT).forEach(out); }
    if (turn) {
      if (r.raw) { r.raw(post, n, fF, O, T).forEach(out); out(PC.home || 'G28 U0. W0.'); out('M5'); return; }
      const css = ['t_face', 't_rough', 't_finish'].includes(op.kind);
      if (css) { out(`G50 S${M.rpm || 3000}`); out(`G96 S${Math.round((op.rpm || 200) * (inch ? 3.2808 : 1))} M3`); } else out(`G97 S${Math.min(Math.round(op.rpm || T.rpm || 600), M.rpm || 1e9)} M3`);
      POSTCFG.cool(PC, op.coolant || 'flood').forEach(out);
      if (r.thread) { const th = r.thread; mv('G0', { X: (th.Rm + 1) * 2, Z: th.z0 }); out(`G76 P0${String(Math.min(th.N, 99)).padStart(2, '0')}60 Q50 R0.05`); out(`G76 X${n((th.Rm - th.h) * 2)} Z${n(th.z1)} P${Math.round(th.h * k * (inch ? 10000 : 1000))} Q${Math.round(th.h / Math.sqrt(th.N) * k * (inch ? 10000 : 1000))} F${n(th.p)}`); }
      else r.moves.forEach(m => mv(typeof WEAR !== 'undefined' ? WEAR.code(m, m.t === 0 ? 'G0' : 'G1', post, T) : (m.t === 0 ? 'G0' : 'G1'), { X: m.z * 2, Z: m.x }, m.t === 0 ? null : m.f));
      out(PC.cOff || 'M9'); out(PC.home || 'G28 U0. W0.'); out('M5');
      return;
    }
    out(`S${rpm} M3`); if (!trak) out(op.wcs || setup.wcs); PLANE.on(setup, post, op).forEach(out);
    const m0 = r.moves[0]; if (m0) { const q0 = MAXP.q(m0, O); mv('G0', { X: q0.X, Y: q0.Y, A: q0.A, B: q0.B, C: q0.C }); if (post === 'grbl' || trak) mv('G0', { Z: q0.Z }); else if (PC.g43 !== false) { out(MAXP.g43(r, post, n(q0.Z), T)); last.Z = n(q0.Z); } else mv('G0', { Z: q0.Z }); }
    MAXP.start(r, post).forEach(out);
    if (op.coolant !== 'off' && T.type !== 'probe') POSTCFG.cool(PC, op.coolant || 'flood').forEach(out);
    if (r.cycle && post !== 'grbl') {
      const c = r.cycle, code = { spot: 'G81', drill: c.dwell ? 'G82' : 'G81', peck: 'G83', chip: 'G73', tap: 'G84', bore: 'G85' }[c.cyc] || 'G81';
      c.holes.forEach((h, i) => { if (i === 0) out(`${trak ? '' : 'G98 '}${code} X${n(h.x - O.x)} Y${n(h.y - O.y)} Z${n(c.z - O.z)} R${n(c.R - O.z)}${['G83', 'G73'].includes(code) ? ` Q${n(c.peck)}` : ''}${code === 'G82' ? ` P${Math.round(c.dwell * 1000)}` : ''} F${fF(c.f)}`); else out(`X${n(h.x - O.x)} Y${n(h.y - O.y)}`); });
      out('G80'); last = {};
    } else if (r.raw) { r.raw(post, n, fF, O, T).forEach(out); last = {}; }
    else if (r.probe) { const p = r.probe; mv('G0', { Z: p.ez + 5 - O.z }); out(`G31 Z${n(p.ez - p.dist - O.z)} F${fF(op.feed || 100)}`); out(cm('Z TIEP XUC -> #5063')); out(`G10 L2 P${+setup.wcs.slice(1) - 53} Z[#5063-${n(p.ez - O.z)}]`); mv('G0', { Z: p.ez + 5 - O.z }); }
    else { TSAFE.hsOn(setup, op, r, post, n).forEach(out); TSAFE.moves(r, op, setup, post).slice(1).forEach(m => { const g = TSAFE.g(m); mv(typeof WEAR !== 'undefined' ? WEAR.code(m, g, post, T) : g, m.I != null ? { ...MAXP.q(m, O), I: m.I, J: m.J } : MAXP.q(m, O), m.t === 0 ? null : MAXP.f(r, m)); }); TSAFE.hsOff(setup, op, r, post).forEach(out); }
    MAXP.end(r, post).forEach(out); out(PC.cOff || 'M9'); PLANE.off(setup, post, op).forEach(out);
    if (trak) mv('G0', { Z: (CAMX.stock(setup).z1 + 25) - O.z });
    else if (post !== 'grbl') { if (PC.home && PC.home !== 'G28') out(PC.home); else { out('G91 G28 Z0.'); out('G90'); } }
    out('M5'); TSAFE.brk(setup, op, T, res[ri + 1], post).forEach(out);
  });
  if (PC.foot) out(PC.foot); else if (!['grbl', 'prototrak'].includes(post)) { out(turn ? 'G28 U0. W0.' : 'G91 G28 Y0.'); out('G90'); }
  out(PC.end || 'M30'); if (post !== 'grbl') out('%');
  let ln = 0; const text = L.filter(Boolean).map(l => ['haas', 'fanuc', 'mach3', 'linuxcnc'].includes(post) && l !== '%' && !/^O\d/.test(l) ? `N${(++ln) * 5} ${l}` : l).join('\n');
  return { text, res };
}
function postSiemens(setup, res, O, n, fF, inch) {
  const PC = POSTCFG.get(setup.machine), L = [], out = s => String(s).split('\n').forEach(l => l !== '' && L.push(l)), turn = setup.kind === 'turn', M = MACHINES[setup.machine] || MACHINES[MDEF.mill];
  out(`; EASYCAM - CREATED BY DUC NGUYEN`); out(`; ${ascii(P.name)} - SINUMERIK 840D - ${new Date().toISOString().slice(0, 10)}`);
  out(turn ? `G18 G90 ${inch ? 'G70' : 'G71'} G40 G95` : `G17 G90 ${inch ? 'G70' : 'G71'} G40 G94`);
  if (!turn) { const S = CAMX.stock(setup); out(`WORKPIECE(,"",,"BOX",112,${n(S.z1 - O.z)},${n(S.z0 - O.z)},-80,${n(S.x0 - O.x)},${n(S.y0 - O.y)},${n(S.x1 - O.x)},${n(S.y1 - O.y)})`); }
  let last = {};
  const mv = (code, p, f) => { const w = [code]; ['X', 'Y', 'Z', 'A', 'B', 'C'].forEach(a => { const v = p[a]; if (v == null) return; const sv = 'ABC'.includes(a) ? MAXP.ang(v, true) : n(v); if (last[a] !== sv) { w.push(a + sv); last[a] = sv; } }); if (p.I != null) w.push('I' + n(p.I), 'J' + n(p.J)); if (f != null) { const fs = typeof f === 'string' ? f : fF(f); if (last.F !== fs) { w.push('F' + fs); last.F = fs; } } if (w.length > 1) out(w.join(' ')); };
  if (PC.head) out(PC.head);
  res.forEach(({ op, r }, ri) => {
    const T = r.T; out(`; ${ascii(op.name)} - ${OPK[op.kind].n}`); last = {};
    if (!op._same || TSAFE?.restart(setup)) POSTCFG.toolLines(PC, T).forEach(out);
    if (turn) {
      if (r.raw) { r.raw(post, n, fF, O, T).forEach(out); out(PC.home || 'G28 U0. W0.'); out('M5'); return; }
      const css = ['t_face', 't_rough', 't_finish'].includes(op.kind);
      if (css) { out(`LIMS=${M.rpm || 3000}`); out(`G96 S${Math.round((op.rpm || 200) * (inch ? 3.2808 : 1))} M3`); } else out(`G97 S${Math.round(op.rpm || T.rpm || 600)} M3`);
      POSTCFG.cool(PC, op.coolant || 'flood').forEach(out); out('DIAMON');
      if (r.thread) { const th = r.thread; out(`CYCLE99(${n(th.z0)},${n(th.Rm * 2)},${n(th.z1)},${n(th.Rm * 2)},1,1,${n(th.h)},0.05,30,0,${th.N},1,${n(th.p)},3,0.5,0,0,0,0,0,0.1,0,0,0,"")`); }
      else r.moves.forEach(m => out(`${typeof WEAR !== 'undefined' ? WEAR.code(m, m.t === 0 ? 'G0' : 'G1', 'siemens', T) : (m.t === 0 ? 'G0' : 'G1')} X${n(m.z * 2)} Z${n(m.x)}${m.t ? ' F' + fF(m.f) : ''}`));
      out(PC.cOff || 'M9'); out('M5'); return;
    }
    out(`S${Math.min(Math.round(op.rpm || T.rpm), M.rpm || 1e9)} M3`); out(op.wcs || setup.wcs); PLANE.on(setup, 'siemens', op).forEach(out);
    const m0 = r.moves[0]; if (m0) { const q0 = MAXP.q(m0, O); mv('G0', { X: q0.X, Y: q0.Y, A: q0.A, B: q0.B, C: q0.C }); mv('G0', { Z: q0.Z }); }
    MAXP.start(r, 'siemens').forEach(out);
    if (op.coolant !== 'off' && T.type !== 'probe') POSTCFG.cool(PC, op.coolant || 'flood').forEach(out);
    if (r.cycle) {
      const c = r.cycle, RTP = n(CAMX.H(op, setup).clear - O.z), RFP = n(CAMX.H(op, setup).st - O.z), SDIS = n(c.R - CAMX.H(op, setup).st), DP = n(c.z - O.z);
      const cyc = c.cyc === 'peck' || c.cyc === 'chip' ? `CYCLE83(${RTP},${RFP},${SDIS},${DP},,${n(c.R - O.z - c.peck)},,${n(c.peck)},0,0,1,${c.cyc === 'chip' ? 0 : 1})` : c.cyc === 'tap' ? `CYCLE84(${RTP},${RFP},${SDIS},${DP},,0,3,,${n(T.pitch)},0,${Math.round(T.rpm)},${Math.round(T.rpm)})` : c.cyc === 'bore' ? `CYCLE85(${RTP},${RFP},${SDIS},${DP},,0,${fF(c.f)},${fF(c.f)})` : c.dwell ? `CYCLE82(${RTP},${RFP},${SDIS},${DP},,${c.dwell})` : `CYCLE81(${RTP},${RFP},${SDIS},${DP})`;
      out(`F${fF(c.f)}`); out(`MCALL ${cyc}`); c.holes.forEach(h => out(`X${n(h.x - O.x)} Y${n(h.y - O.y)}`)); out('MCALL'); last = {};
    } else if (r.raw) { r.raw('siemens', n, fF, O, T).forEach(out); last = {}; }
    else if (r.probe) { const p = r.probe; mv('G0', { Z: p.ez + 5 - O.z }); out(`MEAS=1 G1 Z${n(p.ez - p.dist - O.z)} F${fF(op.feed || 100)}`); out('STOPRE'); out(`IF $AC_MEA[1]==0 GOTOF NOHIT`); out(`$P_UIFR[1,Z,TR]=$AA_MM[Z]-${n(p.ez - O.z)}`); out('NOHIT:'); mv('G0', { Z: p.ez + 5 - O.z }); }
    else { TSAFE.hsOn(setup, op, r, 'siemens', n).forEach(out); TSAFE.moves(r, op, setup, 'siemens').slice(1).forEach(m => { const g = TSAFE.g(m); mv(typeof WEAR !== 'undefined' ? WEAR.code(m, g, 'siemens', T) : g, m.I != null ? { ...MAXP.q(m, O), I: m.I, J: m.J } : MAXP.q(m, O), m.t === 0 ? null : MAXP.f(r, m)); }); TSAFE.hsOff(setup, op, r, 'siemens').forEach(out); }
    MAXP.end(r, 'siemens').forEach(out); out(PC.cOff || 'M9'); PLANE.off(setup, 'siemens', op).forEach(out); out(PC.home ? (/^SUPA Z0$/.test(PC.home) ? 'SUPA G0 Z0 D0' : PC.home) : 'SUPA G0 Z0 D0'); out('M5'); TSAFE.brk(setup, op, T, res[ri + 1], 'siemens').forEach(out);
  });
  if (PC.foot) out(PC.foot);
  out(PC.end || 'M30');
  return { text: L.join('\n'), res };
}
function postHeidenhain(setup, res, O, n) {
  const L = []; let k = 0; const out = s => L.push(`${k++} ${s}`); const S = CAMX.stock(setup); const f = v => (v >= 0 ? '+' : '') + n(v);
  out(`BEGIN PGM EASYCAM MM`); out(`; EASYCAM - CREATED BY DUC NGUYEN`);
  out(`BLK FORM 0.1 Z X${f(S.x0 - O.x)} Y${f(S.y0 - O.y)} Z${f(S.z0 - O.z)}`); out(`BLK FORM 0.2 X${f(S.x1 - O.x)} Y${f(S.y1 - O.y)} Z${f(S.z1 - O.z)}`);
  res.forEach(({ op, r }) => {
    const T = r.T; out(`; ${ascii(op.name)}`); out(`TOOL CALL ${T.num} Z S${Math.round(op.rpm || T.rpm)}`); out(`L Z+${n(r.moves[0]?.z - O.z || 50)} R0 FMAX M3 M8`);
    MAXP.start(r, 'heidenhain').forEach(out); PLANE.on(setup, 'heidenhain', op).forEach(out);
    if (r.raw) { r.raw('heidenhain', n, null, O, T).forEach(out); } else {
    let lf = null; TSAFE.hsOn(setup, op, r, 'heidenhain', n).forEach(out); TSAFE.moves(r, op, setup, 'heidenhain').slice(1).forEach(m => { const fe = m.t === 0 ? 'FMAX' : (lf === m.f ? '' : 'F' + Math.round(m.f)); if (m.t) lf = m.f; const q = MAXP.q(m, O); out(`L X${f(q.X)} Y${f(q.Y)} Z${f(q.Z)}${['A', 'B', 'C'].map(a => q[a] != null ? ` ${a}${q[a] >= 0 ? '+' : ''}${MAXP.ang(q[a], true)}` : '').join('')} R0 ${fe}`.trim()); }); }
    MAXP.end(r, 'heidenhain').forEach(out); PLANE.off(setup, 'heidenhain', op).forEach(out);
    out(`L Z+100 R0 FMAX M9`);
  });
  out('M30'); out('END PGM EASYCAM MM'); return { text: L.join('\n'), res };
}
