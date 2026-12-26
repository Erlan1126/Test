// Lessons ("Tap to jump", "Air dash!"...) are shown once per player, not on every attempt:
// repeating them on each retry is noise that makes the game feel like it's talking at you.
function tipOnce(k) { if (!save.tipsSeen || typeof save.tipsSeen !== "object") save.tipsSeen = {}; const t = save.tipsSeen; if (t[k]) return false; t[k] = 1; persist(); return true; }
// Rooftop Lantern: the city has blacked out. You are a being of light, swinging across the skyline on a
// tether of light: hold anywhere to latch onto the nearest glowing anchor ahead (masts, lanterns,
// hover-lamps, balloons, neon hoops), let go to fling yourself. Every building you pass lights back
// up behind you, while a wave of darkness follows from behind. Land on rooftops and run; keep off
// the street, building walls, live wires and drones. Let go at the right moment for a Perfect.
// It plugs into the run's shell in run.js (the `run` object, hearts, missions, continue, pause,
// the end card); swing2d.js draws it.
"use strict";

const RUNNER_POWERS = {
  magnet: { name: "Magnet", dur: 9, rgb: "255,90,110" },
  shield: { name: "Shield", dur: 14, rgb: "90,210,255" },
  comet: { name: "Comet", dur: 4, rgb: "255,200,80" },
};
const runnerM = () => run.dist / RUN.M;
// Forms of light (each with a perk), glow colours, scarves and tethers, bought with lights.
const RUNNER_CHARS = [
  { name: "Aurora", cost: 0, perk: "All-rounder", look: { core: 0xe9fbff, glow: 0x5fe0ff } },
  { name: "Ember", cost: 600, perk: "Your tether reaches 25% further", look: { core: 0xfff0dc, glow: 0xff8a3d } },
  { name: "Tide", cost: 1200, perk: "Starts every run with an extra heart", look: { core: 0xe6fff6, glow: 0x3dffc1 } },
  { name: "Volt", cost: 2000, perk: "Perfect releases fling you harder", look: { core: 0xfffbe0, glow: 0xffd23d } },
  { name: "Nova", cost: 3500, perk: "Every 10th light in a combo is worth +5", look: { core: 0xffeefb, glow: 0xff5cd1 } },
];
const RUNNER_TOPS = [{ name: "Natural", c: null, cost: 0 }, { name: "Sunrise", c: 0xff9a5c, cost: 150 }, { name: "Mint", c: 0x5fffc0, cost: 150 }, { name: "Lilac", c: 0xb39dff, cost: 200 }, { name: "Gold", c: 0xffc23d, cost: 250 }, { name: "Rose", c: 0xff7ab0, cost: 250 }, { name: "Ice", c: 0x9fe8ff, cost: 300 }, { name: "Pure white", c: 0xffffff, cost: 500 }, { name: "Lamplight", c: 0xffd9a0, cost: 0, reward: 0 }, { name: "Neon", c: 0xff4dd2, cost: 0, reward: 3 }];
const RUNNER_SHOES = [{ name: "Ribbon", c: null, cost: 0, len: 26, w: 0.5 }, { name: "Long silk", c: null, cost: 150, len: 44, w: 0.45 }, { name: "Comet tail", c: 0xffc23d, cost: 200, len: 30, w: 0.8 }, { name: "Twin ribbons", c: null, cost: 300, len: 28, w: 0.4, twin: true }, { name: "Ember", c: 0xff6a3d, cost: 300, len: 22, w: 0.65 }, { name: "Prism", c: "prism", cost: 800, len: 36, w: 0.55 }, { name: "Lantern string", c: 0xff8a4a, cost: 0, len: 34, w: 0.6, reward: 1 }, { name: "Firefly trail", c: 0xc8ff78, cost: 0, len: 40, w: 0.45, reward: 4 }];
const RUNNER_BOARDS = [{ name: "Classic", c: 0xbff4ff, cost: 0 }, { name: "Gold", c: 0xffc850, cost: 200 }, { name: "Magenta", c: 0xff3d9e, cost: 300 }, { name: "Lime", c: 0x8dff3d, cost: 300 }, { name: "Prism", c: "prism", cost: 800 }, { name: "Lighthouse", c: 0xfff2c0, cost: 0, reward: 2 }, { name: "Dawn", c: 0xffb06a, cost: 0, reward: 5 }];
function runnerLook() {
  if (!save.look || typeof save.look !== "object" || save.look.char == null || save.look.v !== 2) save.look = { v: 2, char: 0, top: 0, shoe: 0, board: 0, own: { c0: 1, t0: 1, s0: 1, b0: 1 } };
  return save.look;
}
const runnerChar = () => RUNNER_CHARS[runnerLook().char] || RUNNER_CHARS[0];
const runnerPerk = name => !run || run.attract ? false : runnerChar().name === name;
const runnerGlow = () => { const L = runnerLook(), c = (RUNNER_TOPS[L.top] || {}).c; return c ?? runnerChar().look.glow; };
// Districts: each has its own buildings and its own kind of anchors.
const RUNNER_THEMES = [
  { name: "Downtown", fac: [0, 2, 3, 0], anchor: "lamp", neon: 0.25, ad: 0.35 },
  { name: "Market Street", fac: [1, 5, 1, 4], anchor: "lantern", neon: 0.3, ad: 0.1, low: true },
  { name: "Waterfront", fac: [1, 4, 2], anchor: "balloon", neon: 0.1, ad: 0.15, water: true, low: true },
  { name: "Neon Arcade", fac: [3, 3, 0, 2], anchor: "ring", neon: 0.85, ad: 0.6 },
  { name: "Park Avenue", fac: [5, 1, 4, 2], anchor: "balloon", neon: 0.15, ad: 0.15, park: true },
];
const runnerTheme = m => typeof run !== "undefined" && run && run.stageInfo ? RUNNER_THEMES[run.stageInfo.theme] : run && run.forceTheme != null ? RUNNER_THEMES[run.forceTheme] : RUNNER_THEMES[Math.floor(Math.max(0, m) / RUN.BIOME_M) % RUNNER_THEMES.length];
// The daily letter hunt: find L-I-G-H-T in the sky in one day.
const HUNT = "LIGHT";
function huntState() { const d = dayNumber(); if (!save.hunt || save.hunt.day !== d || !HUNT.startsWith(save.hunt.got)) save.hunt = { day: d, got: "" }; return save.hunt; }

// The city you've restored across all runs (3,000 buildings is the whole city).
const cityPct = () => Math.min(100, Math.floor(((save.city && save.city.lit) || 0) / 30));
// Light capsules: open them for lights or a random look you don't own yet.
function openCapsule() {
  if (!(save.capsules > 0)) return null;
  save.capsules--;
  const L = runnerLook(), pool = [];
  [["t", RUNNER_TOPS], ["s", RUNNER_SHOES], ["b", RUNNER_BOARDS]].forEach(([k, list]) => list.forEach((it, i) => { if (!L.own[k + i] && it.reward == null) pool.push([k, i, it.name]); }));   // (district rewards are earned, not found)
  let out;
  if (pool.length && Math.random() < 0.4) { const [k, i, name] = pool[Math.floor(Math.random() * pool.length)]; L.own[k + i] = 1; out = `New: ${name}!`; }
  else { const n = [40, 60, 80, 120, 200, 300][Math.floor(Math.random() ** 1.6 * 6)]; save.glow = (save.glow || 0) + n; out = `+${n} ✦`; }
  persist(); return out;
}
// A little story as you go: who put the city out, and why it's coming back.
const SWING_STORY = [
  ["The big lamp in the tower went out.", "Swing on. The city remembers how to shine."],
  ["The markets were the last to go dark.", "Their lanterns are waiting for you."],
  ["The harbour lights guided ships home.", "Something below the water is listening."],
  ["The arcade has been quiet for too long.", "Make the arcade loud again."],
  ["The park's old trees still hold the light.", "Dawn is close. Don't let the Heart catch you."],
];
const perfectWindow = R => { const h = R && R.stageInfo ? R.stageInfo.hard : 0; return [27 + h * 4, 47 - h * 3, 10 + h * 4]; };   // a narrow moment, so it means something: about one release in four for a new player
const SWING = { G: 28, REACH: 24, MAXV: 36, CRUISE: 30, PULL: 6, HAUL: 0.6, LMIN: 5.5, ROPE: 13,
  // Timing pays. Speed above her pace fades; a Perfect raises the pace a step, a bad release takes two away.
  PACE: 19, STEP: 2.4, STEPS: 5, FADE: 0.9, FALLS: 2, AGAIN: 0.6, EDGE: 3, EDGE_RUN: 7, PERFECT: 5, GOOD: 1.5, BAD: 0.72, KEEP: 0.5, STREET: 0.6, DARK: 7.5 };

