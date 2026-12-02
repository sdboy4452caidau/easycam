// EasyCAM — materials library, recommendation, part mass/cost, cutting-data model (shared by Auto & Calculate)
'use strict';
// Values are typical handbook figures for reference (annealed / standard temper unless noted). Price = rough bar-stock USD/kg.
// mach = ease-of-machining score on EasyCAM's own scale (free-cutting brass C360 = 100).
const MATS = [
  { id: 'al6061', g: 'Nhôm', n: 'Nhôm 6061-T6', rho: 2.70, hb: 95, uts: 310, ys: 276, k: 167, tmax: 150, corr: 4, weld: 4, cost: 4.5, mach: 80, vc: 450, vcH: 90, fz10: .08, kc: 700, col: '#c9d4de', use: 'Vật liệu đa dụng nhất: nhẹ, rẻ, gia công nhanh, anod được. Dùng cho đồ gá, khung, vỏ máy, chi tiết mẫu.', warn: 'Không dùng nơi chịu mỏi cao hoặc nhiệt trên 150°C.' },
  { id: 'al7075', g: 'Nhôm', n: 'Nhôm 7075-T6', rho: 2.81, hb: 150, uts: 572, ys: 503, k: 130, tmax: 120, corr: 2, weld: 1, cost: 8, mach: 70, vc: 400, vcH: 80, fz10: .075, kc: 800, col: '#b8c7d6', use: 'Bền gần bằng thép mà nhẹ gấp 3: chi tiết hàng không, khuôn nhựa mẫu, tay đòn chịu lực.', warn: 'Không hàn được, dễ ăn mòn nếu không anod.' },
  { id: 'al2024', g: 'Nhôm', n: 'Nhôm 2024-T351', rho: 2.78, hb: 120, uts: 470, ys: 325, k: 121, tmax: 120, corr: 2, weld: 1, cost: 7, mach: 70, vc: 400, vcH: 80, fz10: .075, kc: 780, col: '#bccad6', use: 'Chịu mỏi tốt: chi tiết máy bay, bánh răng nhẹ, đai ốc nhôm.', warn: 'Chống gỉ kém, cần sơn/anod.' },
  { id: 'al5052', g: 'Nhôm', n: 'Nhôm 5052-H32 (tấm)', rho: 2.68, hb: 60, uts: 228, ys: 193, k: 138, tmax: 150, corr: 5, weld: 4, cost: 4, mach: 45, vc: 350, vcH: 70, fz10: .07, kc: 650, col: '#d3dce4', use: 'Tấm uốn, hộp điện, vỏ tàu: dẻo, chống nước biển tốt.', warn: 'Dẻo, phoi dính — dùng dao 2 lưỡi bén, tưới nguội.' },
  { id: 's1018', g: 'Thép', n: 'Thép C1018 (CT3/S20C)', rho: 7.87, hb: 126, uts: 440, ys: 370, k: 51, tmax: 400, corr: 1, weld: 5, cost: 1.6, mach: 60, vc: 220, vcH: 35, fz10: .055, kc: 1800, col: '#8e989f', use: 'Thép thường rẻ, dễ hàn: bạc, chốt, tấm đế, chi tiết thấm cacbon.', warn: 'Gỉ — cần sơn, mạ hoặc nhuộm đen.' },
  { id: 's1045', g: 'Thép', n: 'Thép C45 / 1045', rho: 7.85, hb: 170, uts: 565, ys: 310, k: 50, tmax: 400, corr: 1, weld: 3, cost: 1.8, mach: 50, vc: 190, vcH: 30, fz10: .05, kc: 2000, col: '#878f96', use: 'Trục, bánh răng, chi tiết tôi cao tần: bền hơn 1018, giá vẫn rẻ.', warn: 'Hàn cần nung nóng trước.' },
  { id: 's4140', g: 'Thép', n: 'Thép 4140 / SCM440', rho: 7.85, hb: 197, uts: 655, ys: 415, k: 43, tmax: 450, corr: 1, weld: 2, cost: 2.6, mach: 50, vc: 170, vcH: 25, fz10: .05, kc: 2100, col: '#7f878e', use: 'Thép hợp kim tôi ram: trục tải nặng, bulông cường độ cao, khuôn dập nhẹ.', warn: 'Loại tôi sẵn 28–32 HRC: giảm tốc độ cắt ~30%.' },
  { id: 's12l14', g: 'Thép', n: 'Thép dễ cắt 12L14', rho: 7.87, hb: 163, uts: 540, ys: 415, k: 51, tmax: 300, corr: 1, weld: 1, cost: 2, mach: 85, vc: 280, vcH: 45, fz10: .065, kc: 1500, col: '#959ea5', use: 'Chi tiết tiện số lượng lớn (bulông, ống nối): phoi gãy ngắn, bóng đẹp.', warn: 'Chứa chì: không hàn, không dùng cho thực phẩm.' },
  { id: 'a36', g: 'Thép', n: 'Thép kết cấu A36 / SS400', rho: 7.85, hb: 140, uts: 470, ys: 250, k: 51, tmax: 400, corr: 1, weld: 5, cost: 1.2, mach: 55, vc: 200, vcH: 30, fz10: .055, kc: 1850, col: '#868e95', use: 'Tấm, thép hình cho khung hàn, bàn máy, tấm đế lớn.', warn: 'Bề mặt cán có vảy — phay mặt trước.' },
  { id: 'd2', g: 'Thép dụng cụ', n: 'Thép dụng cụ D2 / SKD11', rho: 7.70, hb: 235, uts: 760, ys: 400, k: 20, tmax: 425, corr: 2, weld: 1, cost: 6, mach: 25, vc: 110, vcH: 15, fz10: .04, kc: 2500, col: '#6f777e', use: 'Khuôn dập, dao cắt, chày cối: tôi đạt 58–62 HRC, rất chống mòn.', warn: 'Khó gia công; gia công thô trước khi tôi.' },
  { id: 'a2', g: 'Thép dụng cụ', n: 'Thép dụng cụ A2', rho: 7.86, hb: 220, uts: 720, ys: 380, k: 24, tmax: 425, corr: 2, weld: 1, cost: 5.5, mach: 35, vc: 130, vcH: 18, fz10: .045, kc: 2300, col: '#737b82', use: 'Khuôn, đồ gá cứng: tôi ít biến dạng hơn O1.', warn: 'Gia công ở trạng thái ủ.' },
  { id: 'ss303', g: 'Inox', n: 'Inox 303', rho: 8.00, hb: 160, uts: 620, ys: 240, k: 16, tmax: 800, corr: 4, weld: 2, cost: 5, mach: 55, vc: 170, vcH: 25, fz10: .045, kc: 2200, col: '#aeb6bd', use: 'Inox dễ cắt: chi tiết tiện, trục nhỏ, ốc vít inox.', warn: 'Chống gỉ kém hơn 304, hàn kém.' },
  { id: 'ss304', g: 'Inox', n: 'Inox 304 / SUS304', rho: 8.00, hb: 160, uts: 515, ys: 205, k: 16, tmax: 870, corr: 4, weld: 5, cost: 4.5, mach: 35, vc: 140, vcH: 20, fz10: .04, kc: 2400, col: '#b4bcc3', use: 'Thiết bị thực phẩm, y tế, ngoài trời: chống gỉ, dễ hàn.', warn: 'Hóa bền khi cắt: không cho dao trượt, giữ ăn dao đều.' },
  { id: 'ss316', g: 'Inox', n: 'Inox 316L', rho: 8.00, hb: 150, uts: 485, ys: 170, k: 16, tmax: 870, corr: 5, weld: 5, cost: 6.5, mach: 30, vc: 120, vcH: 18, fz10: .04, kc: 2450, col: '#b9c1c8', use: 'Môi trường biển, hóa chất, y tế cấy ghép.', warn: 'Dẻo, nóng dao — tưới nguội áp lực.' },
  { id: 'ss174', g: 'Inox', n: 'Inox 17-4PH (H1150)', rho: 7.80, hb: 300, uts: 930, ys: 725, k: 18, tmax: 600, corr: 4, weld: 3, cost: 9, mach: 30, vc: 110, vcH: 15, fz10: .04, kc: 2600, col: '#a7afb6', use: 'Trục bơm, van, chi tiết cần vừa bền vừa không gỉ.', warn: 'Mài mòn dao nhanh hơn 304.' },
  { id: 'ti64', g: 'Hợp kim đặc biệt', n: 'Titan Ti-6Al-4V (Gr5)', rho: 4.43, hb: 334, uts: 950, ys: 880, k: 7, tmax: 400, corr: 5, weld: 3, cost: 35, mach: 15, vc: 55, vcH: 10, fz10: .035, kc: 1600, col: '#9da3ad', use: 'Tỉ lệ bền/khối lượng cao nhất, tương thích sinh học: hàng không, y tế, đua xe.', warn: 'Tốc độ thấp, ăn dao lớn, tưới nguội nhiều; phoi dễ cháy.' },
  { id: 'in718', g: 'Hợp kim đặc biệt', n: 'Inconel 718', rho: 8.19, hb: 330, uts: 1240, ys: 1030, k: 11, tmax: 700, corr: 5, weld: 3, cost: 45, mach: 8, vc: 30, vcH: 5, fz10: .03, kc: 2900, col: '#8f969e', use: 'Chịu nhiệt 700°C: tuabin, ống xả, lò nhiệt.', warn: 'Rất khó cắt: dao gốm/carbide phủ, tốc độ rất thấp.' },
  { id: 'ci30', g: 'Gang', n: 'Gang xám FC250', rho: 7.20, hb: 200, uts: 250, ys: 0, k: 50, tmax: 400, corr: 2, weld: 1, cost: 1.5, mach: 60, vc: 180, vcH: 25, fz10: .07, kc: 1100, col: '#6c737a', use: 'Thân máy, bàn máy: giảm chấn tốt, ổn định kích thước.', warn: 'Bụi than chì — phay khô, hút bụi.' },
  { id: 'c360', g: 'Đồng', n: 'Đồng thau C360', rho: 8.50, hb: 80, uts: 385, ys: 140, k: 115, tmax: 200, corr: 4, weld: 2, cost: 8, mach: 100, vc: 300, vcH: 70, fz10: .07, kc: 780, col: '#d8b45a', use: 'Dễ cắt nhất: van, khớp nối, chi tiết trang trí, điện.', warn: 'Chứa chì nhỏ — kiểm tra quy định thực phẩm/nước uống.' },
  { id: 'c110', g: 'Đồng', n: 'Đồng đỏ C110', rho: 8.94, hb: 45, uts: 220, ys: 70, k: 390, tmax: 200, corr: 4, weld: 3, cost: 11, mach: 20, vc: 250, vcH: 50, fz10: .06, kc: 900, col: '#d07a4b', use: 'Dẫn điện/dẫn nhiệt tốt nhất: thanh cái, điện cực EDM, tản nhiệt.', warn: 'Dẻo, phoi dính: dao rất bén, góc trước lớn.' },
  { id: 'pom', g: 'Nhựa', n: 'POM (Delrin)', rho: 1.41, hb: 0, uts: 70, ys: 65, k: .31, tmax: 90, corr: 5, weld: 0, cost: 6, mach: 90, vc: 500, vcH: 200, fz10: .12, kc: 200, col: '#efefe8', use: 'Bánh răng, bạc trượt, con lăn: ma sát thấp, ổn định kích thước.', warn: 'Giãn nở nhiệt lớn — đo ở nhiệt độ phòng.' },
  { id: 'pa66', g: 'Nhựa', n: 'Nylon PA66', rho: 1.14, hb: 0, uts: 80, ys: 70, k: .25, tmax: 100, corr: 4, weld: 0, cost: 5, mach: 60, vc: 450, vcH: 180, fz10: .12, kc: 180, col: '#f1ecd9', use: 'Bạc lót, tấm chịu mòn, chi tiết giảm ồn.', warn: 'Hút ẩm thay đổi kích thước.' },
  { id: 'peek', g: 'Nhựa', n: 'PEEK', rho: 1.32, hb: 0, uts: 100, ys: 95, k: .25, tmax: 250, corr: 5, weld: 0, cost: 90, mach: 55, vc: 300, vcH: 120, fz10: .1, kc: 250, col: '#d9c39a', use: 'Nhựa kỹ thuật chịu nhiệt 250°C, hóa chất: y tế, bán dẫn, hàng không.', warn: 'Rất đắt — tối ưu phôi, giảm phế.' },
  { id: 'uhmw', g: 'Nhựa', n: 'UHMW-PE', rho: 0.93, hb: 0, uts: 40, ys: 22, k: .4, tmax: 80, corr: 5, weld: 0, cost: 5, mach: 50, vc: 500, vcH: 200, fz10: .15, kc: 120, col: '#f4f6f8', use: 'Tấm dẫn hướng băng tải, tấm chống mòn, thực phẩm.', warn: 'Mềm, khó giữ dung sai chặt.' },
  { id: 'pmma', g: 'Nhựa', n: 'Mica / Acrylic', rho: 1.18, hb: 0, uts: 70, ys: 0, k: .19, tmax: 80, corr: 5, weld: 0, cost: 4, mach: 60, vc: 400, vcH: 150, fz10: .1, kc: 220, col: '#cfe9f3', use: 'Tấm che trong suốt, hộp trưng bày, biển hiệu.', warn: 'Dễ chảy/nứt: dao 1 lưỡi bén, thổi khí.' }
];
const MATX = { get(id) { return MATS.find(m => m.id === id) || MATS[0]; }, cur() { return MATX.get(P.material || 'al6061'); } };

