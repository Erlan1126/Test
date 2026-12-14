// Gary Ranks Things - cloud engine (canvas). Flat vector look: dark outlines, flat fills.
// Loaded by render.html; an episode file (ep_<id>.js) defines window.EP = {shots:[...]}.
const W = 1080, H = 1920, INK = '#2a2833', LW = 7;
const C = {
  yellow: '#FFD23F', red: '#E2483D', orange: '#F28C28', grey: '#9EA6B4', greyD: '#7D8595', greyL: '#C3C9D3',
  white: '#FFFFFF', skin: ['#F2C7A5', '#D9A07A', '#A8704F', '#7A4E35'], green: '#3FA06B', teal: '#2FA4A9',
  purple: '#7B5EA7', blue: '#3E7CC9', navy: '#2D3E66', brown: '#8A5A3B', pink: '#F08BA8', cream: '#F7EFDF'
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
// pop-in: 0 before t0, overshoots to ~1.12 then settles at 1
function pop(T, t0, d = .28) { const u = (T - t0) / d; if (u <= 0) return 0; if (u >= 1) return 1; const s = 1.70158 * 1.6; const x = u - 1; return 1 + (s + 1) * x * x * x + s * x * x; }
function seeded(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

function P(ctx, fill, stroke = INK, lw = LW) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); } }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function line(ctx, pts, color = INK, lw = LW) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
function scaleAt(ctx, x, y, s, fn) { if (s <= 0.001) return; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y); fn(); ctx.restore(); }
function text(ctx, str, x, y, size, color = INK, weight = 900, align = 'center', font = 'Inter Display') {
  ctx.font = `${weight} ${size}px "${font}"`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(str, x, y);
}

// ---------- GARY ----------
// x,y = feet contact point. opt: s, face(1 right,-1 left), blink(0..1), beak(0..1 open), bob, look, eat
function gary(ctx, x, y, o = {}) {
  const s = o.s || 1, f = o.face || 1, bob = o.bob || 0;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(s * f, s);
  // feet
  for (const fx of [-38, 30]) { ctx.beginPath(); ctx.moveTo(fx - 22, 0); ctx.lineTo(fx + 26, 0); ctx.lineTo(fx + 8, -16); ctx.closePath(); P(ctx, C.orange, INK, 6); line(ctx, [fx + 4, -14, fx + 4, -40], C.orange, 9); }
  // tail
  ctx.beginPath(); ctx.moveTo(-95, -95); ctx.lineTo(-175, -40); ctx.lineTo(-150, -25); ctx.lineTo(-90, -60); ctx.closePath(); P(ctx, C.greyD);
  // body
  ell(ctx, 0, -150, 118, 128); P(ctx, C.grey);
  // wing
  ctx.beginPath(); ctx.ellipse(-48, -140, 62, 88, 0.35, 0, Math.PI * 2); P(ctx, C.greyD);
  line(ctx, [-70, -110, -40, -90], INK, 5); line(ctx, [-80, -140, -45, -120], INK, 5);
  // bib
  ell(ctx, 38, -150, 48, 70); P(ctx, '#F4F4F2');
  // tie
  ctx.beginPath(); ctx.moveTo(30, -205); ctx.lineTo(48, -205); ctx.lineTo(44, -190); ctx.lineTo(56, -120); ctx.lineTo(39, -100); ctx.lineTo(22, -120); ctx.lineTo(34, -190); ctx.closePath(); P(ctx, C.red, INK, 5);
  // neck band (iridescent)
  const g = ctx.createLinearGradient(-60, -250, 80, -200); g.addColorStop(0, '#2E9C7A'); g.addColorStop(.5, '#3B7FC4'); g.addColorStop(1, '#7B4FA8');
  ctx.beginPath(); ctx.ellipse(8, -222, 82, 30, 0, 0, Math.PI * 2); P(ctx, g);
  // head
  const hx = 18, hy = -292;
  ell(ctx, hx, hy, 78, 74); P(ctx, C.grey);
  // beak
  const bo = (o.beak || 0) * 14;
  ctx.beginPath(); ctx.moveTo(hx + 62, hy - 2); ctx.lineTo(hx + 128, hy + 8); ctx.lineTo(hx + 66, hy + 18); ctx.closePath(); P(ctx, C.orange, INK, 6);
  if (bo > 1) { ctx.beginPath(); ctx.moveTo(hx + 64, hy + 18); ctx.lineTo(hx + 116, hy + 14 + bo); ctx.lineTo(hx + 62, hy + 26 + bo * .6); ctx.closePath(); P(ctx, C.orange, INK, 6); }
  ell(ctx, hx + 70, hy - 6, 9, 6); P(ctx, '#E9E3E0', INK, 4);
  // eyes: half-lidded, smug
  const look = o.look || 0, bl = o.blink || 0;
  for (const [ex, er] of [[hx + 4, 26], [hx + 46, 22]]) {
    ell(ctx, ex, hy - 14, er, er); P(ctx, '#FFFFFF', INK, 5);
    ctx.save(); ell(ctx, ex, hy - 14, er - 2, er - 2); ctx.clip();
    ell(ctx, ex + 6 + look * 6, hy - 6, 8, 8); P(ctx, INK, null);
    const lid = lerp(.52, 1.05, bl); ctx.fillStyle = C.greyD; ctx.fillRect(ex - er, hy - 14 - er, er * 2, er * 2 * lid);
    ctx.restore();
    line(ctx, [ex - er + 2, hy - 14 - er + er * 2 * lerp(.52, 1.0, bl), ex + er - 2, hy - 14 - er + er * 2 * lerp(.52, 1.0, bl)], INK, 5);
  }
  // head feather tuft
  line(ctx, [hx - 10, hy - 72, hx - 2, hy - 96, hx + 8, hy - 74], INK, 5);
  ctx.restore();
}

