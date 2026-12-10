// The "see you tomorrow?" card (Skyrise only): offers the daily reminder once, at the end of
// a good first session. Rules in logic/remindoffer.ts; the reminder itself in native.ts.
import { t } from "../i18n";
import { OFFER_AFTER_TOWERS, shouldOfferReminder, suggestedTime } from "../logic/remindoffer";
import { isNative, reminderTime, setReminder, type ReminderInfo } from "../native";
import { track } from "../stats";
import { $, closeModal, esc, openModal, toast } from "./dom";
import { popupFree } from "./popupqueue";

const ASKED_KEY = "skyrise.remindAsk";

function asked(): boolean {
  try { return !!localStorage.getItem(ASKED_KEY); } catch { return true; }
}

/** Whether the card is due (cheap: call it whenever the menu shows). */
export function reminderOfferDue(towers: number): boolean {
  return towers >= OFFER_AFTER_TOWERS && shouldOfferReminder({ native: isNative(), towers, reminder: reminderTime(), asked: asked() });
}

/** Offers the reminder once the screen is free (waits for other cards, up to a minute).
 *  `stillOk` says whether the player is still on the menu. */
export function offerReminderSoon(towers: number, info: () => ReminderInfo, stillOk: () => boolean, tries = 60): void {
  if (!reminderOfferDue(towers)) return;
  if (!stillOk()) return;
  if (!popupFree()) { if (tries > 0) window.setTimeout(() => offerReminderSoon(towers, info, stillOk, tries - 1), 1000); return; }
  showReminderOffer(info);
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

/** Shows the card now (also used by the QA screenshot script). */
export function showReminderOffer(info: () => ReminderInfo): void {
  try { localStorage.setItem(ASKED_KEY, String(Date.now())); } catch { /* storage off: it may ask again */ }
  const now = new Date(), time = suggestedTime(now.getHours(), now.getMinutes());
  // Shown the way the phone writes times ("5:30 PM" in the US, "17:30" elsewhere).
  const [hh, mm] = time.split(":").map(Number);
  let shown = time;
  try { shown = new Date(2000, 0, 1, hh, mm).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); } catch { /* keep "17:30" */ }
  track("reminder_offered", { time });
  const el = card();
  el.innerHTML = `<div class="sheet narrow remind-card">
    <div class="remind-bell" aria-hidden="true">🔔</div>
    <h2 id="remind-title">${esc(t("See you tomorrow?"))}</h2>
    <p class="remind-lead">${esc(t("Tomorrow there's a new daily tower, fresh missions and a bigger daily gift. Want a nudge?"))}</p>
    <ul class="remind-list">
      <li><span aria-hidden="true">🎁</span>${esc(t("your daily gift is ready"))}</li>
      <li><span aria-hidden="true">🔥</span>${esc(t("your play streak needs today's tower"))}</li>
    </ul>
    <p class="remind-note">${esc(t("Once a day at {time}, only on days you haven't played. Change it any time from the 🔥 streak button.", { time: shown }))}</p>
    <button type="button" class="btn btn-primary wide" id="remind-yes">${esc(t("Yes, remind me at {time}", { time: shown }))}</button>
    <button type="button" class="btn btn-secondary wide" id="remind-no">${esc(t("Not now"))}</button>
  </div>`;
  const no = () => { closeModal(el); track("reminder_declined"); };
  el.onclick = e => { if (e.target === el) no(); };
  $("remind-no").onclick = no;
  $("remind-yes").onclick = async () => {
    closeModal(el);
    const r = await setReminder(time, info());
    if (r === "on") { track("reminder_on", { time, from: "offer" }); toast(t("We'll remind you at {time} on days you haven't played yet", { time: shown })); }
    else { track("reminder_denied"); toast(t("Notifications are off for {game}. Turn them on in your phone's settings.")); }
  };
  openModal(el, $("remind-yes"));
}
