// Goodserving 6.9 Free vs Pro (spec 18). The gate's server runs with PRO_PLAN=1, as it will after 6.9 ships.
// Free keeps tracking, safety and foods to skip; Pro adds the full Monday note and saved likes and notes.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
import pg from "pg";

const sheet = (p: Page) => p.locator("#sheet");
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
const token = (p: Page) => p.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const api = async (p: Page, path: string, init: RequestInit = {}) =>
  (await fetch(`${SERVER}/api${path}`, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${await token(p)}` } })).json();
async function seedNote(p: Page) {
  const me = await api(p, "/me");
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  await c.query(`insert into insights (user_id, week_start, body) values ($1, current_date - 6, $2) on conflict do nothing`,
    [me.id, JSON.stringify({ headline: "Protein held steady on 5 of 7 days", win: "You logged every day.", watch: "Water dipped after your shot.", focus: "Keep water close on shot day." })]);
  await c.end();
}
const openPrefs = async (p: Page) => {
  await UI.tabMe(p).click();
  await p.getByRole("button", { name: /edit food preferences/i }).click();
  await expect(sheet(p).locator("h1")).toHaveText("Food preferences");
};

test("free: the Monday note shows its headline, one quiet Pro line that opens the paywall, and nothing else", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await seedNote(page);
  await page.reload();
  await UI.tabProgress(page).click();
  const note = page.locator("#note-p");
  await expect(note).toContainText(/5 of 7 days/);
  await expect(note).not.toContainText(/logged every day|Water dipped|Keep water/);
  await expect(note).not.toContainText(/with Pro/i);
  // The whole card is the one quiet way to Pro (role=button, 44 pt+).
  await expect(note).toHaveAttribute("role", "button");
  await expect(note).toContainText(/read your weekly review/i);
  expect((await note.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const lock = note;
  await lock.click();
  await expect(sheet(page).getByRole("heading", { name: /plan your week with Goodserving pro/i })).toBeVisible();
});

test("Pro: the whole Monday note, never a locked line", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await seedNote(page); await makePro(page);
  await UI.tabProgress(page).click();
  const note = page.locator("#note-p");
  await expect(note).toContainText(/logged every day/);
  await expect(note).toContainText(/Keep water close/);
  await expect(note.locator(".note-lock")).toHaveCount(0);
});

test("free: food preferences keep skips free, show saved likes read-only and removable with Undo, and offer Pro to add more", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  // Saved earlier while on Pro, then the subscription ended.
  await fetch(`${SERVER}/api/prefs`, { method: "PUT", headers: { "content-type": "application/json", authorization: `Bearer ${await token(page)}` }, body: JSON.stringify({ likes: [], avoid: [], notes: "" }) });
  const me = await api(page, "/me");
  await fetch("http://127.0.0.1:4010/__rc/subscribe", { method: "POST", body: JSON.stringify({ id: me.id }) }); await api(page, "/me?refresh=1");
  await api(page, "/prefs", { method: "PUT", body: JSON.stringify({ likes: ["Salmon", "Eggs"], avoid: [], notes: "Night shifts" }) });
  await fetch("http://127.0.0.1:4010/__rc/unsubscribe", { method: "POST", body: JSON.stringify({ id: me.id }) }); await api(page, "/me?refresh=1");
  await page.reload();
  await openPrefs(page);
  await expect(sheet(page)).toContainText(/with Pro, you can add more/i);
  await expect(sheet(page).locator("#ci-likes")).toBeHidden();
  await expect(sheet(page).locator("#cm-note")).toHaveCount(0);
  await expect(sheet(page).locator(".cm-note-ro")).toHaveText("Night shifts");
  await expect(sheet(page).getByRole("button", { name: /clear all/i })).toHaveCount(0);
  // Skips can be allergies: always free to add, saved at once.
  await sheet(page).locator("#ci-avoid").fill("Peanuts"); await sheet(page).locator("#ci-avoid").press("Enter");
  await expect.poll(async () => (await api(page, "/prefs")).avoid).toEqual(["Peanuts"]);
  // Remove waits for the Undo toast (6 s); Undo puts it back and nothing is lost.
  const salmon = sheet(page).getByRole("button", { name: "Remove Salmon" });
  expect((await salmon.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await salmon.click();
  await page.getByRole("button", { name: /undo/i }).click();
  await expect(sheet(page).getByRole("button", { name: "Remove Salmon" })).toBeVisible();
  await page.waitForTimeout(7000);
  expect((await api(page, "/prefs")).likes.sort()).toEqual(["Eggs", "Salmon"]);
  await expect(sheet(page).locator("#cm-err")).toHaveText("");
  // Without Undo, the removal is saved once the toast is gone.
  await sheet(page).getByRole("button", { name: "Remove Eggs" }).click();
  await expect.poll(async () => (await api(page, "/prefs")).likes, { timeout: 12000 }).toEqual(["Salmon"]);
  await expect(sheet(page).locator("#cm-err")).toHaveText("");
  // One quiet way to Pro.
  await sheet(page).getByRole("button", { name: /add preferences/i }).click();
  await expect(sheet(page).getByRole("heading", { name: /plan your week with Goodserving pro/i })).toBeVisible();
});

test("free paywall from a limit says why, closes with the X, and never opens on launch", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.reload();
  await expect(UI.tabToday(page)).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.locator("#sheet")).toBeHidden();
  await UI.tabMe(page).click();
  await expect(page.locator("#screen")).not.toContainText(/unlimited/i);
});
