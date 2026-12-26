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
  const LINE = 11.9, HEAVY = { G: 0.84, FLOOR: 9.5, OUT: 0.8, HAUL: 10 }, LEN = 790, REACHED = 4, FIRST = 44, N = 16;
  const THINGS = [{ k: "mitten", x: 233, y: 11.4, say: "His mitten", how: "Down low. Wait a moment, then catch.", next: [429.2, 9.8] }, { k: "kite", x: 350, y: 39.6, say: "His kite", how: "Up high. Catch early.", next: [629, 41] }, { k: "boat", x: 490, y: 14.2, say: "His paper boat", how: "On the roof. Let go and land.", next: [674, 16.4] }];
  // Places that stand in the street once: width, height, colour if the picture is missing.
  const PLACE = { cinema: [18, 13, 0], works: [13, 20, 4], gables: [16, 17, 1], viaduct: [27, 11, 0], square: [25, 9, 1], fire: [15, 11.5, 0], market: [22, 10.5, 3], hotel: [15, 25, 3] };
  // What can be stood on, for the places with an outline of their own: from, to, height (or its outline, -1 at the left end to 1 at the right). The square has only trees.
  const dome = (y, up) => u => y + up * Math.sqrt(Math.max(0, 1 - u * u)), TOPS = { cinema: [[0.5, 5, 13.9], [5, 13, 15.4], [13, 17.5, 13.9]], works: [[0.3, 8.8, 20.3], [8.8, 12.8, 16.4]], gables: [[0.1, 5.3, 15.4], [5.3, 11, u => 19.6 - 4.6 * Math.abs(u)], [11, 16, dome(14, 1.8)]], viaduct: [[0, 27, 11.2]], square: [], fire: [[0, 9.9, 11.8], [9.9, 15, 18.6]], market: [[0, 7.3, dome(6.4, 2.3)], [7.3, 14.5, dome(7.4, 2.3)], [14.5, 21.9, dome(6.4, 2.3)]], hotel: [[0, 15, 26.4]] };
  // The street, left to right. A house: width, height, colours, what is on the roof, the shop below, a fire escape, the gap after it. A place: name, gap.
  // Three spots are fixed by the boy's things: the washing line (221.4), the house beside the high roof (333), the roof with the pond (476).
  const STREET = [[9, 18, 0, "hatch", "Laundry", 1, 0], [8, 14.5, 1, "", "Newspapers", 0, 0], [10, 20.6, 0, "tank", "All night diner", 1, 3.5], [9, 16, 3, "loft", "Shoe repair", 0, 0], [8, 13, 1, "garden", "Flowers", 0, 0], [10.5, 19, 2, "chimney", "Records", 1, 1.6], ["gables", 7], [8.5, 15.5, 4, "mast", "Pharmacy", 0, 0], [8, 13, 0, "loft", "Keys cut", 0, 0], [9, 18, 2, "garden", "Books", 1, 3.5],
    ["cinema", 0], [8, 14.5, 4, "hatch", "Clocks", 0, 0], [10, 20.6, 3, "chimney", "Bicycles", 1, 5.5], [9, 16, 1, "mast", "Barber", 0, 0], [9, 18, 0, "hatch", "Laundry", 1, 1.6], [8, 13, 1, "garden", "Flowers", 0, 0], ["square", 0], [10, 17.5, 1, "chimney", "Hardware", 1, 0], [8.5, 15.5, 1, "", "Flowers", 0, 3.5], [10, 17.5, 3, "tank", "Records", 1, 0], [9, 21, 0, "tank", "Tailor", 1, 0], [7, 15.5, 1, "", "Flowers", 0, 1.7],
    [8, 14, 3, "", "Barber", 0, 7.4, { post: 5.6 }], [9, 17.5, 0, "chimney", "Laundry", 1, 0], ["viaduct", 0], [8, 14, 0, "garden", "Pharmacy", 0, 0], [9, 21, 2, "hatch", "Shoe repair", 1, 5], [10, 17.5, 3, "tank", "Records", 1, 0], [8, 14.5, 4, "hatch", "Clocks", 0, 0], [8, 13, 1, "garden", "Flowers", 0, 0], [9, 21, 0, "tank", "Tailor", 1, 3.2],
    [8.5, 15, 1, "", "Newspapers", 0, 0, { post: 4 }], [10, 24.2, 0, "tank", "All night diner", 1, 0], [9, 13.6, 4, "garden", "Keys cut", 0, 0], [9, 18, 2, "garden", "Books", 1, 7], [8, 14, 3, "hatch", "Barber", 0, 0], [8.5, 15.5, 4, "mast", "Pharmacy", 0, 1.6], [10.5, 19, 4, "tank", "All night diner", 1, 0], ["market", 4], [8, 14.5, 1, "", "Newspapers", 0, 0], [10, 17.5, 1, "chimney", "Hardware", 1, 0], [8, 13, 0, "loft", "Keys cut", 0, 5.9],
    [9.5, 15.4, 4, "", "Tailor", 0, 3.5, { post: 6 }], [27, 13, 1, "pond", "Flowers", 0, 0, { deck: true }], [9, 21, 2, "hatch", "Shoe repair", 1, 0], [8, 14.5, 4, "hatch", "Clocks", 0, 2], [7, 18, 0, "hatch", "Laundry", 0, 6.5], [9, 13.6, 2, "chimney", "Tailor", 0, 0], [10, 20.6, 3, "chimney", "Bicycles", 1, 0], ["works", 1.5], [9, 16, 1, "mast", "Barber", 0, 0], [8, 14, 0, "garden", "Pharmacy", 0, 3.5], [9, 18, 2, "garden", "Books", 1, 0], [10.5, 19, 2, "chimney", "Records", 1, 6.5], [9, 18, 0, "hatch", "Laundry", 1, 0], [9, 13.6, 4, "garden", "Keys cut", 0, 0],
    ["hotel", 4.5], [8, 14.5, 1, "", "Newspapers", 0, 0], [10, 17.5, 1, "chimney", "Hardware", 1, 0], [8.5, 15.5, 1, "", "Flowers", 0, 1.6], [10, 20.6, 0, "tank", "All night diner", 1, 0], [8, 14, 3, "hatch", "Barber", 0, 7], ["fire", 0], [9, 16, 3, "loft", "Shoe repair", 0, 0], [9, 18, 0, "hatch", "Laundry", 1, 1.7], [8, 14.5, 4, "hatch", "Clocks", 0, 0], [10, 20.6, 3, "chimney", "Bicycles", 1, 3.5], [9, 18, 2, "garden", "Books", 1, 0], [8, 13, 1, "garden", "Flowers", 0, 0], [9, 21, 0, "tank", "Tailor", 1, 0], [8, 14, 3, "", "Barber", 0, 5.7]];
  // The street lamps have their own places, and trees grow in the wider gaps (a minus turns the tree round).
  const LAMPS = [-1.6, 24.8, 76.2, 114.8, 138, 172.2, 191.8, 225.4, 246, 312.4, 331.6, 370.6, 394, 429.2, 474.2, 521, 544.8, 568.2, 587.6, 610.2, 650.7, 680.3, 721.4, 740, 760.6, 798], TREES = [[45, 1.05], [117.6, -0.8], [292.4, 0.7], [374, -1.05], [458.8, 0.85], [461.4, -0.62], [532.4, -1], [612.6, 0.9], [702.6, 1.1]];
  // A rough try-out of "run the roofs, jump the gaps, swing the wide ones, light the dark lamps" (only in a test copy: window.ROUGH). It stands in for window 2 and is built from
  // the houses there are already. Where the roofs are close she runs and jumps, and no lantern burns; at every wide opening one lights up. `on`: where she must be for it to burn.
  const ROUGH = {
    street: [[9, 18, 0, "hatch", "Laundry", 1, 0], [8, 14.5, 1, "", "Newspapers", 0, 0], [10, 20.6, 0, "tank", "All night diner", 1, 0], [8, 13, 1, "garden", "Flowers", 0, 3], [8.5, 15.5, 1, "", "Flowers", 0, 0], [9, 16, 1, "mast", "Barber", 0, 10], [10, 17.5, 1, "chimney", "Hardware", 1, 3], ["cinema", 16.5], ["fire", 3], ["viaduct", 0],
      [8, 13, 1, "garden", "Flowers", 0, 0], [8, 14, 0, "garden", "Pharmacy", 0, 0], [8, 14.5, 1, "", "Newspapers", 0, 9], [9, 18, 2, "garden", "Books", 1, 0], [9, 18, 0, "hatch", "Laundry", 1, 0], [8.5, 15.5, 4, "mast", "Pharmacy", 0, 11], ["works", 3], ["hotel", 3], ["square", 3],
      ["market", 4], ["square", 3], ["gables", 4], ["square", 3],
      [27, 13, 1, "pond", "Flowers", 0, 0], [8, 14, 3, "", "Barber", 0, 0], [9, 13.6, 4, "garden", "Keys cut", 0, 9], [9.5, 15.4, 4, "", "Tailor", 0, 0], [8.5, 15.5, 1, "", "Flowers", 0, 0], [10.5, 19, 2, "chimney", "Records", 1, 11], [10, 20.6, 3, "chimney", "Bicycles", 1, 0], [9, 21, 2, "hatch", "Shoe repair", 1, 3], ["square", 3],
      [8, 14.5, 4, "hatch", "Clocks", 0, 0], [8.5, 15, 1, "", "Newspapers", 0, 0], [9, 16, 1, "mast", "Barber", 0, 8], [9.5, 15.4, 4, "", "Tailor", 0, 0.5], ["square", 3], [10, 17.5, 1, "chimney", "Hardware", 1, 3], ["square", 3], [8, 13, 0, "loft", "Keys cut", 0, 5]],
    len: 625, lights: [[44, 9999], [90], [130, 9999], [170, 9999], [208, 9999], [246, 224], [294, 230], [338, 230], [376, 9999], [418, 9999], [456, 9999], [487, 463], [528, 9999], [562, 541]],
    lamps: [[56, 21], [180, 18], [204, 21], [389, 21], [438, 18], [524.5, 17]],
    trees: [[70.5, 1], [241, -0.9], [295, 1.05], [343, -0.8], [486, 0.95], [557, -1], [599, 0.8]],
    things: [{ k: "mitten", x: 152.5, y: 22, say: "His mitten", how: "Jump high over the gap.", next: [418, 24] }, { k: "kite", x: 316, y: 37, say: "His kite", how: "Up high. Catch early.", next: [580, 37] }, { k: "boat", x: 425, y: 18.6, say: "His paper boat", how: "On the roofs. Keep running.", next: [458, 24] }] };
  // What stands on each kind of roof in its picture: from, to, height above the roof.
  const SOLID = { hatch: w => [[w * 0.62 - 0.1, w * 0.62 + 2, 2]], tank: w => [[w / 2 - 1.6, w / 2 + 1.6, 4.2]], loft: w => [[w * 0.3 - 0.1, w * 0.3 + 2.8, 1.7]], chimney: w => [[w * 0.22, w * 0.22 + 2.1, 1.5], [w * 0.73, w * 0.73 + 1, 1.3]], mast: w => [[w * 0.17, w * 0.17 + 2.2, 0.8]] };
  const WALL = [["#7a3a48", "#c0664c"], ["#3d3d66", "#8a5768"], ["#5a3450", "#a85a58"], ["#33496a", "#80606e"], ["#84503f", "#cb8157"]];

  function gen(R) {
    if (R.town) return; const Q = R.stageInfo.rough ? ROUGH : null, T = R.town = { houses: [], things: (Q ? Q.things : THINGS).map(o => ({ ...o, got: null })), posts: [], got: 0, taps: 0, tapAt: [], walk: [], cars: [] }, FA = R.stageLen - 16; R.gN = 0; R.roofRuns = []; R.rough = !!Q;
    R.streets = [];   // the wide swing of the long street: falling is the move (see DIVE)
    if (Q) for (const [i, [x, on]] of Q.lights.entries()) R.anchors.push({ x, y: 36 + [0.6, -0.8, 0.8, -0.4][i % 4], kind: "lamp", id: ++R.gN, ph: i, type: "", sec: "town", on, off: on != null });
    else for (let i = 0; i < N; i++) R.anchors.push({ x: FIRST + (FA - 28 - FIRST) * i / (N - 1), y: 36 + [0.6, -1.2, 1.4, -0.4][i % 4], kind: "lamp", id: ++R.gN, ph: i, type: "", sec: "town" });
    R.anchors.push({ x: FA, y: 46, kind: "lamp", id: ++R.gN, ph: 0, type: "", final: true, sec: "town" }); R.lastA = { x: FA + 46, y: 42, kind: "lamp", id: ++R.gN, ph: 0, type: "" }; R.anchors.push(R.lastA); R.genX = R.stageLen + 400;
    // The street. Three places are fixed by the boy's things: the washing line, the house with the high roof, the roof with the pond.
    // It is laid out by hand, so it never settles into a pattern: groups of one to four houses, places that are there only once, and gaps that differ.
    let x = -34; for (const e of Q ? Q.street : STREET) { const [w, h, c, roof, shop, esc, gap, more] = typeof e[0] === "string" ? [PLACE[e[0]][0], PLACE[e[0]][1], PLACE[e[0]][2], "", "", 0, e[1], { pic: e[0] }] : e; T.houses.push({ x0: x, w, h, c, roof, shop, esc, seed: T.houses.length * 37 + 11, lit: x < 6 ? 9 : -1, gap, ...more }); x += w + gap; }
    T.lamps = (Q ? T.houses.filter(h => h.gap >= 2 && h.pic !== "square").map(h => h.x0 + h.w + h.gap / 2) : LAMPS).map(x => ({ x, h: T.houses.reduce((a, b) => Math.abs(b.x0 + b.w / 2 - x) - b.w / 2 < Math.abs(a.x0 + a.w / 2 - x) - a.w / 2 ? b : a) })); T.trees = Q ? Q.trees : TREES;
    if (window.OURS && typeof CLARA !== "undefined") CLARA.start("echo/art/");
    for (const h of T.houses) if (h.x0 < 40) { housePic(h, true); housePic(h, false); }
    for (const h of T.houses) { if (h.post) T.posts.push({ x: h.x0 + h.post, y: h.h + 0.28, tap: -9 }); for (const [a, b, y] of h.pic ? TOPS[h.pic] : [[0, h.w, h.h + 0.28]]) R.blds.push({ x0: h.x0 + a, x1: h.x0 + b, h: typeof y === "number" ? y : y(1), at: typeof y === "number" ? null : X => y((X - h.x0 - a) / (b - a) * 2 - 1), thin: true, run: !!Q, n: 900, litT: 0, seed: 0.3, deck: !!h.deck }); }
    T.high = (Q ? Q.lamps : []).map(([x, v]) => ({ x, v, y: 5.4 + Math.max(...R.blds.filter(b => x >= b.x0 && x <= b.x1).map(b => b.at ? b.at(x) : b.h)), lit: -1 })); T.solid = [];
    if (Q) { for (const h of T.houses) for (const [a, b, up] of (SOLID[h.roof] || (() => []))(h.w)) { const z = { x0: h.x0 + a, x1: h.x0 + b, y: h.h + 0.28, h: h.h + 0.28 + up }; T.solid.push(z); R.blds.push({ x0: z.x0, x1: z.x1, h: z.h, at: null, thin: true, run: true, top: true, n: 900, litT: 0, seed: 0.3 }); }
      R.blds.push({ x0: -400, x1: 9999, h: 0, at: null, thin: true, ground: true, n: 900, litT: 0, seed: 0.3 }); }   // the street: she can run on it too, but coming down on it hurts
    // Awnings that stick out over the pavement: a soft place to come down, and they throw her back up.
    if (!Q) for (const [k, X] of [62, 131, 244, 388, 540, 620].entries()) { const h = T.houses.find(q => X >= q.x0 + 0.5 && X < q.x0 + q.w - 0.5) || T.houses[0], c = h.x0 + h.w / 2; h.awn = true; R.blds.push({ x0: c - 3.2, x1: c + 3.2, h: 5.6, thin: true, pad: true, n: 910 + k, litT: 0, seed: 0.3 }); } R.padMsg = true;
    // Small lights lead to each of his things, along the way she has to fly.
    if (Q) { for (const [a, b] of [[-16, 0], [-12, 0], [-8, 0.4], [-4, 1]]) for (const o of [T.things[0], T.things[2]]) R.motes.push({ x: o.x + a, y: o.y - 2 + b, line: -6, v: 1 }); } else for (const [o, way] of [[T.things[0], [[-19, 9.5], [-15, 6.4], [-11, 3.8], [-7, 1.8], [-3.5, 0.6]]], [T.things[1], [[-15, -8.5], [-12, -6], [-9, -3.8], [-6, -2], [-3.2, -0.8]]], [T.things[2], [[-13, 11], [-10.6, 8], [-8.4, 5.4], [-6, 3.2], [-3.4, 1.4]]]]) for (const [a, b] of way) R.motes.push({ x: o.x + a, y: o.y + b, line: -6, v: 1 });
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
    for (const a of R.anchors) if (a.on != null) { const was = a.off; if (R.teth === a) a.keep = true; a.off = R.px < a.on && !R.low && !a.keep; if (was && !a.off && !R.attract && !R.low && a.on !== R.lastOn) { R.lastOn = a.on; R.bursts.push({ x: a.x, y: a.y, t: 0, c: 0xffd25a, big: true }); sfx.star(0); } }   // at a wide opening the next lantern lights up: swing here
    // A dark lamp on a roof: she catches its arm, it lights, and she swings off it high over the street.
    for (const l of T.high) if (l.lit < 0) { if (Math.abs(l.x - R.px) < 2.3 && R.py + 1.6 > l.y - 2.4 && R.py + 1.6 < l.y + 3 && !R.teth && !R.over && !R.cleared) {
      l.lit = 0; T.lampN = (T.lampN || 0) + 1; R.roof = null; R.hold = false; R.leapT = null; R.py = Math.max(R.py, l.y - 1.6); R.vy = l.v; R.vx = Math.max(R.vx, l.v > 24 ? 18 : 15); R.dashes = 1; R.spinV = 9; R.flipT = 0.7; R.jumpT = 0.3; R.idle = 0; R.lastLet = null; R.kick = 0.3; light({ x: l.x }); swingFx(R, "perfect", l.x, l.y);
      R.bursts.push({ x: l.x, y: l.y, t: 0, c: 0xffd25a, big: true }); if (!R.attract) { sfx.perfect(T.lampN); sfx.jump(); buzz(18); R.msgs.length = 0; runMsg(`Lamp ${T.lampN} of ${T.high.length}`, "", 1.1, true); } } } else l.lit += dt;
    // What stands on the roofs is really there: jump it, or land on top of it.
    for (const z of T.solid) if (!z.hit && R.px > z.x0 - 0.35 && R.px < z.x1 && R.py < z.h - 0.7 && R.py > z.y - 0.6 && !R.teth && !R.over && !R.cleared) { const low = z.h - z.y < 1.6; z.hit = true; R.roof = null; R.py += 0.1; R.vy = Math.sqrt(2 * SWING.G * HEAVY.G * (Math.max(0, z.h - R.py) + 0.5)); R.leapT = null; R.jumpT = 0.3; if (low) { R.vaults = (R.vaults || 0) + 1; R.vx = Math.max(9, R.vx * 0.85); if (!R.attract) { sfx.jump(); buzz(6); } } else { R.trips = (R.trips || 0) + 1; R.vx = 6; R.flinchT = 0.44; R.shake = 0.2; if (!R.attract) { sfx.bump(); buzz(18); } } }   // a chimney she vaults without being asked; a hut or a tank stops her: she scrambles over and has lost her speed
    if (R.streetT > 3.9 && !(R.t - T.bump < 0.5)) T.bump = R.t;   // that shook him
    // She only goes forward. So what she misses is not lost: the wind takes it further down the street, once.
    for (const o of T.things) if (o.got == null && o.next && R.px > o.x + 13 && !R.cleared && !R.over) { o.from = [o.x, o.y]; o.blown = R.t; [o.x, o.y] = o.next; o.next = null; o.told = false; if (!R.attract) { R.msgs.length = 0; runMsg("The wind takes it", "It comes down further on.", 1.8); } }
    for (const o of T.things) if (!o.told && o.x - R.px < 62) { o.told = true; if (o.got == null && !R.attract && !R.cleared && !R.over) { R.msgs.length = 0; runMsg(o.say + " is ahead", o.how, 2.4); } }
    for (const o of T.things) if (o.got == null && !R.cleared && !R.over && Math.hypot(o.x - R.px, o.y - R.py - 1) < REACHED) {
      o.got = R.t; o.fx = o.x; o.fy = o.y; T.got++; R.happy = 1; swingFx(R, "light", o.x, o.y); const p = T.posts.reduce((a, b) => !a || Math.abs(b.x - o.x) < Math.abs(a.x - o.x) ? b : a, null); if (!R.attract) { sfx.star(T.got - 1); buzz(14); runMsg(o.say, `${T.got} of 3`, 1.5, true); } if (p) later(T, R, 0.5, () => knock(T, R, p)); }
    if (R.homeAt != null) ending(R, T);
  }
  // Home: she lights the lamp, the door opens, the boy runs to his mother. Then her teacher taps twice, and waits.
  function ending(R, T) {
    const a = R.t - R.homeAt, off = 1.9 + 0.3 * ((R.homeFly || {}).turns - 1 || 0), E = T.end || (T.end = { off, ask: off + 2.9, me: { tap: -9 }, him: { tap: -9 } });
    if (a > E.off + 1.75 && !E.knock) { E.knock = true; if (E.back == null) knock(T, R, E.him); }
    if (E.back == null && a > E.ask + 8) E.back = R.t;   // no answer: he doesn't mind
    if (E.back != null && R.t - E.back > (T.taps > 1 ? 1.5 : 0) && !E.card) { E.card = true; if (!R.attract && run === R) showStageCard(true); }
  }
  function tap(R) { const T = R.town, E = T.end; if (!E || E.back != null || R.t - R.homeAt < 0.6) return; if (T.taps && R.t - T.lastTap > 1.2) T.taps = 0; T.lastTap = R.t; E.me.one = R.t; sfx.tap(T.taps); buzz(12); if (++T.taps >= 2) { E.back = R.t; later(T, R, 0.45, () => { E.him.nod = R.t; }); } }

  // ---------- Pictures made once ----------
  const kept = new Map(), once = (key, w, h, q, f) => { let c = kept.get(key); if (!c) { const [cv, x] = canvas(w, h, q); f(x); c = { c: cv, w, h }; } else kept.delete(key); kept.set(key, c); if (kept.size > 26) kept.delete(kept.keys().next().value); return c; };
  const PX = 1.2, TOP = 7.4, Q0 = 1.7;   // room at the sides and above a house in its picture, in metres
  // The houses made in Blender, one picture dark and one lit. They come in a little before she reaches them, and the ones she left behind go
  // again, so the phone never holds the whole street. A house without a picture (or not here yet) is drawn.
  const HP = new Map(), housePic = (h, lit) => {
    if (!window.OURS) return null;
    const n = (h.home ? "home" : h.pic ? h.pic : `h${Math.round(h.w * 10)}_${Math.round(h.h * 10)}_${h.c}_${h.roof || "flat"}_${h.shop.replace(/ /g, "")}_${h.esc}${h.awn ? 1 : 0}`) + (lit ? "_L" : "_D"); let e = HP.get(n);
    if (e) { HP.delete(n); HP.set(n, e); return e.c ? e : null; }
    HP.set(n, e = { c: null, w: (h.w + PX * 2) * DU, h: (h.h + TOP + 0.3) * DU }); const im = new Image();
    im.onload = () => { if (HP.get(n) !== e) return; if (typeof createImageBitmap !== "function") { e.c = im; return; } createImageBitmap(im).then(b => { if (HP.get(n) === e) e.c = b; else b.close(); }, () => { e.c = im; }); };
    im.src = `echo/art/downtown/houses/${n}.webp`;
    if (HP.size > 22) { const [k, o] = HP.entries().next().value; HP.delete(k); if (o.c && o.c.close) o.c.close(); } return null; };
  const houseImg = (h, lit) => housePic(h, lit) || houseOld(h, lit);
  const houseOld = (h, lit) => once("h" + h.seed + (lit ? "L" : "D"), (h.w + PX * 2) * DU, (h.h + TOP + 0.3) * DU, Q0, x => { x.scale(DU, DU); x.translate(PX, h.h + TOP); house(x, h, lit); LOOK.grain(x, 0, 0, 0.05, "source-atop"); });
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
  const DOOR = 12.4, TK = 0.0235, teacherImg = () => once("teacher", 100, 190, 1.7, x => { x.translate(40, 178); teacherArt(x, 0); });

  // ---------- His three things ----------
  function thing(x, k, X, Y, z, t, tilt = 0) {
    x.save(); x.translate(X, Y); x.scale(z, z); x.rotate(tilt); x.lineCap = x.lineJoin = "round";
    const im3 = window.OURS && has(k === "paper" ? "boat" : k) ? PIC[k] : null;
    if (im3 && k === "mitten") x.drawImage(im3, -0.625, -0.3, 1.4, 1.5);
    else if (im3 && k === "boat") x.drawImage(im3, -1.05, -1.075, 2.1, 1.6);
    else if (k === "mitten") { x.fillStyle = "#d8473f"; x.beginPath(); x.moveTo(-0.34, -0.1); x.lineTo(-0.38, 0.55); x.bezierCurveTo(-0.4, 1.02, 0.36, 1.02, 0.36, 0.55); x.lineTo(0.32, -0.1); x.closePath(); x.fill(); S(x, [[0.34, 0.5], [0.56, 0.24]], 0.26, "#d8473f"); B(x, -0.42, -0.24, 0.82, 0.24, 0.08, "#97292b"); }
    else if (k === "kite") { if (!im3) { P(x, [[0, -1.15], [0.8, 0], [0, 1.15], [-0.8, 0]], "#3f8f94"); P(x, [[0, -1.15], [0.8, 0], [0, 0]], "#ffcf5e"); P(x, [[0, 1.15], [-0.8, 0], [0, 0]], "#e8604c"); S(x, [[0, -1.15], [0, 1.15]], 0.05, "#4a2a30"); S(x, [[-0.8, 0], [0.8, 0]], 0.05, "#4a2a30"); } const p = []; for (let i = 0; i <= 8; i++) p.push([Math.sin(i * 0.8 + t * 3) * 0.05 * i, 1.15 + i * 0.22]); S(x, p, 0.05, "#fff0d2"); for (const i of [3, 5, 7]) { const [a, b] = p[i]; P(x, [[a - 0.2, b - 0.1], [a, b], [a - 0.2, b + 0.1]], "#ffcf5e"); P(x, [[a + 0.2, b - 0.1], [a, b], [a + 0.2, b + 0.1]], "#ffcf5e"); } if (im3) x.drawImage(im3, -0.9, -1.25, 1.8, 2.5); }
    else { P(x, [[-0.95, -0.18], [0.95, -0.18], [0.6, 0.34], [-0.6, 0.34]], "#fff6e2"); P(x, [[-0.42, -0.18], [0, -0.92], [0.42, -0.18]], "#f2dcc0"); P(x, [[0, -0.92], [0.42, -0.18], [0, -0.18]], "#dcc0ac"); S(x, [[-0.95, -0.18], [-0.3, -0.02], [0.3, -0.02], [0.95, -0.18]], 0.04, "#c9a590"); }
    x.restore(); }

  // ---------- The place ----------
  function draw(x, o) {
    const { R, W, H, s, X, Y, t, calm } = o, T = R.town, gy = Y(0), home = R.homeAt != null ? t - R.homeAt : -1; let spare = 1; T.me = [X(R.px), Y(R.py + 1.4)];
    const at = (a, b, f) => { x.save(); x.translate(X(a), Y(b)); x.scale(s, s); f(); x.restore(); };
    // Evening haze lies over the far city, so the street stands clear of it.
    if (gy > 0) { x.fillStyle = lg(x, 0, gy - 17 * s, 0, gy, [[0, "rgba(236,150,110,0)"], [1, "rgba(236,150,110,.62)"]]); x.fillRect(0, gy - 17 * s, W, 17 * s); }
    if (X(R.stageLen + HOME.X) < W * 2.6) { const h = homeOf(R); housePic(h, true); housePic(h, false); }   // ready before it comes into view
    // Trees behind the low walls, then the houses, then the street lamps on the kerb. Each comes on with the house next to it.
    const glow = h => h.lit < 0 ? 0 : smooth(h.lit / 0.8), near = X0 => T.lamps.reduce((a, b) => Math.abs(b.x - X0) < Math.abs(a.x - X0) ? b : a).h;
    if (has("oak_D") && has("oak_L")) for (const [a, z] of T.trees) if (X(a) > -8 * s && X(a) < W + 8 * s) { const k = glow(near(a)), q = Math.abs(z), p = im => { x.save(); x.translate(X(a), Y(17 * q)); x.scale(z < 0 ? -1 : 1, 1); x.drawImage(im, -6.2 * q * s, 0, 12.4 * q * s, 17.3 * q * s); x.restore(); }; if (k < 1) p(PIC.oak_D); if (k > 0) { x.globalAlpha = k; p(PIC.oak_L); x.globalAlpha = 1; } }
    if (o.masts) o.masts();
    for (const h of T.houses) {
      const x0 = X(h.x0), x1 = X(h.x0 + h.w); if (X(h.x0 + h.w + h.gap) < -PX * s) continue; if (x0 > W + PX * s) { if (x0 < W * 2.6) { housePic(h, true); housePic(h, false); } if (spare && !window.OURS && x0 < W * 2.2) for (const l of [false, true]) if (spare && !kept.has("h" + h.seed + (l ? "L" : "D"))) { houseImg(h, l); spare = 0; } continue; }
      if (h.gap > 1) { const g = h.gap * s; B4(x, x1, Y(1.7), g, gy - Y(1.7), "#8a4a58"); B4(x, x1, Y(1.85), g, 0.22 * s, "#d9967a"); if (window.OURS && has("lowwall")) { for (let q = 0; q < h.gap; q += 8) { const w = Math.min(8, h.gap - q); x.drawImage(PIC.lowwall, h.seed % 2 ? 576 * (1 - w / 8) : 0, 0, 576 * w / 8, 144, x1 + q * s, Y(1.95), w * s, 2 * s); } if (h.lit > 0) { x.save(); x.beginPath(); x.rect(x1, Y(1.95), g, 2 * s); x.clip(); x.globalCompositeOperation = "screen"; shine(x, x1 + g / 2, Y(2), 3.4 * s, AMB, 0.55 * smooth(h.lit / 0.8)); x.restore(); } } }
      const k = h.lit < 0 ? 0 : smooth(h.lit / 0.8), put = im => x.drawImage(im.c, x0 - PX * s, Y(h.h + TOP), im.w / DU * s, im.h / DU * s);
      if (k < 1) put(houseImg(h, false)); if (k > 0) { x.globalAlpha = k; put(houseImg(h, true)); x.globalAlpha = 1; shine(x, x0 + (x1 - x0) * 0.4, Y(2), 6 * s, AMB, 0.3 * k); if (k < 1) shine(x, (x0 + x1) / 2, Y(h.h * 0.6), 9 * s, AMB, 0.4 * Math.sin(k * Math.PI)); }
      if (h.roof === "pond") pond(x, h, s, X, Y, t, T, calm);
    }
    for (const l of T.lamps) if (X(l.x) > -6 * s && X(l.x) < W + 6 * s) lampPost(x, X(l.x), Y, s, glow(l.h));
    if (gy < H) { // pavement and road
      x.fillStyle = lg(x, 0, gy, 0, gy + 3.4 * s, [[0, "#7a4454"], [1, "#3a1f40"]]); x.fillRect(0, gy, W, H - gy + 1); B4(x, 0, gy + 0.75 * s, W, 0.1 * s, "rgba(255,200,150,.35)"); const v = Math.floor((o.cam.x - W / s) / 3.4) * 3.4; x.fillStyle = "rgba(255,226,180,.5)"; for (let a = v; X(a) < W; a += 3.4) x.fillRect(X(a), gy + 2 * s, 1.7 * s, 0.13 * s);
      if (window.OURS && has("street_a") && has("street_b")) { ground(x, o); x.fillStyle = lg(x, 0, gy, 0, gy + 0.5 * s, [[0, "rgba(40,12,40,.5)"], [1, "rgba(40,12,40,0)"]]); x.fillRect(0, gy, W, 0.5 * s); x.save(); x.globalCompositeOperation = "screen"; for (const h of T.houses) if (h.lit > 0 && X(h.x0 + h.w) > 0 && X(h.x0) < W) { x.save(); x.translate(X(h.x0 + h.w * 0.45), gy + 0.9 * s); x.scale(1, 0.3); shine(x, 0, 0, h.w * 0.75 * s, AMB, 0.55 * smooth(h.lit / 0.8)); x.restore(); } x.restore(); goods(x, o, false); }
      if (window.OURS) for (const [k, p] of T.walk.entries()) { const n = WHO[(k * 3) % 7], v = p.v * (n === "granny" ? 0.6 : 1), z = n === "girl" ? 0.7 : 1, a = p.x + p.d * v * (calm ? 0 : t), q = X(a); if (q < -2 * s || q > W + 2 * s || !has(n)) continue; const im = PIC[n], w = im.naturalWidth / 16, f = Math.floor((p.d * a / z / 1.472 % 1 + 1) % 1 * 16) % 16; at(a, -0.35, () => { x.fillStyle = "rgba(24,8,34,.3)"; x.beginPath(); x.ellipse(0, 0.02, 0.62 * z, 0.09, 0, 0, 7); x.fill(); x.scale(p.d * z, z); x.drawImage(im, f * w, 0, w, im.naturalHeight, -1.04, -2.738, 2.075, 2.765); }); }
      else for (const p of T.walk) { const a = p.x + p.d * p.v * (calm ? 0 : t), q = X(a); if (q < -2 * s || q > W + 2 * s) continue; const st = calm ? 0 : t * p.v * 2.6 + p.x; at(a, -0.35, () => { x.translate(0, -Math.abs(Math.sin(st)) * 0.06); person(x, 0, 0, 2.2, { ...p.o, flip: p.d < 0, pose: calm || Math.sin(st) > -0.2 ? "walk" : "stand", bob: t * 4 }); }); }
      if (T.side) goods(x, o, true); if (T.side && has("van")) traffic(x, o); else { const cab = cabImg(); for (const c of T.cars) { const a = c.x + (calm ? 0 : c.v * t), q = X(a); if (q < -8 * s || q > W + 2 * s) continue; if (window.OURS && has("van")) { x.fillStyle = "rgba(20,8,30,.4)"; x.beginPath(); x.ellipse(q + 3 * s, gy + 1.42 * s, 2.7 * s, 0.17 * s, 0, 0, 7); x.fill(); x.drawImage((n => has(n) ? PIC[n] : PIC.van)(["van", "car_blue", "car_red", "van", "car_cream", "car_blue", "car_red"][T.cars.indexOf(c) % 7]), q, gy - 1.92 * s, 6 * s, 3.4 * s); shine(x, q + 5.62 * s, gy + 0.36 * s, 0.7 * s, CRM, 0.8); x.save(); x.globalCompositeOperation = "screen"; x.translate(q + 8.1 * s, gy + 1.42 * s); x.scale(1, 0.17); shine(x, 0, 0, 3.1 * s, "255,206,140", 0.75); shine(x, -1.1 * s, 0, 1.7 * s, CRM, 0.5); x.restore(); continue; } x.drawImage(cab.c, q, gy - 1.35 * s, cab.w / DU * s, cab.h / DU * s); shine(x, q + 6 * s, gy + 0.65 * s, 2.4 * s, CRM, 0.6); } }
    }
    for (const b of R.blds) if (b.pad) awning(x, b, s, X, Y, t);
    // The washing line with the mitten on it, between two houses.
    { const a = T.houses.find(h => h.post); if (a) { const l = a.x0 + a.w, p = [X(l), Y(LINE)], q = X(l + a.gap); if (q > -20 && p[0] < W + 20) { x.save(); x.translate(p[0], p[1]); x.scale(s, s); laundry(x, [0, 0], [a.gap, -0.6], 0.35, [["shirt", "#e9dcc8"], ["trousers", "#34507a"], ["none", "#0000"], ["sheet", "#c8dcd8", 0.8, "#7aa6a4"], ["sock", "#c0664a"]], calm ? 0 : t, "#3a1c36"); x.restore(); } } }
    for (const o1 of T.things) loose(x, o1, R, s, X, Y, t, calm);
    for (const l of T.high) if (X(l.x) > -6 * s && X(l.x) < W + 6 * s) { const lit = l.lit < 0 ? 0 : smooth(l.lit / 0.25), px = X(l.x), py = Y(l.y - 5.4), near = l.lit < 0 && l.x > R.px - 1 ? clamp(1 - (l.x - R.px) / 34) : 0; x.save(); shine(x, px, py - 5.6 * s, (lit ? 6.5 : 2.6 + (calm ? 0.3 : 0.5 * Math.sin(t * 4))) * s, lit ? AMB : CRM, lit ? 0.75 * lit : 0.16 + 0.3 * near); if (has("rlamp_D") && has("rlamp_L")) { const put = k => x.drawImage(PIC[k], px - 1.8 * s, py - 7.4 * s, 3.6 * s, 7.5 * s); if (lit < 1) put("rlamp_D"); if (lit) { x.globalAlpha = lit; put("rlamp_L"); } } else { x.translate(px, py); x.scale(0.75, 0.75); lampPost(x, 0, v => -v * s, s, lit); } x.restore(); }
    for (const p of T.posts) teacher(x, p, s, X, Y, t, R.px < p.x ? -1 : 1, calm);
  }
  // ---------- The sidewalk and the traffic ----------
  // Scenery only: nothing here can be hit, landed on or collected. Every shop has its own goods outside, made in Blender and packed in one picture
  // (tools/blender/street: sidewalk.py, street2.py, vehicles.py, pack.py). [x, y, width, height, offset from its foot], 80 px a unit.
  const SW = {barber_a:[613,617,231,127,-146,-100],barber_b:[1055,458,275,139,-159,-109],bench_a:[555,754,270,120,-160,-94],bikerack:[350,617,261,134,-154,-104],bikes_a:[0,617,348,135,-186,-105],bikes_b:[543,878,254,100,-133,-73],bins:[1594,754,215,106,-120,-76],books_a:[0,458,304,157,-185,-127],books_b:[1787,878,226,58,-117,-41],cart:[1385,0,359,188,-193,-158],cat:[1617,878,86,68,-58,-50],chalk:[0,982,423,58,-213,8],cinema_a:[846,617,363,127,-203,-97],cinema_b:[275,0,366,200,-146,-170],clocks_a:[643,0,245,196,-153,-166],clocks_b:[1468,617,229,124,-136,-94],diner_a:[0,754,283,122,-163,-92],diner_b:[1699,617,226,123,-128,-95],fire_a:[827,754,280,120,-161,-90],flowers_a:[1225,278,338,168,-201,-138],flowers_b:[723,458,330,145,-190,-115],gables_a:[929,878,232,92,-107,-76],hardware_a:[0,278,250,178,-125,-154],hardware_b:[1145,0,238,189,-146,-159],hotel_a:[890,0,253,190,-142,-160],hydrant:[799,878,128,100,-77,-74],keys_a:[306,458,209,155,-106,-125],keys_b:[1332,458,269,137,-159,-107],laundry_a:[1109,754,241,120,-125,-90],laundry_b:[305,878,236,101,-130,-76],mailbox:[517,458,204,149,-126,-119],market_a:[0,878,303,102,-130,-72],market_b:[1386,878,229,84,-129,-63],newspapers_a:[766,278,284,169,-178,-139],newspapers_b:[1163,878,221,87,-108,-63],pharmacy_a:[1746,0,243,182,-123,-152],pharmacy_b:[1565,278,319,163,-186,-133],pigeon_0:[506,982,79,37,-44,-27],pigeon_1:[668,982,68,29,-33,-20],pigeon_2:[1705,878,80,68,-45,-48],pigeon_3:[425,982,79,39,-44,-27],pigeon_4:[587,982,79,37,-44,-27],records_a:[285,754,268,121,-154,-91],records_b:[1052,278,171,169,-105,-139],sapling:[0,0,170,276,-109,-246],shoes_a:[1211,617,255,127,-145,-101],shoes_b:[1352,754,240,108,-137,-81],tailor_a:[252,278,242,177,-133,-147],tailor_b:[496,278,268,170,-160,-140],tramstop:[172,0,101,230,-62,-209],works_a:[1603,458,440,136,-220,-106]};
  const GOODS = { "Flowers": "flowers", "Newspapers": "newspapers", "All night diner": "diner", "Shoe repair": "shoes", "Records": "records", "Pharmacy": "pharmacy", "Keys cut": "keys", "Books": "books", "Clocks": "clocks", "Bicycles": "bikes", "Barber": "barber", "Hardware": "hardware", "Laundry": "laundry", "Tailor": "tailor" };
  // What stands outside the places that are there only once: [thing, how far along the house], and along the curb.
  const OUTSIDE = { cinema: [["cinema_a", 0.27], ["cinema_b", 0.83]], hotel: [["hotel_a", 0.24]], market: [["market_a", 0.26], ["market_b", 0.74]], works: [["works_a", 0.4]], gables: [["gables_a", 0.3]], viaduct: [["bench_a", 0.5]], square: [["bench_a", 0.5]] };
  // Laid out once for a street, from its houses and lamps, so it fits any street.
  function sidewalk(T) {
    const r = rnd(4142), S_ = T.side = { wall: [], curb: [], birds: [], cross: [], chalk: [] }, end = T.houses[T.houses.length - 1], clear = (x, d) => T.lamps.every(l => Math.abs(l.x - x) > d) && S_.curb.every(c => Math.abs(c.x - x) > d + 1.2) && S_.wall.every(c => { const b = SW[c.k], w = b[2] / 160; return Math.abs(c.x + (b[4] + 12) / 80 + w - x) > d + w - 0.35; }), n = {};
    for (const h of T.houses) {
      if (h.pic) { for (const [k, u] of OUTSIDE[h.pic] || []) S_.wall.push({ k, x: h.x0 + h.w * u }); if (h.pic === "cinema" || h.pic === "hotel") S_.cross.push(h.x0 + h.w * 0.5); if (h.pic === "gables" || h.pic === "square" && (n.sq = (n.sq || 0) + 1) % 3 === 2) S_.chalk.push(h.x0 + h.w * 0.5); if (h.pic === "square" || h.pic === "viaduct") S_.birds.push(h.x0 + h.w * 0.72); continue; }
      const g = GOODS[h.shop]; if (!g) continue; const v = n[g] = (n[g] || 0) + 1, a = v % 2 ? "_a" : "_b", b = v % 2 ? "_b" : "_a", W_ = h.w - 2.6;   // the door is at the right: keep it free
      if (W_ > 7.2 && v % 3) { S_.wall.push({ k: g + a, x: h.x0 + 0.5 + W_ * 0.27 }, { k: g + b, x: h.x0 + 0.5 + W_ * 0.77 }); } else S_.wall.push({ k: g + a, x: h.x0 + 0.5 + W_ * (0.42 + 0.16 * r()) });
    }
    // Along the curb: a lamplighter's cart now and then (somebody still looks after these lamps), trees, a letter box, bins. Never in even steps.
    const bag = ["sapling", "hydrant", "bins", "sapling", "mailbox", "sapling", "cart", "bins", "tramstop", "sapling", "hydrant", "bikerack"]; let i = 0; const on = (x, p) => T.houses.some(h => h.pic === p && x > h.x0 - 0.5 && x < h.x0 + h.w);
    for (let x = -26; x < end.x0 + end.w; x += i && S_.curb[i - 1].x < x - 5 ? 1.3 : 6 + r() * r() * 15) { const k = on(x, "square") && bag[i % bag.length] === "sapling" ? "bins" : bag[i % bag.length], d = k === "cart" || k === "bikerack" ? 1.9 : 1.1; if (!clear(x, d) || on(x, "fire") || S_.cross.some(c => Math.abs(c - x) < 3.4)) continue; S_.curb.push({ k, x, z: r() < 0.5 ? 0.02 : 0 }); i++; }
    for (let x = 34; x < end.x0; x += 70 + r() * 40) if (S_.birds.every(b => Math.abs(b - x) > 24)) S_.birds.push(x);
    for (let x = 58; x < end.x0; x += 110 + r() * 70) S_.wall.push({ k: "cat", x: x });
    S_.birds = S_.birds.map(x => ({ x, up: null, b: Array.from({ length: 3 + Math.floor(r() * 3) }, () => [(r() - 0.5) * 4.4, 0.2 + r() * 0.45, r() * 9, r() < 0.5 ? 1 : -1, 0.7 + r() * 0.6]) }));
    // Two lanes. Cars of one lane keep the same pace, so none drives through another; far out of sight they come round again.
    T.lanes = [{ v: 5.2, L: 470, y: 0, c: [0, 66, 158, 230, 322, 391], p: ["van", "car_blue", "car_taxi", "car_red", "car_bus", "car_cream", "car_lorry"] }, { v: -5.8, L: 520, y: 1.5, c: [24, 121, 236, 318, 437], p: ["car_green", "car_cream", "van", "car_lorry", "car_taxi"] }];
  }
  let SWP = null; const swPic = () => { if (!SWP) { SWP = { c: null }; const im = new Image(); im.onload = () => { if (typeof createImageBitmap !== "function") SWP.c = im; else createImageBitmap(im).then(b => { SWP.c = b; }, () => { SWP.c = im; }); }; im.src = "echo/art/downtown/sidewalk.webp"; } return SWP.c; };
  const put = (x, im, k, px, py, s, flip) => { const a = SW[k], u = s / 80; if (flip) { x.save(); x.translate(px, py); x.scale(-1, 1); x.drawImage(im, a[0], a[1], a[2], a[3], a[4] * u, a[5] * u, a[2] * u, a[3] * u); x.restore(); } else x.drawImage(im, a[0], a[1], a[2], a[3], px + a[4] * u, py + a[5] * u, a[2] * u, a[3] * u); };
  const TILE = [0, 1, 1, 0, 1, 0, 0, 1];
  function ground(x, o) {   // the road and the slabs, then what is painted or drawn on them
    const { R, W, H, s, X, t, calm } = o, T = R.town, gy = o.Y(0), w = 20.4, h = 4.4; if (!T.side) sidewalk(T);
    for (let i = Math.floor((o.cam.x - W / s) / w); X(i * w) < W; i++) if (X((i + 1) * w) > 0) x.drawImage(TILE[(i % 8 + 8) % 8] ? PIC.street_b : PIC.street_a, X(i * w), gy, w * s + 0.6, h * s);
    if (gy + h * s < H) { x.fillStyle = "#4a2b39"; x.fillRect(0, gy + h * s - 1, W, H); }
    if (has("crossing")) for (const c of T.side.cross) if (X(c) > -3 * s && X(c) < W + 3 * s) x.drawImage(PIC.crossing, X(c - 2), gy, 4 * s, 4.4 * s);
    const im = swPic(); if (im) for (const c of T.side.chalk) if (X(c) > -4 * s && X(c) < W + 4 * s) put(x, im, "chalk", X(c), gy, s);
  }
  function goods(x, o, front) {   // at the walls behind the people who walk by, or along the curb in front of them
    const { R, W, s, X, t, calm } = o, S_ = R.town.side, gy = o.Y(0), im = swPic(); if (!im || !S_) return;
    for (const p of front ? S_.curb : S_.wall) { const q = X(p.x); if (q > -4 * s && q < W + 4 * s) put(x, im, p.k, q, gy + (front ? 0.66 : 0.17) * s, s); }
    if (front) for (const f of S_.birds) {   // pigeons peck, and fly up when she comes past
      const q = X(f.x); if (q < -14 * s || q > W + 14 * s) { f.up = null; continue; } if (f.up == null && !calm && Math.abs(R.px - f.x) < 5 && R.py < 30) f.up = t;
      for (const [dx, dy, ph, d, v] of f.b) { const u = f.up == null ? -1 : t - f.up - ph * 0.04; if (u < 0) { put(x, im, !calm && Math.sin(t * 2.1 * v + ph * 3) > 0.25 ? "pigeon_1" : "pigeon_0", q + dx * s, gy + dy * s, s, d < 0); continue; } if (u > 3) continue; const y = 3.2 * v * u + 1.5 * u * u; put(x, im, ["pigeon_2", "pigeon_3", "pigeon_4", "pigeon_3"][Math.floor((t * 13 + ph) % 4)], q + (dx + d * (2 + 3.2 * v) * u) * s, gy + (dy - y) * s, s, d < 0); }
    }
  }
  function traffic(x, o) {
    const { R, W, s, X, t, calm } = o, gy = o.Y(0), im1 = n => has(n) ? PIC[n] : has("van") ? PIC.van : null;
    for (const l of R.town.lanes || []) for (const [i, c] of l.c.entries()) {
      const u = c + (calm ? 0 : l.v * t + 1.6 * Math.sin(t * 0.3 + i * 2)) - R.px + l.L / 2, k = Math.floor(u / l.L), a = u - k * l.L - l.L / 2 + R.px, n = l.p[(((i + k * 3) % l.p.length) + l.p.length) % l.p.length], bus = n === "car_bus", w = bus ? 11.25 : 6, q = X(a), d = l.v < 0 ? -1 : 1; if (q < -w * s - 4 * s || q > W + 4 * s) continue; const im = im1(n); if (!im) continue;
      const by = calm ? 0 : 0.012 * Math.sin(t * 17 + i) * s, y = gy + l.y * s; x.save(); if (d < 0) { x.translate(q + w * s, y); x.scale(-1, 1); } else x.translate(q, y);
      x.fillStyle = "rgba(20,8,30,.45)"; x.beginPath(); x.ellipse(w / 2 * s, 1.42 * s, (w / 2 - 0.3) * s, 0.17 * s, 0, 0, 7); x.fill(); x.drawImage(im, 0, (bus ? -3 : -1.92) * s + by, w * s, (bus ? 4.5 : 3.4) * s);
      shine(x, (w - 0.38) * s, 0.36 * s, 0.7 * s, CRM, 0.8); shine(x, 0.3 * s, 0.42 * s, 0.55 * s, "255,70,50", 0.6); x.globalCompositeOperation = "screen"; x.translate((w + 2.1) * s, 1.42 * s); x.scale(1, 0.17); shine(x, 0, 0, 3.1 * s, "255,206,140", 0.75); shine(x, -1.1 * s, 0, 1.7 * s, CRM, 0.5); x.restore();
    }
  }

  function lampPost(x, px, Y, s, k) { if (window.OURS && has("lamp_D") && has("lamp_L")) { if (k > 0) { shine(x, px, Y(7.1), 5.4 * s, AMB, 0.75 * k); } const p = im => x.drawImage(im, px - 0.9 * s, Y(8.5), 1.8 * s, 8.6 * s); p(PIC.lamp_D); if (k > 0) { x.globalAlpha = k; p(PIC.lamp_L); x.globalAlpha = 1; shine(x, px, Y(7.05), 1.6 * s, CRM, 0.5 * k); } return; } const y = v => Y(v), m = s; B4(x, px - 0.09 * m, y(6.6), 0.18 * m, 6.6 * m, IR); B(x, px - 0.3 * m, y(0.35), 0.6 * m, 0.4 * m, 0.08 * m, IR); if (k > 0) { shine(x, px, y(7.1), 5.4 * m, AMB, 0.75 * k); shine(x, px, y(0), 4 * m, AMB, 0.3 * k); } B(x, px - 0.38 * m, y(7.6), 0.76 * m, m, 0.16 * m, "#8f7f94"); if (k > 0) { x.globalAlpha = k; B(x, px - 0.38 * m, y(7.6), 0.76 * m, m, 0.16 * m, "#ffeec6"); x.globalAlpha = 1; } P(x, [[px - 0.55 * m, y(7.55)], [px - 0.25 * m, y(7.95)], [px + 0.25 * m, y(7.95)], [px + 0.55 * m, y(7.55)]], IR); }
  function awning(x, b, s, X, Y, t) { const x0 = X(b.x0), w = (b.x1 - b.x0) * s; if (x0 > W0(x) || x0 + w < 0) return; const hit = clamp(1 - (t - (b.padHit ?? -9)) * 2.6), sag = hit * Math.cos((1 - hit) * 9) * 0.5 * s; x.save(); x.translate(x0, Y(b.h) + sag); x.scale(s, s); if (window.OURS && has("awning")) { x.fillStyle = lg(x, 0, 1.1, 0, 2.5, [[0, "rgba(40,10,34,.55)"], [1, "rgba(40,10,34,0)"]]); x.fillRect(0.1, 1.1, 6.2, 1.4); x.drawImage(PIC.awning, -0.3, -0.2, 7, 1.9 - sag / s * 0.6); } else awn(x, 0, 0, b.x1 - b.x0, 0.94, 1.15 - sag / s * 0.6, "#c9503f", "#fbe6c2", 9); x.restore(); if (!(window.OURS && has("awning"))) B4(x, x0 + w * 0.03, Y(b.h) + sag - 0.06 * s, w * 0.94, 0.12 * s, IR); }
  const W0 = x => x.canvas.width;
  function pond(x, h, s, X, Y, t, T, calm) { if (window.OURS && has("tub")) { x.drawImage(PIC.tub, X(h.x0 + 12), Y(h.h + 2.36), 8.8 * s, 2.3 * s); return; } const a = X(h.x0 + 12.4), y = Y(h.h + 0.28), w = 8 * s; B(x, a, y - 0.75 * s, w, 0.75 * s, 0.1 * s, "#5f6f86"); B4(x, a - 0.1 * s, y - 0.86 * s, w + 0.2 * s, 0.16 * s, "#94a4b4"); }
  function loose(x, o, R, s, X, Y, t, calm) {
    if (o.got != null) { if (!o.at) { const m = x.getTransform(), z = { mitten: 1.9, kite: 1.9, boat: 1.7 }[o.k]; o.at = [m.a * X(o.fx) + m.e, m.d * Y(o.fy) + m.f, z * s * m.a, o.k === "kite" ? 0.35 : 0]; } return; } const fly = o.from ? smooth((t - o.blown) / 1.6) : 1, px = X(fly < 1 ? mix(o.from[0], Math.min(o.x, R.px + 60), fly) : o.x), py = Y(fly < 1 ? mix(o.from[1], o.y, fly) + 12 * Math.sin(fly * Math.PI) : o.y); if (px < -4 * s || px > W0(x)) return; const sw = calm ? 0 : Math.sin(t * 1.7 + o.x), near = 0.8 + (calm ? 0 : 0.2 * Math.sin(t * 3));
    shine(x, px, py, 5.6 * s, CRM, 0.7 * near); if (!calm) { const u = (t * 0.8 + o.x) % 1; x.strokeStyle = `rgba(255,240,206,${0.75 * (1 - u)})`; x.lineWidth = 0.09 * s; x.beginPath(); x.arc(px, py, (1.4 + 2 * u) * s, 0, 7); x.stroke(); }
    if (o.k === "mitten") return thing(x, o.k, px, py - 0.5 * s, 1.9 * s, t, sw * 0.12);   // pegged to the washing line
    if (o.k === "kite") thing(x, o.k, px, py, 1.9 * s, t, 0.35 + sw * 0.08); else thing(x, o.k, px + sw * 0.4 * s, py - 0.18 * s + Math.sin(t * 2.3) * 0.05 * s, 1.7 * s, t, sw * 0.05);
  }
  // Two short flares, a quarter second apart.
  const flare = (t, at) => { const a = t - at; return a < 0 || a > 0.8 ? 0 : Math.max(0, 1 - Math.abs(a - 0.08) / 0.12, 1 - Math.abs(a - 0.36) / 0.16); };
  function teacher(x, p, s, X, Y, t, dir, calm) { const R = run, px = X(p.x), py = Y(p.y); if (px < -4 * s || px > W0(x)) return; const im = teacherImg(), k = TK * (window.OURS && has("heron_body") ? 1.27 : 1) * s, f = flare(t, p.tap), nod = p.nod ? Math.sin(clamp((t - p.nod) / 0.5) * Math.PI) * 0.05 : 0; x.save(); x.translate(px, py); x.scale(dir * k, k * (1 - nod)); if (window.OURS && has("heron_body") && has("heron_head") && has("heron_blink")) {   // made in Blender, in layers: he breathes, looks along with her, blinks and nods
      const br = calm ? 0 : Math.sin(t * 1.7 + p.x), e = clamp((R.px - p.x) * dir / 14, -1, 1), up = clamp((R.py - p.y - 3) / 14, -0.6, 1), look = calm ? 0 : -0.10 * up * smooth(clamp(e * 2 + 0.5)), turn = look + (p.nod ? Math.sin(clamp((t - p.nod) / 0.5) * Math.PI) * 0.22 : 0), bl = !calm && (t * 0.31 + p.x * 0.17) % 1 < 0.045;
      x.scale(1, (1 + 0.0035 * br) / (1 - nod)); x.drawImage(PIC.heron_body, -40, -178, 100, 190); x.translate(0, -109 + 0.15 * br); x.rotate(turn); x.translate(0, 109); x.drawImage(bl ? PIC.heron_blink : PIC.heron_head, -40, -178, 100, 190);
    } else x.drawImage(im.c, -40, -178, im.w, im.h); x.restore(); if (window.OURS) { shine(x, px - dir * 21 * k, py - 41 * k, 1.5 * s, AMB, 0.34); shine(x, px + dir * 43.4 * k, py - 128 * k, 0.9 * s, AMB, 0.4); } if (f > 0) { const lx = px - dir * 21 * k, ly = py - 41 * k; shine(x, lx, ly, (3 + 2.5 * f) * s, AMB, 0.9 * f); shine(x, lx, ly, 1.5 * s, "255,250,226", f); } }

  // ---------- The boy, with his cage ----------
  // One drawing in her own units for every place he is in: hips at 7, sole at 17 when he stands. q: the points of his arms and legs.
  const ON = { near: [[-1, 5], [4, 8.6], [9.6, 7.4], [12, 8.4]], far: [[-1, 5], [4, 8.6], [9.6, 7.4], [12, 8.4]], hold: [[0, -7], [5, -6.4], [9.4, -8]], cage: [[-3.4, -7.4], [-10.6, -10.8], [-18.4, -14]] };
  const UP = { near: [[1, 5], [1.2, 10], [1, 15], [4, 15.4]], far: [[-2.4, 5], [-2.6, 10], [-3, 15], [0, 15.4]], hold: [[0.4, -7], [3.6, -2.6], [6.6, 0.4]], cage: [[-2.4, -7.4], [-7.4, -4.6], [-12.4, -6.4]] };
  const HUG = { near: [[1, 5], [1.6, 10], [0.4, 14.6], [3.4, 15.4]], far: [[-2.4, 5], [-2.6, 10], [-3.4, 14.8], [-0.4, 15.4]], hold: [[0.4, -7], [5.4, -9.4], [10.4, -10.4]], cage: [[1, -7.4], [6, -11.6], [11, -13.4]] };
  const run2 = a => { const L = (h, b) => { const kx = h + Math.sin(b) * 5, ky = 5 + Math.cos(b) * 5, c = b - 0.35 - 0.75 * Math.max(0, -Math.sin(b + 0.5)), ax = kx + Math.sin(c) * 5.4, ay = ky + Math.cos(c) * 5.4; return [[h, 5], [kx, ky], [ax, ay], [ax + 2.9 * Math.cos(c), ay - 2.9 * Math.sin(c) * 0.9 + 0.3]]; }; return { near: L(1, 0.95 * Math.sin(a)), far: L(-1.6, -0.95 * Math.sin(a)), hold: [[0.4, -7], [4 - 3 * Math.sin(a), -2.8], [8 - 5 * Math.sin(a), -4.4 - Math.sin(a)]], cage: UP.cage }; };
  const between = (a, b, k) => { const o = {}; for (const n in a) o[n] = a[n].map((p, i) => [mix(p[0], b[n][i][0], k), mix(p[1], b[n][i][1], k)]); return o; };
  function kid(X, q, o = {}) {
    if (window.OURS && typeof MILO !== "undefined") { const m = X.getTransform(); if (MILO.draw(X, q, o, Math.atan2(m.b, m.a), NELL.light(m))) return; }
    X.lineCap = X.lineJoin = "round"; const leg = (l, c, b) => { S(X, l.slice(0, 3), 4, c); S(X, l.slice(2), 3.4, b); }, arm = (a, c, w) => { S(X, a, w, c); O(X, a[2][0], a[2][1], 1.9, "#e7ae84"); };
    if (o.far) { leg(q.far, "#29406a", "#6f2a36"); if (o.behind) arm(q.cage, "#d08f34", 3.3); } leg(q.near, "#34507a", "#8e3440");
    X.fillStyle = lg(X, 5, -8, -7, 6, [[0, "#ffd873"], [0.6, "#eba53c"], [1, "#a8603c"]]); X.beginPath(); X.moveTo(-1.4, -10); X.bezierCurveTo(-7, -8, -7.6, 1, -5.4, 7); X.quadraticCurveTo(-1, 9, 3.4, 7); X.bezierCurveTo(4.4, 0, 4, -7, 2, -10); X.closePath(); X.fill();
    if (!o.hide) arm(q.hold, "#f2b247", 3.4);
    O(X, 0.6, -14.4, 5, "#e7ae84", 5.3); X.fillStyle = "#eba53c"; X.beginPath(); X.moveTo(4.6, -18.6); X.bezierCurveTo(0, -23, -7.6, -19.6, -6, -10.6); X.lineTo(-0.6, -9); X.bezierCurveTo(-3, -13, -1, -17, 4.6, -18.6); X.fill(); S(X, [[3.6, -18], [1.4, -16.8]], 1.3, "#4a2a30");
    if (o.shut) S(X, [[2.6, -14.9], [3.6, -14.3], [4.6, -14.9]], 0.6, "#2a1a28"); else O(X, 3.6, -14.8, 0.62, "#2a1a28"); S(X, o.happy ? [[2.4, -12.2], [3.8, -11], [5.3, -12.4]] : [[2.8, -11.9], [4, -11.3], [5, -12]], 0.6, "#8e3440"); O(X, 1.8, -12.7, 1.1, "rgba(236,110,86,.35)");
    if (o.hide) { S(X, [[0, -7], [5.6, -9.6], [3.8, -14.4]], 3.4, "#f2b247"); O(X, 3.8, -14.9, 1.9, "#e7ae84"); }
    if (!o.behind) arm(q.cage, "#ffce62", 3.3);
  }
  // On her back he moves with her, but the arm with the cage always points back and a little up in the picture, however she leans:
  // so the cage hangs behind him and never across his own arm. px, py: her hips.
  function boy(x, R, px, py, fs, rot, t, calm) {
    const T = R.town, u = T.bump ? t - T.bump : 9, hide = smooth(u / 0.12) * (1 - smooth((u - 1.3) / 0.4)), sw = clamp((R.vx || 0) * 0.011, -0.2, 0.42) + (calm ? 0 : 0.05 * Math.sin(t * 3)), kick = calm ? 0 : Math.sin(t * 5) * (R.teth ? 0.6 : 1.3);
    const g = window.OURS && typeof NELL !== "undefined" && MILO.ready() && NELL.grip();
    if (g) {   // he sits against her back and holds on: arm over her shoulder, hands together on her chest, knee at her hip, shin hanging down
      const c = Math.cos(g.turn), n = Math.sin(g.turn), to = p => { const a = p[0] - g.at[0], b = p[1] - g.at[1]; return [a * c + b * n, b * c - a * n]; }, top = to(g.top), hold = to(g.hold), knee = to(g.knee), hang = clamp(-(rot + g.turn) * 0.35 - sw * 0.5, -0.5, 0.35) - 0.04 * kick, an = [knee[0] + 6.2 * Math.sin(hang), knee[1] + 6.2 * Math.cos(hang)], q = { near: [[-1.8, 5], knee, an, [an[0] + 3 * Math.cos(0.42 - hang), an[1] + 3 * Math.sin(0.42 - hang)]], hold: [[0.6, -7.2], top, hold], scarf: to(g.scarf), cage: [[0, 0], [0, 0], [-6, 2.6]] };
      x.save(); x.translate(px, py); x.rotate(rot); x.scale(fs, fs); x.translate(g.at[0], g.at[1] + g.dy); x.rotate(g.turn); x.save(); x.translate(q.cage[2][0], q.cage[2][1]); x.rotate(-rot - g.turn + sw); cage(x, T, t, calm); x.restore(); kid(x, q, { ride: true, hide: hide >= 0.5, happy: R.happy > 0 }); x.restore(); return;
    }
    x.save(); x.translate(px, py); x.rotate(rot); x.scale(fs, fs); x.translate(-9.4, -3.4); x.rotate(0.05);
    const r = clamp(rot + 0.05, -0.7, 1.7), c = Math.cos(r), n = Math.sin(r), a0 = ON.cage[0], q = { near: ON.near.map((p, i) => [p[0], p[1] + (i > 1 ? kick : 0)]), hold: ON.hold, cage: ON.cage.map(p => { const a = p[0] - a0[0], b = p[1] - a0[1]; return [a0[0] + a * c + b * n, a0[1] - a * n + b * c]; }) }, h = q.cage[2];
    kid(x, q, { hide: hide >= 0.5, happy: R.happy > 0 }); x.translate(h[0], h[1]); x.rotate(-rot - 0.05 + sw); cage(x, T, t, calm); x.restore();
  }
  // His mother, 100 units tall, looking right. e: 0 stands, 1 kneels. hold: 0 arms open, 1 arms round him; they come down before he is there. walk: her step.
  function mother(x, e, walk, part, hold) {
    const C1 = "#7a4a78", C2 = "#5a3460", s0 = "#e7ae84", drop = 21 * e, tl = 0.3 * e, c = Math.cos(tl), n = Math.sin(tl), J = (a, b) => [a * c - (b + 46) * n, a * n + (b + 46) * c - 46 + drop], L = (a, b, k = e) => a.map((p, i) => [mix(p[0], b[i][0], k), mix(p[1], b[i][1], k)]);
    const arm = (p, col) => { S(x, p, 8, col); O(x, p[2][0], p[2][1], 3.6, s0); }, w = Math.sin(walk || 0) * (walk ? 1 : 0); x.lineCap = x.lineJoin = "round";
    if (part === "front") { arm([J(5, -74), ...L([[18, -69], [31, -74]], [[24, -43], [36, -36]], hold)], C1); return; }
    arm([J(-1, -76), ...L([[12, -84], [26, -94]], [[24, -56], [37, -51]], hold)], C2);
    for (const [l, k] of [[[[-3, -46], [-4 - 6 * w, -24], [-5 - 11 * w, -3]], [[-2, -22], [-2, -5], [-22, -4]]], [[[4, -46], [5 + 6 * w, -24], [5 + 11 * w, -3]], [[3, -22], [4, -5], [-15, -3.4]]]]) { const p = L(l, k); S(x, p, 8.4, "#2a2140"); B(x, p[2][0] - 4, p[2][1] - 2, 13, 5.4, 2.4, "#1c1426"); }
    const hem = mix(-22, -2, e), hb = mix(-14, -19, e), hf = mix(14, 13, e), P2 = (a, b, d) => x.bezierCurveTo(...J(...a), ...J(...b), ...J(...d));
    x.fillStyle = lg(x, -14, 0, 14, 0, [[0, C2], [0.6, C1], [1, C1]]); x.beginPath(); x.moveTo(...J(-5, -80)); P2([-14, -78], [-13, -62], [-10, -54]); x.lineTo(hb, hem); x.quadraticCurveTo(0, hem + 4, hf, hem); x.lineTo(...J(10, -54)); P2([13, -62], [14, -78], [5, -80]); x.closePath(); x.fill();
    x.strokeStyle = "rgba(255,196,130,.75)"; x.lineWidth = 1.3; x.beginPath(); x.moveTo(...J(6, -79)); P2([13, -76], [12.6, -62], [10, -54]); x.lineTo(hf - 0.6, hem); x.stroke();
    x.save(); x.translate(0, drop - 46); x.rotate(tl); x.translate(0, 46); const hy = -92; B4(x, -3, -86, 6.4, 8, "#96594f"); x.translate(1, hy); x.rotate(0.16 * e); x.translate(-1, -hy); O(x, 1, hy, 8.4, s0, 9.2); O(x, 9, hy + 1.4, 1.7, s0);
    x.fillStyle = "#2a1d2c"; x.beginPath(); x.moveTo(6.6, hy - 6.6); x.bezierCurveTo(4, hy - 14, -10, hy - 13, -9.4, hy - 1); x.bezierCurveTo(-9.4, hy + 5, -7, hy + 7, -4.4, hy + 6); x.bezierCurveTo(-3.6, hy, 0, hy - 4, 6.6, hy - 6.6); x.fill(); O(x, -10, hy - 8, 5.2, "#2a1d2c");
    if (e > 0.6) S(x, [[4, hy - 0.9], [5.6, hy + 0.1], [7, hy - 0.9]], 0.9, "#2a1a28"); else O(x, 5.6, hy - 0.6, 1.05, "#2a1a28"); S(x, [[4.6, hy + 4], [6.4, hy + 5], [8, hy + 3.8]], 0.9, "#7a3b3b"); O(x, 3.6, hy + 2.6, 1.9, "rgba(236,110,86,.3)"); x.restore();
  }
  // Home, in front of her: his mother comes out, the boy slides down from her back, runs over, and his mother kneels and holds him.
  const MUM = 0.037, SLIDE = 0.5, RUN = 0.72, HELD = SLIDE + RUN;
  function arrive(x, o) {
    const { R, X, Y, s, t, calm, hip, fs } = o, T = R.town, E = T.end, since = t - R.homeAt, D = R.stageLen + HOME.X + DOOR, y = Y(HOME.H), come = smooth((since - 1.42) / 0.75); if (since < 1.4) return;   // only once the door stands open
    const off = E ? since - E.off : -1, mx = D + 1.9 - 2 * come, e = smooth((off - SLIDE - RUN * 0.55) / 0.5), step = come > 0 && come < 1 && !calm ? t * 9 : 0, M = part => { x.save(); x.translate(X(mx), y); x.scale(-s * MUM, s * MUM); x.globalAlpha = smooth((since - 1.4) / 0.1); const hold = smooth((off - SLIDE - RUN * 0.2) / 0.3); let done = false; if (window.OURS) { x.save(); x.scale(2, 2); x.translate(0, -23); done = CLARA.draw(x, e, step, part === "front", hold, calm ? 0 : t, NELL.light(x.getTransform())); x.restore(); } if (!done) mother(x, e, step, part, hold); x.restore(); };
    M("back"); if (off < 0) { M("front"); return; }
    const k = clamp(off / SLIDE), d = k * k, u = clamp((off - SLIDE) / RUN), g = smooth((off - HELD + 0.12) / 0.3), x0 = hip[0] - 9.4 * fs, y0 = hip[1] - 3.4 * fs, x1 = hip[0] - 13 * fs, x2 = X(mx) - 1.02 * s, yg = y - 17 * fs;
    const ru = u * u * (3 - 2 * u), a = off * 17, blend = Math.min(smooth(u / 0.15), 1 - smooth((u - 0.86) / 0.14)), hop = calm ? 0 : Math.abs(Math.cos(a)) * 1.3 * blend, px = u > 0 ? mix(x1, x2, ru) : mix(x0, x1, smooth(k)), py = u > 0 ? yg - hop * fs : mix(y0, yg, d);
    const q = u > 0 ? between(between(UP, HUG, g), run2(calm ? 0.8 : a), blend * (1 - g)) : between(ON, UP, smooth((k - 0.2) / 0.8));
    // He sets the cage down on the roof just before he gets to her.
    const w = smooth((off - HELD + 0.32) / 0.22), c = q.cage[2]; x.save(); x.translate(mix(px + (w ? UP.cage[2][0] : c[0]) * fs, x2 - 15.5 * fs, w), mix(py + (w ? UP.cage[2][1] : c[1]) * fs, y - 13.8 * fs, w)); x.scale(fs, fs); x.rotate(calm ? 0 : Math.sin(t * 6) * 0.1 * (1 - w) * clamp(off * 4)); cage(x, T, t, calm, w); x.restore();
    x.save(); x.translate(px, py); x.scale(fs, fs); x.rotate(0.05 + 0.1 * blend * (1 - g) + 0.07 * g); kid(x, q, { far: true, behind: u > 0.3, happy: 1, shut: g > 0.7 }); x.restore(); M("front");
  }
  // The cage hangs straight down from his hand. What she finds for him goes in it; the kite flies behind on its string.
  function cage(x, T, t, calm, up = 0) {
    const [m, k, b] = T.things, here = x.getTransform();
    // A thing just caught flies from where it hung to its place with him, and grows small on the way.
    const put = (o, X, Y, z, tilt) => { const u = o.at ? clamp((t - o.got) / 0.45) : 1; if (u >= 1) return thing(x, o.k, X, Y, z, t, tilt); const e = smooth(u), a = here.a * X + here.c * Y + here.e, c = here.b * X + here.d * Y + here.f, r = Math.atan2(here.b, here.a) + tilt; x.save(); x.setTransform(1, 0, 0, 1, mix(o.at[0], a, e), mix(o.at[1], c, e) - Math.sin(u * Math.PI) * 12); thing(x, o.k, 0, 0, mix(o.at[2], z * Math.hypot(here.a, here.b), e), t, mix(o.at[3], r, e)); x.restore(); };
    const cg = window.OURS && has("cage_back") && has("cage_front"); if (cg) x.drawImage(PIC.cage_back, -7, -2.6, 14, 18);
    const fly = m.got != null && m.at && t - m.got < 0.45; if (m.got != null && !(cg && fly)) put(m, -1.6, 8.6, 4.2, 0.3); if (b.got != null) put(b, 1, 12, 3, 0);
    if (cg) { x.drawImage(PIC.cage_front, -7, -2.6, 14, 18); if (fly) put(m, -1.6, 8.6, 4.2, 0.3); } else { x.strokeStyle = "#ffe0a4"; x.lineWidth = 0.75; x.beginPath(); x.arc(0, 6, 4.6, Math.PI, 0); x.lineTo(4.6, 13); x.lineTo(-4.6, 13); x.closePath(); x.stroke(); for (const a of [-2.3, 0, 2.3]) S(x, [[a, 1.8 + Math.abs(a) * 0.3], [a, 13]], 0.55, "#ffe0a4"); S(x, [[-5.4, 13.2], [5.4, 13.2]], 1.3, "#c9893e"); S(x, [[0, 1.4], [0, -0.8]], 0.8, "#c9893e"); }
    if (k.got != null) { const w = calm ? 0 : Math.sin(t * 2.6) * 3, A = [[0, -0.8], [-12, -3 + w * 0.4], [-25, -13 + w]], U = [[0, -0.8], [-1, -16], [-5 + w * 0.6, -40]], q = A.map((p, i) => [mix(p[0], U[i][0], up), mix(p[1], U[i][1], up)]), f = k.at ? clamp((t - k.got - 0.3) / 0.15) : 1; if (f > 0) { const l = x.globalAlpha; x.globalAlpha = l * f; S(x, q, 0.4, "#fff0d2"); x.globalAlpha = l; } put(k, q[2][0] - 2, q[2][1] - 4, 8, mix(-0.9, -0.35, up) + w * 0.03); }
  }

  // ---------- Home ----------
  // Their house, a stair door on its roof, and the end of the way. front: only what stands before her.
  // The pictures made in Blender are the game's look. They load the first time they are asked for, and until then (or without them) the drawings show.
  // To compare: look=2d in the address is the old drawn look, look=all adds what is not finished yet (Mr. Heron, who stays a drawing until then).
  if (window.OURS === undefined) { const k = (/[?&]look=(\w+)/.exec(location.search) || [])[1]; window.OURS = k === "2d" ? 0 : k === "all" ? 1 : 3; }
  const PIC = {}, NAMES = ["lantern_D", "lantern_L", "shirt", "trousers", "sheet", "sock", "cage_back", "cage_front", "mitten", "kite", "boat", "heron_body", "heron_head", "heron_blink", "room_lit", "room_dark", "man", "woman", "van", "street_a", "street_b", "crossing", "car_taxi", "car_green", "car_lorry", "car_bus", "lamp_L", "lamp_D", "car_blue", "lowwall", "awning", "hut_open", "hut_door", "far0", "far1", "far2", "home_lamp_L", "home_lamp_D", "lady", "postman", "granny", "youth", "girl", "car_red", "car_cream", "tub", "oak_D", "oak_L", "rlamp_D", "rlamp_L"], WHO = ["man", "woman", "postman", "lady", "granny", "youth", "girl"];
  const has = n => { if (!window.OURS) return false; if (!PIC[NAMES[0]]) for (const k of NAMES) { PIC[k] = new Image(); PIC[k].src = `echo/art/downtown/${k}.webp`; } return PIC[n] && PIC[n].complete && PIC[n].naturalWidth > 0; };
  const homeOf = R => R.town.home || (R.town.home = { x0: R.stageLen + HOME.X, w: HOME.W, h: HOME.H - 0.28, c: 0, roof: "", shop: "Hardware", esc: 0, seed: 7001, home: true, lit: -1 });
  function homeHouse(x, o) {
    const { R, s, X, Y, t, calm, since, fs } = o, T = R.town, x0 = R.stageLen + HOME.X, lit = smooth((since - 0.32) / 0.45), h = homeOf(R);
    if (X(x0) > W0(x)) return; const put = im => x.drawImage(im.c, X(x0) - PX * s, Y(h.h + TOP), im.w / DU * s, im.h / DU * s); const own = !!housePic(h, false); put(houseImg(h, false)); if (lit > 0) { x.globalAlpha = lit; put(houseImg(h, true)); x.globalAlpha = 1; }
    // His room: a bed, a shelf, a lamp over it.
    { const a = X(x0 + 6.9), b = Y(13.8), w = 4.2 * s, q = 5 * s; R.winBox = { y0: b, y1: b + q }; if (lit) shine(x, a + w / 2, b + q / 2, 10 * s, AMB, 0.6 * lit); x.save(); x.translate(a, b); x.scale(s, s); if (!own) B4(x, -0.3, -0.3, 4.8, 5.6, FR); B4(x, 0, 0, 4.2, 5, GLASS); if (!window.OURS) { if (lit) { x.globalAlpha = lit; x.fillStyle = lg(x, 0, 0, 0, 5, [[0, "#ffe0a4"], [1, "#f29a57"]]); x.fillRect(0, 0, 4.2, 5); }
        B4(x, 0.35, 1.5, 1.5, 0.1, "#7a4146"); for (let i = 0; i < 5; i++) B4(x, 0.42 + i * 0.2, 1.5 - 0.5 - (i % 2) * 0.12, 0.15, 0.5 + (i % 2) * 0.12, ["#7a3b45", "#3f6a72", "#b5603f", "#53406b", "#7f8a4e"][i]); S(x, [[3.3, 0], [3.3, 1.1]], 0.05, "#5a2f3a"); shine(x, 3.3, 1.5, 1.5, CRM, 0.7 * lit); O(x, 3.3, 1.52, 0.16, "#fff6dc"); P(x, [[2.8, 1.5], [3.1, 1.02], [3.5, 1.02], [3.8, 1.5]], "#c0504a"); B(x, 0.5, 3.5, 3.4, 0.9, 0.12, "#5f7a92"); B(x, 0.55, 3.15, 1, 0.5, 0.18, "#fff0d6"); B4(x, 0.4, 4.3, 0.16, 0.7, "#7a4146"); B4(x, 3.8, 3.1, 0.16, 1.9, "#7a4146"); }
      if (has("room_dark")) x.drawImage(PIC.room_dark, 0, 0, 4.2, 5); if (lit && has("room_lit")) { x.globalAlpha = lit; x.drawImage(PIC.room_lit, 0, 0, 4.2, 5); }
      x.globalAlpha = 1; B4(x, 2.05, 0, 0.1, 5, FR); B4(x, 0, 2.1, 4.2, 0.09, FR); if (window.OURS) for (const [a, b, c, d, w0, h0, v] of [[0, 0, 0, 0.8, 4.2, 0.8, 0.5], [0, 0, 0.5, 0, 0.5, 5, 0.42], [4.2, 0, 3.8, 0, -0.4, 5, 0.3], [0, 5, 0, 4.7, 4.2, -0.3, 0.22]]) { x.fillStyle = lg(x, a, b, a === c ? a : c, b === d ? b : d, [[0, `rgba(70,26,40,${v})`], [1, "rgba(70,26,40,0)"]]); x.fillRect(a, b, w0, h0); } if (!own) B4(x, -0.5, 5.2, 5.2, 0.24, FR); x.restore(); }
    // The stair door on the roof, and his mother behind it.
    const open = smooth((since - 1.0) / 0.4), E = T.end, D = x0 + DOOR, y = Y(HOME.H); x.save(); x.translate(X(D), y); x.scale(s * 1.5, s * 1.5);
    if (has("hut_open") && has("hut_door")) { if (open > 0) shine(x, 1.35, -1.3, 4.5, AMB, 0.6 * open); x.drawImage(PIC.hut_open, -0.4, -3.7, 4.2, 3.7); x.save(); x.translate(2.2, 0); x.scale(-(1 - 0.86 * open), 1); x.drawImage(PIC.hut_door, 0, -2.75, 1.7, 2.75); x.restore(); }
    else { B4(x, -0.2, -3.4, 3.4, 3.4, "#7a3a48"); B4(x, -0.4, -3.65, 3.8, 0.3, IR); B4(x, 0.5, -2.75, 1.7, 2.75, IR); if (open > 0) { x.fillStyle = lg(x, 0, -2.7, 0, 0, [[0, "#ffe0a4"], [1, "#f29a57"]]); x.fillRect(0.62, -2.65, 1.46 * open, 2.65); shine(x, 1.3, -1.3, 4.5, AMB, 0.6 * open); }
      if (open < 1) B4(x, 0.62 + 1.46 * open, -2.65, 1.46 * (1 - open), 2.65, "#4a2440"); } x.restore();
    if (E || since >= 0) teacher(x, Object.assign(E ? E.him : { tap: -9 }, { x: x0 + 3.2, y: HOME.H }), s, X, Y, t, 1, calm); else teacher(x, { tap: -9, x: x0 + 3.2, y: HOME.H }, s, X, Y, t, -1, calm);
  }
  // After her: her own two flares, and a ring on her lantern while he waits for an answer.
  function answer(x, R, lamp, s, t, calm) {
    const T = R.town, E = T.end; if (!E) return; const f = clamp(1 - (t - (E.me.one ?? -9)) / 0.24); if (f > 0) { shine(x, lamp[0], lamp[1], (3 + 3 * f) * s, AMB, f); shine(x, lamp[0], lamp[1], 1.8 * s, "255,250,226", f); }
    const a = t - R.homeAt - E.ask + 0.2; if (E.back != null || a < 0) return; const k = smooth(a / 0.4), beat = calm ? 0 : (t * 1.0) % 1.4; x.save(); x.globalAlpha = k; for (const d of [0, 0.26]) { const u = clamp((beat - d) / 0.55); if (u > 0 && u < 1) { x.strokeStyle = `rgba(255,244,214,${0.9 * (1 - u)})`; x.lineWidth = 2; x.beginPath(); x.arc(lamp[0], lamp[1], (0.5 + 1.5 * u) * s, 0, 7); x.stroke(); } }
    // The words hang from the lantern itself, with two lights to fill, one for each tap.
    const fz = 19, w = 118, h = 62, bx = clamp(lamp[0] - w / 2, 12, W0(x) / (x.getTransform().a || 1) - w - 12), by = lamp[1] + 2.05 * s; x.fillStyle = "rgba(34,14,44,.9)"; B(x, bx, by, w, h, 13, "rgba(34,14,44,.9)"); P(x, [[lamp[0] - 8, by + 0.5], [lamp[0], lamp[1] + 1.05 * s], [lamp[0] + 8, by + 0.5]], "rgba(34,14,44,.9)"); x.font = LOOK.font(fz, 500); x.textAlign = "center"; x.fillStyle = "#fff3de"; x.fillText("Tap twice", bx + w / 2, by + 26);
    for (const i of [0, 1]) { const q = bx + w / 2 + (i ? 13 : -13), y = by + 44, on = i < T.taps, b2 = calm ? 0 : clamp(1 - Math.abs(beat - 0.1 - i * 0.26) / 0.14); if (on || b2) shine(x, q, y, 15, AMB, on ? 0.9 : 0.8 * b2); O(x, q, y, 6, on ? "#fff3d2" : `rgba(255,214,140,${0.35 + 0.6 * b2})`); } x.restore();
  }
  // What he dropped, small in the corner: dim until she finds it.
  function pockets(x, R, X0, Y0, calm) {
    const T = R.town, t = R.t, z = [15, 12, 15], me = T.me || [-999, 0], far = Math.hypot(Math.max(X0 - me[0], 0, me[0] - X0 - 116), Math.max(Y0 - 24 - me[1], 0, me[1] - Y0 - 34)), clear = 0.1 + 0.9 * smooth((far - 44) / 60); for (const [i, o] of T.things.entries()) { const a = o.got == null ? 0 : clamp((t - o.got) / 0.4), pop = calm ? 0 : Math.sin(a * Math.PI) * 0.35; x.save(); x.globalAlpha = (0.38 + 0.62 * a) * clear; if (a > 0) shine(x, X0 + 14 + i * 44, Y0, 24, AMB, 0.5 * a * clear); thing(x, o.k, X0 + 14 + i * 44, Y0 - (i ? 0 : 4) + (i > 1 ? 3 : 0), z[i] * (1 + pop), 0, i === 1 ? 0.35 : 0); x.restore(); }
  }
  const carrying = R => !R.town.end || R.t - R.homeAt < R.town.end.off;
  return { HEAVY, LEN, ROUGH, gen, tick, tap, draw, boy, homeHouse, arrive, answer, carrying, thing, house, pockets, pic: n => has(n) ? PIC[n] : null };
})();
