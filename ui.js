// EasyCAM — UI shell: workspaces, tool-group cards, property cards, dialogs, mobile sheets, NC page, boot
'use strict';
const REFS = { st: 'Đỉnh phôi', mt: 'Đỉnh chi tiết', mb: 'Đáy chi tiết', sb: 'Đáy phôi', face: 'Mặt đã chọn', abs: 'Tuyệt đối (Z)' };
const KG = { mill2d: ['face', 'contour', 'pocket', 'rest', 'adaptive', 'offset2d', 'slot', 'troch', 'trace', 'engrave', 'vcarve', 'chamfer2d', 'circular', 'bore', 'thread'], m3: ['pocket3d', 'finish3d'], turn: ['t_face', 't_rough', 't_finish', 't_groove', 't_thread', 't_part'] };
const ALLMILL = [...KG.mill2d, 'drill', ...KG.m3, 'probe'];
const F_ = (tab, k, l, t, kinds, x = {}) => ({ tab, k, l, t, kinds, ...x });
// op fields that carry a length / feed / surface speed — shown and typed in the app's units (IN or MM)
const OPF_LEN = new Set(['ax', 'ay', 'bot.off', 'bx', 'by', 'clear', 'cut.off', 'cw', 'cx', 'cy', 'doc', 'extA', 'extB', 'floorSo', 'fwd', 'gd', 'gw', 'gz', 'helixR', 'infeed', 'leadLen', 'pdist', 'peck', 'prevD', 'px', 'py', 'pz', 'r', 'ret', 'smooth', 'stepdown', 'stepover', 'stl', 'tabH', 'tabW', 'tdia', 'top.off', 'tpitch', 'tz0', 'tz1', 'width', 'wearR', 'wearZ', 'wearX']), OPF_FEED = new Set(['feed', 'plunge']);
const opUF = (op, k) => { const u = UK(); if (u === 1) return 1; if (OPF_LEN.has(k) || OPF_FEED.has(k)) return u; if (k === 'rpm' && ['t_face', 't_rough', 't_finish'].includes(op?.kind)) return 1 / 3.2808; return 1; };
const opUL = l => UK() > 1 ? l.replace('(mm/ph)', '(in/min)').replace('(mm)', '(in)') : l;
const OPF = [
  F_('tool', 'feed', 'Tiến dao F (mm/ph)', 'num', '*'), F_('tool', 'plunge', 'Tiến dao xuống (mm/ph)', 'num', ALLMILL), F_('tool', 'rpm', 'Tốc độ S (v/ph)', 'num', '*'),
  F_('tool', 'coolant', 'Tưới nguội', 'sel', '*', { opts: { flood: 'Tưới tràn', tsc: 'Tưới xuyên trục (TSC)', mist: 'Phun sương', air: 'Thổi khí', off: 'Tắt' } }), F_('tool', 'climb', 'Phay thuận (climb)', 'bool', [...KG.mill2d, ...KG.m3]),
  F_('geo', 'side', 'Phía cắt', 'sel', ['contour', 'chamfer2d'], { opts: { auto: 'Tự động', inside: 'Trong', outside: 'Ngoài' } }),
  F_('geo', 'ax', 'A X', 'num', ['slot', 'troch']), F_('geo', 'ay', 'A Y', 'num', ['slot', 'troch']), F_('geo', 'bx', 'B X', 'num', ['slot', 'troch']), F_('geo', 'by', 'B Y', 'num', ['slot', 'troch']),
  F_('geo', 'width', 'Rộng rãnh', 'num', ['slot', 'troch']), F_('geo', 'extA', 'Kéo quá A', 'num', ['slot']), F_('geo', 'extB', 'Kéo quá B', 'num', ['slot']), F_('geo', 'fwd', 'Bước tiến loop', 'num', ['troch']),
  F_('geo', 'cx', 'Tâm X', 'num', ['circular']), F_('geo', 'cy', 'Tâm Y', 'num', ['circular']), F_('geo', 'r', 'Bán kính', 'num', ['circular']),
  F_('geo', 'px', 'Điểm dò X', 'num', ['probe']), F_('geo', 'py', 'Điểm dò Y', 'num', ['probe']), F_('geo', 'pdist', 'Quãng dò', 'num', ['probe']),
  F_('geo', 'cw', 'Rộng vát', 'num', ['chamfer2d']), F_('geo', 'cang', 'Góc vát (°)', 'num', ['chamfer2d']),
  F_('geo', 'gz', 'Vị trí rãnh Z', 'num', ['t_groove']), F_('geo', 'gw', 'Rộng rãnh', 'num', ['t_groove']), F_('geo', 'gd', 'Ø đáy rãnh', 'num', ['t_groove']),
  F_('geo', 'tz0', 'Ren từ Z', 'num', ['t_thread']), F_('geo', 'tz1', 'Ren đến Z', 'num', ['t_thread']), F_('geo', 'tdia', 'Ø đỉnh ren', 'num', ['t_thread']), F_('geo', 'tpitch', 'Bước ren', 'num', ['t_thread']), F_('geo', 'pz', 'Cắt đứt tại Z', 'num', ['t_part']),
  F_('heights', 'clear', 'Clearance (trên đỉnh phôi)', 'num', ALLMILL), F_('heights', 'ret', 'Retract (trên đỉnh phôi)', 'num', ALLMILL),
  F_('heights', 'cut.ref', 'Cắt tại Z — mốc', 'ref', ['face']), F_('heights', 'cut.off', 'Bù (mm)', 'num', ['face']), F_('heights', 'staged', 'Cắt theo bậc (stepdown)', 'bool', ['face']),
  F_('heights', 'top.ref', 'Top — mốc', 'ref', ALLMILL.filter(k => !['face', 'probe', 'pocket3d', 'finish3d'].includes(k))), F_('heights', 'top.off', 'Top — bù', 'num', ALLMILL.filter(k => !['face', 'probe', 'pocket3d', 'finish3d'].includes(k))),
  F_('heights', 'bot.ref', 'Bottom — mốc', 'ref', ALLMILL.filter(k => !['face', 'probe'].includes(k))), F_('heights', 'bot.off', 'Bottom — bù', 'num', ALLMILL.filter(k => !['face', 'probe'].includes(k))),
  F_('passes', 'stepdown', 'Bước xuống (mm)', 'num', ['face', 'contour', 'pocket', 'adaptive', 'offset2d', 'slot', 'troch', 'trace', 'engrave', 'circular', 'bore', 'pocket3d', 't_face']),
  F_('passes', 'stepover', 'Bước ngang (mm)', 'num', ['face', 'pocket', 'offset2d', 'slot', 'circular', 'pocket3d', 'finish3d']), F_('passes', 'stl', 'Lượng chừa (mm)', 'num', ['contour', 'pocket', 'adaptive', 'offset2d', 'circular', 'bore', 'pocket3d', 'finish3d', 't_rough', 't_finish']),
  F_('passes', 'strategy', 'Chiến lược', 'sel', ['pocket'], { opts: { auto: 'Tự động (offset từ tâm)', rings: 'Offset theo biên', zigzag: 'Song song (zigzag)' } }), F_('passes', 'passStart', 'Bắt đầu từ', 'sel', ['pocket', 'offset2d', 'adaptive'], { opts: { auto: 'Tự động (giữa ra)', outside: 'Ngoài vào', inside: 'Trong ra' } }),
  F_('passes', 'load', 'Tải tối ưu (% D)', 'num', ['adaptive']), F_('passes', 'tabs', 'Số tab giữ', 'num', ['contour']), F_('passes', 'tabW', 'Rộng tab', 'num', ['contour']), F_('passes', 'tabH', 'Cao tab', 'num', ['contour']),
  F_('passes', 'flat', 'Phay phẳng đáy', 'bool', ['vcarve']), F_('passes', 'floorSo', 'Bước đáy', 'num', ['vcarve']),
  F_('passes', 'cycle', 'Chu trình', 'sel', ['drill'], { opts: { auto: 'Tự động theo dao', spot: 'Khoan tâm', drill: 'Khoan (G81)', peck: 'Khoan mổ (G83)', chip: 'Bẻ phoi (G73)', tap: 'Taro cứng (G84)', bore: 'Doa (G85)' } }),
  F_('passes', 'peck', 'Chiều sâu mổ (0 = D)', 'num', ['drill']), F_('passes', 'dwell', 'Dừng đáy (s)', 'num', ['drill']), F_('passes', 'through', 'Khoan xuyên + mũi', 'bool', ['drill']),
  F_('passes', 'pattern', 'Mẫu chạy', 'sel', ['finish3d'], { opts: { x: 'Song song X', y: 'Song song Y', xy: 'Chéo XY (2 lớp)', angle: 'Song song theo góc', spiral: 'Xoắn ốc', circular: 'Vòng tròn đồng tâm', radial: 'Hướng tâm', waterline: 'Waterline (đồng mức Z)', steep: 'Dốc & phẳng', scallop: 'Bước đều (scallop)' } }), F_('passes', 'angle', 'Góc chạy °', 'num', ['finish3d']), F_('passes', 'steepAng', 'Góc dốc phân chia °', 'num', ['finish3d']), F_('tool', 'prevD', 'Ø dao trước (đã phá thô)', 'num', ['rest']), F_('passes', 'infeed', 'Ăn dao hướng kính / lượt', 'num', ['thread']),
  F_('passes', 'doc', 'Chiều sâu cắt (bán kính)', 'num', ['t_rough']), F_('passes', 'passes', 'Số lượt ren', 'num', ['t_thread']), F_('passes', 'peck', 'Mổ (mm)', 'num', ['t_part']),
  F_('lead', 'entry', 'Vào dao', 'sel', ['pocket', 'adaptive', 'offset2d', 'circular', 'contour'], { opts: { plunge: 'Thẳng xuống (plunge)', helix: 'Xoắn ốc (helix)', ramp: 'Dốc (ramp)' } }), F_('lead', 'helixR', 'Bán kính helix', 'num', ['pocket', 'adaptive', 'offset2d', 'circular']), F_('lead', 'rampAng', 'Góc ramp (°)', 'num', ['pocket', 'adaptive', 'offset2d', 'circular', 'contour']),
  F_('lead', 'lead', 'Lead in/out', 'sel', ['contour'], { opts: { none: 'Không', linear: 'Vuông góc', tangent: 'Tiếp tuyến thẳng', arc: 'Cung tiếp tuyến' } }), F_('lead', 'leadLen', 'Chiều dài lead', 'num', ['contour']), F_('lead', 'keepDown', 'Giữ dao dưới khi nối vòng', 'bool', ['adaptive']),
  F_('passes', 'method', 'Phương pháp', 'sel', ['adaptive'], { opts: { spiral: 'Xoắn ốc tải đều', troch: 'Trochoidal' } }), F_('passes', 'smooth', 'Bo góc đường chạy R (0 = tự động)', 'num', ['adaptive', 'offset2d', 'pocket']), F_('passes', 'feedOpt', 'Tối ưu feed theo góc ăn dao', 'bool', ['adaptive'])
];
const getP = (o, k) => k.split('.').reduce((a, b) => a?.[b], o);
const setP = (o, k, v) => { const ks = k.split('.'), last = ks.pop(); ks.reduce((a, b) => a[b] ||= {}, o)[last] = v; };

