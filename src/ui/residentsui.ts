// The town's residents on screen (logic/residents.ts): a speech bubble over a home when its
// household wishes for something (their face and what they wish for), their card (who they
// are, their mood, what they remember, and a Show me button that glides to where the wish is
// granted), the thank-you once it's granted (a tap on the bubble: a word over their home, a few
// crystals, a tip), a short toast when someone new moves in (now and then, not for every
// home), and the town's Happiness as a small meter under the money (tap: everyone's moods).
// Never a pop-up by itself: new wishes and toasts wait for a calm town (ui/popupqueue.ts).
import { t } from "../i18n";
import { BUSINESSES, coins } from "../data/tycoon";
import { PROP_TIERS } from "../data/props";
import type { SaveData } from "../logic/save";
import {
  drawWish, happiness, happyBonus, peopleOpen, residentById, residentFace, residentName, syncResidents, thank, tickPeople,
  wishOf, wishTarget,
} from "../logic/residents";
import type { MemoryKind, Resident, Wish } from "../logic/peoplestate";
import { DOG_NAMES } from "../logic/moments";
import { $, esc, toast, vibrate } from "./dom";
import { confetti, floatLabel } from "./fx";
import { mayorPanel, neighbourFace } from "./mayor";
import { popupFree } from "./popupqueue";
import { MomentsCtl } from "./momentsui";
import { addressText, fullName, shortName } from "./residentnames";
import "./people.css";

export { addressText, fullName, shortName };

export interface PeopleSound { click(): void; purchase(): void; coins(): void; unlock(): void }
export interface PeopleHost {
  readonly save: SaveData;
  readonly sound: PeopleSound;
  bizScreen(i: number, height: number): { base: [number, number]; top: [number, number] } | null;
  bizHomes(): string[];
  /** Opens a property's card (the camera glides to it). */
  selectProp(key: string): void;
  /** Opens a business's card. */
  selectBiz(id: string): void;
  /** The role picked on an empty lot's card, and a ring round it. */
  pickRole(key: string, role: "home" | "park" | "shop"): void;
  ring(key: string, ms: number): void;
  /** A quick look at a building: the camera glides there, its card closes by itself. */
  look(key: string): void;
  /** The town is on screen with nothing over it (no card, no sheet). */
  calm(): boolean;
  inCity(): boolean;
  /** No visitor (VIP, critic, power cut, golden customer) is waiting for a tap. */
  quiet(): boolean;
  persist(): void;
  render(): void;
  /** A resident thanked the player (today's "help a neighbor" quest counts it). */
  helped?(): void;
}

/** Least time between two "moved in" toasts (the rest move in quietly). */
const MOVE_TOAST_MS = 5 * 60e3;
/** How long the thank-you bubble stays over their home. */
const THANKS_MS = 4500;

export const WISH_ICON: Record<Wish["kind"], string> = { park: "🌳", shop: "🏪", grow: "🏠", biz: "🛍️", neighbors: "🏘️" };

const bizName = (id: string) => t(BUSINESSES.find(b => b.id === id)?.name ?? id);

/** The wish in words ("Maya wants a park within 2 blocks"). */
export function wishText(r: Resident, w: Wish): string {
  const name = shortName(r);
  switch (w.kind) {
    case "park": return t("{name} wants a park within 2 blocks", { name });
    case "shop": return t("{name} wants a shop nearby", { name });
    case "grow": return t("{name} would love a bigger home: {tier}", { name, tier: t(PROP_TIERS[Math.min(5, w.n ?? 2)]) });
    case "biz": return t("{name} loves the {biz}: grow it to level {n}", { name, biz: bizName(w.x ?? ""), n: w.n ?? 1 });
    case "neighbors": return t("{name} wants neighbors: a new home within 2 blocks", { name });
  }
}

/** A mood in a word and a face. */
export function moodText(m: number): { word: string; face: string } {
  if (m >= 85) return { word: t("Overjoyed"), face: "😄" };
  if (m >= 70) return { word: t("Happy"), face: "😊" };
  if (m >= 55) return { word: t("Content"), face: "🙂" };
  if (m >= 45) return { word: t("A bit down"), face: "😐" };
  return { word: t("Unhappy"), face: "😟" };
}

