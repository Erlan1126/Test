// Three places for Rooftop Lantern, each drawn from what people do there. Units are metres: the pavement is y = 0, up is minus.
"use strict";
const PLACES = (() => {
  const { mix, clamp, lg, shine, canvas, grain, box } = LOOK, TAU = Math.PI * 2;
  const rnd = s => seeded(Math.floor(s) + 3);
  const R = (x, a, b, w, h, c) => { if (c) x.fillStyle = c; x.fillRect(a, b, w, h); };
  const B = (x, a, b, w, h, r, c) => { if (c) x.fillStyle = c; x.beginPath(); box(x, a, b, w, h, r); x.fill(); };
  const O = (x, a, b, r, c, ry) => { if (c) x.fillStyle = c; x.beginPath(); x.ellipse(a, b, r, ry ?? r, 0, 0, TAU); x.fill(); };
  const P = (x, pts, c) => { if (c) x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); };
  const S = (x, pts, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = "round"; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); };
  const Q = (x, a, b, sag, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = "round"; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]); x.stroke(); };
  const on = (a, b, sag, t) => { const u = 1 - t; return [mix(a[0], b[0], t), u * u * a[1] + 2 * u * t * ((a[1] + b[1]) / 2 + sag * 2) + t * t * b[1]]; };
  const AMB = "255,184,104", CRM = "255,232,190";

  // ---------- People: 100 units tall, soles at 0,0, looking right ----------
  const SK = [["#f2c39a", "#a9695a"], ["#c98a62", "#7c4a44"], ["#8a5a46", "#4e3038"], ["#e7ae84", "#96594f"]];
  function person(x, X, Y, h, o = {}) {
    const k = h / 100, sk = SK[o.skin || 0], coat = o.coat || "#5b4a6b", dark = o.dark || "#2a2140", hair = o.hair || "#2a1d2c", rim = o.rim || "rgba(255,196,130,.75)", p = o.pose || "stand", b = o.bob || 0;
    x.save(); x.translate(X, Y); x.scale(o.flip ? -k : k, k); if (o.tilt) x.rotate(o.tilt); x.lineCap = x.lineJoin = "round";
    const limb = (pts, w, c) => S(x, pts, w, c), HAND = (a, b2) => O(x, a, b2, 3.6, sk[0]);
    // legs
    const legs = { stand: [[[-3, -46], [-5, -24], [-5, -3]], [[4, -46], [5, -24], [5, -3]]], walk: [[[-2, -46], [-9, -26], [-17, -7]], [[2, -46], [10, -26], [11, -3]]], run: [[[-2, -46], [-8, -28], [-28, -22]], [[2, -46], [18, -34], [20, -12]]], sit: [[[0, -46], [20, -44], [21, -20]], [[2, -44], [17, -41], [15, -18]]] }[p === "wave" || p === "reach" || p === "serve" || p === "open" || p === "hold" ? "stand" : p] || [];
    if (!o.bust) for (const [i, l] of legs.entries()) { limb(l, 8.4, i ? dark : LOOK.mix ? dark : dark); const e = l[2]; B(x, e[0] - 4, e[1] - 2, 13, 5.4, 2.4, "#1c1426"); }
    // back arm
    const arms = { stand: [[-7, -74], [-11, -58], [-8, -45]], walk: [[-4, -74], [-12, -60], [-7, -48]], run: [[-4, -74], [-18, -66], [-14, -52]], wave: [[-7, -74], [-12, -60], [-9, -46]], reach: [[-2, -76], [12, -88], [22, -102]], open: [[-2, -76], [13, -84], [27, -94]], serve: [[-4, -73], [8, -62], [21, -61]], hold: [[-4, -73], [5, -60], [16, -58]], sit: [[-6, -74], [-10, -60], [0, -50]] };
    const fronts = { stand: [[7, -74], [11, -59], [9, -45]], walk: [[5, -74], [13, -60], [19, -50]], run: [[5, -74], [16, -62], [27, -70]], wave: [[7, -75], [19, -84], [20 + 4 * Math.sin(b), -102]], reach: [[6, -76], [20, -86], [30, -101]], open: [[7, -73], [20, -68], [33, -74]], serve: [[7, -73], [17, -58], [29, -63]], hold: [[7, -73], [14, -58], [21, -55]], sit: [[6, -73], [16, -61], [23, -52]] };
    limb(arms[p], 8, o.sleeve || o.coat2 || coat); HAND(...arms[p][2]);
    // body
    const long = o.long ? -22 : -43; const g = lg(x, -14, 0, 14, 0, [[0, o.coat2 || coat], [0.6, coat], [1, coat]]);
    x.fillStyle = g; x.beginPath(); x.moveTo(-5, -80); x.bezierCurveTo(-14, -78, -13, -62, -10, -54); x.lineTo(o.long ? -14 : -10, long); x.quadraticCurveTo(0, long + 4, o.long ? 14 : 10, long); x.lineTo(10, -54); x.bezierCurveTo(13, -62, 14, -78, 5, -80); x.closePath(); x.fill();
    if (o.stripe) { x.save(); x.clip(); for (let i = 0; i < 6; i++) R(x, -16, -78 + i * 7, 32, 2.6, o.stripe); x.restore(); }
    if (o.apron) { x.fillStyle = o.apron; x.beginPath(); x.moveTo(0, -70); x.lineTo(9, -70); x.lineTo(12, long + 8); x.lineTo(-4, long + 9); x.closePath(); x.fill(); }
    if (o.bag) { S(x, [[-6, -78], [9, -50]], 1.6, "#3a2434"); B(x, 5, -53, 13, 12, 3, o.bag); }
    // head
    R(x, -3, -86, 6.4, 8, sk[1]); const hy = -92; O(x, 1, hy, 8.4, sk[0], 9.2); O(x, 9, hy + 1.4, 1.7, sk[0]);
    x.fillStyle = hair; x.beginPath();
    const st = o.style || "short";
    if (st === "bald") { x.ellipse(-5, hy + 1, 4, 5, 0, 0, TAU); }
    else { x.moveTo(6.6, hy - 6.6); x.bezierCurveTo(4, hy - 14, -10, hy - 13, -9.4, hy - 1); x.bezierCurveTo(-9.4, hy + 5, -7, hy + 7, -4.4, hy + 6); x.bezierCurveTo(-3.6, hy, 0, hy - 4, 6.6, hy - 6.6); }
    x.fill();
    if (st === "bun") O(x, -10, hy - 8, 5.2, hair); if (st === "long") { x.beginPath(); x.moveTo(-9, hy - 4); x.bezierCurveTo(-13, hy + 8, -14, hy + 18, -10, hy + 24); x.bezierCurveTo(-6, hy + 23, -4, hy + 12, -3.6, hy + 2); x.fill(); } if (st === "curly") for (const [a, c] of [[-8, -5], [-4, -10], [2, -11], [-10, 1], [-7, 5]]) O(x, a, hy + c, 4.4, hair);
    if (o.hat === "cap") { x.fillStyle = o.hatC || "#7a3b45"; x.beginPath(); x.ellipse(0, hy - 5.6, 9.6, 6.4, 0, Math.PI, 0); x.fill(); R(x, 2, hy - 6.4, 13, 2.2); } if (o.hat === "brim") { B(x, -13, hy - 7, 28, 2.8, 1.4, o.hatC || "#3a2434"); B(x, -7, hy - 15, 15, 9, 3.4); } if (o.hat === "beanie") { x.fillStyle = o.hatC || "#c2593f"; x.beginPath(); x.ellipse(0, hy - 4.6, 9.6, 8.6, -0.1, Math.PI, 0); x.fill(); R(x, -9.8, hy - 6, 19.4, 3.2); } if (o.hat === "hood") { x.fillStyle = coat; x.beginPath(); x.moveTo(8, hy - 9); x.bezierCurveTo(0, hy - 18, -15, hy - 12, -12, hy + 8); x.lineTo(-2, hy + 11); x.bezierCurveTo(-5, hy + 2, -2, hy - 6, 8, hy - 9); x.fill(); }
    if (o.scarf) { S(x, [[-6, -82], [1, -79.6], [7, -82]], 5, o.scarf); S(x, [[-5, -81], [-15, -76], [-22, -79 + 2 * Math.sin(b)]], 4, o.scarf); }
    O(x, 5.6, hy - 0.6, 1.05, "#2a1a28"); S(x, o.happy ? [[4.6, hy + 4], [6.4, hy + 5], [8, hy + 3.8]] : [[5.4, hy + 4.4], [8, hy + 4.2]], 0.9, "#7a3b3b"); O(x, 3.6, hy + 2.6, 1.9, "rgba(236,110,86,.3)");
    limb(fronts[p], 8, coat); HAND(...fronts[p][2]);
    // light on one edge
    x.strokeStyle = rim; x.lineWidth = 1.3; x.beginPath(); x.moveTo(6, -79); x.bezierCurveTo(13, -76, 12.6, -62, 10, -54); x.lineTo(o.long ? 13.4 : 9.6, long); x.stroke();
    if (o.item) o.item(x, fronts[p][2]); x.restore();
  }
  // A cat: "sit", "walk" or "loaf".
  function cat(x, X, Y, h, c, o = {}) { const k = h / 20; x.save(); x.translate(X, Y); x.scale(o.flip ? -k : k, k); x.fillStyle = c; const tw = 2 * Math.sin((o.t || 0) * 1.3);
    if (o.pose === "walk") { x.beginPath(); x.ellipse(0, -10, 10, 4.6, 0, 0, TAU); x.fill(); for (const [a, b] of [[-7, -9], [-4, -3], [5, 3], [8, 11]]) S(x, [[a, -8], [b, 0]], 2, c); O(x, 11, -15, 4, c); P(x, [[8, -17], [8.6, -22], [11, -18]]); P(x, [[11.4, -18], [14, -21.6], [14.4, -16.6]]); S(x, [[-9, -11], [-15, -15], [-16 + tw, -22]], 2, c); }
    else { x.beginPath(); x.moveTo(-6, 0); x.bezierCurveTo(-8, -9, -2, -14, 2, -14); x.bezierCurveTo(6, -12, 5, -4, 5.6, 0); x.fill(); O(x, 3.4, -16, 4.2, c); P(x, [[0, -18], [0.4, -23], [3.2, -19.4]]); P(x, [[4, -19.6], [6.8, -23], [7.2, -17.6]]); S(x, [[-5, -1], [-11, 0], [-13, 5 + tw]], 2.1, c); O(x, 5.2, -16.4, 0.7, "#ffd98a"); }
    x.restore(); }
  const bulb = (x, a, b, r, lit = 1) => { shine(x, a, b, r * 9, AMB, 0.42 * lit); O(x, a, b, r, lit ? "#fff0cc" : "#7f9fbd"); };
  function bulbs(x, a, b, sag, n, r, c, t) { Q(x, a, b, sag, 0.035, c); for (let i = 1; i < n; i++) { const q = on(a, b, sag, i / n); bulb(x, q[0], q[1] + r, r, 0.86 + 0.14 * Math.sin(t * 2 + i * 1.7)); } }
  function plant(x, X, Y, s, c, seed, fl) { const r = rnd(seed); for (let i = 0; i < 11; i++) { const a = -Math.PI * (0.1 + 0.8 * r()), l = s * (0.5 + 0.6 * r()), px = X + Math.cos(a) * l, py = Y + Math.sin(a) * l; S(x, [[X, Y], [px, py]], s * 0.07, c[0]); x.save(); x.translate(px, py); x.rotate(a); O(x, 0, 0, s * 0.24, i % 3 ? c[0] : c[1], s * 0.11); x.restore(); if (fl && i % 3 === 0) O(x, px, py, s * 0.13, fl); } }
  function trail(x, X, Y, len, c, seed) { const r = rnd(seed); S(x, [[X, Y], [X + 0.05, Y + len]], 0.03, c[0]); for (let i = 0; i < len / 0.13; i++) { x.save(); x.translate(X + (i % 2 ? 0.09 : -0.07), Y + i * 0.13); x.rotate(i % 2 ? 0.6 : 2.4); O(x, 0, 0, 0.11, r() < 0.3 ? c[1] : c[0], 0.055); x.restore(); } }
  function words(x, s, X, Y, h, c, wt = 500, al = "center") { x.save(); x.translate(X, Y); x.scale(h / 100, h / 100); x.font = LOOK.font(100, wt); x.textAlign = al; x.textBaseline = "middle"; x.fillStyle = c; x.fillText(s, 0, 6); x.restore(); }

  // ---------- A house. w: windows [[row y, count, kind]], colours for one family of light ----------
  function win(x, X, Y, w, h, o) {
    const f = o.frame, l = o.lit; R(x, X - 0.1, Y - 0.1, w + 0.2, h + 0.2, f); if (l) { x.fillStyle = lg(x, 0, Y, 0, Y + h, [[0, l === 2 ? "#ffe6bd" : "#ffd596"], [1, l === 2 ? "#ffc07a" : "#f29a57"]]); } else x.fillStyle = o.glass; x.fillRect(X, Y, w, h);
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); if (o.inside) o.inside(x, X, Y, w, h); else if (l) { const q = o.q || 0; if (q === 1) { R(x, X, Y, w * 0.24, h, "rgba(168,64,56,.5)"); R(x, X + w * 0.76, Y, w * 0.24, h); } if (q === 2) { S(x, [[X + w * 0.25, Y], [X + w * 0.25, Y + h * 0.18]], 0.05, "#5a2f38"); P(x, [[X + w * 0.08, Y + h * 0.33], [X + w * 0.17, Y + h * 0.17], [X + w * 0.33, Y + h * 0.17], [X + w * 0.42, Y + h * 0.33]], "#a4483c"); } if (q === 3) { R(x, X, Y + h * 0.68, w * 0.47, 0.08, "#7a4146"); for (let i = 0; i < 5; i++) R(x, X + 0.06 + i * 0.11, Y + h * 0.68 - 0.26 + (i % 2) * 0.05, 0.08, 0.26 - (i % 2) * 0.05, ["#7a3b45", "#3f6a72", "#b5603f", "#53406b", "#7f8a4e"][i]); } if (q === 4) plant(x, X + w * 0.65, Y + h, h * 0.4, ["#4f6a43", "#7f9150"], X * 9); } x.restore();
    if (!l) { x.fillStyle = "rgba(170,190,235,.16)"; P(x, [[X, Y + h * 0.7], [X, Y + h * 0.3], [X + w * 0.6, Y], [X + w, Y]]); }
    x.fillStyle = f; if (!o.open) { R(x, X + w / 2 - 0.035, Y, 0.07, h); R(x, X, Y + h * 0.36, w, 0.06); } R(x, X - 0.2, Y + h + 0.08, w + 0.4, 0.13, o.sill || f);
  }
  function balcony(x, X, Y, w, c, bars) { R(x, X, Y, w, 0.16, c); R(x, X, Y - 1.05, w, 0.09, c); for (let i = 0; i <= bars; i++) R(x, X + i * (w - 0.05) / bars, Y - 1.05, 0.05, 1.05, c); for (const a of [0.2, w - 0.4]) P(x, [[X + a, Y + 0.1], [X + a + 0.2, Y + 0.1], [X + a + 0.1, Y + 0.6]], c); }
  function laundry(x, a, b, sag, items, t, c) { Q(x, a, b, sag, 0.035, c); items.forEach((it, i) => { const u = (i + 0.6) / (items.length + 0.2), q = on(a, b, sag, u), sw = 0.08 * Math.sin(t * 1.4 + i); x.save(); x.translate(q[0], q[1]); x.transform(1, 0, sw, 1, 0, 0); x.fillStyle = it[1]; const z = it[2] || 1; x.scale(z, z);
      const pc = window.OURS && ["shirt", "trousers", "sheet", "sock"].includes(it[0]) && typeof DOWNTOWN !== "undefined" && DOWNTOWN.pic(it[0]); if (pc) { x.drawImage(pc, -1, -0.25, 2, 1.9); x.restore(); return; }
      if (it[0] === "shirt") P(x, [[-0.42, 0], [-0.72, 0.36], [-0.5, 0.54], [-0.38, 0.4], [-0.38, 1.12], [0.38, 1.12], [0.38, 0.4], [0.5, 0.54], [0.72, 0.36], [0.42, 0], [0.14, 0], [0, 0.13], [-0.14, 0]]); else if (it[0] === "sheet") { P(x, [[-0.75, 0], [0.75, 0], [0.75, 1.35], [0.3, 1.28], [-0.2, 1.38], [-0.75, 1.3]]); if (it[3]) for (let k = 0; k < 4; k++) R(x, -0.75, 0.2 + k * 0.28, 1.5, 0.1, it[3]); } else if (it[0] === "mitten") { x.scale(1.15, 1.15); x.translate(0, 0.1); P(x, [[-0.34, 0.1], [-0.38, 0.75], [-0.3, 1.05], [0, 1.14], [0.28, 1.05], [0.36, 0.75], [0.32, 0.1]]); S(x, [[0.34, 0.7], [0.56, 0.44]], 0.26, it[1]); B(x, -0.42, -0.06, 0.82, 0.24, 0.08, "#97292b"); } else if (it[0] === "sock") { P(x, [[-0.13, 0], [0.13, 0], [0.13, 0.42], [0.36, 0.5], [0.34, 0.66], [-0.13, 0.64]]); } else if (it[0] === "trousers") P(x, [[-0.32, 0], [0.32, 0], [0.4, 1.3], [0.12, 1.3], [0, 0.35], [-0.12, 1.3], [-0.4, 1.3]]); else if (it[0] === "dress") P(x, [[-0.2, 0], [0.2, 0], [0.24, 0.42], [0.55, 1.25], [-0.55, 1.25], [-0.24, 0.42]]);
      for (const p of [-0.22, 0.22]) R(x, p - 0.03, -0.1, 0.06, 0.2, "#e8c9a0"); x.fillStyle = "rgba(30,14,40,.16)"; R(x, 0.1, 0.4, 0.06, 0.6); x.restore(); }); }
  const awn = (x, X, Y, w, d, h, a, b, n) => { for (let i = 0; i < n; i++) { const p = X + w * i / n, q = X + w * (i + 1) / n, c = X + w / 2, sh = v => c + (v - c) * d; x.fillStyle = i % 2 ? a : b; x.beginPath(); x.moveTo(sh(p), Y); x.lineTo(sh(q), Y); x.lineTo(q, Y + h); x.arc((p + q) / 2, Y + h, (q - p) / 2, 0, Math.PI); x.closePath(); x.fill(); } x.fillStyle = lg(x, 0, Y, 0, Y + h, [[0, "rgba(255,240,210,.18)"], [1, "rgba(60,16,40,.28)"]]); P(x, [[X + w / 2 - w / 2 * d, Y], [X + w / 2 + w / 2 * d, Y], [X + w, Y + h], [X, Y + h]]); };
  function bricks(x, X, Y, w, h, c, seed, n) { const r = rnd(seed); x.fillStyle = c; for (let i = 0; i < n; i++) R(x, X + r() * (w - 0.5), Y + Math.floor(r() * h / 0.24) * 0.24, 0.36 + r() * 0.2, 0.11); }
  const steam = (x, X, Y, t, n, h, c = "255,226,196") => { for (let i = 0; i < n; i++) { const u = (t * 0.22 + i / n) % 1; shine(x, X + Math.sin(u * 5 + i) * 0.35 * u, Y - u * h, 0.35 + u * 1.1, c, 0.34 * Math.sin(u * Math.PI)); } };

  // The background strips of the real game, far and soft.
  function far(x, W, H, warm, d, o) { x.drawImage(LOOK.sky(W, warm, d, 1.5), 0, 0, W, H); if (o.tint) { x.fillStyle = o.tint; x.fillRect(0, 0, W, H); } o.layers.forEach(([i, X, dy, a]) => { const s = LOOK.strip(i, warm, d, 2); x.globalAlpha = a ?? 1; for (let q = -X; q < W; q += s.tile) x.drawImage(s, q, s.topY + dy, s.tile, s.hh); x.globalAlpha = 1; }); }
  function her(x, mode, o, px, py, fs, rot) { CAST.wear({ id: "lamplighter" }); const S0 = HERO.still(mode, o); HERO.place(S0, px, py, fs, rot); return { S: S0, draw: (e = {}) => HERO.draw(x, S0, px, py, fs, rot, false, { tail: 1, line: 1, ...e }) }; }
  const view = (x, s, gx, gy, f) => { x.save(); x.translate(gx, gy); x.scale(s, s); f(); x.restore(); };
  return { mix, clamp, lg, shine, canvas, grain, rnd, R, B, O, P, S, Q, on, person, cat, bulb, bulbs, plant, trail, words, win, balcony, laundry, awn, bricks, steam, far, her, view, AMB, CRM };
})();
