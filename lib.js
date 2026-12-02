// EasyCAM — tool & fixture artwork (parametric SVG) and the library page
'use strict';
const LU = () => (typeof P !== 'undefined' && P.units === 'in') ? 'in' : 'mm', LV = v => +v / UK(), LD = v => fmt(LV(v), UK() > 1 ? 4 : 3), LBN = n => UK() > 1 ? String(n || '').replace(/Ø(\d+(?:\.\d+)?)(?![\d."])/g, (_, v) => 'Ø' + fmt(+v / 25.4, 4) + '"') : n;
const ART = {
  defs(id) {
    return `<defs>
<linearGradient id="${id}st" x1="0" x2="1"><stop offset="0" stop-color="#4b535c"/><stop offset=".28" stop-color="#eef2f5"/><stop offset=".55" stop-color="#a7b0b9"/><stop offset="1" stop-color="#3e454d"/></linearGradient>
<linearGradient id="${id}hd" x1="0" x2="1"><stop offset="0" stop-color="#1c2026"/><stop offset=".3" stop-color="#5d6773"/><stop offset=".6" stop-color="#323840"/><stop offset="1" stop-color="#15181c"/></linearGradient>
<linearGradient id="${id}TiAlN" x1="0" x2="1"><stop offset="0" stop-color="#262236"/><stop offset=".3" stop-color="#9a8cc4"/><stop offset=".6" stop-color="#4b4270"/><stop offset="1" stop-color="#1d1a2b"/></linearGradient>
<linearGradient id="${id}AlTiN" x1="0" x2="1"><stop offset="0" stop-color="#1b1c20"/><stop offset=".3" stop-color="#7a7f8a"/><stop offset=".6" stop-color="#34373e"/><stop offset="1" stop-color="#141518"/></linearGradient>
<linearGradient id="${id}TiN" x1="0" x2="1"><stop offset="0" stop-color="#6f5212"/><stop offset=".3" stop-color="#ffe08a"/><stop offset=".6" stop-color="#c99a2e"/><stop offset="1" stop-color="#5e4510"/></linearGradient>
<linearGradient id="${id}DLC" x1="0" x2="1"><stop offset="0" stop-color="#16202a"/><stop offset=".3" stop-color="#6f93b8"/><stop offset=".5" stop-color="#7d6aa8"/><stop offset=".7" stop-color="#2b3d52"/><stop offset="1" stop-color="#121a22"/></linearGradient>
<linearGradient id="${id}none" x1="0" x2="1"><stop offset="0" stop-color="#565e67"/><stop offset=".3" stop-color="#f3f6f8"/><stop offset=".6" stop-color="#b2bac2"/><stop offset="1" stop-color="#444b53"/></linearGradient>
<linearGradient id="${id}ins" x1="0" x2="1"><stop offset="0" stop-color="#2a2d33"/><stop offset=".4" stop-color="#8c939c"/><stop offset="1" stop-color="#25282d"/></linearGradient>
<radialGradient id="${id}ruby" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffd0d6"/><stop offset=".35" stop-color="#ff3b5c"/><stop offset="1" stop-color="#6d0718"/></radialGradient>
<linearGradient id="${id}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
</defs>`;
  },
  coatOf(t) { return { TiAlN: 'TiAlN', AlTiN: 'AlTiN', TiN: 'TiN', DLC: 'DLC', CVD: 'AlTiN', PVD: 'TiAlN', Insert: 'none', Ruby: 'none' }[t.coat] || 'none'; },
  tool(t, opt = {}) {
    if (LATHE_TYPES.includes(t.type)) return ART.lathe(t, opt);
    const id = 'g' + Math.random().toString(36).slice(2, 7), ann = opt.ann;
    const d = Math.max(+t.d || 1, 0.5), fl = Math.max(+t.fl || 1, 0.5), stick = Math.max(+t.stick || fl + 5, fl + 2), sd = Math.max(+t.sd || d, 1);
    const holderH = Math.max(18, Math.min(d * 0.5, 30)), hW = Math.max(sd * 2.1, 15, t.type === 'face' ? d * 0.55 : 0);
    const W = Math.max(hW, d, t.type === 'face' ? d : 0) + (ann ? 46 : 12), Ht = holderH + 14 + stick + (ann ? 20 : 6);
    const cx = (ann ? 8 : 0) + W / 2 - (ann ? 14 : 0), y0 = 4, yH = y0 + holderH + 14; // holder bottom = yH
    const yTip = yH + stick, yFl = yTip - fl, coat = `url(#${id}${ART.coatOf(t)})`, st = `url(#${id}st)`, hd = `url(#${id}hd)`;
    const o = [];
    // holder: taper + flange + nut
    const fw = hW, tw = hW * 0.62;
    o.push(`<path d="M${cx - tw / 2} ${y0} L${cx + tw / 2} ${y0} L${cx + fw * .42} ${y0 + holderH * .55} L${cx - fw * .42} ${y0 + holderH * .55}Z" fill="${hd}"/>`);
    o.push(`<rect x="${cx - fw / 2}" y="${y0 + holderH * .55}" width="${fw}" height="${holderH * .3}" rx="1.5" fill="${hd}"/><rect x="${cx - fw / 2}" y="${y0 + holderH * .66}" width="${fw}" height="${holderH * .07}" fill="#0c0e11" opacity=".7"/>`);
    o.push(`<rect x="${cx - fw / 2}" y="${y0 + holderH * .55}" width="${fw}" height="1.2" fill="var(--acc)" opacity=".9"/>`);
    const nutW = Math.max(sd * 1.7, 11), nutH = 11;
    o.push(`<path d="M${cx - fw * .36} ${y0 + holderH * .85} L${cx + fw * .36} ${y0 + holderH * .85} L${cx + nutW / 2} ${yH - nutH + 2} L${cx - nutW / 2} ${yH - nutH + 2}Z" fill="${hd}"/>`);
    o.push(`<rect x="${cx - nutW / 2}" y="${yH - nutH + 2}" width="${nutW}" height="${nutH - 2}" rx="2" fill="${st}"/>${[...Array(5)].map((_, i) => `<rect x="${cx - nutW / 2 + nutW * (i + .5) / 5 - .6}" y="${yH - nutH + 3}" width="1.2" height="${nutH - 4}" fill="#000" opacity=".25"/>`).join('')}`);
    // shank
    const T = t.type, neck = ['tslot', 'dovetail', 'lollipop'].includes(T);
    const shankW = T === 'probe' ? sd : sd;
    if (T !== 'face') o.push(`<rect x="${cx - shankW / 2}" y="${yH}" width="${shankW}" height="${Math.max(0, yFl - yH) + .5}" fill="${st}"/>`);
    // body by type
    const r = d / 2, helix = (x0, w, y1, y2, n, col) => { const g = [], pitch = Math.max(w * 1.1, 3), k = Math.ceil((y2 - y1) / pitch * n) + 2; for (let i = -2; i < k; i++) { const yy = y1 + i * pitch / n; g.push(`<path d="M${x0} ${yy} L${x0 + w} ${yy + pitch * .45} L${x0 + w} ${yy + pitch * .45 + pitch / n * .42} L${x0} ${yy + pitch / n * .42}Z" fill="${col}" opacity=".55"/>`, `<path d="M${x0} ${yy - .4} L${x0 + w} ${yy + pitch * .45 - .4}" stroke="#fff" stroke-opacity=".35" stroke-width=".5"/>`); } return g.join(''); };
    const clip = (pathD, inner) => { const cid = id + 'c' + o.length; return `<clipPath id="${cid}"><path d="${pathD}"/></clipPath><path d="${pathD}" fill="${coat}"/><g clip-path="url(#${cid})">${inner}</g>`; };
    const zf = Math.max(1, +t.z || 2);
    if (T === 'flat' || T === 'bull' || T === 'ball' || T === 'threadmill') {
      let p;
      if (T === 'ball') p = `M${cx - r} ${yFl} L${cx + r} ${yFl} L${cx + r} ${yTip - r} A${r} ${r} 0 0 1 ${cx - r} ${yTip - r}Z`;
      else if (T === 'bull') { const c = Math.min(+t.cr || 0.5, r); p = `M${cx - r} ${yFl} L${cx + r} ${yFl} L${cx + r} ${yTip - c} A${c} ${c} 0 0 1 ${cx + r - c} ${yTip} L${cx - r + c} ${yTip} A${c} ${c} 0 0 1 ${cx - r} ${yTip - c}Z`; }
      else p = `M${cx - r} ${yFl} L${cx + r} ${yFl} L${cx + r} ${yTip - .4} L${cx + r - .4} ${yTip} L${cx - r + .4} ${yTip} L${cx - r} ${yTip - .4}Z`;
      let inner = helix(cx - r, d, yFl, yTip, zf, '#0b0d10');
      if (T === 'threadmill') { const pt = Math.max(+t.pitch || 1, .5); inner = ''; for (let y = yFl + 1; y < yTip - .5; y += pt) inner += `<path d="M${cx - r} ${y} L${cx - r + pt * .45} ${y + pt / 2} L${cx - r} ${y + pt}M${cx + r} ${y} L${cx + r - pt * .45} ${y + pt / 2} L${cx + r} ${y + pt}" stroke="#0b0d10" stroke-width=".6" fill="none" opacity=".8"/><rect x="${cx - r + .8}" y="${y + pt * .4}" width="${d - 1.6}" height="${pt * .2}" fill="#fff" opacity=".18"/>`; }
      o.push(clip(p, inner));
    } else if (T === 'chamfer' || T === 'spot') {
      const ha = (t.ang || 90) / 2 * DEG, coneH = r / Math.tan(ha), tipW = T === 'spot' ? 0 : Math.min(r * .12, .5), yc = yTip - coneH;
      const p = `M${cx - r} ${Math.min(yFl, yc)} L${cx + r} ${Math.min(yFl, yc)} L${cx + r} ${yc} L${cx + tipW} ${yTip} L${cx - tipW} ${yTip} L${cx - r} ${yc}Z`;
      o.push(clip(p, helix(cx - r, d, Math.min(yFl, yc), yTip, zf, '#0b0d10') + `<path d="M${cx} ${yc - 2} L${cx} ${yTip}" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>`));
    } else if (T === 'drill') {
      const ha = (t.ang || 118) / 2 * DEG, coneH = r / Math.tan(ha), yc = yTip - coneH;
      const p = `M${cx - r} ${yFl} L${cx + r} ${yFl} L${cx + r} ${yc} L${cx} ${yTip} L${cx - r} ${yc}Z`;
      o.push(clip(p, helix(cx - r, d, yFl, yTip, 2, '#3a2a06') + `<path d="M${cx - r} ${yc} L${cx} ${yTip - coneH * .25} L${cx + r} ${yc}" stroke="#000" stroke-opacity=".4" stroke-width=".7" fill="none"/>`));
    } else if (T === 'tap') {
      const pt = Math.max(+t.pitch || 1, .4), yc = yTip - pt * 3; let tooth = `M${cx - r * .78} ${yTip}`;
      for (let y = yTip; y > yFl; y -= pt) { const w = y > yc ? r * (0.78 + 0.22 * (yTip - y) / (yTip - yc)) : r; tooth += ` L${cx - w} ${y - pt * .5} L${cx - w * .84} ${y - pt}`; }
      tooth += ` L${cx - r * .84} ${yFl} L${cx + r * .84} ${yFl}`; for (let y = yFl; y < yTip; y += pt) { const w = y + pt > yc ? r * (0.78 + 0.22 * Math.max(0, yTip - y - pt) / (yTip - yc)) : r; tooth += ` L${cx + w} ${y + pt * .5} L${cx + w * .84} ${y + pt}`; }
      tooth += ` L${cx + r * .78} ${yTip}Z`;
      o.push(clip(tooth, `<rect x="${cx - r * .25}" y="${yFl}" width="${r * .5}" height="${fl}" fill="#000" opacity=".3"/>`));
    } else if (T === 'face') {
      const bw = d, bh = Math.max(fl * 2.2, 14), yb = yTip - bh;
      o.push(`<rect x="${cx - sd / 2}" y="${yH}" width="${sd}" height="${yb - yH + .5}" fill="${st}"/>`);
      o.push(`<path d="M${cx - bw / 2 + 3} ${yb} L${cx + bw / 2 - 3} ${yb} L${cx + bw / 2} ${yb + 4} L${cx + bw / 2} ${yTip} L${cx - bw / 2} ${yTip} L${cx - bw / 2} ${yb + 4}Z" fill="${hd}"/>`);
      const n = Math.max(3, zf); for (let i = 0; i < n; i++) { const x = cx - bw / 2 + (i + .5) * bw / n; o.push(`<path d="M${x - 2.6} ${yTip - 6.5} L${x + 2.6} ${yTip - 6.5} L${x + 2.6} ${yTip} L${x - 2.6} ${yTip}Z" fill="url(#${id}TiN)" stroke="#000" stroke-opacity=".4" stroke-width=".4"/><circle cx="${x}" cy="${yTip - 3.3}" r=".8" fill="#222"/>`); }
      o.push(`<rect x="${cx - bw / 2}" y="${yb + 4}" width="${bw}" height="1" fill="var(--acc)" opacity=".7"/>`);
    } else if (T === 'bore') {
      const bw = d * .55;
      o.push(`<rect x="${cx - bw / 2}" y="${yFl}" width="${bw}" height="${fl}" fill="${st}"/><rect x="${cx - bw / 2}" y="${yFl}" width="${bw}" height="${fl}" fill="url(#${id}sh)" opacity=".3"/>`);
      o.push(`<path d="M${cx + bw / 2 - 1} ${yTip - 6} L${cx + r} ${yTip - 4} L${cx + r} ${yTip} L${cx + bw / 2 - 1} ${yTip}Z" fill="url(#${id}TiN)" stroke="#000" stroke-opacity=".4" stroke-width=".4"/>`);
    } else if (neck) {
      const nk = sd * .6, hh = Math.max(fl, 2);
      o.push(`<rect x="${cx - nk / 2}" y="${yFl - 2}" width="${nk}" height="${fl + 2}" fill="${st}"/>`);
      if (T === 'tslot') o.push(clip(`M${cx - r} ${yTip - hh} L${cx + r} ${yTip - hh} L${cx + r} ${yTip} L${cx - r} ${yTip}Z`, [...Array(Math.max(4, zf * 2))].map((_, i, a) => `<rect x="${cx - r + i * d / a.length}" y="${yTip - hh}" width="${d / a.length * .45}" height="${hh}" fill="#0b0d10" opacity=".5"/>`).join('')));
      if (T === 'dovetail') { const ha = (t.ang || 60) * DEG, inset = hh / Math.tan(ha); o.push(clip(`M${cx - r + inset} ${yTip - hh} L${cx + r - inset} ${yTip - hh} L${cx + r} ${yTip} L${cx - r} ${yTip}Z`, helix(cx - r, d, yTip - hh, yTip, zf, '#0b0d10'))); }
      if (T === 'lollipop') o.push(`<circle cx="${cx}" cy="${yTip - r}" r="${r}" fill="${coat}"/><path d="M${cx - r * .7} ${yTip - r * 1.5} Q${cx} ${yTip - r * .4} ${cx + r * .7} ${yTip - r * 1.5}" stroke="#000" stroke-opacity=".4" fill="none" stroke-width=".7"/>`);
    } else if (T === 'probe') {
      o.push(`<rect x="${cx - 1.2}" y="${yH}" width="2.4" height="${stick - d}" fill="#d9dee3"/><circle cx="${cx}" cy="${yTip - r}" r="${r}" fill="url(#${id}ruby)"/>`);
    }
    // gloss + annotations
    if (ann) {
      const ax = cx + Math.max(hW, d) / 2 + 6, a = (y1, y2, txt) => `<path d="M${ax} ${y1} L${ax} ${y2} M${ax - 2} ${y1} L${ax + 2} ${y1} M${ax - 2} ${y2} L${ax + 2} ${y2}" stroke="var(--acc)" stroke-width=".5"/><text x="${ax + 3}" y="${(y1 + y2) / 2}" class="ann">${txt}</text>`;
      o.push(a(yFl, yTip, 'L ' + LD(fl)), a(yH, yTip, 'nhô ' + LD(stick)));
      o.push(`<path d="M${cx - r} ${yTip + 4} L${cx + r} ${yTip + 4} M${cx - r} ${yTip + 2} L${cx - r} ${yTip + 6} M${cx + r} ${yTip + 2} L${cx + r} ${yTip + 6}" stroke="var(--acc)" stroke-width=".5"/><text x="${cx}" y="${yTip + 11}" class="ann" text-anchor="middle">Ø${LD(d)}</text>`);
    }
    const vy = ann ? 0 : y0 + holderH * 0.5; return `<svg class="toolart" viewBox="0 ${vy} ${W} ${Ht - vy}" preserveAspectRatio="xMidYMid meet">${ART.defs(id)}${o.join('')}</svg>`;
  },
  lathe(t, opt) {
    const id = 'g' + Math.random().toString(36).slice(2, 7), st = `url(#${id}st)`, hd = `url(#${id}hd)`, ins = `url(#${id}${ART.coatOf(t) === 'none' ? 'ins' : ART.coatOf(t)})`;
    const o = [`<rect x="40" y="22" width="76" height="26" rx="2.5" fill="${hd}"/><rect x="40" y="22" width="76" height="1.6" fill="var(--acc)"/><text x="80" y="37" text-anchor="middle" style="font:600 6.5px var(--mono);fill:#aab6c2">${esc(t.holder || '')}</text>`];
    const screw = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#15181c"/><path d="M${x - 1.6} ${y} h3.2 M${x} ${y - 1.6} v3.2" stroke="#6b7480" stroke-width=".7"/>`;
    if (t.type === 'turn') o.push(`<path d="M40 22 L22 22 L10 38 L40 48Z" fill="${st}"/><path d="M4 40 L22 18 L38 27 L20 50Z" fill="${ins}" stroke="#000" stroke-opacity=".5" stroke-width=".6"/><path d="M4 40 L22 18" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/>${screw(21, 34)}`);
    if (t.type === 'lbore') o.push(`<rect x="6" y="29" width="36" height="12" rx="2" fill="${st}"/><path d="M2 41 L12 31 L18 39 L9 49Z" fill="${ins}" stroke="#000" stroke-opacity=".5" stroke-width=".6"/>`);
    if (t.type === 'groove' || t.type === 'part') { const deep = t.type === 'part' ? 64 : 56; o.push(`<path d="M40 24 L14 24 L14 ${deep - 6} L22 ${deep - 6} L40 46Z" fill="${st}"/><rect x="11" y="${deep - 8}" width="${Math.max(5, (+t.d || 3) * 2)}" height="10" rx="1" fill="${ins}" stroke="#000" stroke-opacity=".5" stroke-width=".6"/><path d="M11 ${deep + 2} h${Math.max(5, (+t.d || 3) * 2)}" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/>`); }
    if (t.type === 'lthread') o.push(`<path d="M40 22 L18 26 L18 44 L40 48Z" fill="${st}"/><path d="M3 35 L20 24 L20 46Z" fill="${ins}" stroke="#000" stroke-opacity=".5" stroke-width=".6"/>${[0, 1, 2].map(k => `<path d="M${8 + k * 4} ${35 - 1.5} l2 1.5 l-2 1.5" stroke="#000" stroke-opacity=".35" fill="none" stroke-width=".6"/>`).join('')}${screw(25, 35)}`);
    return `<svg class="toolart" viewBox="0 6 120 62">${ART.defs(id)}${o.join('')}</svg>`;
  },
  // isometric fixture illustrations
  fixture(kind) {
    const iso = (x, y, z) => [(x - y) * 0.866 + 160, (x + y) * 0.5 - z + 90];
    const P_ = pts => pts.map(p => iso(...p).map(v => v.toFixed(1)).join(',')).join(' ');
    const box = (x, y, z, w, d, h, c) => { const [t, l, r] = c; return `<polygon points="${P_([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])}" fill="${t}"/><polygon points="${P_([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])}" fill="${l}"/><polygon points="${P_([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])}" fill="${r}"/>`; };
    const steel = ['#cfd6dd', '#8a949e', '#69727c'], dark = ['#4b5561', '#2a3038', '#1f242a'], acc = ['var(--acc)', 'color-mix(in srgb,var(--acc) 70%,#000)', 'color-mix(in srgb,var(--acc) 50%,#000)'], part = ['#e9edf1', '#b9c1c9', '#98a1ab'], al = ['#dfe6ed', '#aab5c0', '#8995a1'];
    const o = [];
    const shadow = `<ellipse cx="200" cy="165" rx="170" ry="30" fill="#000" opacity=".18"/>`;
    if (kind === 'vise' || kind === 'vise2') {
      o.push(shadow, box(-40, -60, 0, 200, 80, 18, dark), box(-40, -55, 18, 200, 70, 6, steel));
      if (kind === 'vise') { o.push(box(-30, -50, 24, 22, 60, 40, acc), box(18, -40, 24, 64, 40, 22, part), box(92, -50, 24, 22, 60, 40, acc), box(114, -18, 30, 60, 6, 6, steel)); }
      else { o.push(box(-10, -50, 24, 22, 60, 40, acc), box(32, -40, 24, 50, 40, 22, part), box(92, -50, 24, 22, 60, 40, acc), box(-40, -18, 30, 200, 4, 4, steel)); }
      o.push(box(18, -42, 24, 64, 3, 6, steel), box(18, 1, 24, 64, 3, 6, steel));
    } else if (kind === 'plate') {
      o.push(shadow, box(-60, -80, 0, 240, 160, 14, dark));
      for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const [x, y] = iso(-45 + i * 35, -65 + j * 32, 14); o.push(`<ellipse cx="${x}" cy="${y}" rx="4" ry="2.4" fill="#0e1114"/>`); }
      o.push(box(10, -40, 14, 100, 80, 20, part));
      [[-12, -8], [112, -8]].forEach(([x, y]) => o.push(box(x, y, 26, 26, 16, 8, acc), box(x + (x < 0 ? 4 : 14), y + 5, 14, 6, 6, 20, steel)));
    } else if (kind === 'vacuum') {
      o.push(shadow, box(-60, -80, 0, 240, 160, 20, ['#3a4552', '#232a32', '#1b2128']));
      for (let i = 0; i < 9; i++) { const a = iso(-55 + i * 28, -78, 20), b = iso(-55 + i * 28, 78, 20); o.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="var(--acc)" stroke-opacity=".45"/>`); }
      o.push(box(0, -50, 20, 120, 100, 4, part)); const h = iso(180, 0, 10); o.push(`<path d="M${h[0]} ${h[1]} q30 10 40 40" stroke="#1b2128" stroke-width="7" fill="none" stroke-linecap="round"/>`);
    } else if (kind === 'chuck3' || kind === 'chuck4') {
      const n = kind === 'chuck3' ? 3 : 4, cx = 150, cy = 92, R = 70;
      o.push(`<ellipse cx="${cx + 8}" cy="${cy + 6}" rx="${R}" ry="${R}" fill="#15191e"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#chg)"/><circle cx="${cx}" cy="${cy}" r="${R * .93}" fill="none" stroke="#0e1114" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${R * .3}" fill="#0e1114"/>`);
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * TAU / n; o.push(`<g transform="translate(${cx},${cy}) rotate(${a / DEG})"><rect x="${R * .22}" y="-9" width="${R * .62}" height="18" rx="2" fill="var(--acc)"/>${[0, 1, 2].map(k => `<rect x="${R * .28 + k * 9}" y="-9" width="2" height="18" fill="#000" opacity=".25"/>`).join('')}</g>`); }
      o.push(`<circle cx="${cx}" cy="${cy}" r="${R * .2}" fill="url(#chb)"/><circle cx="${cx}" cy="${cy}" r="${R * .2}" fill="none" stroke="#fff" stroke-opacity=".3"/>`);
      o.unshift(`<defs><radialGradient id="chg" cx=".35" cy=".3"><stop offset="0" stop-color="#9aa4ae"/><stop offset=".7" stop-color="#4b535c"/><stop offset="1" stop-color="#2a3038"/></radialGradient><radialGradient id="chb" cx=".4" cy=".35"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9aa4ae"/></radialGradient></defs>`);
    } else {
      o.push(shadow, box(20, -40, 0, 100, 80, 22, part), `<text x="200" y="185" text-anchor="middle" style="font:600 14px var(--font);fill:#8d99a6">Gá theo cách riêng</text>`);
    }
    return `<svg class="fixart" viewBox="${kind.startsWith('chuck') ? '-50 -30 400 250' : '10 -50 390 260'}">${o.join('')}</svg>`;
  }
};

const Lib = {
  filter: 'all', q: '', selT: null,
  cats: { all: 'Tất cả', mill: 'Phay', hole: 'Khoan & ren', special: 'Đặc biệt', turn: 'Tiện', probe: 'Đo' },
  catOf(t) { return LATHE_TYPES.includes(t.type) ? 'turn' : ['drill', 'spot', 'tap', 'threadmill', 'bore'].includes(t.type) ? 'hole' : ['tslot', 'dovetail', 'lollipop', 'chamfer'].includes(t.type) ? 'special' : t.type === 'probe' ? 'probe' : 'mill'; },
  render() {
    const el = $('#page'); const tools = (typeof toolsU === 'function' && !this.allU ? toolsU(P.tools, null, true) : P.tools).slice().sort((a, b) => a.num - b.num).filter(t => (this.filter === 'all' || this.catOf(t) === this.filter) && (!this.q || (t.name + ' T' + t.num + ' ' + TOOL_TYPES[t.type]).toLowerCase().includes(this.q.toLowerCase())));
    const sel = tools.find(t => t.id === this.selT) || tools[0]; this.selT = sel?.id;
    const setup = CAMX.setup();
    el.innerHTML = `
<div class="libwrap">
  <section class="libmain">
    <div class="libhead"><div><h2>Thư viện dao</h2><p class="mut">${P.tools.length} dao · chạm để sửa · dùng chung cho mọi thiết lập</p></div>
      <div class="row gap"><button class="btn" data-a="addtool">${icon('plus')}Thêm dao</button><button class="btn ghost" data-a="exptools">${icon('export')}Xuất</button><button class="btn ghost" data-a="imptools">${icon('import')}Nhập</button></div></div>
    <div class="chips scroll">${Object.entries(this.cats).map(([k, v]) => `<button class="chip ${this.filter === k ? 'on' : ''}" data-cat="${k}">${v}</button>`).join('')}<input class="search" id="libq" placeholder="Tìm dao…" value="${esc(this.q)}"></div>
    <div class="toolgrid">${tools.map(t => `<button class="tcard ${t.id === sel?.id ? 'on' : ''}" data-t="${t.id}"><div class="tart">${ART.tool(t)}</div><div class="tmeta"><b>T${t.num}</b><span>${esc(LBN(t.name))}</span><small>${esc(TOOL_TYPES[t.type])}</small><div class="tags"><i>Ø${LD(t.d)}</i>${t.z ? `<i>${t.z}F</i>` : ''}${t.cr ? `<i>R${LD(t.cr)}</i>` : ''}${t.ang ? `<i>${t.ang}°</i>` : ''}${t.pitch ? `<i>${UK() > 1 ? fmt(25.4 / t.pitch, 1) + 'TPI' : 'P' + t.pitch}</i>` : ''}<i class="coat">${esc(t.coat)}</i></div></div></button>`).join('') || '<p class="empty">Không có dao nào khớp bộ lọc.</p>'}</div>
    <div class="libhead" style="margin-top:28px"><div><h2>Đồ gá</h2><p class="mut">Đang dùng cho <b>${esc(setup.name)}</b> — kiểm tra va chạm dùng đồ gá này</p></div></div>
    <div class="fixgrid">${Object.entries(FIXTURES).filter(([k]) => setup.kind === 'turn' ? ['chuck3', 'chuck4', 'none'].includes(k) : !['chuck3', 'chuck4'].includes(k)).map(([k, v]) => `<button class="fcard ${setup.fixture.kind === k ? 'on' : ''}" data-fx="${k}">${ART.fixture(k)}<span>${v}</span>${setup.fixture.kind === k ? `<em>${icon('check')}Đang dùng</em>` : ''}</button>`).join('')}</div>
    ${setup.kind !== 'turn' ? `<div class="fxparams"><label>Kẹp sâu (${LU()})<input type="number" step="any" data-fxp="grip" value="${+((setup.fixture.grip ?? 5) / UK()).toFixed(4)}"></label><label>Cao hàm (${LU()})<input type="number" step="any" data-fxp="jawH" value="${+((setup.fixture.jawH ?? 40) / UK()).toFixed(4)}"></label><label>Rộng hàm (${LU()})<input type="number" step="any" data-fxp="jawW" value="${+((setup.fixture.jawW ?? 150) / UK()).toFixed(4)}"></label></div>` : `<div class="fxparams"><label>Kẹp sâu (mm)<input type="number" data-fxp="grip" value="${setup.fixture.grip ?? 15}"></label></div>`}
  </section>
  <aside class="libedit">${sel ? this.editor(sel) : '<p class="empty">Chọn một dao</p>'}</aside>
</div>`;
    this.bind(el);
  },
  editor(t) {
    const LEN = ['d', 'cr', 'fl', 'stick', 'sd', 'pitch', 'oal'], FD = ['feed', 'plunge'], u = LU(), dv = k => { const v = t[k]; if (v == null || v === '') return ''; return LEN.includes(k) || FD.includes(k) ? +(+v / UK()).toFixed(UK() > 1 ? 4 : 3) : v; };
    const f = (k, l, type = 'number', step = 'any') => `<label>${l.replace('(mm/ph)', `(${u}/${u === 'in' ? 'min' : 'ph'})`).replace('(mm)', `(${u})`)}<input type="${type}" step="${step}" data-tf="${k}" value="${esc(dv(k))}"></label>`;
    const vc = t.rpm && t.d ? Math.PI * t.d * t.rpm / 1000 : 0, fz = t.rpm && t.z ? t.feed / (t.rpm * t.z) : 0, lathe = LATHE_TYPES.includes(t.type);
    return `<div class="bigart">${ART.tool(t, { ann: true })}</div>
<div class="edhead"><b>T${t.num}</b><input class="tname" data-tf="name" value="${esc(t.name)}"></div>
<div class="form2">
<label>Loại dao<select data-tf="type">${Object.entries(TOOL_TYPES).map(([k, v]) => `<option value="${k}" ${k === t.type ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
${f('num', 'Số dao T', 'number', '1')}
${f('d', lathe ? 'Rộng / IC (mm)' : 'Đường kính Ø (mm)')}${f('cr', 'Bán kính góc / mũi (mm)')}
${f('ang', 'Góc mũi (°)')}${f('z', 'Số lưỡi')}
${f('fl', 'Dài lưỡi (mm)')}${f('stick', 'Chiều dài nhô (mm)')}
${f('sd', 'Ø chuôi (mm)')}${f('pitch', 'Bước ren (mm)')}
<label>Lớp phủ<select data-tf="coat">${['TiAlN', 'AlTiN', 'TiN', 'DLC', 'CVD', 'PVD', 'Insert', 'Ruby', 'none'].map(c => `<option ${c === t.coat ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
${f('holder', 'Đầu kẹp', 'text')}
</div>
<h4>Tốc độ & lượng chạy dao</h4>
<div class="form2">${f('rpm', lathe ? 'Vc (m/ph) / S' : 'Tốc độ S (v/ph)')}${f('feed', 'Tiến dao F (mm/ph)')}${f('plunge', 'Tiến dao xuống (mm/ph)')}<label>Vc · fz<output>${lathe ? '—' : UK() > 1 ? `${fmt(vc * 3.2808, 0)} SFM · ${fmt(fz / 25.4, 4)} in/răng` : `${fmt(vc, 0)} m/ph · ${fmt(fz, 3)} mm/răng`}</output></label></div>
<div class="row gap wrap"><button class="btn ghost" data-a="duptool">${icon('copy')}Nhân bản</button><button class="btn danger" data-a="deltool">${icon('trash')}Xóa dao</button></div>`;
  },
  bind(el) {
    el.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { this.filter = b.dataset.cat; this.render(); });
    const q = $('#libq', el); q.oninput = () => { this.q = q.value; clearTimeout(this._qt); this._qt = setTimeout(() => { this.render(); const n = $('#libq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { this.selT = b.dataset.t; this.render(); if (innerWidth < 900) $('.libedit')?.scrollIntoView({ behavior: 'smooth' }); });
    el.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => { editSec('Đổi đồ gá', ['setups'], () => { CAMX.setup().fixture.kind = b.dataset.fx; }); toast('Đồ gá: ' + FIXTURES[b.dataset.fx], 'ok'); });
    el.querySelectorAll('[data-fxp]').forEach(i => i.onchange = () => editSec('Thông số đồ gá', ['setups'], () => { CAMX.setup().fixture[i.dataset.fxp] = +i.value * UK(); }));
    el.querySelectorAll('[data-tf]').forEach(i => i.onchange = () => {
      const k = i.dataset.tf, v0 = i.type === 'number' ? +i.value : i.value, v = i.type === 'number' && ['d', 'cr', 'fl', 'stick', 'sd', 'pitch', 'oal', 'feed', 'plunge'].includes(k) ? v0 * UK() : v0;
      editSec('Sửa dao', ['tools'], () => { const t = P.tools.find(x => x.id === this.selT); t[k] = v; if (k === 'type' && v === 'ball') t.cr = t.d / 2; });
    });
    const A = { addtool: () => this.add(), exptools: () => saveFile('easycam-tools.json', JSON.stringify(P.tools, null, 1), 'application/json'), imptools: () => pickFile('.json', txt => { try { const arr = JSON.parse(txt); if (!Array.isArray(arr)) throw 0; editSec('Nhập thư viện dao', ['tools'], () => arr.forEach(t => { if (t && TOOL_TYPES[t.type]) P.tools.push({ ...t, id: uid('t') }); })); toast(`Đã nhập ${arr.length} dao`, 'ok'); } catch (e) { toast('File thư viện không hợp lệ', 'err'); } }),
      duptool: () => { const t = P.tools.find(x => x.id === this.selT); const n = { ...clone(t), id: uid('t'), num: Math.max(...P.tools.map(x => x.num)) + 1, name: t.name + ' (bản sao)' }; editSec('Nhân bản dao', ['tools'], () => P.tools.push(n)); this.selT = n.id; },
      deltool: () => { const used = P.setups.some(s => s.ops.some(o => o.tool === this.selT)); if (used) return toast('Dao đang được nguyên công dùng — đổi dao ở nguyên công trước', 'err'); editSec('Xóa dao', ['tools'], () => { P.tools = P.tools.filter(x => x.id !== this.selT); }); this.selT = null; } };
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => A[b.dataset.a]?.());
  },
  add() {
    UI.ask('Thêm dao mới', [{ k: 'type', l: 'Loại dao', opts: TOOL_TYPES, v: 'flat' }, { k: 'd', l: `Đường kính (${LU()})`, v: UK() > 1 ? 0.25 : 8 }], v => {
      const num = Math.max(0, ...P.tools.map(x => x.num)) + 1, d = (+v.d || (UK() > 1 ? 0.25 : 8)) * UK();
      const t = { id: uid('t'), num, type: v.type, name: `${TOOL_TYPES[v.type]} Ø${UK() > 1 ? fmt(d / 25.4, 4) + '"' : d}`, d, cr: v.type === 'ball' ? d / 2 : v.type === 'bull' ? 1 : 0, ang: ['chamfer', 'spot'].includes(v.type) ? 90 : v.type === 'drill' ? 118 : v.type === 'dovetail' ? 60 : v.type === 'lthread' ? 60 : 0, fl: d * 2.5, sd: d, oal: d * 7, stick: d * 4, z: ['drill', 'ball'].includes(v.type) ? 2 : 3, pitch: ['tap', 'threadmill', 'lthread'].includes(v.type) ? 1 : 0, holder: LATHE_TYPES.includes(v.type) ? 'Cán 2525' : 'BT40 ER32', coat: 'TiAlN', mat: 'Carbide', rpm: Math.round(120000 / Math.PI / d), feed: 800, plunge: 250 };
      editSec('Thêm dao', ['tools'], () => P.tools.push(t)); this.selT = t.id;
    });
  }
};

PAGES.lib = { hint: 'Thư viện dao và đồ gá — chạm thẻ để xem chi tiết', render: () => Lib.render(), onChange: () => Lib.render() };
