// Rooftop Lantern: the run's shell. A run is a stage (stages.js), the Night shift (endless) or the
// title's attract run; the swing itself (physics, anchors, the skyline) lives in swing.js and is
// drawn by swing2d.js. This file starts runs, keeps the HUD, missions, hearts and the "keep
// going?" offer, draws the overlay (messages, banners, the aim arrow), runs the frame loop and
// the pause and run-over cards, and plays the title's run that swings by itself.
"use strict";

const sheet = { c: document.createElement("canvas"), y: 0, key: "" };   // the words on screen, painted once
const RUN = {
  BIOME_M: 350,                  // metres per world
  M: 40,                         // world units per metre
  missions: [
    { kind: "lights", goal: 40, text: n => `Gather ${n} lights in one run` },
    { kind: "dist", goal: 400, text: n => `Reach ${n} m` },
    { kind: "free", goal: 6, text: n => `Light up ${n} windows in one run` },
    { kind: "nohit", goal: 300, text: n => `Reach ${n} m without being touched` },
    { kind: "trail", goal: 3, text: n => `Make ${n} perfect releases in one run` },
    { kind: "biome", goal: 2, text: n => `Reach district ${n}` },
  ],
  upgrades: [
    { id: "magnet", name: "Light magnet", tiers: [40, 90, 160], tip: lv => `Lights fly to you from ${9 + lv * 2} m` },
    { id: "song", name: "Longer power-ups", tiers: [50, 110, 190], tip: lv => `Power-ups last longer: ${100 + lv * 20}%` },
    { id: "heart", name: "Extra heart", tiers: [120], tip: lv => `Hearts at the start of every stage: ${3 + lv}` },
  ],
};
const runUpg = id => ((save.run || {}).upg || {})[id] || 0;
function runSave() {
  save.run = save.run || {};
  const r = save.run;
  r.best = r.best || 0; r.mult = r.mult || 1; r.lights = r.lights || 0; r.upg = r.upg || {}; r.runs = r.runs || 0;
  if (!r.missions) r.missions = [0, 1, 2].map(k => ({ k, goal: RUN.missions[k].goal, done: false }));
  return r;
}

let touchDown = false;   // a finger on the screen right now
let run = null;
function startRun(opts = {}) {
  if (!opts.attract) audio();   // the swinging city behind the home screen waits for a first touch (browsers block sound before one)
  const r = runSave();
  const daily = !!opts.daily;
  run = {
    daily, free: !!opts.free, rng: opts.challenge ? seeded(opts.challenge.seed) : daily ? seeded(dayNumber() * 7919 + 13) : null, attract: !!opts.attract,
    seed: opts.challenge ? opts.challenge.seed : daily ? dayNumber() * 7919 + 13 : 0, challenge: opts.challenge || null, hard: !opts.attract && !!(save.run || {}).hardOn, boss: null, forks: 0,
    combo: 0, comboBest: 0, comboT: 0, boost: 0, dashCd: 0, dashT: 0, power: null, event: null, nextEvent: 250, hunterGap: 1, pops: [], msgs: [], friendSpawned: false, continues: 0, slow: 1, tut: 0, tutText: '',
    dist: 0, speed: 170, x: 200, tx: 200, vx: 0, hearts: 3 + runUpg("heart"), inv: 0, over: 0,
    lights: 0, freed: 0, songs: 0, hitAt: 0, trails: 0, songCd: 0, rings: [], items: [], parts: [], trail: [],
    next: 260, note: 0, biome: 0, banner: 1.5, flash: 0, t: 0, mult: r.mult, paused: false, nohit: true,
  };
  // A stage: a fixed course (same seed every time), a ghost to race.
  if (opts.stage != null) { const si = stageInfo(opts.stage); Object.assign(run, { stage: opts.stage, stageInfo: si, rng: seeded(si.seed), seed: si.seed, ghostTrace: opts.ghost || null, ghostLabel: opts.ghostLabel || "", raceTime: opts.raceTime || 0 }); }
  runnerStart(run);
  if (opts.attract) { run.hearts = 1e9; return run; }
  if (!r.tutDone && !daily && !run.free) { run.tut = 1; run.msgs.length = 0; run.banner = 0; }   // the lesson speaks first
  if (run.hard) run.hearts = 1;
  // Without a seed, pick one now, so the run can be shared as a challenge.
  if (!run.rng) { run.seed = 1 + Math.floor(Math.random() * 1e9); run.rng = seeded(run.seed); }
  if (!run.free) progressEvent("runs");
  for (const m of r.missions) m.run = 0;
  musicStart(4242, 2);
  // Each district has its own groove: key, chords and tempo; the Night shift keeps the first one.
  { const dn = run.stageInfo && !run.stageInfo.daily ? Math.min(5, Math.floor((run.stageInfo.n - 1) / 10)) : -1; music.district = [{ base: 110, prog: [0, 5, 2, 6], bpm: 116 , amb: 0 }, { base: 146.83, prog: [0, 3, 4, 0], bpm: 108 , amb: 1 }, { base: 98, prog: [0, 5, 3, 4], bpm: 100 , amb: 2 }, { base: 123.47, prog: [0, 6, 5, 4], bpm: 126 , amb: 3 }, { base: 130.81, prog: [0, 4, 5, 3], bpm: 104 , amb: 4 }, { base: 110, prog: [0, 2, 5, 6], bpm: 120 , amb: 5 }][dn] || null; }
  show("run");
  if (runHud.c) runHud.c.hn = null;   // a new run's hearts don't animate in
  $("runOver").hidden = true; $("runPause").hidden = true; if ($("stageCard")) $("stageCard").hidden = true;
  { const sp = $("stageProg"); if (sp) delete sp.dataset.n; }   // (the journey bar re-reads your best for this attempt)
  runHud();
  // One render loop only: a retry or a second tap must not start another.
  if (!runLoop.on) { runLoop.on = true; requestAnimationFrame(runLoop); }
}
const runMetres = () => Math.floor(run.dist / RUN.M);
const runScore = () => Math.floor((run.dist / RUN.M * run.mult + run.lights * 2 * run.mult) * (run.hard ? 2 : 1) * (weekEvent().id === "shadow" ? 1.5 : 1));

