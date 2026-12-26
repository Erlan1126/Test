// Rooftop Lantern: the home screen, the Today panel, settings, backup and startup.
"use strict";

// ---------- Screens ----------
const screens = { title: $("titleScreen"), run: $("runScreen"), settings: $("settingsScreen") };
function show(name) {
  screen = name;
  // Sheets close when the screen changes.
  document.body.classList.toggle("inrun", name === "run");
  for (const id of ["todayPanel", "sheet"]) $(id).hidden = true;
  if (name === "title") $("titleScreen").classList.remove("launch");
  for (const k in screens) screens[k].classList.toggle("on", k === name);
  // Away from the title, keep one history entry so the phone's Back button stays in the game.
  if (name !== "title" && !backArmed) {
    try { history.pushState({ echo: 1 }, ""); backArmed = true; } catch (e) {}
  }
}

// The phone's Back button goes from any other screen back to the title. Only on the title does
// Back leave the game.
let backArmed = false;
window.addEventListener("popstate", () => {
  backArmed = false;
  if (screen !== "title") showTitle();
});
function showTitle() {
  if (typeof music !== "undefined") music.district = null;   // the next game picks its own music
  renderTitle();
  show("title");
}

// Messages show one at a time so several unlocks never pile up over the screen.
const toastQueue = [];
let toastBusy = false;
function toast(html, sound, home) {   // home: under the title, and up long enough to read
  toastQueue.push([html, sound, home]);
  if (!toastBusy) nextToast();
}
function nextToast() {
  // Mid-run, awards wait for the run to end so nothing covers the game; nor while someone new is being met.
  if (toastQueue.length && (castNew || screen === "run" && run && !run.paused && $("stageCard").hidden && $("runOver").hidden)) { toastBusy = true; setTimeout(nextToast, 800); return; }
  const item = toastQueue.shift();
  if (!item) { toastBusy = false; return; }
  toastBusy = true;
  const el = document.createElement("div");
  el.className = item[2] ? "toast home" : "toast";
  el.innerHTML = item[0];
  $("toasts").appendChild(el);
  if (item[1]) sfx.unlock();
  setTimeout(() => { el.remove(); nextToast(); }, item[2] ? 4550 : 2650);
}

// ---------- Home ----------
function renderTitle() {
  if (typeof grantChapterRewards === "function") grantChapterRewards(false);
  CAST.wear(); CAST.meet();
  const rs = runSave();
  { const hl = homesLit(); $("homeBest").textContent = `${hl}`; $("tileCity").textContent = `${hl}/${STAGES_N} lit`; }
  // Big numbers stay short in the top bar (12.3k), so it fits small phones.
  { const g = save.glow || 0; $("chipLights").querySelector("b").textContent = g >= 10000 ? `${(Math.floor(g / 100) / 10).toLocaleString()}k` : g.toLocaleString(); }
  $("chipLevel").textContent = `Lv ${lumiLevel(rs.xp || 0).lv}`;
  { const ds = save.dailyStage && save.dailyStage.day === dayNumber() ? save.dailyStage : null; $("tileDaily").textContent = typeof dailyMod === "function" && !ds ? dailyMod().name : ds ? `${"★".repeat(ds.stars || 1)} · ${ds.time.toFixed(1)} s` : `${stagePerson(0)[0]} waits`; }
  { const open = endlessOpen(); $("hardBtn").classList.toggle("locked", !open); $("hardBtn").classList.toggle("free", !open); $("tileEndlessName").textContent = open ? "Night shift" : "Free swing"; $("tileEndless").textContent = !open ? "Just swing" : rs.night && rs.night.week === weekNumber() && rs.night.best ? `Week: ${rs.night.best} windows` : rs.best ? `Best ${rs.best.toLocaleString()}` : "Light the city"; }
  $("todayDot").hidden = calState().claimed;
  { const n = stageNext(), hl = homesLit(), all = hl >= STAGES_N;
    $("heroWho").textContent = all ? "Every window is lit." : SCENES.dark(n); $("playLabel").textContent = all ? "Swing it once more" : n === 1 ? "Take him home" : `Bring it to ${SCENES.them(n)}`;
    $("heroLine").textContent = all ? "The city is awake, and it knows your name." : !hl ? "One light left in the city, and you have it." : hl === 1 ? "One window is lit. Fifty-nine to go." : `${hl} windows are lit, ${STAGES_N - hl} to go.`; }
  if (stageRace && !stageRace.done) { $("playLabel").textContent = "Race your friend"; $("heroLine").textContent = `Your friend took ${stageRace.time.toFixed(1)} seconds.`; }
  else if (challengeFrom) { $("playLabel").textContent = "Swing their street"; $("heroLine").textContent = `Your friend scored ${challengeFrom.score.toLocaleString()}.`; }
  // The daily gift waits on the Today tab (its dot); nothing pops up over Play.
  $("stagesBtn").hidden = !homesLit() && !endlessOpen() && stageSave().unlocked < 2; $("castBtn").hidden = $("stagesBtn").hidden; startTitle();
}

