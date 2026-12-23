// The look of Lumen Rush, in one place: the blue-hour city, the paper lanterns, the figure and
// their scarf. Everything costly is drawn once into images; the game copies those each frame.
// Sizes are in "design pixels": a phone screen 852 tall. Blurs are done by hand because
// Safari has no canvas filters.
"use strict";

const LOOK = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const canvas = (w, h, q = 1) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w * q)); c.height = Math.max(1, Math.ceil(h * q)); const x = c.getContext("2d"); x.scale(q, q); return [c, x]; };
  const lg = (x, x0, y0, x1, y1, st) => { const g = x.createLinearGradient(x0, y0, x1, y1); for (const [p, c] of st) g.addColorStop(p, c); return g; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // Each district leans the same two palettes a little its own way.
  const TINT = [null, ["#8c2f3c", "#3a3f78"], ["#b8674a", "#1f6a80"], ["#8a2f78", "#3d3a8c"], ["#a8743c", "#2a6a66"], ["#7a4a8c", "#2f3f7a"]];
  const tint = (hex, warm, d, k = 0.2) => { const T = TINT[d]; if (!T) return hex; const a = rgb(hex), b = rgb(T[warm ? 0 : 1]); return `rgb(${a.map((v, i) => Math.round(mix(v, b[i], k))).join(",")})`; };

  // ---------- Light ----------
  const glows = new Map();
  function glow(col) {
    const key = String(col); let g = glows.get(key); if (g) return g;
    const x = (g = document.createElement("canvas")).getContext("2d"); g.width = g.height = 128;
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, `rgba(${key},${Math.pow(1 - i / 12, 2.4)})`);
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); glows.set(key, g); return g;
  }
  // Light is added with "screen", so it warms the picture and never burns to white.
  function shine(x, cx, cy, r, col, a) { if (a <= 0.004) return; const o = x.globalCompositeOperation, ga = x.globalAlpha; x.globalCompositeOperation = "screen"; x.globalAlpha = Math.min(1, a) * ga; x.drawImage(glow(col), cx - r, cy - r, r * 2, r * 2); x.globalAlpha = ga; x.globalCompositeOperation = o; }
  let noise = null;
  function grain(x, w, h, a = 0.09, op = "overlay") {
    if (!noise) { noise = document.createElement("canvas"); noise.width = noise.height = 256; const g = noise.getContext("2d"), d = g.createImageData(256, 256), r = seeded(9); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }
    const o = x.globalCompositeOperation; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = op; x.globalAlpha = a; x.fillStyle = x.createPattern(noise, "repeat"); x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.restore(); x.globalCompositeOperation = o;
  }

  // ---------- The city ----------
  const WARM = [[0, "#1d1a3a"], [0.35, "#4a2f52"], [0.62, "#a4585a"], [0.82, "#e8975c"], [1, "#ffc885"]];
  const COLD = [[0, "#081226"], [0.4, "#12274a"], [0.7, "#27496d"], [0.9, "#4c7391"], [1, "#6b90a8"]];
  const LAYERS = [
    { seed: 11, w: [26, 52], h: [300, 470], k: 0.55, cold: ["#5d829c", "#4d7390"], warm: ["#d98a66", "#eda56c"], lit: 0.45, wa: 0.55, wd: "rgba(120,60,60,.12)", cd: "rgba(20,45,75,.18)", fog: 0.5, tile: 760 },
    { seed: 27, w: [38, 70], h: [210, 400], k: 0.8, cold: ["#335876", "#3f6783"], warm: ["#a55a58", "#c97a5c"], lit: 0.5, wa: 0.8, wd: "rgba(60,25,40,.2)", cd: "rgba(12,30,56,.35)", fog: 0.42, tile: 900 },
    { seed: 42, w: [58, 96], h: [120, 300], k: 1.15, cold: ["#19365a", "#234664"], warm: ["#653650", "#8d4b52"], lit: 0.5, wa: 0.95, wd: "rgba(30,12,30,.35)", cd: "rgba(8,20,42,.5)", fog: 0.3, tile: 1020 },
  ];
  const NEAR = { k: 1.7, cold: ["#0a1a35", "#0f2442"], warm: ["#2c1833", "#3b2038"], lit: 0.42, wa: 1, wd: "rgba(16,6,20,.5)", cd: "rgba(40,70,100,.28)" };
  const REF = 852, BELOW = 190;   // how far a strip goes on below the screen, for when the camera drops
  function layout(L) { const r = seeded(L.seed), o = []; let x = 0; while (x < L.tile) { let w = mix(L.w[0], L.w[1], r()); const h = mix(L.h[0], L.h[1], Math.pow(r(), 1.3)); if (L.tile - x - w < L.w[0]) w = L.tile - x; o.push({ x, w, top: REF - h, roof: Math.floor(r() * 6), s: Math.floor(r() * 1e6) }); x += w + (r() < 0.25 ? mix(3, 8, r()) : 0); } return o; }
  function tank(x, cx, t, q) { x.beginPath(); x.moveTo(cx - 8 * q, t - 22 * q); x.lineTo(cx, t - 31 * q); x.lineTo(cx + 8 * q, t - 22 * q); x.closePath(); x.fill(); x.fillRect(cx - 7 * q, t - 22 * q, 14 * q, 13 * q); x.fillRect(cx - 6 * q, t - 10 * q, 1.3 * q, 11 * q); x.fillRect(cx + 4.7 * q, t - 10 * q, 1.3 * q, 11 * q); x.fillRect(cx - 0.6 * q, t - 10 * q, 1.2 * q, 11 * q); }
  function mast(x, cx, t, k) { x.fillRect(cx, t - 34 * k, 1.1 * k, 35 * k); x.fillRect(cx - 5 * k, t - 24 * k, 11 * k, k); x.fillRect(cx - 3 * k, t - 29 * k, 7 * k, 0.9 * k); }
  // Rooflines: the same six everywhere, and each district adds one of its own.
  function roof(x, b, k, d) {
    const { x: X, w, top: t } = b, f = (a, b2, c, e) => x.fillRect(a, b2, c, e);
    if (d === 1 && b.roof % 2) { x.beginPath(); x.moveTo(X - 5 * k, t + 1); x.quadraticCurveTo(X + w * 0.28, t - w * 0.06, X + w / 2, t - w * 0.34); x.quadraticCurveTo(X + w * 0.72, t - w * 0.06, X + w + 5 * k, t + 1); x.fill(); return; }
    if (d === 2 && b.roof === 3) { const n = Math.max(2, Math.round(w / (17 * k))); for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(X + w * i / n, t + 1); x.lineTo(X + w * i / n, t - 9 * k); x.lineTo(X + w * (i + 1) / n, t + 1); x.fill(); } return; }
    if (d === 4 && b.roof === 0) { x.beginPath(); x.ellipse(X + w / 2, t + 1, w * 0.42, w * 0.36, 0, Math.PI, 0); x.fill(); f(X - 1.2 * k, t - 1.5 * k, w + 2.4 * k, 3 * k); return; }
    if (d === 5 && b.roof % 3 === 0) { x.beginPath(); x.moveTo(X + w * 0.2, t + 1); x.lineTo(X + w * 0.42, t - w * 0.5); x.lineTo(X + w * 0.5, t - w * 1.05); x.lineTo(X + w * 0.58, t - w * 0.5); x.lineTo(X + w * 0.8, t + 1); x.fill(); }
    if (b.roof === 0) { f(X + w * 0.18, t - 12 * k, w * 0.64, 13 * k); f(X + w * 0.36, t - 22 * k, w * 0.28, 12 * k); }
    if (b.roof === 1) tank(x, X + w * 0.62, t, k);
    if (b.roof === 2) { f(X + w * 0.2, t - 9 * k, 7 * k, 10 * k); f(X + w * 0.2 + 10 * k, t - 6 * k, 5 * k, 7 * k); }
    if (b.roof === 3) { x.beginPath(); x.moveTo(X, t + 0.5); x.lineTo(X + w / 2, t - w * 0.3); x.lineTo(X + w, t + 0.5); x.fill(); }
    if (b.roof === 4) mast(x, X + w * 0.5, t, k);
    f(X - 1.2 * k, t - 1.5 * k, w + 2.4 * k, 3 * k);
  }
  function windows(x, b, L, warm, bottom, dark) {
    const r = seeded(b.s), k = L.k, ww = 4.6 * k, wh = 7.2 * k, gx = 9.6 * k, gy = 14 * k, n = Math.floor((b.w - 6 * k) / gx); if (n < 1) return;
    const off = (b.w - (n * gx - (gx - ww))) / 2, lit = dark ? L.lit * 0.18 : L.lit;
    for (let y = b.top + 11 * k; y < bottom; y += gy) for (let i = 0; i < n; i++) {
      const q = r(), X = b.x + off + i * gx, t = r();
      if (!warm) { x.fillStyle = L.cd; x.globalAlpha = 0.35 + 0.65 * t; x.fillRect(X, y, ww, wh); x.globalAlpha = 1; continue; }
      if (q >= lit) { x.fillStyle = L.wd; x.fillRect(X, y, ww, wh); continue; }
      x.fillStyle = `rgba(${t < 0.6 ? "255,214,146" : t < 0.85 ? "255,184,104" : "255,236,200"},${L.wa})`; x.fillRect(X, y, ww, wh);
      if (k > 1.3) { x.fillStyle = "rgba(60,28,40,.55)"; x.fillRect(X + ww / 2 - 0.35, y, 0.7, wh); x.fillRect(X, y + wh * 0.42, ww, 0.7);
        if (t > 0.93) { x.fillStyle = "rgba(50,22,34,.9)"; x.beginPath(); x.arc(X + ww * 0.45, y + wh * 0.5, 1.08 * k, 0, 7); x.fill(); x.fillRect(X + ww * 0.45 - 1.36 * k, y + wh * 0.66, 2.72 * k, wh * 0.34); } }
    }
  }
  // Buildings you learn to know: the clock tower and the observatory everywhere, and one more per district.
  function landmarks(x, warm, d, bottom) {
    const f = (a, b, c, e) => x.fillRect(a, b, c, e), c = (warm ? ["#94504f", "#c97a5c"] : ["#2c5070", "#3f6783"]).map(v => tint(v, warm, d)), win = warm ? "rgba(255,206,136,.75)" : "rgba(12,30,56,.4)";
    x.fillStyle = lg(x, 0, 430, 0, REF, [[0, c[0]], [1, c[1]]]);
    f(92, 452, 40, bottom); f(88, 449, 48, 4); f(95, 424, 34, 26); f(92, 421, 40, 3.5); x.beginPath(); x.moveTo(94, 421); x.bezierCurveTo(98, 398, 108, 394, 111, 376); x.lineTo(113, 376); x.bezierCurveTo(116, 394, 126, 398, 130, 421); x.fill(); f(111.4, 360, 1.2, 18);
    for (const q of [99, 108.5, 118]) for (let y = 490; y < bottom; y += 22) { x.fillStyle = win; x.beginPath(); x.moveTo(q, y + 12); x.lineTo(q, y + 3); x.arc(q + 3.5, y + 3, 3.5, Math.PI, 0); x.lineTo(q + 7, y + 12); x.fill(); }
    x.fillStyle = warm ? "#FFE6B4" : "rgba(150,185,208,.62)"; x.beginPath(); x.arc(112, 436, 9.6, 0, 7); x.fill(); x.strokeStyle = warm ? "#7a3d44" : "#1b3a5a"; x.lineWidth = 1.3; x.lineCap = "round"; x.beginPath(); x.moveTo(112, 436); x.lineTo(112, 429.5); x.moveTo(112, 436); x.lineTo(116.4, 438.6); x.stroke(); if (warm) shine(x, 112, 436, 44, "255,206,130", 0.5);
    x.save(); x.translate(260, 0); x.fillStyle = lg(x, 0, 470, 0, REF, [[0, c[0]], [1, c[1]]]); f(318, 520, 66, bottom); f(314, 516, 74, 5); x.beginPath(); x.arc(351, 517, 30, Math.PI, 0); x.fill(); x.save(); x.translate(351, 517); x.rotate(0.5); x.fillStyle = warm ? "#FFDFA6" : "rgba(12,30,56,.55)"; x.fillRect(-2.6, -30.4, 5.2, 22); x.restore(); for (let y = 536; y < bottom; y += 24) for (let i = 0; i < 4; i++) { x.fillStyle = win; f(326 + i * 14, y, 6.5, 12); } x.restore();
    const g = lg(x, 0, 430, 0, REF, [[0, c[0]], [1, c[1]]]); x.fillStyle = x.strokeStyle = g;
    if (d === 2) for (const X of [330, 780]) { x.lineWidth = 4; x.beginPath(); x.moveTo(X, bottom); x.lineTo(X + 9, 452); x.lineTo(X + 18, bottom); x.moveTo(X - 46, 462); x.lineTo(X + 74, 440); x.moveTo(X + 9, 424); x.lineTo(X + 9, 456); x.stroke(); x.lineWidth = 1.4; x.beginPath(); x.moveTo(X + 9, 425); x.lineTo(X - 44, 462); x.moveTo(X + 9, 425); x.lineTo(X + 72, 440); x.moveTo(X - 38, 461); x.lineTo(X - 38, 520); x.stroke(); }
    if (d === 4) { const X = 390, Y = 500, R = 62; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, R, 0, 7); x.stroke(); x.lineWidth = 1.2; x.beginPath(); x.arc(X, Y, R - 8, 0, 7); for (let q = 0; q < 12; q++) { x.moveTo(X, Y); x.lineTo(X + Math.cos(q * Math.PI / 6) * R, Y + Math.sin(q * Math.PI / 6) * R); } x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(X, Y); x.lineTo(X - 34, bottom); x.moveTo(X, Y); x.lineTo(X + 34, bottom); x.stroke(); for (let q = 0; q < 12; q++) { x.fillStyle = warm ? "#FFDFA6" : "rgba(150,185,208,.5)"; x.beginPath(); x.arc(X + Math.cos(q * Math.PI / 6) * R, Y + Math.sin(q * Math.PI / 6) * R + 3, 3.6, 0, 7); x.fill(); } }
    if (d === 5) { const X = 400; x.beginPath(); x.moveTo(X - 24, bottom); x.lineTo(X - 15, 430); x.lineTo(X - 9, 330); x.lineTo(X, 250); x.lineTo(X + 9, 330); x.lineTo(X + 15, 430); x.lineTo(X + 24, bottom); x.fill(); x.fillStyle = win; for (let y = 350; y < bottom; y += 16) f(X - 5, y, 10, 5); }
    if (d === 3) for (const [X, Y, w, h] of [[250, 520, 64, 26], [420, 470, 84, 30]]) { f(X + 8, Y + h, 3, bottom); f(X + w - 11, Y + h, 3, bottom); f(X, Y, w, h); x.strokeStyle = warm ? "#FFDFA6" : "rgba(150,185,208,.55)"; x.lineWidth = 1.4; x.strokeRect(X + 4, Y + 4, w - 8, h - 8); }
  }
  // One layer of the city as a strip that repeats without a seam.
  function strip(i, warm, d, q, dark) {
    const L = LAYERS[i], topY = i === 1 && d === 5 ? 200 : REF - L.h[1] - 80, bottom = REF + BELOW, [c, x] = canvas(L.tile, bottom - topY, q); x.translate(0, -topY);
    const col = (warm ? L.warm : L.cold).map(v => tint(v, warm, d));
    for (const b0 of layout(L)) for (const dx of [0, -L.tile, L.tile]) { const b = dx ? { ...b0, x: b0.x + dx } : b0; if (b.x + b.w < -20 || b.x > L.tile + 20) continue; x.fillStyle = lg(x, 0, b.top, 0, REF, [[0, col[0]], [1, col[1]]]); x.fillRect(b.x, b.top, b.w + 0.4, bottom - b.top); roof(x, b, L.k, d); windows(x, b, L, warm, bottom, dark); }
    if (i === 1) landmarks(x, warm, d, bottom);
    const f = warm ? "255,176,112" : "112,150,176", y0 = REF * 0.42; x.fillStyle = lg(x, 0, y0, 0, REF, [[0, `rgba(${f},0)`], [0.55, `rgba(${f},${L.fog * 0.45})`], [1, `rgba(${f},${L.fog})`]]); x.fillRect(0, Math.max(topY, y0), L.tile, bottom);
    grain(x, 0, 0, 0.08, "source-atop"); return Object.assign(c, { tile: L.tile, topY, hh: bottom - topY });
  }
  function sky(W, warm, d, q, o = {}) {
    const [c, x] = canvas(W, REF, q); x.fillStyle = lg(x, 0, 0, 0, REF * 0.72, (warm ? WARM : COLD).map(([p, v]) => [p, tint(v, warm, d, 0.14)])); x.fillRect(0, 0, W, REF);
    const r = seeded(5), n = Math.round(90 * Math.max(1, W / 393));
    for (let i = 0; i < n; i++) { const y = r() * REF * 0.42, a = (1 - y / (REF * 0.42)) * (0.25 + 0.6 * r()), sx = r() * W, sr = 0.35 + r() * 0.6; if (o.clear && sx < o.clear[0] && y > o.clear[1] && y < o.clear[2]) continue; x.fillStyle = `rgba(225,236,255,${a * (warm ? 0.55 : 1)})`; x.beginPath(); x.arc(sx, y, sr, 0, 7); x.fill(); }
    for (let i = 0; i < 9; i++) { const y = mix(REF * 0.2, REF * 0.56, r()), cx = r() * W, rw = 90 + r() * 170; x.save(); x.translate(cx, y); x.scale(1, 0.055); const g = x.createRadialGradient(0, 0, 0, 0, 0, rw), col = warm ? "255,178,128" : "120,160,190"; g.addColorStop(0, `rgba(${col},.17)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(-rw, -rw, 2 * rw, 2 * rw); x.restore(); }
    grain(x, 0, 0, 0.08); return c;
  }
  // A still picture of the city, for the home and constellation screens.
  function still(W, warm, d, q, dy, layers = [0, 1, 2], o = {}) { const c = sky(W, warm, d, q, o), x = c.getContext("2d"); layers.forEach(i => { const s = strip(i, warm, d, q), y = s.topY + dy[i]; for (let X = o.x ? -o.x[i] : 0; X < W; X += s.tile) x.drawImage(s, X, y, s.tile, s.hh); }); return c; }

  // ---------- The figure: one continuous shape, melted together, then kept as an image ----------
  function limb(x, p) { const g = i => p[clamp(i, 0, p.length - 1)]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k <= 22; k++) { const u = k / 22, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), v = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); x.beginPath(); x.arc(v(0), v(1), mix(b[2], c[2], u), 0, 7); x.fill(); } }
  // Draw something in black, blur it, and cut it at half strength: every joint becomes one smooth outline.
  function melt(w, h, q, blur, col, draw) {
    const [c, x] = canvas(w, h, q); x.fillStyle = "#000"; draw(x); const cw = c.width, ch = c.height, im = x.getImageData(0, 0, cw, ch), n = cw * ch; let A = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) A[i] = im.data[i * 4 + 3];
    const r = Math.max(1, Math.round(blur * q * 0.95)), w2 = 2 * r + 1;
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < ch; y++) { let s = 0, o = y * cw; for (let i = 0; i <= r && i < cw; i++) s += A[o + i]; for (let i = 0; i < cw; i++) { B[o + i] = s / w2; if (i + r + 1 < cw) s += A[o + i + r + 1]; if (i - r >= 0) s -= A[o + i - r]; } }
      for (let i = 0; i < cw; i++) { let s = 0; for (let y = 0; y <= r && y < ch; y++) s += B[y * cw + i]; for (let y = 0; y < ch; y++) { A[y * cw + i] = s / w2; if (y + r + 1 < ch) s += B[(y + r + 1) * cw + i]; if (y - r >= 0) s -= B[(y - r) * cw + i]; } }
    }
    const k = rgb(col); for (let i = 0; i < n; i++) { const t = clamp((A[i] / 255 - 0.44) / 0.12); im.data[i * 4] = k[0]; im.data[i * 4 + 1] = k[1]; im.data[i * 4 + 2] = k[2]; im.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t); }
    x.putImageData(im, 0, 0); return c;
  }
  // A pose: head [x, y, tilt], then torso, two arms and two legs as [x, y, thickness] lines. The hips sit near 0,0.
  const POSE = {
    swing: { hd: [-1.6, -25.4, 0.25], L: [[[0, -22, 1.5], [1.2, -18, 2]], [[1.4, -17.5, 2.5], [0.4, -10, 3], [-3.4, -2.5, 3]], [[2.6, -17.6, 1.9], [7.6, -25, 1.6], [9.4, -34, 1.25], [10, -42, 1.05], [10, -44, 1.35]], [[-0.2, -16.8, 1.8], [-7, -12.5, 1.45], [-12.5, -15.5, 1.1], [-15, -20, 0.95], [-15.6, -21.6, 1.15]], [[-3, -2.5, 2.9], [-3.4, 5, 2.35], [-7.5, 11, 1.8], [-14.5, 16, 1.25], [-18.4, 17, 0.9]], [[-4, -2.5, 2.8], [-9.5, 2.6, 2.2], [-16.5, 6.6, 1.6], [-24, 7.4, 1.15], [-28, 6, 0.85]]], hand: [10, -44], neck: [0.6, -19.5] },
    fly: { hd: [1.2, -25.6, 0.4], L: [[[1.4, -22.2, 1.5], [1.2, -18, 2]], [[1.4, -17.5, 2.5], [-0.6, -10, 3], [-4, -2.5, 3]], [[2.6, -17.6, 1.9], [8.4, -20.6, 1.6], [13.6, -26, 1.25], [17.2, -31, 1.05], [18.4, -32.8, 1.35]], [[-0.2, -16.8, 1.8], [-6.6, -16.4, 1.45], [-12.6, -19, 1.1], [-17, -20.4, 0.95], [-18.8, -20.2, 1.15]], [[-3.6, -2.5, 2.9], [-6.6, 4, 2.35], [-11.6, 9, 1.8], [-18.6, 12.4, 1.25], [-22.6, 12.2, 0.9]], [[-4.6, -2.5, 2.8], [-10.4, 0.4, 2.2], [-17.4, 2.6, 1.6], [-25, 1.4, 1.15], [-29, -1, 0.85]]], hand: [18.4, -32.8], neck: [0.8, -19.5] },
    sit: { hd: [2.4, -26.6, 0.12], L: [[[1.2, -22.6, 1.5], [0.4, -18.5, 2]], [[0.2, -17.6, 2.5], [-1.4, -10, 2.7], [-1.2, -3, 3.1]], [[-1, -3, 3], [4.6, -4, 2.6], [10, -3.2, 2.25], [12, 0.6, 1.95], [12.2, 7, 1.6], [11.2, 14, 1.15], [14.4, 16, 0.85]], [[0, -2.6, 2.8], [5, -2.4, 2.4], [8.6, 0.4, 2], [8.2, 7, 1.6], [6.6, 14.4, 1.15], [9.8, 16.4, 0.85]], [[-0.8, -16.8, 1.75], [-5.2, -11, 1.4], [-7.6, -5, 1.15], [-9, -0.6, 1.15]]], hand: [-9, -0.6], neck: [0.8, -20] },
    kneel: { hd: [5.6, -28.2, 0.1], L: [[[4.4, -24, 1.5], [3.4, -20, 2]], [[3, -19, 2.5], [0.6, -11.5, 2.8], [-2.4, -5, 3.2]], [[-2.4, -4.4, 3.1], [3, -5, 2.6], [8, -2.8, 2.1], [3.4, -1.6, 1.7], [-6, -1.5, 1.35], [-11.4, -2, 1]], [[3.8, -18.8, 1.8], [9.4, -22, 1.45], [14.6, -28, 1.15], [17, -33.4, 1], [17.6, -35.8, 1.35]], [[1, -14, 2], [1.6, -8, 2.4], [2.6, -3.4, 2.4]]], hand: [17.6, -35.8], neck: [3.8, -21.6] },
  };
  // Running along a roof, and standing on theirs with an arm up. The feet touch y = 20.
  function runPose(ph) {
    const leg = p => { const s = Math.sin(p), c = Math.cos(p), kx = -1 + s * 7, ky = 7.5 - Math.max(0, c) * 3.4, fx = -1 + s * 11 - Math.max(0, c) * 5, fy = 18.4 - Math.max(0, c) * 9; return [[-1.6, -2.5, 2.9], [(kx - 1.6) / 2 + 0.6, 2.6, 2.5], [kx, ky, 2], [(kx + fx) / 2 - 0.6, (ky + fy) / 2, 1.6], [fx, fy, 1.15], [fx + 3.2, fy + 0.4, 0.85]]; };
    const arm = p => { const s = Math.sin(p); return [[1.8, -17.2, 1.85], [0.6 + s * 5, -11.6, 1.5], [3.4 + s * 8, -9.4 - s * 2.4, 1.15], [4.6 + s * 9, -10.6 - s * 3.4, 1.2]]; };
    return { hd: [5.2, -26.2, 0.3], L: [[[3.8, -22.6, 1.5], [2.6, -18.4, 2]], [[2.4, -17.6, 2.5], [0.4, -10, 2.9], [-1.6, -2.5, 3]], arm(ph + Math.PI), arm(ph), leg(ph), leg(ph + Math.PI)], hand: [6, -12], neck: [2.8, -20] };
  }
  const wavePose = w => ({ hd: [0.6, -27.4, 0.06], L: [[[0.6, -23.4, 1.5], [0.4, -19, 2]], [[0.2, -18.4, 2.6], [-0.4, -10, 2.8], [-0.4, -2.5, 3.1]], [[2, -18.2, 1.85], [6.6, -21.6, 1.5], [9.2 + w, -28, 1.15], [10.4 + w * 2.2, -33.6, 1.3]], [[-1.6, -17.8, 1.85], [-4.6, -11.6, 1.45], [-4.6, -5, 1.1], [-3.6, -2.4, 1.15]], [[0.6, -2.4, 2.9], [1.8, 6, 2.3], [2, 13, 1.6], [2.4, 18.6, 1.15], [5.4, 19, 0.85]], [[-1.4, -2.4, 2.9], [-2.4, 6, 2.3], [-2.8, 13, 1.6], [-3, 18.6, 1.15], [0, 19, 0.85]]], hand: [10.4 + w * 2.2, -33.6], neck: [0.4, -20.6] });
  const blend = (a, b, t) => Array.isArray(a) ? a.map((v, i) => blend(v, b[i], t)) : typeof a === "number" ? mix(a, b, t) : Object.fromEntries(Object.keys(a).map(k => [k, blend(a[k], b[k], t)]));
  const BOX = [-36, -52, 66, 80], sprites = new Map();   // the space a pose may use, in figure units
  function sprite(name, make, q = 4.4) {
    let c = sprites.get(name + q); if (c) return c; const J = make();
    c = melt(BOX[2], BOX[3], q, 0.62, "#FFF8E8", g => { g.translate(-BOX[0], -BOX[1]); J.L.forEach(p => limb(g, p)); const [hx, hy, a] = J.hd; g.beginPath(); g.ellipse(hx, hy, 3.15, 3.85, a, 0, 7); g.fill(); g.beginPath(); g.ellipse(hx - 1, hy - 0.9, 3.2, 3.2, 0, 0, 7); g.fill(); });
    const x = c.getContext("2d"); x.save(); x.translate(J.neck[0] - BOX[0], J.neck[1] - BOX[1]); x.rotate(0.12); x.fillStyle = "#F7B468"; x.beginPath(); box(x, -3, -1.3, 5.8, 2.6, 1.3); x.fill(); x.restore();
    c.hand = J.hand; c.neck = J.neck; sprites.set(name + q, c); return c;
  }
  // Which picture for which moment. "air" is 0 on the line and 1 in free flight, in eighths.
  const pose = { air: k => { const e = Math.round(clamp(k) * 6); return sprite("a" + e, () => blend(POSE.swing, POSE.fly, e / 6)); }, run: ph => { const e = ((Math.round(ph / (Math.PI / 5)) % 10) + 10) % 10; return sprite("r" + e, () => runPose(e * Math.PI / 5)); }, wave: w => { const e = Math.round(clamp(w, -1, 1) * 2); return sprite("w" + e, () => wavePose(e / 2)); }, sit: q => sprite("s", () => POSE.sit, q), kneel: q => sprite("k", () => POSE.kneel, q) };
  // px,py is where the pose's own (0,0), the hips, goes.
  // A rounded box as a path (roundRect needs iOS 16, and the game runs on 15).
  function box(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  // The scarf's turn around the neck, over the figure.
  function collar(x, n, rot, s, col = "#F6AE64") { x.save(); x.translate(n[0], n[1]); x.rotate(rot + 0.12); x.strokeStyle = col; x.lineWidth = 2.5 * s; x.lineCap = "round"; x.beginPath(); x.moveTo(-1.9 * s, -0.1 * s); x.quadraticCurveTo(0, 0.9 * s, 1.9 * s, -0.2 * s); x.stroke(); x.restore(); }
  function figure(x, im, px, py, s, rot = 0, flip = false) { x.save(); x.translate(px, py); x.rotate(rot); x.scale(flip ? -s : s, s); x.drawImage(im, BOX[0], BOX[1], BOX[2], BOX[3]); x.restore(); }
  const at = (px, py, s, rot, J, flip) => { const f = flip ? -1 : 1, c = Math.cos(rot), n = Math.sin(rot); return [px + (J[0] * f * c - J[1] * n) * s, py + (J[0] * f * n + J[1] * c) * s]; };
  // A ribbon through some points, thick at the neck and thin at the end.
  function scarf(x, pts, w0, cols, n = 40) {
    const P = [], m = pts.length - 1; for (let i = 0; i <= n; i++) { const t = i / n * m, k = Math.min(m - 1, Math.floor(t)), u = t - k, g = j => pts[clamp(j, 0, m)], a = g(k - 1), b = g(k), c = g(k + 1), d = g(k + 2), v = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); P.push([v(0), v(1)]); }
    const r = []; x.beginPath(); P.forEach((p, i) => { const q = P[Math.min(n, i + 1)], o = P[Math.max(0, i - 1)], an = Math.atan2(q[1] - o[1], q[0] - o[0]), w = w0 * (0.55 + 0.45 * Math.sin(i / n * 7 + 1)) * (1 - i / n * 0.85), sx = Math.sin(an) * w, sy = Math.cos(an) * w; i ? x.lineTo(p[0] - sx, p[1] + sy) : x.moveTo(p[0] - sx, p[1] + sy); r.push([p[0] + sx, p[1] - sy]); });
    for (let i = n; i >= 0; i--) x.lineTo(r[i][0], r[i][1]); x.closePath(); const a = P[0], b = P[n]; x.fillStyle = Math.hypot(b[0] - a[0], b[1] - a[1]) > 2 ? lg(x, a[0], a[1], b[0], b[1], cols) : cols[0][1]; x.fill();
  }

  // ---------- Lanterns ----------
  // The hook is at (0,0) and the paper hangs below it, its middle 12 down.
  const SHAPE = {
    paper: x => { x.moveTo(-3.2, 5.6); x.bezierCurveTo(-8.6, 8, -7.4, 16, -3, 18.6); x.lineTo(3, 18.6); x.bezierCurveTo(7.4, 16, 8.6, 8, 3.2, 5.6); x.closePath(); },
    gold: x => { x.moveTo(0, 2.6); x.lineTo(9, 12); x.lineTo(0, 21.6); x.lineTo(-9, 12); x.closePath(); },
    drift: x => { x.moveTo(-4, 19.4); x.lineTo(-7.4, 9.4); x.bezierCurveTo(-7.8, 1.6, 7.8, 1.6, 7.4, 9.4); x.lineTo(4, 19.4); x.closePath(); },
    round: x => { x.arc(0, 12, 7.6, 0, 7); },
  };
  const LB = [-14, -4, 28, 36], lanterns = new Map();
  function lanternImg(shape, lit, mark) {
    const key = shape + lit + mark; let c = lanterns.get(key); if (c) return c; let x; [c, x] = canvas(LB[2], LB[3], 4.5); x.translate(-LB[0], -LB[1]); const ink = lit ? "#3a2030" : "#0b1c36";
    x.fillStyle = ink; if (shape === "paper" || shape === "round") { x.fillRect(-0.6, 0, 1.2, 4.6); x.fillRect(-3.4, 3.6, 6.8, 2); } if (shape === "gold") x.fillRect(-0.6, -1, 1.2, 4);
    x.beginPath(); SHAPE[shape](x); x.fillStyle = lit ? lg(x, 0, 4, 0, 20, shape === "gold" ? [[0, "#ffdf8c"], [0.5, "#fff0c4"], [1, "#ffb648"]] : [[0, "#ffe9bf"], [0.5, "#fff3d8"], [1, "#ffc777"]]) : shape === "gold" ? "rgba(214,190,140,.42)" : "rgba(170,206,228,.42)"; x.fill();
    if (mark === "torn") { x.save(); x.beginPath(); SHAPE[shape](x); x.clip(); x.strokeStyle = lit ? "rgba(120,50,40,.85)" : "rgba(8,18,38,.9)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-8, 9); x.lineTo(-2, 11.4); x.lineTo(-3.4, 14); x.lineTo(2.4, 13); x.moveTo(8, 8); x.lineTo(3.4, 10); x.lineTo(5, 12.6); x.stroke(); x.restore(); }
    if (!lit) { x.strokeStyle = shape === "gold" ? "rgba(240,214,160,.95)" : "rgba(222,240,250,.98)"; x.lineWidth = 1.35; if (mark === "torn") x.setLineDash([3, 2.2]); x.beginPath(); SHAPE[shape](x); x.stroke(); x.setLineDash([]); }
    if (shape === "gold") { x.strokeStyle = lit ? "rgba(140,80,40,.4)" : "rgba(240,214,160,.5)"; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-9, 12); x.lineTo(9, 12); x.moveTo(0, 2.6); x.lineTo(0, 21.6); x.stroke(); }
    if (shape === "paper" || shape === "round") { x.fillStyle = ink; x.fillRect(-3.2, 18.4, 6.4, 1.7); } if (shape === "drift") { x.fillStyle = "#ffb35c"; x.beginPath(); x.ellipse(0, 19.6, 1.7, 2.6, 0, 0, 7); x.fill(); }
    if (mark === "spring") { x.strokeStyle = lit ? "#ffd9a0" : "rgba(205,228,242,.9)"; x.lineWidth = 1.1; x.beginPath(); x.moveTo(-3, 21); for (let q = 0; q < 6; q++) x.lineTo(q % 2 ? -3 : 3, 22.4 + q * 1.5); x.stroke(); }
    lanterns.set(key, c); return c;
  }
  function lantern(x, X, Y, s, lit, shape = "paper", mark = "", light = 1) {
    x.drawImage(lanternImg(shape, false, mark), X + LB[0] * s, Y + LB[1] * s, LB[2] * s, LB[3] * s);
    if (lit > 0.01) { const a = x.globalAlpha; x.globalAlpha = a * Math.min(1, lit); x.drawImage(lanternImg(shape, true, mark), X + LB[0] * s, Y + LB[1] * s, LB[2] * s, LB[3] * s); x.globalAlpha = a; shine(x, X, Y + 12 * s, 52 * s, "255,190,110", 0.55 * lit * light); shine(x, X, Y + 12 * s, 18 * s, "255,230,180", 0.5 * lit * light); }
  }
  function wire(x, a, b, sag, col, w = 1) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]); x.stroke(); }
  const onWire = (a, b, sag, t) => { const u = 1 - t; return [u * u * a[0] + u * t * (a[0] + b[0]) + t * t * b[0], u * u * a[1] + 2 * u * t * ((a[1] + b[1]) / 2 + sag * 2) + t * t * b[1]]; };
  const font = (px, wt = 400) => `${wt} ${px}px Jost, system-ui, sans-serif`;
  return { mix, clamp, ease, canvas, lg, rgb, tint, glow, shine, grain, LAYERS, NEAR, REF, BELOW, strip, sky, still, windows, tank, mast, limb, melt, pose, box, figure, collar, at, scarf, lantern, wire, onWire, font };
})();
