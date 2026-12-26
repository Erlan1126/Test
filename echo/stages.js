// Stages: short courses (about 30–45 s) with a glowing finish gate, 1–3 stars and an instant
// retry. Every stage is the same course every time (a fixed seed), so you can learn it, race the
// ghost of your best run, and send a friend a link to race yours. A daily stage, the same for
// everyone each day. Endless stays as its own mode.
// Stars: ★ finish · ★★ let go of half your swings at a Good or Perfect moment · ★★★ catch 35% of the lights without a hit, under par time.
"use strict";

const STAGES_N = 60;
function stageInfo(n) {
  const daily = n === 0, k = daily ? 8 + (dayNumber() % 12) : n;
  // Par (for ★★★) is about the time of a test run that lets go near the right moment every swing.
  // Difficulty climbs the whole way: to 0.62 by stage 19, then slowly to 0.8 at the end (a fall ends the try now, so the top is lower than it was)
  // (it used to stop climbing at stage 19, so the second half of the game felt the same throughout).
  const len = Math.min(980, 400 + k * 20), hard = k <= 19 ? (k - 1) / 18 * 0.62 : Math.min(0.8, 0.62 + (k - 19) / 41 * 0.18);
  // How close the dark follows: far behind while you learn, then near enough by the first finale that a
  // few bad swings in a row let it reach you. (It used to trail so far back that nobody ever saw it.)
  // The later finales bring their own faster dark, so there it starts from further away.
  const big = !daily && n > 10 && n % 10 === 0, near = daily ? 0.6 : big ? 0 : n > 10 ? 0.6 : Math.max(0, Math.min(1, (n - 3) / 7)), leash = 60 - 34 * near, pace = 4 + hard * SWING.DARK + (n > 10 && !big ? 3 : 3.4) * near;
  // How far she can throw the line, against the 24 m of the first stages. This is what makes a stage hard: with a long
  // line any swing reaches the next lantern, with a short one you have to let go at the right moment. It tightens
  // from stage 5 to 11 and a little across each district, so its last window is its hardest. Stages 11 to 30 are the
  // tightest, because they are shorter; after that the longer way home does the rest.
  const c01 = q => Math.max(0, Math.min(1, q)), m = daily ? 14 : n, reach = m < 5 ? 1 - hard * 0.15 : 0.92 - (0.27 + 0.07 * c01((30 - m) / 10)) * c01((m - 5) / 6) - 0.02 * c01((m - 20) / 40) - 0.03 * ((m - 1) % 10) / 9;
  const sea = !daily && n === 22, rough = !daily && n === 2 && !!window.ROUGH, town = !daily && n === 1 || rough, dive = sea || !daily && n === 14;   // the Long Drop: see diveGen
  return { n, daily, dive, sea, town, rough, len: rough ? DOWNTOWN.ROUGH.len : town ? DOWNTOWN.LEN : len, hard, reach: dive || town ? 1.65 : reach, leash, pace, boss: !daily && n % 10 === 0, wind: !sea && !daily && n >= 22 && n % 3 === 1, par: len / (17.8 + hard * 1.6), theme: daily ? (k - 1) % 5 : Math.min(4, Math.floor((n - 1) / 10)), tower: !daily && n > 50, seed: daily ? dayNumber() * 7919 + 77 : n * 104729 + 13 };
}
function stageSave() {
  const S = save.stages || (save.stages = {});
  S.best = S.best || {}; S.ghosts = S.ghosts || {}; S.unlocked = S.unlocked || 1;
  // Level 14 was rebuilt: a best run from the old course can't race on the new one, and its time gives way to the first new win. Stars stay.
  if (!S.drop14) { S.drop14 = 1; delete S.ghosts[14]; if (S.best[14] && S.best[14].stars) S.best[14].calm = 1; }
  // So was level 22, the Harbour.
  // And level 1: carrying the boy home.
  if (!S.town1) { S.town1 = 1; delete S.ghosts[1]; if (S.best[1] && S.best[1].stars) S.best[1].calm = 1; }
  if (window.ROUGH) S.unlocked = Math.max(2, S.unlocked);   // the rough try-out can be opened at once
  if (!S.sea22) { S.sea22 = 1; delete S.ghosts[22]; if (S.best[22] && S.best[22].stars) S.best[22].calm = 1; }
  return S;
}
function stageNext() { const S = stageSave(); for (let n = 1; n <= S.unlocked; n++) if (!(S.best[n] && S.best[n].stars)) return n; return Math.min(STAGES_N, S.unlocked); }
const stageStars = n => ((stageSave().best[n] || {}).stars) || 0;
const starText = k => "★".repeat(k) + "☆".repeat(3 - k);

