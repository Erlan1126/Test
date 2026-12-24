import { execFileSync } from "node:child_process";
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import type { Page } from "@playwright/test";

// The meal names under the ring stay inside the card, below the ring and above what comes next.
// Before this, a day with breakfast, lunch, snack and dinner ran past both edges of the card.
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
const CLOCK = { Breakfast: "08:10", Lunch: "12:10", Snack: "15:30", Dinner: "18:40" } as const;
type Slot = keyof typeof CLOCK;

/** One 120 g meal at each time of day, on the phone's own day, then a fresh start of the app. */
async function eat(page: Page, slots: Slot[]) {
  const { token, day, zone } = await page.evaluate(() => { const d = new Date(), z = (n: number) => String(n).padStart(2, "0");
    return { token: localStorage.getItem("CapacitorStorage.token"), day: `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }; });
  for (const s of slots) {
    const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ day, quick: { name: `Key ${s}`, protein_g: 120, fiber_g: 2, calories: 600 }, source: "entered" }) });
    const m = await r.json(); expect(r.ok, JSON.stringify(m)).toBe(true); expect(String(m.id)).toMatch(/^[\w-]+$/);
    execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-qc", `update meals set created_at = ('${day} ${CLOCK[s]}'::timestamp at time zone '${zone}') where id = '${m.id}'`]);
  }
  await page.reload(); await expect(page.locator(".ring-legend span")).toHaveCount(slots.length);
}
const boxes = (page: Page) => page.evaluate(() => {
  const key = document.querySelector(".ring-legend")!, ring = key.closest(".ring")!, card = ring.closest(".card") ?? ring.parentElement!;
  const r = (e: Element) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
  const next = [...card.children].filter((e) => e !== ring && (e as HTMLElement).offsetHeight && r(e).t > r(ring).t + 20).map((e) => r(e).t);
  return { card: r(card), svg: r(ring.querySelector("svg")!), names: [...key.children].map(r), next: next.length ? Math.min(...next) : Infinity };
});

for (const slots of [["Breakfast", "Lunch", "Dinner"], ["Breakfast", "Lunch", "Snack", "Dinner"]] as Slot[][])
  for (const [width, height] of [[393, 852], [360, 780], [320, 568]] as const)
    for (const text of ["normal", "largest"] as const)
      test(`Today: ${slots.length} meal names fit under the ring at ${width} px, ${text} text`, async ({ app: page }) => {
        await page.setViewportSize({ width, height }); await signUpAndSetup(page); await dismissPaywall(page); await eat(page, slots);
        if (text === "largest") { await page.addStyleTag({ content: "html{font-size:53px!important}" }); await page.evaluate(() => dispatchEvent(new Event("resize"))); await expect(page.locator("html")).toHaveAttribute("data-big-type", ""); }
        await page.waitForTimeout(400); const b = await boxes(page);
        for (const n of b.names) { expect(n.l, "left edge").toBeGreaterThanOrEqual(b.card.l + 8); expect(n.r, "right edge").toBeLessThanOrEqual(b.card.r - 8);
          expect(n.t, "below the ring").toBeGreaterThanOrEqual(b.svg.b); expect(n.b, "inside the card").toBeLessThanOrEqual(b.card.b - 4); expect(n.b, "above the next line").toBeLessThanOrEqual(b.next); }
        for (const [i, a] of b.names.entries()) for (const c of b.names.slice(i + 1)) expect(a.r <= c.l || c.r <= a.l || a.b <= c.t + 1 || c.b <= a.t + 1, "names don't touch").toBe(true);
        if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/key-${slots.length}-${width}-${text}.png` });
      });
