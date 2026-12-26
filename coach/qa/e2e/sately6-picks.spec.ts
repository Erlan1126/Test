// His three picks before launch (Dec 23): a shot is saved on its real day, Welcome says what is free, Progress is shorter.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const local = (back: number) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString("en-CA"); };
const token = (p: Page) => p.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const api = async (p: Page, path: string, body?: object) => {
  const r = await fetch(`${SERVER}/api${path}`, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: `Bearer ${await token(p)}` }, body: body && JSON.stringify(body) });
  expect(r.ok, path).toBe(true); return r.json();
};
const shotDays = async (p: Page) => ((await api(p, "/me")).shots as { day: string }[]).map((s) => s.day);
const progress = async (p: Page) => { await p.locator('#tabs [data-tab="progress"]').click(); await expect(p.locator("#screen h1")).toHaveText("Progress"); };

test("a shot taken two days ago is saved on that day, can be undone, changed and deleted", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.logShot(page).click();
  const sheet = UI.sheet(page), days = sheet.getByRole("radiogroup", { name: "Day of the shot" }).getByRole("radio");
  await expect(sheet.locator("h1")).toHaveText("Log your last shot");
  await expect(sheet, "no last spot to point at yet").not.toContainText("last spot is marked");
  await expect(days).toHaveCount(7);
  await expect(sheet.getByRole("radio", { name: "Today", exact: true })).toBeChecked();
  await days.nth(4).click();
  await expect(days.nth(4)).toBeChecked();
  await expect(sheet.getByRole("radio", { name: "Today", exact: true })).not.toBeChecked();
  await sheet.locator("#save").click();
  await expect(page.locator("#toast")).toContainText(/Shot logged for \w+ \d+/);
  await expect.poll(() => shotDays(page)).toEqual([local(2)]);
  await expect(page.locator("#shot-edit"), "today itself has no shot").toHaveCount(0);

  await page.locator("#toast").getByRole("button", { name: /undo/i }).click();
  await expect.poll(() => shotDays(page)).toEqual([]);

  await UI.logShot(page).click();
  await days.nth(4).click(); await sheet.locator("#save").click();
  await expect.poll(() => shotDays(page)).toEqual([local(2)]);
  await progress(page);
  await page.locator("#recent-shots .shot-row").first().click();
  await expect(sheet.getByRole("radiogroup", { name: "Day of the shot" }), "changing a shot keeps its day").toHaveCount(0);
  await sheet.getByRole("radio", { name: /right thigh/i }).click();
  await sheet.locator("#save").click();
  await expect(page.locator("#recent-shots")).toContainText(/right thigh/i);
  expect(await shotDays(page)).toEqual([local(2)]);
  await page.locator("#recent-shots .shot-row").first().click();
  await sheet.locator("#delshot").click();
  await expect.poll(() => shotDays(page)).toEqual([]);
});

test("a day that already has a shot can't get a second one, and the day on screen is the one picked", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await api(page, "/logs", { day: local(3), kind: "shot", label: "2.5 mg · Left belly" });
  await page.reload(); await expect(page.locator("#fab-log.in")).toBeVisible();
  await UI.logShot(page).click();
  const sheet = UI.sheet(page), days = sheet.getByRole("radiogroup", { name: "Day of the shot" }).getByRole("radio");
  await expect(sheet.locator("h1")).toHaveText("Log your shot");
  await expect(sheet).toContainText("Your last spot is marked");
  await expect(days.nth(3)).toBeDisabled();
  await expect(days.nth(3)).toHaveAccessibleName(/already logged/);
  // The dose chips still work on their own: picking a day must not clear the dose, or the other way round.
  await sheet.getByRole("radiogroup", { name: "Pen strength" }).getByRole("radio", { name: /^5\s*mg/ }).click();
  await days.nth(5).click();
  await expect(sheet.locator("#dose")).toHaveValue("5");
  await expect(days.nth(5)).toBeChecked();
});