function runnerStart(R) {
  Object.assign(R, {
    mode3: true, px: -6, py: 30, vx: 13, vy: 0, hold: false, teth: null, L: 0, anchors: [], blds: [], motes: [], haz: [], ups: [],
    genX: -60, lastA: null, darkX: -50, lit: 0, perfects: 0, roof: null, spin: 0, spinV: 0, fizzle: 0, fireworks: [], nextMile: 500,
    ev: null, nextEv: 380, rec: [], letterOut: false, phase: 0, kick: 0, slowT: 0, nearT: 0, v: 13, nextEvent: 1e9,
    flow: 0, od: 0, dashes: 1, tethT: 0, perfT: 0, dashT: 0, bursts: [], restored: 0, boosts: [], winds: [], updrafts: [], ringT: 0,
  });
  if (runnerPerk("Tide")) R.hearts++;
  const gh = save.ghost; R.ghost = R.daily && gh && gh.day === dayNumber() ? gh.rec : null;
  // The run starts mid-swing from a first anchor overhead.
  if (R.stageInfo) {
    R.mod = R.stageInfo.daily && typeof dailyMod === "function" ? dailyMod().id : null;
    if (R.mod && !R.attract) { const M = dailyMod(); runMsg(`Today: ${M.name}`, M.text, 3, true); }
    R.outage = !R.stageInfo.daily && Math.floor((R.stageInfo.n - 1) / 10) === outageDistrict();
    Object.assign(R, { stageLen: R.stageInfo.len, darkX: -75, motesTotal: 0, motesGot: 0, trace: [], traceT: 0, stageT: 0, hitsTaken: 0, nextEv: 1e9 });
    const nw = !R.attract && STAGE_NEW[R.stageInfo.n];
    R.banner = R.tut ? 0 : 2.6;   // the very first stage teaches first; its title card would cover the lesson
    if (nw && !R.tut) runMsg(nw[0], nw[1], 3, true);
    if (R.outage && !R.attract && !R.tut) runMsg("This district flickers tonight", "Some lanterns go out for a moment. Time your grab.", 2.6, true);
    if (R.stageInfo.boss) { R.ev = { kind: "heart", t: 1e9, hits: 0 }; R.hearted = { all: true }; for (const f of [0.3, 0.6, 0.85]) R.ups.push({ x: R.stageInfo.len * f, y: 26 + runR() * 6, kind: "shard" });
      // Each district's boss has its own twist.
      R.bossK = Math.min(5, Math.floor((R.stageInfo.n - 1) / 10)); if (R.bossK === 3) R.glitch = true;
      if (R.bossK === 5) for (const u of R.ups) if (u.kind === "shard") u.y += 8;
      if (!R.attract) { const B = BOSSES[R.bossK]; runMsg(B[0], B[1], 3, true); } }
  }
  const a0 = { x: 2, y: 40, kind: "lamp", id: 0 }; R.anchors.push(a0); R.lastA = a0;
  swingGen(R, 220);
  R.teth = a0; R.L = Math.hypot(R.px - a0.x, R.py - a0.y); R.hold = true;
  R.tethT = 1; if (R.tut) R.tut = 1;
  if (!R.stageInfo && !R.attract) { const nb0 = ((save.run || {}).night || {}); R.weekBest = nb0.week === weekNumber() ? nb0.best || 0 : 0; }
  if (R.free) runMsg("Free swing", "Nothing is chasing you. Pause to leave.", 2.8, true);
  else if (!R.stageInfo && !R.attract && !R.tut) { const nb = ((save.run || {}).night || {}); runMsg("Night shift", `Light as many windows as you can${nb.week === weekNumber() && nb.best ? ` · this week's best: ${nb.best}` : ""}`, 2.6, true); }
}

// The six bosses: one per district, each with its own twist.
const BOSSES = [
  ["The Heart of the Dark", "Grab its 3 shards before it catches you"],
  ["The Lantern Thief", "It stole 3 lantern shards, and they won't keep still"],
  ["The Rising Tide", "The water is climbing: stay high, grab the 3 shards"],
  ["The Glitch Storm", "Half the lights are glitching. Time your grabs"],
  ["The Night Bloom", "The 3 shards hide in the dark: they only glow when you're close"],
  ["The Last Dark", "The final dark is fast. 3 shards, high in the sky"],
];
// ---------- Sections: what each stretch of a stage is like ----------
// Every 110 m a new section: flow (the classic), a climb, a low fast dive, a zigzag, a big gap (with a
// boost ring; a good release or the air dash), a run of springs, or a course of boost rings. Fixed per
// stage (from its seed); the first stretch is always calm.
const SECTIONS = ["flow", "climb", "dive", "zigzag", "gap", "springs", "rings"];
// A stage has one idea of its own: you meet it early, get a rest, get more of it, then a twist (a second idea),
// and one long swing home (see the final lantern in swingGen). The daily stage stays a mix.
const SHAPES = { 1: ["flow", "climb"], 2: ["climb", "dive"], 3: ["dive", "climb"], 4: ["roofs", "climb"], 5: ["springs", "dive"], 6: ["rings", "gap"], 7: ["torn", "climb"], 8: ["gap", "zigzag"], 9: ["zigzag", "torn"], 10: ["medley", "medley"], 12: ["dive", "rings"], 16: ["drifters", "climb"] };
const SHAPE_CYCLE = ["climb", "rings", "zigzag", "springs", "dive", "drifters", "gap", "torn"];
function stageShape(R) {
  const I = R.stageInfo; if (!I || I.daily) return null;
  const n = I.n, at = k => SHAPE_CYCLE[k % 8], s = SHAPES[n] || [at(n * 3), at(n * 3 + 3 + n % 3)];
  return n < 16 ? s.map(k => k === "drifters" ? "climb" : k) : s;
}
function swingSection(R, x) {
  if (!R.stageLen) return x > 200 ? SECTIONS[Math.floor(x / 110) % SECTIONS.length] : "flow";
  const i = Math.floor(x / 110); if (i < 1 || x > R.stageLen - 30) return "flow";
  const sh = stageShape(R); if (sh && sh[0] === "medley") return ["springs", "torn", "rings", "gap", "zigzag", "climb"][(i - 1) % 6];   // the first finale uses everything so far
  const f = i / Math.floor(R.stageLen / 110);
  const sec = sh ? (f <= 0.34 ? sh[0] : f < 0.5 ? "flow" : f < 0.75 ? sh[0] : sh[1]) : SECTIONS[Math.floor(seeded(R.stageInfo.seed * 31 + i * 977)() * SECTIONS.length)];
  return sec === "rings" && !stageTeaches(R, "rings") ? "flow" : sec === "springs" && !stageTeaches(R, "springs") ? "flow" : sec;
}
// ---------- Making the skyline ahead ----------
// Where a stage's roof runs are: stage 4 is about them (two); one from stage 5, two from stage 16 (its finales keep to one). Fixed per stage.
function roofPlan(R) {
  if (R.roofRuns) return R.roofRuns;
  const I = R.stageInfo; if (!I || I.daily || I.n < 4) return (R.roofRuns = []);
  const k = seeded(I.seed * 17 + 5)(), at = I.n === 4 ? [0.22 + 0.06 * k, 0.55 + 0.06 * k] : [0.36 + 0.16 * k]; if (I.n >= 16 && !I.boss) at.push(0.7 + 0.08 * k);
  return (R.roofRuns = at.map(q => ({ at: q * I.len, done: false })));
}
// ---------- The Long Drop (stage 14): falling is the move ----------
// One long street. No roofs to run on: nothing but a swing keeps her up. Catch a lantern early and she swings high past the
// top floors, safe and in the dark. Wait, and she catches it falling fast: the line runs out through her hands, she drops in
// front of the houses, close to the ground, and comes up fast. How long she waits is the whole game.
const DIVE = { STEP: 48, Y: 36, FALL: 0.6, BASE: 12, OUT: 1.3, FLOOR: 7, HAUL: 17, UP: 7, KEEP: 0.33, BRAKE: 90, RUN: 1, AIR: 19, DRAG: 3, LOW: 14, BACK: 14, FAR: 10, OVER: 10, HALLOUT: 1.1, HOUSE: 30, HALL: 8, HALF: 9, SKIM: 14, HOP: 11, LEAP: 17, FIRST: 44, PAST: 9 };
function diveGen(R) {
  if (R.streets) return;
  const r = runR, FA = R.stageLen - 16, n = 1 + Math.round((FA - 28 - DIVE.FIRST) / DIVE.STEP), step = (FA - 28 - DIVE.FIRST) / (n - 1); R.streets = []; R.gN = 0;
  for (let i = 0; i <= n; i++) {
    const x = i ? DIVE.FIRST + step * (i - 1) : 2, to = i === n ? R.stageLen + 6 : (i ? x + step : DIVE.FIRST) - DIVE.BACK, from = i ? x - DIVE.BACK : -34;   // a street begins just before its lantern, so what she wakes at the bottom lies ahead of her
    if (i) R.anchors.push({ x, y: DIVE.Y + (i % 2 ? 1.5 : -1.5) + r(), kind: "lamp", id: ++R.gN, ph: r() * 6, type: "", sec: "dive", hall: i > 3 && DIVE.HALLS.includes(i) });
    // A market hall in the middle of the street: dropping deep there ends the try, and a high swing is low enough to wake it. You see it coming.
    const hall = i > 3 && DIVE.HALLS.includes(i) ? { x0: x - DIVE.HALF, x1: x + DIVE.HALF, h: DIVE.HALL + (i % 2 ? 0 : 1), style: "brick", litT: -1, n: 200 + i, seed: r(), kind: "warehouse", dist: 1, hall: true } : null; if (hall) R.blds.push(hall);
    // Two or three houses stand over each lantern's stretch of street, and wake together.
    const cut = from + (to - from) * (0.42 + 0.16 * r()); R.streets.push({ x0: from, x1: to, n: i, hall, houses: [[from + 0.6, cut - 0.6], [cut + 0.6, to - 0.6]].map(([x0, x1], k) => ({ n: 300 + i * 2 + k, x0, x1, h: DIVE.HOUSE + (r() - 0.5) * 9, seed: r(), kind: "shop" })) });
  }
  R.anchors.push({ x: FA, y: 46, kind: "lamp", id: ++R.gN, ph: 0, type: "", final: true, sec: "dive" });
  R.lastA = { x: FA + 46, y: 42, kind: "lamp", id: ++R.gN, ph: 0, type: "" }; R.anchors.push(R.lastA); R.genX = R.stageLen + HOME.X + HOME.W + 4;
}
DIVE.HALLS = [4, 7, 8, 10, 12];
// Only she lights this city. Windows wake where her lantern passes close; go deep enough and the whole street wakes, and the blocks beside it.
function diveLight(R, dt) {
  if (R.sea) HARBOUR.sail(R, dt);
  for (const S of R.streets) {
    if (S.woke != null) S.woke += dt;
    if (R.cleared || R.px < S.x0 - 1 || R.px > S.x1 + 1) continue;
    { const q = S.path || (S.path = []), l = q[q.length - 1]; if (!l || Math.hypot(l.x - R.px, l.y - R.py) > 1.2) { q.push({ x: R.px, y: R.py + 1, t: R.t }); if (!R.attract && S.woke == null && q.length % 2) sfx.wake(q.length + S.n * 2); } }
    if (S.n && S.woke == null && R.teth && !R.teth.final && R.py < DIVE.LOW + 6 && R.vy > -2 && !S.hall) S.near = R.t;   // nearly: the street lamps flicker
    if (S.n && R.teth && R.py < (S.hall ? S.hall.h + DIVE.SKIM : DIVE.LOW) && S.woke == null && (R.vy > -4 || !S.hall)) {
      S.woke = 0; S.wx = R.px; S.wy = R.py; R.awake = (R.awake || 0) + 1; R.awakeRow = (R.awakeRow || 0) + 1; R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: null, big: true }); tuneUp(R, 0.14);
      R.lit++; if (S.hall) S.hall.litT = 0; if (S.rock) S.rock.lit = 0;
      if (!R.attract) { sfx.perfect(Math.min(8, R.awakeRow)); buzz(18); }
    }
  }
  // The two things to know, said once a try until she has done them.
  if (!R.attract && !R.cleared) { const seen = save.tipsSeen || {}, H = R.streets.find(S => S.hall && S.woke == null && R.px > S.x0 - 46 && R.px < S.x0 - 10);
    if (!seen.drop && !R.tut && !R.rough) { if (R.awake >= 2 || R.town && R.grabs > 3) tipOnce("drop"); else if (!R.dropTip) { R.dropTip = true; R.banner = 0; runMsg("Fall, then catch", R.sea ? "A low swing lights the rocks for the boat." : R.town ? "Catch late and you swing low. Catch early and you fly high." : "A low swing wakes the street.", 2.6); } }
    if (!seen.hall) { if (R.streets.some(S => S.hall && S.woke != null)) tipOnce("hall"); else if (H && !R.hallTip && R.px > H.x0 - 34 && R.vy > 0) { R.hallTip = true; runMsg(R.sea ? "Big wave ahead" : "Market ahead", "Catch early and pass over it.", 2); } } }
  for (const S of R.streets) if (S.woke == null && !S.miss && R.px > S.x1 + 1) { S.miss = true; if (S.n) R.awakeRow = 0; }
}
function swingGen(R, toX) {
  if (R.stageInfo && R.stageInfo.sea) return HARBOUR.gen(R);
  if (R.stageInfo && R.stageInfo.town) return DOWNTOWN.gen(R);
  if (R.stageInfo && R.stageInfo.dive) return diveGen(R);
  const r = runR;
  while (R.genX < toX) {
    const m = Math.max(0, R.genX), th = runnerTheme(m), hard = R.stageInfo ? R.stageInfo.hard : Math.min(1, m / 3000);
    // Anchors: a chain ahead, always reachable from the one before.
    // (The generator reads anchors where they were placed, not where a drifting or swaying one is right now,
    // and counts with its own counter, so the course is the same however you play it.)
    const baseX = a => a.bx ?? a.x;
    while (baseX(R.lastA) < R.genX + 70 && !(R.stageLen && baseX(R.lastA) > R.stageLen + 40)) {
      // Stages are built from short sections, each with its own shape (see swingSection).
      const pl = R.lastA, p = { x: pl.bx ?? pl.x, y: pl.by ?? pl.y }; R.gN = (R.gN || 0) + 1; const sec = swingSection(R, p.x + 10), gapK = sec === "gap" && (R.gN % 2) ? 6 : 0;
      const plan = roofPlan(R).find(q => !q.done && p.x >= q.at);
      let ax = plan ? p.x + 62 : p.x + 9 + r() * 5 + hard * (R.stageLen ? 5 : 3) + gapK, ath = runnerTheme(ax);
      let ay = Math.max(28, Math.min(45, p.y + (r() - 0.5) * 8));
      // The last stretch: the lantern before the last sits at a set spot, then one high lantern on a long line swings her home.
      const FA = R.stageInfo ? R.stageLen - 16 : 0, last = FA && !plan && p.x > FA - 1 && p.x < FA + 1, fin = FA && !plan && p.x > FA - 29 && p.x < FA - 27, left = FA - 28 - p.x;
      if (FA && !plan) { if (fin) ax = FA; else if (last) ax = FA + 46; else if (left > 0 && left <= 21) ax = FA - 28; else if (left > 21 && left < 36) ax = Math.min(ax, p.x + left / 2 + 1.5); }
      if (sec === "climb") ay = p.y > 43 ? 34 + r() * 1.5 : p.y + 2.4 + r() * 1.5; else if (sec === "dive") ay = 28 + r() * 2.5; else if (sec === "zigzag") ay = p.y > 37 ? 33 + r() * 1.5 : 43 + r() * 1.5;
      // A roof run: no lanterns for a while, one long roof to land on, sparks along it, and a jump off the end.
      if (plan) { ay = Math.min(40, p.y + 2, Math.max(32, ay)); Object.assign(plan, { done: true, x0: p.x + 9, x1: ax - 8, h: Math.max(Math.min(p.y, ay) - 15, ay - Math.sqrt(Math.max(64, (SWING.REACH * R.stageInfo.reach) ** 2 - 64)) + 0.6) });   /* the lantern at the far end is in reach from the edge */ for (let q = 0; q < 6; q++) { R.motes.push({ x: plan.x0 + 16 + q * 4.4, y: plan.h + 1.4, line: -4, v: 2 }); R.motesTotal++; } }
      // With a short line, no gap asks for more than a good release gives.
      if (R.stageLen && !plan && !fin && !last && ax !== FA - 28) ax = Math.min(ax, p.x + SWING.REACH * R.stageInfo.reach * (0.96 + 0.2 * Math.min(1, Math.max(0, p.x) / 120)));
      if (fin) ay = 46; else if (FA && !plan && ax === FA - 28) ay = Math.max(34, Math.min(40, ay));
      const a = { x: ax, y: ay, kind: ath.anchor, id: R.gN, ph: r() * 6, sec };   // id from the generator's own count: fixed per course
      // Special anchors: gold (bonus), crumbling (let go quickly), drifting (moves), spring (launches you).
      const roll = r();
      const wk = R.stageLen ? "" : weekEvent().id, goldK = wk === "frost" ? 3 : 1;   // stages keep the same course every week (ghosts must match); weekly anchor events are for the Night shift
      const dK = R.stageLen ? hard : null;
      a.type = plan || ax < 60 ? "" : roll < 0.07 * goldK ? "gold" : roll < 0.07 + ((dK != null ? stageTeaches(R, "crumble") : ax > 300) ? 0.08 + (dK || 0) * 0.1 : 0) ? "crumble" : roll < 0.18 + ((dK != null ? stageTeaches(R, "drift") : ax > 500) ? 0.08 + (dK || 0) * 0.1 : 0) ? "drift" : roll < 0.27 + (wk === "spring" ? 0.25 : 0) ? "spring" : "";
      if (R.mod === "spring" && ax > 60 && !a.type && (a.id % 2 === 0)) a.type = "spring"; else if (R.mod === "gold" && ax > 60 && !a.type && (a.id % 3 === 0)) a.type = "gold";
      if (sec === "springs" && ax > 60 && a.id % 3) a.type = "spring"; else if ((sec === "zigzag" || sec === "climb") && a.type === "crumble") a.type = "";
      if (a.type && !stageTeaches(R, a.type === "spring" ? "springs" : a.type)) a.type = "";   // not taught yet on this stage
      // Torn lanterns are the lesson of stages 7 to 10, so there are always some (no random draw: the course stays fixed).
      if (R.stageInfo && !R.stageInfo.daily && R.stageInfo.n >= 7 && R.stageInfo.n <= 10 && !a.type && ax > 80 && a.id % 4 === 0) a.type = "crumble";
      if (R.stageInfo && !plan && ax > 60 && !a.type && (sec === "torn" || sec === "drifters") && a.id % 2) a.type = sec === "torn" ? "crumble" : "drift";
      if (fin || (FA && ax === FA - 28)) a.type = ""; if (fin) a.final = true;
      if (a.type === "drift") a.bx = ax;
      if (ath.anchor === "lantern" && !a.type) { a.sway = true; a.bx = ax; a.by = a.y; }
      if ((R.outage || R.glitch) && !a.type && ax > 40 && a.id % (R.glitch ? 2 : 3) === 0) a.flicker = true;   // (no random draw: the course stays the same)
      R.anchors.push(a); R.lastA = a; if (plan) continue;
      // Sparks along the long last arc, down through the bottom and up toward the window.
      if (fin) { for (let q = 0; q < 6; q++) { const g = -0.5 + q * 0.26; R.motes.push({ x: ax + Math.sin(g) * 20, y: ay - Math.cos(g) * 20, line: -5, v: 2 }); R.motesTotal++; } continue; }
      // A boost ring where you'd fly after letting go: through it for speed, lights and Flow.
      if (ax > 50 && (r() < (R.stageLen ? 0.22 : 0.16) || sec === "rings" || gapK || R.mod === "rings") && !(R.stageLen && ax > R.stageLen) && stageTeaches(R, "rings")) R.boosts.push({ x: p.x + (a.x - p.x) * 0.62 + 2, y: (p.y + a.y) / 2 - 3, r: 1.7 });
      // Wind stages: gusts that push you sideways.
      if (R.stageInfo && R.stageInfo.wind && ax > 60 && ax < R.stageLen && r() < 0.3) { const dir = r() < 0.5 ? -1 : 1; R.winds.push({ x0: p.x, x1: ax, f: dir * (5 + R.stageInfo.hard * 6) }); }
      // Lights along the arc you'd swing between them.
      if (r() < (R.stageLen ? 0.9 : 0.8) && ax > 10 && !(R.stageLen && ax > R.stageLen)) { const n = 3; for (let q = 1; q <= n; q++) { const t = q / (n + 1); R.motes.push({ x: p.x + (a.x - p.x) * t, y: p.y + (a.y - p.y) * t - 10.5 * Math.sin(Math.PI * t) - 1, line: a.id, v: 2 }); if (R.stageLen) R.motesTotal++; } }
      // The sky route (stages): a daring pair of high anchors with a trail of bonus lights.
      if (R.stageLen && ax > 60 && ax < R.stageLen - 30 && Math.floor(ax / 85) !== Math.floor(p.x / 85)) {
        const h1 = { x: ax + 3, y: 53 + r() * 3, kind: "lamp", id: R.gN + 5000, ph: r() * 6, type: "gold" };
        if (stageTeaches(R, "gold")) { R.anchors.push(h1); for (let q = 0; q < 4; q++) { R.motes.push({ x: ax - 6 + q * 3.5, y: 48 + Math.sin(q / 3 * Math.PI) * 3, line: -2, v: 2 }); R.motesTotal++; } }
      }
      // Power-ups and the letter hunt, on the arc's low point.
      if (R.stageLen && ax > R.stageLen) continue;
      if (ax > 120 && r() < 0.07) { const kinds = Object.keys(RUNNER_POWERS).filter(k => !(R.stageLen && k === "comet")); const kind = kinds[Math.floor(r() * kinds.length)]; if (stageTeaches(R, "powers")) R.ups.push({ x: (p.x + a.x) / 2, y: (p.y + a.y) / 2 - 12, kind }); }
      /* (The letter has its own dice: whether you still need one must never change the course after it.) */
      else if (!R.attract && !R.tut && !R.free && !R.letterOut && ax > 160 && (R.stageLen ? seeded(R.stageInfo.seed * 41 + R.gN * 613)() : r()) < 0.06 && stageTeaches(R, "letters")) { const h = huntState(); if (h.got.length < HUNT.length) { R.ups.push({ x: (p.x + a.x) / 2, y: (p.y + a.y) / 2 - 11, kind: "letter", ch: HUNT[h.got.length] }); R.letterOut = true; } }
      // Drones patrol between some anchors later on.
      if ((R.stageLen ? hard > 0.1 && ax > 70 : ax > 260) && r() < (0.06 + hard * 0.12) * (R.stageInfo && (R.stageInfo.boss || R.stageInfo.n === 18) ? 0.5 : R.stageInfo && R.stageInfo.n > 18 ? 0.75 : 1) && stageTeaches(R, "drones") && sec !== "climb") R.haz.push({ kind: "drone", x: (p.x + a.x) / 2 + (r() - 0.5) * 3, y0: (p.y + a.y) / 2 - 6 - r() * 6, amp: 2.5 + r() * 3, ph: r() * 6 });
    }
    // One building (or a tree in the park), never so tall that it blocks the anchors.
    const gap = (th.water ? 6 : 3) + r() * (th.water ? 10 : 7) + (r() < 0.12 ? 8 : 0), w = 9 + r() * 10, x0 = R.genX + gap, x1 = x0 + w;
    let maxH = 60; for (const a of R.anchors) if (a.final && a.x > x0 - 26 && a.x < x1 + 26) maxH = Math.min(maxH, a.y - 30); else if (a.x > x0 - 5 && a.x < x1 + 5) maxH = Math.min(maxH, a.y - 14);
    if (x0 < 45) maxH = Math.min(maxH, 15);   // the opening swing always has room
    // The wall right after a lantern stays at least 14 m below it (17 m in stages 31 to 50), so a late or low swing has room: never a tower taller than the lantern you hang from.
    if (R.stageInfo) for (const a of R.anchors) if (!a.final && !a.tree && a.type !== "gold" && a.x > x0 - 16 && a.x < x0 + 5) maxH = Math.min(maxH, a.y - (!R.stageInfo.daily && R.stageInfo.n > 30 && R.stageInfo.n <= 50 ? 17 : 14));
    // The first swing off a long roof starts low and slow, so what stands under it stays well below the arc (nine of the ten worst walls in the game were here).
    { const off = roofPlan(R).find(q => q.built && x0 >= q.x1 && x0 < q.x1 + 26); if (off) maxH = Math.min(maxH, Math.max(7, off.h - 11)); }
    const tall = (th.low ? 9 : 14) + r() * (th.low ? 12 : 26) + hard * 8;
    // The long roof of a roof run takes its own plot; whatever would stand in its way is cut short or left out.
    const run1 = roofPlan(R).find(q => q.done && !q.built && x1 > q.x0 - 3);
    if (run1) { run1.built = true; R.blds.push({ x0: run1.x0, x1: run1.x1, h: run1.h, style: th.fac[0], litT: -1, n: R.blds.length, seed: r(), run: true, kind: "office", dist: R.stageInfo ? Math.min(5, Math.floor((R.stageInfo.n - 1) / 10)) : 0 }); R.genX = run1.x1; continue; }
    const tree = th.park && r() < 0.5, pad = th.neon > 0.8 && r() < 0.35;
    const b = { x0, x1: tree ? x0 + 5.5 + r() * 2 : x1, h: Math.max(7, Math.min(maxH, tree ? 12 + r() * 8 : tall)), style: th.fac[Math.floor(r() * th.fac.length)], litT: -1, n: R.blds.length, tree, seed: r() };
    // Leave the plot past the finish free for the home of the person who's waiting.
    if (R.stageLen && b.x1 > R.stageLen + 1 && b.x0 < R.stageLen + HOME.X + HOME.W + 3) { R.genX = Math.max(R.genX + 1, R.stageLen + HOME.X + HOME.W + 4); continue; }
    if (tree) { b.x1 = Math.min(b.x1, x1); const ta = { x: (b.x0 + b.x1) / 2, y: b.h + 4, kind: "tree", id: (R.gN || 0) + 9000 + R.blds.length, ph: r() * 6, type: "", tree: true }; R.anchors.push(ta); }
    if (pad && !tree) b.pad = true;
    // What the district builds (decided without a random draw, so courses stay the same).
    { const dk = R.stageInfo && !R.stageInfo.daily ? Math.min(5, Math.floor((R.stageInfo.n - 1) / 10)) : Math.max(0, RUNNER_THEMES.indexOf(th)), mix = (b.n * 7) % 10; b.kind = ["office", "shop", "warehouse", "neon", "shop", "glass"][dk]; if (mix < 2 && dk !== 5) b.kind = "office"; b.dist = dk; }
    if (R.stageInfo && R.stageInfo.tower && b.x0 > 40 && b.x0 < R.stageLen && r() < 0.35) R.updrafts.push({ x0: b.x1 + 0.5, x1: b.x1 + 6, f: 34 });
    // A live wire between two rooftops of a similar height.
    const prev = R.blds[R.blds.length - 1];
    if (prev && (R.stageLen ? hard > 0.04 && x0 > 50 && x0 < R.stageLen : x0 > 250) && r() < 0.14 + hard * 0.22 && stageTeaches(R, "wires") && !tree && !prev.tree && !prev.run && Math.abs(prev.h - b.h) < 5 && gap < 9) R.haz.push({ kind: "wire", x0: prev.x1 - 0.4, x1: x0 + 0.4, y: Math.min(prev.h, b.h) + 2.4 });
    // Nothing to catch is left inside a wall: it moves up to just over the roof.
    for (const o of [...R.motes, ...R.ups]) if (o.x > b.x0 - 0.8 && o.x < b.x1 + 0.8 && o.y < b.h + 0.9) o.y = b.h + 1.3;
    R.blds.push(b); R.genX = b.x1;
  }
}
// How high a roof is at x (a gable, a dome or a stepped front has its own outline).
const roofY = (b, x) => b.at ? b.at(x) : b.h;
// What stands at x. With a height y, where roofs lie one above the other (an awning under a roof), it is the highest one below her.
const swingBldAt = (R, x, y) => { let best = null, first = null; for (const b of R.blds) if (x >= b.x0 && x <= b.x1) { if (!b.thin) return b; first = first || b; if (y != null && roofY(b, x) <= y + 0.25 && (!best || roofY(b, x) > roofY(best, x))) best = b; } return best || first; };