// ---------- HUMAN ----------
// x,y = feet. o: s, skin, shirt, pants, hair, hairStyle, face(1/-1), armL/armR: angles in rad (0 = down), mouth('o'|'smile'|'flat'|'grin'), sweaterLights(T)
function human(ctx, x, y, o = {}) {
  const s = o.s || 1; ctx.save(); ctx.translate(x, y + (o.bob || 0)); ctx.scale(s * (o.face || 1), s);
  const skin = o.skin || C.skin[0], shirt = o.shirt || C.teal, pants = o.pants || C.navy;
  // legs
  if (!o.sit) { line(ctx, [-26, -190, -30, -8], INK, 30); line(ctx, [-26, -190, -30, -8], pants, 20); line(ctx, [26, -190, 30, -8], INK, 30); line(ctx, [26, -190, 30, -8], pants, 20);
    for (const fx of [-30, 30]) { rr(ctx, fx - 22 + (fx > 0 ? 4 : -4), -18, 44, 20, 9); P(ctx, '#3A3340', INK, 5); } }
  // torso
  rr(ctx, -62, -380, 124, 200, 34); P(ctx, shirt);
  if (o.tie) { ctx.beginPath(); ctx.moveTo(-8, -372); ctx.lineTo(8, -372); ctx.lineTo(12, -280); ctx.lineTo(0, -262); ctx.lineTo(-12, -280); ctx.closePath(); P(ctx, o.tie, INK, 5); }
  if (o.sweaterLights !== undefined) { // ugly sweater: zigzag + blinking bulbs
    line(ctx, [-56, -300, -36, -320, -16, -300, 4, -320, 24, -300, 44, -320, 58, -300], '#F7F1E1', 9);
    const cols = ['#FF4D4D', '#FFD23F', '#4DD2FF', '#7CFF6B'];
    for (let i = 0; i < 6; i++) { const on = (Math.floor(o.sweaterLights * 6) + i) % 2 === 0; const bx = -46 + i * 19, by = -250 + (i % 2) * 18;
      if (on) { ctx.save(); ctx.globalAlpha = .45; ell(ctx, bx, by, 18, 18); P(ctx, cols[i % 4], null); ctx.restore(); }
      ell(ctx, bx, by, 8, 8); P(ctx, on ? cols[i % 4] : '#6B6570', INK, 3); }
  }
  // arms
  const arm = (sx, ang, side) => { const L = 150, ex = sx + Math.sin(ang) * L * side, ey = -360 + Math.cos(ang) * L; line(ctx, [sx, -360, ex, ey], INK, 30); line(ctx, [sx, -360, ex, ey], shirt, 20); ell(ctx, ex, ey, 15, 15); P(ctx, skin, INK, 5); return [ex, ey]; };
  const hl = arm(-56, o.armL ?? 0.15, -1), hr = arm(56, o.armR ?? 0.15, 1);
  // head
  ell(ctx, 0, -440, 58, 62); P(ctx, skin);
  const hair = o.hair || '#3B2A22';
  if (o.hairStyle !== 'bald') { ctx.beginPath(); ctx.ellipse(0, -468, 62, 40, 0, Math.PI, 0); ctx.closePath(); P(ctx, hair, INK, 6);
    if (o.hairStyle === 'long') { rr(ctx, -66, -470, 22, 110, 10); P(ctx, hair, INK, 6); rr(ctx, 44, -470, 22, 110, 10); P(ctx, hair, INK, 6); }
    if (o.hairStyle === 'bun') { ell(ctx, 0, -520, 26, 22); P(ctx, hair, INK, 6); } }
  if (o.hat === 'santa') { ctx.beginPath(); ctx.moveTo(-60, -480); ctx.quadraticCurveTo(10, -600, 80, -540); ctx.lineTo(56, -486); ctx.closePath(); P(ctx, C.red, INK, 6); rr(ctx, -66, -494, 132, 26, 13); P(ctx, '#FFFFFF', INK, 5); ell(ctx, 84, -540, 16, 16); P(ctx, '#FFFFFF', INK, 5); }
  // face
  ell(ctx, 18, -444, 6, 8); P(ctx, INK, null); ell(ctx, -14, -444, 6, 8); P(ctx, INK, null);
  const m = o.mouth || 'flat';
  if (m === 'o') { ell(ctx, 6, -414, 11, 13); P(ctx, '#5A2A2A', INK, 4); }
  else if (m === 'smile' || m === 'grin') { ctx.beginPath(); ctx.arc(4, -424, m === 'grin' ? 22 : 16, .2, Math.PI - .2); P(ctx, m === 'grin' ? '#FFFFFF' : null, INK, 5); }
  else if (m === 'sing') { ell(ctx, 6, -414, 14, 18 + 6 * Math.sin((o.t || 0) * 18)); P(ctx, '#5A2A2A', INK, 4); }
  else line(ctx, [-8, -416, 18, -416], INK, 5);
  ctx.restore();
  const sc = s * (o.face || 1); return { hl: [x + hl[0] * sc, y + hl[1] * s], hr: [x + hr[0] * sc, y + hr[1] * s] };
}

