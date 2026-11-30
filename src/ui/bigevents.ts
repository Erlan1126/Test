// The big town events on the town screen (logic/bigevents.ts, render3d/bigevents.ts): the
// play-time clock (once a second), a one-line banner with a countdown while one is on, the tap
// bubbles over what can be tapped (a stall, the star, a broken roof, the bus), the reward with
// the usual coins and float, and a short goodbye line at the end. Missing one is fine.
// From City Hall level 7 a rare visitor (a balloon, a circus, a UFO) now and then takes the
// place of one: its gift pays crystals too, with confetti and a fanfare.
import { t } from "../i18n";
import { BUSINESSES, coins } from "../data/tycoon";
import { gateOpen } from "../logic/gates";
import { earn, levelOf, perSecond } from "../logic/tycoon";
import {
  bigOver, bigTap, bigTapOpen, bigTick, countdown, endBig, isRare, newBig, pickBig, pickRare, rareDue, rareTick, smallHold, startBig, BUS_MULT, FEST_MULT, RARE_CRYSTALS, STORM_RAIN_MS,
  type BigKind, type BigRun, type BigTown,
} from "../logic/bigevents";
import type { SaveData } from "../logic/save";
import type { Sound } from "../sound";
import { track } from "../stats";
import { $, openModalEl, toast, vibrate } from "./dom";
import { burst, coinBurst, confetti, floatLabel } from "./fx";
import { holdPopups, popupFree } from "./popupqueue";

/** What the town's 3D view does for the big events (Renderer3D). */
export interface BigTownView {
  bigStart(kind: BigKind, biz: number[], roofs: number[]): void;
  bigDone(k: number): void;
  bigEnd(): void;
  bigRoofs(): number;
  bigPins(n: number): ([number, number] | null)[];
  bigLook(ms: number): void;
}

export interface BigHost {
  readonly save: SaveData;
  readonly sound: Sound;
  persist(): void;
  /** The 3D town (null without it: no big events then). */
  view(): BigTownView | null;
  /** Rain over the town for `ms` (the storm). */
  rain(ms: number): void;
  /** Something else is on right now: a small event, a level-up, the parade. */
  busy(): boolean;
  /** Redraws the business list (a boost started or ended). */
  refresh(): void;
  /** Where a business is on screen (as bizScreen). */
  bizScreen(i: number, height: number): { base: [number, number]; top: [number, number] } | null;
  coinHtml: string;
}

/** The bubble on each kind's tap targets. */
const PIN_ICON: Record<BigKind, string[]> = { festival: ["🌮", "🍕", "🧁", "🍦"], celebrity: ["⭐"], storm: ["🔨"], bus: ["🎟️"], balloon: ["🎁"], circus: ["🎪"], ufo: ["👽"] };
/** How long the goodbye line stays. */
const BYE_MS = 3500;
/** When the bus's tourists reach their shops (render3d/bigevents.ts: they set off after the
 *  drive in and walk for a few seconds). */
const TOURISTS_ARRIVE_MS = 16000;
/** How long the camera goes to the event: as it starts, and when the banner's Look is tapped. */
const LOOK_MS = 5000;

export class BigEventsUI {
  run: BigRun | null = null;
  private endedAt = 0;
  private busyAt = 0;
  private next = 0;
  private lastSec = 0;
  private saveAt = 0;
  private banner: HTMLElement | null = null;
  private byeTimer = 0;
  private pins: HTMLButtonElement[] = [];
  private timers: number[] = [];
  constructor(private readonly host: () => BigHost) {}

  /** Should the small events (VIPs, critics, power cuts, rush hours, golden customers) hold
   *  off? While a big one is on, just after, and just before one is due. */
  hold(now = Date.now()): boolean { return smallHold(this.host().save.bigEvents, this.run, this.endedAt, now); }

