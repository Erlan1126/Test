// No signal, then signal again; and two people on one phone. Codex audit findings 1, 2 and 10.
import { test, expect, signUpAndSetup, dismissPaywall, login, SERVER } from "./fixtures";
import { UI } from "./ui";

const easyProtein = (p) => p.locator("section", { hasText: /easy protein/i }).getByRole("button").first();
const today = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const dayFor = async (token: string) => (await fetch(`${SERVER}/api/day?day=${today()}`, { headers: { authorization: `Bearer ${token}` } })).json();
// No signal for the server only: the screens themselves live on the phone, as in the real app.
const offline = (page) => page.route("**/api/**", (r) => r.abort("internetdisconnected"));
const online = (page) => page.unroute("**/api/**");
const tokenOf = (page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));

test("logged offline: kept on the phone, shown as waiting, sent exactly once when back online", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await tokenOf(page);
  await offline(page);
  await UI.addWater(page).click();
  await expect(UI.toast(page)).toContainText(/saved on this phone/i);
  await easyProtein(page).click();
  await expect(UI.syncNote(page)).toBeVisible();
  await online(page);
  // Coming back to the app sends it.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(async () => (await dayFor(token)).logs.filter((l) => l.kind === "water").length, { timeout: 10_000 }).toBe(1);
  await page.reload();
  await expect(UI.syncNote(page)).toHaveCount(0);
  const day = await dayFor(token);
  expect(day.logs.filter((l) => l.kind === "water"), "water sent once, not twice").toHaveLength(1);
  expect(day.meals, "easy protein sent once").toHaveLength(1);
});

test("closed mid-sync: the server saved it but the answer never reached the phone, and it is still not logged twice", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await tokenOf(page);
  await offline(page);
  await easyProtein(page).click();
  await expect(UI.syncNote(page)).toBeVisible();
  await online(page);
  // The meal reaches the server, but the phone is closed before the answer comes back.
  let reached!: () => void; const atServer = new Promise<void>((r) => (reached = r));
  await page.route("**/api/meals", async (r) => { if (r.request().method() !== "POST") return r.continue(); await r.fetch().catch(() => {}); reached(); await new Promise(() => {}); });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await atServer;
  await page.unroute("**/api/meals");
  await page.reload();
  await expect(page.locator("#screen")).toContainText(/today/i);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(UI.syncNote(page)).toHaveCount(0, { timeout: 10_000 });
  expect((await dayFor(token)).meals, "one meal on the server, not two").toHaveLength(1);
});

test("opening the app with no signal keeps you signed in", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await offline(page);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(UI.getStarted(page), "an offline launch must not look like being logged out").toHaveCount(0);
  await online(page);
});

test("two people on one phone: nothing from the first account shows up or uploads in the second", async ({ app: page }) => {
  const a = await signUpAndSetup(page, { name: "Alex" }); await dismissPaywall(page);
  const tokenA = await tokenOf(page);
  await offline(page);
  await UI.addWater(page).click();
  await expect(UI.toast(page)).toContainText(/saved on this phone/i);
  await online(page);
  const retry = page.getByRole("button", { name: /try again/i });
  if (await retry.isVisible()) await retry.click(); // see the offline-logging test: Today shouldn't fall over here
  // A signs out before it synced. B signs up on the same phone.
  await UI.tabMe(page).click(); await UI.logOut(page).click();
  await signUpAndSetup(page, { name: "Blair" }); await dismissPaywall(page);
  const tokenB = await tokenOf(page);
  await expect(UI.syncNote(page)).toHaveCount(0);
  await expect(UI.mealsList(page)).not.toContainText(/g protein/);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.reload();
  const b = await dayFor(tokenB);
  expect(b.logs.filter((l) => l.kind === "water"), "A's water must never land in B's account").toHaveLength(0);
  // Settings and usuals are per person too.
  await UI.tabMe(page).click();
  await expect(page.locator("#screen")).not.toContainText("Alex");
  // A logs back in: their offline items are still theirs and get sent.
  await UI.logOut(page).click();
  await login(page, a);
  await expect(UI.tabToday(page)).toBeVisible();
  const tokenA2 = await tokenOf(page);
  await expect.poll(async () => (await dayFor(tokenA2)).logs.filter((l) => l.kind === "water").length, { timeout: 10_000 }).toBe(1);
  expect(tokenA2).not.toBe(tokenA);
});
