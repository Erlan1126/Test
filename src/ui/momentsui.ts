// Town moments on screen (logic/moments.ts): a small chip says what's happening and how long
// is left ("Traffic jam on Oak St! Tap the 3 cars · 0:32"), and the things to tap sit right in
// the town over their buildings: cars between two buildings, flickering windows, a lost dog at
// a building's foot, a festival tent, a resident's grumpy bubble. A choice (festival, complaint)
// opens a card only when its bubble or the chip is tapped. One at a time, only in a calm town
// with no visitor waiting, and an ignored one just passes. Less motion or low graphics: no
// flicker and no driving off, the same taps.
import { t } from "../i18n";
import { BUSINESSES, coins } from "../data/tycoon";
import { STREETS, lotAddress } from "../logic/purpose";
import { residentById } from "../logic/residents";
import {
  DOG_NAMES, FAIR_MS, MOMENT_FIRST_MS, MOMENT_MS, finishMoment, missMoment, fixCost, momentDue, momentOptions, momentTaps, planMoment, playTick, startMoment, tapSpot,
  type Moment, type MomentChoice, type MomentPay,
} from "../logic/moments";
import { gfxLow } from "../render3d/quality";
import { seeded } from "../core/rng";
import { $, esc, stillMotion, toast, vibrate } from "./dom";
import { floatLabel } from "./fx";
import { mayorChoice, neighbourFace } from "./mayor";
import { popupFree } from "./popupqueue";
import type { PeopleHost } from "./residentsui";
import { shortName } from "./residentnames";

const ICON: Record<Moment["kind"], string> = { traffic: "🚗", outage: "💡", festival: "🎪", dog: "🐶", complaint: "😤" };
const bizName = (id: string) => t(BUSINESSES.find(b => b.id === id)?.name ?? id);

/** What an ignored moment left behind (logic/moments.ts MISS_MOOD). */
const MISS_TEXT: Partial<Record<Moment["kind"], string>> = {
  outage: "The lights stayed off. A few neighbors are a little grumpy.",
  dog: "Nobody found the dog. Its owner is sad today.",
  complaint: "Nobody answered the complaint. That neighbor is still upset.",
};

export class MomentsCtl {
  mo: Moment | null = null;
  private chip: HTMLButtonElement;
  private layer: HTMLDivElement;
  private last = 0;
  private raf = 0;
  /** (Pictures and tests: keep the targets still and on screen.) */
  hold = false;

  constructor(private h: PeopleHost) {
    const city = document.getElementById("tycity") ?? document.body;
    this.chip = document.createElement("button");
    this.chip.type = "button";
    this.chip.className = "mo-chip";
    this.chip.id = "mo-chip";
    this.chip.hidden = true;
    this.chip.addEventListener("click", e => { e.stopPropagation(); this.chipTap(); });
    this.layer = document.createElement("div");
    this.layer.className = "mo-layer";
    this.layer.hidden = true;
    this.layer.addEventListener("click", e => {
      const b = (e.target as Element).closest<HTMLElement>("[data-mo]");
      if (!b) return;
      e.stopPropagation();
      this.spotTap(Number(b.dataset.mo), b);
    });
    city.appendChild(this.layer);
    city.appendChild(this.chip);
  }

  private calm(): boolean {
    return this.h.inCity() && this.h.calm() && !document.hidden && !document.body.classList.contains("photo-mode") && !document.body.classList.contains("lot-placing");
  }

  /** Once a second: counts calm play, starts one when it's due, ends one that ran out. */
  tick(now = Date.now()): void {
    const s = this.h.save, dt = this.last ? now - this.last : 0;
    this.last = now;
    if (this.mo) {
      if (now > this.mo.until && !this.hold) this.end(false);
      else this.renderChip(now);
      return;
    }
    if (!this.calm()) return;
    playTick(s, dt);
    if (!momentDue(s) || !this.h.quiet() || !popupFree()) return;
    const mo = planMoment(s, now);
    // (Nothing fits this town right now: try again a while later.)
    if (!mo) { if (s.moments) s.moments.next = s.moments.play + MOMENT_FIRST_MS; return; }
    this.begin(mo);
  }

