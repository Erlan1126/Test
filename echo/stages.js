// Stages: short courses (about 30–45 s) with a glowing finish gate, 1–3 stars and an instant
// retry. Every stage is the same course every time (a fixed seed), so you can learn it, race the
// ghost of your best run, and send a friend a link to race yours. A daily stage, the same for
// everyone each day. Endless stays as its own mode.
// Stars: ★ finish · ★★ catch 40% of the lights · ★★★ catch 70% without a hit, under par time.
"use strict";

const STAGES_N = 60;
function stageInfo(n) {
  const daily = n === 0, k = daily ? 8 + (dayNumber() % 12) : n;
  // Par (for ★★★) is set from a frame-perfect, dashing test run: about 5–13% slower than it, since a
  // player also has to gather 70% of the lights. (It used to be faster than even that run could go
  // after the first district, so ★★★ was out of reach.)
  // Difficulty climbs the whole way: to 0.75 by stage 19, then slowly to the full 1 at stage 55
  // (it used to stop climbing at stage 19, so the second half of the game felt the same throughout).
  const len = Math.min(980, 400 + k * 20), hard = k <= 19 ? (k - 1) / 18 * 0.75 : Math.min(1, 0.75 + (k - 19) / 36 * 0.25);
  return { n, daily, len, hard, boss: !daily && n % 10 === 0, wind: !daily && n >= 7 && n % 3 === 1, par: len / (21 + hard * 2), theme: daily ? (k - 1) % 5 : Math.min(4, Math.floor((n - 1) / 10)), tower: !daily && n > 50, seed: daily ? dayNumber() * 7919 + 77 : n * 104729 + 13 };
}
function stageSave() {
  const S = save.stages || (save.stages = {});
  S.best = S.best || {}; S.ghosts = S.ghosts || {}; S.unlocked = S.unlocked || 1;
  return S;
}
function stageNext() { const S = stageSave(); for (let n = 1; n <= S.unlocked; n++) if (!(S.best[n] && S.best[n].stars)) return n; return Math.min(STAGES_N, S.unlocked); }
const stageStars = n => ((stageSave().best[n] || {}).stars) || 0;
const starText = k => "★".repeat(k) + "☆".repeat(3 - k);

// ---------- The people: why you swing ----------
// The Hush put out every light in the city. At the end of each stage someone is waiting in a dark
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
  ["The market choir", "Every stall lights up, row after row."],
  ["Captain Ide", "The lighthouse is turning again."], ["Nell", "She sees her father's boat coming in."], ["Rafa", "The fish market hums awake."],
  ["Signe", "She'd been waiting at the pier all night."], ["Bo", "His dog stopped howling at the water."], ["Mila", "She can see the stars on the water again."],
  ["Old Fenn", "He hasn't fished at night in years. He will now."], ["Pip", "His paper boat has a lamp on it now."], ["Esme", "The ferry bell rings, and she's on it."],
  ["The harbour crews", "Every crane lights up like a ship's mast."],
  ["Zed", "Game over? Not tonight. High score."], ["Luz", "The dance floor remembers its colours."], ["Ravi", "His pinball machine plays its little song."],
  ["Coco", "She won the claw machine on her first try."], ["Mo and Ari", "They finish their duet in the karaoke booth."], ["Ola", "The neon cat on her sign winks again."],
  ["Jun", "His arcade cabinet booted up first time."], ["Fifi", "She roller-skates in circles under the lights."], ["Ike", "The jukebox drops a coin all by itself."],
  ["The arcade crowd", "Every screen flashes INSERT COIN at once."],
  ["Wren", "The old oak lights up like a lantern."], ["Hugo", "He finds the bench where he proposed."], ["Tali", "Fireflies follow your light down the path."],
  ["Ms. Adeyemi", "She can finally see the chess board."], ["Kit", "His kite has a light on its tail now."], ["Noor", "The pond reflects the city back."],
  ["The Ellis family", "They finish their picnic at midnight."], ["Avi", "The carousel creaks and turns."], ["June", "She plants a seed and watches it glow."],
  ["Everyone in the park", "The whole park glows like daybreak."],
  ["The lift operator", "The tower lift rises again."], ["Ada", "Her telescope finds the moon."], ["Basil", "The radio tower calls the city back."],
  ["Iris", "She opens every window on the top floor."], ["Mateo", "His drum echoes down the stairwell."], ["Sol", "The rooftop garden blooms in light."],
  ["Vera", "She saved the city's last lamp. She hands it to you."], ["Elio", "He rings the tower bell for dawn."], ["Anouk", "The clock face shines over every street."],
  ["The whole city", "Dawn. Every window is lit. You did this."],
];
// The daily stage: a different neighbour each day, the same one for everyone.
// Today's rule for the daily stage (the same for everyone, a different one each day).
// How each person looks in their window (matching their story); others get a look from their stage number.
/* What they shout to you from the window when the light comes back: lines fit who they are. */
const THANKS = { child: ["Whoa! Again!", "You're so fast!", "I knew you'd come!", "Best night ever!"], elder: ["Bless you, dear.", "Just like the old days.", "Mind the wires, love!", "Come by for tea!"],
  hat: ["Much obliged!", "Fine swinging, kid!", "Now that's service."], twins: ["Thank you!! (x2)", "Do a flip! Do a flip!", "Again! Again!"], group: ["Three cheers!", "Everyone, look!", "We can see again!"],
  parent: ["Thank you so much!", "Say thank you, sweetie!", "Perfect timing!"], couple: ["Our hero!", "Thank you, both of us!"], long: ["You came back!", "Thank you, light!", "I can see again!"], adult: ["Thank you!", "Right on time!", "You did it!", "Wow, look at that!"] };
function stageThanks(n) { const who = stagePerson(n)[0], look = PEOPLE_LOOK[who] || (/^(The |Everyone|Mo and Ari)/.test(who) ? "group" : ["adult", "long", "adult", "elder", "long"][n % 5]), l = THANKS[look] || THANKS.adult; return l[(n * 7 + 3) % l.length]; }
const PEOPLE_LOOK = { "Mara": "parent", "Old Tomas": "hat", "Ines": "long", "The twins": "twins", "Sami": "child", "Grandma Rue": "elder", "Theo": "adult", "Little Juno": "child", "Mrs. Halloran": "elder",
  "Captain Ide": "hat", "Nell": "long", "Pip": "child", "Old Fenn": "hat", "Kit": "child", "Hugo": "elder", "Mo and Ari": "couple", "The Ellis family": "group", "Ms. Adeyemi": "elder", "June": "long", "Vera": "elder", "Elio": "child" };