// ---------- The people: why you swing ----------
// The big lamp went out, and the city with it. At the end of each stage someone is waiting in a dark
// window; you bring the light back to them. Relight all 60 homes and dawn comes back to the city.
const STAGE_CHAPTERS = ["Downtown", "The Markets", "The Harbour", "The Arcade", "The Park", "The Tower"];
const STAGE_PEOPLE = [
  ["Mara", "Now she can read to her son again."], ["Old Tomas", "His radio plays the late-night jazz again."], ["Ines", "She finished her drawing by the window."],
  ["The twins", "Two night lights, two faces at the glass."], ["Mr. Okafor", "His bakery opens at four. It will today."], ["Lena", "She waves her phone light back at you."],
  ["Sami", "He was scared of the dark. Not tonight."], ["Grandma Rue", "Her knitting needles click again."], ["Theo", "He was halfway through his exam notes."],
  ["The night nurses", "The whole ward glows. They cheer at the windows."],
  ["Paco", "His fruit stall sparkles like a jewel box."], ["Yuki", "Her lanterns float up the alley, one by one."], ["Amir", "The spice smell and the light came back together."],
  ["Bea", "She counts the coins she couldn't see."], ["Little Juno", "Her goldfish is fine. She checked."], ["Mrs. Halloran", "She sings while she sweeps the stall."],
  ["Dev", "His food truck neon flickers, then holds."], ["Rosa", "Her flowers looked grey. Now they're red."], ["Kofi", "He fixed the old clock by your light."],
  ["The market singers", "Every stall lights up, row after row."],
  ["Captain Ide", "The lighthouse is turning again."], ["June", "She sees her father's boat coming in."], ["Rafa", "The fish market hums awake."],
  ["Signe", "She'd been waiting at the pier all night."], ["Bo", "His dog stopped howling at the water."], ["Mila", "She can see the stars on the water again."],
  ["Old Fenn", "He hasn't fished at night in years. He will now."], ["Pip", "His paper boat has a lamp on it now."], ["Esme", "The ferry horn blows, and she's on it."],
  ["The harbour crews", "Every crane lights up like a ship's mast."],
  ["Zed", "Game over? Not tonight. High score."], ["Luz", "The dance floor remembers its colours."], ["Ravi", "His pinball machine plays its little song."],
  ["Coco", "She won the claw machine on her first try."], ["Mo and Ari", "They finish their duet in the karaoke booth."], ["Ola", "The neon cat on her sign winks again."],
  ["Jun", "His arcade cabinet booted up first time."], ["Fifi", "She roller-skates in circles under the lights."], ["Ike", "The jukebox drops a coin all by itself."],
  ["The arcade crowd", "Every screen flashes INSERT COIN at once."],
  ["Wren", "The old oak lights up like a lantern."], ["Hugo", "He finds the bench where he proposed."], ["Tali", "Fireflies follow your light down the path."],
  ["Ms. Adeyemi", "She can finally see the chess board."], ["Kit", "His kite has a light on its tail now."], ["Noor", "The pond reflects the city back."],
  ["The Ellis family", "They finish their picnic at midnight."], ["Avi", "The carousel creaks and turns."], ["Hazel", "She plants a seed and watches it glow."],
  ["Everyone in the park", "The whole park glows like daybreak."],
  ["The lift operator", "The tower lift rises again."], ["Ada", "Her telescope finds the moon."], ["Basil", "The radio tower calls the city back."],
  ["Iris", "She opens every window on the top floor."], ["Mateo", "His drum echoes down the stairwell."], ["Sol", "The rooftop garden blooms in light."],
  ["Vera", "She saved the city's last lamp. She hands it to you."], ["Elio", "He sounds the tower horn for morning."], ["Anouk", "The clock face shines over every street."],
  ["The whole city", "Dawn. Every window is lit. You did this."],
];
// What each of them says to you at the window, stage by stage.
const STAGE_SAYS = [
  "I kept the kettle on. Just in case.", "You hear that? The late show is back on.", "Stay still a second. I’m drawing you.", "We weren’t scared. Well, she was.", "Bread at four. Come back hungry.",
  "I waved my phone at you. Did you see?", "I counted to a thousand, twice.", "I’ve been knitting by feel. It shows.", "Two chapters left. You may have saved me.", "The whole ward is at the glass. Look up.",
  "Take a mango. No, take two.", "I folded these for tonight. Watch them rise.", "You smell that? The cardamom woke up first.", "Eleven, twelve. All there. Thank you.", "I checked on the goldfish. He’s fine.",
  "I sing when I sweep. You’ll get used to it.", "The sign works! Mostly. It works mostly.", "They’re red. I’d forgotten how red.", "That clock hasn’t ticked since March.", "Give us a note and we’ll give you ten.",
  "She’s turning again. Every ship can see her.", "That’s my father’s boat. That one, there.", "Mind the ice. We open in an hour.", "I told them someone would come.", "He’s stopped howling. He likes you.",
  "The stars are back on the water.", "Forty years I’ve fished here. Never saw that.", "I put a lamp on it. Now it’s a ship.", "That’s my ferry. I can still make it.", "All cranes lit. Go on, take a bow.",
  "One more game. You’re the reason I can.", "Dance with me? Just the one song.", "Hear that tune? I fixed it myself.", "First try. I swear, first try.", "We never got to finish the last verse.",
  "The cat’s winking again. Good sign.", "It booted. It actually booted.", "Watch this. No hands.", "It’s playing our song and nobody paid.", "You just made a hundred people cheer.",
  "The old oak remembers you.", "I asked her on this very bench.", "The fireflies thought you were one of them.", "So that’s where my knight went.", "Look, it has a light on its tail now.",
  "The whole city is in the pond. See?", "We saved you a sandwich.", "It still turns. Slowly, but it turns.", "I planted something. Come back in spring.", "It’s midnight and it looks like morning.",
  "Going up. For the first time in weeks.", "There’s the moon. Come and look.", "This is the tower, calling everyone home.", "I’ve opened every window. Feel that?", "The stairs make a wonderful drum.",
  "It’s blooming at night. It never does that.", "I kept one lamp back. It was always yours.", "Hold on to something. This horn is loud.", "Look down. Every street has the time again.", "Look at that. You did this.",
];
// The daily stage: a different neighbour each day, the same one for everyone.
// Today's rule for the daily stage (the same for everyone, a different one each day).
// How each person looks in their window (matching their story); others get a look from their stage number.
const PEOPLE_LOOK = { "Mara": "bun", "Old Tomas": "hat", "Ines": "long", "The twins": "twins", "Sami": "child", "Grandma Rue": "elder", "Theo": "short", "Little Juno": "child", "Mrs. Halloran": "elder",
  "Captain Ide": "hat", "June": "long", "Pip": "child", "Old Fenn": "hat", "Kit": "child", "Hugo": "elder", "Mo and Ari": "couple", "The Ellis family": "group", "Ms. Adeyemi": "elder", "Hazel": "long", "Vera": "elder", "Elio": "child",
  "Hana": "bob", "Priya": "long", "Odette": "bun", "Ayla": "long", "Cleo": "curly", "Saoirse": "long", "Gus": "hat", "Mr. Duarte": "elder" };
