// Buildaroo's "come back" reminders on screen: the friendly card that offers them (after the
// first City Hall level-up, never at launch), the Reminders switches in Settings, the words of
// each notification (through t(), a few wordings each), and planning them again each time the
// app goes to the background or comes back. Which ones and when: logic/notify.ts. The phone
// part: native.ts. On the website none of this shows (no notifications there), except with
// ?debug&notify=1 for testing.
import { GAME_NAME } from "../edition";
import { t } from "../i18n";
import { coins } from "../data/tycoon";
import { contestWeek } from "../logic/contest";
import { gateOpen, remindersOpen } from "../logic/gates";
import {
  defaultPrefs, firstSession, normalizePrefs, noteSession, planNotices,
  type NotifyKind, type NotifyPrefs, type PlannedNotice,
} from "../logic/notify";
import { giftState, dayKey } from "../logic/rules";
import type { SaveData } from "../logic/save";
import { stageEnds, stageNow } from "../logic/skytower";
import { businessById, hallLevel, offlineHours, tick } from "../logic/tycoon";
import { askNotifyPermission, isNative, notifyPermission, onAppHidden, onAppShown, replaceNotifications } from "../native";
import { contestStanding } from "./contest";
import { $, closeModal, esc, openModal, toast } from "./dom";
import { popupFree } from "./popupqueue";

const KEY = "buildaroo.reminders";

/** ?debug&notify=1: the card and the switches show on the website too (for testing). */
export function remindersDebug(): boolean {
  try { const q = new URLSearchParams(location.search); return q.has("debug") && q.get("notify") === "1"; } catch { return false; }
}
const available = (): boolean => isNative() || remindersDebug();

export function loadPrefs(): NotifyPrefs {
  try { return normalizePrefs(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return defaultPrefs(); }
}
function savePrefs(p: NotifyPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage off */ }
}

// ---------- The plan for a save ----------

/** What logic/notify.ts needs to know, read from the save (and the contest board last seen). */
export function planFor(s: SaveData, prefs: NotifyPrefs, now = Date.now(), foreground = false): PlannedNotice[] {
  const ty = s.tycoon;
  // The vault: each managed business stops earning `offlineHours` after its last sale, so it's
  // full when the last one stops. What it holds then: the same sum the welcome-back card pays.
  let vault: { at: number; amount: number } | undefined;
  const starts = ty.managers.map(id => ty.runs[id]).filter((x): x is number => typeof x === "number" && x > 0);
  if (starts.length) {
    const at = Math.max(now, ...starts) + offlineHours(s, now) * 3600e3;
    let amount = 0;
    try { amount = tick(structuredClone(s), at); } catch { amount = 0; }
    vault = { at, amount };
  }
  const g = s.profile.gift, claimedToday = g.last === dayKey(0, now);
  const alive = claimedToday || g.last === dayKey(-1, now) ? g.streak : 0;
  const ends = stageEnds(s.skytower, now);
  return planNotices({
    now, foreground,
    enabled: prefs.on,
    firstSession: firstSession(prefs),
    off: prefs.off,
    vault,
    builds: (ty.builds ?? []).map(b => ({ at: b.end, kind: b.kind, id: b.id })),
    gift: gateOpen(s, "daily") ? { claimedToday: !giftState(g, now).ready, streak: alive } : undefined,
    // (In the contest: this week's board, as last seen, has the player on it.)
    contest: gateOpen(s, "contest") && contestStanding() ? { endsAt: now + contestWeek(now).endsIn } : undefined,
    tower: gateOpen(s, "tower") && ends > now ? { at: ends, stage: stageNow(s.skytower, now) + 1 } : undefined,
  });
}