/** Their personality: a name and a line. */
export function traitText(i: number): { name: string; line: string } {
  switch (i % 6) {
    case 0: return { name: t("Foodie"), line: t("Knows every café and bakery in town") };
    case 1: return { name: t("Green thumb"), line: t("Happiest among trees and flowers") };
    case 2: return { name: t("Homebody"), line: t("Dreams of a roomier home") };
    case 3: return { name: t("Social butterfly"), line: t("Knows everyone on the street") };
    case 4: return { name: t("Sporty"), line: t("Jogs round the park every morning") };
    default: return { name: t("Night owl"), line: t("Out at the shops and shows till late") };
  }
}

/** A memory in words. */
export function memoryText(k: MemoryKind, x = ""): string {
  switch (k) {
    case "move": return t("Moved in");
    case "park": return t("Got a park nearby");
    case "shop": return t("Got a shop nearby");
    case "grow": return t("Their home grew");
    case "biz": return t("Their favorite place grew: {biz}", { biz: bizName(x) });
    case "neighbors": return t("Got new neighbors");
    case "dog": return t("You found {dog}, their dog!", { dog: x || DOG_NAMES[0] });
    case "fest": return t("Loved the street concert");
    case "fix": return t("You sorted out their complaint");
    case "chat": return t("Had a nice chat with you");
    case "gone": return t("Stopped waiting for a wish");
  }
}
const ago = (at: number, now: number): string => {
  const d = Math.floor((now - at) / 864e5);
  return d <= 0 ? t("Today") : d === 1 ? t("Yesterday") : t("{n} days ago", { n: d });
};

export class PeopleCtl {
  readonly moments: MomentsCtl;
  private meter: HTMLButtonElement;
  private toldAt = 0;
  private thanks: { id: number; until: number; text: string } | null = null;
  private shown = "";

  constructor(private h: PeopleHost) {
    this.meter = document.createElement("button");
    this.meter.type = "button";
    this.meter.className = "tcy-happy";
    this.meter.id = "tcy-happy";
    this.meter.hidden = true;
    this.meter.addEventListener("click", e => { e.stopPropagation(); this.h.sound.click(); this.openTown(); });
    ($("tycity") ?? document.body).appendChild(this.meter);
    this.moments = new MomentsCtl(h);
    if (typeof window !== "undefined") window.setInterval(() => this.tick(), 1000);
  }

  /** Once a second: new households, moods, wishes granted, a new wish now and then. */
  tick(now = Date.now()): void {
    const s = this.h.save;
    if (!peopleOpen(s)) { this.renderMeter(); this.moments.tick(now); return; }
    let changed = false;
    const sy = syncResidents(s, now);
    if (sy.moved.length) {
      changed = true;
      // (An older town gets all its people at once: no toast. A new home: one now and then.)
      const calm = this.h.inCity() && this.h.calm() && popupFree() && $("toast").hidden;
      if (!sy.first && calm && now - this.toldAt > MOVE_TOAST_MS) {
        this.toldAt = now;
        const r = sy.moved[0];
        toast(r.elder ? t("🏡 {name} moved into {address}!", { name: fullName(r), address: addressText(r) }) : t("🏡 The {family} family moved into {address}!", { family: residentName(r).last, address: addressText(r) }));
      }
    }
    const tk = tickPeople(s, now);
    if (tk.granted.length || tk.letGo.length) changed = true;
    for (const w of tk.granted) {
      const r = residentById(s, w.id);
      if (r && this.h.inCity()) { const p = this.spotOf(r.home); if (p) floatLabel(p[0], p[1] - 30, "💛", "speed"); }
    }
    // (A new wish only shows up while the player is looking at a calm town.)
    const w = this.h.inCity() && this.h.calm() && this.h.quiet() && popupFree() ? drawWish(s, now) : null;
    if (w) {
      changed = true;
      this.h.sound.click();
      // (The very first wish says what the bubbles are, once.)
      const r = residentById(s, w.id);
      if (r && !s.seenFeatures.includes("res-wish")) { s.seenFeatures.push("res-wish"); toast(t("💬 {name} has a wish! Tap the bubble over their home.", { name: shortName(r) })); }
    }
    if (this.thanks && now > this.thanks.until) { this.thanks = null; changed = true; }
    if (changed) { this.h.persist(); this.h.render(); }
    this.renderMeter();
    this.moments.tick(now);
  }

