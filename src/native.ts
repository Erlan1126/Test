// The phone apps (App Store and Google Play) run this same game inside Capacitor. This file
// holds everything that only applies there: real haptics, the Android back button, daily
// reminder notifications, the system share sheet and a backup copy of the save. On the
// website every function here quietly does nothing, so the game code can call them freely.
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Preferences } from "@capacitor/preferences";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";
import { GAME_NAME } from "./edition";
import { StatusBar } from "@capacitor/status-bar";
import { InAppReview } from "@capacitor-community/in-app-review";
import { t } from "./i18n";

export const isNative = (): boolean => Capacitor.isNativePlatform();
export const platform = (): "ios" | "android" | "web" => Capacitor.getPlatform() as "ios" | "android" | "web";

/** Hides the status bar and the splash screen once the game has drawn its first frame. */
export function nativeReady(): void {
  if (!isNative()) return;
  void StatusBar.hide().catch(() => {});
  void SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {});
}

// ---------- Haptics ----------

export type Buzz = "tap" | "land" | "perfect" | "success" | "fail";

/** A short haptic. Returns false on the website, where the caller falls back to vibrate(). */
export function haptic(kind: Buzz): boolean {
  if (!isNative()) return false;
  const go = kind === "tap" ? Haptics.impact({ style: ImpactStyle.Light })
    : kind === "land" ? Haptics.impact({ style: ImpactStyle.Medium })
    : kind === "perfect" ? Haptics.impact({ style: ImpactStyle.Heavy })
    : Haptics.notification({ type: kind === "success" ? NotificationType.Success : NotificationType.Error });
  void go.catch(() => {});
  return true;
}

// ---------- Android back button ----------

/** `handler` returns true when it used the press (closed a sheet, paused, went back). */
export function onBackButton(handler: () => boolean): void {
  if (platform() !== "android") return;
  void CapApp.addListener("backButton", () => { if (!handler()) void CapApp.minimizeApp().catch(() => CapApp.exitApp()); });
}

// ---------- Links into the app ----------

/** Calls `cb` with a skyrise:// link that opened the app (at launch or while running). */
export function onOpenUrl(cb: (url: string) => void): void {
  if (!isNative()) return;
  void CapApp.addListener("appUrlOpen", e => cb(e.url));
  void CapApp.getLaunchUrl().then(r => { if (r?.url) cb(r.url); }).catch(() => {});
}

// ---------- Share ----------

