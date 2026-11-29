// The City Album, on screen (Me ▸ Album, and from Goals): page chips along the top (each with
// its progress and a dot for something new), then the page. The Buildings page is the old
// collection book (drawn by the tycoon UI); the others are drawn here. Postcards arrive with a
// small card of their own (one at a time, only at a calm moment), with a snapshot of the town
// taken just then, kept on this device like the scrapbook's pictures.
import "./cityalbum.css";
import { t } from "../i18n";
import type { SaveData } from "../logic/save";
import type { Sound } from "../sound";
import { $, esc, LOCK_ICON, openModal, vibrate } from "./dom";
import { confetti } from "./fx";
import { iconSvg } from "./icons";
import { track } from "../stats";
import { BUSINESSES } from "../data/tycoon";
import { LAND } from "../data/land";
import { sightInfo } from "../data/sights";
import { addCard, albumPage, albumPages, albumState, CARD_SUBJECTS, cardForSight, claimPage, markSeen, PAGE_IDS, RARE_FINDS, sightFound, SIGHT_SLOTS, SKIES, skyNow, SKY_RARITY, syncAlbum, type AlbumPageId, type CardSky, type CardSubject } from "../logic/cityalbum";
import { LANDMARK_HALL } from "../render3d/citydistricts";

export interface AlbumHost {
  readonly save: SaveData;
  readonly sound: Sound;
  persist(): void;
  /** The album's pages past Buildings are open (City Hall level 3). */
  open(): boolean;
  /** Draws the Buildings book into the page (and wires its claims). */
  fillBook(el: HTMLElement): void;
  weatherNow(): string;
  townShot(): HTMLCanvasElement | null;
  /** A card, a sheet or the story is on screen: a postcard waits. */
  busy(): boolean;
  /** The bar's dots and the town redraw. */
  refresh(): void;
}

const PAGE_NAME: Record<AlbumPageId, string> = { buildings: "Buildings", biz: "Businesses", sights: "Landmarks", dist: "Districts", cards: "Postcards", rare: "Rare finds" };
const PAGE_ICON: Record<AlbumPageId, string> = { buildings: "🏘️", biz: "🏪", sights: "🗺️", dist: "🏝️", cards: "💌", rare: "🌟" };
const pageName = (id: AlbumPageId) => t(PAGE_NAME[id]);
const SKY_NAME: Record<CardSky, string> = { day: "Sunny day", rain: "Rain", sunset: "Sunset", night: "Night", snow: "Snow" };
const SKY_ICON: Record<CardSky, string> = { day: "☀️", rain: "🌧️", sunset: "🌇", night: "🌙", snow: "❄️" };
const skyName = (k: CardSky) => t(SKY_NAME[k]);
const rarityName = (k: CardSky) => (SKY_RARITY[k] >= 3 ? t("Very rare") : SKY_RARITY[k] >= 2 ? t("Rare") : t("Common"));

// ---------- Postcard pictures (on this device, out of the save) ----------
const PIC_KEY = "buildaroo.citycards.v1";
type Pics = Record<string, string>;
function loadPics(): Pics {
  try {
    const raw = JSON.parse(localStorage.getItem(PIC_KEY) || "{}") as Record<string, unknown>, out: Pics = {};
    for (const [k, v] of Object.entries(raw)) if (/^[dq]:[a-z]+:[a-z]+$/.test(k) && typeof v === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)) out[k] = v;
    return out;
  } catch { return {}; }
}
function savePic(key: string, img: string): void {
  try { const all = loadPics(); all[key] = img; localStorage.setItem(PIC_KEY, JSON.stringify(all)); } catch { /* full: the card is drawn instead */ }
}
/** A small landscape snapshot of the town as it is now (the middle of the screen). */
function snapshot(src: HTMLCanvasElement | null): string | null {
  if (!src || !src.width || !src.height) return null;
  try {
    const w = 300, h = 200, c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d")!;
    const sw = Math.min(src.width, (src.height * 0.55 * w) / h), sh = (sw * h) / w;
    g.drawImage(src, (src.width - sw) / 2, src.height * 0.42 - sh / 2, sw, sh, 0, 0, w, h);
    const url = c.toDataURL("image/jpeg", 0.66);
    return url.startsWith("data:image/jpeg") ? url : null;
  } catch { return null; }
}

