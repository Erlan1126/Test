// The Rainbow Tower on the town screen (logic/skytower.ts, drawn by render3d/skytower3d.ts):
// its moments, and the bubble over it. A floor finished: a toast and a few coins out of the
// tower. A stage topped out: the camera flies to it, fireworks, and a
// card with the reward. Every moment waits for a calm screen (ui/popupqueue.ts), so it never
// lands on top of another card; the next one comes on a later tick.
import { t } from "../i18n";
import { coins } from "../data/tycoon";
import { gateOpen } from "../logic/gates";
import { stageEnds, stageNow, towerFinished, towerFloors, towerTick, TOWER_FLOORS, TOWER_STAGES, TOWER_STEPS, type TowerMoment } from "../logic/skytower";
import { earn, hallLevel, perSecond } from "../logic/tycoon";
import type { SaveData } from "../logic/save";
import { TOWER_LANDMARK } from "../render3d/skytower3d";
import type { Sound } from "../sound";
import { track } from "../stats";
import { $, esc, toast, vibrate } from "./dom";
import { coinBurst, fireworks, floatLabel } from "./fx";
import { holdPopups, popupFree } from "./popupqueue";

export interface TowerHost {
  readonly save: SaveData;
  readonly sound: Sound;
  persist(): void;
  /** The city's sights (the tower is "skytower"), and where sight k is on screen. */
  sights(): { kind: string; key: string }[];
  bizScreen(i: number, height: number): { base: [number, number]; top: [number, number] } | null;
  visitLandmark(rank: number, ms: number): boolean;
  /** Something else is on right now (a big event, a level-up). */
  busy(): boolean;
  refresh(): void;
  coinHtml: string;
}

/** How long the camera stays on the tower when a stage is topped out, before the card. */
const TOPPED_LOOK_MS = 3800;

