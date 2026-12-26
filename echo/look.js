// The look of Rooftop Lantern, in one place: the blue-hour city, the paper lanterns and the
// scarf (she herself lives in hero.js). Everything costly is drawn once into images; the game copies those each frame.
// Sizes are in "design pixels": a phone screen 852 tall. Blurs are done by hand because
// Safari has no canvas filters.
"use strict";

const LOOK = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const canvas = (w, h, q = 1) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w * q)); c.height = Math.max(1, Math.ceil(h * q)); const x = c.getContext("2d"); x.scale(q, q); return [c, x]; };
  // The printed look: every blend becomes flat tones with one hard edge between them, every glow a cut, uneven ring.
  let printing = false; const print = on => { const was = printing; printing = !!on; return was; };
  const lg = (x, x0, y0, x1, y1, st) => { const g = x.createLinearGradient(x0, y0, x1, y1); if (printing) st.forEach(([p, c], i) => { const n = st[i + 1]; if (!i) g.addColorStop(0, c); if (!n) return g.addColorStop(1, c); const m = (p + n[0]) / 2; g.addColorStop(Math.max(0, m - 0.012), c); g.addColorStop(Math.min(1, m + 0.012), n[1]); }); else for (const [p, c] of st) g.addColorStop(p, c); return g; };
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
  const RING = [1, 0.9, 1.06, 0.94, 1.03, 0.88, 1.05, 0.97, 0.91, 1.04, 0.93];
  function shine(x, cx, cy, r, col, a) { if (a <= 0.004) return;
    if (printing) { const ga = x.globalAlpha; x.globalAlpha = Math.min(1, a) * 0.26 * ga; x.fillStyle = `rgb(${col})`; x.beginPath(); RING.forEach((k, i) => { const an = i / RING.length * Math.PI * 2 + 0.3; x.lineTo(cx + Math.cos(an) * r * 0.36 * k, cy + Math.sin(an) * r * 0.36 * k); }); x.fill(); x.globalAlpha = ga; a *= 0.3; r *= 0.62; }
    const o = x.globalCompositeOperation, ga = x.globalAlpha; x.globalCompositeOperation = "screen"; x.globalAlpha = Math.min(1, a) * ga; x.drawImage(glow(col), cx - r, cy - r, r * 2, r * 2); x.globalAlpha = ga; x.globalCompositeOperation = o; }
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
  function layout(L) { const r = seeded(L.seed), o = []; let x = 0; while (x < L.tile) { let w = mix(L.w[0], L.w[1], r()); const h = mix(L.h[0], L.h[1], Math.pow(r(), 1.3)); if (L.tile - x - w < L.w[0]) w = L.tile - x; const b = { x, w, top: REF - h, roof: Math.floor(r() * 6), s: Math.floor(r() * 1e6), gap: 0 }; o.push(b); b.gap = r() < 0.25 ? mix(3, 8, r()) : 0; x += w + b.gap; } return o; }
  function tank(x, cx, t, q) { x.beginPath(); x.moveTo(cx - 8 * q, t - 22 * q); x.lineTo(cx, t - 31 * q); x.lineTo(cx + 8 * q, t - 22 * q); x.closePath(); x.fill(); x.fillRect(cx - 7 * q, t - 22 * q, 14 * q, 13 * q); x.fillRect(cx - 6 * q, t - 10 * q, 1.3 * q, 11 * q); x.fillRect(cx + 4.7 * q, t - 10 * q, 1.3 * q, 11 * q); x.fillRect(cx - 0.6 * q, t - 10 * q, 1.2 * q, 11 * q); }
  function mast(x, cx, t, k) { x.fillRect(cx, t - 34 * k, 1.1 * k, 35 * k); x.fillRect(cx, t - 30 * k, 12 * k, k); for (let i = 0; i < 4; i++) x.fillRect(cx + (3 + i * 2.7) * k, t - 32.4 * k, 0.8 * k, 5.4 * k); }   // a rooftop aerial: one arm, to one side
  // Rooflines: the same six everywhere, and each district adds one of its own.
  function roof(x, b, k, d) {
    const { x: X, w, top: t } = b, f = (a, b2, c, e) => x.fillRect(a, b2, c, e);
    if (d === 1 && b.roof % 2) { x.beginPath(); x.moveTo(X, t + 1); x.quadraticCurveTo(X + w / 2, t - w * 0.3, X + w, t + 1); x.fill(); f(X - 3 * k, t - 1.5 * k, w + 6 * k, 3 * k); return;   /* a market hall: one low curved roof */ }
    if (d === 2 && b.roof === 3) { const n = Math.max(2, Math.round(w / (17 * k))); for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(X + w * i / n, t + 1); x.lineTo(X + w * i / n, t - 9 * k); x.lineTo(X + w * (i + 1) / n, t + 1); x.fill(); } return; }
    if (d === 4 && b.roof === 0) { x.beginPath(); x.moveTo(X + w * 0.08, t + 1); x.lineTo(X + w * 0.16, t - w * 0.2); x.lineTo(X + w * 0.84, t - w * 0.2); x.lineTo(X + w * 0.92, t + 1); x.fill(); f(X - 1.2 * k, t - 1.5 * k, w + 2.4 * k, 3 * k); return; }
    if (d === 5 && b.roof % 3 === 0) { f(X + w * 0.14, t - w * 0.22, w * 0.72, w * 0.22 + 1); f(X + w * 0.28, t - w * 0.42, w * 0.44, w * 0.42); }
    if (b.roof === 0) { f(X + w * 0.18, t - 12 * k, w * 0.64, 13 * k); f(X + w * 0.36, t - 22 * k, w * 0.28, 12 * k); }
    if (b.roof === 1) tank(x, X + w * 0.62, t, k);
    if (b.roof === 2) { f(X + w * 0.2, t - 9 * k, 7 * k, 10 * k); f(X + w * 0.2 + 10 * k, t - 6 * k, 5 * k, 7 * k); }
    if (b.roof === 3) { x.beginPath(); x.moveTo(X, t + 0.5); x.lineTo(X + w / 2, t - w * 0.3); x.lineTo(X + w, t + 0.5); x.fill(); }
    if (b.roof === 4) mast(x, X + w * 0.5, t, k);
    f(X - 1.2 * k, t - 1.5 * k, w + 2.4 * k, 3 * k);
  }
  // A painted sign on a rooftop frame: a lamp shape and lines of lettering, dull until the light comes.
  function sign(x, X, Y, w, h, lit, seed) {
    const r = seeded(Math.floor(seed) % 9973 + 5), one = lit ? "rgba(255,196,116,.92)" : "rgba(112,150,178,.4)", two = lit ? "rgba(255,232,190,.95)" : "rgba(140,176,200,.5)", o = x.fillStyle, u = h - 6, side = r() < 0.5;
    x.fillStyle = lit ? "rgba(150,72,58,.75)" : "rgba(34,66,94,.8)"; x.fillRect(X, Y, w, h); const ix = side ? X + 4 : X + w - 4 - u, lx = side ? X + u + 9 : X + 5, lw = w - u - 14;
    x.fillStyle = one; x.beginPath(); if (r() < 0.5) x.arc(ix + u / 2, Y + h / 2, u / 2, 0, 7); else { x.moveTo(ix + u / 2, Y + 3); x.lineTo(ix + u, Y + h - 3); x.lineTo(ix, Y + h - 3); } x.fill();
    x.fillStyle = two; const rows = h > 21 ? 3 : 2; for (let i = 0; i < rows; i++) { const z = i ? h * 0.1 : h * 0.2; x.fillRect(lx, Y + h * (rows === 3 ? [0.2, 0.52, 0.72] : [0.26, 0.62])[i], lw * (i ? 0.45 + r() * 0.4 : 0.8 + r() * 0.2), z); } x.fillStyle = o;
  }
  function windows(x, b, L, warm, bottom, dark) {
    const r = seeded(b.s), k = L.k, ww = 4.6 * k, wh = 7.2 * k, gx = 9.6 * k, gy = 14 * k, n = Math.floor((b.w - 6 * k) / gx); if (n < 1) return;
    const off = (b.w - (n * gx - (gx - ww))) / 2, lit = dark ? L.lit * 0.18 : L.lit;
    // Only whole windows: none is cut by the pavement, and none shows under a bigger window (b.hole).
    for (let y = b.top + 11 * k; y + wh < bottom - 2 * k; y += gy) for (let i = 0; i < n; i++) {
      const q = r(), X = b.x + off + i * gx, t = r(), H = b.hole; if (H && X + ww > H[0] && X < H[2] && y + wh > H[1] && y < H[3]) continue;
      if (!warm) { x.fillStyle = L.cd; x.globalAlpha = 0.35 + 0.65 * t; x.fillRect(X, y, ww, wh); x.globalAlpha = 1; continue; }
      if (q >= lit) { x.fillStyle = L.wd; x.fillRect(X, y, ww, wh); continue; }
      x.fillStyle = `rgba(${t < 0.6 ? "255,214,146" : t < 0.85 ? "255,184,104" : "255,236,200"},${L.wa})`; x.fillRect(X, y, ww, wh);
      if (k > 1.3) { x.fillStyle = "rgba(60,28,40,.55)"; x.fillRect(X, y + wh * 0.48, ww, 0.7);
        if (t > 0.93) { x.fillStyle = "rgba(50,22,34,.9)"; x.beginPath(); x.arc(X + ww * 0.45, y + wh * 0.5, 1.08 * k, 0, 7); x.fill(); x.fillRect(X + ww * 0.45 - 1.36 * k, y + wh * 0.66, 2.72 * k, wh * 0.34); } }
    }
  }
  // Where those windows sit, for a bigger one that takes the place of cols by rows of them. Null when the wall is too small.
  function panes(w, h, X, Y, cols, rows) {
    const k = NEAR.k, ww = 4.6 * k, wh = 7.2 * k, gx = 9.6 * k, gy = 14 * k, n = Math.floor((w - 6 * k) / gx), off = (w - (n * gx - (gx - ww))) / 2, y0 = 4 + 11 * k, m = Math.floor((h - 2 * k - wh - y0) / gy) + 1; if (n < cols || m < rows) return null;
    return { x: off + clamp(Math.round((X - off) / gx), 0, n - cols) * gx, y: y0 + clamp(Math.round((Y - y0) / gy), 0, m - rows) * gy, w: (cols - 1) * gx + ww, h: (rows - 1) * gy + wh };
  }
  // What stands behind the roofs: the harbour cranes and the big wheel. Drawn first, so no leg of theirs runs down a house front.
  function behind(x, warm, d, bottom) {
    const c = (warm ? ["#94504f", "#c97a5c"] : ["#2c5070", "#3f6783"]).map(v => tint(v, warm, d)); x.fillStyle = x.strokeStyle = lg(x, 0, 430, 0, REF, [[0, c[0]], [1, c[1]]]);
    if (d === 2) for (const X of [330, 780]) { x.save(); x.translate(0, -30); x.lineWidth = 4; x.beginPath(); x.moveTo(X, bottom); x.lineTo(X + 9, 452); x.lineTo(X + 18, bottom); x.moveTo(X - 46, 462); x.lineTo(X + 74, 440); x.moveTo(X + 9, 424); x.lineTo(X + 9, 456); x.stroke(); x.lineWidth = 1.4; x.beginPath(); x.moveTo(X + 9, 425); x.lineTo(X - 44, 462); x.moveTo(X + 9, 425); x.lineTo(X + 72, 440); x.moveTo(X - 38, 461); x.lineTo(X - 38, 520); x.stroke(); x.restore(); }
    if (d === 4) { const X = 390, Y = 442, R = 62; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, R, 0, 7); x.stroke(); x.lineWidth = 1.2; x.beginPath(); x.arc(X, Y, R - 8, 0, 7); for (let q = 0; q < 12; q++) { x.moveTo(X, Y); x.lineTo(X + Math.cos(q * Math.PI / 6) * R, Y + Math.sin(q * Math.PI / 6) * R); } x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(X, Y); x.lineTo(X - 34, bottom); x.moveTo(X, Y); x.lineTo(X + 34, bottom); x.stroke(); for (let q = 0; q < 12; q++) { x.fillStyle = warm ? "#FFDFA6" : "rgba(150,185,208,.5)"; x.beginPath(); x.arc(X + Math.cos(q * Math.PI / 6) * R, Y + Math.sin(q * Math.PI / 6) * R + 3, 3.6, 0, 7); x.fill(); } }
  }
  // Buildings you learn to know: the clock tower and the radio dish everywhere, and one more per district.
  function landmarks(x, warm, d, bottom) {
    const f = (a, b, c, e) => x.fillRect(a, b, c, e), c = (warm ? ["#94504f", "#c97a5c"] : ["#2c5070", "#3f6783"]).map(v => tint(v, warm, d)), win = warm ? "rgba(255,206,136,.75)" : "rgba(12,30,56,.4)";
    x.fillStyle = lg(x, 0, 430, 0, REF, [[0, c[0]], [1, c[1]]]);
    f(92, 452, 40, bottom); f(88, 449, 48, 4); f(95, 424, 34, 26); f(92, 421, 40, 3.5); f(97, 412, 30, 10); f(103, 404, 18, 9);
    for (const q of [99, 108.5, 118]) for (let y = 490; y < bottom; y += 22) { x.fillStyle = win; x.fillRect(q, y, 7, 12); }
    x.fillStyle = warm ? "#FFE6B4" : "rgba(150,185,208,.62)"; x.beginPath(); x.arc(112, 436, 9.6, 0, 7); x.fill(); x.strokeStyle = warm ? "#7a3d44" : "#1b3a5a"; x.lineWidth = 1.3; x.lineCap = "round"; x.beginPath(); x.moveTo(112, 436); x.lineTo(112, 429.5); x.moveTo(112, 436); x.lineTo(116.4, 438.6); x.stroke(); if (warm) shine(x, 112, 436, 44, "255,206,130", 0.5);
    x.save(); x.translate(260, 0); x.fillStyle = lg(x, 0, 470, 0, REF, [[0, c[0]], [1, c[1]]]); f(318, 520, 66, bottom); f(314, 516, 74, 5); f(349, 494, 4, 24); x.save(); x.translate(351, 492); x.rotate(0.6); x.beginPath(); x.arc(0, -4, 21, 0, Math.PI); x.fill(); x.fillRect(-0.8, -22, 1.6, 20); x.fillStyle = warm ? "#FFDFA6" : "rgba(150,185,208,.5)"; x.beginPath(); x.arc(0, -23, 2.6, 0, 7); x.fill(); x.restore(); for (let y = 536; y < bottom; y += 24) for (let i = 0; i < 4; i++) { x.fillStyle = win; f(326 + i * 14, y, 6.5, 12); } x.restore();
    const g = lg(x, 0, 430, 0, REF, [[0, c[0]], [1, c[1]]]); x.fillStyle = x.strokeStyle = g;
    if (d === 5) { const X = 400; for (const [h, y] of [[27, 440], [21, 372], [15, 318], [9, 286]]) f(X - h, y, h * 2, bottom); x.fillStyle = win; for (let y = 330; y < bottom; y += 16) for (const q of [-9, 3]) f(X + q, y, 6, 6); }
  }
  // One layer of the city as a strip that repeats without a seam.
  function strip(i, warm, d, q, dark) {
    const L = LAYERS[i], topY = i === 1 && d === 5 ? 200 : REF - L.h[1] - 80, bottom = REF + BELOW, [c, x] = canvas(L.tile, bottom - topY, q); x.translate(0, -topY);
    const col = (warm ? L.warm : L.cold).map(v => tint(v, warm, d));
    if (i === 1) behind(x, warm, d, bottom);
    const all = layout(L); all.forEach((b, n) => { if (!b.gap) return; const to = all[(n + 1) % all.length], y = Math.max(b.top, to.top) + 16; x.fillStyle = lg(x, 0, b.top, 0, REF, [[0, col[0]], [1, col[1]]]); x.fillRect(b.x + b.w, y, b.gap + 0.4, bottom); x.fillStyle = warm ? L.wd : L.cd; x.fillRect(b.x + b.w, y, b.gap + 0.4, bottom); });   // between two houses there is a darker wall, not a strip of sky
    for (const b0 of all) for (const dx of [0, -L.tile, L.tile]) { const b = { ...b0, x: b0.x + dx }, board = i === 1 && d === 3 && (b0.x < 190 && b0.x + b0.w > 190 || b0.x < 440 && b0.x + b0.w > 440); if (board) b.roof = 9; if (b.x + b.w < -20 || b.x > L.tile + 20) continue; x.fillStyle = lg(x, 0, b.top, 0, REF, [[0, col[0]], [1, col[1]]]); x.fillRect(b.x, b.top, b.w + 0.4, bottom - b.top); roof(x, b, L.k, d); windows(x, b, L, warm, bottom, dark);
      if (board) { const X = b.x + 3, w = b.w - 6, h = 24, Y = b.top - h - 9; x.fillStyle = col[0]; x.fillRect(X + 7, Y + h, 2.6, 10); x.fillRect(X + w - 9.6, Y + h, 2.6, 10); x.fillRect(X, Y, w, h); sign(x, X + 3, Y + 3, w - 6, h - 6, warm, b.x); } }   // a painted sign stands on one roof, on its own two feet
    if (i === 1) landmarks(x, warm, d, bottom);
    const f = warm ? "255,176,112" : "112,150,176", y0 = REF * 0.42; x.fillStyle = lg(x, 0, y0, 0, REF, [[0, `rgba(${f},0)`], [0.55, `rgba(${f},${L.fog * 0.45})`], [1, `rgba(${f},${L.fog})`]]); x.fillRect(0, Math.max(topY, y0), L.tile, bottom);
    grain(x, 0, 0, 0.08, "source-atop"); return Object.assign(c, { tile: L.tile, topY, hh: bottom - topY });
  }
  function sky(W, warm, d, q, o = {}) {
    const [c, x] = canvas(W, REF, q); x.fillStyle = lg(x, 0, 0, 0, REF * 0.72, (warm ? WARM : COLD).map(([p, v]) => [p, tint(v, warm, d, 0.14)])); x.fillRect(0, 0, W, REF);
    const r = seeded(5), n = Math.round(90 * Math.max(1, W / 393));
    for (let i = 0; i < n; i++) { const y = r() * REF * 0.42, a = (1 - y / (REF * 0.42)) * (0.25 + 0.6 * r()), sx = r() * W, sr = 0.35 + r() * 0.6; if (o.plain || o.clear && sx < o.clear[0] && y > o.clear[1] && y < o.clear[2]) continue; x.fillStyle = `rgba(225,236,255,${a * (warm ? 0.55 : 1)})`; x.beginPath(); x.arc(sx, y, sr, 0, 7); x.fill(); }
    for (let i = 0; i < (o.plain ? 0 : 9); i++) { const y = mix(REF * 0.2, REF * 0.56, r()), cx = r() * W, rw = 90 + r() * 170; x.save(); x.translate(cx, y); x.scale(1, 0.055); const g = x.createRadialGradient(0, 0, 0, 0, 0, rw), col = warm ? "255,178,128" : "120,160,190"; g.addColorStop(0, `rgba(${col},.17)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(-rw, -rw, 2 * rw, 2 * rw); x.restore(); }
    grain(x, 0, 0, 0.08); return c;
  }
  // ---------- A sky that lives: clouds that drift and change shape, stars that flicker, a plane, a rare meteor ----------
  // Cloud noise that repeats across without a seam: value noise, five sizes, on a wrapped grid.
  function cloudNoise(w, h, seed) {
    const out = new Float32Array(w * h); let amp = 0.5;
    for (let o = 0, nx = 4, ny = 7; o < 5; o++, nx *= 2, ny *= 2, amp *= 0.5) {
      const r = seeded(seed + o * 91), G = Array.from({ length: nx * (ny + 2) }, () => r()), s = t => t * t * (3 - 2 * t);
      for (let y = 0; y < h; y++) { const v = y / h * ny, j = Math.floor(v), fy = s(v - j); for (let X = 0; X < w; X++) { const u = X / w * nx, i = Math.floor(u), fx = s(u - i), i2 = (i + 1) % nx, a = j * nx, b = a + nx; out[y * w + X] += amp * mix(mix(G[a + i], G[a + i2], fx), mix(G[b + i], G[b + i2], fx), fy); } }
    }
    return out;
  }
  // One bank of cloud. Thin at its edges, denser inside, lit from below by the city and paler on top.
  function cloudBank(seed, warm, cover, tile, h) {
    const w = Math.round(tile / 2), hh = Math.round(h / 2), N = cloudNoise(w, hh, seed), c = document.createElement("canvas"); c.width = w; c.height = hh; const x = c.getContext("2d"), im = x.createImageData(w, hh), hi = rgb(warm ? "#8d5a6c" : "#5b7fa3"), lo = rgb(warm ? "#ffc08a" : "#9dbccc"), dk = rgb(warm ? "#4a2f4e" : "#1b3354");
    for (let y = 0; y < hh; y++) { const v = y / hh, edge = clamp(v / 0.3) * clamp((1 - v) / 0.22); for (let X = 0; X < w; X++) {
      const i = y * w + X, n = N[i], den = ease((n - (1 - cover)) / 0.24) * ease(edge), up = N[Math.max(0, y - 5) * w + X], rim = clamp((n - up) * 5 + 0.5), k = v * 0.55 + rim * 0.45;
      for (let j = 0; j < 3; j++) im.data[i * 4 + j] = mix(mix(dk[j], hi[j], clamp(k * 2)), lo[j], clamp(k * 2 - 1)); im.data[i * 4 + 3] = 255 * den; } }
    x.putImageData(im, 0, 0); return Object.assign(c, { tile, h });
  }
  const BANKS = [{ y: 96, h: 250, v: 1.7, a: 0.36, cover: 0.47, tile: 900 }, { y: 236, h: 230, v: 3.4, a: 0.5, cover: 0.52, tile: 760 }];
  function skyLife(W, warm) {
    const r = seeded(31), stars = [], n = Math.round(120 * Math.max(1, W / 393));
    for (let i = 0; i < n; i++) { const y = r() * REF * 0.46, m = Math.pow(r(), 3); stars.push({ x: r() * W, y, r: 0.35 + m * 0.75, a: (0.22 + 0.7 * (0.35 * r() + 0.65 * m)) * (1 - Math.pow(y / (REF * 0.46), 1.6)) * (warm ? 0.55 : 1), f: 1.1 + r() * 3.2, p: r() * 7, z: 0.16 + 0.5 * y / (REF * 0.46), tint: r() < 0.16 ? "255,226,196" : "222,234,255" }); }
    return { stars, banks: BANKS.map((b, i) => ({ ...b, art: [cloudBank(11 + i * 7, warm, b.cover, b.tile, b.h), cloudBank(47 + i * 7, warm, b.cover, b.tile, b.h)] })) };
  }
  // t is in seconds. clear [x, y0, y1] keeps the brightest stars away from the title.
  function drawLife(x, W, L, t, o = {}) {
    const calm = o.calm; if (calm) t = 20; x.save();
    for (const s of L.stars) { if (o.clear && s.x < o.clear[0] && s.y > o.clear[1] && s.y < o.clear[2]) continue; // air near the horizon makes stars flicker more
      const k = calm ? 1 : 1 - s.z * (0.5 + 0.5 * Math.sin(t * s.f + s.p) * Math.sin(t * s.f * 0.37 + s.p * 2.1)); x.fillStyle = `rgba(${s.tint},${(s.a * k).toFixed(3)})`; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); }
    if (!calm) {
      // A meteor every 41 seconds, in a new place each time.
      const mt = (t + 30) % 41, mi = Math.floor((t + 30) / 41), mr = seeded(mi * 13 + 5); if (mt < 0.75) { const x0 = W * (0.5 + 0.45 * mr()), y0 = 40 + 90 * mr(), an = 2.62 + 0.3 * mr(), u = mt / 0.75, D = 150 * ease(u), l = 62 * Math.sin(Math.PI * u), cx = x0 + Math.cos(an) * D, cy = y0 + Math.sin(an) * D, tx = cx - Math.cos(an) * l, ty = cy - Math.sin(an) * l, a = Math.sin(Math.PI * u); x.strokeStyle = lg(x, cx, cy, tx, ty, [[0, `rgba(255,250,235,${0.95 * a})`], [1, "rgba(200,220,255,0)"]]); x.lineWidth = 1.3; x.lineCap = "round"; x.beginPath(); x.moveTo(cx, cy); x.lineTo(tx, ty); x.stroke(); }
    }
    const plane = () => { // A plane far away: steady red and green, a white strobe that blinks twice.
      const T = 74, pt = (t + 62) % T, pi = Math.floor((t + 62) / T), dir = pi % 2 ? -1 : 1; if (pt > 46) return; const u = pt / 46, px = dir > 0 ? mix(-12, W + 12, u) : mix(W + 12, -12, u), py = mix(212, 178, u) + (pi % 3) * 12, b = t % 1.3;
      x.fillStyle = "rgba(255,120,104,.75)"; x.beginPath(); x.arc(px - dir * 1.7, py + 0.3, 0.75, 0, 7); x.fill(); x.fillStyle = "rgba(255,240,214,.8)"; x.beginPath(); x.arc(px + dir * 1.7, py, 0.7, 0, 7); x.fill(); if (b < 0.07 || (b > 0.17 && b < 0.24)) { shine(x, px, py, 9, "225,236,255", 0.75); x.fillStyle = "#fff"; x.beginPath(); x.arc(px, py, 1.05, 0, 7); x.fill(); } };
    L.banks.forEach((b, i) => { if (i === 1 && !calm) plane();
      // Two shapes of the same bank fade into each other, so a cloud never comes back the same.
      const m = calm ? 0.35 : 0.5 + 0.5 * Math.sin(t / (17 + i * 6) + i * 2); b.art.forEach((c, j) => { x.globalAlpha = b.a * Math.sqrt(j ? m : 1 - m); const off = ((t * b.v * (1 + j * 0.22) + 130 * j + 210 * i) % b.tile + b.tile) % b.tile; for (let X = -off; X < W; X += b.tile) x.drawImage(c, X, b.y, b.tile, b.h); }); x.globalAlpha = 1; });
    x.restore();
  }
  // A still picture of the city, for the home and constellation screens.
  // o.bare leaves the sky out, for a sky that moves behind the buildings.
  function still(W, warm, d, q, dy, layers = [0, 1, 2], o = {}) { const c = o.bare ? canvas(W, REF, q)[0] : sky(W, warm, d, q, o), x = c.getContext("2d"); layers.forEach(i => { const s = strip(i, warm, d, q), y = s.topY + dy[i]; for (let X = o.x ? -o.x[i] : 0; X < W; X += s.tile) x.drawImage(s, X, y, s.tile, s.hh); }); return c; }

  // ---------- Soft shapes: limbs melted into one outline, used for people at their windows and for branches ----------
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
  // A rounded box as a path (roundRect needs iOS 16, and the game runs on 15).
  function box(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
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
    const key = shape + lit + mark + (printing ? "p" : ""); let c = lanterns.get(key); if (c) return c; let x; [c, x] = canvas(LB[2], LB[3], 4.5); x.translate(-LB[0], -LB[1]); const ink = lit ? "#3a2030" : "#0b1c36";
    x.fillStyle = ink; if (shape === "paper" || shape === "round") { x.fillRect(-0.6, 0, 1.2, 4.6); x.fillRect(-3.4, 3.6, 6.8, 2); } if (shape === "gold") x.fillRect(-0.6, -1, 1.2, 4);
    x.beginPath(); SHAPE[shape](x); x.fillStyle = lit ? lg(x, 0, 4, 0, 20, shape === "gold" ? [[0, "#ffdf8c"], [0.5, "#fff0c4"], [1, "#ffb648"]] : [[0, "#ffe9bf"], [0.5, "#fff3d8"], [1, "#ffc777"]]) : shape === "gold" ? "rgba(214,190,140,.42)" : "rgba(170,206,228,.42)"; x.fill();
    if (mark === "torn") { x.save(); x.beginPath(); SHAPE[shape](x); x.clip(); x.strokeStyle = lit ? "rgba(120,50,40,.85)" : "rgba(8,18,38,.9)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-8, 9); x.lineTo(-2, 11.4); x.lineTo(-3.4, 14); x.lineTo(2.4, 13); x.moveTo(8, 8); x.lineTo(3.4, 10); x.lineTo(5, 12.6); x.stroke(); x.restore(); }
    if (!lit) { x.strokeStyle = shape === "gold" ? "rgba(240,214,160,.95)" : "rgba(222,240,250,.98)"; x.lineWidth = 1.35; if (mark === "torn") x.setLineDash([3, 2.2]); x.beginPath(); SHAPE[shape](x); x.stroke(); x.setLineDash([]); }
    if (shape === "gold") { x.strokeStyle = lit ? "rgba(140,80,40,.4)" : "rgba(240,214,160,.5)"; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-9, 12); x.lineTo(9, 12); x.moveTo(0, 2.6); x.lineTo(0, 21.6); x.stroke(); }
    if (shape === "paper" || shape === "round") { x.fillStyle = ink; x.fillRect(-3.2, 18.4, 6.4, 1.7); } if (shape === "drift") { x.fillStyle = "#ffb35c"; x.beginPath(); x.ellipse(0, 19.6, 1.7, 2.6, 0, 0, 7); x.fill(); }
    if (mark === "spring") { x.strokeStyle = lit ? "#ffd9a0" : "rgba(205,228,242,.9)"; x.lineWidth = 1.1; x.beginPath(); x.moveTo(-3, 21); for (let q = 0; q < 6; q++) x.lineTo(q % 2 ? -3 : 3, 22.4 + q * 1.5); x.stroke(); }
    lanterns.set(key, c); return c;
  }
  // pics: the same lantern as two pictures made in Blender, unlit and lit, where a level has them.
  function lantern(x, X, Y, s, lit, shape = "paper", mark = "", light = 1, pics = null) {
    x.drawImage(pics ? pics[0] : lanternImg(shape, false, mark), X + LB[0] * s, Y + LB[1] * s, LB[2] * s, LB[3] * s);
    if (lit > 0.01) { const a = x.globalAlpha; x.globalAlpha = a * Math.min(1, lit); x.drawImage(pics ? pics[1] : lanternImg(shape, true, mark), X + LB[0] * s, Y + LB[1] * s, LB[2] * s, LB[3] * s); x.globalAlpha = a; shine(x, X, Y + 12 * s, 52 * s, "255,190,110", 0.55 * lit * light); shine(x, X, Y + 12 * s, 18 * s, "255,230,180", 0.5 * lit * light); }
  }
  function wire(x, a, b, sag, col, w = 1) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]); x.stroke(); }
  const onWire = (a, b, sag, t) => { const u = 1 - t; return [u * u * a[0] + u * t * (a[0] + b[0]) + t * t * b[0], u * u * a[1] + 2 * u * t * ((a[1] + b[1]) / 2 + sag * 2) + t * t * b[1]]; };
  const font = (px, wt = 400) => `${wt} ${px}px Jost, system-ui, sans-serif`;
  return { print, get printing() { return printing; }, sign, mix, clamp, ease, canvas, lg, rgb, tint, glow, shine, grain, LAYERS, NEAR, REF, BELOW, strip, panes, sky, still, skyLife, drawLife, windows, tank, mast, limb, melt, box, at, scarf, lantern, wire, onWire, font };
})();
