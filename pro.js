// EasyCAM — tolerances from the drawing, OP1/OP2 flip setups, learning from NC files, G-code simulation
'use strict';
// ---------- 2) tolerances read from PDF text ----------
const TOL = {
  FITS: { H6: [0, 0.016], H7: [0, 0.025], H8: [0, 0.039], h6: [-0.016, 0], h7: [-0.025, 0], g6: [-0.025, -0.009], k6: [0.002, 0.018], m6: [0.009, 0.025], n6: [0.017, 0.033], p6: [0.026, 0.042], f7: [-0.05, -0.02], js6: [-0.008, 0.008] }, // mm, typical for Ø6–30
  parse(texts, inch, toMM) {
    const num = s => { const m = /^(?:\d+X\s*)?[ØR⌀]?\s*(\d*\.\d+|\d+)/i.exec(s.trim()); return m ? +m[1] : null; }, out = [], gen = {};
    const all = texts.map(t => ({ ...t, s: t.s.replace(/\s+/g, ' ') }));
    all.forEach(t => { const g = /^(X{1,4})\s*=\s*±?\s*(\.\d+|\d+\.\d*)/i.exec(t.s); if (g) gen[g[1].toLowerCase()] = +g[2]; });
    all.forEach((t, i) => {
      let band = null, fit = null, m;
      if ((m = /±\s*(\d*\.\d+|\d+)/.exec(t.s))) band = [-+m[1], +m[1]];
      else if ((m = /\+\s*(\d*\.\d+|\d+)\s*\/?\s*-\s*(\d*\.\d+|\d+)/.exec(t.s))) band = [-+m[2], +m[1]];
      else if ((m = /\b([A-Ha-h]|js|JS)\s?([5-9])\b/.exec(t.s)) && /\d/.test(t.s)) fit = m[1] + m[2];
      if (!band && !fit) return;
      let nom = num(t.s); if (nom == null || /^[±+-]/.test(t.s.trim())) { const near = all.filter(u => u !== t && num(u.s) != null && Math.abs(u.y - t.y) < 0.12 && u.x <= t.x + 0.05 && t.x - u.x < 1.2).sort((a, b) => b.x - a.x)[0]; nom = near ? num(near.s) : null; }
      if (nom == null) return;
      const dia = /[Ø⌀]/.test(t.s) || all.some(u => /[Ø⌀]/.test(u.s) && Math.abs(u.y - t.y) < 0.12 && Math.abs(u.x - t.x) < 1.2);
      const nomMM = inch ? nom * 25.4 : nom; if (fit && this.FITS[fit]) band = this.FITS[fit].map(v => inch ? v / 25.4 : v);
      const bandMM = band ? band.map(v => inch ? v * 25.4 : v) : null, width = bandMM ? bandMM[1] - bandMM[0] : 0.1;
      out.push({ text: t.s, nom, nomMM, dia, fit, band, bandMM, tight: width <= 0.051 || !!fit, x: t.x, y: t.y });
    });
    return { list: out, gen };
  },
  forHole(dMM) { return (P.tols?.list || []).filter(t => Math.abs(t.nomMM - dMM) < Math.max(0.03, dMM * 0.004)).sort((a, b) => (a.bandMM?.[1] - a.bandMM?.[0]) - (b.bandMM?.[1] - b.bandMM?.[0]))[0] || null; },
  txt(t) { if (!t) return ''; return t.fit ? t.fit : t.band ? (Math.abs(t.band[0] + t.band[1]) < 1e-9 ? '±' + fmt(t.band[1], 4) : `+${fmt(t.band[1], 4)}/${fmt(t.band[0], 4)}`) : ''; },
  cardHTML() {
    const T = P.tols; if (!T || (!T.list.length && !Object.keys(T.gen || {}).length)) return '<p class="empty">Chưa có dung sai — nhập bản vẽ PDF để app đọc dung sai.</p>';
    const g = T.gen || {}, tight = T.list.filter(t => t.tight);
    return `${Object.keys(g).length ? `<p class="hint" style="margin:0 0 6px">Dung sai chung (khung tên): ${Object.entries(g).map(([k, v]) => `${k.toUpperCase()} = ±${v}`).join(' · ')}</p>` : ''}
      ${T.list.length ? `<div class="feats">${T.list.map(t => `<div class="feat"><i class="dot" style="background:${t.tight ? '#e5484d' : '#3ddc97'}"></i><span>${t.dia ? 'Ø' : ''}${esc(String(t.nom))} ${esc(this.txt(t))}<small>${t.tight ? 'Dung sai chặt → thêm bước tinh' : 'Thường'} · “${esc(t.text)}”</small></span></div>`).join('')}</div>` : '<p class="hint">Không có kích thước dung sai riêng — dùng dung sai chung.</p>'}
      ${tight.length ? `<button class="btn sm" id="tolApply" style="margin-top:8px">${icon('check')}Thêm bước tinh theo dung sai</button>` : ''}`;
  },
  apply() { // tight holes → finishing bore; tight linear → leave stock + finishing contour
    const s = CAMX.setup(); if (s.kind === 'turn') return; let n = 0;
    editSec('Bước tinh theo dung sai', ['setups'], () => {
      const T = P.tols?.list || [], tightLin = T.some(t => t.tight && !t.dia);
      CAMSEL.find().filter(f => /hole|bigHole|tapped/.test(f.type)).forEach(f => { const e = Doc.get(f.ids[0]); const d = e?.r ? e.r * 2 : 0, tl = this.forHole(d); if (!tl || !tl.tight) return; if (s.ops.some(o => o.kind === 'bore' && o.picks?.ids?.join() === f.ids.join())) return; const op = newOp('bore', s); op.picks = { src: 'holes', sel: 'ids', ids: f.ids }; op.name = `Phay lỗ tinh Ø${fmt(tl.nom, 4)} ${this.txt(tl)}`; op.stl = 0; s.ops.push(op); n++; });
      if (tightLin) s.ops.filter(o => ['pocket', 'adaptive', 'contour'].includes(o.kind) && !o._tolDone && !o.name.includes('tinh')).forEach(o => { o.stl = 0.15; o._tolDone = true; const f = clone(o); f.id = uid('o'); f.kind = 'contour'; f.name = o.name + ' · tinh'; f.stl = 0; f.stepdown = 99; f.side = o.kind === 'contour' ? (o.side || 'auto') : 'inside'; delete f._tolDone; s.ops.splice(s.ops.indexOf(o) + 1, 0, f); n++; });
    });
    CAM.genAll(); UI.rightCards(); CAMV.build(); toast(n ? `Đã thêm ${n} bước tinh theo dung sai` : 'Không có gì cần thêm', n ? 'ok' : 'info');
  }
};
// ---------- 3) OP1 / OP2: flip the part ----------
const FLIP = {
  need(s) {
    if (!s || s.kind === 'turn' || s.flip || P.setups.some(x => x.flip)) return null; const why = [];
    if (+s.stock.bot > 0) why.push(`dư đáy ${s.stock.bot} mm`);
    try { s.ops.filter(o => o.on && ['contour', 'chamfer2d'].includes(o.kind) && (o.picks?.sel === 'outer' || o.picks?.sel === 'all' || !o.picks?.sel)).forEach(o => { const H = CAMX.H(o, s); if (H.bot > H.m.z0 + 0.05) why.push(`biên ngoài dừng cách đáy ${fmt(H.bot - H.m.z0, 2)} mm (chừa chỗ kẹp)`); }); } catch (e) { }
    return why.length ? [...new Set(why)] : null;
  },
  make(s1) {
    s1 = s1 || CAMX.setup(); const s2 = clone(s1); s2.id = uid('s'); s2.name = 'OP2 · Lật mặt'; s2.flip = true; s2.wcs = s1.wcs === 'G54' ? 'G55' : 'G54';
    s2.stock = { ...s1.stock, top: +s1.stock.bot || 0, bot: +s1.stock.top || 0 }; s2.ops = [];
    const skin = Math.max((+s1.fixture.grip || 5) + 1, 1);
    const f = newOp('face', s2); f.name = 'OP2 · Phay mặt đáy'; s2.ops.push(f);
    const c = newOp('contour', s2); c.name = 'OP2 · Biên ngoài phần chừa kẹp'; c.picks = { src: 'loops', sel: 'outer' }; c.bot = { ref: 'mt', off: -skin }; s2.ops.push(c);
    const ch = newOp('chamfer2d', s2); ch.name = 'OP2 · Vát cạnh đáy'; s2.ops.push(ch);
    editSec('Tạo OP2', ['setups'], () => { const i = P.setups.indexOf(s1); P.setups.splice(i + 1, 0, s2); P.cs = s2.id; });
    CAM.genAll(s2); CAMV.selOp = null; UI.setWs('cam'); toast('Đã tạo OP2 (lật mặt) · ' + s2.wcs + ' · hình được lật quanh trục X', 'ok', 4500); return s2;
  },
  mirror(setup, pts) { const m = CAMX.model(setup), c = m.y0 + m.y1; return pts.map(p => ({ ...p, y: c - p.y })).reverse(); },
  html(s) {
    if (s.kind === 'turn') return '';
    if (s.flip) return `<div class="note" style="margin:6px 0">${icon('info')}<span><b>OP2 · lật mặt:</b> hình 2D được lật quanh trục X khi tạo đường chạy dao. Gốc ${s.wcs}. Rà lại chiều cao phôi sau OP1.</span></div>`;
    const w = this.need(s); return w ? `<div class="note" style="margin:6px 0">${icon('warn')}<span>Cần OP2 (lật mặt): ${esc(w.join(' · '))}.</span></div><button class="btn sm" data-act2="mkop2" style="margin-bottom:6px">${icon('setup')}Tạo OP2 (lật mặt)</button>` : `<button class="btn ghost sm" data-act2="mkop2" style="margin-bottom:6px">${icon('setup')}Tạo OP2 (lật mặt)</button>`;
  }
};
// ---------- 5) G-code interpreter (Fanuc/Haas/Siemens-ish) ----------
const GCODE = {
  parse(text, o = {}) {
    const moves = [], errs = [], warn = [], tools = new Set(); let inch = /\bG20\b/.test(text) && !/\bG21\b/.test(text.split(/\bG20\b/)[0] || ''), abs = true, plane = 17, mode = 0, F = 0, S = 0, T = null, ret = 'G98', R = null, Q = 0, cyc = null, cs = 'G54';
    const pos = { x: 0, y: 0, z: o.startZ ?? 50 }; let k = inch ? 25.4 : 1; const lines = text.split(/\r?\n/);
    const push = (t, x, y, z, line) => moves.push({ t, x, y, z, f: F * (t ? k : 1), line, T });
    lines.forEach((raw, li) => {
      if (/\b(CYCLE\d+|POCKET\d|SLOT\d|LONGHOLE|HOLES\d|MCALL|CALL)\b/i.test(raw)) { warn.push(`Dòng ${li + 1}: chu trình Siemens không mô phỏng được: ${raw.trim().slice(0, 40)}`); return; }
      let s = raw.replace(/\(.*?\)|;.*$/g, '').toUpperCase().trim(); if (!s || /^%|^O\d+|^:/.test(s)) return;
      if (/^[A-Z_]+\s*\(|=|^T="|^MSG|^DEF|^R\d+=|IF |WHILE|GOTO|^N?\d*\s*#/.test(s) && !/^N?\d*\s*[GMXYZ]/.test(s)) { if (/T="/.test(raw.toUpperCase())) tools.add(raw.match(/T="([^"]+)"/i)[1]); if (/CYCLE|POCKET|SLOT|WHILE|#/.test(s)) warn.push(`Dòng ${li + 1}: lệnh chu trình / macro không mô phỏng được: ${raw.trim().slice(0, 40)}`); return; }
      const words = [...s.matchAll(/([A-Z])\s*([-+]?\d*\.?\d+)/g)].map(m => [m[1], +m[2]]); if (!words.length) { errs.push(`Dòng ${li + 1}: không hiểu “${raw.trim().slice(0, 40)}”`); return; }
      const W = {}; const gs = []; words.forEach(([a, v]) => { if (a === 'G') gs.push(v); else if (a === 'M') (W.M ||= []).push(v); else W[a] = v; });
      gs.forEach(g => { if (g === 20) { inch = true; k = 25.4; } else if (g === 21) { inch = false; k = 1; } else if (g === 90) abs = true; else if (g === 91) abs = false; else if ([17, 18, 19].includes(g)) plane = g; else if ([0, 1, 2, 3].includes(g)) { mode = g; cyc = null; } else if ([81, 82, 83, 73, 84, 85, 86, 89, 76].includes(g)) { cyc = g; mode = 'c'; } else if (g === 80) { cyc = null; mode = 0; } else if (g === 98 || g === 99) ret = 'G' + g; else if (g >= 54 && g <= 59) cs = 'G' + g; else if (g === 28 || g === 53) { pos.z = o.startZ ?? 50; push(0, pos.x, pos.y, pos.z, li); W._skip = true; } else if (![40, 41, 42, 43, 49, 94, 95, 96, 97, 15, 64, 61, 5, 187, 50, 10, 4].includes(Math.floor(g))) warn.push(`Dòng ${li + 1}: G${g} bỏ qua`); });
      if (W.F != null) F = W.F; if (W.S != null) S = W.S; if (W.T != null) { T = W.T; tools.add('T' + W.T); } if (W.R != null && cyc) R = W.R * k; if (W.Q != null) Q = W.Q * k;
      if (W._skip) return;
      const nx = W.X != null ? (abs ? W.X * k : pos.x + W.X * k) : pos.x, ny = W.Y != null ? (abs ? W.Y * k : pos.y + W.Y * k) : pos.y, nz = W.Z != null ? (abs ? W.Z * k : pos.z + W.Z * k) : pos.z, has = W.X != null || W.Y != null || W.Z != null;
      if (!has) return;
      if (mode === 'c' && cyc) { // canned drilling cycle at XY
        const zr = R ?? pos.z, zb = nz; push(0, nx, ny, pos.z, li); push(0, nx, ny, zr, li);
        if (cyc === 83 || cyc === 73) { let z = zr; while (z > zb + 1e-6) { z = Math.max(zb, z - (Q || (zr - zb))); push(2, nx, ny, z, li); if (cyc === 83 && z > zb) push(0, nx, ny, zr, li); } } else push(2, nx, ny, zb, li);
        push(0, nx, ny, ret === 'G98' ? pos.z : zr, li); pos.x = nx; pos.y = ny; return;
      }
      if (mode === 2 || mode === 3) { // arcs in XY (G17)
        const sx = pos.x, sy = pos.y; let cx, cy;
        if (W.I != null || W.J != null) { cx = sx + (W.I || 0) * k; cy = sy + (W.J || 0) * k; }
        else if (W.R != null) { const r = W.R * k, dx = nx - sx, dy = ny - sy, d = Math.hypot(dx, dy); if (d < 1e-9 || d > 2 * Math.abs(r) + 1e-6) { errs.push(`Dòng ${li + 1}: bán kính cung không hợp lệ`); push(1, nx, ny, nz, li); Object.assign(pos, { x: nx, y: ny, z: nz }); return; } const h = Math.sqrt(Math.max(0, r * r - d * d / 4)) * ((mode === 2) === (r > 0) ? -1 : 1); cx = sx + dx / 2 - dy / d * h; cy = sy + dy / 2 + dx / d * h; }
        else { errs.push(`Dòng ${li + 1}: cung thiếu I/J hoặc R`); return; }
        const r = Math.hypot(sx - cx, sy - cy), a0 = Math.atan2(sy - cy, sx - cx); let a1 = Math.atan2(ny - cy, nx - cx), sw = a1 - a0;
        if (mode === 3 && sw <= 1e-9) sw += TAU; if (mode === 2 && sw >= -1e-9) sw -= TAU; if (Math.hypot(nx - sx, ny - sy) < 1e-7) sw = mode === 3 ? TAU : -TAU;
        if (Math.abs(Math.hypot(nx - cx, ny - cy) - r) > Math.max(0.02, r * 0.002)) warn.push(`Dòng ${li + 1}: điểm cuối cung lệch bán kính ${fmt(Math.abs(Math.hypot(nx - cx, ny - cy) - r), 3)} mm`);
        const n = Math.max(4, Math.ceil(Math.abs(sw) * r / 0.5)); for (let q = 1; q <= n; q++) { const a = a0 + sw * q / n; push(1, cx + r * Math.cos(a), cy + r * Math.sin(a), pos.z + (nz - pos.z) * q / n, li); }
      } else push(mode === 0 ? 0 : (nz < pos.z && nx === pos.x && ny === pos.y ? 2 : 1), nx, ny, nz, li);
      Object.assign(pos, { x: nx, y: ny, z: nz });
      if (mode === 1 && !F) errs.push(`Dòng ${li + 1}: G1 không có tốc độ tiến F`);
    });
    return { moves, errs, warn: [...new Set(warn)].slice(0, 30), tools: [...tools], inch };
  }
};
// G-code as an operation: simulates, collision-checks and prints in the setup sheet like any other op
OPK.ncfile = { n: 'G-code program', vi: 'Chạy G-code', ic: 'nc', g: '2d', tools: Object.keys(TOOL_TYPES).filter(t => !LATHE_TYPES.includes(t)) };
GEN.ncfile = function (op, T, H) {
  if (!op.code || !op.code.trim()) R('dán chương trình G-code vào nguyên công này');
  const setup = CAM._gs || CAMX.setup(), O = CAMX.origin(setup), r = GCODE.parse(op.code, { startZ: H.clear - O.z }), B = new PathB(H, op);
  if (!r.moves.length) R('không có lệnh chuyển động nào' + (r.errs[0] ? ' · ' + r.errs[0] : ''));
  r.moves.forEach(m => B.push(m.t, m.x + O.x, m.y + O.y, m.z + O.z, m.f || op.feed));
  B.notes.push(`${r.moves.length} điểm · ${r.inch ? 'inch' : 'mm'}${r.tools.length ? ' · dao ' + r.tools.join(', ') : ''}`); r.errs.slice(0, 6).forEach(e => B.notes.push('⚠ ' + e)); r.warn.slice(0, 6).forEach(w => B.notes.push(w));
  const M = MACHINES[setup.machine]; if (M) { const xs = r.moves.map(m => m.x), ys = r.moves.map(m => m.y), zs = r.moves.map(m => m.z), sp = a => Math.max(...a) - Math.min(...a); if (sp(xs) > M.x || sp(ys) > M.y || sp(zs) > M.z) B.notes.push(`⚠ Vượt hành trình máy ${M.n}: ${fmt(sp(xs), 0)}×${fmt(sp(ys), 0)}×${fmt(sp(zs), 0)} mm`); }
  return B;
};
// ---------- 4) learn from NC files ----------
const NCLEARN = {
  toolDia(name, inch) {
    const s = String(name || '').toUpperCase(); let m;
    if ((m = /D\s*=\s*(\d*\.\d+|\d+)/.exec(s))) return +m[1] * (inch ? 1 : 1 / 25.4);
    if ((m = /[Ø⌀]\s*(\d*\.\d+|\d+)/.exec(s))) { const v = +m[1]; return inch || v < 3 ? v : v / 25.4; }
    if ((m = /(\d+)\/(\d+)/.exec(s))) return +m[1] / +m[2];
    if ((m = /_(\d{3,4})\b/.exec(s))) return +m[1] / 1000;
    if ((m = /(?:^|[^\d])(\.\d+)/.exec(s))) return +m[1];
    if ((m = /(\d+(?:\.\d+)?)\s*MM/.exec(s))) return +m[1] / 25.4;
    return null;
  },
  kindOf(name, cyc, lathe) { const s = String(name || '').toUpperCase(); if (lathe) return /PART|CUT.?OFF/.test(s) ? 'part' : /BOR|ID /.test(s) ? 'bore' : /THREAD/.test(s) ? 'thread' : 'turn'; if (cyc === 84 || /TAP/.test(s)) return 'tap'; if (/SPOT|CENTER/.test(s)) return 'spot'; if (/REAM/.test(s) || cyc === 85) return 'ream'; if (cyc || /DRILL/.test(s)) return 'drill'; if (/BALL/.test(s)) return 'ball'; if (/FACE|SHELL/.test(s)) return 'face'; if (/THREAD/.test(s)) return 'thread'; return 'mill'; },
  learn(text, file, material) {
    const up = text.toUpperCase(), lathe = /\bG18\b|\bG96\b|\bG99\b|T\d{4}/.test(up) && !/\bG17\b/.test(up), inch = /\bG20\b|\bG70\b/.test(up), out = [];
    const matTxt = (/(?:MATERIAL|MAT)\s*[:=-]?\s*([A-Z0-9 \-]{3,30})/.exec(up) || [])[1]?.trim() || material;
    let tool = null, name = '', S = 0, F = 0, z = 3, cyc = null, q = null, zs = [], perRev = false, css = false;
    const flush = () => { if (!tool) return; const dia = this.toolDia(name, inch) || null; const kind = this.kindOf(name, cyc, lathe); if (!S || !F) return; let sfm, ipt;
      if (lathe) { sfm = css ? (inch ? S : S * 3.2808) : (dia ? S * Math.PI * dia / 12 : null); ipt = perRev ? (inch ? F : F / 25.4) : null; }
      else { if (!dia) return; const rpm = S, Fi = inch ? F : F / 25.4; sfm = rpm * Math.PI * dia / 12; ipt = ['drill', 'spot', 'ream'].includes(kind) ? Fi / rpm : kind === 'tap' ? Fi / rpm : Fi / (rpm * (/(\d)\s*F(?:L|LUTE)?\b/.exec(name.toUpperCase())?.[1] || z)); }
      const lv = [...new Set(zs.filter(v => v < 0).map(v => +v.toFixed(4)))].sort((a, b) => b - a), steps = lv.map((v, i) => i ? lv[i - 1] - v : -v).filter(v => v > 1e-4), doc = steps.length ? steps.sort((a, b) => a - b)[Math.floor(steps.length / 2)] * (inch ? 1 : 1 / 25.4) : null;
      if (sfm && isFinite(sfm)) out.push([file, matTxt, kind, ['drill', 'spot', 'ream', 'tap'].includes(kind) ? 'drill' : /FINISH|FIN\b/.test(name.toUpperCase()) ? 'finish' : 'rough', lathe ? 0.0001 : +(dia || 0).toFixed(4), +sfm.toFixed(2), ipt ? +ipt.toFixed(5) : null, kind === 'mill' || kind === 'face' ? (doc ? +doc.toFixed(4) : null) : null, null, q ? +(q * (inch ? 1 : 1 / 25.4)).toFixed(4) : null, name.trim().slice(0, 40) || 'T' + tool, /HSS/.test(name.toUpperCase()) ? 'hss' : 'carbide', lathe ? 1 : 0, 'program']);
    };
    const toolNames = {}; text.split(/\r?\n/).forEach(l => { const m = /\(\s*T(\d+)\s*[-:= ]\s*([^)]*)\)/i.exec(l); if (m) toolNames[+m[1]] = m[2]; });
    text.split(/\r?\n/).forEach(raw => {
      const l = raw.toUpperCase(), c = (/\(([^)]*)\)/.exec(raw) || [])[1] || '';
      const tm = /\bT(\d{1,4})\b/.exec(l.replace(/\(.*?\)/g, '')) || /T="([^"]+)"/.exec(l);
      if (tm && (/M0?6\b/.test(l) || lathe || /T="/.test(l))) { flush(); tool = tm[1]; const tn = isNaN(+tm[1]) ? tm[1] : +String(tm[1]).slice(0, lathe && tm[1].length === 4 ? 2 : 4); name = toolNames[tn] || c || (isNaN(+tm[1]) ? tm[1] : ''); S = 0; F = 0; cyc = null; q = null; zs = []; }
      if (!tool && c && /DRILL|MILL|TAP|FACE|SPOT|REAM|TURN/.test(c.toUpperCase())) name = c;
      const s = l.replace(/\(.*?\)|;.*$/g, ''); let m;
      if ((m = /\bS(\d+\.?\d*)/.exec(s))) S = +m[1]; if ((m = /\bF(\d*\.?\d+)/.exec(s))) F = +m[1];
      if (/\bG96\b/.test(s)) css = true; if (/\bG97\b/.test(s)) css = false; if (/\bG95\b|\bG99\b/.test(s)) perRev = true; if (/\bG94\b|\bG98\b/.test(s) && !lathe) perRev = false;
      if ((m = /\bG(8[1-9]|73)\b/.exec(s))) cyc = +m[1]; if ((m = /\bQ(\d*\.?\d+)/.exec(s)) && cyc) q = +m[1];
      if ((m = /\bZ(-?\d*\.?\d+)/.exec(s)) && /\bG0?1\b|\bG8|\bG73/.test(s)) zs.push(+m[1]);
    });
    flush(); return out;
  },
  pick(material, re) {
    const inp = $('#fileIn'); inp.accept = ''; inp.multiple = true; inp.value = '';
    inp.onchange = async () => {
      const fs = [...inp.files]; inp.multiple = false; let rows = [];
      for (const f of fs) { try { rows = rows.concat(this.learn(await f.text(), f.name, material)); } catch (e) { console.warn(e); } }
      if (!rows.length) return toast('Không đọc được dao / S / F nào từ file NC', 'err', 4500);
      let u = []; try { u = JSON.parse(localStorage.getItem(LEARN.KEY) || '[]'); } catch (e) { } const seen = new Set(LEARN.rows().map(r => JSON.stringify(r))); const add = rows.filter(r => !seen.has(JSON.stringify(r)));
      localStorage.setItem(LEARN.KEY, JSON.stringify(u.concat(add))); LEARN._all = null; toast(`Đã học ${add.length} mẫu từ ${fs.length} file NC (${rows.length - add.length} trùng)`, 'ok', 5000); re && re();
    };
    inp.click();
  }
};