  /** Starts a moment (the town's own pick, or a given one for pictures and tests). */
  begin(mo: Moment): void {
    startMoment(this.h.save, mo);
    this.mo = mo;
    this.h.sound.unlock();
    vibrate(this.h.save.settings.vibrate, [10, 40, 10]);
    this.h.persist();
    this.renderChip(Date.now());
    this.layer.hidden = false;
    document.body.classList.add("mo-on");
    this.go();
  }

  /** A moment of this kind, now (pictures and the debug hook: `__app.tycoon.people.moments.show("dog")`). */
  show(kind: Moment["kind"], now = Date.now()): boolean {
    const s = this.h.save, o = momentOptions(s, seeded(s.moments?.n ?? 0)).find(x => x.kind === kind);
    if (!o) return false;
    if (this.mo) this.end(false);
    this.begin({ ...o, n: s.moments?.n ?? 0, start: now, until: now + MOMENT_MS[kind], hit: [] });
    return true;
  }

  /** It's over: solved (paid) or passed by. */
  private end(solved: boolean, pay?: MomentPay | null): void {
    const mo = this.mo;
    this.mo = null;
    this.chip.hidden = true;
    this.layer.hidden = true;
    this.layer.innerHTML = "";
    this.layer.dataset.html = "";
    document.body.classList.remove("mo-on");
    // (Ignored while playing: a small mark on the residents it touched, said once.)
    if (mo && !solved) {
      const miss = missMoment(this.h.save, mo);
      if (miss) { toast(t(MISS_TEXT[mo.kind] ?? "")); this.h.persist(); this.h.render(); }
      return;
    }
    if (!mo || !pay) return;
    this.h.sound.coins();
    vibrate(this.h.save.settings.vibrate, [15, 30, 15]);
    const p = this.at(mo.spots[0]?.split("|")[0] ?? "", true);
    const what = this.payText(mo, pay);
    if (p && what) floatLabel(p[0], p[1] - 30, what, "speed");
    toast(this.doneText(mo, pay));
    this.h.persist();
    this.h.render();
  }

  private payText(mo: Moment, pay: MomentPay): string {
    if (pay.boost) return t("2× for {m} min", { m: Math.round(FAIR_MS / 60e3) });
    if (pay.cash > 0) return `+${coins(pay.cash)}`;
    if (pay.crystals) return t("+{n} 💎", { n: pay.crystals });
    return mo.who !== undefined ? "💛" : "";
  }

  private doneText(mo: Moment, pay: MomentPay): string {
    const r = mo.who !== undefined ? residentById(this.h.save, mo.who) : undefined;
    const name = r ? shortName(r) : "";
    switch (mo.kind) {
      case "traffic": return t("🚗 Traffic's moving again! The drivers tipped {cash}", { cash: coins(pay.cash) });
      case "outage": return t("💡 Lights back on! The neighbors chipped in {cash}", { cash: coins(pay.cash) });
      case "dog": return t("🐶 {dog} is home again! {name} is overjoyed: +{n} 💎", { dog: DOG_NAMES[(mo.what ?? 0) % DOG_NAMES.length], name, n: pay.crystals });
      case "festival": return pay.boost ? t("🎪 Food fair on! The {name} sells twice as much for {m} minutes", { name: bizName(pay.boost), m: Math.round(FAIR_MS / 60e3) }) : t("🎶 What a concert! Everyone's a little happier: +{n} 💎", { n: pay.crystals });
      case "complaint": return pay.cash < 0 ? t("🛠️ Sorted! {name} is much happier", { name }) : t("☕ A nice chat: {name} feels heard", { name });
    }
  }