function runHit() {
  run.hearts--; run.inv = 1.6; run.flash = 1; run.nohit = false; run.hitAt = runMetres(); run.shake = 1;
  sfx.crash(); buzz([30, 40, 30]);
  if (run.hearts <= 0 && run.mode3) { run.shatter = Array.from({ length: 28 }, (_, q) => { const a = q / 28 * Math.PI * 2 + Math.random() * 0.2, v = 6 + Math.random() * 10; return { x: run.px, y: run.py + 1, vx: Math.cos(a) * v + (run.vx || 0) * 0.3, vy: Math.sin(a) * v + 4 }; }); run.slow = 0.35; }
  if (run.hearts <= 0 && run.stageInfo) { stageFail(); return; }
  if (run.hearts <= 0) { if (!run.hard && run.continues < 2 && (save.glow || 0) + run.lights >= continueCost()) runOfferContinue(); else runEnd(); }
}
function runMission(kind, value) {
  if (run.attract || run.cleared || run.free) return;
  // The first three stages are for learning to swing: no mission pop-ups on top of the lessons.
  if (run.stageInfo && !run.stageInfo.daily && run.stageInfo.n <= 3) return;
  const r = save.run;
  for (const m of r.missions) {
    const def = RUN.missions[m.k];
    if (def.kind !== kind || m.done || value < m.goal) continue;
    m.done = true; r.mult = Math.min(10, r.mult + 1); run.mult = r.mult;
    // A new, a little harder, mission takes its place.
    const k = Math.floor(Math.random() * RUN.missions.length);
    Object.assign(m, { k, goal: Math.round(RUN.missions[k].goal * (1 + 0.5 * (r.mult - 1))), done: false });
  }
}
function runEnd() {
  run.over = 0.001;
  const r = save.run, score = runScore(), best = score > r.best;
  if (best) r.best = score;
  r.lights += run.lights; r.runs++;
  const before = lumiLevel(r.xp || 0), gained = Math.round(score / 10);
  r.xp = (r.xp || 0) + gained;
  const after = lumiLevel(r.xp);
  run.levelInfo = { before, after, gained };
  if (run.daily) { r.dailyDay = dayNumber(); r.dailyBest = Math.max(r.dailyDay === dayNumber() ? r.dailyBest || 0 : 0, score); }
  streakTouch();
  const bonus = Math.round(run.lights * streakBonus());
  save.glow = (save.glow || 0) + run.lights + bonus;
  run.streakBonus = bonus;
  progressEvent("dist", runMetres());
  run.seasonPaid = seasonGain(Math.round(score / 10));
  if (run.hard) { save.prog = save.prog || {}; save.prog.hardDist = Math.max(save.prog.hardDist || 0, runMetres()); }
  // Your best distance (the arch on the avenue), your top runs, and today's daily ghost.
  r.bestM = Math.max(r.bestM || 0, runMetres());
  // Restoring the city: every building you relight counts for good; every 150 pays out.
  if (run.mode3) {
    const c = save.city || (save.city = { lit: 0 }), before = Math.floor(c.lit / 150); c.lit += run.lit || 0;
    const tiers = Math.floor(c.lit / 150) - before; if (tiers > 0) save.glow = (save.glow || 0) + tiers * 50;
    run.cityTiers = tiers;
    // A light capsule for a long or skilful run.
    if (runMetres() >= 600 || (run.perfects || 0) >= 10) { save.capsules = (save.capsules || 0) + 1; run.gotCapsule = true; }
  }
  r.top = (r.top || []).concat([{ s: score, m: runMetres(), d: dayNumber(), c: runnerChar().name, daily: !!run.daily }]).sort((a, b) => b.s - a.s).slice(0, 10);
  if (run.mode3 && run.daily && run.rec && (!save.ghost || save.ghost.day !== dayNumber() || score >= (save.ghost.s || 0))) save.ghost = { day: dayNumber(), s: score, rec: Array.from(run.rec, v => v ?? null) };
  persist();
  checkAchievements();
  musicStop(); sfx.fail();
  const ended = run;
  setTimeout(() => {
    if (!run || run !== ended) return;   // a new run started meanwhile: its card isn't this one's
    // The score counts up; a new best glows.
    const t0 = performance.now(), el = $("runOverScore");
    const tick = () => { const k = Math.min(1, (performance.now() - t0) / 900); el.textContent = Math.round(score * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1 && run) requestAnimationFrame(tick); };
    tick();
    $("runOver").classList.toggle("best", best);
    $("runOverBest").textContent = best ? "New best" : `Best ${r.best.toLocaleString()}`;
    $("roDist").textContent = runMetres().toLocaleString(); $("roLights").textContent = (run.lights + (run.streakBonus || 0)).toLocaleString(); $("roCombo").textContent = run.comboBest;
    const li = run.levelInfo;
    $("runLevel").textContent = `Level ${li.after.lv}` + (li.after.lv > li.before.lv ? " · Level up!" : "") + ` · +${li.gained} xp`;
    if (run.mode3) $("runLevel").textContent += `${cityPct() ? ` · City ${cityPct()}%` : ""}` + (run.cityTiers ? ` · +${run.cityTiers * 50} ✦` : "") + (run.gotCapsule ? " · Light capsule!" : "");
    $("runLevelBar").style.width = `${Math.round(li.after.into / li.after.need * 100)}%`;
    if (best) { sfx.win(); buzz([20, 40, 20, 40]); }
    $("runOverInfo").textContent = `${runMetres()} m · ✦ ${run.lights} lights · best combo ${run.comboBest}`;
    $("runOverTitle").textContent = run.challenge ? (score > run.challenge.score ? "Challenge won" : "Challenge lost") : run.daily ? "Daily run" : run.hard ? "Hard run" : "Run over";
    const dm = dailyMissions();
    // Endless is the Night shift: how many windows you lit, and this week's best.
    if (run.mode3 && !run.stageInfo && !run.challenge && !run.daily) {
      const wk = weekNumber(), ns = r.night && r.night.week === wk ? r.night : (r.night = { week: wk, best: 0 }), lit = run.lit || 0, nb = lit > ns.best; if (nb) ns.best = lit; progressEvent("nightlit", lit); checkAchievements(); persist();
      $("runOverTitle").textContent = "Night shift over"; $("roCombo").textContent = lit; $("roCombo").nextElementSibling.textContent = "windows lit";
      $("runOverBest").textContent = nb ? "Week's best" : best ? "New best" : `Best ${r.best.toLocaleString()}`;
    } else if ($("roCombo").nextElementSibling) $("roCombo").nextElementSibling.textContent = "best combo";
    $("runOverDaily").textContent = (run.mode3 && !run.stageInfo && !run.challenge && !run.daily ? `This week's best: ${(r.night || {}).best || 0} windows · ` : "") + `Daily missions ${dm.list.filter(m => m.done).length}/3` + (streakNow() ? ` · ${streakNow()}‑day streak` : "") + (run.streakBonus ? ` · +${run.streakBonus} streak lights` : "") + (run.seasonPaid ? ` · season +${run.seasonPaid}` : "");
    runMissions($("runOverMissions")); runShop();
    $("runOver").hidden = false;
  }, 900);
}
function runMissions(el) {
  const r = runSave();
  el.innerHTML = r.missions.map(m => `<li>${RUN.missions[m.k].text(m.goal)}</li>`).join("") + `<li class="mult">Score multiplier ×${r.mult}</li>`;
}
function runHud() {
  if (run.attract) return;
  const H = runHud.c || (runHud.c = {}), set = (k, v, f) => { if (H[k] !== v) { H[k] = v; f(v); } };
  // A quiet HUD while you're in the rhythm: the score, lights and Flow fade back so the city is the
  // show (players rate on-screen readouts as distracting; progress and hearts stay). Any hit, pause
  // or lesson brings everything back at once.
  // It settles in after a second and a half of steady swinging and wakes at once when something needs you.
  { const lastGrab = run.route && run.route.length ? run.route[run.route.length - 1].t : -9, wake = !!run.tut || !!run.over || !!run.cleared || !!run.paused || run.t - (run.hurtT ?? -9) < 2.5 || (!run.teth && run.t - lastGrab > 2.5);
    if (wake) run.flowSince = null; else if (run.flowSince == null) run.flowSince = run.t;
    const quiet = run.flowSince != null && run.t - run.flowSince > 1.5;
    set("quiet", quiet, v => { const h = document.querySelector("#runScreen .run-hud"); if (h) h.classList.toggle("quiet", v); }); }
  set("night", !run.stageInfo && !run.free, v => document.querySelector("#runScreen .run-hud").classList.toggle("night", v));
  if (run.stageInfo) {
    // The clock, green while you're under par.
    const tm = (run.stageT || 0).toFixed(1), par = run.stageInfo.par, cls = run.stageT <= par ? "under" : "over";
    // Until you've reached them once, the big number is how far they are, not a stopwatch: the
    // story is "someone is waiting", and a clock on a first try reads as an arcade time trial.
    // The clock (green under par) takes over on replays, when beating your time is the point.
    const firstTry = !run.stageInfo.daily && !((stageSave().best[run.stage] || {}).stars);
    if (firstTry) {
      const left = Math.max(0, Math.ceil((run.stageLen || 0) - Math.max(run.px || 0, 0))), who = typeof stagePerson === "function" ? stagePerson(run.stage)[0] : "";
      set("tm", `j${left}`, () => { $("runScore").innerHTML = `${left}<small>m to ${who}</small>`; }); set("tcls", "journey", () => { $("runScore").className = "score journey"; });
    } else {
      set("tm", tm, v => { $("runScore").textContent = v; }); set("tcls", cls, v => { $("runScore").className = "score " + v; });
    }
    /* The latest split against the ghost: green ahead, red behind, for a couple of seconds. */
    { const sp = run.split && run.t - run.split.t < 2.2 && !run.cleared && !run.over ? run.split : null;
      set("split", sp ? `${sp.n}${sp.d.toFixed(1)}` : "", () => { const el = $("runSplit"); if (!el) return; el.hidden = !sp; if (!sp) return; const ahead = sp.d < 0;
        el.className = "run-split " + (ahead ? "ahead" : "behind"); el.innerHTML = `<b>${ahead ? "−" : "+"}${Math.abs(sp.d).toFixed(1)}s</b><small>${run.ghostLabel === "FRIEND" ? "vs friend" : "vs best"} · ${sp.n * 20}%</small>`; }); }
    // Stars as you earn them: half your swings well timed, then 35% of the lights with no hits under par (dims once it's out of reach).
    const sh = (run.motesGot || 0) / Math.max(1, run.motesTotal || 1), s2 = !!run.lets && timedShare(run) >= 0.5, s3ok = !run.hitsTaken && run.stageT <= par, s3 = sh >= 0.35 && s3ok;
    $("runStars").hidden = false;   /* (a Night shift run hides them; the cached key below may not change) */
    set("stars", `${s2}${s3}${s3ok}${!!run.cleared}`, () => { const st = $("runStars"); st.hidden = false; const is = st.children; is[0].className = run.cleared ? "on" : ""; is[1].className = s2 ? "on" : ""; is[2].className = s3 ? "on" : s3ok ? "" : "lost"; });
  } else if (run.free) { set("tm", `${runMetres().toLocaleString()} m`, v => { $("runScore").textContent = v; }); set("tcls", "free", () => { $("runScore").className = "score"; $("runStars").hidden = true; }); }
  else {
    // The Night shift: windows lit is the score; this week's best underneath.
    set("tm", `${run.lit || 0}/${run.weekBest || 0}`, () => { $("runScore").innerHTML = `${run.lit || 0}<small>windows, your best this week is ${Math.max(run.weekBest || 0, run.lit || 0)}</small>`; });
    set("tcls", "", () => { $("runScore").className = "score"; $("runStars").hidden = true; });
  }
  set("li", run.lights, v => { const el = $("runLights"); el.textContent = `✦ ${v}`; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); });
  { const sp = $("stageProg"); if (sp) { const on = !!run.stageInfo; if (sp.hidden === on) sp.hidden = !on; if (on) { const k = Math.max(0, Math.min(1, (run.px || 0) / (run.stageLen || 1))), w = (k * 100).toFixed(1) + "%"; { const bf = $("jBest"); if (run.bestFlash > 0) { bf.style.transform = `translateX(-50%) scale(${1 + run.bestFlash * 0.8})`; bf.style.color = "#fff"; } else if (bf.style.color) { bf.style.transform = ""; bf.style.color = ""; } } if (sp.dataset.w !== w) { sp.dataset.w = w; $("stageProgFill").style.width = w; $("jFig").style.left = w; }
      /* Your ghost on the bar too: where your best (or your friend) was at this moment. */
      { const tr = run.ghostTrace && !run.cleared && !run.cpUsed ? run.ghostTrace : null, gp = tr ? stageGhostAt(tr, run.stageT || 0) : null, gk = tr ? (gp ? Math.max(0, Math.min(1, gp[0] / (run.stageLen || 1))) : 1) : -1, gw = gk < 0 ? "" : (gk * 100).toFixed(1) + "%";
        if (sp.dataset.g !== gw) { sp.dataset.g = gw; const ge = $("jGhost"); ge.hidden = !gw; if (gw) { ge.style.left = gw; ge.classList.toggle("friend", run.ghostLabel === "FRIEND"); } } } if (sp.dataset.n !== String(run.stage)) { sp.dataset.n = String(run.stage); $("jName").textContent = typeof stagePerson === "function" ? stagePerson(run.stage)[0] : ""; const bp = run.stageInfo.daily ? 0 : ((stageSave().pct || {})[run.stage] || 0); $("jBest").hidden = !(bp > 0); $("jBest").style.left = bp + "%"; } } } }
  const maxH = Math.max(run.hearts, run.hard ? 1 : 3 + runUpg("heart"));
  // A lost heart breaks with a little pop; a heart won back pops in.
  if (run.free || run.gentle) set("hearts", "free", () => { $("runHearts").innerHTML = ""; });
  else set("hearts", `${run.hearts}/${maxH}`, () => { const prev = H.hn; H.hn = run.hearts; $("runHearts").innerHTML = Array.from({ length: maxH }, (_, q) => `<i class="${q < run.hearts ? "on" : ""}${prev != null && q === run.hearts && prev > run.hearts ? " broke" : ""}${prev != null && q === run.hearts - 1 && prev < run.hearts ? " back" : ""}"></i>`).join(""); });
  set("mult", run.free ? "Free swing" : run.stageInfo ? `${run.stageInfo.daily ? "Daily" : `Stage ${run.stageInfo.n}`} · ${run.over && run.failPct != null ? run.failPct : Math.max(0, Math.min(100, Math.floor(Math.max(run.pxHi || 0, run.px || 0) / (run.stageLen || 1) * 100)))}%` : runnerTheme(run.px || 0).name, v => { $("runMult").textContent = v; });   /* Night shift: the district you're crossing */
  $("runPower").textContent = run.power ? `${RUNNER_POWERS[run.power.kind].name} ${Math.ceil(run.power.t)}` : "";
}

