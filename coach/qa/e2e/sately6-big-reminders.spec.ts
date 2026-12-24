// Next big update, rows 6 and 16: reminders at the person's own time that keep working after a missed log.
// Written before the feature (QA, Dec 24): red until it is built. Hooks the app must offer:
//   [data-time="dose|protein|weigh|eve"]  a native time input in You > Reminders, value "HH:MM"
//   the You row and the sheet say so when the phone doesn't allow notifications
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

type Note = { id: number; title: string; body: string; schedule: { at?: string; on?: { year?: number; month?: number; day?: number; weekday?: number; hour: number; minute: number } } };
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const dayAt = (page: Page, n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() + k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, n);
const post = async (page: Page, path: string, body: object) => { const r = await fetch(`${SERVER}/api${path}`, { method: "POST", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify(body) }); expect(r.ok, `seeded ${path}`).toBe(true); };
const shot = async (page: Page, daysAgo: number) => post(page, "/logs", { day: await dayAt(page, -daysAgo), kind: "shot", label: "2.5 mg · Belly, left" });
/** What the phone would hold now: every schedule call adds or replaces by id, every cancel removes. */
const pending = (page: Page) => page.evaluate(() => {
  const m = new Map<number, any>();
  for (const c of (window as any).__qa.calls) if (c.plugin === "LocalNotifications") for (const n of c.args?.notifications || []) { if (c.method === "schedule") m.set(n.id, n); if (c.method === "cancel") m.delete(n.id); }
  return JSON.parse(JSON.stringify([...m.values()]));
}) as Promise<Note[]>;
const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (n: Note) => n.schedule.on?.year ? `${n.schedule.on.year}-${pad(n.schedule.on.month!)}-${pad(n.schedule.on.day!)}` : n.schedule.at ? new Date(n.schedule.at).toLocaleDateString("en-CA") : "every day";
const timeOf = (n: Note) => { if (n.schedule.on) return `${pad(n.schedule.on.hour)}:${pad(n.schedule.on.minute)}`; const d = new Date(n.schedule.at!); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dose = async (page: Page) => (await pending(page)).filter((n) => /(dose|shot) day/i.test(n.title));
const protein = async (page: Page) => (await pending(page)).filter((n) => /protein/i.test(n.title));
const reopen = async (page: Page) => { await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); };
const openReminders = async (page: Page) => { await UI.tabMe(page).click(); await page.locator("#rem").click(); await expect(UI.sheet(page).getByRole("heading", { name: "Reminders" })).toBeVisible(); };

