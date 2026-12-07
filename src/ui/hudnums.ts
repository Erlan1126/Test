// The HUD's counters (Sky Crystals): a new amount counts up from the old one and the number
// gives a small bump, so a reward feels like it lands. Going down (a purchase) or with less
// motion on, the new amount just shows.
import { stillMotion } from "./dom";

const shown = new WeakMap<HTMLElement, { n: number; raf: number }>();

/** Shows `n` in `el` (written with `fmt`), counting up when it grew. */
export function countTo(el: HTMLElement, n: number, fmt: (v: number) => string): void {
  const st = shown.get(el);
  if (!st) { shown.set(el, { n, raf: 0 }); el.textContent = fmt(n); return; }
  if (st.n === n) return;
  const from = st.n;
  st.n = n;
  cancelAnimationFrame(st.raf);
  if (n < from || stillMotion() || typeof requestAnimationFrame !== "function") { el.textContent = fmt(n); return; }
  el.classList.remove("num-bump");
  void el.offsetWidth;
  el.classList.add("num-bump");
  const t0 = performance.now(), dur = Math.min(900, 300 + (n - from) * 20);
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) ** 3;
    el.textContent = fmt(Math.round(from + (n - from) * e));
    if (k < 1) st.raf = requestAnimationFrame(step);
  };
  st.raf = requestAnimationFrame(step);
}