const DAILY_MODS = [
  { id: "moon", name: "Moon day", text: "Lighter gravity: long, floaty jumps" },
  { id: "spring", name: "Spring day", text: "Half the lanterns throw you upward" },
  { id: "gold", name: "Gold rush", text: "Gold lanterns everywhere" },
  { id: "rings", name: "Ring day", text: "A boost ring in every gap" },
  { id: "fast", name: "Fast night", text: "The dark is faster, every light counts double" },
];
const dailyMod = () => DAILY_MODS[dayNumber() % DAILY_MODS.length];
const DAILY_PEOPLE = [["Felix", "He'd been holding a flashlight for hours."], ["Hana", "Her cat finally came out from under the bed."], ["Mr. Duarte", "He reads the letter he'd been saving."], ["Priya", "She can see her plants are okay."], ["Gus", "His model train circles the window again."], ["Odette", "She plays one more song on the piano."], ["Tariq", "He finds his daughter's lost earring."], ["Lou", "The kettle's on. Stay a minute?"], ["Ayla", "She writes the last page of her diary."], ["Bram", "His telescope points at you now."], ["Cleo", "She paints the sunrise from memory."], ["Nico", "His aquarium shimmers blue again."], ["Saoirse", "She reads her grandmother's recipe."], ["Wes", "He finally finds the light switch. It works."]];
const stagePerson = n => n === 0 ? DAILY_PEOPLE[dayNumber() % DAILY_PEOPLE.length] : STAGE_PEOPLE[(n - 1) % STAGE_PEOPLE.length];
const stageChapter = n => STAGE_CHAPTERS[Math.min(STAGE_CHAPTERS.length - 1, Math.floor((n - 1) / 10))];
// A name inside a sentence: "You brought light to the twins", not "to The twins".
if (window.ROUGH) STAGE_PEOPLE[1] = ["A rough try", "Run the roofs, jump the gaps, and light the dark lamps on your way."];
const midName = w => w.replace(/^The /, "the ");
const stageWaiting = n => { const w = stagePerson(n)[0]; return `${w} ${/^(The twins|The night nurses|The harbour crews|Mo and Ari)$/.test(w) ? "are" : "is"} waiting`; };
// The weekly outage: one district a week flickers (some anchors go dark for moments) but every light there counts double.
// Each district's chapter of the story, shown the first time you arrive there.
const CHAPTER_STORY = [
  "The big lamp is out, so someone has to light the streets by hand. It starts Downtown.",
  "The Markets were the last to go dark. Their lanterns are waiting.",
  "The Harbour's lights guided every ship home. Something below the water is listening.",
  "The Arcade has been quiet for too long. Make it loud again.",
  "The Park's old trees still remember the light. Dawn is close.",
  "The Tower holds the city's last lamp. Climb it, and bring back the dawn.",
];
// Your reward for lighting every home in a district: something to wear from that district.
const CHAPTER_REWARD = [["t", "Lamplight glow"], ["s", "Lantern string scarf"], ["b", "Lighthouse tether"], ["t", "Neon glow"], ["s", "Firefly trail scarf"], ["b", "Dawn tether"]];
function chapterRewardItem(c) { const k = CHAPTER_REWARD[c][0], list = { t: RUNNER_TOPS, s: RUNNER_SHOES, b: RUNNER_BOARDS }[k]; return [k, list.findIndex(it => it.reward === c)]; }
// Give every lit district its reward (also for saves from before rewards existed).
function grantChapterRewards(loud) {
  save.chapDone = save.chapDone || {};
  for (let c = 0; c < STAGE_CHAPTERS.length; c++) if (!save.chapDone[c] && distLit(c)) { save.chapDone[c] = 1; const [k, i] = chapterRewardItem(c); if (i >= 0) { runnerLook().own[k + i] = 1; } }
}
function showChapterIntro(c, go) {
  const el = $("chapIntro"); if (!el) { go(); return; }
  $("ciName").textContent = STAGE_CHAPTERS[c]; $("ciLine").textContent = CHAPTER_STORY[c]; el.hidden = false; sfx.unlock();
  SCENES.live($("chapCanvas"), (x, W, H) => SCENES.city(x, W, H, { d: c, warm: false }), () => !el.hidden);
  $("ciGo").onclick = e => { e.stopPropagation(); el.hidden = true; save.chapSeen = save.chapSeen || {}; save.chapSeen[c] = 1; persist(); go(); };
}
const outageDistrict = () => 1 + weekNumber() % (STAGE_CHAPTERS.length - 1);   // never Downtown: new players learn without it
const homesLit = () => Object.values(stageSave().best).filter(b => b && b.stars).length;
// Homes relit in one district (0 Downtown ... 5 the Tower): ten each.
const districtHomes = d => { const B = stageSave().best; let n = 0; for (let k = d * 10 + 1; k <= d * 10 + 10; k++) if (B[k] && B[k].stars) n++; return n; };