/** One postcard: the picture (or a drawn sky), the stamp with its sky, its name. */
function cardHtml(c: CardSubject, sky: CardSky, pic: string | undefined, big = false): string {
  return `<div class="cpc sky-${sky}${big ? " big" : ""}${SKY_RARITY[sky] >= 2 ? " rare" : ""}">
    <div class="cpc-art"${pic ? ` style="background-image:url('${pic}')"` : ""}>${pic ? "" : `<span class="cpc-ico">${c.icon}</span>`}<i class="cpc-sky"></i></div>
    <span class="cpc-stamp" title="${esc(skyName(sky))}">${SKY_ICON[sky]}</span>
    <b class="cpc-name">${esc(t(c.name))}</b>
    ${big ? `<p class="cpc-cap">${esc(t(c.caption))}</p><small class="cpc-rar">${esc(skyName(sky))} · ${esc(rarityName(sky))}</small>` : ""}
  </div>`;
}

export class CityAlbumUI {
  page: AlbumPageId = "buildings";
  private queue: { subject: string; sky: CardSky }[] = [];
  private seeded = false;
  private popAt = 0;

  constructor(private readonly host: AlbumHost) {
    const pop = document.createElement("div");
    pop.id = "cpc-pop"; pop.className = "cpc-pop"; pop.hidden = true;
    pop.setAttribute("role", "dialog"); pop.setAttribute("aria-modal", "true");
    document.body.append(pop);
    pop.addEventListener("click", e => {
      const b = (e.target as Element).closest<HTMLElement>("[data-cpc]");
      if (!b && e.target !== pop) return;
      this.host.sound.click();
      pop.hidden = true;
      if (b?.dataset.cpc === "album") this.open("cards");
    });
  }

  private get save(): SaveData { return this.host.save; }
  private sky(): CardSky { return skyNow(this.host.weatherNow(), new Date().getHours()); }

  /** Every few seconds: what's opened goes in the album, and a new postcard is sent. */
  tick(now = Date.now()): void {
    const s = this.save, due = syncAlbum(s, this.host.open());
    if (due.length) {
      const sky = this.sky();
      for (const id of due) addCard(s, id, sky);
      // (Quietly when a whole city's worth comes in at once: the first look, or the album
      // opening on an older city. Then it's a "New!" dot, not a pile of postcards.)
      if (this.seeded && due.length <= 2) for (const id of due) this.queue.push({ subject: id, sky });
      this.host.persist();
      this.host.refresh();
    }
    this.seeded = true;
    if (this.queue.length && !this.host.busy() && $("cpc-pop").hidden && now - this.popAt > 8000) {
      const q = this.queue.shift()!;
      this.popAt = now;
      this.pop(q.subject, q.sky, true);
    }
  }

  /** A tapped sight: another sky's view of a postcard already in the album. */
  onSight(kind: string): void {
    if (!this.host.open()) return;
    const s = this.save, id = cardForSight(s, kind), sky = this.sky();
    if (!id || !addCard(s, id, sky)) return;
    this.host.persist();
    this.queue.push({ subject: id, sky });
    this.host.refresh();
  }

  /** The postcard moment: the card, a little tilted, with its caption. */
  pop(subject: string, sky: CardSky, fresh: boolean): void {
    const c = CARD_SUBJECTS.find(x => x.id === subject);
    if (!c) return;
    const key = `${subject}:${sky}`;
    let pic = loadPics()[key];
    if (!pic && fresh) { const shot = snapshot(this.host.townShot()); if (shot) { savePic(key, shot); pic = shot; } }
    const views = albumState(this.save).cards[subject]?.length ?? 1;
    $("cpc-pop").innerHTML = `<div class="cpc-pop-in">
      <p class="cpc-kicker">${esc(fresh ? (views > 1 ? t("A new view for your album!") : t("A postcard for your album!")) : t("Postcard"))}</p>
      ${cardHtml(c, sky, pic, true)}
      <div class="cpc-btns">${fresh ? `<button type="button" class="btn btn-secondary" data-cpc="album">${esc(t("See album"))}</button>` : ""}<button type="button" class="btn btn-primary" data-cpc="ok">${esc(fresh ? t("Lovely!") : t("Close"))}</button></div></div>`;
    $("cpc-pop").hidden = false;
    if (fresh) { this.host.sound.unlock(); vibrate(this.save.settings.vibrate, 12); track("city_postcard", { id: subject, sky }, false); }
  }

  /** Opens the album on a page (or the one last looked at). */
  open(page?: AlbumPageId): void {
    if (page) this.page = page;
    if (!this.host.open()) this.page = "buildings";
    this.render();
    if ($("collection").hidden) openModal($("collection"));
  }

