// A picture run must never pass with a screen or the font missing (promise T3, Dec 20). Shared by screens.spec.ts (the
// gate) and pictures.spec.ts (pictures for his OK). Each run has one list: picture name -> what must be on the screen.
//   - before a picture: that thing is visible, the brand font (Fraunces) is loaded and in use, day or night is right
//   - at the end: every name on the list was taken, and nothing that isn't on it
import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { UI } from "./ui";

export type States = Record<string, (p: Page) => Locator>;
// The screen or sheet with this heading; onTab also checks which tab is lit.
export const page = (h: RegExp) => (p: Page) => p.locator("#screen").getByRole("heading", { level: 1, name: h });
export const onTab = (name: string, inside = "h1") => (p: Page) => p.locator(`body:has(#sheet[hidden]):has(#tabs [data-tab="${name}"].on) #screen ${inside}`).first();
export const sheet = (h: RegExp) => (p: Page) => UI.sheet(p).getByRole("heading", { level: 1, name: h });

/** "" when Fraunces is loaded and drawn on this screen, else what is wrong. A missing file, a renamed font or a lost CSS rule all show here. */
export const fontProblem = (page: Page) => page.evaluate(async () => {
  const bare = (f: string) => f.trim().replace(/["']/g, "");
  const face = [...document.fonts].find((f) => bare(f.family) === "Fraunces");
  if (!face) return "Fraunces is not declared (@font-face missing)";
  await face.load().catch(() => {});
  if (face.status !== "loaded") return `Fraunces did not load (${face.status})`;
  // An open sheet with a heading is judged alone, so the page behind it can't hide a sheet that lost the font (QA, Dec 23).
  const open = document.querySelector("#sheet:not([hidden])"), root = open?.querySelector("h1, h2") ? open : document.querySelector("#screen")!;
  const used = [...root.querySelectorAll<HTMLElement>("*")].some((e) =>
    bare(getComputedStyle(e).fontFamily.split(",")[0]) === "Fraunces" && e.getClientRects().length > 0 && !!e.textContent!.trim());
  return used ? "" : "no text on this screen or sheet uses Fraunces";
});

export function strict(page: Page, states: States, opts: { night?: boolean } = {}) {
  const taken: string[] = [];
  return {
    /** Call right before the picture. */
    async check(name: string) {
      expect(Object.keys(states), `${name} is not on the list of expected pictures`).toContain(name);
      await expect(states[name](page), `${name}: the screen it should show is missing`).toBeVisible();
      expect(await fontProblem(page), `${name}: brand font`).toBe("");
      // The app marks night once someone is signed in; before that (welcome, setup) only the drawn sky changes.
      if (opts.night !== undefined && await page.locator("#tabs").isVisible()) expect(await page.evaluate(() => document.documentElement.hasAttribute("data-night")), `${name}: ${opts.night ? "night" : "day"} sky`).toBe(opts.night);
      taken.push(name);
    },
    /** Call at the end of the run. */
    done() { expect([...taken].sort(), "every expected picture was taken, once").toEqual(Object.keys(states).sort()); },
  };
}