// ---------- Ghosts: a run's path, sampled every 0.1 s, packed small enough for a link ----------
function ghostEncode(trace) {
  const bytes = []; let px = 0, py = 0;
  for (const [x, y] of trace) { const dx = Math.max(-127, Math.min(127, Math.round((x - px) * 10))), dy = Math.max(-127, Math.min(127, Math.round((y - py) * 10))); px += dx / 10; py += dy / 10; bytes.push(dx & 255, dy & 255); }
  let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function ghostDecode(str) {
  try {
    const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/")), out = []; let x = 0, y = 0;
    for (let i = 0; i + 1 < bin.length; i += 2) { const dx = bin.charCodeAt(i), dy = bin.charCodeAt(i + 1); x += (dx > 127 ? dx - 256 : dx) / 10; y += (dy > 127 ? dy - 256 : dy) / 10; out.push([x, y]); }
    return out.length ? out : null;
  } catch (e) { return null; }
}
// Where a ghost is at time t (seconds into the stage).
/* When the ghost first got to x (seconds), for racing splits; null if it never did. */
function stageGhostTimeAt(tr, x) {
  if (!tr || tr.length < 2) return null;
  for (let i = 1; i < tr.length; i++) if (tr[i][0] >= x) { const a = tr[i - 1][0], b = tr[i][0]; return (i + (b > a ? Math.max(0, Math.min(1, (x - a) / (b - a))) : 0)) * 0.1; }   /* sample i was taken at (i + 1) × 0.1 s */
  return null;
}
function stageGhostAt(tr, t) {
  if (!tr || !tr.length) return null;
  const f = t / 0.1 - 1; if (f < 0) return [tr[0][0], tr[0][1]]; const i = Math.floor(f); if (i >= tr.length - 1) return null;   /* sample i was taken at (i + 1) × 0.1 s */
  const a = tr[i], b = tr[i + 1], k = f - i; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
// A friend's challenge from a link: ?st=<stage>&gt=<time>&g=<ghost>.
const stageRace = (() => {
  try { const q = new URLSearchParams(location.search), n = Number(q.get("st")), g = q.get("g"); if (!(n >= 0) || q.get("st") == null || !g) return null; if (n === 0 && Number(q.get("d")) !== dayNumber()) return null; const tr = ghostDecode(g); return tr ? { n, time: Number(q.get("gt")) || 0, trace: tr } : null; } catch (e) { return null; }
})();
const stageLink = (n, time, trace) => `${location.origin}${location.pathname}?st=${n}${n === 0 ? `&d=${dayNumber()}` : ""}&gt=${time.toFixed(1)}&g=${ghostEncode(trace)}`;   /* the daily course changes each day: the link says which */

// ---------- Playing a stage ----------
function startStage(n, opts = {}) {
  const S = stageSave(), info = stageInfo(n);
  if (!info.daily && n > S.unlocked && !opts.race && !opts.rush) return;
  const own = !info.daily && S.ghosts[n] && S.ghosts[n].v === 4 ? ghostDecode(S.ghosts[n].g) : info.daily && save.dailyStage && save.dailyStage.day === dayNumber() && save.dailyStage.g ? ghostDecode(save.dailyStage.g) : null;
  const race = opts.race || null;
  // Calm mode: the dark never catches you and nothing takes a light. Races and the boss rush are contests, so they stay as they are.
  const gentle = !!save.settings.gentle && !race && !opts.rush;
  // Arriving in a new district: its chapter card first.
  { const c = Math.floor((n - 1) / 10); if (!info.daily && !opts.cp && !opts.chapOk && !opts.rush && n % 10 === 1 && n > 1 && !((save.chapSeen || {})[c])) { $("stageCard").hidden = true; showChapterIntro(c, () => startStage(n, Object.assign({}, opts, { chapOk: true }))); return; } }
  // Attempts, like a level counter in a rhythm game: every try counts.
  if (!info.daily && !opts.race && !opts.rush) { S.att = S.att || {}; S.att[n] = (S.att[n] || 0) + 1; persist(); }
  $("stageCard").hidden = true;
  const attempt = !info.daily && S.att ? S.att[n] : 0;
  startRun({ stage: n, ghost: opts.cp || gentle ? null : race ? race.trace : own, ghostLabel: race ? "FRIEND" : own && !gentle ? "BEST" : "", raceTime: race ? race.time : 0 });
  if (run && run.stage === n) { run.attempt = opts.rush ? 0 : attempt; run.race = race; run.gentle = gentle; if (gentle) run.nohit = false;
    /* The ghost's finishing time, for the final split on the results card. */
    run.ghostTime = opts.cp || gentle ? null : race ? race.time || null : own ? (info.daily ? save.dailyStage.time : S.ghosts[n].t) || null : null; }
  // A helping hand: each time in a row you run out of light on a stage, the dark comes a little
  // slower on your next try (up to 28% after four; 40% on a boss). Clearing the stage resets it.
  // After three misses in a row, an extra heart too.
  if (run && run.stage === n && opts.rush) { const Q = opts.rush; run.rush = Q; run.hearts = Q.hearts; run.banner = 2.2; runMsg(`Boss rush · ${Q.i + 1} of ${Q.list.length}`, Q.i ? `${Q.hearts} heart${Q.hearts === 1 ? "" : "s"} left · ${Q.time.toFixed(1)} s so far` : "One set of hearts for every boss you've beaten", 2.6, true); }
  else if (run && run.stage === n && !info.daily && !race) { const f = (S.fails || {})[n] || 0; run.assist = Math.min(0.45, f * 0.09); if (f >= 3) { run.hearts++; run.extraHeart = true; } }
  if (runHud.c) runHud.c.hn = null;   /* hearts set above start as they are, without a break or pop-in animation */
  // Starting again from the halfway lantern: swing in from the anchor there, with the time you had.
  if (opts.cp && run && run.stage === n) {
    const R = run, cp = opts.cp; swingGen(R, cp.x + 220);
    const a = R.anchors.filter(q => !q.type && !q.tree && !q.broken && q.x >= cp.x - 2).sort((p, q) => p.x - q.x)[0];
    if (a) { R.px = a.x - 6; R.py = a.y - 8; R.vx = 12; R.vy = 0; R.teth = a; R.L = Math.hypot(6, 8); R.hold = true; }
    if (R.sea) HARBOUR.resume(R, cp);
    R.darkX = R.px - 55; R.stageT = cp.t; R.cpUsed = true; R.cp = cp; R.tut = 0; R.banner = 0; R.msgs.length = 0;
    for (const m of R.motes) if (m.x < R.px) m.skip = true;
    runMsg("From halfway", "", 1.4, true);
  }
}
// How many of your swings were let go at a Good or Perfect moment.
const timedShare = R => ((R.perfects || 0) + (R.goods || 0)) / Math.max(1, R.lets || 0);
function stageClear(R) {
  R.cleared = true; R.msgs.length = 0; R.clearAt = R.t; R.clearFrom = { x: R.px, y: R.py + 1.2 }; R.inv = 9; R.homeFly = homePlan(R);
  const total = Math.max(1, R.motesTotal), share = R.motesGot / total, time = R.stageT;
  const stars = R.cpUsed || R.gentle ? 1 : R.town ? 1 + (R.town.got >= 1 ? 1 : 0) + (R.town.got === 3 ? 1 : 0) : R.sea ? 1 + (R.sea.boat.hits <= 1 ? 1 : 0) + (R.sea.boat.hits === 0 ? 1 : 0) : R.streets ? 1 + (R.awake >= (R.streets.length - 1) / 2 ? 1 : 0) + (R.awake >= R.streets.length - 1 ? 1 : 0) : 1 + (timedShare(R) >= 0.5 ? 1 : 0) + (share >= 0.35 && R.hitsTaken === 0 && time <= R.stageInfo.par ? 1 : 0);
  R.stageStars = stars; R.stageTime = time;
  if (R.attract) return;
  if (R.rush) { rushCleared(R); return; }
  const S = stageSave(), n = R.stage, info = R.stageInfo;
  R.hadStars = !!(S.best[n] && S.best[n].stars); if (!R.hadStars && !info.daily) save.newLit = n;   // the city map celebrates it next time
  let newBest = false;
  if (info.daily) {
    const d = save.dailyStage && save.dailyStage.day === dayNumber() ? save.dailyStage : (save.dailyStage = { day: dayNumber() });
    if (R.gentle) { if (!d.time) { d.time = time; d.calm = 1; } } else if (!d.time || d.calm || time < d.time) { d.time = time; d.g = ghostEncode(R.trace); delete d.calm; newBest = true; } d.stars = Math.max(d.stars || 0, stars);
    streakTouch();
  } else {
    const b = S.best[n] || {};
    // A run from the halfway lantern relights the home, but doesn't set a best time or a ghost.
    // Calm mode is the same: one star, and its time gives way to the first ordinary run.
    const old = b.calm && !R.gentle ? 0 : b.time;
    S.best[n] = { stars: Math.max(b.stars || 0, stars), time: R.cpUsed || R.gentle ? old || time : old ? Math.min(old, time) : time }; if (R.gentle && (!b.time || b.calm)) S.best[n].calm = 1;
    // (v4: the letter hunt no longer moves the course; an older ghost or best time doesn't block saving a v4 ghost.)
    if (!R.cpUsed && !R.gentle && (!old || time < old || !(S.ghosts[n] && S.ghosts[n].v === 4))) { S.ghosts[n] = { v: 4, g: ghostEncode(R.trace), t: time }; newBest = true; }
    S.unlocked = Math.max(S.unlocked, Math.min(STAGES_N, n + 1));
    if (S.fails) delete S.fails[n];
  }
  R.newBest = newBest;
  if (!info.daily && n % 10 === 0 && !R.hadStars && rushBosses().length === 2) setTimeout(() => toast("<b>More ways to swing</b> is open. Find it at the end of the city map.", true), 2600);
  starRewards();
  save.glow = (save.glow || 0) + R.lights + stars * 10;
  const r = save.run || runSave(); r.xp = (r.xp || 0) + Math.round(R.lights + stars * 20);
  seasonGain(Math.round(stars * 15 + R.lights / 2));
  // The whole district lit: a reward to wear.
  if (!info.daily) grantChapterRewards(true);
  progressEvent("dist", Math.floor(R.px)); progressEvent("home"); progressEvent("stars", stars); if (info.daily) progressEvent("daily"); persist(); checkAchievements();
  sfx.unlock(); buzz([20, 40, 20]);
  if (!info.daily && n % 10 === 0) runMsg(`${stageChapter(n)} is lit again`, n === STAGES_N ? "Dawn has come back to the city" : `On to ${stageChapter(n + 1)}`, 2.6, true);
  else { /* the picture says it: their window is lit */ }
  if (R.town) return;   /* the boy goes in and her teacher taps: downtown.js opens the card */
  R.cardTO = setTimeout(() => { R.cardTO = null; if (run === R) showStageCard(true); }, (R.homeFly.tf + HOME.HOLD) * 1000);   /* only for this run, not one you started since */
}
function stageFail() {
  const R = run; if (!R || R.cleared) return; R.over = 0.001; R.failed = true; R.msgs.length = 0;
  // How far you got, and your best on this stage.
  if (!R.stageInfo.daily && !R.cpUsed && !R.raceTime && !R.rush) { const S = stageSave(), pct = Math.max(0, Math.min(99, Math.floor(Math.max(R.pxHi || 0, R.px) / R.stageLen * 100))); S.pct = S.pct || {}; R.failPct = pct; R.newBestPct = pct >= 10 && pct > (S.pct[R.stage] || 0); if (R.newBestPct) S.pct[R.stage] = pct; R.bestPct = S.pct[R.stage]; persist(); }
  if (!R.stageInfo.daily && !R.raceTime && !R.attract && !R.rush) { const S = stageSave(); S.fails = S.fails || {}; S.fails[R.stage] = (S.fails[R.stage] || 0) + 1; persist(); }
  if (R.rush) { musicStop(); sfx.fail(); R.rush.time += R.stageT || 0; R.rush.lights += R.lights; R.rush.perfects += R.perfects; setTimeout(() => { if (run === R) showRushCard(false); }, 650); return; }
  // A fall goes straight into the next try, from the halfway lantern if you reached it. Every third miss in a row stops for the card: a tip, and calm mode.
  if (R.fell && !R.raceTime && !R.stageInfo.daily && stageSave().fails[R.stage] % 3) {
    R.again = true; musicFall(); sfx.fall(); const n = R.stage, why = R.lastWhy;
    setTimeout(() => { if (run !== R) return; startStage(n, R.cp ? { cp: R.cp } : {}); const r = run; if (r === R) return; r.fadeIn = 1; r.banner = 0; r.msgs.length = 0; runMsg(why, R.cp ? "From halfway" : `Try ${r.attempt}`, 1.5, true); }, SWING.AGAIN * 1000);
    return;
  }
  musicStop(); sfx.fail();
  setTimeout(() => { if (run === R) showStageCard(false); }, 650);
}
// What to try next, by what took your last heart.
const FAIL_TIPS = {
  "The dark caught you": "Keep moving. Let go as you swing up, and tap in the air for one more push.",
  "A night bird hit you": "The night birds keep to their path. Wait for one to pass, or swing above it.",
  [WIRE_WHY]: "Live wires spark between the rooftops. Let go a little later to fly over them.",
  "Too close to the street": "Grab the next bright lantern before you fall too low.",
  [HALL_WHY]: "At a market, catch early and pass over it.",
  [STREET_WHY]: "Catch the next lantern a moment sooner.",
  [FELL_WHY]: "Hold the next lantern before you drop below the rooftops.",
  [WALL_WHY]: "Let go a little higher to clear the edge.",
  [WET_WHY]: "Hold the next lantern before you drop to the water.",
  "": "Grab each lantern early, and let go as you swing up.",
};
const WORD3 = ["No", "One", "Two", "Three"], starWords = k => `${WORD3[k]} star${k === 1 ? "" : "s"}`;
// The screen after a run: their window, lit or still dark, and (when it's lit) the sky you drew getting there.
function stageScene(view) {
  const R = run, el = $("stageCard"); el.dataset.view = view; if (el.dataset.live) return; el.dataset.live = "1";
  SCENES.live($("stScene"), (x, W, H, t) => { const o = { n: R.sceneN ?? R.stage, won: !!R.sceneWon, t, calm: !!save.settings.calm, pts: R.routeAll }; if (el.dataset.view === "sky") SCENES.sky(x, W, H, o); else SCENES.window(x, W, H, o); }, () => { const on = !el.hidden && run === R; if (!on) delete el.dataset.live; return on; });
}
function showStageCard(won) {
  const R = run; if (!R || !R.stage && R.stage !== 0) return;
  const info = R.stageInfo, n = info.n, who = stagePerson(n)[0], last = !info.daily && n === STAGES_N;
  R.sceneN = n; R.sceneWon = won; $("stTitle").textContent = won ? SCENES.homeLine(n) : SCENES.dark(n, true);
  $("stPerson").textContent = won ? SCENES.says(n) : FAIL_TIPS[R.lastWhy] || FAIL_TIPS[""];
  // A friend's race gets its result; nothing else is counted here.
  $("stNote").textContent = R.raceTime ? (won ? (R.stageTime < R.raceTime ? `You beat your friend by ${(R.raceTime - R.stageTime).toFixed(1)} seconds.` : `Your friend was ${(R.stageTime - R.raceTime).toFixed(1)} seconds faster.`) : "Your friend made it. Go again.") : "";
  const next = $("stNext"), on = won && !info.daily; next.textContent = on && last ? "Watch the dawn" : on ? `Next, ${midName(stagePerson(n + 1)[0])}` : won ? "Back to the city" : "Try again"; next.dataset.go = on && last ? "dawn" : on ? String(n + 1) : won ? "home" : String(n);
  const pts = R.routeAll || [], sky = won && pts.length >= 3; $("stSky").hidden = !sky; $("stRetry").hidden = !won; $("stFromCp").hidden = !!(won || !R.cp);
  if (sky) { $("skyTitle").textContent = `The way to ${midName(who)}`; $("skyCount").textContent = SCENES.count(pts.length); $("skyNote").textContent = `${starWords(R.stageStars)} of three, in ${R.stageTime.toFixed(1)} seconds${R.gentle ? ", in calm mode" : R.newBest && R.hadStars ? ", your fastest yet" : ""}.`; }
  const row = $("stStreet"); row.hidden = !R.streets; if (R.streets) streetRow(row, R, won);
  // Two misses in a row on this stage: calm mode is offered, once, quietly.
  $("stCalm").hidden = won || !!R.race || !!R.rush || !!R.gentle || info.daily || ((stageSave().fails || {})[n] || 0) < 2;
  $("stageCard").hidden = false; stageScene("window"); if (won) sfx.star(2);
  runHud();
}
// Your street as you left it: one house for each lantern, lit or still dark.
function streetRow(el, R, won) {
  if (R.town) { const N = { mitten: "his mitten", kite: "his kite", boat: "his paper boat" }, f = R.town.things.filter(o => o.got != null).map(o => N[o.k]), m = R.town.things.filter(o => o.got == null).map(o => N[o.k]), and = l => l.length > 2 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l.join(" and "); el.innerHTML = `<p>${!m.length ? "You found everything he dropped." : f.length ? `You found ${and(f)}. ${and(m).replace(/^h/, "H")} ${m.length > 1 ? "are" : "is"} still out there.` : "His mitten, his kite and his paper boat are still out there."}</p>`; return; }
  if (R.sea) { const K = R.sea.rocks, lit = K.filter(k => k.lit != null).length; el.innerHTML = `<div class="st-row" aria-hidden="true">${K.map((k, i) => `<i class="${k.lit != null ? "on" : ""}" style="height:${18 + (i * 7) % 11}px"></i>`).join("")}</div><p>${lit < K.length ? `You lit ${lit} of ${K.length} rocks.` : "You lit every rock. The boat came home without a scratch."}</p>`; return; }
  const S = R.streets.filter(q => q.n), on = S.filter(q => q.woke != null).length, dark = S.length - on;
  el.innerHTML = `<div class="st-row" aria-hidden="true">${S.map(q => `<i class="${q.woke != null ? "on" : ""}${q.hall ? " hall" : ""}" style="height:${q.hall ? 20 : 30 + (q.n * 7) % 13}px"></i>`).join("")}</div><p>${dark ? `You woke ${on} of ${S.length} streets.` : "You woke the whole street."}</p>`;
}
// The constellation card: the shape your run drew across the sky (every lantern you took hold of,
// joined by light) over the city you woke. Every run draws a different one, and it gives nothing
// away about the course, so it is safe to post anywhere.
function constellationCard(R, w = 720, h = 1280) { const pts = (R && R.routeAll) || []; return pts.length < 3 ? null : SCENES.skyCard(pts, R.stageInfo ? R.stageInfo.n : null, w, h); }
// Share: the constellation your run drew (or the best moment of the run), plus a link to race your ghost.
async function stageShare() {
  const R = run; if (!R) return;
  const info = R.stageInfo, url = R.trace && R.trace.length ? stageLink(info.n, R.stageTime || 0, R.trace) : location.href;
  const text = `I brought the light back to ${midName(stagePerson(info.n)[0])} in Rooftop Lantern. ${(R.stageTime || 0).toFixed(1)} seconds. Race me:`;
  try {
    const c = navigator.canShare ? constellationCard(R) : null;
    if (c) {
      const blob = await new Promise(res => c.toBlob(res, "image/jpeg", 0.92)), file = new File([blob], "rooftop-lantern.jpg", { type: "image/jpeg" });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: `${text} ${url}` }); return; }
    }
    if (navigator.share) { await navigator.share({ title: "Rooftop Lantern", text, url }); return; }
    await navigator.clipboard.writeText(`${text} ${url}`); toast("Link copied. Send it to a friend");
  } catch (e) {
    // Closing the share sheet is fine; anything else falls back to copying the link.
    if (e && e.name === "AbortError") return;
    try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Link copied. Send it to a friend"); } catch (e2) { toast("Sharing isn't available in this browser"); }
  }
}
// ---------- The stage map ----------
// ---------- The city map: six districts, ten homes each; a window lights up for everyone you reach ----------
let mapPick = null;
// A little window for the city map: whoever lives there, lit once you've brought them light.
const personWindow = (n, lit) => `<img class="pw${lit ? " lit" : ""}" src="${SCENES.thumb(n, lit)}" width="58" height="58" alt="">`;
function stagesHtml() {
  const S = stageSave(), d = save.dailyStage && save.dailyStage.day === dayNumber() ? save.dailyStage : null, lit = homesLit();
  const stars = Object.values(S.best).reduce((a, b) => a + (b.stars || 0), 0), nx = stageNext();
  if (mapPick == null || mapPick > S.unlocked) mapPick = nx;
  let h = `<li class="dawn"><span>${lit >= STAGES_N ? "Every window is lit. Dawn has come back." : `${lit} of ${STAGES_N} windows lit, and ${stars} of ${STAGES_N * 3} stars.`}</span><div class="dawn-bar"><i style="width:${(lit / STAGES_N * 100).toFixed(1)}%"></i></div></li>`;
  if (save.finaleSeen) h += `<li><span><b>The dawn</b><small>Watch every window light up again</small></span><button data-dawn="1">Watch</button></li>`;
  // Who lives in the building you picked.
  { const n = mapPick, b = S.best[n], [who, line] = stagePerson(n), done = b && b.stars;
    h += `<li class="map-pick">${personWindow(n, !!done)}<span><b>${done ? who : SCENES.dark(n)}</b><small>${done ? SCENES.says(n) : line && n % 10 === 0 ? "The last window in the district. Something guards it." : stageChapter(n)}</small>${done ? `<small>${starWords(b.stars)} of three, ${b.time.toFixed(1)} seconds</small>` : ""}</span><button data-stage="${n}">${done ? "Again" : "Go"}</button></li>`; }
  for (let c = 0; c < STAGE_CHAPTERS.length; c++) {
    let got = 0; for (let n = c * 10 + 1; n <= c * 10 + 10; n++) if (S.best[n] && S.best[n].stars) got++;
    const open = c * 10 + 1 <= S.unlocked;
    h += `<li class="district ${got === 10 ? "full" : ""} ${open ? "" : "shut"} ${c === outageDistrict() ? "outage" : ""}"><div class="dist-head"><b>${STAGE_CHAPTERS[c]}${c === outageDistrict() && open ? ` <em class="out-badge">flickering this week</em>` : ""}</b><span>${open ? `${got} of 10` : "Locked"}</span></div><div class="skyline">`;
    for (let n = c * 10 + 1; n <= c * 10 + 10; n++) {
      const b = S.best[n], locked = n > S.unlocked, r = seeded(n * 131)(), ht = n % 10 === 0 ? 100 : 54 + Math.round(r * 34);
      if (n % 10 === 6) h += `</div><div class="skyline">`;   // two short streets of five, so every home is easy to tap
      h += `<button class="bld${b && b.stars ? " lit" : ""}${locked ? " lock" : ""}${n === nx && !locked ? " next" : ""}${n === mapPick ? " sel" : ""}${n % 10 === 0 ? " boss" : ht < 66 ? " low" : ""}${n === save.newLit ? " fresh" : ""}" style="height:${ht}%" data-pick="${n}" ${locked ? "disabled" : ""} aria-label="Stage ${n}"><i></i><i></i><small>${n}</small></button>`;
    }
    h += `</div></li>`;
  }
  { const rb = rushBosses(), bt = rushBest(rb.length);
    h += `<li class="sec">More ways to swing</li><li class="${rb.length >= 2 ? "" : "locked"}"><span><b>Every boss, back to back</b><small>${rb.length >= 2 ? `${rb.length} in a row on one light${bt ? `. Your best is ${bt.toFixed(1)} seconds` : ""}` : "Opens after the second district"}</small></span>${rb.length >= 2 ? `<button data-rush="1">Play</button>` : ""}</li>`; }
  h += `<li class="sec">Today</li><li class="${d ? "won" : ""}"><span><b>${stageWaiting(0).replace(" waiting", d ? " got their light" : " waiting today")}</b><small>${d ? `${starWords(d.stars || 0)} of three, ${d.time.toFixed(1)} seconds` : "The same stage for everyone, new each day"}</small></span><button data-stage="0">${d ? "Again" : "Play"}</button></li>`;
  h += `<li><span><b>${endlessOpen() ? "Night shift" : "Free swing"}</b><small>${endlessOpen() ? "Light as many windows as you can before the dark" : "Nothing chasing you, nowhere to be"}</small></span><button data-night="1">Play</button></li>`;
  if (save.newLit) setTimeout(() => { save.newLit = 0; persist(); }, 4000);
  return h;
}
document.getElementById("shopList").addEventListener("click", e => {
  if (e.target.closest("button[data-rush]")) { $("sheet").hidden = true; if (screen === "title") { $("titleScreen").classList.add("launch"); setTimeout(startRush, 200); } else startRush(); return; }
  if (e.target.closest("button[data-night]")) { $("sheet").hidden = true; playNow(endlessOpen() ? {} : { free: true }); return; }
  if (e.target.closest("button[data-dawn]")) { $("sheet").hidden = true; playFinale(() => openSheet("stages")); return; }
  const pb = e.target.closest("button[data-pick]"); if (!pb) return;
  mapPick = Number(pb.dataset.pick); $("shopList").innerHTML = stagesHtml();
});
document.getElementById("shopList").addEventListener("click", e => {
  const b = e.target.closest("button[data-stage]"); if (!b) return;
  $("sheet").hidden = true; const n = Number(b.dataset.stage);
  if (screen === "title") { $("titleScreen").classList.add("launch"); setTimeout(() => startStage(n), 200); } else startStage(n);
});
document.getElementById("stNext").addEventListener("click", () => {
  const go = $("stNext").dataset.go;
  // The last window of a district brings someone new: meet them before going on.
  if (run && run.cleared && go !== "dawn") { const f = CAST.meet(true); if (f.length) { castReveal(f, () => $("stNext").click()); return; } }
  if (go === "home") { run = null; showTitle(); return; }
  if (go === "rush") { startRush(); return; }
  if (go === "dawn") { $("stageCard").hidden = true; playFinale(() => { const f = CAST.meet(true); run = null; showTitle(); if (f.length) castReveal(f, () => openSheet("stages")); else openSheet("stages"); }); return; }
  startStage(Number(go), run && run.race && go === String(run.stage) ? { race: run.race } : {});
});
document.getElementById("stRetry").addEventListener("click", () => run && startStage(run.stage, run.race ? { race: run.race } : {}));
document.getElementById("stStages").addEventListener("click", () => { $("stageCard").hidden = true; run = null; showTitle(); openSheet("stages"); });
document.getElementById("stShare").addEventListener("click", stageShare);
document.getElementById("stSky").addEventListener("click", () => stageScene("sky"));
document.getElementById("skyBack").addEventListener("click", () => stageScene("window"));
document.getElementById("stCalm").addEventListener("click", () => { if (!run) return; save.settings.gentle = true; persist(); toast("Calm mode is on. You can turn it off in Settings."); startStage(run.stage); });
document.getElementById("stFromCp").addEventListener("click", () => { if (run && run.cp) startStage(run.stage, { cp: run.cp }); });

