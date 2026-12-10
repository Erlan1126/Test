// The town's identity in the UI (logic/identity.ts): the choice of direction at City Hall 3
// (three cards, each with a little picture of the town it makes and its effects in plain
// words), the specialty at City Hall 5 and 7 (two cards), the row on the City Hall card with
// the town's title and a way to change direction, the tag on a lot's role tile, and the
// town's title ("Pipton, the Cozy Village").
//
// It opens by itself once, at a calm moment: never in a session's first minute, never over
// another card (ui/popupqueue.ts) and not right after one closed, never just as the player
// taps. "Later" waits a few hours; the City Hall card offers it any time.
import "./identity.css";
import { t } from "../i18n";
import { BUSINESSES } from "../data/tycoon";
import { PROJ_NAME } from "../logic/dprojects";
import type { SaveData } from "../logic/save";
import {
  CHANGE_CRYSTALS, IDENTITIES, IDENTITY, SPEC_HALL, changePrice, chooseIdentity, chooseSpec, idFx, identityDue, identityOf, identityOpen, specsOf,
  type IdFx, type Identity, type IdentityId,
} from "../logic/identity";
import type { LotRole } from "../logic/lotroles";
import { townName } from "../logic/townname";
import { closeModal, esc, openModal, toast, wireModal } from "./dom";
import { popupFree } from "./popupqueue";

/** No offer in a session's first moments (ms), nor this soon after another card closed. */
export const ID_SESSION_CALM_MS = 45e3, ID_AFTER_POPUP_MS = 12e3;
/** "Later": the offer waits this long before it comes by itself again. */
export const ID_SNOOZE_MS = 6 * 3600e3;

const pct = (x: number) => `+${Math.round(x * 100)}%`;
const bizNames = (ids: string[]) => ids.map(id => t(BUSINESSES.find(b => b.id === id)?.name ?? id)).join(", ");

/** An option's effects, one plain line each. */
export function fxLines(f: IdFx): string[] {
  const out: string[] = [];
  if (f.park) out.push(`🌳 ${t("Parks raise rent {pct} more", { pct: pct(f.park) })}`);
  if (f.home) out.push(`🏠 ${t("Homes on lots pay {pct} rent", { pct: pct(f.home) })}`);
  if (f.shop) out.push(`🛍️ ${t("Shops on lots earn {pct}", { pct: pct(f.shop) })}`);
  if (f.biz) out.push(`🏢 ${t("{list}: {pct}", { list: bizNames(f.biz.ids), pct: pct(f.biz.pct) })}`);
  if (f.tips) out.push(`💰 ${t("Golden customers and VIPs tip {pct}", { pct: pct(f.tips) })}`);
  if (f.visits) out.push(`🎒 ${t("Visitors come {pct} more often", { pct: pct(f.visits) })}`);
  if (f.landmark) out.push(`🗼 ${t("Landmarks help twice as much")}`);
  if (f.proj) out.push(`🚋 ${t("{name} projects do {pct} more", { name: t(PROJ_NAME[f.proj.kind]), pct: pct(f.proj.pct) })}`);
  if (f.all) out.push(`✨ ${t("Every business {pct}", { pct: pct(f.all) })}`);
  return out;
}

/** How the town looks with each direction (one line under its effects). */
const LOOK: Record<IdentityId, string> = {
  tourist: "Coral and gold flags, a Ferris wheel on the City Hall square, sunny shopfronts.",
  cozy: "Green and sunflower flags, a windmill on the City Hall square, garden shopfronts.",
  tech: "Blue and teal flags, a glass spire on the City Hall square, taller glass shops.",
};

