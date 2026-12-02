// EasyCAM — collisions, project versions, setup sheet PDF, quote by quantity, 3+2 five-axis planes, offline copy
'use strict';
// ---------- collision check over the move list (independent of 3D) ----------
const COLL = {
  check(setup, list) {
    const out = [], seen = new Set(), add = (i, kind, msg) => { const m = list[i], key = m.op + kind; if (seen.has(key)) return; seen.add(key); out.push({ i, kind, msg, op: m.name }); };
    const M = MACHINES[setup.machine];
    if (setup.kind === 'turn') {
      const L = setup.stock.l, grip = +setup.fixture.grip || 15;
      list.forEach((m, i) => { if (m.x < -L + grip - 0.01 && m.z * 1 < setup.stock.d / 2 + 30) add(i, 'jaw', 'Dao chạm chấu mâm cặp (Z ' + fmt(m.x, 2) + ')'); });
      return out;
    }
    const S = CAMX.stock(setup), fx = setup.fixture || {}, jt = S.z0 + (+fx.grip || 5), jh = +fx.jawH || 40, cx = (S.x0 + S.x1) / 2, jw = Math.max(+fx.jawW || 150, S.x1 - S.x0 + 10);
    const jaws = fx.kind === 'vise' || fx.kind === 'vise2' ? [[cx - jw / 2, S.y0 - 22, cx + jw / 2, S.y0], [cx - jw / 2, S.y1, cx + jw / 2, S.y1 + 22]] : fx.kind === 'plate' ? [[S.x0 - 28, (S.y0 + S.y1) / 2 - 9, S.x0, (S.y0 + S.y1) / 2 + 9], [S.x1, (S.y0 + S.y1) / 2 - 9, S.x1 + 28, (S.y0 + S.y1) / 2 + 9]] : [];
    const jawTop = fx.kind === 'plate' ? S.z0 + 10 : jt;
    const hitBox = (x, y, r, b) => { const qx = Math.max(b[0], Math.min(x, b[2])), qy = Math.max(b[1], Math.min(y, b[3])); return Math.hypot(x - qx, y - qy) < r - 1e-6; };
    let lo = { x: 1e9, y: 1e9, z: 1e9 }, hi = { x: -1e9, y: -1e9, z: -1e9 };
    list.forEach((m, i) => {
      const T = m.T || {}, r = (+T.d || 6) / 2; ['x', 'y', 'z'].forEach(k => { lo[k] = Math.min(lo[k], m[k]); hi[k] = Math.max(hi[k], m[k]); });
      if (T.type === 'probe') return;
      if (m.z < jawTop - 1e-3 && jaws.some(b => hitBox(m.x, m.y, r, b))) add(i, 'jaw', `Dao T${T.num ?? '?'} chạm ${fx.kind === 'plate' ? 'kẹp' : 'má êtô'} tại X${fmt(m.x, 1)} Y${fmt(m.y, 1)} Z${fmt(m.z, 1)}`);
      const stick = +T.stick || ((+T.fl || (+T.d || 6) * 3) + 5), hr = (+T.hd || Math.max((+T.d || 6) * 1.6, (+T.d || 6) + 10)) / 2;
      if (m.z + stick < S.z1 - 1e-3 && m.x > S.x0 - hr && m.x < S.x1 + hr && m.y > S.y0 - hr && m.y < S.y1 + hr) add(i, 'holder', `Đầu kẹp T${T.num ?? '?'} xuống tới Z${fmt(m.z + stick, 1)} dưới mặt phôi — tăng nhô dao (cần ≥ ${fmt(S.z1 - m.z + 1, 1)} mm)`);
      if (i && m.t === 0) { const a = list[i - 1]; if (Math.max(a.z, m.z) < S.z1 - 0.05 && Math.hypot(m.x - a.x, m.y - a.y) > 0.5) { const mx = (m.x + a.x) / 2, my = (m.y + a.y) / 2; if (mx > S.x0 && mx < S.x1 && my > S.y0 && my < S.y1) add(i, 'rapid', `Chạy nhanh G0 ngang trong phôi ở Z${fmt(m.z, 2)}`); } }
    });
    if (M) [['x', M.x], ['y', M.y], ['z', M.z]].forEach(([k, tr]) => { if (tr && hi[k] - lo[k] > tr) out.push({ i: 1, kind: 'travel', msg: `Hành trình ${k.toUpperCase()} cần ${fmt(hi[k] - lo[k], 0)} mm > máy ${tr} mm`, op: M.n }); });
    return out;
  },
  html(setup) {
    const list = []; setup.ops.filter(o => o.on).forEach(op => { const r = CAM.paths.get(op.id); if (r && !r.err) r.moves.forEach(m => list.push({ ...m, T: r.T, op: op.id, name: op.name })); });
    const C = this.check(setup, list); this.last = { C, list };
    if (!list.length) return '<p class="empty">Tạo đường chạy dao trước (Tạo tất cả).</p>';
    return C.length ? `<div class="feats">${C.map((c, k) => `<button class="feat" data-coll="${k}"><i class="dot" style="background:${c.kind === 'rapid' || c.kind === 'travel' ? '#f5a524' : '#e5484d'}"></i><span>${esc(c.msg)}<small>${esc(c.op)}</small></span></button>`).join('')}</div><p class="hint">Mô phỏng tự dừng tại chỗ va chạm (tắt trong Cài đặt). Chạm dòng để mô phỏng tới đó.</p>` : `<div class="note ok">${icon('check')}<span>Không phát hiện va chạm với êtô / kẹp, đầu kẹp dao, chạy nhanh trong phôi, hành trình máy.</span></div>`;
  }
};
// ---------- project versions ----------
const Versions = {
  key: 'easycam.versions',
  list() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch (e) { return []; } },
  put(L) { try { localStorage.setItem(this.key, JSON.stringify(L)); return true; } catch (e) { toast('Hết chỗ lưu — xoá bớt phiên bản cũ', 'err', 4000); return false; } },
  save(name) { const L = this.list(); L.unshift({ id: uid('v'), name: name || ('Phiên bản ' + (L.length + 1)), t: Date.now(), ops: P.setups.reduce((a, s) => a + s.ops.length, 0), ents: P.ents.length, data: JSON.stringify(P) }); while (L.length > 20) L.pop(); if (this.put(L)) toast('Đã lưu phiên bản: ' + L[0].name, 'ok'); },
  restore(id) { const v = this.list().find(x => x.id === id); if (!v) return; this.save('Tự lưu trước khi quay lại'); try { P = JSON.parse(v.data); } catch (e) { return toast('Phiên bản hỏng', 'err'); } P.cs ||= P.setups[0].id; Doc.reindex(); History.u = []; History.r = []; changed(); CAM.paths?.clear?.(); UI.setWs(UI.ws); CAD.fit(); toast('Đã quay lại: ' + v.name, 'ok'); },
  remove(id) { this.put(this.list().filter(x => x.id !== id)); },
  html() {
    const L = this.list();
    return `<div class="row gap" style="margin-bottom:8px"><input type="text" id="verName" placeholder="Tên phiên bản (vd. Trước khi đổi dao)" style="flex:1"><button class="btn sm" id="verSave">${icon('save')}Lưu</button></div>
      ${L.length ? `<div class="list">${L.map(v => `<div class="li"><span class="nm">${esc(v.name)}<small>${new Date(v.t).toLocaleString(LANG === 'en' ? 'en-US' : 'vi-VN')} · ${v.ents} đối tượng · ${v.ops} nguyên công</small></span><button class="btn ghost sm" data-vres="${v.id}">Quay lại</button><button class="ib" data-vdel="${v.id}" title="Xoá">${icon('trash')}</button></div>`).join('')}</div>` : '<p class="empty">Chưa có phiên bản nào.</p>'}
      <p class="hint">Lưu cả bản vẽ, mô hình, dao, thiết lập và nguyên công. Giữ 20 bản gần nhất trong trình duyệt này. Quay lại sẽ tự lưu bản hiện tại trước.</p>`;
  },
  bind(el, re) {
    const sv = $('#verSave', el); if (sv) sv.onclick = () => { this.save($('#verName', el).value.trim()); re(); };
    el.querySelectorAll('[data-vres]').forEach(b => b.onclick = () => { this.restore(b.dataset.vres); re(); });
    el.querySelectorAll('[data-vdel]').forEach(b => b.onclick = () => { this.remove(b.dataset.vdel); re(); });
  }
};
// ---------- quote by quantity ----------
const Quote = {
  rows(s, stats, qtys) {
    const k = UI.costCalc(s, stats), C = k.C, prog = +(C.progMin ?? 30);
    return qtys.map(q => { q = Math.max(1, q); const setupC = C.setupMin / 60 * C.rate / q, progC = prog / 60 * C.rate / q, base = k.matC + k.mach + k.toolC + setupC + progC, per = base * (1 + C.margin / 100); return { q, per, tot: per * q, hrs: (k.cyc * q + C.setupMin) / 60, setupC: setupC + progC }; });
  },
  html(s, stats) {
    this._last = { s, stats };
    const C = UI.costCalc(s, stats).C, qs = [...new Set([1, 10, 100, Math.max(1, +C.qty || 10)])].sort((a, b) => a - b), R = this.rows(s, stats, qs), u = ' USD';
    return `<table class="tbl" style="margin-top:8px"><thead><tr><th>Số lượng</th><th>Giá 1 cái</th><th>Tổng</th><th>Giờ máy</th></tr></thead><tbody>${R.map(r => `<tr><td><b>${r.q}</b></td><td>${fmt(r.per, 2)}${u}</td><td>${fmt(r.tot, 2)}${u}</td><td>${fmt(r.hrs, 1)} h</td></tr>`).join('')}</tbody></table>
      <p class="hint">Giá 1 cái giảm khi số lượng tăng vì gá đặt và lập trình (${fmt(+(C.progMin ?? 30), 0)} phút) được chia đều.</p><button class="btn ghost sm" id="qCopy">${icon('copy')}Sao chép báo giá</button>`;
  },
  text(s, stats) { const R = this.rows(s, stats, [1, 10, 100]); return `BÁO GIÁ · ${P.name}\nVật liệu: ${MATX.cur().n}\n` + R.map(r => `${r.q} cái: ${fmt(r.per, 2)} USD/cái · tổng ${fmt(r.tot, 2)} USD`).join('\n') + '\n— EasyCAM by Đức Nguyễn'; }
};
// ---------- 3+2 five-axis work planes ----------
const PLANE = {
  FACES: { top: ['Mặt trên', 0, 0], front: ['Mặt trước', 90, 0], right: ['Mặt phải', 90, 90], back: ['Mặt sau', 90, 180], left: ['Mặt trái', 90, 270], custom: ['Tuỳ chỉnh', null, null] },
  of(setup) { const t = setup.tilt; if (!t || !t.on) return null; const F = this.FACES[t.face] || this.FACES.top; return { b: F[1] ?? (+t.b || 0), c: F[2] ?? (+t.c || 0), face: t.face }; },
  on(setup, post) {
    const n = v => { const r = (+v).toFixed(3).replace(/\.?0+$/, ''); return r.includes('.') ? r : r + '.'; }; const p = this.of(setup); if (!p || (!p.b && !p.c)) return [];
    if (post === 'siemens') return [`; MAT PHANG NGHIENG 3+2: B${n(p.b)} C${n(p.c)} - KIEM TRA CYCLE800 VOI MAY`, `CYCLE800(1,"TC1",200000,57,0,0,0,${n(p.c)},${n(p.b)},0,0,0,0,-1,100,1)`];
    if (post === 'fanuc' || post === 'haas') return [`(MAT PHANG NGHIENG 3+2: B${n(p.b)} C${n(p.c)})`, `G68.2 X0. Y0. Z0. I${n(p.c)} J${n(p.b)} K0.`, 'G53.1'];
    return [`(CANH BAO: POST NAY KHONG HO TRO 3+2 - QUAY B${n(p.b)} C${n(p.c)} BANG TAY)`];
  },
  off(setup, post) { const p = this.of(setup); if (!p || (!p.b && !p.c)) return []; return post === 'siemens' ? ['CYCLE800()'] : post === 'fanuc' || post === 'haas' ? ['G69'] : []; },
  html(setup, M) {
    if (!M || M.axes !== 5 || setup.kind === 'turn') return '';
    const t = setup.tilt || {}, p = this.of(setup), bad = p && M.b && (p.b < M.b[0] || p.b > M.b[1]);
    return `<div class="pcard" style="margin:8px 0;padding:10px"><b>${icon('cube')}Gia công 3+2 (5 trục)</b>
      <div class="form2" style="margin-top:6px"><label>Bật<select data-tilt="on"><option value="0">Không (3 trục)</option><option value="1" ${t.on ? 'selected' : ''}>Có — nghiêng bàn</option></select></label>
      <label>Mặt gia công<select data-tilt="face">${Object.entries(this.FACES).map(([k, v]) => `<option value="${k}" ${(t.face || 'top') === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label></div>
      ${t.on && t.face === 'custom' ? `<div class="form2"><label>B (°)<input type="number" step="any" data-tilt="b" value="${t.b || 0}"></label><label>C (°)<input type="number" step="any" data-tilt="c" value="${t.c || 0}"></label></div>` : ''}
      ${p ? `<p class="hint">B ${p.b}° · C ${p.c}° · giới hạn máy B ${M.b[0]}°/+${M.b[1]}°. Bản vẽ 2D là mặt nhìn thẳng vào mặt nghiêng. NC: ${{ siemens: 'CYCLE800', fanuc: 'G68.2 / G53.1', haas: 'G68.2 / G53.1' }[setup.post] || 'post chưa hỗ trợ — chỉ ghi chú'}.</p>` : ''}
      ${bad ? `<div class="note err">${icon('warn')}<span>B ${p.b}° ngoài giới hạn máy.</span></div>` : ''}</div>`;
  }
};
// ---------- setup sheet as PDF ----------
const SheetPDF = {
  async libs() {
    const B = 'https://cdnjs.cloudflare.com/ajax/libs/';
    if (!window.html2canvas) await IMP.loadScript(B + 'html2canvas/1.4.1/html2canvas.min.js');
    if (!window.jspdf) await IMP.loadScript(B + 'jspdf/2.5.1/jspdf.umd.min.js');
  },
  partSVG(s) {
    const ents = P.ents.filter(e => e.type !== 'dim' && Doc.layer(e.layer).vis); if (!ents.length || s.kind === 'turn') return '';
    const S = CAMX.stock(s), O = CAMX.origin(s), pad = 8, W = S.x1 - S.x0 + pad * 2, H = S.y1 - S.y0 + pad * 2, X = x => x - S.x0 + pad, Y = y => S.y1 - y + pad;
    const p = ents.map(e => { if (e.type === 'line') return `<line x1="${X(e.p1.x)}" y1="${Y(e.p1.y)}" x2="${X(e.p2.x)}" y2="${Y(e.p2.y)}"/>`; if (e.type === 'pline') return `<poly${e.closed ? 'gon' : 'line'} points="${e.pts.map(q => X(q.x) + ',' + Y(q.y)).join(' ')}"/>`; if (e.type === 'circle') return `<circle cx="${X(e.c.x)}" cy="${Y(e.c.y)}" r="${e.r}"/>`; if (e.type === 'arc') { const a = V.polar(e.c, e.r, e.a0), b = V.polar(e.c, e.r, e.a1); let sw = e.a1 - e.a0; while (sw < 0) sw += TAU; return `<path d="M${X(a.x)} ${Y(a.y)} A${e.r} ${e.r} 0 ${sw > Math.PI ? 1 : 0} 0 ${X(b.x)} ${Y(b.y)}"/>`; } return ''; }).join('');
    const sw = Math.max(W, H) / 300;
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-height:300px;background:#fff;border:1px solid #bbb"><rect x="${pad}" y="${pad}" width="${S.x1 - S.x0}" height="${S.y1 - S.y0}" fill="none" stroke="#999" stroke-dasharray="${sw * 4} ${sw * 3}" stroke-width="${sw}"/><g fill="none" stroke="#111" stroke-width="${sw * 1.4}">${p}</g><g stroke-width="${sw * 2.4}"><line x1="${X(O.x)}" y1="${Y(O.y)}" x2="${X(O.x) + W * .08}" y2="${Y(O.y)}" stroke="#d11"/><line x1="${X(O.x)}" y1="${Y(O.y)}" x2="${X(O.x)}" y2="${Y(O.y) - W * .08}" stroke="#090"/></g><circle cx="${X(O.x)}" cy="${Y(O.y)}" r="${sw * 4}" fill="#1d5fd1"/><text x="${X(O.x) + sw * 6}" y="${Y(O.y) + sw * 14}" font-size="${sw * 11}" font-family="monospace" font-weight="700" fill="#1d5fd1">X0 Y0</text></svg>`;
  },
  async make(html, name) {
    toast('Đang tạo PDF…', 'info');
    try { await this.libs(); } catch (e) { return toast('Tạo PDF cần mạng để tải bộ dựng — tạm dùng bản HTML.', 'err', 5000); }
    const body = html.replace(/^[\s\S]*<style>/, '').replace(/<\/style>[\s\S]*?<body>/, '§').split('§'), css = body[0].replace(/\bbody\{/g, '.ssheet{').replace(/@media print\{[^}]*\}\}?/, ''), inner = (body[1] || '').replace(/<\/body>[\s\S]*$/, '');
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff'; box.innerHTML = `<style>${css}</style><div class="ssheet" style="background:#fff">${inner}</div>`; document.body.append(box);
    try {
      const cv = await window.html2canvas(box.querySelector('.ssheet'), { scale: 2, backgroundColor: '#fff' });
      const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit: 'pt', format: 'a4' }), pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), m = 24, iw = pw - m * 2, pxPerPt = cv.width / iw, pageH = (ph - m * 2) * pxPerPt;
      for (let y = 0, pg = 0; y < cv.height; y += pageH, pg++) { const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = Math.min(pageH, cv.height - y); c2.getContext('2d').drawImage(cv, 0, -y); if (pg) pdf.addPage(); pdf.addImage(c2.toDataURL('image/jpeg', .92), 'JPEG', m, m, iw, c2.height / pxPerPt); }
      await saveFile(name, pdf.output('blob'), 'application/pdf');
    } catch (e) { console.error(e); toast('Lỗi tạo PDF: ' + e.message, 'err', 5000); } finally { box.remove(); }
  }
};
// ---------- offline copy: one self-contained HTML (3D / PDF still need internet) ----------
const Offline = {
  async make() {
    try {
      toast('Đang đóng gói bản offline…', 'info');
      let html = await (await fetch('index.html')).text();
      const srcs = [...html.matchAll(/<script src="([^":]+\.js)"><\/script>/g)].map(m => m[1]);
      for (const s of srcs) { const js = await (await fetch(s)).text(); html = html.replace(`<script src="${s}"></script>`, () => `<script>/* ${s} */\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`); }
      await saveFile('EasyCAM-offline.html', html, 'text/html');
    } catch (e) { toast('Không đóng gói được: ' + e.message, 'err', 5000); }
  }
};