for (const width of [320, 393]) test(`the seven days fit at the largest text, ${width} px`, async ({ app: page }) => {
  await page.setViewportSize({ width, height: 800 });
  await signUpAndSetup(page); await dismissPaywall(page);
  for (const size of [17, 40]) {
    await page.addStyleTag({ content: `html{font-size:${size}px !important}` });
    await page.evaluate(() => dispatchEvent(new Event("resize"))); // the app marks large text on resize
    await UI.logShot(page).click();
    const bad = await page.locator(".when button").evaluateAll((l) => l.filter((b) => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth).length);
    expect.soft(bad, `days cut off at ${size} px`).toBe(0);
    await UI.sheet(page).locator("[data-close]").last().click();
    await expect(page.locator("#sheet")).toBeHidden();
  }
});

test("Welcome and the first Today say what is free and what is Pro", async ({ app: page }) => {
  await page.goto("/");
  const list = page.locator(".features li");
  await expect(list).toHaveCount(2);
  await expect(list.nth(0)).toContainText(/^Free.*Search packaged foods, scan barcodes/s);
  await expect(list.nth(1)).toContainText(/^With Pro.*Photograph a meal.*AI coach/s);
  await signUpAndSetup(page); await dismissPaywall(page);
  await expect(page.locator(".card.meet")).toContainText("Part of Pro.");
  await expect(page.locator("#meals .empty")).toContainText("Search packaged foods, scan a barcode");
  await expect(page.locator("#meals .empty")).not.toContainText(/photo/i);
});

test("Progress: shots come before milestones, and the long lists are folded until opened", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  for (const back of [1, 8]) await api(page, "/logs", { day: local(back), kind: "shot", label: "2.5 mg · Left belly" });
  for (let back = 0; back < 9; back++) await api(page, "/logs", { day: local(back), kind: "water", amount: 8 });
  await page.reload(); await expect(page.locator("#fab-log.in")).toBeVisible();
  await progress(page);
  const y = async (l: ReturnType<Page["locator"]>) => (await l.first().boundingBox())!.y;
  const miles = page.locator(".card", { has: page.getByText("Milestones", { exact: true }) });
  expect(await y(page.locator("#recent-shots"))).toBeLessThan(await y(miles));
  await expect(miles.locator(".milestone:visible")).toHaveCount(2);
  await miles.getByText("All milestones").click();
  const total = Number((await miles.locator(".weekhead .small").textContent())!.split(" of ")[1]);
  await expect(miles.locator(".milestone:visible"), "every milestone once").toHaveCount(total);
  const table = page.locator("#screen table");
  await expect(table).toBeHidden();
  await page.getByText("Day by day").click();
  await expect(table).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) test.describe(colorScheme, () => {
  test.use({ colorScheme });
  test("All milestones is part of its card, not a box inside it", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await progress(page);
    const fold = page.locator("details.fold");
    for (const l of [fold, fold.locator("summary")]) {
      await expect(l).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(l).toHaveCSS("background-image", "none");
      await expect(l).toHaveCSS("box-shadow", "none");
    }
  });
});

test("a back-dated shot logged with no signal reaches the server once, on its day", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/**", (r) => r.abort("internetdisconnected"));
  await UI.logShot(page).click();
  const sheet = UI.sheet(page);
  await sheet.getByRole("radiogroup", { name: "Day of the shot" }).getByRole("radio").nth(4).click();
  await sheet.locator("#save").click();
  await expect(UI.toast(page)).toContainText(/saved on this phone/i);
  await expect.soft(page.locator("#shot-edit"), "today stays without a shot").toHaveCount(0);
  await page.unroute("**/api/**");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => shotDays(page), { timeout: 10_000 }).toEqual([local(2)]);
  await page.reload(); await expect(page.locator("#fab-log.in")).toBeVisible();
  expect(await shotDays(page), "sent once").toEqual([local(2)]);
});