const tap = (id, fn) => $(id).addEventListener("click", e => { e.stopPropagation(); audio(); fn(e); });
// Play starts the next stage (after the opening, the first time); a friend's link races them.
function playNow(opts = {}) {
  if (screen !== "title") return startRun(opts);
  $("titleScreen").classList.add("launch");
  setTimeout(() => startRun(opts), 230);
}
tap("playBtn", () => { if (stageRace && !stageRace.done) { stageRace.done = true; $("titleScreen").classList.add("launch"); setTimeout(() => { startStage(stageRace.n, { race: stageRace }); if (screen !== "run") $("titleScreen").classList.remove("launch"); }, 200); return; }
  if (challengeFrom) { playNow({ challenge: challengeFrom }); return; }
  if (!save.opening && !(stageSave().best[1] && stageSave().best[1].stars)) { playOpening(() => { $("titleScreen").classList.add("launch"); setTimeout(() => startStage(1), 200); }); return; } $("titleScreen").classList.add("launch"); setTimeout(() => { startStage(stageNext()); if (screen !== "run") $("titleScreen").classList.remove("launch"); }, 200); });
tap("stagesBtn", () => openSheet("stages"));
tap("castBtn", () => { castSeen = castNew = castThen = null; openSheet("cast"); });
tap("dailyRunBtn", () => { $("titleScreen").classList.add("launch"); setTimeout(() => startStage(0), 200); });
// The Night shift (endless) opens once Downtown is finished: the story comes first.
function endlessOpen() { return !!(stageSave().best[10] && stageSave().best[10].stars) || (runSave().best || 0) > 0; }
// Until then its tile offers Free swing, so no tile on the home screen is a dead end.
tap("hardBtn", () => { if (!endlessOpen()) { toast("Night shift opens at stage 10 · Free swing for now"); playNow({ free: true }); return; } playNow({}); });
tap("todayBtn", openToday);
tap("todayClose", () => { $("todayPanel").hidden = true; });
tap("calClaim", () => { const n = calClaim(); if (n) { sfx.unlock(); buzz([10, 30, 10]); toast(`Daily gift · <b>+${n}</b> lights`, true); } renderToday2(); if (screen === "title") { const keep = $("todayPanel").hidden; renderTitle(); $("todayPanel").hidden = keep; } });
function openToday() { renderToday2(); $("sheet").hidden = true; $("todayPanel").hidden = false; }
function renderToday2() {
  const st = calState(), we = weekEvent();
  $("weekEv").textContent = `${we.name} · ${we.text}`;
  $("calStreak").textContent = streakNow() ? `${streakNow()}‑day streak · +${Math.round(streakBonus() * 100)}% lights` : "Play a run to start a streak";
  $("calGrid").innerHTML = CAL.map((n, i) => `<div class="${i + 1 < st.day || (i + 1 === st.day && st.claimed) ? "past" : i + 1 === st.day ? "now" : ""}">Day ${i + 1}<b>${n}</b></div>`).join("");
  $("calClaim").disabled = st.claimed; $("calClaim").textContent = st.claimed ? "Come back tomorrow" : `Claim +${CAL[st.day - 1]} ✦`;
  const dm = dailyMissions();
  const se = seasonState(), tier = seasonTier(se.xp);
  $("seasonInfo").textContent = `Tier ${tier.n} of ${SEASON_TIERS} · ${seasonDaysLeft()} days left`;
  $("seasonBar").style.width = `${Math.round(tier.into / SEASON_XP * 100)}%`;
  $("seasonNext").textContent = tier.n >= SEASON_TIERS ? "Season complete. A new one starts next month." : `Next: +${seasonReward(tier.n + 1)} lights at tier ${tier.n + 1}`;
  const rr = runSave();
  $("multInfo").textContent = `Score ×${rr.mult}`;
  $("todayRunMissions").innerHTML = rr.missions.map(m => `<li><span>${RUN.missions[m.k].text(m.goal)}</span><em>+1×</em></li>`).join("");
  $("dmList").innerHTML = dm.list.map(m => { const d = DM_POOL[m.i], k = Math.min(1, m.prog / d.goal); return `<li class="${m.done ? "done" : ""}"><span style="flex:1">${d.text(d.goal)}<span class="dm-bar"><i style="width:${Math.round(k * 100)}%"></i></span></span><span>+${DM_REWARD} ✦</span></li>`; }).join("");
}
for (const [id, kind] of [["tabShop", "upgrades"], ["tabFriends", "ranks"], ["todayAwards", "awards"], ["levelsBtn", "locker"], ["looksBtn", "locker"]])
  tap(id, () => openSheet(kind));