const UI = {
  ws: 'cad', closed: new Set(['cad:help', 'm3d:selinfo']), opTab: 'tool', multi: false, rightHidden: false, sheetGroup: null,
  WS: [{ k: 'cad', n: 'Vẽ 2D', ic: 'cad', view: 'c2d' }, { k: 'm3d', n: '3D', ic: 'cube', view: 'v3' }, { k: 'cam', n: 'CAM', ic: 'cam', view: 'v3' }, { k: 'auto', n: 'Auto', ic: 'auto' }, { k: 'grind', n: 'Mài', ic: 'grind' }, { k: 'edm', n: 'EDM', ic: 'edm' }, { k: 'lib', n: 'Dao & Gá', ic: 'lib' }, { k: 'mat', n: 'Vật liệu', ic: 'mat' }, { k: 'nest', n: 'Xếp tấm', ic: 'nest' }, { k: 'calc', n: 'Tính', ic: 'calc' }, { k: 'nc', n: 'NC', ic: 'nc' }, { k: 'guide', n: 'Hướng dẫn', ic: 'guide' }, { k: 'prefs', n: 'Cài đặt', ic: 'settings' }],
  TABS: ['cad', 'm3d', 'cam', 'auto', 'calc'],
  hashOf(k) { return k === 'm3d' ? '3d' : k; }, wsOf(h) { return h === '3d' ? 'm3d' : this.WS.some(w => w.k === h) ? h : null; },
  phone() { return innerWidth <= 900; },
  groups() {
    const T = (id, n, ic, act, x = {}) => ({ id, n, ic, act, ...x });
    if (this.ws === 'cad') return [
      { id: 'draw', n: 'Vẽ', ic: 'pline', items: [T('select', 'Chọn', 'select'), T('pan', 'Kéo', 'pan'), T('point', 'Điểm', 'point'), T('line', 'Đoạn thẳng', 'line'), T('pline', 'Đa tuyến', 'pline'), T('rect', 'Chữ nhật', 'rect'), T('circle', 'Đường tròn', 'circle'), T('arc', 'Cung 3 điểm', 'arc'), T('polygon', 'Đa giác', 'polygon')].map(x => ({ ...x, act: () => CAD.setTool(x.id), on: () => CAD.tool === x.id })) },
      { id: 'mod', n: 'Sửa', ic: 'trim', items: [T('move', 'Di chuyển', 'move'), T('copyobj', 'Sao chép', 'copyobj'), T('rotate', 'Xoay', 'rotate'), T('mirror', 'Đối xứng', 'mirror'), T('trim', 'Cắt tỉa', 'trim'), T('extend', 'Kéo dài', 'extend'), T('fillet', 'Bo góc', 'fillet'), T('offset', 'Song song', 'offset'), T('explode', 'Phá khối', 'explode'), T('erase', 'Xóa', 'erase')].map(x => ({ ...x, act: () => CAD.setTool(x.id), on: () => CAD.tool === x.id })) },
      { id: 'cons', n: 'Ràng buộc', ic: 'cperp', items: [T('chor', 'Nằm ngang', 'chor'), T('cver', 'Thẳng đứng', 'cver'), T('cpar', 'Song song', 'cpar'), T('cperp', 'Vuông góc', 'cperp'), T('ceq', 'Bằng nhau', 'ceq')].map(x => ({ ...x, act: () => CAD.setTool(x.id), on: () => CAD.tool === x.id })).concat([T('cclear', 'Bỏ hết', 'cclear', () => { edit2D('Bỏ ràng buộc', () => { P.cons = []; }); toast('Đã bỏ mọi ràng buộc'); })]) },
      { id: 'dims', n: 'Kích thước', ic: 'dim', items: [T('dim', 'Thẳng', 'dim'), T('dimr', 'Bán kính', 'dimr'), T('dimd', 'Đường kính', 'dimd')].map(x => ({ ...x, act: () => CAD.setTool(x.id), on: () => CAD.tool === x.id })).concat([{ id: 'autodim', n: 'Tự động', ic: 'autodim', act: () => AUTODIM.run(), on: () => false }, { id: 'autodimx', n: 'Xoá tự động', ic: 'trash', act: () => AUTODIM.clear(), on: () => false }]) },
      { id: 'snap', n: 'Bắt điểm', ic: 's_end', items: [['end', 'Điểm cuối', 's_end'], ['mid', 'Trung điểm', 's_mid'], ['cen', 'Tâm', 's_cen'], ['int', 'Giao điểm', 's_int'], ['perp', 'Vuông góc', 's_perp'], ['quad', 'Góc phần tư', 's_cen'], ['grid', 'Lưới', 's_grid'], ['ortho', 'Ortho (F8)', 'ortho']].map(([k, n, ic]) => T('snap_' + k, n, ic, () => { Snap[k] = !Snap[k]; this.syncTools(); this.snapBar(); }, { tog: true, on: () => Snap[k] })) },
      { id: 'vf', n: 'Xem & tệp', ic: 'fit', items: [T('newdwg', 'Bản vẽ mới', 'trash', () => IMP.newDrawing()), T('imp2', 'Nhập tệp', 'import', () => IMP.pick2D()), T('fit', 'Vừa màn', 'fit', () => CAD.fit()), T('grid', 'Lưới', 'grid', () => { CAD.showGrid = !CAD.showGrid; CAD.draw(); this.syncTools(); }, { tog: true, on: () => CAD.showGrid }), T('idxf', 'Nhập DXF', 'import', () => pickFile('.dxf', t => DXF.import(t))), T('edxf', 'Xuất DXF', 'export', () => saveFile((P.name || 'easycam') + '.dxf', DXF.export(), 'application/dxf'))] }
    ];
    if (this.ws === 'm3d') {
      if (M3.sketch) return [
        { id: 'sk', n: 'Phác thảo', ic: 'sketch', items: [['sk_line', 'Đường / đa giác', 'pline'], ['sk_rect', 'Chữ nhật', 'rect'], ['sk_circle', 'Đường tròn', 'circle'], ['sk_poly', 'Đa giác đều', 'polygon']].map(([k, n, ic]) => T(k, n, ic, () => { M3.sketch.tool = k; M3.sketch.cur = null; this.syncTools(); M3.drawSketch(); }, { on: () => M3.sketch?.tool === k })).concat([T('sk2d', 'Lấy từ 2D', 'cad', () => M3.skFrom2D())]) },
        { id: 'skf', n: 'Hoàn tất', ic: 'check', items: [T('skok', 'Xong', 'check', () => M3.endSketch(true)), T('skx', 'Hủy', 'close', () => M3.endSketch(false)), T('ext', 'Đùn ngay', 'extrude', () => M3.addFeature('extrude')), T('cutn', 'Cắt ngay', 'cutx', () => M3.addFeature('cut')), T('rev', 'Xoay ngay', 'revolve', () => M3.addFeature('revolve'))] }
      ];
      return [
        { id: 'sk', n: 'Phác thảo', ic: 'sketch', items: [T('pXY', 'Mặt XY', 'plane', () => M3.startSketch('XY')), T('pXZ', 'Mặt XZ', 'vfront', () => M3.startSketch('XZ')), T('pYZ', 'Mặt YZ', 'vright', () => M3.startSketch('YZ')), T('pF', 'Trên mặt chọn', 'face', () => M3.startSketch('face'))] },
        { id: 'feat', n: 'Tạo khối', ic: 'extrude', items: [T('ext', 'Đùn', 'extrude', () => M3.addFeature('extrude')), T('cut', 'Cắt', 'cutx', () => M3.addFeature('cut')), T('rev', 'Xoay', 'revolve', () => M3.addFeature('revolve'))] },
        { id: 'mod3', n: 'Hiệu chỉnh', ic: 'fillet3', items: [T('fil', 'Bo tròn cạnh', 'fillet3', () => M3.edgeMod('fillet')), T('cha', 'Vát mép', 'chamfer', () => M3.edgeMod('chamfer')), T('del', 'Xóa khối chọn', 'trash', () => this.delFeat())] },
        { id: 'view', n: 'Hướng nhìn', ic: 'viso', items: [T('vf', 'Trước', 'vfront', () => M3.setView('front')), T('vt', 'Trên', 'vtop', () => M3.setView('top')), T('vr', 'Phải', 'vright', () => M3.setView('right')), T('vi', 'Isometric', 'viso', () => M3.setView('iso')), T('vp', 'Trực giao', 'persp', () => M3.toggleProj(), { tog: true, on: () => M3.cam === M3.camO }), T('vfit', 'Vừa màn', 'fit', () => M3.fit())] },
        { id: 'f3', n: 'Tệp 3D', ic: 'stl', items: [T('imesh', 'Nhập STL/OBJ', 'import', () => pickFile('.stl,.obj', (d, n) => M3.importMesh(d, n), true)), T('estl', 'Xuất STL', 'stl', () => M3.exportSTL()), T('eobj', 'Xuất OBJ', 'export', () => M3.exportOBJ()), T('istep', 'Nhập STEP', 'import', () => pickFile('.step,.stp', (t, n) => STEP.import(t, n))), T('estep', 'Xuất STEP', 'file', () => STEP.export())] }
      ];
    }
    if (this.ws === 'cam') {
      const add = k => T('op_' + k, OPK[k].vi, OPK[k].ic, () => this.addOp(k));
      return [
        { id: 'setup', n: 'Thiết lập', ic: 'setup', items: [T('nsm', 'Phay mới', 'setup', () => this.addSetup('mill')), T('nst', 'Tiện mới', 't_rough', () => this.addSetup('turn')), T('tl', 'Dao', 'tool', () => this.setWs('lib')), T('fx', 'Đồ gá', 'fixture', () => this.setWs('lib'))] },
        { id: 'm2', n: 'Phay 2D', ic: 'op_pocket', items: ['face', 'contour', 'pocket', 'rest', 'adaptive', 'offset2d', 'slot', 'troch', 'trace', 'engrave', 'vcarve', 'chamfer2d', 'circular'].map(add) },
        { id: 'hole', n: 'Lỗ & ren', ic: 'op_drill', items: ['drill', 'bore', 'thread'].map(add) },
        { id: 'm3', n: 'Phay 3D', ic: 'op_pocket3d', items: ['pocket3d', 'finish3d', 'ncfile'].map(add) },
        { id: 'mx', n: '4/5 trục', ic: 'op_wrap4', items: ['wrap4', 'rough4', 'finish4', 'swarf5', 'deburr5', 'tilt5'].filter(k => OPK[k]).map(add) },
        { id: 'tn', n: 'Tiện', ic: 't_rough', items: KG.turn.map(add) },
        { id: 'pr', n: 'Đo', ic: 'probe', items: [add('probe')] },
        { id: 'run', n: 'Chạy', ic: 'generate', items: [T('gen', 'Tạo tất cả', 'generate', () => this.genAll()), T('simA', 'Mô phỏng', 'sim', () => CAMV.simStart()), T('simO', 'Mô phỏng NC chọn', 'play', () => CAMV.selOp ? CAMV.simStart(CAMV.selOp) : toast('Chọn một nguyên công trước')), T('mdl', 'Hiện chi tiết', 'eye', () => { CAMV.showModel = !CAMV.showModel; CAMV.build(); this.syncTools(); }, { tog: true, on: () => CAMV.showModel }), T('post', 'Xuất NC', 'post', () => this.setWs('nc'))] }
      ];
    }
    if (this.ws === 'lib') return [{ id: 'lb', n: 'Thư viện', ic: 'lib', items: [T('add', 'Thêm dao', 'plus', () => Lib.add()), T('exp', 'Xuất JSON', 'export', () => saveFile('easycam-tools.json', JSON.stringify(P.tools, null, 1), 'application/json')), T('back', 'Về CAM', 'cam', () => this.setWs('cam'))] }, { id: 'lc', n: 'Lọc dao', ic: 'tool', items: Object.entries(Lib.cats).map(([k, v]) => T('c_' + k, v, { all: 'lib', mill: 'tool', hole: 'op_drill', special: 'op_vcarve', turn: 't_rough', probe: 'probe' }[k], () => { Lib.filter = k; Lib.render(); this.syncTools(); }, { on: () => Lib.filter === k })) }];
    if (this.ws === 'nc') return [{ id: 'nc', n: 'Chương trình', ic: 'post', items: [T('rp', 'Post lại', 'post', () => this.renderNC(true)), T('cp', 'Sao chép', 'copy', () => this._nc && copyText(this._nc)), T('dl', 'Tải xuống', 'download', () => this.dlNC()), T('bk', 'Về CAM', 'cam', () => this.setWs('cam'))] }, { id: 'ps', n: 'Bộ hậu xử lý', ic: 'settings', items: Object.entries(POSTS).map(([k, v]) => T('p_' + k, v, 'nc', () => { editSec('Đổi post', ['setups'], () => CAMX.setup().post = k); this.renderNC(); this.syncTools(); }, { on: () => CAMX.setup().post === k })) }];
    return [];
  },
  init() {
    $('#ws').innerHTML = this.WS.map(w => `<button data-ws="${w.k}">${icon(w.ic)}<span>${L(w.n)}</span></button>`).join('');
    $('#ws').onclick = e => { const b = e.target.closest('[data-ws]'); if (b) this.setWs(b.dataset.ws); };
    $('#tabbar').innerHTML = this.TABS.map(k => { const w = this.WS.find(x => x.k === k); return `<button data-tab="${k}"><span class="tb-ic">${icon(w.ic)}</span>${L(w.n)}</button>`; }).join('') + `<button data-tab="more"><span class="tb-ic">${icon('more')}</span>${L('Thêm')}</button>`;
    $('#tabbar').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; b.dataset.tab === 'more' ? this.moreSheet() : this.setWs(b.dataset.tab); };
    [['#bUndo', 'undo', () => History.undo()], ['#bRedo', 'redo', () => History.redo()], ['#bFile', 'file', () => this.fileMenu()], ['#bTheme', 'theme', () => this.themeDlg()], ['#bPanel', 'panel', () => this.togglePanel()], ['#bMore', 'more', () => this.moreSheet()]].forEach(([s, ic, f]) => { const el = $(s); if (el) { el.innerHTML = icon(ic); el.onclick = f; } });
    this.syncTg = () => { $('#bUnits').textContent = P.units === 'in' ? 'IN' : 'MM'; $('#bLang').textContent = LANG === 'en' ? 'EN' : 'VI'; };
    $('#bUnits').onclick = () => { P.units = P.units === 'in' ? 'mm' : 'in'; try { localStorage.setItem('easycam.units', P.units); } catch (e) { } changed(); this.syncTg(); toast(P.units === 'in' ? L('Đơn vị: inch (G20)') : L('Đơn vị: mm (G21)'), 'info'); this.setWs(this.ws); CAD.draw && CAD.draw(); };
    $('#bLang').onclick = () => this.setLang(LANG === 'en' ? 'vi' : 'en');
    this.syncTg();
    $('#brand').onclick = () => this.about();
    $('#view').addEventListener('pointerdown', () => { if (this.phone()) { $('#right').classList.remove('open'); this.closeSheet(); } }, true);
    $('#cmd').addEventListener('keydown', e => { if (e.key === 'Enter') { const v = $('#cmd').value; $('#cmd').value = ''; if (M3.sketch) M3.skTyped(v.trim()); else if (this.ws === 'cad') CAD.typed(v); } if (e.key === 'Escape') { $('#cmd').blur(); } });
    $('#cmdGo').onclick = () => $('#cmd').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    $('#sheet').addEventListener('click', e => { if (e.target.closest('.grab')) this.closeSheet(); });
    $('#rightClose').onclick = () => $('#right').classList.remove('open');
    $('#trayHead').onclick = e => { if (e.target.closest('[data-tg]')) return; this.trayOpen = !this.trayOpen; this.tray(); setTimeout(() => { CAD.resize(); M3.resize(); }, 30); };
    $('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') this.closeModal(); });
    addEventListener('keydown', e => this.keys(e));
    addEventListener('hashchange', () => { const m = this.wsOf(location.hash.slice(1)); if (m && m !== this.ws) this.setWs(m); });
    const mq = matchMedia('(max-width:900px)'); const place = () => { (mq.matches ? $('#cmdbox') : $('#status')).insertBefore($('#cmdwrap'), mq.matches ? null : $('#snapbar')); this.tray(); setTimeout(() => { CAD.resize(); M3.resize(); }, 30); }; mq.addEventListener('change', place); place();
    Bus.on('change', c => { this.syncUndo(); this.title(); if (this.ws === 'cad') this.props(); if (this.ws === 'cam') { this.rightCards(); this.autoGen(); CAMV.build(); } const pg = PAGES[this.ws]; if (pg?.onChange) pg.onChange(); });
    Bus.on('model', () => { if (this.ws === 'cam') CAMV.build(); });
    Bus.on('pick3', s => { if (this.ws === 'cam' && s?.kind === 'face') toast(Math.abs(s.n[2]) > .999 ? `Mặt ngang Z ${fmt(s.d * Math.sign(s.n[2]), 3)} — vào Hình học › “Lấy mặt 3D đang chọn”` : 'Mặt không nằm ngang — nguyên công 2D cần mặt ngang', 'info', 3200); });
    Bus.on('theme', () => { if (this.ws === 'cam') CAMV.build(); const pg = PAGES[this.ws]; if (pg?.onTheme) pg.onTheme(); else if (pg) this.renderPage(); });
    let last = 'cad'; try { last = localStorage.getItem('easycam.ws') || 'cad'; } catch (e) { }
    this.setWs(this.wsOf(location.hash.slice(1)) || this.wsOf(last) || 'cad');
    this.syncUndo();
  },
  init2() { $('#ws').innerHTML = this.WS.map(w => `<button data-ws="${w.k}">${icon(w.ic)}<span>${L(w.n)}</span></button>`).join(''); $('#tabbar').innerHTML = this.TABS.map(k => { const w = this.WS.find(x => x.k === k); return `<button data-tab="${k}"><span class="tb-ic">${icon(w.ic)}</span>${L(w.n)}</button>`; }).join('') + `<button data-tab="more"><span class="tb-ic">${icon('more')}</span>${L('Thêm')}</button>`; document.documentElement.lang = LANG; },
  setWs(k) {
    if (M3.sketch && k !== 'm3d') M3.endSketch(false);
    if (CAMV.sim && k !== 'cam') CAMV.simStop();
    const prev = this.ws; if (PAGES[prev]?.leave && prev !== k) PAGES[prev].leave();
    this.ws = k; try { localStorage.setItem('easycam.ws', k); } catch (e) { }
    const hk = this.hashOf(k); if (location.hash.slice(1) !== hk) history.replaceState(null, '', '#' + hk);
    const W = this.WS.find(w => w.k === k), isPage = !W.view;
    $$('#ws [data-ws]').forEach(b => b.classList.toggle('on', b.dataset.ws === k));
    $$('#tabbar [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === k || (b.dataset.tab === 'more' && !this.TABS.includes(k))));
    document.body.dataset.ws = k; document.body.dataset.page = isPage ? '1' : '';
    const c2 = k === 'cad' || (k === 'cam' && this.cam2d);
    $('#c2d').style.display = c2 ? 'block' : 'none';
    $('#v3').style.display = W.view === 'v3' && !(k === 'cam' && this.cam2d) ? 'block' : 'none';
    $('#page').style.display = isPage ? 'block' : 'none';
    $('#cmdwrap').style.display = k === 'cad' || k === 'm3d' ? '' : 'none';
    $('#right').style.display = isPage || this.rightHidden ? 'none' : '';
    $('#right').classList.remove('open');
    this.closeSheet(); this.title();
    if (k === 'cad') { CAD.resize(); if (!this._fitted) { this._fitted = true; CAD.fit(); } this.prompt(CAD.promptText()); }
    if (W.view === 'v3') { M3.resize(); M3.rebuild(); if (M3.ok) { M3.gModel.visible = true; M3.gGrid.visible = true; M3.gCam.visible = k === 'cam'; M3.gHl.visible = true; } }
    if (k === 'm3d') this.prompt('Kéo để xoay · 2 ngón để kéo/thu phóng · chạm cạnh/mặt để chọn · khối lập phương góc phải để đổi hướng nhìn');
    if (k === 'cam' && this.cam2d) { CAD.resize(); CAD.setTool('select'); setTimeout(() => CAD.fit(), 30); }
    if (k !== 'cam' && CAD.tool === 'trim' && prev === 'cam') CAD.setTool('select');
    if (k === 'cam') { CAM.genAll(); CAMV.build(); if (M3.ok) { const S = CAMX.setup(); S.kind === 'turn' ? M3.fit(M3.gCam.children) : M3.fit(); } this.prompt('Chọn nguyên công ở bảng · Tạo tất cả → Mô phỏng → Xuất NC'); }
    if (isPage) { $('#page').scrollTop = 0; this.renderPage(); this.prompt(PAGES[k]?.hint || ''); }
    this.setLeft(); this.rightCards(); this.snapBar(); this.hud(); this.vtools(); this.simBar(!!CAMV.sim); CAMSEL.bar();
  },
  setLang(lg) { if (lg === LANG) return; try { localStorage.setItem('easycam.lang', lg); localStorage.setItem('easycam.project', JSON.stringify(P)); } catch (e) { } LANG = lg; location.reload(); },
  setCamView(two) { this.cam2d = two; try { localStorage.setItem('easycam.cam2d', two ? '1' : ''); } catch (e) { } if (CAMV.sim && two) CAMV.simStop(); this.setWs('cam'); },
  renderPage() { const pg = PAGES[this.ws]; if (!pg) return; try { pg.render($('#page')); } catch (e) { console.error(e); $('#page').innerHTML = `<div class="nolib">${icon('warn')}<b>Lỗi trang</b><span>${esc(e.message)}</span></div>`; } },
  title() {
    const W = this.WS.find(w => w.k === this.ws) || this.WS[0];
    const sub = { cad: () => `Vẽ 2D · ${P.ents.length} đối tượng`, m3d: () => `3D · ${P.feats.length} khối`, cam: () => `CAM · ${esc(CAMX.setup().name)}` }[this.ws]?.() || W.n;
    $('#ptitle').innerHTML = `<b>${esc(P.name || 'EasyCAM')}</b><small>${sub}</small>`;
  },
  moreSheet() {
    const items = this.WS.filter(w => !this.TABS.includes(w.k)).map(w => `<button class="tl big" data-mw="${w.k}">${icon(w.ic)}<span>${L(w.n)}</span></button>`).join('');
    const extra = [['file', 'file', 'Tệp & dự án'], ['theme', 'theme', 'Màu & giao diện'], ['cloud', 'cloud', 'Đồng bộ'], ['about', 'about', 'Giới thiệu']].map(([a, ic, n]) => `<button class="tl big" data-mx="${a}">${icon(ic)}<span>${L(n)}</span></button>`).join('');
    $('#sheetBody').innerHTML = `<h3>${icon('more')}${L('Không gian làm việc')}</h3><div class="tgrid">${items}</div><h3 style="margin-top:14px">${icon('settings')}${L('Ứng dụng')}</h3><div class="tgrid">${extra}</div>`;
    $('#sheetBody').onclick = e => { const b = e.target.closest('[data-mw]'); if (b) { this.closeSheet(); this.setWs(b.dataset.mw); return; } const x = e.target.closest('[data-mx]'); if (!x) return; this.closeSheet(); ({ file: () => this.fileMenu(), theme: () => this.themeDlg(), cloud: () => Cloud.dlg.call(UI), about: () => this.about() })[x.dataset.mx]?.(); };
    $('#sheet').classList.add('open'); this.sheetGroup = '__more';
  },
  setLeft() {
    const gs = this.groups(), el = $('#left');
    el.innerHTML = gs.map(g => `<section class="card ${this.closed.has(this.ws + ':' + g.id) ? 'closed' : ''}" data-g="${g.id}"><header>${icon(g.ic)}<span>${L(g.n)}</span>${icon('chev', 'chev')}</header><div class="body tgrid">${g.items.map(it => `<button class="tl ${it.tog ? 'tog' : ''}" data-it="${g.id}:${it.id}" title="${esc(L(it.n))}">${icon(it.ic)}<span>${esc(L(it.n))}</span></button>`).join('')}</div></section>`).join('') +
      `<button class="tl" id="railBtn" style="min-height:40px;flex-direction:row;margin-top:auto">${icon(el.classList.contains('rail') ? 'chev' : 'panel')}<span>${el.classList.contains('rail') ? '' : L('Thu gọn')}</span></button>`;
    el.querySelectorAll('.card>header').forEach(h => h.onclick = () => { const c = h.parentElement, key = this.ws + ':' + c.dataset.g; c.classList.toggle('closed'); c.classList.contains('closed') ? this.closed.add(key) : this.closed.delete(key); });
    el.onclick = e => { const b = e.target.closest('[data-it]'); if (b) this.runItem(b.dataset.it); };
    $('#railBtn').onclick = () => { el.classList.toggle('rail'); this.setLeft(); setTimeout(() => { CAD.resize(); M3.resize(); }, 220); };
    $('#left').style.display = gs.length ? '' : 'none';
    this.tray(); this.syncTools();
  },
  // phone tool tray (design A): group chips + big horizontally-scrolling tool buttons
  trayOpen: true, trayG: {},
  tray() {
    const el = $('#tray'); if (!el) return; const gs = this.groups();
    document.body.classList.toggle('notray', !gs.length);
    if (!gs.length) { $('#trayChips').innerHTML = ''; $('#trayBody').innerHTML = ''; return; }
    let gid = this.trayG[this.ws]; if (!gs.some(g => g.id === gid)) gid = this.trayG[this.ws] = gs[0].id;
    const g = gs.find(x => x.id === gid);
    $('#trayChips').innerHTML = gs.map(x => `<button class="tchip ${x.id === gid ? 'on' : ''}" data-tg="${x.id}">${icon(x.ic)}${L(x.n)}</button>`).join('') + `<span class="tchev">${icon(this.trayOpen ? 'chev' : 'up')}</span>`;
    $('#trayChips').onclick = e => { const b = e.target.closest('[data-tg]'); if (!b) return; this.trayG[this.ws] = b.dataset.tg; if (!this.trayOpen) { this.trayOpen = true; setTimeout(() => { CAD.resize(); M3.resize(); }, 30); } this.tray(); };
    el.classList.toggle('closed', !this.trayOpen);
    $('#trayBody').innerHTML = g.items.map(it => `<button class="tl big ${it.tog ? 'tog' : ''}" data-it="${g.id}:${it.id}">${icon(it.ic)}<span>${esc(L(it.n))}</span></button>`).join('');
    $('#trayBody').style.gridTemplateRows = g.items.length > 8 ? 'repeat(2,64px)' : '64px';
    $('#trayBody').onclick = e => { const b = e.target.closest('[data-it]'); if (b) this.runItem(b.dataset.it); };
    this.syncTools();
  },
  runItem(key) { const [g, id] = key.split(':'); const it = this.groups().find(x => x.id === g)?.items.find(x => x.id === id); if (!it) return; it.act(); this.syncTools(); this.hud(); },
  syncTools() {
    const gs = this.groups(); $$('[data-it]').forEach(b => { const [g, id] = b.dataset.it.split(':'); const it = gs.find(x => x.id === g)?.items.find(x => x.id === id); b.classList.toggle('on', !!it?.on?.()); });
    this.hud();
  },
  closeSheet() { $('#sheet')?.classList.remove('open'); this.sheetGroup = null; },
  togglePanel() {
    if (this.phone()) { $('#right').classList.toggle('open'); return; }
    this.rightHidden = !this.rightHidden; $('#right').style.display = this.rightHidden || !this.WS.find(w => w.k === this.ws).view ? 'none' : ''; setTimeout(() => { CAD.resize(); M3.resize(); }, 50);
  },
  // ---------- right cards ----------
  card(id, title, ic, body, badge = '') { const key = this.ws + ':' + id; return `<section class="card ${this.closed.has(key) ? 'closed' : ''}" data-c="${id}"><header>${icon(ic)}<span>${L(title)}</span>${badge ? `<i class="badge">${badge}</i>` : ''}${icon('chev', 'chev')}</header><div class="body">${body}</div></section>`; },
  rightCards() {
    const el = $('#rightBody'); if (!this.WS.find(w => w.k === this.ws)?.view) { el.innerHTML = ''; return; }
    let h = '';
    if (this.ws === 'cad') h = this.card('props', 'Thuộc tính', 'edit', '<div id="propsBody"></div>') + this.card('layers', 'Lớp (Layer)', 'layers', this.layersHTML(), P.layers.length) + this.card('cons', 'Ràng buộc', 'cperp', this.consHTML(), P.cons.length) + this.card('help', 'Phím tắt & nhập lệnh', 'info', this.helpHTML());
    if (this.ws === 'm3d') h = (M3.sketch ? this.card('sketch', 'Phác thảo', 'sketch', this.sketchHTML(), M3.sketch.sk.loops.length) : '') + this.card('tree', 'Cây lịch sử', 'history', this.treeHTML(), P.feats.length) + this.card('feat', 'Thông số khối', 'edit', this.featHTML()) + this.card('selinfo', 'Lựa chọn', 'select', '<div id="sel3"><p class="empty">Chạm vào mặt, cạnh hoặc đỉnh</p></div>');
    if (this.ws === 'cam') { const s = CAMX.setup(); h = this.card('setup', 'Thiết lập', 'setup', this.setupHTML(s), P.setups.length) + this.card('ops', 'Nguyên công', 'op_pocket', this.opsHTML(s), s.ops.length) + (s.kind === 'turn' ? '' : this.card('ffound', 'Đặc trưng tìm thấy', 'holes', CAMSEL.cardHTML(), CAMSEL.feats.length)) + this.card('coll', 'Kiểm tra va chạm', 'warn', COLL.html(s), COLL.last?.C.length || 0) + (s.kind === 'turn' ? '' : this.card('tols', 'Dung sai từ bản vẽ', 'checks', TOL.cardHTML(), P.tols?.list?.length || 0)) + this.card('opp', 'Thông số nguyên công', 'settings', this.opHTML(s)); }
    el.innerHTML = h;
    el.querySelectorAll('.card>header').forEach(hd => hd.onclick = () => { const c = hd.parentElement, key = this.ws + ':' + c.dataset.c; c.classList.toggle('closed'); c.classList.contains('closed') ? this.closed.add(key) : this.closed.delete(key); });
    this.bindRight(el);
    if (this.ws === 'cad') this.props();
  },
  bindRight(el) {
    el.querySelectorAll('[data-act]').forEach(b => b.onclick = e => { e.stopPropagation(); this.act(b.dataset.act, b.dataset.id, b); });
    el.querySelectorAll('[data-lf]').forEach(i => i.onchange = () => { const [id, k] = i.dataset.lf.split(':'); editSec('Sửa layer', ['layers'], () => { const L = P.layers.find(l => l.id === id); L[k] = i.type === 'number' || k === 'lw' ? +i.value : i.value; }); CAD.draw(); });
    el.querySelectorAll('[data-ff]').forEach(i => i.onchange = () => { const k = i.dataset.ff; editSec('Sửa khối', ['feats'], () => { const f = P.feats.find(x => x.id === M3.selFeat); if (f) f[k] = i.type === 'number' ? +i.value : i.tagName === 'SELECT' && !isNaN(+i.value) ? +i.value : i.value; }); });
    CAMSEL.bindCard(el); { const ta = $('#tolApply', el); if (ta) ta.onclick = () => TOL.apply(); }
    el.querySelectorAll('[data-act2=mkop2]').forEach(b => b.onclick = () => FLIP.make());
    { const nc = $('#ncCode', el), op = this.curOp(); if (nc && op) { nc.onchange = () => { editSec('Sửa G-code', ['setups'], () => { op.code = nc.value; }); CAM.gen(op, CAMX.setup()); this.rightCards(); CAMV.build(); }; const ni = $('#ncLoad', el); if (ni) ni.onclick = () => pickFile('', t => { editSec('Nạp G-code', ['setups'], () => { op.code = t; }); CAM.gen(op, CAMX.setup()); this.rightCards(); CAMV.build(); }); } } { const op = this.curOp(); if (op) { SHOP.bindOp(el, op, () => this.rightCards()); LEARN.bindOp(el, op, CAMX.tool(op.tool), CAMX.setup(), () => { CAM.gen(op, CAMX.setup()); this.rightCards(); CAMV.build(); }); } }
    el.querySelectorAll('[data-coll]').forEach(b => b.onclick = () => { const c = COLL.last?.C[+b.dataset.coll]; if (!c) return; if (!M3.ok) return toast(c.msg, 'err', 5000); CAMV.simStart(); const sm = CAMV.sim; if (!sm) return; const j = sm.list.findIndex(m => m.op === COLL.last.list[c.i]?.op && m.x === COLL.last.list[c.i].x && m.y === COLL.last.list[c.i].y && m.z === COLL.last.list[c.i].z); sm.playing = false; if (j > 0) CAMV.seek(sm.cum[j] / sm.total); sm.cn = sm.coll.findIndex(q => q.i >= j); if (sm.cn < 0) sm.cn = sm.coll.length; UI.simBar(true); toast(c.msg, 'err', 5000); });
    el.querySelectorAll('[data-tilt]').forEach(i => i.onchange = () => editSec('Mặt nghiêng 3+2', ['setups'], () => { const s = CAMX.setup(); s.tilt ||= { on: false, face: 'top', b: 0, c: 0 }; const k = i.dataset.tilt; s.tilt[k] = k === 'on' ? i.value === '1' : k === 'face' ? i.value : +i.value; }));
    el.querySelectorAll('[data-opn]').forEach(sl => { sl.onclick = e => e.stopPropagation(); sl.onchange = () => editSec('Đổi thứ tự', ['setups'], () => { const s = CAMX.setup(), i = s.ops.findIndex(x => x.id === sl.dataset.opn); if (i < 0) return; const [o] = s.ops.splice(i, 1); s.ops.splice(+sl.value, 0, o); }); });
    el.querySelectorAll('[data-org]').forEach(b => b.onclick = () => editSec('Gốc phôi', ['setups'], () => { CAMX.setup().origin = b.dataset.org; }));
    el.querySelectorAll('[data-sf]').forEach(i => i.onchange = () => { const k = i.dataset.sf; editSec('Sửa thiết lập', ['setups'], () => { const s = CAMX.setup(); setP(s, k, i.type === 'number' ? +i.value * (i.dataset.len ? UK() : 1) : i.value); if (k === 'machine' && MACHINES[i.value]) s.post = MACHINES[i.value].post; }); });
    const us = $('#unitSel', el); if (us) us.onchange = () => { editSec('Đổi đơn vị', ['units'], () => P.units = us.value); toast(us.value === 'in' ? 'NC xuất theo inch (G20). Thông số nhập vẫn tính bằng mm.' : 'Đơn vị mm (G21)', 'info', 3600); };
    el.querySelectorAll('[data-of]').forEach(i => i.onchange = () => { const k = i.dataset.of, v = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value * opUF(this.curOp(), k) : i.value; editSec('Sửa nguyên công', ['setups'], () => { const op = this.curOp(); if (op) setP(op, k, v); if (k === 'tool') { const t = CAMX.tool(v); if (t) { op.feed = t.feed; op.plunge = t.plunge; op.rpm = t.rpm; op.helixR = +(t.d / 2 * .4).toFixed(2); if (op.kind === 'slot') op.width = t.d; } } }); });
    el.querySelectorAll('[data-optab]').forEach(b => b.onclick = () => { this.opTab = b.dataset.optab; this.rightCards(); });
    const tp = $('#turnProf', el); if (tp) tp.onchange = () => { const pts = tp.value.split('\n').map(l => l.split(/[,;\s]+/).map(Number)).filter(a => a.length >= 2 && a.every(isFinite)).map(([z, r]) => ({ z, r })); if (pts.length < 2) return toast('Cần ít nhất 2 điểm z, r', 'err'); editSec('Sửa biên dạng tiện', ['turnProfile'], () => P.turnProfile = pts); };
    const hl = $('#holeList', el); if (hl) hl.onchange = () => { const holes = hl.value.split('\n').map(l => l.split(/[,;\s]+/).map(Number)).filter(a => a.length >= 3 && a.every(isFinite)).map(([x, y, d]) => ({ x, y, d })); editSec('Danh sách lỗ', ['setups'], () => { const op = this.curOp(); op.picks = { src: 'holes', holes }; }); };
  },
  act(a, id, btn) {
    const A = {
      laycur: () => { P.cur = id; this.rightCards(); },
      layvis: () => editSec('Ẩn/hiện layer', ['layers'], () => { const L = P.layers.find(l => l.id === id); L.vis = !L.vis; }),
      laylock: () => editSec('Khóa layer', ['layers'], () => { const L = P.layers.find(l => l.id === id); L.lock = !L.lock; }),
      laydel: () => { if (P.ents.some(e => e.layer === id)) return toast('Layer còn đối tượng — chuyển hoặc xóa chúng trước', 'err'); if (P.layers.length < 2) return; editSec('Xóa layer', ['layers'], () => { P.layers = P.layers.filter(l => l.id !== id); }); if (P.cur === id) P.cur = P.layers[0].id; },
      layadd: () => editSec('Thêm layer', ['layers'], () => P.layers.push({ id: uid('L'), name: 'Layer ' + (P.layers.length), color: ['#ff7a90', '#7affc4', '#ffd166', '#9ab6ff'][P.layers.length % 4], lw: 1, lt: 'solid', vis: true, lock: false })),
      condel: () => edit2D('Bỏ ràng buộc', () => { P.cons = P.cons.filter(c => c.id !== id); }),
      featsel: () => { M3.selFeat = id; this.rightCards(); },
      featvis: () => editSec('Ẩn/hiện khối', ['feats'], () => { const f = P.feats.find(x => x.id === id); f.on = !f.on; }),
      featdel: () => { editSec('Xóa khối', ['feats'], () => { P.feats = P.feats.filter(x => x.id !== id); }); },
      featup: () => editSec('Đổi thứ tự', ['feats'], () => { const i = P.feats.findIndex(x => x.id === id); if (i > 0) [P.feats[i - 1], P.feats[i]] = [P.feats[i], P.feats[i - 1]]; }),
      loopdel: () => { M3.sketch.sk.loops.splice(+id, 1); M3.drawSketch(); this.rightCards(); },
      skfrom2d: () => M3.skFrom2D(), skok: () => M3.endSketch(true), skx: () => M3.endSketch(false),
      setsel: () => { P.cs = id; CAMV.selOp = null; CAMV.simStop(true); this.simBar(false); CAM.genAll(); this.rightCards(); CAMV.build(); const S = CAMX.setup(); if (M3.ok) S.kind === 'turn' ? M3.fit(M3.gCam.children) : M3.fit(); this.setLeft(); },
      setdel: () => { if (P.setups.length < 2) return toast('Cần ít nhất một thiết lập'); editSec('Xóa thiết lập', ['setups'], () => { P.setups = P.setups.filter(s => s.id !== P.cs); P.cs = P.setups[0].id; }); },
      opsel: () => { CAMV.selOp = CAMV.selOp === id ? null : id; this.rightCards(); CAMV.build(); },
      opvis: () => editSec('Bật/tắt nguyên công', ['setups'], () => { const o = CAMX.setup().ops.find(x => x.id === id); o.on = !o.on; }),
      opdel: () => { editSec('Xóa nguyên công', ['setups'], () => { const s = CAMX.setup(); s.ops = s.ops.filter(x => x.id !== id); }); if (CAMV.selOp === id) CAMV.selOp = null; },
      opdn: () => editSec('Đổi thứ tự', ['setups'], () => { const s = CAMX.setup(), i = s.ops.findIndex(x => x.id === id); if (i >= 0 && i < s.ops.length - 1) [s.ops[i + 1], s.ops[i]] = [s.ops[i], s.ops[i + 1]]; }),
      opup: () => editSec('Đổi thứ tự', ['setups'], () => { const s = CAMX.setup(), i = s.ops.findIndex(x => x.id === id); if (i > 0) [s.ops[i - 1], s.ops[i]] = [s.ops[i], s.ops[i - 1]]; }),
      opdup: () => editSec('Nhân bản nguyên công', ['setups'], () => { const s = CAMX.setup(), o = s.ops.find(x => x.id === id); s.ops.splice(s.ops.indexOf(o) + 1, 0, { ...clone(o), id: uid('o'), name: o.name + ' (2)' }); }),
      opgen: () => { const op = this.curOp(); if (!op) return; const r = CAM.gen(op); this.rightCards(); CAMV.build(); r.err ? toast('Từ chối: ' + r.err, 'err', 5000) : toast(`Đã tạo ${r.moves.length} điểm trong ${fmt(r.ms, 0)} ms`, 'ok'); },
      opsim: () => CAMV.simStart(this.curOp()?.id),
      pick2d: () => { const ids = [...CAD.sel]; if (!ids.length) return toast('Chọn đối tượng ở tab Vẽ 2D trước', 'err'); editSec('Chọn hình học', ['setups'], () => { const op = this.curOp(); op.picks = { src: op.picks.src === 'holes' ? 'holes' : 'loops', sel: 'ids', ids }; }); toast(`Đã lấy ${ids.length} đối tượng 2D`, 'ok'); },
      pickface: () => { const s = M3.sel; if (!s || s.kind !== 'face') return toast('Chạm chọn một mặt ngang của khối 3D trước', 'err'); if (Math.abs(s.n[2]) < .999) return toast('Mặt không nằm ngang', 'err'); const z = s.d * Math.sign(s.n[2]); const loops = M3.faceLoops(s).map(l => l.map(p => ({ x: p[0], y: p[1] }))); editSec('Chọn mặt', ['setups'], () => { const op = this.curOp(); op.picks = { src: 'face', faces: [{ z, loops }] }; op.bot = { ref: 'face', off: 0 }; }); toast(`Mặt Z ${fmt(z)} · ${loops.length} biên dạng`, 'ok'); },
      picksel: () => editSec('Chọn hình học', ['setups'], () => { const op = this.curOp(); op.picks = { src: op.picks.src === 'face' ? 'loops' : op.picks.src, sel: btn.dataset.v }; }),
      holesall: () => editSec('Chọn lỗ', ['setups'], () => { const op = this.curOp(); op.picks = { src: 'holes' }; }),
      fitmach: () => { const S = CAMX.setup(), M = MACHINES[S.machine]; if (!M) return; let n = 0; editSec('Chỉnh theo máy', ['setups'], () => S.ops.forEach(o => { const T = CAMX.tool(o.tool); const rpm = o.rpm || T?.rpm; if (rpm > M.rpm && !(S.kind === 'turn' && ['t_face', 't_rough', 't_finish'].includes(o.kind))) { const k = M.rpm / rpm; o.rpm = M.rpm; o.feed = Math.round(o.feed * k); o.plunge = Math.round(o.plunge * k); n++; } if (o.feed > M.feed) { o.feed = M.feed; n++; } })); if (S.post !== M.post) editSec('Đổi post', ['setups'], () => S.post = M.post); toast(n ? `Đã chỉnh ${n} nguyên công, giữ nguyên lượng ăn/răng` : 'Mọi nguyên công đã nằm trong giới hạn máy', 'ok'); },
      prof2d: () => { const f = P.feats.find(x => x.type === 'revolve'); if (!f) return toast('Chưa có khối Xoay (Revolve) ở tab 3D', 'err'); const l = f.sketch.loops.find(x => x.pts); if (!l) return; const pts = l.pts.map(p => ({ z: +(p.y - Math.max(...l.pts.map(q => q.y))).toFixed(3), r: +Math.abs(p.x).toFixed(3) })).sort((a, b) => b.z - a.z || a.r - b.r); editSec('Biên dạng từ Revolve', ['turnProfile'], () => P.turnProfile = pts); }
    };
    A[a]?.();
  },
  // ---------- CAD ----------
  props() {
    const el = $('#propsBody'); if (!el) return; const ids = [...CAD.sel];
    if (!ids.length) {
      const cnt = {}; P.ents.forEach(e => cnt[e.type] = (cnt[e.type] || 0) + 1);
      el.innerHTML = `<dl class="kv">${Object.entries(cnt).map(([k, v]) => `<dt>${E.label[k] || k}</dt><dd>${v}</dd>`).join('') || '<dt>Bản vẽ trống</dt><dd></dd>'}</dl><p class="hint">Chọn đối tượng để sửa tọa độ, layer, dung sai kích thước. Layer hiện tại: <b>${esc(Doc.layer(P.cur).name)}</b></p>`;
      return;
    }
    const layerSel = cur => `<label>Layer<select id="pLayer">${P.layers.map(l => `<option value="${l.id}" ${l.id === cur ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>`;
    if (ids.length > 1) { el.innerHTML = `<p><b>${ids.length}</b> đối tượng đang chọn</p>${layerSel(Doc.get(ids[0])?.layer)}<div class="row gap" style="margin-top:10px"><button class="btn danger sm" id="pDel">${icon('trash')}Xóa</button></div>`; }
    else {
      const e = Doc.get(ids[0]); if (!e) return; const n = (k, l, v) => `<label>${l}<input type="number" step="any" data-ep="${k}" value="${+(+v).toFixed(4)}"></label>`;
      let f = '';
      if (e.type === 'line') f = n('p1.x', 'X1', e.p1.x) + n('p1.y', 'Y1', e.p1.y) + n('p2.x', 'X2', e.p2.x) + n('p2.y', 'Y2', e.p2.y) + `<label>Dài<output>${fmt(V.dist(e.p1, e.p2))}</output></label><label>Góc<output>${fmt(normA(V.ang(e.p1, e.p2)) / DEG, 2)}°</output></label>`;
      if (e.type === 'circle') f = n('c.x', 'Tâm X', e.c.x) + n('c.y', 'Tâm Y', e.c.y) + n('r', 'Bán kính', e.r) + `<label>Đường kính<output>${fmt(e.r * 2)}</output></label>`;
      if (e.type === 'arc') f = n('c.x', 'Tâm X', e.c.x) + n('c.y', 'Tâm Y', e.c.y) + n('r', 'Bán kính', e.r) + `<label>Góc đầu °<input type="number" step="any" data-ea="a0" value="${fmt(e.a0 / DEG, 3)}"></label><label>Góc cuối °<input type="number" step="any" data-ea="a1" value="${fmt(e.a1 / DEG, 3)}"></label>`;
      if (e.type === 'point') f = n('p.x', 'X', e.p.x) + n('p.y', 'Y', e.p.y);
      if (e.type === 'pline') f = `<label>Số đỉnh<output>${e.pts.length}</output></label><label>Đóng kín<select data-epc="1"><option value="1" ${e.closed ? 'selected' : ''}>Có</option><option value="0" ${!e.closed ? 'selected' : ''}>Không</option></select></label><label>Chu vi<output>${fmt(polyLen(e.pts, e.closed))}</output></label>${e.closed ? `<label>Diện tích<output>${fmt(Math.abs(polyArea(e.pts)), 2)}</output></label>` : ''}`;
      if (e.type === 'dim') { const g = Dim.geom(e); f = `<label>Giá trị<output>${g ? fmt(g.val, 3) : '—'}</output></label><label>Liên kết<output>${e.refs.some(r => r.id) ? 'Động ✓' : 'Cố định'}</output></label><label>Dung sai +<input type="number" step="any" data-ed="tolU" value="${e.tolU || 0}"></label><label>Dung sai −<input type="number" step="any" data-ed="tolL" value="${e.tolL || 0}"></label>${e.kind === 'lin' ? `<label>Khoảng đặt<input type="number" step="any" data-ed="off" value="${fmt(e.off, 3)}"></label>` : ''}<label>Ghi đè chữ<input type="text" data-ed="textOverride" value="${esc(e.textOverride || '')}"></label>`; }
      el.innerHTML = `<p style="margin:0 0 4px"><b>${E.label[e.type]}</b> <span class="mut">#${e.id.slice(-4)}</span></p><div class="form2">${f}</div>${layerSel(e.layer)}<div class="row gap" style="margin-top:10px"><button class="btn danger sm" id="pDel">${icon('trash')}Xóa</button></div>`;
      el.querySelectorAll('[data-ep]').forEach(i => i.onchange = () => edit2D('Sửa thuộc tính', () => setP(Doc.get(e.id), i.dataset.ep, +i.value)));
      el.querySelectorAll('[data-ea]').forEach(i => i.onchange = () => edit2D('Sửa cung', () => { Doc.get(e.id)[i.dataset.ea] = normA(+i.value * DEG); }));
      el.querySelectorAll('[data-ed]').forEach(i => i.onchange = () => edit2D('Sửa kích thước', () => { Doc.get(e.id)[i.dataset.ed] = i.type === 'number' ? +i.value : i.value; }));
      el.querySelectorAll('[data-epc]').forEach(i => i.onchange = () => edit2D('Đóng/mở đa tuyến', () => { Doc.get(e.id).closed = i.value === '1'; }));
    }
    $('#pLayer', el).onchange = ev => edit2D('Đổi layer', () => ids.forEach(id => { const x = Doc.get(id); if (x) x.layer = ev.target.value; }));
    $('#pDel', el).onclick = () => CAD.deleteSel();
  },
  layersHTML() {
    return `<div class="list">${P.layers.map(l => `<div class="li ${l.id === P.cur ? 'on' : ''}"><span class="sw" style="background:${l.color}"><input type="color" data-lf="${l.id}:color" value="${l.color}"></span><span class="nm" data-act="laycur" data-id="${l.id}"><input type="text" data-lf="${l.id}:name" value="${esc(l.name)}" style="height:30px;border-color:transparent;background:transparent;padding:0 4px"><small><select data-lf="${l.id}:lt">${Object.keys(LT).map(k => `<option value="${k}" ${k === l.lt ? 'selected' : ''}>${{ solid: 'Nét liền', dashed: 'Nét đứt', center: 'Nét tâm', hidden: 'Nét khuất' }[k]}</option>`).join('')}</select> · <select data-lf="${l.id}:lw">${[0.5, 1, 1.6, 2.5].map(w => `<option value="${w}" ${w === l.lw ? 'selected' : ''}>${w}px</option>`).join('')}</select>${l.id === P.cur ? ' · hiện tại' : ''}</small></span><button class="ib" data-act="layvis" data-id="${l.id}" title="Ẩn/hiện">${icon(l.vis ? 'eye' : 'eyeoff')}</button><button class="ib" data-act="laylock" data-id="${l.id}" title="Khóa">${icon(l.lock ? 'lock' : 'unlock')}</button><button class="ib" data-act="laydel" data-id="${l.id}" title="Xóa">${icon('trash')}</button></div>`).join('')}</div><button class="btn ghost sm wide" style="margin-top:8px" data-act="layadd">${icon('plus')}Thêm layer</button><p class="hint">Chạm tên để đặt làm layer hiện tại.</p>`;
  },
  consHTML() { const sym = { hor: 'Nằm ngang', ver: 'Thẳng đứng', par: 'Song song', perp: 'Vuông góc', eq: 'Bằng nhau' }; return P.cons.length ? `<div class="list">${P.cons.map(c => `<div class="li"><span class="nm">${sym[c.type]}<small>${c.b ? 'giữa 2 đoạn thẳng' : '1 đoạn thẳng'}</small></span><button class="ib" data-act="condel" data-id="${c.id}">${icon('trash')}</button></div>`).join('')}</div>` : '<p class="empty">Chưa có ràng buộc. Dùng nhóm “Ràng buộc” để ép đoạn thẳng song song, vuông góc…</p>'; },
  helpHTML() {
    return `<dl class="kv" style="grid-template-columns:auto 1fr"><dt><kbd>Ctrl Z</kbd> <kbd>Ctrl Y</kbd></dt><dd style="font-family:var(--font);text-align:left">Hoàn tác / làm lại</dd><dt><kbd>Esc</kbd></dt><dd style="font-family:var(--font);text-align:left">Hủy lệnh</dd><dt><kbd>Del</kbd></dt><dd style="font-family:var(--font);text-align:left">Xóa đối tượng chọn</dd><dt><kbd>L P R C A</kbd></dt><dd style="font-family:var(--font);text-align:left">Đoạn, đa tuyến, chữ nhật, tròn, cung</dd><dt><kbd>M T F O D</kbd></dt><dd style="font-family:var(--font);text-align:left">Di chuyển, cắt tỉa, bo góc, song song, kích thước</dd><dt><kbd>F8</kbd> <kbd>Z</kbd></dt><dd style="font-family:var(--font);text-align:left">Ortho · vừa màn hình</dd></dl>
<h4>Nhập lệnh ở thanh dưới</h4><p class="hint"><code>25,40</code> tọa độ tuyệt đối · <code>@30,0</code> tương đối · <code>@50&lt;30</code> dài 50 góc 30° · <code>12</code> chiều dài/bán kính/R bo góc/số cạnh đa giác.</p>
<h4>Chuột & cảm ứng</h4><p class="hint">Lăn chuột phóng to tại con trỏ · giữ chuột giữa hoặc Space để kéo · 2 ngón để kéo và thu phóng · kéo trái→phải chọn trong khung, phải→trái chọn chạm.</p>`;
  },
  // ---------- 3D ----------
  treeHTML() {
    const ic = { extrude: 'extrude', cut: 'cutx', revolve: 'revolve', mesh: 'stl' };
    return (M3.pending ? `<div class="note ok">${icon('sketch')}<span>Phác thảo chờ: ${M3.pending.loops.length} biên dạng — chọn Đùn / Cắt / Xoay</span></div>` : '') +
      (P.feats.length ? `<div class="list" style="margin-top:6px">${P.feats.map((f, i) => `<div class="li ${f.id === M3.selFeat ? 'on' : ''}" style="${f.on ? '' : 'opacity:.5'}">${icon(ic[f.type])}<span class="nm" data-act="featsel" data-id="${f.id}">${esc(f.name)}<small>${f.type === 'mesh' ? `${f.pos.length / 9} tam giác` : f.type === 'revolve' ? `${f.angle}° · ${f.sketch.plane}` : `${fmt(f.dist)} mm · ${f.sketch.plane}${f.fillet ? ` · R${f.fillet}` : ''}${f.chamfer ? ` · C${f.chamfer}` : ''}`}</small></span>${i ? `<button class="ib" data-act="featup" data-id="${f.id}" title="Lên">${icon('up')}</button>` : ''}<button class="ib" data-act="featvis" data-id="${f.id}">${icon(f.on ? 'eye' : 'eyeoff')}</button><button class="ib" data-act="featdel" data-id="${f.id}">${icon('trash')}</button></div>`).join('')}</div>` : '<p class="empty">Chưa có khối. Phác thảo → Đùn, hoặc Đùn ngay từ bản vẽ 2D.</p>');
  },
  featHTML() {
    const f = P.feats.find(x => x.id === M3.selFeat); if (!f) return '<p class="empty">Chọn một khối trong cây lịch sử để sửa thông số cũ — mô hình dựng lại ngay.</p>';
    if (f.type === 'mesh') return `<label>Tên<input type="text" data-ff="name" value="${esc(f.name)}"></label><p class="hint">Lưới nhập từ STL/OBJ — dùng được cho phay 3D.</p>`;
    return `<label>Tên<input type="text" data-ff="name" value="${esc(f.name)}"></label><div class="form2">${f.type === 'revolve' ? `<label>Góc xoay (°)<input type="number" data-ff="angle" value="${f.angle}"></label>` : `<label>Chiều sâu (mm)<input type="number" step="any" data-ff="dist" value="${f.dist}"></label><label>Hướng<select data-ff="dir"><option value="1" ${f.dir === 1 ? 'selected' : ''}>Theo pháp tuyến</option><option value="-1" ${f.dir === -1 ? 'selected' : ''}>Ngược lại</option><option value="0" ${f.dir === 0 ? 'selected' : ''}>Đối xứng</option></select></label><label>Bo tròn cạnh R<input type="number" step="any" data-ff="fillet" value="${f.fillet || 0}"></label><label>Vát mép C<input type="number" step="any" data-ff="chamfer" value="${f.chamfer || 0}"></label>`}</div><dl class="kv"><dt>Mặt phác thảo</dt><dd>${f.sketch.plane}${f.sketch.o?.z ? ` @Z${fmt(f.sketch.o.z)}` : ''}</dd><dt>Biên dạng</dt><dd>${f.sketch.loops.length}</dd></dl>`;
  },
  sketchHTML() {
    const S = M3.sketch; return `<p class="hint" style="margin-top:0">Mặt <b>${S.sk.plane}</b> · lưới tự bắt điểm · chạm điểm đầu để đóng đa giác</p>${S.sk.loops.length ? `<div class="list">${S.sk.loops.map((l, i) => `<div class="li">${icon(l.circle ? 'circle' : 'pline')}<span class="nm">${l.circle ? `Tròn R${fmt(l.circle.r)}` : `Đa giác ${l.pts.length} đỉnh`}</span><button class="ib" data-act="loopdel" data-id="${i}">${icon('trash')}</button></div>`).join('')}</div>` : '<p class="empty">Chưa có biên dạng kín</p>'}<div class="row gap wrap" style="margin-top:8px"><button class="btn ghost sm" data-act="skfrom2d">${icon('cad')}Lấy từ 2D</button><button class="btn sm" data-act="skok">${icon('check')}Xong</button><button class="btn ghost sm" data-act="skx">Hủy</button></div><label style="margin-top:10px">Số cạnh đa giác đều<input type="number" id="skSides" value="${CAD.params.polySides}" min="3" max="64"></label>`;
  },
  hoverInfo(h) { if (!h) return; const t = { face: 'Mặt', edge: 'Cạnh', vertex: 'Đỉnh' }[h.kind]; let s = t; if (h.kind === 'edge') s += ` · dài ${fmt(h.a.distanceTo(h.b), 3)}`; if (h.kind === 'vertex') s += ` · (${fmt(h.p.x, 2)}, ${fmt(h.p.y, 2)}, ${fmt(h.p.z, 2)})`; if (h.kind === 'face') s += ` · n(${h.n.map(v => fmt(v, 2)).join(', ')})`; this.prompt(s); },
  selInfo3(s) {
    const el = $('#sel3'); if (!el) return; if (!s) { el.innerHTML = '<p class="empty">Chưa chọn</p>'; return; }
    const f = P.feats.find(x => x.id === s.fid);
    let kv = `<dt>Loại</dt><dd>${{ face: 'Mặt', edge: 'Cạnh', vertex: 'Đỉnh' }[s.kind]}</dd><dt>Thuộc khối</dt><dd>${esc(f?.name || '—')}</dd>`;
    if (s.kind === 'face') { let A = 0; const pos = s.mesh.geometry.attributes.position.array; s.tris.forEach(t => { const i = t * 9, u = [pos[i + 3] - pos[i], pos[i + 4] - pos[i + 1], pos[i + 5] - pos[i + 2]], v = [pos[i + 6] - pos[i], pos[i + 7] - pos[i + 1], pos[i + 8] - pos[i + 2]]; A += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }); kv += `<dt>Pháp tuyến</dt><dd>${s.n.map(v => fmt(v, 3)).join(', ')}</dd><dt>Diện tích</dt><dd>${fmt(A, 2)} mm²</dd>`; }
    if (s.kind === 'edge') kv += `<dt>Chiều dài</dt><dd>${fmt(s.a.distanceTo(s.b), 3)}</dd>`;
    if (s.kind === 'vertex') kv += `<dt>X Y Z</dt><dd>${fmt(s.p.x, 3)}, ${fmt(s.p.y, 3)}, ${fmt(s.p.z, 3)}</dd>`;
    el.innerHTML = `<dl class="kv">${kv}</dl>${s.kind === 'face' ? `<button class="btn ghost sm wide" style="margin-top:8px" onclick="M3.startSketch('face')">${icon('sketch')}Phác thảo trên mặt này</button>` : ''}${s.kind === 'edge' ? `<div class="row gap" style="margin-top:8px"><button class="btn ghost sm" onclick="M3.edgeMod('fillet')">${icon('fillet3')}Bo tròn</button><button class="btn ghost sm" onclick="M3.edgeMod('chamfer')">${icon('chamfer')}Vát mép</button></div>` : ''}`;
    const c = $('#right [data-c="selinfo"]'); if (c && c.classList.contains('closed')) { c.classList.remove('closed'); this.closed.delete('m3d:selinfo'); }
  },
  delFeat() { const id = M3.selFeat || M3.sel?.mesh?.userData.fids?.slice(-1)[0]; if (!id) return toast('Chọn một khối trong cây lịch sử'); editSec('Xóa khối', ['feats'], () => { P.feats = P.feats.filter(x => x.id !== id); }); M3.selFeat = null; },
  // ---------- CAM ----------
  curOp() { const s = CAMX.setup(); return s.ops.find(o => o.id === CAMV.selOp); },
  addSetup(kind) { const s = newSetup(kind); s.name = `Thiết lập ${P.setups.length + 1} · ${kind === 'turn' ? 'Tiện' : 'Phay'}`; editSec('Thêm thiết lập', ['setups'], () => { P.setups.push(s); P.cs = s.id; }); CAMV.selOp = null; this.setLeft(); this.rightCards(); CAMV.build(); },
  addOp(k) {
    const s = CAMX.setup(); if ((s.kind === 'turn') !== (OPK[k].g === 'turn')) { toast(OPK[k].g === 'turn' ? 'Nguyên công tiện cần thiết lập Tiện — tạo “Tiện mới”' : 'Thiết lập tiện chỉ nhận nguyên công tiện', 'err', 3600); return; }
    const op = newOp(k, s); editSec('Thêm ' + OPK[k].n, ['setups'], () => s.ops.push(op)); CAMV.selOp = op.id; this.opTab = 'geo';
    if (op._shopHit) { delete op._shopHit; toast('Dùng chế độ cắt của xưởng cho ' + OPK[k].vi, 'ok'); } else if (op._learnHit) { delete op._learnHit; toast(`Theo bài học xưởng (${op.learn.n} mẫu): S ${op.rpm} · F ${op.feed}`, 'ok', 3500); } const r = CAM.gen(op, s); this.rightCards(); CAMV.build(); if (r.err) toast('Cần chỉnh: ' + r.err, 'err', 4500); else toast(`${OPK[k].n}: ${r.moves.length} điểm`, 'ok');
    if (innerWidth <= 900) $('#right').classList.add('open');
  },
  genAll() { const t0 = performance.now(), r = CAM.genAll(); this.rightCards(); CAMV.build(); toast(`Đã tạo ${r.ok} nguyên công${r.bad ? ` · ${r.bad} bị từ chối` : ''} (${fmt(performance.now() - t0, 0)} ms)`, r.bad ? 'err' : 'ok'); },
  autoGen() { clearTimeout(this._ag); this._ag = setTimeout(() => { const op = this.curOp(); if (op && !KG.m3.includes(op.kind) && CAM.isStale(op)) { CAM.gen(op); this.rightCards(); CAMV.build(); } }, 250); },
  setupHTML(s) {
    const tabs = `<div class="seg" style="margin-bottom:10px;overflow-x:auto">${P.setups.map(x => `<button class="${x.id === s.id ? 'on' : ''}" data-act="setsel" data-id="${x.id}" style="white-space:nowrap;padding:0 10px">${x.kind === 'turn' ? 'Tiện' : 'Phay'} ${P.setups.indexOf(x) + 1}</button>`).join('')}</div>`;
    const sel = (k, opts, v) => `<select data-sf="${k}">${Object.entries(opts).map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
    const SL = ['stock.x', 'stock.y', 'stock.z', 'stock.side', 'stock.top', 'stock.bot', 'stock.d', 'stock.l', 'stock.face', 'partT'], uL = UK() > 1 ? 'in' : 'mm';
    const num = (k, l, v) => SL.includes(k) ? `<label>${l} (${uL})<input type="number" step="any" data-sf="${k}" data-len="1" value="${v == null || v === '' ? '' : +(+v / UK()).toFixed(UK() > 1 ? 4 : 3)}"></label>` : `<label>${l}<input type="number" step="any" data-sf="${k}" value="${v}"></label>`;
    const M = MACHINES[s.machine] || MACHINES[MDEF.mill], mOpts = Object.fromEntries(Object.entries(MACHINES).filter(([, m]) => (m.kind === 'turn') === (s.kind === 'turn')).map(([k, m]) => [k, m.n]));
    let body = tabs + `<label>Tên<input type="text" data-sf="name" value="${esc(s.name)}"></label>
      <div class="form2"><label>Máy${sel('machine', mOpts, s.machine || MDEF[s.kind === 'turn' ? 'turn' : 'mill'])}</label><label>Đơn vị dự án<select id="unitSel"><option value="mm" ${P.units !== 'in' ? 'selected' : ''}>mm (G21)</option><option value="in" ${P.units === 'in' ? 'selected' : ''}>inch (G20)</option></select></label></div>
      <div class="machine"><span>${icon('machine')}</span><div><b>${esc(M.n)}</b><small>${LANG === 'en' ? `Travels ${UK() > 1 ? `${fmt(M.x / 25.4, 1)}×${M.y ? fmt(M.y / 25.4, 1) : '—'}×${fmt(M.z / 25.4, 1)} in` : `${M.x}×${M.y || '—'}×${M.z} mm`} · ${M.rpm} rpm · max F ${M.feed} · ${M.atc ? 'ATC' : 'manual tool change'} · taper ${M.taper}` : `Hành trình ${UK() > 1 ? `${fmt(M.x / 25.4, 1)}×${M.y ? fmt(M.y / 25.4, 1) : '—'}×${fmt(M.z / 25.4, 1)} in` : `${M.x}×${M.y || '—'}×${M.z} mm`} · ${M.rpm} v/ph · F tối đa ${M.feed} · ${M.atc ? 'đổi dao tự động' : 'đổi dao bằng tay'} · đầu côn ${M.taper}`}${M.axes === 5 ? ` · 5 trục B ${M.b[0]}°/+${M.b[1]}° C ${M.c}°` : ''}</small>${M.note ? `<small class="mut" style="display:block;margin-top:3px">${esc(M.note)}</small>` : ''}</div></div>
      <button class="btn ghost sm" data-act="fitmach" style="margin:6px 0 4px">${icon('settings')}Chỉnh S/F theo giới hạn máy</button>${PLANE.html(s, M)}${FLIP.html(s)}`;
    if (s.kind === 'turn') {
      body += `<div class="form3">${num('stock.d', 'Ø phôi', s.stock.d)}${num('stock.l', 'Dài phôi', s.stock.l)}${num('stock.face', 'Dư mặt đầu', s.stock.face)}</div><div class="form2"><label>Post${sel('post', POSTS, s.post)}</label><label>Mâm cặp${sel('fixture.kind', { chuck3: '3 chấu', chuck4: '4 chấu' }, s.fixture.kind)}</label></div>
      <label>Biên dạng tiện (z, bán kính — mỗi dòng 1 điểm)<textarea id="turnProf" rows="5">${P.turnProfile.map(p => `${p.z}, ${p.r}`).join('\n')}</textarea></label><button class="btn ghost sm" style="margin-top:6px" data-act="prof2d">${icon('revolve')}Lấy từ khối Xoay</button>`;
    } else {
      const S = CAMX.stock(s);
      body += `<div class="form2"><label>Phôi${sel('stock.mode', { auto: 'Hộp bao + dư', manual: 'Kích thước cố định' }, s.stock.mode)}</label><label>Mặt Z0${sel('originZ', { top: 'Đỉnh phôi', bottom: 'Đáy phôi' }, s.originZ || 'top')}</label></div>
      <label style="margin-top:6px">Gốc X0 Y0 (9 điểm) · <b>${s.origin === 'model' ? 'gốc mô hình' : CAMX.ORGN[CAMX.org9(s.origin)]}</b></label><div class="org9">${CAMX.ORGN.map((n, i) => `<button class="${s.origin !== 'model' && CAMX.org9(s.origin) === i ? 'on' : ''}" data-org="p${i}" title="${n}" aria-label="${n}"></button>`).join('')}</div><button class="btn ghost sm ${s.origin === 'model' ? 'on' : ''}" data-org="model" style="margin:2px 0 6px">Dùng gốc mô hình</button>` +
        (s.stock.mode === 'manual' ? `<div class="form3">${num('stock.x', 'X', s.stock.x)}${num('stock.y', 'Y', s.stock.y)}${num('stock.z', 'Z', s.stock.z)}</div>` : `<div class="form3">${num('stock.side', 'Dư cạnh', s.stock.side)}${num('stock.top', 'Dư đỉnh', s.stock.top)}${num('stock.bot', 'Dư đáy', s.stock.bot)}</div>`) +
        `<div class="form3"><label>WCS${sel('wcs', Object.fromEntries(['G54', 'G55', 'G56', 'G57', 'G58', 'G59'].map(x => [x, x])), s.wcs)}</label><label>Post${sel('post', POSTS, s.post)}</label><label>Đồ gá${sel('fixture.kind', Object.fromEntries(Object.entries(FIXTURES).filter(([k]) => !k.startsWith('chuck'))), s.fixture.kind)}</label></div>` +
        (M3.solids?.length ? '' : `<div class="form2">${num('partT', 'Dày chi tiết (khi chỉ có 2D)', s.partT)}</div>`) +
        `<dl class="kv"><dt>Phôi</dt><dd>${fmt((S.x1 - S.x0) / UK(), UK() > 1 ? 3 : 2)} × ${fmt((S.y1 - S.y0) / UK(), UK() > 1 ? 3 : 2)} × ${fmt((S.z1 - S.z0) / UK(), UK() > 1 ? 3 : 2)} ${uL}</dd><dt>Đỉnh phôi Z</dt><dd>${fmt(S.z1 / UK(), UK() > 1 ? 4 : 3)} ${uL}</dd></dl>`;
    }
    body += `<div class="row gap" style="margin-top:10px"><button class="btn danger sm" data-act="setdel">${icon('trash')}Xóa thiết lập</button></div>`;
    return body;
  },
  opsHTML(s) {
    if (!s.ops.length) return `<p class="empty">Chưa có nguyên công. Chọn ở nhóm ${s.kind === 'turn' ? '“Tiện”' : '“Phay 2D / Lỗ / 3D”'} bên trái.</p>`;
    return `<div class="list">${s.ops.map((o, i) => { const r = CAM.paths.get(o.id), st = !r || CAM.isStale(o, s) ? 'stale' : r.err ? 'err' : 'ok', T = CAMX.tool(o.tool); return `<div class="li ${o.id === CAMV.selOp ? 'on' : ''}" style="${o.on ? '' : 'opacity:.5'}"><select class="opnum" data-opn="${o.id}" title="Đổi số thứ tự" aria-label="Số thứ tự">${s.ops.map((_, k) => `<option value="${k}" ${k === i ? 'selected' : ''}>${k + 1}</option>`).join('')}</select><i class="dot ${st}"></i>${icon(OPK[o.kind].ic)}<span class="nm" data-act="opsel" data-id="${o.id}">${esc(o.name)}<small>${LANG === 'en' ? OPK[o.kind].n : OPK[o.kind].vi} · ${T ? 'T' + T.num + ' Ø' + fmt(T.d / UK(), UK() > 1 ? 4 : 2) : 'chưa có dao'}${r && !r.err && st === 'ok' ? ` · ${fmt(r.stats.min, 1)}′` : ''}</small></span>${i ? `<button class="ib" data-act="opup" data-id="${o.id}" title="Lên">${icon('up')}</button>` : ''}${i < s.ops.length - 1 ? `<button class="ib" data-act="opdn" data-id="${o.id}" title="Xuống" style="transform:rotate(180deg)">${icon('up')}</button>` : ''}<button class="ib" data-act="opvis" data-id="${o.id}" title="Bật/tắt">${icon(o.on ? 'eye' : 'eyeoff')}</button><button class="ib" data-act="opdup" data-id="${o.id}" title="Nhân bản">${icon('copy')}</button><button class="ib" data-act="opdel" data-id="${o.id}" title="Xóa">${icon('trash')}</button></div>`; }).join('')}</div>
    <div class="row gap" style="margin-top:8px"><button class="btn sm" onclick="UI.genAll()">${icon('generate')}Tạo tất cả</button><button class="btn ghost sm" onclick="CAMV.simStart()">${icon('sim')}Mô phỏng</button><button class="btn ghost sm" onclick="UI.setWs('nc')">${icon('post')}NC</button></div>`;
  },
  opHTML(s) {
    const op = this.curOp(); if (!op) return '<p class="empty">Chạm một nguyên công để sửa: Dao · Hình học · Độ cao · Đường chạy · Vào/ra.</p>';
    const K = OPK[op.kind], tabs = [['tool', 'Dao'], ['geo', 'Hình học'], ['heights', 'Độ cao'], ['passes', 'Đường chạy'], ['lead', 'Vào/ra'], ['axes', 'Trục 4/5']].filter(([t]) => (t !== 'axes' || (typeof MAXP !== 'undefined' && MAXP.showTab(op, s))) && (t === 'geo' || OPF.some(f => f.tab === t && (f.kinds === '*' || f.kinds.includes(op.kind)))));
    if (!tabs.some(t => t[0] === this.opTab)) this.opTab = 'tool';
    const field = f => {
      const v = getP(op, f.k);
      if (f.t === 'bool') return `<label style="flex-direction:row;align-items:center;gap:8px;grid-column:1/-1"><input type="checkbox" data-of="${f.k}" ${v ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--acc)">${f.l}</label>`;
      if (f.t === 'sel') return `<label>${f.l}<select data-of="${f.k}">${Object.entries(f.opts).map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
      if (f.t === 'ref') return `<label>${f.l}<select data-of="${f.k}">${Object.entries(REFS).map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
      const uf = opUF(op, f.k), dv = v == null || v === '' ? '' : +(+v / uf).toFixed(uf > 1 ? 4 : 3);
      return `<label>${opUL(f.l)}${uf > 1 && OPF_LEN.has(f.k) && !/\(/.test(f.l) ? ' (in)' : ''}<input type="number" step="any" data-of="${f.k}" value="${dv}"></label>`;
    };
    let body = `<label>Tên<input type="text" data-of="name" value="${esc(op.name)}"></label><div class="tabs">${tabs.map(([t, n]) => `<button data-optab="${t}" class="${t === this.opTab ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (this.opTab === 'tool') {
      const T = CAMX.tool(op.tool), TL = (typeof toolsU === 'function' ? toolsU(P.tools, op.tool) : P.tools), ok = TL.filter(t => K.tools.includes(t.type)), other = TL.filter(t => !K.tools.includes(t.type));
      body += `<div class="row gap" style="align-items:stretch"><div style="width:76px;height:110px;background:var(--panel);border-radius:10px;padding:6px;flex:none">${T ? ART.tool(T) : ''}</div><div style="flex:1;display:flex;flex-direction:column;gap:6px"><label>Dao<select data-of="tool">${ok.map(t => `<option value="${t.id}" ${t.id === op.tool ? 'selected' : ''}>T${t.num} · ${esc(t.name)}</option>`).join('')}${other.length ? `<optgroup label="Không phù hợp">${other.map(t => `<option value="${t.id}" ${t.id === op.tool ? 'selected' : ''}>T${t.num} · ${esc(t.name)}</option>`).join('')}</optgroup>` : ''}</select></label><small class="mut">${T ? `${TOOL_TYPES[T.type]} · Ø${fmt(T.d / UK(), UK() > 1 ? 4 : 2)} · lưỡi ${fmt(T.fl / UK(), UK() > 1 ? 3 : 1)} · nhô ${fmt(T.stick / UK(), UK() > 1 ? 3 : 1)}` : ''}</small></div></div>`;
    }
    if (this.opTab === 'tool') body += SHOP.opHTML(op) + LEARN.opHTML(op, CAMX.tool(op.tool), s);
    if (op.kind === 'ncfile' && this.opTab === 'geo') body += `<label>Chương trình G-code (gốc = gốc phôi ${s.wcs})<textarea id="ncCode" rows="14" spellcheck="false" class="mac" placeholder="G90 G54 G0 X0 Y0 …">${esc(op.code || '')}</textarea></label><button class="btn ghost sm" id="ncLoad" style="margin-top:6px">${icon('import')}Mở file NC…</button>`;
    if (this.opTab === 'geo') {
      const pk = op.picks || {}, src = pk.src;
      if (src === 'loops' || src === 'face') {
        const { loops } = (() => { try { return pickedLoops(op, s); } catch (e) { return { loops: [] }; } })();
        body += `<div class="seg" style="margin:4px 0 8px">${[['all', 'Tất cả'], ['outer', 'Ngoài'], ['pocket', 'Hốc'], ['ids', 'Đã chọn']].map(([v, n]) => `<button class="${src !== 'face' && (pk.sel || 'all') === v ? 'on' : ''}" data-act="picksel" data-v="${v}">${n}</button>`).join('')}</div>
        <div class="note ${loops.length ? 'ok' : 'err'}">${icon(loops.length ? 'check' : 'warn')}<span>${src === 'face' ? `Mặt 3D tại Z ${fmt(pk.faces?.[0]?.z ?? 0)} · ` : ''}${loops.length} biên dạng kín${src !== 'face' && pk.sel === 'ids' ? ` từ ${pk.ids?.length || 0} đối tượng chọn` : ''}</span></div>
        <div class="row gap wrap" style="margin-top:8px"><button class="btn ghost sm" data-act="pick2d">${icon('cad')}Lấy lựa chọn 2D (${CAD.sel.size})</button><button class="btn ghost sm" data-act="pickface">${icon('face')}Lấy mặt 3D đang chọn</button></div>`;
      } else if (src === 'holes') {
        const holes = pickedHoles(op);
        body += `<div class="note ${holes.length ? 'ok' : 'err'}">${icon('holes')}<span>${holes.length} lỗ${pk.holes?.length ? ' (danh sách nhập tay)' : pk.sel === 'ids' ? ' từ lựa chọn 2D' : ' — mọi đường tròn trong bản vẽ'}</span></div>
        <div class="row gap wrap" style="margin:8px 0"><button class="btn ghost sm" data-act="holesall">${icon('holes')}Tất cả lỗ tròn</button><button class="btn ghost sm" data-act="pick2d">${icon('cad')}Lấy lựa chọn 2D (${CAD.sel.size})</button></div>
        <label>Hoặc nhập tay (x, y, Ø mỗi dòng)<textarea id="holeList" rows="4" placeholder="10, 10, 6.8">${(pk.holes || []).map(h => `${h.x}, ${h.y}, ${h.d}`).join('\n')}</textarea></label>`;
      } else if (src === 'stock') body += `<div class="note">${icon('stock')}<span>Phay mặt toàn bộ đỉnh phôi — không cần chọn.</span></div>`;
      else if (src === 'model') body += `<div class="note ${M3.solids?.length ? 'ok' : 'err'}">${icon('cube')}<span>${M3.solids?.length ? `Toàn bộ mô hình 3D (${M3.solids.length} khối)` : 'Chưa có mô hình 3D — dựng ở tab 3D hoặc nhập STL'}</span></div>`;
      else if (src === 'profile') body += `<div class="note">${icon('t_finish')}<span>Dùng biên dạng tiện ở thẻ Thiết lập (${P.turnProfile.length} điểm).</span></div>`;
      body += `<div class="form2">${OPF.filter(f => f.tab === 'geo' && (f.kinds === '*' || f.kinds.includes(op.kind))).map(field).join('')}</div>`;
    } else body += `<div class="form2">${OPF.filter(f => f.tab === this.opTab && (f.kinds === '*' || f.kinds.includes(op.kind))).map(field).join('')}</div>`;
    if (this.opTab === 'heights' && s.kind !== 'turn') { try { const H = CAMX.H(op, s); body += `<dl class="kv"><dt>Clearance</dt><dd>Z ${fmt(H.clear / UK(), 4)}</dd><dt>Retract</dt><dd>Z ${fmt(H.ret / UK(), 4)}</dd><dt>Top</dt><dd>Z ${fmt(H.top / UK(), 4)}</dd><dt>Bottom</dt><dd>Z ${fmt(H.bot / UK(), 4)}</dd></dl>`; } catch (e) { } }
    const r = CAM.paths.get(op.id), stale = CAM.isStale(op, s);
    body += r && !stale ? (r.err ? `<div class="note err" style="margin-top:10px">${icon('warn')}<span><b>Từ chối:</b> ${esc(r.err)}</span></div>` : `<div class="note ok" style="margin-top:10px">${icon('check')}<span>${esc(r.notes.join(' · '))}<br><span class="mut">${r.stats.n} điểm · cắt ${fmt(r.stats.feed / 1000, 2)} m · ${fmt(r.stats.min, 2)} phút</span></span></div>`) : `<div class="note warn" style="margin-top:10px">${icon('info')}<span>${KG.m3.includes(op.kind) ? 'Nhấn “Tạo đường chạy” (3D tính lâu hơn)' : 'Đang cập nhật…'}</span></div>`;
    body += `<div class="row gap" style="margin-top:10px"><button class="btn sm" data-act="opgen">${icon('generate')}Tạo đường chạy</button><button class="btn ghost sm" data-act="opsim">${icon('play')}Mô phỏng</button></div>`;
    return body;
  },
  // ---------- NC ----------
  renderNC(force) {
    const s = CAMX.setup(), el = $('#page'); const pr = postProgram(s); this._nc = pr.text || '';
    const checks = runChecks(s), stats = s.ops.filter(o => o.on).map(o => CAM.paths.get(o.id)).filter(r => r && !r.err).reduce((a, r) => ({ t: a.t + r.stats.min, f: a.f + r.stats.feed, n: a.n + 1 }), { t: 0, f: 0, n: 0 });
    const tools = new Set(s.ops.filter(o => o.on).map(o => o.tool)).size;
    const hl = l => { const ci = l.search(/[(;]/), code = ci < 0 ? l : l.slice(0, ci), com = ci < 0 ? '' : l.slice(ci); let x = esc(code); x = x.replace(/\b(N\d+)\b/g, '<b class="g-n">$1</b>').replace(/\b(G\d+\.?\d*)\b/g, '<b class="g-g">$1</b>').replace(/\b(M\d+)\b/g, '<b class="g-m">$1</b>').replace(/\b(T\d+|H\d+)\b/g, '<b class="g-t">$1</b>').replace(/\b([FS]-?[\d.]+)/g, '<b class="g-f">$1</b>'); if (com) x += `<i class="g-c">${esc(com)}</i>`; return `<span class="l">${x}</span>`; };
    const lines = this._nc.split('\n');
    el.innerHTML = `<div class="ncwrap"><section class="ncode"><header>${icon('nc')}<b>${esc(s.name)} · ${POSTS[s.post]}</b><select id="ncPost" style="width:auto;height:34px">${Object.entries(POSTS).map(([k, v]) => `<option value="${k}" ${k === s.post ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="btn sm" id="ncCopy">${icon('copy')}Sao chép</button><button class="btn ghost sm" id="ncDl">${icon('download')}Tải .${this.ncExt(s)}</button></header>
    ${pr.err ? `<div style="padding:16px">${pr.err.map(e => `<div class="note err" style="margin-bottom:8px">${icon('warn')}<span><b>${esc(e.op)}:</b> ${esc(e.msg)}</span></div>`).join('')}<p class="hint">Chương trình bị từ chối, không post. Sửa nguyên công ở tab CAM rồi quay lại.</p></div>` : `<pre>${lines.slice(0, 6000).map(hl).join('')}${lines.length > 6000 ? `<span class="l g-c">… ${lines.length - 6000} dòng nữa — dùng Sao chép/Tải để lấy toàn bộ</span>` : ''}</pre>`}</section>
    <aside class="ncside"><div class="seg">${P.setups.map(x => `<button class="${x.id === s.id ? 'on' : ''}" data-ncs="${x.id}">${esc(x.name.split('·')[0].trim())}</button>`).join('')}</div>
    <div class="stat"><div><b>${fmt(stats.t, 1)}′</b><small>Thời gian ước tính</small></div><div><b>${lines.length}</b><small>Dòng NC</small></div><div><b>${tools}</b><small>Dao</small></div><div><b>${fmt(stats.f / 1000, 1)} m</b><small>Quãng cắt</small></div></div>
    <section class="card"><header>${icon('checks')}<span>Kiểm tra trước khi post</span></header><div class="body list">${checks.map(c => `<div class="note ${c.lv}">${icon(c.lv === 'ok' ? 'check' : 'warn')}<span><b>${esc(c.op)}</b> — ${esc(c.msg)}</span></div>`).join('') || '<p class="empty">Chưa có nguyên công</p>'}</div></section>
    ${this.costHTML(s, stats)}
    <div class="row gap"><button class="btn ghost" style="flex:1" id="ncSheetV">${icon('eye')}Xem bảng gá dao</button><button class="btn ghost" style="flex:1" id="ncSheet">${icon('sheet')}HTML</button><button class="btn ghost" style="flex:1" id="ncSheetPdf">${icon('sheet')}Bảng gá dao PDF</button></div><button class="btn ghost wide" id="ncPostCfg" style="margin-top:6px">${icon('post')}Tuỳ chỉnh post cho máy này</button><button class="btn ghost wide" id="ncSimPaste" style="margin-top:6px">${icon('sim')}Mô phỏng một chương trình G-code khác…</button>
    <p class="hint">Tọa độ tính từ gốc phôi ${s.kind === 'turn' ? '(mặt đầu, tâm trục; X theo đường kính)' : `(${s.origin === 'model' ? 'gốc mô hình' : CAMX.ORGN[CAMX.org9(s.origin)].toLowerCase() + ', ' + (s.originZ === 'bottom' ? 'đáy' : 'đỉnh')}) · ${s.wcs}`}. Luôn chạy thử khô (dry-run) trên máy trước khi cắt thật.</p></aside></div>`;
    $('#ncPost').onchange = e => { editSec('Đổi post', ['setups'], () => s.post = e.target.value); this.setLeft(); };
    $('#ncCopy').onclick = () => this._nc ? copyText(this._nc) : toast('Chưa có chương trình', 'err');
    $('#ncDl').onclick = () => this.dlNC();
    $('#ncSheet').onclick = () => this.setupSheet(); $('#ncSheetV').onclick = () => this.previewSheet(); $('#ncSheetPdf').onclick = () => this.setupSheet(true); $('#ncSimPaste').onclick = () => { const s = CAMX.setup(); if (s.kind === 'turn') return toast('Chọn thiết lập phay để mô phỏng G-code', 'err'); this.addOp('ncfile'); this.opTab = 'geo'; this.rightCards(); toast('Dán chương trình vào ô G-code (thẻ Hình học) hoặc bấm “Mở file NC…”', 'info', 5000); };
    $('#ncPostCfg').onclick = () => { POSTCFG._k = CAMX.setup().machine; this.setWs('prefs'); setTimeout(() => $('#postcard')?.scrollIntoView({ behavior: 'smooth' }), 80); };
    el.querySelectorAll('[data-cost]').forEach(i => i.onchange = () => { editSec('Chi phí', ['cost'], () => { P.cost ||= {}; P.cost[i.dataset.cost] = +i.value; }); });
    el.querySelectorAll('[data-ncs]').forEach(b => b.onclick = () => { P.cs = b.dataset.ncs; CAM.genAll(); this.renderNC(); this.setLeft(); });
    if (force) toast(pr.err ? 'Bị từ chối — xem phần kiểm tra' : 'Đã post lại', pr.err ? 'err' : 'ok');
  },
  costCalc(s, stats) {
    const C = { rate: 45, setupMin: 30, qty: 10, toolMin: .12, margin: 20, progMin: 30, ...(P.cost || {}) }, mat = MATX.cur(), kg = stockVolume(s) * mat.rho / 1e6;
    const cyc = stats.t + s.ops.filter(o => o.on).length * .15, matC = kg * mat.cost, mach = cyc / 60 * C.rate, setupC = C.setupMin / 60 * C.rate / Math.max(C.qty, 1), toolC = cyc * C.toolMin;
    const per = (matC + mach + setupC + toolC) * (1 + C.margin / 100); return { C, kg, cyc, matC, mach, setupC, toolC, per, tot: per * C.qty };
  },
  costHTML(s, stats) {
    const k = this.costCalc(s, stats), C = k.C, f = (key, l) => `<label>${l}<input type="number" step="any" data-cost="${key}" value="${C[key]}"></label>`;
    return `<section class="card"><header>${icon('cost')}<span>Ước tính giá thành</span></header><div class="body"><div class="form2">${f('rate', 'Đơn giá máy USD/giờ')}${f('qty', 'Số lượng')}${f('setupMin', 'Gá đặt (phút)')}${f('toolMin', 'Hao mòn dao USD/phút')}${f('margin', 'Lợi nhuận %')}${f('progMin', 'Lập trình CAM (phút)')}</div>
      <dl class="kv"><dt>Thời gian 1 chi tiết (gồm đổi dao)</dt><dd>${fmt(k.cyc, 2)} ph</dd><dt>Phôi ${esc(MATX.cur().n)} ${fmt(k.kg, 2)} kg</dt><dd>${fmt(k.matC, 2)} USD</dd><dt>Máy</dt><dd>${fmt(k.mach, 2)} USD</dd><dt>Gá đặt chia đều</dt><dd>${fmt(k.setupC, 2)} USD</dd><dt>Dao</dt><dd>${fmt(k.toolC, 2)} USD</dd><dt><b>Giá 1 chi tiết</b></dt><dd><b>${fmt(k.per, 2)} USD</b></dd><dt><b>Tổng ${C.qty} chi tiết</b></dt><dd><b>${fmt(k.tot, 2)} USD</b></dd></dl><p class="hint">Ước tính để báo giá nhanh; giá phôi theo tab Vật liệu.</p><h4 style="margin:10px 0 0">Báo giá theo số lượng</h4>${Quote.html(s, stats)}</div></section>`;
  },
  setupSheet(pdf) {
    const s = CAMX.setup(), html = SheetPDF.html(s), fn = `setup-sheet_${ascii(P.name).replace(/\s+/g, '_')}`;
    if (pdf) return SheetPDF.make(html, fn + '.pdf'); saveFile(fn + '.html', html, 'text/html');
  },
  previewSheet() { const s = CAMX.setup(), d = this.modal(`<div class="row" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">Bảng gá dao</h3><button class="ib" id="psX">${icon('close')}</button></div><iframe id="psF" style="width:100%;height:70vh;border:1px solid var(--line);border-radius:10px;background:#fff"></iframe><div class="acts"><button class="btn ghost" id="psH">${icon('download')}HTML</button><button class="btn" id="psP">${icon('sheet')}PDF</button></div>`); d.style.maxWidth = 'min(1000px,96vw)'; d.style.width = '96vw'; $('#psF').srcdoc = SheetPDF.html(s); $('#psX').onclick = () => this.closeModal(); $('#psH').onclick = () => this.setupSheet(); $('#psP').onclick = () => this.setupSheet(true); },
  ncExt(s) { return { heidenhain: 'h', grbl: 'gcode', mach3: 'tap', linuxcnc: 'ngc', siemens: 'mpf', prototrak: 'cam' }[s.post] || 'nc'; },
  dlNC() { const s = CAMX.setup(); if (!this._nc) return toast('Chưa có chương trình hợp lệ', 'err'); saveFile(`${ascii(P.name || 'easycam').replace(/\s+/g, '_')}_${s.kind}.${this.ncExt(s)}`, this._nc); },
  // ---------- HUD / status ----------
  prompt(t) { $('#prompt').innerHTML = esc(t || ''); },
  coords(p) { const k = P.units === 'in' ? 1 / 25.4 : 1, d = P.units === 'in' ? 4 : 3, u = P.units === 'in' ? ' in' : ''; $('#coords').textContent = `X ${fmt(p.x * k, d).padStart(8)}  Y ${fmt(p.y * k, d).padStart(8)}${u}`; },
  snapBar() {
    const el = $('#snapbar'); if (this.ws !== 'cad') { el.innerHTML = ''; return; }
    el.innerHTML = [['end', 's_end', 'Điểm cuối'], ['mid', 's_mid', 'Trung điểm'], ['cen', 's_cen', 'Tâm'], ['int', 's_int', 'Giao điểm'], ['perp', 's_perp', 'Vuông góc'], ['grid', 's_grid', 'Bắt lưới'], ['ortho', 'ortho', 'Ortho']].map(([k, ic, n]) => `<button class="sn ${Snap[k] ? 'on' : ''}" data-sn="${k}" title="${n}">${icon(ic)}</button>`).join('');
    el.onclick = e => { const b = e.target.closest('[data-sn]'); if (!b) return; Snap[b.dataset.sn] = !Snap[b.dataset.sn]; this.snapBar(); this.syncTools(); };
  },
  hud() {
    const el = $('#hud'); let h = '';
    if (this.ws === 'cad') {
      const names = Object.fromEntries(this.groups().flatMap(g => g.items).map(i => [i.id, i]));
      const t = names[CAD.tool]; h += `<div class="pill">${icon(t?.ic || 'select')}${esc(t?.n || 'Chọn')}</div>`;
      if (CAD.tool === 'fillet') h += `<label class="pill">R <input id="hudP" type="number" step="any" value="${CAD.params.fillet}" style="width:64px;height:26px"></label>`;
      if (CAD.tool === 'offset') h += `<label class="pill">d <input id="hudP" type="number" step="any" value="${CAD.params.offset}" style="width:64px;height:26px"></label>`;
      if (CAD.tool === 'polygon') h += `<label class="pill">Cạnh <input id="hudP" type="number" min="3" value="${CAD.params.polySides}" style="width:56px;height:26px"></label>`;
      h += `<label class="pill">${icon('layers')}<select id="hudL" style="height:26px;border:0;background:transparent;padding:0;width:auto;font-size:12.5px">${P.layers.map(l => `<option value="${l.id}" ${l.id === P.cur ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>`;
    }
    if (this.ws === 'm3d' && M3.sketch) h += `<div class="pill">${icon('sketch')}Phác thảo · ${M3.sketch.sk.plane}</div>`;
    if (this.ws === 'cam') { const s = CAMX.setup(), op = this.curOp(); h += `<div class="pill">${icon(s.kind === 'turn' ? 't_rough' : 'setup')}${esc(s.name)}</div>${op ? `<div class="pill">${icon(OPK[op.kind].ic)}${esc(op.name)}</div>` : ''}<div class="pill" style="gap:10px"><i style="width:16px;height:3px;background:${Theme.s.cut};border-radius:2px"></i>Cắt<i style="width:16px;height:0;border-top:2px dashed ${Theme.s.rapid}"></i>Chạy nhanh<i style="width:16px;height:3px;background:var(--acc2);border-radius:2px"></i>Xuống dao</div>`; }
    el.innerHTML = h;
    const hp = $('#hudP'); if (hp) hp.onchange = () => { const v = +hp.value; if (CAD.tool === 'fillet') CAD.params.fillet = Math.max(0, v); if (CAD.tool === 'offset') CAD.params.offset = Math.abs(v); if (CAD.tool === 'polygon') CAD.params.polySides = clamp(Math.round(v), 3, 64); this.prompt(CAD.promptText()); };
    const hl = $('#hudL'); if (hl) hl.onchange = () => { P.cur = hl.value; this.rightCards(); };
  },
  vtools() {
    const el = $('#vtools'); let b = [];
    if (this.ws === 'cad') b = [['dim', 'Tắt/mở kích thước', () => { CFG.dims = CFG.dims === false; Prefs.save(); CAD.draw(); toast(CFG.dims ? 'Hiện kích thước' : 'Ẩn kích thước'); this.vtools(); }, CFG.dims !== false], ['grid', 'Tắt/mở lưới', () => { CFG.grid = !CFG.grid; CAD.showGrid = CFG.grid; Prefs.save(); CAD.draw(); toast(CFG.grid ? 'Hiện lưới' : 'Ẩn lưới'); this.vtools(); }, CFG.grid], ['fit', 'Vừa màn', () => CAD.fit()], ['plus', 'Phóng to', () => CAD.zoomAt(View2.W / 2, View2.H / 2, 1.4)], ['minus', 'Thu nhỏ', () => CAD.zoomAt(View2.W / 2, View2.H / 2, 1 / 1.4)], ['copyobj', 'Chọn nhiều (cảm ứng)', () => { this.multi = !this.multi; toast(this.multi ? 'Chạm để chọn thêm nhiều đối tượng' : 'Chọn từng đối tượng'); this.vtools(); }, this.multi]];
    if (this.ws === 'cam' && this.cam2d) b = [['cube', 'Xem 3D', () => this.setCamView(false)], ['dim', 'Tắt/mở kích thước', () => { CFG.dims = CFG.dims === false; Prefs.save(); CAD.draw(); toast(CFG.dims ? 'Hiện kích thước' : 'Ẩn kích thước'); this.vtools(); }, CFG.dims !== false], ['grid', 'Tắt/mở lưới', () => { CFG.grid = !CFG.grid; CAD.showGrid = CFG.grid; if (M3.gGrid) { M3.gGrid.visible = CFG.grid; M3.dirty = true; } Prefs.save(); CAD.draw(); toast(CFG.grid ? 'Hiện lưới' : 'Ẩn lưới'); this.vtools(); }, CFG.grid], ['fit', 'Vừa màn', () => CAD.fit()], ['plus', 'Phóng to', () => CAD.zoomAt(View2.W / 2, View2.H / 2, 1.4)], ['minus', 'Thu nhỏ', () => CAD.zoomAt(View2.W / 2, View2.H / 2, 1 / 1.4)]];
    else if (this.ws === 'm3d' || this.ws === 'cam') b = [...(this.ws === 'cam' ? [['cad', 'Xem 2D — chọn hình để lập nguyên công', () => this.setCamView(true)]] : []), ['fit', 'Vừa màn', () => this.ws === 'cam' ? M3.fit(CAMX.setup().kind === 'turn' ? M3.gCam.children : undefined) : M3.fit()], ['viso', 'Isometric', () => M3.setView('iso')], ['shade', 'Tô bóng / trong suốt / khung dây', () => { M3.cycleShade(); this.vtools(); }, M3.shadeMode?.() !== 'solid'], ['grid', 'Tắt/mở lưới', () => { CFG.grid = !CFG.grid; CAD.showGrid = CFG.grid; if (M3.gGrid) { M3.gGrid.visible = CFG.grid; M3.dirty = true; } Prefs.save(); CAD.draw(); toast(CFG.grid ? 'Hiện lưới' : 'Ẩn lưới'); this.vtools(); }, CFG.grid], ['persp', 'Phối cảnh / trực giao', () => M3.toggleProj(), M3.cam === M3.camO]];
    el.innerHTML = b.map(([ic, n, , on], i) => `<button class="ib ${on ? 'on' : ''}" data-vt="${i}" title="${n}">${ic === 'minus' ? '<svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>' : icon(ic)}</button>`).join('');
    el.onclick = e => { const x = e.target.closest('[data-vt]'); if (x) { b[+x.dataset.vt][2](); if (b[+x.dataset.vt][0] === 'persp') this.vtools(); } };
  },
  simBar(on) {
    const el = $('#simbar'), nc = $('#simnc'); if (!on || this.ws !== 'cam' || !CAMV.sim) { el.style.display = 'none'; if (nc) nc.style.display = 'none'; return; }
    const s = CAMV.sim; el.style.display = 'flex';
    el.innerHTML = `<div class="simrow"><input type="range" id="simPos" min="0" max="1000" value="0" aria-label="Vị trí"><span class="t" id="simT">0:00</span></div>
    <div class="simrow"><button class="ib" id="simRew" title="Về đầu">${icon('rew')}</button><button class="ib" id="simPrev" title="Lùi 1 bước">${icon('prev')}</button><button class="ib play" id="simPlay" title="Chạy/Dừng">${icon(s.playing ? 'pause' : 'play')}</button><button class="ib" id="simNext" title="Tiến 1 bước">${icon('next')}</button>
    <select id="simSpeed" title="Tốc độ">${[1, 5, 15, 30, 60, 120, 300, 900].map(v => `<option value="${v}" ${v === s.speed ? 'selected' : ''}>${v}×</option>`).join('')}</select><button class="ib ${s.trail ? 'on' : ''}" id="simTrail" title="Vết dao (backplot)">${icon('trail')}</button><button class="ib ${CAMV._dev ? 'on' : ''}" id="simDev" title="Sai lệch: xanh dương = còn dư, đỏ = khoét lố">${icon('checks')}</button><button class="ib ${CAMV._hideStock ? '' : 'on'}" id="simStk" title="Hiện/ẩn phôi">${icon('stock')}</button><button class="ib ${CAMV._hideTool ? '' : 'on'}" id="simTl" title="Hiện/ẩn dao">${icon('tool')}</button><button class="ib" id="simX" title="Thoát mô phỏng">${icon('close')}</button></div>`;
    $('#simPlay').onclick = () => { if (s.i >= s.list.length) CAMV.seek(0); s.playing = !s.playing; this.simBar(true); };
    $('#simRew').onclick = () => { CAMV.seek(0); s.playing = false; this.simBar(true); };
    $('#simPrev').onclick = () => CAMV.step(-1); $('#simNext').onclick = () => CAMV.step(1);
    $('#simPos').oninput = e => { s.playing = false; CAMV.seek(+e.target.value / 1000); $('#simPlay').innerHTML = icon('play'); };
    $('#simSpeed').onchange = e => { s.speed = CAMV._speed = +e.target.value; };
    $('#simTrail').onclick = () => { s.trail = CAMV._trail = !s.trail; CAMV.updTrail(s); M3.dirty = true; this.simBar(true); };
    $('#simDev').onclick = () => { CAMV.toggleDev(); this.simBar(true); };
    $('#simStk').onclick = () => { CAMV._hideStock = !CAMV._hideStock; CAMV.applyVis(s); this.simBar(true); toast(CAMV._hideStock ? 'Ẩn phôi — chỉ còn vết dao' : 'Hiện phôi', 'info'); };
    $('#simTl').onclick = () => { CAMV._hideTool = !CAMV._hideTool; CAMV.applyVis(s); this.simBar(true); };
    $('#simX').onclick = () => CAMV.simStop();
    if (!nc) { const d = document.createElement('div'); d.id = 'simnc'; $('#view').append(d); }
    $('#simnc').style.display = 'block'; this.simProgress(s);
  },
  simProgress(s) {
    const p = $('#simPos'), t = $('#simT'); if (!p) return; const cur = (s.cum[Math.min(s.i, s.cum.length - 1) - 1] || 0) + ((s.cum[s.i] || 0) - (s.cum[s.i - 1] || 0)) * s.u;
    if (document.activeElement !== p) p.value = Math.round(cur / s.total * 1000);
    const mm = c => `${Math.floor(c)}:${String(Math.floor((c % 1) * 60)).padStart(2, '0')}`; t.textContent = `${mm(cur)} / ${mm(s.total)}`;
    const nc = $('#simnc'); if (!nc) return; const i = Math.min(s.i, s.list.length - 1), m = s.list[i];
    if (this._ncI === i && this._ncT === s.curT) return; this._ncI = i; this._ncT = s.curT;
    const ln = k => k >= 0 && k < s.list.length ? esc(CAMV.ncLine(s.list[k], k * 5, s.turn)) : '';
    nc.innerHTML = `<div class="simop"><i style="background:${CAMV.OPCOL[m.oi % CAMV.OPCOL.length]}"></i>${esc(m.name)} · T${s.T?.num ?? ''} Ø${fmt((s.T?.d ?? 0) / UK(), UK() > 1 ? 4 : 2)} · S${Math.round(m.rpm)}</div><div class="simcode"><span>${ln(i - 1)}</span><b>${ln(i)}</b><span>${ln(i + 1)}</span></div>`;
  },
  syncUndo() { $('#bUndo').disabled = !History.u.length; $('#bRedo').disabled = !History.r.length; },
  // ---------- dialogs ----------
  modal(html) { const m = $('#modal'); m.innerHTML = `<div class="dlg" role="dialog">${html}</div>`; m.classList.add('on'); return m.firstChild; },
  closeModal() { $('#modal').classList.remove('on'); },
  ask(title, fields, cb) {
    const d = this.modal(`<h3>${esc(title)}</h3><form id="askF"><div class="form2">${fields.map(f => f.opts ? `<label>${f.l}<select name="${f.k}">${Object.entries(f.opts).map(([a, b]) => `<option value="${a}" ${a === f.v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>` : `<label>${f.l}<input name="${f.k}" type="${typeof f.v === 'number' ? 'number' : 'text'}" step="any" value="${esc(f.v)}"></label>`).join('')}</div><div class="acts"><button type="button" class="btn ghost" id="askC">Hủy</button><button class="btn">${icon('check')}Đồng ý</button></div></form>`);
    $('#askC').onclick = () => this.closeModal();
    $('#askF').onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); this.closeModal(); cb(v); };
    d.querySelector('input,select')?.focus();
  },
  fileMenu() {
    const d = this.modal(`<h3>Tệp</h3><p class="mut" style="margin:0 0 10px;font-size:13px">Dự án: <b>${esc(P.name)}</b> · tự lưu trong trình duyệt này</p><div class="menu">
      <button data-f="rename">${icon('edit')}Đổi tên dự án</button><button data-f="save">${icon('save')}Lưu dự án (.easycam)</button><button data-f="open">${icon('open')}Mở dự án</button><hr>
      <button data-f="iany" style="grid-column:1/-1;font-weight:700">${icon('import')}Nhập bản vẽ: PDF · DXF · ảnh · STL · STEP · ZIP</button><button data-f="istep">${icon('import')}Nhập STEP</button><button data-f="estep">${icon('export')}Xuất STEP</button><button data-f="idxf">${icon('import')}Nhập DXF</button><button data-f="edxf">${icon('export')}Xuất DXF</button><button data-f="imesh">${icon('stl')}Nhập STL / OBJ</button><button data-f="estl">${icon('stl')}Xuất STL</button><hr>
      <button data-f="sample">${icon('cube')}Mở dự án mẫu</button><button data-f="new">${icon('file')}Dự án trống</button></div>`);
    d.onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; this.closeModal(); ({
      rename: () => this.ask('Đổi tên dự án', [{ k: 'n', l: 'Tên', v: P.name }], v => { P.name = v.n || P.name; changed(); }),
      save: () => saveFile(`${ascii(P.name).replace(/\s+/g, '_')}.easycam`, JSON.stringify(P), 'application/json'),
      open: () => pickFile('.easycam,.json', t => { try { const p = JSON.parse(t); if (!p.ents || !p.setups) throw 0; this.load(p); toast('Đã mở ' + p.name, 'ok'); } catch (e) { toast('File dự án không hợp lệ', 'err'); } }),
      idxf: () => { this.setWs('cad'); pickFile('.dxf', t => DXF.import(t)); }, edxf: () => saveFile((P.name || 'easycam') + '.dxf', DXF.export(), 'application/dxf'),
      istep: () => { this.setWs('m3d'); pickFile('.step,.stp', (t, n) => STEP.import(t, n)); }, estep: () => STEP.export(),
      iany: () => { this.setWs('cad'); IMP.pick2D(); },
      imesh: () => { this.setWs('m3d'); pickFile('.stl,.obj', (dd, n) => M3.importMesh(dd, n), true); }, estl: () => M3.exportSTL(),
      sample: () => { this.load(sampleProject()); toast('Đã mở dự án mẫu', 'ok'); }, new: () => { this.load(emptyProject()); toast('Dự án trống', 'ok'); }
    })[b.dataset.f]?.(); };
  },
  load(p) { P = p; Doc.reindex(); History.u = []; History.r = []; CAD.sel.clear(); CAM.paths.clear(); CAMV.selOp = null; CAMV.simStop(true); M3.pending = null; M3.selFeat = null; M3.featKey = ''; changed(); M3.rebuild(true); this.setWs(this.ws); CAD.fit(); },
  themeDlg() {
    const s = Theme.s; const d = this.modal(`<h3>Màu sắc & giao diện</h3><p class="mut" style="margin:0 0 8px;font-size:13px">Chọn một giao diện mẫu, rồi chỉnh tiếp màu nhấn nếu muốn — lưu trên thiết bị này.</p>
    <label>Giao diện mẫu</label><div class="skins" id="thSkins">${Object.entries(SKINS).map(([k, v]) => `<button class="skin ${(s.skin || 'pendant') === k ? 'on' : ''}" data-skin="${k}">${Theme.preview(k)}<b>${v.n}</b><small>${v.d}</small></button>`).join('')}</div>
    <label>Chế độ</label><div class="seg" id="thMode" style="margin:4px 0 14px">${[['dark', 'Tối'], ['light', 'Sáng'], ['auto', 'Theo máy']].map(([k, n]) => `<button class="${s.mode === k ? 'on' : ''}" data-m="${k}">${n}</button>`).join('')}</div>
    <label>Màu nhấn</label><div class="swatches" id="thAcc">${Object.entries(THEMES).map(([n, c]) => `<button title="${n}" data-c="${c}" style="background:${c}" class="${s.acc === c ? 'on' : ''}"></button>`).join('')}<label class="sw" style="width:40px;height:40px;border-radius:12px;background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"><input type="color" id="thCustom" value="${s.acc}"></label></div>
    <div class="form2" style="margin-top:14px"><label>Đường cắt<input type="color" id="thCut" value="${s.cut}" style="width:100%"></label><label>Chạy nhanh<input type="color" id="thRap" value="${s.rapid}" style="width:100%"></label><label>Bo góc thẻ: <b id="thRv">${s.radius}px</b><input type="range" id="thRad" min="2" max="22" value="${s.radius}" style="accent-color:var(--acc)"></label><label>Mật độ<select id="thDen"><option value="touch" ${s.density === 'touch' ? 'selected' : ''}>Cảm ứng (nút lớn)</option><option value="compact" ${s.density === 'compact' ? 'selected' : ''}>Gọn (chuột)</option></select></label></div>
    <label style="margin-top:12px">Ngôn ngữ / Language</label><div class="seg" id="thLang" style="margin:4px 0"><button class="${LANG === 'vi' ? 'on' : ''}" data-lg="vi">Tiếng Việt</button><button class="${LANG === 'en' ? 'on' : ''}" data-lg="en">English</button></div><p class="hint">English dịch giao diện chính (nút, nhãn, thẻ); một số mô tả dài vẫn là tiếng Việt. Tên EasyCAM không dịch.</p>
    <div class="acts"><button class="btn ghost" id="thReset">Mặc định</button><button class="btn" id="thOk">${icon('check')}Xong</button></div>`);
    const upd = () => { Theme.apply(); Theme.save(); };
    d.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => { Theme.useSkin(b.dataset.skin); this.closeModal(); this.themeDlg(); CAD.draw(); M3.dirty = true; });
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { s.mode = b.dataset.m; upd(); d.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); });
    d.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { s.acc = b.dataset.c; s.cut = b.dataset.c; $('#thCut').value = s.cut; upd(); d.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#thCustom').oninput = e => { s.acc = e.target.value; upd(); };
    $('#thCut').oninput = e => { s.cut = e.target.value; upd(); }; $('#thRap').oninput = e => { s.rapid = e.target.value; upd(); };
    $('#thRad').oninput = e => { s.radius = +e.target.value; $('#thRv').textContent = s.radius + 'px'; upd(); };
    $('#thDen').onchange = e => { s.density = e.target.value; upd(); };
    $('#thReset').onclick = () => { Object.assign(s, { skin: 'pendant', mode: 'dark', acc: '#3d8bff', radius: 12, density: 'touch', cut: '#3d8bff', rapid: '#ff8a3d' }); upd(); this.closeModal(); };
    d.querySelectorAll('[data-lg]').forEach(b => b.onclick = () => this.setLang(b.dataset.lg));
    $('#thOk').onclick = () => this.closeModal();
  },
  about() {
    const d = this.modal(`<div style="display:flex;gap:16px;align-items:center">${$('#brand svg').outerHTML.replace('width:36px', '')}<div><h3 style="font-size:24px">EasyCAM</h3><p style="margin:0" class="mut">Created by <b style="color:var(--ink)">Đức Nguyễn</b></p></div></div>
    <p style="font-size:14px;margin:16px 0 8px">CAD 2D tham số · Dựng hình 3D, STEP/STL · CAM phay 2D/3D, Adaptive, khoan, tiện, đo dò · Mô phỏng cắt phôi · Auto lập trình · Mài có macro · Vật liệu · Xếp tấm · 28 máy tính · Post Fanuc, Haas, Siemens 840D, ProtoTRAK RMX, LinuxCNC, Mach3, GRBL, Heidenhain.</p>
    <dl class="kv"><dt>Đối tượng 2D</dt><dd>${P.ents.length}</dd><dt>Khối 3D</dt><dd>${P.feats.length}</dd><dt>Dao</dt><dd>${P.tools.length}</dd><dt>Nguyên công</dt><dd>${P.setups.reduce((a, s) => a + s.ops.length, 0)}</dd></dl>
    <div class="acts">${this.desktop ? `<button class="btn ghost" id="abDesk">${icon('desktop')}Cài làm app máy tính</button>` : ''}<button class="btn" id="abOk">Đóng</button></div>`);
    $('#abOk').onclick = () => this.closeModal();
    if (this.desktop) $('#abDesk').onclick = async () => { try { await this.desktop.install.request(); } catch (e) { toast('Không cài được: ' + (e.message || e), 'err'); } };
  },
  keys(e) {
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (k === 'Escape') { if ($('#modal').classList.contains('on')) return this.closeModal(); this.closeSheet(); if (this.ws === 'cad') CAD.cancel(); if (M3.sketch) { M3.sketch.cur = null; M3.drawSketch(); } return; }
    if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); e.shiftKey ? History.redo() : History.undo(); return; }
    if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); History.redo(); return; }
    if (isTyping() || $('#modal').classList.contains('on')) return;
    if (this.ws === 'cad') {
      if (k === 'Delete' || k === 'Backspace') { CAD.deleteSel(); return; }
      if (k === 'Enter') { CAD.typed(''); return; }
      if (k === 'F8') { e.preventDefault(); Snap.ortho = !Snap.ortho; this.snapBar(); this.syncTools(); return; }
      const map = { l: 'line', p: 'pline', r: 'rect', c: 'circle', a: 'arc', m: 'move', t: 'trim', f: 'fillet', o: 'offset', d: 'dim', e: 'erase', s: 'select' };
      if (!mod && map[k]) { CAD.setTool(map[k]); this.syncTools(); }
      if (!mod && k === 'z') CAD.fit();
      if (!mod && /^[\d@-]$/.test(k) && CAD.tool !== 'select') { $('#cmd').focus(); }
    }
    if (this.ws === 'm3d' && M3.sketch && !mod && /^[\d@-]$/.test(k)) $('#cmd').focus();
  }
};