  /** The chip's words: what's happening, what to do, the time left. */
  private chipText(mo: Moment): { text: string; sub: string } {
    const r = mo.who !== undefined ? residentById(this.h.save, mo.who) : undefined, name = r ? shortName(r) : t("A neighbor");
    const left = momentTaps(mo) - mo.hit.length;
    switch (mo.kind) {
      case "traffic": { const a = lotAddress(mo.spots[0].split("|")[0]); return { text: t("Traffic jam on {street} St!", { street: t(STREETS[a.street]) }), sub: t("Tap the cars to wave them on · {n} left", { n: left }) }; }
      case "outage": return { text: t("Power cut in the neighborhood!"), sub: t("Tap the flickering buildings · {n} left", { n: left }) };
      case "festival": return { text: t("A street festival by the {name}!", { name: bizName(mo.spots[0]) }), sub: t("Food fair or concert? Tap to choose") };
      case "dog": return { text: t("{name}'s dog {dog} is lost!", { name, dog: DOG_NAMES[(mo.what ?? 0) % DOG_NAMES.length] }), sub: t("Look round the town and tap the dog") };
      case "complaint": return { text: t("{name} has a complaint", { name }), sub: t("Tap to hear them out") };
    }
  }

  private renderChip(now: number): void {
    const mo = this.mo;
    if (!mo) return;
    const show = this.h.inCity() && !document.body.classList.contains("photo-mode");
    this.chip.hidden = !show;
    this.layer.hidden = !show;
    if (!show) return;
    const w = this.chipText(mo), secs = Math.max(0, Math.ceil((mo.until - now) / 1000));
    const html = `<span class="mo-ico" aria-hidden="true">${ICON[mo.kind]}</span><span class="mo-txt"><b>${esc(w.text)}</b><small>${esc(w.sub)}</small></span><i class="mo-time">${this.hold ? "0:30" : `0:${String(secs).padStart(2, "0")}`}</i><i class="mo-bar" style="--left:${this.hold ? 0.7 : Math.max(0, (mo.until - now) / (mo.until - mo.start)).toFixed(3)}"></i>`;
    if (this.chip.dataset.html !== html) { this.chip.dataset.html = html; this.chip.innerHTML = html; this.chip.setAttribute("aria-label", `${w.text} ${w.sub}`); }
  }