tap("tabHome", () => showTitle());
tap("sheetClose", () => { $("sheet").hidden = true; castDone(); });
// Tapping the dimmed backdrop closes a sheet.
for (const id of ["sheet", "todayPanel"]) $(id).addEventListener("click", e => { if (e.target.id === id) { $(id).hidden = true; if (id === "sheet") castDone(); } });
// A soft tick when a switch changes, so settings feel alive.
document.addEventListener("click", e => { if (e.target.closest && e.target.closest(".toggle")) sfx.tick(); });

// ---------- Settings ----------
function renderSettings() {
  const st = save.settings;
  $("setMusic").value = st.music;
  $("setSfx").value = st.sfx;
  $("setVibrate").setAttribute("aria-pressed", String(!!st.vibrate));
  $("setFps").setAttribute("aria-pressed", String(!!st.fps && st.fpsBy === 2));
  $("setCalm").setAttribute("aria-pressed", String(!!st.calm));
  $("setGentle").setAttribute("aria-pressed", String(!!st.gentle));
  $("setTapMode").setAttribute("aria-pressed", String(!!st.tapMode));
  $("setDiag").setAttribute("aria-pressed", String(st.diag !== false));
  $("setBig").setAttribute("aria-pressed", String(!!st.bigText));
  $("setSpeed").textContent = `${Math.round((st.speed || 1) * 100)}%`;
  $("saveCode").value = "";
  $("aboutVersion").textContent = `· version ${GAME_VERSION}`;
  $("setReset").textContent = "Erase all progress";
  resetArmed = false;
}
let resetArmed = false;
const saveCode = () => "ECHO1:" + btoa(unescape(encodeURIComponent(JSON.stringify(save))));
tap("settingsBtn", () => { renderSettings(); show("settings"); });
tap("settingsBack", showTitle);
$("setMusic").addEventListener("input", e => { save.settings.music = +e.target.value; applyVolumes(); persist(); });
$("setSfx").addEventListener("input", e => { save.settings.sfx = +e.target.value; applyVolumes(); persist(); });
$("setSfx").addEventListener("change", () => sfx.light());
tap("setVibrate", () => { save.settings.vibrate = !save.settings.vibrate; persist(); renderSettings(); buzz(20); });
tap("setCalm", () => { save.settings.calm = !save.settings.calm; persist(); renderSettings(); });
tap("setGentle", () => { save.settings.gentle = !save.settings.gentle; persist(); renderSettings(); });
tap("setDiag", () => { save.settings.diag = save.settings.diag === false; persist(); renderSettings(); });
// For testers: everything that went wrong on this device lately, ready to paste into a message.
// Settings > Send feedback: pick what kind, write a line, Send.
{
  let fbKind = "";
  const sync = () => { $("fbSend").disabled = !fbKind || $("fbText").value.trim().length < 3; };
  $("fbGroup").addEventListener("click", e => { const b = e.target.closest("[data-fb]"); if (!b) return; fbKind = b.dataset.fb; $("fbGroup").querySelectorAll("[data-fb]").forEach(x => x.setAttribute("aria-checked", String(x === b))); $("fbMsg").textContent = ""; sync(); });
  $("fbText").addEventListener("input", sync);
  $("fbSend").addEventListener("click", async () => {
    if ($("fbSend").disabled) return;
    $("fbSend").disabled = true;
    const r = await diag.feedback(fbKind, $("fbText").value.trim());
    $("fbMsg").textContent = r === "sent" ? "Sent. Thank you, we read every note." : "No connection right now. It's saved and will send next time.";
    $("fbText").value = ""; fbKind = ""; $("fbGroup").querySelectorAll("[data-fb]").forEach(x => x.setAttribute("aria-checked", "false")); sync();
  });
}
tap("copyDiag", async () => {
  const log = diag.log(), text = `Rooftop Lantern ${GAME_VERSION} · ${navigator.userAgent}\n` + (log.length ? log.map(i => `${new Date(i.data.t).toISOString()} [${i.data.where}] ${i.msg}\n${i.data.stack}`).join("\n\n") : "No errors recorded on this device.");
  try { await navigator.clipboard.writeText(text); toast(log.length ? `Error report copied (${log.length})` : "No errors recorded: nothing to report"); }
  catch (e) { const box = $("saveCode"); box.value = text; document.querySelector("details.backup").open = true; box.focus(); box.select(); toast("Select the report in the box and copy it"); }
});
tap("setTapMode", () => { save.settings.tapMode = !save.settings.tapMode; persist(); renderSettings(); });
tap("setBig", () => { save.settings.bigText = !save.settings.bigText; persist(); renderSettings(); applyBigText(); });
// Game speed: 100% → 85% → 70% → back. Everything in a run slows together, the dark included.
tap("setSpeed", () => { const v = [1, 0.85, 0.7], i = v.indexOf(save.settings.speed || 1); save.settings.speed = v[(i + 1) % v.length]; persist(); renderSettings(); });
function applyBigText() { document.body.classList.toggle("bigtext", !!save.settings.bigText); }
applyBigText();
tap("setFps", () => { save.settings.fps = !(save.settings.fps && save.settings.fpsBy === 2); save.settings.fpsBy = 2; persist(); renderSettings(); $("fpsMeter").hidden = !save.settings.fps; });
tap("copyCode", async () => {
  const code = saveCode(), box = $("saveCode");
  box.value = code;
  try { await navigator.clipboard.writeText(code); toast("Save code copied"); }
  catch (e) { box.focus(); box.select(); toast("Select the code above and copy it"); }
});
tap("restoreCode", () => {
  const raw = $("saveCode").value.trim();
  try {
    if (!raw.startsWith("ECHO1:")) throw new Error("not a save code");
    const data = JSON.parse(decodeURIComponent(escape(atob(raw.slice(6)))));
    if (!data || !Array.isArray(data.stars)) throw new Error("no stars");
    for (const k of ["settings", "stats", "daily"]) Object.assign(save[k], data[k] || {});
    for (const k in data) if (!["settings", "stats", "daily"].includes(k) && data[k] != null) save[k] = data[k];
    persist();
    muted = false;
    applyVolumes();
    renderSettings();
    renderTitle();
    toast(`Progress restored: <b>${homesLit()} windows lit</b>`);
  } catch (e) {
    toast("That code didn't work. Paste the whole code, starting with ECHO1:");
  }
});
tap("setReset", () => {
  if (!resetArmed) {
    resetArmed = true;
    $("setReset").textContent = "Tap again to erase everything";
    setTimeout(() => { if (resetArmed) renderSettings(); }, 3500);
    return;
  }
  // Everything goes except your settings: stages, homes, stars, looks, lights, missions, awards.
  for (const k of Object.keys(save)) if (k !== "settings") delete save[k];
  Object.assign(save, { stars: [], best: [], ach: {}, stats: { lights: 0 }, daily: { last: "", streak: 0, best: 0, stars: {} } });
  persist(); clearTimeout(persist.to); if (window.LUMEN_KEEP) window.LUMEN_KEEP.drop();
  location.reload();
});

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

