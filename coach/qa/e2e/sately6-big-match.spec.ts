// The corrections after comparing the big update with his approved pictures (Dec 24).
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";

test("Reminders: every switch lines up at the right edge, the time sits before it, and a line parts each row", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click(); await page.locator("#rem").click();
  await expect(UI.sheet(page).getByText("The day before your shot")).toBeVisible();
  const r = await UI.sheet(page).evaluate((s) => ({
    rights: [...s.querySelectorAll(".toggle i")].map((i) => Math.round(i.getBoundingClientRect().right)),
    gaps: [...s.querySelectorAll(".timerow")].map((t) => t.querySelector(".toggle i")!.getBoundingClientRect().left - t.querySelector(".timebtn")!.getBoundingClientRect().right),
    lines: [...s.querySelectorAll(".card > .timerow + *, .card > .toggle + .toggle")].map((e) => parseFloat(getComputedStyle(e).borderTopWidth)),
  }));
  expect(new Set(r.rights).size, `switch edges ${r.rights}`).toBe(1);
  for (const g of r.gaps) expect(g).toBeGreaterThanOrEqual(8);
  for (const l of r.lines) expect(l, "a line above the row").toBeGreaterThan(0);
});

test("Calendar: no title shows behind the open panel, it comes back after, and a dot is nearer its own date than the next", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const title = page.locator(".sky .greet");
  await page.locator("#cal").click();
  await expect(title).toHaveCSS("opacity", "0");
  await page.locator("#dp-t").click();
  const [own, next] = await page.locator(".dp-m").evaluate((m) => {
    const b = [...m.querySelectorAll("[data-d]")], a = b[7], c = b[14], text = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e.querySelector("b")!); return g.getBoundingClientRect(); };
    const dot = a.querySelector("i")!.getBoundingClientRect(); return [dot.top - text(a).bottom, text(c).top - dot.bottom];
  });
  expect(next, `own ${own}, next ${next}`).toBeGreaterThan(own * 1.5);
  await page.keyboard.press("Escape");
  await expect(title).toHaveCSS("opacity", "1");
});
