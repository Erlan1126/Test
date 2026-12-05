// The motion pass's small helpers (see motion.css and docs/BUILDAROO-ANIMATIONS.md):
//  - leaving: a pop-up that is hidden slides away instead of vanishing in one frame. A copy
//    plays the exit, so the game sees the real one closed at once (like the menus' ghostOut).
//  - town bubbles: a bubble that wasn't there before pops in, and every bubble floats on one
//    shared beat that doesn't restart each time the bubbles are redrawn.
import "./motion.css";
import { stillMotion } from "./dom";

/** The shared "tap me" / float beat, in ms (motion.css --beat). */
export const BEAT_MS = 2400;
/** How long an exit plays (motion.css --t-exit), plus a little. */
const EXIT_MS = 220;

const ghosts = new WeakMap<HTMLElement, HTMLElement>();

function leaveCopy(el: HTMLElement): void {
  ghosts.get(el)?.remove();
  if (stillMotion() || !el.parentElement) return;
  const g = el.cloneNode(true) as HTMLElement;
  // (The copy keeps its own id so it keeps its look: it sits after the real one in the page,
  // so looking the id up still finds the real one. The ids inside it are dropped.)
  g.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
  g.hidden = false;
  g.classList.add("motion-leave");
  g.setAttribute("aria-hidden", "true");
  g.inert = true;
  g.style.pointerEvents = "none";
  el.after(g);
  ghosts.set(el, g);
  window.setTimeout(() => { g.remove(); if (ghosts.get(el) === g) ghosts.delete(el); }, EXIT_MS);
}

/** Pop-ups that slide away when hidden: the message pop-up, the building card and the Next
 *  step pill. Watches their `hidden` attribute, so every place that hides them gets it. */
export function startLeaving(ids: string[] = ["toast", "tcy-card", "tcy-next"]): void {
  if (typeof MutationObserver === "undefined") return;
  const mo = new MutationObserver(list => {
    for (const m of list) {
      const el = m.target as HTMLElement;
      const was = m.oldValue !== null, now = el.hidden;
      if (now && !was) leaveCopy(el);
      else if (!now && was) { ghosts.get(el)?.remove(); ghosts.delete(el); }
    }
  });
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) mo.observe(el, { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true });
  }
}

/** Removes an element after it plays its exit (`.motion-leave`). Its id goes at once, so a new
 *  one can take its place straight away. */
export function leaveRemove(el: HTMLElement | null): void {
  if (!el) return;
  if (stillMotion()) { el.remove(); return; }
  el.removeAttribute("id");
  el.classList.add("motion-leave");
  el.style.pointerEvents = "none";
  window.setTimeout(() => el.remove(), EXIT_MS);
}

const tagKeys = new WeakMap<HTMLElement, Set<string>>();
/** After the town's bubbles are redrawn: new ones pop in, all keep one shared float beat. */
export function tagMotion(box: HTMLElement): void {
  box.style.setProperty("--bob-phase", `${-Math.round(performance.now() % BEAT_MS)}ms`);
  const before = tagKeys.get(box), now = new Set<string>();
  let n = 0;
  box.querySelectorAll<HTMLElement>(".tag[data-tag]").forEach(tg => {
    const k = tg.dataset.tag!;
    now.add(k);
    if (before && !before.has(k) && !stillMotion()) {
      // (Several at once, like the "+" on every free lot while placing: one after another.)
      const d = Math.min(n++, 8) * 35;
      tg.classList.add("tag-new");
      if (d) tg.style.animationDelay = `${d}ms`;
      window.setTimeout(() => { tg.classList.remove("tag-new"); tg.style.animationDelay = ""; }, 420 + d);
    }
  });
  tagKeys.set(box, now);
}
