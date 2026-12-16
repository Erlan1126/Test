// Codex walk-through C3: a wrong shot could not be fixed once its Undo was gone. The Logged pill now opens the
// shot to change or delete, and Progress lists the recent shots.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const shotLogs = async (page: Page) => {
  const t = await token(page);
  const d = await page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
  const day = await (await fetch(`${SERVER}/api/day?day=${d}`, { headers: { authorization: `Bearer ${t}` } })).json();
  return day.logs.filter((l: { kind: string }) => l.kind === "shot").map((l: { label: string }) => l.label);
};

async function logShot(page: Page) {
  await UI.logShot(page).click();
  await UI.sheet(page).getByRole("radio", { name: /^5\s*mg$/ }).click();
  await UI.saveShot(page).click();
  await expect(page.locator("#sheet")).toBeHidden();
  await page.locator("#toast").evaluate((t) => { (t as HTMLElement).hidden = true; }); // as if its Undo had run out
}

test("the Logged pill opens today's shot: a changed dose replaces it, and nothing is lost", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await logShot(page);
  await expect.poll(() => shotLogs(page)).toHaveLength(1);
  const before = (await shotLogs(page))[0];
  expect(before).toMatch(/^5 mg · /);
  await page.locator("#shot-edit").click();
  const sheet = UI.sheet(page);
  await expect(sheet.getByRole("heading")).toContainText(/your shot/i);
  await expect(sheet.getByRole("radio", { name: /^5\s*mg$/ })).toHaveAttribute("aria-checked", "true");
  await expect(sheet.locator(`.site[aria-checked=true]`)).toHaveCount(1);
  await sheet.getByRole("radio", { name: /^7\.5\s*mg$/ }).click();
  await sheet.getByRole("button", { name: /save changes/i }).click();
  await expect(UI.toast(page)).toContainText(/shot updated/i);
  await expect.poll(() => shotLogs(page)).toEqual([before.replace(/^5 mg/, "7.5 mg")]);
});

test("Progress lists recent shots; deleting one removes it, and Undo brings it back", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await logShot(page);
  await expect.poll(() => shotLogs(page)).toHaveLength(1);
  await UI.tabProgress(page).click();
  const row = page.locator("#recent-shots .shot-row").first();
  await expect(row).toContainText(/5 mg/);
  await row.click();
  await UI.sheet(page).getByRole("button", { name: /delete this shot/i }).click();
  await expect(UI.toast(page)).toContainText(/shot deleted/i);
  await expect.poll(() => shotLogs(page)).toHaveLength(0);
  await expect(page.locator("#recent-shots")).toHaveCount(0);
  await UI.toast(page).getByRole("button", { name: /undo/i }).click();
  await expect.poll(() => shotLogs(page)).toHaveLength(1);
  await expect(page.locator("#recent-shots .shot-row")).toHaveCount(1);
});