  private town(): BigTown {
    const s = this.host().save;
    return { owned: BUSINESSES.filter(b => levelOf(s, b.id) > 0).map(b => b.id), homes: this.host().view()?.bigRoofs() ?? 0 };
  }

  /** Called every frame in the town: the clock once a second, the bubbles every frame. */
  tick(now: number, inCity: boolean): void {
    const h = this.host(), s = h.save;
    if (this.run) this.placePins(inCity);
    if (now < this.next) return;
    const dt = this.lastSec ? now - this.lastSec : 0;
    this.next = now + 1000;
    this.lastSec = now;
    const open = gateOpen(s, "big") && s.tycoon.tips >= 3 && !!h.view();
    if (!open) return;
    s.bigEvents ??= newBig();
    const calm = inCity && popupFree() && !document.body.classList.contains("tabs-open") && !document.body.classList.contains("photo-mode");
    if (h.busy() || (inCity && !!openModalEl())) this.busyAt = now;
    if (this.run) {
      if (bigOver(this.run, now)) this.finish(now);
      else this.showBanner(now);
      return;
    }
    // (Play time counts while the town is on screen and the app is in front.)
    const playing = inCity && document.visibilityState !== "hidden";
    // (The rare visitors' own clock, from City Hall level 7.)
    rareTick(s.bigEvents, playing ? dt : 0, gateOpen(s, "rare"));
    if (bigTick(s.bigEvents, playing ? dt : 0, { open, calm, now, busyAt: this.busyAt })) { this.start(); return; }
    if (playing && now - this.saveAt > 20000) { this.saveAt = now; h.persist(); }
  }

  /** Starts a big event now (the clock's, or ?debug's with a kind). */
  start(want?: BigKind): boolean {
    const h = this.host(), s = h.save, view = h.view();
    if (this.run || !view) return false;
    const b = (s.bigEvents ??= newBig()), town = this.town();
    const kind = want ?? (rareDue(b, gateOpen(s, "rare")) ? pickRare(b, town) : pickBig(b, town));
    if (!kind) { b.wait = 60e3; return false; }
    const now = Date.now(), run = startBig(b, kind, town, now);
    this.run = run;
    const idx = (id: string) => BUSINESSES.findIndex(x => x.id === id);
    view.bigStart(kind, kind === "celebrity" || kind === "ufo" ? run.targets.map(idx).filter(i => i >= 0) : kind === "bus" ? run.shops.map(idx) : [], kind === "storm" ? run.targets.map(Number) : []);
    if (isRare(kind)) { h.sound.unlock(); window.setTimeout(() => h.sound.whoosh(), 400); }
    else if (kind === "storm") { h.rain(STORM_RAIN_MS + 1500); h.sound.wind(); window.setTimeout(() => h.sound.thunder(), 1200); }
    else if (kind === "celebrity") h.sound.golden();
    else if (kind === "festival") h.sound.cheer();
    else h.sound.whoosh();
    vibrate(s.settings.vibrate, [10, 40, 10]);
    if (kind === "bus") {
      // (The tourists reach their shops: the ×2 shows over each.)
      this.timers.push(window.setTimeout(() => {
        if (this.run !== run) return;
        for (const id of run.shops) { const p = h.bizScreen(idx(id), -1); if (p) floatLabel(p.top[0], p.top[1] - 20, t("Tourists ×{n}", { n: BUS_MULT }), "speed"); }
      }, TOURISTS_ARRIVE_MS));
    }
    this.makePins(run);
    view.bigLook(kind === "bus" ? 9000 : LOOK_MS);
    // (While the camera flies to it, nothing else pops up over the moment.)
    holdPopups("big", true, kind === "bus" ? 9000 : LOOK_MS);
    this.showBanner(now);
    track("big_event", { kind }, false);
    h.persist();
    h.refresh();
    return true;
  }