  private spotOf(key: string): [number, number] | null {
    const i = this.h.bizHomes().indexOf(key), p = i >= 0 ? this.h.bizScreen(-100 - i, -1) : null;
    return p ? p.top : null;
  }

  /** The bubbles over the homes whose people wish for something (for the town's labels). */
  tags(homes: string[], closeUp: boolean, now = Date.now()): string {
    const s = this.h.save, p = s.people;
    if (closeUp || !p || !peopleOpen(s)) return "";
    let out = "";
    // (A thank-you waiting, and a wish just made, always show, over the town's other bubbles
    // (the businesses ready to grow among them); a wish older than a minute and a half takes
    // its turn with the rest. Never while a card is open.)
    const calm = this.h.calm(), pin = (w: Wish) => calm && (!!w.done || now - w.at < 90e3);
    for (const w of p.wishes) {
      const r = residentById(s, w.id), idx = r ? homes.indexOf(r.home) : -1;
      if (!r || idx < 0) continue;
      const label = w.done ? t("{name} wants to thank you", { name: shortName(r) }) : wishText(r, w);
      out += `<button type="button" class="tag bub ${w.done ? "collect rs-done" : "ask rs-wish"}" data-tag="res-${r.id}" data-i="${-100 - idx}" data-h="-1" data-k="${w.done ? "collect" : "ask"}" data-u="${w.done ? 2 : 1}"${pin(w) ? ` data-pin="1"` : ""} aria-label="${esc(label)}"><span class="tag-ico rs-face">${residentFace(r)}</span><b class="rs-say">${w.done ? "💛" : WISH_ICON[w.kind]}</b></button>`;
    }
    if (this.thanks && this.thanks.until > now) {
      const r = residentById(s, this.thanks.id), idx = r ? homes.indexOf(r.home) : -1;
      if (r && idx >= 0) out += `<button type="button" class="tag bub talk rs-thx" data-tag="res-thx" data-i="${-100 - idx}" data-h="-1" data-k="collect" data-u="3" data-pin="1"><b>${residentFace(r)} ${esc(this.thanks.text)}</b></button>`;
    }
    return out;
  }

  /** A tap on one of the bubbles above (true when it was one). */
  tap(id: string): boolean {
    if (id === "res-thx") return true;
    if (!id.startsWith("res-")) return false;
    const rid = Number(id.slice(4)), w = wishOf(this.h.save, rid);
    if (w?.done) this.thankYou(rid);
    else this.openCard(rid);
    return true;
  }

  /** The thank-you moment: their word over the home, crystals and a tip, a better mood. */
  thankYou(id: number, now = Date.now()): void {
    const s = this.h.save, w = wishOf(s, id), got = thank(s, id, now);
    if (!got || !w) return;
    const r = got.who, name = shortName(r);
    this.thanks = { id, until: now + THANKS_MS, text: t("Thank you! 💛") };
    this.h.sound.purchase();
    vibrate(s.settings.vibrate, [15, 30, 15]);
    const p = this.spotOf(r.home);
    if (p) { floatLabel(p[0], p[1] - 40, t("+{n} 💎", { n: got.crystals }), "speed"); confetti(); }
    this.h.helped?.();
    toast(t("💛 {name}: thank you! +{c} 💎 and {cash}", { name, c: got.crystals, cash: coins(got.cash) }));
    this.h.persist();
    this.h.render();
    this.renderMeter(true);
  }

  /** Goes where the wish is granted. */
  go(w: Wish): void {
    const s = this.h.save, tg = wishTarget(s, w);
    if (tg.biz) { this.h.selectBiz(tg.biz); return; }
    if (!tg.lot) { toast(t("No free lot near them right now: more come with City Hall")); return; }
    if (tg.role) this.h.pickRole(tg.lot, tg.role);
    this.h.selectProp(tg.lot);
    this.h.ring(tg.lot, 25000);
  }