// ---------- BACKGROUNDS ----------
function wall(ctx, color, floor, fy = 1450, tiles = true) {
  ctx.fillStyle = color; ctx.fillRect(0, 0, W, fy); ctx.fillStyle = floor; ctx.fillRect(0, fy, W, H - fy);
  if (tiles) { ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 4; for (let x = -200; x < W + 400; x += 180) { ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x - 260, H); ctx.stroke(); } for (let yy = fy + 90; yy < H; yy += 120) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke(); } }
  line(ctx, [0, fy, W, fy], INK, 8);
}
function windowCity(ctx, x, y, w, h, night = false, T = 0) {
  rr(ctx, x, y, w, h, 10); P(ctx, night ? '#2B3A63' : '#9ED3F0');
  ctx.save(); rr(ctx, x, y, w, h, 10); ctx.clip();
  for (let i = 0; i < 7; i++) { const bw = 70 + seeded(i) * 60, bh = 120 + seeded(i + 9) * 200, bx = x + i * (w / 6) - 20; ctx.fillStyle = night ? '#1C2747' : ['#E9A86B', '#D97B5C', '#C9C2B8', '#E7D4A8'][i % 4]; ctx.fillRect(bx, y + h - bh, bw, bh);
    ctx.fillStyle = night ? '#FFD86B' : 'rgba(255,255,255,.55)'; for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) if (seeded(i * 31 + r * 7 + c) > .35) ctx.fillRect(bx + 14 + c * 30, y + h - bh + 20 + r * 34, 16, 18); }
  if (night) for (let i = 0; i < 18; i++) { ctx.fillStyle = '#FFFFFF'; ctx.globalAlpha = .4 + .6 * Math.abs(Math.sin(T * 2 + i)); ctx.fillRect(x + seeded(i + 3) * w, y + seeded(i + 40) * h * .4, 4, 4); }
  ctx.restore(); rr(ctx, x, y, w, h, 10); P(ctx, null, INK, 10); line(ctx, [x + w / 2, y, x + w / 2, y + h], INK, 8); line(ctx, [x, y + h / 2, x + w, y + h / 2], INK, 8);
}
function stringLights(ctx, y, T, n = 9) {
  ctx.beginPath(); ctx.moveTo(-20, y); for (let i = 0; i <= n; i++) ctx.quadraticCurveTo((i - .5) * W / n, y + 70, i * W / n, y); ctx.strokeStyle = '#2E5E3A'; ctx.lineWidth = 6; ctx.stroke();
  const cols = ['#FF4D4D', '#FFD23F', '#4DD2FF', '#7CFF6B', '#FF8AD8'];
  for (let i = 0; i < n * 2; i++) { const x = (i + .5) * W / (n * 2), yy = y + 26 + 10 * Math.sin(i * 1.7); const on = (Math.floor(T * 3) + i) % 3 !== 0; if (on) { ctx.save(); ctx.globalAlpha = .35; ell(ctx, x, yy + 12, 24, 24); P(ctx, cols[i % 5], null); ctx.restore(); } ell(ctx, x, yy + 12, 11, 15); P(ctx, on ? cols[i % 5] : '#77707F', INK, 4); }
}
function banner(ctx, str, x, y, w, color = C.red) { rr(ctx, x - w / 2, y - 55, w, 110, 14); P(ctx, color); text(ctx, str, x, y + 4, 64, '#FFFFFF'); }