showTitle();
// Progress that came back from the phone's own copy (save.js) says so, once.
function welcomeBack() {
  const n = save.cameBack; if (!n) return; delete save.cameBack; persist();
  toast(`<b>Welcome back.</b> ${n === 1 ? "Your window is" : `Your ${n} windows are`} still lit.`, false, true);
}
if (typeof STUDIO !== "undefined" && STUDIO.on) (document.fonts && document.fonts.ready || Promise.resolve()).then(() => { const w = () => { if (SCENES.homeLamp()) STUDIO.ready = true; else setTimeout(w, 40); }; w(); });
setTimeout(welcomeBack, typeof STUDIO !== "undefined" && STUDIO.on ? 3400 : 900);

// ---------- Testing (hidden): tap the Settings title five times ----------
{
  let taps = 0, tapT = 0;
  document.getElementById("settingsTitle").addEventListener("click", () => {
    const now = performance.now(); taps = now - tapT < 800 ? taps + 1 : 1; tapT = now;
    if (taps >= 5) { $("devGroup").hidden = false; toast("Testing tools on"); }
  });
  const go = n => { $("settingsScreen").classList.remove("on"); if (typeof showTitle === "function") showTitle(); setTimeout(() => startStage(n), 100); };
  $("devDistricts").innerHTML = (typeof STAGE_CHAPTERS !== "undefined" ? STAGE_CHAPTERS : []).map((name, c) => `<button class="ghost" data-dev-stage="${c * 10 + 1}">${name}</button>`).join("") + `<button class="ghost" data-dev-stage="60">Stage 60</button>`;
  $("devDistricts").addEventListener("click", e => { const b = e.target.closest("button[data-dev-stage]"); if (!b) return; stageSave().unlocked = 60; persist(); go(Number(b.dataset.devStage)); });
  $("devUnlock").addEventListener("click", () => { stageSave().unlocked = 60; persist(); toast("All 60 stages unlocked"); });
  $("devOpening").addEventListener("click", () => { $("settingsScreen").classList.remove("on"); showTitle(); playOpening(() => showTitle()); });
  $("devDawn").addEventListener("click", () => { $("settingsScreen").classList.remove("on"); showTitle(); playFinale(() => showTitle()); });
}