PAGES.nc = { hint: 'Chương trình NC đã kiểm tra trước khi post', render: () => UI.renderNC(), onChange: () => UI.renderNC() };

// ---------- boot ----------
(function boot() {
  Theme.load();
  let p = null; try { p = JSON.parse(localStorage.getItem('easycam.project') || 'null'); } catch (e) { }
  P = p && p.ents && p.setups && p.tools ? p : emptyProject(); // first open: blank drawing (sample stays in Tệp › Mở dự án mẫu)
  P.cs ||= P.setups[0].id;
  P.setups.forEach(s => { if (!MACHINES[s.machine]) { s.machine = MDEF[s.kind === 'turn' ? 'turn' : 'mill']; s.post = MACHINES[s.machine].post; } });
  try { P.units = localStorage.getItem('easycam.units') || 'in'; } catch (e) { P.units = 'in'; }
  Doc.reindex();
  CAD.init();
  try { M3.init(); } catch (e) { console.error(e); toast('Lỗi khởi tạo 3D: ' + e.message, 'err'); }
  try { const v = localStorage.getItem('easycam.cam2d'); UI.cam2d = v == null ? !M3.ok : v === '1'; } catch (e) { UI.cam2d = !M3.ok; }
  UI.init();
  setTimeout(() => CAD.fit(), 60);
  try { Prefs.apply(); } catch (e) { console.error(e); }
  try { I18X.start(); } catch (e) { console.error(e); }
  document.addEventListener('change', e => { if (e.target.id === 'skSides') CAD.params.polySides = clamp(+e.target.value, 3, 64); });
  try {
    window.claude?.use?.('downloads').then(d => { if (d) Downloads = d; }).catch(() => { });
    window.claude?.use?.('desktop').then(async d => { try { if (d?.install && await d.install.state() === 'available') UI.desktop = d; } catch (e) { } }).catch(() => { });
  } catch (e) { }
})();