  private makePins(run: BigRun): void {
    this.clearPins();
    const icons = PIN_ICON[run.kind];
    this.pins = run.targets.map((_, k) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `big-pin big-${run.kind}`;
      el.innerHTML = `<span aria-hidden="true">${icons[k % icons.length]}</span>${run.kind === "celebrity" || run.kind === "bus" || isRare(run.kind) ? `<b>${t("Tap!")}</b>` : ""}`;
      el.setAttribute("aria-label", isRare(run.kind) ? t("Tap the rare visitor for a gift") : run.kind === "celebrity" ? t("Tap the celebrity for a tip") : run.kind === "storm" ? t("Fix this roof") : run.kind === "bus" ? t("Tap the bus for a bonus") : t("Taste the festival food"));
      el.hidden = true;
      el.addEventListener("click", e => { e.stopPropagation(); this.tap(k, el); });
      $("tycity").appendChild(el);
      return el;
    });
  }
  private clearPins(): void { this.pins.forEach(p => p.remove()); this.pins = []; }

  private placePins(inCity: boolean): void {
    const run = this.run!, view = this.host().view();
    if (!view || !this.pins.length) return;
    const now = Date.now(), at = inCity ? view.bigPins(this.pins.length) : [];
    this.pins.forEach((el, k) => {
      const p = at[k], show = !!p && bigTapOpen(run, k, now);
      if (el.hidden === show) el.hidden = !show;
      if (show) el.style.transform = `translate(${Math.round(p![0])}px, ${Math.round(p![1])}px) translate(-50%, -100%)`;
    });
  }

  /** Target k was tapped: its reward. */
  tap(k: number, el?: HTMLElement): boolean {
    const h = this.host(), s = h.save, run = this.run, now = Date.now();
    if (!run) return false;
    const n = bigTap(run, k, perSecond(s, now, false), now);
    if (!n) return false;
    earn(s, n);
    const rare = isRare(run.kind);
    if (rare) s.crystals += RARE_CRYSTALS;
    h.view()?.bigDone(k);
    h.sound.coins();
    vibrate(s.settings.vibrate, [10, 20, 10]);
    const r = (el ?? this.pins[k])?.getBoundingClientRect(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 2;
    coinBurst(x, y, run.kind === "celebrity" || rare ? 12 : 6, h.coinHtml);
    floatLabel(x, y - 36, rare ? `+${coins(n)} · +${RARE_CRYSTALS} 💎` : `+${coins(n)}`, "speed");
    if (this.pins[k]) this.pins[k].hidden = true;
    if (run.kind === "celebrity") {
      // (A photo with the star: the screen flashes like a camera.)
      h.sound.star();
      const f = document.createElement("div");
      f.id = "photo-flash";
      document.body.appendChild(f);
      window.setTimeout(() => f.remove(), 500);
      toast(t("📸 A selfie with the star! +{n}", { n: coins(n) }));
    } else if (run.kind === "bus") toast(t("🚌 The tour guide tips you +{n}!", { n: coins(n) }));
    else if (rare) {
      // (A rare one: confetti and a fanfare, and the gift said in full.)
      confetti();
      window.setTimeout(() => h.sound.tada(), 150);
      vibrate(s.settings.vibrate, [20, 40, 20, 40, 30]);
      toast(run.kind === "balloon" ? t("🎈 A gift from the balloon! +{n} and {c} crystals", { n: coins(n), c: RARE_CRYSTALS })
        : run.kind === "circus" ? t("🎪 Front-row seats! +{n} and {c} crystals", { n: coins(n), c: RARE_CRYSTALS })
          : t("👽 The visitors loved your city! +{n} and {c} crystals", { n: coins(n), c: RARE_CRYSTALS }));
      track("rare_visitor", { kind: run.kind }, false);
    }
    if (el) burst(el, 12);
    track("big_tap", { kind: run.kind }, false);
    h.persist();
    if (bigOver(run, now)) this.finish(now);
    return true;
  }

  /** The event is over: it packs up, and the next one is a fresh 10-20 minutes away. */
  private finish(now: number): void {
    const h = this.host(), run = this.run;
    if (!run) return;
    this.run = null;
    this.endedAt = now;
    this.timers.forEach(clearTimeout); this.timers = [];
    this.clearPins();
    if (h.save.bigEvents) endBig(h.save.bigEvents, run);
    const all = run.done.length > 0 && run.done.every(Boolean);
    // (A star who just had their photo taken cheers for a moment before leaving.)
    if (run.kind === "celebrity" && all) window.setTimeout(() => { if (!this.run) h.view()?.bigEnd(); }, 2500);
    else h.view()?.bigEnd();
    const bye = run.kind === "festival" ? t("🎪 That's a wrap! See you at the next festival")
      : run.kind === "celebrity" ? (all ? t("⭐ What a photo! The star waves goodbye") : t("⭐ The star has left town"))
        : run.kind === "storm" ? (all ? t("☀️ All fixed! The town shines again") : t("☀️ The storm has passed"))
            : run.kind === "balloon" ? t("🎈 The balloon drifts away over the sea")
              : run.kind === "circus" ? t("🎪 The circus packs up for the next town")
                : run.kind === "ufo" ? t("👽 Whoosh! The UFO zooms off to the stars")
                  : t("🚌 The tourists wave goodbye!");
    this.setBanner(bye);
    clearTimeout(this.byeTimer);
    this.byeTimer = window.setTimeout(() => this.hideBanner(), BYE_MS);
    h.persist();
    h.refresh();
  }

  private bannerText(now: number): string {
    const run = this.run!, left = countdown(run.until, now);
    if (run.kind === "festival") return t("🎪 Food festival! Food ×{n} · {time}", { n: FEST_MULT, time: left });
    if (run.kind === "celebrity") return t("⭐ A celebrity is in town! Tap them · {time}", { time: left });
    if (run.kind === "storm") return now < run.at + STORM_RAIN_MS ? t("🌧️ A storm is blowing through!") : t("🔨 Storm damage! Tap the roofs · {time}", { time: left });
    if (run.kind === "balloon") return t("🎈 Rare visitor! A hot-air balloon · tap it · {time}", { time: left });
    if (run.kind === "circus") return t("🎪 Rare visitor! The circus is in town · tap the tent · {time}", { time: left });
    if (run.kind === "ufo") return t("👽 Rare visitor! A UFO is hovering · tap it · {time}", { time: left });
    return t("🚌 Tourists are here! Shops ×{n} · {time}", { n: BUS_MULT, time: left });
  }
  private showBanner(now: number): void { this.setBanner(this.bannerText(now)); }

  private setBanner(text: string): void {
    if (!this.banner) {
      const el = document.createElement("div");
      el.className = "parade-banner big-banner";
      el.setAttribute("role", "status");
      el.innerHTML = `<span class="pb-text"></span><button type="button" class="pb-watch"></button>`;
      el.querySelector("button")!.addEventListener("click", e => {
        e.stopPropagation();
        const h = this.host();
        h.sound.click();
        h.view()?.bigLook(LOOK_MS);
      });
      $("tycity").appendChild(el);
      this.banner = el;
    }
    const tx = this.banner.querySelector(".pb-text")!, look = this.banner.querySelector<HTMLElement>(".pb-watch")!;
    if (tx.textContent !== text) tx.textContent = text;
    look.textContent = t("Look");
    look.hidden = !this.run;
    this.banner.dataset.kind = this.run?.kind ?? "";
    if (this.banner.hidden || this.banner.classList.contains("out")) { clearTimeout(this.byeTimer); this.banner.hidden = false; this.banner.classList.remove("out"); }
  }

  private hideBanner(): void {
    const el = this.banner;
    if (!el || el.hidden || this.run) return;
    el.classList.add("out");
    window.setTimeout(() => { if (el.classList.contains("out")) el.hidden = true; }, 300);
  }
}