/** The words of one reminder. */
export function reminderText(n: PlannedNotice, s: SaveData): { title: string; body: string } {
  const v = n.variant, city = s.cityName || "Skyhaven", d = n.data;
  const pick = (list: (() => string)[]) => list[v % list.length]();
  switch (n.kind) {
    case "vault": {
      const amount = coins(Number(d.amount) || 0);
      return {
        title: pick([() => t("💰 Your vault is full!"), () => t("💰 The vault can't hold any more"), () => t("💰 Cash is piling up in {city}", { city })]),
        body: pick([
          () => t("Your businesses earned {amount} while you were away. The vault is full!", { amount }),
          () => t("{amount} is waiting in your vault. Your managers stop earning until you collect it.", { amount }),
          () => t("Your managers made {amount} for {city}. Collect it so they can keep earning!", { amount, city }),
        ]),
      };
    }
    case "build": {
      const biz = businessById(String(d.id));
      const what = d.kind === "hq" && biz ? t("the {biz} headquarters", { biz: t(biz.name) })
        : d.kind === "home" ? t("a new home") : d.kind === "office" ? t("an office block") : d.kind === "land" ? t("the new land") : t("the job you gave them");
      return {
        title: pick([() => t("🏗️ Your builders are done!"), () => t("🏗️ Construction complete!"), () => t("👷 Hard hats off: it's finished!")]),
        body: pick([
          () => t("Your builders finished {what} in {city}. Come and see it, and start the next one.", { what, city }),
          () => t("Work on {what} is done. Your builders are ready for the next job!", { what }),
          () => t("{city} just got {what}. Your builders are waiting for orders.", { what, city }),
        ]),
      };
    }
    case "gift": {
      const streak = Number(d.streak) || 0;
      return {
        title: streak >= 2
          ? pick([() => t("🔥 Keep your {n}-day streak going", { n: streak }), () => t("🔥 {n} days in a row: make it {m}!", { n: streak, m: streak + 1 }), () => t("🔥 Don't break your {n}-day streak", { n: streak })])
          : pick([() => t("🎁 Your daily gift is ready"), () => t("🎁 A gift is waiting in {city}", { city }), () => t("🎁 Today's reward is here")]),
        body: pick([
          () => t("Open it for today's reward. Day 7 is the big one!"),
          () => t("Pop in for a minute to collect it. Your businesses have been busy too."),
          () => t("Claim it before the day is over, and see what your city earned."),
        ]),
      };
    }
    case "contest": {
      const n = Number(d.hours) || 2;
      return {
        title: pick([() => t("🏆 The weekly contest ends soon"), () => t("🏆 Last call for this week's contest"), () => t("🏆 Final hours of the contest")]),
        body: pick([
          () => t("{n} hours left to grow your city and climb the board for crystals.", { n }),
          () => t("Every new resident counts. A few more homes could win you crystals!"),
          () => t("The board locks in {n} hours. One more push for the crystal prize?", { n }),
        ]),
      };
    }
    case "tower": {
      const n = Number(d.stage) || 1;
      return {
        title: pick([() => t("🌈 Rainbow Tower: stage {n} topped out!", { n }), () => t("🌈 The Rainbow Tower grew!"), () => t("🌈 Topping-out day!")]),
        body: pick([
          () => t("Your builders finished stage {n} of the Rainbow Tower. A reward is waiting at the top!", { n }),
          () => t("Stage {n} is done and the crane is ready. Come and collect your crystals.", { n }),
          () => t("The Rainbow Tower reached a new height. Come and see the view (and your reward)."),
        ]),
      };
    }
  }
}

/** The plan with its words (the phone gets this; ?debug shows it as a list). */
export function reminderList(s: SaveData, now = Date.now(), foreground = false, prefs = loadPrefs()): { id: number; kind: NotifyKind; at: number; title: string; body: string }[] {
  return planFor(s, prefs, now, foreground).map(n => ({ id: n.id, kind: n.kind, at: n.at, ...reminderText(n, s) }));
}

/** Cancels what's waiting on the phone and plans again. */
export function rescheduleReminders(s: SaveData, foreground = false): void {
  if (!isNative()) return;
  void replaceNotifications(remindersOpen(s) ? reminderList(s, Date.now(), foreground) : []);
}

/** Counts sessions and plans the reminders again each time the app goes away or comes back
 *  (while it's open, nothing in the next hour). */
export function startReminders(getSave: () => SaveData): void {
  const p = loadPrefs(), s = getSave();
  // (A player who had a city before reminders came is past the first session.)
  savePrefs(noteSession(p, Date.now(), !p.sessions && hallLevel(s) >= 2));
  onAppHidden(() => { savePrefs({ ...loadPrefs(), seen: Date.now() }); rescheduleReminders(getSave()); });
  onAppShown(() => { savePrefs(noteSession(loadPrefs(), Date.now())); rescheduleReminders(getSave(), true); });
  rescheduleReminders(s, true);
}

// ---------- The friendly card that offers reminders ----------

/** After a City Hall level-up: offers reminders once (when the screen is free again). */
export function offerRemindersSoon(s: SaveData, tries = 60): void {
  if (!available() || !remindersOpen(s)) return;
  const p = loadPrefs();
  if (p.asked || p.on) return;
  if (!popupFree()) { if (tries > 0) window.setTimeout(() => offerRemindersSoon(s, tries - 1), 1000); return; }
  void (async () => {
    // (Already allowed or turned down in the phone's settings: nothing to ask.)
    const perm = await notifyPermission();
    if (perm === "denied") { savePrefs({ ...loadPrefs(), asked: Date.now() }); return; }
    showOffer(s);
  })();
}

function card(): HTMLElement {
  let el = document.getElementById("remind-ask");
  if (el) return el;
  el = document.createElement("div");
  el.id = "remind-ask";
  el.className = "modal";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "remind-title");
  document.body.appendChild(el);
  return el;
}