// ---------- PROPS ----------
function mic(ctx, x, y, ang = -.5, s = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s); rr(ctx, -9, 0, 18, 90, 8); P(ctx, '#3A3A44'); ell(ctx, 0, -14, 24, 26); P(ctx, '#B9BEC8'); line(ctx, [-16, -24, 16, -24], INK, 3); line(ctx, [-18, -12, 18, -12], INK, 3); ctx.restore(); }
function note(ctx, x, y, s = 1, col = INK) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ell(ctx, 0, 0, 18, 14, -.4); P(ctx, col, null); line(ctx, [16, -4, 16, -70, 44, -58], col, 7); ctx.restore(); }
function plate(ctx, x, y, s = 1) { ell(ctx, x, y, 120 * s, 30 * s); P(ctx, '#FFFFFF'); ell(ctx, x, y - 4 * s, 80 * s, 18 * s); P(ctx, null, '#CFCFD8', 4); }
function meatball(ctx, x, y, r = 26) { ell(ctx, x, y, r, r * .92); P(ctx, '#7A4128', INK, 5); ell(ctx, x - r * .3, y - r * .3, r * .25, r * .18); P(ctx, '#9C5A3A', null); }
function shrimp(ctx, x, y, s = 1, rot = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.beginPath(); ctx.arc(0, 0, 34, Math.PI * .1, Math.PI * 1.3); ctx.strokeStyle = INK; ctx.lineWidth = 28; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#FF8E6B'; ctx.lineWidth = 18; ctx.stroke(); for (let a = .4; a < 1.2; a += .25) line(ctx, [Math.cos(Math.PI * a) * 26, Math.sin(Math.PI * a) * 26, Math.cos(Math.PI * a) * 42, Math.sin(Math.PI * a) * 42], '#C9573A', 4); ctx.restore(); }
function cake(ctx, x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); rr(ctx, -95, -120, 190, 120, 16); P(ctx, '#F6D3E1'); rr(ctx, -95, -120, 190, 34, 16); P(ctx, '#FFFFFF'); for (let i = 0; i < 5; i++) { ell(ctx, -72 + i * 36, -128, 12, 12); P(ctx, C.red, INK, 4); } line(ctx, [-95, -60, 95, -60], '#E5A4BF', 8); ctx.restore(); }
function phone(ctx, x, y, s, draw) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); rr(ctx, -150, -290, 300, 580, 44); P(ctx, '#23222B'); rr(ctx, -130, -260, 260, 520, 26); P(ctx, '#FFFFFF', null); ctx.save(); rr(ctx, -130, -260, 260, 520, 26); ctx.clip(); draw && draw(ctx); ctx.restore(); rr(ctx, -40, -278, 80, 12, 6); P(ctx, '#3B3A45', null); ctx.restore(); }
function box(ctx, x, y, w, h, tone = 0) { rr(ctx, x - w / 2, y - h, w, h, 8); P(ctx, ['#C98F55', '#B9804A', '#D7A266'][tone % 3]); line(ctx, [x - w / 2 + 6, y - h + 8, x + w / 2 - 6, y - h + 8], '#E9C38E', 6); rr(ctx, x - 14, y - h, 28, h * .5, 3); P(ctx, '#E9D8B8', null); line(ctx, [x - w / 2, y - h, x + w / 2, y - h], INK, LW); }
function fries(ctx, x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); for (let i = 0; i < 7; i++) { rr(ctx, -54 + i * 16, -150 + (i % 3) * 12, 14, 110, 4); P(ctx, '#FFC93C', INK, 4); } ctx.beginPath(); ctx.moveTo(-70, -80); ctx.lineTo(70, -80); ctx.lineTo(56, 0); ctx.lineTo(-56, 0); ctx.closePath(); P(ctx, C.red); ell(ctx, 0, -40, 18, 18); P(ctx, C.yellow, INK, 4); ctx.restore(); }
function sticky(ctx, x, y, w, h, str, rot = -.04, col = '#FFE98A', size = 40) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); rr(ctx, -w / 2, -h / 2, w, h, 6); P(ctx, col); const lines = str.split('\n'); lines.forEach((l, i) => text(ctx, l, 0, (i - (lines.length - 1) / 2) * size * 1.15, size, INK, 800)); ctx.restore(); }
function clock(ctx, x, y, r, hh, mm) { ell(ctx, x, y, r, r); P(ctx, '#FFFFFF'); const a1 = (hh % 12 + mm / 60) / 12 * Math.PI * 2, a2 = mm / 60 * Math.PI * 2; line(ctx, [x, y, x + Math.sin(a1) * r * .5, y - Math.cos(a1) * r * .5], INK, 8); line(ctx, [x, y, x + Math.sin(a2) * r * .78, y - Math.cos(a2) * r * .78], INK, 6); ell(ctx, x, y, 7, 7); P(ctx, INK, null); }
function table(ctx, x, y, w, col = '#B07A4F') { rr(ctx, x - w / 2, y, w, 34, 8); P(ctx, col); line(ctx, [x - w / 2 + 30, y + 34, x - w / 2 + 30, y + 250], INK, 16); line(ctx, [x + w / 2 - 30, y + 34, x + w / 2 - 30, y + 250], INK, 16); }
function speech(ctx, x, y, str, size = 44, tail = 'down') { ctx.font = `800 ${size}px "Inter Display"`; const w = Math.max(220, ctx.measureText(str).width + 70), h = size * 2; ell(ctx, x, y, w / 2, h / 2); P(ctx, '#FFFFFF'); ctx.beginPath(); ctx.moveTo(x - 20, y + h / 2 - 6); ctx.lineTo(x - 50, y + h / 2 + 40); ctx.lineTo(x + 10, y + h / 2 - 4); P(ctx, '#FFFFFF', null); line(ctx, [x - 20, y + h / 2 - 2, x - 50, y + h / 2 + 40, x + 10, y + h / 2 - 1], INK, 6); text(ctx, str, x, y + 2, size, INK, 800); }
function sparkle(ctx, x, y, s, T) { ctx.save(); ctx.translate(x, y); ctx.rotate(T * 2); ctx.scale(s, s); ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 12 : 40, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); P(ctx, '#FFF3A6', INK, 4); ctx.restore(); }

