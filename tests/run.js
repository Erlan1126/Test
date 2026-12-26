// Lumen Rush test suite. Run from the repository folder with:
//   npm install   (once, installs Playwright)
//   npm test
// It opens echo.html in a headless browser at phone size and checks the swing, the stages and
// every screen around them.

const { chromium } = require("playwright");
const path = require("path");

const http = require("http"), fs = require("fs");
// The game is served over http, as on the real site (fonts can't load from file:// pages).
const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" }); fs.createReadStream(file).pipe(res);
}).listen(0, "127.0.0.1");
let URL = "";
let passed = 0, failed = 0;

function check(name, ok, detail = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "  ok  " : "  FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
}
const section = name => console.log(`\n${name}`);

async function openGame(browser, size = { width: 390, height: 844 }) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 2 });
  const errors = [], requests = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", r => { if (!r.url().startsWith(URL.replace(/echo\.html$/, "")) && !r.url().startsWith("data:")) requests.push(r.url()); });
  // Crash reports never reach the real server from a test: they are answered here and kept to look at.
  const diagSent = []; page.diagSent = diagSent;
  await page.route("https://skyrise.erlanstudios.workers.dev/**", route => { diagSent.push(JSON.parse(route.request().postData() || "{}")); route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }); });
  await page.goto(URL);
  // Start from a clean save.
  await page.evaluate(() => localStorage.clear());
  return { page, errors, requests };
}