  /** Where a building stands on screen (its top or its foot). */
  private at(key: string, top: boolean): [number, number] | null {
    if (!key) return null;
    const bi = BUSINESSES.findIndex(b => b.id === key);
    const hi = bi >= 0 ? -1 : this.h.bizHomes().indexOf(key);
    const p = bi >= 0 ? this.h.bizScreen(bi, -1) : hi >= 0 ? this.h.bizScreen(-100 - hi, -1) : null;
    return p ? (top ? p.top : p.base) : null;
  }
  /** Where spot `i` is on screen. */
  private spotAt(mo: Moment, i: number): [number, number] | null {
    const sp = mo.spots[i];
    if (mo.kind === "traffic") {
      const [a, b] = sp.split("|"), p = this.at(a, false), q = this.at(b, false);
      return p && q ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 4] : null;
    }
    if (mo.kind === "dog") { const p = this.at(sp, false); return p ? [p[0] + 18, p[1] + 2] : null; }
    return this.at(sp, true);
  }

  private go(): void { if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }
  private frame(): void {
    this.raf = 0;
    const mo = this.mo;
    if (!mo) return;
    const still = stillMotion() || gfxLow();
    this.layer.classList.toggle("still", still);
    let html = "";
    // (On screen, and never one on another: each is a thumb's width from the rest.)
    const at = mo.spots.map((_, i) => { const p = this.spotAt(mo, i); return p ? [Math.max(26, Math.min(window.innerWidth - 26, p[0])), Math.max(140, Math.min(window.innerHeight - 150, p[1]))] : null; });
    for (let pass = 0; pass < 3; pass++) for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
      const p = at[a], q = at[b];
      if (!p || !q) continue;
      const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy);
      if (d >= 50) continue;
      const ux = d > 0.5 ? dx / d : 0, uy = d > 0.5 ? dy / d : 1, push = (50 - d) / 2;
      p[0] -= ux * push; p[1] -= uy * push; q[0] += ux * push; q[1] += uy * push;
    }
    mo.spots.forEach((_, i) => {
      const p = at[i], hit = mo.hit.includes(i);
      if (!p) return;
      const x = Math.max(24, Math.min(window.innerWidth - 24, p[0])), y = p[1];
      const ico = mo.kind === "outage" && hit ? "💡" : mo.kind === "traffic" && hit ? "🚙" : ICON[mo.kind];
      const label = mo.kind === "traffic" ? t("A car stuck in traffic") : mo.kind === "outage" ? t("A building with no power") : mo.kind === "dog" ? t("A lost dog") : mo.kind === "festival" ? t("The street festival") : t("A neighbor's complaint");
      html += `<button type="button" class="mo-t mo-${mo.kind}${hit ? " hit" : ""}" data-mo="${i}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px" aria-label="${esc(label)}"${hit ? " disabled" : ""}><span>${ico}</span></button>`;
    });
    if (this.layer.dataset.html !== html) { this.layer.dataset.html = html; this.layer.innerHTML = html; }
    this.go();
  }

  /** A target in the town tapped. */
  private spotTap(i: number, el: HTMLElement): void {
    const mo = this.mo;
    if (!mo) return;
    if (mo.kind === "festival") { this.chipTap(); return; }
    if (mo.kind === "complaint") { this.chipTap(); return; }
    const done = tapSpot(mo, i);
    if (!mo.hit.includes(i)) return;
    this.h.sound.click();
    vibrate(this.h.save.settings.vibrate, 8);
    el.classList.add("hit");
    this.renderChip(Date.now());
    if (done) this.end(true, finishMoment(this.h.save, mo));
  }

  /** The chip tapped: a choice opens its card; a tap-around glides to where it is. */
  chipTap(): void {
    const mo = this.mo;
    if (!mo) return;
    this.h.sound.click();
    if (mo.kind === "festival") {
      // (The card takes a moment to read: the festival waits for the answer.)
      mo.until = Math.max(mo.until, Date.now() + 30e3);
      mayorChoice(t("A street festival!"), t("The town wants a party by the {name}. What should it be?", { name: bizName(mo.spots[0]) }), [
        { label: t("🍔 Food fair"), sub: t("The {name} sells twice as much for {m} minutes", { name: bizName(mo.spots[0]), m: Math.round(FAIR_MS / 60e3) }), onPick: () => this.choose("food") },
        { label: t("🎶 Concert"), sub: t("Every resident a little happier · +2 💎"), onPick: () => this.choose("concert") },
      ], t("Maybe later"));
      return;
    }
    if (mo.kind === "complaint") {
      const r = mo.who !== undefined ? residentById(this.h.save, mo.who) : undefined;
      if (!r) { this.end(false); return; }
      mo.until = Math.max(mo.until, Date.now() + 30e3);
      const about = [t("The street lights shine right into our bedroom!"), t("Our street really needs a bench."), t("The bins on our street are overflowing!"), t("The music next door is so loud at night!")][(mo.what ?? 0) % 4];
      mayorChoice(t("A complaint"), about, [
        { label: t("🛠️ Sort it out"), sub: t("Costs {cash} · {name} much happier", { cash: coins(fixCost(this.h.save)), name: shortName(r) }), onPick: () => this.choose("fix") },
        { label: t("☕ Have a chat"), sub: t("Free · {name} a little happier", { name: shortName(r) }), onPick: () => this.choose("chat") },
      ], t("Maybe later"));
      $("mayor-face").innerHTML = neighbourFace(r.face);
      $("mayor-name").textContent = shortName(r);
      $("mayor").classList.add("neighbour");
      return;
    }
    // (Something to find or tap: a look at where it is.)
    const i = mo.spots.findIndex((_, k) => !mo.hit.includes(k));
    if (i >= 0) this.h.look(mo.spots[i].split("|")[0]);
  }

  private choose(c: MomentChoice): void {
    const mo = this.mo;
    if (!mo) return;
    this.end(true, finishMoment(this.h.save, mo, c));
  }
}
