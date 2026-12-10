// The game controller: screens, input, the frame loop, and turning drops into effects.
import { isleNow } from "./logic/isles";
import { HOVER, bigWord, swayKick } from "./logic/feel";
import { firstPayoffDue, nextTowerGoal } from "./logic/firstpayoff";
import { setIsleSkin } from "./data/isles";
import { LAND } from "./data/land";
import { landOnSale } from "./logic/land";
import { claimChapter, migrateChapters } from "./data/chapters";
import { ANNEX_RANK, RANKS } from "./data/ranks";
import type { SkylineTower } from "./logic/skyline";
import { ISLAND_THEMES, type IslandTheme } from "./data/islands";
import { claimTournament, prizeText } from "./logic/tournament";
import { ghostFloors, MAX_GHOST, type Ghost } from "./logic/ghost";
import { ROOF_STEPS, roofFor, type RoofKind } from "./render3d/rooftops";
import { clamp, fmt, shortName } from "./core/util";
import { challengeById, type Challenge } from "./data/challenges";
import { GOLD, MILESTONES } from "./data/constants";
import { eventEndsIn, eventFor, weekIndex } from "./data/events";
import { BOOSTS, MAX_BOOSTS } from "./data/shop";
import { skinById, SKINS } from "./data/skins";
import { shapeById } from "./data/shapes";
import { currentShape } from "./logic/shapes";
import { addToSkyline, bestTower, districtTowers } from "./logic/skyline";
import { layerAt, layerForMeters, SKY_LAYERS } from "./data/layers";
import { applyAccess } from "./ui/access";
import { addPopulation, CITY_NAME, DISTRICTS, peopleFrom } from "./logic/city";
import { nextTitle, titleFor, titleProgress, upcoming } from "./data/titles";
import { SHAPES } from "./data/shapes";
import { claimVip, setVip, VIP_DAILY_CRYSTALS, vipActive, vipClaimReady } from "./logic/vip";
import { holidayProgress, holidayTower } from "./logic/holidays";
import { holidayAt, holidayDaysLeft } from "./data/holidays";
import { ALBUM_CRYSTALS, collectPostcard, POSTCARD_STARS, SET_STARS, type PostcardGain } from "./logic/postcards";
import { FEATURE_LEVEL, FEATURE_NAMES, isNew, isOpen, openedBetween, type Feature } from "./logic/features";
import { FEATURE_ICON, FEATURE_TEXT } from "./data/levels";
import { addStars, challengeOpen, currentTheme, isSkinUnlocked, islandLevel, nextChallenge, recordRun, stageGoal, stageName, type RunOutcome } from "./logic/progress";
import { dailySeed, dayKey, dayNumber, duration, giftState, landmarkIndex, xpNeeded } from "./logic/rules";
import { backupIsAhead, loadSave, normalize, SAVE_KEY, writeSave, writeSaveChecked, type SaveData } from "./logic/save";
import { creditDurably } from "./logic/purchase-flow";
import { boostCount, takeBoosts, type ActiveBoosts } from "./logic/shop";
import { FEVER_AT, FEVER_FLOORS, POWER_FLOORS, TICK, TowerSim, type DropOutcome, type FloorKind, type PowerUp } from "./logic/sim";
import { RunRecorder, simFor } from "./logic/replay";
import type { Mode } from "./logic/types";
import { floorColor, lookFor } from "./render/buildings";
import type { Debris } from "./render/effects";
import { makeShareImage, preloadLogo } from "./render/previews";
import { Renderer, type Shot } from "./render/renderer";
import { Renderer3D, webglAvailable } from "./render3d/renderer3d";
import { deviceTier, readDeviceHints, slowFrames } from "./render3d/quality";
import { flushDiag, reportError, reportPerf, setDiagState } from "./diag";
import { flushStats, statsOpen, statsTower, track, watchSessions } from "./stats";
import { trackFunnel } from "./funnel";
import { GAME_NAME, HAS_CITY, playerStarted } from "./edition";
import { cityEventEndsAt } from "./logic/cityevent";
import { bestRun, dropGrid, type Drop } from "./logic/dailycard";
import type { SpireNow } from "./logic/spire";
import { orderFor, orderProgress, recordHq, ORDER_MULT, type Order, type OrderRun } from "./logic/orders";
import { orderText, orderUnit } from "./ui/orders";
import type { StarterTower } from "./logic/cafe";
import { cafeRun, claimTerrace, startingBuilding, FLOWER_WIDE, isWide, PLAY_FLOORS, projectGoal, projectProgress, projectsOpen, TERRACE_FLOORS, TERRACE_MULT, WIDE_SHARE, type ProjectId } from "./logic/cafe";
import type { BizCafe } from "./render3d/bizcity";
import { adsReady, showRewarded } from "./ads";
import { startAds } from "./admob";
import { gameCenterAvailable, gameCenterCityScores, gameCenterSignIn, gameCenterSync, GC_CITY_BOARDS, showGameCenter } from "./gamecenter";
import { checkContest, cityGcBoard, contestMocked } from "./ui/contest";
import { versusCard } from "./ui/versus";
import { challengeIdFrom, createChallenge, fetchChallenge, fetchTries, postTry, type Challenge as FriendChallenge } from "./challenge";

/** This phone's own shared challenges, to hear when friends try them. */
const SENT_KEY = "skyrise.sentChallenges";
interface Sent { ids: string[]; since: number }
function loadSent(): Sent {
  try { const v = JSON.parse(localStorage.getItem(SENT_KEY) ?? "null") as Sent | null; if (v && Array.isArray(v.ids)) return { ids: v.ids.slice(-20), since: Number(v.since) || 0 }; } catch { /* none */ }
  return { ids: [], since: 0 };
}
function storeSent(s: Sent): void { try { localStorage.setItem(SENT_KEY, JSON.stringify(s)); } catch { /* private mode */ } }

/** A new player's first towers use the gentle speed (see TowerSim.speedFor). */
const EASY_TOWERS = 5;
/** When the app started (for "seconds from launch to the first tap on Play"). */
const APP_START = Date.now();
import { clockSky, nightAt, setSkyMode } from "./render/scenery";
import { placedMap } from "./logic/placedecor";
import type { FriendTown, TeamMate } from "./online";
import { townPeople } from "./logic/props";
import { projectCells } from "./logic/dprojtown";
import { identityLook } from "./logic/identity";
import { Sound } from "./sound";
import { burst, confetti, countUp, fireworks, isCounting as counting, stopCount } from "./ui/fx";
import { cityPlacement, moveBuilding, moveTargets } from "./logic/cityplace";
import { CITY } from "./data/daily";
import { BUILD_SPOTS } from "./data/spots";
import { iconSvg, withIcons } from "./ui/icons";
import { towerName } from "./data/towernames";
import { hallBanner, hallReward, hallTitle, introduce, openMayor, renderMayorStrip } from "./ui/mayor";
import { finaleRunning, openComplete, renderIsleBadge, runFinale, startPlayClock, type FinaleHost } from "./ui/finale";
import { cityComplete } from "./logic/island";
import { popupFree, popupOnScreen } from "./ui/popupqueue";
import { hallUpgradeReady } from "./logic/levelup";
import { avatarBadge, avatarBadgeFor } from "./data/avatars";
import type { FriendCity } from "./online";
import { COIN_SVG, TycoonUI } from "./ui/tycoon";
import { spinOpen } from "./logic/spin";
import { dailyMayOpen, gateOpen } from "./logic/gates";
import { saveMemory } from "./ui/memories";
import { hallLevel, claimDaily, dailyReward, evolve as evolveBiz, hqFloors, offlineHours, readyStage, stageNow, startBoom, tick as tickTycoon, towerBonus, townRank, unlockedBusiness, cityGrow, townHomes } from "./logic/tycoon";
import type { BizLot } from "./render3d/bizcity";
import { towerLook } from "./logic/skytower";
const NO_LOTS: BizLot[] = [];
import { BOOM_MINUTES, BOOM_STREAK, BUSINESSES, DAILY_REWARDS, STAGE_NAMES, coins as tycoonCoins } from "./data/tycoon";
import { inviteCodeFrom, openGifts } from "./logic/gifts";
import { nextMilestone } from "./logic/milestones";
import { teamWeek } from "./logic/team";
import { seasonPass, SP_TIERS } from "./logic/seasonpass";
import { citySeason, rainbowNow, seasonDaysLeft, seasonInfo, seasonKey, townWeather } from "./data/season";
import { bizColors, normalizePaint, ownsPaint } from "./logic/paint";
import { $, applyA11y, closeModal, displayName, esc, openModal, openModalEl, replay, stillMotion, swatchHtml, toast, vibrate, wireModal, wireTabs } from "./ui/dom";
import { DailySheets, type DailyHost } from "./ui/daily";
import { Sheets } from "./ui/sheets";
import { Online } from "./online";
import { choosePayments, purchaseReturn } from "./payments";
import { buyWithCrystals, newPlayerId } from "./logic/premium";
import { carriedOver, passTier, refreshPass, rewardText, unclaimed } from "./logic/pass";
import type { CrystalPack, Product } from "./data/premium";
import type { PackPurchase } from "./payments";
import { chestReady, claimChest, collectRent, lateChest, refreshMissions, rentFullIn, rentPerHour, rentWaiting, streakView } from "./logic/daily";
import { CHEST } from "./data/daily";
import { getLang, resolveLang, setDomRewrite, setLang, t, tn, translateDom } from "./i18n";
import { townText } from "./logic/townname";
import { offerRemindersSoon, reminderList, rescheduleReminders, startReminders } from "./ui/reminders";
import { offerReminderSoon, reminderOfferDue } from "./ui/skyremind";
import { askForReview, backupSave, backupSaveNow, isNative, nativeReady, nativeShare, onAppHidden, onBackButton, onOpenUrl, readBackup, scheduleReminders, type ReminderInfo } from "./native";
import { maybeOfferStarter, starterLeft } from "./logic/starter";
import { formatPrice, packById, STARTER_PACK, STARTER_SKIN } from "./data/premium";
import { drawSkinPreview } from "./render/previews";

type State = "menu" | "playing" | "paused" | "rescue" | "over";

const RESCUE_TIME = 5;
const NO_BOOSTS: ActiveBoosts = { rewind: false, xp: false, gold: false };

const floorTag = (kind: Exclude<FloorKind, "normal">): string =>
  kind === "gold" ? t("Gold penthouse · a perfect drop pays 5x")
  : kind === "ice" ? t("Icy floor · slides fast, holds 50% more people")
  : kind === "shrink" ? t("⏱ Shrinking floor · drop it fast before it narrows")
  : kind === "magnet" ? t("🧲 Magnet floor · snaps into a perfect drop")
  : kind === "ghost" ? t("Foggy floor · fades in and out, holds 40% more")
  : t("Garden terrace · slow, and widens your tower");

const POWER_TAG: Record<PowerUp, () => string> = {
  slow: () => t("⏳ Land it: the next 4 floors slide slower"),
  wide: () => t("🎯 Land it: perfect drops are easier for 4 floors"),
  steady: () => t("🍃 Land it: no wind for 6 floors"),
};
const POWER_NAME: Record<PowerUp, () => string> = {
  slow: () => t("SLOW-MO"),
  wide: () => t("EASY PERFECTS"),
  steady: () => t("NO WIND"),
};

function openStorage(): Storage | null {
  try {
    const s = window.localStorage;
    s.getItem("skyrise-probe");
    return s;
  } catch {
    return null;
  }
}

/** Where share links point: this site, unless it's an embedded preview with no public address. */
function siteUrl(): string {
  const { protocol, hostname, origin, pathname } = location;
  // The phone apps run from a local address that means nothing to anyone else.
  if (isNative()) return "";
  if (!/^https?:$/.test(protocol) || /(^|\.)claude\.ai$|claudeusercontent|anthropic/.test(hostname)) return "";
  return origin + pathname;
}

/** How long the landmark slow-motion lasts, in seconds. */
const ROOF_NAME: Record<RoofKind, string> = { antenna: "Antenna", garden: "Garden", helipad: "Helipad", spire: "Spire", crown: "Crown" };
const SLOWMO = 0.9;
/** How long the progress bar celebrates a landmark before showing the next one. */
const PASSED_MS = 1800;
/** Seconds (real time) the camera lingers in slow motion on the floor that fell. */
const FALL_CAM = 1.4;

/** Length of the video clip's camera flight. */
const VIDEO_SECONDS = 4.5;

/** Things residents say out of their windows. */
const SAY = {
  any: ["Nice view!", "Home sweet home!", "Love the new floor!", "Who's cooking?", "Hi neighbor!", "Morning!"],
  streak: ["Wow, so neat!", "Perfect again!", "You're on fire!", "Keep going!"],
  cut: ["Hey, my balcony!", "Careful up there!", "Oops!", "That was close!"],
  high: ["I can see my house!", "Above the clouds!", "My ears popped!", "Is that a plane?"],
  wind: ["So windy!", "Hold on to your hat!"],
  fever: ["It's party time!", "Feel the heat!"],
};
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

/** The word a perfect drop earns, climbing with the streak. */
function streakWord(combo: number): { text: string; color: string } {
  if (combo >= 12) return { text: "LEGENDARY!", color: "#b47cff" };
  if (combo >= 8) return { text: "SKY HIGH!", color: "#ff5fa2" };
  if (combo >= 5) return { text: "AMAZING!", color: "#ff8a3d" };
  if (combo >= 3) return { text: "AWESOME!", color: "#ffc93c" };
  if (combo >= 2) return { text: "GREAT!", color: "#5ee08a" };
  return { text: "NICE!", color: "#4fc3ff" };
}

export class App implements DailyHost {
  save: SaveData;
  readonly sound: Sound;
  readonly online = new Online();
  readonly payments = choosePayments(() => this.sheets?.refreshShop());
  private readonly daily: DailySheets;
  private readonly tycoon: TycoonUI;
  private readonly storage = openStorage();
  private readonly canvas = $<HTMLCanvasElement>("game");
  private readonly renderer: Renderer | Renderer3D;
  private readonly sheets: Sheets;
  private sim!: TowerSim;
  private state: State = "menu";
  private mode: Mode = "classic";
  private challenge: Challenge | null = null;
  private boosts: ActiveBoosts = NO_BOOSTS;
  private tutorial: boolean;
  private rescueLeft = 0;
  private overTimer = 0;
  private overReady = false;
  private shareTimer = -1;
  private captureShare = false;
  private shareBlob: Blob | null = null;
  private outcome: RunOutcome | null = null;
  private opened: Feature[] = [];
  private friendScore = 0;
  /** A friend's tower to beat, from a challenge link (its ghost races you). */
  private vs: FriendChallenge | null = null;
  /** The mode a tap on the home screen starts (picked with the mode chips). */
  private homeMode: "classic" | "daily" | "zen" = "classic";
  /** Stars the last tower earned (a rewarded ad can double them, once). */
  private towerStars = 0;
  private readonly site = siteUrl();
  private last = performance.now();
  /** The last touch (or mouse move) anywhere: smooth graphics halve the town's frame rate
   *  while it's left alone. */
  private touchedAt = 0;
  private perf = { frames: 0, time: 0, bad: 0, best: 0 };
  /** The city's towers by district, worked out once per change instead of every frame. */
  private cityView: { theme: string; skyline: SkylineTower[]; districts: { theme: IslandTheme; towers: SkylineTower[] }[] } | null = null;
  /** Resolution multiplier, lowered step by step if the device can't keep up. */
  private renderScale = 1;
  private hudBottom = 0;
  private installPrompt: (Event & { prompt(): Promise<void> }) | null = null;
  private bannerTimer = 0;
  private hint = "";
  /** The results card is hidden so the whole tower shows. */
  private peek = false;
  private timing: "" | "early" | "late" = "";
  /** The skin the current tower was built in. */
  private builtSkin = "";
  private builtShape = "";
  private slowmo = 0;
  /** How the last dropped floor was sliding (its axis and direction). */
  private slid: { axis: "x" | "z"; dir: 1 | -1 } | null = null;
  /** Slow-motion moment on the falling floor after the last miss. */
  private fallCam = 0;
  /** The video clip being recorded, if any. */
  private video: { t: number; rec: MediaRecorder; ctx: CanvasRenderingContext2D; canvas: HTMLCanvasElement } | null = null;
  private starterTimer = 0;
  /** How smoothly the current tower is running, for the anonymous frame-rate report. */
  private frameStats = { n: 0, time: 0, slow: 0, worst: 0 };
  /** The level-up celebration was shown for this tower. */
  private levelShown = false;
  /** The level the level button last showed. */
  private shownLevel = 0;
  private holidayNow: ReturnType<typeof holidayProgress> = null;
  private postcardsThisRun: PostcardGain[] = [];
  /** The day the current tower started (a Daily belongs to that day even past midnight). */
  private runDay = 0;
  /** The app is in the background or lost focus. */
  private away = false;
  private get calmMotion(): boolean { return stillMotion(); }
  private tag = "";
  /** The current tower's taps, for the online rankings. */
  private recorder: RunRecorder | null = null;
  /** The ghost raced this tower, this tower's own pace so far, and whether you've beaten it. */
  private ghost: Ghost | null = null;
  private pace: number[] = [];
  private ghostBeaten = false;
  private ghostAhead = false;
  /** What the finished tower added to the city, for the results card's count-up. */
  private cityGain: { before: number; people: number; district: string } | null = null;
  /** This results card is a new player's first finished tower (shown once: firstpayoff.ts). */
  private firstPayoff = false;
  private countTimer = 0;
  /** A landmark just passed, shown on the progress bar until `until`. */
  private passed: { name: string; until: number } | null = null;
  private passedTimer = 0;
  private lastTick = 0;
  private frameErrorShown = false;
  private bodyBusy = false;
  /** Time not yet turned into fixed sim steps. */
  private stepTime = 0;

