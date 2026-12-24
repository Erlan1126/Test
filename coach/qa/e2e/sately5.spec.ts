// Goodserving 5 journeys: first-day checklist, shot-week check-in and gentle mode, the focus card,
// flexible dose schedules, and Reduce Motion.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";

const tokenOf = (page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const localDay = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const symptoms = async (token: string) => (await (await fetch(`${SERVER}/api/day?day=${localDay()}`, { headers: { authorization: `Bearer ${token}` } })).json())
  .logs.filter((l) => l.kind === "symptom").map((l) => l.label).sort();

test.describe("first-day checklist", () => {
  test("a new person sees the setup steps, and after Close they stay gone, even after a relaunch", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const list = UI.checklist(page);
    await expect(list).toBeVisible();
    await expect(list).toContainText(/log your first meal/i);
    await expect(list).toContainText(/set your shot day/i);
    await list.getByRole("button", { name: /hide setup steps/i }).click();
    await expect(list).toBeHidden();
    await page.reload();
    await expect(page.locator("#screen")).toContainText(/protein/i);
    await expect(UI.checklist(page)).toBeHidden();
  });

  test("the steps open the right sheets", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.checklist(page).getByRole("button", { name: /log your first meal/i }).click();
    await expect(UI.sheet(page)).toBeVisible();
    await expect(UI.sheet(page)).toContainText(/photo|type|barcode/i);
    await UI.closeSheet(page).click();
    await UI.checklist(page).getByRole("button", { name: /set your shot day/i }).click();
    await expect(UI.sheet(page).getByRole("radiogroup", { name: /pen strength/i })).toBeVisible();
  });
});

test.describe("shot-week check-in and gentle mode", () => {
  test("Rough turns on gentle mode and logs no appetite and fatigue; Fine clears them", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const token = await tokenOf(page);
    await UI.feeling(page, /rough/i).click();
    await expect(page.locator("#screen")).toContainText(/gentle day/i);
    await expect(page.locator("#screen")).toContainText(/Fluids \d+ \//);
    await expect(UI.feeling(page, /rough/i)).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => symptoms(token)).toEqual(["fatigue", "no appetite"]);
    await UI.feeling(page, /fine/i).click();
    await expect(page.locator("#screen")).not.toContainText(/gentle day/i);
    await expect(page.locator("#screen")).toContainText(/Water \d+ \//);
    await expect.poll(() => symptoms(token)).toEqual([]);
  });

  test("Queasy logs nausea, and switching to Rough doesn't leave the nausea behind", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const token = await tokenOf(page);
    await UI.feeling(page, /queasy/i).click();
    await expect.poll(() => symptoms(token)).toEqual(["nausea"]);
    await UI.feeling(page, /rough/i).click();
    await expect.poll(() => symptoms(token)).toEqual(["fatigue", "no appetite"]);
    await page.reload();
    await expect(page.locator("#screen")).toContainText(/gentle day/i);
  });

  test("a quick second tap (no wait) still ends on the last feeling, with no nausea left behind", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const token = await tokenOf(page);
    await UI.feeling(page, /queasy/i).click();
    await UI.feeling(page, /rough/i).click();
    await expect.poll(() => symptoms(token), { timeout: 10_000 }).toEqual(["fatigue", "no appetite"]);
    await expect(UI.feeling(page, /rough/i)).toHaveAttribute("aria-checked", "true");
    await page.reload();
    await expect(UI.feeling(page, /rough/i)).toHaveAttribute("aria-checked", "true");
    expect(await symptoms(token)).toEqual(["fatigue", "no appetite"]);
  });

  test("switching while Today is still reloading (slow network) leaves no nausea behind", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const token = await tokenOf(page);
    // Hold every Today reload for 3 s, so the second tap lands on the old Today data.
    await page.route(/\/api\/day\b/, async (r) => { if (r.request().method() === "GET") await new Promise((ok) => setTimeout(ok, 3000)); await r.continue(); });
    await UI.feeling(page, /queasy/i).click();
    await expect.poll(() => symptoms(token), { intervals: [100] }).toEqual(["nausea"]);
    await page.waitForTimeout(300); // the check-in has saved; Today's reload is still held
    await UI.feeling(page, /rough/i).click();
    await expect.poll(() => symptoms(token), { timeout: 15_000 }).toEqual(["fatigue", "no appetite"]);
    await page.unroute(/\/api\/day\b/);
    await page.reload();
    await expect(UI.feeling(page, /rough/i)).toHaveAttribute("aria-checked", "true");
  });

  test("taps while the first one is still saving: the last tap wins (radio at once, server after)", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const token = await tokenOf(page);
    // Hold every new log for 1.5 s, so the next taps land while the first save is in flight.
    await page.route(/\/api\/logs\b/, async (r) => { if (r.request().method() === "POST") await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
    await UI.feeling(page, /queasy/i).click();
    await page.waitForTimeout(200);
    await UI.feeling(page, /rough/i).click();
    await expect(UI.feeling(page, /rough/i)).toHaveAttribute("aria-checked", "true", { timeout: 1000 });
    await expect.poll(() => symptoms(token), { timeout: 15_000 }).toEqual(["fatigue", "no appetite"]);
    await page.waitForTimeout(2000); // nothing late may undo it
    expect(await symptoms(token)).toEqual(["fatigue", "no appetite"]);
    await UI.feeling(page, /queasy/i).click();
    await page.waitForTimeout(200);
    await UI.feeling(page, /rough/i).click();
    await UI.feeling(page, /fine/i).click();
    await expect(UI.feeling(page, /fine/i)).toHaveAttribute("aria-checked", "true", { timeout: 1000 });
    await expect.poll(() => symptoms(token), { timeout: 15_000 }).toEqual([]);
    await page.unroute(/\/api\/logs\b/);
    await page.reload();
    await expect(UI.feeling(page, /fine/i)).toHaveAttribute("aria-checked", "true");
    expect(await symptoms(token)).toEqual([]);
  });

  test("only one feeling can be picked, and the choice survives a relaunch", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.feeling(page, /queasy/i).click();
    await expect(page.locator("#screen").getByRole("radio", { checked: true })).toHaveCount(1);
    await page.reload();
    await expect(UI.feeling(page, /queasy/i)).toHaveAttribute("aria-checked", "true");
  });
});