const runR = () => (run && run.rng ? run.rng() : Math.random());

function runMsg(text, sub = "", dur = 2, gold = false) {
  if (run.attract) return;
  // After the finish, only the celebration speaks.
  if (run.cleared && !gold) return;
  if (run.msgs.length > 2) run.msgs.splice(1, 1);
  run.msgs.push({ text, sub, t: dur, dur, gold });
}

// ---------- Your level ----------
// Every run earns experience (a tenth of the score); each level asks a little more.
const xpFor = lv => Math.round(90 * Math.pow(lv, 1.35));
function lumiLevel(xp = (save.run || {}).xp || 0) {
  let lv = 1, left = xp;
  while (left >= xpFor(lv)) { left -= xpFor(lv); lv++; }
  return { lv, into: left, need: xpFor(lv) };
}

// ---------- Keep going? ----------
// The first time the light runs out (and a second time, dearer), spend lights to carry on.
const continueCost = () => 25 * (run.continues + 1);
let continueTimer = 0;
function runOfferContinue() {
  run.paused = true;
  const cost = continueCost(), have = (save.glow || 0) + run.lights;
  $("runContinueCost").textContent = cost; $("runContinueGo").disabled = have < cost;
  $("runContinue").hidden = false;
  let left = 5; $("runContinueTime").textContent = left;
  clearInterval(continueTimer);
  continueTimer = setInterval(() => { if (document.hidden) return; left--; $("runContinueTime").textContent = left; if (left <= 0) runDecline(); }, 1000);
}
function runDecline() { clearInterval(continueTimer); $("runContinue").hidden = true; if (run) { run.paused = false; run.last = 0; runEnd(); } }
function runContinue() {
  // (Only while the offer is up: a second tap, or one landing as the countdown ran out, does nothing.)
  if (!run || $("runContinue").hidden || !run.paused) return;
  run.shatter = null; run.slow = 1; run.hold = false; run.grabBuf = 0;
  clearInterval(continueTimer);
  let cost = continueCost();
  const fromRun = Math.min(run.lights, cost); run.lights -= fromRun; cost -= fromRun; save.glow = Math.max(0, (save.glow || 0) - cost);
  run.continues++; run.hearts = 1; run.inv = 2.5; run.paused = false; run.last = 0;
  $("runContinue").hidden = true; sfx.gate(); runMsg("Keep going", "", 1.4, true); runHud();
}
document.getElementById("runContinueGo").addEventListener("click", e => { e.stopPropagation(); runContinue(); });
document.getElementById("runContinueNo").addEventListener("click", e => { e.stopPropagation(); runDecline(); });