  render(): void {
    const s = this.save, open = this.host.open(), pages = albumPages(s, open);
    syncAlbum(s, false);
    const have = pages.reduce((a, p) => a + p.have, 0), all = pages.reduce((a, p) => a + p.total, 0);
    $("coll-title").textContent = t("City Album");
    $("coll-sub").textContent = t("{n} of {total} collected", { n: have, total: all });
    const sum = `<p class="calb-sum">${esc(t("{n} of {total} collected", { n: have, total: all }))} · ${esc(t("{n} of {total} pages complete", { n: pages.filter(p => p.have >= p.total).length, total: pages.length }))}</p>`;
    const chips = sum + `<div class="calb-chips" role="tablist">${pages.map(p => `<button type="button" role="tab" data-calb="${p.id}" class="${p.id === this.page ? "on" : ""}${p.have >= p.total ? " full" : ""}" aria-selected="${p.id === this.page}">
      <span class="calb-ico">${PAGE_ICON[p.id]}</span><b>${esc(pageName(p.id))}</b><small>${p.have}/${p.total}</small>${p.ready ? `<i class="calb-dot claim"></i>` : p.isNew && p.id !== this.page && p.id !== "buildings" ? `<i class="calb-dot">${esc(t("New!"))}</i>` : ""}</button>`).join("")}</div>`
      + (open ? "" : `<p class="calb-later">🔒 ${esc(t("Businesses, landmarks, districts, postcards and rare finds open at City Hall level {n}", { n: 3 }))}</p>`);
    const list = $("coll-list");
    list.innerHTML = chips + `<div class="calb-page" id="calb-page"></div>`;
    list.querySelector<HTMLElement>(".calb-chips")!.onclick = e => {
      const id = (e.target as Element).closest<HTMLElement>("[data-calb]")?.dataset.calb as AlbumPageId | undefined;
      if (!id || id === this.page) return;
      this.host.sound.click();
      this.page = id;
      this.render();
    };
    const el = $("calb-page");
    if (this.page === "buildings") this.host.fillBook(el);
    else el.innerHTML = this.head(this.page) + this.body(this.page);
    el.querySelector<HTMLElement>("[data-calb-claim]")?.addEventListener("click", ev => this.claim(this.page, ev.currentTarget as HTMLElement));
    el.querySelectorAll<HTMLElement>("[data-card]").forEach(b => b.onclick = () => { const [subj, sky] = b.dataset.card!.split("|"); this.host.sound.click(); this.pop(subj, sky as CardSky, false); });
    // Looking at a page is seeing what's new on it (the chip keeps its dot for this visit).
    const wasNew = albumPage(s, this.page).isNew;
    markSeen(s, this.page);
    if (wasNew) { this.host.persist(); this.host.refresh(); }
  }

  /** The page's header: its progress, and its reward (to claim, paid, or still to earn). */
  private head(id: AlbumPageId): string {
    const p = albumPage(this.save, id), pct = Math.round((p.have / Math.max(1, p.total)) * 100);
    const reward = p.ready ? `<button type="button" class="btn btn-primary calb-claim" data-calb-claim="1">${esc(t("Page complete! Claim {n} 💎", { n: p.crystals }))}</button>`
      : p.paid ? `<span class="calb-paid">✓ ${esc(t("Page complete"))}</span>` : `<em>${esc(t("Complete the page: {n} 💎", { n: p.crystals }))}</em>`;
    return `<header class="calb-head"><div><b>${PAGE_ICON[id]} ${esc(pageName(id))}</b><small>${esc(this.hint(id))}</small></div><span class="calb-count">${p.have}/${p.total}</span></header>
      <i class="calb-bar"><i style="width:${pct}%"></i></i><div class="calb-reward">${reward}</div>`;
  }

  private hint(id: AlbumPageId): string {
    switch (id) {
      case "biz": return t("Every kind of business you've opened, in town and in the districts");
      case "sights": return t("Tap buildings and places in town to find them");
      case "dist": return t("Every district you've bought");
      case "cards": return t("A postcard comes with each district and landmark. Tap a landmark at night, at sunset, in rain or snow for a rarer view.");
      case "rare": return t("Golden customers, seasonal decorations and postcards under rare skies");
      default: return "";
    }
  }

