// Codex walk-through bugs from 1.1.0 (C4, C5, C6, C8), each with the case that showed it.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";

const sheet = (page) => page.locator("#sheet");
const dayStr = (back = 0) => { const x = new Date(); x.setDate(x.getDate() - back); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const tokenOf = (page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const call = async (page, path, init: { method?: string; body?: unknown } = {}) => {
  const t = await tokenOf(page);
  const r = await fetch(`${SERVER}/api${path}`, { method: init.method || (init.body ? "POST" : "GET"), headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: init.body ? JSON.stringify(init.body) : undefined });
  return r.status === 204 ? null : r.json().catch(() => null);
};
const offline = (page) => page.route("**/api/**", (r) => r.abort("internetdisconnected"));
const online = (page) => page.unroute("**/api/**");

test("C6: Progress lists weigh-ins with waist; one can be fixed, and deleted whole", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await call(page, "/logs", { body: { day: dayStr(2), kind: "weight", amount: 210 } });
  await call(page, "/logs", { body: { day: dayStr(2), kind: "weight", amount: 209 } }); // same day twice: the later one shows
  await call(page, "/logs", { body: { day: dayStr(2), kind: "waist", amount: 38 } });
  await page.reload();
  await UI.tabProgress(page).click();
  const card = page.locator("#weigh-ins");
  const row = card.locator(`[data-wday="${dayStr(2)}"]`);
  await expect(row).toContainText("209 lb · waist 38 in");
  await row.click();
  await expect(sheet(page).locator("#lb")).toHaveValue("209");
  await expect(sheet(page).locator("#waist")).toHaveValue("38");
  await sheet(page).locator("#lb").fill("207.5");
  await sheet(page).locator("#waist").fill("");
  await sheet(page).getByRole("button", { name: "Save changes" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(row).toContainText("207.5 lb");
  await expect(row).not.toContainText("waist");
  const me = await call(page, "/me");
  const w = me.weights.find((x) => x.day === dayStr(2));
  expect(w).toMatchObject({ lb: 207.5, waist_in: null });
  expect(w.ids, "the old rows are gone, one weight left").toHaveLength(1);

  await row.click();
  const del = sheet(page).getByRole("button", { name: /delete this weigh-in/i });
  await del.click();
  await sheet(page).getByRole("button", { name: /tap again to delete/i }).click();
  await expect(sheet(page)).toBeHidden();
  expect((await call(page, "/me")).weights.find((x) => x.day === dayStr(2))).toBeUndefined();
});

test("C6: metric shows waist in centimeters and stores inches", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click();
  await page.locator("#units").click();
  await sheet(page).locator('[data-key="w"] [data-v="kg"]').click();
  await call(page, "/logs", { body: { day: dayStr(1), kind: "weight", amount: 220.5 } });
  await call(page, "/logs", { body: { day: dayStr(1), kind: "waist", amount: 39.4 } });
  await page.reload();
  await UI.tabProgress(page).click();
  await expect(page.locator(`#weigh-ins [data-wday="${dayStr(1)}"]`)).toContainText("100 kg · waist 100 cm");
});

test("C5: a photo meal's amount changed by hand drops the AI's first range", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator("#fab-log").click();
  await sheet(page).getByRole("button", { name: /take a photo/i }).click();
  await sheet(page).getByRole("button", { name: /allow|ok|continue/i }).first().click();
  await expect(page.locator("#m-range")).toHaveText(/^32\s*–\s*45$/);
  await sheet(page).getByRole("button", { name: /^done$/i }).click();
  await expect(page.locator("#meals")).toContainText(/32 to 45 g protein/);
  await page.locator("#meals [data-meal]").first().click();
  await sheet(page).locator('.portion [data-k="1.5"]').click();
  await sheet(page).getByRole("button", { name: /^save$/i }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#meals")).toContainText(/57 g protein/);
  await expect(page.locator("#meals")).not.toContainText(/32 to 45/);
});

test("C8: offline, a day opened before still shows; one never opened says so instead of zeros", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await call(page, "/meals", { body: { day: dayStr(1), quick: { name: "Yesterday's chili", protein_g: 33, fiber_g: 9, calories: 480 }, source: "entered" } });
  await page.locator("#prev").click();
  await expect(page.locator("#meals")).toContainText("Yesterday's chili");
  await page.locator("#next").click();
  await expect(page.locator("#meals")).not.toContainText("Yesterday's chili");
  await offline(page);
  await page.locator("#prev").click();
  await expect(page.locator("#meals")).toContainText("Yesterday's chili");
  await page.locator("#prev").click();
  await expect(UI.syncNote(page)).toContainText(/isn't saved on this phone yet/);
  await online(page);
});

test("C4: a shot logged offline shows in the shot list before it uploads, and uploads once", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await offline(page);
  await UI.logShot(page).click();
  await sheet(page).getByRole("radio", { name: /^5\s*mg$/ }).click();
  await UI.saveShot(page).click();
  await expect(sheet(page)).toBeHidden();
  await UI.tabProgress(page).click();
  await expect(page.locator("#recent-shots .shot-row")).toHaveCount(1);
  await online(page);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(async () => (await call(page, "/me")).shots.length, { timeout: 10_000 }).toBe(1);
  await page.reload();
  await UI.tabProgress(page).click();
  await expect(page.locator("#recent-shots .shot-row"), "listed once after it uploads, not twice").toHaveCount(1);
});