export function showOffer(s: SaveData): void {
  const el = card();
  savePrefs({ ...loadPrefs(), asked: Date.now() });
  el.innerHTML = `<div class="sheet narrow remind-card">
    <div class="remind-bell" aria-hidden="true">🔔</div>
    <h2 id="remind-title">${esc(t("Want a heads-up?"))}</h2>
    <p class="remind-lead">${esc(t("Your city keeps busy while you're away. We can tap you on the shoulder when:"))}</p>
    <ul class="remind-list">
      <li><span aria-hidden="true">💰</span>${esc(t("your vault is full and your managers stop earning"))}</li>
      <li><span aria-hidden="true">🏗️</span>${esc(t("a builder finishes a building"))}</li>
      <li><span aria-hidden="true">🎁</span>${esc(t("your daily gift is ready"))}</li>
    </ul>
    <p class="remind-note">${esc(t("At most 2 a day, never at night. Change it any time in Settings."))}</p>
    <button type="button" class="btn btn-primary wide" id="remind-yes">${esc(t("Yes, remind me"))}</button>
    <button type="button" class="btn btn-secondary wide" id="remind-no">${esc(t("Not now"))}</button>
  </div>`;
  const close = () => closeModal(el);
  el.onclick = e => { if (e.target === el) close(); };
  $("remind-no").onclick = close;
  $("remind-yes").onclick = () => { close(); void turnOn(s); };
  openModal(el, $("remind-yes"));
}

/** Turns reminders on (asking the phone). False when the phone said no. */
async function turnOn(s: SaveData): Promise<boolean> {
  const ok = isNative() ? await askNotifyPermission() : true;
  savePrefs({ ...loadPrefs(), on: ok });
  if (ok) { toast(t("🔔 Reminders on. Change them any time in Settings.")); rescheduleReminders(s); }
  else toast(t("🔕 Notifications are off for {game}. You can turn them on in your phone's Settings.", { game: GAME_NAME }));
  return ok;
}

// ---------- Settings: the Reminders switches ----------

const KIND_LABEL: Record<NotifyKind, () => string> = {
  vault: () => t("Vault is full"),
  build: () => t("Builder finished"),
  gift: () => t("Daily gift"),
  contest: () => t("Weekly contest"),
  tower: () => t("Rainbow Tower"),
};
const KIND_ICON: Record<NotifyKind, string> = { vault: "💰", build: "🏗️", gift: "🎁", contest: "🏆", tower: "🌈" };
/** The kinds this save can get (the rest open with later City Hall levels). */
const kindsFor = (s: SaveData): NotifyKind[] => (["vault", "build", "gift", "contest", "tower"] as const).filter(k => k === "contest" ? gateOpen(s, "contest") : k === "tower" ? gateOpen(s, "tower") : k === "gift" ? gateOpen(s, "daily") : true);

/** The Reminders group in Settings (Buildaroo, once reminders are offered). */
export function renderReminderSettings(s: SaveData): void {
  const settings = document.getElementById("settings");
  if (!settings) return;
  let g = document.getElementById("remind-group");
  if (!available() || !remindersOpen(s)) { if (g) g.hidden = true; return; }
  if (!g) {
    g = document.createElement("div");
    g.id = "remind-group";
    g.className = "group";
    // (After the first group: sound, music, vibration.)
    const first = settings.querySelector(".sheet > .group");
    first ? first.after(g) : settings.querySelector(".sheet")?.appendChild(g);
  }
  g.hidden = false;
  const p = loadPrefs();
  g.innerHTML = `<label class="setting"><span class="set-ico" aria-hidden="true">🔔</span><b>${esc(t("Reminders"))}<small>${esc(t("At most 2 a day, never at night"))}</small></b><input type="checkbox" id="set-remind" class="switch"${p.on ? " checked" : ""}></label>`
    + (p.on ? kindsFor(s).map(k => `<label class="setting remind-kind"><span class="set-ico" aria-hidden="true">${KIND_ICON[k]}</span><b>${esc(KIND_LABEL[k]())}</b><input type="checkbox" class="switch" data-remind="${k}"${p.off.includes(k) ? "" : " checked"}></label>`).join("") : "");
  $<HTMLInputElement>("set-remind").onchange = async e => {
    const box = e.target as HTMLInputElement;
    if (box.checked) { box.disabled = true; await turnOn(s); box.disabled = false; }
    else { savePrefs({ ...loadPrefs(), on: false, asked: loadPrefs().asked || Date.now() }); rescheduleReminders(s); }
    renderReminderSettings(s);
  };
  g.querySelectorAll<HTMLInputElement>("[data-remind]").forEach(box => {
    box.onchange = () => {
      const k = box.dataset.remind as NotifyKind, cur = loadPrefs();
      savePrefs({ ...cur, off: box.checked ? cur.off.filter(x => x !== k) : [...cur.off, k] });
      rescheduleReminders(s);
    };
  });
}
