// Next big build, item 1 (frozen item 6, Design sheet 04): Today shows steps and workouts from Apple Health.
// Read on the phone and shown on the phone: nothing about activity goes to the server.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const calls = (page: Page, method: string) => page.evaluate((m) => (window as any).__qa.calls.filter((c: any) => c.plugin === "Health" && c.method === m), method);
async function connect(page: Page) {
  await UI.tabMe(page).click();
  await page.locator("#hk").click();
  await UI.sheet(page).locator("label.toggle", { hasText: "Sync with Apple Health" }).click();
  await expect(page.locator("#hk")).toContainText("Connected");
  await UI.closeSheet(page).click();
  await UI.tabToday(page).click();
}

test.describe("with steps and a walk in Apple Health", () => {
  test.use({ qa: { health: true, healthSteps: [4000, 5000, 6000, 5000, 0, 0, 5200], healthWorkouts: [{ workoutType: "walking", duration: 1500, startDate: new Date().toISOString(), sourceId: "com.apple.health" }] } });
  test("Today shows the day's steps, the workout and the week, and none of it is sent to the server", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await expect(page.locator("#act-card, #act-ask")).toHaveCount(0); // Health is off: no card, no ask
    const sent: string[] = [];
    page.on("request", (r) => { if (/\/api\//.test(r.url()) && r.method() !== "GET") sent.push(r.postData() || ""); });
    await connect(page);
    const card = page.locator("#act-card");
    await expect(card).toContainText("5,200");
    await expect(card).toContainText("steps");
    await expect(card).toContainText("25 min");
    await expect(card).toContainText("walk");
    await expect(card.locator(".act-head")).toHaveText("A steady day");
    await expect(card.locator(".act-bars i")).toHaveCount(7);
    await expect(card.locator(".act-bars i.on")).toHaveCount(1);
    await expect(card).toContainText("From Apple Health. Kept on this phone.");
    const auth = await calls(page, "requestAuthorization");
    expect(auth.at(-1).args.read).toContain("steps");
    const q = (await calls(page, "queryAggregated")).at(-1).args;
    expect(q).toMatchObject({ dataType: "steps", bucket: "day", aggregation: "sum" });
    expect(sent.join("\n")).not.toMatch(/5200|steps|walking/);
    if (process.env.QA_SHOT_DIR) { await card.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.QA_SHOT_DIR}/batch2-activity.png` }); }
  });

  test("someone who connected Health before this update is asked once for steps", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await connect(page);
    await expect(page.locator("#act-card")).toContainText("5,200");
    // Put the account back to how an older build left it: Health on, steps never asked.
    await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /prefs:(?!none)/.test(x))!; const v = JSON.parse(localStorage.getItem(k)!); delete v.healthSteps; localStorage.setItem(k, JSON.stringify(v)); });
    await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
    await expect(page.locator("#act-ask")).toContainText("See your steps and workouts here");
    await page.locator("#act-allow").click();
    await expect(page.locator("#act-card")).toContainText("5,200");
    await expect(page.locator("#act-ask")).toHaveCount(0);
  });
});

test.describe("with nothing in Apple Health", () => {
  test.use({ qa: { health: true } });
  test("the card says so plainly instead of showing zeros", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await connect(page);
    const card = page.locator("#act-card");
    await expect(card.locator(".act-head")).toHaveText("No steps yet today");
    await expect(card).toContainText("Nothing from Apple Health for the last 7 days");
    await expect(card.locator(".act-bars")).toHaveCount(0);
  });
});
