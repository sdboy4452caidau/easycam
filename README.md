# EasyCAM — by Đức Nguyễn — v3.15.0 (2026-11-28)

CAD 2D · 3D · CAM · Mài · Xếp tấm · Tính toán · NC — chạy trong trình duyệt (điện thoại, máy tính bảng, máy tính).

## Chạy
- Mở `index.html`, hoặc đưa cả thư mục lên GitHub Pages / máy chủ web (vd. `python3 -m http.server`).
- Cần mạng cho: 3D (three.js), đọc PDF (pdf.js), tạo PDF, font.

## Tệp
- `index.html` giao diện · `core.js` dữ liệu/hoàn tác · `cad.js` vẽ 2D · `m3d.js` `csg.js` 3D
- `cam.js` đường chạy dao & post · `camview.js` mô phỏng · `camsel.js` chọn hình → nguyên công
- `grind.js` `iso.js` mài + hình 3D · `fixture.js` êtô/kẹp/bàn hút · `nest.js` xếp tấm + tabs
- `imp.js` nhập PDF/STL/STEP · `step.js` · `extra.js` va chạm, phiên bản, báo giá, 3+2, bảng gá dao, post từng máy, chế độ cắt xưởng
- `pro.js` dung sai, OP2, học từ file NC, mô phỏng G-code · `learn.js` `lessons.js` bài học xưởng
- `calc.js` `materials.js` `lib.js` `guide.js` `auto.js` `prefs.js` `i18n.js` `cloud.js` `ui.js`

Luôn chạy khô (dry-run) trước khi cắt thật.
