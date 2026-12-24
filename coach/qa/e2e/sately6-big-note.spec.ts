// QA, Dec 24 2026: Today stopped drawing for every free person with a Monday note ("Cannot access 'proAsk' before initialization").
import pg from "pg";
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("local test database only");
test("free, with a new Monday note: Today draws the note, the ring and the meals", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const me = await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${token}` } })).json();
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  await c.query("insert into insights (user_id, week_start, body) values ($1, current_date - 6, $2) on conflict do nothing",
    [me.id, JSON.stringify({ headline: "Protein held steady on 5 of 7 days", win: "You logged every day.", watch: "Water dipped.", focus: "Keep water close." })]);
  await c.end();
  await page.reload();
  await UI.tabProgress(page).click(); await expect(page.locator("#note-p")).toContainText(/5 of 7 days/);
  await UI.tabToday(page).click();
  await expect(page.locator("#screen #note")).toContainText(/5 of 7 days/);
  await expect(page.locator("#screen .ring").first()).toBeVisible();
  await expect(page.locator("#screen")).toContainText("Meals");
});