// ---------- part volume / mass ----------
function partVolume() {
  if (M3.ok && M3.solids?.length) { let v = 0; const t = M3.allTris(); for (let i = 0; i < t.length; i += 9) v += (t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])) / 6; return { v: Math.abs(v), src: '3D' }; }
  const { loops } = chainsFrom(P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis)); const s = CAMX.setup();
  let a = 0; loops.forEach(l => a += (l.depth % 2 ? -1 : 1) * l.area);
  return { v: Math.max(0, a) * (s.partT || 10), src: '2D × dày' };
}
function stockVolume(setup) { if (setup.kind === 'turn') return Math.PI * (setup.stock.d / 2) ** 2 * (+setup.stock.l + (+setup.stock.face || 0)); const S = CAMX.stock(setup); return (S.x1 - S.x0) * (S.y1 - S.y0) * (S.z1 - S.z0); }

// ---------- cutting data model ----------
const COATF = { TiAlN: 1.15, AlTiN: 1.2, TiN: 1.05, DLC: 1.2, CVD: 1.2, PVD: 1.1, Insert: 1.1, none: 1, Ruby: 1 };
function cutData(t, mat, strat = 'rough', M = null) {
  mat = mat || MATX.cur(); const D = Math.max(+t.d || 1, .1), z = Math.max(+t.z || 1, 1), hss = /HSS/i.test(t.mat || '');
  let vc = (hss ? mat.vcH : mat.vc) * (COATF[t.coat] || 1); if (mat.g === 'Nhôm' && /TiAlN|AlTiN/.test(t.coat || '')) vc /= 1.15; // Al prefers uncoated/DLC
  let fz = mat.fz10 * Math.pow(D / 10, 0.7), ae = D * .4, ap = D * .5, note = '';
  const soft = mat.mach >= 60;
  switch (strat) {
    case 'adaptive': ae = D * (soft ? .15 : .1); ap = Math.min(2 * D, (+t.fl || 2 * D) * .9); { const thin = D / (2 * Math.sqrt(D * ae - ae * ae)); fz *= Math.min(thin, 2); } vc *= 1.15; note = 'Ăn ngang nhỏ, ăn sâu bằng chiều dài lưỡi; bù mỏng phoi (chip thinning).'; break;
    case 'slot': ae = D; ap = D * (soft ? .8 : .3); fz *= .75; vc *= .85; note = 'Rãnh ăn đầy dao: giảm sâu và tiến dao.'; break;
    case 'finish': ae = Math.min(.5, D * .05); ap = Math.min((+t.fl || D) * .9, 3 * D); vc *= 1.1; fz *= .8; note = 'Tinh vách: ăn ngang mỏng, giữ phoi tối thiểu để không miết.'; break;
    case 'face': ae = D * .7; ap = soft ? 2 : 1; fz *= 1.1; note = 'Phay mặt: phủ 70% đường kính, tránh để tâm dao trùng mép phôi.'; break;
    case 'drill': vc *= .65; fz = mat.fz10 * .9 * Math.pow(D / 10, .6) * 1.5; ae = D; ap = D * 3; note = 'Khoan: f = mm/vòng; mổ khi sâu > 3D.'; break;
    case 'tap': vc = Math.min(vc * .15, hss ? 12 : 25); note = 'Taro: tiến dao = bước ren × vòng quay.'; break;
    case 'ball': ae = D * .08; ap = D * .1; vc *= 1.1; note = 'Dao cầu tinh 3D: bước ngang theo chiều cao nhấp nhô.'; break;
    case 'turn': vc = mat.vc * .9; fz = soft ? .25 : .2; ap = soft ? 2.5 : 1.5; note = 'Tiện thô: f = mm/vòng, ap theo bán kính.'; break;
    case 'turnFinish': vc = mat.vc * 1.1; fz = .08; ap = .3; note = 'Tiện tinh: f nhỏ cho Ra thấp.'; break;
    default: note = 'Phay thô thường: 40% D ngang, 0.5 D sâu.';
  }
  let rpm = vc * 1000 / (Math.PI * D); if (M?.rpm) rpm = Math.min(rpm, M.rpm);
  const vcEff = Math.PI * D * rpm / 1000;
  const turnish = strat === 'turn' || strat === 'turnFinish', drillish = strat === 'drill' || strat === 'tap';
  let feed = drillish ? (strat === 'tap' ? rpm * (+t.pitch || 1) : rpm * fz) : turnish ? rpm * fz : rpm * z * fz;
  if (M?.feed) feed = Math.min(feed, M.feed);
  const mrr = drillish ? Math.PI * D * D / 4 * feed / 1000 : ae * ap * feed / 1000; // cm³/min
  const kW = mrr * mat.kc / 60000;
  return { vc: vcEff, rpm: Math.round(rpm), fz, feed: Math.round(feed), plunge: Math.round(feed * (strat === 'drill' ? 1 : .35)), ae, ap, mrr, kW, note };
}