const DAILY_MODS = [
  { id: "moon", name: "Moon day", text: "Lighter gravity: long, floaty jumps" },
  { id: "spring", name: "Spring day", text: "Half the anchors are springs" },
  { id: "gold", name: "Gold rush", text: "Gold anchors everywhere" },
  { id: "rings", name: "Ring day", text: "A boost ring in every gap" },
  { id: "fast", name: "Fast night", text: "The dark is faster, every light counts double" },
];
const dailyMod = () => DAILY_MODS[dayNumber() % DAILY_MODS.length];
const DAILY_PEOPLE = [["Felix", "He'd been holding a candle for hours."], ["Hana", "Her cat finally came out from under the bed."], ["Mr. Duarte", "He reads the letter he'd been saving."], ["Priya", "She can see her plants are okay."], ["Gus", "His model train circles the window again."], ["Odette", "She plays one more song on the piano."], ["Tariq", "He finds his daughter's lost earring."], ["Lou", "The kettle's on. Stay a minute?"], ["Ayla", "She writes the last page of her diary."], ["Bram", "His telescope points at you now."], ["Cleo", "She paints the sunrise from memory."], ["Nico", "His aquarium shimmers blue again."], ["Saoirse", "She reads her grandmother's recipe."], ["Wes", "He finally finds the light switch. It works."]];
const stagePerson = n => n === 0 ? DAILY_PEOPLE[dayNumber() % DAILY_PEOPLE.length] : STAGE_PEOPLE[(n - 1) % STAGE_PEOPLE.length];
const stageChapter = n => STAGE_CHAPTERS[Math.min(STAGE_CHAPTERS.length - 1, Math.floor((n - 1) / 10))];
// A name inside a sentence: "You brought light to the twins", not "to The twins".
const midName = w => w.replace(/^The /, "the ");
const stageWaiting = n => { const w = stagePerson(n)[0]; return `${w} ${/^(The twins|The night nurses|The harbour crews|Mo and Ari)$/.test(w) ? "are" : "is"} waiting`; };
// The weekly outage: one district a week flickers (some anchors go dark for moments) but every light there counts double.
// Each district's chapter of the story, shown the first time you arrive there.
const CHAPTER_STORY = [
  "The Hush took every light in one night. Start where it began: Downtown.",
  "The Markets were the last to go dark. Their lanterns are waiting.",
  "The Harbour's lights guided every ship home. Something below the water is listening.",
  "The Hush hates music and neon most. Make the Arcade loud again.",
  "The Park's old trees still remember the light. Dawn is close.",
  "The Tower holds the city's last lamp. Climb it, and bring back the dawn.",
];
// Your reward for lighting every home in a district: something to wear from that district.
const CHAPTER_REWARD = [["t", "Lamplight glow"], ["s", "Lantern string scarf"], ["b", "Lighthouse tether"], ["t", "Neon glow"], ["s", "Firefly trail scarf"], ["b", "Dawn tether"]];
function chapterRewardItem(c) { const k = CHAPTER_REWARD[c][0], list = { t: RUNNER_TOPS, s: RUNNER_SHOES, b: RUNNER_BOARDS }[k]; return [k, list.findIndex(it => it.reward === c)]; }
// Give every lit district its reward (also for saves from before rewards existed).
function grantChapterRewards(loud) {
  save.chapDone = save.chapDone || {};
  for (let c = 0; c < STAGE_CHAPTERS.length; c++) if (!save.chapDone[c] && distLit(c)) { save.chapDone[c] = 1; const [k, i] = chapterRewardItem(c); if (i >= 0) { runnerLook().own[k + i] = 1; if (loud) setTimeout(() => toast(`<b>${STAGE_CHAPTERS[c]} is lit!</b> Unlocked: ${CHAPTER_REWARD[c][1]}`, true), 2600); } }
}
function showChapterIntro(c, go) {
  const el = $("chapIntro"); if (!el) { go(); return; }
  $("ciName").textContent = STAGE_CHAPTERS[c]; $("ciLine").textContent = CHAPTER_STORY[c]; $("ciNum").textContent = `Chapter ${c + 1} of ${STAGE_CHAPTERS.length}`;
  $("ciHomes").textContent = "10 homes waiting in the dark"; $("ciCredits").hidden = true; $("ciGo").textContent = "Bring the light";
  el.className = "chap-intro d" + c; el.hidden = false; sfx.unlock();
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
  const own = !info.daily && S.ghosts[n] && S.ghosts[n].v === 3 ? ghostDecode(S.ghosts[n].g) : info.daily && save.dailyStage && save.dailyStage.day === dayNumber() && save.dailyStage.g ? ghostDecode(save.dailyStage.g) : null;
  const race = opts.race || null;
  // Arriving in a new district: its chapter card first.
  { const c = Math.floor((n - 1) / 10); if (!info.daily && !opts.cp && !opts.chapOk && !opts.rush && n % 10 === 1 && n > 1 && !((save.chapSeen || {})[c])) { showChapterIntro(c, () => startStage(n, Object.assign({}, opts, { chapOk: true }))); return; } }
  // Attempts, like a level counter in a rhythm game: every try counts.
  if (!info.daily && !opts.race && !opts.rush) { S.att = S.att || {}; S.att[n] = (S.att[n] || 0) + 1; persist(); }
  $("stageCard").hidden = true;
  const attempt = !info.daily && S.att ? S.att[n] : 0;
  startRun({ stage: n, ghost: opts.cp ? null : race ? race.trace : own, ghostLabel: race ? "FRIEND" : own ? "BEST" : "", raceTime: race ? race.time : 0 });
  if (run && run.stage === n) { run.attempt = opts.rush ? 0 : attempt; run.race = race;
    /* The ghost's finishing time, for the final split on the results card. */
    run.ghostTime = opts.cp ? null : race ? race.time || null : own ? (info.daily ? save.dailyStage.time : S.ghosts[n].t) || null : null; }
  // A helping hand: each time in a row you run out of light on a stage, the dark comes a little
  // slower on your next try (up to 28% after four; 40% on a boss). Clearing the stage resets it.
  // After three misses in a row, an extra heart too.
  if (run && run.stage === n && opts.rush) { const Q = opts.rush; run.rush = Q; run.hearts = Q.hearts; run.banner = 2.2; runMsg(`Boss rush · ${Q.i + 1} of ${Q.list.length}`, Q.i ? `${Q.hearts} heart${Q.hearts === 1 ? "" : "s"} left · ${Q.time.toFixed(1)} s so far` : "One set of hearts for every boss you've beaten", 2.6, true); }
  else if (run && run.stage === n && !info.daily && !race) { const f = (S.fails || {})[n] || 0; run.assist = Math.min(info.boss ? 0.4 : 0.28, f * 0.07); if (f >= 3) { run.hearts++; run.extraHeart = true; } }
  if (runHud.c) runHud.c.hn = null;   /* hearts set above start as they are, without a break or pop-in animation */
  // Starting again from the halfway lantern: swing in from the anchor there, with the time you had.
  if (opts.cp && run && run.stage === n) {
    const R = run, cp = opts.cp; swingGen(R, cp.x + 220);
    const a = R.anchors.filter(q => !q.type && !q.broken && q.x >= cp.x - 2).sort((p, q) => p.x - q.x)[0];
    if (a) { R.px = a.x - 6; R.py = a.y - 8; R.vx = 12; R.vy = 0; R.teth = a; R.L = Math.hypot(6, 8); R.hold = true; }
    R.darkX = R.px - 55; R.stageT = cp.t; R.cpUsed = true; R.cp = cp; R.tut = 0; R.banner = 0; R.msgs.length = 0;
    for (const m of R.motes) if (m.x < R.px) m.skip = true;
    runMsg("From halfway", "Reach their home (1 ★ from here)", 1.8, true);
  }
}
function stageClear(R) {
  R.cleared = true; R.msgs.length = 0; R.clearAt = R.t; R.clearFrom = { x: R.px, y: R.py + 1.2 }; R.inv = 9; R.slowT = 0.6; R.fireworks.push({ t: 0, seed: Math.random() }, { t: -0.4, seed: Math.random() });
  const total = Math.max(1, R.motesTotal), share = R.motesGot / total, time = R.stageT;
  const stars = R.cpUsed ? 1 : 1 + (share >= 0.4 ? 1 : 0) + (share >= 0.7 && R.hitsTaken === 0 && time <= R.stageInfo.par ? 1 : 0);
  R.stageStars = stars; R.stageTime = time;
  if (R.attract) return;
  if (R.rush) { rushCleared(R); return; }
  const S = stageSave(), n = R.stage, info = R.stageInfo;
  R.hadStars = !!(S.best[n] && S.best[n].stars); if (!R.hadStars && !info.daily) save.newLit = n;   // the city map celebrates it next time
  let newBest = false;
  if (info.daily) {
    const d = save.dailyStage && save.dailyStage.day === dayNumber() ? save.dailyStage : (save.dailyStage = { day: dayNumber() });
    if (!d.time || time < d.time) { d.time = time; d.g = ghostEncode(R.trace); newBest = true; } d.stars = Math.max(d.stars || 0, stars);
    streakTouch();
  } else {
    const b = S.best[n] || {};
    // A run from the halfway lantern relights the home, but doesn't set a best time or a ghost.
    S.best[n] = { stars: Math.max(b.stars || 0, stars), time: R.cpUsed ? b.time || time : b.time ? Math.min(b.time, time) : time };
    // (v3: the course as built from sections; an older ghost or best time doesn't block saving a v3 ghost.)
    if (!R.cpUsed && (!b.time || time < b.time || !(S.ghosts[n] && S.ghosts[n].v === 3))) { S.ghosts[n] = { v: 3, g: ghostEncode(R.trace), t: time }; newBest = true; }
    S.unlocked = Math.max(S.unlocked, Math.min(STAGES_N, n + 1));
    if (S.fails) delete S.fails[n];
  }
  R.newBest = newBest;
  if (!info.daily && n % 10 === 0 && !R.hadStars && rushBosses().length === 2) setTimeout(() => toast("<b>Boss rush</b> is open: every boss you've beaten, back to back. Find it in the City.", true), 2600);
  starRewards();
  save.glow = (save.glow || 0) + R.lights + stars * 10;
  const r = save.run || runSave(); r.xp = (r.xp || 0) + Math.round(R.lights + stars * 20);
  seasonGain(Math.round(stars * 15 + R.lights / 2));
  // The whole district lit: a reward to wear.
  if (!info.daily) grantChapterRewards(true);
  progressEvent("dist", Math.floor(R.px)); progressEvent("home"); progressEvent("stars", stars); if (info.daily) progressEvent("daily"); persist(); checkAchievements();
  R.wantShotAt = R.t + 1.3;   // the picture to share: their window lit, them waving
  sfx.unlock(); buzz([20, 40, 20]);
  if (!info.daily && n % 10 === 0) runMsg(`${stageChapter(n)} shines again!`, n === STAGES_N ? "Dawn has come back to the city" : `On to ${stageChapter(n + 1)}`, 2.6, true);
  else runMsg(stars === 3 ? "Perfect stage!" : `Light brought home to ${midName(stagePerson(info.n)[0])}`, starText(stars), 2, true);
  R.cardTO = setTimeout(() => { R.cardTO = null; if (run === R) showStageCard(true); }, 1900);   /* only for this run, not one you started since */
}
function stageFail() {
  const R = run; if (!R || R.cleared) return; R.over = 0.001; R.failed = true; R.msgs.length = 0; musicStop(); sfx.fail();
  // How far you got, and your best on this stage.
  if (!R.stageInfo.daily && !R.cpUsed && !R.raceTime && !R.rush) { const S = stageSave(), pct = Math.max(0, Math.min(99, Math.floor(Math.max(R.pxHi || 0, R.px) / R.stageLen * 100))); S.pct = S.pct || {}; R.failPct = pct; R.newBestPct = pct >= 10 && pct > (S.pct[R.stage] || 0); if (R.newBestPct) S.pct[R.stage] = pct; R.bestPct = S.pct[R.stage]; persist(); }
  if (!R.stageInfo.daily && !R.raceTime && !R.attract && !R.rush) { const S = stageSave(); S.fails = S.fails || {}; S.fails[R.stage] = (S.fails[R.stage] || 0) + 1; persist(); }
  if (R.rush) { R.rush.time += R.stageT || 0; R.rush.lights += R.lights; R.rush.perfects += R.perfects; setTimeout(() => { if (run === R) showRushCard(false); }, 650); return; }
  setTimeout(() => { if (run === R) showStageCard(false); }, 650);
}
// What to try next, by what took your last heart.
const FAIL_TIPS = {
  "The dark caught you!": "Keep your speed up: let go on the gold arc, and tap in mid-air for a dash to outrun the dark.",
  "Drone!": "Drones patrol between anchors. Wait a beat for one to pass, or swing above it.",
  "Zap!": "Live wires spark between rooftops. Let go a little later to fly over them.",
  "Keep off the street!": "Grab the next ringed light before you fall too low.",
  "": "Grab anchors early, let go on the gold arc.",
};
function showStageCard(won) {
  const R = run; if (!R || !R.stage && R.stage !== 0) return;
  const info = R.stageInfo, el = $("stageCard");
  $("stTitle").textContent = info.daily ? "Daily stage" : `Stage ${info.n}`;
  // Who you brought the light to (or who is still waiting).
  { const [who, line] = stagePerson(info.n), pe = $("stPerson"); if (pe) { pe.hidden = false; pe.innerHTML = won ? `<b>You brought light to ${midName(who)}.</b><span>“${line}”</span><small>${info.daily ? "Back tomorrow: someone new will be waiting" : `${homesLit()} of ${STAGES_N} homes relit${(() => { const nr = nextStarReward(), have = stageTotalStars(); return nr ? ` · ${nr[0] - have} ★ to the ${rewardName(nr)}` : ""; })()}`}</small>` : `<b>${stageWaiting(info.n).replace("waiting", "still waiting")} in the dark.</b><span>Try again. They're counting on you.</span>`; } }
  $("stBadge").textContent = won ? (R.newBest ? "New best" : "") : R.failPct != null ? `${R.failPct}%${R.newBestPct ? " · New best!" : ""}` : "Out of light";
  $("stStars").innerHTML = [0, 1, 2].map(q => `<span class="${won && q < R.stageStars ? "" : "off"}">★</span>`).join("");
  $("stStars").classList.toggle("lost", !won);
  // Show the card first: the count-up below only animates while the card is showing.
  el.hidden = false;
  // The numbers count up; each star lands with its own chime.
  const count = (id, to, fmt, ms = 700) => { const el = $(id), t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1 && !(now > t0 && $("stageCard").hidden)) requestAnimationFrame(f); }; f(t0); };   /* (the first frame runs before the card is shown) */
  if (won) count("stTime", R.stageTime, v => v.toFixed(1)); else $("stTime").textContent = "–";
  count("stLights", R.motesGot, v => `${Math.round(v)}/${R.motesTotal}`); count("stPerf", R.perfects, v => String(Math.round(v)));
  if (won) for (let q = 0; q < R.stageStars; q++) setTimeout(() => { if (!$("stageCard").hidden) { sfx.star(q); buzz(q === 2 ? [20, 30, 40] : 10); } }, 120 + q * 180);
  const raceNote = R.raceTime ? (won ? (R.stageTime < R.raceTime ? `You beat your friend by ${(R.raceTime - R.stageTime).toFixed(1)} s!` : `Your friend was ${(R.stageTime - R.raceTime).toFixed(1)} s faster`) : "Your friend's ghost made it. Try again!") : "";
  const attNote = won && R.attempt && !R.hadStars ? `Cleared on attempt ${R.attempt}${R.attempt === 1 ? ". First try!" : ""} · ` : !won && R.bestPct != null && !R.newBestPct ? `Your best: ${R.bestPct}% · ` : "";
  $("stNote").textContent = attNote + (raceNote || (won ? (R.stageStars < 3 ? (R.stageStars < 2 ? "Catch 40% of the lights for ★★" : `★★★: 70% of the lights, no hits, under ${R.stageInfo.par.toFixed(1)} s`) : "Flawless.") : (FAIL_TIPS[R.lastWhy] || FAIL_TIPS[""])));
  const dawn = won && !info.daily && info.n === STAGES_N;
  const next = $("stNext"); next.textContent = dawn ? "Watch the dawn" : won && !info.daily && info.n < STAGES_N ? `Next: ${stagePerson(info.n + 1)[0]}` : "Retry";
  next.dataset.go = dawn ? "dawn" : won && !info.daily && info.n < STAGES_N ? String(info.n + 1) : String(info.n);
  /* Run highlights: what you pulled off, as badges that pop in after the numbers. */
  { const bd = $("stBadges"); if (bd) { const b = [];
    if ((R.pChainBest || 0) >= 3) b.push(["", `⚡ Perfect chain ×${R.pChainBest}`]);
    if (R.nearN) b.push(["hot", `😮 ${R.nearN} close call${R.nearN > 1 ? "s" : ""}`]);
    if (R.odN) b.push(["", `🔥 Overdrive${R.odN > 1 ? ` ×${R.odN}` : ""}`]);
    if (won && R.ghostTime && !R.cpUsed) { const d = R.stageTime - R.ghostTime, f = R.ghostLabel === "FRIEND" ? "your friend" : "your best"; if (Math.abs(d) >= 0.05) b.unshift(d < 0 ? ["split-up", `⏱ ${(-d).toFixed(1)}s faster than ${f}`] : ["split-down", `⏱ ${d.toFixed(1)}s behind ${f}`]); }
    if (won && !R.hitsTaken) b.push(["cool", "🛡 No hits"]);
    bd.innerHTML = b.slice(0, 4).map(([c, t], i) => `<span class="${c}" style="animation-delay:${0.75 + i * 0.16}s">${t}</span>`).join("");
    b.slice(0, 4).forEach((_, i) => setTimeout(() => { if (!$("stageCard").hidden) sfx.star(Math.min(2, i)); }, 750 + i * 160)); } }
  $("stRetry").hidden = !(won && !info.daily && info.n < STAGES_N);
  $("stShare").hidden = !won;
  { const cb = $("stFromCp"); if (cb) cb.hidden = !!(won || !R.cp); }
  runHud();
}
// The constellation card: the shape your run drew across the sky (every anchor you grabbed, joined
// by light) over the skyline you woke. Every run draws a different one, and it gives nothing away
// about the course, so it is safe to post anywhere.
function constellationCard(R, w = 720, h = 1280) {
  const pts = (R && R.routeAll) || []; if (pts.length < 3) return null;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#05060f"); sky.addColorStop(0.55, "#121634"); sky.addColorStop(1, "#3a2430"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const rs = seeded(pts.length * 31 + 7); g.fillStyle = "#fff"; for (let q = 0; q < 140; q++) { g.globalAlpha = 0.15 + rs() * 0.45; const z = 1 + rs() * 1.6; g.fillRect(rs() * w, rs() * h * 0.62, z, z); } g.globalAlpha = 1;
  // Fit the route into the upper part of the card, keeping its true shape.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  // (Width and height are fitted separately: a run is long and low, and its rises and dives are its shape.)
  const bw = w - 120, bh = h * 0.4, kx = bw / Math.max(1, x1 - x0), ky = Math.min(bh / Math.max(1, y1 - y0), kx * 6), oy = 150 + (bh + (y1 - y0) * ky) / 2;
  const P = p => [60 + (p.x - x0) * kx, oy - (p.y - y0) * ky];
  g.lineCap = "round"; g.lineJoin = "round"; g.globalCompositeOperation = "lighter";
  for (const [lw, a] of [[14, 0.08], [6, 0.25], [2.4, 0.9]]) { g.strokeStyle = `rgba(255,200,130,${a})`; g.lineWidth = lw; g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
  for (const p of pts) { const [x, y] = P(p), r = p.gold ? 12 : 8, gr = g.createRadialGradient(x, y, 0, x, y, r * 2.4); gr.addColorStop(0, p.gold ? "rgba(255,226,140,1)" : "rgba(255,240,215,1)"); gr.addColorStop(0.35, p.gold ? "rgba(255,190,70,0.6)" : "rgba(255,200,140,0.4)"); gr.addColorStop(1, "rgba(255,180,100,0)"); g.fillStyle = gr; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8); }
  g.globalCompositeOperation = "source-over";
  // The skyline you woke: warm windows all the way across.
  const base = h * 0.8, rb = seeded(pts.length * 13 + 3); for (let x = -10; x < w; ) { const bwid = 40 + rb() * 70, bh2 = 60 + rb() * 190; g.fillStyle = "#0f1220"; g.fillRect(x, base - bh2, bwid, h - base + bh2);
    for (let yy = base - bh2 + 12; yy < base - 8; yy += 18) for (let xx = x + 8; xx < x + bwid - 10; xx += 14) if (rb() < 0.55) { g.fillStyle = `rgba(255,${190 + rb() * 50},${110 + rb() * 60},0.9)`; g.fillRect(xx, yy, 6, 9); }
    x += bwid + 4 + rb() * 10; }
  const fade = g.createLinearGradient(0, base - 80, 0, h); fade.addColorStop(0, "rgba(6,7,11,0)"); fade.addColorStop(0.45, "rgba(6,7,11,0.85)"); fade.addColorStop(1, "rgba(6,7,11,0.97)"); g.fillStyle = fade; g.fillRect(0, base - 80, w, h - base + 80);
  g.textAlign = "center"; g.fillStyle = "rgba(255,226,176,0.9)"; g.font = "600 26px Inter, system-ui, sans-serif"; g.fillText(`${pts.length} lights joined`, w / 2, 96);
  return c;
}
// Share: the constellation your run drew (or the best moment of the run), plus a link to race your ghost.
async function stageShare() {
  const R = run; if (!R) return;
  const info = R.stageInfo, url = R.trace && R.trace.length ? stageLink(info.n, R.stageTime || 0, R.trace) : location.href;
  const text = `I brought the light back to ${midName(stagePerson(info.n)[0])} in ${info.daily ? "today's Lumen Rush daily stage" : `Lumen Rush · Stage ${info.n}`}: ${starText(R.stageStars || 0)} in ${(R.stageTime || 0).toFixed(1)} s. Race my ghost:`;
  try {
    const card = navigator.canShare ? constellationCard(R) : null;
    if ((card || R.moment) && navigator.canShare) {
      let c = card, g;
      if (c) g = c.getContext("2d");
      else { const img = new Image(); img.src = R.moment; await img.decode();
        c = document.createElement("canvas"); c.width = 720; c.height = 1280; g = c.getContext("2d");
        const k = Math.max(720 / img.width, 1280 / img.height); g.drawImage(img, (720 - img.width * k) / 2, (1280 - img.height * k) / 2, img.width * k, img.height * k); }
      const gr = g.createLinearGradient(0, 860, 0, 1280); gr.addColorStop(0, "rgba(6,7,11,0)"); gr.addColorStop(1, "rgba(6,7,11,0.92)"); g.fillStyle = gr; g.fillRect(0, 860, 720, 420);
      g.fillStyle = "#fff"; g.font = "800 64px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(info.daily ? "Daily stage" : `Stage ${info.n}`, 360, 1080);
      g.fillStyle = "#ffd98a"; g.font = "700 60px Inter, system-ui, sans-serif"; g.fillText(`${starText(R.stageStars || 0)}  ${(R.stageTime || 0).toFixed(1)} s`, 360, 1160);
      g.fillStyle = "#ffffff"; g.font = "700 32px Inter, system-ui, sans-serif"; g.fillText(`Light brought home to ${midName(stagePerson(info.n)[0])}`, 360, 990);
      g.fillStyle = "rgba(255,255,255,0.75)"; g.font = "italic 500 26px Inter, system-ui, sans-serif"; g.fillText(`“${stagePerson(info.n)[1]}”`, 360, 1032, 660);
      g.fillStyle = "#8be9ff"; g.font = "800 34px Inter, system-ui, sans-serif"; g.fillText("LUMEN RUSH", 360, 1230);
      const blob = await new Promise(res => c.toBlob(res, "image/jpeg", 0.85)), file = new File([blob], "lumen-rush.jpg", { type: "image/jpeg" });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: `${text} ${url}` }); return; }
    }
    if (navigator.share) { await navigator.share({ title: "Lumen Rush", text, url }); return; }
    await navigator.clipboard.writeText(`${text} ${url}`); toast("Link copied: send it to a friend");
  } catch (e) {
    // Closing the share sheet is fine; anything else falls back to copying the link.
    if (e && e.name === "AbortError") return;
    try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Link copied: send it to a friend"); } catch (e2) { toast("Sharing isn't available in this browser"); }
  }
}
// ---------- The stage map ----------
// ---------- The city map: six districts, ten homes each; a window lights up for everyone you reach ----------
let mapPick = null;
/* A little window for the city map: the person's silhouette, lit once you've brought them light. */
function personWindowSvg(n, lit) {
  const who = stagePerson(n)[0], look = PEOPLE_LOOK[who] || (/^(The |Everyone|Mo and Ari)/.test(who) ? "group" : ["adult", "long", "adult", "elder", "long"][n % 5]), c = lit ? "#3a2a1c" : "rgba(150,160,190,0.35)";
  const fig = (x, k, kind) => { const hy = 40 - 25 * k, r = 5 * Math.min(1, k + 0.1); let g = `<circle cx="${x}" cy="${hy}" r="${r}"/><rect x="${x - 6 * k}" y="${hy + 5}" width="${12 * k}" height="${40 - hy - 5}" rx="${3 * k}"/>`;
    if (kind === "hat") g += `<rect x="${x - 8}" y="${hy - 5}" width="16" height="2"/><rect x="${x - 4.5}" y="${hy - 10}" width="9" height="6"/>`;
    else if (kind === "elder") g += `<circle cx="${x + 2.5}" cy="${hy - 5}" r="3"/>`;
    else if (kind === "long") g += `<rect x="${x - 5.5}" y="${hy}" width="11" height="10"/>`;
    return g; };
  const figs = look === "group" ? fig(12, 0.85, "adult") + fig(22, 0.7, "child") + fig(32, 0.85, "long") : look === "twins" ? fig(15, 0.72, "child") + fig(29, 0.72, "child") : look === "couple" ? fig(15, 1, "adult") + fig(29, 0.95, "long") : look === "parent" ? fig(16, 1, "long") + fig(30, 0.72, "child") : fig(22, look === "child" ? 0.72 : 1, look);
  return `<svg class="pw ${lit ? "lit" : ""}" viewBox="0 0 44 44" aria-hidden="true"><rect x="1" y="1" width="42" height="42" rx="3" class="pw-glass"/><g fill="${c}">${figs}</g><path d="M22 1v42" class="pw-bar"/><rect x="1" y="1" width="42" height="42" rx="3" class="pw-frame"/></svg>`;
}
function stagesHtml() {
  const S = stageSave(), d = save.dailyStage && save.dailyStage.day === dayNumber() ? save.dailyStage : null, lit = homesLit();
  const stars = Object.values(S.best).reduce((a, b) => a + (b.stars || 0), 0), nr = nextStarReward(), nx = stageNext();
  if (mapPick == null || mapPick > S.unlocked) mapPick = nx;
  let h = `<li class="dawn"><div><b>${lit}/${STAGES_N}</b> homes relit<span>${lit >= STAGES_N ? "Dawn has come back to the city" : `${STAGES_N - lit} still waiting in the dark`}</span></div><div class="dawn-bar"><i style="width:${(lit / STAGES_N * 100).toFixed(1)}%"></i></div><small>${stars}/${STAGES_N * 3} ★${nr ? ` · next reward at ${nr[0]}★: ${rewardName(nr)}` : ""}</small></li>`;
  if (save.finaleSeen) h += `<li><span><b>The dawn</b><small>Watch every window light up again</small></span><button data-dawn="1">Watch</button></li>`;
  // Who lives in the building you picked.
  { const n = mapPick, b = S.best[n], [who, line] = stagePerson(n), done = b && b.stars;
    h += `<li class="map-pick ${done ? "won" : ""}">${personWindowSvg(n, !!done)}<span><small>${stageChapter(n)} · Stage ${n}${n % 10 === 0 ? " · Boss" : ""}${done ? ` · ${starText(b.stars)} · ${b.time.toFixed(1)} s` : ""}</small><b>${done ? who : stageWaiting(n)}</b><small>${done ? `“${line}”` : "Their window is still dark"}</small>${done ? `<em class="pw-says">“${stageThanks(n)}”</em>` : ""}</span><button data-stage="${n}">${done ? (b.stars < 3 ? "For 3★" : "Again") : "Go"}</button></li>`; }
  for (let c = 0; c < STAGE_CHAPTERS.length; c++) {
    let got = 0; for (let n = c * 10 + 1; n <= c * 10 + 10; n++) if (S.best[n] && S.best[n].stars) got++;
    const open = c * 10 + 1 <= S.unlocked;
    h += `<li class="district ${got === 10 ? "full" : ""} ${open ? "" : "shut"} ${c === outageDistrict() ? "outage" : ""}"><div class="dist-head"><b>${STAGE_CHAPTERS[c]}${c === outageDistrict() && open ? ` <em class="out-badge">⚡ Outage week · ×2 lights</em>` : ""}</b><span>${open ? `${got}/10 lit` : "Locked"}</span></div><div class="skyline">`;
    for (let n = c * 10 + 1; n <= c * 10 + 10; n++) {
      const b = S.best[n], locked = n > S.unlocked, r = seeded(n * 131)(), ht = n % 10 === 0 ? 100 : 46 + Math.round(r * 40);
      h += `<button class="bld${b && b.stars ? " lit" : ""}${locked ? " lock" : ""}${n === nx && !locked ? " next" : ""}${n === mapPick ? " sel" : ""}${n % 10 === 0 ? " boss" : ""}${n === save.newLit ? " fresh" : ""}" style="height:${ht}%" data-pick="${n}" ${locked ? "disabled" : ""} aria-label="Stage ${n}"><i></i><i></i><small>${n}</small></button>`;
    }
    h += `</div></li>`;
  }
  { const rb = rushBosses(), bt = rushBest(rb.length);
    h += `<li class="sec">Boss rush</li><li class="${rb.length >= 2 ? "" : "locked"}"><span><b>Every boss, back to back</b><small>${rb.length >= 2 ? `${rb.length} bosses · one set of hearts${bt ? ` · best ${bt.toFixed(1)} s` : ""}` : "Opens when you've beaten two bosses (stage 20)"}</small></span>${rb.length >= 2 ? `<button data-rush="1">Play</button>` : ""}</li>`; }
  h += `<li class="sec">Daily neighbour</li><li class="${d ? "won" : ""}"><span><b>${stageWaiting(0).replace(" waiting", d ? " got their light" : " waiting today")}</b><small>${d ? `${starText(d.stars || 0)} · ${d.time.toFixed(1)} s · race your ghost` : "The same stage for everyone today"}</small></span><button data-stage="0">${d ? "Again" : "Play"}</button></li>`;
  if (save.newLit) setTimeout(() => { save.newLit = 0; persist(); }, 4000);
  return h;
}
document.getElementById("shopList").addEventListener("click", e => {
  if (e.target.closest("button[data-rush]")) { $("sheet").hidden = true; if (screen === "title") { $("titleScreen").classList.add("launch"); setTimeout(startRush, 200); } else startRush(); return; }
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
  if (go === "rush") { startRush(); return; }
  if (go === "dawn") { $("stageCard").hidden = true; playFinale(() => { run = null; showTitle(); openSheet("stages"); }); return; }
  startStage(Number(go), run && run.race && go === String(run.stage) ? { race: run.race } : {});
});
document.getElementById("stRetry").addEventListener("click", () => run && startStage(run.stage, run.race ? { race: run.race } : {}));
document.getElementById("stStages").addEventListener("click", () => { $("stageCard").hidden = true; run = null; showTitle(); openSheet("stages"); });
document.getElementById("stShare").addEventListener("click", stageShare);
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
  if (Q.i >= Q.list.length) { runMsg("Every boss down!", `${Q.time.toFixed(1)} s`, 2.4, true); setTimeout(() => { if (run === R) showRushCard(true); }, 1300); return; }
  runMsg(`Boss down! ${Q.i} of ${Q.list.length}`, Q.hearts > R.hearts ? "+1 heart · next boss coming" : "Next boss coming", 1.8, true);
  setTimeout(() => { if (run === R && screen === "run") { startStage(Q.list[Q.i], { rush: Q }); if (document.hidden) runAutoPause(); } }, 1700);   /* (in the background: start paused) */
}
function showRushCard(won) {
  const R = run; if (!R || !R.rush) return;
  const Q = R.rush, n = Q.list.length, el = $("stageCard"), best = rushBest(n); { const bd = $("stBadges"); if (bd) bd.innerHTML = ""; }   /* no highlights left over from a stage card */
  let newBest = false, gift = 0;
  if (won) { save.rush = save.rush || { best: {} }; save.rush.best = save.rush.best || {}; if (!best || Q.time < best) { save.rush.best[n] = Q.time; newBest = true; } }
  gift = Q.i * 20 + Q.lights; save.glow = (save.glow || 0) + gift; save.rush = save.rush || { best: {} }; save.rush.most = Math.max(save.rush.most || 0, Q.i); persist();
  $("stTitle").textContent = "Boss rush";
  $("stBadge").textContent = won ? (newBest ? "New best" : "") : `${Q.i} of ${n}`;
  $("stStars").innerHTML = Q.list.map((b, q) => `<span class="${q < Q.i ? "" : "off"}">★</span>`).join(""); $("stStars").classList.toggle("lost", !won);
  { const pe = $("stPerson"); pe.hidden = false; pe.innerHTML = won ? `<b>All ${n} bosses beaten in a row.</b><span>“The Hush has nowhere left to hide.”</span><small>+${gift} ✦</small>` : `<b>${BOSSES[Math.min(5, Math.floor((Q.list[Q.i] - 1) / 10))][0]} stopped you.</b><span>${Q.i} of ${n} bosses beaten</span>${gift ? `<small>+${gift} ✦</small>` : ""}`; }
  el.hidden = false;
  $("stTime").textContent = won ? Q.time.toFixed(1) : "–"; $("stLights").textContent = String(Q.lights); $("stPerf").textContent = String(Q.perfects);
  $("stNote").textContent = won ? (newBest && best ? `${(best - Q.time).toFixed(1)} s faster than your best` : best ? `Your best: ${best.toFixed(1)} s` : "Your first full boss rush!") : best ? `Your best for all ${n}: ${best.toFixed(1)} s` : "Each boss you beat gives a heart back.";
  const next = $("stNext"); next.textContent = "Again"; next.dataset.go = "rush";
  $("stRetry").hidden = true; $("stShare").hidden = true; { const cb = $("stFromCp"); if (cb) cb.hidden = true; }
  if (won) sfx.star(2);
  runHud();
}

