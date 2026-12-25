// A tour of every main screen on each phone size, light and dark. On each screen: the "looks finished"
// checks, accessibility, and a screenshot compared with the approved one (e2e/__screens__).
// Approve new looks on purpose: `npx playwright test --project='screens-*' --update-snapshots=all`, then
// review the changed images in the pull request.
import type { Page, TestInfo } from "@playwright/test";
import { test, expect, signUpAndSetup, dismissPaywall, PASSWORD, email } from "./fixtures";
import { UI } from "./ui";
import { layoutIssues, a11yIssues, type Issue } from "./audit";
import { strict, page as screen, onTab, sheet, type States } from "./strict";
test.use({ qa: { firstPro: true } }); // the tour photographs the first-meal Pro sheet (08)

test.use({ reducedMotion: "reduce" });

// What each picture must show. A name missing here, or listed here and never taken, fails the tour (strict.ts).
const TOUR: States = {
  "01-welcome": screen(/makes protein simple/i), "02-sign-up": screen(/create your account/i), "03-setup-medicine": screen(/which medicine/i),
  "04-setup-weight": screen(/where are you now/i), "05-setup-protein": screen(/your protein goal/i), "06-setup-reminders": screen(/reminders, only/i), "06b-setup-share": screen(/share how you use the app/i),
  "08-pro-first-meal": sheet(/your week with pro/i), "09-today-empty": onTab("today", ".sky .greet"), "10-ai-consent": sheet(/share data with Anthropic/i),
  "11-meal-result": (p) => UI.sheet(p).locator("#pv-state"), "12-today-with-meal": onTab("today", "#meals"), "12b-today-scrolled": onTab("today", "#meals"),
  "13-add-meal": sheet(/log a meal/i), "14-log-shot": sheet(/log your last shot/i), "17-today-shot-logged": onTab("today", ".sky .greet"), "15-progress": onTab("progress"), "15b-progress-open": onTab("progress", "details[open]"), "16-me": onTab("settings"),
};
const TOUR_NEW: States = {
  "20-new-today": onTab("today", ".sky .greet"), "21-new-log-a-meal": sheet(/log a meal/i), "22-new-paywall-from-photo": (p) => UI.buy(p), "23-new-coach": onTab("coach", ".coach-pro"),
  "24-new-coach-see-pro": onTab("coach", ".chat"), "25-new-paywall-from-coach": (p) => UI.buy(p), "26-new-paywall-monthly": (p) => UI.buy(p),
};
const TOUR_NIGHT: States = {
  "30-night-welcome": screen(/makes protein simple/i), "31-night-setup": screen(/which medicine/i), "32-night-today": onTab("today", ".sky .greet"), "33-night-log-a-meal": sheet(/log a meal/i),
  "34-night-coach": onTab("coach"), "35-night-progress": onTab("progress"), "36-night-you": onTab("settings"),
};

