// Deep sweep: edge cases beyond the everyday journeys. Run on demand (project "sweep"); the ones that
// prove stable move into the gate.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import { layoutIssues } from "./audit";

const tokenOf = (page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const localDay = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const serverDay = async (token: string, day = localDay()) => (await fetch(`${SERVER}/api/day?day=${day}`, { headers: { authorization: `Bearer ${token}` } })).json();
const noBlank = async (page) => expect(page.locator("#screen")).not.toHaveText(/^\s*$/);
const report = (issues) => issues.filter((i) => !["tap-target"].includes(i.rule)).map((i) => `${i.rule}: ${i.detail}`);

// ---------- big text (iOS Larger Text / Dynamic Type) ----------
for (const px of [23, 28]) {
  test(`big text ${px}pt: Today, Progress, You and the main sheets still fit`, async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await page.addStyleTag({ content: `html{font-size:${px}px !important}` });
    await page.evaluate(() => dispatchEvent(new Event("resize"))); // the app sets data-big-type on resize, as on a phone with this text size
    const found: Record<string, string[]> = {};
    const look = async (label: string) => { await page.waitForTimeout(300); const r = report(await layoutIssues(page)); if (r.length) found[label] = r; };
    await look("today");
    await UI.addMeal(page).click(); await look("add-meal sheet"); await UI.closeSheet(page).click();
    await UI.logShot(page).click(); await look("log-shot sheet"); await UI.closeSheet(page).click();
    await UI.tabProgress(page).click(); await look("progress");
    await UI.tabMe(page).click(); await look("you");
    await UI.sendFeedback(page).click(); await look("feedback sheet");
    expect(found, `layout problems at ${px}pt text`).toEqual({});
  });
}

// The Today header must fit on every date, not only on the day the gate runs (a Monday-only overflow at
// 28pt pushed the day arrows off a 375 pt screen, Dec 14). Pin the widest dates, with the Gentle day pill on.
for (const [when, label] of [["2026-11-25T09:00:00-05:00", "Wed, Nov 25"], ["2026-09-30T09:00:00-04:00", "Wed, Sep 30"], ["2026-12-14T09:00:00-05:00", "Mon, Dec 14"]] as const) {
  for (const px of [0, 23, 28]) {
    test(`${px ? `big text ${px}pt` : "normal text"} on ${label} with Gentle day: the Today header fits and both day arrows are on screen`, async ({ app: page }) => {
      await page.clock.install({ time: new Date(when) });
      await signUpAndSetup(page); await dismissPaywall(page);
      await page.locator("#screen").getByRole("radio", { name: /^rough$/i }).or(page.locator("#screen").getByRole("button", { name: /^rough$/i })).first().click();
      await expect(page.locator("#screen .nu-check .what")).toContainText(/gentle day/i); // next update: the pill left the header; the appetite card says it
      if (px) { await page.addStyleTag({ content: `html{font-size:${px}px !important}` }); await page.evaluate(() => dispatchEvent(new Event("resize"))); } // the app sets data-big-type on resize
      await page.waitForTimeout(300);
      await expect(page.locator("#screen .sky")).toContainText(new RegExp(label.replace(/ /g, "\\s*"), "i"));
      for (const id of ["#prev", "#next"]) {
        const r = await page.locator(id).evaluate((e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right }; });
        expect(r.l, `${id} starts on screen`).toBeGreaterThanOrEqual(0);
        expect(r.r, `${id} ends on screen`).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
      }
      expect(report(await layoutIssues(page)), "layout problems in the header").toEqual([]);
    });
  }
}

// ---------- hostile input ----------
test("HTML in a name, a meal name and feedback is shown as text, never run", async ({ app: page }) => {
  const evil = `<img src=x onerror="window.__xss=1">`;
  await signUpAndSetup(page, { name: `Al${evil}` }); await dismissPaywall(page);
  await UI.typeMeal(page).click();
  const consent = UI.allowAi(page); if (await consent.isVisible().catch(() => false)) await consent.click();
  await UI.mealText(page).fill(`chicken ${evil}`);
  await UI.checkIt(page).click();
  await expect(UI.sheet(page)).toContainText(/protein/i);
  await UI.logIt(page).click();
  await expect(UI.mealsList(page)).toContainText("onerror");
  await UI.tabMe(page).click();
  await UI.sendFeedback(page).click();
  await UI.sheet(page).getByLabel(/your note/i).fill(evil);
  await UI.sheet(page).getByRole("button", { name: /^send$/i }).click();
  await expect(UI.toast(page)).toContainText(/sent/i);
  await UI.tabMe(page).click(); await UI.tabToday(page).click(); await UI.tabProgress(page).click(); await UI.tabMe(page).click();
  expect(await page.evaluate(() => (window as any).__xss), "injected script ran").toBeUndefined();
  expect(await page.locator("#screen img[src='x'], #sheet img[src='x']").count(), "injected tag became a real element").toBe(0);
});