test.describe("Reminders that keep working", () => {
  test("a shot day that was not logged does not end the dose reminders", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await shot(page, 8); await reopen(page); // weekly: due yesterday, nothing logged
    await expect.poll(async () => (await dose(page)).map(dayOf), { message: "the next regular shot day still has a reminder" }).toContain(await dayAt(page, 6));
    for (const n of await dose(page)) {
      expect(`${n.title} ${n.body}`, "never tells anyone to take a late or missed dose").not.toMatch(/missed|late|catch up|take it now|as soon as/i);
      expect(dayOf(n) >= await dayAt(page, 0), "nothing set in the past").toBe(true);
    }
  });

  test("someone who does not open the app still gets the shot days after the next one", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await shot(page, 1); await reopen(page);
    await expect.poll(async () => (await dose(page)).map(dayOf)).toEqual(expect.arrayContaining([await dayAt(page, 6), await dayAt(page, 13), await dayAt(page, 20)]));
  });

  test("logging the shot moves the reminders; the old days are gone", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await shot(page, 5); await reopen(page);
    await expect.poll(async () => (await dose(page)).map(dayOf)).toContain(await dayAt(page, 2));
    await UI.logShot(page).click(); await UI.sheet(page).locator("#save").click();
    await expect.poll(async () => (await dose(page)).map(dayOf)).toContain(await dayAt(page, 7));
    expect((await dose(page)).map(dayOf)).not.toContain(await dayAt(page, 2));
  });

  test("a stopped person gets no dose reminder", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await shot(page, 8);
    const me = await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${await token(page)}` } })).json();
    const r = await fetch(`${SERVER}/api/me`, { method: "PUT", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify({ name: me.name, medication: me.medication, proteinGoal: me.proteinGoal, fiberGoal: me.fiberGoal, waterGoal: me.waterGoal, goalWeight: me.goalWeight, medStatus: "stopped" }) });
    expect(r.ok).toBe(true);
    await reopen(page); await page.waitForTimeout(800);
    expect(await dose(page)).toEqual([]);
  });

  test("the time the person picks is the time the phone gets, and it is still there after a restart", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await shot(page, 3); await reopen(page); await openReminders(page);
    const t = (k: string) => UI.sheet(page).locator(`[data-time="${k}"]`);
    await expect(t("dose")).toHaveValue("09:00"); await expect(t("protein")).toHaveValue("16:00"); await expect(t("weigh")).toHaveValue("08:00");
    await t("dose").fill("20:30"); await t("dose").blur();
    await t("protein").fill("12:15"); await t("protein").blur();
    await expect.poll(async () => (await dose(page)).map(timeOf)).toContain("20:30");
    expect(new Set((await dose(page)).map(timeOf)), "no copy left at the old time").toEqual(new Set(["20:30"]));
    await expect.poll(async () => [...new Set((await protein(page)).map(timeOf))]).toEqual(["12:15"]);
    await reopen(page); await openReminders(page);
    await expect(t("dose")).toHaveValue("20:30");
  });

  test("no protein check on a day the goal is met, and it is back tomorrow", async ({ app: page }) => {
    const ten = new Date(); ten.setHours(10, 0, 0, 0); await page.clock.setFixedTime(ten);
    await signUpAndSetup(page); await dismissPaywall(page); await reopen(page);
    const today = await dayAt(page, 0), tomorrow = await dayAt(page, 1);
    await expect.poll(async () => (await protein(page)).map(dayOf)).toEqual(expect.arrayContaining([today, tomorrow]));
    await post(page, "/meals", { day: today, quick: { name: "Steak and eggs", protein_g: 180, fiber_g: 2, calories: 900 } }); await reopen(page);
    await expect.poll(async () => (await protein(page)).map(dayOf)).not.toContain(today);
    expect((await protein(page)).map(dayOf)).toContain(tomorrow);
  });
});

test("Not now in setup: You says reminders are off, and nothing is set", async ({ app: page }) => {
  await signUpAndSetup(page, { reminders: false }); await dismissPaywall(page);
  await UI.tabMe(page).click();
  await expect(page.locator("#rem")).toContainText(/off/i);
  await expect(page.locator("#rem")).not.toContainText(/\d on/i);
  expect(await pending(page)).toEqual([]);
});

test.describe("The phone does not allow notifications", () => {
  test.use({ qa: { notifications: "denied" } });
  test("You does not claim reminders are on, and the sheet says where to allow them", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click();
    await expect(page.locator("#rem")).not.toContainText(/\d on/i);
    await page.locator("#rem").click();
    await expect(UI.sheet(page)).toContainText(/settings/i);
  });
});

test("24 days without a shot: Today does not call it shot day, and points to the prescriber", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await shot(page, 24); await reopen(page);
  await expect(page.locator("#screen")).not.toContainText(/it's shot day|log it when it's done/i);
  await expect(page.locator("#screen")).toContainText(/prescriber|doctor|pharmacist/i);
  await expect(page.locator("#screen"), "nothing beside it reads as a go-ahead").not.toContainText(/log it today|next: /i);
  await expect(page.locator("#screen .week"), "a week that ended long ago is not drawn as if it were running").toHaveCount(0);
  await expect(page.locator("#shot")).toBeVisible();
});