// ---------- materials page ----------
const MatPage = {
  w: { str: 3, light: 2, corr: 2, mach: 3, cost: 3, weld: 1, heat: 1 }, q: '', sel: null, grp: 'Tất cả',
  crit: { str: 'Độ bền', light: 'Nhẹ', corr: 'Chống gỉ', mach: 'Dễ gia công', cost: 'Giá rẻ', weld: 'Hàn được', heat: 'Chịu nhiệt' },
  scores(m) {
    const nrm = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
    return { str: nrm(m.uts, 40, 1240), light: nrm(1 / m.rho, 1 / 9, 1 / .93) ** .5, corr: m.corr / 5, mach: m.mach / 100, cost: nrm(Math.log(1 / m.cost), Math.log(1 / 90), Math.log(1 / 1.2)), weld: m.weld / 5, heat: nrm(m.tmax, 80, 870) };
  },
  rank() {
    const W = this.w, tot = Object.values(W).reduce((a, b) => a + b, 0) || 1;
    return MATS.map(m => { const s = this.scores(m); const pct = Object.keys(W).reduce((a, k) => a + W[k] * s[k], 0) / tot * 100; const why = Object.keys(W).filter(k => W[k] > 0).sort((a, b) => W[b] * s[b] - W[a] * s[a]); return { m, pct, s, best: why.slice(0, 2), worst: Object.keys(W).filter(k => W[k] >= 2 && s[k] < .3) }; }).sort((a, b) => b.pct - a.pct);
  },
  render(el) {
    const cur = MATX.cur(), r = this.rank(), top = r[0], setup = CAMX.setup(), pv = partVolume(), sv = stockVolume(setup), m = MATX.get(this.sel || cur.id);
    const mass = pv.v * m.rho / 1e6, smass = sv * m.rho / 1e6, use = sv ? pv.v / sv * 100 : 0;
    const groups = ['Tất cả', ...new Set(MATS.map(x => x.g))];
    const bar = (v, c = 'var(--acc)') => `<span class="mbar"><i style="width:${clamp(v * 100, 2, 100)}%;background:${c}"></i></span>`;
    el.innerHTML = `<div class="pg">
    <header class="pghead"><div><h2>Vật liệu</h2><p class="mut">Đang dùng: <b style="color:var(--ink)">${esc(cur.n)}</b> · tốc độ cắt và Auto lấy theo vật liệu này</p></div></header>
    <section class="pcard"><h3>${icon('auto')}Gợi ý vật liệu theo yêu cầu chi tiết</h3><p class="hint">Kéo thanh trượt theo mức quan trọng (0 = không cần). App chấm điểm từng vật liệu và giải thích lý do.</p>
      <div class="sliders">${Object.entries(this.crit).map(([k, n]) => `<label class="sl"><span>${n}</span><input type="range" min="0" max="5" value="${this.w[k]}" data-w="${k}"><b>${this.w[k]}</b></label>`).join('')}</div>
      <div class="reco">${r.slice(0, 4).map((x, i) => `<button class="recocard ${i === 0 ? 'best' : ''}" data-m="${x.m.id}"><span class="sw2" style="background:${x.m.col}"></span><div><b>${esc(x.m.n)}</b><small>${i === 0 ? 'Phù hợp nhất · ' : ''}mạnh: ${x.best.map(k => this.crit[k].toLowerCase()).join(', ')}${x.worst.length ? ` · yếu: ${x.worst.map(k => this.crit[k].toLowerCase()).join(', ')}` : ''}</small></div><em>${fmt(x.pct, 0)}%</em></button>`).join('')}</div>
      <div class="row gap wrap" style="margin-top:10px"><button class="btn" data-a="auto">${icon('check')}Dùng ${esc(top.m.n)}</button></div>
    </section>
    <div class="pgrid">
      <section class="pcard"><h3><span class="sw2" style="background:${m.col}"></span>${esc(m.n)}</h3>
        <p style="margin:0 0 10px">${esc(m.use)}</p><div class="note warn">${icon('warn')}<span>${esc(m.warn)}</span></div>
        <dl class="kv" style="margin-top:12px"><dt>Khối lượng riêng</dt><dd>${m.rho} g/cm³</dd><dt>Độ cứng</dt><dd>${m.hb ? m.hb + ' HB' : 'nhựa'}</dd><dt>Bền kéo / chảy</dt><dd>${m.uts} / ${m.ys || '—'} MPa</dd><dt>Dẫn nhiệt</dt><dd>${m.k} W/m·K</dd><dt>Nhiệt làm việc tối đa</dt><dd>${m.tmax} °C</dd><dt>Vc dao carbide / HSS</dt><dd>${m.vc} / ${m.vcH} m/ph</dd><dt>Lực cắt riêng kc</dt><dd>${m.kc} N/mm²</dd><dt>Giá tham khảo</dt><dd>~${m.cost} USD/kg</dd></dl>
        <div class="bars">${Object.entries(this.scores(m)).map(([k, v]) => `<div><span>${this.crit[k]}</span>${bar(v)}</div>`).join('')}</div>
        <button class="btn ${m.id === cur.id ? 'ghost' : ''} wide" style="margin-top:12px" data-a="use" data-id="${m.id}">${m.id === cur.id ? icon('check') + 'Đang dùng' : 'Dùng vật liệu này'}</button>
      </section>
      <section class="pcard"><h3>${icon('stock')}Chi tiết & phôi · ${esc(m.n)}</h3>
        <div class="stat"><div><b>${fmt(mass * 1000, 0)} g</b><small>Chi tiết (${pv.src})</small></div><div><b>${fmt(smass, 2)} kg</b><small>Phôi ${esc(setup.name.split('·')[0].trim())}</small></div><div><b>${fmt(use, 1)}%</b><small>Vật liệu nằm lại trong chi tiết</small></div><div><b>${fmt(100 - use, 1)}%</b><small>Thành phoi (bỏ đi)</small></div></div>
        <div class="usebar"><i style="width:${clamp(use, 0, 100)}%"></i></div>
        <dl class="kv" style="margin-top:10px"><dt>Thể tích chi tiết</dt><dd>${fmt(pv.v / 1000, 2)} cm³</dd><dt>Thể tích phôi</dt><dd>${fmt(sv / 1000, 2)} cm³</dd><dt>Tiền phôi ước tính</dt><dd>~${fmt(smass * m.cost, 2)} USD</dd></dl>
        <p class="hint">${use < 30 ? 'Hơn 70% phôi thành phoi — cân nhắc phôi sát hơn, đúc/hàn sơ bộ hoặc xếp nhiều chi tiết trên một tấm (tab Xếp tấm).' : 'Tỉ lệ dùng vật liệu ổn.'}</p>
      </section>
    </div>
    <section class="pcard"><h3>${icon('mat')}Thư viện ${MATS.length} vật liệu</h3>
      <div class="chips scroll">${groups.map(g => `<button class="chip ${this.grp === g ? 'on' : ''}" data-g="${g}">${g}</button>`).join('')}</div>
      <div class="scroll"><table class="tbl"><thead><tr><th>Vật liệu</th><th>ρ</th><th>Bền kéo</th><th>Dễ cắt</th><th>Vc</th><th>Giá/kg</th><th>Hợp</th></tr></thead><tbody>
      ${r.filter(x => this.grp === 'Tất cả' || x.m.g === this.grp).map(x => `<tr class="${x.m.id === m.id ? 'on' : ''}" data-m="${x.m.id}"><td><span class="sw2" style="background:${x.m.col}"></span>${esc(x.m.n)}${x.m.id === cur.id ? ' ✓' : ''}</td><td>${x.m.rho}</td><td>${x.m.uts}</td><td>${x.m.mach}</td><td>${x.m.vc}</td><td>${x.m.cost}</td><td>${fmt(x.pct, 0)}%</td></tr>`).join('')}
      </tbody></table></div><p class="hint">Số liệu tham khảo từ sổ tay (trạng thái ủ/tiêu chuẩn). “Dễ cắt” theo thang của EasyCAM, đồng thau C360 = 100. Giá biến động theo thị trường.</p></section>
    </div>`;
    el.querySelectorAll('[data-w]').forEach(i => i.oninput = () => { this.w[i.dataset.w] = +i.value; i.nextElementSibling.textContent = i.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(el), 120); });
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { this.sel = b.dataset.m; this.render(el); });
    el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { this.grp = b.dataset.g; this.render(el); });
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const id = b.dataset.a === 'auto' ? top.m.id : b.dataset.id; editSec('Chọn vật liệu', ['material'], () => P.material = id); this.sel = id; toast('Vật liệu: ' + MATX.get(id).n, 'ok'); this.render(el); });
  }
};
PAGES.mat = { hint: 'Chọn vật liệu theo yêu cầu, xem khối lượng, % vật liệu dùng và tiền phôi', render: el => MatPage.render(el), onChange: () => MatPage.render($('#page')) };