test("very long name, meal name and big numbers don't break the layout", async ({ app: page }) => {
  await signUpAndSetup(page, { name: "Maximiliana-Alexandrina", weight: "499", goal: "120" }); await dismissPaywall(page);
  await UI.typeMeal(page).click();
  const consent = UI.allowAi(page); if (await consent.isVisible().catch(() => false)) await consent.click();
  await UI.mealText(page).fill("A very large plate of grilled chicken thighs with roasted sweet potatoes, broccoli, quinoa and tahini");
  await UI.checkIt(page).click(); await expect(UI.sheet(page)).toContainText(/protein/i); await UI.logIt(page).click();
  for (let i = 0; i < 12; i++) await UI.addWater(page).click();
  const found: Record<string, string[]> = {};
  for (const [label, go] of [["today", UI.tabToday], ["progress", UI.tabProgress], ["you", UI.tabMe]] as const) {
    await go(page).click(); await page.waitForTimeout(400);
    const r = report(await layoutIssues(page)); if (r.length) found[label] = r;
  }
  expect(found).toEqual({});
});

test("a meal name with no spaces (like chicken/rice/beans/broccoli) wraps instead of pushing the page sideways", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.typeMeal(page).click();
  const consent = UI.allowAi(page); if (await consent.isVisible().catch(() => false)) await consent.click();
  await UI.mealText(page).fill("chicken/rice/blackbeans/broccoli/avocado/salsa/cheese");
  await UI.checkIt(page).click(); await expect(UI.sheet(page)).toContainText(/protein/i);
  const inSheet = (await layoutIssues(page)).filter((i) => i.rule === "overflow-x" || i.rule === "off-screen").map((i) => `${i.rule}: ${i.detail}`);
  await UI.logIt(page).click(); await expect(UI.mealsList(page)).toContainText(/chicken/i);
  const onToday = (await layoutIssues(page)).filter((i) => i.rule === "overflow-x" || i.rule === "off-screen").map((i) => `${i.rule}: ${i.detail}`);
  expect({ inSheet, onToday }).toEqual({ inSheet: [], onToday: [] });
});

// ---------- network trouble ----------
test("tapping Log shot twice on a slow connection logs one shot", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await tokenOf(page);
  await page.route("**/api/logs", async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.continue().catch(() => {}); });
  await UI.logShot(page).click();
  await UI.sheet(page).getByRole("radio", { name: /^5\s*mg$/ }).click(); // Zepbound dose chips (next update item 26)
  await UI.saveShot(page).dblclick();
  await page.waitForTimeout(3500);
  expect((await serverDay(token)).logs.filter((l) => l.kind === "shot")).toHaveLength(1);
});

test("typing a meal and tapping Check it twice on a slow connection logs one meal and uses one check", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await tokenOf(page);
  await UI.typeMeal(page).click();
  const consent = UI.allowAi(page); if (await consent.isVisible().catch(() => false)) await consent.click();
  await UI.mealText(page).fill("two eggs and toast");
  await page.route("**/api/meals", async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.continue().catch(() => {}); });
  await UI.checkIt(page).dblclick();
  await page.waitForTimeout(4000);
  // The estimate is a preview: one check is used, and the meal is saved once, by Log it (tapped twice too).
  expect((await serverDay(token)).meals, "nothing saved before Log it").toHaveLength(0);
  await UI.logIt(page).dblclick().catch(() => {});
  await page.waitForTimeout(4000);
  expect((await serverDay(token)).meals, "one meal").toHaveLength(1);
  const me = await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${token}` } })).json();
  expect(JSON.stringify(me), "one free check used (2 left)").toMatch(/"(freeChecksLeft|checksLeft|free_checks_left)":2/);
});

test("six fast water taps: the screen and the server agree", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await tokenOf(page);
  const plus = UI.addWater(page);
  for (let i = 0; i < 6; i++) await plus.click({ delay: 0 });
  await page.waitForTimeout(2500);
  const oz = (await serverDay(token)).logs.filter((l) => l.kind === "water").reduce((s, l) => s + Number(l.amount), 0);
  await expect(page.locator("#screen")).toContainText(new RegExp(`Water ${oz} /`));
  await page.reload();
  await expect(page.locator("#screen")).toContainText(new RegExp(`Water ${oz} /`));
});

test("server error on Today shows a way out, not a blank or stuck screen", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/day?**", (r) => r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"boom"}' }));
  await page.locator("#screen").getByRole("button", { name: /previous day/i }).click();
  await page.waitForTimeout(1500);
  await noBlank(page);
  await expect(page.locator("#tabs")).toBeVisible();
  await page.unroute("**/api/day?**");
  await UI.tabProgress(page).click(); await UI.tabToday(page).click();
  await expect(page.locator("#screen")).toContainText(/protein/i);
  problems.serverErrors.length = 0; problems.errors = problems.errors.filter((e) => !/500/.test(e));
});

test("signed out elsewhere (session expired): next tap goes to Welcome cleanly", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await tokenOf(page);
  await fetch(`${SERVER}/api/auth/logout`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: "{}" });
  await UI.addWater(page).click();
  await expect(UI.getStarted(page).or(UI.haveAccount(page)).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("#sheet")).toBeHidden();
});

// ---------- time ----------
test("midnight: coming back after the day changes shows the new day", async ({ app: page }) => {
  await page.clock.install({ time: new Date("2026-12-14T23:58:00-05:00") });
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addWater(page).click();
  await expect(page.locator("#screen")).toContainText(/Water 8 \//);
  await page.clock.fastForward("05:00");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator("#screen")).toContainText(/Water 0 \//, { timeout: 10_000 });
  await expect(page.locator("#screen")).toContainText(/dec 15|tuesday/i);
});
