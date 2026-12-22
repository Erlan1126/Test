// The tap bot: a signed-in person tapping around at random (seeded, so a failure can be replayed).
// It fails on any JavaScript error, server error, broken text, sideways scroll, or a blank screen.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { layoutIssues } from "./audit";

const SEEDS = (process.env.QA_MONKEY_SEEDS || "1,2,3").split(",").map(Number);
const STEPS = Number(process.env.QA_MONKEY_STEPS || 80);
// Taps the bot must not make: they end the session or delete the account, which other tests cover.
const SKIP = /log out|sign out|delete|restore purchase|manage subscription|terms|privacy/i;

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

// Each seed runs as someone from 1.0 (3 free checks left) and as a new 1.1.0 customer (all AI is Pro).
for (const who of ["from 1.0", "new"] as const) test.describe(who, () => {
test.use({ qa: { newAccount: who === "new" } });
for (const seed of SEEDS) {
  test(`tap bot, seed ${seed}`, async ({ app: page, problems }) => {
    test.setTimeout(STEPS * 2500 + 90_000);
    const rand = rng(seed);
    await signUpAndSetup(page); await dismissPaywall(page);
    const trail: string[] = [];
    for (let step = 0; step < STEPS; step++) {
      const targets = await page.evaluate((skip) => {
        const root = document.querySelector("#sheet:not([hidden])") || document;
        const els = [...root.querySelectorAll<HTMLElement>("button:not([disabled]), [role=button], [role=radio], summary, input[type=checkbox], .site")]
          .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest("[inert],[hidden]") && !new RegExp(skip, "i").test(el.innerText || el.getAttribute("aria-label") || ""); });
        return els.map((el, i) => { el.dataset.qaMonkey = String(i); return (el.getAttribute("aria-label") || el.innerText || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40); });
      }, SKIP.source);
      if (!targets.length) { trail.push("(nothing to tap)"); break; }
      const i = Math.floor(rand() * targets.length);
      trail.push(targets[i]);
      const el = page.locator(`[data-qa-monkey="${i}"]`).first();
      // Fill any open text box with something plausible first, so forms can go through.
      const box = page.locator("#sheet:not([hidden]) textarea, #sheet:not([hidden]) input:not([type]), #sheet:not([hidden]) input[type=text]").first();
      if (await box.isVisible().catch(() => false) && !(await box.inputValue().catch(() => "x"))) await box.fill("chicken and rice").catch(() => {});
      await el.click({ timeout: 800 }).catch(() => {});
      await page.waitForTimeout(150 + Math.floor(rand() * 250));
      const blank = await page.evaluate(() => !(document.querySelector("#screen") as HTMLElement)?.innerText.trim() && document.querySelector("#sheet")?.hasAttribute("hidden"));
      const broken = (await layoutIssues(page)).filter((x) => x.rule === "broken-text" || x.rule === "overflow-x");
      if (blank || broken.length || problems.errors.length || problems.serverErrors.length) {
        throw new Error(`Tap bot (seed ${seed}) broke the app at step ${step + 1}.\nLast taps: ${trail.slice(-8).join(" → ")}\n`
          + (blank ? "Screen went blank.\n" : "") + broken.map((b) => `${b.rule}: ${b.detail}`).join("\n") + [...problems.errors, ...problems.serverErrors].join("\n"));
      }
    }
    expect(trail.length).toBeGreaterThan(10);
  });
}
});