document.addEventListener('click', e => { if (e.target.closest('#qCopy') && Quote._last) copyText(Quote.text(Quote._last.s, Quote._last.stats)); });
// ---------- per-machine post settings (tool call, coolant M-codes, homing, header/footer) ----------
const POSTCFG = {
  DEF: {
    dmv200: { prog: '1001', tool: 'T="{name}" D1|M6', flood: 'M8', mist: 'M7', tsc: 'M7', air: 'M7', cOff: 'M9', home: 'SUPA Z0', g43: false, preload: false, head: 'G54\nTRANS', foot: 'SUPA Z0 D0\nSUPA X0 Y0', end: 'M30', useName: true },
    dmu50: { prog: '1001', tool: 'T="{name}" D1|M6', flood: 'M8', mist: 'M7', tsc: 'M7', air: 'M7', cOff: 'M9', home: 'SUPA Z0', g43: false, preload: false, head: 'G54\nTRANS\nCYCLE800()', foot: 'SUPA Z0 D0\nSUPA X0 Y0', end: 'M30', useName: true },
    vf3ss: { prog: '1001', tool: 'T{num} M06', flood: 'M08', mist: 'M83', tsc: 'M88', air: 'M83', cOff: 'M09\nM89', home: 'G53 Z0.', g43: true, preload: true, head: 'G00 G17 G40 G49 G80 G90', foot: 'G53 Y0.', end: 'M30', useName: false },
    st30l: { prog: '2001', tool: 'T{num2}{num2}', flood: 'M08', mist: 'M08', tsc: 'M88', air: 'M08', cOff: 'M09', home: 'G53 X0.\nG53 Z0.', g43: false, preload: false, head: 'G00 G18 G40 G80 G99', foot: '', end: 'M30', useName: false },
    rx3: { prog: '1001', tool: 'T{num} M6', flood: 'M8', mist: 'M7', tsc: 'M8', air: 'M7', cOff: 'M9', home: '', g43: false, preload: false, head: '', foot: '', end: 'M30', useName: false }
  },
  get(k) { let u = {}; try { u = JSON.parse(localStorage.getItem('easycam.postcfg') || '{}')[k] || {}; } catch (e) { } return { ...(this.DEF[k] || this.DEF.rx3), ...u }; },
  set(k, v) { let all = {}; try { all = JSON.parse(localStorage.getItem('easycam.postcfg') || '{}'); } catch (e) { } all[k] = { ...(all[k] || {}), ...v }; try { localStorage.setItem('easycam.postcfg', JSON.stringify(all)); } catch (e) { } },
  reset(k) { let all = {}; try { all = JSON.parse(localStorage.getItem('easycam.postcfg') || '{}'); } catch (e) { } delete all[k]; try { localStorage.setItem('easycam.postcfg', JSON.stringify(all)); } catch (e) { } },
  toolLines(c, T, nextT) {
    const nm = ascii(T.name || ('T' + T.num)).replace(/"/g, '').slice(0, 30);
    const s = c.tool.replace(/\{num2\}/g, String(T.num).padStart(2, '0')).replace(/\{num\}/g, T.num).replace(/\{name\}/g, c.useName ? nm : 'T' + T.num).split('|');
    if (c.preload && nextT && nextT.num !== T.num) s.push(`T${nextT.num}`);
    return s;
  },
  cool(c, kind) { return kind === 'off' ? [] : (c[kind] || c.flood).split('\n'); },
  html() {
    const k = this._k || Object.keys(MACHINES)[0], c = this.get(k), M = MACHINES[k];
    const f = (key, l, w) => `<label>${l}<input type="text" data-pc="${key}" value="${esc(c[key] ?? '')}" spellcheck="false" style="font-family:var(--mono)${w ? ';width:100%' : ''}"></label>`, ta = (key, l) => `<label>${l}<textarea data-pc="${key}" rows="2" spellcheck="false" class="mac pcta">${esc(c[key] || '')}</textarea></label>`;
    return `<label>Máy<select id="pcM">${Object.entries(MACHINES).map(([kk, m]) => `<option value="${kk}" ${kk === k ? 'selected' : ''}>${esc(m.n)}</option>`).join('')}</select></label>
      <p class="hint">Post: ${POSTS[M.post]}. Dùng {num} = số dao, {num2} = 2 chữ số (T0101), {name} = tên dao; dấu | tách dòng.</p>
      <div class="form2">${f('prog', 'Số chương trình O')}${f('tool', 'Lệnh gọi dao')}${f('flood', 'Tưới tràn')}${f('mist', 'Phun sương')}${f('tsc', 'Tưới xuyên trục')}${f('air', 'Thổi khí')}${f('cOff', 'Tắt tưới')}${f('end', 'Kết thúc')}</div>
      ${ta('home', 'Về gốc sau mỗi nguyên công')}${ta('head', 'Dòng đầu chương trình')}${ta('foot', 'Dòng cuối (trước kết thúc)')}
      <div class="form2"><label>Bù dài dao G43 H<select data-pc="g43"><option value="1" ${c.g43 ? 'selected' : ''}>Có</option><option value="0" ${c.g43 ? '' : 'selected'}>Không</option></select></label><label>Gọi trước dao kế tiếp<select data-pc="preload"><option value="1" ${c.preload ? 'selected' : ''}>Có</option><option value="0" ${c.preload ? '' : 'selected'}>Không</option></select></label><label>Gọi dao bằng tên<select data-pc="useName"><option value="1" ${c.useName ? 'selected' : ''}>Có</option><option value="0" ${c.useName ? '' : 'selected'}>Không</option></select></label></div>
      <button class="btn ghost sm" id="pcReset" style="margin-top:6px">${icon('history')}Về mặc định của máy này</button>`;
  },
  bind(el, re) {
    const m = $('#pcM', el); if (!m) return; m.onchange = () => { this._k = m.value; re(); };
    el.querySelectorAll('[data-pc]').forEach(i => i.onchange = () => { const key = i.dataset.pc; this.set(this._k || m.value, { [key]: i.tagName === 'SELECT' ? i.value === '1' : i.value }); toast('Đã lưu post cho ' + MACHINES[this._k || m.value].n, 'ok'); });
    $('#pcReset', el).onclick = () => { this.reset(this._k || m.value); re(); };
  }
};
// ---------- shop-proven feeds & speeds (Chế độ cắt xưởng) ----------
const SHOP = {
  key: 'easycam.shop',
  all() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch (e) { return []; } },
  put(L) { try { localStorage.setItem(this.key, JSON.stringify(L)); } catch (e) { toast('Hết chỗ lưu', 'err'); } },
  match(kind, T, mat) {
    if (!T) return null; const L = this.all().filter(r => r.mat === mat && r.kind === kind && r.ttype === T.type && Math.abs(r.d - T.d) <= Math.max(0.05, r.d * 0.08));
    return L.sort((a, b) => (b.stars || 0) - (a.stars || 0) || b.t - a.t)[0] || null;
  },
  apply(op, T) {
    const r = this.match(op.kind, T, MATX.cur().id); if (!r) return false;
    ['rpm', 'feed', 'plunge', 'stepdown', 'stepover'].forEach(k => { if (r[k] != null && r[k] !== '') op[k] = r[k]; });
    op.shop = r.id; r.uses = (r.uses || 0) + 1; const L = this.all(); const i = L.findIndex(x => x.id === r.id); if (i >= 0) { L[i] = r; this.put(L); } return true;
  },
  save(op, stars, note) {
    const T = CAMX.tool(op.tool); if (!T) return toast('Nguyên công chưa có dao', 'err');
    const mat = MATX.cur(), L = this.all().filter(r => !(r.mat === mat.id && r.kind === op.kind && r.ttype === T.type && Math.abs(r.d - T.d) < 1e-6));
    const r = { id: uid('sf'), mat: mat.id, matN: mat.n, kind: op.kind, ttype: T.type, d: T.d, tname: T.name, rpm: op.rpm, feed: op.feed, plunge: op.plunge, stepdown: op.stepdown, stepover: op.stepover, stars: stars || 3, note: note || '', machine: CAMX.setup().machine, t: Date.now(), uses: 0 };
    L.unshift(r); this.put(L); op.shop = r.id; toast('Đã lưu chế độ cắt cho xưởng: ' + OPK[op.kind].vi + ' · ' + mat.n, 'ok');
  },
  opHTML(op) {
    const r = op.shop && this.all().find(x => x.id === op.shop);
    return `<div class="note ${r ? 'ok' : ''}" style="margin-top:10px">${icon(r ? 'check' : 'info')}<span>${r ? `Theo chế độ cắt xưởng (${'★'.repeat(r.stars || 3)}) · lưu ${new Date(r.t).toLocaleDateString()}` : 'Chạy thật thấy tốt? Lưu lại để lần sau app tự dùng cho cùng vật liệu, dao và nguyên công.'}</span></div>
      <div class="row gap wrap" style="margin-top:6px"><select id="shopStars" style="width:96px">${[5, 4, 3, 2, 1].map(n => `<option value="${n}" ${n === (r?.stars || 4) ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select><input type="text" id="shopNote" placeholder="Ghi chú (vd. êm, phoi đẹp)" style="flex:1;min-width:120px" value="${esc(r?.note || '')}"><button class="btn sm" id="shopSave">${icon('save')}Lưu cho xưởng</button></div>`;
  },
  bindOp(el, op, re) { const b = $('#shopSave', el); if (b) b.onclick = () => { this.save(op, +$('#shopStars', el).value, $('#shopNote', el).value.trim()); changed(); re(); }; },
  pageHTML() {
    const L = this.all();
    return `<section class="pcard" style="margin-top:14px"><h3>${icon('tool')}Chế độ cắt của xưởng (${L.length})</h3>
      <p class="hint">Chế độ đã chạy thật và được lưu từ thẻ nguyên công. Khi tạo nguyên công mới cùng vật liệu, loại dao, Ø dao (±8%) và loại nguyên công, app tự dùng bản có nhiều sao nhất.</p>
      ${L.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Vật liệu</th><th>Nguyên công</th><th>Dao</th><th>S</th><th>F</th><th>Xuống</th><th>Ngang</th><th>Sao</th><th>Dùng</th><th></th></tr></thead><tbody>${L.map(r => `<tr><td>${esc(r.matN)}</td><td>${esc(OPK[r.kind]?.vi || r.kind)}${r.note ? `<br><small class="mut">${esc(r.note)}</small>` : ''}</td><td>${esc(r.tname)} Ø${fmt(r.d / UK(), UK() > 1 ? 4 : 2)}</td><td>${Math.round(r.rpm || 0)}</td><td>${Math.round(r.feed || 0)}</td><td>${r.stepdown ?? ''}</td><td>${r.stepover ?? ''}</td><td>${'★'.repeat(r.stars || 3)}</td><td>${r.uses || 0}</td><td><button class="ib" data-sfdel="${r.id}" title="Xoá">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>
      <div class="row gap" style="margin-top:8px"><button class="btn ghost sm" id="sfExp">${icon('export')}Xuất JSON</button><button class="btn ghost sm" id="sfImp">${icon('import')}Nhập JSON</button></div>` : `<p class="empty">Chưa có. Mở một nguyên công ở tab CAM → thẻ Dao → “Lưu cho xưởng”.</p><button class="btn ghost sm" id="sfImp">${icon('import')}Nhập JSON</button>`}</section>`;
  },
  bindPage(el, re) {
    el.querySelectorAll('[data-sfdel]').forEach(b => b.onclick = () => { this.put(this.all().filter(r => r.id !== b.dataset.sfdel)); re(); });
    const ex = $('#sfExp', el); if (ex) ex.onclick = () => saveFile('easycam-che-do-cat-xuong.json', JSON.stringify(this.all(), null, 1), 'application/json');
    const im = $('#sfImp', el); if (im) im.onclick = () => pickFile('.json', t => { try { const a = JSON.parse(t); if (!Array.isArray(a)) throw 0; const L = this.all(), ids = new Set(L.map(x => x.id)); a.forEach(r => { if (r && r.mat && r.kind && !ids.has(r.id)) L.push(r); }); this.put(L); toast('Đã nhập ' + a.length + ' chế độ cắt', 'ok'); re(); } catch (e) { toast('File không hợp lệ', 'err'); } });
  }
};
(() => { const pg = PAGES.mat; if (!pg) return; const r0 = pg.render; pg.render = el => { r0(el); const host = el.querySelector('.pg') || el; const d = document.createElement('div'); d.innerHTML = SHOP.pageHTML() + (typeof LEARN !== 'undefined' ? LEARN.pageHTML() : ''); host.append(...d.childNodes); SHOP.bindPage(el, () => pg.render(el)); if (typeof LEARN !== 'undefined') LEARN.bindPage(el, () => pg.render(el)); }; })();
// English for machine notes
Object.assign(I18N, {
  [MACHINES.dmv200.note]: '3-axis vertical mill · 3,000 kg table · travels 2,000 × 700 × 550 mm. Spindle 12,000 rpm.',
  [MACHINES.dmu50.note]: '5-axis: swivel rotary table B −35°/+110°, C 360° · Ø630 table · 300 kg · speedMASTER 15,000 rpm (20,000 optional).',
  [MACHINES.vf3ss.note]: 'Super-Speed · 12,000 rpm direct-drive · 30+1 tools · 1219 × 457 mm table.',
  [MACHINES.rx3.note]: 'The only TRAK machine: DPM RX3 with ProtoTRAK RMX control (manual tool change).',
  [MACHINES.st30l.note]: 'Long-bed lathe · max cut Ø381 mm (BOT turret) · 76 mm bar · 12 tools.',
  [GMACHINES.s33.note]: 'Between centres 400/650/1000/1600 mm · centre height 175 mm · workpiece Ø ≤ 349 mm · 150 kg.',
  [GMACHINES.j600.note]: 'Surface & profile grinding (UNITED GRINDING · JUNG) · 600 × 300 mm magnetic chuck · 400 kg · X 700 / Y 450 / Z 345 mm · 8.5 kW spindle to 5,000 rpm · Ø300 × 50 wheel · PA-K37 3-axis diamond dresser · optional 4th-axis rotary table + Polygon software.',
  [GMACHINES.s110.note]: 'Centre height 102 mm · part length ≤ 230 mm · grinding length ≤ 120 mm · part Ø ≤ 120 mm · up to 3 grinding spindles.',
  'DMG MORI DMU 50 (5 trục)': 'DMG MORI DMU 50 (5-axis)', 'Haas ST-30L (tiện)': 'Haas ST-30L (lathe)'
});
// ---------- setup sheet v2 (pro layout) ----------
Object.assign(SheetPDF, {
  stockPic(s) {
    if (s.kind === 'turn') return '';
    try {
      const S = CAMX.stock(s), O = CAMX.origin(s), cv = document.createElement('canvas'), w = 560, h = 360; cv.width = w * 2; cv.height = h * 2; const g = cv.getContext('2d'); g.scale(2, 2);
      g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h);
      const Sc = ISO.scene(), R = p => [-p[1], p[0], p[2]], BX = (x0, y0, z0, x1, y1, z1, c) => ISO['box'](Sc, -y1, x0, z0, -y0, x1, z1, c), fx = s.fixture || {}, W = S.x1 - S.x0, D = S.y1 - S.y0, Hh = S.z1 - S.z0, grip = +fx.grip || 5;
      FIX.toIso(Sc, FIX.prims(fx.kind, S, fx), true);
      BX(S.x0, S.y0, S.z0, S.x1, S.y1, S.z1, '#c9d0d7');
      const zO = s.originZ === 'bottom' ? S.z0 : S.z1, sel = s.origin === 'model' ? -1 : CAMX.org9(s.origin);
      for (let i = 0; i < 9; i++) { const c = i % 3, r = Math.floor(i / 3), p = [[S.x0, (S.x0 + S.x1) / 2, S.x1][c], [S.y1, (S.y0 + S.y1) / 2, S.y0][r], S.z1 + 0.2]; Sc.marks.push({ t: 'dot', p: R(p), r: i === sel ? 6 : 3, col: i === sel ? '#ff6a13' : '#6b7682', ring: i === sel ? 'rgba(255,106,19,.35)' : null }); }
      const L = Math.max(W, D) * 0.28; ISO.arrow(Sc, R([O.x, O.y, zO]), R([O.x + L, O.y, zO]), '#e5484d'); ISO.arrow(Sc, R([O.x, O.y, zO]), R([O.x, O.y + L, zO]), '#1c9b5f'); ISO.arrow(Sc, R([O.x, O.y, zO]), R([O.x, O.y, zO + L * 0.8]), '#2f6bff');
      Sc.marks.push({ t: 'dot', p: R([O.x, O.y, zO]), r: 5, col: '#111', txt: `${s.wcs} X0 Y0 Z0`, tcol: '#111' });
      ISO.draw(g, Sc, w, h);
      g.font = '600 12px system-ui'; g.fillStyle = '#444'; g.fillText(`Phôi ${fmt(W, 2)} × ${fmt(D, 2)} × ${fmt(Hh, 2)} mm · kẹp sâu ${grip} mm`, 12, h - 12);
      return `<img src="${cv.toDataURL('image/png')}" style="width:100%;border:1px solid #ccd;border-radius:8px">`;
    } catch (e) { return ''; }
  },
  thumb(moves, turn, cyc) {
    if (!moves?.length) return '';
    const P2 = m => turn ? [m.x, -m.z] : [m.x, -m.y]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; moves.forEach(m => { const [x, y] = P2(m); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const W = 150, H = 96, k = Math.min((W - 8) / (x1 - x0 || 1), (H - 8) / (y1 - y0 || 1)), ox = (W - (x1 - x0) * k) / 2 - x0 * k, oy = (H - (y1 - y0) * k) / 2 - y0 * k, step = Math.max(1, Math.floor(moves.length / 3000));
    let cut = '', rap = ''; for (let i = step; i < moves.length; i += step) { const a = P2(moves[i - step]), b = P2(moves[i]), seg = `M${(ox + a[0] * k).toFixed(1)} ${(oy + a[1] * k).toFixed(1)}L${(ox + b[0] * k).toFixed(1)} ${(oy + b[1] * k).toFixed(1)}`; if (moves[i].t === 0) rap += seg; else cut += seg; }
    const holes = (cyc?.holes || []).map(hh => { const [x, y] = P2({ x: hh.x, y: hh.y, z: 0 }); return `<circle cx="${(ox + x * k).toFixed(1)}" cy="${(oy + y * k).toFixed(1)}" r="3.2" fill="#2f6bff"/>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#f7f9fb;border:1px solid #dde;border-radius:6px"><path d="${rap}" stroke="#ff8a3d" stroke-width=".6" stroke-dasharray="2 1.5" fill="none"/><path d="${cut}" stroke="#2f6bff" stroke-width=".7" fill="none"/>${holes}</svg>`;
  },
  html(s) {
    const M = MACHINES[s.machine] || MACHINES[MDEF.mill], mat = MATX.cur(), turn = s.kind === 'turn', S = turn ? null : CAMX.stock(s), O = turn ? null : CAMX.origin(s), PC = POSTCFG.get(s.machine);
    const ops = s.ops.filter(o => o.on).map(o => ({ o, r: CAM.gen(o, s), T: CAMX.tool(o.tool) })), tools = [...new Map(ops.filter(x => x.T).map(x => [x.T.id, x.T])).values()].sort((a, b) => a.num - b.num);
    const tot = ops.reduce((a, x) => a + (x.r.stats?.min || 0), 0) + tools.length * 0.15, pl = PLANE.of(s), coll = (() => { try { COLL.html(s); return COLL.last.C; } catch (e) { return []; } })(), checks = runChecks(s);
    const u = P.units === 'in' ? 'in' : 'mm', L = v => P.units === 'in' ? fmt(v / 25.4, 4) : fmt(v, 2), mm = n => `${Math.floor(n)}:${String(Math.round((n % 1) * 60)).padStart(2, '0')}`;
    const orgTxt = turn ? 'Mặt đầu, tâm trục' : (s.origin === 'model' ? 'Gốc mô hình' : CAMX.ORGN[CAMX.org9(s.origin)] + ' · Z0 ' + (s.originZ === 'bottom' ? 'đáy' : 'đỉnh') + ' phôi');
    const kpi = [['Máy', M.n], ['Chương trình', `O${PC.prog || (turn ? 2001 : 1001)} · ${POSTS[s.post]}`], ['Vật liệu', mat.n], ['Phôi', S ? `${L(S.x1 - S.x0)} × ${L(S.y1 - S.y0)} × ${L(S.z1 - S.z0)} ${u}` : `Ø${L(s.stock.d)} × ${L(s.stock.l)} ${u}`], ['Gốc ' + s.wcs, orgTxt], ['Thời gian chu trình', mm(tot) + ' phút'], ['Số dao / nguyên công', `${tools.length} / ${ops.length}`], ['Đơn vị NC', P.units === 'in' ? 'inch (G20)' : 'mm (G21)']];
    const byTool = t => ops.filter(x => x.T?.id === t.id), need = t => { const zs = byTool(t).flatMap(x => (x.r.moves || []).map(m => m.z)); return S && zs.length ? S.z1 - Math.min(...zs) + 5 : null; };
    return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Setup sheet · ${esc(P.name)}</title><style>
body{font:12.5px/1.45 system-ui,"Segoe UI",sans-serif;color:#141a20;margin:22px;background:#fff}
.hd{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:12px;background:#141a20;color:#fff}.hd .lg{width:40px;height:40px;border-radius:10px;background:#ff6a13;display:grid;place-items:center;font:800 20px system-ui}.hd h1{margin:0;font-size:20px}.hd small{color:#aab4bf}.hd .r{margin-left:auto;text-align:right;font-size:11.5px;color:#cfd6dd}
.kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}.kpi div{border:1px solid #dfe4e9;border-radius:10px;padding:8px 10px}.kpi small{display:block;color:#5b6672;font-size:10.5px;text-transform:none}.kpi b{font-size:13px}
h2{font-size:14px;margin:18px 0 8px;padding-left:8px;border-left:4px solid #ff6a13}
.two{display:grid;grid-template-columns:1.15fr 1fr;gap:14px}.card{border:1px solid #dfe4e9;border-radius:10px;padding:8px}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e3e7eb;padding:6px;text-align:left;vertical-align:middle}th{background:#f1f4f7;font-size:11px;color:#3b4652}tr{page-break-inside:avoid}
.art{width:44px}.art svg{width:44px;height:68px}.num{font-family:ui-monospace,monospace;text-align:right;white-space:nowrap}.tag{display:inline-block;padding:1px 6px;border-radius:6px;background:#eef3ff;color:#1d4fd1;font-weight:700}
.chk li{margin:2px 0}.ok{color:#1c9b5f}.bad{color:#d93a3a}.warn{color:#c77700}.sign{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}.sign div{border:1px solid #cfd6dd;border-radius:8px;height:58px;padding:6px;font-size:11px;color:#5b6672}
.ft{margin-top:16px;font-size:10.5px;color:#7b8794;display:flex;justify-content:space-between}
@media print{body{margin:9mm}.hd{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>
<div class="hd"><div class="lg">E</div><div><h1>${esc(P.name)} — Bảng gá dao</h1><small>${esc(s.name)} · ${esc(M.n)}</small></div><div class="r">${new Date().toLocaleString('vi-VN')}<br>EasyCAM by Đức Nguyễn</div></div>
<div class="kpi">${kpi.map(([a, b]) => `<div><small>${esc(a)}</small><b>${esc(String(b))}</b></div>`).join('')}</div>
<div class="two"><div><h2>Chi tiết & gốc ${s.wcs}</h2><div class="card">${this.partSVG(s) || '<p>—</p>'}</div>${pl ? `<p><b>Gia công 3+2:</b> B ${pl.b}° · C ${pl.c}°</p>` : ''}</div>
<div><h2>Phôi · đồ gá · ${esc(FIXTURES[s.fixture.kind] || '')}</h2>${this.stockPic(s) || `<div class="card">${ART.fixture(s.fixture.kind)}</div>`}<p style="margin:6px 0 0">Kẹp sâu ${L(s.fixture.grip ?? 5)} ${u}${S ? ` · đỉnh phôi Z ${L(S.z1 - O.z)} ${u} theo ${s.wcs}` : ''}</p></div></div>
<h2>Dao (${tools.length})</h2><table><tr><th></th><th>T</th><th>Dao</th><th class="num">Ø</th><th class="num">Lưỡi</th><th class="num">Nhô cần</th><th class="num">Nhô đang</th><th>Đầu kẹp</th><th>Dùng cho</th><th class="num">Thời gian</th></tr>
${tools.map(t => { const n = need(t), tm = byTool(t).reduce((a, x) => a + (x.r.stats?.min || 0), 0); return `<tr><td class="art">${ART.tool(t)}</td><td><span class="tag">T${t.num}</span></td><td>${esc(t.name)}<br><small>${esc(t.coat || '')}</small></td><td class="num">${fmt(t.d)}</td><td class="num">${t.fl ?? ''}</td><td class="num ${n && t.stick && n > t.stick ? 'bad' : ''}">${n ? fmt(n, 1) : '—'}</td><td class="num">${t.stick ?? '—'}</td><td>${esc(t.holder || '')}</td><td>${byTool(t).map(x => esc(x.o.name)).join('<br>')}</td><td class="num">${fmt(tm, 2)}′</td></tr>`; }).join('')}</table>
<h2>Nguyên công (${ops.length})</h2><table><tr><th>#</th><th>Đường chạy</th><th>Nguyên công</th><th>T</th><th class="num">S</th><th class="num">F</th><th class="num">Xuống / ngang</th><th class="num">Thời gian</th><th>Ghi chú</th></tr>
${ops.map((x, i) => `<tr><td><b>${i + 1}</b></td><td>${x.r.err ? '' : this.thumb(x.r.moves, turn, x.r.cycle)}</td><td><b>${esc(x.o.name)}</b><br><small>${(LANG === 'en' ? OPK[x.o.kind].n : OPK[x.o.kind].vi)}${x.o.shop ? ' · theo xưởng ★' : ''}</small></td><td><span class="tag">T${x.T?.num ?? '?'}</span></td><td class="num">${Math.round(x.o.rpm || 0)}</td><td class="num">${Math.round(x.o.feed || 0)}</td><td class="num">${x.o.stepdown ?? '—'} / ${x.o.stepover ?? '—'}</td><td class="num">${x.r.err ? '—' : fmt(x.r.stats.min, 2) + '′'}</td><td>${esc(x.r.err || (x.r.notes || []).join(' · '))}${x.o.coolant ? `<br><small>Tưới: ${esc(x.o.coolant)}</small>` : ''}</td></tr>`).join('')}</table>
<div class="two"><div><h2>Kiểm tra trước khi chạy</h2><ul class="chk">${checks.map(c => `<li class="${c.lv === 'ok' ? 'ok' : c.lv === 'err' ? 'bad' : 'warn'}">${c.lv === 'ok' ? '✓' : '⚠'} <b>${esc(c.op)}</b>: ${esc(c.msg)}</li>`).join('')}${coll.length ? coll.map(c => `<li class="bad">⛔ ${esc(c.op)}: ${esc(c.msg)}</li>`).join('') : '<li class="ok">✓ Không phát hiện va chạm</li>'}</ul></div>
<div><h2>Ghi chú đứng máy</h2><div class="card" style="height:110px"></div></div></div>
<div class="sign"><div>Lập trình<br><b>${esc(UI.user?.name || '')}</b></div><div>Đứng máy</div><div>Kiểm tra (QC)</div></div>
<p style="margin-top:10px"><b>Chạy khô (dry-run) trước khi cắt thật.</b></p><div class="ft"><span>EasyCAM by Đức Nguyễn</span><span>${esc(P.name)} · ${esc(s.name)}</span></div></body></html>`;
  }
});
// setup sheet follows the UI language (EN → English sheet, VI → Vietnamese)
{ const _sh = SheetPDF.html.bind(SheetPDF); SheetPDF.html = (...a) => (typeof I18X !== 'undefined' ? I18X.html(_sh(...a)) : _sh(...a)); }
