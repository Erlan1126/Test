// Dec 25: our own "try to reject it" check found health lines with no source beside them, first of all the shot curve
// (App Review 1.4.1, one of the reasons of Dec 23). Every fixed health line now has its page next to it, and numbers
// nobody could back are gone. QA_EVIDENCE=<folder> saves the pictures.
import { mkdirSync, readFileSync } from "node:fs";
import type { Page, Locator } from "@playwright/test";
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { layoutIssues } from "./audit";
import { SOURCES } from "../../server/lib/sources.ts";

const LABEL = "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=";
const NAUSEA = "https://medlineplus.gov/ency/patientinstructions/000122.htm";
const ADVISORY = "https://pmc.ncbi.nlm.nih.gov/articles/PMC12304835/";
const post = async (page: Page, body: Record<string, unknown>, daysAgo = 0) => {
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const day = await page.evaluate((n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); }, daysAgo);
  const r = await fetch(`${SERVER}/api/logs`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ day, ...body }) });
  expect(r.ok).toBe(true);
};
const shot = async (page: Page, name: string) => {
  if (!process.env.QA_EVIDENCE) return;
  mkdirSync(process.env.QA_EVIDENCE, { recursive: true });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme }); await page.waitForTimeout(600);
    await page.screenshot({ path: `${process.env.QA_EVIDENCE}/${name}-${colorScheme}.png` });
  }
};
const start = async (page: Page, medication: string) => { await signUpAndSetup(page, { medication, weight: "213", goal: "171" }); await dismissPaywall(page); };
const tab = (page: Page, t: string) => page.locator(`#tabs [data-tab="${t}"]`).click();
const link = (at: Locator) => at.locator("a.src, .sources a");

for (const [med, setid, says] of [["Zepbound", "487cd7e7-434c-4925-99fa-aa80b1cc776b", "about 5 to 6 days"], ["Mounjaro", "d2d7da5d-ad07-4228-955f-cf7e355c8cc0", "about 5 days"],
  ["Ozempic", "adec4fd2-6858-4c99-91d4-531f5f2a2d79", "about 1 week"], ["Wegovy", "ee06186f-2aa3-4990-a760-757579d8f77b", "about 1 week"]] as const)
  test(`${med}: the shot curve and "How this works" link that medicine's own label`, async ({ app: page }) => {
    await start(page, med); await post(page, { kind: "shot", label: "2.5 mg · Left belly" }, 2); await page.reload(); await tab(page, "progress");
    const card = page.locator("#screen .card", { hasText: "Your shot cycle" });
    await expect(card.locator("svg.chart")).toBeVisible();
    await expect(link(card)).toHaveAttribute("href", LABEL + setid);
    if (med === "Zepbound") { await card.scrollIntoViewIfNeeded(); await shot(page, "curve"); expect(await layoutIssues(page)).toEqual([]); }
    await card.locator("#howlv").click();
    const sheet = page.locator("#sheet, .sheet").last();
    await expect(sheet).toContainText(says); await expect(link(sheet)).toHaveAttribute("href", LABEL + setid);
    if (med === "Zepbound") await shot(page, "curve-how");
  });

for (const med of ["Other", "Compounded semaglutide"]) test(`${med}: no label of its own, so no curve`, async ({ app: page }) => {
  await start(page, med); await post(page, { kind: "shot", label: "2.5 mg · Left belly" }, 2); await page.reload(); await tab(page, "progress");
  const card = page.locator("#screen .card", { hasText: "Your shot cycle" });
  await expect(card).toContainText("only drawn for Ozempic, Wegovy, Mounjaro and Zepbound"); await expect(card.locator("svg.chart")).toHaveCount(0);
});

test("the pill card's 30 minutes link the tablet page", async ({ app: page }) => {
  await start(page, "Rybelsus");
  const card = page.locator("#screen .card", { hasText: "Today's pill" });
  await expect(card).toContainText("at least 30 minutes before food"); await expect(link(card)).toHaveAttribute("href", "https://medlineplus.gov/druginfo/meds/a619057.html");
  await card.scrollIntoViewIfNeeded(); await shot(page, "pill"); expect(await layoutIssues(page)).toEqual([]);
});

test("every Go gentle line on Today has its source, and no gram number nobody backs", async ({ app: page }) => {
  await start(page, "Zepbound"); await page.locator("#cl-close").click(); await page.locator('[data-f="nausea"]').click();
  const focus = page.locator("#screen .card.focus");
  await expect(focus).toContainText("Go gentle"); expect(await link(focus).evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href))).toEqual([NAUSEA, ADVISORY]);
  await expect(page.locator("#screen")).not.toContainText("15–20 g");
  await expect(async () => focus.scrollIntoViewIfNeeded({ timeout: 1000 })).toPass(); await shot(page, "gentle"); // Today may redraw the card while it scrolls
  expect(await layoutIssues(page)).toEqual([]);
});

test("the gentle-food reminder has its sources where it is switched on", async ({ app: page }) => {
  await start(page, "Zepbound"); await tab(page, "settings"); await page.locator("#rem").click();
  const hint = page.locator(".hint", { hasText: "gentle-food nudges" });
  expect(await link(hint).evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href))).toEqual([NAUSEA, ADVISORY]);
  await hint.scrollIntoViewIfNeeded(); await shot(page, "reminders"); expect(await layoutIssues(page)).toEqual([]);
});

test("weight going up: no reason we can't back", async ({ app: page }) => {
  await start(page, "Zepbound");
  for (const [d, amount] of [[40, 213], [30, 205], [20, 196], [10, 195], [5, 203], [1, 206]]) await post(page, { kind: "weight", amount }, d);
  await page.reload(); await tab(page, "progress");
  const hint = page.locator("#screen .hint", { hasText: "Up a little from your low" });
  await expect(hint).toBeVisible(); await expect(hint).not.toContainText("Common when");
  await shot(page, "weight-up");
});

test("in the code: the steady range promises nothing about the goal, and a strength focus would have its page", () => {
  const js = readFileSync(new URL("../../app/www/app.js", import.meta.url), "utf8");
  expect(js).toContain('We start you with ${WU() === "kg" ? "about 1.4 kg" : "3 lb"} of room either way.');
  // Today never shows the strength focus now (focusFor is called with skip: ["strength"]). If it comes back, its link is ready.
  expect(js).toContain('focus.key === "strength" ? sourceLink(STRENGTH_SOURCE)');
});

test("the phone only uses pages from the checked list, plus the four labels and the tablet page", () => {
  const js = ["app.js", "lib.js"].map((f) => readFileSync(new URL(`../../app/www/${f}`, import.meta.url), "utf8")).join("\n");
  const known = new Set<string>([...SOURCES.map((s) => s.url), "https://medlineplus.gov/druginfo/meds/a619057.html", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9542252/"]);
  const used = [...js.matchAll(/https:\/\/[^\s"'`<>\\]*(?:nih\.gov|medlineplus\.gov|cdc\.gov|nlm\.nih\.gov)[^\s"'`<>\\]*/g)].map((m) => m[0]);
  expect(used.length).toBeGreaterThan(3);
  expect(used.filter((u) => !known.has(u) && !u.startsWith(LABEL))).toEqual([]);
  for (const gone of ["Most people use about", "Common when doses change", "It keeps you full", "early night", "medicine taught you", "easy time to steer", "protects muscle.\"", "water and salt", "either side of your goal", "15–20 g"]) expect(js).not.toContain(gone);
});