// ---------- Boss rush: every boss you've beaten, back to back, on one set of hearts ----------
// Opens once two bosses are down. Each boss you beat gives one heart back (up to three); your
// best total time for each number of bosses is kept. No stars, ghosts or unlocks change here.
const rushBosses = () => { const S = stageSave(), l = []; for (let n = 10; n <= STAGES_N; n += 10) if (S.best[n] && S.best[n].stars) l.push(n); return l; };
const rushBest = k => ((save.rush || {}).best || {})[k] || 0;
function startRush() {
  const list = rushBosses(); if (list.length < 2) return;
  $("stageCard").hidden = true;
  startStage(list[0], { rush: { list, i: 0, hearts: 3, time: 0, lights: 0, perfects: 0 } });
}
function rushCleared(R) {
  const Q = R.rush; Q.time += R.stageTime; Q.lights += R.lights; Q.perfects += R.perfects; Q.i++; Q.hearts = Math.max(R.hearts, Math.min(3, R.hearts + 1));
  sfx.unlock(); buzz([20, 40, 20]);
  if (Q.i >= Q.list.length) { runMsg("Every one of them, beaten", "", 2.4, true); setTimeout(() => { if (run === R) showRushCard(true); }, 1300); return; }
  runMsg(`${Q.i} of ${Q.list.length}`, Q.hearts > R.hearts ? "Your light grows a little." : "", 1.8, true);
  setTimeout(() => { if (run === R && screen === "run") { startStage(Q.list[Q.i], { rush: Q }); if (document.hidden) runAutoPause(); } }, 1700);   /* (in the background: start paused) */
}
function showRushCard(won) {
  const R = run; if (!R || !R.rush) return;
  const Q = R.rush, n = Q.list.length, best = rushBest(n);
  let newBest = false;
  if (won) { save.rush = save.rush || { best: {} }; save.rush.best = save.rush.best || {}; if (!best || Q.time < best) { save.rush.best[n] = Q.time; newBest = true; } }
  save.glow = (save.glow || 0) + Q.i * 20 + Q.lights; save.rush = save.rush || { best: {} }; save.rush.most = Math.max(save.rush.most || 0, Q.i); persist();
  const at = won ? Q.list[n - 1] : Q.list[Q.i], foe = BOSSES[Math.min(5, Math.floor((at - 1) / 10))][0]; R.sceneN = at; R.sceneWon = won;
  $("stTitle").textContent = won ? "Every one of them, beaten." : `${foe} stopped you.`;
  $("stPerson").textContent = won ? `${Q.time.toFixed(1)} seconds, one after another${newBest && best ? ". Your fastest yet." : "."}` : `${Q.i} of ${n} beaten. Each one you beat gives some light back.`;
  $("stNote").textContent = !newBest && best ? `Your best for all ${n} is ${best.toFixed(1)} seconds.` : "";
  const next = $("stNext"); next.textContent = "Go again"; next.dataset.go = "rush"; $("stCalm").hidden = $("stRetry").hidden = $("stSky").hidden = $("stFromCp").hidden = true;
  $("stageCard").hidden = false; stageScene("window"); if (won) sfx.star(2);
  runHud();
}