// ---------- Holding and letting go ----------
// ---------- Aiming: one target at a time, shown on screen, and holding grabs exactly that ----------
// The target is always the nearest anchor ahead of you (not the one you just let go of).
// It can be grabbed when it is above you and within reach; otherwise it shows dim.
// After a miss on this stage her reach grows with every try (half as far again at most, after five misses), so a hard spot gives way.
function swingReach(R) { return SWING.REACH * (runnerPerk("Ember") ? 1.25 : 1) * (1 + (R.assist || 0) * 1.1) * (R.stageInfo ? R.stageInfo.reach : 1) * (R.low && R.py < 8 ? 1.6 : 1); }
function swingAim(R) {
  // The nearest anchor ahead that you can reach; if none can be reached, the nearest one ahead (shown dim).
  const reach = swingReach(R), ok = []; let best = null, near = null;
  for (const a of R.anchors) {
    if (a.broken || a.off || a === R.teth || a === R.lastLet || a.x < R.px - (a.final ? 12 : R.streets ? DIVE.PAST : 1)) continue;   // the last lantern is hard to miss: it can be caught from further away, and just after passing it
    if ((!near || a.x < near.x) && !(R.rough && a.x > R.px + 60)) near = a;
    const d = Math.hypot(a.x - R.px, a.y - R.py);
    if (d <= reach + (a.final ? 12 : a.hall ? DIVE.FAR : 0) && d >= 1.5 && a.y > R.py + (R.streets ? -DIVE.OVER : 1)) { ok.push(a); if (!best || a.x < best.x) best = a; }
  }
  R.aim = best || near; R.aimOk = !!best;
  R.aimWhy = best || !near ? "" : near.y <= R.py + (R.streets ? -DIVE.OVER : 1) ? "below" : "far";
  return best;
}
function swingFindAnchor(R) { swingAim(R); return R.aimOk ? R.aim : null; }
// ---------- Feel: sparks, shockwaves and a split-second freeze on the moments that matter ----------
function swingFx(R, kind, x, y) {
  if (R.attract) return; const P = R.parts || (R.parts = []), add = (n, sp, col, life, size, extra) => { for (let q = 0; q < n; q++) { const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8); P.push(Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.7 + Math.random() * 0.6), c: col, size }, extra || {})); } };
  if (kind === "grab") { add(6, 9, [190, 240, 255], 0.35, 0.35); P.push({ x, y, ring: true, t: 0, life: 0.3, c: [190, 240, 255], size: 2.2 }); }
  else if (kind === "perfect") { add(22, 15, [255, 214, 90], 0.6, 0.45); P.push({ x, y, ring: true, t: 0, life: 0.45, c: [255, 214, 90], size: 5 }); R.hitstop = Math.max(R.hitstop || 0, 0.03); }
  else if (kind === "light") add(4, 5, [255, 220, 140], 0.45, 0.25, { home: true });
  else if (kind === "land") add(8, 6, [220, 225, 235], 0.4, 0.3, { grav: true });
  // The big moments: a shard of the Heart, the Heart breaking, Overdrive, a power-up, a hit.
  else if (kind === "shard") { add(26, 16, [190, 150, 255], 0.7, 0.45); P.push({ x, y, ring: true, t: 0, life: 0.5, c: [190, 150, 255], size: 5.5 }); R.hitstop = Math.max(R.hitstop || 0, 0.08); R.shake = Math.max(R.shake || 0, 0.35); }
  else if (kind === "heartbreak") { add(60, 24, [255, 230, 160], 1.1, 0.55); add(30, 14, [190, 150, 255], 0.9, 0.5); P.push({ x, y, ring: true, t: 0, life: 0.8, c: [255, 230, 160], size: 10 }); R.hitstop = Math.max(R.hitstop || 0, 0.16); R.shake = Math.max(R.shake || 0, 0.8); R.flash = -1; }
  else if (kind === "od") { add(30, 18, [255, 214, 90], 0.8, 0.5); P.push({ x, y, ring: true, t: 0, life: 0.6, c: [255, 214, 90], size: 8 }); R.hitstop = Math.max(R.hitstop || 0, 0.07); R.shake = Math.max(R.shake || 0, 0.3); }
  else if (kind === "power") { add(16, 11, [255, 180, 220], 0.55, 0.4); P.push({ x, y, ring: true, t: 0, life: 0.4, c: [255, 180, 220], size: 3.5 }); R.hitstop = Math.max(R.hitstop || 0, 0.04); }
  else if (kind === "hit") { add(18, 12, [170, 90, 220], 0.5, 0.4); R.hitstop = Math.max(R.hitstop || 0, 0.09); }
  if (P.length > 180) P.splice(0, P.length - 180);
}
function swingAttach(R) {
  const a = swingFindAnchor(R);
  if (!a) return false;
  R.fromLow = !!R.low; R.idle = 0; R.teth = a; R.L = Math.max(4, Math.hypot(R.px - a.x, R.py - a.y)); R.roof = null; R.spinV = 0; R.tethT = 0; if (R.streets && !a.final && !R.attract && R.vy < -9) { sfx.whoosh(Math.min(1.6, -R.vy / 16)); R.dropT = 0.5; } R.flyT = Math.min(0.11, R.L / 220); R.caught = false; R.brake = 0; R.grabBuf = 0; R.lastLet = null;
  R.bursts.push({ x: a.x, y: a.y, t: 0, c: a.type === "gold" ? 0xffd25a : null }); swingFx(R, "grab", a.x, a.y);
  if (a.type === "gold" && !a.paid) { a.paid = true; R.lights += 5; swingFlow(R, 0.15); if (!R.attract) { runBonus("Gold! +5 ✦", 0, R.dist + 2, R.x); sfx.unlock(); } }
  R.grabs = (R.grabs || 0) + 1; (R.route || (R.route = [])).push({ x: a.x, y: a.y, t: R.t, gold: a.type === "gold" }); if (R.route.length > 24) R.route.shift(); (R.routeAll || (R.routeAll = [])).length < 400 && R.routeAll.push({ x: a.x, y: a.y, gold: a.type === "gold" });
  if (!R.attract) { sfx.grab(R.grabs - 1); buzz(8); }
  if (R.tut === 2) runnerTutStep();
  return true;
}
// ---------- Home: the last flight, and the lamp on their roof ----------
// Past the finish nothing can go wrong any more, but she still flies like she did a moment ago: same speed, same
// weight. Only a small steady push, too small to see, takes her to the dark street lamp on their roof. She catches it,
// it lights, she swings round it and slides down, and the light runs down to their window. Coming in high, she goes round twice.
const HOME = { X: 12, W: 18, H: 17, POST: 9.5, TOP: 24.6, R: 0.95, HOLD: 2.2 };
function homePlan(R) {
  const G = SWING.G, x = R.px, y = R.py, vx = Math.max(12, R.vx), low = HOME.H + 5, cap = HOME.TOP - 4.1; let vy = R.vy;
  if (y + Math.max(0, vy) * Math.max(0, vy) / (2 * G) < low) vy = Math.sqrt(2 * G * (low - y));   // too low to make it: one last pull on the line
  const tx = R.stageLen + HOME.X + HOME.POST - HOME.R, at = u => y + vy * u - G / 2 * u * u; let tf = Math.max(0.75, Math.min(1.25, (tx - x) / vx));
  const high = at(tf) > cap; if (high) tf = Math.min(1.45, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * (y - cap)))) / G);
  const ty = Math.max(HOME.H + 2.6, Math.min(cap, at(tf)));
  return { x, y, vx, vy, t0: R.t, tf, tx, ty, ax: 2 * (tx - x - vx * tf) / (tf * tf), ay: 2 * (ty - y - vy * tf) / (tf * tf), turns: high ? 2 : 1 };
}
function homeStep(R) {
  const h = R.homeFly || (R.homeFly = homePlan(R)), u = R.t - h.t0; R.teth = null; R.hold = false;
  if (u < h.tf) { R.px = h.x + h.vx * u + h.ax * u * u / 2; R.py = h.y + h.vy * u + h.ay * u * u / 2; R.vx = h.vx + h.ax * u; R.vy = h.vy + h.ay * u; R.roof = null; return; }
  const a = u - h.tf, b0 = R.stageLen + HOME.X;
  if (R.homeAt == null) {
    R.homeAt = h.t0 + h.tf; R.landedHome = true; if (!R.attract) { sfx.lamp(h.turns); buzz([18, 40, 10, 40, 10]); }
    R.fireworks.push({ t: -0.5, seed: Math.random() }, { t: -0.9, seed: Math.random() }); R.bursts.push({ x: h.tx, y: h.ty + 1, t: 0, c: 0xffd25a, big: true }); swingFx(R, "perfect", h.tx, h.ty + 0.4); R.kick = 0.4; R.slowT = 0;
  }
  // One hand on the post: her speed carries her legs on past it and up, they swing back, and she slides down (homeLean: how far her body tips, in radians).
  const D = 1.2, k = Math.max(0, Math.min(1, (a - 0.42) / (D - 0.42))), off = Math.max(0, Math.min(1, (a - D - 0.12) / 0.45)), v = Math.max(8, h.vx + h.ax * h.tf);
  R.homeLean = -Math.min(1.15, v * 0.055) * Math.sin(Math.min(1, a / 0.84) * Math.PI) * Math.exp(-0.7 * a); R.px = h.tx - 1.1 * off * off * (3 - 2 * off); R.py = h.ty + (HOME.H - h.ty) * k * k * (3 - 2 * k); R.vx = v * (1 - Math.min(1, a / D)); R.vy = 0;
  R.roof = k >= 1 ? R.homeRoof || (R.homeRoof = { x0: b0, x1: b0 + HOME.W, h: HOME.H, home: true }) : null; R.homePose = a > D + 0.75 ? "wave" : a > D + 0.12 ? "stand" : "pole";
  if (k >= 1 && !R.homeDown) { R.homeDown = true; R.dust = { x: R.px, y: HOME.H, t: 0, k: 0.5 }; if (!R.attract) sfx.touch(0.3); }
}
function swingHold(down) {
  const R = run;
  if (!R || !R.mode3) return;
  if (R.cleared) { R.hold = false;   /* home: nothing to grab any more. Once you've landed, a tap skips to the results. */
    if (down && R.town) DOWNTOWN.tap(R);
    if (down && R.cardTO && R.clearAt != null && R.homeAt != null && R.t - R.homeAt > 0.35) { clearTimeout(R.cardTO); R.cardTO = null; showStageCard(true); }
    return; }
  if (!down && (R.over || R.paused)) { R.hold = false; R.grabBuf = 0; R.kHold = false; return; }
  if (R.over || R.paused) return;
  R.idle = 0;
  // Press: grab the target now; if it's not quite in reach, keep trying for a moment, then fizzle.
  if (down) {
    R.hold = true; R.tutHeld = true;
    if (!R.teth && !swingAttach(R)) {
      // On a rooftop with nothing in reach: jump. Keep holding and you grab the bright lantern as soon as it's in reach.
      // A tap just after she ran off the edge still counts, and so does one just before she lands (it waits for her feet).
      const low = R.rough && !R.roof && R.vy < 0 && swingBldAt(R, R.px + R.vx * 0.15, R.py), late = R.rough && !R.roof && R.ranOff != null && R.t - R.ranOff < 0.14;
      if (low && !late && R.py - roofY(low, R.px + R.vx * 0.15) < 2.4) R.jumpBuf = R.t;
      else if (R.roof || late) { const hop = R.streets; R.ranOff = null; R.roof = null; R.py += 0.1; R.vy = R.rough ? DIVE.LEAP : hop ? DIVE.HOP : 16; if (R.rough) R.leapT = 0; R.vx = Math.max(R.vx, 12); R.dust = { x: R.px, y: R.py, t: 0, k: 0.8 }; R.jumpT = 0.3; if (!R.attract) { sfx.jump(); buzz(6); } }
      // In the air with nothing in reach: an air dash, forward and up (one per grab). Keep holding to grab.
      else if (R.dashes > 0) { R.dashes--; R.dashT = 0.35; R.vy = Math.max(R.vy, 13); R.vx = Math.min(SWING.MAXV, Math.max(R.vx, 10) + 3); R.spinV = 0; R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: null }); if (!R.attract) { sfx.whoosh(18); buzz(6); if (!R.dashTip && !R.tut && tipOnce("dash")) { R.dashTip = true; runMsg("One more push", "Tap in the air when nothing is in reach", 1.6); } } }
      else R.grabBuf = 0.25;
    }
    return;
  }
  // First lesson: letting go too early costs nothing. The city waits for the finger to come back.
  if (R.tut === 1 && R.teth && !R.tutNow && !save.settings.tapMode) { R.tutHeld = false; return; }
  R.hold = false; R.grabBuf = 0;
  if (!R.teth) return;
  const was = R.teth; R.teth = null; R.lastLet = was; R.snap = { x: was.x, y: was.y, t: 0 };
  // Letting go a beat late, on the back-swing, used to fling you backwards at full speed, straight
  // into the dark (playtests: the most common way slower players lost a stage). It now only drifts back.
  if (R.vx < 0 && !R.attract) R.vx *= 0.35;
  if (R.rough && R.vy > 12 && R.vx < R.vy * 0.5) { const v = Math.min(26, Math.hypot(R.vx, R.vy)); R.vx = v * 0.5; R.vy = v * 0.8; }   // held too long, she would shoot straight up and drop on the same spot: she always goes on forward
  // A spring anchor launches you on release.
  if (was.type === "spring") { R.vy = Math.max(R.vy, 0) + 10.5; R.vx += 3; if (!R.attract) { runBonus("Up you go", 0, R.dist + 2, R.x); sfx.jump(); } }
  // A Perfect: let go moving forward and up, fast.
  const ang = Math.atan2(R.vy, R.vx) * 180 / Math.PI, spd = Math.hypot(R.vx, R.vy);
  const [pwLo, pwHi, pwV] = perfectWindow(R);
  if (R.vx > 2.5 && ang > pwLo && ang < pwHi && spd > pwV) {
    // The boost tapers off at high speed, so a Perfect chain feels fast without getting out of hand.
    const k = Math.min(SWING.MAXV, spd + SWING.PERFECT * (runnerPerk("Volt") ? 1.3 : 1)) / spd; R.vx *= k; R.vy *= k; R.dashes = 1; R.pace = Math.min(SWING.STEPS, (R.pace || 0) + 1); tuneUp(R, 0.12); R.perfects++; R.spinV = 9; R.flipT = 0.6;
    swingFx(R, "perfect", R.px, R.py + 1); R.perfT = 0.45; const big = !R.pChain || (R.pChain + 1) % 5 === 0; if (big) R.slowT = Math.max(R.slowT, 0.18); swingFlow(R, 0.17); R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: 0xffffff, big: true });
    if (!R.attract) buzz(15);
    R.combo++; R.comboT = 2; R.comboBest = Math.max(R.comboBest, R.combo);
    R.pChain = (R.pChain || 0) + 1; R.pChainBest = Math.max(R.pChainBest || 0, R.pChain); if (!R.attract && (R.pChain === 6 || R.pChain === 10)) {  sfx.power(); R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: R.pChain === 6 ? 0xff8046 : 0xbef0ff, big: true }); } if (!R.attract) { progressEvent("perfect"); progressEvent("pchain", R.pChain); }
    if (!R.attract) { runBonus(R.pChain >= 3 ? `+${1 + R.pChain} ✦` : R.pChain > 1 ? `Perfect ×${R.pChain}! +${1 + R.pChain} ✦` : "Perfect! +2 ✦", 0, R.dist + 2, R.x); R.lights += 1 + R.pChain; sfx.perfect(R.pChain); runMission("trail", R.perfects); }
  } else if (R.vx > 1.5 && ang > pwLo - 11 && ang < pwHi + 14 && spd > pwV - 3) {
    const k = Math.min(SWING.MAXV, spd + SWING.GOOD) / spd; R.vx *= k; R.vy *= k; R.dashes = 1; R.goods = (R.goods || 0) + 1; tuneUp(R, 0.06); R.spinV = 6; R.pChain = 0; R.lights += 1; swingFlow(R, 0.06);
    if (!R.attract) { runBonus("Good +1 ✦", 0, R.dist + 2, R.x); sfx.clear(); }
  } else { tuneUp(R, -0.15); R.spinV = 4; R.pChain = 0; R.pace = Math.max(0, (R.pace || 0) - 2); if (R.vx > 0 && was.type !== "spring") { R.vx *= SWING.BAD; R.vy *= SWING.BAD; } }
  R.lets = (R.lets || 0) + 1;
  if (!R.attract) sfx.whoosh(Math.hypot(R.vx, R.vy) / 22);
  if (R.tut === 1 || R.tut === 3) runnerTutStep();
}
function runnerTutStep() {
  const R = run;
  R.tut++; R.slow = 1; R.tutText = "";
  if (R.tut > 3) { R.tut = 0; const s = runSave(); s.tutDone = true; persist(); runMsg("Keep going", R.town ? "His mitten, his kite and his paper boat are out here." : "Holding also pulls you up the line. Catch the sparks on your way.", 3.2, true); }
}
// The Flow bar lives in the page (not the canvas), touched only when it changes.
const flowEls = {};
function swingFlowHud(R) {
  const el = flowEls.bar || (flowEls.bar = document.getElementById("flowBar")); if (!el) return;
  if (el.hidden) { el.hidden = false; flowEls.fill = document.getElementById("flowFill"); flowEls.dash = document.getElementById("flowDash"); flowEls.text = document.getElementById("flowText"); }
  const od = R.od > 0, k = Math.round((od ? R.od / 6 : R.flow) * 100) / 100, txt = od ? "OVERDRIVE" : R.combo >= 3 ? `FLOW · ×${R.combo}` : "FLOW";
  if (k !== flowEls.k) { flowEls.k = k; flowEls.fill.style.transform = `scaleX(${k})`; }
  if (od !== flowEls.od) { flowEls.od = od; el.classList.toggle("od", od); }
  if (txt !== flowEls.txt) { flowEls.txt = txt; flowEls.text.textContent = txt; }
  const dz = R.dashes > 0; if (dz !== flowEls.dz) { flowEls.dz = dz; flowEls.dash.classList.toggle("off", !dz); }
}
// Flow: Perfects, lights and gold anchors fill it; full Flow sets off Overdrive.
function swingFlow(R, k) {
  if (R.od > 0 || R.streets) return;
  if (weekEvent().id === "rush") k *= 2;
  R.flow = Math.min(1, R.flow + k);
  if (R.flow >= 1) {
    R.od = 6; R.flow = 1; R.darkX -= 20; R.odN = (R.odN || 0) + 1; R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: 0xffd25a, big: true });
    if (!R.attract) { runMsg("The dark falls back", "", 2, true); sfx.power(); buzz([20, 30, 20]); swingFx(R, "od", R.px, R.py + 1); }
  }
}
// A dash: swipe forward in the air. One charge, back when you grab an anchor.
function swingDash() {
  const R = run;
  if (!R || !R.mode3 || R.over || R.paused || R.roof) return;
  if (R.teth) swingHold(false);
  if (R.dashes <= 0) { R.fizzle = 0.25; return; }
  R.dashes--; R.dashT = 0.35; R.vx = Math.min(SWING.MAXV, Math.max(R.vx, 8) + 11); R.vy = Math.max(R.vy, 2.5); R.spinV = 0;
  R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: null });
  if (!R.attract) sfx.close();
}
// Keep the old swipe entry point harmless.

