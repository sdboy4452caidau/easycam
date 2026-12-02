// EasyCAM — Grinding: surface, cylindrical OD, internal, vertical rotary. Macro-B style interpreter, wheel dressing, animated simulation
'use strict';
const WHEELS = [
  { id: 'a46', n: 'A46-K8V (oxit nhôm)', abr: 'A', grit: 46, grade: 'K', bond: 'V', col: '#a9805a', use: 'Mài thô thép thường, thép chưa tôi' },
  { id: 'wa60', n: 'WA60-J8V (oxit nhôm trắng)', abr: 'WA', grit: 60, grade: 'J', bond: 'V', col: '#e8e2d6', use: 'Thép tôi, thép dụng cụ — mát, ít cháy' },
  { id: 'sg80', n: '5SG80-JVS (ceramic)', abr: 'SG', grit: 80, grade: 'J', bond: 'V', col: '#5b8fd1', use: 'Mài tinh thép tôi cứng, giữ biên dạng lâu' },
  { id: 'gc60', n: 'GC60-I8V (cacbua silic xanh)', abr: 'GC', grit: 60, grade: 'I', bond: 'V', col: '#4f8a6e', use: 'Gang, nhôm, đồng, carbide (thô)' },
  { id: 'cbn', n: 'CBN B126 (bond nhựa)', abr: 'CBN', grit: 126, grade: 'R', bond: 'B', col: '#7a5b3e', use: 'Thép tôi > 55 HRC, sản xuất loạt — tuổi thọ cao' },
  { id: 'dia', n: 'Kim cương D91 (bond nhựa)', abr: 'D', grit: 91, grade: 'R', bond: 'B', col: '#3c4048', use: 'Carbide, gốm, thủy tinh' }
];
const GTYPES = {
  surface: { n: 'Mài phẳng', ic: 'grind', axes: 'X bàn dọc · Y ngang · Z ăn xuống' },
  cyl: { n: 'Mài tròn ngoài', ic: 'op_circular', axes: 'Z bàn dọc trục · X đường kính' },
  internal: { n: 'Mài lỗ', ic: 'op_bore', axes: 'Z trục mài vào lỗ · X đường kính lỗ' },
  vertical: { n: 'Mài đứng (bàn quay)', ic: 'wheel', axes: 'C bàn quay · X hướng kính · Z ăn xuống' }
};
const GMACRO = {
  surface: `(MAI PHANG - EASYCAM BY DUC NGUYEN)
#100 = 0.06   (TONG LUONG MAI mm)
#101 = 0.010  (AN XUONG MOI LUOT)
#102 = 10     (BUOC NGANG Y)
#104 = 60     (RONG CHI TIET Y)
#105 = -25    (X TRAI)
#106 = 125    (X PHAI)
#107 = 2      (SO LUOT KHONG AN - SPARK OUT)
#108 = 3      (SUA DA SAU MOI N LUOT)
#110 = 0      (DO SAU HIEN TAI)
#111 = 0      (DEM LUOT)
M3 S1800
M8
G0 Z5
G0 X#105 Y0
WHILE [#110 LT #100] DO1
  #110 = #110 + #101
  IF [#110 GT #100] THEN #110 = #100
  #111 = #111 + 1
  G1 Z-#110 F300
  #120 = 0
  WHILE [#120 LE #104] DO2
    G1 X#106 F18000
    #120 = #120 + #102
    G1 Y#120 F3000
    G1 X#105 F18000
    #120 = #120 + #102
    G1 Y#120 F3000
  END2
  G0 Y0
  IF [[#111 MOD #108] EQ 0] THEN M71
END1
#121 = 0
WHILE [#121 LT #107] DO1
  G1 X#106 F18000
  G1 X#105 F18000
  #121 = #121 + 1
END1
G0 Z20
M9
M5
M30`,
  cyl: `(MAI TRON NGOAI - CHAY DOC)
#100 = 50.0   (D PHOI)
#101 = 49.90  (D CAN DAT)
#102 = 0.010  (AN DAO MOI HANH TRINH - THEO DUONG KINH)
#103 = 0      (Z DAU)
#104 = -80    (Z CUOI)
#105 = 2      (SPARK OUT)
#110 = #100
M3 S1600
M8
G0 X[#100 + 2] Z[#103 + 5]
G1 X#100 Z#103 F2000
WHILE [#110 GT #101] DO1
  #110 = #110 - #102
  IF [#110 LT #101] THEN #110 = #101
  G1 X#110 F200
  G1 Z#104 F1200
  #110 = #110 - #102
  IF [#110 LT #101] THEN #110 = #101
  G1 X#110 F200
  G1 Z#103 F1200
END1
#121 = 0
WHILE [#121 LT #105] DO1
  G1 Z#104 F900
  G1 Z#103 F900
  #121 = #121 + 1
END1
G0 X[#100 + 5]
M9
M5
M30`,
  internal: `(MAI LO - EASYCAM)
#100 = 30.00  (D LO TRUOC)
#101 = 30.06  (D LO CAN DAT)
#102 = 0.006  (AN DAO MOI HANH TRINH)
#104 = -25    (CHIEU SAU LO)
#105 = 2      (SPARK OUT)
#110 = #100
M3 S12000
M8
G0 X[#100 - 8] Z5
G0 Z0
G1 X#100 F500
WHILE [#110 LT #101] DO1
  #110 = #110 + #102
  IF [#110 GT #101] THEN #110 = #101
  G1 X#110 F120
  G1 Z#104 F900
  G1 Z0 F900
END1
#121 = 0
WHILE [#121 LT #105] DO1
  G1 Z#104 F700
  G1 Z0 F700
  #121 = #121 + 1
END1
G1 X[#100 - 8] F500
G0 Z20
M9
M5
M30`,
  vertical: `(MAI DUNG BAN QUAY)
#100 = 0.05   (TONG LUONG MAI)
#101 = 0.005  (AN XUONG MOI VONG)
#102 = 150    (BAN KINH NGOAI)
#103 = 20     (BAN KINH TRONG)
#110 = 0
M3 S1450
M8
G0 Z2 X#103
WHILE [#110 LT #100] DO1
  #110 = #110 + #101
  G1 Z-#110 F150
  G1 X#102 F600
  G1 X#103 F600
END1
G0 Z20
M9
M5
M30`
};
// ---------- tiny Macro-B interpreter ----------
const Macro = {
  tok(s) { const t = [], re = /\s*(#\d+|\d*\.\d+|\d+|[A-Z]+|\[|\]|\(|\)|\+|-|\*|\/|,)/gy; let m; re.lastIndex = 0; while (re.lastIndex < s.length && (m = re.exec(s))) t.push(m[1]); if (re.lastIndex < s.trim().length && t.join('').length < s.replace(/\s/g, '').length) throw new Error('Không hiểu: ' + s); return t; },
  expr(src, vars) {
    const t = this.tok(src.toUpperCase()); let i = 0; const peek = () => t[i], next = () => t[i++];
    const prim = () => { const k = next(); if (k === '[' || k === '(') { const v = or(); next(); return v; } if (k === '-') return -prim(); if (k === '+') return prim();
      if (k?.[0] === '#') return vars[+k.slice(1)] ?? 0; if (/^[\d.]/.test(k)) return +k;
      const F = { SQRT: Math.sqrt, ABS: Math.abs, SIN: v => Math.sin(v * DEG), COS: v => Math.cos(v * DEG), TAN: v => Math.tan(v * DEG), ATAN: v => Math.atan(v) / DEG, ROUND: Math.round, FIX: Math.floor, FUP: Math.ceil, LN: Math.log, EXP: Math.exp };
      if (F[k]) { next(); const v = or(); next(); return F[k](v); } throw new Error('Biểu thức lỗi gần “' + k + '”'); };
    const mul = () => { let v = prim(); while (['*', '/', 'MOD', 'AND'].includes(peek())) { const o = next(), w = prim(); v = o === '*' ? v * w : o === '/' ? v / w : o === 'MOD' ? v % w : (v && w ? 1 : 0); } return v; };
    const add = () => { let v = mul(); while (['+', '-', 'OR'].includes(peek())) { const o = next(), w = mul(); v = o === '+' ? v + w : o === '-' ? v - w : (v || w ? 1 : 0); } return v; };
    const cmp = () => { let v = add(); while (['EQ', 'NE', 'GT', 'GE', 'LT', 'LE'].includes(peek())) { const o = next(), w = add(); v = { EQ: Math.abs(v - w) < 1e-9, NE: Math.abs(v - w) >= 1e-9, GT: v > w, GE: v >= w - 1e-12, LT: v < w, LE: v <= w + 1e-12 }[o] ? 1 : 0; } return v; };
    const or = () => cmp();
    const v = or(); return v;
  },
  run(text, onDress) {
    const src = text.split('\n'), lines = src.map(l => l.replace(/\(.*?\)/g, '').replace(/;.*/, '').trim().toUpperCase());
    const vars = {}, out = [], st = { X: 0, Y: 0, Z: 20, C: 0, F: 1000, S: 0, mode: 0, spin: false, cool: false }; const loops = {}; let pc = 0, steps = 0;
    const labels = {}; lines.forEach((l, i) => { const m = l.match(/^N(\d+)/); if (m) labels[m[1]] = i; });
    const word = (l, L) => { const re = new RegExp(L + '(\\[[^\\]]*(?:\\][^A-Z]*)?|-?#\\d+|-?[\\d.]+)'); const m = l.match(re); return m ? this.expr(m[1].replace(/^-#/, '0-#'), vars) : null; };
    const block = (l, i) => {
      let m;
      if ((m = l.match(/^#(\d+)\s*=\s*(.+)$/))) { vars[+m[1]] = this.expr(m[2], vars); out.push({ t: 'var', line: i, vars: { ...vars }, ...st }); return; }
      if (/M71|G10\s*DRESS/.test(l)) { out.push({ t: 'dress', line: i, vars: { ...vars }, ...st }); onDress?.(); return; }
      const g = [...l.matchAll(/G(\d+)/g)].map(x => +x[1]);
      if (g.includes(4)) { out.push({ t: 'dwell', line: i, p: word(l, 'P') || word(l, 'X') || 1, vars: { ...vars }, ...st }); return; }
      if (g.includes(0)) st.mode = 0; if (g.includes(1)) st.mode = 1;
      const s = word(l, 'S'); if (s != null) st.S = s; const f = word(l, 'F'); if (f != null) st.F = f;
      if (/M0?3\b/.test(l)) st.spin = true; if (/M0?5\b/.test(l)) st.spin = false; if (/M0?8\b/.test(l)) st.cool = true; if (/M0?9\b/.test(l)) st.cool = false;
      let moved = false; for (const a of ['X', 'Y', 'Z', 'C']) { const v = word(l.replace(/[NGMSF]\d+(\.\d+)?/g, ' '), a); if (v != null) { st[a] = v; moved = true; } }
      if (moved) out.push({ t: st.mode ? 'feed' : 'rapid', line: i, vars: { ...vars }, ...st });
      else if (/M\d+|S/.test(l)) out.push({ t: 'm', line: i, vars: { ...vars }, ...st });
    };
    while (pc < lines.length) {
      if (++steps > 200000) throw new Error('Vòng lặp quá 200000 bước — kiểm tra điều kiện WHILE');
      const l = lines[pc], i = pc; pc++;
      if (!l || l === '%') continue; let m;
      if ((m = l.match(/^WHILE\s*\[(.*)\]\s*DO(\d)$/))) { if (this.expr(m[1], vars)) loops[m[2]] = i; else { let d = 1; while (pc < lines.length) { const x = lines[pc++]; if (new RegExp('^WHILE.*DO' + m[2] + '$').test(x)) d++; if (x === 'END' + m[2] && --d === 0) break; } } continue; }
      if ((m = l.match(/^END(\d)$/))) { if (loops[m[1]] != null) pc = loops[m[1]]; continue; }
      if ((m = l.match(/^IF\s*\[(.*)\]\s*GOTO\s*(\d+)$/))) { if (this.expr(m[1], vars)) { if (labels[m[2]] == null) throw new Error('Không có nhãn N' + m[2]); pc = labels[m[2]]; } continue; }
      if ((m = l.match(/^IF\s*\[(.*)\]\s*THEN\s*(.+)$/))) { if (this.expr(m[1], vars)) block(m[2], i); continue; }
      if (/^M30|^M0?2$/.test(l)) { out.push({ t: 'end', line: i, vars: { ...vars }, ...st }); break; }
      block(l.replace(/^N\d+\s*/, ''), i);
    }
    return { moves: out, vars };
  }
};
const Grind = {
  type: 'surface', t: 0, playing: false, speed: 20, sim: null, raf: 0, sparks: [],
  cfg() {
    P.grind ||= {};
    const d = { surface: { L: 100, W: 60, H: 25, wheel: 'wa60', D: 200, Wd: 20, vs: 30 }, cyl: { L: 80, D0: 50, wheel: 'sg80', D: 400, Wd: 40, vs: 35, vw: 25 }, internal: { L: 25, D0: 30, OD: 60, wheel: 'wa60', D: 20, Wd: 15, vs: 30 }, vertical: { R: 150, Ri: 20, H: 30, wheel: 'a46', D: 300, Wd: 50, vs: 30, crpm: 30 } }[this.type];
    const c = P.grind[this.type] ||= { ...d, macro: GMACRO[this.type], dress: { profile: 'flat', R: 2, ang: 30, amt: 0.02, passes: 2, lead: 0.15 } };
    return c;
  },
  interpret() { const c = this.cfg(); try { const r = Macro.run(c.macro); this.err = null; this.sim = { ...r, i: 1, u: 0, wheelD: c.D, profile: c.dress.profile, dressing: 0, angle: 0, depthMap: new Float32Array(120 * 60) }; this.prep(); } catch (e) { this.err = e.message; this.sim = null; } },
  prep() { const s = this.sim; let tot = 0; s.cum = [0]; for (let i = 1; i < s.moves.length; i++) { const a = s.moves[i - 1], b = s.moves[i], L = Math.hypot(b.X - a.X, b.Y - a.Y, b.Z - a.Z); tot += b.t === 'dress' ? .25 : b.t === 'dwell' ? b.p / 60 : b.t === 'feed' ? L / Math.max(b.F, 1) : b.t === 'rapid' ? L / 6000 : 0; s.cum.push(tot); } s.total = tot; },
  render(el) {
    const c = this.cfg(), G = GTYPES[this.type], wh = WHEELS.find(w => w.id === c.wheel) || WHEELS[0];
    if (!this.sim && !this.err) this.interpret();
    const vsMs = Math.PI * c.D * (this.sim?.moves.find(m => m.S)?.S || 1800) / 60000;
    const f = (k, l, step = 'any') => `<label>${l}<input type="number" step="${step}" data-c="${k}" value="${getP(c, k)}"></label>`;
    const dims = { surface: f('L', 'Dài chi tiết X') + f('W', 'Rộng Y') + f('H', 'Cao'), cyl: f('D0', 'Ø phôi') + f('L', 'Dài mài'), internal: f('D0', 'Ø lỗ') + f('OD', 'Ø ngoài') + f('L', 'Sâu lỗ'), vertical: f('R', 'Bán kính ngoài') + f('Ri', 'Bán kính trong') + f('H', 'Cao') }[this.type];
    el.innerHTML = `<div class="pg"><header class="pghead"><div><h2>Mài</h2><p class="mut">${G.axes} · macro chạy được trên máy Fanuc Macro B</p></div></header>
    <div class="chips scroll">${Object.entries(GTYPES).map(([k, v]) => `<button class="chip ${k === this.type ? 'on' : ''}" data-ty="${k}">${v.n}</button>`).join('')}</div>
    ${(() => { const opts = Object.entries(GMACHINES).filter(([, m]) => this.type === 'internal' ? m.kind === 'int' : this.type === 'cyl' ? m.kind === 'cyl' : this.type === 'surface' ? m.kind === 'surf' : false); if (!opts.length) return `<div class="note" style="margin-bottom:12px">${icon('info')}<span>Thư viện máy mài: JUNG J600 (phẳng), Studer S33 (tròn ngoài), S110 (mài lỗ). Chưa có máy ${esc(G.n.toLowerCase())} — mô phỏng dùng thông số chung.</span></div>`; if (!c.mach || !GMACHINES[c.mach]) c.mach = opts[0][0]; const m = GMACHINES[c.mach], warn = []; if (m.dmax && (c.D0 || 0) > m.dmax) warn.push('Ø phôi ' + c.D0 + ' > ' + m.dmax + ' mm'); if (this.type === 'cyl' && m.ctr && (c.L || 0) > Math.max(...m.ctr)) warn.push('Dài ' + c.L + ' > ' + Math.max(...m.ctr) + ' mm'); if (this.type === 'internal' && m.glen && (c.L || 0) > m.glen) warn.push('Sâu ' + c.L + ' > ' + m.glen + ' mm'); if (m.kind === 'surf') { if ((c.L || 0) > m.tableX) warn.push('Dài ' + c.L + ' > ' + m.tableX + ' mm'); if ((c.W || 0) > m.tableY) warn.push('Rộng ' + c.W + ' > ' + m.tableY + ' mm'); if ((c.D || 0) > m.wheelD) warn.push('Ø đá ' + c.D + ' > ' + m.wheelD + ' mm'); } return `<div class="machine" style="margin-bottom:12px"><span>${icon('machine')}</span><div style="flex:1"><select id="gMach" style="max-width:100%">${opts.map(([k, v]) => `<option value="${k}" ${k === c.mach ? 'selected' : ''}>${esc(v.n)}</option>`).join('')}</select><small style="display:block;margin-top:4px">${esc(m.note)}</small>${warn.length ? `<small style="display:block;color:var(--err,#e5484d)">⚠ Vượt khả năng máy: ${warn.join(' · ')}</small>` : ''}</div></div>`; })()}
    <div class="gwrap">
      <section class="pcard gsim"><div class="gview"><canvas id="gcv" class="cv"></canvas><div class="gmacro" id="gLine"></div></div>
        <div class="simrow" style="margin-top:8px"><button class="ib" id="gRew">${icon('rew')}</button><button class="ib" id="gPrev">${icon('prev')}</button><button class="ib play" id="gPlay" style="background:var(--acc);color:#fff;border-radius:50%">${icon(this.playing ? 'pause' : 'play')}</button><button class="ib" id="gNext">${icon('next')}</button><button class="ib" id="gIso" title="3D / 2D" style="width:auto;padding:0 10px;font-weight:700">${this.iso3 ? '2D' : '3D'}</button><input type="range" id="gPos" min="0" max="1000" value="0" style="flex:1;accent-color:var(--acc)"><select id="gSpd" style="width:76px;height:38px">${[1, 5, 20, 60, 200].map(v => `<option ${v === this.speed ? 'selected' : ''} value="${v}">${v}×</option>`).join('')}</select></div>
        <div class="stat" style="margin-top:10px" id="gStat"></div></section>
      <section class="pcard"><h3>${icon('macro')}Macro (sửa được — chạy lại tự động)</h3>${this.err ? `<div class="note err">${icon('warn')}<span>${esc(this.err)}</span></div>` : ''}
        <textarea id="gMac" rows="16" spellcheck="false" class="mac">${esc(c.macro)}</textarea>
        <div class="row gap wrap" style="margin-top:8px"><button class="btn sm" id="gRun">${icon('play')}Chạy macro</button><button class="btn ghost sm" id="gReset">Macro mẫu</button><button class="btn ghost sm" id="gCopy">${icon('copy')}Sao chép</button><button class="btn ghost sm" id="gDl">${icon('download')}Tải .nc</button></div>
        <h4>Biến đang chạy</h4><div id="gVars" class="gvars"></div></section>
    </div>
    <div class="pgrid">
      <section class="pcard"><h3>${icon('stock')}Chi tiết & đá</h3><div class="form3">${dims}</div>
        <label>Đá mài<select data-c="wheel">${WHEELS.map(w => `<option value="${w.id}" ${w.id === c.wheel ? 'selected' : ''}>${w.n}</option>`).join('')}</select></label><p class="hint">${esc(wh.use)}</p>
        <div class="form3">${f('D', 'Ø đá (mm)')}${f('Wd', 'Bề rộng đá')}${this.type === 'cyl' ? f('vw', 'Tốc độ phôi (m/ph)') : this.type === 'vertical' ? f('crpm', 'Bàn quay (v/ph)') : ''}</div>
        <dl class="kv"><dt>Tốc độ vòng đá vs</dt><dd>${fmt(vsMs, 1)} m/s ${vsMs > 45 ? '⚠ vượt 45 m/s của đá thường' : ''}</dd><dt>Ký hiệu</dt><dd>${wh.abr} hạt ${wh.grit} · độ cứng ${wh.grade} · liên kết ${wh.bond}</dd></dl></section>
      <section class="pcard"><h3>${icon('dress')}Sửa đá (M71 trong macro)</h3>
        <div class="seg" style="margin-bottom:10px">${Object.entries({ flat: 'Phẳng', radius: 'Bo R', angle: 'Góc', radius2: 'Bo 2 bên', vee: 'Chữ V' }).map(([k, v]) => `<button class="${c.dress.profile === k ? 'on' : ''}" data-pr="${k}">${v}</button>`).join('')}</div>
        <div class="form3">${f('dress.R', 'Bán kính R')}${f('dress.ang', 'Góc (°)')}${f('dress.amt', 'Lượng sửa/lượt')}${f('dress.passes', 'Số lượt', 1)}${f('dress.lead', 'Bước tiến kim cương (mm/vòng)')}</div>
        <div class="gprof" id="gProf"></div><p class="hint">Mỗi lần M71: kim cương chạy ngang mặt đá ${'{số lượt}'} lần, đường kính đá giảm 2 × lượng sửa × số lượt; biên dạng đá chuyển sang dạng đã chọn và in lên chi tiết.</p></section>
    </div></div>`;
    this.bind(el); this.profileSvg(); this.draw(); this.stats();
  },
  bind(el) {
    const c = this.cfg(), re = () => { this.interpret(); this.render(el); };
    el.querySelectorAll('[data-ty]').forEach(b => b.onclick = () => { this.stop(); this.type = b.dataset.ty; this.sim = null; this.err = null; this.render(el); });
    el.querySelectorAll('[data-c]').forEach(i => i.onchange = () => { setP(c, i.dataset.c, i.tagName === 'SELECT' ? i.value : +i.value); changed(); re(); });
    el.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { c.dress.profile = b.dataset.pr; changed(); re(); });
    const gi = $('#gIso', el); if (gi) gi.onclick = () => { this.iso3 = !this.iso3; gi.textContent = this.iso3 ? '2D' : '3D'; this.draw(); };
    const gm = $('#gMach', el); if (gm) gm.onchange = () => { c.mach = gm.value; changed(); this.render(el); };
    const mac = $('#gMac', el); mac.oninput = () => { c.macro = mac.value; clearTimeout(this._mt); this._mt = setTimeout(() => { changed(); const was = this.err; this.interpret(); if (!!was !== !!this.err) this.render(el); else { this.draw(); this.stats(); } }, 500); };
    $('#gRun', el).onclick = () => { this.interpret(); if (this.err) return this.render(el); this.sim.i = 1; this.sim.u = 0; this.play(true); };
    $('#gReset', el).onclick = () => { c.macro = GMACRO[this.type]; changed(); re(); };
    $('#gCopy', el).onclick = () => copyText(c.macro); $('#gDl', el).onclick = () => saveFile(`grind_${this.type}.nc`, '%\nO3001\n' + ascii(c.macro).replace(/\(([^)]*)\)/g, '($1)') + '\n%');
    $('#gPlay', el).onclick = () => this.play(!this.playing); $('#gRew', el).onclick = () => { if (this.sim) { this.sim.i = 1; this.sim.u = 0; this.resetState(); } this.play(false); this.draw(); };
    $('#gPrev', el).onclick = () => this.seekIdx((this.sim?.i || 1) - 1); $('#gNext', el).onclick = () => this.seekIdx((this.sim?.i || 0) + 1);
    $('#gPos', el).oninput = e => { const s = this.sim; if (!s) return; this.play(false); const tg = +e.target.value / 1000 * s.total; let i = 1; while (i < s.moves.length - 1 && s.cum[i] < tg) i++; this.seekIdx(i); };
    $('#gSpd', el).onchange = e => this.speed = +e.target.value;
    new ResizeObserver(() => this.draw()).observe($('#gcv', el));
  },
  resetState() { const s = this.sim, c = this.cfg(); s.wheelD = c.D; s.profile = 'flat'; s.depthMap.fill(0); s.maxDepth = 0; s.dressCount = 0; },
  seekIdx(i) { const s = this.sim; if (!s) return; i = clamp(i, 1, s.moves.length - 1); this.resetState(); for (let k = 1; k < i; k++) this.apply(s.moves[k - 1], s.moves[k], 1); s.i = i; s.u = 0; this.play(false); this.draw(); },
  apply(a, b, u) { // state effects of a move fraction
    const s = this.sim, c = this.cfg(); if (!b) return;
    if (b.t === 'dress' && u >= 1) { s.wheelD -= 2 * c.dress.amt * c.dress.passes; s.profile = c.dress.profile; s.dressCount = (s.dressCount || 0) + 1; }
    if (this.type === 'surface' && b.t === 'feed') { const d = -Math.min(a.Z, b.Z); if (d > 0) { const x0 = Math.min(a.X, a.X + (b.X - a.X) * u), x1 = Math.max(a.X, a.X + (b.X - a.X) * u), y = a.Y + (b.Y - a.Y) * u; for (let i = 0; i < 120; i++) { const x = i / 119 * c.L; if (x < x0 - c.Wd * 0 || x > x1) continue; for (let j = 0; j < 60; j++) { const yy = j / 59 * c.W; if (Math.abs(yy - y) <= c.Wd / 2) s.depthMap[j * 120 + i] = Math.max(s.depthMap[j * 120 + i], d); } } } }
    if (b.t === 'feed') s.maxDepth = Math.max(s.maxDepth || 0, this.type === 'surface' || this.type === 'vertical' ? -b.Z : Math.abs((b.X - (this.type === 'cyl' ? c.D0 : c.D0))) / 2);
  },
  play(on) { this.playing = on; const b = $('#gPlay'); if (b) b.innerHTML = icon(on ? 'pause' : 'play'); cancelAnimationFrame(this.raf); if (on) { let last = performance.now(); const loop = now => { if (!this.playing || UI.ws !== 'grind') return; this.tick((now - last) / 1000); last = now; this.draw(); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop); } },
  stop() { this.play(false); },
  tick(dt) {
    const s = this.sim; if (!s) return; let budget = dt * this.speed / 60; // machine minutes
    while (budget > 0 && s.i < s.moves.length) { const segT = s.cum[s.i] - s.cum[s.i - 1], rem = segT * (1 - s.u); if (rem <= budget) { this.apply(s.moves[s.i - 1], s.moves[s.i], 1); budget -= rem; s.i++; s.u = 0; } else { s.u += budget / Math.max(segT, 1e-9); this.apply(s.moves[s.i - 1], s.moves[s.i], s.u); budget = 0; } }
    if (s.i >= s.moves.length) { this.play(false); toast('Mô phỏng mài xong', 'ok'); }
    s.angle += dt * 18;
  },
  pos() { const s = this.sim; if (!s || s.i >= s.moves.length) { const m = s?.moves[s.moves.length - 1]; return m || { X: 0, Y: 0, Z: 20 }; } const a = s.moves[s.i - 1], b = s.moves[s.i], u = s.u; return { X: a.X + (b.X - a.X) * u, Y: a.Y + (b.Y - a.Y) * u, Z: a.Z + (b.Z - a.Z) * u, t: b.t, line: b.line, vars: b.vars, spin: b.spin, cool: b.cool, F: b.F, S: b.S }; },
  draw() {
    const cv = $('#gcv'); if (!cv) return; const w = cv.clientWidth || 320, h = Math.round(w * (innerWidth < 600 ? .78 : .56)); cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; cv.style.height = h + 'px';
    const g = cv.getContext('2d'); g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); g.fillStyle = Theme.css('--canvas'); g.fillRect(0, 0, w, h);
    const s = this.sim, c = this.cfg(), p = this.pos(), wh = WHEELS.find(x => x.id === c.wheel) || WHEELS[0], ang = s?.angle || 0, spin = p.spin !== false && !!s;
    const wheel = (cx, cy, r, wd, side) => { // side view disc (circle) with rotating texture
      const gr = g.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r); gr.addColorStop(0, '#ffffff22'); gr.addColorStop(1, '#00000044');
      g.fillStyle = wh.col; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2; for (let k = 0; k < 8; k++) { const a = ang + k * TAU / 8; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * .35, cy + Math.sin(a) * r * .35); g.lineTo(cx + Math.cos(a) * r * .92, cy + Math.sin(a) * r * .92); g.stroke(); }
      g.fillStyle = '#2b3038'; g.beginPath(); g.arc(cx, cy, r * .3, 0, TAU); g.fill(); g.fillStyle = Theme.css('--acc'); g.beginPath(); g.arc(cx, cy, r * .08, 0, TAU); g.fill();
      if (r > 20) { g.strokeStyle = '#e5484d'; g.lineWidth = 2.5; const a0 = -2.2, a1 = -1.0, rr = r * .62; g.beginPath(); g.arc(cx, cy, rr, a0, a1); g.stroke(); const ex = cx + Math.cos(a1) * rr, ey = cy + Math.sin(a1) * rr; g.fillStyle = '#e5484d'; g.beginPath(); g.moveTo(ex + 7 * Math.cos(a1 + 1.57), ey + 7 * Math.sin(a1 + 1.57)); g.lineTo(ex - 6 * Math.cos(a1) , ey - 6 * Math.sin(a1)); g.lineTo(ex + 7 * Math.cos(a1 - 1.57) * 0 + 6 * Math.cos(a1), ey + 6 * Math.sin(a1)); g.closePath(); g.fill(); g.lineWidth = 1; }
    };
    const contact = [];
    const label = (txt, x, y) => { g.font = '600 12px "Be Vietnam Pro",sans-serif'; g.fillStyle = Theme.css('--mut'); g.fillText(txt, x, y); };
    if (this.iso3) { const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#f3f5f7'); bg.addColorStop(1, '#e2e6ea'); g.fillStyle = bg; g.fillRect(0, 0, w, h); this.drawIso(g, w, h, s, c, p, wh, ang, contact); }
    else if (this.type === 'surface') {
      const k = Math.min((w - 40) / (c.L + 130), (h * .62) / ((s?.wheelD || c.D) / 2 + c.H + 20)), ox = 20 + 55 * k, base = h * .86, exag = 60;
      g.fillStyle = '#39424c'; g.fillRect(ox + (p.X - 0) * -k * 0 - 70 * k, base, (c.L + 140) * k, 14); // table
      g.fillStyle = '#4b5561'; g.fillRect(ox - 70 * k, base - 8, (c.L + 140) * k, 8); // magnetic chuck
      const top = base - 8 - c.H * k; g.fillStyle = '#c7ced5'; g.fillRect(ox, top, c.L * k, c.H * k);
      // ground depth exaggerated (profile along X at current Y)
      if (s) { const j = clamp(Math.round(p.Y / c.W * 59), 0, 59); g.fillStyle = Theme.css('--canvas'); g.beginPath(); g.moveTo(ox, top); for (let i = 0; i < 120; i++) g.lineTo(ox + i / 119 * c.L * k, top + s.depthMap[j * 120 + i] * exag * k); g.lineTo(ox + c.L * k, top); g.fill(); }
      const R = (s?.wheelD || c.D) / 2, wx = ox + (c.L / 2 - (p.X - c.L / 2) * -1 - c.L / 2 + 0) * 0 + ox * 0 + (ox + (p.X) * k) * 0;
      // wheel fixed horizontally at centre of view, table+work move instead -> show relative: wheel at x = ox + p.X*k
      const cx = ox + p.X * k, cy = top - Math.max(p.Z, -s?.maxDepth || 0) * k * (p.Z < 0 ? exag / 4 : 1) - R * k; wheel(cx, cy, R * k, c.Wd * k);
      if (p.Z <= 0 && p.t === 'feed' && p.X > -5 && p.X < c.L + 5) contact.push([cx, top, -1]);
      label(`Độ sâu phóng đại ×${exag}`, 12, h - 10);
      // top view inset
      const iw = Math.min(170, w * .34), ih = iw * c.W / c.L, ix = w - iw - 12, iy = 12; g.fillStyle = '#c7ced5'; g.fillRect(ix, iy, iw, ih);
      if (s) for (let j = 0; j < 60; j++) for (let i = 0; i < 120; i++) { const d = s.depthMap[j * 120 + i]; if (d > 0) { g.fillStyle = `rgba(61,139,255,${.25 + .75 * d / Math.max(s.maxDepth || d, 1e-6)})`; g.fillRect(ix + i / 120 * iw, iy + ih - (j + 1) / 60 * ih, iw / 120 + .5, ih / 60 + .5); } }
      g.strokeStyle = Theme.css('--acc'); g.strokeRect(ix + (p.X / c.L) * iw - c.Wd / c.L * iw / 2, iy + ih - (p.Y / c.W) * ih - 3, c.Wd / c.L * iw, 6); label('Nhìn từ trên', ix, iy + ih + 16);
    } else if (this.type === 'cyl' || this.type === 'internal') {
      const L = c.L, D0 = c.D0, Rv = Math.min((s?.wheelD || c.D) / 2, Math.max(D0 * 1.2, 40)), k = Math.min((w - 60) / (L + 100), (h * .7) / ((this.type === 'cyl' ? D0 / 2 + Rv * 2 : c.OD) + 30)), axisY = this.type === 'cyl' ? h * .62 : h * .5, x0 = this.type === 'internal' ? 70 : 40;
      const cur = this.type === 'cyl' ? Math.min(p.X, D0) : Math.max(p.X, D0), OD = this.type === 'cyl' ? cur : c.OD;
      // workpiece (rotating stripes)
      g.fillStyle = '#c7ced5'; g.fillRect(x0, axisY - OD / 2 * k, L * k, OD * k);
      g.strokeStyle = 'rgba(0,0,0,.18)'; for (let q = 0; q < 10; q++) { const yy = axisY + Math.sin(ang * 2 + q * .63) * OD / 2 * k; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + L * k, yy); g.stroke(); }
      if (this.type === 'internal') { g.fillStyle = Theme.css('--canvas'); g.fillRect(x0, axisY - cur / 2 * k, L * k, cur * k); g.fillStyle = '#4b5561'; g.fillRect(x0 - 50, axisY - OD / 2 * k - 20, 50, OD * k + 40); label('Mâm cặp', x0 - 50, axisY - OD / 2 * k - 26); label('Miệng lỗ →', x0 + L * k - 20, axisY + OD / 2 * k + 18); }
      else { g.fillStyle = '#4b5561'; [[x0 - 30, 1], [x0 + L * k + 30, -1]].forEach(([x, d]) => { g.beginPath(); g.moveTo(x, axisY - 12); g.lineTo(x + 22 * d, axisY); g.lineTo(x, axisY + 12); g.fill(); }); label('Mũi tâm', x0 - 32, axisY + 30); }
      g.setLineDash([8, 4]); g.strokeStyle = Theme.css('--mut'); g.beginPath(); g.moveTo(10, axisY); g.lineTo(w - 10, axisY); g.stroke(); g.setLineDash([]);
      const zx = this.type === 'cyl' ? x0 + p.Z * k : x0 + (L - p.Z) * k, R = this.type === 'cyl' ? Rv : (s?.wheelD || c.D) / 2;
      { const dz = this.type === 'cyl' ? x0 + (+c.dz) * k : x0 + (L - c.dz) * k, dy = this.type === 'cyl' ? axisY - (+c.dx) / 2 * k : axisY; g.fillStyle = '#5d6772'; g.fillRect(dz - 8, dy - 4, 16, 34); g.fillStyle = '#e9eef3'; g.beginPath(); g.moveTo(dz, dy - 14); g.lineTo(dz - 7, dy - 4); g.lineTo(dz + 7, dy - 4); g.closePath(); g.fill(); label('Sửa đá', dz - 18, dy + 46); }
      if (this.type === 'cyl') { const cy = axisY - (p.X / 2) * k - R * k; wheel(zx, Math.max(cy, R * k * .2 - R * k), R * k, c.Wd * k); if (p.t === 'feed' && p.X <= D0 + 0.01 && p.Z > -c.Wd / 2 && p.Z < L + c.Wd / 2) contact.push([zx, axisY - p.X / 2 * k, -1]); }
      else { const r = Math.min(R, Math.max(p.X, c.D0) / 2 - 0.3) * k, cy = axisY - (Math.max(p.X, c.D0) / 2) * k + r; g.fillStyle = '#9aa4ae'; g.fillRect(zx, cy - 4, 160, 8); g.fillStyle = '#4b5561'; g.fillRect(zx + 160, cy - 18, 40, 36); wheel(zx, cy, r, c.Wd * k); if (p.t === 'feed' && p.Z > 0) contact.push([zx, axisY - p.X / 2 * k, 1]); }
      label(`Ø hiện tại ${fmt(cur, 3)} mm`, 12, h - 10);
    } else {
      // vertical rotary: side view + top view of rotating table
      const k = Math.min((w * .55) / (2 * c.R + 40), (h * .7) / (c.H + c.D * .4 + 40)), cx0 = w * .3, base = h * .82;
      g.fillStyle = '#39424c'; g.fillRect(cx0 - (c.R + 20) * k, base, (2 * c.R + 40) * k, 12); g.fillStyle = '#c7ced5'; g.fillRect(cx0 - c.R * k, base - c.H * k, 2 * c.R * k, c.H * k);
      const cupW = c.Wd * k, wx = cx0 + p.X * k, wy = base - c.H * k - Math.max(p.Z, 0) * k; g.fillStyle = wh.col; g.fillRect(wx - cupW / 2, wy - 30, cupW, 30); g.fillStyle = '#2b3038'; g.fillRect(wx - 8, wy - 90, 16, 60);
      if (p.t === 'feed' && p.Z <= 0) contact.push([wx, wy]);
      const tx = w * .78, ty = h * .45, tr = Math.min(w * .18, h * .36); g.save(); g.translate(tx, ty); g.rotate(ang * .4); g.fillStyle = '#c7ced5'; g.beginPath(); g.arc(0, 0, tr, 0, TAU); g.fill(); g.fillStyle = Theme.css('--canvas'); g.beginPath(); g.arc(0, 0, tr * c.Ri / c.R, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; for (let q = 0; q < 6; q++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(q) * tr, Math.sin(q) * tr); g.stroke(); } g.restore();
      g.strokeStyle = Theme.css('--acc'); g.lineWidth = 3; g.beginPath(); g.arc(tx, ty, tr * p.X / c.R, -0.3, 0.3); g.stroke(); g.lineWidth = 1; label('Bàn quay (nhìn trên)', tx - tr, ty + tr + 18);
    }
    // sparks + coolant
    if (this.playing && contact.length) { const dir = contact[0][2] ?? -1; for (let q = 0; q < 7; q++) this.sparks.push({ x: contact[0][0], y: contact[0][1], vx: dir * (Math.random() * 4 + 2), vy: (dir < 0 ? -1 : 1) * Math.random() * 1.5 - .5, l: 1 }); }
    this.sparks = this.sparks.filter(sp => (sp.l -= .05) > 0); this.sparks.forEach(sp => { sp.x += sp.vx; sp.y += sp.vy; sp.vy += .25; g.fillStyle = `rgba(255,${150 + 100 * sp.l | 0},60,${sp.l})`; g.fillRect(sp.x, sp.y, 2, 2); });
    if (p.cool && contact.length) { g.strokeStyle = 'rgba(80,180,255,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(contact[0][0] + 50, contact[0][1] - 60); g.quadraticCurveTo(contact[0][0] + 20, contact[0][1] - 40, contact[0][0] + 4, contact[0][1] - 2); g.stroke(); g.lineWidth = 1; }
    // macro line + vars
    const s2 = this.sim, ln = $('#gLine'); if (ln && s2) { const lines = this.cfg().macro.split('\n'), i = p.line ?? 0; ln.innerHTML = [i - 1, i, i + 1].map(q => q >= 0 && q < lines.length ? `<${q === i ? 'b' : 'span'}>${String(q + 1).padStart(3)}  ${esc(lines[q])}</${q === i ? 'b' : 'span'}>` : '').join(''); }
    const gv = $('#gVars'); if (gv && p.vars) gv.innerHTML = Object.entries(p.vars).map(([k, v]) => `<span><i>#${k}</i>${fmt(v, 4)}</span>`).join('');
    const pos = $('#gPos'); if (pos && s2 && document.activeElement !== pos) { const cur = (s2.cum[s2.i - 1] || 0) + ((s2.cum[s2.i] || 0) - (s2.cum[s2.i - 1] || 0)) * s2.u; pos.value = Math.round(cur / Math.max(s2.total, 1e-9) * 1000); }
    if (this.playing) this.stats();
  },
  stats() {
    const s = this.sim, el = $('#gStat'); if (!el || !s) return; const p = this.pos(), c = this.cfg();
    el.innerHTML = `<div><b>${fmt(s.total, 1)}′</b><small>Thời gian chu trình</small></div><div><b>${fmt((s.wheelD ?? c.D), 2)}</b><small>${LANG === "en" ? `Current wheel Ø · dressed ${s.dressCount || 0}×` : `Ø đá hiện tại · sửa ${s.dressCount || 0} lần`}</small></div><div><b>${this.type === 'surface' || this.type === 'vertical' ? fmt(-Math.min(p.Z, 0), 3) : fmt(p.X, 3)}</b><small>${this.type === 'surface' || this.type === 'vertical' ? 'Độ sâu đã mài (mm)' : 'Đường kính hiện tại'}</small></div><div><b>${s.moves.length}</b><small>Khối lệnh đã chạy</small></div>`;
  },
  profileSvg() {
    const c = this.cfg(), d = c.dress, el = $('#gProf'); if (!el) return; const W = 220, H = 90, w = 120, x0 = 50, y0 = 18, r = clamp(d.R * 4, 2, 40), a = d.ang * DEG;
    let path = `M${x0} ${y0} L${x0 + w} ${y0} `;
    if (d.profile === 'flat') path += `L${x0 + w} ${y0 + 50} L${x0} ${y0 + 50}Z`;
    if (d.profile === 'radius') path += `L${x0 + w} ${y0 + 50 - r} A${r} ${r} 0 0 1 ${x0 + w - r} ${y0 + 50} L${x0} ${y0 + 50}Z`;
    if (d.profile === 'radius2') path += `L${x0 + w} ${y0 + 50 - r} A${r} ${r} 0 0 1 ${x0 + w - r} ${y0 + 50} L${x0 + r} ${y0 + 50} A${r} ${r} 0 0 1 ${x0} ${y0 + 50 - r}Z`;
    if (d.profile === 'angle') { const dx = Math.min(w * .8, 50 / Math.tan(Math.max(a, .1))); path += `L${x0 + w} ${y0 + 50} L${x0 + dx} ${y0 + 50}Z`.replace(`L${x0 + w} ${y0 + 50} L${x0 + dx}`, `L${x0 + w} ${y0 + 50} L${x0 + dx}`); path = `M${x0} ${y0} L${x0 + w} ${y0} L${x0 + w} ${y0 + 50} L${x0 + dx} ${y0 + 50} L${x0} ${y0 + 50 - Math.min(50, dx * Math.tan(a))}Z`; }
    if (d.profile === 'vee') path = `M${x0} ${y0} L${x0 + w} ${y0} L${x0 + w} ${y0 + 20} L${x0 + w / 2} ${y0 + 20 + Math.min(40, w / 2 / Math.tan(Math.max(a, .2)))} L${x0} ${y0 + 20}Z`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:360px"><path d="${path}" fill="${(WHEELS.find(x => x.id === c.wheel) || WHEELS[0]).col}" stroke="var(--ink)" stroke-width=".8"/><path d="M${x0 + w + 18} ${y0 + 62} l-8 -12 l16 0z" fill="#e8eef4"><animateTransform attributeName="transform" type="translate" values="0 0;${-w - 26} 0;0 0" dur="2.4s" repeatCount="indefinite"/></path><text x="4" y="${H - 4}" style="font:600 9px var(--font);fill:var(--mut)">Biên dạng mặt đá · kim cương sửa đá chạy ngang</text></svg>`;
  }
};
PAGES.grind = { hint: 'Mài phẳng / tròn ngoài / lỗ / đứng — macro sửa được, sửa đá, mô phỏng', render: el => Grind.render(el), leave: () => Grind.stop() };
// ---------- isometric machine scenes (Mài · 3D view) ----------
Object.assign(Grind, {
  iso3: true,
  drawIso(g, w, h, s, c, p, wh, ang, contact) {
    const S = ISO.scene(), pink = wh.col || '#e39ab1', blue = '#3a5bd0', blue2 = '#2f4cb4', base = '#d8d2c2', steel = '#c9d0d7', grey = '#8f98a3', guard = '#ebe5d6';
    const prog = s ? ((s.cum[s.i - 1] || 0) + ((s.cum[s.i] || 0) - (s.cum[s.i - 1] || 0)) * s.u) / Math.max(s.total, 1e-9) * 100 : 0;
    let legend = '', chip = '', cpt = null;
    if (this.type === 'surface') {
      const L = c.L, W = c.W, H = c.H, R = (s?.wheelD || c.D) / 2, Wd = c.Wd, tx = -(p.X - L / 2) * 0.6;
      ISO.box(S, -L * 1.1, -W * 1.6 - 60, -70, L * 2.1, W * 2.4, -55, base);
      ISO.box(S, -L * 0.5, -W * 1.6 - 50, -55, L * 1.5, -W * 1.6 + 10, H + R * 2.4, blue2); // column
      ISO.box(S, tx - L * 0.7, -W * 0.7, -55, tx + L * 1.7, W * 1.7, -28, blue); // table (X)
      ISO.box(S, tx - L * 0.25, -W * 0.3, -28, tx + L * 1.25, W * 1.3, -2, grey); // magnetic chuck
      for (let q = 1; q < 7; q++) ISO.box(S, tx - L * 0.25 + q * L * 1.5 / 7 - 1, -W * 0.3, -2.4, tx - L * 0.25 + q * L * 1.5 / 7 + 1, W * 1.3, -2, '#5d6670');
      ISO.box(S, tx, 0, 0, tx + L, W, H, steel);
      const gy = clamp(p.Y, 0, W); if (s && s.maxDepth > 0) ISO.add(S, [[tx, 0, H + .1], [tx + L, 0, H + .1], [tx + L, gy, H + .1], [tx, gy, H + .1]], '#9cb6e0', { bias: .5 });
      const wz = H + R + Math.max(p.Z, -2) * 4, wy = clamp(p.Y, -Wd, W + Wd), wx = L / 2;
      ISO.cyl(S, 'y', [wx, wy - Wd / 2, wz], Wd, R, pink, { stripe: 10, rot: ang, ri: R * 0.18, inner: '#555' });
      ISO.cyl(S, 'y', [wx, wy - Wd / 2 - 4, wz], Wd + 8, R + 10, guard, { ri: R + 6, cut: [Math.PI / 2 + .25, Math.PI * 1.5 - .25], seg: 32 });
      ISO.box(S, wx - R * 0.45, -W * 1.6 + 10, wz - R * 0.35, wx + R * 0.45, wy - Wd / 2 - 6, wz + R * 0.5, blue); // wheelhead
      ISO.arrow(S, [-L * 0.4, W * 2.0, -55], [L * 1.4, W * 2.0, -55], '#e5484d', true);
      ISO.arrow(S, [wx + R + 20, wy - 25, wz], [wx + R + 20, wy + 25, wz], '#3ddc97', false);
      ISO.arrow(S, [wx - R - 20, wy, wz + 30], [wx - R - 20, wy, wz - 10], '#8b5cf6', false);
      cpt = [wx, wy, H]; legend = 'Bàn chạy X (đỏ) · bước ngang Y (xanh) · ăn xuống Z (tím)'; chip = `Mài phẳng · Y ${fmt(gy, 1)} / ${W} · ${fmt(prog, 0)}%`;
    } else if (this.type === 'cyl') {
      const L = c.L, D0 = c.D0, cur = clamp(Math.min(p.X, D0), 1, D0), R = Math.min((s?.wheelD || c.D) / 2, Math.max(D0 * 1.3, 55)), Wd = c.Wd, zc = Math.max(D0 * 0.9, 70), wx = clamp(p.Z, -Wd, L + Wd + 80);
      ISO.box(S, -170, -cur / 2 - R * 2 - 60, -25, L + 170, D0 + 90, 0, base);
      ISO.box(S, -160, -60, 0, -55, 60, zc + 55, blue); ISO.cyl(S, 'x', [-55, 0, zc], 14, D0 * 0.75, grey, { stripe: 12, rot: ang });
      ISO.cyl(S, 'x', [-41, 0, zc], 41, Math.min(D0 * 0.35, 18), '#7f8892');
      ISO.cyl(S, 'x', [0, 0, zc], L, cur / 2, steel, { stripe: 14, rot: ang * 2 });
      ISO.cyl(S, 'x', [L, 0, zc], 40, 10, '#7f8892'); ISO.box(S, L + 40, -45, 0, L + 125, 45, zc + 35, blue);
      const wy = -(cur / 2 + R);
      ISO.box(S, wx - Wd / 2 - 30, wy - R * 0.55 - 40, 0, wx + Wd / 2 + 30, wy - R * 0.4, zc + R * 0.3, blue2);
      ISO.cyl(S, 'x', [wx - Wd / 2, wy, zc], Wd, R, pink, { stripe: 12, rot: -ang * 1.5, ri: R * 0.2, inner: '#555' });
      ISO.cyl(S, 'x', [wx - Wd / 2 - 5, wy, zc], Wd + 10, R + 12, guard, { ri: R + 7, cut: [Math.PI * 1.5 + .3, Math.PI / 2 - .3], seg: 32 });
      ISO.arrow(S, [-20, D0 + 70, 0], [L + 20, D0 + 70, 0], '#8b5cf6', true);
      ISO.arrow(S, [wx, wy - R - 40, zc + R + 20], [wx, wy - R - 10, zc + R], '#e5484d', false);
      ISO.arc(S, [-30, 0, zc], D0 * 0.55, 0.3, 1.9, 'x', '#3ddc97');
      cpt = [wx, -cur / 2, zc]; legend = 'Phôi quay (xanh) · bàn chạy dọc Z (tím) · ăn vào X (đỏ)'; chip = `Mài tròn ngoài · Ø ${fmt(cur, 3)} · ${fmt(prog, 0)}%`;
    } else if (this.type === 'internal') {
      const L = c.L, OD = c.OD, cur = clamp(Math.max(p.X, c.D0), 1, OD - 2), R = Math.min((s?.wheelD || c.D) / 2, cur / 2 - 0.5), Wd = Math.min(c.Wd, L), zc = OD * 0.9 + 20, x0 = 0;
      ISO.box(S, -150, -OD * 1.1, -20, L + 260, OD * 1.1, 0, base);
      ISO.box(S, -140, -OD * 0.9, 0, -55, OD * 0.9, zc + OD * 0.75, blue); ISO.cyl(S, 'x', [-55, 0, zc], 45, OD * 0.78, '#6f7882', { stripe: 3, rot: ang });
      ISO.cyl(S, 'x', [x0 - 10, 0, zc], L + 10, OD / 2, steel, { ri: cur / 2, cut: [0.02, Math.PI / 2 - .02], stripe: 16, rot: ang * 2, inner: '#aab3bc' });
      const wxs = x0 + L - p.Z - Wd / 2, wy = -(cur / 2 - R) * 0.98;
      ISO.cyl(S, 'x', [wxs, wy, zc], Wd, R, pink, { stripe: 8, rot: -ang * 2, seg: 28 });
      ISO.cyl(S, 'x', [wxs + Wd, wy, zc], 150, Math.max(R * 0.45, 2.5), '#9aa4ae', { seg: 20 });
      ISO.box(S, wxs + Wd + 150, wy - 28, zc - 28, wxs + Wd + 215, wy + 28, zc + 28, blue);
      ISO.arrow(S, [L + 60, OD + 10, 0], [L + 170, OD + 10, 0], '#8b5cf6', true);
      ISO.arc(S, [-70, 0, zc], OD * 0.95, 0.4, 2, 'x', '#3ddc97');
      cpt = [wxs + Wd / 2, -cur / 2, zc]; legend = 'Cắt 1/4 để thấy lỗ · đá nhỏ trên cần dài'; chip = `Mài lỗ · Ø ${fmt(cur, 3)} · ${fmt(prog, 0)}%`;
    } else {
      const Rr = c.R, Ri = c.Ri, H = c.H, rw = Math.min((s?.wheelD || c.D) / 2, Rr * 0.42), Wd = Math.min(c.Wd, 40), wx = clamp(p.X, Ri, Rr), wz = H + Math.max(p.Z, 0);
      ISO.box(S, -Rr * 1.9, -Rr * 1.9, -55, Rr * 1.9, Rr * 1.9, -38, base);
      ISO.cyl(S, 'z', [0, 0, -38], 38, Rr * 1.25, grey, { stripe: 16, rot: ang * 0.4, seg: 56 });
      ISO.cyl(S, 'z', [0, 0, 0], H, Rr, steel, { ri: Ri, cut: [0.02, Math.PI / 2 - .02], seg: 56, stripe: 18, rot: ang * 0.4, inner: '#aab3bc' });
      ISO.cyl(S, 'z', [wx * 0.35, -wx * 0.35, wz], Wd, rw, pink, { stripe: 8, rot: ang, seg: 32 });
      ISO.cyl(S, 'z', [wx * 0.35, -wx * 0.35, wz + Wd], 70, rw * 0.18, '#7f8892', { seg: 16 });
      ISO.box(S, wx * 0.35 - rw * 0.8, -wx * 0.35 - rw * 0.8, wz + Wd + 70, wx * 0.35 + rw * 0.8, -wx * 0.35 + rw * 0.8, wz + Wd + 70 + rw * 0.9, blue);
      ISO.arc(S, [0, 0, -38], Rr * 1.32, 0.6, 2.6, 'z', '#3ddc97');
      ISO.arrow(S, [wx * 0.35 + rw + 18, -wx * 0.35, wz + 40], [wx * 0.35 + rw + 18, -wx * 0.35, wz + 5], '#8b5cf6', false);
      ISO.arrow(S, [wx * 0.35 - rw - 30, -wx * 0.35 - 20, wz + Wd / 2], [wx * 0.35 - rw - 5, -wx * 0.35, wz + Wd / 2], '#e5484d', false);
      cpt = [wx * 0.35, -wx * 0.35, H]; legend = 'Bàn quay (xanh) · đá lên xuống (tím) · ăn vào (đỏ) · cắt 1/4 thấy lỗ'; chip = `Mài đứng · bàn quay ${c.crpm || 30} v/ph · ${fmt(prog, 0)}%`;
    }
    const key = this.type + JSON.stringify([c.L, c.W, c.H, c.D0, c.OD, c.R, c.Ri, c.D, c.Wd]);
    if (this._fitKey !== key || this._fitW !== w) { this._fit = null; this._fitKey = key; this._fitW = w; }
    const r = ISO.draw(g, S, w, h, this._fit); this._fit = r.fit;
    if (cpt && p.t === 'feed') contact.push(r.T(cpt));
    g.font = '500 12px "Be Vietnam Pro",sans-serif'; g.fillStyle = '#5b6672'; g.fillText(L(legend), 12, 18);
    g.font = '700 13px "Be Vietnam Pro",sans-serif'; const cw = g.measureText(chip).width + 22; g.fillStyle = 'rgba(20,24,28,.86)'; g.beginPath(); g.roundRect ? g.roundRect(10, h - 38, cw, 28, 9) : g.rect(10, h - 38, cw, 28); g.fill(); g.fillStyle = '#ff9a4d'; g.fillText(chip, 21, h - 19);
  }
});