/** "5h 20m" or "40m" (as the build timers write it: ui/tycoon.ts fmtLeft). */
const left = (ms: number): string => {
  const m = Math.max(1, Math.ceil(ms / 60e3)), h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

export class SkyTowerUI {
  private next = 0;
  constructor(private readonly host: () => TowerHost) {}

  /** Where the tower is on screen (its top), or null when it isn't in view. */
  private screen(): [number, number] | null {
    const h = this.host(), k = h.sights().findIndex(sg => sg.key === "skytower");
    return k < 0 ? null : h.bizScreen(-1000 - k, -1)?.top ?? null;
  }

  /** Every couple of seconds in the town: moves the tower on, and shows the next moment once
   *  the screen is calm. */
  tick(now: number, inCity: boolean): void {
    if (now < this.next) return;
    this.next = now + 2000;
    const h = this.host(), s = h.save;
    if (!gateOpen(s, "tower") || !inCity || s.tycoon.tips < 3 || h.busy() || !popupFree() || document.visibilityState === "hidden") return;
    const was = towerFloors(s.skytower, now), started = s.skytower?.at.length ?? 0;
    const m = towerTick(s, hallLevel(s), now, perSecond(s, now, false));
    if ((s.skytower?.at.length ?? 0) !== started) {
      // A new stage starts: the builders are back, the crane goes up.
      toast(t("🏗️ The Rainbow Tower's next stage has started! Watch it grow over the next day"));
      h.persist(); h.refresh();
    }
    if (!m) { if (towerFloors(s.skytower, now) !== was) h.refresh(); return; }
    this.show(m);
  }

  private show(m: TowerMoment): void {
    const h = this.host(), s = h.save;
    earn(s, m.cash);
    s.crystals += m.crystals;
    h.persist();
    h.refresh();
    track("rainbow_tower", { stage: m.stage + 1, step: m.step }, false);
    const at = this.screen();
    if (m.step < TOWER_STEPS) {
      // A floor finished: a few coins out of the tower and a line about it.
      h.sound.hammer();
      window.setTimeout(() => h.sound.coins(), 250);
      if (at) { coinBurst(at[0], at[1], 8, h.coinHtml); floatLabel(at[0], at[1] - 30, `+${coins(m.cash)}`, "speed"); }
      toast(t("🌈 Rainbow Tower: floor {f} of {total} is up! +{n}", { f: m.stage * TOWER_FLOORS + m.step, total: TOWER_STAGES * TOWER_FLOORS, n: coins(m.cash) }));
      vibrate(s.settings.vibrate, [10, 20, 10]);
      return;
    }
    // Topped out: the camera goes to it, fireworks, then the card.
    holdPopups("tower", true, TOPPED_LOOK_MS + 500);
    h.visitLandmark(TOWER_LANDMARK, TOPPED_LOOK_MS);
    h.sound.tada();
    fireworks(3);
    vibrate(s.settings.vibrate, [20, 40, 20, 40, 40]);
    window.setTimeout(() => this.card(m), TOPPED_LOOK_MS);
  }

  /** The card for a stage topped out (the reward dialog, with its own title). */
  private card(m: TowerMoment): void {
    const h = this.host(), last = m.stage + 1 >= TOWER_STAGES;
    const el = $("rewards"), title = $("rewards-title"), burst = el.querySelector<HTMLElement>(".reward-burst");
    const was = { title: title.textContent, burst: burst?.textContent ?? "" };
    title.textContent = last ? t("The Rainbow Tower is finished!") : t("Rainbow Tower: stage {n} of {total} topped out!", { n: m.stage + 1, total: TOWER_STAGES });
    if (burst) burst.textContent = "🌈";
    const lines = [
      t("🏗️ {n} floors up, and a party on the roof", { n: (m.stage + 1) * TOWER_FLOORS }),
      `💵 +${coins(m.cash)}`,
      ...(m.crystals ? [t("💎 +{n} crystals", { n: m.crystals })] : []),
      last ? t("🗼 Its beacon now shines over the whole city") : t("⏭️ The next stage starts with City Hall level {n}", { n: hallLevel(h.save) >= 7 + m.stage + 1 ? hallLevel(h.save) : 7 + m.stage + 1 }),
    ];
    $("reward-lines").replaceChildren(...lines.map((text, i) => {
      const d = document.createElement("div");
      d.className = "reward-line";
      d.style.animationDelay = `${0.08 * i}s`;
      d.textContent = text;
      return d;
    }));
    $("gift-track").hidden = true;
    el.hidden = false;
    h.sound.unlock();
    h.sound.coins();
    // (Its own title and picture go back once it's closed: the same dialog collects the daily gifts.)
    const restore = () => { title.textContent = was.title; if (burst) burst.textContent = was.burst; };
    $("rewards-ok").addEventListener("click", restore, { once: true });
  }

  /** The bubble over the tower while a stage goes up: how long until it's topped out. */
  tag(now: number): string {
    const h = this.host(), s = h.save;
    if (!gateOpen(s, "tower") || towerFinished(s.skytower, now)) return "";
    const k = h.sights().findIndex(sg => sg.key === "skytower"), end = stageEnds(s.skytower, now);
    if (k < 0 || !end) return "";
    return `<button type="button" class="tag bub build-tm tower-tm" data-tag="skytower" data-i="${-1000 - k}" data-h="-1" data-k="info" data-end="${end}" aria-label="${esc(t("Rainbow Tower"))}"><span class="tag-ico">🌈</span><b class="tm-t">${esc(left(end - now))}</b></button>`;
  }

  /** What the tower's card says: floors built, and when the stage being built is topped out. */
  stats(now: number): { floors: string; next: string; text: string } {
    const s = this.host().save, tw = s.skytower, done = towerFinished(tw, now), i = stageNow(tw, now), end = stageEnds(tw, now);
    return {
      floors: `${towerFloors(tw, now)}/${TOWER_STAGES * TOWER_FLOORS}`,
      next: done ? t("Finished") : i >= 0 ? left(end - now) : t("City Hall Lv {n}", { n: 7 + (tw?.at.length ?? 0) }),
      text: done ? t("Finished at last: its beacon shines over the whole city.") : t("Each City Hall level from 7 adds a stage of six floors, built over about a day. Every stage topped out pays a reward."),
    };
  }
}