  /** Their card: who they are, their mood, their wish, what they remember. */
  openCard(id: number, now = Date.now()): void {
    const s = this.h.save, r = residentById(s, id);
    if (!r) return;
    this.h.sound.click();
    const w = wishOf(s, id), md = moodText(r.mood), tr = traitText(r.trait);
    const text = w ? (w.done ? t("{name}'s wish came true! Tap their bubble to say hi.", { name: shortName(r) }) : wishText(r, w)) : t("{name} is settled in and has no wish right now.", { name: shortName(r) });
    const rows = `<li class="rs-row"><span>${md.face}</span>${esc(t("Mood: {word}", { word: md.word }))}<em>${Math.round(r.mood)}/100</em></li>`
      + `<li class="rs-row"><span>✨</span>${esc(tr.name)}<em>${esc(tr.line)}</em></li>`
      + [...r.hist].reverse().slice(0, 4).map(m => `<li class="rs-row mem"><span>${m.k === "move" ? "📦" : m.k === "gone" ? "🍂" : "💛"}</span>${esc(memoryText(m.k, m.x))}<em>${esc(ago(m.at, now))}</em></li>`).join("");
    const button = w ? (w.done ? t("Say hi") : t("Show me")) : t("Close");
    mayorPanel(addressText(r), text, rows, button, () => { if (!w) return; if (w.done) this.thankYou(id); else this.go(w); }, w && !w.done ? t("Later") : "", "res-card");
    $("mayor-face").innerHTML = neighbourFace(r.face);
    $("mayor-name").textContent = fullName(r);
    $("mayor").classList.add("neighbour");
  }

  /** Everyone in town, their moods, and what the town's Happiness does. */
  openTown(): void {
    const s = this.h.save, hp = happiness(s.people);
    if (hp === null) return;
    const bonus = happyBonus(hp);
    const list = [...(s.people?.list ?? [])].sort((a, b) => Number(!!wishOf(s, b.id)) - Number(!!wishOf(s, a.id)) || a.mood - b.mood).slice(0, 12);
    const rows = list.map(r => { const w = wishOf(s, r.id); return `<li class="mayor-pick rs-pick"><button type="button" data-res="${r.id}"><b>${residentFace(r)} ${esc(fullName(r))} ${moodText(r.mood).face}</b><small>${esc(w ? (w.done ? t("Wants to thank you") : wishText(r, w)) : addressText(r))}</small></button></li>`; }).join("");
    const text = bonus > 0 ? t("Town happiness {n}/100: every business earns +{pct}%. Grant wishes to cheer people up.", { n: hp, pct: +(bonus * 100).toFixed(1) })
      : t("Town happiness {n}/100. Above 70 a happy town earns more: grant wishes to cheer people up.", { n: hp });
    mayorPanel(t("Your residents"), text, rows, t("Close"), () => {}, "", "res-town");
    $("mayor-goals").querySelectorAll<HTMLButtonElement>("[data-res]").forEach(b => { b.onclick = () => { $("mayor").hidden = true; this.openCard(Number(b.dataset.res)); }; });
  }

  /** The small Happiness meter under the money. */
  renderMeter(pulse = false): void {
    const s = this.h.save, hp = peopleOpen(s) ? happiness(s.people) : null;
    const show = hp !== null && this.h.inCity() && !document.body.classList.contains("photo-mode");
    if (this.meter.hidden === show) this.meter.hidden = !show;
    if (!show || hp === null) return;
    const md = moodText(hp), bonus = happyBonus(hp);
    const html = `<span aria-hidden="true">${md.face}</span><b>${hp}</b><i style="--hp:${hp}%"></i>`;
    if (html !== this.shown) {
      this.shown = html;
      this.meter.innerHTML = html;
      this.meter.setAttribute("aria-label", bonus > 0 ? t("Town happiness {n}/100: every business earns +{pct}%. Grant wishes to cheer people up.", { n: hp, pct: +(bonus * 100).toFixed(1) }) : t("Town happiness {n}/100. Above 70 a happy town earns more: grant wishes to cheer people up.", { n: hp }));
    }
    if (pulse) { this.meter.classList.remove("pop"); void this.meter.offsetWidth; this.meter.classList.add("pop"); }
  }
}
