// EasyCAM — Grinding v2: operation list (add / delete / reorder) with input fields → generated Macro B,
// plunge grinding with Z0 / Z1 and overlap, automatic dressing cycles (go to dresser, dress, return), dresser animation
'use strict';
const GOPS = {
  cyl: { traverse: 'Chạy dọc (traverse)', plunge: 'Mài cắm (plunge)', sparkout: 'Spark-out', dress: 'Sửa đá' },
  internal: { traverse: 'Chạy dọc (traverse)', plunge: 'Mài cắm (plunge)', sparkout: 'Spark-out', dress: 'Sửa đá' },
  surface: { grind: 'Mài phẳng (chạy bàn)', sparkout: 'Spark-out', dress: 'Sửa đá' },
  vertical: { vgrind: 'Mài đứng (bàn quay)', sparkout: 'Spark-out', dress: 'Sửa đá' }
};
Object.assign(Grind, {
  opDefaults(kind) {
    const c = this.cfg(), t = this.type, Wd = +c.Wd || 20, L = +c.L || 50;
    const z0 = t === 'cyl' || t === 'internal' ? +(Wd / 2).toFixed(3) : 0, z1 = t === 'cyl' || t === 'internal' ? +Math.max(Wd / 2, L - Wd / 2).toFixed(3) : 0;
    if (t === 'cyl') return { traverse: { Ds: +(c.D0 + 0.06).toFixed(3), Dt: c.D0, inf: 0.01, xf: 200, tf: 1200, z0, z1 }, plunge: { Ds: +(c.D0 + 0.06).toFixed(3), Dt: c.D0, pf: 0.6, dwell: 1, ov: 0.5, z0, z1 }, sparkout: { n: 2, tf: 900, z0, z1 }, dress: {} }[kind];
    if (t === 'internal') return { traverse: { Ds: c.D0, Dt: +(c.D0 + 0.06).toFixed(3), inf: 0.006, xf: 120, tf: 900, z0, z1 }, plunge: { Ds: c.D0, Dt: +(c.D0 + 0.06).toFixed(3), pf: 0.4, dwell: 1, ov: 0.5, z0, z1 }, sparkout: { n: 2, tf: 700, z0, z1 }, dress: {} }[kind];
    if (t === 'surface') return { grind: { tot: 0.06, inf: 0.01, ys: Math.max(1, +(Wd * 0.5).toFixed(2)), tf: 18000 }, sparkout: { n: 2, tf: 18000 }, dress: {} }[kind];
    return { vgrind: { tot: 0.05, inf: 0.005, xf: 600 }, sparkout: { n: 2, xf: 600 }, dress: {} }[kind];
  },
  cfg2() {
    const c = this.cfg();
    if (!c.ops) { const first = { cyl: 'traverse', internal: 'traverse', surface: 'grind', vertical: 'vgrind' }[this.type]; c.ops = [{ id: uid('g'), kind: first, on: true, ...this.opDefaults(first) }, { id: uid('g'), kind: 'sparkout', on: true, ...this.opDefaults('sparkout') }]; }
    c.auto ||= { on: true, mode: 'passes', n: 6, stock: 0.05 };
    c.dz ??= { cyl: (+c.L || 80) + 60, internal: -40, surface: (+c.L || 100) + 40, vertical: (+c.R || 150) + 40 }[this.type];
    c.dx ??= { cyl: (+c.D0 || 50) + 20, internal: Math.max(2, (+c.D0 || 30) - 10), surface: 5, vertical: 5 }[this.type];
    c.Dmin ??= +(c.D * 0.75).toFixed(1); c.dress.side ||= 'L';
    if (c.manual == null) c.manual = false; c.sel ||= c.ops[0]?.id;
    return c;
  },
  // ---------- macro generator ----------
  gen() {
    const c = this.cfg2(), t = this.type, A = c.auto, M = GMACHINES[c.mach] || {}, out = [], lbl = { n: 900 };
    const o = s => out.push(s), r = v => (Math.round(v * 10000) / 10000).toString();
    const rpm = Math.round((+c.vs || 30) * 60000 / (Math.PI * (+c.D || 200)));
    o(`(EASYCAM - ${ascii(GTYPES[t].n).toUpperCase()} - BY DUC NGUYEN)`); o(`(MAY: ${ascii(M.n || 'CHUNG').toUpperCase()} - DA D${r(c.D)} x ${r(c.Wd)})`);
    o(`#130 = ${r(c.dz)}   (Z MAY SUA DA)`); o(`#131 = ${r(c.dx)}   (X MAY SUA DA)`);
    o(`#135 = ${A.on && A.mode === 'passes' ? A.n : 99999}   (SUA DA SAU N LUOT)`); o(`#138 = ${A.on && A.mode === 'stock' ? r(A.stock) : 99999}   (SUA DA SAU LUONG BOC)`);
    o('#136 = 0   (DEM LUOT)'); o('#137 = 0   (DEM LUONG BOC)');
    o(`M3 S${Math.min(rpm, M.rpmMax || 99999)}`); o('M8');
    const ret = (t === 'internal' ? 'X[#110 - 2]' : t === 'cyl' ? 'X[#110 + 2]' : 'Z5');
    const dressBlock = (backZ, backXY) => { // go to the dresser, dress, come back
      if (t === 'cyl' || t === 'internal') { o(`  G0 ${ret}`); o('  G0 Z#130'); o('  G0 X#131'); o('  M98 P9100 (SUA DA)'); o(`  G0 ${ret}`); o(`  G0 Z${backZ}`); }
      else if (t === 'surface') { o('  G0 Z5'); o('  G0 X#130 Y0'); o('  M98 P9100 (SUA DA)'); o(`  G0 ${backXY}`); o(`  G0 Z${backZ}`); }
      else { o('  G0 Z5'); o('  G0 X#130'); o('  M98 P9100 (SUA DA)'); o(`  G0 ${backXY}`); o(`  G0 Z${backZ}`); }
    };
    const check = (stock, backZ, backXY) => { const L = ++lbl.n; o('  #136 = #136 + 1'); o(`  #137 = #137 + ${stock}`); o('  #139 = [#136 GE #135] OR [#137 GE #138]'); o(`  IF [#139 EQ 0] GOTO ${L}`); dressBlock(backZ, backXY); o('  #136 = 0'); o('  #137 = 0'); o(`N${L}`); };
    let k = 0, lastD = null;
    for (const op of c.ops) {
      if (!op.on) continue; k++; o(`(OP${k}: ${ascii(GOPS[t][op.kind]).toUpperCase()})`);
      if ((t === 'cyl' || t === 'internal') && op.kind === 'traverse') {
        const inn = t === 'internal';
        o(`#100 = ${r(op.Ds)}   (D BAT DAU)`); o(`#101 = ${r(op.Dt)}   (D CAN DAT)`); o(`#102 = ${r(op.inf)}   (AN DAO MOI HANH TRINH - THEO D)`); o(`#103 = ${r(op.z0)}   (Z0 - BEN TRAI DA)`); o(`#104 = ${r(op.z1)}   (Z1 - BEN PHAI DA)`); o(`#106 = ${r(op.tf)}   (F CHAY DOC)`);
        o('#110 = #100'); o(`G0 X[#100 ${inn ? '-' : '+'} 2] Z#103`); o(`G1 X#100 F${r(op.xf * 5)}`);
        o(`WHILE [#110 ${inn ? 'LT' : 'GT'} #101] DO1`);
        for (const [zTo, back] of [['#104', '#104'], ['#103', '#103']]) { o(`  #110 = #110 ${inn ? '+' : '-'} #102`); o(`  IF [#110 ${inn ? 'GT' : 'LT'} #101] THEN #110 = #101`); o(`  G1 X#110 F${r(op.xf)}`); o(`  G1 Z${zTo} F#106`); check('#102', back); }
        o('END1'); lastD = 'Dt';
      } else if ((t === 'cyl' || t === 'internal') && op.kind === 'plunge') {
        const inn = t === 'internal', n = this.plungeN(op);
        o(`#100 = ${r(op.Ds)}   (D BAT DAU)`); o(`#101 = ${r(op.Dt)}   (D CAN DAT)`); o(`#103 = ${r(op.z0)}   (Z0 - BEN TRAI DA)`); o(`#104 = ${r(op.z1)}   (Z1 - BEN PHAI DA)`);
        o(`#108 = ${r(c.Wd)}   (BE RONG DA)`); o(`#109 = ${r(op.ov)}   (CHONG MI)`); o(`#107 = ${r(op.pf)}   (F CAM - mm/ph THEO D)`); o(`#105 = ${r(op.dwell)}   (DUNG CUOI - GIAY)`);
        o('#111 = #108 - #109   (BUOC CAM)'); o('#112 = FUP[[#104 - #103] / #111]   (SO KHOANG)'); o('#115 = 0'); o('IF [#112 GT 0] THEN #115 = [#104 - #103] / #112'); o('#113 = 0'); o('#110 = #101');
        o('WHILE [#113 LE #112] DO1'); o('  #114 = #103 + #115 * #113');
        o(`  G0 X[#100 ${inn ? '-' : '+'} 1] Z#114`); o(`  G1 X[#100 ${inn ? '-' : '+'} 0.02] F2000`); o('  G1 X#101 F#107'); o('  G4 P#105'); o(`  G0 X[#100 ${inn ? '-' : '+'} 1]`);
        check(`${inn ? '[#101 - #100]' : '[#100 - #101]'}`, '#114'); o('  #113 = #113 + 1'); o('END1');
        o(`(${n} LAN CAM - BUOC ${r((op.z1 - op.z0) / Math.max(n - 1, 1))})`); lastD = 'Dt';
      } else if ((t === 'cyl' || t === 'internal') && op.kind === 'sparkout') {
        o(`#103 = ${r(op.z0)}`); o(`#104 = ${r(op.z1)}`); o(`#121 = 0`); o(`G1 Z#103 F${r(op.tf)}`); o(`WHILE [#121 LT ${op.n}] DO2`); o(`  G1 Z#104 F${r(op.tf)}`); o(`  G1 Z#103 F${r(op.tf)}`); o('  #121 = #121 + 1'); o('END2');
      } else if (t === 'surface' && op.kind === 'grind') {
        o(`#100 = ${r(op.tot)}   (TONG LUONG MAI)`); o(`#101 = ${r(op.inf)}   (AN XUONG MOI LUOT)`); o(`#102 = ${r(op.ys)}   (BUOC NGANG Y)`); o(`#104 = ${r(c.W)}   (RONG Y)`); o(`#105 = ${r(-c.Wd / 2 - 10)}   (X TRAI)`); o(`#106 = ${r(+c.L + c.Wd / 2 + 10)}   (X PHAI)`);
        o('#110 = 0'); o('G0 Z5'); o('G0 X#105 Y0');
        o('WHILE [#110 LT #100] DO1'); o('  #110 = #110 + #101'); o('  IF [#110 GT #100] THEN #110 = #100'); o('  G1 Z-#110 F300'); o('  #120 = 0');
        o('  WHILE [#120 LE #104] DO2'); o(`    G1 X#106 F${r(op.tf)}`); o('    #120 = #120 + #102'); o('    G1 Y#120 F3000'); o(`    G1 X#105 F${r(op.tf)}`); o('    #120 = #120 + #102'); o('    G1 Y#120 F3000'); o('  END2'); o('  G0 Y0');
        check('#101', '-#110', 'X#105 Y0'); o('END1');
      } else if (t === 'surface' && op.kind === 'sparkout') {
        o('#121 = 0'); o(`WHILE [#121 LT ${op.n}] DO2`); o(`  G1 X${r(+c.L + c.Wd / 2 + 10)} F${r(op.tf)}`); o(`  G1 X${r(-c.Wd / 2 - 10)} F${r(op.tf)}`); o('  #121 = #121 + 1'); o('END2');
      } else if (t === 'vertical' && op.kind === 'vgrind') {
        o(`#100 = ${r(op.tot)}   (TONG LUONG MAI)`); o(`#101 = ${r(op.inf)}   (AN XUONG MOI VONG)`); o(`#102 = ${r(c.R)}   (BAN KINH NGOAI)`); o(`#103 = ${r(c.Ri)}   (BAN KINH TRONG)`); o('#110 = 0'); o('G0 Z2 X#103');
        o('WHILE [#110 LT #100] DO1'); o('  #110 = #110 + #101'); o('  IF [#110 GT #100] THEN #110 = #100'); o('  G1 Z-#110 F150'); o(`  G1 X#102 F${r(op.xf)}`); o(`  G1 X#103 F${r(op.xf)}`); check('#101', '-#110', 'X#103'); o('END1');
      } else if (t === 'vertical' && op.kind === 'sparkout') {
        o('#121 = 0'); o(`WHILE [#121 LT ${op.n}] DO2`); o(`  G1 X${r(c.R)} F${r(op.xf)}`); o(`  G1 X${r(c.Ri)} F${r(op.xf)}`); o('  #121 = #121 + 1'); o('END2');
      } else if (op.kind === 'dress') {
        if (t === 'cyl' || t === 'internal') o(`#110 = ${r(c.D0)}`); else o('#110 = 0');
        dressBlock(t === 'cyl' || t === 'internal' ? '#130' : '5', t === 'surface' ? 'X0 Y0' : 'X0'); o('#136 = 0'); o('#137 = 0');
      }
    }
    o(t === 'cyl' ? 'G0 X[#110 + 10]' : t === 'internal' ? 'G0 X[#110 - 4]' : 'G0 Z20'); if (t === 'internal') o('G0 Z-30');
    o('M9'); o('M5'); o('M30');
    // dressing sub-program (not simulated line by line — the simulator plays the dresser animation)
    const d = c.dress, prof = { flat: 'PHANG', radius: 'BO R', radius2: 'BO 2 BEN', angle: 'GOC', vee: 'CHU V' }[d.profile];
    o(''); o('O9100 (SUA DA - KIM CUONG MOT DIEM)'); o(`(BIEN DANG: ${prof}${['radius', 'angle'].includes(d.profile) ? ' - ' + (d.side === 'R' ? 'PHAI' : 'TRAI') : ''})`);
    o(`#140 = ${r(d.amt)}   (LUONG SUA MOI LUOT - BAN KINH)`); o(`#141 = ${d.passes}   (SO LUOT)`); o(`#142 = ${r(d.lead)}   (BUOC KIM CUONG mm/VONG)`); o('#143 = 0');
    o('WHILE [#143 LT #141] DO3'); o('  G91 G1 X-[#140 * 2] F50'); o(`  G1 Z${r(c.Wd + 2)} F[#142 * ${Math.min(rpm, 99999)}]`); o('  G1 X[#140 * 2] F500'); o(`  G1 Z-${r(c.Wd + 2)} F2000`); o('  G90'); o('  #143 = #143 + 1'); o('END3'); o('M99');
    return out.join('\n');
  },
  plungeN(op) { const c = this.cfg(), p = Math.max(0.1, (+c.Wd || 20) - (+op.ov || 0)); return Math.ceil(Math.max(0, op.z1 - op.z0) / p - 1e-9) + 1; },
  interpret() {
    const c = this.cfg2(); if (!c.manual) c.macro = this.gen();
    try { const r = Macro.run(c.macro); this.err = null; this.sim = { ...r, i: 1, u: 0, wheelD: c.D, profile: c.dress.profile, dressing: 0, angle: 0, depthMap: new Float32Array(120 * 60) }; this.prep(); } catch (e) { this.err = e.message; this.sim = null; }
  }
});
// M98 P9100 calls the dressing sub-program
(() => { const run0 = Macro.run.bind(Macro); Macro.run = (text, cb) => run0(text.replace(/M98\s*P9100/gi, 'M71'), cb); })();
// ---------- UI: operations card, auto-dress, dresser animation ----------
Object.assign(Grind, {
  opsHTML() {
    const c = this.cfg2(), K = GOPS[this.type], sel = c.ops.find(o => o.id === c.sel) || c.ops[0];
    const sum = op => { const u = P.units === 'in' ? 25.4 : 1;
      if (op.kind === 'traverse') return `Ø${fmt(op.Ds, 3)} → Ø${fmt(op.Dt, 3)} · ăn ${op.inf} · Z ${op.z0} → ${op.z1}`;
      if (op.kind === 'plunge') { const n = this.plungeN(op); return `Ø${fmt(op.Ds, 3)} → Ø${fmt(op.Dt, 3)} · ${n} lần cắm · Z ${op.z0} → ${op.z1}`; }
      if (op.kind === 'sparkout') return `${op.n} lượt không ăn`; if (op.kind === 'grind') return `sâu ${op.tot} · ăn ${op.inf}/lượt · bước Y ${op.ys}`; if (op.kind === 'vgrind') return `sâu ${op.tot} · ăn ${op.inf}/vòng`; return 'Đi tới máy sửa đá rồi quay lại'; };
    const F = (k, l, st = 'any') => `<label>${l}<input type="number" step="${st}" data-go="${k}" value="${sel[k] ?? ''}"></label>`;
    const ed = !sel ? '' : sel.kind === 'traverse' ? F('Ds', this.type === 'internal' ? 'Ø lỗ bắt đầu' : 'Ø bắt đầu') + F('Dt', 'Ø cần đạt') + F('inf', 'Ăn mỗi hành trình (theo Ø)') + F('xf', 'F ăn X (mm/ph)') + F('tf', 'F chạy dọc (mm/ph)') + F('z0', 'Z0 — bên trái đá') + F('z1', 'Z1 — bên phải đá')
      : sel.kind === 'plunge' ? F('Ds', 'Ø bắt đầu') + F('Dt', 'Ø cần đạt') + F('pf', 'F cắm (mm/ph theo Ø)') + F('dwell', 'Dừng cuối (giây)') + F('ov', 'Chồng mí (overlap)') + F('z0', 'Z0 — bên trái đá') + F('z1', 'Z1 — bên phải đá')
      : sel.kind === 'sparkout' ? F('n', 'Số lượt', 1) + (sel.tf != null ? F('tf', 'F (mm/ph)') : F('xf', 'F (mm/ph)')) + (sel.z0 != null ? F('z0', 'Z0') + F('z1', 'Z1') : '')
      : sel.kind === 'grind' ? F('tot', 'Tổng lượng mài') + F('inf', 'Ăn xuống mỗi lượt') + F('ys', 'Bước ngang Y') + F('tf', 'F bàn (mm/ph)')
      : sel.kind === 'vgrind' ? F('tot', 'Tổng lượng mài') + F('inf', 'Ăn mỗi vòng') + F('xf', 'F hướng kính') : '<p class="hint">Sửa đá ngay tại bước này (dùng thông số ở thẻ Sửa đá).</p>';
    const pl = sel?.kind === 'plunge' ? (() => { const n = this.plungeN(sel), st = (sel.z1 - sel.z0) / Math.max(n - 1, 1); return `<div class="note" style="margin-top:6px">${icon('info')}<span>${n} lần cắm · bước thật ${fmt(st, 3)} (≤ bề rộng đá ${this.cfg().Wd} − chồng mí ${sel.ov}). Z0 + đá trái, Z1 + đá phải; chiều dài phủ = Z1 − Z0 + bề rộng đá = ${fmt(sel.z1 - sel.z0 + (+this.cfg().Wd), 3)}.</span></div>`; })() : '';
    return `<section class="pcard"><h3>${icon('op_pocket')}Nguyên công mài (${c.ops.length})</h3>
      <div class="list">${c.ops.map((o, i) => `<div class="li ${o.id === sel?.id ? 'on' : ''}" data-gsel="${o.id}" style="${o.on ? '' : 'opacity:.5'}"><select class="opnum" data-gnum="${o.id}">${c.ops.map((_, q) => `<option value="${q}" ${q === i ? 'selected' : ''}>${q + 1}</option>`).join('')}</select><span class="nm">${esc(K[o.kind])}<small>${esc(sum(o))}</small></span>${i ? `<button class="ib" data-gup="${o.id}" title="Lên">${icon('up')}</button>` : ''}${i < c.ops.length - 1 ? `<button class="ib" data-gdn="${o.id}" title="Xuống" style="transform:rotate(180deg)">${icon('up')}</button>` : ''}<button class="ib" data-gon="${o.id}" title="Bật/tắt">${icon(o.on ? 'eye' : 'eyeoff')}</button><button class="ib" data-gdel="${o.id}" title="Xoá">${icon('trash')}</button></div>`).join('')}</div>
      <div class="row gap wrap" style="margin-top:8px">${Object.entries(K).map(([k, n]) => `<button class="btn ghost sm" data-gadd="${k}">${icon('plus')}${n}</button>`).join('')}</div>
      ${sel ? `<h4 style="margin:12px 0 6px">Sửa bước ${c.ops.indexOf(sel) + 1}: ${esc(K[sel.kind])}</h4><div class="form3">${ed}</div>${pl}` : ''}</section>`;
  },
  autoHTML() {
    const c = this.cfg2(), A = c.auto, cur = this.sim?.wheelD ?? c.D;
    return `<section class="pcard"><h3>${icon('dress')}Đá & tự sửa đá</h3>
      <div class="form3"><label>Ø đá mới (mm)<input type="number" step="any" data-c="D" value="${c.D}"></label><label>Bề rộng đá (mm)<input type="number" step="any" data-c="Wd" value="${c.Wd}"></label><label>Ø đá nhỏ nhất (thay đá)<input type="number" step="any" data-c="Dmin" value="${c.Dmin}"></label></div>
      <label style="margin-top:6px">Tự sửa đá</label><div class="seg" style="max-width:420px">${[['off', 'Tắt'], ['passes', 'Sau N lượt'], ['stock', 'Sau lượng bóc']].map(([k, n]) => `<button class="${(!A.on && k === 'off') || (A.on && A.mode === k) ? 'on' : ''}" data-am="${k}">${n}</button>`).join('')}</div>
      <div class="form3" style="margin-top:6px">${A.on && A.mode === 'passes' ? `<label>Sửa đá sau mỗi … lượt<input type="number" min="1" step="1" data-ga="n" value="${A.n}"></label>` : ''}${A.on && A.mode === 'stock' ? `<label>Sửa sau mỗi … mm bóc${this.type === 'surface' || this.type === 'vertical' ? '' : ' (theo Ø)'}<input type="number" step="any" data-ga="stock" value="${A.stock}"></label>` : ''}<label>Máy sửa đá ở Z<input type="number" step="any" data-c="dz" value="${c.dz}"></label><label>…và X<input type="number" step="any" data-c="dx" value="${c.dx}"></label></div>
      <p class="hint">Tới lúc sửa đá: đá lùi ra, chạy tới máy sửa đá (Z/X trên), gọi O9100 sửa đá, rồi quay lại đúng chỗ đang mài và mài tiếp. Mỗi lần sửa, Ø đá giảm 2 × lượng sửa × số lượt.${cur < c.Dmin ? ` <b style="color:var(--err,#e5484d)">⚠ Ø đá ${fmt(cur, 2)} < ${c.Dmin}: thay đá.</b>` : ''}</p></section>`;
  },
  // dresser animation: wheel section, diamond tip follows the dressed profile, pass by pass
  dressProf(x, W, d) {
    const R = Math.max(+d.R || 1, 0.01), a = Math.max(+d.ang || 30, 1) * DEG, side = d.side === 'R';
    const corner = u => u < R ? R - Math.sqrt(Math.max(0, R * R - (R - u) * (R - u))) : 0;
    if (d.profile === 'radius') return corner(side ? W - x : x);
    if (d.profile === 'radius2') return Math.max(corner(x), corner(W - x));
    if (d.profile === 'angle') { const u = side ? W - x : x; return u < R ? (R - u) * Math.tan(a) : 0; }
    if (d.profile === 'vee') return Math.abs(x - W / 2) / Math.tan(a / 2);
    return 0;
  },
  drawDress() {
    const cv = $('#gDressCv'); if (!cv) return; const c = this.cfg2(), d = c.dress, W = +c.Wd || 20, w = cv.clientWidth || 300, h = 170;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; cv.style.height = h + 'px'; const g = cv.getContext('2d'); g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#f3f5f7'); bg.addColorStop(1, '#e2e6ea'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const wh = WHEELS.find(x => x.id === c.wheel) || WHEELS[0], maxDepth = Math.max(...Array.from({ length: 41 }, (_, i) => this.dressProf(i / 40 * W, W, d)), 0.5);
    const k = Math.min((w - 80) / W, 60 / Math.max(maxDepth, W * 0.15)), ox = (w - W * k) / 2, by = 100, top = 24;
    const T = (performance.now() / 1000) % (d.passes * 2.2 + 0.6), pass = Math.min(d.passes - 1, Math.floor(T / 2.2)), u = clamp((T - pass * 2.2) / 2, 0, 1), done = T >= d.passes * 2.2;
    const amtPx = Math.max(2, d.amt * k * 40);
    // wheel body with the dressed form on its periphery (bottom edge)
    const edge = (off) => { const pts = []; for (let i = 0; i <= 60; i++) { const x = i / 60 * W; pts.push([ox + x * k, by - this.dressProf(x, W, d) * k + off]); } return pts; };
    g.fillStyle = wh.col; g.beginPath(); g.moveTo(ox, top); g.lineTo(ox + W * k, top); edge(0).reverse().forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
    const gr = g.createLinearGradient(0, top, 0, by); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fill();
    for (let q = 0; q < 60; q++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(ox + ((q * 37) % 100) / 100 * W * k, top + ((q * 53) % 100) / 100 * (by - top - 8), 1.5, 1.5); }
    // material still to be removed this cycle (lighter band under the current form)
    const layersLeft = d.passes - pass - (done ? 1 : 0); if (!done) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); edge(0).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); edge(amtPx * layersLeft).reverse().forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); }
    g.strokeStyle = '#2b3038'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(ox, top); g.lineTo(ox, by - this.dressProf(0, W, d) * k + amtPx * layersLeft); g.moveTo(ox + W * k, top); g.lineTo(ox + W * k, by - this.dressProf(W, W, d) * k + amtPx * layersLeft); g.stroke();
    // diamond: tip traces the form at the depth of the current pass, left → right
    const xm = u * W, tipY = by - this.dressProf(xm, W, d) * k + amtPx * (layersLeft - 1 < 0 ? 0 : layersLeft - 1), tx = ox + xm * k;
    if (!done) { g.strokeStyle = 'rgba(229,72,77,.8)'; g.setLineDash([4, 3]); g.beginPath(); edge(amtPx * Math.max(layersLeft - 1, 0)).forEach(([x, y], i) => { if (x > tx) return; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); }
    g.fillStyle = '#5d6772'; g.fillRect(tx - 7, tipY + 18, 14, 20); g.fillStyle = '#e9eef3'; g.beginPath(); g.moveTo(tx, tipY); g.lineTo(tx - 8, tipY + 18); g.lineTo(tx + 8, tipY + 18); g.closePath(); g.fill(); g.strokeStyle = '#7d8790'; g.stroke();
    if (!done && u > 0.02 && u < 0.98) for (let q = 0; q < 5; q++) { g.fillStyle = 'rgba(255,190,60,.9)'; g.fillRect(tx + Math.random() * 14 - 7, tipY - Math.random() * 10, 2, 2); }
    g.fillStyle = '#5b6672'; g.font = '600 12px "Be Vietnam Pro",sans-serif';
    const D0 = c.D, D1 = D0 - 2 * d.amt * d.passes;
    g.fillText(done ? `Mặt cắt đá · xong: Ø ${fmt(D0, 3)} → ${fmt(D1, 3)}` : `Mặt cắt đá · lượt ${pass + 1}/${d.passes} · ăn ${d.amt}`, 10, 15);
    g.fillStyle = '#7b8794'; g.font = '500 11px "Be Vietnam Pro",sans-serif'; g.fillText('Mặt mài ở dưới · kim cương chạy theo biên dạng (vạch đỏ)', 10, h - 8);
    if (UI.ws === 'grind' && $('#gDressCv')) this._dr = requestAnimationFrame(() => this.drawDress());
  }
});
// ---------- wire into render ----------
(() => {
  const render0 = Grind.render.bind(Grind), bind0 = Grind.bind.bind(Grind);
  Grind.render = function (el) {
    this.cfg2(); if (!this.sim && !this.err) this.interpret();
    render0(el);
    const c = this.cfg2(), pg = el.querySelector('.pg');
    // macro: generated from the fields (read-only unless manual)
    const mac = $('#gMac', el); if (mac) { mac.readOnly = !c.manual; mac.rows = 14; const head = mac.closest('.pcard').querySelector('h3'); if (head) head.innerHTML = `${icon('macro')}Macro B (tự tạo từ các ô nhập)`; mac.insertAdjacentHTML('beforebegin', `<label class="row gap" style="margin:0 0 6px;font-size:13px"><input type="checkbox" id="gManual" ${c.manual ? 'checked' : ''} style="width:auto"> Sửa tay macro (nâng cao) — tắt để app tự tạo lại</label>`); }
    // insert operations + auto dress after the macro/sim block
    const wrap = el.querySelector('.gwrap'); if (wrap) wrap.insertAdjacentHTML('afterend', `<div class="pgrid">${this.opsHTML()}${this.autoHTML()}</div>`);
    // dresser card: animated canvas + side selector
    const prof = $('#gProf', el); if (prof) { prof.outerHTML = `<canvas id="gDressCv" style="width:100%;border-radius:12px;display:block;margin:6px 0"></canvas>`; }
    const seg = el.querySelector('[data-pr]')?.parentElement; if (seg && ['radius', 'angle'].includes(c.dress.profile)) seg.insertAdjacentHTML('afterend', `<div class="seg" style="max-width:240px;margin:0 0 10px">${[['L', 'Góc trái'], ['R', 'Góc phải']].map(([k, n]) => `<button class="${c.dress.side === k ? 'on' : ''}" data-ds="${k}">${n}</button>`).join('')}</div>`);
    el.querySelectorAll('.pcard h3').forEach(h => { if (/Sửa đá \(M71/.test(h.textContent)) h.innerHTML = `${icon('dress')}Sửa đá (O9100)`; });
    el.querySelectorAll('.pcard .hint').forEach(p => { if (/Mỗi lần M71/.test(p.textContent)) p.textContent = 'Mỗi lần sửa: kim cương chạy ngang mặt đá theo đúng biên dạng, mỗi lượt ăn vào “lượng sửa”; Ø đá giảm 2 × lượng sửa × số lượt. Biên dạng đá in lên chi tiết.'; });
    // the old "Ø đá / bề rộng" fields now live in "Đá & tự sửa đá"
    this.bind2(el); cancelAnimationFrame(this._dr); this.drawDress();
  };
  Grind.bind2 = function (el) {
    const c = this.cfg2(), re = () => { this.interpret(); this.render(el); }, op = id => c.ops.find(o => o.id === id);
    const mv = (id, d) => { const i = c.ops.findIndex(o => o.id === id), j = i + d; if (j < 0 || j >= c.ops.length) return; [c.ops[i], c.ops[j]] = [c.ops[j], c.ops[i]]; changed(); re(); };
    el.querySelectorAll('[data-gsel]').forEach(r => r.onclick = e => { if (e.target.closest('button,select')) return; c.sel = r.dataset.gsel; this.render(el); });
    el.querySelectorAll('[data-gnum]').forEach(s => { s.onclick = e => e.stopPropagation(); s.onchange = () => { const i = c.ops.findIndex(o => o.id === s.dataset.gnum); const [o] = c.ops.splice(i, 1); c.ops.splice(+s.value, 0, o); changed(); re(); }; });
    { const gl = [...el.querySelectorAll('.list')].find(l => l.querySelector('[data-gsel]')); if (gl) { gl.dataset.ds = '1'; DragSort.attach(gl, '[data-gsel]', (f, t) => { const [o] = c.ops.splice(f, 1); c.ops.splice(t, 0, o); changed(); re(); }); } }
    el.querySelectorAll('[data-gup]').forEach(b => b.onclick = () => mv(b.dataset.gup, -1)); el.querySelectorAll('[data-gdn]').forEach(b => b.onclick = () => mv(b.dataset.gdn, 1));
    el.querySelectorAll('[data-gon]').forEach(b => b.onclick = () => { const o = op(b.dataset.gon); o.on = !o.on; changed(); re(); });
    el.querySelectorAll('[data-gdel]').forEach(b => b.onclick = () => { c.ops = c.ops.filter(o => o.id !== b.dataset.gdel); if (c.sel === b.dataset.gdel) c.sel = c.ops[0]?.id; changed(); re(); });
    el.querySelectorAll('[data-gadd]').forEach(b => b.onclick = () => { const o = { id: uid('g'), kind: b.dataset.gadd, on: true, ...this.opDefaults(b.dataset.gadd) }; c.ops.push(o); c.sel = o.id; changed(); re(); });
    el.querySelectorAll('[data-go]').forEach(i => i.onchange = () => { const o = op(c.sel); if (o) { o[i.dataset.go] = +i.value; changed(); re(); } });
    el.querySelectorAll('[data-am]').forEach(b => b.onclick = () => { const k = b.dataset.am; c.auto.on = k !== 'off'; if (k !== 'off') c.auto.mode = k; changed(); re(); });
    el.querySelectorAll('[data-ga]').forEach(i => i.onchange = () => { c.auto[i.dataset.ga] = +i.value; changed(); re(); });
    el.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => { c.dress.side = b.dataset.ds; changed(); re(); });
    const man = $('#gManual', el); if (man) man.onchange = () => { c.manual = man.checked; if (!c.manual) c.macro = this.gen(); changed(); re(); };
    // dimension edits also refresh op defaults' Z0/Z1 when they were at the old automatic values
    el.querySelectorAll('[data-c="L"],[data-c="Wd"]').forEach(i => { const f0 = i.onchange; i.onchange = () => { const Wd0 = +c.Wd, L0 = +c.L; f0 && f0(); const Wd = +c.Wd, L = +c.L; c.ops.forEach(o => { if (o.z0 != null && Math.abs(o.z0 - Wd0 / 2) < 1e-6) o.z0 = +(Wd / 2).toFixed(3); if (o.z1 != null && Math.abs(o.z1 - Math.max(Wd0 / 2, L0 - Wd0 / 2)) < 1e-6) o.z1 = +Math.max(Wd / 2, L - Wd / 2).toFixed(3); }); changed(); re(); }; });
  };
})();