// What's new on a stage: a short line the first time something appears.
// One new thing per early stage, so a new player learns one move at a time (bot playtest, Dec 2026:
// stage 1 used to throw rings, springs, gold, the sky route and power-ups at you in the first 20 s).
// Stage 1 is only hold and let go. The daily stage and the Night shift have everything.
// The first district is three ideas, each seen safely, then used again, then mixed: swinging (1-3), the high
// path and the sprung lanterns (4-6), torn lanterns (7-9), and stage 10 uses all of them. The rest waits for
// the later districts, so each new thing gets its own turn.
const STAGE_LEARN = { gold: 4, springs: 5, crumble: 7, rings: 6, wires: 13, powers: 15, letters: 15, drift: 16, drones: 18 };
const stageTeaches = (R, k) => !R.stageInfo || R.stageInfo.daily || R.stageInfo.n >= (STAGE_LEARN[k] || 1);
const STAGE_NEW = {
  1: ["Take the boy home", "He dropped his mitten, his kite and his paper boat on the way."],
  2: window.ROUGH ? ["A rough try", "Run, jump and swing. Jump to a dark lamp to light it."] : ["Up we go", "The lanterns climb here."],
  3: ["Let go on the way up", "When the dots turn gold, you fly furthest."], 4: ["Run the roofs", "Land, run, then jump off the end."],
  5: ["Sprung lanterns", "They throw you upward when you let go."], 6: ["Fly through the hoops", "Each one gives you a push."], 7: ["Some lanterns are torn", "They won’t hold for long. Let go quickly."], 8: ["The street hurts now", "Stay up. Every touch dims your light."], 9: ["High, then low", "Every lantern changes height."],
  11: ["The lanterns sway here", "Time your grab."], 13: ["Mind the live wires", "They spark between the rooftops."], 15: ["Two things to find", "One draws sparks to you, the other takes a hit."],
  16: ["These ones drift", "Wait for them to come to you."], 18: ["Night birds", "Swing over them, or under."], 22: ["Swing low. They can’t see the rocks.", ""], 25: ["The wind is up", "It pushes you sideways."], 21: ["That’s the harbour below", "The water slows you down."], 31: ["Bright pads on the rooftops", "Land on one and it throws you high."],
  41: ["Glowing treetops", "Grab one for a low, fast swing."], 51: ["Warm air between the towers", "It lifts you as you pass."] };