// What's new on a stage: a short line the first time something appears.
// One new thing per early stage, so a new player learns one move at a time (bot playtest, Dec 2026:
// stage 1 used to throw rings, springs, gold, the sky route and power-ups at you in the first 20 s).
// Stage 1 is only hold and let go. The daily stage and the Night shift have everything.
const STAGE_LEARN = { rings: 2, wires: 3, gold: 4, crumble: 6, drones: 8, springs: 9, drift: 12, powers: 14, letters: 14 };
const stageTeaches = (R, k) => !R.stageInfo || R.stageInfo.daily || R.stageInfo.n >= (STAGE_LEARN[k] || 1);
const STAGE_NEW = { 11: ["The Markets", "Lantern strings sway in the breeze: time your grab"], 21: ["The Harbour", "Fall in the water and you splash: it slows you down"], 31: ["The Arcade", "Neon pads on the rooftops bounce you sky-high"], 41: ["The Park", "Grab the glowing treetops for low, fast swings"], 51: ["The Tower", "Updrafts between the towers lift you up"],
  2: ["New: boost rings", "Let go so you fly through a ring for speed"], 3: ["New: live wires", "Don't touch the sparks between rooftops"], 4: ["New: the sky route", "Gold anchors up high lead to a trail of lights"],
  5: ["The street bites now", "Every touch costs a heart"], 6: ["New: crumbling anchors", "Orange anchors break: let go quickly"], 7: ["New: wind", "Gusts push you sideways. Watch the streaks"],
  8: ["New: drones", "Swing over or under them"], 9: ["New: springs", "Green coiled anchors fling you up when you let go"], 12: ["New: drifting anchors", "They slide; time your grab"], 14: ["New: power-ups", "Magnet pulls lights in · Shield takes one hit"] };

