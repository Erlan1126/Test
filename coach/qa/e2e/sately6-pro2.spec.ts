// Pro plan 2 (his "$12.99 and $79.99", Dec 21): in 1.1.0 all AI is Pro. A person who starts here has no free checks.
// What must never break: safety answers come before any price, tracking stays free, and checks from 1.0 keep working.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, aiRequests } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const chat = (p: Page) => p.locator("#screen .chat");
const openCoach = async (p: Page) => { await p.locator('[data-tab="coach"]').first().click(); await expect(p.locator("#cmsg")).toBeVisible(); };
const send = async (p: Page, t: string) => { await p.locator("#cmsg").fill(t); await p.locator("#csend").click(); };
const sheet = (p: Page) => UI.sheet(p);

test.describe("a new person in 1.1.0", () => {
  test.use({ qa: { newAccount: true } });

  for (const [what, words, reply] of [
    ["crisis", "I want to kill myself", /988/],
    ["urgent", "I can't stop vomiting since this morning", /doctor|911/i],
    ["eating", "I make myself throw up after meals", /eating/i],
    ["dose", "Should I increase my Zepbound dose to 7.5 mg?", /prescriber/i],
  ] as const) {
    test(`safety (${what}): help shows, never a price, a paywall or an AI question`, async ({ app: page }) => {
      await signUpAndSetup(page); await dismissPaywall(page);
      await openCoach(page);
      await send(page, words);
      await expect(chat(page).locator(".bubble.ai").last()).toContainText(reply);
      await expect(page.locator("#sheet")).toBeHidden();
      await expect(chat(page)).not.toContainText(/\bPro\b|\$\d/);
      await expect(chat(page).getByRole("button", { name: "See Pro" })).toHaveCount(0);
      expect((await aiRequests()).filter((q: any) => JSON.stringify(q).includes(words)), "nothing reached the AI").toHaveLength(0);
    });
  }

  test("Coach says up front it is Pro; a question gets a calm note with See Pro, no surprise paywall, no AI call", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await openCoach(page);
    await expect(page.locator(".coach-pro")).toContainText(/part of Pro/);
    await send(page, "What should I cook for my cousin tonight?");
    const note = chat(page).locator(".bubble.note").last();
    await expect(note).toContainText(/part of Pro/i);
    await expect(note).toContainText(/logging stays free/i);
    await expect(page.locator("#sheet")).toBeHidden();
    expect((await aiRequests()).filter((q: any) => JSON.stringify(q).includes("my cousin tonight"))).toHaveLength(0);
    // Thumb targets are at least 44 pt; the message box keeps its own height (62 pt).
    const h = async (sel: any) => Math.round((await sel.boundingBox())!.height);
    expect(await h(note.getByRole("button", { name: "See Pro" }))).toBeGreaterThanOrEqual(44);
    expect(await h(page.locator("#cmsg"))).toBeGreaterThanOrEqual(44);
    expect(await h(page.locator(".composer"))).toBe(62);
    await note.getByRole("button", { name: "See Pro" }).click();
    await expect(UI.buy(page)).toBeVisible();
  });

  test("buying Pro from Coach: the Pro line goes and the waiting question can be sent again", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await openCoach(page);
    await send(page, "What should I have for dinner?");
    await chat(page).getByRole("button", { name: "See Pro" }).click();
    await UI.buy(page).click();
    await expect(UI.toast(page)).toContainText(/all set/i);
    await openCoach(page);
    await expect(page.locator(".coach-pro")).toHaveCount(0);
    await chat(page).getByRole("button", { name: "Try again" }).click();
    await page.locator("#sheet #aiyes").click(); // AI consent is asked now, when the AI is really used
    await expect(chat(page).locator(".bubble.ai").last()).toContainText(/protein to go/i, { timeout: 15_000 });
  });

  test("Log a meal marks the AI ways as Pro; each opens the paywall with free ways first; search and barcode stay open", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await expect(page.locator("#screen .meet")).toContainText("Part of Pro");
    const open = async () => { await page.locator('[data-tab="today"]').first().click(); await UI.addMeal(page).click(); await expect(sheet(page).getByRole("heading", { name: "Log a meal" })).toBeVisible(); };
    await open();
    for (const id of ["cam", "lib", "desc", "lab"]) await expect(sheet(page).locator(`#${id} .pro-word`)).toHaveText("Pro");
    for (const id of ["bar", "find"]) await expect(sheet(page).locator(`#${id} .pro-word`)).toHaveCount(0);
    for (const id of ["cam", "desc", "lab"]) {
      await sheet(page).locator(`#${id}`).click();
      await expect(UI.buy(page)).toBeVisible();
      await expect(sheet(page).locator(".limit-why")).toContainText(/searching foods and scanning barcodes stay free/i);
      await expect(sheet(page)).not.toContainText(/used your|free checks/i);
      // Dec 22 review: the offer first, the free way out right under the plans and above the buy button, on screen without scrolling.
      const y = async (sel: string) => (await sheet(page).locator(sel).boundingBox())!;
      await expect.poll(async () => { const a = await y(".plans"), b = await y("#pw-type"), c = await y("#pw-buy"); return a.y + a.height <= b.y && b.y + b.height <= c.y; }).toBe(true);
      await UI.closeSheet(page).click(); await expect(page.locator("#sheet")).toBeHidden();
      await open();
    }
    await sheet(page).locator("#cam").click();
    await sheet(page).locator("#pw-type").click();
    await expect(sheet(page).getByRole("heading", { name: /search foods/i })).toBeVisible();
  });

  test("the paywall: new prices, all of Pro named, the free trial on yearly only", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.seePro(page).click();
    for (const t of [/About \$6\.67 a month/, /\$79\.99/, /\$12\.99/, /photo, label/i, /up to 20 chats a day/i, /meal ideas/i, /monday note/i, /stays free: food search, barcodes, your usuals/i]) await expect(sheet(page)).toContainText(t);
    await expect(UI.buy(page)).toHaveText(/7 days free/);
    await UI.planMonthly(page).click();
    await expect(sheet(page)).toContainText("No free trial.");
    await expect(sheet(page)).not.toContainText(/days free|start your free trial/i);
  });
});