// Pins the clock and returns the picture taker with its list of problems.
const popUpBox = async (page: Page) => {
  const b = (await UI.sheet(page).locator(".panel").boundingBox())!, v = page.viewportSize()!, y = Math.max(0, Math.ceil(b.y));
  return { x: 0, y, width: v.width, height: v.height - y };
};
async function tour(page: Page, states: States, night = false) {
  await page.clock.setFixedTime(new Date(night ? "2026-12-14T21:30:00-05:00" : "2026-12-14T13:00:00-05:00"));
  const must = strict(page, states, { night });
  // The server stamps meals with the real time, and the ring names each meal by its time (Breakfast/Lunch/Snack/
  // Dinner), so the label changed with the hour the gate ran (Dec 16: "Breakfast" vs "Snack"). Pin meal times to the
  // tour's clock.
  await page.route("**/api/day?*", async (r) => {
    const res = await r.fetch(); const body = await res.json().catch(() => null);
    if (body && Array.isArray(body.meals)) body.meals = body.meals.map((m: any, i: number) => ({ ...m, created_at: new Date(Date.parse("2026-12-14T12:30:00-05:00") + i * 60000).toISOString() }));
    await r.fulfill({ response: res, json: body ?? undefined });
  });
  const report: Record<string, Issue[]> = {};
  const shot = async (label: string) => {
    await page.waitForTimeout(350); // let sheets finish sliding in
    // And wait until every finite animation is done (the living scene loops forever, so skip those). An approval
    // run once saved the plan sheet mid-slide, without its dimmed backdrop (Dec 16, 07-plan std-light).
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || (a.effect?.getTiming().iterations ?? 1) === Infinity), null, { timeout: 5000 }).catch(() => {});
    // The scene art is drawn for the page height (scene.js sets html[data-scene-h] after each draw).
    // Wait until it matches the page, so the sand and shoreline are where they will stay (flake fix, L48).
    await page.waitForFunction(() => {
      const h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, innerHeight);
      const d = document.documentElement.dataset.sceneH;
      return d === undefined || Number(d) === h;
    }, null, { timeout: 5000 });
    await must.check(label);
    const issues = [...(await layoutIssues(page)), ...(await a11yIssues(page))];
    if (issues.length) report[label] = issues;
    // On a computer with other fonts every picture differs, and "18 tours failed, as expected" once hid a real fault (Dec 24).
    // QA_NO_PICTURES=1 leaves only the picture comparison out, so a red tour there is always a real fault. GitHub always compares.
    if (!process.env.QA_NO_PICTURES || process.env.CI) await expect.soft(page, `screenshot ${label}`).toHaveScreenshot(`${label}.png`, {
      // With a pop-up open, the picture is what a phone shows: in a full-page picture a tall pop-up slid out of view, so
      // the Pro page after the first meal (08) and Log your last shot (14) were never really compared (Dec 25).
      // Those two open from the middle of Today, which can sit a little higher or lower behind them (GitHub, Dec 25: only
      // the blurred page differed). So their picture is the pop-up itself; the others also show the dimmed page behind.
      fullPage: await UI.sheet(page).isHidden(), clip: /^(08|14)-/.test(label) ? await popUpBox(page) : undefined, mask: [page.getByText(/@example\.com/)],
    });
  };
  return { report, shot, must };
}
async function finish(report: Record<string, Issue[]>, info: TestInfo, must: ReturnType<typeof strict>) {
  must.done();
  await info.attach("screen-issues.json", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
  for (const [label, issues] of Object.entries(report)) {
    expect.soft(issues.map((i) => `${i.rule}: ${i.detail}`), `${label} has problems`).toEqual([]);
  }
}

test("screen tour", async ({ app: page }, info) => {
  test.setTimeout(150_000);
  const { report, shot, must } = await tour(page, TOUR);

  await page.goto("/");
  await expect(UI.getStarted(page)).toBeVisible();
  await shot("01-welcome");
  await UI.getStarted(page).click();
  await shot("02-sign-up");
  await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(email("screen")); await UI.passwordField(page).fill(PASSWORD);
  await UI.createAccount(page).click();
  await expect(UI.medicineSelect(page)).toBeVisible();
  await shot("03-setup-medicine");
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click();
  await shot("04-setup-weight");
  await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await UI.next(page).click();
  await shot("05-setup-protein");
  await UI.confirmProtein(page).click();
  await expect(UI.remindersOn(page)).toBeVisible();
  await shot("06-setup-reminders");
  await UI.remindersOn(page).click();
  await expect(UI.shareNo(page)).toBeVisible(); await shot("06b-setup-share");
  await UI.shareNo(page).click();
  // Next update item 7: no plan or paywall after setup any more; Pro opens after the first meal (08 below).
  await expect(UI.sheet(page)).toBeHidden();
  await shot("09-today-empty");

  await UI.typeMeal(page).click();
  await expect(UI.allowAi(page)).toBeVisible();
  await shot("10-ai-consent");
  await UI.allowAi(page).click();
  await UI.mealText(page).fill("grilled chicken salad with chickpeas");
  await UI.checkIt(page).click();
  await expect(UI.sheet(page)).toContainText(/protein/i);
  await shot("11-meal-result");
  await UI.logIt(page).click(); // a described meal is a preview until Log it (batch 2, item 7)
  await UI.addWater(page).click();
  await expect(UI.mealsList(page)).toContainText(/chicken/i);
  await page.waitForTimeout(2800); // let the "added" toast go
  // Pro after the first meal, with his own week (it waits until no sheet or toast is up).
  await expect(page.locator("#sheet .nu-week")).toBeVisible({ timeout: 15000 });
  await shot("08-pro-first-meal");
  await page.locator("#sheet #pw-free").click();
  await expect(UI.sheet(page)).toBeHidden();
  await shot("12-today-with-meal");
  // The scene is fixed to the screen (Dec 19), so a full-page picture shows it only in the first screen.
  // This one is what the person sees mid-scroll: cards over the still sea, the status strip, the tab bar.
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect(page.locator("html")).toHaveClass(/scrolled/);
  await page.waitForTimeout(600); // the sky fade
  await must.check("12b-today-scrolled");
  if (!process.env.QA_NO_PICTURES || process.env.CI) await expect.soft(page, "screenshot 12b-today-scrolled").toHaveScreenshot("12b-today-scrolled.png", { mask: [page.getByText(/@example\.com/)] });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator("html")).not.toHaveClass(/scrolled/);

  await UI.addMeal(page).click();
  await shot("13-add-meal");
  await UI.closeSheet(page).click();
  await UI.logShot(page).click();
  await shot("14-log-shot");
  await UI.closeSheet(page).click();

  await UI.tabProgress(page).click();
  await page.waitForLoadState("networkidle");
  await shot("15-progress");
  await page.locator("#screen summary", { hasText: "All milestones" }).click(); // folded, so on no other picture
  await shot("15b-progress-open");
  await UI.tabMe(page).click();
  await shot("16-me");

  // Today once the shot is logged. No picture showed this state, so a squeezed "Shot day" row got through (Dec 23).
  // "You're set up." takes itself away after 2 s. On a slow machine the picture came later than that (Dec 24), so hold it.
  await page.evaluate(() => { const later = window.setTimeout; (window as any).setTimeout = (f: any, ms?: number, ...a: any[]) => (ms === 2000 && String(f).includes("#checklist") ? 0 : later(f, ms, ...a)); });
  await UI.tabToday(page).click();
  await UI.logShot(page).click();
  await UI.sheet(page).getByRole("radio", { name: /^5\s*mg$/ }).click();
  await UI.saveShot(page).click();
  await expect(UI.sheet(page)).toBeHidden();
  await page.locator("#toast").evaluate((t) => { (t as HTMLElement).hidden = true; }); // as if its Undo had run out
  await expect(page.locator("#checklist")).toHaveText(/You're set up/);
  await shot("17-today-shot-logged");

  await finish(report, info, must);
});

// The tour above is someone who came from 1.0 with 3 free checks. This is a new 1.1.0 customer: all AI is Pro.
test.describe("a new customer", () => {
  test.use({ qa: { newAccount: true } });
  test("screen tour, new customer", async ({ app: page }, info) => {
    test.setTimeout(150_000);
    const { report, shot, must } = await tour(page, TOUR_NEW);
    await signUpAndSetup(page, { name: "Maria" }); await dismissPaywall(page);
    await shot("20-new-today");
    await UI.addMeal(page).click();
    await shot("21-new-log-a-meal");
    await page.locator("#sheet #cam").click();
    await expect(UI.buy(page)).toBeVisible();
    await shot("22-new-paywall-from-photo");
    await UI.closeSheet(page).click(); await expect(UI.sheet(page)).toBeHidden();
    await page.locator('[data-tab="coach"]').first().click();
    await expect(page.locator(".coach-pro")).toBeVisible();
    await shot("23-new-coach");
    // The tour's clock is pinned to Dec 14 and the server refuses a chat from the wrong day, so send the real one.
    await page.route("**/api/coach", async (r) => {
      if (r.request().method() !== "POST") return r.fallback();
      return r.continue({ postData: JSON.stringify({ ...r.request().postDataJSON(), day: new Date().toLocaleDateString("en-CA") }) });
    });
    await page.locator("#cmsg").fill("What should I cook tonight?"); await page.locator("#csend").click();
    await expect(page.locator("#screen .chat").getByRole("button", { name: "See Pro" })).toBeVisible();
    await page.locator("#cmsg").blur();
    await shot("24-new-coach-see-pro");
    await page.locator("#screen .chat").getByRole("button", { name: "See Pro" }).click();
    await expect(UI.buy(page)).toBeVisible();
    await shot("25-new-paywall-from-coach");
    await UI.planMonthly(page).click();
    await shot("26-new-paywall-monthly");
    await finish(report, info, must);
  });
});

// The same screens after dark. The app draws a different sky, moon and stars then, and that look slipped twice because
// the tour only ran at 1 PM (L50 the other way round, L72: flat navy instead of the night sky).
test("screen tour, night", async ({ app: page }, info) => {
  test.setTimeout(150_000);
  const { report, shot, must } = await tour(page, TOUR_NIGHT, true);
  await page.goto("/");
  await shot("30-night-welcome");
  await UI.getStarted(page).click();
  await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(email("night")); await UI.passwordField(page).fill(PASSWORD);
  await UI.createAccount(page).click();
  await expect(UI.medicineSelect(page)).toBeVisible();
  await shot("31-night-setup");
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click();
  await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await UI.next(page).click();
  await UI.confirmProtein(page).click(); await UI.remindersOn(page).click(); await UI.shareNo(page).click();
  await expect(UI.sheet(page)).toBeHidden();
  await shot("32-night-today");
  await UI.addMeal(page).click();
  await shot("33-night-log-a-meal");
  await UI.closeSheet(page).click(); await expect(UI.sheet(page)).toBeHidden();
  await page.locator('#tabs [data-tab="coach"]').click();
  await shot("34-night-coach");
  await UI.tabProgress(page).click(); await page.waitForLoadState("networkidle");
  await shot("35-night-progress");
  await UI.tabMe(page).click();
  await shot("36-night-you");
  await finish(report, info, must);
});