/** The system share sheet. Returns false when it isn't available (the website uses its own). */
export async function nativeShare(text: string, image: Blob | null, fileName = "skyrise-share.png"): Promise<boolean> {
  if (!isNative()) return false;
  try {
    let files: string[] | undefined;
    if (image) {
      // The share sheet needs a real file, so the picture goes to the app's cache first.
      const data = await blobToBase64(image);
      const saved = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
      files = [saved.uri];
    }
    await Share.share({ title: GAME_NAME, text, files });
  } catch (e) {
    // Closing the share sheet counts as handled.
    if (!/cancel/i.test(String((e as Error)?.message ?? e))) return false;
  }
  return true;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

// ---------- Daily reminders ----------

const REMINDER_KEY = "skyrise.reminder";
const REMINDER_IDS = [101, 102, 103];

/** The reminder time ("19:00") or "" when reminders are off. Kept apart from the save. */
export function reminderTime(): string {
  try { return localStorage.getItem(REMINDER_KEY) ?? ""; } catch { return ""; }
}

/** Turns daily reminders on at `time` (asking for permission), or off with "". */
export async function setReminder(time: string, info: ReminderInfo): Promise<"on" | "off" | "denied"> {
  if (time) {
    const perm = await LocalNotifications.requestPermissions().catch(() => ({ display: "denied" }));
    if (perm.display !== "granted") return "denied";
  }
  try { if (time) localStorage.setItem(REMINDER_KEY, time); else localStorage.removeItem(REMINDER_KEY); } catch { /* storage off */ }
  await scheduleReminders(info);
  return time ? "on" : "off";
}

export interface ReminderInfo {
  doneToday: boolean;
  streak: number;
  rentFull: boolean;
  /** When the rent box fills up (ms), if it's still filling. */
  rentFullAt?: number;
  /** When the Tycoon managers' vault fills up (they stop earning while away). */
  vaultFullAt?: number;
  /** A holiday event's last day: its name and skin, if the skin isn't earned yet. */
  holidayEnds?: { at: number; name: string; skin: string };
  /** When the next city build finishes (ms). */
  buildDoneAt?: number;
  /** The weekly city event's end (ms), while its reward isn't won yet. */
  eventEndsAt?: number;
  /** The city game (not the tower game): city wording for the daily reminder. */
  city?: boolean;
  /** Buildaroo: the weekend fireworks show (Friday evening's reminder). */
  fireworks?: boolean;
  /** Buildaroo: the Season Pass's end (ms) while rewards are still to win, and the season's name. */
  seasonEnds?: { at: number; name: string };
  /** Buildaroo: close to the next population milestone (how many more people, and the mark). */
  milestone?: { left: number; at: number };
  /** Buildaroo: the daily spin wheel is open (tomorrow's free spin). */
  spin?: boolean;
}

const EXTRA_IDS = [104, 105, 106, 107, 108, 109, 110, 111, 112];

/**
 * Plans the next three reminders. Today's is skipped once today's tower is built, so a
 * reminder only shows up on days the player hasn't played yet. Called whenever the app
 * goes to the background and after each tower.
 */
export async function scheduleReminders(info: ReminderInfo): Promise<void> {
  if (!isNative()) return;
  try {
    await LocalNotifications.cancel({ notifications: [...REMINDER_IDS, ...EXTRA_IDS].map(id => ({ id })) });
    const time = reminderTime();
    if (!time) return;
    const [hh, mm] = time.split(":").map(Number);
    const now = Date.now();
    const notifications = [];
    for (let day = 0, n = 0; n < REMINDER_IDS.length && day < 4; day++) {
      if (day === 0 && info.doneToday) continue;
      const at = new Date();
      at.setDate(at.getDate() + day);
      at.setHours(Number.isFinite(hh) ? hh : 19, Number.isFinite(mm) ? mm : 0, 0, 0);
      if (at.getTime() <= now + 60_000) continue;
      const first = n === 0;
      notifications.push({
        id: REMINDER_IDS[n++],
        title: info.city ? t("🏙️ Skyhaven is waiting") : first && info.streak > 0 ? t("🔥 Keep your {n}-day streak going", { n: info.streak }) : t("🏙️ Your skyline is waiting"),
        body: info.city ? t("Your daily gift is ready, and your businesses have been busy. Come and collect!")
          : first && info.rentFull ? t("Your rent is ready to collect, and today's tower is waiting.")
          : t("Today's daily tower and missions are ready. One quick tower?"),
        schedule: { at, allowWhileIdle: true },
      });
    }
    // Rent filling up, at a sensible hour (not at night).
    if (info.rentFullAt && info.rentFullAt > now + 60_000) {
      const at = new Date(info.rentFullAt), h = at.getHours();
      if (h < 9) at.setHours(9, 0, 0, 0); else if (h >= 22) { at.setDate(at.getDate() + 1); at.setHours(9, 0, 0, 0); }
      notifications.push({ id: 104, title: t("🏙️ Your rent box is full"), body: t("Collect it before it stops filling up."), schedule: { at, allowWhileIdle: true } });
    }
    // The managers' vault is full (again only at a sensible hour).
    if (info.vaultFullAt && info.vaultFullAt > now + 60_000) {
      const at = new Date(info.vaultFullAt), h = at.getHours();
      if (h < 9) at.setHours(9, 0, 0, 0); else if (h >= 22) { at.setDate(at.getDate() + 1); at.setHours(9, 0, 0, 0); }
      notifications.push({ id: 106, title: t("💰 Your managers' vault is full"), body: t("Skyhaven Inc. stopped earning. Collect your cash and keep growing!"), schedule: { at, allowWhileIdle: true } });
    }
    // A build finished (never at night).
    if (info.buildDoneAt && info.buildDoneAt > now + 30_000) {
      const at = new Date(info.buildDoneAt), h = at.getHours();
      if (h < 8) at.setHours(8, 30, 0, 0); else if (h >= 23) { at.setDate(at.getDate() + 1); at.setHours(8, 30, 0, 0); }
      notifications.push({ id: 107, title: t("🏗️ Your builders are done!"), body: t("A new building is finished in Skyhaven. Come and see it, and start the next one."), schedule: { at, allowWhileIdle: true } });
    }
    // The city event's last evening.
    if (info.eventEndsAt) {
      const at = new Date(info.eventEndsAt - 6 * 3600e3);
      if (at.getTime() > now + 60_000) notifications.push({ id: 108, title: t("⏳ The city event ends tonight"), body: t("A few hours left to win this week's special building."), schedule: { at, allowWhileIdle: true } });
    }
    // The day before a holiday event ends, if its skin isn't earned yet.
    if (info.holidayEnds) {
      const at = new Date(info.holidayEnds.at - 864e5);
      at.setHours(Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0);
      if (at.getTime() > now + 60_000) {
        notifications.push({ id: 105, title: t("⏳ {name} ends tomorrow", { name: info.holidayEnds.name }), body: t("Last chance to earn the {skin} skin.", { skin: info.holidayEnds.skin }), schedule: { at, allowWhileIdle: true } });
      }
    }
    // The weekend fireworks: the coming Friday at 19:30.
    if (info.fireworks) {
      const at = new Date();
      at.setDate(at.getDate() + ((5 - at.getDay() + 7) % 7));
      at.setHours(19, 30, 0, 0);
      if (at.getTime() <= now + 60_000) at.setDate(at.getDate() + 7);
      notifications.push({ id: 109, title: t("🎆 Fireworks over the sea tonight!"), body: t("The weekend show starts after dark. Come and watch over your city."), schedule: { at, allowWhileIdle: true } });
    }
    // Two days before the Season Pass ends.
    if (info.seasonEnds) {
      const at = new Date(info.seasonEnds.at - 2 * 864e5);
      at.setHours(Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0);
      if (at.getTime() > now + 60_000) notifications.push({ id: 110, title: t("🎟️ {name} ends in 2 days", { name: info.seasonEnds.name }), body: t("Season Pass rewards are still waiting for you."), schedule: { at, allowWhileIdle: true } });
    }
    // Almost at the next population milestone: tomorrow at the reminder hour.
    if (info.milestone) {
      const at = new Date();
      at.setDate(at.getDate() + 1);
      at.setHours(Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0);
      notifications.push({ id: 111, title: t("🏙️ Only {n} people to go!", { n: info.milestone.left.toLocaleString() }), body: t("Your city is close to {m} people. Grow a few homes for fireworks and crystals.", { m: info.milestone.at.toLocaleString() }), schedule: { at, allowWhileIdle: true } });
    }
    // Tomorrow's free spin, mid-morning.
    if (info.spin) {
      const at = new Date();
      at.setDate(at.getDate() + 1);
      at.setHours(10, 30, 0, 0);
      notifications.push({ id: 112, title: t("🎡 Your free spin is ready"), body: t("Spin the wheel for cash, Sky Crystals or the jackpot."), schedule: { at, allowWhileIdle: true } });
    }
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  } catch { /* notifications unavailable */ }
}

/** Runs `fn` each time the app goes to the background. */
export function onAppHidden(fn: () => void): void {
  if (!isNative()) return;
  void CapApp.addListener("pause", fn);
}

/** Runs `fn` each time the app comes back from the background. */
export function onAppShown(fn: () => void): void {
  if (!isNative()) return;
  void CapApp.addListener("resume", fn);
}

// ---------- Buildaroo's reminders (planned in logic/notify.ts, worded in ui/reminders.ts) ----------

/** Whether the phone lets the game show notifications ("prompt": not asked yet). */
export async function notifyPermission(): Promise<"granted" | "denied" | "prompt" | "web"> {
  if (!isNative()) return "web";
  try {
    const p = await LocalNotifications.checkPermissions();
    return p.display === "granted" ? "granted" : p.display === "denied" ? "denied" : "prompt";
  } catch { return "denied"; }
}

/** Asks the phone for permission (the system dialog; on Android 13+ the POST_NOTIFICATIONS one). */
export async function askNotifyPermission(): Promise<boolean> {
  if (!isNative()) return false;
  const p = await LocalNotifications.requestPermissions().catch(() => ({ display: "denied" }));
  return p.display === "granted";
}

/** Cancels every reminder waiting on the phone (the tower game's too), then plans `list`. */
export async function replaceNotifications(list: { id: number; title: string; body: string; at: number }[]): Promise<void> {
  if (!isNative()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const ids = new Set([...pending.notifications.map(n => Number(n.id)), ...REMINDER_IDS, ...EXTRA_IDS]);
    await LocalNotifications.cancel({ notifications: [...ids].map(id => ({ id })) });
    if (!list.length || (await notifyPermission()) !== "granted") return;
    // Android 8+: its own "Reminders" channel, so the phone's settings say what it is.
    const android = platform() === "android";
    if (android) await LocalNotifications.createChannel({ id: "reminders", name: t("Reminders"), importance: 3 }).catch(() => {});
    await LocalNotifications.schedule({ notifications: list.map(n => ({ id: n.id, title: n.title, body: n.body, channelId: android ? "reminders" : undefined, schedule: { at: new Date(n.at), allowWhileIdle: true } })) });
  } catch { /* notifications unavailable */ }
}

// ---------- Save backup ----------

// Phones can clear a web view's storage when space runs low, so the apps keep a second
// copy of the save in native storage and restore it if the web copy goes missing.
const BACKUP_KEY = "skyrise.save.backup";

/** Writes the native backup copy now and says whether it worked. */
export async function backupSaveNow(json: string): Promise<boolean> {
  if (!isNative()) return true;
  try { await Preferences.set({ key: BACKUP_KEY, value: json }); return true; } catch { return false; }
}

export function backupSave(json: string): void {
  if (!isNative()) return;
  void Preferences.set({ key: BACKUP_KEY, value: json }).catch(() => {});
}

/** The backed-up save, if there is one. */
export async function readBackup(): Promise<string | null> {
  if (!isNative()) return null;
  try { return (await Preferences.get({ key: BACKUP_KEY })).value; } catch { return null; }
}

// ---------- Store rating ----------

const REVIEW_KEY = "skyrise.review";

/**
 * Asks for a store rating at a happy moment (a new best). The stores decide whether the
 * card actually shows, and we ask at most once every 90 days, and never in the first towers.
 */
export function askForReview(towers: number): void {
  askForReviewIf(towers >= 8);
}

/** The same rating card at a happy moment of the city game, which has no towers: a City Hall
 *  level-up from level 3 on (once every 90 days, like the tower game's). */
export function askForReviewIf(happy: boolean): void {
  if (!isNative() || !happy) return;
  try {
    const last = Number(localStorage.getItem(REVIEW_KEY)) || 0;
    if (Date.now() - last < 90 * 864e5) return;
    localStorage.setItem(REVIEW_KEY, String(Date.now()));
  } catch { return; }
  // A plain import: the one-file build can't load code later (it threw "__VITE_PRELOAD__ is
  // not defined" on phones, so the rating card never showed).
  InAppReview.requestReview().catch(() => {});
}