  constructor(logoSvg: string) {
    // (The city game hides what belongs to the tower game only, like the best-towers list.)
    document.body.classList.toggle("city-game", HAS_CITY);
    if (this.phone) document.documentElement.classList.add("phone");
    this.save = loadSave(this.storage);
    setSkyMode(this.save.settings.sky);
    applyAccess(this.save.settings);
    migrateChapters(this.save);
    if (this.save.tycoon.tips < 3) this.freshSince = Date.now();
    setLang(resolveLang(this.save.settings.lang));
    // (Buildaroo: once the player names the city, the page's fixed text uses that name too.)
    if (HAS_CITY) setDomRewrite(text => townText(this.save, text));
    translateDom(); this.brandDom();
    refreshMissions(this.save);
    if (!this.save.playerId) this.save.playerId = newPlayerId();
    if (!isSkinUnlocked(this.save, skinById(this.save.skin))) this.save.skin = "glass";
    this.persist();
    this.tutorial = !this.save.tutorialDone;
    statsOpen(this.save.profile.towers);
    watchSessions(() => this.save.profile.towers);
    trackFunnel(hallLevel(this.save), hallLevel(this.save) === 1 && !playerStarted(this.save));
    setDiagState(() => `${this.state}${HAS_CITY && this.tycoon.inCity ? " city" : ""}`);
    // Game Center (iPhone): sign in quietly a moment after launch, then send what's earned.
    if (gameCenterAvailable()) setTimeout(() => void gameCenterSignIn().then(ok => { if (ok) void gameCenterSync(this.save, 0, 0); }), 2500);
    setTimeout(() => void flushStats(getLang()), 8000);
    // Rewarded ads (AdMob), once switched on in src/monetization.ts: nothing runs until then.
    setTimeout(() => void startAds(), 6000);
    this.sound = new Sound(() => this.save.settings);
    // Real 3D on the graphics chip when the device can; the old 2D drawing otherwise.
    // Phones switched to flat graphics automatically (after one slow tower) get the 3D
    // city back once; the "flat" setting chosen by hand is kept.
    if (this.save.settings.quality === "auto" && this.save.settings.flat && !this.save.seenFeatures.includes("flat-reset")) {
      this.save.settings.flat = false;
      this.save.seenFeatures.push("flat-reset");
    }
    // Auto graphics, first launch: a clearly old or small phone (an iPhone 8 or SE, a budget
    // Android) starts in smooth mode instead of stuttering until the frame watch notices.
    if (this.save.settings.quality === "auto" && !this.save.seenFeatures.includes("gfx-hint")) {
      this.save.seenFeatures.push("gfx-hint");
      if (webglAvailable() && deviceTier(readDeviceHints()) === "low") this.save.settings.autoLow = true;
    }
    // Buildaroo needs 3D for its town: a phone without it gets a friendly note instead of the
    // tower game's flat menu.
    if (HAS_CITY && !webglAvailable()) {
      const el = document.createElement("div");
      el.className = "no3d";
      el.innerHTML = `<div class="no3d-card"><span class="no3d-ico">🏙️</span><b>${esc(t("Your city needs 3D graphics"))}</b><p>${esc(t("This device can't show Buildaroo's 3D town. Try updating your phone's software or your web browser, or play on a newer device. Your progress is safe and will be here."))}</p></div>`;
      document.body.appendChild(el);
    }
    this.renderer = webglAvailable() && !new URLSearchParams(location.search).has("2d") && !(!HAS_CITY && this.save.settings.quality === "auto" && this.save.settings.flat)
      ? new Renderer3D(this.canvas, $<HTMLCanvasElement>("fx"))
      : new Renderer(this.canvas, $<HTMLCanvasElement>("fx"));
    this.sheets = new Sheets(this);
    wireTabs();
    this.daily = new DailySheets(this);
    // The city comes first: a new player starts in Skyhaven with a first little apartment
    // building already standing (the tower game is for headquarters, later).
    if (HAS_CITY && !this.save.cafe.starter && this.save.profile.towers === 0) {
      this.save.cafe.starter = startingBuilding(this.save.skin);
      this.persist();
    }
    this.tycoon = new TycoonUI(this);
    // What the managers earned while the game was closed, shown once the island is up.
    {
      const away = this.save.tycoon.last ? Date.now() - this.save.tycoon.last : 0, earned = tickTycoon(this.save);
      this.persist();
      // After the splash has gone (it can take a moment on slower phones).
      const show = () => {
        if (document.getElementById("splash")) { setTimeout(show, 400); return; }
        // The Tycoon is the front door: the app opens on Skyhaven Inc.
        if (HAS_CITY && this.state === "menu" && playerStarted(this.save) && !this.visiting) this.tycoon.open();
        if (HAS_CITY && this.state === "menu") this.tycoon.welcome(earned, away);
        if (HAS_CITY && this.state === "menu") this.tycoon.freshStart();
        this.startupShown = true;
      };
      setTimeout(show, 1500);
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") { tickTycoon(this.save); this.persist(); return; }
      const away = Date.now() - this.save.tycoon.last, earned = tickTycoon(this.save);
      this.persist();
      if (HAS_CITY && this.state === "menu" && earned > 0) this.tycoon.welcome(earned, away);
    });
    if (this.payments) {
      const test = !this.payments.live;
      this.payments.onPurchase = p => this.packBought(p, test);
      this.payments.onVip = on => {
        if (!setVip(this.save, on)) { this.persist(); return; }
        this.persist();
        if (on) { track("purchase_done", { pack: "vip", test }, false); this.sound.purchase(); toast(HAS_CITY ? t("👑 VIP is on! Collect your daily gift in the Shop.") : t("👑 {game} VIP is on! Collect your daily gift in the Shop.")); }
        this.refresh();
        this.sheets?.refreshShop();
      };
    }
    void this.syncPurchases(purchaseReturn());
    // Back on the page (from the payment tab, or after a while away): pick up anything new.
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void this.syncPurchases(null); });
    // Leaderboards light up only where shared storage is available (the claude.ai page).
    this.online.blocked = new Set(this.save.blocked);
    void this.online.init(this.save.playerId).then(() => {
      this.refresh();
      // Towers built offline last time, and a first backup.
      void this.online.flush(this.save, () => this.persist());
      this.scheduleBackup(3000);
      if (!HAS_CITY) void this.checkTournament();
    });

    preloadLogo(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg)}`);
    try { this.friendScore = clamp(parseInt(new URLSearchParams(location.search).get("beat") ?? "", 10) || 0, 0, 999999); } catch { /* no query */ }

    this.wire();
    applyA11y(this.save.settings);
    this.resize();
    this.reset();
    this.renderMenu();
    // Keep rent, countdowns and the day rollover fresh while the menu is open.
    setInterval(() => this.tickMenu(), 20000);
    if (HAS_CITY) startPlayClock(() => this.save);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.tickMenu(); });
    requestAnimationFrame(t => this.frame(t));
    requestAnimationFrame(() => requestAnimationFrame(() => nativeReady()));
    this.backupChecked = this.restoreBackup();
    onBackButton(() => this.back());
    // Challenge links: skyrise://c/ID in the app, ?vs=ID on the website.
    // Buildaroo invite links: skyrise://v/CODE in the app, ?visit=CODE on the website.
    if (HAS_CITY) {
      onOpenUrl(u => this.openInvite(u));
      if (inviteCodeFrom(location.search)) this.openInvite(location.search);
    }
    // (Tower challenges belong to the tower game.)
    if (!HAS_CITY) {
      onOpenUrl(u => this.openChallengeLink(u));
      if (challengeIdFrom(location.search)) this.openChallengeLink(location.search);
      setTimeout(() => void this.checkTries(), 6000);
    }
    // (Buildaroo plans its own reminders: ui/reminders.ts.)
    if (HAS_CITY) startReminders(() => this.save);
    onAppHidden(() => {
      if (!HAS_CITY) void scheduleReminders(this.reminderInfo());
      this.scheduleBackup(0);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.scheduleBackup(0);
      else void this.online.flush(this.save, () => this.persist());
    });

    // Offline support on the website. Embedded copies and file:// skip it.
    if ("serviceWorker" in navigator && this.site && !isNative() && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  // ---------- Host (used by the sheets) ----------

  persist(): void {
    if (this.reloading) return; // a restored backup is loading: don't write over it
    this.cityView = null; // the city may have changed
    writeSave(this.storage, this.save);
    this.scheduleBackup();
    // The phone apps keep a second copy in native storage (a moment later, so a burst of
    // saves only writes once).
    // (Not before the backup has been read at launch: a phone that lost the web copy would
    // otherwise write its fresh start over the backup that could bring the progress back.)
    if (isNative() && this.backupRead) {
      clearTimeout(this.backupTimer);
      this.backupTimer = window.setTimeout(() => backupSave(JSON.stringify(this.save)), 800);
    }
  }

  private backupTimer = 0;
  /** Set while the page reloads into a restored backup. */
  private reloading = false;
  /** The native backup has been checked at launch (until then it isn't written). */
  private backupRead = false;
  private backupChecked: Promise<void> = Promise.resolve();

  /** If the phone cleared the web copy of the save, bring back the native backup. */
  private async restoreBackup(): Promise<void> {
    const json = await readBackup();
    this.backupRead = true;
    if (!json) { if (isNative()) this.persist(); return; }
    try {
      // (Not by towers alone: Buildaroo players build none, so a cleared web copy never came
      // back from the backup and the city started over.)
      if (backupIsAhead(JSON.parse(json), this.save)) {
        this.reloading = true;
        clearTimeout(this.backupTimer);
        clearTimeout(this.cloudTimer);
        this.storage?.setItem(SAVE_KEY, json);
        location.reload();
      }
    } catch { /* a broken backup is ignored */ }
  }

  reminderInfo(): ReminderInfo {
    const v = streakView(this.save);
    const city = !HAS_CITY && isOpen(this.save, "city"), left = rentFullIn(this.save), hp = holidayProgress(this.save);
    return {
      doneToday: v.doneToday, streak: v.count, rentFull: city && left <= 0,
      rentFullAt: city && left > 0 && this.save.rent.last ? Date.now() + left * 36e5 : undefined,
      // The managers' vault fills up after the offline limit.
      vaultFullAt: HAS_CITY && this.save.tycoon.managers.length ? Date.now() + offlineHours(this.save) * 36e5 : undefined,
      holidayEnds: !HAS_CITY && hp && !hp.done ? { at: Date.now() + holidayDaysLeft(hp.h) * 864e5, name: t(hp.h.name), skin: t(skinById(hp.h.skin).name) } : undefined,
      buildDoneAt: HAS_CITY ? (this.save.tycoon.builds ?? []).map(b => b.end).filter(e => e > Date.now()).sort((a, b) => a - b)[0] : undefined,
      eventEndsAt: HAS_CITY && gateOpen(this.save, "event") ? cityEventEndsAt(this.save) : undefined,
      city: HAS_CITY,
      fireworks: HAS_CITY && playerStarted(this.save),
      seasonEnds: (() => { const se = seasonInfo(citySeason()), p = seasonPass(this.save); return HAS_CITY && gateOpen(this.save, "season") && se && p && p.free.length < SP_TIERS.length ? { at: Date.now() + seasonDaysLeft() * 864e5, name: t(se.name) } : undefined; })(),
      spin: spinOpen(this.save, HAS_CITY),
      milestone: (() => { const m = HAS_CITY ? nextMilestone(this.save) : undefined, left = m ? m.at - townPeople(this.save) : 0; return m && left > 0 && left <= m.at * 0.15 ? { left, at: m.at } : undefined; })(),
    };
  }

  /** Plans the reminders again (a build started or finished). */
  reschedule(): void { if (HAS_CITY) rescheduleReminders(this.save, true); else void scheduleReminders(this.reminderInfo()); }
  /** (Testing, ?debug: Buildaroo's reminders as they'd be planned on going to the background.) */
  reminders(now = Date.now()): ReturnType<typeof reminderList> { return reminderList(this.save, now); }
  openShop(tab: "town" | "towers" | "crystals" | "boosts"): void {
    // (Short of crystals while packs aren't sold yet: the toast says so, and the player stays
    // where they were instead of landing on a shelf of "coming soon". The city game's Crystals
    // page says how to earn them instead, so it opens.)
    if (tab === "crystals" && !this.payments && !HAS_CITY) return;
    this.sheets.openShop(tab);
  }

  /** The Android back button: closes what's open, pauses, or steps back to the menu.
   *  Returns false on the main menu, where the app goes to the background. */
  /** Nothing else is up: no splash, sheet, Pip, welcome-back card, celebration, level-up or building card. */
  private calm(): boolean {
    return this.state === "menu" && this.startupShown && !document.getElementById("splash") && !openModalEl() && !this.moving && !this.visiting && !this.hallBusy()
      && !document.querySelector(".modal:not([hidden]), .overlay:not([hidden]), #evolve:not([hidden])")
      && $("mayor").hidden && $("welcome").hidden && $("levelup").hidden && $("starter").hidden && $("rewards").hidden && !popupOnScreen()
      // (Nor a building's card: hiring the first manager used to bring the daily calendar up
      // over the card, hiding the moment the manager starts selling.)
      && (!this.tycoon.inCity || $("tcy-card").hidden) && !this.tycoon.placingNow();
  }
  private popups: { key: string; run: () => void; ready?: () => boolean }[] = [];
  private popTimer = 0;
  /** Shows a pop-up once the screen is calm, after the ones queued before it. A pop-up with
   *  its own `ready` also waits for that (the ones behind it don't wait for it). */
  private queuePopup(key: string, run: () => void, ready?: () => boolean): void {
    if (!this.popups.some(x => x.key === key)) this.popups.push({ key, run, ready });
    this.pumpPopups();
  }
  private pumpPopups(): void {
    if (this.popTimer || !this.popups.length) return;
    this.popTimer = window.setTimeout(() => {
      this.popTimer = 0;
      // A beat of calm between two pop-ups, so they never arrive back to back.
      const i = this.popups.findIndex(x => !x.ready || x.ready());
      if (i >= 0 && this.calm()) { if (this.calmSince && Date.now() - this.calmSince > 700) { this.calmSince = 0; this.popups.splice(i, 1)[0].run(); } else if (!this.calmSince) this.calmSince = Date.now(); }
      else this.calmSince = 0;
      this.pumpPopups();
    }, 400);
  }
  /** A pop-up, a card or a sheet is on screen (a toast that would sit on one waits). */
  popupBusy(): boolean { return !this.calm() || this.tycoon.anyCardOpen() || document.body.classList.contains("tabs-open"); }
  /** When this session began a brand-new game (0: the game was already going). */
  private freshSince = 0;
  private calmSince = 0;
  private startupShown = false;

  private back(): boolean {
    if (this.video) return true; // recording the clip: it ends by itself in a few seconds
    if (document.body.classList.contains("photo-mode")) { $("photo-x").click(); return true; }
    if (!$("levelup").hidden) { $("levelup").hidden = true; return true; }
    // (Back on one of Pip's offers means "No thanks", never the offer itself: a time warp for
    // crystals, or a trip to the shop.)
    if (!$("mayor").hidden) { ($("mayor-no").hidden ? $("mayor-ok") : $("mayor-no")).click(); return true; }
    if (!$("welcome").hidden) { $("welcome-ok").click(); return true; }
    // (A postcard for the album: Back puts it away, as its Lovely! button does.)
    const card = document.getElementById("cpc-pop");
    if (card && !card.hidden) { card.hidden = true; return true; }
    const evo = document.getElementById("evolve");
    if (evo && !evo.hidden) { evo.hidden = true; return true; }
    if (this.moving) { this.endMove(); return true; }
    if (this.visiting) { this.endVisit(); return true; }
    const modal = openModalEl();
    if (!modal && this.tycoon.closeCard()) return true;
    if (modal) { if (modal.id === "settings") $("settings").querySelector<HTMLElement>(".close-btn")!.click(); else closeModal(modal); return true; }
    if (!$("rewards").hidden) { $("rewards").hidden = true; this.renderMenu(); return true; }
    if (this.peek) { this.setPeek(false); return true; }
    switch (this.state) {
      case "rescue": this.endFromRescue(); return true;
      case "paused": this.resume(); return true;
      case "playing": this.pause(); return true;
      case "over": if (this.overReady) this.goToMenu(); return true;
      default: return false;
    }
  }

  refresh(): void {
    if (this.state === "menu") this.renderMenu();
    else if (this.state === "over") this.renderCorners();
  }

  /** The city game is Buildaroo: the page's own words that name the tower game say so. */
  private brandDom(): void {
    if (!HAS_CITY) return;
    $("game").setAttribute("aria-label", t("Buildaroo: your town in the sky. Tap a building to open it, drag to look around."));
    document.querySelector(".logo")?.setAttribute("aria-label", "Buildaroo");
    $("install-chip").textContent = t("Install Buildaroo as an app");
  }

  /** The language setting changed: redraws the page's text in the new language. */
  applyLang(): void {
    if (!setLang(resolveLang(this.save.settings.lang))) return;
    translateDom(); this.brandDom();
    this.sheets.rerenderOpen();
    this.daily.rerenderOpen();
    this.tag = "";
    this.hint = "";
    if (this.state === "playing" || this.state === "paused" || this.state === "rescue") { this.updateHud(false); this.updateHint(); }
    if (this.state === "paused") this.pauseText();
    if (this.state === "over" && this.overReady && !this.peek) this.showOver();
    this.refresh();
  }

  /** Buys a crystal pack with real money. */
  async buyPack(pack: CrystalPack): Promise<void> {
    const pay = this.payments;
    if (!pay) return;
    this.sound.ensure();
    track("purchase_started", { pack: pack.id }, false);
    const r = await pay.buy(pack, this.save.playerId);
    if (r === "error") track("purchase_failed", { pack: pack.id }, false);
    if (r === "error") toast(t("Couldn't open the checkout. Check your connection and try again."));
  }

  async buyVip(): Promise<void> {
    const pay = this.payments;
    if (!pay?.buyVip) return;
    this.sound.ensure();
    track("purchase_started", { pack: "vip" }, false);
    const r = await pay.buyVip();
    if (r === "error") track("purchase_failed", { pack: "vip" }, false);
    if (r === "error") toast(t("Couldn't open the checkout. Check your connection and try again."));
  }

  /** Settings → Restore purchases: asks the store for this player's purchases again. */
  async restorePurchases(): Promise<void> {
    const pay = this.payments;
    if (!pay?.restore) return;
    this.sound.ensure();
    toast(t("Checking your purchases…"));
    const r = await pay.restore();
    track("purchase_restore", { result: r }, false);
    if (r === "error") toast(t("Couldn't reach the store. Check your connection and try again."));
    else if (r === "ok") toast(vipActive(this.save) ? t("Purchases restored. VIP is on!") : t("Purchases checked. Crystal packs are added when you buy them, so there was nothing else to restore."));
  }

  /** A pack purchase finished: add its crystals (once per transaction). */
  /** A crystal pack was paid for. Resolves true once the crystals and the purchase's
   *  transaction id are durably saved (only then may the store be told it's done). */
  private async packBought(p: PackPurchase, test: boolean): Promise<boolean> {
    const { added, durable } = await creditDurably(this.save, p.pack, p.tx, () => this.saveDurably());
    if (added) {
      track("purchase_done", { pack: p.pack, test }, false);
      if (!test) track("first_purchase", { pack: p.pack, towers: this.save.profile.towers });
      if (p.pack === STARTER_PACK.id) {
        closeModal($("starter"));
        this.save.skin = STARTER_SKIN;
        void this.saveDurably();
      }
      this.sound.purchase();
      const extra = packById(p.pack)?.extras;
      toast((test ? t("Test purchase: +{n} 💎 Sky Crystals. Nothing was charged.", { n: fmt(added) }) : t("+{n} 💎 Sky Crystals. Thanks for supporting {game}!", { n: fmt(added) }))
        + (extra?.vipDays ? " " + t("Plus {n} days of VIP!", { n: extra.vipDays }) : ""));
      if (extra && !this.calmMotion) fireworks(4, () => this.sound.firework());
      this.refresh();
      this.sheets?.refreshShop();
      this.daily?.refreshPass();
    }
    return durable;
  }

  /** Saves now and checks it worked: the save on this device, and on the phones the native
   *  backup copy too. Used before confirming purchases to the store. */
  private async saveDurably(): Promise<boolean> {
    // (A purchase finishing at launch waits for the backup check, so it can't overwrite it.)
    await this.backupChecked;
    if (this.reloading) return false; // a restored backup is loading: confirm it next launch
    this.cityView = null;
    const local = writeSaveChecked(this.storage, this.save);
    const native = await backupSaveNow(JSON.stringify(this.save));
    this.scheduleBackup();
    return local && native;
  }

  /** The one-time Starter Pack offer. */
  openStarter(): void {
    const left = starterLeft(this.save), pay = this.payments;
    if (!left || !pay) return;
    const price = pay.price?.(STARTER_PACK) ?? formatPrice(STARTER_PACK.cents);
    $("starter-buy").textContent = t("Get it for {price}", { price });
    if (HAS_CITY) {
      // The city game's pack: crystals, the Sunrise paint and a Fountain plaza.
      $("starter-preview").hidden = true;
      $("starter").querySelector(".starter-list")!.innerHTML = `<li><b>300 💎</b> <span>${esc(t("Sky Crystals"))}</span></li>
        <li><b><i class="pick-sw" style="--p1:#ffb36b;--p2:#ff5f8f"></i></b> <span>${esc(t("Sunrise building paint, only in this pack"))}</span></li>
        <li><b>⛲</b> <span>${esc(t("A Fountain plaza for your city (+1.5% earnings)"))}</span></li>`;
    } else drawSkinPreview($<HTMLCanvasElement>("starter-preview"), skinById(STARTER_SKIN));
    const tick = () => {
      const l = starterLeft(this.save);
      $("starter-timer").textContent = l ? t("⏳ Ends in {time}", { time: duration(l) }) : t("This offer has ended");
      if (!l || $("starter").hidden) clearInterval(this.starterTimer);
    };
    clearInterval(this.starterTimer);
    this.starterTimer = window.setInterval(tick, 1000);
    tick();
    track("starter_shown");
    openModal($("starter"));
  }

  openCrystalShop(): void { this.openShop("crystals"); }

  /** Spends crystals on a premium item. */
  buyItem(product: Product): void {
    const r = buyWithCrystals(this.save, product.id);
    if (r === "short") { toast(t("Not enough Sky Crystals")); this.openShop("crystals"); return; }
    if (r !== "ok") return;
    track("crystals_spent", { item: product.id }, false);
    this.persist();
    this.sound.purchase();
    toast(t("Unlocked: {name}", { name: t(product.name) }));
    this.refresh();
  }

  /** Website purchases: asks the payment server for packs not yet counted. After a
   *  checkout, Stripe's confirmation can take a few seconds to arrive, so it checks a few times. */
  private async syncPurchases(returned: "success" | "cancelled" | null): Promise<void> {
    if (returned) {
      // Tidy the address so a reload doesn't repeat this.
      const u = new URL(location.href);
      u.searchParams.delete("purchase");
      history.replaceState(null, "", u.toString());
      if (returned === "cancelled") toast(t("Purchase cancelled. You weren't charged."));
      else toast(t("Thanks for supporting {game}! Adding your crystals…"));
    }
    const pay = this.payments;
    if (!pay?.purchases) return;
    // Right after paying: check often at first, then less, for about five minutes (some
    // payments confirm late). Coming back to the page also checks again.
    const waits = returned === "success" ? [0, 3000, 3000, 5000, 10000, 20000, 30000, 60000, 60000, 90000] : [0];
    for (const [attempt, wait] of waits.entries()) {
      if (attempt) await new Promise(r => setTimeout(r, wait));
      const list = await pay.purchases(this.save.playerId);
      if (!list) continue;
      // Stop checking once something new has been credited.
      const before = this.save.crystalTx.length;
      for (const p of list) await this.packBought(p, false);
      if (this.save.crystalTx.length > before) return;
    }
  }

  postScores(): void {
    this.online.post(this.save, dayNumber(), streakView(this.save).count);
    // Friends see the city as it is after each tower.
    if (this.save.profile.towers >= 1) void this.shareCity();
  }

  /** Sends the finished tower to the worldwide rankings and shows where it placed. */
  private async submitRun(): Promise<void> {
    const rec = this.recorder?.rec;
    if (!rec || this.online.kind !== "global") return;
    await this.online.submit(this.save, rec, () => this.persist());
    const r = this.online.lastRanks;
    if (!r || this.state !== "over" || this.recorder?.rec !== rec) return;
    const line = rec.mode === "daily" && r.daily ? t("🌍 #{n} worldwide on today's Daily", { n: fmt(r.daily) })
      : r.week ? t("🏆 Tournament: #{n} this week", { n: fmt(r.week) }) : "";
    if (line) $("over-world").textContent = line;
    $("over-world").dataset.ok = line ? "1" : "";
    this.pickHighlight();
  }

  /** The first time the game opens in a new week: last week's tournament result and prize. */
  private async checkTournament(): Promise<void> {
    const last = weekIndex() - 1;
    if (this.save.tourney >= last) return;
    const r = await this.online.weekResult(last);
    if (r === undefined) return; // offline: try next time
    if (r === null) { this.save.tourney = last; this.persist(); return; }
    const prize = claimTournament(this.save, last, r.rank, r.total);
    if (!prize) return;
    this.persist();
    this.refresh();
    this.sound.unlock();
    toast(t("🏆 Last week's tournament: #{rank} of {total}. Your prize: {prize}", { rank: fmt(r.rank), total: fmt(r.total), prize: prizeText(prize) }));
  }

  /** A new day brings new missions; the menu's numbers move with the clock. */
  private tickMenu(): void {
    if (refreshMissions(this.save)) this.persist();
    this.shareTownSoon();
    this.townWeather();
    if (this.state === "menu") this.renderMenu();
  }

  /** The city's weather (data/season.ts): it changes every couple of hours, and the battery
   *  saver keeps the sky clear. */
  townWeather(): void {
    if (!HAS_CITY || this.state !== "menu") return;
    const w = this.save.settings.saver ? "clear" : Date.now() < this.stormUntil ? "rain" : townWeather();
    if (this.renderer.weather.kind !== w) this.renderer.weather.set(w);
    this.renderer.rainbow = !this.save.settings.saver && rainbowNow();
    // Winter Lights: said once a year, when the player is settled in the town.
    const se = seasonInfo(citySeason()), wk = seasonKey();
    // (Not in a brand-new player's first minutes: from City Hall level 2.)
    if (se && playerStarted(this.save) && hallLevel(this.save) >= 2 && !this.save.seenFeatures.includes(wk) && this.tycoon.inCity && !openModalEl()) {
      this.save.seenFeatures.push(wk);
      this.persist();
      toast(t(se.hello, { n: seasonDaysLeft() }));
    }
  }

  startChallenge(id: string): void {
    this.start("challenge", id);
  }

  cloudCode(): string | null {
    return this.online.kind === "global" ? this.save.recoveryCode : null;
  }

  async restoreCloud(code: string): Promise<"ok" | "bad" | "offline" | "empty"> {
    const r = await this.online.restore(code);
    if (typeof r === "string") return r;
    let restored: SaveData = this.save;
    if (r.data) { try { restored = normalize(JSON.parse(r.data)); } catch { /* keep this device's save */ } }
    restored.playerId = r.player;
    restored.onlineToken = r.token;
    restored.recoveryCode = code;
    restored.pendingRuns = [];
    this.online.me = r.player;
    this.replaceSave(restored);
    return r.data ? "ok" : "empty";
  }

  /** Backs the save up to the server a little after it changes. */
  private cloudTimer = 0;
  private cloudAt = 0;
  private scheduleBackup(delay = 20000): void {
    if (this.online.kind !== "global" || this.reloading) return;
    // A backup already waiting isn't pushed back by every save (the town saves every few
    // seconds), only brought forward.
    const at = Date.now() + delay;
    if (this.cloudTimer && this.cloudAt <= at) return;
    clearTimeout(this.cloudTimer);
    this.cloudAt = at;
    this.cloudTimer = window.setTimeout(() => { this.cloudTimer = 0; void this.online.backup(this.save, () => writeSave(this.storage, this.save), this.save.profile.towers > 0 || this.save.crystals > 0 || (HAS_CITY && playerStarted(this.save))); }, delay);
  }

  replaceSave(save: SaveData): void {
    this.save = save;
    migrateChapters(this.save);
    this.online.adopt(save.playerId, save.blocked);
    refreshMissions(this.save);
    if (!isSkinUnlocked(this.save, skinById(this.save.skin))) this.save.skin = "glass";
    this.tutorial = !this.save.tutorialDone;
    this.persist();
    this.sound.applySettings();
    applyAccess(this.save.settings);
    applyA11y(this.save.settings);
    this.applyQuality();
    this.applyLang();
    this.refresh();
  }

  applyQuality(): void {
    this.resize();
    this.townWeather();
  }

  replayTips(): void {
    this.tutorial = true;
    this.save.tutorialDone = false;
    this.persist();
  }

  // ---------- Setup ----------

  private get low(): boolean {
    const q = this.save.settings;
    return q.saver || q.quality === "low" || (q.quality === "auto" && q.autoLow);
  }

  /** Phones (and the phone apps) skip the shader pass in Auto: copying every frame into
   *  WebGL costs more there than it adds, and the screen looks sharper without it. */
  private readonly phone = isNative() || (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
  /** Shaders turned off this session because the device couldn't keep up. */
  private autoNoShaders = false;

  private get shaders(): boolean {
    const q = this.save.settings;
    if (q.saver) return false;
    if (q.quality === "high") return true;
    if (q.quality === "low") return false;
    return !this.phone && !q.autoLow && !this.autoNoShaders;
  }

  private resize(): void {
    this.renderer.resize(this.low, this.renderScale);
    this.measureHud();
  }

  /** Where the score display ends, so popups stay below it. Read only when it changes. */
  private measureHud(): void {
    this.hudBottom = $("hud").hidden ? 0 : $("hud").getBoundingClientRect().bottom;
  }

  /** A fresh island with just the lobby, for the title screen. */
  private reset(): void {
    this.sim = new TowerSim({ mode: "classic", rng: Math.random, rewinds: 1 });
    this.sim.mover = null;
    this.renderer.fx.clear();
  }

  private wire(): void {
    // Phones (iPhones especially) report a new size a moment after rotating, so the
    // canvas is measured whenever it actually changes size, and again a little later.
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => { this.resize(); setTimeout(() => this.resize(), 300); });
    window.visualViewport?.addEventListener("resize", () => this.resize());
    if (typeof ResizeObserver === "function") new ResizeObserver(() => this.resize()).observe(this.canvas);
    this.canvas.addEventListener("pointerdown", e => {
      e.preventDefault();
      if (!e.isPrimary) return; // a second finger on the screen isn't a new tap
      if (this.state === "playing" && this.countIn <= 0) this.drop();
      else if (this.peek) this.setPeek(false);
      // Impatient? A tap brings the results card (and its Build again button) right away.
      else if (this.state === "over" && !this.overReady) { this.fallCam = 0; this.overTimer = Math.min(this.overTimer, 0.12); }
    });
    // The home screen has no big button: pick a mode with the chips, then tap anywhere.
    $("play").addEventListener("click", () => this.start(this.homeMode));
    for (const [id, mode] of [["classic-btn", "classic"], ["daily-btn", "daily"], ["zen-btn", "zen"]] as const) {
      $(id).addEventListener("click", e => { e.stopPropagation(); this.sound.ensure(); this.sound.click(); this.setHomeMode(mode); });
    }
    // Taps on the empty parts of the home screen (the sky, the island, the logo) start too.
    $("menu").addEventListener("click", e => {
      if (this.state !== "menu" || this.moving || this.visiting || !$("mayor").hidden || !$("welcome").hidden || (e.target as Element).closest("button, a, input, select, label, .tiles, .mode-row")) return;
      this.start(this.homeMode);
    });
    this.canvas.addEventListener("click", () => { if (this.state === "menu" && !this.tycoon.inCity && !openModalEl() && !this.moving && !this.visiting && $("mayor").hidden && $("welcome").hidden) this.start(this.homeMode); });
    $("challenges-btn").addEventListener("click", () => this.sheets.openChallenges());
    $("missions-btn").addEventListener("click", () => this.daily.openMissions());
    $("city-btn").addEventListener("click", () => this.daily.openCity());
    $("ranks-btn").addEventListener("click", () => this.daily.openRanks());
    wireModal($("starter"));
    $("starter-later").addEventListener("click", () => closeModal($("starter")));
    $("starter-buy").addEventListener("click", () => void this.buyPack(STARTER_PACK));
    $("lu-ok").addEventListener("click", () => { $("levelup").hidden = true; this.sound.click(); });
    $("place-cancel").addEventListener("click", () => { this.sound.click(); this.endMove(); });
    $("help-btn").addEventListener("click", () => this.sheets.openHelp());
    $("visit-back").addEventListener("click", () => { this.sound.click(); this.endVisit(); });
    $("visit-gift").addEventListener("click", () => { void this.sendGift(); });
    $("goals-btn").addEventListener("click", () => { this.sound.ensure(); this.sound.click(); openModal($("goals")); });
    wireModal($("goals"));
    wireModal($("daily-rewards"));
    $("modes-btn").addEventListener("click", () => { this.sound.ensure(); this.sound.click(); openModal($("modes")); });
    wireModal($("modes"));
    // Picking a mode closes the list first (its own button then starts it or opens it).
    $("modes").querySelector(".goal-list")!.addEventListener("click", e => { if ((e.target as Element).closest(".goal-row")) closeModal($("modes")); }, true);
    // A goal row closes the Goals sheet first, then its own sheet opens.
    $("goals").querySelector(".goal-list")!.addEventListener("click", e => { if ((e.target as Element).closest(".goal-row")) closeModal($("goals")); }, true);
    $("city-line").addEventListener("click", () => this.daily.openCity());
    $("pass-btn").addEventListener("click", () => this.daily.openPass());
    $("streak-btn").addEventListener("click", () => this.daily.openStreak());
    $("status-line").addEventListener("click", () => this.statusTap());
    $("gc-btn").hidden = !gameCenterAvailable();
    // (The city game opens its own boards: the one for the Leaders tab that's showing.)
    $("gc-btn").addEventListener("click", () => { this.sound.click(); void showGameCenter(HAS_CITY ? GC_CITY_BOARDS[cityGcBoard()] : "").then(ok => { if (!ok) toast(t("Sign in to Game Center in your iPhone's Settings to see it here")); }); });
    $("rank-line").addEventListener("click", () => { this.sound.ensure(); this.daily.openRanks("week"); });
    $("collect-chip").addEventListener("click", () => this.collectAll());
    $("rewards-ok").addEventListener("click", () => { $("rewards").hidden = true; this.renderMenu(); });
    $("shop-btn").addEventListener("click", () => this.sheets.openShop());
    $("level-btn").addEventListener("click", () => this.sheets.openProfile());
    $("stars-btn").addEventListener("click", () => {
      if (isOpen(this.save, "shop")) { this.sheets.openShop(); return; }
      this.sound.ensure();
      this.sound.click();
      toast(t("You have {n} ★. The star shop opens at builder level {l}.", { n: this.save.stars, l: FEATURE_LEVEL.shop }));
    });
    $("settings-btn").addEventListener("click", () => this.sheets.openSettings());
    $("restore-link").addEventListener("click", () => {
      this.sheets.openSettings();
      $<HTMLDetailsElement>("cloud").open = true;
      $("restore-box").focus();
    });
    $("again").addEventListener("click", () => {
      if (this.firstPayoff) track("first_results_again", { people: this.cityGain?.people ?? 0 });
      this.start(this.mode, this.challenge?.id);
    });
    $("next-challenge").addEventListener("click", () => {
      const next = nextChallenge(this.save);
      if (next) this.start("challenge", next.id);
    });
    $("to-menu").addEventListener("click", () => this.goToMenu());
    // The results card's main button: off to the town, to the new tower or the café.
    $("go-town").addEventListener("click", () => { this.townDest = this.overDest; this.goToMenu(); });
    $("over-more").addEventListener("click", () => {
      const r = $("over-rewards"), open = !r.classList.contains("open");
      r.classList.toggle("open", open);
      $("over-more").hidden = open;
      $("over-more").setAttribute("aria-expanded", String(open));
      this.sound.click();
    });
    $("peek").addEventListener("click", () => this.setPeek(true));
    $("unpeek").addEventListener("click", () => this.setPeek(false));
    $("share").addEventListener("click", e => {
      const b = e.currentTarget as HTMLButtonElement;
      if (b.dataset.busy) return;
      b.dataset.busy = "1";
      void this.share().finally(() => { delete b.dataset.busy; });
    });
    $("share-video").addEventListener("click", () => void this.shareVideo());
    $("ad-double").addEventListener("click", () => void this.adDouble());

    $("pause").addEventListener("click", () => { this.sound.ensure(); this.sound.click(); this.pause(); });
    $("resume").addEventListener("click", () => this.resume());
    $("finish-zen").addEventListener("click", () => { $("pause-menu").hidden = true; this.sound.duck(false); this.gameOver(true); });
    $("pause-menu-btn").addEventListener("click", () => this.goToMenu());
    $("pause-settings").addEventListener("click", () => this.sheets.openSettings());
    $("rewind").addEventListener("click", () => this.rewind());
    $("give-up").addEventListener("click", () => this.endFromRescue());

    // Leaving the app mid-tower pauses it.
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.pause(); });
    window.addEventListener("blur", () => { this.away = true; this.pause(); });
    window.addEventListener("focus", () => { this.away = false; });
    document.addEventListener("pointerdown", () => { this.away = false; }, true);
    for (const ev of ["pointerdown", "pointermove", "pointerup", "wheel"]) document.addEventListener(ev, () => { this.touchedAt = performance.now(); }, { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.away = true; else if (document.hasFocus()) this.away = false; });
    window.addEventListener("keydown", e => this.key(e));
    window.addEventListener("skyrise:sheet", () => this.sound.whoosh());
    this.renderer.weather.onThunder = () => this.sound.thunder();
    window.addEventListener("skyrise:tab", () => this.sound.click());

    // Offer to install the game as an app (Chrome and Android). The chip appears once the
    // player has built a few towers.
    window.addEventListener("beforeinstallprompt", e => {
      e.preventDefault();
      this.installPrompt = e as Event & { prompt(): Promise<void> };
      this.refresh();
    });
    $("install-chip").addEventListener("click", async () => {
      const ev = this.installPrompt;
      this.installPrompt = null;
      $("install-chip").hidden = true;
      if (ev) await ev.prompt().catch(() => {});
    });
  }

  private setPeek(on: boolean): void {
    if (this.state !== "over" && on) return;
    this.peek = on;
    this.sound.click();
    $("over").hidden = on;
    $("unpeek").hidden = !on;
    for (const id of ["settings-btn", "level-btn", "stars-btn", "streak-btn"]) if (on) $(id).hidden = true;
    if (!on && this.state === "over") { this.renderCorners(); $("over").hidden = false; }
  }

  private key(e: KeyboardEvent): void {
    if (this.video) return; // recording the clip
    if (this.moving) { if (e.code === "Escape") this.endMove(); return; }
    if (this.visiting) { if (e.code === "Escape") this.endVisit(); return; }
    if (!$("mayor").hidden) { if (["Escape", "Enter", "Space"].includes(e.code)) { e.preventDefault(); $("mayor-ok").click(); } return; }
    if (!$("welcome").hidden) { if (["Escape", "Enter", "Space"].includes(e.code)) { e.preventDefault(); $("welcome-ok").click(); } return; }
    const card = document.getElementById("cpc-pop");
    if (card && !card.hidden) { if (["Escape", "Enter", "Space"].includes(e.code)) { e.preventDefault(); card.hidden = true; } return; }
    const evo = document.getElementById("evolve");
    if (evo && !evo.hidden) { if (["Escape", "Enter", "Space"].includes(e.code)) { e.preventDefault(); evo.hidden = true; } return; }
    // The level-up card is up: keys close it rather than starting a tower underneath.
    if (!$("levelup").hidden) { if (["Escape", "Enter", "Space"].includes(e.code)) { e.preventDefault(); $("levelup").hidden = true; } return; }
    const modal = openModalEl();
    if (modal) {
      if (e.code === "Escape") { if (modal.id === "settings") $("settings").querySelector<HTMLElement>(".close-btn")!.click(); else closeModal(modal); }
      return;
    }
    if (!$("rewards").hidden) { if (e.code === "Escape" || e.code === "Enter") { e.preventDefault(); $("rewards").hidden = true; this.renderMenu(); } return; }
    const go = e.code === "Space" || e.code === "Enter";
    // Let focused buttons handle Space and Enter themselves.
    if (go && e.target instanceof HTMLButtonElement) return;
    if (this.peek) { if (go || e.code === "Escape") { e.preventDefault(); this.setPeek(false); } return; }
    if (this.state === "rescue") {
      if (go) { e.preventDefault(); if (!e.repeat) this.rewind(); }
      if (e.code === "Escape") this.endFromRescue();
      return;
    }
    if (this.state === "paused") {
      if (e.code === "Escape" || e.code === "KeyP") this.resume();
      return;
    }
    if (this.state === "playing" && (e.code === "Escape" || e.code === "KeyP")) { this.pause(); return; }
    if (go) {
      e.preventDefault();
      if (e.repeat) return;
      if (this.state === "playing" && this.countIn <= 0) this.drop();
      else if (this.state === "menu") this.start(this.homeMode);
      else if (this.state === "over" && this.overReady) this.start(this.mode, this.challenge?.id);
    }
    if (e.code === "Escape" && this.state === "over" && this.overReady) this.goToMenu();
    if ((this.state === "menu" || this.state === "over") && (e.code === "ArrowLeft" || e.code === "ArrowRight")) {
      this.cycleSkin(e.code === "ArrowLeft" ? -1 : 1);
    }
  }

  private cycleSkin(d: number): void {
    const open = SKINS.filter(s => isSkinUnlocked(this.save, s));
    const at = open.findIndex(s => s.id === this.save.skin);
    this.save.skin = open[(at + d + open.length) % open.length].id;
    this.persist();
    this.sound.ensure();
    this.sound.click();
    toast(t(skinById(this.save.skin).name));
    this.refresh();
  }

  // ---------- Starting and ending towers ----------

  /** Seconds left of the 3-2-1 before a tower starts (the floor waits, taps do nothing). */
  private countIn = 0;
  private countShown = 0;
  private countLast = 0;
  /** Shows one beat of the countdown in the streak words' style. */
  private countBeat(text: string, tone: string, go = false): void {
    const el = $("countin");
    el.hidden = false;
    el.className = `countin tone-${tone}${go ? " go" : ""}`;
    el.innerHTML = `<i class="countin-rays"></i><b data-text="${esc(text)}">${esc(text)}</b>`;
    if (go) { this.sound.unlock(); vibrate(this.save.settings.vibrate, [20, 30, 20]); setTimeout(() => { if (this.countIn <= 0) el.hidden = true; }, 700); }
    else { this.sound.clockTick(0.4 + (3 - Number(text)) * 0.3); vibrate(this.save.settings.vibrate, 12); }
  }

  private start(mode: Mode, challengeId?: string): void {
    this.firstPayoff = false;
    this.tycoon.exitCity();
    clearTimeout(this.evolveTimer);
    const evo = document.getElementById("evolve");
    if (evo) evo.hidden = true;
    this.endMove();
    this.endVisit();
    $("mayor").hidden = true;
    $("welcome").hidden = true;
    $("levelup").hidden = true;
    this.chatIn = 10;
    this.sound.tune = currentTheme(this.save).id;
    this.slowmo = 0;
    this.fallCam = 0;
    this.passed = null;
    this.frameStats = { n: 0, time: 0, slow: 0, worst: 0 };
    this.levelShown = false;
    this.postcardsThisRun = [];
    this.runDay = dayNumber();
    this.sound.ensure();
    const challenge = mode === "challenge" ? challengeById(challengeId ?? "") ?? null : null;
    if (mode === "challenge" && (!challenge || !challengeOpen(this.save, challenge.id))) return;
    // A headquarters tower: chosen in the Tycoon, or tried again right after missing it.
    this.hq = mode !== "classic" ? null : this.hqNext ?? (this.state === "over" ? this.hq : null);
    this.hqNext = null;
    this.mode = mode;
    this.challenge = challenge;
    const event = mode === "classic" || mode === "daily" ? eventFor() : null;
    this.boosts = mode === "classic" ? takeBoosts(this.save) : NO_BOOSTS;
    this.persist();
    // Every tower has a seed and a log of taps, so the rankings server can replay it.
    const day = dayNumber();
    const seed = mode === "daily" ? dailySeed(day) : challenge ? challenge.seed : (Math.random() * 2 ** 31) | 0;
    this.recorder = new RunRecorder({
      mode, seed, day, week: weekIndex(), challenge: challenge?.id,
      boosts: { rewind: this.boosts.rewind, gold: this.boosts.gold },
      // A new player's first five towers are gentler practice towers (not ranked).
      ...((this.tutorial || this.save.profile.towers < EASY_TOWERS) && mode === "classic" ? { easy: true } : {}),
    });
    this.sim = simFor(this.recorder.rec, (this.boosts.xp ? 2 : 1) * (event?.xp ?? 1));
    this.startGhost(mode);
    this.stepTime = 0;
    this.renderer.fx.clear();
    // Weather for this tower: snow on the snowy island, sometimes rain or snow elsewhere.
    const r = Math.random(), snowy = currentTheme(this.save).id === "snow";
    const hol = holidayAt();
    this.renderer.weather.set(snowy || hol?.weather === "snow" ? (r < 0.55 ? "snow" : "clear") : r < 0.16 ? "rain" : r < 0.22 ? "snow" : "clear");
    this.peek = false;
    $("unpeek").hidden = true;
    this.builtSkin = this.save.skin;
    this.builtShape = currentShape(this.save).id;
    this.outcome = null;
    this.shareBlob = null;
    this.state = "playing";
    // A neighborhood project chosen for this tower (previewed on the banner): the flower
    // market counts wide floors, the playground counts floors.
    this.projectRun = mode === "classic" && this.projectNext && projectsOpen(this.save.cafe) && !this.save.cafe.done.includes(this.projectNext) ? this.projectNext : "";
    this.projectNext = "";
    this.wideCount = 0;
    this.drops = [];
    this.orderDone = false;
    { const bi = this.hq ? BUSINESSES.findIndex(b => b.id === this.hq) : -1; this.hqOrder = bi >= 0 ? orderFor(bi, readyStage(this.save, this.hq!)) : null; }
    this.updateContractChip();
    if (this.projectRun) { track("project_started", { project: this.projectRun }); if (!this.save.seenFeatures.includes("try-contract")) this.save.seenFeatures.push("try-contract"); }
    if (this.hq && !this.save.seenFeatures.includes("try-hq")) this.save.seenFeatures.push("try-hq");
    // A new player's first session, step by step (src/stats.ts; the studio report shows
    // where new players stop). Each is sent once per install.
    if (this.save.profile.towers === 0) track("first_tap", { secs: Math.round((Date.now() - APP_START) / 1000), mode });
    if (mode === "classic" && this.save.profile.towers === 1) track("second_tower_started");
    if (mode === "classic" && this.save.profile.towers === 2) track("third_tower_started");
    if (mode === "daily") { track("first_daily"); track("daily_played", {}, false); }
    // 3, 2, 1, BUILD! (not on the very first guided tower).
    this.countIn = this.tutorial ? 0 : 3;
    this.countShown = 0;
    this.countLast = performance.now();
    $("countin").hidden = true;
    for (const id of ["menu", "over", "rewards", "pause-menu", "rescue", "settings-btn", "level-btn", "stars-btn", "streak-btn", "banner"]) $(id).hidden = true;
    $("hud").hidden = false;
    $("pause").hidden = false;
    this.sound.duck(false);
    this.updateHud(false);
    this.updateHint();
    const used = BOOSTS.filter(b => this.boosts[b.id]).map(b => t(b.name));
    if (challenge) this.banner(stageName(challenge.id), stageGoal(challenge));
    else if (used.length) this.banner(t("Boosts on"), used.join(" · "));
    else if (mode === "daily") this.banner(t("Daily tower #{n}", { n: dayNumber() }), t("Same tower for everyone"));
    if (this.projectRun === "flowers") this.banner(t("🌷 Flower market · a wide floor keeps {pct}% of the first floor's width", { pct: Math.round(WIDE_SHARE * 100) }), t("Land {n} wide floors", { n: FLOWER_WIDE }));
    if (this.projectRun === "play") this.banner(t("🛝 Playground · one tower, as tall as you can"), t("Build {n} floors", { n: PLAY_FLOORS }));
    if (this.hq) {
      const b = BUSINESSES.find(x => x.id === this.hq)!, next = readyStage(this.save, b.id);
      this.banner(t("{name} HQ · order: {order}", { name: t(STAGE_NAMES[b.id][next]), order: this.hqOrder ? orderText(this.hqOrder) : "" }), t("Build {n} floors to open it!", { n: hqFloors(next) }));
    }
  }

  /** Classic and Daily towers race a ghost: the player just above you on this week's (or
   *  today's) rankings when online, otherwise your own best Classic tower. */
  private startGhost(mode: Mode): void {
    this.pace = [];
    this.ghostBeaten = false;
    this.ghostAhead = false;
    this.ghost = mode === "classic" && this.save.ghost.length >= 5 && !this.tutorial
      ? { name: t("Your best tower"), pace: this.save.ghost, self: true } : null;
    // A friend's challenge: race their tower instead of anyone else.
    if (mode === "classic" && this.vs && this.vs.pace.length >= 3) {
      this.ghost = { name: this.vs.name || t("Your friend"), pace: this.vs.pace, self: false };
      return;
    }
    if (mode !== "classic" && mode !== "daily") return;
    const sim = this.sim;
    void this.online.ghost(mode === "daily" ? "daily" : "week", mode === "daily" ? this.runDay : weekIndex()).then(g => {
      // Only if this tower is still going and hasn't passed the start yet.
      if (!g || this.sim !== sim || this.state !== "playing" || sim.level > 3) return;
      this.ghost = { name: g.name, pace: g.pace, self: false };
      this.banner(t("👻 Race {name}", { name: g.name }), t("Their tower: {n} floors. Build past their ghost!", { n: g.pace.length }));
    });
  }

  /** After each landing: keep this tower's pace, and cheer passing or beating the ghost. */
  private updateGhost(): void {
    const sim = this.sim, g = this.ghost, fx = this.renderer.fx;
    while (this.pace.length < sim.level) this.pace.push(sim.ticks);
    if (!g || this.ghostBeaten) return;
    const theirs = ghostFloors(g.pace, sim.ticks);
    if (sim.level > g.pace.length) {
      this.ghostBeaten = true;
      fx.popup(g.self ? t("BEAT YOUR BEST!") : t("BEAT {name}!", { name: g.name.toUpperCase() }), t("Taller than their whole tower"), sim.level + 2.4, "#c7b8ff", 1.6, true);
      this.sound.streak();
      return;
    }
    const ahead = sim.level > theirs;
    if (ahead && !this.ghostAhead && sim.level >= 4) fx.popup(t("👻 Passed {name}", { name: g.name }), "", sim.level + 2.2, "#c7b8ff", 1.1);
    this.ghostAhead = ahead;
  }

  private goToMenu(): void {
    // Quitting a tower mid-way earns nothing, so the boosts it took go back.
    if (this.state === "playing" || this.state === "paused" || this.state === "rescue") {
      // A project's goal was reached (the chip said so): it counts even when quitting.
      const c = this.save.cafe, pr = this.projectRun;
      if (pr && !c.done.includes(pr) && projectProgress(pr, { wide: this.wideCount, floors: this.sim.level }) >= projectGoal(pr)) {
        c.done.push(pr);
        if (pr === "flowers") c.wideBest = Math.max(c.wideBest, this.wideCount); else c.playBest = Math.max(c.playBest, this.sim.level);
        track("project_done", { project: pr });
        toast(pr === "flowers" ? t("🌷 The flower market opens in your block!") : t("🛝 The playground opens in your block!"));
        this.townDest = "project";
        this.persist();
      }
      this.projectRun = "";
      const b = this.save.boosts, B = this.boosts, cap = (n: number) => Math.min(n, MAX_BOOSTS);
      if (B.xp) b.xp = cap(b.xp + 1);
      if (B.gold) b.gold = cap(b.gold + 1);
      if (B.rewind && this.sim.rewindsUsed < 2) b.rewind = cap(b.rewind + 1);
      this.boosts = NO_BOOSTS;
      this.persist();
    }
    this.sound.ensure();
    this.sound.click();
    this.sound.duck(false);
    for (const id of ["over", "hud", "pause", "pause-menu", "rescue", "unpeek", "powers", "banner", "levelup"]) $(id).hidden = true;
    this.renderer.weather.set("clear");
    this.townWeather();
    this.peek = false;
    this.mode = "classic";
    this.challenge = null;
    this.reset();
    this.state = "menu";
    this.renderMenu();
    $("menu").hidden = false;
  }

  private pause(): void {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.sound.duck(true);
    $("finish-zen").hidden = this.mode !== "zen";
    this.pauseText();
    $("pause-menu").hidden = false;
    $("resume").focus();
  }

  private pauseText(): void {
    $("pause-sub").textContent = this.mode === "zen" ? t("Take your time.") : t("{people} people · {m} m so far", { people: fmt(this.sim.score), m: this.sim.meters });
  }

  private resume(): void {
    if (this.state !== "paused") return;
    $("pause-menu").hidden = true;
    this.sound.duck(false);
    this.state = "playing";
  }

  private offerRescue(): void {
    this.state = "rescue";
    if (this.save.profile.towers === 0) track("first_rescue_offered", { floor: this.sim.level });
    this.rescueLeft = RESCUE_TIME;
    this.sound.fail();
    vibrate(this.save.settings.vibrate, [40, 40, 90]);
    this.renderer.fx.shake = 0.4;
    $("pause").hidden = true;
    const left = this.sim.rewindsLeft;
    $("rescue-sub").textContent = left > 1 ? t("You have {n} rewinds left in this tower.", { n: left }) : t("You have one rewind left in this tower.");
    $("rescue").hidden = false;
    $("rewind").focus();
  }

  private rewind(): void {
    if (this.state !== "rescue" || !this.sim.canRewind()) return;
    this.sim.rewind();
    this.recorder?.rewind();
    this.renderer.fx.debris = [];
    $("rescue").hidden = true;
    $("pause").hidden = false;
    this.state = "playing";
    this.sound.rewind();
    this.renderer.fx.popup(t("REWIND"), t("Try that floor again"), this.sim.stack.length + 1, "#8ce99a", 1.2);
    this.updateHud(false);
  }

  private endFromRescue(): void {
    if (this.state !== "rescue") return;
    $("rescue").hidden = true;
    this.gameOver(true);
  }

  private gameOver(silent: boolean): void {
    // Each tower is finished (and paid into the city) exactly once.
    if (this.state === "over" || this.state === "menu") return;
    this.state = "over";
    this.overDay = dayKey(0);
    this.overTimer = 0.55;
    this.overReady = false;
    this.sim.combo = 0;
    this.sim.mover = null;
    this.renderer.fx.shake = Math.max(this.renderer.fx.shake, 0.6);
    this.renderer.fx.bubbles = [];
    this.renderer.fx.combo = 0;
    this.renderer.fx.fever = false;
    // Losing on a miss: watch the floor tumble away in slow motion before the camera
    // pulls back to show the whole tower.
    if (!silent && !this.calmMotion && this.renderer.fx.debris.length) {
      this.fallCam = FALL_CAM;
      this.overTimer += FALL_CAM;
      this.sound.whoosh();
    }
    for (const id of ["hud", "pause", "banner", "powers"]) $(id).hidden = true;
    this.sound.intensity = 0;
    const run = this.sim.summary();
    if (this.mode === "daily") run.day = this.runDay;
    const starsBefore = this.save.stars, levelBefore = this.save.profile.level, metersBefore = this.save.bestMeters;
    this.outcome = recordRun(this.save, run);
    // Skyrise: a tower reaching a sky layer none of yours had reached says so on the card.
    if (!HAS_CITY && this.mode !== "zen" && layerForMeters(run.meters) > layerForMeters(metersBefore)) {
      const L = SKY_LAYERS[layerForMeters(run.meters)];
      this.outcome.rewards.unshift({ kind: "pass", text: t("{icon} New sky layer reached: {name}!", { icon: L.icon, name: t(L.name) }) });
    }
    // ...and a tower that got close to the next layer still to reach says how close, and that
    // a new tower waits there: the reason to try once more.
    const nextLayer = HAS_CITY || this.mode === "zen" ? undefined : SKY_LAYERS[layerForMeters(this.save.bestMeters) + 1];
    if (nextLayer && run.floors >= nextLayer.at * 0.6 && run.floors < nextLayer.at) {
      this.outcome.rewards.push({ kind: "pass", text: t("{icon} Only {n} floors short of the {name}. A new tower waits there!", { icon: nextLayer.icon, n: nextLayer.at - run.floors, name: t(nextLayer.name) }) });
    }
    this.towerStars = Math.max(0, this.save.stars - starsBefore);
    statsTower(run, this.save.profile.towers, this.save.profile.level);
    if (this.vs && this.mode === "classic") void postTry(this.vs.id, this.save.nickname, run.score);
    if (this.mode !== "zen" && run.floors >= 3) {
      const won = holidayTower(this.save);
      const hp = holidayProgress(this.save);
      if (won) this.outcome.rewards.push({ kind: "skin", text: t("{emoji} Holiday skin unlocked: {name}!", { emoji: won.emoji, name: t(skinById(won.skin).name) }) });
      else if (hp && !hp.done) this.outcome.rewards.push({ kind: "star", text: t("{emoji} {name}: {n} of {total} towers", { emoji: hp.h.emoji, name: t(hp.h.name), n: hp.towers, total: hp.h.towers }) });
    }
    for (const c of this.postcardsThisRun) {
      this.outcome.rewards.push({ kind: "star", text: c.album ? t("Postcard album complete! +{n} 💎", { n: ALBUM_CRYSTALS })
        : c.set ? t("Postcard set complete! +{n} ★", { n: SET_STARS + POSTCARD_STARS }) : t("New postcard (+{n} ★)", { n: POSTCARD_STARS }) });
    }
    this.postcardsThisRun = [];
    // The tower's people move into the sky city for good, which can open new districts.
    const district = currentTheme(this.save), people = peopleFrom(run.score, this.mode === "zen");
    this.cityGain = { before: this.save.population, people, district: district.name };
    this.save.lastTower = { f: run.floors, m: run.meters, p: people, d: district.id };
    // A new player's first tower: its card says what it changed in Cloudreach, once per save.
    this.firstPayoff = firstPayoffDue(this.save, this.mode, !!this.challenge, HAS_CITY);
    if (this.firstPayoff) this.save.firstPayoff = true;
    if (people > 0) {
      const opened = addPopulation(this.save, people);
      // (The card's '+N residents' line shows the move into the city.)
      for (const d of opened) this.outcome.rewards.unshift({ kind: "island", text: t("🎉 New district open: {name}! Build there from your City", { name: t(d.name) }) });
    }
    // The tower's workers report to the businesses: a coin bonus for Skyhaven Inc.
    if (HAS_CITY && this.save.profile.towers >= 1 && this.mode !== "zen") {
      tickTycoon(this.save);
      const bonus = towerBonus(this.save, run.floors);
      if (bonus > 0) this.outcome.rewards.push({ kind: "star", text: t("+{n} for Skyhaven Inc.", { n: tycoonCoins(bonus) }) });
      if (run.floors > 0) this.outcome.rewards.unshift({ kind: "pass", text: t("+{n} office floors for Skyhaven Inc.: open more business levels!", { n: run.floors * 2 }) });
      // A long perfect streak starts a construction boom.
      if (this.sim.bestStreak >= BOOM_STREAK) {
        startBoom(this.save);
        this.outcome.rewards.unshift({ kind: "star", text: t("🏗️ Construction boom! Skyhaven Inc. earns ×2 for {n} minutes", { n: BOOM_MINUTES }) });
      }
      // A headquarters tower: tall enough, and the business grows a stage.
      if (this.hq) {
        const id = this.hq, from = stageNow(this.save, id), need = hqFloors(readyStage(this.save, id)), to = evolveBiz(this.save, id, run.floors);
        if (to) {
          this.hq = null;
          // The tower just built stands as the HQ, and the order's bonus if it was filled.
          if (this.hqOrder) {
            const filled = recordHq(this.save.orders, id, this.hqOrder, { ...this.orderRun(), floors: run.floors, stack: this.sim.stack, skin: this.builtSkin || this.save.skin, shape: this.builtShape || "square" });
            this.outcome.rewards.unshift(filled
              ? { kind: "star", text: t("📋 Order filled! {name} earns ×{n} for good", { name: t(STAGE_NAMES[id][to]), n: ORDER_MULT }) }
              : { kind: "pass", text: t("📋 Order missed ({have} of {n}): try it on the next HQ", { have: orderProgress(this.hqOrder, this.orderRun()), n: this.hqOrder.n }) });
            track(filled ? "order_filled" : "order_missed", { biz: id, stage: to }, false);
          }
          this.outcome.rewards.unshift({ kind: "island", text: t("🏢 The {name} HQ is open! Your tower stands in Skyhaven now", { name: t(STAGE_NAMES[id][to]) }) });
          clearTimeout(this.evolveTimer);
          this.evolveTimer = window.setTimeout(() => { if (this.state !== "playing" && this.state !== "paused") this.tycoon.evolve(id, from, to); }, 1600);
        } else if (need) {
          this.outcome.rewards.unshift({ kind: "pass", text: t("🏗️ The HQ needs {n} floors: you built {m}. Try again!", { n: need, m: run.floors }) });
        }
      }
    }
    // The café loop: tower one becomes the starter building, floors open the terrace, and
    // the contract's wide floors are counted.
    const terraceBefore = this.save.cafe.terrace, wasProject = this.projectRun;
    // (Skyrise on its own has no café loop: the tower game alone.)
    const cafeR = HAS_CITY ? cafeRun(this.save.cafe, { mode: this.mode, floors: run.floors, stack: this.sim.stack, skin: this.builtSkin || this.save.skin, shape: this.builtShape || "square", wide: this.wideCount, project: this.projectRun })
      : { starter: false, terraceReady: false, projectDone: "" as const };
    if (!HAS_CITY && this.save.profile.towers === 1) track("first_tower_completed", { floors: run.floors, secs: Math.round(this.sim.ticks * TICK) });
    if (!HAS_CITY && this.save.profile.towers === 5) track("fifth_tower_completed", { floors: run.floors });
    this.lastProject = wasProject;
    this.projectRun = "";
    $("contract-chip").hidden = true;
    // Without the 3D town (some low-end phones), the terrace opens right here instead.
    if (HAS_CITY && !this.canCity() && claimTerrace(this.save.cafe)) {
      this.outcome.rewards.unshift({ kind: "island", text: t("☕ The café terrace is open!") + " " + t("The Coffee Cart earns ×{n}", { n: TERRACE_MULT }) });
      track("terrace_claimed");
    }
    this.overDest = !this.canCity() ? "" : cafeR.starter ? "tower" : this.save.cafe.terrace === 1 ? "terrace" : cafeR.projectDone ? "project" : "";
    this.cafeLine = "";
    if (cafeR.starter) {
      this.outcome.rewards.unshift({ kind: "island", text: t("🏢 Your first tower now stands in Skyhaven, beside the Coffee Cart!") });
      track("first_tower_completed", { floors: run.floors });
    }
    if (cafeR.terraceReady) {
      this.outcome.rewards.unshift({ kind: "island", text: t("☕ The café terrace is ready to open!") });
      track("terrace_unlocked", { floors: this.save.cafe.floors });
    }
    if (cafeR.projectDone) {
      this.outcome.rewards.unshift({ kind: "island", text: cafeR.projectDone === "flowers" ? t("🌷 The flower market opens in your block!") : t("🛝 The playground opens in your block!") });
      track("project_done", { project: cafeR.projectDone });
    }
    if (HAS_CITY && this.mode !== "zen" && run.floors > 0) {
      if (terraceBefore === 0 && !cafeR.terraceReady) this.cafeLine = t("+{n} floors · Café terrace {have} of {need} floors", { n: run.floors, have: this.save.cafe.floors, need: TERRACE_FLOORS });
      else if (cafeR.terraceReady) this.cafeLine = t("+{n} floors · Café terrace ready to open!", { n: run.floors });
      else if (wasProject === "flowers") this.cafeLine = t("Flower market: {n} of {total} wide floors", { n: Math.min(this.wideCount, FLOWER_WIDE), total: FLOWER_WIDE });
      else if (wasProject === "play") this.cafeLine = t("Playground: {n} of {total} floors", { n: Math.min(run.floors, PLAY_FLOORS), total: PLAY_FLOORS });
      else {
        // What the tower did for the town, and how far the next rank is.
        const rk = townRank(this.save), nx = RANKS[rk + 1], used = Object.values(this.save.tycoon.levels).reduce((x, y) => x + y, 0);
        this.cafeLine = nx ? t("+{n} office floors · {left} business levels until {rank}", { n: run.floors * 2, left: fmt(Math.max(1, nx.at - used)), rank: t(nx.name) })
          : t("+{n} office floors for Skyhaven Inc.", { n: run.floors * 2 });
      }
    }
    // Tall towers stand in their district for good (the starter stands in Skyhaven instead).
    if (!cafeR.starter && (this.mode === "classic" || this.mode === "daily") && addToSkyline(this.save, { f: run.floors, s: this.builtSkin || this.save.skin, h: this.builtShape || "square", d: district.id })) {
      this.outcome.rewards.push({ kind: "island", text: t("Your tower now stands in {name}", { name: t(district.name) }) });
    }
    // Taller towers earn grander rooftops; say which one this tower got and what's next.
    if (this.mode !== "zen" && run.floors >= 10) {
      const kind = roofFor(run.floors), next = ROOF_STEPS.find(([n]) => n > run.floors);
      this.outcome.rewards.push({ kind: "star", text: next
        ? t("{roof} rooftop! Next: {next} at {n} floors", { roof: t(ROOF_NAME[kind]), next: t(ROOF_NAME[next[1]]), n: next[0] })
        : t("{roof} rooftop! The grandest of all", { roof: t(ROOF_NAME[kind]) }) });
    }
    // A new best Classic tower becomes the ghost you race next time.
    // (Its own record: a high Daily score mustn't stop better Classic towers replacing it.)
    if (this.mode === "classic" && run.score > this.save.ghostScore && this.pace.length >= 5) {
      this.save.ghost = this.pace.slice(0, MAX_GHOST);
      this.save.ghostScore = run.score;
    }
    this.opened = openedBetween(levelBefore, this.save.profile.level).filter(f => !this.save.seenFeatures.includes(f));
    if (this.tutorial && run.floors >= 6) { this.tutorial = false; this.save.tutorialDone = true; track("tutorial_done", { towers: this.save.profile.towers }); }
    this.persist();
    this.postScores();
    const fs = this.frameStats;
    // (The game no longer drops to the flat 2D graphics by itself after one slow tower:
    // that also hid the business district. Smooth mode keeps slower phones fast instead.)
    if (fs.n > 120) {
      reportPerf({ fps: Math.round(fs.n / fs.time), slow: fs.slow, worst: Math.round(fs.worst), floors: run.floors, gfx: this.renderer instanceof Renderer3D ? (this.low ? "3d-low" : "3d") : "2d" });
    }
    void flushDiag();
    void flushStats(getLang());
    if (this.mode === "classic" || this.mode === "daily") void gameCenterSync(this.save, run.score, run.meters);
    else void gameCenterSync(this.save, 0, 0);
    $("over-world").hidden = true;
    $("over-world").dataset.ok = "";
    void this.submitRun();
    this.reschedule();
    if (run.challengeWon) this.sound.win();
    else if (!silent) { this.sound.fail(); vibrate(this.save.settings.vibrate, [40, 40, 90]); }
  }

  // ---------- Dropping floors ----------

  private debrisFrom(piece: TowerSim["stack"][number] & { axis: "x" | "z" }, side: -1 | 1, speed: number, life: number): Debris {
    const skin = skinById(this.save.skin);
    return {
      ...piece, color: floorColor(skin, piece.y, piece.kind), look: lookFor(skin, piece.kind),
      vy: 0, vside: side * speed, life, back: side < 0,
    };
  }

  private drop(): void {
    // Was the tap early or late? The floor was still heading toward its spot if it moves
    // toward zero offset.
    const m = this.sim.mover, off = this.sim.offset();
    // A floor that's still sliding in and hasn't reached the tower yet can only miss, so a
    // quick double tap right after a landing is ignored instead of throwing it away.
    if (m && Math.abs(off) >= (m.axis === "x" ? m.x1 - m.x0 : m.z1 - m.z0) && Math.sign(off) !== m.dir) return;
    this.timing = m && Math.abs(off) > 0.05 ? (Math.sign(off) === m.dir ? "late" : "early") : "";
    if (this.sim.mover) this.recorder?.drop(this.sim.ticks);
    // (The way it slid: a landing pushes the tower that way, see landed.)
    if (m) this.slid = { axis: m.axis, dir: m.dir };
    const out = this.sim.drop();
    if (!out) return;
    if (this.save.profile.towers === 0) {
      track("first_drop", { secs: Math.round(this.sim.ticks * TICK) });
      if (out.type === "land" && out.perfect) track("first_perfect", { floor: this.sim.level });
    }
    const fx = this.renderer.fx;
    if (out.type === "miss") {
      // (It falls from where it was drawn, riding above the tower.)
      fx.debris.push({ ...this.debrisFrom(out.piece, out.side, 3, 1.4), lift: HOVER });
      if (this.mode === "zen") {
        this.sound.cut();
        fx.shake = 0.3;
        this.updateHud(false);
        return;
      }
      if (this.sim.canRewind()) this.offerRescue();
      else this.gameOver(false);
      return;
    }
    this.landed(out);
  }

  private landed(out: Extract<DropOutcome, { type: "land" }>): void {
    const fx = this.renderer.fx, f = out.floor, s = this.sound, vib = this.save.settings.vibrate;
    this.drops.push(out.perfect ? "P" : isWide(f, this.sim.stack[0]) ? "W" : "T");
    if ((this.projectRun === "flowers" || this.hqOrder) && isWide(f, this.sim.stack[0])) {
      this.wideCount++;
      if (this.projectRun === "flowers" && this.wideCount === FLOWER_WIDE) { s.unlock(); vibrate(vib, [15, 30, 15]); }
    }
    if (this.projectRun === "play" && this.sim.level === PLAY_FLOORS) { s.unlock(); vibrate(vib, [15, 30, 15]); }
    if (this.hqOrder) {
      const was = this.orderDone;
      this.orderDone = orderProgress(this.hqOrder, this.orderRun()) >= this.hqOrder.n;
      if (this.orderDone && !was) { s.unlock(); vibrate(vib, [15, 30, 15]); }
    }
    this.updateContractChip();
    if (out.perfect && this.tutorial && this.sim.perfects === 1) {
      // A new player's first perfect drop deserves a cheer.
      fx.popup(t("NICE!"), t("That's how it's done!"), f.y + 3, "#ffe08a", 1.6, true);
    }
    if (out.perfect) {
      fx.punch = Math.max(fx.punch, out.combo >= 5 ? 1 : 0.45);
      // A short kick of the camera that grows with the streak.
      fx.shake = Math.max(fx.shake, (f.kind === "gold" ? 0.3 : 0.08 + Math.min(out.combo, 10) * 0.014));
      fx.flash = 1;
      fx.flashGold = f.kind === "gold";
      const view = this.renderer.view, [rx, ry] = view.project((f.x0 + f.x1) / 2, f.y + 1, (f.z0 + f.z1) / 2);
      fx.startRipple(rx / view.W, ry / view.H, f.kind === "gold" ? 1 : out.combo >= 5 ? 0.75 : 0.45);
      const gold = f.kind === "gold";
      fx.sparkle(f, gold ? 46 : 22, gold ? GOLD : f.kind === "ice" ? "#d8f4ff" : f.kind === "garden" ? "#b8f5a0" : "#ffffff");
      if (out.fever !== "start" && !(this.tutorial && this.sim.perfects === 1)) {
        const w = streakWord(out.combo);
        // (Big only on round streaks and penthouses: between them the word stays small.)
        fx.popup(gold ? t("PENTHOUSE!") : t(w.text), gold ? `+${out.points}` : out.combo > 1 ? `x${out.combo} · +${out.points}` : `+${out.points}`, f.y + 1, gold ? GOLD : w.color, 1.15, bigWord(out.combo) || gold);
      }
      if (gold) { s.golden(); fx.whiteFlash = 0.35; } else s.perfect(out.combo);
      if ((out.combo === 5 || out.combo === 10 || out.combo === 20) && !out.fever) s.streak();
      // Heavier taps as the streak grows.
      vibrate(vib, gold || out.combo >= 5 ? [20, 30, 20] : 20);
    } else {
      // New builders get told which way they missed, to learn the timing.
      const coach = this.save.profile.towers < 8 && this.timing ? (this.timing === "early" ? t("A bit early") : t("A bit late")) : "";
      fx.popup(`+${out.points}`, coach, f.y + 1, "#ffffff", coach ? 1 : 0.8);
      if (out.piece && out.side) {
        const d = this.debrisFrom(out.piece, out.side, 2.5, 1.2);
        fx.debris.push(d);
        fx.shatter(d, lookFor(skinById(this.save.skin), out.piece.kind).glass);
      }
      fx.shake = Math.max(fx.shake, 0.25);
      s.cut();
      vibrate(vib, 8);
    }
    if (out.fever === "start") {
      // Fever: a burst of light, a fanfare and a big label; the tower glows while it lasts.
      fx.popup(t("FEVER!"), t("Double people for {n} floors", { n: FEVER_FLOORS }), f.y + 3, "#ff9a3d", 1.7, true);
      fx.sparkle(f, 50, "#ffb13b");
      fx.whiteFlash = Math.max(fx.whiteFlash, 0.45);
      fx.shake = Math.max(fx.shake, 0.35);
      s.fever();
      // A heavy thump, then the "success" buzz (a long pattern would read as a failure).
      vibrate(vib, [20, 30, 20]);
      setTimeout(() => vibrate(vib, [15, 30, 15]), 140);
    } else if (out.fever === "end") {
      fx.popup(t("Fever over"), t("{n} more perfect drops for the next one", { n: out.perfect ? FEVER_AT - (out.combo % FEVER_AT) : FEVER_AT }), f.y + 2.4, "#ffd6a0", 1);
    }
    this.residentChat(out);
    if (f.kind === "ice") s.ice();
    if (f.kind === "garden") { s.garden(); fx.popup(t("TERRACE"), t("Your tower grew wider"), f.y + 2.1, "#b8f5a0", 1.2); }
    this.updateGhost();
    if (out.recovered) {
      // A narrow tower winning width back: make it obvious.
      fx.popup(t("WIDER!"), t("Perfect drops rebuild a narrow tower"), f.y + 2.4, "#8ce99a", 1.2, true);
      fx.sparkle(f, 26, "#8ce99a");
      s.widen();
    }
    fx.dust(f);
    fx.bounce = 1;
    // The floor drops the last bit onto the tower and squashes, and the tower sways a little:
    // toward the side that hung over on a sloppy drop, the way it slid on a clean one.
    const slid = this.slid ?? { axis: "x" as const, dir: 1 as const };
    const width = slid.axis === "x" ? f.x1 - f.x0 : f.z1 - f.z0;
    const cut = out.piece ? (slid.axis === "x" ? out.piece.x1 - out.piece.x0 : out.piece.z1 - out.piece.z0) : 0;
    const lean = out.piece && out.side ? out.side : slid.dir;
    fx.landed(out.perfect, this.calmMotion ? 0 : lean * swayKick(out.perfect ? 0 : cut / Math.max(0.01, width + cut), this.sim.stack.length), slid.axis);
    fx.punch = Math.max(fx.punch, 0.25);
    this.updateHud(true);
    if (out.power) {
      // Caught a power-up: a big label, a sparkle and a little fanfare.
      fx.popup(POWER_NAME[out.power](), t("{n} floors", { n: POWER_FLOORS[out.power] }), f.y + 3.2, "#7cf5ff", 1.3, true);
      fx.sparkle(f, 30, "#7cf5ff");
      setTimeout(() => this.sound.unlock(), 80);
    }
    if (out.landmark !== undefined) {
      // The progress bar celebrates it for a moment on its own clock, whatever you tap.
      this.passed = { name: MILESTONES[out.landmark].name, until: performance.now() + PASSED_MS };
      clearTimeout(this.passedTimer);
      this.passedTimer = window.setTimeout(() => { if (this.state === "playing" || this.state === "paused") this.updateHud(false); }, PASSED_MS + 20);
      this.updateHud(false); // show the celebration on this landing, not the next
      if (!this.calmMotion) this.slowmo = SLOWMO;
      const card = this.mode === "zen" ? null : collectPostcard(this.save, out.landmark, this.renderer.weather.kind);
      this.banner(card?.fresh ? t("📮 New postcard!") : t("Landmark passed"), t("Taller than {name}!", { name: t(MILESTONES[out.landmark].name) }));
      if (card?.fresh) {
        this.postcardsThisRun.push(card);
        this.persist();
      }
      setTimeout(() => s.milestone(), 120);
      // The city celebrates with fireworks over the island.
      if (!this.calmMotion) fireworks(2, () => s.firework());
      // ...and something flies past the new height to say hello.
      if (this.renderer instanceof Renderer3D) this.renderer.sky.soon();
    }
    // Skyrise's sky layers: climbing into a new one (where the sky changes colour) gets its
    // name, a word from Zephyr, a rising chime and something flying past.
    if (!HAS_CITY) {
      const k = layerAt(f.y);
      if (k > 0 && k > layerAt(f.y - 1)) {
        const L = SKY_LAYERS[k];
        this.banner(t("{icon} Entering the {name}", { icon: L.icon, name: t(L.name) }), t("Zephyr: {line}", { line: t(L.zephyr) }));
        fx.popup(t(L.name).toUpperCase(), "", f.y + 3.6, "#bfe3ff", 1.3, true);
        setTimeout(() => s.layer(k), 150);
        vibrate(vib, [10, 40, 10, 40, 20]);
        if (this.renderer instanceof Renderer3D) this.renderer.sky.soon();
        if (k > layerForMeters(this.save.bestMeters)) track("sky_layer", { layer: L.id });
      }
    }
    if (out.windStarts) {
      this.banner(t("Wind ahead"), t("Gusts speed floors up and slow them down"));
      s.wind();
    }
    if (this.mode === "challenge" && this.sim.goalReached()) {
      this.sim.mover = null;
      this.gameOver(true);
      return;
    }
    this.updateHint();
  }

  private chatIn = 6;
  /** The day the last tower finished (its name comes from it). */
  private overDay = "";
  /** Now and then a resident says something from a window near the top. */
  private residentChat(out: Extract<DropOutcome, { type: "land" }>): void {
    if (this.tutorial || this.calmMotion) return;
    const sim = this.sim, fx = this.renderer.fx;
    // Big moments get a reply right away; otherwise every 6 to 11 floors.
    // Not too chatty: a remark every 10 to 16 floors, and on a fever.
    const now = out.fever === "start";
    if (!now && --this.chatIn > 0) return;
    this.chatIn = 10 + Math.floor(Math.random() * 7);
    const pool = out.fever ? SAY.fever : out.perfect && out.combo >= 3 ? SAY.streak : out.piece ? SAY.cut
      : sim.mover && sim.windFor(sim.mover.y) > 0 ? SAY.wind : sim.meters > 120 && Math.random() < 0.6 ? SAY.high : SAY.any;
    fx.say(t(pick(pool)), Math.max(1, out.floor.y - 1 - Math.floor(Math.random() * 3)));
  }

  // ---------- HUD ----------

  private updateHud(bump: boolean): void {
    const sim = this.sim, people = $("people");
    people.textContent = fmt(sim.score);
    if (bump) replay(people, "bump");
    // The fever meter: fills with perfect drops in a row, then counts the fever floors down.
    this.renderer.fx.combo = this.state === "playing" ? sim.combo : 0;
    this.renderer.fx.fever = this.state === "playing" && sim.feverLeft > 0;
    const fev = $("fever"), on = sim.feverLeft > 0, rules5 = (sim.cfg.rules ?? 1) >= 5 && this.mode !== "zen";
    const toward = sim.combo % FEVER_AT;
    fev.hidden = !rules5 || (!on && toward < 3);
    // Once you know the game, the "people live here" caption fades after the first floors:
    // fewer words on screen while you build.
    $("hud").classList.toggle("quiet", this.save.profile.towers >= 3 && sim.level >= 3);
    $("hud").classList.toggle("fevering", on);
    if (!fev.hidden) {
      $("fever-bar").style.width = `${(on ? sim.feverLeft / FEVER_FLOORS : toward / FEVER_AT) * 100}%`;
      $("fever-text").textContent = on ? t("FEVER x2 · {n} floors", { n: sim.feverLeft }) : t("Fever {n}/{max}", { n: toward, max: FEVER_AT });
      fev.classList.toggle("on", on);
    }
    const m = sim.meters;
    $("height").textContent = `${m} m`;
    // The next landmark to pass (passing means taller than it, see landmarkIndex).
    const i = MILESTONES.findIndex(ms => ms.m >= m);
    const alt = $("hud").querySelector<HTMLElement>(".alt")!;
    if (this.passed && performance.now() < this.passed.until) {
      // Just passed one: celebrate it on the bar for a moment before showing the next.
      $("next").textContent = t("🎉 Taller than {name}!", { name: shortName(t(this.passed.name)) });
      $("bar").style.width = "100%";
      alt.classList.add("passed");
    } else if (i >= 0) {
      alt.classList.remove("passed");
      const prev = i > 0 ? MILESTONES[i - 1].m : 0, left = MILESTONES[i].m - m;
      $("next").textContent = left > 0 ? t("{n} m to {name}", { n: left, name: shortName(t(MILESTONES[i].name)) }) : t("Level with {name}", { name: shortName(t(MILESTONES[i].name)) });
      $("bar").style.width = `${clamp((m - prev) / (MILESTONES[i].m - prev), 0, 1) * 100}%`;
    } else {
      alt.classList.remove("passed");
      $("next").textContent = t("Taller than every landmark");
      $("bar").style.width = "100%";
    }
    $("wind").hidden = !sim.mover || sim.windFor(sim.mover.y) <= 0;

    const goal = $("goal"), c = this.challenge;
    goal.hidden = !c;
    if (c) {
      const g = c.goal;
      const have = g.type === "height" ? m : g.type === "streak" ? sim.bestStreak : sim.penthouses;
      const label = g.type === "height" ? t("Goal: taller than <b>{n} m</b>", { n: g.n }) : g.type === "streak" ? t("Goal: perfect streak of <b>{n}</b>", { n: g.n }) : t("Goal: <b>{n}</b> perfect penthouses", { n: g.n });
      goal.innerHTML = `${label} · ${Math.min(have, g.type === "height" ? g.n + 1 : g.n)}${g.type === "height" ? " m" : ""}`;
    }

    this.measureHud();
    // Power-ups in effect, with the floors each has left.
    const pw = $("powers"), active = (["slow", "wide", "steady"] as const).filter(k => sim.powers[k] > 0);
    pw.hidden = !active.length || this.state !== "playing";
    if (active.length) pw.textContent = active.map(k => `${({ slow: "⏳", wide: "🎯", steady: "🍃" })[k]} ${sim.powers[k]}`).join("  ");
    const kind = sim.mover?.kind ?? "normal", power = sim.mover?.power;
    // A power-up gets the hint when the floor is otherwise ordinary.
    const tag = kind !== "normal" ? kind : power ? `power-${power}` : "";
    if (tag !== this.tag) {
      this.tag = tag;
      const el = $("floor-tag");
      el.hidden = !tag;
      if (tag) {
        el.className = power && kind === "normal" ? "power" : tag;
        el.textContent = kind !== "normal" ? floorTag(kind as Exclude<FloorKind, "normal">) : POWER_TAG[power!]();
        replay(el, tag);
      }
    }
  }

  /** The first towers explain how to play. */
  private updateHint(): void {
    let text = "", now = false;
    if (this.tutorial && this.state === "playing" && this.mode !== "zen") {
      const n = this.sim.stack.length;
      // For the first floors, a big prompt at exactly the right moment.
      if (n <= 4 && this.sim.wouldBePerfect()) { text = t("👆 TAP NOW!"); now = true; }
      else if (n <= 2) text = t("Tap when the sliding floor lines up with the one below");
      else if (n <= 4) text = t("Overhangs break off. Wider floors fit more people!");
      else if (n <= 6) text = t("Perfect drops add bonus people and keep floors wide");
      // Then a first goal to climb for: the Cloud Sea (most first towers reach it).
      else if (!HAS_CITY && n >= 9 && n <= 14) text = t("Keep climbing! The {name} starts at floor {n}", { name: t(SKY_LAYERS[1].name), n: SKY_LAYERS[1].at });
    }
    if (text === this.hint) return;
    this.hint = text;
    $("hint").hidden = !text;
    $("hint").textContent = text;
    $("hint").classList.toggle("now", now);
  }

  private banner(eyebrow: string, title: string): void {
    $("banner-eyebrow").textContent = eyebrow;
    $("banner-title").textContent = title;
    const b = $("banner");
    b.hidden = false;
    replay(b, "show");
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => { b.hidden = true; }, 2600);
  }

  // ---------- Title screen ----------

  private renderCorners(): void {
    const save = this.save, p = save.profile;
    $("settings-btn").hidden = false;
    const lv = $("level-btn");
    lv.hidden = !isOpen(save, "profile");
    $("level-num").textContent = String(p.level);
    $("level-ico").innerHTML = avatarBadge(save, "mini");
    $("level-btn").classList.toggle("glow", !!titleFor(p.level).glow);
    // A quick sparkle on the level button whenever you've gone up a level.
    if (this.shownLevel && p.level > this.shownLevel) replay($("level-btn"), "lvl-pop");
    this.shownLevel = p.level;
    $("level-bar").style.width = `${p.xp / xpNeeded(p.level) * 100}%`;
    lv.querySelector<HTMLElement>(".new-dot")!.hidden = !isNew(save, "profile");
    const v = streakView(save), sb = $("streak-btn");
    sb.hidden = p.towers < 1;
    sb.classList.toggle("cold", v.count === 0 || (!v.doneToday && v.atRisk));
    $("streak-num").textContent = String(v.count);
    sb.querySelector<HTMLElement>(".new-dot")!.hidden = !v.atRisk;
    const st = $("stars-btn");
    st.hidden = save.starsEarned <= 0 && !isOpen(save, "shop");
    // Big balances are shortened (26.6K) so the top bar always fits; a balance that grows
    // counts up and bumps so the reward is felt.
    const short = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : fmt(n));
    for (const [id, n] of [["stars-num", save.stars], ["crystals-num", save.crystals]] as const) {
      const el = $(id), was = el.dataset.n === undefined ? n : Number(el.dataset.n);
      if (n > was && !this.calmMotion) { countUp(el, n, 650, short); burst(st, 8); }
      else if (n !== was || !counting(el)) { stopCount(el); el.dataset.n = String(n); el.textContent = short(n); }
    }
    st.querySelector<HTMLElement>(".new-dot")!.hidden = true;
  }

  private renderMenu(): void {
    // After the fifth tower, the Starter Pack is offered once (if purchases work here).
    const starter = !!this.payments && maybeOfferStarter(this.save);
    if (starter) { track("starter_offered"); this.persist(); setTimeout(() => { if (this.state === "menu" && !openModalEl() && !this.moving) this.openStarter(); }, 700); }
    // Skyrise: after the third tower, once, "See you tomorrow?" offers the daily reminder
    // (the phone apps only; it waits for any other card to close first).
    else if (!HAS_CITY && reminderOfferDue(this.save.profile.towers)) setTimeout(() => offerReminderSoon(this.save.profile.towers, () => this.reminderInfo(), () => this.state === "menu" && !this.moving), 1200);
    const save = this.save, p = save.profile, now = Date.now();
    this.renderCorners();
    // The Tycoon: the business card on the home screen and its dock tile.
    this.tycoon.renderHome(HAS_CITY && playerStarted(save));
    // The business district is the game's home (once the first tower is built). The old
    // home screen stays hidden underneath, so it never flashes up between screens.
    const cityHome = playerStarted(save) && this.canCity();
    document.body.classList.toggle("city-home", cityHome);
    if (cityHome && this.state === "menu" && !this.moving && !this.visiting) this.tycoon.enterCity();
    // The first visit of the day opens the rewards calendar (once the first-day welcome is done).
    // (Not during the first steps: a new player's first visit is about the Coffee Cart, its
    // first sale, the café terrace and the manager. The calendar is in Goals all along.)
    // Pop-ups come one at a time, in this order: the welcome-back card (at launch), then
    // the daily calendar, then Mayor Pip's new chapter (see queuePopup).
    // (The city game: from City Hall level 2, and never over a card or a sheet, or in a new
    // game's first minutes: it waits for a calm moment, or the next session.)
    const dailyOk = () => HAS_CITY ? dailyMayOpen(this.save, { busy: this.tycoon.anyCardOpen() || document.body.classList.contains("tabs-open"), freshSince: this.freshSince }) : this.save.tycoon.tips >= 3 || p.towers >= 4;
    if (cityHome && this.state === "menu" && this.dailyAuto !== dayKey(0) && this.save.seenFeatures.includes("ty-city") && (HAS_CITY ? gateOpen(save, "daily") && save.tycoon.tips >= 3 : dailyOk()) && giftState(this.save.profile.gift).ready) {
      this.dailyAuto = dayKey(0);
      this.queuePopup("daily", () => { if (giftState(this.save.profile.gift).ready) this.showDaily(); }, dailyOk);
    }
    // Mayor Pip's goal strip, and Pip introducing a new chapter once things are calm.
    // (Skyrise too: its home screen shows Pip's tower story, where its chapters are claimed.)
    renderMayorStrip(save, () => { if (HAS_CITY) { this.openStory(); return; } this.sound.click(); openMayor(save, () => this.persist(), () => this.sound.purchase(), () => this.refresh()); });
    if (HAS_CITY) renderIsleBadge(save);
    // (In the town, Pip's chapter waits until the first steps there are done.)
    // (In the city game the bottom card is the one guide: it shows the City Plan, and the
    // City Hall opens Pip's chapter. Pip doesn't pop up on his own after the welcome.)
    if (!HAS_CITY && playerStarted(save) && save.chapters.seen < save.chapters.done && !(cityHome && save.tycoon.tips < 3)) this.queuePopup("chapter", () => { if (introduce(save, () => this.persist())) return; this.refresh(); });
    $("rules").hidden = p.towers >= 3;
    // Skyrise's hook on the first screen is the climb through the sky, not the gold floors
    // (those are explained the moment one slides in).
    if (!HAS_CITY) $("rules-gold").textContent = t("☁️ Rise through 5 sky layers");
    $("menu").classList.toggle("returning", p.towers >= 1);
    const friend = $("menu-challenge");
    friend.innerHTML = this.vs?.name
      ? t("{name} housed <b>{n}</b> people. Can you beat them?", { name: esc(this.vs.name), n: fmt(this.friendScore) })
      : t("A friend housed <b>{n}</b> people. Can you beat them?", { n: fmt(this.friendScore) });
    $("install-chip").hidden = !this.installPrompt || p.towers < 3;
    $("restore-link").hidden = p.towers > 0 || this.online.kind !== "global";
    const n = boostCount(save), note = $("boost-note");
    note.hidden = !n;
    note.textContent = t("⚡ {boosts} on your next tower", { boosts: BOOSTS.filter(b => save.boosts[b.id]).map(b => t(b.name)).join(" · ") });

    // One button collects everything that's waiting.
    const waiting = this.waitingRewards(now), cc = $("collect-chip");
    cc.hidden = !waiting.length;
    cc.textContent = waiting.length === 1 ? waiting[0] : t("🎁 Collect {n} rewards", { n: waiting.length });
    // One message above the play button at a time: rewards first, then a friend's challenge,
    // then the news line (renderStatus), then the install offer.
    friend.hidden = !this.friendScore || !cc.hidden;
    $("install-chip").hidden ||= !cc.hidden || !friend.hidden;

    // Modes and the dock show just an icon and a name; a dot marks something new or waiting.
    const show = (id: string, visible: boolean, dot: boolean) => {
      const b = $(id);
      b.hidden = !visible;
      b.querySelector<HTMLElement>(".dot")!.hidden = !dot;
    };
    const fresh = (f: Feature) => isNew(save, f);
    show("daily-btn", isOpen(save, "daily"), fresh("daily") || !(save.daily.day === dayNumber(now) && save.daily.plays > 0));
    show("challenges-btn", isOpen(save, "challenges"), fresh("challenges"));
    show("zen-btn", isOpen(save, "zen"), fresh("zen"));
    show("missions-btn", isOpen(save, "missions"), fresh("missions") || chestReady(save, now));
    show("city-btn", isOpen(save, "city"), fresh("city") || rentWaiting(save, now) >= rentPerHour(save) * 3);
    // Skins and the shop are one place now; it opens with the first skins.
    show("shop-btn", isOpen(save, "skins"), fresh("skins") || (isOpen(save, "shop") && fresh("shop")));
    refreshPass(save, now);
    if (HAS_CITY) { carriedOver.length = 0; lateChest.opened = false; }
    if (carriedOver.length) {
      toast(tn(carriedOver.length, "Last season's reward was added: {names}", "Last season's rewards were added: {names}", { names: carriedOver.map(rewardText).join(", ") }));
      carriedOver.length = 0;
      this.persist();
    }
    if (lateChest.opened) {
      lateChest.opened = false;
      toast(t("Yesterday's chest opened for you: +{stars} ★", { stars: CHEST.stars }));
      this.persist();
    }
    show("pass-btn", !HAS_CITY && isOpen(save, "pass"), fresh("pass") || unclaimed(save) > 0);
    // (The city game builds no towers, so no builder levels: its Leaders open with City Hall level 2.)
    show("ranks-btn", this.online.ready && (HAS_CITY ? hallLevel(save) >= 2 : isOpen(save, "ranks")), fresh("ranks"));
    // Goals gathers missions, the pass and rankings; its dot means one of them has news.
    // Missions, the Sky Pass and rankings have their own places in the dock (no Goals menu).
    const done = save.missions.slots.filter(m => m.d).length;
    $("goal-missions").textContent = chestReady(save, now) ? t("Your chest is ready to open!") : t("{n} of 3 done today", { n: done });
    $("goal-pass").textContent = unclaimed(save) > 0 ? tn(unclaimed(save), "{n} reward to claim", "{n} rewards to claim") : t("Tier {n} of 30", { n: passTier(save) });
    // The sky city: the reason every tower matters.
    // A brand-new player's Play button pulses so it's obvious where to start.
    $("play").classList.toggle("first", p.towers === 0);
    const cl = $("city-line");
    cl.hidden = p.towers < 1 || !isOpen(save, "city");
    cl.innerHTML = t("🏙️ {city} · <b>{n}</b> people", { city: esc(t(CITY_NAME)), n: fmt(save.population) });
    $("daily-tower-label").textContent = t("Daily");
    // Daily, Journey and Zen live behind one Modes button; its dot means one of them has news.
    // The other modes sit as chips beside Classic, right on the home screen.
    const modeIds = ["daily-btn", "challenges-btn", "zen-btn"];
    $("mode-row").hidden = modeIds.every(id => $(id).hidden);
    if ((this.homeMode === "daily" && $("daily-btn").hidden) || (this.homeMode === "zen" && $("zen-btn").hidden)) this.homeMode = "classic";
    this.setHomeMode(this.homeMode);
    $("dock").hidden = [...$("dock").children].every(c => (c as HTMLElement).hidden);
    void this.renderStatus(now);
    void this.renderRankLine(now);
  }

  private placeCache = { key: "", map: {} as Record<string, string> };
  /** Where each city building stands (memoized: the frame asks every frame). */
  private placement(): Record<string, string> {
    const key = `${this.save.city.join()}|${JSON.stringify(this.save.cityPlace)}`;
    if (key !== this.placeCache.key) this.placeCache = { key, map: cityPlacement(this.save) };
    return this.placeCache.map;
  }

  private moving: string | null = null;
  private moveLoop = 0;
  /** Move mode: glowing spots on the island; tap one to move the building there. */
  // ---------- Friends ----------

  /** What friends see of this city. */
  private myCity(): FriendCity {
    const save = this.save, here = currentTheme(save).id, p = save.profile;
    return {
      name: save.nickname, population: save.population, best: save.best, meters: save.bestMeters, level: p.level,
      theme: here, islandLevel: islandLevel(save), avatar: p.avatar, avatarColor: p.avatarColor, frame: p.frame,
      skyline: districtTowers(save, here).slice(0, 9), city: save.city, place: this.placement(),
      ...(HAS_CITY ? { town: {
        name: save.cityName || t("My city"), hall: hallLevel(save), people: townPeople(save),
        levels: { ...save.tycoon.levels }, props: Object.fromEntries(Object.entries(save.props).filter(([k, v]) => k.startsWith("g:") && v > 0)),
        placed: placedMap(save), decor: [...save.decor], land: [...save.land],
        paint: Object.fromEntries(Object.entries(save.paint).filter(([, p]) => ownsPaint(save, p))),
        week: teamWeek(save).week, weekHomes: teamWeek(save).homes,
      } } : {}),
    };
  }
  /** The city game shares its town now and then (friends and the city board see it). */
  private townShared = 0;
  private shareTownSoon(): void {
    if (!HAS_CITY || !playerStarted(this.save)) return;
    // Last week's contest prize (ui/contest.ts), handed over when nothing else is on screen.
    if (this.online.kind === "global" || contestMocked()) void checkContest(this, () => !this.popupBusy() && popupFree());
    if (this.online.kind !== "global" || Date.now() - this.townShared < 10 * 60e3) return;
    this.townShared = Date.now();
    void this.shareCity().then(() => { this.cityScores(); return this.collectGifts(); });
  }
  /** Game Center's city boards: City Hall level, people, and this week's contest growth. */
  private cityScores(): void {
    const w = this.online.cityWeekScore;
    void gameCenterCityScores({ hall: hallLevel(this.save), people: townPeople(this.save), weekly: w && w.week === weekIndex() ? w.score : undefined }, weekIndex());
  }

  /** Gifts friends left while we were away: paid, with a thank-you toast. */
  private async collectGifts(): Promise<void> {
    const list = await this.online.collectGifts(this.save);
    if (!list.length) return;
    const r = openGifts(this.save, list.length);
    this.persist(); this.refresh();
    const names = [...new Set(list.map(g => displayName(g.from) || t("A friend")))];
    const who = names.length === 1 ? names[0] : t("{name} and {n} more", { name: names[0], n: names.length - 1 });
    this.sound.unlock(); fireworks(2, () => this.sound.firework());
    toast(tn(list.length, "🎁 {who} sent you a gift! +{cash} · +{gems} 💎", "🎁 {who} sent you {n} gifts! +{cash} · +{gems} 💎", { who, n: list.length, cash: tycoonCoins(r.cash), gems: r.crystals }));
    track("gifts_opened", { n: list.length }, false);
  }

  /** Shares a link that invites a friend to visit this city. */
  async inviteFriend(): Promise<void> {
    this.sound.click();
    const code = this.save.friendCode || await this.shareCity();
    const url = this.online.inviteUrl(code);
    if (!url) { toast(t("You're offline: try again soon")); return; }
    const text = t("Come and visit my city {name} in Buildaroo! {url}", { name: this.save.cityName || t("My city"), url });
    track("invite_shared", {}, false);
    if (await nativeShare(text, null)) return;
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(text); toast(t("Invite link copied: paste it to a friend!")); } catch { toast(url); }
  }

  /** A friend's invite link was opened: they become a friend, and we visit their city. */
  private async openInvite(link: string): Promise<void> {
    const code = inviteCodeFrom(link);
    if (!code || code === this.save.friendCode) return;
    if (!this.save.friends.includes(code)) { this.save.friends = [code, ...this.save.friends].slice(0, 30); this.persist(); }
    const city = await this.online.friendCity(code);
    if (!city) { toast(t("Can't reach the server right now")); return; }
    track("invite_opened", {}, false);
    // (Once the player has a town of their own and nothing else is on screen.)
    const go = (tries: number) => {
      if (this.state === "menu" && playerStarted(this.save) && $("mayor").hidden && !document.querySelector(".modal:not([hidden])")) this.visit(city, code);
      else if (tries > 0) setTimeout(() => go(tries - 1), 2000);
      else toast(t("{name} is now your friend: visit them from Me → Leaders → Friends", { name: displayName(city.name) }));
    };
    go(30);
  }

  /** Leaves a gift in the friend's town we're visiting. */
  private async sendGift(): Promise<void> {
    const code = this.visitCode, btn = $("visit-gift") as HTMLButtonElement;
    if (!code || btn.disabled) return;
    btn.disabled = true;
    this.sound.click();
    // (Our own city must be shared first: the server needs our friend code.)
    if (!this.save.friendCode) await this.shareCity();
    const r = await this.online.sendGift(this.save, () => this.persist(), code);
    if (r === "ok" || r === "already") {
      this.save.giftsSent = { ...(this.save.giftsSent ?? {}), [code]: dayKey(0, Date.now()) };
      this.persist();
      btn.textContent = "✓"; btn.setAttribute("aria-label", t("🎁 Sent!"));
      if (r === "ok") { this.sound.purchase(); confetti(); toast(t("🎁 Gift sent! They'll get it next time they play.")); track("gift_sent", {}, false); }
      else toast(t("You already sent a gift here today. Come back tomorrow!"));
    } else { btn.disabled = false; toast(r === "offline" ? t("You're offline: try again soon") : t("Couldn't send the gift. Try again soon.")); }
  }
  private visitCode = "";

  shareCity(): Promise<string> { return this.online.shareCity(this.save, () => this.persist(), this.myCity()); }

  /** A friend's city, shown on the home screen until "Back home". */
  private visiting: FriendCity | null = null;
  /** A friend's Buildaroo town, worked out once when the visit starts. */
  private visitTown: { lots: BizLot[]; cafe: BizCafe | null } | null = null;
  /** What our town code draws for a friend's town: their levels, homes and decorations on a
   *  copy of our own save (so the same code draws it). */
  private townView(tw: FriendTown): { lots: BizLot[]; cafe: BizCafe | null } {
    const real = this.save, ghost = structuredClone(real);
    ghost.tycoon.levels = { ...tw.levels };
    ghost.props = { ...tw.props };
    ghost.placed = Object.fromEntries(Object.entries(tw.placed).map(([lot, id]) => [id, lot]));
    ghost.decor = [...tw.decor];
    // (Their paints show as they are: the ghost owns every paint it wears.)
    ghost.paint = normalizePaint(tw.paint);
    ghost.paints = Object.values(ghost.paint);
    ghost.land = [...tw.land] as typeof ghost.land;
    ghost.chapters = { ...ghost.chapters, done: Math.max(0, tw.hall - 1) };
    ghost.cityName = tw.name;
    ghost.tycoon.builds = [];
    this.save = ghost;
    this.cafeCache = { key: "", val: null as unknown as BizCafe };
    this.bizCache = { key: "", list: [] };
    try { return { lots: [...this.bizView()], cafe: this.bizCafe() }; }
    finally {
      this.save = real;
      this.cafeCache = { key: "", val: null as unknown as BizCafe };
      this.bizCache = { key: "", list: [] };
    }
  }
  visit(city: FriendCity, code: string): void {
    if (this.state !== "menu") return;
    // Buildaroo: a friend's town, drawn like ours, with the camera over it.
    if (HAS_CITY && city.town) {
      this.visiting = city;
      this.visitCode = code;
      this.visitTown = this.townView(city.town);
      const gb = $("visit-gift") as HTMLButtonElement, sent = this.save.giftsSent?.[code] === dayKey(0, Date.now());
      gb.hidden = code === this.save.friendCode || this.online.kind !== "global";
      gb.disabled = sent; gb.textContent = sent ? "✓" : "🎁"; gb.setAttribute("aria-label", sent ? t("🎁 Sent!") : t("🎁 Gift"));
      this.tycoon.closeTabs();
      this.sound.whoosh();
      document.body.classList.add("visiting", "visiting-town");
      $("visit-who").innerHTML = `${avatarBadgeFor(city.avatar, city.avatarColor, city.frame, "mini")}<span><b>${esc(city.town.name || t("{name}'s city", { name: displayName(city.name) }))}</b><small>${esc(t("{name}'s city · City Hall Lv {n} · {p} people", { name: displayName(city.name), n: city.town.hall, p: fmt(city.town.people) }))}</small></span>`;
      $("visit-bar").hidden = false;
      track("visit_town", {}, false);
      return;
    }
    this.tycoon.exitCity();
    this.visiting = city;
    this.cityView = null;
    this.sound.whoosh();
    document.body.classList.add("visiting");
    $("visit-who").innerHTML = `${avatarBadgeFor(city.avatar, city.avatarColor, city.frame, "mini")}<span><b>${esc(t("{name}'s city", { name: displayName(city.name) }))}</b><small>${esc(t("{n} people · {m} m tower", { n: fmt(city.population), m: fmt(city.meters) }))} · ${esc(code)}</small></span>`;
    $("visit-bar").hidden = false;
  }

  endVisit(): void {
    if (!this.visiting) return;
    this.visiting = null;
    this.visitCode = "";
    this.visitTown = null;
    this.cityView = null;
    document.body.classList.remove("visiting", "visiting-town");
    $("visit-bar").hidden = true;
    this.sound.whoosh();
    this.refresh(); // back to the business district
  }

  /** From the city's Build panel: a tower in a mode. */
  play(mode: "classic" | "daily" | "zen"): void {
    if (this.state !== "menu") return;
    this.setHomeMode(mode);
    this.start(mode);
  }

  /** From the build sheet: a Classic tower that works on a neighborhood project. */
  playProject(p: ProjectId): void {
    if (this.state !== "menu" || !projectsOpen(this.save.cafe) || this.save.cafe.done.includes(p)) return;
    this.projectNext = p;
    this.play("classic");
  }
  /** (older name) the café contract is the flower market now */
  playContract(): void { this.playProject("flowers"); }

  // ---------- The café loop (logic/cafe.ts) ----------
  /** The next tower is a café-contract tower; the one being built is; its wide floors so far. */
  private projectNext: ProjectId | "" = "";
  private projectRun: ProjectId | "" = "";
  /** The project the last tower worked on (for its results card). */
  private lastProject: ProjectId | "" = "";
  private wideCount = 0;
  /** How each floor of this tower landed (the Daily result card). */
  private drops: Drop[] = [];
  /** The HQ tower's building order, and whether it's filled yet. */
  private hqOrder: Order | null = null;
  private orderDone = false;
  private orderRun(): OrderRun { return { wide: this.wideCount, perfects: this.sim.perfects, bestStreak: this.sim.bestStreak }; }
  /** Where the results card's main button goes, if somewhere other than another tower. */
  private overDest: "" | "tower" | "terrace" | "cafe" | "project" = "";
  /** What the results card says this tower did for the café. */
  private cafeLine = "";
  /** Set when the results card's main button sent the player to the town. */
  townDest: "" | "tower" | "terrace" | "cafe" | "project" = "";

  townBoosts(el: HTMLElement, after: () => void): void { this.tycoon.fillBoosts(el, after); }
  showDecor(id: string): void { this.tycoon.showDecor(id); }

  private cafeCache: { key: string; val: BizCafe | null } = { key: "", val: null };
  /** The café loop's pieces for the 3D town (the same object until something changes). */
  private bizCafe(): BizCafe | null {
    // (A later island's look and its first business's name: data/isles.ts.)
    const isle = isleNow(this.save);
    setIsleSkin(isle?.skin ?? null);
    const c = this.save.cafe, hqs = this.save.orders.towers, key = JSON.stringify([isle?.name, isle?.round, this.hallHold, c.starter, c.terrace, c.contract, c.done, projectsOpen(c), c.asked, hqs, this.save.decor, townRank(this.save), this.save.annex.pick, this.save.land, landOnSale(this.save)?.id, this.save.props, this.save.lotRoles, this.save.dproj, this.save.identity, cityGrow(this.save), townHomes(this.save), citySeason(), this.save.placed, towerLook(this.save)]);
    if (key !== this.cafeCache.key) {
      const sk = c.starter ? skinById(c.starter.s) : null;
      const look = (tw: StarterTower) => { const k = skinById(tw.s); return { b: tw.b, floors: k.floors, glass: k.glass, slab: k.slab, lit: k.lit[0] ?? "#ffd99a", pts: shapeById(tw.h).pts }; };
      this.cafeCache = {
        key,
        val: {
          starter: c.starter && sk ? { b: c.starter.b, floors: sk.floors, glass: sk.glass, slab: sk.slab, lit: sk.lit[0] ?? "#ffd99a", pts: shapeById(c.starter.h).pts } : null,
          terrace: c.terrace,
          contract: c.contract,
          done: [...c.done],
          offered: projectsOpen(c),
          ghostTerrace: c.terrace === 0 && c.asked,
          decor: [...this.save.decor],
          season: citySeason(),
          placed: placedMap(this.save),
          rank: this.hallHold ? this.hallHold.rank : townRank(this.save),
          hall: this.hallHold ? this.hallHold.hall : hallLevel(this.save),
          grow: cityGrow(this.save),
          homes: townHomes(this.save),
          annex: this.save.annex.pick || (townRank(this.save) >= ANNEX_RANK ? "ghost" : ""),
          hq: Object.fromEntries(Object.entries(hqs).map(([id, tw]) => [id, look(tw)])),
          props: { ...this.save.props },
          roles: { ...(this.save.lotRoles ?? {}) },
          dproj: projectCells(this.save),
          identity: identityLook(this.save),
          land: LAND.map(l => ({ id: l.id, bought: this.save.land.includes(l.id), sale: landOnSale(this.save)?.id === l.id })),
          tower: towerLook(this.save),
          isle,
        },
      };
    }
    return this.cafeCache.val;
  }

  /** This week's Community Spire (only from the worldwide server). */
  fetchSpire(): Promise<SpireNow | null> { return this.online.spire(); }
  fetchTeam(): Promise<TeamMate[] | undefined> { return this.online.teamMates(this.save.friends); }

  /** The contract chip while building: wide floors so far. */
  private updateContractChip(): void {
    const chip = $("contract-chip");
    chip.hidden = !this.projectRun && !this.hqOrder;
    if (this.hqOrder && !this.projectRun) {
      const o = this.hqOrder, n = orderProgress(o, this.orderRun());
      chip.classList.toggle("done", n >= o.n);
      chip.innerHTML = `<span>📋</span><b>${n}/${o.n}</b><small>${esc(n >= o.n ? t("Order filled!") : orderUnit(o))}</small>`;
      return;
    }
    const pr = this.projectRun;
    if (!pr) return;
    const goal = projectGoal(pr), n = projectProgress(pr, { wide: this.wideCount, floors: this.sim.level }), done = n >= goal;
    chip.classList.toggle("done", done);
    chip.innerHTML = `<span>${pr === "flowers" ? "🌷" : "🛝"}</span><b>${n}/${goal}</b><small>${esc(done ? (pr === "flowers" ? t("Flower market ready!") : t("Playground ready!")) : pr === "flowers" ? t("wide floors") : t("floors"))}</small>`;
  }

  /** From the Tycoon: build a tower to add office floors. */
  buildFloors(): void {
    if (this.state !== "menu") return;
    this.start("classic");
  }

  /** The business whose new headquarters this tower is (null for an ordinary tower). */
  private hq: string | null = null;
  private hqNext: string | null = null;
  private evolveTimer = 0;

  /** From the Tycoon: build a business's new headquarters to let it grow a stage. */
  buildHQ(id: string): void {
    if (this.state !== "menu" || !readyStage(this.save, id)) return;
    this.hqNext = id;
    this.start("classic");
  }

  canMove(): boolean { return this.renderer instanceof Renderer3D; }
  onMenu(): boolean { return this.state === "menu" && !this.visiting && !this.moving; }

  startMove(id: string): void {
    if (!(this.renderer instanceof Renderer3D) || this.state !== "menu") return;
    this.tycoon.exitCity();
    const b = CITY.find(c => c.id === id);
    if (!b) return;
    for (const m of ["city"]) if (!$(m).hidden) closeModal($(m));
    this.moving = id;
    this.sound.click();
    document.body.classList.add("placing");
    $("place-title").textContent = t("Move {name}", { name: t(b.name) });
    $("place-sub").textContent = t("Tap a glowing spot on your island");
    $("place-layer").hidden = false;
    this.drawSpots();
  }

  private drawSpots(): void {
    const id = this.moving, r = this.renderer;
    if (!id || !(r instanceof Renderer3D)) return;
    const box = $("place-spots"), targets = moveTargets(this.save, id), here = this.placement()[id];
    if (box.childElementCount !== targets.length + 1) {
      box.innerHTML = "";
      for (const tg of [{ spot: here, other: undefined as string | undefined, cur: true }, ...targets.map(x => ({ ...x, cur: false }))]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `place-spot${tg.cur ? " here" : ""}${tg.other ? " swap" : ""}`;
        btn.dataset.spot = tg.spot;
        const other = tg.other ? CITY.find(c => c.id === tg.other) : null;
        btn.innerHTML = tg.cur ? `<i aria-hidden="true">${withIcons(CITY.find(c => c.id === id)!.icon)}</i>` : other ? `<i aria-hidden="true">${withIcons(other.icon)}</i>` : "";
        btn.setAttribute("aria-label", tg.cur ? t("Here now") : other ? t("Swap with {name}", { name: t(other.name) }) : t("Free spot"));
        if (!tg.cur) btn.addEventListener("click", () => {
          if (!moveBuilding(this.save, id, tg.spot)) return;
          this.persist();
          this.sound.unlock();
          vibrate(this.save.settings.vibrate, [15, 30, 15]);
          burst(btn, 16);
          toast(t("Moved! Your island is rebuilding around it"));
          this.endMove();
        });
        box.appendChild(btn);
      }
    }
    for (const btn of box.querySelectorAll<HTMLElement>(".place-spot")) {
      const sp = BUILD_SPOTS[btn.dataset.spot!];
      const at = sp ? r.screenOf(sp.x, 0.4, sp.z) : null;
      btn.hidden = !at;
      if (at) btn.style.transform = `translate(${at[0]}px, ${at[1]}px)`;
    }
    this.moveLoop = requestAnimationFrame(() => this.drawSpots());
  }

  endMove(): void {
    if (!this.moving) return;
    this.moving = null;
    cancelAnimationFrame(this.moveLoop);
    $("place-layer").hidden = true;
    $("place-spots").innerHTML = "";
    document.body.classList.remove("placing");
    this.refresh(); // back to the business district
  }

  /** The level-up celebration: badge, new title, rewards, and what's next. */
  private showLevelUp(lu: { from: number; to: number; stars: number; crystals: number }): void {
    const ti = titleFor(lu.to), newTitle = ti.min > lu.from;
    const el = $("levelup");
    el.classList.toggle("glow", !!ti.glow);
    el.style.setProperty("--tier", ti.color);
    $("lu-badge").textContent = ti.icon;
    $("lu-level").textContent = String(lu.to);
    $("lu-title").textContent = t(ti.name);
    $("lu-new").hidden = !newTitle;
    $("lu-rewards").innerHTML = [`+${lu.stars} ★`, lu.crystals ? `+${lu.crystals} 💎` : ""].filter(Boolean).map(x => `<span>${x}</span>`).join("")
      + openedBetween(lu.from, lu.to).filter(f => f !== "profile").map(f => `<div class="lu-unlock"><span class="lv-ico">${iconSvg(FEATURE_ICON[f])}</span><span><em>${esc(t("Unlocked!"))}</em><b>${esc(t(FEATURE_NAMES[f]))}</b><small>${esc(t(FEATURE_TEXT[f]))}</small></span></div>`).join("");
    const next = upcoming(lu.to, SHAPES.map(sh => ({ name: sh.name, level: sh.unlock && "level" in sh.unlock ? sh.unlock.level : undefined })));
    // The next new place or mode leads the "Coming up" list.
    const soon = (Object.keys(FEATURE_LEVEL) as Feature[]).filter(f => FEATURE_LEVEL[f] > lu.to).sort((a, b) => FEATURE_LEVEL[a] - FEATURE_LEVEL[b])[0];
    if (soon) next.unshift({ level: FEATURE_LEVEL[soon], icon: "🔒", text: FEATURE_NAMES[soon] });
    next.splice(3);
    $("lu-next").innerHTML = next.length ? `<b>${esc(t("Coming up"))}</b>` + next.map(n => `<div><i>${esc(t("Lv {n}", { n: n.level }))}</i><span>${n.icon} ${esc(t(n.text))}</span></div>`).join("") : "";
    // Confetti in the title's color and friends.
    const box = $("lu-confetti"), colors = [ti.color, "#ff6f9c", "#ffe08a", "#7cf5ff", "#a98bff", "#8ce99a"];
    box.innerHTML = Array.from({ length: this.calmMotion ? 0 : 60 }, (_, i) =>
      `<span style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-duration:${2.2 + (i % 7) * 0.35}s;animation-delay:${(i % 10) * 0.08}s"></span>`).join("");
    el.hidden = false;
    this.sound.unlock();
    setTimeout(() => this.sound.purchase(), 250);
    if (!this.calmMotion) setTimeout(() => fireworks(3, () => this.sound.firework()), 400);
    vibrate(this.save.settings.vibrate, [30, 40, 60]);
    $("lu-ok").focus();
  }

  /** Labels for everything ready to collect: the daily gift, rent, the chest, the VIP gift.
   *  (The weekly league was folded into the weekly tournament: one weekly competition.) */
  private waitingRewards(now: number): string[] {
    const save = this.save, out: string[] = [];
    if (playerStarted(save) && gateOpen(save, "daily") && giftState(save.profile.gift).ready) out.push(t("🎁 Open your daily gift"));
    const rent = isOpen(save, "city") ? rentWaiting(save, now) : 0;
    if (rent >= 1) out.push(t("🏦 Collect {n} ★ of rent", { n: fmt(rent) }));
    if (chestReady(save, now)) out.push(t("🧰 Open today's chest"));
    if (vipClaimReady(save, dayNumber(now))) out.push(t("👑 Collect your VIP gift"));
    return out;
  }

  /** Collects everything at once and shows what came in. */
  /** The daily rewards calendar: the week's seven days, today's waiting to be claimed. */
  private dailyAuto = "";
  showDaily(): void {
    const save = this.save, g = giftState(save.profile.gift);
    if (!g.ready || !playerStarted(save)) return;
    const slot = (g.streak - 1) % DAILY_REWARDS.length, first = g.streak - slot;
    const tile = (i: number, state: string) => {
      const r = dailyReward(save, first + i), big = i === DAILY_REWARDS.length - 1;
      const what = r.advisor ? `🎁<b>${esc(t("Free advisor"))}</b>` : r.gems ? `💎<b>${fmt(r.gems)}</b>` : r.stars ? `★<b>${fmt(r.stars)}</b>` : `<span class="daily-cash">${COIN_SVG}</span><b>${esc(tycoonCoins(r.cash))}</b>`;
      return `<div class="daily-day ${state}${big ? " big" : ""}"><small>${esc(t("Day {n}", { n: i + 1 }))}</small><span class="daily-what">${what}</span>${state === "done" ? `<i class="daily-check">✓</i>` : ""}</div>`;
    };
    const paint = (claimed: boolean) => {
      $("daily-grid").innerHTML = DAILY_REWARDS.map((_, i) => tile(i, i < slot || (claimed && i === slot) ? "done" : i === slot ? "today" : "later")).join("");
    };
    paint(false);
    $("daily-sub").textContent = g.streak > 1 ? t("🔥 {n} days in a row! Come back tomorrow to keep it going.", { n: g.streak }) : t("Come back every day for bigger rewards. Day 7 is the big one!");
    const btn = $("daily-claim") as HTMLButtonElement;
    btn.textContent = t("Claim");
    btn.classList.remove("done");
    btn.onclick = () => {
      if (btn.classList.contains("done")) { closeModal($("daily-rewards")); return; }
      const gift = this.sheets.claimGift();
      if (!gift) { closeModal($("daily-rewards")); return; }
      const r = claimDaily(save, gift.day);
      paint(true);
      const today = $("daily-grid").querySelectorAll<HTMLElement>(".daily-day")[slot];
      today?.classList.add("pop");
      burst(today ?? btn, 22);
      confetti();
      this.sound.coins(); this.sound.unlock();
      vibrate(save.settings.vibrate, [15, 30, 15]);
      if (r.pick) setTimeout(() => toast(t("🎁 Free advisor: choose who joins in Company → Team")), 600);
      const next = dailyReward(save, gift.day + 1);
      $("daily-sub").textContent = t("Tomorrow: {what}. Don't miss it!", { what: next.advisor ? t("a free advisor of your choice") : next.gems ? `${fmt(next.gems)} 💎` : next.stars ? `${fmt(next.stars)} ★` : tycoonCoins(next.cash) });
      btn.textContent = t("See you tomorrow!");
      btn.classList.add("done");
      this.persist();
      this.renderMenu();
    };
    openModal($("daily-rewards"), btn);
  }

  private collectAll(): void {
    this.sound.ensure();
    // Today's gift opens the calendar (the rest is collected after it).
    if (giftState(this.save.profile.gift).ready && playerStarted(this.save) && gateOpen(this.save, "daily")) { this.showDaily(); return; }
    const save = this.save, lines: string[] = [];
    // (The daily gift waits for its calendar, which opens with City Hall level 2.)
    const gift = gateOpen(save, "daily") ? this.sheets.claimGift() : null;
    if (gift) {
      lines.push(t("🎁 Day {day} gift · +{n} ★", { day: gift.day, n: gift.stars }));
      for (const name of gift.trophies) lines.push(t("🏅 Trophy: {name} · +1 ★", { name }));
    }
    $("gift-track").hidden = !gift;
    if (isOpen(save, "city")) {
      const r = collectRent(save);
      if (r) lines.push(t("🏦 Rent · +{n} ★", { n: fmt(r) }));
    }
    const c = claimChest(save);
    if (c) lines.push(t("🧰 Mission chest · +{stars} ★ · +100 pass XP", { stars: c.stars }));
    if (claimVip(save, dayNumber())) lines.push(t("👑 VIP gift · +{n} 💎 · +1 rewind", { n: VIP_DAILY_CRYSTALS }));
    this.persist();
    if (lines.length) {
      const list = $("reward-lines");
      list.replaceChildren(...lines.map((text, i) => {
        const el = document.createElement("div");
        el.className = "reward-line";
        el.style.animationDelay = `${0.08 * i}s`;
        el.textContent = text;
        return el;
      }));
      $("rewards").hidden = false;
      $("rewards-ok").focus();
      this.sound.unlock();
      this.sound.coins();
      vibrate(save.settings.vibrate, [15, 30, 15]);
    }
    this.renderMenu();
  }

  /** One line of news above the play button: a streak at risk, a rival, or the week's event. */
  /** Your place in this week's tournament, always on the home screen: who to pass next
   *  and by how much. Tapping it opens the tournament board. */
  private rankToken = 0;
  private async renderRankLine(now: number): Promise<void> {
    const el = $("rank-line"), token = ++this.rankToken;
    if (this.online.kind !== "global" || this.save.profile.towers < 6 || !isOpen(this.save, "ranks")) { el.hidden = true; return; }
    const board = await this.online.board("week", dayNumber(now), weekIndex(now));
    if (token !== this.rankToken) return;
    // No board (offline, or the server is down): say nothing rather than something wrong.
    if (!board.total && !board.rows.length) { el.hidden = true; return; }
    const me = board.me ?? board.rows.find(r => r.me) ?? null;
    const ahead = me && me.rank > 1 ? board.rows.find(r => r.rank === me.rank - 1) : null;
    el.innerHTML = !me ? t("🏆 Tournament: build a tower to get ranked")
      : me.rank === 1 ? t("👑 <b>#1</b> in this week's tournament!")
      : ahead ? t("🏆 <b>#{rank}</b> this week · {gap} to pass {name}", { rank: fmt(me.rank), gap: fmt(Math.max(1, ahead.value - me.value + 1)), name: esc(displayName(ahead.name)) })
      : t("🏆 <b>#{rank}</b> of {total} this week", { rank: fmt(me.rank), total: fmt(board.total) });
    el.hidden = false;
  }

  private statusToken = 0;
  private async renderStatus(now: number): Promise<void> {
    const el = $("status-line"), save = this.save, token = ++this.statusToken;
    const sv = streakView(save, now);
    let text = "", kind = "";
    if (save.profile.towers >= 1 && sv.atRisk) {
      kind = "risk";
      text = sv.needsFreeze ? t("🧊 Build today: a freeze will save your {n}-day streak", { n: sv.count }) : t("🔥 Build today to keep your {n}-day streak", { n: sv.count });
    } else if (save.profile.towers >= 1 && (this.holidayNow = holidayProgress(save, now)) && !this.holidayNow.done) {
      const hp = this.holidayNow;
      kind = "holiday";
      text = t("{emoji} {name}: {left} towers to a holiday skin", { emoji: hp.h.emoji, name: t(hp.h.name), left: hp.h.towers - hp.towers });
    } else {
      const r = this.online.ready && save.profile.towers >= 1 && isOpen(save, "ranks") ? this.online.rival(dayNumber(now), weekIndex(now)) : null;
      if (r) {
        const who = displayName(this.online.kind === "friends" ? (await this.online.names([r.id]))[r.id] : r.name);
        if (token !== this.statusToken) return;
        kind = "rival";
        text = r.rank === 0 ? t("🏁 {who} leads today's Daily. Your turn!", { who }) : t("⚔️ #{rank} of {of} today · {who} is {gap} ahead", { rank: r.rank, of: r.of, who, gap: fmt(r.gap) });
      } else if (isOpen(save, "daily")) {
        kind = "event";
        // Short enough for one line on small phones; tapping it explains the event.
        text = t("✨ This week: {name} · tap to see", { name: t(eventFor(now).name) });
      }
    }
    el.dataset.kind = kind;
    el.hidden = !text || !$("collect-chip").hidden || !$("menu-challenge").hidden;
    if (!el.hidden) $("install-chip").hidden = true;
    el.textContent = text;
  }

  private statusTap(): void {
    const kind = $("status-line").dataset.kind;
    if (kind === "risk") this.daily.openStreak();
    else if (kind === "rival") this.daily.openRanks();
    else if (kind === "holiday" && this.holidayNow) {
      const hp = this.holidayNow;
      toast(t("{emoji} {name} is on for {days} more days. Build {total} towers to keep the {skin} skin for good.", { emoji: hp.h.emoji, name: t(hp.h.name), days: holidayDaysLeft(hp.h), total: hp.h.towers, skin: t(skinById(hp.h.skin).name) }));
    }
    else if (kind === "event") {
      this.sound.ensure();
      this.sound.click();
      toast(t("{name}: {text}. {time} left, in Classic and Daily towers.", { name: t(eventFor().name), text: t(eventFor().text), time: duration(eventEndsIn()) }));
    }
  }

  /** " · #2 of 5 today" once the leaderboard has this tower. */
  private dailyRank(): string {
    const p = this.online.ready ? this.online.dailyPlace(this.runDay, this.save.daily.best) : null;
    return p && p.of > 1 ? t(" · #{rank} of {of} today", { rank: fmt(p.rank), of: fmt(p.of) }) : "";
  }

  // ---------- Game over ----------

  /** "+1,340 residents" and the city total counting up from before the tower to after. */
  private showCityGain(): void {
    const g = this.cityGain, el = $("over-city");
    el.classList.toggle("first", this.firstPayoff);
    if (this.firstPayoff && g) {
      // The first tower: how many people it actually moved into the city (the population it
      // was awarded), in words, with Zephyr's word on it. Nothing to count up.
      cancelAnimationFrame(this.countTimer);
      el.hidden = false;
      el.classList.add("done");
      const moved = g.people > 0
        ? tn(g.people, "{n} person moved into {city}", "{n} people moved into {city}", { n: fmt(g.people), city: t(CITY_NAME) })
        : t("No one moved into {city} this time", { city: t(CITY_NAME) });
      const zephyr = g.people > 0 ? t("Zephyr: {city}'s first neighbors! Build again and more will follow.", { city: t(CITY_NAME) }) : t("Zephyr: Land a few floors and people will move in.");
      el.innerHTML = `<span class="gain">${esc(moved)}</span><span class="zephyr">${esc(zephyr)}</span>`;
      return;
    }
    el.hidden = !g || g.people <= 0;
    if (!g || g.people <= 0) return;
    const after = g.before + g.people;
    el.innerHTML = `<span class="gain">${esc(t("+{n} residents", { n: fmt(g.people) }))}</span>
      <span class="total">🏙️ ${esc(t(CITY_NAME))} <b>${fmt(g.before)}</b></span>`;
    const num = el.querySelector("b")!;
    cancelAnimationFrame(this.countTimer);
    if (this.peek) { num.textContent = fmt(after); return; }
    const t0 = performance.now(), dur = 1200;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0 - 350) / dur), e = k <= 0 ? 0 : 1 - (1 - k) ** 3;
      num.textContent = fmt(Math.round(g.before + g.people * e));
      if (k < 1) this.countTimer = requestAnimationFrame(step);
      else el.classList.add("done");
    };
    el.classList.remove("done");
    this.countTimer = requestAnimationFrame(step);
  }

  private showOver(): void {
    const save = this.save, sim = this.sim, o = this.outcome!;
    const c = this.challenge, mode = this.mode;
    const won = !!c && sim.goalReached();
    const eyebrow = $("over-eyebrow");
    eyebrow.textContent = c ? (won ? t("Stage complete!") : t("Stage failed"))
      : mode === "zen" ? t("Zen tower") : mode === "daily" ? t("Daily tower #{n}", { n: this.runDay }) : o.newBest ? t("New best!") : t("Tower complete");
    eyebrow.classList.toggle("best", (o.newBest && mode !== "zen") || won);
    // Every tower gets its own name, on a little plaque.
    const plaque = $("over-name");
    plaque.hidden = sim.level < 3 || !!c;
    plaque.textContent = towerName(sim.score, sim.level, this.overDay);
    // A new player's very first tower is a big moment.
    const first = save.profile.towers === 1 && !c && mode !== "zen";
    if (first) { eyebrow.textContent = t("Your first tower!"); eyebrow.classList.add("best"); }
    // Builder levels stay in the background (the town is the goal): a short line on the results
    // card, never a full-screen pop-up. The big level-up moment is kept for the late levels.
    if (o.levelUp && !this.peek && !this.levelShown) {
      this.levelShown = true;
      const lu = o.levelUp;
      if (lu.to >= 20) setTimeout(() => { if (this.state === "over") this.showLevelUp(lu); }, 700);
      else setTimeout(() => toast(t("Builder level {n}! +{s} ★", { n: lu.to, s: lu.stars }) + (lu.crystals ? ` +${lu.crystals} 💎` : "")), 900);
    }
    // A new best is a happy moment: a good time to ask for a store rating.
    if (o.newBest && mode === "classic" && !this.peek) setTimeout(() => askForReview(save.profile.towers), 1800);
    const people = $("over-people");
    people.dataset.n = "0";
    if (this.peek) people.textContent = fmt(sim.score);
    else {
      people.textContent = "0";
      countUp(people, sim.score, 900, fmt);
      if ((o.newBest && mode !== "zen") || won || first) setTimeout(() => {
        if (this.state !== "over") return;
        confetti(people);
        if (first) this.sound.unlock();
        // A new best: fireworks over the city and cheers from below.
        if (o.newBest && mode !== "zen" && !this.calmMotion) { this.sound.cheer(); fireworks(5, () => this.sound.firework()); }
      }, 500);
    }
    $("over-sub").textContent = t("people live in your {m} m tower · {n} floors", { m: sim.meters, n: sim.level });
    $("over-landmark").textContent = c ? (won ? `${"★".repeat(save.journey[c.id] ?? 1)}${"☆".repeat(3 - (save.journey[c.id] ?? 1))}  ${stageName(c.id)}` : stageGoal(c))
      : mode === "daily" ? t("Today's best: {n} people", { n: fmt(o.dailyBest) }) + (o.newBest ? t(" · New all-time best!") : "") + this.dailyRank()
      : sim.lastLandmark >= 0 ? t("Taller than {name}", { name: t(MILESTONES[sim.lastLandmark].name) })
      : mode === "zen" ? t("Zen towers don't count toward bests") : t("Best: {n} people", { n: fmt(save.best) });
    this.showCityGain();
    $("stat-floors").textContent = String(sim.level);
    $("stat-perfect").textContent = String(sim.perfects);
    $("stat-streak").textContent = String(sim.bestStreak);

    const rewards = $("over-rewards");
    rewards.innerHTML = "";
    const lines = this.rewardLines(o);
    for (const l of lines) {
      const el = document.createElement("div");
      el.className = l.cls;
      el.textContent = l.text.replace(/ ([★☆💎⭐])/gu, "\u00a0$1"); // "(+1 ★)" never splits across lines
      rewards.appendChild(el);
    }
    // A new skin is offered, not forced: switching would repaint the tower you just built.
    const fresh = o.newSkin ? skinById(o.newSkin) : null;
    if (fresh && save.skin !== fresh.id) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-secondary try-skin";
      b.innerHTML = `<span class="swatch">${swatchHtml(fresh.swatch ?? fresh.floors)}</span> ${esc(t("Use {name} next time", { name: t(fresh.name) }))}`;
      b.addEventListener("click", () => {
        save.skin = fresh.id;
        this.persist();
        this.sound.click();
        b.disabled = true;
        b.textContent = t("{name} is on for your next tower", { name: t(fresh.name) });
      });
      rewards.appendChild(b);
    }
    // The two biggest things show on the card (new unlocks and skins first); anything else
    // is one tap away behind "+N more".
    const kids = [...rewards.children] as HTMLElement[];
    const rank = (el: HTMLElement) => (el.classList.contains("try-skin") ? 0 : el.classList.contains("new") ? 1 : 2);
    kids.sort((a, b) => rank(a) - rank(b)).forEach(el => rewards.appendChild(el));
    kids.forEach((el, i) => el.classList.toggle("more-line", i >= 2));
    const hiddenN = Math.max(0, kids.length - 2), more = $("over-more");
    more.hidden = !hiddenN;
    more.textContent = t("+{n} more", { n: hiddenN });
    more.setAttribute("aria-expanded", "false");
    rewards.classList.remove("open");
    rewards.hidden = !kids.length;

    const near = $("over-near");
    // The first tower's card names one next target: the Cloudreach plan's next tower goal.
    const goal = this.firstPayoff ? nextTowerGoal(save) : null;
    const nearText = this.firstPayoff ? (goal ? t("Next: {goal}", { goal: t(goal.goal.text, { n: goal.goal.need }) }) + (goal.goal.kind === "height" ? t(" (best {n} m)", { n: goal.have }) : t(" ({n} so far)", { n: goal.have })) : "") : o.near;
    near.hidden = !nearText || !!c;
    near.textContent = nearText;
    $("xp-level").textContent = t("Builder level {n}", { n: o.xp.level });
    $("xp-gain").textContent = `+${o.xp.gained} XP${sim.cfg.xpMultiplier && sim.cfg.xpMultiplier > 1 ? ` (x${sim.cfg.xpMultiplier})` : ""}`;
    // Your title and how close the next one is.
    const pr = save.profile, cur = titleFor(pr.level), nx = nextTitle(pr.level);
    $("title-track").innerHTML = nx
      ? `<span>${cur.icon} ${esc(t(cur.name))}</span><span class="tt-bar"><i style="width:${Math.round(titleProgress(pr.level, pr.xp) * 100)}%"></i></span><span>${nx.icon} ${esc(t(nx.name))}</span>`
      : `<span>${cur.icon} ${esc(t(cur.name))}: ${esc(t("the highest title!"))}</span>`;
    const bar = $("xp-bar");
    bar.style.transition = "none";
    bar.style.width = `${o.xp.startPct * 100}%`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bar.style.transition = "";
      bar.style.width = `${o.xp.endPct * 100}%`;
    }));

    const versus = $("over-versus");
    versus.hidden = !this.friendScore || mode === "zen" || !!c;
    versus.dataset.ok = versus.hidden ? "" : "1";
    if (!versus.hidden) {
      const beat = sim.score > this.friendScore;
      versus.classList.toggle("won", beat);
      const line = beat
        ? t("You beat your friend's {n} people!", { n: fmt(this.friendScore) })
        : t("Your friend's tower: {n} people. {more} more to win.", { n: fmt(this.friendScore), more: fmt(this.friendScore - sim.score + 1) });
      // The friend challenge card: both towers side by side, sent back with a rematch link.
      versus.innerHTML = `<span>${esc(line)}</span><button type="button" class="vs-send" id="vs-send">${esc(t("Send {name} our towers", { name: this.vs?.name || t("your friend") }))}</button>`;
      $("vs-send").addEventListener("click", e => {
        e.stopPropagation();
        const b = e.currentTarget as HTMLButtonElement;
        if (b.disabled) return;
        b.disabled = true;
        this.sound.click();
        void this.sendVersus().finally(() => { b.disabled = false; });
      });
    }
    const next = won ? nextChallenge(save) : undefined;
    const again = $("again"), nb = $("next-challenge");
    again.textContent = c ? t("Try again") : t("Build again");
    // After a won challenge the next one is the main action.
    again.className = `btn ${next ? "btn-secondary" : "btn-primary"}`;
    nb.className = `btn ${next ? "btn-primary" : "btn-secondary"} wide`;
    nb.hidden = !next;
    if (next) nb.textContent = t("Next: {name}", { name: stageName(next.id) });
    // Where this tower's floors went: the main button goes there, and another tower stays
    // one tap away. (Once the loop is known, it's just "Build again".)
    // A new player's first towers: a simpler card (the level bar, extra rewards and sharing
    // come once the loop is known).
    document.body.classList.toggle("simple-results", save.profile.towers <= 3 && mode !== "challenge");
    document.body.classList.toggle("first-payoff", this.firstPayoff);
    const go = $("go-town"), dest = mode === "challenge" || this.firstPayoff ? "" : this.overDest;
    go.hidden = !dest;
    if (dest) {
      go.textContent = dest === "tower" ? t("See my tower in Skyhaven") : dest === "terrace" ? t("Open my café terrace") : dest === "project" ? t("See it in your block") : t("See my café");
      again.className = "btn btn-secondary";
    }
    const cafeEl = $("over-cafe");
    cafeEl.hidden = !this.cafeLine;
    if (this.cafeLine) {
      const c = save.cafe, pr = this.lastProject, bar = c.terrace === 0 || (!!pr && !c.done.includes(pr));
      const pct = c.terrace === 0 ? Math.min(1, c.floors / TERRACE_FLOORS) : pr ? Math.min(1, (pr === "flowers" ? this.wideCount : this.sim.level) / projectGoal(pr)) : 1;
      cafeEl.innerHTML = `<span class="over-cafe-ico">${pr === "flowers" ? "🌷" : pr === "play" ? "🛝" : "☕"}</span><span class="over-cafe-txt"><b>${esc(this.cafeLine)}</b>${bar ? `<i class="over-cafe-bar"><i style="width:${Math.round(pct * 100)}%"></i></i>` : ""}</span>`;
    }
    $("share").hidden = mode === "challenge";
    $("share-video").hidden = mode === "challenge" || !(this.renderer instanceof Renderer3D) || typeof MediaRecorder === "undefined";
    $("over-actions").classList.toggle("single", mode === "challenge");
    this.pickHighlight();
    this.renderCorners();
    const ad = $("ad-double");
    ad.hidden = !(this.towerStars >= 1 && adsReady() && mode !== "challenge");
    ad.textContent = t("🎬 Watch a short ad: double your +{n} ★", { n: this.towerStars });
    $("over").hidden = false;
  }

  /** The results card shows one highlight line, not five: the first that has something to
   *  say, in this order. Your tournament place comes early (it arrives once the server has
   *  checked the tower, so the line can change then). */
  private pickHighlight(): void {
    const order = ["over-versus", "over-landmark-goal", "over-world", "over-near", "over-landmark"];
    const challenge = !!this.challenge;
    let shown = false;
    for (const id of order) {
      // In a stage, its goal line is the landmark element: handled once, as the goal.
      if (id === "over-landmark" && challenge) continue;
      const el = id === "over-landmark-goal" ? (challenge ? $("over-landmark") : null) : $(id);
      if (!el) continue;
      const has = !!el.textContent?.trim() && (id !== "over-world" || el.dataset.ok === "1") && (id !== "over-near" || !challenge) && (id !== "over-versus" || el.dataset.ok === "1");
      el.hidden = shown || !has;
      if (!el.hidden) shown = true;
    }
  }

  /** Groups the outcome into a few short lines so the card stays compact on phones. */
  private rewardLines(o: RunOutcome): { cls: string; text: string }[] {
    const lines: { cls: string; text: string }[] = [];
    const missions = o.rewards.filter(r => r.group === "mission");
    const trophies = o.rewards.filter(r => r.group === "trophy");
    for (const r of o.rewards) {
      if (missions.includes(r) || trophies.includes(r)) continue;
      lines.push({ cls: r.kind === "star" ? "reward star" : r.kind === "pass" ? "reward new" : "reward", text: r.text });
    }
    if (missions.length === 1) lines.push({ cls: "reward star", text: missions[0].text });
    if (missions.length > 1) {
      lines.push({ cls: "reward star", text: t("{n} missions complete (+{stars} ★)", { n: missions.length, stars: missions.reduce((n, r) => n + (r.stars ?? 0), 0) }) });
    }
    if (trophies.length) {
      const names = trophies.map(r => r.name ?? "").join(", ");
      lines.push({ cls: "reward star", text: tn(trophies.length, "Trophy: {names} (+{n} ★)", "Trophies: {names} (+{n} ★)", { names }) });
    }
    if (this.opened.length) {
      lines.push({ cls: "reward new", text: t("New to try: {list}", { list: this.opened.map(f => t(FEATURE_NAMES[f])).join(", ") }) });
    }
    return lines;
  }

  private shareText(): string {
    const sim = this.sim;
    const ms = sim.lastLandmark >= 0 ? t(", taller than {name}", { name: t(MILESTONES[sim.lastLandmark].name) }) : "";
    // The Daily: a grid of colored squares (how each floor landed), not the tower itself,
    // so it spoils nothing for friends who haven't played today's yet.
    if (this.mode === "daily") return [
      t("{game} Daily #{day} · {m} m", { day: this.runDay, m: sim.meters }),
      ...dropGrid(this.drops),
      t("🔥 Best streak {s} · 🏢 {n} people", { s: bestRun(this.drops), n: fmt(sim.score) }),
      t("🟩 perfect 🟨 wide 🟧 trimmed. Can you beat it today?"),
    ].join("\n");
    // (Skyrise: and the sky layer it reached, once it's above the clouds.)
    const k = HAS_CITY ? 0 : layerForMeters(sim.meters);
    const up = k > 0 ? t(", up in the {name}", { name: t(SKY_LAYERS[k].name) }) : "";
    return t("My {game} tower is {m} m tall{landmark}, with {n} people living in it. Can you build a bigger one?", { m: sim.meters, landmark: ms + up, n: fmt(sim.score) });
  }

  /** Records a short clip of the finished tower and opens the share sheet with it. */
  private async shareVideo(): Promise<void> {
    if (this.video || !(this.renderer instanceof Renderer3D) || typeof MediaRecorder === "undefined") return;
    const mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(m => MediaRecorder.isTypeSupported(m));
    if (!mime) { toast(t("Videos can't be recorded on this device")); return; }
    this.sound.click();
    const view = this.renderer.view, W = 720, H = Math.min(1280, Math.round(720 * view.H / view.W / 2) * 2);
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 5_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<void>(r => { rec.onstop = () => r(); });
    const badge = document.createElement("div");
    badge.className = "rec-badge";
    badge.textContent = t("● Recording your tower…");
    document.body.append(badge);
    document.body.classList.add("recording");
    this.video = { t: 0, rec, ctx, canvas };
    try {
      rec.start(250);
      await done;
    } catch {
      toast(t("Videos can't be recorded on this device"));
      return;
    } finally {
      // Always back to normal, even if the recorder failed.
      this.video = null;
      badge.remove();
      document.body.classList.remove("recording");
    }
    const blob = new Blob(chunks, { type: mime.split(";")[0] });
    const ext = mime.startsWith("video/mp4") ? "mp4" : "webm", name = `skyrise-tower.${ext}`;
    const text = this.shareText();
    if (await nativeShare(text, blob, name)) return;
    try {
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    // No share sheet: save the file instead.
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    toast(t("Your video was saved"));
  }

  /** One frame of the video clip: the 3D scene, the effects on top, and the score. */
  private paintVideoFrame(): void {
    const v = this.video!, r = this.renderer as Renderer3D, { ctx, canvas } = v, W = canvas.width, H = canvas.height;
    ctx.drawImage(r.glCanvas, 0, 0, W, H);
    ctx.drawImage(this.canvas, 0, 0, W, H);
    // The score and the game's name, like a TV caption.
    const g = ctx.createLinearGradient(0, H * 0.78, 0, H);
    g.addColorStop(0, "rgba(10,12,40,0)");
    g.addColorStop(1, "rgba(10,12,40,0.75)");
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.78, W, H * 0.22);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = `64px "Lilita One", sans-serif`;
    ctx.fillText(fmt(this.sim.score), W / 2, H - 120);
    ctx.font = `800 26px Figtree, sans-serif`;
    ctx.fillText(t("people live in my {m} m tower", { m: this.sim.meters }), W / 2, H - 80);
    ctx.fillStyle = "#ffe08a";
    ctx.font = `30px Bungee, sans-serif`;
    ctx.fillText("SKYRISE", W / 2, H - 32);
  }

  /** Selects the mode a tap on the home screen starts, and says so in the hint. */
  private setHomeMode(mode: "classic" | "daily" | "zen"): void {
    this.homeMode = mode;
    for (const [id, m] of [["classic-btn", "classic"], ["daily-btn", "daily"], ["zen-btn", "zen"]] as const) $(id).setAttribute("aria-checked", String(m === mode));
    $("play-label").textContent = mode === "daily" ? t("Tap to play the Daily")
      : mode === "zen" ? t("Tap to build in Zen") : t("Tap anywhere to build");
  }

  /** Optional rewarded ad after a tower: doubles the stars it earned. */
  private async adDouble(): Promise<void> {
    const btn = $("ad-double") as HTMLButtonElement, n = this.towerStars;
    if (!n || btn.disabled) return;
    btn.disabled = true;
    this.sound.duck(true);
    const ok = await showRewarded("tower");
    this.sound.duck(false);
    btn.disabled = false;
    if (!ok) { toast(t("No reward this time. Try again later.")); return; }
    addStars(this.save, n);
    this.towerStars = 0;
    btn.hidden = true;
    this.persist();
    this.sound.star();
    toast(t("+{n} ★ added. Thanks for watching!", { n }));
    this.renderCorners();
  }

  /** Opens a friend's challenge from a link: their tower becomes the one to beat. */
  private openChallengeLink(link: string): void {
    const id = challengeIdFrom(link);
    if (!id || this.vs?.id === id) return;
    void fetchChallenge(id).then(c => {
      if (!c) return;
      track("challenge_link_opened", {}, false);
      this.vs = c;
      this.friendScore = c.score;
      toast(t("{name} challenges you: beat {n} people!", { name: c.name || t("A friend"), n: fmt(c.score) }));
      if (this.state === "menu") this.renderMenu();
    });
  }

  /** Tells you when friends have tried your shared towers. */
  private async checkTries(): Promise<void> {
    const sent = loadSent();
    if (!sent.ids.length) return;
    const tries = await fetchTries(sent.ids, sent.since);
    if (!tries.length) return;
    sent.since = Math.max(sent.since, ...tries.map(x => x.at));
    storeSent(sent);
    const best = tries.find(x => x.beat) ?? tries[tries.length - 1];
    const who = best.name || t("A friend");
    toast(best.beat
      ? t("🏆 {name} beat your tower with {n} people! Build a taller one?", { name: who, n: fmt(best.score) })
      : t("👻 {name} tried to beat your tower ({n} people). You're still ahead!", { name: who, n: fmt(best.score) }));
  }

  /** Sends a friend the side-by-side card of your tower and theirs, with a rematch link. */
  private async sendVersus(): Promise<void> {
    const sim = this.sim, vs = this.vs;
    const blob = await versusCard(
      { name: this.save.nickname || t("Me"), people: sim.score, floors: sim.level, meters: sim.meters },
      { name: vs?.name || t("My friend"), people: this.friendScore, floors: vs?.floors || undefined, meters: vs?.meters || undefined });
    if (!blob) { toast(t("Couldn't make this card. Try again in a moment.")); return; }
    let url = "";
    if (this.pace.length >= 3) {
      const c = await createChallenge({ name: this.save.nickname, score: sim.score, meters: sim.meters, floors: sim.level, pace: this.pace.slice(0, MAX_GHOST) });
      if (c) { url = c.url; const sent = loadSent(); sent.ids = [...sent.ids, c.id].slice(-20); if (!sent.since) sent.since = Date.now(); storeSent(sent); }
    }
    const text = sim.score > this.friendScore ? t("I beat your tower in {game}! Rematch?") : t("So close! Your tower still wins in {game}. Rematch?");
    await this.sharePicture(blob, url ? `${text} ${url}` : text, "skyrise-versus.jpg", !url);
  }

  private async share(): Promise<void> {
    const sim = this.sim;
    // Zen towers aren't a fair target, so their links carry no score to beat.
    let url = this.site ? (this.mode === "zen" ? this.site : `${this.site}?beat=${sim.score}`) : "";
    // A "beat my tower" link: friends race this tower's ghost, and you hear how they did.
    if (this.mode !== "zen" && this.pace.length >= 3) {
      const c = await createChallenge({ name: this.save.nickname, score: sim.score, meters: sim.meters, floors: sim.level, pace: this.pace.slice(0, MAX_GHOST) });
      if (c) {
        url = c.url;
        const sent = loadSent();
        sent.ids = [...sent.ids, c.id].slice(-20);
        if (!sent.since) sent.since = Date.now();
        storeSent(sent);
      }
    }
    track("share", { kind: "tower", mode: this.mode, link: url.includes("/c/") }, false);
    const text = this.shareText();
    const full = url ? `${text}${this.mode === "daily" ? "\n" : " "}${url}` : text;
    const pic = this.mode === "daily" ? null : this.shareBlob;
    if (await nativeShare(full, pic)) return;
    try {
      if (pic && navigator.canShare) {
        const file = new File([pic], "skyrise.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: full });
          return;
        }
      }
      if (navigator.share) { await navigator.share(url ? { title: GAME_NAME, text, url } : { title: GAME_NAME, text }); return; }
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // the share sheet was closed
    }
    try {
      await navigator.clipboard.writeText(full);
      toast(t("Copied! Paste it to a friend"));
    } catch {
      toast(full);
    }
  }

  // ---------- Frame loop ----------

  private frame(now: number): void {
    // Battery saver: the town draws at 30 frames a second (half the work for the phone).
    // (Smooth graphics do the same while the town is left alone for a couple of seconds:
    // a touch brings back every frame at once.)
    const half = this.state === "menu" && (this.save.settings.saver || (this.low && now - this.touchedAt > 2500));
    if (half && now - this.last < 1000 / 32 && now >= this.last) { requestAnimationFrame(t => this.frame(t)); return; }
    const raw = (now - this.last) / 1000;
    let dt = Math.min(0.05, Math.max(0, raw));
    this.last = now;
    // Passing a landmark slows the world for a moment, then eases back to full speed.
    if (this.slowmo > 0) {
      this.slowmo = Math.max(0, this.slowmo - dt);
      dt *= 0.3 + 0.7 * (1 - this.slowmo / SLOWMO) ** 2;
    }
    if (this.fallCam > 0) {
      this.fallCam = Math.max(0, this.fallCam - Math.min(0.05, Math.max(0, raw)));
      dt *= 0.25 + 0.75 * (1 - this.fallCam / FALL_CAM) ** 3;
    }
    // Auto graphics: if a tower plays below about 50 fps for two checks in a row (one
    // hiccup isn't enough), drop the costly extras one step at a time: a little sharpness
    // first, then smooth mode (no glow or shadows), then a little more sharpness.
    const st = this.save.settings;
    // (The same watch runs in the town, the screen players spend the most time on.)
    const watched = (this.state === "playing" && this.sim.ticks > 240) || (this.state === "menu" && this.tycoon.inCity && !document.body.classList.contains("tabs-open"));
    if (watched && st.quality === "auto" && raw < 0.5 && (!half || st.saver)) {
      this.perf.frames++;
      this.perf.time += raw;
      if (this.perf.time > 3) {
        const fps = this.perf.frames / this.perf.time;
        // (Compared with the best this phone has managed: battery saver caps the screen at
        // 30 fps, and that's not the game struggling.)
        this.perf.best = Math.max(this.perf.best, fps);
        this.perf.bad = slowFrames(fps, this.perf.best) ? this.perf.bad + 1 : 0;
        if (this.perf.bad >= 2) {
          this.perf.bad = 0;
          if (this.shaders) this.autoNoShaders = true;
          else if (this.renderScale > 0.85) { this.renderScale = 0.85; this.resize(); }
          else if (!st.autoLow) { st.autoLow = true; this.persist(); this.resize(); }
          else if (this.renderScale > 0.6) { this.renderScale -= 0.1; this.resize(); }
        }
        this.perf.frames = 0;
        this.perf.time = 0;
      }
    }
    if (this.state === "playing" && raw > 0 && raw < 1) {
      const f = this.frameStats;
      f.n++; f.time += raw;
      if (raw > 1 / 30) f.slow++;
      f.worst = Math.max(f.worst, raw * 1000);
    }
    // While building, glass effects are switched off (blurring the moving scene behind
    // them every frame is costly on iPhones).
    const busy = this.state !== "menu";
    if (busy !== this.bodyBusy) { this.bodyBusy = busy; document.body.classList.toggle("busy", busy); }
    // The next frame is booked first, so one error can never freeze the game for good.
    requestAnimationFrame(t => this.frame(t));
    try {
      this.update(dt);
      this.draw(dt);
      if (this.video) this.paintVideoFrame();
    } catch (e) {
      // Reported (the first time) and the game carries on next frame.
      if (!this.frameErrorShown) { this.frameErrorShown = true; reportError(e); console.error(e); }
    }
  }

  private update(dt: number): void {
    const sim = this.sim;
    // Paused or left during the count-in: hide it (it comes back on resume).
    // It runs on the real clock (always three seconds, however slow the frames), and not
    // while paused.
    const clock = performance.now(), real = Math.min(0.5, (clock - this.countLast) / 1000);
    this.countLast = clock;
    if (this.state !== "playing" && this.countIn > 0 && !$("countin").hidden) { $("countin").hidden = true; this.countShown = 0; }
    if (this.state === "playing" && this.countIn > 0) {
      // The count-in: the tower waits.
      const beat = Math.ceil(this.countIn);
      if (beat !== this.countShown) { this.countShown = beat; this.countBeat(String(beat), ["", "gold", "orange", "pink"][beat] ?? "pink"); }
      this.countIn -= real;
      if (this.countIn <= 0) { this.countIn = 0; this.countBeat(t("BUILD!"), "green", true); }
    } else if (this.state === "playing") {
      // Fixed steps, so the same taps always build the same tower.
      this.stepTime = Math.min(this.stepTime + dt, 0.25);
      while (this.stepTime >= TICK) { sim.step(); this.stepTime -= TICK; }
      // A shrinking floor ticks like a clock, faster and higher as it narrows.
      const sm = sim.mover;
      if (sm?.kind === "shrink") {
        const k = Math.min(1, sm.age / 4), every = 0.42 - k * 0.24;
        if (sm.age - this.lastTick >= every || sm.age < this.lastTick) { this.lastTick = sm.age; this.sound.clockTick(k); }
      }
      // The first tower's "tap now" prompt follows the floor every frame.
      if (this.tutorial) this.updateHint();
      const m = sim.mover;
      // The wind meter shows the gust half a second ahead, so you can see it coming.
      if (m && sim.windFor(m.y) > 0) {
        const ahead = sim.gustAt(m, sim.time + 0.5);
        $("gust").style.transform = `scaleX(${clamp((ahead - 0.45) / 1.1, 0.05, 1).toFixed(3)})`;
        const strong = ahead > 1.25;
        $("wind").classList.toggle("strong", strong);
        const label = strong ? t("Gust coming") : ahead < 0.75 ? t("Calm") : t("Wind");
        if ($("wind-label").textContent !== label) $("wind-label").textContent = label;
      }
    }
    // The "rewind?" countdown waits while you're away (notification shade, a call).
    if (this.state === "rescue" && !this.away) {
      this.rescueLeft -= dt;
      $("countdown").style.transform = `scaleX(${clamp(this.rescueLeft / RESCUE_TIME, 0, 1)})`;
      if (this.rescueLeft <= 0) this.endFromRescue();
    }
    const active = this.state === "playing" || this.state === "paused" || this.state === "rescue";
    this.sound.intensity = active ? 1 + (sim.level >= 12 ? 1 : 0) + (sim.combo >= 5 ? 1 : 0) : 0;
    // Ambience follows the camera: city and birds near the ground, wind higher up.
    const lvl = this.state === "over" || this.state === "menu" ? 0 : sim.level;
    this.sound.setSong(currentTheme(this.save).id);
    // Over the town: its own street life, livelier the more people live there.
    const inTown = this.state === "menu" && this.tycoon.inCity && !document.body.classList.contains("tabs-open");
    if (inTown) this.sound.townMood(citySeason(), this.renderer.weather.kind);
    this.sound.townLife(inTown ? this.tycoon.townBusy() : 0, nightAt(Math.max(sim.stack.length, clockSky())), inTown);
    this.sound.ambience(clamp(lvl / 60, 0, 1), nightAt(Math.max(sim.stack.length, clockSky())), sim.mover ? sim.windFor(sim.mover.y) : 0, active);

    const shot: Shot = this.state === "menu" ? "menu" : this.state === "over" && this.fallCam <= 0 ? "over" : "play";
    if (this.video && this.renderer instanceof Renderer3D) {
      // Recording the video clip: the camera flies up the tower, then pulls back.
      this.video.t += dt / VIDEO_SECONDS;
      this.renderer.cinematic(Math.min(1, this.video.t), sim.level);
      if (this.video.t >= 1.15 && this.video.rec.state === "recording") this.video.rec.stop();
    } else {
      // Past the last landmark there's nothing left beside the tower: keep it centered.
      const top = sim.top, pastAll = landmarkIndex(sim.meters) >= MILESTONES.length - 1;
      const follow = shot === "play" && pastAll ? (top.x0 + top.x1) / 2 - (top.z0 + top.z1) / 2 : 0;
      this.renderer.camera(dt, shot, sim.level, this.peek, follow);
    }

    if (this.state === "over" && !this.overReady) {
      this.overTimer -= dt;
      if (this.overTimer <= 0) {
        this.overReady = true;
        this.renderer.fx.debris = []; // keep the fallen floor out of the share picture
        this.renderer.fx.popups = []; // and no "PERFECT" labels floating over the card
        this.showOver();
        this.shareTimer = 1.2;
      }
    }
    if (this.shareTimer > 0) {
      this.shareTimer -= dt;
      // Captured right after the next frame is drawn, while the shader output is still there.
      if (this.shareTimer <= 0 && this.state === "over") this.captureShare = true;
    }
    this.renderer.fx.update(dt);
  }

  private city(): NonNullable<App["cityView"]> {
    const save = this.save, v = this.visiting;
    if (v) {
      // A friend's island: their towers, nothing floating around it.
      this.cityView ??= { theme: v.theme, skyline: v.skyline.map(x => ({ ...x, d: v.theme })), districts: [] };
      return this.cityView;
    }
    const here = currentTheme(save).id;
    if (!this.cityView || this.cityView.theme !== here) {
      this.cityView = {
        theme: here,
        skyline: districtTowers(save, here),
        districts: DISTRICTS.filter(d => d.id !== here && districtTowers(save, d.id).length).map(d => ({ theme: d, towers: districtTowers(save, d.id) })),
      };
    }
    return this.cityView;
  }

  /** Skyhaven Inc.'s lots for the 3D business district (the same list until one changes). */
  private bizCache: { key: string; list: BizLot[] } = { key: "", list: [] };
  private bizView(): BizLot[] {
    // (Nothing in the town changes while a tower is being built: skip the work each frame.)
    if (this.state === "playing" && this.bizCache.key) return this.bizCache.list;
    const s = this.save, lots: BizLot[] = BUSINESSES.map((b, i) => ({
      ...((c: [string, string]) => ({ c: c[0], c2: c[1] }))(bizColors(s, b.id, b.color as [string, string])),
      id: b.id, s: stageNow(s, b.id),
      state: (s.tycoon.levels[b.id] ?? 0) > 0 ? "open" : unlockedBusiness(s, i) ? "lease" : "locked",
      ready: (s.tycoon.levels[b.id] ?? 0) > 0 && readyStage(s, b.id) > 0,
    }));
    const key = JSON.stringify(lots);
    if (key !== this.bizCache.key) this.bizCache = { key, list: lots };
    return this.bizCache.list;
  }

  /** The camera is over the business district (the Tycoon city is open). */
  private bizFocus = false;
  canCity(): boolean { return HAS_CITY && this.renderer instanceof Renderer3D && !this.visiting; }
  setBizFocus(on: boolean): void { this.bizFocus = on; }
  openStory(): void {
    if (this.hallParty) return;
    this.sound.click();
    // A City Hall level-up: its own celebration at the hall (see hallLevelUp).
    if (hallUpgradeReady(this.save)) { this.hallLevelUp(); return; }
    // The story is told: the finale once, then the "city complete" card and the new island.
    if (HAS_CITY && cityComplete(this.save)) {
      if (finaleRunning()) return;
      if (!this.save.isle?.seen) runFinale(this.finaleHost()); else openComplete(this.finaleHost());
      return;
    }
    openMayor(this.save, () => this.persist(), () => { this.sound.purchase(); window.setTimeout(() => this.sound.firework(), 500); }, () => this.refresh());
  }

  /** The finale and the new island (ui/finale.ts). */
  private finaleHost(): FinaleHost {
    return {
      save: this.save, sound: this.sound,
      persist: () => this.persist(), refresh: () => this.refresh(),
      parade: ms => { if (this.canCity()) this.tycoon.finaleParade(ms); },
      afterIsland: () => { this.hallQuietUntil = Date.now() + 15000; this.tycoon.render(); this.refresh(); },
    };
  }

  // ---------- The City Hall's level-up ----------
  /** The level (and rank) the town still shows while the celebration hasn't swapped the hall. */
  private hallHold: { hall: number; rank: number } | null = null;
  private hallParty = false;
  /** Until when the screen stays quiet after the level-up's card (no pop-ups, no notes). */
  private hallQuietUntil = 0;
  hallBusy(): boolean { return this.hallParty || Date.now() < this.hallQuietUntil; }
  /** The City Hall goes up a level: the camera flies to the hall with the buttons out of the
   *  way, the old building sinks into a cloud of dust and the new one rises in its place, then
   *  confetti, fireworks and a fanfare, and one card with the new title, the reward, what
   *  opens and the next goals. (With reduced motion: a fade instead of the flight.) The
   *  reward is claimed (and saved) first, so closing the game half way loses nothing, and a
   *  second tap can't claim it twice. */
  hallLevelUp(): void {
    const s = this.save;
    if (this.hallParty || !hallUpgradeReady(s)) return;
    const from = hallLevel(s), rankFrom = townRank(s), lv = from + 1;
    const r = claimChapter(s);
    if (!r) return;
    this.tycoon.rankQuiet();
    this.persist();
    track("hall_level", { level: lv }, false);
    trackFunnel(hallLevel(s), false);
    this.hallParty = true;
    this.hallHold = { hall: from, rank: rankFrom };
    this.tycoon.partyStart();
    document.body.classList.add("hall-party");
    const r3 = this.renderer instanceof Renderer3D ? this.renderer : null;
    const fly = !this.calmMotion && !!r3 && this.canCity() && this.visitLandmark(-4, 600000);
    const swap = () => { this.hallHold = null; this.refresh(); };
    const cheer = () => {
      this.sound.win(); this.sound.cheer();
      vibrate(s.settings.vibrate, [20, 40, 20, 40, 30]);
      fireworks(5, () => this.sound.firework());
      confetti();
    };
    const card = () => {
      document.body.classList.remove("hall-party");
      hallReward(s, lv, r, () => {
        if (fly) this.visitLandmark(-4, 1);
        this.hallParty = false;
        this.hallQuietUntil = Date.now() + 15000;
        this.persist();
        this.refresh();
        // (The last level: the finale follows the card.)
        if (HAS_CITY && cityComplete(s) && !s.isle?.seen) window.setTimeout(() => runFinale(this.finaleHost()), 700);
        // (A good moment to offer reminders: once, after the first level-up.)
        else if (HAS_CITY) window.setTimeout(() => offerRemindersSoon(s), 1500);
      }, () => this.tycoon.shareMyCity("hall"));
      this.persist();
      this.cityScores();
    };
    let fade: HTMLElement | null = null;
    const steps: [number, () => void][] = fly ? [
      [0, () => this.sound.whoosh()],
      [1300, () => { r3!.hallSink(800); this.sound.thunder(); vibrate(s.settings.vibrate, [40]); }],
      [2150, swap],
      [3250, () => { cheer(); this.sound.tada(); }],
      [3500, () => { hallBanner(lv, s.cityName, t(hallTitle(lv))); try { saveMemory(townRank(s), this.townPicture()); } catch { /* no picture */ } }],
      [4300, () => { r3!.hallCheer(false); fireworks(3, () => this.sound.firework()); }],
      [5700, card],
    ] : [
      // Reduced motion (or no 3D town): a gentle fade, the new hall, the fanfare, the card.
      [0, () => { fade = document.createElement("div"); fade.className = "hall-fade"; document.body.appendChild(fade); requestAnimationFrame(() => fade?.classList.add("on")); }],
      [700, swap],
      [900, () => { fade?.classList.remove("on"); this.sound.win(); vibrate(s.settings.vibrate, [20, 40, 20]); }],
      [1700, () => { fade?.remove(); card(); }],
    ];
    // (Run off the clock rather than timers, so a frozen clock freezes the whole moment.)
    const t0 = performance.now();
    let next = 0;
    const timer = window.setInterval(() => {
      const el = performance.now() - t0;
      while (next < steps.length && el >= steps[next][0]) steps[next++][1]();
      if (next >= steps.length) window.clearInterval(timer);
    }, 40);
  }
  bizResident(): [number, number] | null { return this.renderer instanceof Renderer3D ? this.renderer.bizResident() : null; }
  bizPan(dx: number, dy: number): void { if (this.renderer instanceof Renderer3D) this.renderer.bizPan(dx, dy); }
  bizZoom(f: number): void { if (this.renderer instanceof Renderer3D) this.renderer.bizZoom(f); }
  bizZoomNow(): number { return this.renderer instanceof Renderer3D ? this.renderer.bizZoomNow() : 1; }
  bizPanEnd(): void { if (this.renderer instanceof Renderer3D) this.renderer.bizPanEnd(); }
  bizHold(): void { if (this.renderer instanceof Renderer3D) this.renderer.bizHold(); }
  paradeStart(theme?: "holiday" | "party"): void { if (this.renderer instanceof Renderer3D) this.renderer.startParade(theme); }
  paradeWatch(ms: number): void { if (this.renderer instanceof Renderer3D) this.renderer.watchParade(ms); }
  paradeHit(x: number, y: number): number { return this.renderer instanceof Renderer3D ? this.renderer.paradeHit(x, y) : -1; }
  bigView(): Renderer3D | null { return this.renderer instanceof Renderer3D ? this.renderer : null; }
  /** The storm's rain (a big town event): the town's weather is rain until then. */
  private stormUntil = 0;
  bigRain(ms: number): void { this.stormUntil = Date.now() + ms; this.townWeather(); window.setTimeout(() => this.townWeather(), ms + 100); }
  visitLandmark(rank: number, ms: number): boolean { return this.renderer instanceof Renderer3D ? this.renderer.visitLandmark(rank, ms) : false; }
  camGliding(): boolean { return this.renderer instanceof Renderer3D && this.renderer.camGliding(); }
  weatherNow(): string { return this.renderer.weather.kind; }
  bizTalk(k: number): void { if (this.renderer instanceof Renderer3D) this.renderer.bizTalk(k); }
  bizDesigns(): string[] { return this.renderer instanceof Renderer3D ? this.renderer.bizDesigns() : []; }
  townShot(): HTMLCanvasElement | null { return this.renderer instanceof Renderer3D ? this.renderer.output : null; }
  /** A small picture of the town as it looks right now (for the scrapbook's memories). */
  townPicture(): string | null {
    if (!(this.renderer instanceof Renderer3D)) return null;
    try {
      const src = this.renderer.output, w = 480, h = 600, c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d")!;
      // The middle of the screen, 4:5 (above the bottom bar, below the top row).
      const sh = Math.min(src.height * 0.72, (src.width * h) / w), sw = (sh * w) / h;
      g.drawImage(src, (src.width - sw) / 2, src.height * 0.1, sw, sh, 0, 0, w, h);
      return c.toDataURL("image/jpeg", 0.72);
    } catch { return null; }
  }
  /** Shares a picture (the native share sheet, the browser's, or a download). */
  async sharePicture(blob: Blob, text: string, name = HAS_CITY ? "skyrise-skyhaven.jpg" : "skyrise-cloudreach.jpg", addSite = true): Promise<void> {
    const full = this.site && addSite ? `${text} ${this.site}` : text;
    track("share", { kind: name.replace(/^skyrise-?|\.\w+$/g, "") || "picture" }, false);
    if (await nativeShare(full, blob, name)) return;
    try {
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: full }); return; }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    // (The picture is saved; the words and link go to the clipboard so they aren't lost.)
    try { await navigator.clipboard.writeText(full); toast(t("Picture saved, and the link is copied")); } catch { toast(t("Your picture was saved")); }
  }
  bizHomes(): string[] { return this.renderer instanceof Renderer3D ? this.renderer.bizHomes() : []; }
  bizSights(): { kind: string; key: string }[] { return this.renderer instanceof Renderer3D ? this.renderer.bizSights() : []; }
  bizScreen(i: number, height: number): { base: [number, number]; top: [number, number] } | null {
    return this.renderer instanceof Renderer3D ? this.renderer.bizScreen(i, height) : null;
  }
  bizPulse(id: string, kind: "buy" | "speed" | "hire" | "first"): void { if (this.renderer instanceof Renderer3D) this.renderer.bizPulse(id, kind); }

  /** While a full menu covers the town, it's drawn a few times a second instead of every
   *  frame: nothing behind the sheet needs to be smooth, and the phone stays cool. */
  private coveredWait = 0;
  private coveredAt = 0;
  private draw(dt: number): void {
    const save = this.save;
    // (Only once the sheet has finished sliding in: while it fades in, the town still shows
    // through it and must keep moving smoothly, or it jumps.)
    const covered = this.state === "menu" && document.body.classList.contains("tabs-open");
    if (covered && !this.coveredAt) this.coveredAt = performance.now();
    if (!covered) this.coveredAt = 0;
    if (covered && performance.now() - this.coveredAt > 600) {
      this.coveredWait += dt;
      if (this.coveredWait < 0.25) return;
      dt = this.coveredWait;
    }
    this.coveredWait = 0;
    this.renderer.draw(dt, {
      sim: this.sim,
      shot: this.state === "menu" ? "menu" : this.state === "over" && this.fallCam <= 0 ? "over" : "play",
      showMover: this.state === "playing" || this.state === "paused",
      // A finished tower keeps the skin it was built in.
      skin: skinById(this.state === "over" && this.builtSkin ? this.builtSkin : save.skin),
      skyline: this.city().skyline,
      districts: this.city().districts,
      home: HAS_CITY || this.state !== "menu" ? null : bestTower(this.city().skyline),
      // (Skyrise never shows the business town: it isn't built at all, which saves its
      // startup work and memory.)
      bizLots: this.visitTown ? this.visitTown.lots : this.visiting || !HAS_CITY ? NO_LOTS : this.bizView(),
      bizCafe: this.visitTown ? this.visitTown.cafe : this.visiting ? null : this.bizCafe(),
      bizLive: this.tycoon.liveState(),
      bizFocus: this.bizFocus && this.state === "menu",
      bizCard: this.tycoon.cardOpen,
      tint: holidayAt()?.tint ?? null,
      fever: this.state === "playing" && this.sim.feverLeft > 0,
      shape: this.state === "over" && this.builtShape ? shapeById(this.builtShape) : currentShape(save),
      theme: this.visiting ? ISLAND_THEMES.find(x => x.id === this.visiting!.theme) ?? currentTheme(save) : currentTheme(save),
      islandLevel: this.visiting ? this.visiting.islandLevel : islandLevel(save),
      guide: this.tutorial && this.mode !== "zen" && this.sim.stack.length <= 4,
      low: this.low,
      shaders: this.shaders,
      bestFloors: this.mode === "zen" ? 0 : Math.round(this.save.bestMeters / 5),
      city: this.visiting ? this.visiting.city : save.city,
      place: this.visiting ? this.visiting.place : this.placement(),
      hudBottom: this.state === "playing" || this.state === "paused" ? this.hudBottom : 0,
      ghost: this.ghost && (this.state === "playing" || this.state === "paused")
        ? { floors: ghostFloors(this.ghost.pace, this.sim.ticks), total: this.ghost.pace.length, name: this.ghost.name } : null,
    });
    if (this.captureShare) {
      this.captureShare = false;
      const sim = this.sim, tag = this.mode === "daily" ? t("Daily #{n}", { n: this.runDay }) : "", forSim = sim;
      void makeShareImage(this.renderer.output, this.renderer.view, {
        score: sim.score, meters: sim.meters, floors: sim.level, landmark: sim.lastLandmark, tag,
      }).then(b => { if (this.sim === forSim) this.shareBlob = b; }); // not if a new tower started meanwhile
    }
  }
}