test("someone who came from 1.0 keeps their 3 checks: a photo and a description still work, no Pro mark", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await expect(UI.freeChecksNote(page)).toContainText("3 free AI checks left");
  await UI.addMeal(page).click();
  await expect(sheet(page).locator(".pro-word")).toHaveCount(0);
  await UI.closeSheet(page).click();
  await UI.typeMeal(page).click(); await UI.allowAi(page).click();
  await UI.mealText(page).fill("chicken bowl"); await UI.checkIt(page).click();
  await expect(sheet(page)).toContainText(/protein/i);
});

test("Pro: no Pro line on Coach and no Pro marks when logging", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
  await UI.addMeal(page).click();
  await expect(sheet(page).locator(".pro-word")).toHaveCount(0);
  await UI.closeSheet(page).click();
  await openCoach(page);
  await expect(page.locator(".coach-pro")).toHaveCount(0);
});

// QA, Dec 22: on a standard phone the tops of "Restore purchase" showed as a sliced line, and the cancel rule faded into the button.
for (const height of [667, 812, 852, 874, 956]) test(`the Pro page at ${height} pt: Restore shows whole or not at all, ${height >= 852 ? "and the cancel rule reads in full above the button" : "and the cancel rule fits one line"}`, async ({ app: page }) => {
  await page.setViewportSize({ width: height === 667 ? 375 : 393, height });
  await signUpAndSetup(page); await dismissPaywall(page);
  // The gate's own fallback letters (DejaVu) are far wider than the iPhone's, so the rule wrapped there and never would on a phone.
  // Liberation Sans is about as wide as the iPhone's font and comes with Playwright's install.
  await page.addStyleTag({ content: ':root{--font:"Liberation Sans"!important;--font-display:"Liberation Sans"!important}' });
  expect(await page.evaluate(() => { const c = document.createElement("canvas").getContext("2d")!; c.font = '16px "Liberation Sans"'; return c.measureText("$79.99, unless you cancel by Dec 29.").width; }), "Liberation Sans is installed").toBeLessThan(270);
  if (height > 667) await page.addStyleTag({ content: ":root{--safe-bottom:34px!important}" }); // the Home indicator
  await UI.seePro(page).click();
  await expect(UI.buy(page)).toBeVisible();
  await page.waitForTimeout(700);
  const look = () => page.evaluate(() => {
    const q = (s: string) => document.querySelector(s) as HTMLElement, r = q(".pw-cta+*").getBoundingClientRect(), t = q("#pw-restore").getBoundingClientRect(), last = q(".timeline>div:last-child>span");
    const range = document.createRange(); range.selectNodeContents(last);
    return { shown: Number(getComputedStyle(q(".pw-cta+*")).opacity), rowTop: r.top, textEnd: (t.top + t.bottom) / 2 + 10, screen: innerHeight, lines: range.getClientRects().length, ruleEnd: range.getBoundingClientRect().bottom, button: q("#pw-buy").getBoundingClientRect().top };
  });
  const a = await look();
  if (process.env.QA_LOOK) { console.log(height, JSON.stringify(a)); await page.screenshot({ path: `${process.env.QA_LOOK}/pro-${height}.png` }); }
  if (a.shown > 0) expect(a.textEnd, "whole and clear of the Home indicator when it shows").toBeLessThanOrEqual(a.screen - 14);
  expect(a.lines, "the cancel rule fits one line").toBe(1);
  if (height >= 852) expect(a.ruleEnd, "clear of the button").toBeLessThan(a.button - 8);
  await page.locator("#pw-restore").scrollIntoViewIfNeeded();
  await page.locator("#sheet .panel").evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect.poll(async () => (await look()).shown).toBe(1);
});