function runBonus(text, lights, at = run.dist + 30, x = run.x) {
  run.lights += lights;
  // One message at a time: a new one replaces the last instead of stacking on top of it.
  if (run.mode3) run.pops = run.pops.filter(p => p.t > 0.9);
  run.pops.push({ text, x, at, t: 0 });
}

// ---------- Update ----------
function runUpdate(dt) { runnerUpdate(dt); }

// ---------- Drawing ----------
const mixC = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
// The city's skies and colours, from a bright morning through golden hour and pink dusk into
// neon night and the stars. Each has its own sky, towers, windows and neon; the swing reads them
// in reverse, from midnight toward dawn.
const RUN_WORLDS = [
  { name: "Morning Plaza", sky: [[96, 170, 255], [170, 214, 255], [236, 246, 255]], tower: [214, 226, 242], win: [150, 196, 240], neon: [64, 156, 255], night: 0, sun: 1, cloud: 1 },
  { name: "Glass Heights", sky: [[70, 160, 250], [150, 210, 252], [232, 248, 255]], tower: [196, 222, 236], win: [130, 200, 230], neon: [40, 210, 190], night: 0, sun: 1, cloud: 1 },
  { name: "Golden Hour", sky: [[255, 140, 90], [255, 190, 130], [255, 228, 190]], tower: [222, 182, 150], win: [255, 214, 150], neon: [255, 130, 60], night: 0.15, sun: 1, cloud: 1 },
  { name: "Pink Dusk", sky: [[80, 66, 150], [196, 110, 170], [255, 172, 150]], tower: [98, 84, 130], win: [255, 200, 150], neon: [255, 100, 200], night: 0.55, cloud: 1 },
  { name: "Neon Avenue", sky: [[14, 10, 42], [40, 20, 80], [76, 30, 110]], tower: [26, 24, 48], win: [120, 230, 255], neon: [40, 225, 255], neon2: [255, 60, 240], night: 1 },
  { name: "Rain Lights", sky: [[10, 18, 32], [24, 40, 61], [34, 56, 80]], tower: [20, 28, 40], win: [120, 255, 200], neon: [60, 255, 180], neon2: [255, 90, 120], night: 1, rain: 1 },
  { name: "Midnight Gold", sky: [[5, 7, 15], [14, 19, 40], [27, 33, 64]], tower: [16, 19, 31], win: [255, 205, 110], neon: [255, 200, 90], night: 1 },
  { name: "Starline", sky: [[2, 3, 19], [10, 15, 46], [26, 24, 70]], tower: [11, 13, 26], win: [190, 180, 255], neon: [155, 140, 255], neon2: [120, 255, 220], night: 1, stars: 1 },
];
const runWorld = b => RUN_WORLDS[b % RUN_WORLDS.length];
// Each district has its own hour of the night, and the Tower climbs toward dawn (stage 60 is sunrise).
// (The swing view reads the worlds in reverse, hence 7 - index.)
const stageSky = si => 7 - (si.daily ? [6, 5, 4, 7, 3][dayNumber() % 5] : si.n === 60 ? 2 : si.n > 55 ? 3 : [6, 3, 5, 4, 7, 7][Math.min(5, Math.floor((si.n - 1) / 10))]);