// ---------- OVERLAYS ----------
function captions(ctx, TM, T) {
  const L = TM.lines; let li = -1; for (let i = 0; i < L.length; i++) if (T >= L[i].start - 0.04) li = i; if (li < 0) return;
  if (li === L.length - 1 && T > L[li].end + 0.6) return;
  const ln = L[li], ws = ln.words.filter(w => T >= w[1] - 0.04); if (!ws.length) return;
  const size = 96; ctx.font = `900 ${size}px "Inter Display"`; const sp = ctx.measureText(' ').width;
  // wrap all words of the line (stable layout), draw only spoken ones
  const all = ln.words.map(w => w[0]); const rows = [[]]; let rw = 0;
  for (const w of all) { const ww = ctx.measureText(w).width; if (rw + ww > 900 && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push(w); rw += ww + sp; }
  let k = 0; const y0 = 300 - (rows.length - 1) * size * .55;
  rows.forEach((r, ri) => { const tw = r.reduce((a, w) => a + ctx.measureText(w).width, 0) + sp * (r.length - 1); let x = W / 2 - tw / 2;
    r.forEach(w => { const wd = ln.words[k], ww = ctx.measureText(w).width; if (T >= wd[1] - 0.04) { const pp = pop(T, wd[1] - 0.04, .16); const key = w === ln.key;
        scaleAt(ctx, x + ww / 2, y0 + ri * size * 1.08, .8 + .2 * pp, () => { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 18; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(w, x, y0 + ri * size * 1.08); ctx.fillStyle = key ? C.yellow : '#FFFFFF'; ctx.fillText(w, x, y0 + ri * size * 1.08); }); }
      x += ww + sp; k++; }); });
  return y0 + rows.length * size * 1.08;
}
function tracker(ctx, TM, T, y) {
  const beats = ['n3', 'n2', 'n1'], L = TM.lines; const cur = (L.filter(l => T >= l.start - .05).pop() || {}).beat;
  if (cur === 'follow' || cur === 'self') return;
  const idx = beats.indexOf(cur); const x = W / 2, w = 210;
  rr(ctx, x - w / 2, y - 30, w, 60, 30); ctx.fillStyle = 'rgba(42,40,51,.85)'; ctx.fill();
  beats.forEach((b, i) => { const cx = x - 62 + i * 62, on = i === idx, done = idx > i; const p = on ? pop(T, L.find(l => l.beat === b).start, .25) : 0;
    scaleAt(ctx, cx, y, on ? .85 + .25 * p : 1, () => { ell(ctx, cx, y, 22, 22); P(ctx, on ? C.yellow : done ? '#5B5966' : '#45434F', on ? INK : '#6E6C7A', 4); text(ctx, String(3 - i), cx, y + 2, 28, on ? INK : '#B5B3C2', 900); }); });
}
function flash(ctx, T, t0, d = .12) { const u = (T - t0) / d; if (u < 0 || u > 1) return; ctx.fillStyle = `rgba(255,255,255,${.5 * (1 - u)})`; ctx.fillRect(0, 0, W, H); }
