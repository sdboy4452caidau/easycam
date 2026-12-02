// EasyCAM — learning from the shop's own programs (AutoCAM lessons): SFM / chip load / DOC / WOC / peck by material, tool kind and size
'use strict';
const LEARN = {
  KEY: 'easycam.lessons',
  _all: null,
  rows() { let u = []; try { u = JSON.parse(localStorage.getItem(this.KEY) || '[]'); } catch (e) { } return LESSONS0.concat(u); },
  all() { if (this._all) return this._all; return (this._all = this.rows().map(r => { const [file, material, kind, op, dia, sfm, ipt, doc, woc, peck, tool, tm, lathe, src] = r; return { file, material, kind, op, dia, sfm, ipt, doc, woc, peck, tool, tm, lathe: !!lathe, src, m: this.mat(material) }; })); },
  mat(s) {
    const t = String(s || '').toUpperCase();
    const id = /7075/.test(t) ? 'al7075' : /2024/.test(t) ? 'al2024' : /5052/.test(t) ? 'al5052' : /6061|ALUM/.test(t) ? (/6061/.test(t) ? 'al6061' : null) : /4140/.test(t) ? 's4140' : /1018/.test(t) ? 's1018' : /1045|C45/.test(t) ? 's1045' : /12L14/.test(t) ? 's12l14' : /304/.test(t) ? 'ss304' : /316/.test(t) ? 'ss316' : /303/.test(t) ? 'ss303' : /17-4/.test(t) ? 'ss174' : /TI|TITAN/.test(t) ? 'ti64' : /360|BRASS/.test(t) ? 'c360' : /DELRIN|POM|ACETAL/.test(t) ? 'pom' : null;
    const g = /ALUM/.test(t) ? 'Nhôm' : /STAINLESS|INOX|SS\d|30[34]|316|17-4/.test(t) ? 'Inox' : /STEEL|THÉP/.test(t) ? 'Thép' : /TI/.test(t) ? 'Hợp kim đặc biệt' : /BRASS|COPPER|BRONZE/.test(t) ? 'Đồng' : /DELRIN|POM|NYLON|PLASTIC|ACETAL|UHMW|PEEK/.test(t) ? 'Nhựa' : null;
    return { id, g };
  },
  // EasyCAM operation → lesson kind/op
  kindOf(opKind, ttype) {
    if (opKind === 'face') return ['face', 'face'];
    if (opKind === 'drill') return [ttype === 'spot' ? 'spot' : ttype === 'tap' ? 'tap' : ttype === 'bore' ? 'ream' : 'drill', 'drill'];
    if (opKind === 'thread') return ['thread', 'thread'];
    if (opKind === 'finish3d') return ['ball', 'finish'];
    if (opKind === 'pocket3d') return ['mill', 'rough'];
    if (opKind === 'adaptive') return ['mill', 'adaptive'];
    if (['contour', 'trace', 'chamfer2d', 'engrave', 'vcarve'].includes(opKind)) return ['mill', 'finish'];
    if (['pocket', 'rest', 'offset2d', 'slot', 'troch', 'circular', 'bore'].includes(opKind)) return ['mill', 'rough'];
    if (opKind === 't_rough' || opKind === 't_face') return ['turn', 'rough'];
    if (opKind === 't_finish') return ['turn', 'finish'];
    if (opKind === 't_part' || opKind === 't_groove') return ['part', 'rough'];
    return null;
  },
  med(xs) { xs = xs.filter(x => x[0] != null && isFinite(x[0]) && x[0] > 0).sort((a, b) => a[0] - b[0]); if (!xs.length) return null; const tot = xs.reduce((s, x) => s + x[1], 0); let acc = 0; for (const [v, w] of xs) { acc += w; if (acc >= tot / 2) return v; } return xs[xs.length - 1][0]; },
  rec(q) { // q: { matId, g, kind, op, dia (in), lathe }
    const C = this.all().filter(s => s.kind === q.kind || (q.kind === 'drill' && s.kind === 'drill'));
    const W = []; C.forEach(s => {
      const ms = s.m.id && s.m.id === q.matId ? 3 : s.m.g && s.m.g === q.g ? 1.5 : 0; if (!ms) return;
      const om = s.op === q.op ? 2 : (q.op === 'adaptive' && s.op === 'rough') ? 1.2 : 0.6;
      const dd = s.dia > 0.01 && q.dia > 0.01 ? Math.exp(-Math.abs(Math.log(s.dia / q.dia)) * 1.6) : 0.8;
      const w = ms * om * dd * (s.src === 'program' ? 1.2 : 1); if (w > 0.05) W.push([s, w]);
    });
    if (!W.length) return null;
    const pick = k => this.med(W.map(([s, w]) => [s[k], w]));
    const files = [...new Set(W.sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s]) => s.file))];
    return { sfm: pick('sfm'), ipt: pick('ipt'), doc: pick('doc'), woc: pick('woc'), peck: pick('peck'), n: W.length, files, exact: W.some(([s]) => s.m.id === q.matId) };
  },
  forOp(op, T, setup) {
    if (!T) return null; const km = this.kindOf(op.kind, T.type); if (!km) return null; const mat = MATX.cur();
    const turn = OPK[op.kind]?.g === 'turn', dia = turn ? (setup?.stock?.d || 40) / 25.4 : (+T.d || 10) / 25.4;
    const r = this.rec({ matId: mat.id, g: mat.g, kind: km[0], op: km[1], dia: turn ? 0 : dia, lathe: turn }); if (!r || !r.sfm) return null;
    const M = MACHINES[setup?.machine] || {}, rpm = Math.min(Math.round(r.sfm * 3.8197 / dia), M.rpm || 1e9), z = Math.max(+T.z || 1, 1);
    const o = { r, km, turn };
    if (turn) { o.rpm = Math.round(r.sfm * 0.3048); o.feed = r.ipt ? Math.round(r.ipt * 25.4 * rpm) : null; o.doc = r.doc ? +(r.doc * 25.4).toFixed(2) : null; o.ipr = r.ipt; }
    else if (['drill', 'spot', 'ream'].includes(km[0])) { o.rpm = rpm; o.feed = r.ipt ? Math.round(rpm * r.ipt * 25.4) : null; o.peck = r.peck ? +(r.peck * 25.4).toFixed(2) : null; }
    else if (km[0] === 'tap') { o.rpm = rpm; o.feed = Math.round(rpm * (+T.pitch || r.ipt * 25.4)); }
    else { o.rpm = rpm; o.feed = r.ipt ? Math.round(rpm * z * r.ipt * 25.4) : null; if (r.doc) o.stepdown = +(Math.min(r.doc * 25.4, (+T.fl || 99) * 0.95)).toFixed(2); if (r.woc && km[1] !== 'finish') o.stepover = +(Math.min(r.woc * 25.4, T.d * 0.9)).toFixed(2); }
    if (M.feed && o.feed) o.feed = Math.min(o.feed, M.feed);
    return o;
  },
  apply(op, T, setup) {
    const o = this.forOp(op, T, setup || CAMX.setup()); if (!o) return false;
    if (o.rpm) op.rpm = o.rpm; if (o.feed) { op.feed = o.feed; op.plunge = Math.round(o.feed * (o.km[0] === 'drill' ? 1 : 0.35)); }
    if (o.stepdown && op.stepdown != null) op.stepdown = o.stepdown; if (o.stepover && op.stepover != null) op.stepover = o.stepover;
    if (o.peck != null && 'peck' in op) op.peck = o.peck; if (o.doc && 'doc' in op) op.doc = o.doc;
    op.learn = { n: o.r.n, files: o.r.files, exact: o.r.exact }; return true;
  },
  opHTML(op, T, setup) {
    const o = this.forOp(op, T, setup); if (!o) return '';
    const u = P.units === 'in', F = v => v == null ? '—' : u ? fmt(v / 25.4, 2) + ' ipm' : Math.round(v) + ' mm/ph';
    return `<div class="note" style="margin-top:8px">${icon('auto')}<span><b>Bài học xưởng</b> (${o.r.n} mẫu${o.r.exact ? '' : ', cùng nhóm vật liệu'}): ${o.turn ? `Vc ${Math.round(o.r.sfm)} SFM · ${fmt(o.r.ipt, 4)} in/vòng` : `S ${o.rpm} · F ${F(o.feed)} · ${fmt(o.r.sfm, 0)} SFM · ${fmt(o.r.ipt, 4)} in/răng`}${o.stepdown ? ` · sâu ${u ? fmt(o.stepdown / 25.4, 3) + '″' : o.stepdown + ' mm'}` : ''}${o.stepover ? ` · ngang ${u ? fmt(o.stepover / 25.4, 3) + '″' : o.stepover + ' mm'}` : ''}<br><small class="mut">Từ: ${esc(o.r.files.join(', '))}</small></span></div><button class="btn ghost sm" id="learnApply" style="margin-top:6px">${icon('check')}Dùng theo bài học</button>`;
  },
  bindOp(el, op, T, setup, re) { const b = $('#learnApply', el); if (b) b.onclick = () => { editSec('Theo bài học xưởng', ['setups'], () => this.apply(op, T, setup)); toast('Đã áp dụng chế độ cắt từ bài học xưởng', 'ok'); re(); }; },
  // summary page section
  pageHTML() {
    const A = this.all(), kinds = ['mill', 'face', 'ball', 'drill', 'spot', 'ream', 'tap', 'thread', 'turn', 'bore', 'part'], nm = { mill: 'Phay ngón', face: 'Phay mặt', ball: 'Dao cầu', drill: 'Khoan', spot: 'Khoan tâm', ream: 'Doa', tap: 'Taro', thread: 'Phay ren', turn: 'Tiện ngoài', bore: 'Tiện lỗ', part: 'Cắt đứt' };
    const rows = []; kinds.forEach(k => ['Nhôm', 'Thép', 'Inox', 'Đồng', 'Nhựa'].forEach(g => { const xs = A.filter(s => s.kind === k && s.m.g === g); if (!xs.length) return; const md = key => this.med(xs.map(s => [s[key], 1])); rows.push(`<tr><td>${nm[k]}</td><td>${g}</td><td class="num">${xs.length}</td><td class="num">${fmt(md('sfm') || 0, 0)}</td><td class="num">${md('ipt') != null ? fmt(md('ipt'), 4) : '—'}</td><td class="num">${md('doc') != null ? fmt(md('doc'), 3) : '—'}</td><td class="num">${md('woc') != null ? fmt(md('woc'), 3) : '—'}</td></tr>`); }));
    const files = new Set(A.map(s => s.file)), user = A.length - LESSONS0.length;
    return `<section class="pcard" style="margin-top:14px"><h3>${icon('auto')}Bài học từ chương trình xưởng (${A.length} mẫu · ${files.size} file)</h3>
      <p class="hint">Học từ các chương trình NC đã chạy (Haas, Siemens…) và bảng FEED_SPEED của xưởng. Nguyên công mới tự lấy SFM, chip load, ăn sâu, ăn ngang, bước mổ gần nhất theo vật liệu, loại dao và cỡ dao — ưu tiên sau chế độ “Lưu cho xưởng”. Trung vị theo nhóm:</p>
      <div class="scroll"><table class="tbl"><thead><tr><th>Loại</th><th>Vật liệu</th><th class="num">Mẫu</th><th class="num">SFM</th><th class="num">in/răng · in/vòng</th><th class="num">Sâu (in)</th><th class="num">Ngang (in)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      <div class="row gap wrap" style="margin-top:8px"><button class="btn sm" id="lnNC">${icon('nc')}Học từ file NC (.nc .tap .mpf…)</button><button class="btn ghost sm" id="lnImp">${icon('import')}Nhập thêm bài học (.json)</button><button class="btn ghost sm" id="lnExp">${icon('export')}Xuất tất cả</button>${user ? `<button class="btn ghost sm" id="lnClr">${icon('trash')}Bỏ ${user} mẫu đã nhập</button>` : ''}</div></section>`;
  },
  bindPage(el, re) {
    const im = $('#lnImp', el); if (im) im.onclick = () => pickFile('.json', t => { try { const d = JSON.parse(t), S = d.samples || d; if (!Array.isArray(S)) throw 0; const rows = S.filter(s => s && s.kind && s.material).map(s => [s.file || '?', s.material, s.kind, s.op || 'rough', s.dia ?? 0, s.sfm ?? null, s.ipt ?? null, s.doc ?? null, s.woc ?? null, s.peck ?? null, s.tool || '', s.tm || null, s.lathe ? 1 : 0, s.src || 'program']); let u = []; try { u = JSON.parse(localStorage.getItem(this.KEY) || '[]'); } catch (e) { } const seen = new Set(this.rows().map(r => JSON.stringify(r))); const add = rows.filter(r => !seen.has(JSON.stringify(r))); localStorage.setItem(this.KEY, JSON.stringify(u.concat(add))); this._all = null; toast(`Đã học thêm ${add.length} mẫu (${rows.length - add.length} trùng)`, 'ok', 4000); re(); } catch (e) { toast('File bài học không hợp lệ', 'err'); } });
    const nb = $('#lnNC', el); if (nb) nb.onclick = () => NCLEARN.pick(String(MATX.cur().n).replace(/^Nhôm/, 'ALUMINUM').replace(/^Thép/, 'STEEL').replace(/^Inox/, 'STAINLESS'), re);
    const ex = $('#lnExp', el); if (ex) ex.onclick = () => saveFile('EasyCAM_lessons.json', JSON.stringify({ autocam_lessons: 1, saved: new Date().toISOString().slice(0, 10), samples: this.all().map(({ m, ...s }) => s) }, null, 1), 'application/json');
    const cl = $('#lnClr', el); if (cl) cl.onclick = () => { localStorage.removeItem(this.KEY); this._all = null; re(); };
  }
};
// shop-learned values feed the generic cutting-data formula too (Auto tab, calculators)
(() => {
  const base = cutData;
  cutData = function (t, mat, strat = 'rough', M = null) {
    const r = base(t, mat, strat, M); mat = mat || MATX.cur();
    try {
      const map = { rough: ['mill', 'rough'], adaptive: ['mill', 'adaptive'], slot: ['mill', 'rough'], finish: ['mill', 'finish'], face: ['face', 'face'], drill: [t.type === 'spot' ? 'spot' : 'drill', 'drill'], tap: ['tap', 'drill'], ball: ['ball', 'finish'], turn: ['turn', 'rough'], turnFinish: ['turn', 'finish'] }[strat];
      const turn = strat === 'turn' || strat === 'turnFinish', D = Math.max(+t.d || 1, .1); if (!map) return r;
      const L = LEARN.rec({ matId: mat.id, g: mat.g, kind: map[0], op: map[1], dia: turn ? 0 : D / 25.4, lathe: turn }); if (!L || !L.sfm) return r;
      const vc = L.sfm * 0.3048; let rpm = turn ? r.rpm : vc * 1000 / (Math.PI * D); if (M?.rpm) rpm = Math.min(rpm, M.rpm);
      const fz = L.ipt ? L.ipt * 25.4 : r.fz, z = Math.max(+t.z || 1, 1);
      let feed = strat === 'tap' ? rpm * (+t.pitch || fz) : ['drill'].includes(strat) || turn ? rpm * fz : rpm * z * fz; if (M?.feed) feed = Math.min(feed, M.feed);
      const ap = L.doc && !turn ? L.doc * 25.4 : r.ap, ae = L.woc && !turn ? Math.min(L.woc * 25.4, D) : r.ae;
      return { ...r, vc: turn ? r.vc : Math.PI * D * rpm / 1000, rpm: Math.round(rpm), fz, feed: Math.round(feed), plunge: Math.round(feed * (strat === 'drill' ? 1 : .35)), ap, ae, note: r.note + ` · Theo bài học xưởng (${L.n} mẫu)`, learned: L };
    } catch (e) { return r; }
  };
})();
