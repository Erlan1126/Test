// QA's ten people, Dec 25 2026: what someone sees when they come back to an app that stayed open.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import type { Page } from "@playwright/test";

const setVis = (page: Page, v: "hidden" | "visible") => page.evaluate((v) => {
  Object.defineProperty(document, "visibilityState", { value: v, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}, v);

test("left open in the morning, back in the evening: Today greets the evening and shows what another phone logged", async ({ app: page }) => {
  await page.clock.install({ time: new Date("2026-12-16T08:00:00-05:00") });
  const auth: { h?: string; url?: string } = {}; page.on("request", (r) => { const a = r.headers().authorization; if (a) auth.h = a; if (/\/api\/day\?/.test(r.url())) auth.url = r.url(); });
  await signUpAndSetup(page); await dismissPaywall(page);
  const greet = page.locator("#screen .sky .greet");
  await expect(greet).toContainText("Good morning");
  await setVis(page, "hidden"); await page.clock.setSystemTime(new Date("2026-12-16T20:00:00-05:00"));
  const r = await page.request.post(auth.url!.replace(/\/day.*/, "/meals"), { headers: { authorization: auth.h! }, data: { day: "2026-12-16", source: "quick", quick: { name: "Lunch on the other phone", protein_g: 33, fiber_g: 0, calories: 200 } } });
  expect(r.ok(), await r.text()).toBe(true);
  await setVis(page, "visible");
  await expect(greet).toContainText("Good evening");
  await expect(page.locator("#screen .ring .mid b")).toHaveText("33");
});
