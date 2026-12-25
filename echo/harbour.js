// The harbour level (Nell, window 22): her father's boat is coming in, and the lighthouse is dark. Rocks lie in the way, each with a
// warning lamp nobody lit tonight. Swing low past one and it lights, and the boat sees it and steers round. This file lays out the
// course, sails the boat and draws the place; the sea itself is water.js, and she swings as in every other level (swing.js).
"use strict";
const HARBOUR = (() => {
  const { mix, clamp, lg, shine, rnd, R: B4, B, O, P, S, person, words, AMB, canvas } = PLACES;
  const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, ART = "echo/art/harbour/";
  const LANE = 0.56, HITS = 3, LONG = 6.2;   // how deep in the picture the boat sails (1 = right under her), how many rocks it can take, half its length in metres
  // What waits under each lantern: r a rock, w a great wave to go over, "" open water.
  const COURSE = ["", "", "r", "r", "", "r", "w", "r", "r", "w", "r", "r", "", "w", "r", "r", "r", "w", "r", "r"];
  const HOLD = ["ship", "crane", "pole"];

  function gen(R) {
    if (R.streets) return; preload();
    const r = runR, D = DIVE, FA = R.stageLen - 16, n = 1 + Math.round((FA - 28 - D.FIRST) / D.STEP), step = (FA - 28 - D.FIRST) / (n - 1); R.streets = []; R.gN = 0;
    R.sea = { boat: { x: -3, q: LANE, vx: 0, hits: 0, list: 0, bump: 9, lane: LANE }, rocks: [], waves: [], holds: [], t0: R.t };
    for (let i = 0; i <= n; i++) {
      const x = i ? D.FIRST + step * (i - 1) : 2, to = i === n ? R.stageLen + 6 : (i ? x + step : D.FIRST) - D.BACK, from = i ? x - D.BACK : -34, what = i && i < n ? COURSE[i % COURSE.length] : "";
      const a = { x, y: D.Y + (i % 2 ? 1.5 : -1.5) + r(), kind: "lamp", id: ++R.gN, ph: r() * 6, type: "", sec: "dive", hall: what === "w" }; if (i) { R.anchors.push(a); R.sea.holds.push({ x, y: a.y, kind: HOLD[(i + 2) % 3], n: i }); }
      const hall = what === "w" ? { x0: x - 7, x1: x + 7, h: D.HALL, litT: -1, n: 200 + i, seed: r(), wave: true, hall: true } : null; if (hall) { R.blds.push(hall); R.sea.waves.push(hall); }
      const rock = what === "r" ? { x: x + 19 + r() * 4, q: LANE + (r() - 0.5) * 0.03, w: 5 + r() * 2.2, kind: i % 3, lit: null, hit: null, side: i % 2 ? 1 : -1 } : null; if (rock) R.sea.rocks.push(rock);
      R.streets.push({ x0: from, x1: to, n: i, hall, rock, houses: [] });
    }
    R.anchors.push({ x: FA, y: 46, kind: "lamp", id: ++R.gN, ph: 0, type: "", final: true, sec: "dive" }); R.sea.holds.push({ x: FA, y: 46, kind: "crane", n: 90 });
    R.lastA = { x: FA + 46, y: 42, kind: "lamp", id: ++R.gN, ph: 0, type: "" }; R.anchors.push(R.lastA); R.genX = R.stageLen + HOME.X + HOME.W + 4;
  }

  // ---------- The boat ----------
  function sail(R, dt) {
    const A = R.sea, b = A.boat; b.bump += dt; for (const k of A.rocks) if (k.lit != null) k.lit += dt;
    if (R.cleared) { const to = R.stageLen + HOME.X - 4; b.vx = Math.max(0, Math.min(15, (to - b.x) * 0.9)); b.x += b.vx * dt; b.yaw = (b.yaw || 0) + ((0.72 - b.q) * -120 - (b.yaw || 0)) * Math.min(1, dt * 2); b.q += (0.72 - b.q) * Math.min(1, dt * 0.8); return; }
    const want = R.px - 5 + 3 * Math.sin(R.t * 0.5), v = Math.max(0, Math.min(30, (want - b.x) * 2.2 + Math.max(0, R.vx) * 0.8)); b.vx += (v - b.vx) * Math.min(1, dt * (b.bump < 0.9 ? 1.2 : 2.6)); b.x += b.vx * dt;
    let lane = LANE;
    for (const k of A.rocks) { const d = k.x - b.x; if (k.lit != null && d < 40 && d > -9) lane = LANE + k.side * 0.15; else if (k.lit == null && k.hit == null && d < LONG + k.w * 0.5 && d > -2) hit(R, k); if (k.hit != null && d > -9 && d < 14) lane = LANE + 0.12; }
    b.yaw = (b.yaw || 0) + (clamp((b.q - lane) * 190 + 2.5 * Math.sin(R.t * 0.6), -24, 24) - (b.yaw || 0)) * Math.min(1, dt * 2.6);
    b.lane += (lane - b.lane) * Math.min(1, dt * 3.4); b.q += (b.lane - b.q) * Math.min(1, dt * 3.4); b.list += (Math.min(0.12, b.hits * 0.05) - b.list) * Math.min(1, dt * 1.6);
  }
  const BOAT_WHY = "The boat couldn't see the rocks";
  function hit(R, k) {
    const b = R.sea.boat; k.hit = R.t; b.hits++; b.bump = 0; b.vx *= 0.25; R.sea.spray = { x: k.x - k.w * 0.5, q: k.q, t: R.t }; R.shake = Math.max(R.shake || 0, 0.3);
    if (R.attract) return; sfx.bump(); buzz([20, 40, 20]);
    if (b.hits >= HITS && fallEnds(R)) { swingFall(R, BOAT_WHY); return; }
    runMsg(b.hits === 1 ? "The boat hit a rock" : "One more and it can't go on", "Swing low to light the rocks.", 2, true);
  }

  // Starting again from halfway: the boat is where she is, and the rocks behind them are past.
  function resume(R, cp) { const A = R.sea, b = A.boat, w = cp.sea || { hits: 0, lit: [] }; b.x = R.px - 5; b.vx = 14; b.hits = Math.min(1, w.hits); A.rocks.forEach((k, i) => { if (k.x < b.x + LONG + 6) { if (w.lit[i]) k.lit = 9; else k.hit = -9; } }); }

  // ---------- Pictures made once ----------
  const kept = new Map(), once = (key, w, h, q, f) => { let c = kept.get(key); if (!c) { const [cv, x] = canvas(w, h, q); f(x); c = { c: cv, w, h }; kept.set(key, c); if (kept.size > 24) kept.delete(kept.keys().next().value); } return c; };
  // Pictures lit and shaded in Blender (tools/blender/harbour.py) in our own flat colours: one by moonlight, one by her lamp, laid over
  // it as light when she comes near. HARBOUR_ART (echo/art/harbour/art.js) says where everything sits in them.
  const imgs = {}, img = n => { let a = imgs[n]; if (!a) { a = imgs[n] = new Image(); a.onload = () => { a.ok = true; }; a.src = window.ART_IN && window.ART_IN[n] || ART + n + ".webp"; } return a.ok ? a : null; }, A0 = () => typeof HARBOUR_ART === "undefined" ? null : HARBOUR_ART;
  function put(x, n, w, h, ox, oy, warm, cell) { const a = img(n), b = warm > 0.02 && img(n + "_warm"); if (!a) return false; const [sx, sy, sw, sh] = cell || [0, 0, a.width, a.height]; x.drawImage(a, sx, sy, sw, sh, -ox, -oy, w, h); if (b) { x.save(); x.globalCompositeOperation = "lighter"; x.globalAlpha *= Math.min(1, warm); x.drawImage(b, sx, sy, sw, sh, -ox, -oy, w, h); x.restore(); } return true; }
  function preload() { if (A0()) for (const n of ["boat", "rock0", "rock1", "rock2", "ship", "light"]) { img(n); img(n + "_warm"); } }

  const HZ = 0.53;
  function skyPic(W, H) { const h = Math.ceil(H * HZ) + 2; return once(`sky${W}x${H}`, W, h, 1.5, x => {
    x.fillStyle = lg(x, 0, 0, 0, h, [[0, "#07161f"], [0.45, "#143440"], [0.8, "#3b6266"], [1, "#8ba8a6"]]); x.fillRect(0, 0, W, h);
    const r0 = rnd(5); for (let i = 0; i < W / 3; i++) { const y = r0() * h * 0.62, a = (1 - y / (h * 0.66)) * (0.2 + 0.7 * r0()); O(x, r0() * W, y, 0.35 + r0() * 0.75, `rgba(230,240,238,${a})`); }
    const mx = W * 0.235, my = h * 0.4; shine(x, mx, my, 190, "190,220,216", 0.6); O(x, mx, my, 31, "#eef3e6"); for (const [a, b, c] of [[-9, -7, 8], [11, 5, 6], [-3, 14, 5], [9, -14, 3.6]]) O(x, mx + a, my + b, c, "rgba(150,176,172,.3)"); LOOK.grain(x, W, h, 0.04); }); }
  // The far shore: hills, sleeping cranes and ships, and houses that light up as the boat comes nearer.
  const TILE = 900;
  function shorePic(lit) { return once("shore" + lit, TILE, 130, 2, x => {
    const Y = 122; x.fillStyle = "#5d8485"; x.beginPath(); x.moveTo(0, Y); for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 2; x.lineTo(u * TILE, Y - 26 - 12 * Math.sin(a * 2 + 1) - 7 * Math.sin(a * 5)); } x.lineTo(TILE, Y); x.fill();
    x.fillStyle = "#476d71"; x.beginPath(); x.moveTo(0, Y); for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 2; x.lineTo(u * TILE, Y - 13 - 6 * Math.sin(a * 3) - 3 * Math.sin(a * 7 + 2)); } x.lineTo(TILE, Y); x.fill();
    const r = rnd(41); for (let i = 0; i < 44; i++) { const X = r() * (TILE - 20), w = 7 + r() * 11, h = 7 + r() * 15, y = Y - 4; x.fillStyle = r() < 0.5 ? "#3a5f65" : "#41666a"; x.fillRect(X, y - h, w, h + 6); P(x, [[X - 1.5, y - h], [X + w / 2, y - h - 4 - r() * 4], [X + w + 1.5, y - h]], "#33575d"); for (let k = 0; k < 3; k++) if (r() < 0.7) { const wx = X + 1.6 + r() * (w - 4), wy = y - h + 2 + r() * (h - 4); if (lit) { shine(x, wx + 0.8, wy + 1, 5, AMB, 0.5); B4(x, wx, wy, 1.7, 2.3, "#ffdf9e"); } else B4(x, wx, wy, 1.7, 2.3, "#2c4c53"); } }
    const crane = (X, k, c) => { x.save(); x.translate(X, Y); x.scale(k, k); for (const p of [[[0, 0], [8, -88]], [[20, 0], [12, -88]], [[2, -26], [18, -26]], [[4, -52], [16, -52]], [[2, -26], [15, -52]], [[18, -26], [5, -52]], [[-34, -92], [78, -118]], [[10, -88], [10, -128]], [[10, -128], [-32, -92]], [[10, -128], [76, -117]], [[64, -114], [64, -70]]]) S(x, p, 2.6, c); B4(x, 1, -98, 18, 12, c); B4(x, -38, -96, 13, 12, c); x.restore(); if (lit) { O(x, X + 10 * k, Y - 129 * k, 1.3, "#ffb59a"); } };
    crane(90, 0.62, "#456c70"); crane(150, 0.8, "#3d6368"); crane(560, 0.7, "#41686c"); crane(650, 0.55, "#4a7175");
    for (const [X, k] of [[300, 1], [430, 0.75], [770, 1.15]]) { x.save(); x.translate(X, Y); x.scale(k, k); P(x, [[0, -11], [62, -11], [56, 0], [6, 0]], "#335a60"); B4(x, 8, -19, 20, 9, "#335a60"); B4(x, 13, -26, 6, 8); if (lit) for (let i = 0; i < 6; i++) O(x, 10 + i * 8, -6, 1, "#ffe0a0"); x.restore(); } }); }

  // What the lanterns hang from. Units are metres, 0,0 is the lantern's hook seen from the waterline under it.
  const U = 14;   // px a metre in these pictures
  function holdPic(kind, y) { const top = 52, w = kind === "ship" ? 54 : 34, x0 = kind === "ship" ? 32 : 20; return once("hold" + kind + Math.round(y * 2), w * U, (top + 3) * U, 1.5, x => {
    x.save(); x.scale(U, U); x.translate(x0, top); const Y = -y - 1, WOOD = "#2b2a31", EDGE = "#6b5f5c", ROPE = "#3a5257";
    if (kind === "ship") {   // a tall ship asleep at her moorings, sails furled
      const mast = -15; for (const a of [-28, -4]) S(x, [[mast, Y - 6], [a, -4.6]], 0.08, ROPE); for (let i = 0; i < 17; i++) { const v = -6 - i * 1.9, k = (v - (Y - 6)) / (-4.6 - (Y - 6)); if (k < 0.12) break; S(x, [[mast, v], [mast + 11 * k, v]], 0.05, ROPE); }
      for (const X of [-24, mast, -6]) { const m = X === mast ? Y - 11 : Y + 9; S(x, [[X, -4], [X, m]], X === mast ? 0.62 : 0.44, WOOD); S(x, [[X - 0.18, -4], [X - 0.14, m]], 0.1, EDGE); }
      S(x, [[mast, Y - 10], [5, Y - 0.6]], 0.07, ROPE); S(x, [[mast, Y - 10], [-31, Y]], 0.07, ROPE); S(x, [[-24, Y + 9], [mast, Y + 6], [-6, Y + 9]], 0.06, ROPE); S(x, [[-6, Y + 9], [9, -7]], 0.07, ROPE);
      const yard = (a, b, v, z) => { S(x, [[a, v], [b, v - 0.4]], 0.42 * z, "#3a2f33"); S(x, [[a, v - 0.13], [b, v - 0.53]], 0.1 * z, "#86706a"); x.fillStyle = lg(x, 0, v - 1.5 * z, 0, v, [[0, "#d9d5c0"], [1, "#8f9a90"]]); x.beginPath(); x.moveTo(a + 1, v); x.bezierCurveTo(a + 2, v - 1.5 * z, a + 5, v - 1.4 * z, (a + b) / 2, v - 1.45 * z); x.bezierCurveTo(b - 5, v - 1.6 * z, b - 2, v - 1.6 * z, b - 0.6, v - 0.5); x.fill(); for (let i = 1; i < (b - a) / 2.3; i++) S(x, [[a + i * 2.3, v - 1.4 * z], [a + i * 2.3 + 0.15, v + 0.2]], 0.13, "#6b5a50"); };
      yard(-30, 4.4, Y, 1); yard(-26, -5, Y - 6.2, 0.7); yard(-29, -19, Y + 14, 0.7); yard(-11, -1, Y + 14, 0.7);
      if (!A0()) { x.fillStyle = "#33292f"; x.beginPath(); x.moveTo(-32, -6.4); x.quadraticCurveTo(-20, -4.2, -4, -4.6); x.quadraticCurveTo(3, -4.9, 8.6, -7); x.quadraticCurveTo(6.6, -2, 3, 1.4); x.lineTo(-28, 1.4); x.fill(); }
    } else if (kind === "crane") {   // a harbour crane on its stone foot, the lantern on its hook
      const c = "#33454d", e = "#5d7a80", X = -12; for (const [p, w1] of [[[[X - 2.6, -3], [X - 0.9, Y - 3]], 0.42], [[[X + 2.6, -3], [X + 0.9, Y - 3]], 0.42]]) S(x, p, w1, c); let l = -3; for (let i = 0; i < 11; i++) { const k0 = (l + 3) / Y, l2 = l + (Y) / 11, k1 = (l2 + 3) / Y, a = mix(2.6, 0.9, k0), b = mix(2.6, 0.9, k1); S(x, [[X - a, l], [X + b, l2]], 0.17, c); S(x, [[X + a, l], [X - b, l2]], 0.17, c); S(x, [[X - b, l2], [X + b, l2]], 0.2, c); l = l2; }
      S(x, [[X - 2.6, -3], [X - 0.9, Y - 3]], 0.09, e); B4(x, X - 1.8, Y - 5.4, 3.8, 3, "#a9503a"); B4(x, X + 0.4, Y - 5, 1.2, 1.4, "#ffd99a"); shine(x, X + 1, Y - 4.3, 2.4, AMB, 0.5);
      S(x, [[X - 7, Y - 5.6], [5, Y - 7.6]], 0.46, c); S(x, [[X - 7, Y - 5.8], [5, Y - 7.8]], 0.1, e); S(x, [[X, Y - 5], [X, Y - 11]], 0.3, c); S(x, [[X, Y - 11], [5, Y - 7.7]], 0.12, c); S(x, [[X, Y - 11], [X - 7, Y - 5.7]], 0.12, c); for (let i = 0; i < 8; i++) S(x, [[X + 1 + i * 2, Y - 7], [X + 2 + i * 2, Y - 8.1 - 2.2 * (1 - i / 8)]], 0.1, c); B4(x, X - 8.4, Y - 6.2, 3, 2.4, "#24333b"); S(x, [[0, Y - 7], [0, -y + 1.2]], 0.08, "#22303a"); O(x, 0, Y - 7, 0.4, e); O(x, 5, Y - 8, 0.24, "#ff9a7a"); shine(x, 5, Y - 8, 1.6, "255,130,96", 0.8);
      x.fillStyle = lg(x, 0, -4, 0, 2, [[0, "#58696c"], [1, "#1f3038"]]); x.beginPath(); x.moveTo(X - 5, 2); x.lineTo(X - 4.4, -3.6); x.lineTo(X + 4.4, -3.6); x.lineTo(X + 5, 2); x.fill(); B4(x, X - 4.8, -4, 9.6, 0.7, "#7c8f90"); const r = rnd(3); for (let j = 0; j < 7; j++) { const v = -3.1 + j * 0.62, e = 4.36 + j * 0.06; B4(x, X - e, v + 0.56, e * 2, 0.06, "rgba(10,24,32,.4)"); for (let i = 0; i < 8; i++) { const a = X - e + 0.1 + i * 1.24 - (j % 2) * 0.62, b = Math.min(X + e, a + 1.18), a2 = Math.max(X - e, a); if (b - a2 < 0.2) continue; B4(x, a2, v, b - a2, 0.54, `rgba(${r() < 0.5 ? "150,176,176" : "12,28,36"},${0.05 + 0.12 * r()})`); if (b < X + e) B4(x, b, v, 0.06, 0.56, "rgba(10,24,32,.4)"); } }
    } else {   // a mooring mast with its arm, on wooden piles
      const X = -9; for (const a of [-1.6, 0, 1.6]) { S(x, [[X + a * 1.3, 2], [X + a * 0.4, -9]], 0.7, "#2d2730"); S(x, [[X + a * 1.3 - 0.2, 2], [X + a * 0.4 - 0.2, -9]], 0.1, "#6b5a50"); } for (const v of [-2.4, -7.2]) S(x, [[X - 2, v], [X + 2, v]], 0.4, "#4a3a38"); S(x, [[X, -7], [X, Y - 4]], 0.56, WOOD); S(x, [[X - 0.16, -7], [X - 0.16, Y - 4]], 0.1, EDGE); S(x, [[X, Y - 2.6], [2.4, Y - 1.4]], 0.34, WOOD); S(x, [[X, Y - 2.75], [2.4, Y - 1.55]], 0.09, EDGE); S(x, [[X, Y + 4], [-4, Y - 1.9]], 0.2, WOOD); S(x, [[0, Y - 1.5], [0, -y + 1]], 0.08, WOOD); for (const [a, b] of [[-6, 0.05], [-13, 0]]) S(x, [[X, Y - 3.6], [X + a, 0]], 0.06, ROPE);
      B(x, X - 0.95, -13, 1.9, 2.6, 0.3, "#a9503a"); words(x, "7", X, -11.7, 1.7, "#e6eeea"); x.strokeStyle = "#e6d6bc"; x.lineWidth = 0.34; x.beginPath(); x.arc(X + 1.7, -7.8, 0.72, 0, 7); x.stroke();
    }
    // It stands in the water: the foot fades out where the sea closes over it.
    x.globalCompositeOperation = "destination-out"; x.fillStyle = lg(x, 0, -0.3, 0, 0.9, [[0, "rgba(0,0,0,0)"], [1, "#000"]]); x.fillRect(-60, -0.3, 120, 9); x.restore(); }); }
  // A rock, with its warning lamp on an iron post.
  function rockPic(kind) { return once("rock" + kind, 100, 84, 3, x => { const r = rnd(4 + kind * 5), n = 9, Y = 74, h = 25 + kind * 4, p = [[8, Y]]; for (let i = 1; i < n; i++) p.push([8 + 84 * i / n + (r() - 0.5) * 7, Y - h * Math.pow(Math.sin(i / n * Math.PI), 0.7) * (0.62 + 0.5 * r())]); p.push([92, Y]); p.push([86, Y + 8]); p.push([14, Y + 8]); P(x, p, "#14303a"); x.save(); x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.clip(); for (let i = 0; i < n; i++) P(x, [p[i], p[i + 1], [mix(p[i][0], 50, 0.35) + 6, Y + 8]], i % 2 ? "rgba(140,178,178,.3)" : "rgba(4,16,22,.4)"); x.fillStyle = lg(x, 0, Y - 8, 0, Y + 8, [[0, "rgba(4,16,22,0)"], [1, "rgba(4,16,22,.75)"]]); x.fillRect(0, Y - 8, 100, 18); x.restore(); }); }

  // ---------- The boat, alive: hull and house are one picture, everything that moves is drawn on it ----------
  function hullPic() { return once("hull", 176, 74, 4, x => { x.translate(88, 58);
    B(x, 36, -50, 27, 32, 3, "#e6eeea"); B(x, 32, -55, 35, 7, 2, "#a9503a"); B(x, 41, -45, 15, 14, 2, "#ffd99a");
    x.fillStyle = lg(x, 0, -28, 0, 10, [[0, "#2f7f80"], [0.55, "#1c5058"], [1, "#0f2f38"]]); x.beginPath(); x.moveTo(-74, -34); x.quadraticCurveTo(-30, -21, 30, -24); x.lineTo(76, -30); x.quadraticCurveTo(74, 0, 58, 10); x.lineTo(-44, 10); x.quadraticCurveTo(-64, -4, -74, -34); x.fill(); S(x, [[-73, -33], [-30, -22.4], [30, -23.4], [75, -29.4]], 3, "#e6eeea"); words(x, "Nell", 30, -10, 12, "#e6eeea"); for (const X of [-36, -14]) { O(x, X, -10, 6, "#a9503a"); O(x, X, -10, 2.8, "#1c5058"); } }); }
  function boat(x, X, Y, k, rot, t, o) {
    x.save(); x.translate(X, Y); x.scale(k, k); x.rotate(rot); const D = A0() && A0().boat, yaw = clamp((o.yaw || 0) / 3 + 8, 0, 16), i = Math.min(15, Math.floor(yaw)), f = yaw - i, ready = D && img("boat");
    const at = n => { const a = D.f[i].pts[n], b = D.f[i + 1].pts[n], q = D.f[i].o; return [mix(a[0], b[0], f) - q[0], mix(a[1], b[1], f) - q[1]]; }, P0 = { father: [24, -14], mate: [-8, -12], boom: [-34, -76], boomroot: [8, -92], flag: [8, -114], stack: [59, -66], window: [48, -38], masthead: [8, -126], net0: [-44, -22], net1: [-10, -22] }, p = n => ready ? at(n) : P0[n];
    const cell = j => [j % 5 * D.cw, Math.floor(j / 5) * D.ch, D.cw, D.ch], one = (j, a, w) => { x.globalAlpha = a; put(x, "boat", D.w, D.h, D.f[j].o[0], D.f[j].o[1], w, cell(j)); x.globalAlpha = 1; };
    const top = p("masthead"), bow = [ready ? 70 : 66, -27], aft = [-60, -34]; for (const a of [aft, bow]) S(x, [top, a], 0.8, "rgba(200,214,208,.8)");
    if (ready) { one(i, 1, o.warm); if (f > 0.02) one(i + 1, f, o.warm); } else { S(x, [[8, -20], [8, -122]], 3, "#3a2a2c"); S(x, [p("boomroot"), p("boom")], 2.2, "#3a2a2c"); }
    // What lives on board stands behind the near rail.
    x.save(); if (ready) { x.beginPath(); D.f[i].rail.forEach((a, n) => { const b = D.f[i + 1].rail[n], q = D.f[i].o, u = mix(a[0], b[0], f) - q[0], v = mix(a[1], b[1], f) - q[1] + 1; n ? x.lineTo(u, v) : x.moveTo(u, v); }); x.lineTo(110, -200); x.lineTo(-110, -200); x.closePath(); x.clip(); }
    const sway = Math.sin(t * 1.1) * 1.8 - rot * 34, bm = p("boom"), br = p("boomroot"), n0 = p("net0"), n1 = p("net1");
    { const e0 = [n0[0] + sway * 0.5, n0[1]], e1 = [n1[0] - 6 + sway * 0.3, n1[1]], N = 9, M = 11, g = (u, v) => { const a = [mix(bm[0], br[0], u * 0.62), mix(bm[1], br[1], u * 0.62)], b = [mix(e0[0], e1[0], u), mix(e0[1], e1[1], u)], sag = Math.sin(v * Math.PI) * (1 - u * 0.4); return [mix(a[0], b[0], v) + sag * (sway - 5) * 0.9 + Math.sin(t * 1.7 + v * 4 + u * 3) * 0.7 * v, mix(a[1], b[1], v)]; };
      x.fillStyle = "rgba(58,120,122,.26)"; x.beginPath(); for (let a = 0; a <= M; a++) x.lineTo(...g(0, a / M)); for (let a = M; a >= 0; a--) x.lineTo(...g(1, a / M)); x.fill(); x.strokeStyle = "rgba(196,218,210,.5)"; x.lineWidth = 0.6; x.beginPath(); for (let a = 0; a < N; a++) for (let b = 0; b < M; b++) { const q = g(a / N, b / M), w = g((a + 1) / N, (b + 1) / M), c = g((a + 1) / N, b / M), d = g(a / N, (b + 1) / M); x.moveTo(...q); x.lineTo(...w); x.moveTo(...c); x.lineTo(...d); } x.stroke(); for (let a = 0; a <= 5; a++) O(x, ...g(a / 5, 1), 1.5, "#e0b25c"); }
    { const fl = p("flag"), w = u => 3.4 * u * Math.sin(t * 8 - u * 5), g = [], h = []; for (let j = 0; j <= 8; j++) { const u = j / 8; g.push([fl[0] - 2 - 25 * u, fl[1] - 1 + 8 * u + w(u)]); h.push([fl[0] - 2 - 25 * u, fl[1] + 15 - 6 * u + w(u)]); } P(x, [...g, ...h.reverse()], "#b5543c"); x.fillStyle = lg(x, fl[0], 0, fl[0] - 27, 0, [[0, "rgba(40,10,14,.34)"], [0.3, "rgba(255,220,190,.14)"], [0.65, "rgba(40,10,14,.22)"], [1, "rgba(255,220,190,.1)"]]); x.fill(); }
    // Father and mate. When a lamp comes on ahead he points it out; at home they wave.
    const mood = o.home ? "wave" : o.point > 0 ? "reach" : "hold", ma = p("mate"), fa = p("father");
    person(x, ma[0], ma[1] + Math.sin(t * 1.9) * 0.6, 44, { flip: o.home ? 0 : 1, pose: o.home ? "wave" : "hold", b: 0, bob: t * 7, tilt: -rot * 0.7, coat: "#b5503f", hat: "beanie", hatC: "#e6eeea", skin: 0, dark: "#1f3f4a", happy: 1 });
    person(x, fa[0], fa[1] + Math.sin(t * 1.9 + 1) * 0.6, 58, { pose: mood, bob: t * 6 + 1, tilt: -rot * 0.8 + (o.flinch || 0) * 0.3, coat: "#f0b93c", coat2: "#c98a34", hat: "hood", skin: 0, long: 1, dark: "#1f3f4a", style: "bald", hair: "#dfe4df", happy: o.home || o.point > 0 }); x.restore();
    if (!ready) { const h = hullPic(); x.drawImage(h.c, -88, -58, 176, 74); }
    const st = p("stack"); for (let j = 0; j < 7; j++) { const u = (t * 0.5 + j / 7) % 1; shine(x, st[0] - u * 52 + Math.sin(u * 7 + j) * 3, st[1] - 2 - u * 26, 3 + u * 13, "206,224,220", 0.34 * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - u)); }
    const wi = p("window"); shine(x, wi[0], wi[1], 26, AMB, 0.4); O(x, ...top, 4, "#fff0c8"); shine(x, ...top, 44, "255,214,140", 0.9); x.restore();
  }

  // ---------- One frame ----------
  let fogC = null; const parts = [];
  function draw(ctx, V) {
    const { R, W, H, s, X, Y, cam, t, calm, fdt } = V, A = R.sea, hz = Math.round(H * HZ), left = R.stageLen + HOME.X + HOME.POST - cam.x, E = Y(0) - hz, T = calm ? t * 0.45 : t, b = A.boat, eye = WATER.EYE;
    const px = (wx, q) => W / 2 + (wx - cam.x) * s * q, py = q => hz + E * q, zq = q => eye / q, home = R.homeAt != null ? smooth((t - R.homeAt - 0.3) / 1.4) : 0;
    const storm = 0.85 + 0.75 * smooth((R.px / R.stageLen - 0.5) / 0.25) * (1 - home * 0.6), sky = skyPic(W, H); ctx.drawImage(sky.c, 0, 0, W, sky.h);
    // Clouds and the far shore drift by at their own distance.
    if (!A.clouds) A.clouds = [0, 1, 2, 3].map(i => ({ x: i * 0.31, y: 0.42 + 0.12 * (i % 3), w: 150 + i * 30, a: 0.2 - i * 0.02 })); for (const c of A.clouds) { const w = c.w * 2, xx = ((c.x * (W + w) - cam.x * 0.25 - T * 3) % (W + w) + W + w) % (W + w) - c.w; ctx.save(); ctx.translate(xx, hz * c.y); ctx.scale(1, 0.09); shine(ctx, 0, 0, c.w, "206,226,222", c.a); ctx.restore(); }
    const go = clamp(R.px / R.stageLen), warmth = smooth(((R.awake || 0) / Math.max(1, R.streets.length - 1) - 0.1) / 0.8), so = ((cam.x * 1.1) % TILE + TILE) % TILE;
    for (const [im, a] of [[shorePic(false), 1], [shorePic(true), Math.max(warmth, home)]]) if (a > 0.01) { ctx.globalAlpha = a; for (let q = -so; q < W; q += TILE) ctx.drawImage(im.c, q, hz - 121, TILE, 130); ctx.globalAlpha = 1; }
    // ---- The lighthouse far ahead: dark, and closer as you go.
    const seen = clamp((left - 34) / 16) * (1 - home); if (seen > 0) { const k = mix(0.42, 0.15, clamp(left / R.stageLen)), lx = W * (0.62 + 0.24 * clamp(left / R.stageLen)); ctx.globalAlpha = seen; tower(ctx, lx, hz + 3, k * 17, 0, T); ctx.globalAlpha = 1; }

    // ---- The sea.
    const low = clamp((24 - R.py) / 14) * (R.over ? 0.4 : 1), warm3 = [1, 0.72, 0.38], swell = (x, q) => WATER.swellAt(x, zq(q), T, storm), by = swell(b.x, b.q), lamps = [], rocks = [];
    const beamX = R.px + 7 + 5 * low, beamQ = 0.62; lamps.push([beamX, zq(beamQ), 4 + 6 * low, 13, warm3, 0.18 + 0.95 * low]); lamps.push([b.x + 0.6, zq(b.q), 4.5, 7.4, [1, 0.78, 0.45], 0.85]);
    const hulls = []; for (const h of A.holds) { const [a, c, r] = { ship: [-30.5, 5.6, 7], crane: [-17, -7, 5], pole: [-11.4, -6.6, 3.4] }[h.kind], x = X(h.x + (a + c) / 2); if (Math.abs(x - W / 2) < W / 2 + (c - a) * s) hulls.push([h.x + a, h.x + c, eye, r]); } if (left < 40) hulls.unshift([R.stageLen + HOME.X + HOME.POST - 15, R.stageLen + HOME.X + HOME.POST + 15, eye, 5]);
    if (home > 0) lamps.push([R.stageLen + HOME.X + 9.5, zq(0.7), 26, 20, [1, 0.84, 0.55], 1.3 * home]);
    const vis = A.rocks.filter(k => { const x = px(k.x, k.q); return x > -80 && x < W + 140; }); for (const k of vis) { if (k.lit != null && lamps.length < 7) lamps.push([k.x, zq(k.q) - 0.6, 4, 4.4, [1, 0.62, 0.3], Math.min(1, k.lit * 3) * (calm ? 0.8 : 0.72 + 0.28 * Math.sin(t * 3 + k.x))]); rocks.push([k.x, zq(k.q), k.w * 0.46, 0.8]); }
    WATER.draw(ctx, W, H, { y: hz, E, s, cam: cam.x, t: T, storm, warm: home * 0.35, moon: W * 0.235, lamps, rocks, boat: [b.x, zq(b.q) - 0.6, LONG * 0.92, clamp(b.vx / 13)], hulls });

    // ---- What floats: far things first.
    const list = vis.map(k => ({ q: k.q, f: () => rockDraw(ctx, k, px(k.x, k.q), py(k.q), s * k.q, t, calm, low, beamX) })); list.push({ q: b.q, f: () => { const k = s * b.q * LONG * 2 / 176, soon = vis.some(r => r.lit != null && r.lit < 1.6 && r.x > b.x), lit1 = low * clamp(1 - Math.abs(beamX - b.x) / 13), jolt = b.bump < 1 ? Math.sin(b.bump * 22) * (1 - b.bump) * 0.12 : 0;
      boat(ctx, px(b.x, b.q), py(b.q) - by.h * s * b.q - 1 * k, k, clamp(-by.s * 0.8, -0.1, 0.1) - 0.02 - clamp(b.vx / 30) * 0.05 + b.list + jolt, t, { yaw: b.yaw || 0, warm: Math.max(lit1 * 0.8, home * 0.7, vis.reduce((m, r) => r.lit == null ? m : Math.max(m, 0.5 * clamp(1 - Math.abs(r.x - b.x) / 11)), 0)), home: home > 0.3, point: soon ? 1 : 0, flinch: b.bump < 0.7 ? 1 - b.bump : 0 }); bow(ctx, px(b.x + LONG * 0.86, b.q), py(b.q) - by.h * s * b.q, s * b.q, b.vx, t, calm); } });
    for (let i = Math.floor((cam.x - 40) / 37); i < (cam.x + 60) / 37; i++) { const r = rnd(i * 7 + 900), k = r(), q = 0.3 + 0.12 * r(), wx = i * 37 + r() * 18; if (k < 0.42 && wx < R.stageLen) list.push({ q, f: () => dinghy(ctx, px(wx, q), py(q) - swell(wx, q).h * s * q, s * q, swell(wx, q).s, t, i) }); else if (k > 0.74 && wx < R.stageLen - 6) { const q2 = 0.86; list.push({ q: q2, f: () => buoy(ctx, px(wx, q2), py(q2) - swell(wx, q2).h * s * q2, s * q2, swell(wx, q2).s, t) }); } }
    list.sort((a, c) => a.q - c.q).forEach(o => o.f());
    if (A.spray) { const u = t - A.spray.t; if (u < 1.1) { const x0 = px(A.spray.x, A.spray.q), y0 = py(A.spray.q), z = s * A.spray.q, r = rnd(Math.floor(A.spray.t * 10)); for (let i = 0; i < 26; i++) { const a = -Math.PI * (0.12 + 0.76 * r()), v = 5 + r() * 7, xx = x0 + Math.cos(a) * v * u * z * 0.8, yy = y0 + (Math.sin(a) * v * u + 7 * u * u) * z; if (yy < y0 + 4) O(ctx, xx, yy, (0.12 + 0.2 * r()) * z * (1 - u * 0.6), `rgba(230,240,238,${0.9 * (1 - u / 1.1)})`); } } }

    // ---- Fog over the water, and her light opens it.
    const fog = smooth((go - 0.36) / 0.06) * (1 - smooth((go - 0.62) / 0.06)) * 0.85 + 0.28; fogDraw(ctx, W, H, hz, E, cam.x * s * 0.5, T, fog * (1 - home * 0.8), [[px(beamX, beamQ), py(beamQ) - 20, 60 + 110 * low], [px(b.x, b.q), py(b.q) - 40, 78], ...vis.filter(k => k.lit != null).map(k => [px(k.x, k.q), py(k.q) - 16, 70])]);

    // ---- Right under her: what the lanterns hang from, the great waves, and the lighthouse at the end.
    for (const h of A.holds) { const x = X(h.x), z = s / U, w = h.kind === "ship" ? [32, 54] : [20, 34]; if (x - w[0] * s > W + 20 || x + (w[1] - w[0]) * s < -20) continue; const im = holdPic(h.kind, h.y); ctx.drawImage(im.c, x - w[0] * s, Y(52), im.w * z, im.h * z); if (h.kind === "ship" && A0()) { const D = A0().ship; ctx.save(); ctx.translate(x, Y(0)); ctx.scale(s, s); put(ctx, "ship", D.w, D.h, D.o[0], D.o[1], low * clamp(1 - Math.abs(R.px - h.x + 12) / 26) * 0.55); ctx.restore(); } }
    for (const w of A.waves) { const c = (w.x0 + w.x1) / 2, x = X(c); if (x < -16 * s || x > W + 30 * s) continue; const up = smooth(1 - Math.abs(c - R.px - 2) / 46) * 0.4 + 0.6; WATER.wave(ctx, W, H, { x, y: Y(0), s, t: T, h: w.h * 0.98 * up, low: low * clamp(1 - Math.abs(R.px - c) / 22) }); }
    if (left < 40) { homeLight(ctx, V, T, home, px, py); }
    gulls(ctx, W, H, V, T);
  }
  // Her light falls on the water where she aims it.
  function beam(ctx, V, lamp) {
    const { R, W, H, s, X, Y, cam } = V, low = clamp((24 - R.py) / 14) * (R.over ? 0.4 : 1); if (R.cleared || low < 0.03) return; const hz = Math.round(H * HZ), q = 0.62, gx = W / 2 + (R.px + 7 + 5 * low - cam.x) * s * q, gy = hz + (Y(0) - hz) * q, [ax, ay] = lamp; if (gy < ay + 20) return;
    ctx.save(); ctx.globalCompositeOperation = "screen"; const g = lg(ctx, ax, ay, gx, gy, [[0, `rgba(255,214,146,${0.13 * low})`], [0.6, `rgba(255,200,126,${0.07 * low})`], [1, "rgba(255,196,120,0)"]]); for (let i = 1; i <= 6; i++) { const w = (4 + 6 * low) * s * q * i / 6; P(ctx, [[ax, ay], [gx + w, gy + 4], [gx - w, gy + 4]], g); } ctx.restore();
  }
  function rockDraw(x, k, X, Y, z, t, calm, low, beamX) {
    const D = A0() && A0()["rock" + k.kind], w = k.w * 1.16 * z, h = w * 0.84, near = k.lit != null ? 0.8 : low * clamp(1 - Math.abs(beamX - k.x) / 14) * 0.7; { let ok = false; if (D) { const m = k.w * 1.16 * z / 92; x.save(); x.translate(X, Y); x.scale(m, m); ok = put(x, "rock" + k.kind, D.w, D.h, D.o[0], D.o[1], near); x.restore(); } if (!ok) x.drawImage(rockPic(k.kind).c, X - w / 2, Y - h * 0.9, w, h); }
    const px = X + w * 0.06, top = Y - h * 0.62, y1 = top - 2.3 * z; S(x, [[px, top + 0.5 * z], [px, y1]], 0.16 * z, "#1a242c"); S(x, [[px - 0.55 * z, top + 0.7 * z], [px, top - 0.7 * z], [px + 0.55 * z, top + 0.7 * z]], 0.09 * z, "#1a242c");
    const on = k.lit == null ? 0 : clamp(k.lit / 0.25), pul = calm ? 1 : 0.82 + 0.18 * Math.sin(t * 3 + k.x); B(x, px - 0.42 * z, y1 - 1.05 * z, 0.84 * z, 1.1 * z, 0.16 * z, on ? "#ffe9bd" : "#38525a"); P(x, [[px - 0.6 * z, y1 - 1 * z], [px, y1 - 1.6 * z], [px + 0.6 * z, y1 - 1 * z]], "#a9503a"); B4(x, px - 0.5 * z, y1, 1 * z, 0.16 * z, "#1a242c");
    if (on) { shine(x, px, y1 - 0.5 * z, 5.6 * z * pul, "255,176,96", 0.85 * on); shine(x, px, y1 - 0.5 * z, 1.8 * z, "255,240,206", on); if (k.lit < 0.7) { const u = k.lit / 0.7; x.strokeStyle = `rgba(255,224,170,${1 - u})`; x.lineWidth = 2 * (1 - u) + 0.5; x.beginPath(); x.ellipse(px, y1 - 0.5 * z, (1 + 7 * u) * z, (1 + 7 * u) * z, 0, 0, 7); x.stroke(); } }
    if (near > 0.02) shine(x, X, Y - h * 0.3, w * 0.6, "255,186,110", 0.2 * near);
  }
  function bow(x, X, Y, z, v, t, calm) { const k = clamp(v / 16); if (k < 0.08) return; for (let i = 0; i < (calm ? 6 : 20); i++) { const u = (t * 1.9 + i * 0.137) % 1, r = rnd(i * 13 + Math.floor(t * 1.9 + i * 0.137)), a = r(), X2 = X - (0.4 + 2.4 * a) * u * z, Y2 = Y - (Math.sin(u * Math.PI) * (0.5 + 1.4 * r()) * k) * z + 0.2 * z; O(x, X2, Y2, (0.05 + 0.1 * r()) * z * (1 - u * 0.4), `rgba(232,242,240,${0.8 * k * (1 - u)})`); } shine(x, X - 0.6 * z, Y - 0.2 * z, 1.7 * z, "226,238,236", 0.5 * k); }
  function dinghy(x, X, Y, z, sl, t, n) { x.save(); x.translate(X, Y); x.scale(z, z); x.rotate(-sl); const c = ["#36585e", "#5b4a4e", "#2f5558"][Math.abs(n) % 3]; S(x, [[0.2, -0.8], [0.2, -7]], 0.16, "#24383f"); S(x, [[0.2, -6.7], [3, -1]], 0.05, "#5a7a7a"); S(x, [[0.2, -6.7], [-3, -1]], 0.05, "#5a7a7a"); S(x, [[0.2, -1.8], [-2.6, -2.2]], 0.34, "#b9b8a6"); x.fillStyle = c; x.beginPath(); x.moveTo(-3.4, -1.3); x.quadraticCurveTo(0, -0.7, 3.6, -1.5); x.quadraticCurveTo(3, 0.3, 2.2, 0.4); x.lineTo(-2.8, 0.4); x.closePath(); x.fill(); S(x, [[-3.3, -1.25], [0, -0.85], [3.5, -1.45]], 0.14, "#9db4b5"); x.restore(); }
  function buoy(x, X, Y, z, sl, t) { x.save(); x.translate(X, Y); const k = z / 14; x.scale(k, k); x.rotate(-sl * 1.6 + 0.09 * Math.sin(t * 1.3)); P(x, [[-13, 3], [-7, -20], [7, -20], [13, 3]], "#a9503a"); P(x, [[2, 3], [2, -20], [7, -20], [13, 3]], "rgba(60,16,24,.3)"); B4(x, -9.6, -13, 19, 5, "#e6eeea"); S(x, [[-6, -20], [-3, -36], [3, -36], [6, -20]], 1.6, "#5a7a7a"); const on = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 2.1)), 3); O(x, 0, -39, 3, "#ff8a6a"); shine(x, 0, -39, 26, "255,110,80", on); x.restore(); }
  function fogDraw(ctx, W, H, hz, E, off, t, a, holes) { if (a < 0.02) return; const q = 3, w = Math.ceil(W / q), h = Math.ceil(H * 0.4 / q), y0 = hz - H * 0.09; if (!fogC || fogC[0].width !== w || fogC[0].height !== h) fogC = canvas(w, h, 1); const [c, f] = fogC; f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = "source-over"; f.clearRect(0, 0, w, h); f.scale(1 / q, 1 / q); f.translate(0, -y0);
    for (let i = 0; i < 15; i++) { const r = rnd(i * 9 + 3), sp = W + 340, X = ((r() * sp - off * (0.4 + 0.5 * r()) - t * (6 + 8 * r())) % sp + sp) % sp - 170, Y = hz - 14 + r() * E * 0.52, z = 95 + r() * 90; f.save(); f.translate(X, Y); f.scale(1, 0.2 + 0.1 * r()); shine(f, 0, 0, z, "190,210,208", 0.62); f.restore(); }
    f.globalCompositeOperation = "destination-out"; for (const [X, Y, r] of holes) { const R = r * 1.25, g = f.createRadialGradient(X, Y, 0, X, Y, R); for (const [u, k] of [[0, 1], [0.35, 0.92], [0.65, 0.5], [0.85, 0.15], [1, 0]]) g.addColorStop(u, `rgba(0,0,0,${k})`); f.fillStyle = g; f.fillRect(X - R, Y - R, R * 2, R * 2); } /* not shine(): it always lightens, so black light paints smudges */ ctx.globalAlpha = Math.min(1, a); ctx.drawImage(c, 0, y0, w * q, h * q); ctx.globalAlpha = 1; }

  // ---------- The lighthouse ----------
  function tower(x, X, Y, z, on, t) { x.save(); x.translate(X, Y); const k = z / 17; x.scale(k * 0.11, k * 0.11); P(x, [[-52, 4], [-42, -8], [-22, -20], [20, -20], [40, -9], [54, 4]], "#2a4a52"); P(x, [[-17, -18], [-10, -132], [10, -132], [17, -18]], "#a9bdb8"); P(x, [[-15, -54], [-13.2, -86], [13.2, -86], [15, -54]], "#a9503a"); P(x, [[3, -18], [2, -132], [10, -132], [17, -18]], "rgba(16,40,48,.35)"); B4(x, -15, -138, 30, 6, "#16323a"); B4(x, -9, -158, 18, 20, "#0c2230"); P(x, [[-12, -157], [0, -170], [12, -157]], "#a9503a"); x.restore(); }
  function homeLight(x, V, t, on, px, py) {
    const { R, W, H, s, X, Y } = V, c = R.stageLen + HOME.X + HOME.POST, G = (a, b) => [X(c + a), Y(b)], poly = (p, col) => P(x, p.map(q => G(q[0], q[1])), col), h = HOME.H;
    // The beam comes round behind everything.
    if (on > 0) { const lx = X(c), ly = Y(HOME.TOP - 0.9); x.save(); x.globalCompositeOperation = "screen"; for (const d of [0, Math.PI]) { const a = t * 0.8 + d, w = Math.cos(a), f = (0.35 + 0.65 * Math.abs(w)) * on, l = 70 * s * w, sp = 5 * s; const g = lg(x, lx, 0, lx + l, 0, [[0, `rgba(255,232,178,${0.6 * f})`], [1, "rgba(255,214,140,0)"]]); P(x, [[lx, ly - 0.4 * s], [lx, ly + 0.4 * s], [lx + l, ly + sp], [lx + l, ly - sp]], g); } x.restore(); shine(x, lx, ly, 17 * s, "255,200,120", 0.6 * on); }
    // The pier with someone waiting, left of the rock.
    const p0 = X(c - 25), p1 = X(c - 5), pyy = Y(3.4); for (let i = 0; i < 6; i++) { const X2 = mix(p0, p1, (i + 0.5) / 6); B4(x, X2 - 0.3 * s, pyy, 0.6 * s, Y(-1.6) - pyy, "#241f28"); } B4(x, p0, pyy - 0.35 * s, p1 - p0, 0.4 * s, "#8a6652"); B4(x, p0, pyy + 0.05 * s, p1 - p0, 0.35 * s, "#4a3436"); for (let i = 0; i < 17; i++) B4(x, mix(p0, p1, i / 17), pyy - 0.35 * s, 1, 0.7 * s, "#2c2028");
    const nx = X(c - 11.5), jump = on > 0.4 && !V.calm ? Math.abs(Math.sin(t * 5)) * 0.35 * s : 0; S(x, [[X(c - 13.6), pyy], [X(c - 13.6), Y(8)]], 0.16 * s, "#241f28"); LOOK.lantern(x, X(c - 13.6), Y(8.2), s * 0.035, on > 0.4 ? 1 : 0); if (on > 0.4) shine(x, nx, pyy - 2 * s, 5 * s, AMB, 0.5 * on);
    person(x, nx, pyy - 0.35 * s - jump, 2.5 * s, { flip: 1, pose: on > 0.4 ? "wave" : "stand", bob: t * 8, coat: "#4f7f86", coat2: "#35606a", dark: "#2a2140", style: "long", hair: "#6a3b2c", skin: 0, happy: on > 0.4, scarf: "#c2593f", long: 1 });
    // Rock, tower and gallery: the picture made in Blender, and the lamp light over it when it comes on.
    const D = A0() && A0().light; x.save(); x.translate(X(c), Y(0)); x.scale(s, s); const ok = D && put(x, "light", D.w, D.h, D.o[0], D.o[1], on * 0.75); x.restore();
    if (!ok) { poly([[-15, -3], [-10, 2.2], [-7, 4], [6.6, 4.2], [13, 1.4], [15.4, -3]], "#1a3841"); poly([[-4.6, 3.8], [-3.3, h - 1.5], [3.3, h - 1.5], [4.6, 3.8]], "#c5d3cb"); poly([[-8.8, h - 0.5], [-8.8, h], [8.8, h], [8.8, h - 0.5]], "#3c5f67"); }
    if (on > 0.2) for (const n of ["w0", "w1", "w2"]) if (ok && D.pts[n]) { const a = D.pts[n], wx = X(c + a[0] - D.o[0]), wy = Y(D.o[1] - a[1]); B(x, wx - 0.42 * s, wy - 0.72 * s, 0.84 * s, 1.44 * s, 0.14 * s, `rgba(255,222,160,${on})`); shine(x, wx, wy, 3.4 * s, AMB, 0.6 * on); }
  }
  function gulls(x, W, H, V, t) { const { cam, s, R } = V; for (let i = 0; i < 5; i++) { const r = rnd(i * 17 + 2), sp = W + 200, k = 0.45 + 0.6 * r(), X = ((r() * sp - cam.x * s * 0.16 * k + t * (14 + 12 * r())) % sp + sp) % sp - 100, Y = H * (0.3 + 0.17 * r()) + Math.sin(t * 0.7 + i * 2) * 9, gl = 0.5 + 0.5 * Math.sin(t * 0.5 + i * 3), f = Math.sin(t * (6 + i) + i) * (gl > 0.55 ? 1 : 0.15); x.save(); x.translate(X, Y); x.scale(k, k); x.rotate(0.06 * Math.sin(t + i)); x.fillStyle = "#dfe9e4"; for (const d of [-1, 1]) { x.beginPath(); x.moveTo(d * 2, -1); x.quadraticCurveTo(d * 11, -10 - 7 * f, d * 25, -5 - 13 * f); x.quadraticCurveTo(d * 13, -4 - 5 * f, d * 3, 4); x.fill(); } O(x, 1, 1.4, 6.6, "#eef3ee", 3); P(x, [[7, 0.4], [11, 1.7], [7, 2.6]], "#f0a93c"); P(x, [[-5, 0], [-11, 1], [-5, 3]], "#9db4b5"); x.restore(); } }
  return { gen, sail, resume, draw, beam, preload, BOAT_WHY, HITS };
})();
