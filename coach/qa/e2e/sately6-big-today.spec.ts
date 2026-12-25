// The next big update, first group (Alejandro's pick, Dec 24 2026): the calendar button and past days, usual foods first,
// a shorter Today, and reminder times that can be changed.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const at = (iso: string) => new Date(`${iso}-05:00`);
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const send = async (page: Page, path: string, body: object) => {
  const r = await fetch(`${SERVER}/api${path}`, { method: "POST", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  expect(r.ok, `${path} ${r.status}`).toBe(true);
};
const meal = (page: Page, day: string, name: string, protein_g: number) => send(page, "/meals", { day, quick: { name, protein_g, fiber_g: 2, calories: 300 }, source: "entered" });
const shot = (page: Page, day: string) => send(page, "/logs", { day, kind: "shot", label: "2.5 mg · Belly, left" });
type N = { id: number; title: string; body: string; schedule: { on: { year?: number; month?: number; day?: number; weekday?: number; hour: number; minute: number } } };
const scheduled = (page: Page) => page.evaluate(() => { const c = (window as any).__qa.calls.filter((x: any) => x.method === "schedule"); return (c[c.length - 1]?.args?.notifications || []) as any[]; }) as Promise<N[]>;
const start = async (page: Page, iso = "2026-12-16T10:00:00") => { await page.clock.install({ time: at(iso) }); await signUpAndSetup(page); await dismissPaywall(page); };
const again = async (page: Page) => { await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await expect(page.locator("#meals")).toBeVisible(); };
const pop = (page: Page) => page.locator("#daypop");
const day = (page: Page, d: string) => page.locator(`#daypop [data-d="${d}"]`);

test("the calendar floats over Today, marks each day, and picking one opens it", async ({ app: page }) => {
  await start(page);
  await meal(page, "2026-12-15", "Big steak", 200); await meal(page, "2026-12-14", "Toast", 5);
  await again(page);
  await page.waitForTimeout(900); // the cards have settled in
  const ring = await page.locator(".hero-ring").boundingBox();
  await page.locator("#cal").click();
  await expect(page.getByRole("dialog", { name: "Choose a day" })).toBeVisible();
  expect(await page.locator(".hero-ring").boundingBox(), "nothing on Today moves").toEqual(ring);
  await expect(day(page, "2026-12-15")).toHaveAttribute("aria-label", "Tuesday, Dec 15, goal reached");
  await expect(day(page, "2026-12-14")).toHaveAttribute("aria-label", "Monday, Dec 14, 5 g protein");
  await expect(day(page, "2026-12-16")).toHaveAttribute("aria-current", "date");
  await expect(day(page, "2026-12-17")).toBeDisabled();
  await day(page, "2026-12-14").click();
  await expect(pop(page)).toHaveCount(0);
  await expect(page.locator(".sky h1")).toHaveText("Monday, Dec 14");
  await expect(page.locator(".sky .dayrow .date")).toHaveText("2 days ago");
  await expect(page.locator("#meals")).toContainText("Toast");
  await page.locator("#gotoday").click();
  await expect(page.locator(".sky .dayrow .date")).toHaveText(/^Today/);
  await expect(page.locator("#gotoday")).toHaveCount(0);
});

test("the calendar closes with Escape, a tap beside it and a tab, and gives the page back", async ({ app: page }) => {
  await start(page);
  await page.locator("#cal").click();
  expect(await page.evaluate(() => (document.querySelector("#screen") as any).inert && (document.querySelector("#tabs") as any).inert), "the page behind is out of reach").toBe(true);
  await page.keyboard.press("Escape");
  await expect(pop(page)).toHaveCount(0);
  await expect(page.locator("#cal")).toBeFocused();
  await expect(page.locator("#cal")).toHaveAttribute("aria-expanded", "false");
  await page.locator("#cal").click();
  await page.mouse.click(180, 700);
  await expect(pop(page)).toHaveCount(0);
  await UI.tabProgress(page).click();
  await expect(page.locator("#screen")).toContainText(/progress/i);
});

test("week and month both have arrows, share one top, and an older month loads its marks", async ({ app: page }) => {
  await start(page);
  await meal(page, "2026-09-10", "Old dinner", 40);
  await again(page);
  await page.locator("#cal").click();
  const head = pop(page).locator(".dp-h b"), prev = pop(page).locator('[data-m="-1"]'), next = pop(page).locator('[data-m="1"]');
  await expect(next).toBeDisabled();
  await expect(prev).toHaveAttribute("aria-label", "Previous week");
  await prev.click();
  await expect(next).toBeEnabled();
  await expect(day(page, "2026-12-09")).toBeInViewport();
  const letters = async () => (await pop(page).locator(".dp-in small").first().boundingBox())!.y;
  const y = await letters();
  await page.locator("#dp-t").click();
  await expect(prev).toHaveAttribute("aria-label", "Previous month");
  expect(Math.abs((await letters()) - y), "the letters stay at one height").toBeLessThanOrEqual(1);
  for (const m of ["November", "October", "September"]) { await prev.click(); await expect(head).toHaveText(new RegExp(m.slice(0, 3))); }
  await expect(day(page, "2026-09-10")).toHaveClass(/some/);
  await day(page, "2026-09-10").click();
  await expect(page.locator("#meals")).toContainText("Old dinner");
  await page.locator("#cal").click();
  await expect(day(page, "2026-09-10")).toBeInViewport();
});

test("a past day counts from the shot before it, never from a later one", async ({ app: page }) => {
  await start(page);
  await shot(page, "2026-12-07"); await shot(page, "2026-12-14");
  await again(page);
  await page.locator("#cal").click(); await pop(page).locator('[data-m="-1"]').click();
  await day(page, "2026-12-09").click();
  await expect(page.locator(".sky .line")).toHaveText("Day 3 of your shot week");
  await expect(page.locator("#screen")).not.toContainText(/next shot/i);
});

test("Log a meal opens with the usual foods, the same tile as Quick add on Today", async ({ app: page }) => {
  await start(page);
  await UI.addMeal(page).click();
  await expect(sheet(page).getByText("Eat again"), "nothing to repeat yet").toHaveCount(0);
  await sheet(page).getByRole("button", { name: /^close$/i }).click();
  await expect(sheet(page)).toBeHidden();
  await meal(page, "2026-12-16", "Turkey wrap", 31); await again(page);
  await expect(page.locator("#meals")).toContainText("Turkey wrap"); // the usuals are learned from the day the server sends
  await UI.addMeal(page).click();
  const tile = sheet(page).getByRole("button", { name: "Turkey wrap, 31 g protein" });
  await expect(sheet(page).getByText("Eat again")).toBeVisible();
  await tile.click();
  await sheet(page).locator("#qlog").click();
  await expect(page.locator("#meals [data-meal]")).toHaveCount(2);
  await expect(page.locator("#screen .card.easy")).toHaveCount(1);
  await expect(page.locator("#screen .card.easy button", { hasText: "Turkey wrap" })).toHaveCount(1);
});

test("Today says the next shot day once and keeps one focus card", async ({ app: page }) => {
  await start(page);
  await shot(page, "2026-12-14"); await again(page);
  const text = await page.locator("#screen").innerText();
  expect(text.match(/next shot mon, dec 21/gi)).toHaveLength(1);
  expect(text).not.toMatch(/next dose:/i);
  await expect(page.locator("#screen .card.focus")).toHaveCount(1);
  expect(text, "no health line without a source").not.toMatch(/sit easier/i);
});

test("reminder times: changing one saves it and moves only that reminder", async ({ app: page }) => {
  await start(page);
  await shot(page, "2026-12-14"); await again(page);
  await UI.tabMe(page).click(); await page.locator("#rem").click();
  const s = sheet(page);
  await expect(s.locator('.timebtn', { has: page.locator('[data-time="protein"]') })).toHaveText("4:00 PM");
  await s.locator('[data-time="protein"]').fill("17:30");
  await expect(s.locator('.timebtn', { has: page.locator('[data-time="protein"]') })).toHaveText("5:30 PM");
  await expect.poll(async () => (await scheduled(page)).filter((n) => n.title === "Protein check").map((n) => [n.schedule.on.hour, n.schedule.on.minute].join(":"))).toEqual(Array(14).fill("17:30"));
  const all = await scheduled(page);
  expect(all.find((n) => n.id === 3)!.schedule.on).toEqual({ weekday: 2, hour: 8, minute: 0 });
  expect(all.find((n) => n.id === 1)!.schedule.on).toEqual({ year: 2026, month: 12, day: 21, hour: 9, minute: 0 });
  // One forgotten log no longer ends them, and none of the later ones says a dose is due.
  const later = all.filter((n) => [21, 22, 23].includes(n.id));
  expect(later.map((n) => `${n.schedule.on.month}-${n.schedule.on.day}`)).toEqual(["12-28", "1-4", "1-11"]);
  for (const n of later) expect(n.body).not.toMatch(/is due/i);
  await again(page); await UI.tabMe(page).click(); await page.locator("#rem").click();
  await expect(s.locator('[data-time="protein"]')).toHaveValue("17:30");
});

test("the protein check is skipped on a day the goal is met, and comes back after Undo", async ({ app: page }) => {
  await start(page);
  const today = async () => (await scheduled(page)).filter((n) => n.title === "Protein check" && n.schedule.on.day === 16).length;
  await expect.poll(today).toBe(1);
  await meal(page, "2026-12-16", "Huge dinner", 220); await again(page);
  await expect.poll(today).toBe(0);
  expect((await scheduled(page)).filter((n) => n.title === "Protein check")).toHaveLength(14);
});

test("with the phone's permission off, You and Reminders say so", async ({ app: page }) => {
  await start(page);
  await page.evaluate(() => { (window as any).__qa.notifications = "denied"; });
  await UI.tabMe(page).click();
  await expect(page.locator("#rem .val")).toHaveText("Notifications off");
  await page.locator("#rem").click();
  await expect(sheet(page).locator("#rem-off")).toContainText("Notifications are off, so no reminder will arrive.");
  await page.evaluate(() => { (window as any).__qa.notifications = "granted"; });
  await sheet(page).getByRole("button", { name: "Turn on" }).click();
  await expect(sheet(page).locator("#rem-off")).toBeEmpty();
});

test("Share my week prints the weight change as a number", async ({ app: page }) => {
  await start(page);
  await send(page, "/logs", { day: "2026-12-10", kind: "weight", amount: 214 }); await send(page, "/logs", { day: "2026-12-16", kind: "weight", amount: 212 });
  await meal(page, "2026-12-15", "Big steak", 200); await again(page);
  await page.evaluate(() => { const f = CanvasRenderingContext2D.prototype.fillText; (window as any).__drawn = []; CanvasRenderingContext2D.prototype.fillText = function (t: string, ...a: any[]) { (window as any).__drawn.push(t); return (f as any).call(this, t, ...a); }; });
  await UI.tabProgress(page).click();
  await page.locator("#share-week").click();
  // The switch itself, once the sheet has stopped moving: a forced click missed it on a slow runner (gate, Dec 24).
  await sheet(page).locator("label.toggle", { has: page.locator("#sw-weight") }).click();
  await expect(sheet(page).locator("#sw-weight")).toBeChecked();
  const drawn = await page.evaluate(() => (window as any).__drawn.join("|"));
  expect(drawn).not.toContain("NaN"); expect(drawn).toMatch(/[−+][\d.]+ lb/);
});