function runDraw(ctx, W, H) {
  const R = run;
  const U = Math.min(W, Math.max(H * 0.56, 300));   // for the few things sized to the screen
  const TS = save.settings.bigText ? 1.18 : 1;   // Larger text (Settings)
  const calmFx = !!(save.settings && save.settings.calm);
  const m = R.dist / RUN.M, b = R.stageInfo ? stageSky(R.stageInfo) : Math.floor(m / RUN.BIOME_M);
  const pal = { rain: runWorld(7 - (b % 8)).rain, blackout: !!(R.ev && R.ev.kind === "blackout") };
  const P2 = SW2D.draw(ctx, W, H, pal), pxU = SW2D.pxU;
  if (!P2) { ctx.fillStyle = "#081226"; ctx.fillRect(0, 0, W, H); return; }
  // Touched: the light dips for a moment. Something good: it warms.
  if (R.flash > 0 && !calmFx) { ctx.fillStyle = `rgba(4,9,22,${Math.min(0.55, R.flash * 0.5)})`; ctx.fillRect(0, 0, W, H); }
  if (R.flash < 0) { if (!calmFx) { const q = P2(R.x, R.dist); LOOK.shine(ctx, q[0], q[1], U * 0.7, "255,196,120", Math.min(0.5, -R.flash * 0.7)); } R.flash = Math.min(0, R.flash + 0.03); }

  // The game speaks in one place, top left, one thing at a time: a line, and a smaller one under it.
  const speak = (small, big, sub, a, rise) => {
    if (a <= 0.01) return; const q = ctx.getTransform().a || 1, key = [small, big, sub, W, H, TS, q, $("toasts").childElementCount ? 1 : 0, document.fonts ? document.fonts.status : ""].join("|");
    const show = () => { ctx.save(); ctx.globalAlpha = a; ctx.drawImage(sheet.c, 0, sheet.y + rise, sheet.c.width / q, sheet.c.height / q); ctx.restore(); }; if (sheet.key === key) return show();
    // The words and their shade are painted together once, so they fade as one and never leave dark ghosts of letters.
    { const ctx = sheet.c.getContext("2d");
    const x = W > 700 ? Math.max(24, W / 2 - 460) : 24, mw = Math.min(W - 48, 430); let y0 = Math.max(H * 0.135, 92) + ($("toasts").childElementCount ? 44 : 0), y = y0;
    const lines = (t, font) => { ctx.font = font; const out = []; let l = ""; for (const w of t.split(" ")) { const n = l ? l + " " + w : w; if (ctx.measureText(n).width > mw && l) { out.push(l); l = w; } else l = n; } if (l) out.push(l); return out; };
    ctx.textAlign = "left"; const F = (px, wt) => LOOK.font(Math.round(px * TS), wt), L2 = lines(big, F(27, 400)), L3 = sub ? lines(sub, F(17, 400)) : [];
    // Over the sea she swings high and the water low in front is empty, so the words go there and never cover her.
    if (R.sea || R.town) y = y0 = Math.max(y0, H - 46 - ((small ? 31 : 0) + (L2.length - 1) * 32 + L3.length * 23) * TS);
    const h = (small ? 26 : 0) + L2.length * 32 * TS + L3.length * 23 * TS + 40, top = Math.floor(y0 - 78); sheet.y = top; sheet.key = key; sheet.c.width = Math.ceil(W * q); sheet.c.height = Math.ceil((h + 119) * q); ctx.setTransform(q, 0, 0, q, 0, -top * q); ctx.textAlign = "left"; const g = LOOK.lg(ctx, 0, y0 - 78, 0, y0 + h + 40, [[0, "rgba(6,14,30,0)"], [0.3, R.town ? "rgba(20,10,36,.84)" : "rgba(6,14,30,.5)"], [0.68, R.town ? "rgba(20,10,36,.84)" : "rgba(6,14,30,.5)"], [1, "rgba(6,14,30,0)"]]); ctx.fillStyle = g; ctx.fillRect(0, y0 - 78, W, h + 118);
    if (small) { ctx.font = F(16); ctx.fillStyle = "rgba(214,226,238,.88)"; ctx.fillText(small, x, y); y += 31 * TS; }
    // A dark edge under the letters, so a lantern passing behind never makes them hard to read.
    const put = l => { ctx.strokeText(l, x, y); ctx.fillText(l, x, y); }; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(6,14,30,.45)"; ctx.lineWidth = 6;
    ctx.fillStyle = "#FFF3DE"; ctx.font = F(27, 400); for (const l of L2) { put(l); y += 32 * TS; } ctx.fillStyle = "rgba(255,232,202,.94)"; ctx.font = F(17, 400); y -= 5; for (const l of L3) { put(l); y += 23 * TS; } }
    show();
  };
  const msg = R.paused ? null : R.msgs[0];   // a paused picture shows only the pause card
  if (msg && !(R.banner > 0)) { const age = msg.dur - msg.t; speak("", msg.text, msg.sub || "", Math.min(1, msg.t * 2.5, age * 5), Math.max(0, 0.2 - age) * 40); }
  if (R.town && !R.attract && !R.over && !R.cleared && !R.paused) DOWNTOWN.pockets(ctx, R, W > 700 ? Math.max(24, W / 2 - 460) : 24, Math.max(H * 0.065, 46), calmFx);
  // The first run teaches by doing: where to press, and when.
  if (R.tutText && !R.paused) {
    const cx = W / 2, cy = H * 0.76, rr = 27, held = R.tut === 1 && !save.settings.tapMode ? !!R.tutHeld : R.hold || !!R.teth, now = R.tut === 1 && R.tutNow, pulse = calmFx ? 1 : 1 + 0.1 * Math.sin(R.t * (now ? 11 : 5));
    ctx.fillStyle = LOOK.lg(ctx, 0, H * 0.66, 0, H, [[0, "rgba(6,14,30,0)"], [0.4, "rgba(6,14,30,.6)"], [1, "rgba(6,14,30,.8)"]]); ctx.fillRect(0, H * 0.66, W, H * 0.34);
    ctx.strokeStyle = now ? "#FFD08A" : "rgba(255,243,222,.9)"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(cx, cy, rr * pulse, 0, 7); ctx.stroke(); LOOK.shine(ctx, cx, cy, 60, "255,200,130", now ? 0.7 : 0.35);
    ctx.fillStyle = now ? "#FFD08A" : "#FFF3DE"; ctx.beginPath(); ctx.arc(cx, cy, held ? 13 : 5, 0, 7); ctx.fill();
    ctx.textAlign = "center"; ctx.font = LOOK.font(Math.round((now ? 29 : 25) * TS), 400); ctx.fillStyle = now ? "#FFD9A0" : "#FFF3DE"; ctx.fillText(R.tutText, cx, H * 0.86, W - 40);
  }
  // The swing: a soft light on the edge of the screen where the next lantern is, and the darkness creeping in.
  if (!R.attract && !R.over) {
    // A perfect release: one warm ring around the figure.
    if (R.perfT > 0 && !calmFx && !R.sea) { const k = 1 - R.perfT / 0.45, q = P2(R.x, R.dist); ctx.strokeStyle = `rgba(255,214,150,${0.8 * (1 - k) * (1 - k)})`; ctx.lineWidth = 2.2 * (1 - k) + 0.4; ctx.beginPath(); ctx.arc(q[0], q[1] + U * 0.05, U * (0.06 + k * 0.24), 0, 7); ctx.stroke(); }
    if (R.od > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); g.addColorStop(0, "rgba(255,176,96,0)"); g.addColorStop(1, `rgba(255,176,96,${0.1 + (calmFx ? 0 : 0.03 * Math.sin(R.t * 5))})`); ctx.globalCompositeOperation = "screen"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over"; }
    if (R.scrDark != null && R.scrDark > -W * 0.6) { const k = Math.max(0, Math.min(1, (R.scrDark + W * 0.6) / (W * 0.8))), g = ctx.createLinearGradient(0, 0, W * (0.15 + 0.35 * k), 0); g.addColorStop(0, `rgba(4,9,22,${0.85 * k})`); g.addColorStop(1, "rgba(4,9,22,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    const a = R.cleared ? null : R.scrAim;
    if (a && (a[0] < 16 || a[0] > W - 16 || a[1] < 16 || a[1] > H - 16)) {
      const cx = Math.max(0, Math.min(W, a[0])), cy = Math.max(cx > 0 && cx < W ? 0 : 60, Math.min(H, a[1])), far = Math.hypot(a[0] - cx, a[1] - cy), side = cx <= 0 || cx >= W, k = Math.min(1, far / 26 + 0.25) * (calmFx ? 0.85 : 0.75 + 0.2 * Math.sin(R.t * 4));
      ctx.save(); ctx.translate(cx, cy); ctx.scale(side ? 0.42 : 1, side ? 1 : 0.42); LOOK.shine(ctx, 0, 0, 120, a[2] ? "255,96,84" : "255,190,110", k); LOOK.shine(ctx, 0, 0, 52, a[2] ? "255,170,150" : "255,232,190", k); ctx.restore();
    }
  }
  // Where you are and who is waiting, as a run starts.
  if (R.banner > 0 && !R.attract && !R.paused) {   // never under the pause menu
    const a = Math.min(1, R.banner, (3 - R.banner) * 2), si = R.stageInfo;
    if (si) speak(si.daily ? "Today" : si.boss ? `${stageChapter(si.n)}, the last window` : stageChapter(si.n), SCENES.dark(si.n), R.gentle ? "Calm mode. Take your time." : R.attempt > 1 && (R.extraHeart || R.assist) ? (R.streets ? "The lanterns are easier to reach this time." : "The dark is slower this time.") : "", a, 0);
    else speak("", runnerTheme(R.biome * RUN.BIOME_M).name, "", a, 0);
  }
}

// Frame pacing: an FPS counter (Settings) and, in the 2D view, a resolution that adapts to the phone.
const pace = { ema: 0.016, t: 0, frames: 0, fpsT: 0, d2: 1.5 };
function paceTick(dt) {
  if (!(dt > 0 && dt < 0.25)) return;
  pace.ema += (dt - pace.ema) * 0.06; pace.t += dt; pace.frames++; pace.fpsT += dt;
  if (pace.fpsT >= 0.5) { if (save.settings && save.settings.fps && save.settings.fpsBy === 2) { const el = $("fpsMeter"); el.hidden = false; el.textContent = `${Math.round(pace.frames / pace.fpsT)} fps · ${pace.d2.toFixed(2)}x`; } pace.frames = 0; pace.fpsT = 0; }
  if (pace.t > 1.2) { pace.t = 0; if (pace.ema > 0.0205 && pace.d2 > 1) pace.d2 = Math.max(1, pace.d2 - 0.25); else if (pace.ema < 0.0148 && pace.d2 < 1.5) pace.d2 = Math.min(1.5, pace.d2 + 0.25); }
}
function smoothCanvas(c, on) {
  let sc = c.smoothTwin;
  if (!sc && on) { sc = document.createElement("canvas"); sc.className = "smoothc"; c.parentNode.insertBefore(sc, c); c.smoothTwin = sc; sc.ctx = sc.getContext("2d", { alpha: false }); }
  if (sc) sc.style.display = on ? "" : "none";
  c.style.opacity = on ? "0" : "";
  return on ? sc : c;
}
const canvasD = () => Math.min(pace.d2, window.devicePixelRatio || 1);
function runLoop(now) {
  if (!run || screen !== "run") { runLoop.on = false; return; }
  const c0 = $("runCanvas"), c = smoothCanvas(c0, true), d = canvasD(), W = c0.clientWidth, H = c0.clientHeight;
  if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
  const dt = Math.min(0.05, (now - (run.last || now)) / 1000); run.last = now; paceTick((now - (pace.last || now)) / 1000); pace.last = now;
  // One bad frame is reported and skipped, never a frozen game (an error here used to stop the loop).
  try {
    // A split-second freeze on a grab or a Perfect makes it land (the picture still draws).
    if (run.hitstop > 0 && !run.paused) run.hitstop -= dt; else if (!run.paused) runUpdate(dt * (run.slow || 1) * (run.attract ? 1 : save.settings.speed || 1));
    const ctx = c.ctx || c.getContext("2d"); ctx.setTransform(d, 0, 0, d, 0, 0);
    airSound(run);
    // While paused, the picture stands still: draw it once, then rest (saves battery and heat).
    const covered = !$("stageCard").hidden; run && (run.coverT = covered ? (run.coverT || 0) + dt : 0);
    if (run && run.coverT < 1 && (!run.paused || !run.drawnPaused)) { runDraw(ctx, W, H); run.drawnPaused = run.paused; }
  } catch (e) { diag.report(e, "caught"); }
  if (!run) { runLoop.on = false; return; }
  requestAnimationFrame(runLoop);
}

// ---------- Input: hold to grab, let go to fly, swipe right to dash ----------
{
  const c = document.getElementById("runCanvas");
  let p = null; const downs = new Set();   /* (touchDown, below, says whether a finger is on the screen right now) */
  // Tap mode (Settings > Accessibility): a tap grabs, the next tap lets go, so nothing has to be held.
  const tapMode = () => !!save.settings.tapMode && run && !run.attract;
  c.addEventListener("pointerdown", e => { audio(); downs.add(e.pointerId); touchDown = true; if (run) { if (tapMode() && run.teth) swingHold(false); else swingHold(true); } p = { x: e.clientX, y: e.clientY, sx: e.clientX }; try { c.setPointerCapture(e.pointerId); } catch (err) {} });
  c.addEventListener("pointermove", e => {
    if (!p || !run) return;
    if (!p.dashed && e.clientX - p.sx > 45 && Math.abs(e.clientY - p.y) < 70) { p.dashed = true; swingDash(); }
  });
  const end = e => { downs.delete(e.pointerId); touchDown = downs.size > 0; if (downs.size) return; if (run && !tapMode()) swingHold(false); p = null; };
  c.addEventListener("pointerup", end);
  c.addEventListener("pointercancel", end);
  // Leaving the page or pausing forgets any finger that was down.
  // A run in play pauses first and keeps hold of its light (letting go here used to drop you mid-swing,
  // so you came back falling); anything else just lets go.
  const away = () => { downs.clear(); touchDown = false; p = null; if (!run) return; if (runAutoPause()) { run.hold = false; run.grabBuf = 0; run.kHold = false; } else swingHold(false); };
  window.addEventListener("blur", away);
  document.addEventListener("visibilitychange", () => { if (document.hidden) away(); });
  window.addEventListener("keydown", e => { if (screen === "run" && e.key === " ") e.preventDefault(); });
  // On a computer: Esc or P pauses and resumes; Enter (or Space on a card) takes the card's main button.
  window.addEventListener("keydown", e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, open = id => { const el = $(id); return el && !el.hidden; }, go = id => { e.preventDefault(); keys[k.toLowerCase()] = false; $(id).click(); };
    if (open("chapIntro")) { if (k === "Enter" || k === " ") go("ciGo"); return; }
    if (open("sheet")) { if (k === "Escape") go("sheetClose"); return; }   // a sheet on top keeps the keys from the card under it
    if (screen === "title") { if (k === "Enter" && $("sheet").hidden && $("todayPanel").hidden && document.activeElement === document.body) go("playBtn"); return; }
    if (screen !== "run" || !run) return;
    const card = k === "Enter" || k === " ";
    if (open("runContinue")) { if (k === "Enter") go("runContinueGo"); else if (k === "Escape") go("runContinueNo"); return; }
    if (open("runPause")) { if (k === "Escape" || k === "p" || k === "P" || card) go("runResume"); return; }
    if (open("stageCard")) { if (card) go("stNext"); else if (k === "Escape") go("stStages"); return; }
    if (open("runOver")) { if (card) go("runAgain"); else if (k === "Escape") go("runCity"); return; }
    if (k === "Escape" || k === "p" || k === "P") go("runPauseBtn");
  });
}
// The pause card: who is waiting, and how each star is going so far.
function runPauseInfo() {
  runQuitReset();
  const R = run, who = $("pzWho"), ul = $("pzGoals"); if (!who || !ul) return;
  if ($("pzHow")) $("pzHow").textContent = R && R.streets ? `${save.settings.tapMode ? "Tap" : "Hold"} to grab the bright lantern. Catch late to swing low, early to stay high. ${save.settings.tapMode ? "Tap again" : "Let go"} to fly.` : save.settings.tapMode ? "Tap to grab the bright lantern. Stay on to reel in. Tap again to fly." : "Hold to grab the bright lantern. Keep holding to reel in. Let go to fly.";
  if (!R || !R.stageInfo) { who.textContent = ""; ul.innerHTML = ""; return; }
  const tot = Math.max(1, R.motesTotal), share = R.motesGot / tot, par = R.stageInfo.par, pct = Math.max(0, Math.min(100, Math.floor(Math.max(R.pxHi || 0, R.px) / R.stageLen * 100)));
  who.textContent = `${stageWaiting(R.stageInfo.n)}.`;
  const g = (stars, text, now, ok, alive = true) => `<li class="${ok ? "ok" : alive ? "" : "no"}${now.length > 8 ? " long" : ""}"><b>${stars}</b><span>${text}</span><em>${now}</em></li>`;
  if (R.town) { const n = R.town.got, on = `${n} of 3`; who.textContent = "A boy is lost."; ul.innerHTML = g("★", "Take him home", `${pct}%`, false) + g("★★", "Find one of his things", on, n > 0) + g("★★★", "Find his mitten, kite and paper boat", on, n > 2, !R.town.things.some(o => o.got == null && R.px > o.x + 12)); return; }
  if (R.streets) { const all = R.streets.length - 1, on = R.awake || 0; ul.innerHTML = g("★", "Reach their window", `${pct}%`, false) + g("★★", "Wake half the streets", `${on} of ${all}`, on >= all / 2) + g("★★★", "Wake every street", `${on} of ${all}`, on >= all, !R.streets.some(q => q.n && q.miss)); return; }
  ul.innerHTML = g("★", "Reach their window", `${pct}%`, false) + g("★★", "Let go in time on half your swings", `${Math.round(timedShare(R) * 100)}%`, !!R.lets && timedShare(R) >= 0.5) +
    g("★★★", `Catch 35% of the sparks, unhurt, in ${Math.floor(par)} seconds`, R.hitsTaken ? "Hurt" : `${Math.floor(R.stageT || 0)}\u00a0s`, false, !R.hitsTaken && (R.stageT || 0) < par);
}
document.getElementById("runPauseBtn").addEventListener("click", e => { e.stopPropagation(); if (!run || run.over || run.paused || run.cleared || !$("runContinue").hidden) return; run.paused = true; runPauseInfo(); $("runPause").hidden = false; musicStop(); });
document.getElementById("runResume").addEventListener("click", () => { run.paused = false; run.hold = false; run.grabBuf = 0; run.last = 0; $("runPause").hidden = true; musicStart(4242, 2); });
// Quit sits next to Resume, so it asks once before throwing the run away.
function runQuitReset() { const q = $("runQuit"); if (!q) return; clearTimeout(runQuitReset.to); delete q.dataset.sure; q.textContent = "Quit"; q.classList.remove("sure"); }
document.getElementById("runQuit").addEventListener("click", () => {
  const q = $("runQuit");
  if (!q.dataset.sure) { q.dataset.sure = "1"; q.textContent = run && run.stageInfo && !run.rush ? "Leave stage?" : "Leave run?"; q.classList.add("sure"); clearTimeout(runQuitReset.to); runQuitReset.to = setTimeout(runQuitReset, 3000); buzz(8); return; }
  runQuitReset(); run = null; showTitle();
});
document.getElementById("runAgain").addEventListener("click", () => startRun({ daily: run && run.daily, challenge: run && run.challenge }));
document.getElementById("runShare").addEventListener("click", () => { if (run) shareRun(runScore(), runMetres(), run.comboBest, run.seed); });
document.getElementById("runCity").addEventListener("click", () => { run = null; showTitle(); });
document.getElementById("runShopList").addEventListener("click", e => {
  const b = e.target.closest("button[data-run]");
  if (!b) return;
  if (runBuy(b.dataset.run)) runShop();
});
// ---------- The title: a rooftop, the last light, and the next dark window ----------
let titleRaf = 0;
// The ten homes of the district you're in: 1 lit, 2 the next one, 0 still dark.
const homesNear = n => { const a = Math.floor((n - 1) / 10) * 10; return Array.from({ length: 10 }, (_, i) => stageStars(a + i + 1) ? 1 : a + i + 1 === n ? 2 : 0); };
function startTitle() { if (!titleRaf) titleRaf = requestAnimationFrame(titleLoop); }
function titleLoop(now) {
  titleRaf = 0; if (screen !== "title") { SCENES.rest($("titleCanvas")); return; }
  const c = $("titleCanvas"), d = Math.min(2, window.devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight, n = stageNext(), lit = homesLit();
  if (W && H && ["opening", "sheet", "chapIntro", "finale"].every(i => $(i).hidden)) {   // (rests while something covers it)
    const cw = Math.round(W * d), ch = Math.round(H * d); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0);
    try { const drawn = SIGNHOME.draw(x, W, H, { t: now / 1000, calm: !!save.settings.calm, done: lit >= STAGES_N, wait: typeof STUDIO !== "undefined" && STUDIO.on }); $("titleScreen").classList.toggle("plain", !drawn); if (!drawn) SCENES.home(x, W, H, { t: now / 1000, calm: !!save.settings.calm, d: Math.min(5, Math.floor((n - 1) / 10)), lit: lit / STAGES_N, done: lit >= STAGES_N, homes: homesNear(n) }); } catch (e) { diag.report(e, "caught"); }
    // A second in, and then a few times a second, a little of the next stage's city is drawn ahead.
    if (!titleLoop.at) titleLoop.at = now + 1000; else if (now > titleLoop.at) { titleLoop.at = now + 250; try { SW2D.warm(W, n); } catch (e) { diag.report(e, "caught"); } }
  }
  titleRaf = requestAnimationFrame(titleLoop);
}
// Tapping the city behind the title plays (a challenge link starts the friend's run).
document.getElementById("titleCanvas").addEventListener("click", () => { if (screen !== "title") return; if (!challengeFrom) { $("playBtn").click(); return; } playNow({ challenge: challengeFrom }); });
// Upgrades, from the Shop.
function runBuy(id) {
  const u = RUN.upgrades.find(q => q.id === id), r = runSave(), lv = runUpg(u.id), cost = u.tiers[lv];
  if (cost == null || (save.glow || 0) < cost) return false;
  save.glow -= cost; r.upg[u.id] = lv + 1; persist(); sfx.unlock(); buzz(20); return true;
}
function runShopHtml() {
  // Line icons in the same style as the rest of the menus (emoji looked different on every phone).
  const ic = d => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const icons = { magnet: ic('<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 8h4M14 8h4"/><path d="M10 4v8a2 2 0 0 0 4 0V4"/>'), song: ic('<path d="M7 3h10M7 21h10"/><path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>'), heart: ic('<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="currentColor" fill-opacity="0.25"/>') };
  return RUN.upgrades.map(u => {
    const lv = runUpg(u.id), next = u.tiers[lv], afford = next != null && (save.glow || 0) >= next;
    return `<li class="shop-upg"><span class="ui">${icons[u.id] || "✦"}</span><span><b>${u.name}</b><small>${u.tip(lv)}${next != null ? ` → <b>${u.tip(lv + 1).replace(/^.*?(\d+(?: m|%)?)$/, "$1")}</b>` : ""}</small><span class="lv">${u.tiers.map((_, q) => `<i class="${q < lv ? "on" : ""}"></i>`).join("")}</span></span>` +
      (next == null ? `<em>Maxed</em>` : `<button data-run="${u.id}" ${afford ? "" : "disabled"}>✦ ${next}</button>`) + "</li>";
  }).join("");
}
function runShop() {
  $("runShopList").innerHTML = runShopHtml();
  $("runGlowLeft").textContent = save.glow || 0;
}

// Leaving the app mid-run pauses it.
function runAutoPause() {
  if (screen !== "run" || !run || run.over || run.cleared || run.attract || !$("runContinue").hidden) return false;
  if (!run.paused) { run.paused = true; run.drawnPaused = false; runPauseInfo(); $("runPause").hidden = false; musicStop(); }
  return true;
}
document.addEventListener("visibilitychange", () => { if (document.hidden) runAutoPause(); });
