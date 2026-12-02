// The "Send feedback" sheet (see ../feedback.ts for what's sent and where). It opens from the
// first row of Settings and from a button at the bottom of Me ▸ Profile, so a tester finds
// it in one or two taps from the town.
import { diagInfo } from "../diag";
import { contextLines, FB_BAD, FB_MAX, type FbBad, type FbContext, feedbackContext, feedbackItem, feedbackText, sendFeedback, testerId } from "../feedback";
import { getLang, t } from "../i18n";
import type { SaveData } from "../logic/save";
import { $, closeModal, esc, openModal, toast, wireModal } from "./dom";
import "./feedback.css";

export interface FeedbackHost {
  readonly save: SaveData;
  click(): void;
}

const NAME_KEY = "buildaroo.tester.name";

export class Feedback {
  private bad: FbBad | "" = "";
  private busy = false;
  /** Sent, or kept for later: once is enough. */
  private done = false;
  /** The game's state when the sheet opened (not the sheet itself on screen). */
  private ctx: FbContext | null = null;

  constructor(private readonly host: FeedbackHost) {
    // Settings: a row of its own at the top.
    const settings = document.querySelector("#settings .sheet-top");
    if (settings) {
      const g = document.createElement("div");
      g.className = "group fb-group";
      g.innerHTML = `<button type="button" class="setting link" id="feedback-btn"><span class="set-ico" aria-hidden="true">💬</span><b><span id="fb-row-name"></span><small id="fb-row-note"></small></b><span class="chev" aria-hidden="true"></span></button>`;
      settings.after(g);
      $("feedback-btn").addEventListener("click", () => { this.host.click(); closeModal($("settings")); this.open(); });
    }
    // Me ▸ Profile: a quiet button under the stats.
    const stats = document.getElementById("profile-stats")?.parentElement;
    if (stats) {
      const b = document.createElement("button");
      b.type = "button"; b.id = "feedback-me"; b.className = "fb-me";
      b.addEventListener("click", () => { this.host.click(); closeModal($("profile")); this.open(); });
      stats.append(b);
    }
    const m = document.createElement("div");
    m.id = "feedback"; m.className = "modal"; m.hidden = true;
    m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-labelledby", "fb-title");
    document.body.append(m);
    wireModal(m);
    m.addEventListener("click", e => this.onTap(e));
    m.addEventListener("input", () => this.sync());
    this.labels();
    // A note that waited for a connection goes a little after launch.
    setTimeout(() => void sendFeedback(null, this.head()), 15000);
  }

  /** The entry points' words (again after the language changes). */
  labels(): void {
    const name = document.getElementById("fb-row-name"), note = document.getElementById("fb-row-note"), me = document.getElementById("feedback-me");
    if (name) name.textContent = t("Send feedback");
    if (note) note.textContent = t("Report a bug or share an idea. It goes straight to the team");
    if (me) me.innerHTML = `<span aria-hidden="true">💬</span> ${esc(t("Send feedback or report a bug"))}`;
  }

  private head(): { v: string; dev: string } {
    const i = diagInfo();
    return { v: `${i.game} ${i.version}`, dev: i.device };
  }

  open(): void {
    this.bad = "";
    this.done = false;
    let name = "";
    try { name = localStorage.getItem(NAME_KEY) ?? ""; } catch { /* blocked */ }
    const ctx = this.ctx = feedbackContext(this.host.save, diagInfo(), getLang());
    $("feedback").innerHTML = `<div class="sheet narrow fb-sheet">
      <div class="sheet-top"><div class="sheet-head"><div><h2 id="fb-title">${esc(t("Send feedback"))}</h2><p>${esc(t("Tell us what happened. We read every note."))}</p></div><button type="button" class="close-btn" aria-label="${esc(t("Close"))}">×</button></div></div>
      <p class="fb-q" id="fb-q-bad">${esc(t("How bad was it?"))}</p>
      <div class="fb-bad" role="radiogroup" aria-labelledby="fb-q-bad">${FB_BAD.map(b => `<button type="button" role="radio" aria-checked="false" data-fb-bad="${b.id}"><span aria-hidden="true">${b.icon}</span>${esc(t(b.name))}</button>`).join("")}</div>
      <label class="fb-q" for="fb-text">${esc(t("What happened?"))}</label>
      <textarea id="fb-text" rows="5" maxlength="${FB_MAX}" placeholder="${esc(t("What did you do, and what did you expect to happen?"))}"></textarea>
      <label class="fb-q" for="fb-name">${esc(t("Your name (optional)"))}</label>
      <input type="text" id="fb-name" maxlength="40" autocomplete="nickname" value="${esc(name)}" placeholder="${esc(t("So we can thank you"))}">
      <details class="fb-ctx" id="fb-ctx"><summary>${esc(t("Sent with it, to help us fix it"))}</summary><ul>${contextLines(ctx).map(l => `<li>${esc(l)}</li>`).join("")}</ul></details>
      <button type="button" class="btn btn-primary wide" id="fb-send" disabled>${esc(t("Send"))}</button>
      <p class="transfer-msg" id="fb-msg" role="status"></p>
    </div>`;
    openModal($("feedback"));
  }

  private sync(): void {
    const text = document.getElementById("fb-text") as HTMLTextAreaElement | null;
    const send = document.getElementById("fb-send") as HTMLButtonElement | null;
    if (text && send) send.disabled = this.busy || this.done || !this.bad || text.value.trim().length < 3;
  }

  private onTap(e: Event): void {
    const el = e.target as Element;
    const pick = el.closest<HTMLElement>("[data-fb-bad]");
    if (pick) {
      this.host.click();
      this.bad = pick.dataset.fbBad as FbBad;
      $("feedback").querySelectorAll("[data-fb-bad]").forEach(b => b.setAttribute("aria-checked", String(b === pick)));
      this.sync();
      return;
    }
    if (el.closest("#fb-send")) void this.send();
    if (el.closest("#fb-copy")) void this.copy();
  }

  private item() {
    const text = $<HTMLTextAreaElement>("fb-text").value, name = $<HTMLInputElement>("fb-name").value;
    try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* blocked */ }
    return feedbackItem(this.bad || "annoying", text, name, testerId(), this.ctx ?? feedbackContext(this.host.save, diagInfo(), getLang()));
  }

  private async send(): Promise<void> {
    if (this.busy || this.done || !this.bad) return;
    this.busy = true;
    this.sync();
    const msg = $("fb-msg");
    msg.className = "transfer-msg";
    msg.textContent = t("Sending…");
    const r = await sendFeedback(this.item(), this.head());
    this.busy = false;
    this.done = true;
    if (r === "sent") {
      closeModal($("feedback"));
      toast(t("💬 Thanks! Your note is on its way to the team."));
      return;
    }
    msg.className = "transfer-msg bad";
    msg.innerHTML = `${esc(t("No connection right now. It's saved and will send later."))} <button type="button" class="link-btn" id="fb-copy">${esc(t("Copy it instead"))}</button>`;
    this.sync();
  }

  private async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(feedbackText(this.item()));
      toast(t("Copied! Paste it into a message to us."));
    } catch {
      toast(t("Couldn't copy here. Take a screenshot of Settings instead."));
    }
  }
}
