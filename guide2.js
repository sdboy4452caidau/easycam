// EasyCAM — guide chapter for the Fusion / SolidWorks-style 3D, drawings, assembly, projects, quotes and EDM extras, plus a 3D lesson.
'use strict';
{
  const X = (v, e) => (LANG === 'en' ? e : v), li = a => '<ul>' + a.map(x => `<li>${x}</li>`).join('') + '</ul>', ol = a => '<ol>' + a.map(x => `<li>${x}</li>`).join('') + '</ol>';
  const extra = () => [
    { id: 'les3d', ic: 'cube', n: X('Bài tập 3D: bát gá chữ L (10 phút)', '3D lesson: L-bracket (10 min)'), html: X(
      `<p>Làm một bát gá chữ L có lỗ bắt vít, bo cạnh, rồi ra bản vẽ và gia công — đi qua hầu hết công cụ 3D mới.</p>` + ol([
        '<b>Biến</b>: mở thẻ <i>Biến (tham số)</i> bên phải → Thêm: <code>dai = 80</code>, <code>rong = 40</code>, <code>day = 8</code>.',
        '<b>Đế</b>: Phác thảo › <i>Phác thảo XY bằng bộ 2D</i> → vẽ chữ nhật 80×40 (gõ kích thước) → <i>Xong → 3D</i> → Đùn. Trong hộp thoại bấm <b>ƒx</b> ở ô khoảng cách, gõ <code>day</code> → OK.',
        '<b>Thành đứng</b>: chạm mặt trên của đế → thanh lệnh hiện ra → <b>Phác thảo</b> → vẽ chữ nhật 80×8 sát mép sau → Đùn 40 (Nối).',
        '<b>Bo cạnh</b>: Hiệu chỉnh › <i>Bo tròn cạnh chọn</i> → chạm các cạnh ngoài muốn bo → R3 → OK. (Cạnh lõm dùng ô Bo trong Nâng cao của khối.)',
        '<b>Lỗ</b>: chạm mặt trên của đế → Khối nâng cao › <i>Lỗ theo điểm chạm</i> → chạm 2 vị trí → sửa X/Y cho tròn số (vd. 15, 20 và 65, 20) → Tiếp → chọn M6 khoét bậc.',
        '<b>Sửa nhanh</b>: kéo vạch màu trên <b>timeline</b> để xem lại từng bước; đổi biến <code>dai = 100</code> → khối dài ra theo.',
        '<b>Kiểm tra</b>: Đo & cắt › <i>Khối lượng & trọng tâm</i>; Hiển thị › <i>Cạnh khuất nét đứt</i>.',
        '<b>Bản vẽ</b>: Tệp 3D › <i>Bản vẽ 2D từ 3D</i> → A4, tỷ lệ tự chọn, kích thước tự động → In PDF ở menu In.',
        '<b>Gia công</b>: sang CAM, chạm mặt trên → <i>Phay mặt trên</i>; chạm đáy lỗ bậc → <i>Phay hốc tới đây</i>; Lỗ để Auto hoặc Khoan lo.'
      ]),
      `<p>A bracket with bolt holes and fillets, then a drawing and toolpaths — it walks through most new 3D tools.</p>` + ol([
        '<b>Parameters</b>: right panel › Parameters → <code>len = 80</code>, <code>w = 40</code>, <code>t = 8</code>.',
        '<b>Base</b>: Sketch › <i>XY sketch in 2D editor</i> → 80×40 rectangle → <i>Done → 3D</i> → Extrude, press <b>ƒx</b> and type <code>t</code>.',
        '<b>Upright</b>: tap the top face → Sketch → 80×8 rectangle on the back edge → Extrude 40 (Join).',
        '<b>Fillets</b>: Modify › <i>Fillet edges</i> → tap edges → R3 → OK.',
        '<b>Holes</b>: tap the base top face → <i>Holes at points</i> → tap two spots, round the X/Y → Next → M6 counterbore.',
        '<b>Edit</b>: drag the timeline marker; change <code>len = 100</code>.',
        '<b>Check</b>: Mass properties; Hidden edges dashed.',
        '<b>Drawing</b>: 3D files › <i>2D drawing from 3D</i> → print to PDF.',
        '<b>Machine</b>: CAM → tap the top face → Face; tap a counterbore floor → Pocket to here.'
      ])) },
    { id: 'fx3d', ic: 'history', n: X('Thao tác kiểu Fusion / SolidWorks', 'Fusion / SolidWorks style'), html: X(
      li(['<b>Timeline</b> dưới màn 3D: chạm = chọn, chạm 2 lần = sửa, giữ / chuột phải = menu (sửa, sửa phác thảo, tắt, lùi về đây, đổi tên, xóa). Kéo vạch màu để lùi lịch sử.',
        '<b>Hộp thoại khối</b> (Đùn / Cắt / Xoay): xem trước ngay; kéo <b>mũi tên</b> trong hình hoặc thanh trượt; Nối / Khối mới / Cắt; một phía / đối xứng / đảo; Nâng cao: bo, vát, góc thoát. Hủy = trả lại như cũ.',
        '<b>Nhấn-Kéo</b>: chọn một mặt phẳng rồi kéo ra (+ đắp) hoặc ấn vào (− khoét).',
        '<b>Thanh lệnh khi chọn</b> mặt / cạnh, <b>menu tròn</b> khi chuột phải hoặc giữ ngón tay (có “Lặp lại” lệnh cuối).',
        '<b>Tìm lệnh</b>: phím S (3D) hoặc Ctrl+K ở mọi màn — gõ không dấu cũng được.',
        '<b>Phím tắt 3D</b>: E đùn (hoặc Nhấn-Kéo nếu đang chọn mặt) · Q Nhấn-Kéo · F bo cạnh · H lỗ · K phác thảo · M đo · Z vừa màn · I isometric · Del xóa · trong phác thảo L R C P, Enter = xong.',
        '<b>Chuột</b>: Cài đặt › Thao tác 3D — kiểu EasyCAM / Fusion (giữa kéo, Shift+giữa xoay) / SolidWorks (giữa xoay, Ctrl+giữa kéo); lăn = thu phóng theo con trỏ; chạm 2 lần nền = vừa màn; khối lập phương bấm được cạnh và góc.']),
      li(['<b>Timeline</b>: tap = select, double-tap = edit, hold / right-click = menu; drag the marker to roll back.', '<b>Feature dialog</b> with live preview, drag arrow, Join / New body / Cut.', '<b>Press Pull</b> a face (+ add / − cut).', '<b>Selection toolbar</b> and <b>marking menu</b> (right-click / long-press).', '<b>Search</b>: S or Ctrl+K.', '<b>Keys</b>: E Q F H K M Z I Del; sketch L R C P, Enter.', '<b>Mouse styles</b>: EasyCAM / Fusion / SolidWorks, zoom to cursor, ViewCube edges & corners.'])) },
    { id: 'm3dpro', ic: 'extrude', n: X('Phác thảo 2D đầy đủ, khối, mặt phẳng phụ, biến', 'Full 2D sketch, bodies, planes, parameters'), html: X(
      li(['<b>Phác thảo bằng bộ 2D</b>: trong phác thảo bấm <i>Vẽ bằng bộ 2D đầy đủ</i> (hoặc Phác thảo › <i>XY bằng bộ 2D</i>) → dùng mọi công cụ 2D: cung, bo, cắt, offset, ràng buộc, kích thước điều khiển → <i>Xong → 3D</i>. Lớp phác thảo được giữ (ẩn) để sửa lại; nó không lọt vào CAM / Auto.',
        '<b>Nối / Khối mới</b>: khối đùn mới tự nối vào khối nó chạm. Thẻ <i>Khối & hiển thị</i>: ẩn/hiện, đổi màu từng khối, kiểu hiển thị (tô bóng + cạnh, tô bóng, cạnh khuất nét đứt, trong suốt, khung dây), màu theo vật liệu.',
        '<b>Bo / vát cạnh chọn</b>: chạm từng cạnh (cạnh lồi giữa 2 mặt phẳng) → R → OK; mỗi lần là một bước trên timeline.',
        '<b>Mặt phẳng phụ</b>: cách đều (từ XY/XZ/YZ hoặc mặt đang chọn), nghiêng quanh trục u/v, qua 3 đỉnh — rồi bấm Phác thảo ở thẻ Mặt phẳng phụ.',
        '<b>Lỗ theo điểm chạm</b>: chạm nhiều điểm trên một mặt, sửa X/Y đo từ góc dưới-trái của mặt, rồi chọn cỡ (trơn, bậc, côn, ren). Lỗ ren có đường ren vàng để nhìn.',
        '<b>Biến</b>: thẻ <i>Biến (tham số)</i> — tên = số hoặc công thức (<code>day = dai/10</code>, có sqrt, sin, PI…). Trong hộp thoại khối bấm <b>ƒx</b> để gắn công thức. Sửa biến → khối dựng lại.']),
      li(['<b>Sketch in the 2D editor</b>: arcs, fillets, trim, offset, constraints, driving dims → Done → 3D.', '<b>Join / New body</b>, Bodies card with colours and display styles.', '<b>Edge fillet / chamfer</b> on picked convex edges.', '<b>Construction planes</b>: offset, angled, 3 points.', '<b>Holes at tapped points</b> with exact X/Y; cosmetic threads.', '<b>Parameters</b> with formulas; ƒx in feature dialogs.'])) },
    { id: 'dwg3d', ic: 'sheet', n: X('Khối lượng, góc thoát, bản vẽ từ 3D', 'Mass, draft, drawings from 3D'), html: X(
      li(['<b>Khối lượng & trọng tâm</b> (Đo & cắt): thể tích, diện tích, khối lượng theo vật liệu, trọng tâm, kích thước bao, giá phôi.', '<b>Phân tích góc thoát</b>: xanh ≥ 1° (rút khuôn được), vàng ~ vách đứng, đỏ = lẹm.', '<b>Bản vẽ 2D từ 3D</b> (Tệp 3D): hình chiếu đứng, bằng, cạnh (góc chiếu thứ nhất — TCVN/ISO E) và trục đo; nét khuất đứt; khung tên; kích thước bao và Ø lỗ tự động (đã nhân theo tỷ lệ). Bản vẽ đặt bên phải bản vẽ cũ, trên các lớp “Bản vẽ: …” — không bị CAM dùng. Tạo lại thì bản cũ được thay.']),
      li(['<b>Mass properties</b>.', '<b>Draft analysis</b> (green / yellow / red).', '<b>2D drawing from 3D</b>: first-angle views, hidden lines, title block, overall + Ø dimensions scaled correctly.'])) },
    { id: 'asm3d', ic: 'layers', n: X('Lắp ráp, kim loại tấm, STEP, 3MF', 'Assembly, sheet metal, STEP, 3MF'), html: X(
      li(['<b>Lắp ráp</b>: chèn bản sao chi tiết hoặc STL/OBJ; Dời/xoay; <b>Ghép mặt</b> (mặt kề mặt); <b>Đồng trục</b> (chạm mặt trụ trục rồi mặt trụ lỗ — báo khe hở / dôi); <b>Kiểm tra va chạm</b>; bảng kê ở thẻ Lắp ráp. Chi tiết lắp không ảnh hưởng CAM.', '<b>Tấm gấp</b>: nhập <code>40, 90, 30, 90, 40</code> (đoạn thẳng, góc gấp…; góc âm = gấp xuống), dày, bán kính trong, rộng, hệ số K. <b>Trải phẳng</b> ra 2D: biên cắt (dùng được cho laser/CAM) + đường gấp (lớp riêng, không cắt).', '<b>STEP</b>: nhập mặt cong thật — trụ, côn, cầu, xuyến (góc bo), B-spline/NURBS, mặt tròn xoay, mặt quét thẳng — cắt đúng theo biên của từng mặt.', '<b>3MF</b>: xuất cho máy in 3D (đơn vị mm).']),
      li(['<b>Assembly</b>: copies or STL/OBJ, move/rotate, face mate, concentric mate with fit report, interference, BOM.', '<b>Sheet metal</b> from lengths + angles; flat pattern with bend lines.', '<b>STEP</b> with real curved surfaces (cylinder, cone, sphere, torus, B-spline/NURBS, revolved, extruded).', '<b>3MF</b> export.'])) },
    { id: 'proj', ic: 'open', n: X('Dự án, sao lưu, báo giá, CAM từ mặt 3D', 'Projects, backup, quote, CAM from 3D faces'), html: X(
      li(['<b>Dự án của tôi</b> (menu Tệp): lưu nhiều dự án có ảnh; mở, nhân bản, đổi tên, chia sẻ file. Dự án đã lưu tự lưu lại khi sửa.', '<b>Sao lưu tất cả</b>: một file <code>.easycam-backup</code> chứa mọi dự án + cài đặt — giữ trong Drive / email. <b>Khôi phục</b>: chọn file đó; dự án mới hơn được giữ.', '<b>Báo giá</b> (menu Tệp): các mức số lượng, USD hoặc VND, ghi chú, xuất PDF/HTML — dựa trên thời gian CAM, phôi, đơn giá máy ở trang NC.', '<b>CAM từ mặt 3D</b>: ở màn CAM (xem 3D) chạm một mặt phẳng ngang → Phay mặt trên / Biên dạng ngoài, hoặc Phay hốc / Adaptive / Biên dạng tới đúng cao độ mặt đó.']),
      li(['<b>My projects</b> library with thumbnails.', '<b>Back up all</b> to one file; <b>Restore</b> keeps the newer copy.', '<b>Customer quote</b> with quantity breaks, PDF.', '<b>CAM from a 3D face</b>: face / pocket / adaptive / contour to that height.'])) },
    { id: 'edm2', ic: 'edm', n: X('EDM: lỗ mồi, góc sắc, nhiều chi tiết, xung định hình', 'EDM: start holes, corners, arrays, sinker'), html: X(
      li(['<b>Lỗ mồi tự động</b>: đặt ở chỗ rộng nhất trong mỗi lỗ cối; <i>Vẽ lỗ mồi để khoan</i> → lớp “Lỗ mồi” dùng được trong CAM Khoan.', '<b>Góc sắc</b>: đếm góc trong bị dây bo (R = bán kính dây + khe phóng điện) và khoanh đỏ trên bản vẽ.', '<b>Nhiều chi tiết trên một tấm</b>: nhân bản hàng × cột với khe hở, báo cỡ tấm cần.', '<b>Bảng công nghệ</b> từng lượt (C, bù H, tốc độ, Ra) — xuất CSV.', '<b>Giá cắt dây / chi tiết</b>: thời gian × đơn giá + dây + gá chia đều.', '<b>Xung định hình</b>: số điện cực, độ làm nhỏ mỗi phía, lắc khi tinh, các bước điện, thời gian, mòn điện cực — ước tính để báo giá/chuẩn bị.']),
      li(['<b>Start holes</b> at the roomiest point, exported for drilling.', '<b>Sharp corners</b> check.', '<b>Parts array</b> on one plate.', '<b>Technology table</b> CSV.', '<b>Cost per part</b>.', '<b>Sinker EDM</b> calculator.'])) }
  ];
  const tp0 = Guide.topics.bind(Guide); Guide.topics = function () { const T = tp0(); extra().forEach(t => { if (!T.some(x => x.id === t.id)) T.push({ cat: '3D', img: '', ...t }); }); return T; };
  const ch0 = Guide.CH.bind(Guide); Guide.CH = function () { const C = ch0(); const i = C.findIndex(c => (c.ids || []).includes('m3d')); C.splice(i < 0 ? 3 : i + 1, 0, { n: X('3D kiểu Fusion / SolidWorks', 'Fusion / SolidWorks-style 3D'), ic: 'history', d: X('Bài tập 3D, timeline, hộp thoại, bản vẽ, lắp ráp, STEP', '3D lesson, timeline, dialogs, drawings, assembly, STEP'), ids: ['les3d', 'fx3d', 'm3dpro', 'dwg3d', 'asm3d'] }, { n: X('Dự án, báo giá & EDM mới', 'Projects, quotes & new EDM'), ic: 'open', d: X('Nhiều dự án, sao lưu, báo giá, CAM từ mặt 3D, EDM', 'Library, backup, quotes, CAM from 3D, EDM'), ids: ['proj', 'edm2'] }); return C; };
}
