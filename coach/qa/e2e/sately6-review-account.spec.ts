// What Apple's reviewer sees: signs in with our review account on a fresh phone, finds filled-in days and Pro open,
// is asked before anything goes to the AI, and gets an answer. A new account finds the Pro page where the notes say.
import { test, expect, login, signUpAndSetup, dismissPaywall, aiRequests, SERVER } from "./fixtures";
import { UI } from "./ui";
import { randomUUID } from "node:crypto";

const setUp = async (password: string) => {
  const r = await fetch(`${SERVER}/api/admin/review-account`, { method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer qa-admin-token-not-a-real-one" }, body: JSON.stringify({ password }) });
  expect(r.status).toBe(200);
  return (await r.json()).email as string;
};

test("App Review account: Pro is open, the AI question comes first, then the Coach answers", async ({ app: page }) => {
  const password = `qa-${randomUUID()}`;
  await login(page, await setUp(password), password);
  await expect(UI.tabToday(page)).toBeVisible();
  await expect(page.locator("#upgrade")).toHaveCount(0);
  await UI.tabProgress(page).click();
  await expect(page.locator("#screen")).toContainText(/Protein goal, last 4 weeks/);
  await page.locator("#tabs").getByRole("button", { name: /^(ai )?coach$/i }).click();
  await expect(page.locator(".coach-pro")).toHaveCount(0);
  // Every test shares one pretend AI, so look for this test's own words, not for the total (a Coach test running beside it
  // made the total grow on Dec 25).
  const words = `What should I have for dinner, ${randomUUID()}?`;
  const sent = async () => JSON.stringify(await aiRequests()).includes(words);
  await page.locator("#cmsg").fill(words);
  await page.locator("#csend").click();
  await expect(page.locator("#sheet #aiyes")).toBeVisible();
  await expect(page.locator("#sheet")).toContainText("Anthropic");
  await page.waitForTimeout(1500);
  expect(await sent(), "nothing reaches the AI before the yes").toBe(false);
  await page.locator("#sheet #aiyes").click();
  await expect.poll(sent, { timeout: 15_000 }).toBe(true);
  await expect(page.getByRole("status", { name: /coach is responding/i })).toHaveCount(0, { timeout: 15_000 });
});

test.describe("a new account", () => {
  test.use({ qa: { newAccount: true } });
  test("the Pro page opens from See Pro in You", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await page.locator("#tabs").getByRole("button", { name: /^you$/i }).click();
    await page.locator("#sub").click();
    await expect(page.locator("#pw-buy")).toBeVisible();
    await expect(page.locator("#sheet")).toContainText(/Restore purchase/);
  });
});