const WIRE_WHY = "The live wire caught you";
// The street: on the first stage every touch costs a heart and throws her back up to the lanterns; after that a fall ends the try. Not while learning, in calm mode, in Free swing or the menu's
// demo; the boss rush, one set of hearts for many stages, takes a heart instead.
const STREET_WHY = "You reached the street", HALL_WHY = "You hit the market", WAVE_WHY = "The wave caught you", FELL_WHY = "You fell below the rooftops", WET_WHY = "You fell into the water", WALL_WHY = "You missed the rooftop";
// The rough level: she is coming down and the roof ahead is already higher than she is, so she will not land on it.
function missing(R) { if (R.vy > -4) return false; const n = R.blds.find(z => z.thin && !z.top && !z.ground && !z.pad && z.x1 > R.px + 0.3); if (!n) return true; const T = Math.max(0, (n.x0 - R.px) / Math.max(4, R.vx)), y = R.py + R.vy * T - 0.5 * SWING.G * DOWNTOWN.HEAVY.G * T * T, top = n.at ? n.at(Math.max(n.x0 + 0.3, R.px)) : n.h; return y < top - 2.6; }
const fallEnds = R => !!R.stageInfo && !R.attract && !R.free && !R.gentle && !R.rush && !R.tut && !R.cleared && !R.rough && (R.stageInfo.daily || R.stageInfo.n >= SWING.FALLS);
// How much of the music you have earned on this try, 0 to 1.
const tuneUp = (R, by) => { R.tune = Math.max(0, Math.min(1, (R.tune || 0) + by)); };
function swingFall(R, why, wall) {
  if (R.over || R.cleared) return;
  R.fell = { t: 0, x: R.px, y: R.py, wall: wall || 0 }; R.teth = null; R.roof = null; R.lastWhy = why; R.vx *= 0.35; R.vy = Math.min(R.vy, -9); R.shake = 0.35; R.crashT = 0; R.slow = 1; buzz([18, 30, 40]);
  // Against a wall: a short beat of contact, sparks from her light, and she drops away from it.
  if (wall) { R.vx = -1.5; R.vy = Math.min(R.vy, -6); R.hitstop = 0.05; swingFx(R, "grab", R.px + 0.4, R.py + 1.4); sfx.bump(); }
  if (why === WET_WHY) { R.splash = { x: R.px, y: R.tide || 0, t: 0 }; R.bursts.push({ x: R.px, y: (R.tide || 0) + 0.5, t: 0, c: 0x7fd8ff, big: true }); sfx.land(); }
  stageFail();
}
function swingHit(R, why) { R.hurtT = R.t;
  if (R.inv > 0 || R.attract || R.cleared || R.over) { if (R.attract) R.inv = 1; return; }
  // Free swing: nothing can hurt you. A bump still shows, so you learn what to avoid.
  if (R.free) { R.inv = 1; R.combo = 0; R.shake = 0.4; if (why) runMsg(why === "Too close to the street" ? "Careful" : why, "No hearts in Free swing", 1.1); swingFx(R, "hit", R.px, R.py + 1); sfx.land(); return; }
  tuneUp(R, -0.25);
  // Calm mode: a soft bump, no words, and you swing on.
  if (R.gentle) { R.inv = 1; R.combo = 0; R.shake = 0.25; R.hitsTaken = (R.hitsTaken || 0) + 1; swingFx(R, "hit", R.px, R.py + 1); sfx.land(); return; }
  R.combo = 0; R.shake = 0.7; R.flow = Math.max(0, R.flow - 0.5); R.hitsTaken = (R.hitsTaken || 0) + 1; R.lastWhy = why;
  if (R.power && R.power.kind === "shield") { R.power = null; R.inv = 1; R.flash = -0.6; runMsg("That one didn’t reach you", "", 1.2); sfx.gate(); return; }
  if (why) runMsg(why, "", 1.4);
  swingFx(R, "hit", R.px, R.py + 1);
  if (R.stage > 10 && !R.rush) R.haz = R.haz.filter(z => z.kind !== "drone" || z.x < R.px + 28 || z.x > R.px + 75);   // room to recover: the birds still out of sight fly off
  runHit();
}