// Star rewards: stars from stages unlock looks for free.
const STAR_REWARDS = [[6, "s", 1], [12, "t", 2], [20, "b", 1], [30, "c", 1], [42, "s", 2], [55, "t", 6], [70, "b", 2], [85, "c", 2], [100, "s", 3], [120, "t", 7], [140, "b", 4], [160, "c", 3], [180, "s", 5]];
const rewardName = ([, k, i]) => ({ c: RUNNER_CHARS, t: RUNNER_TOPS, s: RUNNER_SHOES, b: RUNNER_BOARDS }[k][i].name) + ({ c: " (form)", t: " glow", s: " scarf", b: " tether" }[k]);
const stageTotalStars = () => Object.values(stageSave().best).reduce((a, b) => a + (b.stars || 0), 0);
function starRewards() {
  const L = runnerLook(), have = stageTotalStars();
  for (const rw of STAR_REWARDS) if (have >= rw[0] && !L.own[rw[1] + rw[2]]) { L.own[rw[1] + rw[2]] = 1; if (!run || !run.attract) runMsg(`Unlocked: ${rewardName(rw)}`, `${rw[0]} stars · wear it in the Locker`, 2.6, true); }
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
  const caps = ["Every night, the city glowed.", "Then the <b>Hush</b> came,<br>and put out every light.", "But one light was left.<br><b>You.</b>", `<b>${stagePerson(1)[0]}</b> is waiting in the dark.<br>Bring the light back.`];
  const finish = () => { if (ended) return; ended = true; el.hidden = true; save.opening = 1; persist(); done(); };
  skip.onclick = e => { e.stopPropagation(); finish(); };
  go.onclick = e => { e.stopPropagation(); audio(); finish(); };
  const d = Math.min(2, window.devicePixelRatio || 1);
  const blds = Array.from({ length: 16 }, (_, i) => { const r = seeded(i * 77 + 5); return { x: i / 16, w: 0.05 + r() * 0.05, h: 0.18 + r() * 0.32, wins: Array.from({ length: 40 }, () => [r(), r(), r()]) }; });
  const frame = now => {
    if (ended) return;
    const t = (now - t0) / 1000, W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0);
    const scene = t < 2.6 ? 0 : t < 5.2 ? 1 : t < 7.6 ? 2 : 3;
    if (scene !== lastCap) { lastCap = scene; cap.classList.add("out"); setTimeout(() => { cap.innerHTML = caps[scene]; cap.classList.remove("out"); }, lastCap ? 350 : 0); if (scene === 3) setTimeout(() => { go.hidden = false; }, 700); }
    // Sky.
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#05060f"); g.addColorStop(1, scene === 0 ? "#2a1d3a" : "#0b0d1a"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const rs = seeded(9); x.fillStyle = "#fff"; for (let q = 0; q < 70; q++) { x.globalAlpha = 0.25 + rs() * 0.5; x.fillRect(rs() * W, rs() * H * 0.5, 1.2, 1.2); } x.globalAlpha = 1;
    // The Hush: a front of darkness sweeping right to left during scene 1.
    const hush = t < 2.6 ? W * 1.2 : t < 4.8 ? W * 1.2 - (t - 2.6) / 2.2 * W * 1.5 : -W;
    const base = H * 0.78;
    for (const b of blds) {
      const bx = b.x * W, bw = b.w * W, bh = b.h * H; x.fillStyle = "#121624"; x.fillRect(bx, base - bh, bw, bh + H);
      for (const [u, v, k] of b.wins) { const wx = bx + 4 + u * (bw - 10), wy = base - bh + 6 + v * (bh - 12), on = wx < hush && k < 0.7; if (!on) continue; x.fillStyle = `rgba(255,${200 + k * 40},${130 + k * 60},0.9)`; x.fillRect(wx, wy, 3, 4); }
    }
    if (scene === 1) { const gg = x.createLinearGradient(hush, 0, hush + 120, 0); gg.addColorStop(0, "rgba(4,5,10,0)"); gg.addColorStop(0.3, "rgba(60,20,90,0.55)"); gg.addColorStop(1, "rgba(4,5,10,0.85)"); x.fillStyle = gg; x.fillRect(hush, 0, W, H); }
    x.fillStyle = "#07080e"; x.fillRect(0, base, W, H - base);
    // The spark that becomes you.
    if (scene >= 2) { const k = Math.min(1, (t - 5.2) / 1.4), px = W * 0.5, py = H * 0.5 - (scene === 3 ? Math.min(1, (t - 7.6)) * H * 0.12 : 0), r = 6 + k * 46 + Math.sin(t * 5) * 3;
      const sg = x.createRadialGradient(px, py, 0, px, py, r * 2.4); sg.addColorStop(0, "rgba(200,245,255,0.95)"); sg.addColorStop(0.3, "rgba(139,233,255,0.45)"); sg.addColorStop(1, "rgba(139,233,255,0)"); x.fillStyle = sg; x.fillRect(px - r * 3, py - r * 3, r * 6, r * 6);
      if (k > 0.6) { x.globalAlpha = (k - 0.6) / 0.4; x.strokeStyle = "#fff"; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); x.moveTo(px, py - 10); x.lineTo(px, py + 12); x.moveTo(px, py - 6); x.lineTo(px - 12, py - 18); x.moveTo(px, py - 6); x.lineTo(px + 12, py - 18); x.moveTo(px, py + 12); x.lineTo(px - 8, py + 28); x.moveTo(px, py + 12); x.lineTo(px + 8, py + 28); x.stroke(); x.fillStyle = "#fff"; x.beginPath(); x.arc(px, py - 18, 6, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; } }
    // Far away, one window waiting.
    if (scene === 3) { const k = Math.min(1, (t - 7.6) / 1.2), b = blds[12], bx = b.x * W + b.w * W * 0.3, by = base - b.h * H * 0.55, pulse = 0.5 + 0.5 * Math.sin(t * 3);
      x.fillStyle = `rgba(255,200,120,${0.12 * k * pulse})`; x.beginPath(); x.arc(bx + 6, by + 8, 30, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#1b2030"; x.fillRect(bx, by, 14, 18); x.fillStyle = `rgba(150,160,190,${0.7 * k})`; x.beginPath(); x.arc(bx + 7, by + 7, 3, 0, Math.PI * 2); x.fill(); x.fillRect(bx + 4, by + 10, 6, 8);
      x.strokeStyle = `rgba(255,217,138,${0.5 * k * pulse})`; x.lineWidth = 1.5; x.setLineDash([4, 6]); x.beginPath(); x.moveTo(W * 0.5, H * 0.5 - H * 0.12 * k); x.lineTo(bx + 7, by + 9); x.stroke(); x.setLineDash([]); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ---------- The finale: dawn over a city where every window is lit, and everyone you reached ----------
function playFinale(done) {
  const el = $("finale"), c = $("finaleCanvas"), cap = $("fnCap"), cr = $("fnCredits"), go = $("fnGo");
  if (!el || !c) { done(); return; } if (!el.hidden) return;
  el.hidden = false; go.hidden = true; cr.innerHTML = ""; cr.classList.remove("roll"); save.finaleSeen = 1; persist();
  if (typeof musicStop === "function") musicStop(); if (typeof sfx !== "undefined" && sfx.unlock) sfx.unlock();
  const t0 = performance.now(), d = Math.min(2, window.devicePixelRatio || 1); let ended = false, lastCap = -1;
  const caps = ["Every window is lit.", "The Hush is gone.", "Dawn."];
  const blds = Array.from({ length: 22 }, (_, i) => { const r = seeded(i * 53 + 9); return { x: i / 22, w: 0.04 + r() * 0.04, h: 0.16 + r() * 0.4, wins: Array.from({ length: 50 }, () => [r(), r(), r()]) }; });
  // Credits: everyone you brought the light to.
  cr.innerHTML = `<h3>You brought the light to</h3>` + STAGE_PEOPLE.map(([who, line], i) => `<p><b>${who}</b><span>${stageChapter(i + 1)} · “${line}”</span></p>`).join("") + `<h3>Thank you for bringing the light.</h3>`;
  const finish = () => { if (ended) return; ended = true; el.hidden = true; done(); };
  go.onclick = e => { e.stopPropagation(); finish(); };
  $("fnSkip").onclick = e => { e.stopPropagation(); finish(); };
  const frame = now => {
    if (ended) return;
    const t = (now - t0) / 1000, W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0);
    const scene = t < 4 ? 0 : t < 7 ? 1 : 2, sun = Math.max(0, Math.min(1, (t - 4) / 6));
    if (scene !== lastCap) { lastCap = scene; cap.classList.add("out"); setTimeout(() => { cap.textContent = caps[scene]; cap.classList.remove("out"); }, 300); if (scene === 2) setTimeout(() => { cr.classList.add("roll"); go.hidden = false; }, 1600); }
    // The sky goes from night to sunrise.
    const g = x.createLinearGradient(0, 0, 0, H), mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * sun));
    g.addColorStop(0, `rgb(${mix([5, 6, 15], [90, 120, 190])})`); g.addColorStop(0.6, `rgb(${mix([20, 16, 40], [255, 170, 120])})`); g.addColorStop(1, `rgb(${mix([40, 26, 60], [255, 214, 150])})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const base = H * 0.8;
    // The sun rises behind the skyline.
    if (sun > 0) { const sy = base - sun * H * 0.35, sg = x.createRadialGradient(W * 0.6, sy, 0, W * 0.6, sy, W * 0.5); sg.addColorStop(0, `rgba(255,240,200,${0.9 * sun})`); sg.addColorStop(0.15, `rgba(255,210,140,${0.6 * sun})`); sg.addColorStop(1, "rgba(255,180,120,0)"); x.fillStyle = sg; x.fillRect(0, 0, W, H); }
    // Every window lights up, sweeping across the city.
    const sweep = Math.min(1.2, t / 3.2);
    for (const b of blds) { const bx = b.x * W, bw = b.w * W, bh = b.h * H; x.fillStyle = `rgb(${mix([18, 22, 36], [60, 50, 70])})`; x.fillRect(bx, base - bh, bw, bh + H);
      for (const [u, v, k] of b.wins) { if (b.x + u * b.w > sweep) continue; const wx = bx + 3 + u * (bw - 7), wy = base - bh + 5 + v * (bh - 10); x.fillStyle = `rgba(255,${205 + k * 40},${130 + k * 70},${0.95 - sun * 0.4})`; x.fillRect(wx, wy, 3, 4); } }
    x.fillStyle = `rgb(${mix([8, 9, 14], [40, 32, 40])})`; x.fillRect(0, base, W, H - base);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