// Star rewards: stars from stages unlock looks for free.
const STAR_REWARDS = [[6, "s", 1], [12, "t", 2], [20, "b", 1], [30, "c", 1], [42, "s", 2], [55, "t", 6], [70, "b", 2], [85, "c", 2], [100, "s", 3], [120, "t", 7], [140, "b", 4], [160, "c", 3], [180, "s", 5]];
const rewardName = ([, k, i]) => ({ c: RUNNER_CHARS, t: RUNNER_TOPS, s: RUNNER_SHOES, b: RUNNER_BOARDS }[k][i].name) + ({ c: " (form)", t: " glow", s: " scarf", b: " tether" }[k]);
const stageTotalStars = () => Object.values(stageSave().best).reduce((a, b) => a + (b.stars || 0), 0);
function starRewards() {
  const L = runnerLook(), have = stageTotalStars();
  for (const rw of STAR_REWARDS) if (have >= rw[0] && !L.own[rw[1] + rw[2]]) { L.own[rw[1] + rw[2]] = 1; }
  persist();
}
const nextStarReward = () => STAR_REWARDS.find(rw => !runnerLook().own[rw[1] + rw[2]]);

// ---------- The opening: why the city is dark, and who is waiting (first Play only, about 10 s) ----------
function playOpening(done) {
  const el = $("opening"), c = $("openingCanvas"), cap = $("opCap"), go = $("opGo"), skip = $("opSkip");
  if (!el || !c) { done(); return; }
  if (!el.hidden) return;   // already playing (a second Play press)
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  el.hidden = false; go.hidden = true; let t0 = performance.now(), ended = false, lastCap = -1;
  const caps = ["Every night, the city glowed.", "Then the big lamp in the tower went out.", "One street at a time, she lights it again.", "Tonight, a boy can’t find his way home."];
  const finish = () => { if (ended) return; ended = true; el.hidden = true; save.opening = 1; persist(); done(); };
  skip.onclick = e => { e.stopPropagation(); finish(); };
  go.onclick = e => { e.stopPropagation(); audio(); finish(); };
  // The home screen's own city: it glows, the cold sweeps across it, and one light comes back.
  go.textContent = "Swing out";
  SCENES.live(c, (x, W, H) => {
    const t = (performance.now() - t0) / 1000, w = W * 852 / H, at = t < 2.6 ? 0 : t < 5.6 ? 1 : t < 8 ? 2 : 3, k = LOOK.ease((t - 2.8) / 2.6);
    if (at !== lastCap) { const first = lastCap < 0; lastCap = at; cap.classList.add("out"); setTimeout(() => { cap.textContent = caps[at]; cap.classList.remove("out"); }, first ? 0 : 350); if (at === 3) setTimeout(() => { go.hidden = false; }, 700); }
    SCENES.home(x, W, H, { t, calm: !!save.settings.calm, seam: LOOK.mix(w + 160, -160, k), me: LOOK.ease((t - 5.7) / 1.2), glint: LOOK.ease((t - 8) / 0.9) });
  }, () => !ended);
}