(async () => {
  await new Promise(r => server.listening ? r() : server.once("listening", r));
  URL = `http://127.0.0.1:${server.address().port}/echo.html`;
  const browser = await chromium.launch();
  const t0 = Date.now();

  // ---------------------------------------------------------------- Lumen Rush: the swing
  section("Rooftop Lantern: music and sounds");
  {
    const { page, errors } = await openGame(browser);
    await page.reload();
    const r = await page.evaluate(async () => {
      let tones = 0; const O = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { tones++; return O.call(this); };
      audio(); await SND.ready; const missing = SND_FILES.filter(n => !SND.b[n]);
      const wait = async (f, ms) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await new Promise(r => setTimeout(r, 30)); return !!f(); };
      save.run = null; runSave().tutDone = true; stageSave().unlocked = 60; startStage(1); const out = {}; out.missing = missing;
      out.starts = await wait(() => SND.on && SND.on.src.length >= 5, 4000);
      for (const k of Object.keys(sfx)) sfx[k](1);
      out.long = SND.map.bar * SND.map.bars; let bad = []; for (let k = 0; k < SND.map.sections; k++) { await section(k); if (SND.sec[k].buf.filter(Boolean).length !== PARTS.length - SND.map.rest.filter(n => n.endsWith(k)).length) bad.push(k); } out.bad = bad;
      // jump to just before the end of a section: the next one is queued, and only two or three stay in memory
      if (SND.on) SND.on.t0 -= SECTION() - 1.5; out.next = await wait(() => SND.on && SND.on.n >= 2, 3000); out.kept = Object.keys(SND.sec).length;
      musicStop(); out.stops = !SND.on; const spot = SND.spot; run.t = 9; musicStart(4242, 2); out.carriesOn = spot === 0 || SND.spot === spot; musicStop(); out.tones = tones; return out;
    });
    check("every sound file loads and unpacks", r.missing.length === 0 && r.bad.length === 0, [...r.missing, ...r.bad].join(" "));
    check("the music starts with the level and is longer than a minute and a half", r.starts && r.long > 90, r.long + " s");
    check("the next part of the tune is ready in time, and old parts are let go", r.next && r.kept <= 3, r.kept + " kept");
    check("the music stops, and carries on after a pause", r.stops && r.carriesOn);
    check("no computer tones play any more", r.tones === 0, r.tones + " tones");
    check("no errors from the sound", errors.length === 0, errors.join(" | "));
    // With no sound files at all the game still plays, silently.
    const p2 = await browser.newPage(); const err2 = []; p2.on("pageerror", e => err2.push(e.message)); await p2.route("**/echo/snd/**", x => x.abort()); await p2.goto(URL);
    const alive = await p2.evaluate(async () => { audio(); await SND.ready; runSave().tutDone = true; startStage(1); const t = run.t; for (const k of Object.keys(sfx)) sfx[k](1); await new Promise(r => setTimeout(r, 400)); return run.t > t; });
    check("without its sound files the game still plays", alive && err2.length === 0, err2.join(" | "));
    const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), left = fs.readdirSync(path.join(ROOT, "echo/snd")).filter(f => !sw.includes(`"echo/snd/${f}"`));
    check("every sound is saved for playing offline", left.length === 0, left.join(" "));
    { const dir = path.join(ROOT, "echo/art/home"), gone = fs.readdirSync(dir).filter(f => !sw.includes(`"echo/art/home/${f}"`)); check("the sign on the home screen is saved for playing offline, and copied into the app", gone.length === 0 && /"art", "home"/.test(fs.readFileSync(path.join(ROOT, "tools/build-app.js"), "utf8")), gone.join(" ")); }
    await p2.close(); await page.close();
  }

  section("Lumen Rush: crash reports");
  {
    const { page, errors, requests } = await openGame(browser);
    await page.waitForTimeout(300);
    const quiet = page.diagSent.length === 0 && requests.length === 0;
    // A broken frame mid-run: reported, and the game keeps going.
    const r = await page.evaluate(async () => {
      save.run = null; runSave(); save.run.tutDone = 1; startRun();
      const real = runDraw; let boom = 3;
      runDraw = (...a) => { if (boom-- > 0) throw new Error("test boom"); return real(...a); };
      const t0 = run.t; for (let i = 0; i < 40 && !(run.t > t0 + 0.1 && boom < 0); i++) await new Promise(r => setTimeout(r, 100));   // a busy computer may take a while
      runDraw = real;
      return { alive: run.t > t0 + 0.1, log: diag.log().map(i => i.msg + " @ " + i.data.where) };
    });
    await page.evaluate(() => diag.flush());
    await page.waitForTimeout(300);
    const sent = page.diagSent.flatMap(b => b.items.map(i => ({ v: b.v, ...i })));
    check("nothing is sent when nothing goes wrong", quiet, page.diagSent.length + " sent");
    check("a broken frame doesn't freeze the run", r.alive);
    check("the error is kept on the device with where it happened", r.log.length >= 1 && /test boom @ run · /.test(r.log[0]), r.log[0]);
    check("and sent once (same error is not sent over and over), tagged as Lumen Rush", sent.length === 1 && /^lumen \d/.test(sent[0].v) && sent[0].data.game === "lumen" && sent[0].msg === "test boom", JSON.stringify(sent).slice(0, 160));
    check("the report holds nothing personal (no save, no name)", !JSON.stringify(page.diagSent).includes('"stars"') && !/"name"/.test(JSON.stringify(page.diagSent)));
    // Turned off in Settings: kept on the device for "Copy error report", never sent.
    const n0 = page.diagSent.length;
    const off = await page.evaluate(async () => { show("settings"); $("setDiag").click(); const pressed = $("setDiag").getAttribute("aria-pressed"); diag.report(new Error("while off")); diag.flush(); await new Promise(r => setTimeout(r, 1800)); return { pressed, stored: save.settings.diag, kept: diag.log().some(i => i.msg === "while off") }; });
    check("Send crash reports can be turned off, and then nothing is sent", off.pressed === "false" && off.stored === false && off.kept && page.diagSent.length === n0, JSON.stringify(off));
    const copy = await page.evaluate(async () => { $("copyDiag").click(); await new Promise(r => setTimeout(r, 200)); return [...document.querySelectorAll("#toasts *")].map(t => t.textContent).join("|") + "|" + $("saveCode").value.slice(0, 40); });
    check("Copy error report gives testers the errors to paste", /Error report copied|Select the report|Rooftop Lantern/.test(copy), copy);
    check("no page errors besides the test's own", errors.filter(e => !/test boom|while off/.test(e)).length === 0, errors.join(" | "));
    await page.close();
  }

  section("Lumen Rush: the swing");
  {
    const { page, errors } = await openGame(browser);
    const r = await page.evaluate(() => {
      const out = {}, step = (n = 1) => { for (let q = 0; q < n; q++) runUpdate(1 / 60); };
      save.run = null; runSave(); save.run.tutDone = 1; startRun();
      const R = run;
      out.aRunStartsMidSwing = screen === "run" && R.mode3 === true && !!R.teth && R.hearts === 3;
      R.darkX = -1e4; step(30);
      out.theTetherHoldsYouOnAnArc = !!R.teth && Math.hypot(R.px - R.teth.x, R.py - R.teth.y) <= R.L + 0.05;
      // Let go when swinging forward and up: a Perfect.
      R.vx = 15; R.vy = 9;
      const p0 = R.perfects, v0 = Math.hypot(R.vx, R.vy); swingHold(false);
      out.lettingGoAtTheRightMomentIsPerfect = R.perfects === p0 + 1 && Math.hypot(R.vx, R.vy) > v0 && !R.teth;
      step(20); out.youFlyOnAfterLettingGo = R.vx > 5 && !R.teth;
      swingHold(true); out.holdingGrabsTheNextAnchorAhead = !!R.teth && R.teth.x > R.px - 3;
      // Aiming: the ringed anchor is exactly the one a press grabs; holding reels you in and speeds you up.
      { swingHold(false); const tgt = { x: R.px + 8, y: R.py + 9, kind: "lamp", id: 9100 }, other = { x: R.px + 12, y: R.py + 14, kind: "lamp", id: 9101 }; const keepA = R.anchors; R.anchors = [tgt, other]; R.roof = null; swingAim(R);
        out.theAimIsTheNearestAnchorAhead = R.aim === tgt && R.aimOk;
        swingHold(true); out.aPressGrabsExactlyTheAimedAnchor = R.teth === tgt;
        R.vx = 10; R.vy = -6; const L0 = R.L; let w0 = 0; { const dx = R.px - tgt.x, dy = R.py - tgt.y; w0 = Math.abs(R.vx * -dy + R.vy * dx) / (dx * dx + dy * dy); }
        step(20); const dx = R.px - tgt.x, dy = R.py - tgt.y, w1 = Math.abs(R.vx * -dy + R.vy * dx) / (dx * dx + dy * dy);
        out.holdingReelsYouIn = R.teth === tgt && R.L < L0 - 0.5;
        out.reelingInSpinsYouFaster = w1 > w0;
        swingHold(false); R.anchors = keepA; }
      { const far = { x: R.px + 60, y: R.py + 10, kind: "lamp", id: 9102 }; const keep = R.anchors; R.anchors = [far]; R.teth = null; swingHold(true); out.aFarAnchorIsNotGrabbed = !R.teth && R.aim === far && !R.aimOk; swingHold(false); R.anchors = keep; }
      // Lights and relit buildings.
      const l0 = R.lights; R.motes.push({ x: R.px, y: R.py + 0.9, line: 0 }); step(1);
      out.lightsAreCollected = R.lights > l0;
      for (let q = 0; q < 600; q++) { R.inv = 1; runnerAuto(); step(); }
      out.buildingsLightUpAsYouPass = R.lit >= 3 && R.blds.some(b => b.litT >= 0);
      out.theSkylineGoesOnAhead = runnerM() > 40 && R.anchors.some(a => a.x > R.px + 40);
      // Hits: the street, a wall, the darkness.
      R.blds.length = 0; R.haz.length = 0; R.power = null; R.od = 0; R.streetT = 0; R.inv = 0; R.teth = null; R.roof = null; R.hold = false; R.py = 0.6; R.vy = -8; step(3);
      out.theFirstStreetTouchIsAFreeBounce = R.hearts === 3 && R.vy > 0;
      R.py = 0.6; R.vy = -8; step(3);
      out.aSecondTouchSoonAfterCostsAHeart = R.hearts === 2;
      R.inv = 0; R.streetT = 2; R.power = { kind: "shield", t: 5 }; R.py = 0.6; R.vy = -8; step(3);
      out.aShieldTakesTheHit = R.hearts === 2 && !R.power;
      R.inv = 0; R.blds.push({ x0: R.px + 0.3, x1: R.px + 10, h: R.py + 10, style: 0, litT: -1, n: 999, seed: 0.5 }); R.teth = null; R.vx = 12; R.vy = 0; step(3);
      out.wallsAreRunUpNotCrashedInto = R.hearts === 2 && R.vy > 5;
      R.blds.pop(); R.inv = 0; R.hearts = 3; R.streetT = 0; R.power = null; R.py = 30; R.vy = 0; R.darkX = R.px + 2; step(1);
      out.theDarknessCatchesTheSlow = R.hearts === 2 && R.darkX < R.px - 10;
      // Landing on a roof: you run along it.
      R.inv = 1; R.teth = null; R.hold = false; R.power = null; R.ups.length = 0; R.haz.length = 0; R.boosts.length = 0; R.winds.length = 0; R.updrafts.length = 0; R.blds = R.blds.filter(q => q.x1 < R.px - 3 || q.x0 > R.px + 40); R.blds.push({ x0: R.px - 2, x1: R.px + 30, h: R.py - 0.5, style: 0, litT: -1, n: 998, seed: 0.3 }); R.vy = -3; step(10);
      out.youCanLandAndRunOnRooftops = !!R.roof && R.vx >= 9;
      { const keepA = R.anchors; R.anchors = []; R.hold = false; swingHold(true); out.tappingOnARoofWithNothingInReachJumps = !R.roof && R.vy > 10; R.anchors = keepA; swingHold(false); }
      { const keepA = R.anchors, keepB = R.blds; R.anchors = []; R.blds = []; R.roof = null; R.teth = null; R.hold = false; R.py = 25; R.vy = -5; R.dashes = 1; swingHold(true); const vy1 = R.vy; swingHold(false); R.vy = -5; swingHold(true); out.aTapInTheAirWithNothingInReachDashesOnce = vy1 >= 13 && R.vy === -5; swingHold(false); R.anchors = keepA; R.blds = keepB; }
      R.blds.pop(); R.roof = null;
      // Events.
      { const d0 = Math.floor(runnerM() / RUN.BIOME_M) * RUN.BIOME_M + 40; R.dist = d0 * RUN.M; R.px = d0; R.darkX = R.px - 50; } R.ev = null; R.nextEv = runnerM() - 1; R.tut = 0; step(1);
      out.eventsHappenOnTheWay = !!R.ev && ["shower", "surge"].includes(R.ev.kind);
      // Flow, Overdrive and the dash.
      R.ev = null; R.od = 0; R.flow = 0.9; swingFlow(R, 0.2);
      out.fullFlowSetsOffOverdrive = R.od > 5 && R.flow === 1;
      const lo = R.lights; R.motes.push({ x: R.px, y: R.py + 0.9, line: 0 }); step(1);
      out.overdriveDoublesLights = R.lights - lo >= 2;
      R.od = 0; R.flow = 0; R.teth = null; R.roof = null; R.dashes = 1; R.vx = 10; swingDash();
      out.aDashBurstsYouForward = R.vx >= 20 && R.dashes === 0;
      const v1 = R.vx; swingDash(); out.oneDashUntilYouGrabAgain = R.vx === v1;
      // Special anchors: spring, crumble, gold.
      R.anchors.push({ x: R.px + 6, y: R.py + 8, kind: "lamp", id: 9001, type: "spring" }); R.teth = R.anchors[R.anchors.length - 1]; R.L = 10; R.vy = 0; swingHold(false);
      out.aSpringAnchorLaunchesYou = R.vy >= 9;
      const cr = { x: R.px + 6, y: R.py + 8, kind: "lamp", id: 9002, type: "crumble" }; R.anchors.push(cr); R.teth = cr; R.L = 10; R.tethT = 0; R.hold = true; step(130);
      out.aCrumblingAnchorBreaks = cr.broken === true && R.teth !== cr;
      const gl = { x: R.px + 6, y: R.py + 8, kind: "lamp", id: 9003, type: "gold" }; R.anchors = [gl]; R.teth = null; R.hold = false; const lg = R.lights; swingAttach(R);
      out.goldAnchorsPayLights = R.teth === gl && R.lights === lg + 5;
      // Identity: every grab joins your route of light and plays the next note of the district's phrase.
      { const n0 = (R.route || []).length, g0 = R.grabs || 0, a2 = { x: R.px + 6, y: R.py + 8, kind: "lamp", id: 9004 }; R.anchors = [a2]; R.teth = null; let played = null; const realG = sfx.grab; sfx.grab = i => { played = i; };
        swingAttach(R); sfx.grab = realG;
        out.aGrabJoinsYourRouteOfLight = R.route.length === Math.min(24, n0 + 1) && R.route[R.route.length - 1].x === a2.x && R.grabs === g0 + 1;
        out.eachGrabPlaysTheNextNoteOfThePhrase = played === g0;
        let ok = true; try { sfx.grab(3); sfx.wake(2); } catch (e) { ok = false; } out.theGrabAndWakeSoundsPlayWithoutErrors = ok; }
      // The HUD steps back while you're in the rhythm, and a hit brings it straight back.
      { const keepT = R.teth, t0 = R.t, hud = () => document.querySelector("#runScreen .run-hud").classList.contains("quiet"); R.hurtT = -99; R.tut = 0; R.flowSince = null; R.teth = { x: R.px + 5, y: R.py + 8, kind: "lamp", id: 9005 };
        runHud(); const early = hud(); R.t = t0 + 2; runHud(); out.theHudGoesQuietAfterAMomentOfSteadySwinging = !early && hud();
        R.hurtT = R.t; runHud(); out.aHitBringsTheHudBackAtOnce = !hud(); R.t = t0; R.teth = keepT; R.hurtT = -99; R.flowSince = null; runHud(); }
      // The constellation card: the shape of your route, for sharing.
      { const c = constellationCard({ routeAll: [{ x: 0, y: 10 }, { x: 10, y: 14 }, { x: 20, y: 9, gold: true }] }); out.theConstellationCardDrawsYourRoute = !!c && c.width === 720 && c.height === 1280 && constellationCard({ routeAll: [{ x: 0, y: 1 }] }) === null; }
      out.everyGrabIsKeptForTheCard = (R.routeAll || []).length >= 1;
      // The district's tune grows with the homes you relight there.
      { const keepD = music.district, keepB = stageSave().best; music.district = { amb: 1 }; stageSave().best = {}; const l0 = grabPhraseLen();
        for (let k = 11; k <= 20; k++) stageSave().best[k] = { stars: 1 }; const l10 = grabPhraseLen(); stageSave().best = keepB; music.district = keepD;
        out.theDistrictTuneGrowsWithTheHomesYouRelight = l0 === 4 && l10 === 8 && districtHomes(1) === 0; }
      // The Heart of the Dark: three shards break it.
      R.over = 0; R.hearts = 3; R.inv = 5; R.paused = false; R.ev = null; R.hearted = {}; R.ups = R.ups.filter(u => u.kind !== "shard"); R.tut = 0; const mm = runnerM(); R.dist = (Math.floor(mm / RUN.BIOME_M) * RUN.BIOME_M + RUN.BIOME_M - 60) * RUN.M; R.px = R.dist / RUN.M; R.darkX = R.px - 50; R.teth = null; R.roof = null; R.py = 30; R.vy = 0; for (let q = 0; q < 10 && !R.ev; q++) step(1);
      out.theHeartOfTheDarkComesNearTheEndOfADistrict = !!R.ev && R.ev.kind === "heart" && R.ups.filter(u => u.kind === "shard").length === 3;
      const l9 = R.lights; for (let q = 0; q < 3; q++) { R.ups.push({ x: R.px, y: R.py + 0.9, kind: "shard" }); step(1); }
      out.threeShardsBreakTheHeart = !R.ev && R.lights >= l9 + 60;
      // The letter hunt.
      save.hunt = null; R.ups.push({ x: R.px, y: R.py + 0.9, kind: "letter", ch: "L" }); step(1);
      out.lettersCountForTheHunt = huntState().got === "L";
      run.continues = 2; run.hearts = 1; run.inv = 0; runHit();
      out.theRunEndsAndPays = !!run.over && save.run.best > 0 && (save.run.top || []).length >= 1;
      out.relitBuildingsRestoreTheCity = (save.city && save.city.lit) >= 3;
      save.capsules = 1; save.glow = 0; const got = openCapsule();
      out.capsulesOpenIntoRewards = !!got && save.capsules === 0 && (save.glow > 0 || /New/.test(got));
      // The locker and ranks.
      save.glow = 1000; save.look = null; openSheet("locker"); document.querySelector('#shopList button[data-lk="c:1"]').click();
      out.theLockerSellsAndEquipsForms = runnerLook().char === 1 && runnerLook().own.c1 === 1 && save.glow === 400;
      document.querySelector('#shopList button[data-lk="c:0"]').click(); out.ownedThingsCanBeWornAgainForFree = runnerLook().char === 0 && save.glow === 400;
      openSheet("ranks"); out.ranksListYourRuns = document.querySelectorAll("#shopList li").length > 5;
      document.getElementById("sheet").hidden = true;
      // The whole swing is drawn in 2D (no WebGL).
      save.run.tutDone = 1; startRun(); { const c = document.getElementById("runCanvas"), cx = c.getContext("2d"); for (let q = 0; q < 30; q++) { run.inv = 1; runnerAuto(); runUpdate(1 / 60); runDraw(cx, c.clientWidth || 390, c.clientHeight || 844); } }
      out.theSwingIsDrawnWithoutWebgl = run.scrAim !== undefined && !window.THREE;
      run = null;
      showTitle(); out.theTitleDrawsItsPicture = !!titleRaf && $("heroWho").textContent === (homesLit() >= STAGES_N ? "Every window is lit." : SCENES.dark(stageNext()));
      return out;
    });
    for (const [k, v] of Object.entries(r)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    check("no page errors", errors.length === 0, errors[0]);
    await page.close();
  }

  // ---------------------------------------------------------------- Stages
  section("Lumen Rush: stages");
  {
    const { page, errors } = await openGame(browser);
    const r = await page.evaluate(() => {
      const out = {}; save.run = null; runSave(); save.run.tutDone = 1; save.stages = null;
      // Chapter cards: the first visit to a new district shows one, and a whole district lit unlocks something to wear.
      { save.chapSeen = {}; stageSave().unlocked = 60; startStage(11); out.aNewDistrictShowsItsChapterCard = !$("chapIntro").hidden && $("ciName").textContent === "The Markets"; $("ciGo").click(); out.thenTheStageStarts = run && run.stage === 11 && $("chapIntro").hidden; save.chapSeen = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }; }
      { const S = stageSave(); for (let n = 1; n <= 9; n++) S.best[n] = { stars: 1, time: 20 }; delete S.best[10]; save.chapDone = {}; startStage(10); const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; runUpdate(1 / 60); const [k, i] = chapterRewardItem(0); out.lightingADistrictUnlocksItsReward = i >= 0 && !!runnerLook().own[k + i]; save.stages = null; }
      const play = n => { startStage(n); const R = run; if (!n) R.assist = 0.45;   /* the daily course changes with the date: this checks that a win counts, not today's luck */
        for (let q = 0; q < 60 * 90 && !R.cleared && !R.failed; q++) { R.inv = 1; runnerAuto(); runUpdate(1 / 60); } return R; };
      out.playStartsStageOne = typeof stageNext === "function" && stageNext() === 1;
      const a = play(1);
      out.aStageHasAFinishAndYouCanReachIt = a.cleared === true && a.stageT > 5 && a.stageT < 80 && a.stageLen > 200;
      out.clearingGivesStarsAndUnlocksTheNext = a.stageStars >= 1 && stageSave().unlocked === 2 && stageStars(1) >= 1;
      out.yourBestRunIsKeptAsAGhost = !!stageSave().ghosts[1] && ghostDecode(stageSave().ghosts[1].g).length > 50;
      startStage(1); const x1 = run.anchors.slice(0, 6).map(q => q.x | 0).join(); startStage(1); const x2 = run.anchors.slice(0, 6).map(q => q.x | 0).join();
      out.aStageIsTheSameCourseEveryTime = x1 === x2;
      out.theGhostRacesYouOnTheSameStage = !!run.ghostTrace && run.ghostLabel === "BEST";
      const tr = a.trace, back = ghostDecode(ghostEncode(tr)), last = back[back.length - 1], orig = tr[tr.length - 1];
      out.ghostsSurviveTheTripThroughALink = back.length === tr.length && Math.abs(last[0] - orig[0]) < 1.5 && Math.abs(last[1] - orig[1]) < 1.5 && stageLink(1, 30, tr).length < 2000;
      // Running out of light: a retry card, no continue.
      startStage(1); run.inv = 0; run.hearts = 1; runHit();
      out.runningOutOfLightOffersARetry = run.failed === true;
      startStage(1); out.lockedStagesStayLocked = (startStage(9), run.stage === 1);
      const d = play(0);
      out.theDailyStageWorks = d.cleared && !!save.dailyStage && save.dailyStage.day === dayNumber();
      // Harder as you go.
      stageSave().unlocked = 60;
      startStage(10); out.everyTenthStageIsABossWithThreeShards = run.stageInfo.boss && run.ev && run.ev.kind === "heart" && run.ups.filter(u => u.kind === "shard").length === 3;
      startStage(8); { const R = run; R.blds.length = 0; R.teth = null; R.roof = null; R.inv = 0; R.streetT = 0; R.power = null; R.py = 0.6; R.vy = -8; for (let q = 0; q < 3; q++) runUpdate(1 / 60); out.aFallEndsTheTry = !!(R.failed && R.fell && R.again && R.lastWhy === FELL_WHY); }
      /* Stage 1, calm mode and the menu's demo keep the soft bounce. */
      { const drop = R => { R.blds.length = 0; R.teth = null; R.hold = false; R.roof = null; R.inv = 0; R.streetT = 0; R.anchors = []; R.py = 0.6; R.vy = -8; for (let q = 0; q < 3; q++) runUpdate(1 / 60); return !R.failed && R.vy > 0; }; const res = [];
        startStage(1); run.tut = 0; res.push(drop(run)); startStage(2); res.push(!drop(run)); startStage(3); res.push(!drop(run)); save.settings.gentle = true; startStage(8); res.push(drop(run)); save.settings.gentle = false; out.theGentlePlacesStillBounce = res.join() === "true,true,true,true"; }
      /* The boss rush shares one set of hearts: there a fall costs one. */
      { startStage(8); const R = run; R.rush = { hearts: 3 }; R.blds.length = 0; R.teth = null; R.hold = false; R.roof = null; R.inv = 0; R.streetT = 0; R.py = 0.6; R.vy = -8; for (let q = 0; q < 3; q++) runUpdate(1 / 60); out.inBossRushAFallCostsAHeart = R.hearts === 2 && !R.failed; }
      out.thePerfectWindowNarrowsInLaterStages = (() => { startStage(1); const a = perfectWindow(run); startStage(30); const b = perfectWindow(run); return b[0] > a[0] && b[1] < a[1] && b[2] > a[2]; })();
      out.aFastRunCanBeatPar = (() => { stageSave().fails = { 25: 5 }; startStage(25); const R = run; for (let q = 0; q < 60 * 90 && !R.cleared; q++) { R.inv = 1e9; runnerAuto(); if (!R.teth && R.dashes > 0 && R.vy < 0 && !R.roof) swingDash(); runUpdate(1 / 60); } return R.cleared && R.stageTime < R.stageInfo.par; })();
      // Playtest fixes, Free swing and accessibility.
      out.aLateLetGoOnlyDriftsBack = (() => { startStage(5); const R = run; R.vx = -25; R.vy = 5; swingHold(false); return !R.teth && R.vx > -10 && R.vx < 0; })();
      out.stageProgressShowsTheFurthestPoint = (() => { startStage(3); const R = run; R.pxHi = R.stageLen / 2; R.px = 10; runHud(); return /50%/.test(document.getElementById("runMult").textContent); })();
      out.noMissionPopUpsInTheFirstStages = (() => { startStage(2); const r = save.run, before = JSON.stringify(r.missions); runMission("free", 1e9); runMission("trail", 1e9); return JSON.stringify(r.missions) === before && !run.msgs.some(m => /Mission/.test(m.text)); })();
      out.freeSwingCantBeLost = (() => { startRun({ free: true }); const R = run, dm = JSON.stringify(dailyMissions()); for (let q = 0; q < 60 * 20; q++) { R.hold = false; R.teth = null; runUpdate(1 / 60); } swingHit(R, "A night bird hit you"); R.inv = 0; swingHit(R, "A night bird hit you"); runHud(); return R.free && R.hearts >= 3 && !R.over && JSON.stringify(dailyMissions()) === dm && document.getElementById("runMult").textContent === "Free swing" && !R.tut; })();
      out.tapModeGrabsAndLetsGoWithTaps = (() => { save.settings.tapMode = true; startStage(2); const R = run, c = document.getElementById("runCanvas"), ev = t => c.dispatchEvent(new PointerEvent(t, { pointerId: 7, bubbles: true }));
        const wasOn = !!R.teth; ev("pointerdown"); ev("pointerup"); const off = !R.teth; for (let q = 0; q < 90 && !R.teth; q++) { if (!R.hold && R.aimOk) { ev("pointerdown"); ev("pointerup"); } runUpdate(1 / 60); } const on = !!R.teth; save.settings.tapMode = false; return wasOn && off && on; })();
      out.leavingMidSwingPausesAndKeepsHoldOfTheLight = (() => { startStage(4); const R = run; screen = "run"; for (let q = 0; q < 30; q++) runUpdate(1 / 60); const a = R.teth; window.dispatchEvent(new Event("blur")); const ok = R.paused && !!a && R.teth === a && !$("runPause").hidden; $("runResume").click(); return ok && !R.paused && R.teth === a; })();
      out.aLongPerfectChainPopShowsJustTheLights = (() => { startStage(4); const R = run; R.pChain = 4; R.teth = { x: R.px - 3, y: R.py + 3 }; R.vx = 20; R.vy = 12; R.pops = []; swingHold(false); return R.pops.length > 0 && /^\+\d+ ✦$/.test(R.pops[R.pops.length - 1].text); })();
      out.threeStarsNeedParTime = stageInfo(20).par > 10 && stageInfo(20).par < stageInfo(20).len / 18.5;
      save.settings.fps = true; save.settings.fpsBy = 2; run.paused = false; for (let q = 0; q < 40; q++) paceTick(0.016); out.theFpsCounterShows = !document.getElementById("fpsMeter").hidden; save.settings.fps = false; document.getElementById("fpsMeter").hidden = true;
      // Rings, Good releases, star rewards, wind.
      { const keep = WEEK_EVENTS.slice(), sig = () => { startStage(6); swingGen(run, 400); return run.anchors.map(a => `${a.x.toFixed(1)}:${a.type}`).join(); }; const sigs = []; for (const ev of keep) { WEEK_EVENTS.fill(ev); sigs.push(sig()); } keep.forEach((e, i) => (WEEK_EVENTS[i] = e)); out.aStageIsTheSameCourseEveryWeek = sigs.every(x => x === sigs[0]); }
      startStage(2); { const R = run; R.teth = null; R.roof = null; R.inv = 1; const v0 = R.vx, l0 = R.lights; R.boosts.push({ x: R.px, y: R.py + 0.9, r: 1.7 }); runUpdate(1 / 60); out.aBoostRingSpeedsYouUp = R.vx > v0 + 4 && R.lights >= l0 + 3; }
      { const R = run; const a = { x: R.px + 5, y: R.py + 8, kind: "lamp", id: 7777 }; R.teth = a; const [lo, hi, v] = perfectWindow(R); const ang = (hi + 8) * Math.PI / 180, sp = v + 2; R.vx = Math.cos(ang) * sp; R.vy = Math.sin(ang) * sp; const l1 = R.lights, p1 = R.perfects; swingHold(false); out.aNearMissReleaseIsStillGood = R.lights === l1 + 1 && R.perfects === p1; }
      { const S = stageSave(), keep = JSON.stringify(S.best), kw = save.who, km = save.met, lit = n => { S.best = {}; for (let i = 1; i <= n; i++) S.best[i] = { stars: 1, time: 20 }; }, ids = () => CAST.LIST.filter(CAST.owns).map(p => p.id).join();
        lit(9); save.who = null; save.met = {}; out.onlyTheLamplighterAtFirst = ids() === "lamplighter" && CAST.now().id === "lamplighter" && !CAST.pick("courier") && CAST.now().id === "lamplighter";
        lit(10); const f = CAST.meet(true); out.aLitDistrictBringsSomeoneNewOnce = f.length === 1 && f[0].id === "courier" && CAST.meet(true).length === 0 && CAST.pick("courier") && CAST.now().id === "courier" && HERO.look().short === 1;
        lit(60); out.theWholeCityBringsEveryoneButTheSecret = CAST.LIST.filter(CAST.owns).length === 7 && !CAST.owns(CAST.byId("daybreak")); for (const n in S.best) S.best[n].stars = 3; out.everyStarBringsTheSecret = CAST.owns(CAST.byId("daybreak"));
        out.harderDistrictsBringHigherRanks = CAST.LIST.every((p, i, L) => !i || p.rank >= L[i - 1].rank); lit(3); out.aPersonYouHaventEarnedNeverPlays = CAST.now().id === "lamplighter";
        { let bad = 0; const c = document.createElement("canvas"); c.width = c.height = 200; const x = c.getContext("2d"); for (const p of CAST.LIST) for (const m of ["swing", "fly", "roll", "stand", "run", "wave", "pole", "sit", "kneel"]) { x.clearRect(0, 0, 200, 200); CAST.wear(p); const h = HERO.still(m, { angle: 0.3, rot: 0.2, vx: 12, vy: 2 }); if (m === "roll") h.ball = true; HERO.draw(x, h, 100, 100, 2, 0, false, { tail: 1 }); const d = x.getImageData(0, 0, 200, 200).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; if (n < 1500) bad++; } out.everyoneHasEveryMove = !bad; }
        castSeen = "daybreak"; openSheet("cast"); out.theSecretStaysSecret = !/Daybreak/.test($("shopList").textContent); out.everyoneIsOnTheCharacterScreen = $("shopList").querySelectorAll("[data-cast]").length === CAST.LIST.length && !$("shopList").querySelector("[data-wear]");
        lit(10); save.who = null; let on = 0; castReveal(CAST.byId("courier"), () => on++); $("shopList").querySelector("[data-wear]").click(); out.meetingSomeoneThenGoesOn = on === 1 && save.who === "courier" && $("sheet").hidden && !castNew;
        { let past = 0; save.who = null; for (const shut of [() => $("sheet").click(), () => $("sheetClose").click(), () => $("shopList").querySelector("[data-later]").click()]) { castReveal(CAST.byId("courier"), () => past++); shut(); } out.howeverYouCloseItYouGoOn = past === 3 && $("sheet").hidden && !castNew;
          castReveal(CAST.byId("courier"), () => past++); const told = !save.met.courier; document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); out.escapeClosesItToo = past === 4 && $("sheet").hidden && !castNew; out.metOnlyOnceTheCardCloses = told && !!save.met.courier;
          { const box = $("toasts"), n = document.createElement("div"); n.className = "toast"; n.textContent = "A notice"; box.appendChild(n); castReveal(CAST.byId("courier")); out.noNoticeCoversSomeoneNew = !box.children.length && toastQueue.some(q => q[0] === "A notice"); $("sheetClose").click(); toastQueue.splice(toastQueue.findIndex(q => q[0] === "A notice"), 1); }
          const seen = []; castReveal([CAST.byId("stargazer"), CAST.byId("daybreak")], () => past++); while (castNew && seen.length < 5) { seen.push(castNew.id); $("sheetClose").click(); } out.twoNewPeopleTakeTurns = seen.join() === "stargazer,daybreak" && past === 5; }
        { let fine = true; for (const bad of ["x", 3, true, ["courier"], null]) { save.met = bad; const f = CAST.meet(true); fine = fine && f.length === 1 && CAST.meet(true).length === 0; } out.aDamagedListOfPeopleMetMends = fine; }
        S.best = JSON.parse(keep); save.who = kw; save.met = km; castSeen = null; $("sheet").hidden = true; CAST.wear(); }
      save.look = null; stageSave().best = {}; for (let n = 1; n <= 6; n++) stageSave().best[n] = { stars: 1, time: 30 }; starRewards(); out.starsUnlockLooks = runnerLook().own.s1 === 1;
      startStage(25); out.windStagesHaveGusts = run.stageInfo.wind && run.winds.length > 0; { const R = run, w = R.winds[0]; R.teth = null; R.hold = false; R.roof = null; R.blds.length = 0; R.px = (w.x0 + w.x1) / 2; R.py = 30; R.vx = 10; R.vy = 0; R.inv = 1; for (let q = 0; q < 30; q++) runUpdate(1 / 60); out.windPushesYou = Math.sign(R.vx - 10 + (w.f < 0 ? 0 : 0)) === Math.sign(w.f) || Math.abs(R.vx - 10) > 1; }
      stageSave().unlocked = 60; startStage(21); { const R = run; R.blds.length = 0; R.teth = null; R.hold = false; R.roof = null; R.inv = 0; R.streetT = 0; R.power = null; R.py = 0.6; R.vy = -8; const h0 = R.hearts; for (let q = 0; q < 3; q++) runUpdate(1 / 60); out.aFallInTheHarbourSplashesAndEndsTheTry = runnerTheme(R.px).water && R.hearts === h0 && !!R.splash && R.failed && R.lastWhy === WET_WHY; }
      { let done = false; save.opening = 0; playOpening(() => { done = true; }); const shown = !$("opening").hidden; $("opSkip").click(); out.theOpeningPlaysAndCanBeSkipped = shown && done && $("opening").hidden && save.opening === 1; }
      // What stands right after a long roof stays under the first swing off it, on every stage.
      { let bad = 0, seen = 0; for (let n = 4; n <= 60; n++) { startStage(n); const R = run; swingGen(R, R.stageLen + 20); for (const q of roofPlan(R)) if (q.built) for (const b of R.blds) if (b.x0 >= q.x1 && b.x0 < q.x1 + 26 && b.x0 < R.stageLen) { seen++; if (b.h > Math.max(7, q.h - 11) + 0.01) bad++; } } out.afterALongRoofTheWayIsClear = seen > 80 && !bad; }
      // The music is earned layer by layer, and a fall takes it all.
      { startStage(6); const R = run, lv = []; for (const by of [0.12, 0.12, 0.12, 0.3, 0.3, 0.3]) { tuneUp(R, by); music.grow = R.tune; music.layers = 2; lv.push(musicLevel()); } tuneUp(R, -0.15); music.grow = R.tune; const less = musicLevel(); musicFall(); music.layers = 2; out.theMusicGrowsAndFalls = lv.join() === [...lv].sort().join() && lv[0] === 0 && lv[5] === 5 && less === 4 && musicLevel() === 0; }
      // The copy in the keychain comes back to an empty city, and never replaces one with lights in it.
      { const k0 = JSON.stringify(save), set = localStorage.getItem("echo-save-v1"); stageSave().best = { 1: { stars: 2, time: 30 }, 2: { stars: 1, time: 40 } }; stageSave().ghosts = { 1: "x".repeat(999) }; const text = keepText(); const no = keepBack([text]); stageSave().best = {}; const yes = keepBack(["broken{", text]); out.aCopyBringsTheCityBack = !no && yes && litIn(save) === 2 && !text.includes("xxxx"); const o = JSON.parse(k0); for (const q of Object.keys(save)) delete save[q]; Object.assign(save, o); if (set) localStorage.setItem("echo-save-v1", set); }
      // All sixty windows have their own scene, neighbours never share the visitor's pose, and each one draws, moving and still.
      { const c = document.createElement("canvas"); c.width = 210; c.height = 290; const g = c.getContext("2d"), seen = new Set(); let bad = "", same = 0; for (let n = 1; n <= 60; n++) { const w = SCENES.own(n); if (!w) { bad += n + " "; continue; } seen.add(String(w.draw)); if (n > 21 && n % 10 !== 1 && w.hero === SCENES.own(n - 1).hero) same++; try { for (const [t, k] of [[0, 1], [6.3, 1], [2, 0]]) { g.save(); w.draw(g, 0, 288, t, k); if (w.over) w.over(g, 0, 288, t, k); g.restore(); } } catch (e) { bad += n + ":" + e.message + " "; } } out.everyWindowHasItsOwnScene = !bad && seen.size === 60 && !same; if (bad || same) console.log("windows", bad, same); }
      // The tower at home: lit windows, one bright edge for the next, the rest dark.
      // House rule (Alejandro, Dec 24 2026): nothing religious, in any faith, in what the game says.
      { save.cameBack = 5; const n0 = toastQueue.length + document.querySelectorAll(".toast").length, seen = () => toastQueue.map(q => q[0]).join() + $("toasts").innerHTML; welcomeBack(); const first = /Your 5 windows are still lit/.test(seen()); welcomeBack(); out.progressThatComesBackSaysSoOnce = first && save.cameBack === undefined && toastQueue.length + document.querySelectorAll(".toast").length === n0 + 1; }
      out.theOldNameIsGone = !/lumen ?rush|\blumen\b/i.test(document.title + " " + document.body.textContent + " " + HUNT) && document.querySelector(".wordmark").innerHTML === "Rooftop<br>Lantern";
      { const said = [STAGE_CHAPTERS, STAGE_PEOPLE, STAGE_SAYS, DAILY_PEOPLE, CHAPTER_STORY, DAILY_MODS.map(m => [m.name, m.text]), CHAPTER_REWARD].flat(3).join(" ") + " " + document.body.textContent, hit = said.match(/\b(church|chapel|cathedral|mosque|minaret|temple|synagogue|shrine|altar|steeple|pray\w*|prayer|bless\w*|holy|sacred|divine|heaven\w*|hell|angels?|demons?|devil|gods?|goddess|saints?|priest|bishop|monk|nun|choir|hymn|carols?|gospel|psalm|sermon|soul|sin|miracles?|christmas|xmas|easter|hanukkah|ramadan|diwali|santa|bells?|candles?)\b/i); out.nothingReligiousInTheWords = !hit; if (hit) console.log("religious word", hit[0]); }
      { const S = stageSave(), b0 = S.best; S.best = {}; for (let n = 1; n <= 12; n++) S.best[n] = { stars: 1, time: 30 }; out.homeShowsTheNextDarkWindow = homesNear(13).join("") === "1120000000" && homesNear(1).length === 10; S.best = b0; }
      // A wall met while she still holds a rope is a bump, not a fall; the same wall without one ends the try.
      { const hit = held => { startStage(9); const R = run; R.haz.length = 0; R.roof = null; R.roofRuns = []; R.inv = 0; R.hold = false; R.px = 60; R.py = 16; R.vx = 14; R.vy = 0; R.blds = [{ x0: 61, x1: 75, h: 34 }]; const a = { x: 60, y: 28, type: "lamp" }; R.anchors = [a]; R.teth = null; if (held) { R.teth = a; R.L = 12; R.hold = true; } for (let q = 0; q < 12 && !R.fell; q++) runUpdate(1 / 60); return !!R.fell; }; out.aRopeSavesHerFromAWall = !hit(true) && hit(false); }
      startStage(15); out.eachDistrictHasItsOwnMusic = music.district && music.district.base === 146.83; { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; let rang = 0; const l0 = sfx.lamp; sfx.lamp = () => { rang++; }; for (let q = 0; q < 10; q++) runUpdate(1 / 60); const early = rang; for (let q = 0; q < 200; q++) runUpdate(1 / 60); sfx.lamp = l0; out.theLampRingsOnceWhenSheCatchesIt = R.cleared && early === 0 && rang === 1 && R.homeAt > R.clearAt; }
      { const od = outageDistrict(); startStage(od * 10 + 2); const R = run; out.theOutageDistrictFlickers = R.outage === true && R.anchors.some(a => a.flicker); let offSeen = false; for (let q = 0; q < 240; q++) { runUpdate(1 / 60); for (const a of R.anchors) if (a.off && a === R.aim) offSeen = true; } out.aDarkAnchorIsNeverTheTarget = !offSeen; }
      for (const n of [44, 45, 50]) { startStage(n); swingGen(run, run.stageLen + 60); if (run.anchors.some(a => a.tree && a.x > run.stageLen + 1 && a.x < run.stageLen + 17)) out.theHomePlotHasNoStrayTreetop = false; } if (out.theHomePlotHasNoStrayTreetop !== false) out.theHomePlotHasNoStrayTreetop = true;
      startStage(25); { const R = run; R.blds.length = 0; R.teth = null; R.hold = false; R.roof = null; R.anchors = []; R.py = 6; R.vy = -12; R.inv = 1; let md = 0; for (let q = 0; q < 30; q++) { runUpdate(1 / 60); md = Math.max(md, R.danger || 0); } out.theFallWarningShowsOverWaterToo = md > 0; }
      { save.dm = { v: 2, day: today(), list: DM_POOL.map((_, i) => ({ i, prog: 0, done: false })), all: true }; startStage(2); const R = run; for (let q = 0; q < 60 * 60 && !R.cleared; q++) { runnerAuto(); R.inv = 1; R.hearts = 3; runUpdate(1 / 60); }
        const pr = k => save.dm.list.find(m => DM_POOL[m.i].k === k).prog; out.missionsCountWhatYouDo = pr("home") === 1 && pr("perfect") > 0 && pr("pchain") > 0 && pr("lights") > 0 && pr("free") > 0 && pr("stars") >= 1; }
      startStage(3); { const R = run; R.teth = null; R.hold = false; R.roof = null; R.blds.length = 0; R.inv = 2; R.px = 100; R.py = 30; R.vx = 10; R.vy = 0; const tt = 0.5; R.haz = [{ kind: "drone", x: 105, y0: 30 + 0.9 - SWING.G * tt * tt / 2, amp: 0, ph: 0 }]; runUpdate(1 / 60); runUpdate(1 / 60); out.aDroneOnYourPathWarnsYou = R.haz[0].warn > 0; }
      { const S = stageSave(); const a0 = (S.att && S.att[7]) || 0; startStage(7); startStage(7); out.attemptsCountEachTry = S.att[7] === a0 + 2 && run.attempt === a0 + 2;
        const R = run; R.teth = null; R.px = R.stageLen * 0.4; R.inv = 0; R.hearts = 1; delete (S.pct || {})[7]; swingHit(R, "A night bird hit you"); showStageCard(false); out.theFailCardTipFitsWhatHitYou = /night birds/.test($("stPerson").textContent); out.failingRecordsYourBestPercent = R.failPct === 40 && R.newBestPct === true && S.pct[7] === 40; }
      startStage(8); { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; R.vx = 18; R.vy = 3; let jump = 0, still = 9, vx = R.vx, vy = R.vy; for (let q = 0; q < 200; q++) { const x = R.px, y = R.py, on = R.homeAt == null; runUpdate(1 / 60); if (on && R.homeAt == null && q > 0) { still = Math.min(still, Math.hypot(R.px - x, R.py - y) * 60); jump = Math.max(jump, Math.hypot(R.vx - vx, R.vy - vy)); } vx = R.vx; vy = R.vy; }
        const post = R.stageLen + HOME.X + HOME.POST; out.youLandOnTheirRoofAtTheEnd = R.cleared && R.roof && R.roof.home && Math.abs(R.py - HOME.H) < 0.01 && R.px < post && R.px > post - 3; out.sheNeverStopsInTheAirOnTheWayHome = still > 8 && jump < 1.5; if (!out.sheNeverStopsInTheAirOnTheWayHome) console.log("home", still, jump); }
      startStage(9); { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; runUpdate(1 / 60); const early = (swingHold(true), swingHold(false), $("stageCard").hidden); for (let q = 0; q < 130; q++) runUpdate(1 / 60); swingHold(true); swingHold(false); out.aTapAfterLandingSkipsToResults = early && !$("stageCard").hidden && !R.cardTO; $("stageCard").hidden = true; }
      startStage(10); { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.pChainBest = 5; R.nearN = 2; R.odN = 1; R.hitsTaken = 0; R.px = R.stageLen + 0.5; R.py = 30; for (let q = 0; q < 130; q++) runUpdate(1 / 60); swingHold(true); swingHold(false); const t = $("stageCard").querySelector(".copy").innerText; out.theResultsAreAPictureNotAScoreboard = !$("stageCard").hidden && !/[0-9★✦×]/.test(t) && $("stTitle").textContent === SCENES.homeLine(10); $("stageCard").hidden = true; }
      startStage(13); { const R = run; R.roof = null; R.blds.length = 0; R.haz.length = 0; R.haz.push({ kind: "wire", x0: R.px + 20, x1: R.px + 28, y: 44 }); const z = R.haz[0]; if (!z) out.skimmingAWireIsACloseCall = false; else { R.teth = null; R.inv = 0; R.hearts = 3; const l0 = R.lights; R.px = z.x0 + 0.2; R.py = z.y + 0.9; R.vx = 12; R.vy = 0; for (let q = 0; q < 200 && R.px < z.x1 + 0.5; q++) { R.py = z.y + 0.9; R.vx = 12; R.vy = 0; runUpdate(1 / 60); } out.skimmingAWireIsACloseCall = z.near === true && !z.hit && R.hearts === 3; } }
      startStage(9); { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; for (let q = 0; q < 60 * 6; q++) runUpdate(1 / 60); out.theDarkStaysBackAfterYouWin = R.px - R.darkX > 20; const l0 = R.lights; swingHold(true); swingHold(false); for (let q = 0; q < 5; q++) runUpdate(1 / 60); out.tapsDoNothingAfterTheFinish = !R.teth && R.lights === l0 && R.roof && R.roof.home; }
      { const S = stageSave(); S.pct = S.pct || {}; S.pct[11] = 30; startStage(11); const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen * 0.31; R.py = 30; runUpdate(1 / 60); out.passingYourBestCelebrates = R.passedBest === true && R.msgs.some(m => m.text === "Further than ever"); }
      { startStage(20); let R = run; const sh = R.ups.find(u => u.kind === "shard"); runUpdate(1 / 60); const x1 = sh.x; for (let q = 0; q < 30; q++) runUpdate(1 / 60); const drift = sh.x !== x1;
        startStage(30); R = run; R.stageT = 30; runUpdate(1 / 60); const tide = R.tide > 5; startStage(40); const glitch = run.glitch && run.anchors.some(a => a.flicker);
        out.everyBossHasItsOwnTwist = drift && tide && glitch && BOSSES.length === 6 && run.bossK === 3; }
      { const keep = DAILY_MODS.slice(); DAILY_MODS.fill(keep.find(m => m.id === "spring")); startStage(0); swingGen(run, 400); const springy = run.mod === "spring" && run.anchors.filter(a => a.type === "spring").length >= 5; DAILY_MODS.fill(keep.find(m => m.id === "moon")); startStage(0); const R = run; R.teth = null; R.hold = false; R.roof = null; R.blds.length = 0; R.py = 40; R.vy = 0; R.inv = 1; runUpdate(1 / 60); const moon = R.mod === "moon" && R.vy > -22 * 1 / 60 + 0.01; keep.forEach((e, i) => (DAILY_MODS[i] = e)); out.theDailyStageHasTodaysRule = springy && moon; }
      { const L = runnerLook(); const ownBefore = JSON.stringify(L.own); save.capsules = 300; for (let q = 0; q < 300; q++) openCapsule(); const gotReward = [["t", RUNNER_TOPS], ["s", RUNNER_SHOES], ["b", RUNNER_BOARDS]].some(([k, list]) => list.some((it, i) => it.reward != null && L.own[k + i]));
        const S = stageSave(); for (let n = 1; n <= 10; n++) S.best[n] = S.best[n] || { stars: 1, time: 20 }; save.chapDone = {}; grantChapterRewards(false); const [k0, i0] = chapterRewardItem(0);
        out.districtRewardsAreEarnedNotFoundAndOldSavesGetThem = !gotReward && !!L.own[k0 + i0]; }
      // Audit fixes: a cleared stage can't be failed; dying at the finish isn't a clear; one render loop; a release while paused counts.
      startStage(1); { const R = run; R.cleared = true; R.inv = 0; R.hearts = 1; swingHit(R, "test"); out.aClearedStageCantBeHit = R.hearts === 1 && !R.failed; }
      startStage(5); { const R = run; R.over = 0.001; R.px = R.stageLen + 1; R.inv = 1; runUpdate(1 / 60); out.dyingAtTheFinishIsNotAClear = !R.cleared; }
      startStage(1); startStage(1); out.retryingKeepsOneRenderLoop = runLoop.on === true;
      startStage(1); { const R = run; swingHold(true); R.paused = true; swingHold(false); R.paused = false; out.aReleaseWhilePausedCounts = R.hold === false; }
      // The Night shift's "keep going?" offer: pause can't open over it, and its clock waits while the app is hidden.
      { startRun({}); save.glow = 500; const R = run; R.inv = 0; R.hearts = 1; runHit(); const offered = !$("runContinue").hidden;
        $("runPauseBtn").click(); out.pauseCantOpenOverKeepGoing = offered && $("runPause").hidden; $("runContinueNo").click(); }
      // A helping hand: failing a stage again and again slows the dark a little; clearing it resets.
      { const S = stageSave(); S.unlocked = 60; S.fails = {}; delete S.best[12]; startStage(12); const a0 = run.assist; run.inv = 0; run.hearts = 1; runHit(); run.inv = 0; startStage(12); const a1 = run.assist; run.inv = 0; run.hearts = 1; runHit(); startStage(12); const a2 = run.assist;
        S.fails[12] = 9; startStage(12); const cap = run.assist; const extra = run.extraHeart === true && run.hearts === 4 + runUpg("heart"); S.fails[40] = 9; startStage(40); const capB = run.assist; $("chapIntro").hidden = true;
        startStage(12); const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; for (let q = 0; q < 60 && !R.cleared; q++) runUpdate(1 / 60);
        out.threeMissesInARowGiveAnExtraHeart = extra; out.failingAgainSlowsTheDarkALittle = a0 === 0 && a1 > 0 && a2 > a1 && cap === 0.45 && capB === 0.45 && R.cleared && !S.fails[12]; }
      startStage(3); run.inv = 0; run.hearts = 1; runHit(); out.theLastHeartShattersTheFigure = Array.isArray(run.shatter) && run.shatter.length > 10;
            openSheet("stages"); out.theCityMapShowsSixtyHomes = document.querySelectorAll("#shopList .bld").length === 60 && document.querySelectorAll("#shopList .bld.boss").length === 6 && document.querySelectorAll("#shopList .district").length === 6;
            { const nb = document.querySelector("#shopList .bld:not([disabled])"); nb.click(); out.tappingAHomeShowsWhoLivesThere = document.querySelector("#shopList .map-pick").textContent.includes(stagePerson(Number(nb.dataset.pick))[0]); }
      document.getElementById("sheet").hidden = true; run = null;
      return out;
    });
    for (const [k, v] of Object.entries(r)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    check("no page errors", errors.length === 0, errors[0]);
    // The people: every stage has someone waiting; clearing it brings them light.
    {
      const pr = await page.evaluate(async () => {
        const o = {}; o.sixtyPeople = STAGE_PEOPLE.length === STAGES_N && STAGE_PEOPLE.every(p => p[0] && p[1]);
        stageSave().unlocked = 60; startStage(4); const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; runUpdate(1 / 60); o.teleportClears = R.cleared === true;
        await new Promise(r => setTimeout(r, 3700));
        o.theCardNamesWhoYouReached = $("stTitle").textContent.replace(/\u00a0/g, " ").includes(stagePerson(4)[0]) && $("stPerson").textContent === SCENES.says(4); o.everyoneHasSomethingToSay = STAGE_SAYS.length === STAGES_N && STAGE_SAYS.every(x => x.length > 5 && x.length < 60);
        { startStage(5); const C = run; C.routeAll = [{ x: 0, y: 20 }, { x: 20, y: 26 }, { x: 40, y: 22 }, { x: 60, y: 28 }]; C.teth = null; C.hold = false; C.inv = 9; C.px = C.stageLen + 0.5; C.py = 30; for (let q = 0; q < 60 && !C.cleared; q++) runUpdate(1 / 60); await new Promise(r => setTimeout(r, 3700)); R.stageTime = C.stageTime; R.motesGot = C.motesGot; R.motesTotal = C.motesTotal; R.perfects = C.perfects; R.cleared2 = C.cleared; }
        o.theSkyTellsYourRealTimeAndLanterns = R.cleared2 && !$("stSky").hidden && $("skyNote").textContent.includes(`${R.stageTime.toFixed(1)} seconds`) && $("skyCount").textContent === "Four lanterns, one night"; $("stSky").click(); o.yourSkyOpensAndGoesBack = $("stageCard").dataset.view === "sky"; $("skyBack").click(); o.yourSkyOpensAndGoesBack = o.yourSkyOpensAndGoesBack && $("stageCard").dataset.view === "window";
        o.homesLitCountsClearedStages = homesLit() >= 1;
        run = null; showTitle(); o.homeShowsHomesRelit = $("heroLine").textContent.startsWith(homesLit() === 1 ? "One window" : `${homesLit()} windows`) && !$("stagesBtn").hidden;
        o.dailyHasANamedNeighbour = stagePerson(0)[0] && stagePerson(0)[0] !== "A stranger";
        return o;
      });
      for (const [k, v] of Object.entries(pr)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    }
    // The halfway lantern on long stages.
    {
      const cp = await page.evaluate(async () => {
        const o = {}; stageSave().unlocked = 60; delete stageSave().best[25]; delete stageSave().ghosts[25]; stageSave().fails = { 25: 6 }; startStage(25); let R = run;
        for (let q = 0; q < 60 * 90 && !R.cp; q++) { runnerAuto(); R.inv = 1; R.hearts = 3; runUpdate(1 / 60); }
        o.passingHalfwaySetsACheckpoint = !!R.cp;
        R.inv = 0; R.hearts = 1; swingHit(R, "test"); await new Promise(r => setTimeout(r, 1300));
        o.theFailCardOffersHalfway = !$("stFromCp").hidden;
        $("stFromCp").click(); R = run;
        o.startingFromHalfwayIsPastTheMiddle = R.cpUsed === true && R.px > R.stageLen * 0.45 && !R.over;
        for (let q = 0; q < 60 * 90 && !R.cleared; q++) { runnerAuto(); R.inv = 1; R.hearts = 3; runUpdate(1 / 60); }
        o.aHalfwayClearIsOneStarAndNoGhost = R.cleared && R.stageStars === 1 && stageSave().best[25].stars === 1 && !stageSave().ghosts[25];
        return o;
      });
      for (const [k, v] of Object.entries(cp)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    }
    // Audit round 5: pause after a clear, drone close calls, HUD stars after a Night shift, friend-race retry, daily links.
    {
      const a5 = await page.evaluate(async () => {
        const o = {}; stageSave().unlocked = 60; save.chapSeen = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 };
        startStage(2); runHud(); startRun({}); runHud(); startStage(2); runHud(); o.starsShowOnAStageAfterANightShift = !$("runStars").hidden;
        startStage(3); { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; runUpdate(1 / 60); $("runPause").hidden = true; $("runPauseBtn").click(); document.dispatchEvent(new Event("visibilitychange")); o.noPauseAfterTheFinish = R.cleared === true && $("runPause").hidden && !R.paused; clearTimeout(R.cardTO); }
        const flyPast = (dy) => { startStage(12); const R = run; R.haz = []; R.anchors = R.anchors.filter(a => a.x < R.px - 5); R.teth = null; R.hold = false; R.inv = 0; R.hearts = 3; const y = R.py, z = { kind: "drone", x: R.px + 6, y0: y + 0.9 + dy, amp: 0, ph: 0 }; R.haz.push(z);
          for (let q = 0; q < 120 && R.px < z.x + 4; q++) { R.py = y; R.vy = 0; R.vx = 12; runUpdate(1 / 60); } return [R.nearN || 0, R.hitsTaken || 0]; };
        const hit = flyPast(0), skim = flyPast(2.6); o.hittingADroneIsNotACloseCall = hit[1] === 1 && hit[0] === 0; o.skimmingADroneIsACloseCall = skim[0] === 1 && skim[1] === 0;
        const race = { n: 25, time: 30, trace: [[0, 30], [5, 31], [10, 32]] }; startStage(25, { race }); $("stNext").dataset.go = "25"; $("stNext").click(); o.retryKeepsTheFriendsGhost = run.stage === 25 && run.race === race && run.raceTime === 30; $("stageCard").hidden = true;
        startStage(6); { const R = run; R.ghostTrace = Array.from({ length: 4000 }, (_, i) => [i * 0.5, 30]); R.ghostLabel = "BEST"; R.teth = null; R.inv = 9; R.stageT = 3; R.px = R.stageLen * 0.21; runUpdate(1 / 60); runHud(); const el = $("runSplit");
          o.aSplitShowsYouAheadOfYourGhost = R.splitN === 1 && R.split && R.split.d < 0 && !el.hidden && el.classList.contains("ahead") && el.textContent.includes("vs best") && el.textContent.includes("20%");
          o.yourGhostShowsOnTheJourneyBar = !$("jGhost").hidden && parseFloat($("jGhost").style.left) > 0;
          o.ghostTimeAtADistance = Math.abs(stageGhostTimeAt([[0, 0], [1, 0], [3, 0]], 2) - 0.25) < 1e-9 && stageGhostAt([[4, 30], [6, 30]], 0.1)[0] === 4 && stageGhostAt([[4, 30], [6, 30]], 0.15)[0] === 5 && stageGhostTimeAt([[0, 0], [1, 0]], 5) === null; }
        startStage(7, { race: { n: 7, time: 99, trace: [[0, 30], [1, 30], [2, 30]] } }); { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; for (let q = 0; q < 130; q++) runUpdate(1 / 60); swingHold(true); swingHold(false);
          o.theCardSaysHowMuchYouBeatYourFriendBy = /^You beat your friend by [\d.]+ seconds/.test($("stNote").textContent) && $("jGhost").hidden; $("stageCard").hidden = true; }
        { const S = stageSave(), keep = S.best[4]; S.best[4] = { stars: 2, time: 33 }; mapPick = 4; const won = stagesHtml(); delete S.best[4]; const dark = stagesHtml(); if (keep) S.best[4] = keep; mapPick = null;
          o.theCityMapShowsTheirLitWindowAndWhatTheySaid = /class="pw lit"/.test(won) && won.includes(SCENES.says(4)) && /class="pw"/.test(dark) && !dark.includes(SCENES.says(4)); }
        o.dailyLinksSayWhichDay = stageLink(0, 10, [[0, 0], [1, 1]]).includes(`&d=${dayNumber()}`) && !stageLink(5, 10, [[0, 0], [1, 1]]).includes("&d=");
        run = null; showTitle(); return o;
      });
      for (const [k, v] of Object.entries(a5)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    }
    // Boss rush: every boss you've beaten, back to back, on one set of hearts.
    {
      const br = await page.evaluate(async () => {
        const o = {}, S = stageSave(); S.unlocked = 60; for (let n = 10; n <= 60; n += 10) delete S.best[n]; S.best[10] = { stars: 1, time: 40 };
        showTitle(); openSheet("stages"); o.bossRushIsShutWithOneBoss = !document.querySelector("button[data-rush]");
        S.best[20] = { stars: 2, time: 45 }; openSheet("stages"); o.bossRushOpensWithTwoBosses = !!document.querySelector("button[data-rush]");
        const best = JSON.stringify(S.best), att = JSON.stringify(S.att || {}); $("sheet").hidden = true; startRush(); let R = run;
        o.bossRushStartsAtTheFirstBoss = R.stage === 10 && R.rush && R.hearts === 3;
        for (let q = 0; q < 60 * 120 && !R.cleared; q++) { runnerAuto(); R.inv = 1; if (q === 60) R.hearts = 1; runUpdate(1 / 60); }
        await new Promise(r => setTimeout(r, 1900)); const R2 = run;
        o.beatingABossGivesOneHeartBack = R2 !== R && R2.stage === 20 && R2.hearts === 2 && R2.rush.i === 1;
        R2.inv = 0; R2.hearts = 1; swingHit(R2, "A night bird hit you"); await new Promise(r => setTimeout(r, 900));
        o.losingShowsTheBossRushCard = !$("stageCard").hidden && /stopped you\.$/.test($("stTitle").textContent) && /^1 of 2 beaten/.test($("stPerson").textContent) && $("stNext").dataset.go === "rush";
        o.bossRushLeavesStageRecordsAlone = JSON.stringify(S.best) === best && JSON.stringify(S.att || {}) === att && !(S.fails || {})[20];
        $("stNext").click(); o.againStartsANewRush = run && run.rush && run.rush.i === 0 && run.stage === 10 && $("stageCard").hidden;
        run = null; showTitle(); return o;
      });
      for (const [k, v] of Object.entries(br)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    }
    // Audit round 6: splits and the ghost, boss rush, hearts at the start, Free swing.
    {
      const a6 = await page.evaluate(async () => {
        const o = {}, S = stageSave(); S.unlocked = 60; save.chapSeen = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 };
        startStage(6); { const R = run; R.split = { d: 1, t: R.t, n: 1 }; runHud(); const shown = !$("runSplit").hidden; R.over = 0.001; runHud(); o.theSplitChipGoesWhenYouFail = shown && $("runSplit").hidden; }
        S.fails = S.fails || {}; const f5 = S.fails[5]; S.fails[5] = 3; runHud.c = null; startStage(5); runHud(); o.anExtraHeartDoesntPopInAtTheStart = run.extraHeart === true && !/back|broke/.test($("runHearts").innerHTML); if (f5) S.fails[5] = f5; else delete S.fails[5];
        const b10 = S.best[10], b20 = S.best[20], b30 = S.best[30], a20 = (S.att || {})[20]; delete S.best[10]; S.best[20] = { stars: 1, time: 45 }; S.best[30] = { stars: 1, time: 50 }; S.att = S.att || {}; S.att[20] = 9;
        $("stNote").textContent = "left over"; startRush(); { const R = run; o.aBossRushSaysNoAttempt = R.rush && R.stage === 20 && R.stageLen >= 800 && R.attempt === 0;
          R.teth = null; R.hold = false; R.px = R.stageLen * 0.6; R.py = 30; R.inv = 9; runUpdate(1 / 60); o.noHalfwayLanternInABossRush = R.px > R.stageLen * 0.5 && !R.cp;
          showRushCard(false); o.theBossRushCardHasNothingLeftOver = !/left over/.test($("stageCard").textContent) && $("stSky").hidden; $("stageCard").hidden = true; }
        startRush(); { const R = run; Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; runUpdate(1 / 60);
          await new Promise(r => setTimeout(r, 2000)); o.theNextRushBossWaitsPausedInTheBackground = run !== R && run.rush && run.paused === true && !$("runPause").hidden; delete document.hidden; $("runPause").hidden = true; }
        if (b10) S.best[10] = b10; if (b20) S.best[20] = b20; else delete S.best[20]; if (b30) S.best[30] = b30; else delete S.best[30]; if (a20) S.att[20] = a20; else delete S.att[20];
        { const near = () => { run.dist = 650 * RUN.M; run.inv = 9; runUpdate(1 / 60); return run.ev; }; startRun({}); const normal = !!near(); startRun({ free: true }); o.freeSwingHasNoHeartOfTheDark = normal && run.free && !near(); }
        { const r0 = runSave(), td = r0.tutDone; r0.tutDone = false; startStage(1); const R = run; let seen = ""; const x0 = R.px; const step = () => runUpdate((R.slow || 1) / 60);   /* the game loop slows time the same way */
          for (let q = 0; q < 600; q++) step(); const first = R.tutText, still = Math.abs(R.px - x0) < 4 && !!R.teth;
          swingHold(true); step(); const second = R.tutText; swingHold(false); const kept = !!R.teth; step(); const back = R.tutText; swingHold(true);
          for (let q = 0; q < 900 && R.tut === 1; q++) { step(); if (R.tutNow) { seen = R.tutText; swingHold(false); break; } }
          o.theFirstLessonWaitsForHoldThenSaysLetGo = first === "Hold" && still && second === "Keep holding" && kept && back === "Hold" && seen === "Let go" && !R.teth && R.tut === 2; r0.tutDone = td; }
        run = null; showTitle(); return o;
      });
      for (const [k, v] of Object.entries(a6)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    }
    // Design review: the pause menu and the results card on a phone.
    {
      const dr = await page.evaluate(async () => {
        const o = {}, S = stageSave(); S.unlocked = 60; runSave().tutDone = 1;
        const said = [], ft = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { said.push(String(t)); return ft.call(this, t, ...a); };
        const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        startStage(2); await frame(); const titleWhilePlaying = said.some(t => /window|dark/.test(t));
        $("runPauseBtn").click(); run.drawnPaused = false; said.length = 0; await frame();
        o.theStageTitleHidesBehindThePauseMenu = titleWhilePlaying && run.paused && !said.some(t => /window|is dark/.test(t));
        CanvasRenderingContext2D.prototype.fillText = ft;
        const lines = [...$("pzGoals").querySelectorAll("span")].map(s => Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight === "normal" ? 20 : getComputedStyle(s).lineHeight)));
        o.eachPauseGoalFitsOnOneLine = lines.length === 3 && lines.every(n => n <= 1);
        const R = run; $("runQuit").click(); o.oneTapOnQuitAsksFirst = run === R && !$("runPause").hidden && /\?/.test($("runQuit").textContent);
        $("runResume").click(); $("runPauseBtn").click(); o.quitAsksAgainAfterAResume = run === R && !/\?/.test($("runQuit").textContent);
        $("runQuit").click(); $("runQuit").click(); o.aSecondTapOnQuitLeaves = run === null && screen === "title";
        const pb = $("runPauseBtn").getBoundingClientRect(); startStage(2); await frame(); const pb2 = $("runPauseBtn").getBoundingClientRect();
        o.thePauseButtonIsABigEnoughTarget = pb2.width >= 44 && pb2.height >= 44;
        { const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; for (let q = 0; q < 5; q++) runUpdate(1 / 60);
          await new Promise(r => setTimeout(r, 4200)); const ct = $("stTitle").getBoundingClientRect().top;
          o.theLitWindowStaysAboveItsWords = !$("stageCard").hidden && SCENES.SILL * innerHeight / 852 <= ct;
          toast("Award · <b>Test</b> · +1 lights"); await new Promise(r => setTimeout(r, 300)); const tb = $("toasts").lastElementChild && $("toasts").lastElementChild.getBoundingClientRect(), bb = $("stTitle").getBoundingClientRect();
          o.anAwardDoesntCoverTheirThankYou = !!tb && tb.height > 0 && tb.bottom <= bb.top; }
        $("stageCard").hidden = false; $("stRetry").hidden = false; const rt = $("stRetry").getBoundingClientRect(); o.retryIsABigEnoughTarget = rt.height >= 44 && rt.width >= 88; $("stageCard").hidden = true;
        run = null; showTitle(); return o;
      });
      for (const [k, v] of Object.entries(dr)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
      // A short phone (iPhone SE in Safari): the thank-you still fits above the results card.
      await page.setViewportSize({ width: 375, height: 548 });  // iPhone SE in Safari, toolbars showing
      const se = await page.evaluate(async () => {
        const o = {}; startStage(2); const R = run; await new Promise(r => setTimeout(r, 300));
        R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; for (let q = 0; q < 5; q++) runUpdate(1 / 60);
        await new Promise(r => setTimeout(r, 4200)); toast("Award · <b>Test</b> · +1 lights"); await new Promise(r => setTimeout(r, 300));
        const ct = $("stTitle").getBoundingClientRect().top, tb = $("toasts").lastElementChild.getBoundingClientRect();
        o.onAShortPhoneTheWindowShowsAboveItsWords = !$("stageCard").hidden && SCENES.SILL * innerHeight / 852 <= ct && document.querySelector("#stageCard .links").getBoundingClientRect().bottom <= innerHeight;
        o.onAShortPhoneTheThankYouShowsUnderTheAward = tb.bottom <= ct;
        run = null; showTitle(); return o;
      });
      for (const [k, v] of Object.entries(se)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
      await page.setViewportSize({ width: 390, height: 844 });
    }
    // Hidden testing tools: five taps on the Settings title.
    check("testing tools stay hidden until five taps", await page.evaluate(() => { const hid = $("devGroup").hidden; for (let q = 0; q < 5; q++) $("settingsTitle").click(); return hid && !$("devGroup").hidden && $("devDistricts").children.length === 7; }));
    // The finale: clearing stage 60 leads to the dawn, and back to the city.
    {
      const f = await page.evaluate(async () => {
        const o = {}; stageSave().unlocked = 60; save.chapSeen = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }; $("stageCard").hidden = true; startStage(60); const R = run; R.teth = null; R.hold = false; R.inv = 9; R.px = R.stageLen + 0.5; R.py = 30; runUpdate(1 / 60);
        R.perfects = 7; await new Promise(r => setTimeout(r, 3900));
        o.clearingStageSixtyOffersTheDawn = $("stNext").textContent === "Watch the dawn";
        $("stNext").click(); o.theFinalePlays = !$("finale").hidden && $("fnCredits").textContent.includes("Mara") && $("fnCredits").textContent.includes("The whole city");
        $("fnSkip").click(); o.thenBackToTheCity = $("finale").hidden && !$("sheet").hidden && !!save.finaleSeen;
        return o;
      });
      for (const [k, v] of Object.entries(f)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    }
    // Progress survives a reload (the swing game's saves used to be dropped by the loader).
    await page.evaluate(() => { stageSave().unlocked = 7; save.city = { lit: 12 }; persist(); });
    await page.reload(); await page.waitForTimeout(800);
    check("stage progress survives a reload", await page.evaluate(() => stageSave().unlocked === 7 && save.city && save.city.lit === 12));
    await page.close();
  }

  // ---------------------------------------------------------------- Screens
  section("Screens");
  {
    const { page, errors, requests } = await openGame(browser);
    const s = await page.evaluate(() => {
      const out = {}, on = id => document.getElementById(id).classList.contains("on");
      save.run = null; runSave(); save.run.tutDone = 1; save.glow = 600; showTitle();
      out.homeShowsTheNextStage = on("titleScreen") && $("heroWho").textContent === "A boy is lost." && $("playLabel").textContent === "Take him home" && $("stagesBtn").hidden;
      out.theHomeNeverSpeaksOfTheShop = !/shop|lights|coins|level|✦|★/i.test($("titleScreen").innerText);
      out.theNightShiftWaitsForDowntown = $("hardBtn").classList.contains("locked");
      // The tab bar and the sheets.
      $("levelsBtn").click(); out.theLockerOpensWithItsPreview = !$("sheet").hidden && !!document.getElementById("lkCanvas") && document.querySelectorAll("#shopList .lk-tile").length > 10;
      $("looksBtn").click(); out.theLooksButtonOpensTheLocker = !$("sheet").hidden && $("shopTitle").textContent === "Locker";
      $("tabShop").click(); out.theShopListsUpgrades = $("shopTitle").textContent === "Shop" && document.querySelectorAll("#shopList button[data-run]").length === RUN.upgrades.length;
      document.querySelector('#shopList button[data-run="magnet"]').click(); out.buyingAnUpgradeSpendsLights = runUpg("magnet") === 1 && save.glow === 560;
      $("tabFriends").click(); out.ranksShowYourRecords = $("shopTitle").textContent === "Ranks" && document.querySelectorAll("#shopList .rk-card").length === 4;
      $("stagesBtn").click(); out.theCityTileOpensTheMap = document.querySelectorAll("#shopList .bld").length === 60;
      $("todayBtn").click(); out.todayOpensOverTheSheet = !$("todayPanel").hidden && $("sheet").hidden && document.querySelectorAll("#calGrid div").length === 7 && document.querySelectorAll("#dmList li").length === 3;
      const g0 = save.glow; $("calClaim").click(); out.theDailyGiftCanBeClaimedOnce = save.glow === g0 + CAL[0] && $("calClaim").disabled; $("calClaim").click(); out.aSecondClaimGivesNothing = save.glow === g0 + CAL[0];
      $("todayAwards").click(); out.awardsListEveryAward = $("shopTitle").textContent === "Awards" && document.querySelectorAll("#shopList li").length === RUN_ACHS.length;
      $("tabHome").click(); out.homeClosesTheSheets = $("sheet").hidden && $("todayPanel").hidden && on("titleScreen");
      // Settings.
      $("settingsBtn").click(); out.settingsOpen = on("settingsScreen") && document.querySelectorAll("#settingsScreen .toggle").length === 7 && !!$("setSpeed");
      { const sp = $("setSpeed"); sp.click(); const a1 = sp.textContent; sp.click(); const a2 = sp.textContent; sp.click(); out.gameSpeedCyclesThroughThreeSpeeds = a1 === "85%" && a2 === "70%" && sp.textContent === "100%" && save.settings.speed === 1; }
      { $("setBig").click(); const big = document.body.classList.contains("bigtext"); $("setBig").click(); out.largerTextTogglesOnAndOff = big && !document.body.classList.contains("bigtext"); }
      const c0 = !!save.settings.calm; $("setCalm").click(); out.reduceMotionToggles = save.settings.calm === !c0 && $("setCalm").getAttribute("aria-pressed") === String(!c0);
      $("setFps").click(); out.showFpsToggles = save.settings.fps === true && !$("fpsMeter").hidden; $("setFps").click();
      out.aboutShowsVersionAndPrivacy = $("aboutVersion").textContent.includes(GAME_VERSION) && /no tracking/i.test($("settingsScreen").textContent) && !!document.querySelector('#settingsScreen a[href^="mailto:"]') && !!document.querySelector('#settingsScreen a[href="lumen-rush-privacy.html"]');
      $("settingsBack").click(); out.doneGoesHome = on("titleScreen");
      // The Night shift opens once Downtown is lit, and ends on the run-over card.
      stageSave().best[10] = { stars: 1, time: 20 }; showTitle(); out.theNightShiftOpensAfterStageTen = !$("hardBtn").classList.contains("locked");
      return out;
    });
    // On a computer: Esc pauses and resumes, Enter takes a card's main button.
    {
      await page.evaluate(() => { stageSave().unlocked = 5; startStage(2); });
      await page.keyboard.press("Escape"); const paused = await page.evaluate(() => run.paused && !$("runPause").hidden);
      await page.keyboard.press("Escape"); const resumed = await page.evaluate(() => !run.paused && $("runPause").hidden);
      await page.evaluate(() => { run.inv = 0; run.hearts = 1; runHit(); }); await page.waitForTimeout(800);
      await page.keyboard.press("Enter"); const retried = await page.evaluate(() => run.stage === 2 && !run.failed && $("stageCard").hidden);
      s.escPausesAndResumes = paused && resumed; s.enterRetriesFromTheCard = retried;
      await page.evaluate(() => { run = null; showTitle(); });
    }
    // The phone's Back button leaves a run for the home screen.
    await page.evaluate(() => startStage(1));
    await page.goBack(); await page.waitForTimeout(200);
    s.backFromARunGoesHome = await page.evaluate(() => screen === "title");
    Object.assign(s, await page.evaluate(() => {
      const out = {};
      // Back up and restore.
      stageSave().unlocked = 9; save.glow = 321;
      const code = saveCode();
      stageSave().unlocked = 1; save.glow = 0;
      document.getElementById("saveCode").value = code;
      document.getElementById("restoreCode").click();
      out.backupRestores = stageSave().unlocked === 9 && save.glow === 321;
      document.getElementById("saveCode").value = "nonsense";
      document.getElementById("restoreCode").click();
      out.badCodeIsHarmless = stageSave().unlocked === 9;
      // An old save with keys this version doesn't use still loads.
      localStorage.setItem(SAVE_KEY, JSON.stringify({ stars: [3, 2], story: { 0: 1 }, skin: 2, glow: 99, stages: { unlocked: 4, best: { 1: { stars: 2, time: 30 } }, ghosts: {} } }));
      return out;
    }));
    await page.reload(); await page.waitForTimeout(500);
    s.anOldSaveStillLoads = await page.evaluate(() => save.glow === 99 && stageSave().unlocked === 4 && homesLit() === 1 && screen === "title");
    for (const [k, v] of Object.entries(s)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    for (const size of [{ width: 360, height: 640 }, { width: 430, height: 932 }, { width: 820, height: 1180 }]) {
      const { page: p2, errors: e2 } = await openGame(browser, size);
      const wide = await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
      check(`no sideways scrolling at ${size.width}×${size.height}`, wide);
      check(`the top bar fits at ${size.width}×${size.height} with big numbers`, await p2.evaluate(() => { save.glow = 123456; save.run = save.run || {}; save.run.xp = 1e6; renderTitle(); const wm = document.querySelector("#titleScreen .wordmark"); return $("settingsBtn").getBoundingClientRect().right <= innerWidth && wm.scrollWidth <= wm.clientWidth + 1; }));
      check(`the home screen's words and buttons never touch each other or the sign at ${size.width}×${size.height}`, await p2.evaluate(async () => { stageSave().best = { 1: { stars: 1, time: 9 } }; stageSave().unlocked = 2; showTitle(); await new Promise(r => setTimeout(r, 900)); const b = q => document.querySelector(q).getBoundingClientRect(), who = b("#heroWho"), play = b("#playBtn"), row = ["#stagesBtn", "#castBtn", "#settingsBtn"].map(b), sign = SIGNHOME.foot(innerWidth, innerHeight); return who.top > sign && play.top >= who.bottom && row.every(r => r.top >= play.bottom && r.bottom <= innerHeight && r.height >= 44) && row[0].right <= row[1].left + 1 && row[1].right <= row[2].left + 1; }));
      check(`no page errors at ${size.width}×${size.height}`, e2.length === 0, e2[0]);
      await p2.close();
    }
    // On a wide screen (a computer, a phone on its side) the stage banner stays a sensible size.
    { const p4 = await browser.newPage({ viewport: { width: 1440, height: 900 } }); await p4.goto(URL); await p4.evaluate(() => { localStorage.clear(); save.opening = 1; });
      const big = await p4.evaluate(() => { stageSave().unlocked = 2; runSave().tutDone = true; startStage(2); const c = document.createElement("canvas").getContext("2d"); let max = 0; const real = c.__proto__.fillText; CanvasRenderingContext2D.prototype.fillText = function (...a) { max = Math.max(max, parseFloat(this.font.match(/(\d+(?:\.\d+)?)px/)[1])); return real.apply(this, a); }; runDraw($("runCanvas").getContext("2d"), 1440, 900); CanvasRenderingContext2D.prototype.fillText = real; return max; });
      check("stage text stays readable, not huge, on a wide screen", big > 20 && big < 45, `${big}px`);
      const pr = await p4.goto(URL.replace("echo.html", "lumen-rush-privacy.html")); check("the privacy policy page is there", pr.ok() && /collect/i.test(await p4.textContent("main"))); await p4.close(); }
    check("nothing loads from other sites (the font comes with the game)", requests.length === 0, requests[0]);
    check("the game's own font is used", await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('500 16px "Jost"') && [...document.fonts].some(f => f.family.replace(/"/g, "") === "Jost" && f.status === "loaded"); }));
    // Reduce motion starts on when the phone asks for less motion.
    { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }); const p3 = await ctx.newPage(); await p3.goto(URL); await p3.evaluate(() => localStorage.clear()); await p3.reload();
      check("reduce motion follows the phone's setting", await p3.evaluate(() => save.settings.calm === true)); await ctx.close(); }
    check("no page errors", errors.length === 0, errors[0]);
    await page.close();
  }

  section("Lumen Rush: the pictures");
  {
    const errs = [];
    const open = async (q = "") => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.route("https://skyrise.erlanstudios.workers.dev/**", r => r.fulfill({ status: 200, body: "{}" })); await p.addInitScript(() => { delete CanvasRenderingContext2D.prototype.roundRect; delete window.Path2D.prototype.roundRect; }); await p.goto(URL + q); return p; };
    // The game runs on iOS 15, which has no roundRect: every picture must still be drawn.
    const p = await open();
    const old = await p.evaluate(async () => {
      const o = {}, wait = ms => new Promise(r => setTimeout(r, ms)), inked = (c, x, y, w, h, low = [235, 225, 200]) => { const t = document.createElement("canvas"); t.width = w; t.height = h; const g = t.getContext("2d"); g.drawImage(c, x, y, w, h, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > low[0] && d[i + 1] > low[1] && d[i + 2] > low[2]) n++; return n; };
      await wait(400); o.thePictureKeepsDrawing = !!titleRaf; { const coat = () => inked($("titleCanvas"), 262, 130, 80, 85, [205, 185, 160]), her = HERO.draw, seen = coat(); HERO.draw = () => {}; await wait(300); const gone = coat(); HERO.draw = her; o.theFigureSitsOnTheRoof = seen > gone + 400; if (!o.theFigureSitsOnTheRoof) console.log("coat", seen, gone); }   // with her, and with only her glow
      runSave().tutDone = true; save.opening = 1; stageSave().unlocked = 60; startStage(3); await wait(500); { const c = smoothCanvas($("runCanvas"), true); o.theFigureSwings = inked(c, 0, 0, c.width, c.height) > 150; }
      run.routeAll = [{ x: 0, y: 1 }, { x: 5, y: 3 }, { x: 9, y: 2 }]; run.stageTime = 9; run.stageStars = 1; run.cleared = true; showStageCard(true); await wait(500); o.theirWindowIsDrawn = inked($("stScene"), 0, 0, $("stScene").width, $("stScene").height) > 300;
      // A new district opens over the home screen: neither picture may keep repainting the other.
      showTitle(); await wait(300); const ce = document.createElement.bind(document); let made = 0; document.createElement = t => { if (t === "canvas") made++; return ce(t); };
      stageSave().unlocked = 60; save.chapSeen = {}; startStage(11); await wait(400); made = 0; await wait(700); o.aNewDistrictIsPaintedOnce = !$("chapIntro").hidden && made === 0; $("chapIntro").hidden = true; await wait(100); o.restingPicturesAreLetGo = $("chapCanvas").width === 0;
      o.noDrawingErrors = diag.log().length === 0; return o;
    });
    for (const [k, v] of Object.entries(old)) check(k.replace(/([A-Z])/g, " $1").toLowerCase(), v);
    await p.context().close();
    const c = await open("?ch=777.1200");
    check("a friend's street starts from the button", await c.evaluate(async () => { $("playBtn").click(); await new Promise(r => setTimeout(r, 500)); return !!run && !run.stageInfo && run.seed === 777; }));
    await c.context().close();
    const n = await open();
    check("a night shift player always finds the city map", await n.evaluate(() => { runSave().best = 40; showTitle(); const seen = !$("stagesBtn").hidden; $("stagesBtn").click(); return seen && !!document.querySelector("#shopList [data-night]"); }));
    await n.context().close();
    check("no page errors in the pictures", errs.length === 0, errs[0]);
  }

  section("Lumen Rush: nothing sinks, floats or covers");
  {
    const { page, errors } = await openGame(browser); await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const DU = 25.8, bad = [], N = LOOK.NEAR, gx = 9.6 * N.k, ww = 4.6 * N.k, gy = 14 * N.k, wh = 7.2 * N.k; let houses = 0, birds = 0, big = 0; const real = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
      const rs = runSave(); rs.tutDone = true; stageSave().unlocked = 60; save.chapSeen = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 };
      for (let n = 1; n <= 60; n++) {
        startStage(n); const R = run, d = Math.floor((n - 1) / 10); if (R.sea || R.town) continue; swingGen(R, R.stageLen + 60);
        for (const b of R.blds) {
          if (b.hall) continue; const w = (b.x1 - b.x0) * DU, h = b.h * DU;
          for (const [name, list, rx, ry] of [["lantern", R.anchors.filter(a => !a.tree && !a.hall), 0.5, 0.7], ["ring", R.boosts, 0.6, 1.7], ["pickup", R.ups, 0.7, 0.7], ["spark", R.motes, 0.15, 0.15]]) for (const o of list) if (o.x + rx > b.x0 && o.x - rx < b.x1 && o.y - ry < b.h) bad.push(`${name} in a wall, stage ${n}`);
          for (const c of R.blds) if (c !== b && !c.hall && c.x0 >= b.x0 && c.x0 < b.x1 - 0.05) bad.push(`house in a house, stage ${n}`);
          if (b.tree) continue; houses++;
          // On the roof: inside the edges, apart from each other, and no bird inside any of it.
          const K = SW2D.kit(b, d).slice().sort((p, q) => p[0] - q[0]); K.forEach((k, i) => { if (k[0] < 0 || k[1] > w || i && k[0] < K[i - 1][1]) bad.push(`roof, stage ${n}`); }); if (b.pad && K.length) bad.push(`awning over roof things, stage ${n}`);
          const m = 3 + b.n % 3; for (let i = 0; i < m; i++) if (SW2D.perch(b, d, i, m)) { birds++; const x = w * (0.2 + i * 0.6 / m); if (K.some(k => x > k[0] - 8 && x < k[1] + 8)) bad.push(`bird in a tank, stage ${n}`); }
          // The big window with someone in it starts and ends exactly on small ones, inside the wall.
          for (const u of [0, 0.3, 0.7, 1]) { const p = LOOK.panes(w, h, w * u, 40, 3, 3); if (!p) continue; big++; const q = LOOK.panes(w, h, 0, 0, 1, 1), a = (p.x - q.x) / gx, c = (p.y - q.y) / gy; if (Math.abs(a - Math.round(a)) > 1e-6 || Math.abs(c - Math.round(c)) > 1e-6 || Math.abs(p.w - 2 * gx - ww) > 1e-6 || Math.abs(p.h - 2 * gy - wh) > 1e-6 || p.x < 2 || p.x + p.w > w - 2 || p.y + p.h > h) bad.push(`big window, stage ${n}`); }
        }
      }
      // Small windows: every one whole, none under the hole a bigger window makes.
      const seen = [], fake = { set fillStyle(v) {}, set globalAlpha(v) {}, beginPath() {}, arc() {}, fill() {}, fillRect(x, y, w, h) { if (h > 5) seen.push([x, y, w, h]); } }, hole = [60, 60, 140, 160];
      LOOK.windows(fake, { x: 0, w: 300, top: 4, s: 7, hole }, N, true, 300, false); const cut = seen.filter(p => p[1] + p[3] > 300 || p[0] < hole[2] && p[0] + p[2] > hole[0] && p[1] < hole[3] && p[1] + p[3] > hole[1]).length;
      window.requestAnimationFrame = real; return { bad: [...new Set(bad)], houses, birds, big, panes: seen.length, cut };
    });
    check("in all stages nothing to catch or grab sits inside a wall, and roofs, birds and windows never overlap", r.houses > 1000 && r.birds > 200 && r.big > 1000 && !r.bad.length, `${r.houses} houses, ${r.birds} birds, ${r.big} windows ${r.bad.slice(0, 5).join(", ")}`);
    check("small windows are never cut by the pavement or by a bigger window", r.panes > 60 && r.cut === 0, `${r.panes} windows, ${r.cut} cut`);
    // The join between the warm and the cold sky must not show as a line, at any screen width.
    // The mask must only ever fade out from left to right: a dip where its two halves join is that line.
    const line = await page.evaluate(() => [375, 390, 393, 402, 430, 375.5].map(W => { const m = SW2D.maskFor(W), x = m.getContext("2d"); let worst = 0; for (const y of [10, 60, 120, 300]) { const d = x.getImageData(0, Math.min(y, m.height - 1), m.width, 1).data; for (let i = 1; i < m.width; i++) worst = Math.max(worst, d[i * 4 + 3] - d[i * 4 - 1]); } return worst; }));
    check("no line down the sky where warm meets cold", line.every(v => v <= 2), line.join(" "));
    check("no errors while checking the maps", errors.length === 0, errors.slice(0, 2).join("|"));
    await page.close();
  }

  section("Lumen Rush: days, clocks and broken saves");
  {
    // A player in New York who plays at 6 pm one day and 8 pm the next has played two days
    // in a row (UTC turns over at 7 pm there, which used to break the streak).
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "America/New_York" });
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.clock.install({ time: new Date("2026-12-07T18:00:00-05:00") });
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
    const d1 = await page.evaluate(() => { streakTouch(); calClaim(); return { n: save.streak.n, cal: save.cal.day }; });
    await page.clock.setFixedTime(new Date("2026-12-08T20:00:00-05:00"));
    const d2 = await page.evaluate(() => ({ cal: calState(), n: streakTouch(), now: streakNow() }));
    check("a streak counts the player's own days, not UTC days", d1.n === 1 && d2.n === 2 && d2.now === 2, JSON.stringify(d2));
    check("the gift calendar moves on to day 2 the next evening", d2.cal.day === 2 && !d2.cal.claimed, JSON.stringify(d2.cal));
    // The clock set back an hour after claiming (or a flight west): no second gift, streak kept.
    await page.evaluate(() => calClaim());
    await page.clock.setFixedTime(new Date("2026-12-07T23:30:00-05:00"));
    check("a clock set back can't claim the gift again", await page.evaluate(() => calState().claimed && calClaim() === 0 && streakNow() === 2));
    // A save from the UTC-day version (days ahead of the local day) still counts as today.
    await page.clock.setFixedTime(new Date("2026-12-08T21:00:00-05:00"));
    check("saves from the UTC-day version keep their streak and today's gift", await page.evaluate(() => { save.streak = { last: dayNumber(), n: 5, best: 5 }; save.cal = { last: dayNumber(), day: 3 }; return streakTouch() === 5 && calState().claimed && streakNow() === 5; }));
    // Missions turn over at the player's midnight.
    check("daily missions change at local midnight", await page.evaluate(() => { const a = dailyMissions().day; return a === localDayNumber(); }));
    check("no page errors across clock changes", errors.length === 0, errors[0]);
    // "Keep going" tapped twice (or as the countdown runs out) only pays and continues once.
    check("a double tap on Keep going only spends lights once", await page.evaluate(() => {
      save.run = null; runSave(); save.run.tutDone = 1; save.opening = 1; save.glow = 500; startRun();
      runOfferContinue(); runContinue(); runContinue(); const c1 = run.continues, g1 = save.glow;
      runDecline(); runContinue(); return c1 === 1 && save.glow === g1;
    }));
    // A save cut off half-written isn't lost: it's kept aside, and the game opens fresh.
    await page.evaluate(() => localStorage.setItem("echo-save-v1", '{"stars":[3,3],"glow":420,"best":[1'));
    await page.reload(); await page.waitForTimeout(300);
    check("a cut-off save is kept aside, not written over", await page.evaluate(() => localStorage.getItem("echo-save-v1-broken") === '{"stars":[3,3],"glow":420,"best":[1' && screen === "title"));
    // Junk in a save's fields (an old version, a hand edit) can't break the screens.
    await page.evaluate(() => localStorage.setItem("echo-save-v1", JSON.stringify({ stars: [], best: "x", glow: "lots", settings: "loud", stats: [1], daily: null })));
    await page.reload(); await page.waitForTimeout(300);
    const junk = await page.evaluate(() => ({ glow: save.glow, best: Array.isArray(save.best), set: typeof save.settings, text: /NaN|undefined/.test(document.body.innerText) }));
    check("a save with junk fields still opens cleanly", junk.glow === 0 && junk.best && junk.set === "object" && !junk.text && errors.length === 0, JSON.stringify(junk) + (errors[0] || ""));
    await ctx.close();
  }

  section("Lumen Rush: feel fixes (bot playtest, Dec 2026)");
  {
    const { page, errors } = await openGame(browser);
    // A first try at a stage counts down the metres to the person, not a stopwatch.
    const first = await page.evaluate(async () => { save.opening = 1; runSave().tutDone = 1; persist(); stageSave().unlocked = 4; startStage(4); await new Promise(r => setTimeout(r, 2500)); return { cls: $("runScore").className, txt: $("runScore").textContent }; });
    check("a first try shows the metres to the person", /journey/.test(first.cls) && /m to /.test(first.txt), JSON.stringify(first));
    const again = await page.evaluate(async () => { stageSave().best[4] = { stars: 1, t: 30 }; run = null; startStage(4); await new Promise(r => setTimeout(r, 2500)); return { cls: $("runScore").className, txt: $("runScore").textContent }; });
    check("a replay shows the clock", /under|over/.test(again.cls) && /^\d+\.\d$/.test(again.txt), JSON.stringify(again));
    // Lessons show once per player, not on every attempt.
    const tips = await page.evaluate(() => { save.tipsSeen = "junk"; const a = tipOnce("dash"), b = tipOnce("dash"), c = tipOnce("roof"); return [a, b, c, JSON.parse(localStorage.getItem("echo-save-v1")).tipsSeen.dash]; });
    check("a lesson shows once and is remembered", JSON.stringify(tips) === "[true,false,true,1]", JSON.stringify(tips));
    // Panels are fully opaque: the title screen no longer shows through the Ranks sheet.
    check("sheets are opaque", await page.evaluate(() => { run = null; showTitle(); $("tabFriends").click(); const bg = getComputedStyle(document.querySelector("#sheet .sheet-card")).backgroundImage; return /^linear-gradient\((rgb\(\d+, \d+, \d+\)(, )?){2}\)$/.test(bg); }));
    // Send feedback: a kind and a line, then Send; it reaches the report server as a "feedback" item.
    const fb = await page.evaluate(async () => { $("fbSend").click(); const before = $("fbSend").disabled; $("fbGroup").querySelector('[data-fb="confusing"]').click(); $("fbText").value = "I didn't get the rings"; $("fbText").dispatchEvent(new Event("input")); const ready = !$("fbSend").disabled; $("fbSend").click(); await new Promise(r => setTimeout(r, 600)); return { before, ready, msg: $("fbMsg").textContent }; });
    const sentFb = page.diagSent.flatMap(b => b.items || []).find(i => i.kind === "feedback");
    // Early stages teach one move at a time: stage 1 is only hold and let go; each later stage adds one thing.
    const learn = await page.evaluate(() => { const S = stageSave(); S.unlocked = 20; const out = {}; for (const n of [1, 2, 3, 4, 5, 6, 7, 9, 12, 13, 15, 16, 18, 19]) { run = null; startStage(n); const R = run; swingGen(R, R.stageLen + 60);
      const ty = k => R.anchors.filter(a => a.type === k && a.x < R.stageLen).length; out[n] = { rings: R.boosts.length, wires: R.haz.filter(z => z.kind === "wire").length, gold: ty("gold"), crumble: ty("crumble"), drones: R.haz.filter(z => z.kind === "drone").length, springs: ty("spring"), drift: ty("drift"), powers: R.ups.filter(u => u.kind !== "shard" && u.kind !== "letter").length, perArc: Math.max(...Object.values(R.motes.filter(c => c.line > 0).reduce((m, c) => (m[c.line] = (m[c.line] || 0) + 1, m), {}))) }; }
      run = null; return out; });
    const L1 = learn[1], noneIn1 = ["rings", "wires", "gold", "crumble", "drones", "springs", "drift", "powers"].every(k => L1[k] === 0);
    const firstSeen = { gold: 4, springs: 5, crumble: 7, rings: 6, wires: 13, drift: 16, drones: 18 }, introduced = Object.entries(firstSeen).every(([k, n]) => learn[n][k] > 0 && Object.entries(learn).every(([m, v]) => +m >= n || v[k] === 0));
    check("stage 1 is only hold and let go", noneIn1, JSON.stringify(L1));
    check("the first district has three ideas, the later ones one new thing at a time", introduced, JSON.stringify(learn));
    check("fewer, bigger lights: 3 along each swing", Object.entries(learn).every(([n, v]) => n === "1" ? v.perArc === null || v.perArc === -Infinity : v.perArc === 3), JSON.stringify(Object.values(learn).map(v => v.perArc)));
    // Nobody wins by leaving the game alone: no touch at all, one long hold, or one tap and then nothing, on every stage.
    const idle = await page.evaluate(() => { const S = stageSave(), raf = window.requestAnimationFrame, won = []; window.requestAnimationFrame = () => 0; S.unlocked = 60; save.opening = 1; save.chapSeen = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 };
      for (let n = 1; n <= 60; n++) for (const how of ["nothing", "holding", "one tap", "one tap, first time"]) { runSave().tutDone = how !== "one tap, first time"; run = null; startStage(n); const R = run; R.paused = false; if (how === "holding") swingHold(true);
        for (let q = 0; q < 60 * 90 && !R.cleared && !R.over; q++) { if (/^one tap/.test(how)) { if (q === 40) swingHold(true); if (q === 70) swingHold(false); } runUpdate(1 / 60); } if (R.cleared) won.push(`${n} (${how})`); }
      window.requestAnimationFrame = raf; runSave().tutDone = true; run = null; return won; });
    check("no stage can be won without playing", idle.length === 0, idle.join(", "));
    // The feel of the swing: good timing pays, a bad release costs, the line never tows her, and a grab never freezes the game.
    const feel = await page.evaluate(() => {
      const raf = window.requestAnimationFrame, rnd = Math.random, gent = save.settings.gentle; window.requestAnimationFrame = () => 0; save.settings.gentle = false; runSave().tutDone = true; stageSave().unlocked = 60; stageSave().fails = {};
      let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      let big = false; const fx0 = swingFx; swingFx = (R, k, x, y) => { if (/od|power|shard|hit|heartbreak|perfect/.test(k)) big = true; return fx0(R, k, x, y); };   // a pickup or a hit may land on the same frame as a grab
      const out = { tow: 0, freeze: 0, snaps: 0, grabs: 0, rows: [] };
      const play = (n, how) => { run = null; startStage(n); clearTimeout(run.cardTO); const R = run; let t = 0, wait = 0, on = true, f = 0, grabs = R.grabs || 0;
        for (; f < 60 * 90 && !R.cleared && !R.over && !R.failed; f++) {
          const hs = R.hitstop || 0; big = false;
          if (how === "timed") { if (R.teth) { const a = Math.atan2(R.vy, R.vx) * 180 / Math.PI; if ((R.px > R.teth.x && R.vx > 2 && a >= 38) || (R.px > R.teth.x + 1 && R.vx < 1)) { swingHold(false); wait = 0.1; } } else { wait -= 1 / 60; if (R.hold) swingHold(false); if (wait <= 0 && ((R.aimOk && (R.vy < 1 || R.py < 16)) || R.roof)) swingHold(true); } }
          else if ((t += 1 / 60) > (on ? 0.3 : 0.2)) { t = 0; on = !on; swingHold(on); }
          if (R.grabs !== grabs) { grabs = R.grabs; if ((R.hitstop || 0) > hs && !big) out.freeze++; }
          if (R.hitstop > 0) { R.hitstop -= 1 / 60; continue; }
          const x = R.px, y = R.py, v0 = Math.hypot(R.vx, R.vy), held = R.teth && !R.roof, vx0 = R.vx, vy0 = R.vy, line = R.teth; runUpdate(1 / 60 * (R.slow || 1)); if (how === "timed" && held && R.teth === line && !R.roof && Math.hypot(R.vx - vx0, R.vy - vy0) > 8) out.snaps++;
          if (held && R.teth && !R.roof && !R.cleared) out.tow = Math.max(out.tow, Math.hypot(R.px - x, R.py - y) * 60 - Math.max(v0, Math.hypot(R.vx, R.vy)));
        } clearTimeout(R.cardTO); if (how === "timed") out.grabs += R.grabs || 0; return { won: !!R.cleared, s: f / 60, stars: R.stageStars || 0 }; };
      // (A stage can be lost now, also by a player with good timing: she may need a few tries, and each one gives her a longer line.)
      const tries = (n, how) => { stageSave().fails = {}; let a, k = 0; do { a = play(n, how); k++; stageSave().fails = { [n]: k }; } while (!a.won && k < 6); stageSave().fails = {}; return { ...a, k }; };
      for (const n of [1, 4, 8, 12, 18, 30]) out.rows.push([n, tries(n, "timed"), tries(n, "tapping")]);
      const let1 = ang => { run = null; startStage(6); const R = run, v = 22; R.teth = R.anchors[0]; R.hold = true; R.dashes = 0; R.vx = Math.cos(ang) * v; R.vy = Math.sin(ang) * v; swingHold(false); return [Math.hypot(R.vx, R.vy) / v, R.dashes]; };
      out.good = let1(0.66); out.bad = let1(0.05);
      Math.random = rnd; swingFx = fx0; window.requestAnimationFrame = raf; save.settings.gentle = gent; run = null; return out; });
    check("good timing beats quick tapping on every stage tried: faster by a seventh or more, with more stars", feel.rows.every(([, a, b]) => a.won && (!b.won || b.k > a.k || (b.s > a.s * 1.15 && a.stars > b.stars))), JSON.stringify(feel.rows));
    check("a Perfect speeds you up and gives the push back; a bad release costs speed and gives nothing", feel.good[0] > 1.1 && feel.good[1] === 1 && feel.bad[0] < 0.85 && feel.bad[1] === 0, JSON.stringify([feel.good, feel.bad]));
    // The line gets shorter as the game goes on, the course never moves with what you have collected, and no gap is out of reach of a good release.
    const fair = await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; stageSave().unlocked = 60; stageSave().fails = {}; const o = {}, h = huntState(), keep = h.got;
      const lay = n => { run = null; startStage(n); swingGen(run, run.stageLen + 60); return run.anchors.map(a => [(a.bx ?? a.x).toFixed(2), (a.by ?? a.y).toFixed(2), a.type].join()).join("|"); };
      o.same = [16, 33, 48, 57].every(n => { h.got = ""; const a = lay(n); h.got = HUNT; const b = lay(n); return a === b; }); h.got = keep;
      const reach = n => stageInfo(n).reach; o.shorter = reach(1) > 0.99 && [...Array(50)].every((_, i) => i === 3 || i === 11 || (reach(11 + i) < 0.7 && reach(11 + i) > 0.54)); o.far = [];
      for (let n = 5; n <= 60; n++) { lay(n); const R = run, A = R.anchors.filter(a => !a.tree && !a.low && a.id < 5000 && a.x < R.stageLen - 18).sort((x, y) => (x.bx ?? x.x) - (y.bx ?? y.x)), g = SWING.REACH * R.stageInfo.reach * 1.16 + 0.01; for (let i = 1; i < A.length; i++) { const d = (A[i].bx ?? A[i].x) - (A[i - 1].bx ?? A[i - 1].x); if (d > g && d < 40 && A[i].x < R.stageLen - 46) o.far.push(`${n}@${Math.round(A[i].x)}: ${d.toFixed(1)}`); } }
      o.wall = []; for (let n = 0; n <= 60; n++) { lay(n); const R = run; for (const b of R.blds) { if (b.run || b.tree) continue; const a = R.anchors.find(a => !a.tree && !a.final && a.type !== "gold" && a.x > b.x0 - 14 && a.x < b.x0 && b.h > a.y - 9); if (a && b.x0 < R.stageLen) o.wall.push(`${n}@${Math.round(b.x0)}: ${b.h.toFixed(0)} m wall, lantern ${a.y.toFixed(0)}`); } }
      o.half = []; for (let n = 1; n <= 60; n++) { lay(n); if (run.stageLen < 800) continue; startStage(n, { cp: { x: run.stageLen * 0.5, t: 20 } }); clearTimeout(run.cardTO); if (!run.teth || run.teth.tree || run.py < 16) o.half.push(`${n}: ${run.teth ? (run.teth.tree ? "a tree" : "low") : "nothing"} at ${run.py.toFixed(0)} m`); }
      window.requestAnimationFrame = raf; run = null; return o; });
    check("starting again from halfway always begins on a real lantern", fair.half.length === 0, fair.half.join(" | "));
    check("the letters you have never move a stage's lanterns", fair.same);
    check("the line is long at the start and short from stage 11 to the end (14, the Long Drop, and 22, the Harbour, set their own)", fair.shorter);
    check("no gap is wider than a good release", fair.far.length === 0, fair.far.join(" | "));
    check("no tall wall right after a lantern, in any stage or today's", fair.wall.length === 0, fair.wall.join(" | "));
    // Roof runs: every stage from 4 on lands her on one long roof with nothing to grab over it, then a lantern in reach of the jump.
    const roofs = await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; stageSave().unlocked = 60; const bad = [];
      for (let n = 1; n <= 60; n++) { run = null; startStage(n); const R = run; swingGen(R, R.stageLen + 60); const q = R.roofRuns || [], want = n < 4 || n === 14 || n === 22 ? 0 : n === 4 || (n >= 16 && n % 10) ? 2 : 1;
        if (q.length !== want) { bad.push(`${n}: ${q.length} runs`); continue; }
        for (const k of q) { const b = R.blds.find(z => z.run && z.x0 === k.x0), over = R.anchors.filter(a => a.x > k.x0 + 6 && a.x < k.x1 - 2), next = R.anchors.filter(a => a.x >= k.x1 && !a.low).sort((x, y) => x.x - y.x)[0];
          if (!b || b.x1 - b.x0 < 40 || over.length || k.x1 > R.stageLen || !next || Math.hypot(next.x - k.x1, next.y - k.h) > swingReach(R) || R.blds.some(z => z !== b && z.x0 < b.x1 && z.x1 > b.x0)) bad.push(`${n}: ${JSON.stringify([!!b, over.length, next && next.x - k.x1, next && next.y - k.h, k.x1 / R.stageLen])}`); } }
      window.requestAnimationFrame = raf; run = null; return bad; });
    check("every stage from 4 on but the Long Drop and the Harbour has its roof run: long, clear, inside the stage, with a lantern in reach at the end", roofs.length === 0, roofs.join(" | "));
    // Every stage has an idea of its own, a rest, a twist, and one long swing home.
    const shapes = await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; stageSave().unlocked = 60; const bad = [], seen = [];
      for (let n = 1; n <= 60; n++) { if (n === 1 || n === 14 || n === 22) continue; run = null; startStage(n); const R = run; swingGen(R, R.stageLen + 60); const sh = stageShape(R), f = R.anchors.filter(a => a.final)[0], main = R.anchors.filter(a => !a.low && !a.tree && a.id < 5000).sort((x, y) => x.x - y.x), i = main.indexOf(f), prev = main[i - 1], next = main[i + 1];
        seen.push(sh.join("+")); const secs = new Set(main.map(a => a.sec)), gaps = main.slice(1).map((a, k) => a.x - main[k].x).filter(g => g < 45);
        const under = f && R.blds.filter(b => b.x1 > f.x - 20 && b.x0 < f.x + 18 && b.h > f.y - 24);
        if (!f || Math.abs(R.stageLen - 16 - f.x) > 1 || !prev || f.x - prev.x > 29 || f.x - prev.x < 27 || !next || next.x < R.stageLen + 24 || (under.length && !under.every(b => b.run)) || Math.max(...gaps) > 32 || (!["flow", "medley", "roofs"].includes(sh[0]) && !secs.has(sh[0]))) bad.push(`${n}: ${JSON.stringify([sh, f && f.x - R.stageLen, prev && f && f.x - prev.x, next && next.x - R.stageLen, under && under.map(b => b.h), Math.max(...gaps)])}`); }
      window.requestAnimationFrame = raf; run = null; return { bad, first: new Set(seen.slice(0, 9)).size, twins: seen.filter((s, i) => i && s === seen[i - 1]).length }; });
    check("every stage has its own idea and ends on one long swing home", shapes.bad.length === 0 && shapes.first === 9 && shapes.twins === 0, shapes.bad.join(" | ") + ` ${shapes.first} ${shapes.twins}`);
    // The Long Drop (14): the street wakes only where she swings low, a market hall punishes a deep drop, and nobody gets through without swinging.
    const drop = await page.evaluate(() => { const raf = window.requestAnimationFrame, to = window.setTimeout; window.requestAnimationFrame = () => 0; stageSave().unlocked = 60;
      const when = lim => R => { if (R.teth) { if (R.px > R.teth.x && R.vx > 2 && Math.atan2(R.vy, R.vx) >= 0.66 || R.px > R.teth.x + 1 && R.vx < 1 && R.tethT > 0.3 || R.tethT > 3.2) swingHold(false); return; } if (R.hold) { swingHold(false); return; } if (R.roof) { if (R.roof.x1 - R.px < 4) swingHold(true); return; } const a = R.aim; if (R.aimOk && (R.vy < lim || a.x - R.px < -0.2 || R.py < 9)) swingHold(true); };
      const lo = when(-13), hi = when(4), ways = { wait: lo, early: hi, mix: R => { const a = R.aim, q = a && R.streets.find(z => a.x > z.x0 && a.x < z.x1); (q && q.hall ? hi : lo)(R); }, nothing: R => { if (R.hold) swingHold(false); }, taps: (R, f) => { if (f % 24 === 0) swingHold(true); if (f % 24 === 4) swingHold(false); }, roofs: R => { if (R.teth && R.tethT > 0.05 && R.px > 60) swingHold(false); else if (R.roof && !R.hold) swingHold(true); else if (R.hold && !R.teth) swingHold(false); } };
      const out = {}; for (const k in ways) { run = null; stageSave().fails = {}; startStage(14); const R = run; R.paused = false; let f = 0; for (; f < 60 * 70 && !R.cleared && !R.over && !R.failed; f++) { ways[k](R, f); runUpdate(1 / 60); } clearTimeout(R.cardTO); out[k] = { won: !!R.cleared, awake: R.awake || 0, stars: R.cleared ? R.stageStars : 0, all: R.streets.length - 1, far: +(R.px / R.stageLen).toFixed(2) }; }
      window.requestAnimationFrame = raf; stageSave().fails = {}; run = null; return out; });
    check("the Long Drop: no way through without swinging", !drop.nothing.won && !drop.taps.won && !drop.roofs.won, JSON.stringify(drop));
    check("the Long Drop: choosing each drop wakes more of the street than always staying high", drop.mix.won && drop.mix.awake > drop.early.awake + 2 && !(drop.wait.won && drop.wait.awake >= drop.mix.awake), JSON.stringify(drop));
    // The Harbour (22): she lights the rocks for the boat. Who never swings low loses the boat; a restart from halfway keeps it whole.
    // The first mission: a late catch finds the mitten, an early one the kite, landing on the roof the boat, and what she misses waits once more further on; never catching gets nobody home; two taps end it.
    const town = await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; stageSave().unlocked = 60;
      const go = (how, taps) => { run = null; startStage(1); const R = run, up = () => Math.atan2(R.vy, R.vx) * 180 / Math.PI; let f = 0, pressed = 0; for (; f < 60 * 90 && !R.over && !(R.town.end && R.town.end.card); f++) {
          if (R.cleared) { const q = R.town.end ? R.t - R.homeAt - R.town.end.ask : -1; if (pressed < taps && q > 1 + pressed * 0.3) { pressed++; swingHold(true); swingHold(false); } }
          else if (how === "none") { if (R.teth && f > 30) swingHold(false); }
          else if (R.teth) { if (R.px > R.teth.x && R.vx > 2 && up() >= (how === "early" ? 36 : 40) || R.px > R.teth.x + 1 && R.vx < 1) swingHold(false); }
          else { if (R.hold) swingHold(false); if (R.aimOk && !(how === "land" && !R.roof && R.px > 440 && R.px < 500) && (R.roof ? R.px > R.roof.x1 - 9 : R.aim.final ? R.vy < 1 : how === "early" ? R.vy < 4 : R.vy < -20 || R.py < 13 || R.aim.x - R.px < 4)) swingHold(true); }
          runUpdate(1 / 60); }
        const D = document.createElement("canvas").getContext("2d"); runDraw(D, 393, 852); return { won: !!R.cleared, got: R.town.things.filter(o => o.got != null).map(o => o.k).join(), stars: R.stageStars, taps: R.town.taps, wait: R.town.end ? +(R.t - R.homeAt - R.town.end.ask).toFixed(1) : null, lit: R.town.houses.filter(h => h.lit >= 0).length, of: R.town.houses.length }; };
      const out = { late: go("late", 2), early: go("early", 0), land: go("land", 0), none: go("none", 0) }; window.requestAnimationFrame = raf; run = null; return out; });
    check("the boy: a low swing finds the mitten, a high one the kite, a landing the boat", town.late.won && /mitten/.test(town.late.got) && town.early.won && town.early.got === "kite" && town.land.won && /boat/.test(town.land.got), JSON.stringify(town));
    // One rule for the roofs: she lands on every one she comes down on, and from each she can catch a lantern again without touching the street. On the street she loses a heart and is thrown back up, within reach.
    const hold = await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; const bad = []; let n = 0; run = null; startStage(1); const list = run.blds.filter(b => b.thin && !b.pad && b.x0 > 10 && b.x1 < run.stageLen - 45).map(b => [b.x0, b.x1]);
      const at = (x, y, vx, vy) => { run = null; startStage(1); const R = run; R.teth = null; R.hold = false; R.lastLet = null; R.px = x; R.py = y; R.vx = vx; R.vy = vy; return R; };
      for (const [a, b] of list) { const x = a + (b - a) * 0.4, R = at(x, 34, 0.5, -3); n++; let f = 0; for (; f < 200 && !R.roof && !R.over; f++) runUpdate(1 / 60); if (!R.roof || Math.abs(R.py - roofY(R.roof, R.px)) > 0.01) { bad.push(`falls past ${Math.round(a)}`); continue; }
        swingHold(true); let low = 99; for (f = 0; f < 110 && R.teth; f++) { runUpdate(1 / 60); low = Math.min(low, R.py); } if (low < 5) bad.push(`drops to ${low.toFixed(1)} from ${Math.round(a)}`); }
      const up = []; for (const x of [200, 226, 300, 410, 560, 700]) { const R = at(x, 2, 8, -8); R.blds = []; let ok = false; for (let f = 0; f < 300 && !ok; f++) { if (!R.teth && R.aimOk && !R.hold) swingHold(true); runUpdate(1 / 60); ok = !!R.teth && R.px > R.teth.x && R.vy > 0 && R.py > 14; } up.push([ok, R.hearts]); }
      const awn = run.town.houses.find(h => h.awn), R = at(awn.x0 + awn.w / 2, 9, 0, -4); for (let f = 0; f < 40 && !(R.vy > 15); f++) runUpdate(1 / 60); const boing = R.vy > 15;
      window.requestAnimationFrame = raf; run = null; return { n, bad, up, boing }; });
    check("the street: every roof holds her, and from every roof she can swing on", hold.n > 50 && !hold.bad.length, `${hold.n} roofs ${hold.bad.join(", ")}`);
    check("the street: a small roof over a door throws her back up, and so does the ground, for a heart", hold.boing && hold.up.every(([ok, h]) => ok && h === 2), JSON.stringify([hold.boing, hold.up]));
    // The rough try-out (test copies only): she runs the roofs, jumps high over the gaps and swings the wide ones. A plain player gets home, one who never touches does not, and nobody is ever stuck on the street.
    const rough = await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; window.ROUGH = 1; const go = play => { run = null; startStage(2); const R = run; R.tut = 0; let jumps = 0, ranFor = 0, hold = 0; for (let f = 0; f < 60 * 90 && !R.over && !R.cleared; f++) {
        if (play) { if (R.teth) { const a = Math.atan2(R.vy, R.vx) * 180 / Math.PI; if (R.px > R.teth.x && (a > 25 || R.vx < 1)) swingHold(false); } else if (R.roof && !R.hold) { ranFor++; const e = R.roof, nx = R.blds.some(z => z.thin && !z.top && !z.ground && z !== e && z.x0 >= e.x1 - 0.1 && z.x0 < e.x1 + 0.7), lamp = R.town.high.some(l => l.lit < 0 && l.x > R.px + 3 && l.x < R.px + 9); if (e.ground || lamp || !nx && R.px > e.x1 - 3) { swingHold(true); hold = 0.5; jumps++; } } else if (R.hold) { if ((hold -= 1 / 60) <= 0 && !R.aimOk) swingHold(false); } else if (R.aimOk && R.vy < 2) swingHold(true); }
        runUpdate(1 / 60); } return { won: !!R.cleared, hearts: R.hearts, jumps, ranFor, lamps: R.town.lampN || 0 }; };
      const at = (x, y) => { run = null; startStage(2); const R = run; R.tut = 0; R.teth = null; R.hold = false; R.lastLet = null; R.px = x; R.py = y; R.vx = 8; R.vy = -8; return R; };
      const leap = press => { const R = at(312, 40), b = R.blds.find(z => z.thin && !z.top && !z.ground && z.x1 - z.x0 > 24 && z.x0 > 340); R.px = b.x0 + 3; R.py = b.h; R.vy = 0; R.roof = b; R.anchors.forEach(a => { a.x = 9999; }); const y0 = R.py; let top = 0; swingHold(true); for (let f = 0; f < 90 && (f < 5 || !R.roof); f++) { if (f === Math.round(press * 60)) swingHold(false); runUpdate(1 / 60); top = Math.max(top, R.py - y0); } return +top.toFixed(1); };
      const stuck = []; for (let x = 20; x < 590; x += 10) { const R = at(x, 3); let ok = false; for (let f = 0; f < 240 && !ok && !R.over; f++) { if (!R.hold && !R.teth) swingHold(true); else if (R.hold && !R.teth && f % 30 === 29) swingHold(false); runUpdate(1 / 60); ok = !!R.teth && R.py > 10; } if (!ok) stuck.push(x); }
      const out = { play: go(true), none: go(false), tap: leap(0.05), full: leap(0.4), stuck }; delete window.ROUGH; window.requestAnimationFrame = raf; run = null; return out; });
    check("the rough try-out: run, jump and swing gets her home and lights roof lamps, doing nothing does not", rough.play.won && rough.play.hearts >= 2 && rough.play.jumps >= 5 && rough.play.ranFor > 100 && rough.play.lamps >= 2 && !rough.none.won, JSON.stringify(rough));
    check("the rough try-out: a tap is a small jump, a long press takes her more than twice her height", rough.tap > 2 && rough.tap < 4 && rough.full > 5, `${rough.tap} m, ${rough.full} m`);
    check("the rough try-out: wherever she comes down on the street she can catch a line and get up again", !rough.stuck.length, rough.stuck.join());
    check("the boy: nobody gets home without the lanterns", !town.none.won, JSON.stringify(town.none));
    check("the boy: two taps back end the mission, and it ends by itself without them", town.late.taps === 2 && town.late.wait < 4 && town.early.taps === 0 && town.early.wait > 7 && town.early.wait < 9, JSON.stringify([town.late, town.early]));
    check("the boy: her way lights most of the street", town.late.lit > town.late.of * 0.6, JSON.stringify(town.late));
    const sea = await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; stageSave().unlocked = 60;
      const go = (lazy, cp) => { run = null; stageSave().fails = {}; startStage(22, cp ? { cp } : {}); const R = run, k0 = R.sea.boat.x; let f = 0; for (; f < 60 * 70 && !R.cleared && !R.over && !R.failed; f++) { const a = R.aim; if (R.teth) { if (R.px > R.teth.x && R.vx > 2 && Math.atan2(R.vy, R.vx) >= (R.teth.hall ? 0.6 : 0.7)) swingHold(false); } else if (R.hold) swingHold(false); else if (R.aimOk && (a.final || a.hall || lazy ? R.vy < 2 : R.vy < -17 || R.py < a.y - 20 && R.vy < 0 || a.x - R.px < 5)) swingHold(true); runUpdate(1 / 60); } clearTimeout(R.cardTO);
        const D = document.createElement("canvas").getContext("2d"); runDraw(D, 393, 852); return { won: !!R.cleared, lit: R.sea.rocks.filter(k => k.lit != null).length, of: R.sea.rocks.length, hits: R.sea.boat.hits, stars: R.cleared ? R.stageStars : 0, why: R.lastWhy || "", cp: R.cp, start: k0 - R.stageLen * 0.5 }; };
      const good = go(false), lazy = go(true), half = go(false, good.cp); window.requestAnimationFrame = raf; stageSave().fails = {}; run = null; return { good, lazy, half }; });
    check("the Harbour: lighting the rocks brings the boat home", sea.good.won && sea.good.lit >= sea.good.of - 2 && sea.good.hits <= 2, JSON.stringify(sea));
    check("the Harbour: staying high loses the boat", !sea.lazy.won && sea.lazy.hits === 3 && /rocks/.test(sea.lazy.why), JSON.stringify(sea.lazy));
    check("the Harbour: from halfway the boat is beside her and can still get home", sea.half.won && Math.abs(sea.half.start) < 12, JSON.stringify(sea.half));
    // The moves between the poses: the free hand goes up to a lantern in reach, letting go throws her open, a near miss makes her tuck.
    const moves = await page.evaluate(() => { const out = {}, at = (o, n, pre) => { const S = HERO.make(); for (let i = 0; i < 60; i++) HERO.step(S, 1 / 60, { mode: "fly", t: 1, vx: 18, vy: 0, rot: 0, ...(pre || {}) }); for (let i = 0; i < n; i++) HERO.step(S, 1 / 60, { mode: "fly", t: 1, vx: 18, vy: 0, rot: 0, ...o }); return S.p; };
      const calm = at({}, 12); out.reach = Math.round(calm.gy - at({ near: true, aim: 0.5 }, 12).gy); const swung = { mode: "swing", angle: -0.8 }; out.fling = +(calm.bend - at({}, 8, swung).bend).toFixed(2); out.tuck = Math.round(calm.ny - at({ flinch: 1 }, 12).ny); out.calmTuck = Math.round(calm.ny - at({ flinch: 1, calm: true }, 12).ny);
      const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; run = null; startStage(8); const R = run; swingGen(R, R.stageLen); const q = R.roofRuns[0]; const land = vy => { R.teth = null; R.hold = false; R.roof = null; R.rollT = 0; R.inv = 9; R.px = q.x0 + 5; R.py = q.h + 0.4; R.vx = 20; R.vy = vy; R.darkX = -99; for (let i = 0; i < 4; i++) runUpdate(1 / 60); return [R.rollT > 0, Math.round(R.vx)]; }; out.hard = land(-20); out.soft = land(-6); // Idle time from the gap before a roof run is cleared when she lands: she never crawls along it.
      R.teth = null; R.hold = false; R.roof = null; R.idle = 5; R.px = q.x0 + 5; R.py = q.h + 0.4; R.vx = 6; R.vy = -5; for (let i = 0; i < 40; i++) runUpdate(1 / 60); out.crawl = Math.round(R.vx);
      // Just short of a roof run she runs up the wall and on; far below the edge she has fallen.
      R.teth = null; R.hold = false; R.roof = null; R.px = q.x0 - 2; R.py = q.h - 4; R.vx = 6; R.vy = 2; R.idle = 5; R.hearts = 3; for (let i = 0; i < 150; i++) { R.darkX = -99; runUpdate(1 / 60); } out.up = [Math.round(R.px - q.x0), Math.round(R.py - q.h)];
      R.teth = null; R.hold = false; R.roof = null; R.lastLet = null; R.px = q.x0 - 2; R.py = 6; R.vx = 6; R.vy = 0; for (let i = 0; i < 40; i++) runUpdate(1 / 60); out.low = !!(R.failed && R.fell);
      window.requestAnimationFrame = raf; run = null; return out; });
    check("a long roof is always run, never crawled, and its edge can be climbed but not from the street", moves.crawl >= 14 && moves.up[0] > 5 && moves.up[1] >= 0 && moves.low, JSON.stringify([moves.crawl, moves.up, moves.low]));
    // A fall goes straight into the next try, from halfway if she got there; the third miss in a row stops for the card.
    const fellAgain = await page.evaluate(async () => { const out = [], raf = window.requestAnimationFrame, wait = ms => new Promise(r => setTimeout(r, ms)); window.requestAnimationFrame = () => 0; run = null; stageSave().fails = {}; startStage(8);
      const fall = async cp => { const R = run; if (cp) R.cp = { x: R.stageLen * 0.5, t: 9 }; swingFall(R, FELL_WHY); await wait(750); return [run !== R && !run.failed, $("stageCard").hidden, !!run.cpUsed]; };
      out.push(await fall(false), await fall(true), await fall(false)); const tip = $("stPerson").textContent, calm = !$("stCalm").hidden; stageSave().fails = {}; $("stageCard").hidden = true; window.requestAnimationFrame = raf; run = null; return { out, tip, calm }; });
    check("a fall restarts at once, and the third in a row offers a tip and calm mode", JSON.stringify(fellAgain.out) === "[[true,true,false],[true,true,true],[false,false,true]]" && /lantern/.test(fellAgain.tip) && fellAgain.calm, JSON.stringify(fellAgain));
    check("she reaches for a lantern, is thrown open when she lets go, lands on her feet however hard, and tucks at a near miss", moves.reach > 8 && moves.fling > 0.12 && moves.tuck > 6 && Math.abs(moves.calmTuck) < 3 && !moves.hard[0] && !moves.soft[0] && Math.abs(moves.hard[1] - moves.soft[1]) < 2, JSON.stringify(moves));
    check("the line goes tight with a stretch, not a snap: at most one grab in six jolts her", feel.grabs > 60 && feel.snaps / feel.grabs < 1 / 6, JSON.stringify([feel.snaps, feel.grabs]));
    check("the line never drags you faster than you are really flying, and a grab never freezes the game", feel.tow < 5 && feel.freeze === 0, JSON.stringify([feel.tow, feel.freeze]));
    // Calm mode: hits and the dark take nothing, a lit window is one star without a best time, and it still has to be played.
    const calmT = await page.evaluate(() => { const S = stageSave(), raf = window.requestAnimationFrame, out = { won: [], lost: [] }; window.requestAnimationFrame = () => 0; S.unlocked = 60; runSave().tutDone = true; save.settings.gentle = true;
      for (const n of [1, 4, 8, 10, 13, 20, 25, 33, 40, 50, 60]) for (const how of ["nothing", "holding", "one tap"]) { run = null; startStage(n); const R = run, h0 = R.hearts; R.paused = false; if (how === "holding") swingHold(true);
        for (let q = 0; q < 60 * 90 && !R.cleared && !R.over; q++) { if (how === "one tap") { if (q === 40) swingHold(true); if (q === 70) swingHold(false); } runUpdate(1 / 60); } if (R.cleared) out.won.push(`${n} (${how})`); if (R.over || R.hearts < h0) out.lost.push(`${n} (${how})`); }
      delete S.best[8]; delete S.ghosts[8]; run = null; startStage(8); run.motesGot = run.motesTotal = 20; run.stageT = 5; stageClear(run); clearTimeout(run.cardTO); out.calmBest = Object.assign({}, S.best[8]); out.ghost = !!S.ghosts[8]; out.next = S.unlocked >= 9;
      save.settings.gentle = false; run = null; startStage(8); out.off = !run.gentle; run.motesGot = run.motesTotal = 20; run.perfects = run.lets = 4; run.stageT = 28; stageClear(run); clearTimeout(run.cardTO); out.realBest = Object.assign({}, S.best[8]);
      save.settings.gentle = true; run = null; startStage(8, { race: { trace: null, time: 30 } }); out.race = !run.gentle; save.settings.gentle = false;
      S.fails = { 8: 1 }; run = null; startStage(8); run.lastWhy = ""; showStageCard(false); out.offer1 = !$("stCalm").hidden; S.fails[8] = 2; showStageCard(false); out.offer2 = !$("stCalm").hidden; $("stCalm").click(); out.tapped = save.settings.gentle === true && run.gentle === true && $("stageCard").hidden;
      renderSettings(); $("setGentle").click(); out.toggle = save.settings.gentle === false && $("setGentle").getAttribute("aria-pressed") === "false"; S.fails = {}; window.requestAnimationFrame = raf; run = null; return out; });
    check("calm mode: nothing can end a stage, and leaving it alone doesn't win one", calmT.won.length === 0 && calmT.lost.length === 0, JSON.stringify([calmT.won, calmT.lost]));
    check("calm mode: one star, no ghost, and an ordinary run replaces its time", calmT.calmBest.stars === 1 && calmT.calmBest.calm === 1 && !calmT.ghost && calmT.next && calmT.realBest.stars === 3 && calmT.realBest.time === 28 && !calmT.realBest.calm, JSON.stringify(calmT));
    check("calm mode: off in a friend's race, offered after two misses, and a switch in Settings", calmT.off && calmT.race && !calmT.offer1 && calmT.offer2 && calmT.tapped && calmT.toggle, JSON.stringify(calmT));
    check("Send feedback reaches the team", fb.before && fb.ready && /Sent/.test(fb.msg) && sentFb && sentFb.data.bad === "confusing" && /rings/.test(sentFb.data.text), JSON.stringify(fb));
    check("no page errors", errors.length === 0, errors[0]);
    await page.close();
  }

  {
    section("Big Bruce Studios: the opening");
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = []; page.on("pageerror", e => errors.push(e.message));
    const open = async (seed, tap) => {
      await page.goto(URL + "?studio"); const at = await page.evaluate(() => [STUDIO.on, getComputedStyle(document.querySelector("#titleScreen .copy")).opacity]);
      if (tap) await page.mouse.click(200, 700);
      const t = await page.evaluate(() => new Promise(r => { const w = () => STUDIO.on ? setTimeout(w, 20) : r(STUDIO.t); w(); }));
      return { at, t, left: await page.evaluate(() => [!document.getElementById("studio"), document.body.className, !$("titleScreen").hidden, !run]) };
    };
    const a = await open(), b = await open(null, true);
    check("the studio shows first and the menu waits behind it", a.at[0] === true && +a.at[1] < 0.1, JSON.stringify(a.at));
    check("then it leaves the menu ready, in under four seconds of its own time", a.left[0] && a.left[1] === "" && a.left[2] && a.t > 1.5 && a.t < 4, JSON.stringify(a));
    check("a tap moves on and never presses the menu under it", b.left[0] && b.left[2] && b.left[3] && b.t <= a.t + 0.1, JSON.stringify([a.t, b]));
    const lamp = await page.evaluate(() => SIGNHOME.lamp()); check("its light lands on the lantern in her hand", lamp[0] > 300 && lamp[0] < 390 && lamp[1] > 120 && lamp[1] < 260, JSON.stringify(lamp));
    await page.goto(URL); check("the game opens straight on the menu for the other tests", await page.evaluate(() => !STUDIO.on && !document.getElementById("studio")));
    check("no page errors", errors.length === 0, errors[0]); await page.close();
  }

  await browser.close();
  server.close();
  console.log(`\n${passed} passed, ${failed} failed in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