  private body(id: AlbumPageId): string {
    const s = this.save, a = albumState(s);
    const cell = (got: boolean, icon: string, name: string, extra = "") => `<span class="alb-cell calb-cell${got ? " got" : ""}"><i>${got ? icon : "?"}</i><small>${esc(name)}</small>${extra}</span>`;
    switch (id) {
      case "biz": {
        const groups: [string, string, typeof BUSINESSES][] = [["🏙️", t("Skyhaven"), BUSINESSES.filter(b => !b.land)], ...LAND.map(l => [l.icon, t(l.name), BUSINESSES.filter(b => b.land === l.id)] as [string, string, typeof BUSINESSES])];
        return groups.map(([icon, name, list]) => {
          const n = list.filter(b => a.biz.includes(b.id)).length;
          return `<section class="calb-group"><h4>${icon} ${esc(name)} <small>${n}/${list.length}</small></h4><div class="alb-grid">${list.map(b => {
            const got = a.biz.includes(b.id);
            return `<span class="alb-cell calb-cell calb-biz${got ? " got" : ""}"><i>${got ? iconSvg(b.icon) : "?"}</i><small>${esc(got ? t(b.name) : t("Not opened yet"))}</small></span>`;
          }).join("")}</div></section>`;
        }).join("");
      }
      case "sights":
        return `<div class="alb-grid">${SIGHT_SLOTS.map(k => { const f = sightFound(s, k), info = sightInfo(f || k); return cell(!!f, info?.icon ?? "?", f && info ? t(info.name) : t("Not found yet")); }).join("")}</div>`;
      case "dist":
        return `<div class="calb-dists">${LAND.map(l => {
          const got = a.dist.includes(l.id);
          return `<div class="calb-dist${got ? " got" : ""}"><span>${got ? l.icon : LOCK_ICON}</span><div><b>${esc(t(l.name))}</b><small>${esc(got ? t("Bought") : t("Not bought yet"))}</small></div>${got ? `<i class="calb-tick">✓</i>` : ""}</div>`;
        }).join("")}</div>`;
      case "cards": {
        const pics = loadPics();
        return `<div class="calb-cards">${CARD_SUBJECTS.map(c => {
          const skies = a.cards[c.id];
          if (!skies?.length) {
            const land = LAND.find(l => `d:${l.id}` === c.id), q = c.id.startsWith("q:") ? LANDMARK_HALL[c.id.slice(2) as keyof typeof LANDMARK_HALL] : 0;
            return `<div class="cpc locked"><div class="cpc-art"><span class="cpc-ico">${LOCK_ICON}</span></div><b class="cpc-name">${esc(t(c.name))}</b><small class="cpc-how">${esc(land ? t("Opens with: {land}", { land: t(land.name) }) : t("City Hall level {n}", { n: q }))}</small></div>`;
          }
          // The rarest view on the front; the skies collected as stamps underneath.
          const best = [...skies].sort((x, y) => SKY_RARITY[y] - SKY_RARITY[x] || SKIES.indexOf(y) - SKIES.indexOf(x))[0];
          return `<button type="button" class="cpc-btn" data-card="${c.id}|${best}">${cardHtml(c, best, pics[`${c.id}:${best}`] ?? pics[`${c.id}:${skies[0]}`])}<span class="cpc-skies">${SKIES.map(k => `<i class="${skies.includes(k) ? "on" : ""}" title="${esc(skyName(k))}">${SKY_ICON[k]}</i>`).join("")}</span></button>`;
        }).join("")}</div>`;
      }
      case "rare":
        return `<div class="alb-grid">${RARE_FINDS.map(r => cell(r.got(s), r.icon, t(r.name))).join("")}</div>`;
      default: return "";
    }
  }

  private claim(id: AlbumPageId, btn: HTMLElement): void {
    const n = claimPage(this.save, id);
    if (!n) return;
    this.host.sound.purchase(); confetti(btn); vibrate(this.save.settings.vibrate, [15, 30, 15]);
    track("album_page", { page: id }, false);
    this.host.persist();
    this.render();
    // The finished page's moment, over the page itself.
    const done = document.createElement("div");
    done.className = "calb-done";
    done.innerHTML = `<span>${PAGE_ICON[id]}</span><b>${esc(t("{page} complete!", { page: pageName(id) }))}</b><small>+${n} 💎</small>`;
    $("calb-page").prepend(done);
    // (It stays until the next tap: on a slow phone a timer could take it away unseen.)
    window.setTimeout(() => document.addEventListener("pointerdown", () => done.remove(), { once: true, capture: true }), 300);
    this.host.refresh();
  }
}

/** For the tab bar and the Goals entry: is there something to claim or see? */
export { albumNews } from "../logic/cityalbum";
export const ALBUM_PAGE_IDS = PAGE_IDS;