test.describe("focus card", () => {
  test("Today shows at most one focus, and its button does something", async ({ app: page, problems }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.checklist(page).getByRole("button", { name: /hide setup steps/i }).click().catch(() => {});
    const focus = page.locator("#screen .card.focus");
    expect(await focus.count()).toBeLessThanOrEqual(1);
    if (await focus.count()) {
      await expect(focus).toContainText(/today's focus/i);
      const act = focus.getByRole("button");
      if (await act.count()) { await act.click(); await page.waitForTimeout(500); expect(problems.errors).toEqual([]); }
    }
  });
});

test.describe("dose schedule", () => {
  test("every 3 days: saves, shows on You, and Today shows the next dose after a shot", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click();
    await UI.doseSchedule(page).click();
    const sheet = UI.sheet(page);
    await sheet.getByText(/every few days/i).click();
    await sheet.getByLabel(/every how many days/i).fill("0");
    await sheet.getByRole("button", { name: /^save$/i }).click();
    await expect(sheet.getByRole("alert")).toContainText(/1 to 28/);
    await sheet.getByLabel(/every how many days/i).fill("3");
    await sheet.getByRole("button", { name: /^save$/i }).click();
    await expect(UI.toast(page)).toContainText(/every 3 days/i);
    // 6.6: the schedule shows on the Dose schedule row of Edit plan (You is a summary now).
    const schedLine = async () => { await UI.tabMe(page).click(); if (!(await UI.sheet(page).locator("#sched-l").isVisible().catch(() => false))) await page.locator("#screen #plan").click(); return UI.sheet(page).locator("#sched-l"); };
    await expect(await schedLine()).toContainText(/every 3 days/i);
    await page.reload();
    await expect(await schedLine()).toContainText(/every 3 days/i);
    await UI.sheet(page).getByRole("button", { name: /^close$/i }).first().click();
    await UI.tabToday(page).click();
    await UI.logShot(page).click();
    await UI.sheet(page).getByRole("radio", { name: /^2\.5\s*mg$/ }).click();
    await UI.saveShot(page).click();
    await expect(page.locator("#screen")).toContainText(`Next shot ${await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 3); return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }); })}`);
  });

  test("set days: refuses no days, saves Mon and Thu", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click();
    await UI.doseSchedule(page).click();
    const sheet = UI.sheet(page);
    await sheet.getByText(/set days/i).click();
    for (const c of await sheet.getByRole("checkbox").all()) if (await c.isChecked()) await c.uncheck();
    await sheet.getByRole("button", { name: /^save$/i }).click();
    await expect(sheet.getByRole("alert")).toContainText(/at least one day/i);
    await sheet.getByRole("checkbox", { name: "Mon", exact: true }).check();
    await sheet.getByRole("checkbox", { name: "Thu", exact: true }).check();
    await sheet.getByRole("button", { name: /^save$/i }).click();
    await expect(UI.toast(page)).toContainText(/Mon and Thu/);
    if (!(await UI.sheet(page).locator("#sched-l").isVisible().catch(() => false))) await page.locator("#screen #plan").click();
    await expect(UI.sheet(page).locator("#sched-l")).toContainText(/Mon and Thu/);
  });
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("with Reduce Motion on, repeated taps start no animations", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await page.waitForTimeout(1200);
    for (let i = 0; i < 3; i++) { await UI.addWater(page).click(); await UI.feeling(page, i % 2 ? /fine/i : /queasy/i).click(); }
    await UI.tabProgress(page).click(); await UI.tabToday(page).click();
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running")
      .map((a) => `${(a.effect as KeyframeEffect)?.target?.nodeName}.${((a.effect as KeyframeEffect)?.target as Element)?.className} ${(a as any).animationName || (a as any).transitionProperty || ""}`));
    expect(running, "animations still running with Reduce Motion").toEqual([]);
  });
});