/** A little picture of the town each direction makes (an SVG, in its colours). */
export function identityArt(id: IdentityId): string {
  const [a, b, c] = IDENTITY[id].colors;
  const flags = (y: number) => Array.from({ length: 9 }, (_, i) => `<path d="M${8 + i * 16} ${y} l8 0 l-4 7z" fill="${i % 2 ? b : a}"/>`).join("");
  const head = `<svg class="id-art" viewBox="0 0 150 84" aria-hidden="true"><rect width="150" height="84" rx="12" fill="${c}"/>`;
  if (id === "tourist") return `${head}<rect y="62" width="150" height="22" fill="#7fd3ff"/><path d="M0 64 q20 -4 40 0 t40 0 t40 0 t30 0 v4 h-150z" fill="#bfeaff"/>
    <circle cx="44" cy="38" r="22" fill="none" stroke="${a}" stroke-width="3"/>${Array.from({ length: 8 }, (_, i) => { const an = (i / 8) * Math.PI * 2; return `<line x1="44" y1="38" x2="${(44 + Math.cos(an) * 22).toFixed(1)}" y2="${(38 + Math.sin(an) * 22).toFixed(1)}" stroke="${a}" stroke-width="1.2"/><circle cx="${(44 + Math.cos(an) * 22).toFixed(1)}" cy="${(38 + Math.sin(an) * 22).toFixed(1)}" r="3" fill="${i % 2 ? b : a}"/>`; }).join("")}
    <path d="M36 62 l8 -24 l8 24" stroke="#8a5a3a" stroke-width="2.5" fill="none"/>
    <rect x="78" y="20" width="26" height="42" rx="2" fill="#fff"/><rect x="78" y="16" width="26" height="6" fill="${a}"/>${[0, 1, 2, 3, 4].map(r => `<rect x="82" y="${26 + r * 7}" width="18" height="3.5" fill="#7fc6ff"/>`).join("")}
    <rect x="110" y="38" width="30" height="24" rx="2" fill="#fff6e0"/><path d="M108 38 h34 l-3 -7 h-28z" fill="${b}"/><rect x="118" y="48" width="8" height="14" fill="${a}"/>
    <circle cx="132" cy="14" r="7" fill="${b}"/>${flags(4)}</svg>`;
  if (id === "cozy") return `${head}<path d="M0 60 q40 -16 80 -4 t70 -6 v34 h-150z" fill="#8fd27a"/><path d="M0 70 q50 -10 150 -2 v16 h-150z" fill="#5fb85a"/>
    <rect x="16" y="42" width="24" height="20" fill="#fff6e6"/><path d="M13 43 l15 -13 l15 13z" fill="${a}"/><rect x="25" y="51" width="6" height="11" fill="#8a5a3a"/>
    <rect x="50" y="46" width="20" height="16" fill="#ffeacc"/><path d="M47 47 l13 -11 l13 11z" fill="#d9644a"/><rect x="55" y="51" width="5" height="5" fill="#7fc6ff"/>
    <rect x="96" y="26" width="10" height="36" fill="#fff"/><g transform="translate(101 26)">${[0, 1, 2, 3].map(k => `<rect x="-2" y="-18" width="4" height="18" fill="${b}" transform="rotate(${k * 90 + 20})"/>`).join("")}<circle r="3" fill="${a}"/></g>
    <circle cx="124" cy="50" r="9" fill="${a}"/><rect x="122" y="56" width="4" height="8" fill="#8a5a3a"/><circle cx="84" cy="56" r="6" fill="#3f9a4c"/>
    ${[20, 34, 66, 78, 136].map((x, i) => `<circle cx="${x}" cy="${68 + (i % 2) * 3}" r="2.6" fill="${i % 2 ? b : "#ff7aa8"}"/>`).join("")}${flags(4)}</svg>`;
  return `${head}<rect y="66" width="150" height="18" fill="#cfd8e6"/>
    ${[[10, 30, 36], [42, 14, 22], [66, 24, 30], [96, 8, 26], [126, 28, 18]].map(([x, y, w], i) => `<rect x="${x}" y="${y}" width="${w}" height="${66 - y}" rx="2" fill="${i % 2 ? a : "#9fc8ff"}"/>${Array.from({ length: Math.floor((66 - y - 6) / 7) }, (_, r) => `<rect x="${x + 3}" y="${y + 5 + r * 7}" width="${w - 6}" height="3" fill="${i % 2 ? "#cfe6ff" : "#e9f6ff"}"/>`).join("")}`).join("")}
    <line x1="109" y1="8" x2="109" y2="0" stroke="${b}" stroke-width="2"/><circle cx="109" cy="1.5" r="2.5" fill="${b}"/>
    <rect x="40" y="60" width="26" height="6" fill="${b}"/>${flags(76)}</svg>`;
}

/** The town's title: "Pipton, the Cozy Village" (the name alone without an identity). */
export function identityTitle(s: SaveData, fallback = ""): string {
  const me = identityOf(s), name = s.cityName?.trim() || "";
  if (!me) return name || fallback;
  return name ? t("{city}, {title}", { city: name, title: t(me.title) }) : t(me.name);
}

/** A key that changes with the identity (for the HUD's cache). */
export const identityKey = (s: SaveData): string => (s.identity ? `${s.identity.id}:${s.identity.spec.join(",")}` : "");

/** "🌻 +50%" when the identity favours this role ("" if not), for the Build shop's placing bar. */
export function idRoleLabel(s: SaveData, role: string): string {
  const me = identityOf(s);
  if (!me || (role !== "home" && role !== "park" && role !== "shop")) return "";
  const f = idFx(s), v = role === "park" ? f.park : role === "shop" ? f.shop : f.home;
  return v > 0 ? `${me.icon} ${pct(v)}` : "";
}

/** The tag on a lot's role tile when the identity favours that role ("" if not). */
export function idRoleTag(s: SaveData, role: LotRole): string {
  const me = identityOf(s);
  if (!me) return "";
  const f = idFx(s), v = role === "park" ? f.park : role === "shop" ? f.shop : f.home;
  return v > 0 ? `<i class="id-role-tag" style="--ida:${me.colors[0]}">${me.icon} ${esc(pct(v))}</i>` : "";
}

export interface IdentityHost {
  save: SaveData;
  persist(): void;
  refresh(): void;
  /** Something else is going on (not in the town, a card, a celebration, photo mode...). */
  busy(): boolean;
  /** When the player last tapped something (ms). */
  lastTap(): number;
  click?(): void;
}

let sheet: HTMLElement | null = null;
function sheetEl(): HTMLElement {
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.id = "identity-sheet";
  sheet.className = "modal id-modal";
  sheet.hidden = true;
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "id-title");
  sheet.innerHTML = `<div class="sheet tcy-sheet id-sheet"><div class="sheet-top"><div class="sheet-head"><h2 id="id-title"></h2><button type="button" class="close-btn" aria-label="Close">×</button></div></div><div class="id-body"></div></div>`;
  document.body.appendChild(sheet);
  wireModal(sheet, () => closeModal(sheet!));
  return sheet;
}

/** The direction's card. */
function dirCard(me: Identity, s: SaveData, price: number): string {
  const on = s.identity?.id === me.id;
  return `<button type="button" class="id-card${on ? " on" : ""}" data-id="${me.id}" style="--ida:${me.colors[0]};--idb:${me.colors[1]};--idc:${me.colors[2]}">
    ${identityArt(me.id)}<b class="id-name">${me.icon} ${esc(t(me.name))}</b><small class="id-text">${esc(t(me.text))}</small>
    <ul class="id-fx">${fxLines(me.fx).map(l => `<li>${esc(l)}</li>`).join("")}</ul><small class="id-look">🎨 ${esc(t(LOOK[me.id]))}</small>
    <span class="id-go">${on ? esc(t("Your town now")) : price ? `${esc(t("Change for {n}", { n: price }))} 💎` : esc(t("Choose"))}</span></button>`;
}

/** Opens the choice of direction (also to change it, from the City Hall card). */
export function openIdentity(host: IdentityHost): void {
  const s = host.save, el = sheetEl(), price = changePrice(s);
  el.querySelector("#id-title")!.textContent = s.identity ? t("Change direction") : t("What kind of town?");
  const intro = s.identity
    ? (price ? t("Changing direction costs {n} crystals now, or nothing once 3 days have passed. Specialties start over.", { n: CHANGE_CRYSTALS }) : t("You can change direction for free now. Specialties start over."))
    : t("{city} is big enough to have a style of its own. Pick a direction: it changes what's worth building and how the town looks. You can change it later.", { city: townName(s) });
  el.querySelector(".id-body")!.innerHTML = `<p class="id-intro">${esc(intro)}</p><div class="id-cards">${IDENTITIES.map(id => dirCard(IDENTITY[id], s, price)).join("")}</div>`
    + (s.identity ? "" : `<button type="button" class="id-later">${esc(t("Decide later"))}</button>`);
  el.querySelectorAll<HTMLButtonElement>(".id-card").forEach(b => { b.onclick = () => {
    host.click?.();
    const id = b.dataset.id as IdentityId, r = chooseIdentity(s, id);
    if (r === "same") { closeModal(el); return; }
    if (r === "crystals") { toast(t("Not enough crystals: {n} 💎 needed", { n: price })); return; }
    if (r !== "ok") return;
    delete s.identityAsked;
    host.persist();
    closeModal(el);
    toast(t("{city} is now {title}!", { city: townName(s), title: t(IDENTITY[id].title) }));
    host.refresh();
  }; });
  const later = el.querySelector<HTMLButtonElement>(".id-later");
  if (later) later.onclick = () => { closeModal(el); };
  openModal(el, el.querySelector<HTMLElement>(".id-card"));
  el.querySelector(".id-sheet")!.scrollTop = 0;
}

/** Opens the specialty choice for slot 0 (City Hall 5) or 1 (City Hall 7). */
export function openSpecialty(host: IdentityHost, slot: 0 | 1): void {
  const s = host.save, me = identityOf(s), el = sheetEl();
  if (!me) return;
  el.querySelector("#id-title")!.textContent = t("{name}: a specialty", { name: t(me.name) });
  const intro = slot === 0
    ? t("City Hall Lv {n}: what is {city} best at? Pick a specialty: it lasts until you change direction.", { n: SPEC_HALL[0], city: townName(s) })
    : t("City Hall Lv {n}: deepen it, or mix in a touch of another style?", { n: SPEC_HALL[1] });
  const cards = me.spec[slot].map(o => {
    const mix = o.mix ? IDENTITY[o.mix] : null, col = mix ?? me;
    return `<button type="button" class="id-card spec" data-spec="${o.id}" style="--ida:${col.colors[0]};--idb:${col.colors[1]};--idc:${col.colors[2]}">
      <span class="id-badge">${o.icon}</span><b class="id-name">${esc(t(o.name))}</b>${mix ? `<i class="id-mix">${mix.icon} ${esc(t("Mixes in {name}", { name: t(mix.name) }))}</i>` : `<i class="id-mix deep">${me.icon} ${esc(t("Deepens {name}", { name: t(me.name) }))}</i>`}
      <small class="id-text">${esc(t(o.text))}</small><ul class="id-fx">${fxLines(o.fx).map(l => `<li>${esc(l)}</li>`).join("")}</ul><span class="id-go">${esc(t("Choose"))}</span></button>`;
  }).join("");
  el.querySelector(".id-body")!.innerHTML = `<p class="id-intro">${esc(intro)}</p><div class="id-cards two">${cards}</div><button type="button" class="id-later">${esc(t("Decide later"))}</button>`;
  el.querySelectorAll<HTMLButtonElement>(".id-card").forEach(b => { b.onclick = () => {
    host.click?.();
    const o = me.spec[slot].find(x => x.id === b.dataset.spec);
    if (!o || !chooseSpec(s, slot, o.id)) { closeModal(el); return; }
    delete s.identityAsked;
    host.persist();
    closeModal(el);
    toast(t("{name} picked: {city} grows that way now", { name: t(o.name), city: townName(s) }));
    host.refresh();
  }; });
  el.querySelector<HTMLButtonElement>(".id-later")!.onclick = () => closeModal(el);
  openModal(el, el.querySelector<HTMLElement>(".id-card"));
  el.querySelector(".id-sheet")!.scrollTop = 0;
}

/** Opens whatever is waiting (the direction or a specialty), or the change of direction. */
export function openIdentityNext(host: IdentityHost): void {
  const due = identityDue(host.save);
  if (due?.kind === "spec") openSpecialty(host, due.slot);
  else openIdentity(host);
}

/** The row on the City Hall card: the town's direction and specialties, or the choice
 *  waiting. "" before City Hall 3. */
export function identityRowHtml(s: SaveData): string {
  if (!identityOpen(s)) return "";
  const me = identityOf(s), due = identityDue(s);
  if (!me) return `<li class="id-row due" data-identity="1" role="button" tabindex="0"><span>🧭</span><div class="g-txt">${esc(t("Choose your town's direction"))}<small class="g-how">${esc(t("Tourist Town, Tech City or Cozy Village"))}</small></div><em><i class="g-go" aria-hidden="true"></i></em></li>`;
  const specs = specsOf(s).map(o => `${o.icon} ${t(o.name)}`).join(" · ");
  return `<li class="id-row" data-identity="1" role="button" tabindex="0" style="--ida:${me.colors[0]};--idb:${me.colors[1]}"><span class="id-dot">${me.icon}</span><div class="g-txt"><b>${esc(identityTitle(s, t(me.name)))}</b>`
    + `<small class="g-how">${esc(specs || t(me.text))}</small></div><em>${esc(due ? t("Pick a specialty") : t("Change"))}<i class="g-go" aria-hidden="true"></i></em></li>`;
}

let hostNow: (() => IdentityHost) | null = null;
/** The game's host for the cards opened from elsewhere (the City Hall card). */
export function setIdentityHost(h: () => IdentityHost): void {
  hostNow = h;
  // (Testing, ?debug: open the cards by hand.)
  if (typeof location !== "undefined" && /[?&]debug/.test(location.search)) (window as unknown as { __identity: unknown }).__identity = { open: () => openIdentity(h()), spec: (slot: 0 | 1) => openSpecialty(h(), slot), next: () => openIdentityNext(h()) };
}

/** Wires the City Hall card's identity row (after the card is shown). */
export function wireIdentityRow(root: HTMLElement): void {
  const li = root.querySelector<HTMLElement>("[data-identity]");
  if (!li || !hostNow) return;
  const host = hostNow;
  li.onclick = e => { e.stopPropagation(); const m = document.getElementById("mayor"); if (m) m.hidden = true; openIdentityNext(host()); };
}

/** Opens the choice by itself at a calm moment. Call it every few seconds. */
export class IdentityOffer {
  private readonly born = Date.now();
  constructor(private readonly host: () => IdentityHost) {}
  tick(now = Date.now()): boolean {
    const h = this.host(), s = h.save, due = identityDue(s);
    if (!due) return false;
    if (now - this.born < ID_SESSION_CALM_MS || now - h.lastTap() < 4000) return false;
    if (s.identityAsked && now - s.identityAsked < ID_SNOOZE_MS && now >= s.identityAsked) return false;
    // (Mayor Pip's pick-one (logic/choices.ts) had the stage a moment ago: wait a beat more.)
    if (s.choices?.last && now - s.choices.last < 60e3 && now >= s.choices.last) return false;
    if (h.busy() || !popupFree(ID_AFTER_POPUP_MS)) return false;
    s.identityAsked = now;
    h.persist();
    if (due.kind === "spec") openSpecialty(h, due.slot);
    else openIdentity(h);
    return true;
  }
}