// ---------- The finale: morning over a city where every window is lit, and everyone you reached ----------
function playFinale(done) {
  const el = $("finale"), c = $("finaleCanvas"), cap = $("fnCap"), cr = $("fnCredits"), go = $("fnGo");
  if (!el || !c) { done(); return; } if (!el.hidden) return;
  el.hidden = false; go.hidden = true; $("fnSkip").hidden = false; cr.innerHTML = ""; cr.classList.remove("roll"); save.finaleSeen = 1; persist();
  if (typeof musicStop === "function") musicStop(); if (typeof sfx !== "undefined" && sfx.unlock) sfx.unlock();
  const t0 = performance.now(); let ended = false, lastCap = -1;
  const caps = ["Every window is lit.", "The big lamp is burning.", "Good morning."];
  // Credits: everyone you brought the light to.
  cr.innerHTML = `<h3>You brought the light to</h3>` + STAGE_PEOPLE.map(([who, line], i) => `<p><b>${who}</b><span>${line}</span></p>`).join("") + `<h3>Thank you for bringing the light.</h3>`;
  const finish = () => { if (ended) return; ended = true; el.hidden = true; done(); };
  go.onclick = e => { e.stopPropagation(); finish(); };
  $("fnSkip").onclick = e => { e.stopPropagation(); finish(); };
  SCENES.live(c, (x, W, H) => {
    const t = (performance.now() - t0) / 1000, at = t < 4 ? 0 : t < 7 ? 1 : 2, sun = 0.8 + 0.2 * LOOK.ease(t / 11), read = LOOK.ease((t - 10) / 1.6);   // it is morning already: stage 60's window saw the sun come up
    if (at !== lastCap) { const first = lastCap < 0; lastCap = at; cap.classList.add("out"); setTimeout(() => { cap.textContent = caps[at]; cap.classList.remove("out"); }, first ? 0 : 300); if (at === 2) setTimeout(() => { cr.classList.add("roll"); cap.classList.add("out"); $("fnSkip").hidden = true; go.hidden = false; }, 3200); }
    // The lit city from its rooftops, and the sun coming up behind it.
    SCENES.city(x, W, H, { d: 5, warm: true }); x.globalCompositeOperation = "screen"; x.fillStyle = LOOK.lg(x, 0, 0, 0, H, [[0, `rgba(120,150,205,${0.75 * sun})`], [0.5, `rgba(255,190,150,${0.7 * sun})`], [1, `rgba(255,214,170,${0.62 * sun})`]]); x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over";
    // The same clear morning sky as window 60, with no stars left in it.
    x.fillStyle = LOOK.lg(x, 0, 0, 0, H, [[0, "rgba(140,188,226,0.96)"], [0.22, "rgba(176,206,224,0.9)"], [0.4, "rgba(255,224,170,0.62)"], [0.54, "rgba(255,206,140,0.3)"], [0.7, "rgba(255,206,170,0.3)"], [0.84, "rgba(250,210,186,0.66)"], [1, "rgba(246,212,196,0.8)"]]); x.fillRect(0, 0, W, H);
    if (sun > 0) { const y = H * (0.66 - 0.26 * sun); LOOK.shine(x, W * 0.6, y, W * 0.95, "255,226,170", 0.9 * sun); LOOK.shine(x, W * 0.6, y, W * 0.2, "255,250,232", sun); }
    // Behind the names the city fades to morning haze.
    if (read > 0) { x.fillStyle = `rgba(248,222,206,${0.72 * read})`; x.fillRect(0, 0, W, H); }
  }, () => !ended);
}