// ---------- Each frame ----------
function runnerUpdate(dt) {
  const R = run;
  R.t += dt;
  if (R.shatter) for (const q of R.shatter) { q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.98; }
  if (R.over) { R.over += dt; R.crashT = (R.crashT || 0) + dt; if (R.crashT > 0.6) R.slow = 1; R.vy -= SWING.G * dt; if (R.fell) {
      R.fell.t += dt; R.danger = Math.min(1, (R.danger || 0) + dt * 5); R.shake = Math.max(0, (R.shake || 0) - dt * 2.5); if (R.snap) R.snap.t += dt; if (R.splash) R.splash.t += dt; for (const b of R.bursts) b.t += dt;
      if (R.fell.wall && R.px > R.fell.wall - 2) R.px += (R.fell.wall - 2 - R.px) * Math.min(1, dt * 16);
    }
    R.py = Math.max(R.fell ? -30 : 0.3, R.py + R.vy * dt);
    if (R.fell && (R.py <= 0.4 || R.fell.floor && R.py <= R.fell.floor) && !runnerTheme(R.px).water) { R.fell.g = (R.fell.g || 0) + dt; R.py = R.fell.floor || 0; R.vy = 0; R.vx *= 0.7; }   // the street: her knees give, then her light flares over her and goes out
    R.px += R.vx * dt; R.vx *= 0.97; return; }
  R.inv = Math.max(0, R.inv - dt); R.flash = Math.max(0, R.flash - dt * 2); R.banner = Math.max(0, R.banner - dt);
  R.shake = Math.max(0, (R.shake || 0) - dt * 2.5); R.happy = Math.max(0, (R.happy || 0) - dt); R.fizzle = Math.max(0, R.fizzle - dt); R.kick = Math.max(0, R.kick - dt * 2);
  if (R.comboT > 0) R.comboT -= dt; else R.combo = 0;
  if (R.msgs.length) { R.msgs[0].t -= dt; if (R.msgs[0].t <= 0) R.msgs.shift(); }
  for (const p of R.pops || []) p.t += dt; R.pops = (R.pops || []).filter(p => p.t < 1.2);
  if (R.power) { R.power.t -= dt; if (R.power.t <= 0) R.power = null; }
  if (!R.attract) { const k = !!(keys && (keys[" "] || keys.arrowup)); if (k !== !!R.kHold) { R.kHold = k; swingHold(k); } const kd = !!(keys && keys.arrowright); if (kd && !R.kDash) swingDash(); R.kDash = kd; }
  R.low = !!R.rough && !R.teth && (R.roof ? !!R.roof.ground : R.py < 8 || R.low || missing(R));   // falling between the houses or on the street every lantern burns for her, and her line reaches further
  if (R.rough && !R.hold && R.leapT > 0.09 && R.vy > 6) R.vy = Math.max(6, R.vy * 0.5); R.leapT = R.rough && R.leapT != null && R.vy > 0 && !R.roof && !R.teth ? R.leapT + dt : null;   // a short press is a small jump, a long one a high jump
  swingAim(R);
  // Holding grabs the highlighted anchor the moment it comes into reach. A press that finds it
  // still out of reach a moment later shows why ("Too far" / "Below you").
  // Holding on a rooftop with nothing in reach: hop off after a beat, so holding always does something.
  if (R.roof && R.hold && !R.teth && !R.aimOk && (!R.rough || R.roof.ground)) { R.roofHoldT = (R.roofHoldT || 0) + dt; if (R.roofHoldT > 0.18) { R.roofHoldT = 0; R.hold = false; swingHold(true); } } else R.roofHoldT = 0;
  if (R.hold && !R.teth) { if (swingAttach(R)) R.grabBuf = 0; else if (R.grabBuf > 0 && (R.grabBuf -= dt) <= 0) { R.grabBuf = 0; R.fizzle = 0.35; } }
  // Anchors that move, and anchors that crumble under you.
  for (const a of R.anchors) { if (a.flicker) a.off = a !== R.teth && Math.sin(R.t * 2.1 + a.ph * 3) < -0.35; if (a.type === "drift") a.x = a.bx + Math.sin(R.t * 0.9 + a.ph) * 3.2; else if (a.sway && a !== R.teth) { const w = Math.sin(R.t * 1.3 + a.ph) * 0.35; a.x = a.bx + Math.sin(w) * 4; a.y = a.by + (1 - Math.cos(w)) * 4; } }
  if (R.teth) { R.tethT += dt; if (R.teth.type === "crumble" && R.tethT > 1.9) { const a = R.teth; a.broken = true; R.teth = null; R.hold = false; R.bursts.push({ x: a.x, y: a.y, t: 0, c: 0xff6a3d, big: true }); if (!R.attract) { if (tipOnce("crumble")) runMsg("It tore", "Let go of torn lanterns quickly.", 1.4); sfx.bump(); } } }
  // Flow fades slowly; Overdrive runs down.
  if (R.od > 0) { R.od -= dt; R.darkX = Math.min(R.darkX, R.px - 35); if (R.od <= 0) { R.od = 0; R.flow = 0; } } else R.flow = Math.max(0, R.flow - dt * 0.045);
  R.wallRun = Math.max(0, (R.wallRun || 0) - dt); R.flinchT = Math.max(0, (R.flinchT || 0) - dt); R.rollT = R.roof ? Math.max(0, (R.rollT || 0) - dt) : 0; R.perfT = Math.max(0, R.perfT - dt); R.dashT = Math.max(0, R.dashT - dt); if (R.teth) R.streetT = 0; R.streetT = Math.max(0, (R.streetT || 0) - dt);
  if (R.snap) { R.snap.t += dt; if (R.snap.t > 0.2) R.snap = null; }
  if (R.dust) { R.dust.t += dt; if (R.dust.t > 0.5) R.dust = null; }
  if (R.bestFlash > 0) R.bestFlash = Math.max(0, R.bestFlash - dt * 1.5);
  if (R.splash) { R.splash.t += dt; if (R.splash.t > 0.9) R.splash = null; }
  // Danger: falling toward the street with nothing to grab (it costs a heart from stage 5).
  { const ends = fallEnds(R), streetHurts = ends || R.stageInfo && !R.gentle && (R.stageInfo.daily || R.stageInfo.n >= 8) && !runnerTheme(R.px).water; const tHit = R.vy < 0 ? R.py / -R.vy : 9, under = swingBldAt(R, R.px + R.vx * tHit); R.danger = !R.teth && !R.roof && !R.aimOk && streetHurts && tHit < (ends ? 1.3 : 0.9) && !(under && R.py > under.h - 1) ? Math.min(1, (R.danger || 0) + dt * 5) : Math.max(0, (R.danger || 0) - dt * 4); }
  for (const b of R.bursts) b.t += dt; R.bursts = R.bursts.filter(b => b.t < 0.8);
  const comet = R.power && R.power.kind === "comet";
  // Rooftops and the street help you recover, but they never carry you home: with no touch for a while
  // and no line in hand, you slow to a stop and the dark catches up.
  if (R.teth || R.attract || R.cleared) R.idle = 0; else R.idle = (R.roof && R.roof.run) || (R.roofRuns || []).some(q => q.x0 != null && R.px > q.x0 - 9 && R.px < q.x0 + 1) ? 0 : (R.idle || 0) + dt;
  const go = Math.max(0, Math.min(1, 1 - (R.idle - 2.2) / 1.6));
  if (R.roof && go < 0.6 && !R.idleTip && !R.over) { R.idleTip = true; runMsg("Tap to jump", save.settings.tapMode ? "Then tap to grab the bright lantern" : "Then hold to grab the bright lantern", 2.4); } if (go === 1) R.idleTip = false;
  // Physics in small steps: gravity, the tether (a pendulum), rooftops, walls and the street.
  const N = R.cleared && R.stageLen ? 0 : 3, h = dt / 3;
  for (let s = 0; s < N; s++) {
    const ox = R.px, oy = R.py;
    if (comet) { R.teth = null; R.vx += (32 - R.vx) * Math.min(1, h * 3); R.vy = (34 - R.py) * 2; R.px += R.vx * h; R.py += R.vy * h; continue; }
    R.vy -= SWING.G * (R.mod === "moon" ? 0.72 : R.town ? DOWNTOWN.HEAVY.G : 1) * h;
    if (R.streets && !R.teth && !R.roof && R.vy < 0 && !(R.lastLet && R.lastLet.final)) R.vy -= SWING.G * DIVE.FALL * h;   // past the top she drops like a stone, until she catches
    // Two swings always carry far enough: the last one home, and the one onto a long roof. After letting go she drifts just enough to get there.
    if (!R.teth && !R.roof && R.stageInfo && !R.stageInfo.daily && R.lastLet && (R.vx > 0 || R.lastLet.final)) {
      const home = R.lastLet.final, run = home ? null : (R.roofRuns || []).find(q => q.x0 != null && R.px < q.x0 && R.lastLet.x > q.x0 - 14 && R.lastLet.x < q.x0), tx = home ? R.stageLen + 1 : run ? run.x0 + 1 : 0, ty = home ? 4 : run ? run.h : 0;
      if (tx > R.px && R.py > ty) { const G = SWING.G, tf = (R.vy + Math.sqrt(R.vy * R.vy + 2 * G * (R.py - ty))) / G, need = tf > 0.05 ? (tx - R.px) / tf : 0; if (need > R.vx && (home || need < R.vx + 14)) R.vx += Math.min(need - R.vx, (home ? 120 : 60) * h); }
    }
    if (R.teth) {
      const a = R.teth, dx = R.px - a.x, dy = R.py - a.y, d = Math.hypot(dx, dy) || 1;
      // Holding pulls you in. A shorter rope spins faster (angular momentum is kept), so reeling in
      // at the bottom of a swing is how you gain speed. No other forces: just gravity and the rope.
      if (R.brake) { /* the line is still running out */ } else if (R.streets && R.caught && !a.final) {
        if (R.haul && R.L > R.haul) R.L = Math.max(R.haul, R.L - (R.fromLow ? 18 : R.town ? DOWNTOWN.HEAVY.HAUL : DIVE.HAUL) * h); else   // how fast she was falling decides how much line she gets; caught early, she hauls it in short
        if (R.px > a.x && R.vx > 0) { const L2 = Math.max(9, R.L - DIVE.UP * h); if (d > L2 - 0.1) { const k = Math.min(1.02, R.L / L2); R.vx *= k; R.vy *= k; } R.L = L2; }
      } else if (R.caught && R.hold && R.tethT > 0.12 && R.L > (R.teth.final ? 20 : SWING.LMIN)) {
        const L2 = Math.max(SWING.LMIN, R.L - Math.min(d < R.L - 0.3 ? 99 : 4.5 + Math.hypot(R.vx, R.vy) * 0.5, SWING.PULL + Math.max(0, R.L - SWING.ROPE) * SWING.HAUL) * h), k = R.L / L2;
        if (d > L2) { const rv = R.vx * dx / d + R.vy * dy / d; R.vx = (R.vx - rv * dx / d) * k + rv * dx / d; R.vy = (R.vy - rv * dy / d) * k + rv * dy / d; }
        R.reelAcc = (R.reelAcc || 0) + (R.L - L2); R.L = L2;
        if (R.reelAcc > 1.4) { R.reelAcc = 0; if (!R.attract) { sfx.reel(Math.max(0, Math.min(1, 1 - (R.L - SWING.LMIN) / 14))); buzz(3); } }
      }
    } else R.vx *= 1 - (0.03 + 1.1 * (1 - go)) * h;
    if (R.streets && !R.teth && !R.roof && R.vx > DIVE.AIR && !(R.lastLet && R.lastLet.final)) R.vx -= (R.vx - DIVE.AIR) * DIVE.DRAG * h;   // the air slows a long flight, so she comes down in front of the next lantern and not on top of it
    for (const w of R.winds) if (R.px > w.x0 && R.px < w.x1) { R.vx += w.f * h; break; }
    for (const u of R.updrafts) if (R.px > u.x0 && R.px < u.x1 && R.py < 55) { R.vy += u.f * h; break; }
    R.px += R.vx * h; R.py += R.vy * h;
    if (R.teth) {
      const a = R.teth, dx = R.px - a.x, dy = R.py - a.y, d = Math.hypot(dx, dy) || 1;
      // The line has to reach the lantern before it holds her. Then it takes her weight with a little stretch, and is firm.
      // (Slack line starts the stretch over, so it never goes tight with a snap.)
      // Taking her weight: the line runs out through her hand and brakes her, always tight, and the speed of the fall
      // turns into speed along the arc. It never pulls her back up, so all her height comes from swinging.
      if (!R.caught) { if (!(R.tethT < R.flyT)) {
        const out = Math.max(0, (R.vx * dx + R.vy * dy) / d), deep = R.streets && !a.final; R.caught = true; R.catchT = 0; R.hitV = Math.max(out, 0); R.L = Math.max(4, d);
        const run = deep ? Math.max(0.6, Math.min(a.y - (R.town ? DOWNTOWN.HEAVY.FLOOR : DIVE.FLOOR), DIVE.BASE + (a.hall ? DIVE.HALLOUT * (1 - 0.6 * (R.assist || 0)) : R.town ? DOWNTOWN.HEAVY.OUT : DIVE.OUT) * Math.max(0, -R.vy)) - d) : Math.max(0.3, Math.min(1.6, out * 0.07));
        R.haul = R.fromLow ? 24 : a.hall ? Math.max(9, DIVE.BASE + DIVE.HALLOUT * Math.max(0, -R.vy)) : R.town ? (l => d > l + 1 ? l : 0)(Math.min(a.y - DOWNTOWN.HEAVY.FLOOR, DIVE.BASE + DOWNTOWN.HEAVY.OUT * Math.max(0, -R.vy))) : 0;   // over a wave or a market she climbs the line at once; over the street only how long she waited says how low she swings, never how far off the lantern was
        R.out = deep ? Math.max(out, 3, -R.vy * DIVE.RUN) : out; R.let = R.L + run; R.brake = R.out > 0.5 ? deep ? Math.max(DIVE.BRAKE, R.out * R.out / (2 * run)) : out * out / (2 * run) : 0; R.keep = deep ? DIVE.KEEP : SWING.KEEP; } }
      else if (R.brake) {
        const ux = dx / d, uy = dy / d, rv = R.vx * ux + R.vy * uy, T = R.vx * -uy + R.vy * ux < 0 ? -1 : 1; R.catchT += h; R.L = Math.min(R.L, d); R.out = Math.min(R.out, Math.sqrt(2 * R.brake * Math.max(0, R.let - R.L))); R.L += R.out * h;
        if (d > R.L) { R.px = a.x + ux * R.L; R.py = a.y + uy * R.L; } if (rv > R.out) { const f = rv - R.out; R.vx += -ux * f - uy * T * f * R.keep; R.vy += -uy * f + ux * T * f * R.keep; }
        if (R.out < 1 || (R.haul || !R.streets || R.px > a.x + 2) && rv < 0.5) { R.brake = 0; R.L = Math.min(R.L, Math.hypot(R.px - a.x, R.py - a.y) + 0.05); } }
      else if (d > R.L) { const rv = (R.vx * dx + R.vy * dy) / d, give = Math.min(Math.max(0.3, Math.min(1.6, rv * 0.07)), R.streets && !a.final ? Math.max(0.3, a.y - DIVE.FLOOR - d) : 9);
        if (rv > 4) { R.hitV = Math.max(R.hitV || 0, rv); R.L = d; R.out = rv; R.let = d + give; R.brake = rv * rv / (2 * give); R.keep = R.streets && !a.final ? DIVE.KEEP : SWING.KEEP; }   // it was loose and goes tight: it gives a little here too
        else R.px = a.x + dx / d * R.L, R.py = a.y + dy / d * R.L; if (rv > 0 && !R.brake) { R.vx -= rv * dx / d; R.vy -= rv * dy / d; } }
    }
    { const top = SWING.PACE + SWING.STEP * (R.pace || 0), v = Math.hypot(R.vx, R.vy); if (v > top && !(R.od > 0) && !R.attract) { const k = 1 - Math.min(0.5, SWING.FADE * h * (v - top) / v); R.vx *= k; R.vy *= k; } }
    const sp = Math.hypot(R.vx, R.vy); if (sp > SWING.MAXV) { R.vx *= SWING.MAXV / sp; R.vy *= SWING.MAXV / sp; }
    // Rooftops and walls.
    let b = R.roof && R.roof.thin && R.px <= R.roof.x1 ? R.roof : swingBldAt(R, R.px, oy); const top = b ? roofY(b, R.px) : 0;
    // One rule for every roof on the street: let go above it and she lands on it. With a line in her hand she swings past in front of it.
    if (b && b.thin && R.roof !== b && (R.teth || oy < top - 0.25 || R.vy > 0)) b = null;
    if (R.rough && R.roof && R.px > R.roof.x1) {   // the next roof is about as high: she runs straight on, over the low wall between them
      const e = R.roof, q = R.blds.find(z => z.thin && z !== e && z.x0 >= e.x1 - 0.1 && z.x0 < e.x1 + 0.6 && !z.top && !z.ground && Math.abs(roofY(z, z.x0) - R.py) < 1.7); if (q) { R.roof = b = q; } }
    if (R.roof && R.town && !R.roof.pad && R.px > R.roof.x1 - (R.rough ? 0.2 * R.vx : 1.4) && R.vx > 3) {   // the next roof stands against this one and is higher: she hops up onto it
      const e = R.roof, q = R.blds.find(z => z.thin && !z.pad && !z.top && !z.ground && z.x0 > e.x0 && z.x0 < e.x1 + 0.6 && z.x1 > e.x1 + 1), up = q ? roofY(q, q.x0 + 0.8) - R.py : 0, near = q && R.rough ? R.town.solid.find(z => z.x0 > q.x0 && z.x0 < q.x0 + 5 && z.h - z.y < 3) : null;
      if (up > (R.rough ? 1.7 : 0.3) && up < 9) { R.roof = null; R.py += 0.1; R.vy = Math.sqrt(2 * SWING.G * DOWNTOWN.HEAVY.G * (up + 0.9 + (near ? near.h - near.y + 0.6 : 0))); if (!R.rough) R.vx = Math.max(5, Math.min(R.vx, 9)); R.jumpT = 0.3; b = null; if (!R.attract) sfx.jump(); } }
    if (R.roof && (R.px > R.roof.x1 || R.px < R.roof.x0)) { R.roof = null; R.ranOff = R.t; }
    if (R.rough && !R.roof && !R.teth && R.vy < 0 && R.vx > 0) {   // just short of the next roof: she gets a foot on the edge and is up
      const q = R.blds.find(z => z.thin && !z.top && z.x0 >= ox && z.x0 < R.px + 0.5), up = q ? roofY(q, q.x0 + 0.3) - R.py : 0; if (up > 0 && up < 4.5) { R.py += 0.1; R.vy = Math.sqrt(2 * SWING.G * DOWNTOWN.HEAVY.G * (up + 0.5)); R.jumpT = 0.3; if (!R.attract) { sfx.touch(0.5); buzz(8); } } }
    if (b && b.hall && R.py < b.h && fallEnds(R)) { R.py = Math.max(R.py, b.h - 1); swingFall(R, b.wave ? WAVE_WHY : HALL_WHY); R.fell.floor = R.py; return; }   // a market hall: that is the end of the try
    if (b && !(R.rough && R.roof === b) && (R.py < top || b.at && R.roof === b)) {
      if (oy >= top - 0.25 || R.roof === b) {
        if (!R.roof && R.vy < -6) R.dust = { x: R.px, y: top, t: 0, k: Math.min(1, -R.vy / 20) };
        if (!R.roof && !R.attract && !R.roofTip && !R.tut && tipOnce("roof")) { R.roofTip = true; if (R.rough) runMsg("Tap to jump", "Hold longer to jump higher", 1.8); else runMsg("Tap to jump", save.settings.tapMode ? "Then tap to grab the bright lantern" : "Then hold to grab the bright lantern", 1.6); }
        if (b.ground && R.roof !== b) { if (!R.inv) swingHit(R, "You fell to the street"); R.streetT = 4; if (!R.attract && !R.over) runMsg("Hold to throw your line", "", 2); if (R.over) return; }
        if (!R.roof && R.vy < -3) { const f = Math.min(1, -R.vy / 26); if (R.vy < -14) R.kick = 0.25 + 0.3 * f; if (!R.attract) { sfx.touch(f); if (f > 0.3) buzz(Math.round(6 + 16 * f)); } }
        if (!R.roof && R.vy < -8) swingFx(R, "land", R.px, top + 0.2);
        R.py = top; if (R.vy < 0) R.vy = 0; R.roof = b; R.teth = null; R.spinV = 0; if (!R.streets || R.rough) R.dashes = 1; if (R.town && R.ranAt !== R.grabs) { R.ranAt = R.grabs; R.idle = 0; }   // she lands running, and has a moment to go on
        if (R.jumpBuf != null) { const go2 = R.t - R.jumpBuf < 0.25 && !b.pad; R.jumpBuf = null; if (go2) { R.roof = null; R.py += 0.1; R.vy = R.rough ? DIVE.LEAP : DIVE.HOP; if (R.rough) R.leapT = 0; R.jumpT = 0.3; if (!R.attract) sfx.jump(); } }
        if (b.pad) { R.roof = null; R.vy = 24; R.vx = Math.max(R.vx, 14 * go); R.padT = 0.5; b.padHit = R.t; R.bursts.push({ x: R.px, y: b.h, t: 0, c: 0xff5ad2, big: true }); if (!R.attract) { sfx.jump(); buzz(12); if (!R.padMsg) { R.padMsg = true; runBonus("Boing! Neon pad", 0, R.dist + 2, R.x); } } }
      } else if (ox < b.x0) {
        // Wall run: up the wall and over the top.
        // (The long roof of a roof run is the only way on there, so she runs all the way up to it.)
        // That only works close to the edge: lower than that she has fallen between the buildings.
        if (fallEnds(R) && (!R.teth || R.streets) && b.h - R.py > (b.run ? SWING.EDGE_RUN : SWING.EDGE) + (R.assist || 0) * 10) { R.px = b.x0 - 0.5; swingFall(R, WALL_WHY, b.x0); return; }
        R.px = b.x0 - 0.35; R.vx = Math.max(3 * go, R.vx * 0.3); R.vy = Math.max(R.vy, b.run ? 20 : 15); if (b.run) { R.vx = 9; R.wallRun = 0.1; R.idle = 0; } R.teth = null; R.shake = 0.25; R.wallT = 0.4;
        if (!R.attract && !R.wallMsg && tipOnce("wall")) { R.wallMsg = true;  }
      }
      else { R.py = b.h; R.vy = Math.max(R.vy, 0); R.roof = b; }
    }
    if (R.roof) { const up = roofY(R.roof, R.px) - R.py; R.py += R.rough ? Math.max(-9 * h, Math.min(9 * h, up)) : up; if (R.rough) R.vy = 0; R.vx = Math.max(R.vx * (1 - ((R.roof.run ? 0.06 : 0.15) + 2.6 * (1 - go)) * h), (R.roof.run ? R.rough ? 13 : 15 : 9) * go); }
    // The street.
    if (R.py < (R.tide || 0) + 0.4 && fallEnds(R)) { swingFall(R, runnerTheme(R.px).water ? WET_WHY : R.streets ? STREET_WHY : FELL_WHY); return; }
    if (R.py < (R.tide || 0) + 0.4 && runnerTheme(R.px).water && !R.attract) {
      // The harbour: you splash into the water instead of hitting the street. No heart lost, but it
      // drags your speed down and costs Flow; you bob back up.
      R.py = (R.tide || 0) + 0.4; R.vy = 17; R.vx = Math.max(6 * go, R.vx * 0.55); R.teth = null; R.flow = Math.max(0, R.flow - 0.35); R.combo = 0; R.pChain = 0;
      R.splash = { x: R.px, y: R.tide || 0, t: 0 }; R.shake = 0.35; R.bursts.push({ x: R.px, y: (R.tide || 0) + 0.5, t: 0, c: 0x7fd8ff, big: true });
      if (!R.wetMsg && tipOnce("splash")) { R.wetMsg = true; runMsg("The water slows you", "Stay up high.", 1.4); } sfx.land(); buzz(10);
    }
    else if (R.py < 0.4 && !R.rough) {
      const slow = !R.attract && !R.free && !R.gentle && R.stageInfo && (R.stageInfo.daily || R.stageInfo.n >= 4);   // from stage 4 the street costs you your speed
      if (slow) { R.vx *= SWING.STREET; R.pace = Math.max(0, (R.pace || 0) - 2); }
      R.py = 0.4; R.vy = R.streets ? 32 : 21.5; R.vx = Math.max(R.vx, (slow ? 8 : 10) * go); R.teth = null; R.flow = Math.max(0, R.flow - 0.3);
      if (!R.tut && (R.town || R.streetT > 0 || (R.stageInfo && (R.stageInfo.daily || R.stageInfo.n >= 8)))) swingHit(R, "Too close to the street"); else if (!R.attract) { if (R.anchors.some(a => !a.broken && a.x > R.px && a.x < R.px + 20)) runMsg("Grab a light before you land again", "", 1.2); sfx.land(); }
      R.streetT = 4;
    }
  }
  // Passing under the lantern: the line takes your weight (once a swing).
  if (R.teth && R.caught && R.creakN !== R.grabs && R.px >= R.teth.x && R.vx > 14) { R.creakN = R.grabs; if (!R.attract) { sfx.creak(Math.min(1, (R.vx - 14) / 18)); buzz(5); } }
  if (R.cleared && R.stageLen && R.clearAt != null) homeStep(R);
  R.spinV *= R.teth || R.roof ? 0.8 : 0.995; R.spin += R.spinV * dt; R.flipT = Math.max(0, (R.flipT || 0) - dt);
  R.phase += dt * Math.max(4, R.vx) * 0.8;
  R.v = Math.hypot(R.vx, R.vy); R.speed = R.v * RUN.M;
  // Stages: the clock, your path (for ghosts), and the finish gate.
  if (R.stageLen) {
    if (R.px > (R.pxHi || 0)) R.pxHi = R.px;   // progress shown is the furthest reached, so a swing back doesn't lower it
    if (!R.cleared) { R.stageT += dt; R.traceT += dt; while (R.traceT >= 0.1) { R.traceT -= 0.1; R.trace.push([R.px, R.py]); } }
    if (!R.cleared && !R.over && R.px >= R.stageLen) stageClear(R);
    /* Racing splits against the ghost (your best, or a friend's): at each fifth of the course, how far ahead or behind you are. */
    if (R.ghostTrace && !R.attract && !R.cleared && !R.over && !R.cpUsed) { const sp = Math.floor(R.px / R.stageLen * 5);
      if (sp >= 1 && sp <= 4 && sp > (R.splitN || 0)) { R.splitN = sp; const gt = stageGhostTimeAt(R.ghostTrace, sp * R.stageLen / 5);
        if (gt != null) { const d = R.stageT - gt; R.split = { d, t: R.t, n: sp }; if (d < 0) { sfx.star(Math.min(2, sp - 1)); buzz(8); } } } }
    // Passing your best: the moment you go further than ever on this stage.
    if (!R.passedBest && !R.attract && !R.cpUsed && !R.stageInfo.daily && !R.cleared) { const bp = ((stageSave().pct || {})[R.stage] || 0); if (bp >= 10 && R.px / R.stageLen * 100 > bp) { R.passedBest = true; R.bestFlash = 1; runMsg("Further than ever", "", 1.3, true); sfx.star(1); buzz(15); R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: 0xff9ac8, big: true }); } }
    // The halfway lantern on long stages: fall after it and you can start again from here.
    if (!R.cp && !R.attract && !R.rush && !R.stageInfo.daily && R.stageLen >= 780 && R.px > R.stageLen * 0.5 && !R.over) { R.cp = { x: R.stageLen * 0.5, t: R.stageT, sea: R.sea ? { hits: R.sea.boat.hits, lit: R.sea.rocks.map(k => k.lit != null) } : null }; R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: 0x8be9ff, big: true }); runMsg("Halfway", "If you fall now, you can start again from here.", 1.6, true); sfx.clear(); }
  }
  R.dist = Math.max(R.dist, Math.max(0, R.px) * RUN.M);
  R.x = 200; R.tilt = 0;
  const m = runnerM();
  // Ahead: keep the skyline coming; behind: forget it.
  swingGen(R, R.px + 160);
  const cut = R.px - 80;
  R.anchors = R.anchors.filter(a => a.x > cut || a === R.teth); R.blds = R.blds.filter(b => b.x1 > cut);
  R.motes = R.motes.filter(c => !c.gone && c.x > cut); R.haz = R.haz.filter(z => (z.x1 ?? z.x) > cut); R.ups = R.ups.filter(u => !u.got && u.x > cut);
  // The darkness behind you.
  const surge = R.ev && R.ev.kind === "surge";
  if (R.streets) R.darkX = R.px - 200; else if (!R.cleared && !R.free) R.darkX += (R.stageLen ? R.stageInfo.pace * (R.stageInfo.boss && R.ev && R.ev.kind === "heart" ? (R.bossK === 5 ? 1.35 : R.bossK ? 1.2 : 1) : 1) * (R.mod === "fast" ? 1.3 : 1) : Math.min(14, 4 + Math.max(0, m - 80) * 0.0035)) * (surge ? 1.6 : 1) * (weekEvent().id === "shadow" ? 1.2 : 1) * (R.tut ? 0 : 1) * (1 - (R.assist || 0)) * (R.stage > 10 ? 1 - 0.12 * Math.min(2, R.hitsTaken || 0) : 1) * dt;   // past stage 10 it gives a hurt player a little room
  R.darkX = Math.max(R.darkX, R.px - (R.stageLen ? R.stageInfo.leash : 60));
  if (R.gentle) R.darkX = Math.min(R.darkX, R.px - (R.ev && R.ev.kind === "heart" ? 9 : 60));   // it keeps its distance; at a district's last window it is seen, and no more
  if (R.px < R.darkX + 1 && !R.attract && !R.cleared && !R.free) { R.darkX = R.px - 38; swingHit(R, "The dark caught you"); R.vx = Math.max(R.vx, 16); R.vy = Math.max(R.vy, 10); }
  // Buildings light back up as you pass.
  for (const b of R.blds) if (b.litT >= 0) b.litT += dt;
  if (R.town) DOWNTOWN.tick(R, dt);
  if (R.streets) diveLight(R, dt); else for (const b of R.blds) if (b.litT < 0 && R.px > b.x0 - 3) { b.litT = 0; R.lit++; if (!R.stageInfo && !R.attract && R.weekBest > 0 && R.lit === R.weekBest + 1) { runMsg("Your best this week", "", 1.6, true); sfx.star(2); R.bursts.push({ x: R.px, y: R.py + 1, t: 0, c: 0xffd25a, big: true }); } if (!R.attract) { runMission("free", R.lit); progressEvent("free"); if (!b.tree) sfx.wake(R.lit); } }
  // Lights.
  const mag = R.power && R.power.kind === "magnet";
  for (const c of R.motes) {
    if (c.got) { c.t += dt; if (c.t > 0.35) c.gone = true; continue; }
    const d = Math.hypot(c.x - R.px, c.y - R.py - 0.9);
    if ((mag || R.od > 0) && d < 9 + runUpg("magnet") * 2) { c.x += (R.px - c.x) * Math.min(1, dt * 8); c.y += (R.py + 0.9 - c.y) * Math.min(1, dt * 8); }
    if (d < 1.8 || comet && d < 3) {
      c.got = true; c.t = 0; swingFx(R, "light", c.x, c.y); if (R.stageLen) R.motesGot++; { const w = (c.v || 1) * (weekEvent().id === "gold" ? 2 : 1) * (R.od > 0 ? 2 : 1) * (R.outage ? 2 : 1) * (R.mod === "fast" ? 2 : 1); R.lights += w; if (!R.attract) progressEvent("lights", w); } swingFlow(R, 0.022 * (c.v || 1));
      R.combo++; R.comboT = 2; R.comboBest = Math.max(R.comboBest, R.combo);
      if (runnerPerk("Nova") && R.combo % 10 === 0) { R.lights += 5; runBonus("+5 ✦", 0, R.dist + 2, R.x); }
      if (!R.attract) { sfx.coin(R.combo); runMission("lights", R.lights); }
    }
  }
  // Boss twists that move: the Lantern Thief's shards drift; the Rising Tide climbs.
  if (R.bossK === 1) for (const u of R.ups) if (u.kind === "shard" && !u.got) { u.bx ??= u.x; u.by ??= u.y; u.x = u.bx + Math.sin(R.t * 0.9 + u.bx) * 5; u.y = u.by + Math.cos(R.t * 1.3 + u.bx) * 3; }
  if (R.bossK === 2 && !R.cleared) R.tide = Math.min(9, (R.stageT || 0) * 0.22);
  // Power-ups and letters.
  for (const u of R.ups) if (!u.got && Math.hypot(u.x - R.px, u.y - R.py - 0.9) < 2) {
    u.got = true;
    if (u.kind === "shard") {
      if (!R.ev || R.ev.kind !== "heart") continue;
      R.ev.hits++; R.darkX -= 18; R.bursts.push({ x: u.x, y: u.y, t: 0, c: 0xb08cff, big: true }); swingFlow(R, 0.2); sfx.flip(); buzz(20); swingFx(R, "shard", u.x, u.y);
      if (R.ev.hits >= 3) { runBonus("The Heart breaks! +60 ✦", 60, R.dist + 2, R.x); swingFx(R, "heartbreak", u.x, u.y); buzz([30, 40, 60]); R.fireworks.push({ t: 0, seed: Math.random() }); R.darkX = R.px - 70; R.ev = null; R.nextEv = runnerM() + 300; sfx.unlock(); progressEvent("boss"); }
      else runMsg(`Shard ${R.ev.hits} of 3`, "", 1.2, true);
      continue;
    }
    if (u.kind === "letter") {
      R.letterOut = false; if (R.attract) continue;
      const hs = huntState(); hs.got += u.ch; persist(); sfx.unlock();
      if (hs.got.length >= HUNT.length) { save.glow = (save.glow || 0) + 250; persist(); runMsg("You found all of LIGHT", "There are new letters tomorrow.", 2.6, true); }
      else runMsg(`The letter ${u.ch}`, `${hs.got}${"·".repeat(HUNT.length - hs.got.length)}  find LIGHT today`, 2, true);
      continue;
    }
    R.power = { kind: u.kind, t: RUNNER_POWERS[u.kind].dur * (1 + runUpg("song") * 0.2) }; R.happy = 1;
    if (!R.attract) { sfx.power(); buzz(15); swingFx(R, "power", u.x, u.y); runMsg(RUNNER_POWERS[u.kind].name, { magnet: "Lights fly to you", shield: "It takes one hit for you", comet: "Blaze across the sky" }[u.kind], 1.6, true); }
  }
  // Boost rings.
  for (const b of R.boosts) if (!b.got && Math.hypot(b.x - R.px, b.y - R.py - 0.9) < b.r + 0.4) {
    b.got = true; b.t = 0; R.vx = Math.min(SWING.MAXV, R.vx + 6); R.vy += 2; R.lights += 3; swingFlow(R, 0.12); R.ringT = 0.35;
    R.combo++; R.comboT = 2; R.comboBest = Math.max(R.comboBest, R.combo);
    R.bursts.push({ x: b.x, y: b.y, t: 0, c: 0x7ff0ff, big: true });
    if (!R.attract) { runBonus("Ring! +3 ✦", 0, R.dist + 2, R.x); sfx.perfect(2); buzz(10); }
  }
  for (const b of R.boosts) if (b.got) b.t += dt;
  R.boosts = R.boosts.filter(b => b.x > R.px - 60 && (!b.got || b.t < 0.6)); R.winds = R.winds.filter(w => w.x1 > R.px - 60); R.ringT = Math.max(0, R.ringT - dt);
  // Hazards: live wires and drones.
  for (const z of R.haz) {
    if (z.kind === "wire") { if (R.px > z.x0 && R.px < z.x1 && R.py < z.y + 0.4 && R.py + 1.7 > z.y && !comet) { z.hit = true; swingHit(R, WIRE_WHY); }
      /* Skim a live wire without touching it (just over, or just under): a close call once you're past. */
      else if (R.px > z.x0 && R.px < z.x1 && ((R.py >= z.y + 0.4 && R.py < z.y + 1.5) || (R.py + 1.7 <= z.y && R.py + 1.7 > z.y - 1.1))) { if (!z.skim) R.flinchT = 0.44; z.skim = true; }
      /* Paid out once you're past the wire, and only if it never touched you. */
      if (z.skim && !z.near && !z.hit && !R.attract && R.px >= z.x1) { z.near = true; progressEvent("near"); R.nearN = (R.nearN || 0) + 1; runBonus("Close call! +2 ✦", 2, R.dist + 2, R.x); sfx.close(); R.slowT = 0.3; } }
    else if (z.kind === "drone" && !z.dead) {
      z.y = z.y0 + Math.sin(R.t * 1.4 + z.ph) * z.amp; const d = Math.hypot(z.x - R.px, z.y - R.py - 0.9);
      // Warning: will you meet in the next 0.8 s? (where you'd be, flying straight; where it will be)
      if (Math.abs(z.x - R.px) < 25) { let w = false; for (let k = 1; k <= 8 && !w; k++) { const tt = k * 0.1, zy = z.y0 + Math.sin((R.t + tt) * 1.4 + z.ph) * z.amp;
        // Two guesses: flying free from here, and staying on the rope; either one meeting the drone warns.
        const fx = R.px + R.vx * tt, fy = R.py + 0.9 + R.vy * tt - SWING.G * (R.mod === "moon" ? 0.72 : 1) * tt * tt / 2; if (Math.hypot(z.x - fx, zy - fy) < 2.2) w = true;
        if (R.teth && !w) { const ax = R.teth.x, ay = R.teth.y, dx = R.px - ax, dy = R.py - ay, rr = Math.hypot(dx, dy) || 1, om = (dx * R.vy - dy * R.vx) / (rr * rr), th = Math.atan2(dy, dx) + om * tt; if (Math.hypot(z.x - (ax + Math.cos(th) * rr), zy - (ay + Math.sin(th) * rr + 0.9)) < 2.2) w = true; } } z.warn = w ? Math.min(1, (z.warn || 0) + dt * 8) : Math.max(0, (z.warn || 0) - dt * 4); }
      // A drone that hits you breaks apart: one hit per drone, never the same one twice.
      if (d < 1.2 && !comet) { z.hit = true; if (!(R.inv > 0)) { z.dead = true; R.bursts.push({ x: z.x, y: z.y, t: 0, c: 0xff2b4a, big: true }); } swingHit(R, "A night bird hit you"); }
      else if (d < 3.5) { if (!z.skim) R.flinchT = 0.44; z.skim = true; }
      /* A close call is paid once you're past the drone, and only if it never hit you. */
      if (z.skim && !z.near && !z.hit && !z.dead && !R.attract && R.px > z.x + 2) { z.near = true; progressEvent("near"); R.nearN = (R.nearN || 0) + 1; runBonus("Close call! +2 ✦", 2, R.dist + 2, R.x); sfx.close(); R.slowT = 0.3; buzz(12); R.kick = Math.max(R.kick || 0, 0.25); }
    }
  }
  // The first run teaches by doing: let go, then hold.
  // Lesson 1: wait for the swing to come up, then let go (time slows right at that moment, and only then).
  // The city waits until a finger is down, swings slowly while it is held, and only lets go at the right moment.
  if (R.tut === 1) {
    const a = R.teth, tm = save.settings.tapMode, held = tm || R.tutHeld; R.tutNow = !!(held && a && R.px > a.x + 1 && R.vx > 0 && R.vy > R.vx * 0.3);
    if (!a) { R.slow = 1; R.tutText = ""; } else if (!held) { R.slow = 0.02; R.tutText = "Hold"; } else if (R.tutNow) { R.slow = 0.2; R.tutText = tm ? "Tap now" : "Let go"; } else { R.slow = 0.6; R.tutText = tm ? "Wait for the swing up" : "Keep holding"; }
  }
  // Lesson 2: hold to grab the bright lantern (slows while you fall, so there is time to read it).
  else if (R.tut === 2) { R.tutText = R.teth ? "" : save.settings.tapMode ? "Tap to catch the next lantern" : "Hold to catch the next lantern"; R.slow = !R.teth && R.vy < 0 ? 0.35 : 0.8; }
  // Lesson 3: keep holding to reel in (the rope shortens, you speed up), then let go.
  else if (R.tut === 3) { R.slow = 1; R.tutText = R.teth ? (R.L > SWING.LMIN + 1 ? (save.settings.tapMode ? "Stay on to reel in" : "Keep holding to reel in") : save.settings.tapMode ? "Tap to let go as you swing up" : "Let go as you swing up") : ""; }
  else { R.slow = R.slowT > 0 ? 0.55 : 1; }
  R.slowT = Math.max(0, R.slowT - dt * 2);
  // Events: a light shower, a surge of darkness.
  if (!R.attract && !R.tut) {
    if (!R.ev && m > R.nextEv && m % RUN.BIOME_M < RUN.BIOME_M - 130) { const kind = (R.evN = (R.evN || 0) + 1) % 2 ? "shower" : "surge"; R.ev = { kind, t: kind === "shower" ? 8 : 10 }; runMsg(...(kind === "shower" ? ["A shower of sparks", "Catch them as they fall."] : ["The dark surges", "Swing faster."]), 2.2, true); sfx.power(); }
    if (R.ev) {
      R.ev.t -= dt;
      if (R.ev.kind === "shower" && Math.random() < dt * 9) R.motes.push({ x: R.px + 8 + Math.random() * 22, y: R.py + 10 + Math.random() * 8, fall: 4 + Math.random() * 3, line: -1 });
      if (R.ev.kind === "heart") R.darkX += (R.stageInfo && R.stageInfo.n === 10 ? 0.5 : 4.5) * dt;   // the first finale is only a little faster than stage 9, not a wall
      if (R.ev.t <= 0) { if (R.ev.kind === "heart") runMsg("The Heart slips away…", "", 1.6); if (R.ev.kind === "surge") runBonus("Outran it! +20 ✦", 20, R.dist + 2, R.x); R.ev = null; R.nextEv = m + 500 + Math.floor(runR() * 250); }
    }
  }
  for (const c of R.motes) if (c.fall && !c.got) c.y -= c.fall * dt;
  if (R.daily) R.rec[Math.floor(Math.max(0, R.px))] = Math.round(R.py);
  if (!R.attract) runMission("nohit", Math.floor(m - (R.hitAt || 0)));
  const bb = Math.floor(m / RUN.BIOME_M);
  if (bb !== R.biome && !R.stageLen) {
    R.biome = bb; R.banner = 3;
    if (!R.attract) { runMission("biome", bb + 1); const st = SWING_STORY[bb % SWING_STORY.length]; runMsg(st[0], st[1], 3.6); }
  }
  // The Heart of the Dark: near the end of every district it comes for you. Grab its three shards.
  if (!R.stageLen && !R.attract && !R.free && !R.tut && !R.ev && m % RUN.BIOME_M > RUN.BIOME_M - 110 && !(R.hearted || (R.hearted = {}))[bb] && m > 200) {
    R.hearted[bb] = true; R.ev = { kind: "heart", t: 22, hits: 0 };
    // Three shards ahead, always: on swing arcs where there are anchors, at a reachable height otherwise.
    const ahead = R.anchors.filter(a => a.x > R.px + 8).slice(0, 7);
    for (let q = 0; q < 3; q++) { const a = ahead[q * 2], b2 = ahead[q * 2 + 1]; R.ups.push(a && b2 ? { x: (a.x + b2.x) / 2, y: (a.y + b2.y) / 2 - 10, kind: "shard" } : { x: R.px + 24 + q * 26, y: 24 + runR() * 6, kind: "shard" }); }
    runMsg("The heart of the dark", "Grab its three shards to break it.", 2.6, true); sfx.power(); buzz([30, 40, 30]);
  }
  if (!R.attract) runMission("dist", Math.floor(m));
  if (!R.stageLen && m >= R.nextMile) { R.nextMile += 500; R.fireworks.push({ t: 0, seed: Math.random() }); if (!R.attract) { runMsg(`${Math.floor(m)} metres`, "", 1.8, true); sfx.unlock(); } }
  for (const f of R.fireworks) f.t += dt; R.fireworks = R.fireworks.filter(f => f.t < 3);
  if (!R.attract) { const boss = R.stageInfo && R.stageInfo.boss || (R.ev && R.ev.kind === "heart"); music.intensity = boss ? 1 : Math.min(1, (R.v - 10) / 22); music.layers = R.od > 0 || boss ? 3 : 2; if (R.over) music.grow = 0; else music.grow = R.cleared ? 1 : R.tune || 0; }
  if (!R.attract) swingFlowHud(R);
  if (!R.attract && Math.floor(R.t * 4) !== Math.floor((R.t - dt) * 4)) runHud();
}

// The title screen swings by itself.
function runnerAuto() {
  const R = run;
  if (R.teth) {
    // Let go swinging forward and up (the Perfect window), or quickly off a crumbling anchor.
    const ang = Math.atan2(R.vy, R.vx) * 180 / Math.PI, [lo, hi] = perfectWindow(R);
    if ((R.px > R.teth.x && R.vx > 4 && ang > lo + 1 && ang < hi + 25) || (R.px > R.teth.x + 2 && R.vy > 0 && R.vy > R.vx * 1.4) || (R.teth.type === "crumble" && R.tethT > 1.6) || (R.tethT > 0.8 && Math.hypot(R.vx, R.vy) < 5)) swingHold(false);
  } else if (!R.hold && R.aimOk && (R.vy < 1 || R.roof || R.py < 16)) swingHold(true);
  else if (R.roof && !R.hold && R.px > R.roof.x1 - 5) swingHold(true);   // jump off the edge of a roof
}
