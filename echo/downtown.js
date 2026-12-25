// The first mission (window 1): she carries a lost boy home over Downtown. He holds on to an empty birdcage, and three of his things
// hang about the street, each a little off the easy way: a mitten down low, a kite up high, a paper boat on a roof. Her teacher stands
// by each of them, and taps his lantern twice when she does well. At the end the player taps twice back.
// This file lays out the street, keeps the boy and the teacher, and draws the place. She swings as in every other level (swing.js).
"use strict";
const DOWNTOWN = (() => {
  const { mix, clamp, lg, shine, rnd, R: B4, B, O, P, S, person, plant, win, laundry, awn, bricks, words, AMB, CRM, canvas } = PLACES;
  const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, DU = 25.8;
  const IR = "#3a1c36", FR = "#e8bf98", GLASS = "#2f2148";
  // Carrying someone: she falls slower and swings on a longer line.
  const HEAVY = { G: 0.84 }, LEN = 790, REACHED = 3.2, FIRST = 44, N = 16;
  const THINGS = [{ k: "mitten", x: 233, y: 11.4, say: "His mitten" }, { k: "kite", x: 350, y: 41, say: "His kite" }, { k: "boat", x: 490, y: 14.2, say: "His paper boat" }];
  // The houses, left to right: width, height, colours, what is on the roof, the shop below, a fire escape, then the gap after it.
  const HOUSES = [[9, 18, 0, "hatch", "Laundry", 1, 0], [8, 14.5, 1, "", "Newspapers", 0, 3.5], [10, 20.6, 0, "tank", "All night diner", 1, 3.5], [9, 16, 3, "loft", "Shoe repair", 0, 0], [8, 13, 1, "garden", "Flowers", 0, 3.5], [10.5, 19, 2, "chimney", "Records", 1, 0], [8.5, 15.5, 4, "mast", "Pharmacy", 0, 3.5], [9, 21, 0, "tank", "Tailor", 1, 0], [8, 14, 3, "hatch", "Barber", 0, 3.5], [10, 17.5, 1, "chimney", "Hardware", 1, 0], [9, 13.6, 4, "garden", "Keys cut", 0, 3.5]];
  const WALL = [["#7a3a48", "#c0664c"], ["#3d3d66", "#8a5768"], ["#5a3450", "#a85a58"], ["#33496a", "#80606e"], ["#84503f", "#cb8157"]];

  function gen(R) {
    if (R.town) return; const T = R.town = { houses: [], things: THINGS.map(o => ({ ...o, got: null })), posts: [], got: 0, taps: 0, tapAt: [], walk: [], cars: [] }, FA = R.stageLen - 16; R.gN = 0; R.roofRuns = [];
    R.streets = [];   // the wide swing of the long street: falling is the move (see DIVE)
    for (let i = 0; i < N; i++) R.anchors.push({ x: FIRST + (FA - 28 - FIRST) * i / (N - 1), y: 36 + [0.6, -1.2, 1.4, -0.4][i % 4], kind: "lamp", id: ++R.gN, ph: i, type: "", sec: "town" });
    R.anchors.push({ x: FA, y: 46, kind: "lamp", id: ++R.gN, ph: 0, type: "", final: true, sec: "town" }); R.lastA = { x: FA + 46, y: 42, kind: "lamp", id: ++R.gN, ph: 0, type: "" }; R.anchors.push(R.lastA); R.genX = R.stageLen + 400;
    // The street. Three places are fixed by the boy's things: the washing line, the house with the high roof, the roof with the pond.
    let x = -34, i = 0; const end = R.stageLen + HOME.X - 3.5, put = (w, h, c, roof, shop, esc, gap, more) => { T.houses.push({ x0: x, w, h, c, roof, shop, esc, seed: T.houses.length * 37 + 11, lit: x < 6 ? 9 : -1, gap, ...more }); x += w + gap; };
    const fixed = [[221.4, () => { put(8, 14, 3, "", "Barber", 0, 7.4, { post: 5.6 }); put(9, 17.5, 0, "chimney", "Laundry", 1, 3.5); }], [333, () => { put(8.5, 15, 1, "", "Newspapers", 0, 0, { post: 4 }); put(10, 24.2, 0, "tank", "All night diner", 1, 3.5); }], [463, () => { put(9.5, 15.4, 4, "", "Tailor", 0, 3.5, { post: 6 }); put(27, 13, 1, "pond", "Flowers", 0, 3.5, { deck: true }); }], [end, null]];
    for (const [at, f] of fixed) { for (; ;) { const left = at - x; if (left < 7) break; const q = HOUSES[i++ % HOUSES.length]; let w = q[0], g = q[6]; if (left < w + g + 7.5) { if (left > 19) w = (left - 3.5) / 2, g = 0; else { g = Math.min(3.5, Math.max(0, left - 7)); w = left - g; } } put(w, q[1], q[2], q[3], q[4], q[5] && w > 8.6 ? 1 : 0, g); } if (f) { x = at; f(); } }
    for (const h of T.houses) { if (h.post) T.posts.push({ x: h.x0 + h.post, y: h.h + 0.28, tap: -9 }); if (h.deck) R.blds.push({ x0: h.x0, x1: h.x0 + h.w, h: h.h + 0.28, thin: true, n: 900, litT: 0, seed: 0.3, deck: true }); }
    // Awnings that stick out over the pavement: a soft place to come down, and they throw her back up.
    for (const [k, X] of [62, 131, 244, 388, 540, 620].entries()) { const h = T.houses.find(q => X >= q.x0 + 0.5 && X < q.x0 + q.w - 0.5) || T.houses[0], c = h.x0 + h.w / 2; h.awn = true; R.blds.push({ x0: c - 3.2, x1: c + 3.2, h: 5.6, thin: true, pad: true, n: 910 + k, litT: 0, seed: 0.3 }); } R.padMsg = true;
    const r = rnd(77); for (let k = 0; k < 74; k++) T.walk.push({ x: -20 + k * 11 + r() * 6, d: r() < 0.5 ? 1 : -1, v: 0.7 + r() * 0.7, o: { coat: ["#5f9a92", "#8e3440", "#7a4a78", "#3f5f78", "#b5603f", "#d9a24a"][k % 6], long: k % 3 === 1, style: ["short", "long", "bun", "curly"][k % 4], skin: (k * 7) % 4, scarf: k % 4 === 0 ? "#e8a24e" : null, hat: k % 5 === 2 ? "beanie" : k % 7 === 3 ? "cap" : null, hatC: "#2f5a5c" } });
    for (let k = 0; k < 7; k++) T.cars.push({ x: 30 + k * 128 + r() * 50, v: 4 + r() * 2 });
  }

  // ---------- Every frame ----------
  const later = (T, R, s, f) => (T.todo || (T.todo = [])).push([R.t + s, f]);
  // Two taps on a lantern: two short flares and two small knocks.
  const knock = (T, R, who) => { who.tap = R.t; if (R.attract) return; sfx.tap(0); later(T, R, 0.26, () => sfx.tap(1)); };
  function tick(R, dt) {
    const T = R.town; if (T.todo) T.todo = T.todo.filter(([at, f]) => R.t < at || (f(), false));
    for (const h of T.houses) if (h.lit >= 0) h.lit += dt;
    const light = a => { for (const h of T.houses) if (h.lit < 0 && Math.abs(h.x0 + h.w / 2 - a.x) < 13 + h.w / 2) { h.lit = 0; R.lit++; } }; if (R.teth && R.caught) light(R.teth); if (R.homeAt != null) light({ x: R.stageLen + HOME.X });
    if (R.streetT > 3.9 && !(R.t - T.bump < 0.5)) T.bump = R.t;   // that shook him
    for (const o of T.things) if (o.got == null && !R.cleared && !R.over && Math.hypot(o.x - R.px, o.y - R.py - 1) < REACHED) {
      o.got = R.t; o.fx = o.x; o.fy = o.y; T.got++; R.happy = 1; swingFx(R, "light", o.x, o.y); const p = T.posts.reduce((a, b) => Math.abs(b.x - o.x) < Math.abs(a.x - o.x) ? b : a); if (!R.attract) { sfx.star(T.got - 1); buzz(14); runMsg(o.say, "", 1.5, true); } later(T, R, 0.5, () => knock(T, R, p)); }
    if (R.homeAt != null) ending(R, T);
  }
  // Home: she lights the lamp, the door opens, the boy runs to his mother. Then her teacher taps twice, and waits.
  function ending(R, T) {
    const a = R.t - R.homeAt, off = 1.9 + 0.3 * ((R.homeFly || {}).turns - 1 || 0), E = T.end || (T.end = { off, ask: off + 2.3, me: { tap: -9 }, him: { tap: -9 } });
    if (a > E.off + 1.25 && !E.knock) { E.knock = true; if (E.back == null) knock(T, R, E.him); }
    if (E.back == null && a > E.ask + 2.6 && !E.said && !R.attract) { E.said = true; runMsg("Tap twice", "He is waiting for your answer.", 4, true); }
    if (E.back == null && a > E.ask + 8) E.back = R.t;   // no answer: he doesn't mind
    if (E.back != null && R.t - E.back > (T.taps > 1 ? 1.5 : 0) && !E.card) { E.card = true; if (!R.attract && run === R) showStageCard(true); }
  }
  function tap(R) { const T = R.town, E = T.end; if (!E || E.back != null || R.t - R.homeAt < 0.6) return; if (T.taps && R.t - T.lastTap > 1.2) T.taps = 0; T.lastTap = R.t; E.me.one = R.t; sfx.tap(T.taps); buzz(12); if (++T.taps >= 2) { E.back = R.t; later(T, R, 0.45, () => { E.him.nod = R.t; }); } }

  // ---------- Pictures made once ----------
  const kept = new Map(), once = (key, w, h, q, f) => { let c = kept.get(key); if (!c) { const [cv, x] = canvas(w, h, q); f(x); c = { c: cv, w, h }; } else kept.delete(key); kept.set(key, c); if (kept.size > 26) kept.delete(kept.keys().next().value); return c; };
  const PX = 1.2, TOP = 7.4, Q0 = 1.7;   // room at the sides and above a house in its picture, in metres
  const houseImg = (h, lit) => once("h" + h.seed + (lit ? "L" : "D"), (h.w + PX * 2) * DU, (h.h + TOP + 0.3) * DU, Q0, x => { x.scale(DU, DU); x.translate(PX, h.h + TOP); house(x, h, lit); LOOK.grain(x, 0, 0, 0.05, "source-atop"); });
  function house(x, h, lit) {
    const w = h.w, T = -h.h, c = WALL[h.c], r = rnd(h.seed), brick = h.c !== 1 && h.c !== 3;
    x.fillStyle = lg(x, 0, T, 0, 0, [[0, c[0]], [1, c[1]]]); x.fillRect(0, T, w, h.h);
    if (brick) bricks(x, 0.1, T + 0.8, w - 0.3, h.h - 6.4, "rgba(50,14,40,.2)", h.seed, Math.round(w * h.h * 0.55)); else for (let y = T + 3; y < -5.4; y += 3.1) B4(x, 0, y, w, 0.09, "rgba(255,200,170,.16)");
    if (!h.home) roofThings(x, h, lit, T, r);
    B4(x, -0.15, T - 0.28, w + 0.3, 0.46, FR); B4(x, 0, T + 0.18, w, 0.14, "rgba(40,10,40,.35)");
    // Windows, floor by floor; in the evening most people are out, and more come on when she lights the lantern outside.
    const n = Math.max(2, Math.floor((w - 0.9) / 2.15)), step = (w - 0.9) / n, floors = Math.max(1, Math.floor((h.h - 6.2) / 3.3)), pitch = (h.h - 5.4) / (floors + 0.12), ww = 1.2, wh = 1.85; h.wins = [];
    for (let j = 0; j < floors; j++) for (let i = 0; i < n; i++) { const X = 0.45 + step * i + (step - ww) / 2, Y = T + 1.2 + j * pitch, u = r(), q = Math.floor(r() * 5), on = u < (lit ? 0.8 : 0.24); if (h.home && X + ww > 6 && X < 12 && Y < T + 9) continue; if (h.home) { win(x, X, Y, ww, wh, { lit: on ? 1 : 0, q, frame: FR, glass: GLASS }); continue; }
      const who = lit && u > 0.62 && u < 0.7, wave = r() < 0.5; win(x, X, Y, ww, wh, { lit: on ? (r() < 0.3 ? 2 : 1) : 0, q, frame: FR, glass: GLASS, open: who, inside: who ? (x, a, b, w0, h0) => person(x, a + 0.55, b + h0 + 1.1, 2.3, { coat: ["#5f7a92", "#8f5a7a", "#5f9a92"][i % 3], hair: j % 2 ? "#d9cbd4" : "#2a1d2c", skin: (i + j) % 4, bust: 1, happy: 1, pose: wave ? "wave" : "hold" }) : null }); }
    if (h.esc) { const a = w - 0.45 - step * 2 + 0.1, z = w - 0.3, L = z - a; for (let j = 0; j < floors; j++) { const y = T + 1.2 + j * pitch + wh + 0.25; B4(x, a, y, L, 0.13, IR); B4(x, a, y - 0.95, L, 0.08, IR); const m = Math.round(L / 0.3); for (let i = 0; i <= m; i++) B4(x, a + i * (L - 0.045) / m, y - 0.95, 0.045, 0.95, IR); if (j === floors - 1) continue; const s0 = j % 2 ? a + 0.25 : z - 0.85, s1 = j % 2 ? z - 1.05 : a + 0.45; for (const d of [0, 0.5]) S(x, [[s0 + d, y + 0.1], [s1 + d, y + pitch]], 0.08, IR); for (let i = 1; i < 9; i++) B4(x, mix(s0, s1, i / 9), y + 0.1 + (pitch - 0.1) * i / 9, 0.5, 0.05, IR); }
      if (floors > 1) { const y = T + 1.2 + pitch + wh + 0.25; for (const [d, f] of [[0.3, 0], [1.1, "#ff8f6b"]]) { B(x, a + d, y - 0.4, 0.42, 0.4, 0.06, "#c0664a"); plant(x, a + d + 0.2, y - 0.38, 0.55, ["#4b7050", "#8ba860"], h.seed + d * 31, f); } } }
    shopFront(x, h, lit, w);
    x.fillStyle = lit ? lg(x, 0, -7, 0, 0, [[0, "rgba(255,160,90,0)"], [1, "rgba(255,160,90,.16)"]]) : "rgba(24,16,58,.30)"; x.save(); x.globalCompositeOperation = "source-atop"; x.fillRect(-PX, T - TOP, w + PX * 2, h.h + TOP + 0.3); x.restore();
  }
  function shopFront(x, h, lit, w) {
    const base = ["#4a2440", "#3b2440", "#472338", "#2f2a48", "#52303a"][h.c], sign = ["#2f5a5c", "#3f6a72", "#7a3440", "#2f5a5c", "#34507a"][h.c], glow = lit ? lg(x, 0, -3.9, 0, 0, [[0, "#ffd593"], [1, "#ef8f52"]]) : "#33264c", r = rnd(h.seed + 5);
    B4(x, 0, -5.1, w, 5.1, base); const dw = 1.35, gw = w - dw - 1.5; x.fillStyle = glow; x.fillRect(0.5, -3.75, gw, 2.75); x.fillRect(w - dw - 0.5, -3.75, dw, 3.6);
    if (lit) { const k = Math.max(1, Math.floor(gw / 2.4)); for (let i = 0; i < k; i++) { const a = 0.5 + gw * (i + 0.5) / k; S(x, [[a, -3.75], [a, -3.3]], 0.03, "#5a2f3a"); P(x, [[a - 0.25, -3.1], [a - 0.1, -3.32], [a + 0.1, -3.32], [a + 0.25, -3.1]], "#a4483c"); } }
    x.save(); x.beginPath(); x.rect(0.5, -3.75, gw, 2.75); x.clip(); const dim = lit ? 1 : 0.35; x.globalAlpha = dim;
    if (h.shop === "Flowers") for (let i = 0; i < gw / 0.8; i++) { B(x, 0.7 + i * 0.8, -1.5, 0.45, 0.5, 0.06, ["#7aa6a4", "#c0664a"][i % 2]); plant(x, 0.92 + i * 0.8, -1.48, 0.7, ["#4b7050", "#8ba860"], h.seed + i * 9, ["#ff8f6b", "#ffd36b", "#e87a9a"][i % 3]); }
    else if (h.shop === "Records") for (let i = 0; i < gw / 1.05; i++) { O(x, 1.1 + i * 1.05, -2.35, 0.4, "#2a1a30"); O(x, 1.1 + i * 1.05, -2.35, 0.14, ["#e07a55", "#5f9a92", "#ffd36b"][i % 3]); }
    else if (h.shop === "Shoe repair") for (let i = 0; i < gw / 0.95; i++) { const a = 0.7 + i * 0.95; B(x, a, -2.05, 0.62, 0.22, 0.09, ["#7a3b45", "#34507a", "#5a4638"][i % 3]); B4(x, a, -2.35, 0.26, 0.35); B4(x, 0.5, -1.84, gw, 0.06, "#7a4146"); }
    else if (h.shop === "Pharmacy" || h.shop === "Hardware" || h.shop === "Keys cut") for (let j = 0; j < 2; j++) { B4(x, 0.5, -1.55 - j * 0.85, gw, 0.07, "#7a4146"); for (let i = 0; i < gw / 0.42; i++) if (r() < 0.8) { const b = 0.28 + r() * 0.3; B(x, 0.65 + i * 0.42, -1.55 - j * 0.85 - b, 0.26, b, 0.05, ["#5f9a92", "#b5603f", "#e8d3a6", "#53406b", "#7f8a4e"][Math.floor(r() * 5)]); } }
    else if (h.shop === "Tailor") for (let i = 0; i < gw / 1.7; i++) { const a = 1.3 + i * 1.7; S(x, [[a, -1], [a, -1.7]], 0.07, "#5a2f3a"); P(x, [[a - 0.35, -1.6], [a - 0.42, -2.7], [a - 0.14, -2.95], [a + 0.14, -2.95], [a + 0.42, -2.7], [a + 0.35, -1.6]], ["#34507a", "#8e3440"][i % 2]); O(x, a, -3.08, 0.12, "#e8d3a6"); }
    else if (h.shop === "Laundry") for (let i = 0; i < gw / 1.15; i++) { B(x, 0.65 + i * 1.15, -2.2, 1, 1.3, 0.08, "#efe3d2"); O(x, 1.15 + i * 1.15, -1.5, 0.34, "#7aa6b4"); O(x, 1.2 + i * 1.15, -1.4, 0.2, ["#e07a55", "#fff0d6", "#5f7a92"][i % 3]); }
    x.globalAlpha = 1; if (lit && r() < 0.75) person(x, 0.5 + gw * (0.3 + 0.4 * r()), -0.05, 2.05, { flip: r() < 0.5, coat: ["#8f5a7a", "#3f5f78", "#5f7a4e"][h.seed % 3], style: ["bun", "curly", "short"][h.seed % 3], pose: "hold", skin: h.seed % 4, bust: 1 }); x.restore();
    B4(x, 0, -1.05, 0.5 + gw, 1.05, ["#74394c", "#5d3f58", "#6d3646", "#4b4664", "#7d4a48"][h.c]); B4(x, 0.5 + gw / 2 - 0.045, -3.75, 0.09, 2.7, IR); B4(x, w - dw - 0.5, -1.2, dw, 0.08, IR); B4(x, w - 0.75, -1.9, 0.08, 0.35, "#ffe3b0");
    if (!h.awn) { const L = Math.min(w - 0.8, 0.9 + h.shop.length * 0.33); B(x, 0.45, -4.9, L, 0.85, 0.12, sign); words(x, h.shop, 0.45 + L / 2, -4.46, 0.56, lit ? "#ffe3b0" : "#b9a08e"); }   // under an awning the window says it
  }
  function roofThings(x, h, lit, T, r) {
    const y = T - 0.26, w = h.w;
    if (h.roof === "tank") { const a = w * 0.5 - 1.7; for (const q of [0.35, 1.65, 2.9]) B4(x, a + q, y - 1.75, 0.16, 1.75, IR); S(x, [[a + 0.45, y - 0.15], [a + 2.95, y - 1.65]], 0.08, IR); B4(x, a, y - 1.9, 3.4, 0.2, IR); B(x, a + 0.15, y - 4.4, 3.1, 2.5, 0.12, "#8a4a44"); for (const v of [-3.9, -3.1, -2.3]) B4(x, a + 0.15, y + v, 3.1, 0.1, IR); P(x, [[a - 0.1, y - 4.35], [a + 1.7, y - 5.7], [a + 3.5, y - 4.35]], IR); }
    else if (h.roof === "chimney") for (const [a, q] of [[w * 0.22, 1.7], [w * 0.22 + 1.1, 1.3], [w * 0.74, 1.5]]) { B4(x, a, y - q, 0.8, q, "#6b3444"); B4(x, a - 0.1, y - q - 0.16, 1, 0.2, IR); }
    else if (h.roof === "hatch") { const a = w * 0.62; B4(x, a, y - 2.3, 1.9, 2.3, "#6b3444"); B4(x, a - 0.15, y - 2.5, 2.2, 0.24, IR); B4(x, a + 0.5, y - 1.85, 0.95, 1.85, "#4a2440"); O(x, a + 1.25, y - 0.95, 0.06, "#ffe3b0"); }
    else if (h.roof === "loft") { const a = w * 0.3; B4(x, a, y - 1.9, 2.6, 1.6, "#8a5a48"); for (const q of [0.15, 2.3]) B4(x, a + q, y - 0.3, 0.14, 0.3, IR); P(x, [[a - 0.2, y - 1.85], [a + 0.5, y - 2.6], [a + 2.8, y - 2.6], [a + 2.8, y - 1.85]], IR); for (let i = 0; i < 4; i++) B(x, a + 0.2 + i * 0.58, y - 1.45, 0.38, 0.5, 0.16, "#3a1c36"); for (const q of [0.4, 1.55]) { O(x, a + q, y - 0.98, 0.17, "#d8ccd6", 0.12); O(x, a + q + 0.15, y - 1.1, 0.08, "#d8ccd6"); } }
    else if (h.roof === "mast") { const a = w * 0.7; B4(x, a, y - 3.6, 0.09, 3.6, IR); for (const [v, l] of [[-3.4, 0.7], [-2.9, 0.95], [-2.4, 0.6]]) B4(x, a - l + 0.045, y + v, l * 2, 0.07, IR); B4(x, w * 0.2, y - 0.8, 1.5, 0.8, "#6b3444"); }
    else if (h.roof === "garden") for (let i = 0; i < 4; i++) { const a = 0.6 + i * (w - 1.8) / 3.4; B(x, a, y - 0.55, 1, 0.55, 0.06, "#8a5a48"); plant(x, a + 0.5, y - 0.5, 0.85 + 0.3 * r(), ["#4b7050", "#8ba860"], h.seed + i * 13, ["#ff8f6b", "#ffd36b", 0, "#e87a9a"][i]); }
    else if (h.roof === "pond") { // a roof people use: plant beds at the ends, a bench, a long tub of water in the middle
      for (const a of [0.5, 2, 22.6, 24.4]) { B(x, a, y - 0.6, 1.3, 0.6, 0.06, "#8a5a48"); plant(x, a + 0.65, y - 0.55, 1, ["#4b7050", "#8ba860"], a * 17 + 3, a > 20 ? "#ffd36b" : "#ff8f6b"); }
      B4(x, 6, y - 0.62, 2.6, 0.13, "#a8704c"); B4(x, 6, y - 1.25, 2.6, 0.13, "#a8704c"); for (const a of [6.2, 8.25]) B4(x, a, y - 1.25, 0.12, 1.25, IR); }
  }
  const cabImg = () => once("cab", 6.4 * DU, 3 * DU, Q0, x => { x.scale(DU, DU); x.translate(-0.9, 1.4); const X = 1.2, Y = 1.35, c = "#f0ac3e"; O(x, X + 2.7, Y + 0.1, 2.9, "rgba(16,6,30,.4)", 0.16); B(x, X, Y - 1.25, 5.4, 0.95, 0.3, c); P(x, [[X + 1, Y - 1.2], [X + 1.7, Y - 2.1], [X + 3.7, Y - 2.1], [X + 4.5, Y - 1.2]], c); B4(x, X + 0.05, Y - 0.62, 5.3, 0.3, "#c9792f"); x.fillStyle = "#5b4a6b"; P(x, [[X + 1.35, Y - 1.25], [X + 1.85, Y - 1.95], [X + 2.6, Y - 1.95], [X + 2.6, Y - 1.25]]); P(x, [[X + 2.75, Y - 1.25], [X + 2.75, Y - 1.95], [X + 3.6, Y - 1.95], [X + 4.15, Y - 1.25]]); B(x, X + 2.3, Y - 2.36, 0.9, 0.28, 0.08, "#fff0cc"); for (const a of [1.15, 4.25]) { O(x, X + a, Y - 0.32, 0.45, "#1c1230"); O(x, X + a, Y - 0.32, 0.2, "#a8a0b4"); } O(x, X + 5.25, Y - 0.85, 0.13, "#fff6d8"); });
  // ---------- Her teacher: an older lamplighter with a long pole. 100 units tall, 0,0 between his feet, looking right ----------
  const teacherArt = (() => {
  const { R, B, O, P, S } = PLACES, JAR = "191,216,176"; let SKIN, HAIR;
  const head = (x, X, Y, k, tilt = 0) => { x.save(); x.translate(X, Y); x.scale(k, k); x.rotate(tilt); R(x, -4, 5, 7.4, 9, SKIN[1]);
    x.fillStyle = lg(x, -9, 0, 10, 0, [[0, SKIN[1]], [0.45, SKIN[0]], [1, "#e2bd9f"]]); x.beginPath(); x.moveTo(-8.4, -3); x.bezierCurveTo(-8.6, -13.4, 8.4, -14, 9, -4.4); x.bezierCurveTo(9.2, -3.2, 9.5, -2.2, 10.2, -1); x.bezierCurveTo(12.2, 0.4, 11.8, 2.7, 9.4, 2.9); x.bezierCurveTo(9.5, 4, 9.7, 4.8, 9.4, 5.6); x.bezierCurveTo(9.2, 9.4, 5.6, 11.6, 1.6, 11.2); x.bezierCurveTo(-5.4, 10.6, -8.4, 4.6, -8.4, -3); x.fill(); O(x, 9.4, 0.9, 2, "rgba(214,120,96,.2)");
    x.fillStyle = HAIR; x.beginPath(); x.moveTo(-3, -1); x.bezierCurveTo(-1.8, -4.6, 0, -7, 5, -9); x.bezierCurveTo(7, -10, 7.6, -11.4, 5.8, -12.4); x.bezierCurveTo(0.4, -15.4, -8.4, -13.4, -10.4, -6); x.bezierCurveTo(-12.2, -1.4, -10.8, 4.4, -8.4, 7); x.bezierCurveTo(-7.4, 8, -5.6, 7.6, -5.4, 5.8); x.fill(); x.fillStyle = "#e6e8e2"; x.beginPath(); x.moveTo(5.2, -9.2); x.bezierCurveTo(0, -12.6, -6, -11, -8.6, -5); x.bezierCurveTo(-5, -9, -0.4, -9.8, 5.2, -9.2); x.fill(); for (const q of [[[-9.6, -3], [-9.4, 2], [-7.4, 6]], [[-7.6, -5], [-7.4, -1], [-6.2, 2.4]]]) S(x, q, 0.5, "#a4a9a6");
    O(x, -3.2, 1.4, 2.4, SKIN[1], 3); O(x, -2.9, 1.5, 1.2, SKIN[0], 1.8); S(x, [[3.4, -5], [5.6, -6.4], [8.2, -5.6]], 1.3, "#d9dcd5");
    x.fillStyle = "#f3efe6"; x.beginPath(); x.ellipse(6, -1.7, 1.9, 1.75, 0, 0, 7); x.fill(); O(x, 6.6, -1.5, 1.25, "#4a3428"); O(x, 7, -2, 0.42, "#fff"); x.fillStyle = SKIN[0]; x.beginPath(); x.moveTo(3.6, -1.7); x.bezierCurveTo(3.8, -4.4, 8, -4.6, 8.3, -2.1); x.bezierCurveTo(7, -3, 5, -2.9, 3.6, -1.7); x.fill(); S(x, [[3.6, -1.5], [4.6, -2.7], [6.4, -3], [8.2, -2.2]], 0.55, "#6d4a3c"); S(x, [[4, 0.6], [5.8, 1.3], [7.6, 0.9]], 0.45, "rgba(110,66,56,.5)"); for (const q of [[[3, -1.3], [1.6, -0.6]], [[3.1, -0.5], [1.9, 0.5]]]) S(x, q, 0.4, "rgba(110,66,56,.4)");
    O(x, 4.6, 4.2, 2.2, "rgba(214,120,96,.2)"); S(x, [[5.6, 6.7], [7, 7], [8.5, 6.6]], 0.75, "#8a5348"); x.restore(); };
  // A hand, bare or gloved, with fingers. a: where the fingers point.
  const hand = (x, X, Y, a, c, k = 1, cuff, open) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(k, k); if (cuff) B(x, -5.4, -3.2, 4.4, 6.4, 1.2, cuff); const d = mix ? "rgba(20,10,20,.22)" : 0; B(x, -2.6, -2.9, 6, 5.8, 2.6, c); for (let i = 0; i < 4; i++) S(x, open ? [[2, -2 + i * 1.25], [6.6 - Math.abs(i - 1.3) * 0.7, -2.7 + i * 1.5]] : [[2.4, -2.1 + i * 1.4], [4.6, -2 + i * 1.4], [3.8, -1.7 + i * 1.3]], 1.6, c); S(x, open ? [[-0.4, -2.2], [2, -4.8]] : [[-0.6, -2.2], [2.6, -3.6]], 1.8, c); if (!open) for (let i = 0; i < 3; i++) S(x, [[2.6, -1.4 + i * 1.4], [4.6, -1.3 + i * 1.4]], 0.35, d); x.restore(); };
  const boot = (x, X, Y) => { x.fillStyle = "#171a26"; x.beginPath(); x.moveTo(X - 4, Y - 7); x.lineTo(X + 3, Y - 7); x.quadraticCurveTo(X + 4, Y - 4, X + 11, Y - 3); x.quadraticCurveTo(X + 13, Y, X + 11, Y); x.lineTo(X - 4, Y); x.fill(); };
  function normal(x, t = 0) { const c = "#4a5c6b", c2 = "#617586", G = "#2E5A4C", s0 = SKIN, h0 = HAIR; SKIN = ["#d3a184", "#b18068"]; HAIR = "#a3a49c";
    S(x, [[-3, -52], [-8, -28], [-9, -5]], 8.6, "#28323d"); boot(x, -10, 0); S(x, [[4, -52], [9, -28], [8, -5]], 8.6, "#35424F"); boot(x, 8, 0);
    S(x, [[33, 0], [33, -158]], 3.2, "#5d4738"); S(x, [[32.2, 0], [32.2, -158]], 0.9, "#94735a"); S(x, [[33, -156], [37, -162], [42, -160]], 1.6, "#a8854c"); shine(x, 43, -161, 15, "255,196,120", 0.9); O(x, 43, -161, 2.1, "#fff0c8", 3.2);
    S(x, [[-4, -91], [-22, -73], [-25, -52]], 6.8, "#43576b"); hand(x, -25, -47, 1.57, G, 0.95, "#3f7564"); { x.save(); x.translate(-25, -42); x.rotate(0.04 * Math.sin(t * 2)); x.strokeStyle = "#a8854c"; x.lineWidth = 0.9; x.beginPath(); x.arc(0, 1.5, 4.6, Math.PI, 0); x.stroke(); shine(x, 0, 11, 34, "255,196,120", 0.75); B(x, -5.4, 1, 10.8, 2.6, 1, "#a8854c"); B(x, -4.6, 3.6, 9.2, 12.4, 1.6, "#ffe3ab"); shine(x, 0, 10, 8, "255,250,226", 1); O(x, 0, 10.4, 1.7, "#fffbe8", 3); for (const v of [-4.6, 3.6]) R(x, v, 3.6, 1, 12.4, "#7d5f36"); B(x, -5.8, 15.6, 11.6, 2.4, 1, "#a8854c"); x.restore(); }
    x.fillStyle = lg(x, -14, 0, 16, 0, [[0, "#35424F"], [0.6, c], [1, c2]]); x.beginPath(); x.moveTo(-10, -96); x.bezierCurveTo(-5, -101, 8, -101, 13, -95); x.bezierCurveTo(16, -80, 14, -58, 18, -30); x.quadraticCurveTo(2, -25, -14, -30); x.bezierCurveTo(-13, -55, -14, -80, -10, -96); x.fill(); P(x, [[6, -99], [13, -95], [12, -72]], "#D9D2C0"); S(x, [[10.8, -92], [11.2, -77]], 1.5, G); S(x, [[6, -99], [12, -72], [14, -29]], 0.7, "rgba(0,0,0,.35)"); S(x, [[-3, -52], [-4, -30]], 0.6, "rgba(0,0,0,.25)"); for (const v of [-62, -51, -40]) O(x, 9.4, v, 0.9, "#c9b27c"); { x.save(); x.translate(-3.6, -60); x.rotate(-0.12); shine(x, 0, -3, 12, JAR, 0.8); B(x, -2.6, -5, 5.2, 10, 1.4, "#cfeeb0"); B(x, -1.2, -8.6, 2.4, 4, 0.5, "#a9cf92"); B(x, -1.5, -10.4, 3, 2.4, 0.6, "#8a6a4c"); R(x, -1.7, -4, 0.8, 6, "rgba(255,255,255,.7)"); x.restore(); B(x, -9.4, -58.6, 11.6, 12, 1.4, "#40505e"); R(x, -9.4, -58.6, 11.6, 1.2, "rgba(170,194,210,.4)"); }
    head(x, 6, -112, 1.1, 0); S(x, [[3, -90], [17, -76], [30, -86]], 6.8, c2); hand(x, 32.6, -88, -0.7, G, 1, "#3f7564"); SKIN = s0; HAIR = h0; }
  return normal; })();
  const TK = 0.0235, teacherImg = () => once("teacher", 100, 190, 1.7, x => { x.translate(40, 178); teacherArt(x, 0); });

  // ---------- His three things ----------
  function thing(x, k, X, Y, z, t, tilt = 0) {
    x.save(); x.translate(X, Y); x.scale(z, z); x.rotate(tilt); x.lineCap = x.lineJoin = "round";
    if (k === "mitten") { x.fillStyle = "#d8473f"; x.beginPath(); x.moveTo(-0.34, -0.1); x.lineTo(-0.38, 0.55); x.bezierCurveTo(-0.4, 1.02, 0.36, 1.02, 0.36, 0.55); x.lineTo(0.32, -0.1); x.closePath(); x.fill(); S(x, [[0.34, 0.5], [0.56, 0.24]], 0.26, "#d8473f"); B(x, -0.42, -0.24, 0.82, 0.24, 0.08, "#ffe9c8"); S(x, [[-0.18, 0.42], [0, 0.56], [0.18, 0.42]], 0.07, "#ffe9c8"); }
    else if (k === "kite") { P(x, [[0, -1.15], [0.8, 0], [0, 1.15], [-0.8, 0]], "#3f8f94"); P(x, [[0, -1.15], [0.8, 0], [0, 0]], "#ffcf5e"); P(x, [[0, 1.15], [-0.8, 0], [0, 0]], "#e8604c"); S(x, [[0, -1.15], [0, 1.15]], 0.05, "#4a2a30"); S(x, [[-0.8, 0], [0.8, 0]], 0.05, "#4a2a30"); const p = []; for (let i = 0; i <= 8; i++) p.push([Math.sin(i * 0.8 + t * 3) * 0.05 * i, 1.15 + i * 0.22]); S(x, p, 0.05, "#fff0d2"); for (const i of [3, 5, 7]) { const [a, b] = p[i]; P(x, [[a - 0.2, b - 0.1], [a, b], [a - 0.2, b + 0.1]], "#ffcf5e"); P(x, [[a + 0.2, b - 0.1], [a, b], [a + 0.2, b + 0.1]], "#ffcf5e"); } }
    else { P(x, [[-0.95, -0.18], [0.95, -0.18], [0.6, 0.34], [-0.6, 0.34]], "#fff6e2"); P(x, [[-0.42, -0.18], [0, -0.92], [0.42, -0.18]], "#f2dcc0"); P(x, [[0, -0.92], [0.42, -0.18], [0, -0.18]], "#dcc0ac"); S(x, [[-0.95, -0.18], [-0.3, -0.02], [0.3, -0.02], [0.95, -0.18]], 0.04, "#c9a590"); }
    x.restore(); }

  // ---------- The place ----------
  function draw(x, o) {
    const { R, W, H, s, X, Y, t, calm } = o, T = R.town, gy = Y(0), home = R.homeAt != null ? t - R.homeAt : -1; let spare = 1;
    const at = (a, b, f) => { x.save(); x.translate(X(a), Y(b)); x.scale(s, s); f(); x.restore(); };
    // Evening haze lies over the far city, so the street stands clear of it.
    if (gy > 0) { x.fillStyle = lg(x, 0, gy - 17 * s, 0, gy, [[0, "rgba(236,150,110,0)"], [1, "rgba(236,150,110,.62)"]]); x.fillRect(0, gy - 17 * s, W, 17 * s); }
    for (const h of T.houses) {
      const x0 = X(h.x0), x1 = X(h.x0 + h.w); if (X(h.x0 + h.w + h.gap) < -PX * s) continue; if (x0 > W + PX * s) { if (spare && x0 < W * 2.2) for (const l of [false, true]) if (spare && !kept.has("h" + h.seed + (l ? "L" : "D"))) { houseImg(h, l); spare = 0; } continue; }
      if (h.gap > 1) { const g = h.gap * s; B4(x, x1, Y(1.7), g, gy - Y(1.7), "#8a4a58"); B4(x, x1, Y(1.85), g, 0.22 * s, "#d9967a"); }
      const k = h.lit < 0 ? 0 : smooth(h.lit / 0.8), put = im => x.drawImage(im.c, x0 - PX * s, Y(h.h + TOP), im.w / DU * s, im.h / DU * s);
      if (k < 1) put(houseImg(h, false)); if (k > 0) { x.globalAlpha = k; put(houseImg(h, true)); x.globalAlpha = 1; shine(x, x0 + (x1 - x0) * 0.4, Y(2), 6 * s, AMB, 0.3 * k); if (k < 1) shine(x, (x0 + x1) / 2, Y(h.h * 0.6), 9 * s, AMB, 0.4 * Math.sin(k * Math.PI)); }
      // A street lamp stands in front of the gap and comes on with the house.
      if (h.gap > 1) lampPost(x, X(h.x0 + h.w + h.gap / 2), Y, s, k);
      if (h.roof === "pond") pond(x, h, s, X, Y, t, T, calm);
    }
    if (gy < H) { // pavement and road
      x.fillStyle = lg(x, 0, gy, 0, gy + 3.4 * s, [[0, "#7a4454"], [1, "#3a1f40"]]); x.fillRect(0, gy, W, H - gy + 1); B4(x, 0, gy + 0.75 * s, W, 0.1 * s, "rgba(255,200,150,.35)"); const v = Math.floor((o.cam.x - W / s) / 3.4) * 3.4; x.fillStyle = "rgba(255,226,180,.5)"; for (let a = v; X(a) < W; a += 3.4) x.fillRect(X(a), gy + 2 * s, 1.7 * s, 0.13 * s);
      for (const p of T.walk) { const a = p.x + p.d * p.v * (calm ? 0 : t), q = X(a); if (q < -2 * s || q > W + 2 * s) continue; const st = calm ? 0 : t * p.v * 2.6 + p.x; at(a, -0.35, () => { x.translate(0, -Math.abs(Math.sin(st)) * 0.06); person(x, 0, 0, 2.2, { ...p.o, flip: p.d < 0, pose: calm || Math.sin(st) > -0.2 ? "walk" : "stand", bob: t * 4 }); }); }
      const cab = cabImg(); for (const c of T.cars) { const a = c.x + (calm ? 0 : c.v * t), q = X(a); if (q < -8 * s || q > W + 2 * s) continue; x.drawImage(cab.c, q, gy - 1.35 * s, cab.w / DU * s, cab.h / DU * s); shine(x, q + 6 * s, gy + 0.65 * s, 2.4 * s, CRM, 0.6); }
    }
    for (const b of R.blds) if (b.pad) awning(x, b, s, X, Y, t);
    // The washing line with the mitten on it, between two houses.
    { const a = T.houses.find(h => h.post), m = T.things[0]; if (a) { const p = [X(a.x0 + a.w), Y(13)], q = [X(a.x0 + a.w + a.gap), Y(14.2)]; if (q[0] > -20 && p[0] < W + 20) { x.save(); x.translate(p[0], p[1]); x.scale(s, s); laundry(x, [0, 0], [a.gap, -1.2], 0.35, [["shirt", "#e9dcc8"], ["trousers", "#34507a"], ["none", "#0000"], ["sheet", "#c8dcd8", 0.8, "#7aa6a4"]], calm ? 0 : t, "#3a1c36"); x.restore(); } } }
    for (const o1 of T.things) loose(x, o1, R, s, X, Y, t, calm);
    for (const p of T.posts) teacher(x, p, s, X, Y, t, R.px < p.x ? -1 : 1, calm);
  }
  function lampPost(x, px, Y, s, k) { const y = v => Y(v), m = s; B4(x, px - 0.09 * m, y(6.6), 0.18 * m, 6.6 * m, IR); B(x, px - 0.3 * m, y(0.35), 0.6 * m, 0.4 * m, 0.08 * m, IR); if (k > 0) { shine(x, px, y(7.1), 5.4 * m, AMB, 0.75 * k); shine(x, px, y(0), 4 * m, AMB, 0.3 * k); } B(x, px - 0.38 * m, y(7.6), 0.76 * m, m, 0.16 * m, "#8f7f94"); if (k > 0) { x.globalAlpha = k; B(x, px - 0.38 * m, y(7.6), 0.76 * m, m, 0.16 * m, "#ffeec6"); x.globalAlpha = 1; } P(x, [[px - 0.55 * m, y(7.55)], [px - 0.25 * m, y(7.95)], [px + 0.25 * m, y(7.95)], [px + 0.55 * m, y(7.55)]], IR); }
  function awning(x, b, s, X, Y, t) { const x0 = X(b.x0), w = (b.x1 - b.x0) * s; if (x0 > W0(x) || x0 + w < 0) return; const hit = clamp(1 - (t - (b.padHit ?? -9)) * 2.6), sag = hit * Math.cos((1 - hit) * 9) * 0.5 * s; x.save(); x.translate(x0, Y(b.h) + sag); x.scale(s, s); awn(x, 0, 0, b.x1 - b.x0, 0.94, 1.15 - sag / s * 0.6, "#c9503f", "#fbe6c2", 9); x.restore(); B4(x, x0 + w * 0.03, Y(b.h) + sag - 0.06 * s, w * 0.94, 0.12 * s, IR); }
  const W0 = x => x.canvas.width;
  function pond(x, h, s, X, Y, t, T, calm) { const a = X(h.x0 + 12.4), y = Y(h.h + 0.28), w = 8 * s; B(x, a, y - 0.75 * s, w, 0.75 * s, 0.1 * s, "#5f6f86"); B4(x, a - 0.1 * s, y - 0.86 * s, w + 0.2 * s, 0.16 * s, "#94a4b4"); }
  function loose(x, o, R, s, X, Y, t, calm) {
    if (o.got != null) return; const px = X(o.x), py = Y(o.y); if (px < -4 * s || px > W0(x)) return; const sw = calm ? 0 : Math.sin(t * 1.7 + o.x), near = 0.8 + (calm ? 0 : 0.2 * Math.sin(t * 3));
    shine(x, px, py, 3.4 * s, CRM, 0.55 * near);
    if (o.k === "mitten") { thing(x, o.k, px, py - 0.2 * s, 1.15 * s, t, sw * 0.12); B4(x, px - 0.05 * s, py - 0.62 * s, 0.1 * s, 0.34 * s, "#e8c9a0"); }
    else if (o.k === "kite") thing(x, o.k, px, py, 1.2 * s, t, 0.35 + sw * 0.08); else thing(x, o.k, px + sw * 0.4 * s, py - 0.18 * s + Math.sin(t * 2.3) * 0.05 * s, 1.05 * s, t, sw * 0.05);
  }
  // Two short flares, a quarter second apart.
  const flare = (t, at) => { const a = t - at; return a < 0 || a > 0.8 ? 0 : Math.max(0, 1 - Math.abs(a - 0.08) / 0.12, 1 - Math.abs(a - 0.36) / 0.16); };
  function teacher(x, p, s, X, Y, t, dir, calm) { const px = X(p.x), py = Y(p.y); if (px < -4 * s || px > W0(x)) return; const im = teacherImg(), k = TK * s, f = flare(t, p.tap), nod = p.nod ? Math.sin(clamp((t - p.nod) / 0.5) * Math.PI) * 0.05 : 0; x.save(); x.translate(px, py); x.scale(dir * k, k * (1 - nod)); x.drawImage(im.c, -40, -178, im.w, im.h); x.restore(); if (f > 0) { const lx = px - dir * 25 * k, ly = py - 31 * k; shine(x, lx, ly, (3 + 2.5 * f) * s, AMB, 0.9 * f); shine(x, lx, ly, 1.5 * s, "255,250,226", f); } }

  // ---------- The boy on her back, with his cage ----------
  // Drawn in her own units, after her: he moves with her back. px, py: her hips.
  function boy(x, R, px, py, fs, rot, t, calm) {
    const T = R.town, u = T.bump ? t - T.bump : 9, hide = smooth(u / 0.12) * (1 - smooth((u - 1.3) / 0.4)), sw = clamp(-(R.vx || 0) * 0.012 - rot * 0.35, -0.9, 0.7), kick = calm ? 0 : Math.sin(t * 5) * (R.teth ? 0.6 : 1.3);
    const X = x; X.save(); X.translate(px, py); X.rotate(rot); X.scale(fs, fs);
    X.save(); X.translate(-9.4, -3.4); X.rotate(0.05); X.lineCap = X.lineJoin = "round";
    S(X, [[-1, 5], [4, 8.6], [9.6, 7.4 + kick]], 4, "#34507a"); S(X, [[9.6, 7.4 + kick], [12, 8.4 + kick]], 3.4, "#8e3440");
    X.fillStyle = lg(X, 5, -8, -7, 6, [[0, "#ffd873"], [0.6, "#eba53c"], [1, "#a8603c"]]); X.beginPath(); X.moveTo(-1.4, -10); X.bezierCurveTo(-7, -8, -7.6, 1, -5.4, 7); X.quadraticCurveTo(-1, 9, 3.4, 7); X.bezierCurveTo(4.4, 0, 4, -7, 2, -10); X.closePath(); X.fill();
    if (hide < 0.5) { S(X, [[0, -7], [5, -6.4], [9.4, -8]], 3.4, "#f2b247"); O(X, 10, -8.1, 1.7, "#e7ae84"); }
    O(X, 0.6, -14.4, 5, "#e7ae84", 5.3); X.fillStyle = "#eba53c"; X.beginPath(); X.moveTo(4.6, -18.6); X.bezierCurveTo(0, -23, -7.6, -19.6, -6, -10.6); X.lineTo(-0.6, -9); X.bezierCurveTo(-3, -13, -1, -17, 4.6, -18.6); X.fill(); S(X, [[3.6, -18], [1.4, -16.8]], 1.3, "#4a2a30");
    const happy = R.happy > 0; O(X, 3.6, -14.8, 0.62, "#2a1a28"); S(X, happy ? [[2.4, -12.2], [3.8, -11], [5.3, -12.4]] : [[2.8, -11.9], [4, -11.3], [5, -12]], 0.6, "#8e3440"); O(X, 1.8, -12.7, 1.1, "rgba(236,110,86,.35)");
    if (hide >= 0.5) { S(X, [[0, -7], [5.6, -9.6], [3.8, -14.4]], 3.4, "#f2b247"); O(X, 3.8, -14.9, 1.9, "#e7ae84"); }
    S(X, [[-3.4, -7.4], [-10, -12.4], [-17.6, -14.6]], 3.3, "#ffce62"); O(X, -19, -15, 2, "#e7ae84"); X.restore();
    X.translate(-28.6 + 0.2, -18.6 + 0.4); X.rotate(-rot + sw); cage(X, T, t, calm); X.restore();
  }
  // The cage hangs straight down from his hand. What she finds for him goes in it; the kite flies behind on its string.
  function cage(x, T, t, calm, up) {
    const [m, k, b] = T.things; if (m.got != null) thing(x, "mitten", -2, 9.6, 3.1, t, 0.3); if (b.got != null) thing(x, "boat", 1, 12, 3, t); 
    x.strokeStyle = "#ffe0a4"; x.lineWidth = 0.75; x.beginPath(); x.arc(0, 6, 4.6, Math.PI, 0); x.lineTo(4.6, 13); x.lineTo(-4.6, 13); x.closePath(); x.stroke(); for (const a of [-2.3, 0, 2.3]) S(x, [[a, 1.8 + Math.abs(a) * 0.3], [a, 13]], 0.55, "#ffe0a4"); S(x, [[-5.4, 13.2], [5.4, 13.2]], 1.3, "#c9893e"); S(x, [[0, 1.4], [0, -0.8]], 0.8, "#c9893e");
    if (k.got != null) { const w = calm ? 0 : Math.sin(t * 2.6) * 3; const q = up ? [[0, -0.8], [-1, -16], [-5 + w * 0.6, -40]] : [[0, -0.8], [-12, -3 + w * 0.4], [-25, -13 + w]]; S(x, q, 0.4, "#fff0d2"); thing(x, "kite", q[2][0] - 2, q[2][1] - 4, 8, t, (up ? -0.35 : -0.9) + w * 0.03); }
  }

  // ---------- Home ----------
  // Their house, a stair door on its roof, and the end of the way. front: only what stands before her.
  function homeHouse(x, o) {
    const { R, s, X, Y, t, calm, since, fs } = o, T = R.town, x0 = R.stageLen + HOME.X, lit = smooth((since - 0.32) / 0.45), h = T.home || (T.home = { x0, w: HOME.W, h: HOME.H - 0.28, c: 0, roof: "", shop: "Hardware", esc: 0, seed: 7001, home: true, lit: -1 });
    if (X(x0) > W0(x)) return; const put = im => x.drawImage(im.c, X(x0) - PX * s, Y(h.h + TOP), im.w / DU * s, im.h / DU * s); put(houseImg(h, false)); if (lit > 0) { x.globalAlpha = lit; put(houseImg(h, true)); x.globalAlpha = 1; }
    // His room: a bed, a shelf with an empty hook where the cage hangs.
    { const a = X(x0 + 6.9), b = Y(13.8), w = 4.2 * s, q = 5 * s; R.winBox = { y0: b, y1: b + q }; if (lit) shine(x, a + w / 2, b + q / 2, 10 * s, AMB, 0.6 * lit); x.save(); x.translate(a, b); x.scale(s, s); B4(x, -0.3, -0.3, 4.8, 5.6, FR); B4(x, 0, 0, 4.2, 5, GLASS); if (lit) { x.globalAlpha = lit; x.fillStyle = lg(x, 0, 0, 0, 5, [[0, "#ffe0a4"], [1, "#f29a57"]]); x.fillRect(0, 0, 4.2, 5); }
      B4(x, 0.35, 1.5, 1.5, 0.1, "#7a4146"); for (let i = 0; i < 5; i++) B4(x, 0.42 + i * 0.2, 1.5 - 0.5 - (i % 2) * 0.12, 0.15, 0.5 + (i % 2) * 0.12, ["#7a3b45", "#3f6a72", "#b5603f", "#53406b", "#7f8a4e"][i]); S(x, [[3.3, 0], [3.3, 1.1]], 0.05, "#5a2f3a"); S(x, [[3.3, 1.1], [3.42, 1.25], [3.25, 1.35]], 0.06, "#5a2f3a"); B(x, 0.5, 3.5, 3.4, 0.9, 0.12, "#5f7a92"); B(x, 0.55, 3.15, 1, 0.5, 0.18, "#fff0d6"); B4(x, 0.4, 4.3, 0.16, 0.7, "#7a4146"); B4(x, 3.8, 3.1, 0.16, 1.9, "#7a4146"); x.globalAlpha = 1; B4(x, 2.05, 0, 0.1, 5, FR); B4(x, 0, 2.1, 4.2, 0.09, FR); B4(x, -0.5, 5.2, 5.2, 0.24, FR); x.restore(); }
    // The stair door on the roof, and his mother behind it.
    const open = smooth((since - 1.0) / 0.4), E = T.end, off = E ? since - E.off : -1, D = x0 + 13.1, y = Y(HOME.H); x.save(); x.translate(X(D), y); x.scale(s * 1.28, s * 1.28);
    B4(x, -0.2, -3.4, 3.4, 3.4, "#7a3a48"); B4(x, -0.4, -3.65, 3.8, 0.3, IR); B4(x, 0.5, -2.75, 1.7, 2.75, IR); if (open > 0) { x.fillStyle = lg(x, 0, -2.7, 0, 0, [[0, "#ffe0a4"], [1, "#f29a57"]]); x.fillRect(0.62, -2.65, 1.46 * open, 2.65); shine(x, 1.3, -1.3, 4.5, AMB, 0.6 * open); }
    if (open < 1) B4(x, 0.62 + 1.46 * open, -2.65, 1.46 * (1 - open), 2.65, "#4a2440"); x.restore();
    if (open > 0.3) { const go = smooth((since - 1.35) / 0.8), mx = D + 1.7 - 2 * go, run1 = go > 0 && go < 1; x.save(); x.translate(X(mx), y); x.scale(s, s); x.globalAlpha = smooth((open - 0.3) / 0.4); person(x, 0, 0, 3.3, { flip: 1, coat: "#7a4a78", coat2: "#5a3460", long: 1, style: "bun", skin: 3, happy: 1, pose: run1 ? "walk" : off > 0.85 ? "hold" : "open", bob: t * 3 }); x.restore(); T.mum = mx; }
    if (off >= 0) { // the boy: down from her back, a short run, and into her arms
      const h0 = clamp(off / 0.28), u = clamp((off - 0.28) / 0.6), a = mix(R.px - 0.1, (T.mum || D) - 1.1, smooth(u)), lift = (1 - h0) * 1.1, done = u >= 1, hop = u > 0 && u < 1 && !calm ? Math.abs(Math.sin(u * 14)) * 0.12 : 0; x.save(); x.translate(X(a), y - (lift + hop) * s); x.scale(s, s);
      person(x, 0, 0, 2.05, { coat: "#eba53c", coat2: "#a8603c", hat: "hood", hair: "#2a1d2c", dark: "#34507a", skin: 3, happy: 1, pose: done ? "reach" : u > 0 ? "run" : "stand", tilt: done ? 0.06 : 0 }); x.save(); x.translate(-0.53, -1.2); x.scale(0.075, 0.075); x.rotate(calm ? 0 : Math.sin(t * 6) * 0.12 * (done ? 0.3 : 1)); cage(x, T, t, calm, done); x.restore(); x.restore(); }
    if (E || since >= 0) teacher(x, Object.assign(E ? E.him : { tap: -9 }, { x: x0 + 3.6, y: HOME.H }), s, X, Y, t, 1, calm); else teacher(x, { tap: -9, x: x0 + 3.6, y: HOME.H }, s, X, Y, t, -1, calm);
  }
  // After her: her own two flares, and a ring on her lantern while he waits for an answer.
  function answer(x, R, lamp, s, t, calm) {
    const T = R.town, E = T.end; if (!E) return; const f = clamp(1 - (t - (E.me.one ?? -9)) / 0.24); if (f > 0) { shine(x, lamp[0], lamp[1], (3 + 3 * f) * s, AMB, f); shine(x, lamp[0], lamp[1], 1.8 * s, "255,250,226", f); }
    const a = t - R.homeAt - E.ask + 0.2; if (E.back != null || a < 0) return; const k = smooth(a / 0.4), beat = calm ? 0 : (t * 1.0) % 1.4; x.save(); x.globalAlpha = k; for (const d of [0, 0.26]) { const u = clamp((beat - d) / 0.55); if (u > 0 && u < 1) { x.strokeStyle = `rgba(255,244,214,${0.9 * (1 - u)})`; x.lineWidth = 2; x.beginPath(); x.arc(lamp[0], lamp[1], (0.5 + 1.5 * u) * s, 0, 7); x.stroke(); } }
    // Two dots under her lantern: one fills with each tap.
    for (const i of [0, 1]) { const q = lamp[0] + (i ? 9 : -9), y = lamp[1] + 1.9 * s; O(x, q, y, 6, "rgba(40,16,40,.55)"); O(x, q, y, 4.2, i < T.taps ? "#fff3d2" : "rgba(255,243,210,.28)"); } x.restore();
  }
  // What he dropped, small in the corner: dim until she finds it.
  function pockets(x, R, X0, Y0, calm) {
    const T = R.town, t = R.t, z = [15, 12, 15]; for (const [i, o] of T.things.entries()) { const a = o.got == null ? 0 : clamp((t - o.got) / 0.4), pop = calm ? 0 : Math.sin(a * Math.PI) * 0.35; x.save(); x.globalAlpha = 0.38 + 0.62 * a; if (a > 0) shine(x, X0 + 14 + i * 44, Y0, 24, AMB, 0.5 * a); thing(x, o.k, X0 + 14 + i * 44, Y0 - (i ? 0 : 4) + (i > 1 ? 3 : 0), z[i] * (1 + pop), 0, i === 1 ? 0.35 : 0); x.restore(); }
  }
  const carrying = R => !R.town.end || R.t - R.homeAt < R.town.end.off;
  return { HEAVY, LEN, gen, tick, tap, draw, boy, homeHouse, answer, carrying, thing, house, pockets };
})();
