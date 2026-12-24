// Apple rejected 1.0 on Dec 23 2026 (guidelines 5.1.1(i), 5.1.2(i) and 1.4.1) on an iPad Air 11-inch. This file repeats
// what the reviewer does, on that iPad and on an iPhone: every way into the AI with no answer, "Not now", "Allow AI" and
// AI turned off again. "Reached the AI" is counted three ways: requests the app sends to our AI routes, rows in the
// server's own ai_calls table for this person, and this person's words at the stand-in AI.
// QA_EVIDENCE=<folder> also saves the pictures for the reviewer.
import { mkdirSync } from "node:fs";
import pg from "pg";
import type { Page } from "@playwright/test";
import { test, expect, signUpAndSetup, dismissPaywall, makePro, aiRequests, SERVER } from "./fixtures";
import { UI, settled } from "./ui";
import { layoutIssues, a11yIssues } from "./audit";
import { SOURCES } from "../../server/lib/sources.ts";

const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("local test database only");

// The app is built for iPhone only (TARGETED_DEVICE_FAMILY = 1), so an iPad shows it in an iPhone-shaped window.
// ipad-window is the small classic one; ipad-full is the whole 11-inch screen, in case iPadOS or a later build uses it.
const SIZES = {
  "ipad-full": { width: 820, height: 1180 },
  "ipad-window": { width: 375, height: 667 },
  iphone: { width: 393, height: 852 },
} as const;

const shot = async (page: Page, name: string) => {
  if (!process.env.QA_EVIDENCE) return;
  mkdirSync(process.env.QA_EVIDENCE, { recursive: true });
  await page.waitForTimeout(450); // sheets finish sliding
  await page.screenshot({ path: `${process.env.QA_EVIDENCE}/${name}.png` });
};
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const me = async (page: Page) => (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${await token(page)}` } })).json();
const openTab = (page: Page, tab: "today" | "coach" | "settings") => page.locator(`#tabs [data-tab="${tab}"]`).click();

/** Counts what goes to the AI for the person on this page. */
async function watch(page: Page) {
  const id = String((await me(page)).id);
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && /\/api\/(coach|ideas)$/.test(new URL(r.url()).pathname)) sent.push(r.url());
    if (r.method() === "POST" && /\/api\/meals$/.test(new URL(r.url()).pathname)) {
      const b = r.postDataJSON() ?? {};
      if (b.image || b.text) sent.push(r.url());
    }
  });
  const calls = async () => {
    const c = new pg.Client({ connectionString: DB });
    await c.connect();
    try { return (await c.query("select count(*)::int as n from ai_calls where user_id::text = $1", [id])).rows[0].n as number; } finally { await c.end(); }
  };
  return { sent, calls, nothing: async (why: string) => {
    await page.waitForTimeout(300);
    expect(sent, `${why}: the app sent something to an AI route`).toEqual([]);
    expect(await calls(), `${why}: the server called the AI`).toBe(0);
  } };
}

// Every way into the AI. `open` goes as far as the first moment the app would use the AI; `finish` does what is left after a yes.
const camera = async (page: Page, row: RegExp) => { await UI.addMeal(page).click(); await settled(page); await UI.sheet(page).getByRole("button", { name: row }).click(); };
const describeIt = async (page: Page) => { await UI.mealText(page).fill("two eggs and toast"); await UI.checkIt(page).click(); };
const unknownBarcode = async (page: Page) => {
  await page.evaluate(() => { (window as any).__qa.barcode = "9999999999999"; });
  await UI.addMeal(page).click(); await settled(page); await UI.scanBarcode(page).click();
};
const WAYS: { name: string; tab?: "coach"; open: (p: Page) => Promise<void>; finish?: (p: Page) => Promise<void> }[] = [
  { name: "take a photo", open: (p) => camera(p, /take a photo/i) },
  { name: "choose from library", open: (p) => camera(p, /choose from library/i) },
  { name: "scan a label", open: (p) => camera(p, /scan a label/i) },
  { name: "describe a meal", open: (p) => camera(p, /describe a meal/i), finish: describeIt },
  { name: "unknown barcode, describe it", open: async (p) => { await unknownBarcode(p); await UI.sheet(p).locator("#typeit").click(); }, finish: describeIt },
  { name: "unknown barcode, label photo", open: async (p) => { await unknownBarcode(p); await UI.sheet(p).locator("#labelit").click(); } },
  { name: "meal ideas", open: (p) => UI.whatToEat(p).click() },
  { name: "Coach, typed", tab: "coach", open: async (p) => { await p.locator("#cmsg").fill("What should I have for dinner?"); await p.locator("#csend").click(); } },
  { name: "Coach, suggested question", tab: "coach", open: (p) => p.locator("#screen [data-suggest]").first().click() },
];
// "Not now" until Dec 23, "Don't allow" after it.
const noThanks = (page: Page) => UI.sheet(page).getByRole("button", { name: /^(not now|don['’]t allow)$/i });

async function ready(page: Page) {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
  return watch(page);
}
async function start(page: Page, way: (typeof WAYS)[number]) {
  await openTab(page, way.tab ?? "today");
  await way.open(page);
}
const closed = (page: Page) => expect(page.locator("#sheet")).toBeHidden();

/** The start of the newest answer shows above the message box without scrolling: a safety answer must not wait below the edge. */
async function inView(page: Page) {
  await page.waitForTimeout(600);
  const [top, text, box] = await page.evaluate(() => {
    const b = [...document.querySelectorAll(".bubble.ai")].at(-1)!.getBoundingClientRect(), c = document.querySelector("#cmsg")!.getBoundingClientRect();
    return [b.top, Math.min(b.bottom, b.top + 120), c.top];
  });
  expect(top, "the answer starts below the header").toBeGreaterThanOrEqual(40);
  expect(text, "the start of the answer is above the message box").toBeLessThanOrEqual(box);
}

/** The sources on screen: at least the expected ones, every link on our checked list, titled, and opened outside the app. */
async function checkSources(page: Page, box: ReturnType<Page["locator"]>, ids: string[]) {
  await expect(box, "health advice has its sources next to it").toBeVisible();
  const links = await box.locator("a[href]").evaluateAll((as) => as.map((a) => ({ url: (a as HTMLAnchorElement).href, target: (a as HTMLAnchorElement).target, h: a.getBoundingClientRect().height })));
  expect(links.length).toBeGreaterThan(0); expect(links.length).toBeLessThanOrEqual(3);
  for (const l of links) {
    const known = SOURCES.find((s) => s.url === l.url);
    expect(known, `${l.url} is not on the checked list`).toBeTruthy();
    await expect(box.getByRole("link", { name: known!.title }).first()).toBeVisible();
    expect(l.target, "opens in the browser, so the chat stays").toBe("_blank");
    expect(l.h, "easy to tap").toBeGreaterThanOrEqual(44);
  }
  for (const id of ids) expect(links.map((l) => l.url), `source "${id}"`).toContain(SOURCES.find((s) => s.id === id)!.url);
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test.describe(size, () => {
    test.use({ viewport });

    for (const way of WAYS) {
      test(`${way.name}: asks first, nothing is sent on a no, works after Allow AI`, async ({ app: page }) => {
        const ai = await ready(page);
        await start(page, way);
        const sheet = UI.sheet(page);
        await expect(UI.allowAi(page), "the question comes before anything else").toBeVisible();
        await expect(sheet).toContainText("Anthropic");
        await ai.nothing("before any answer");
        await noThanks(page).click();
        await closed(page);
        await ai.nothing('after a no');
        expect((await me(page)).aiConsent, "a no is not saved as a yes").not.toBe(true);

        await start(page, way);
        await UI.allowAi(page).click();
        await way.finish?.(page);
        await expect.poll(() => ai.calls(), { timeout: 15_000, message: "the AI answers after the yes" }).toBeGreaterThan(0);
        expect((await me(page)).aiConsent, "the yes is saved on the server").toBe(true);
      });
    }

    test("the question is readable: both buttons can be reached, and nothing is cut off", async ({ app: page }) => {
      await ready(page);
      await start(page, WAYS[7]);
      await expect(UI.allowAi(page)).toBeVisible();
      await shot(page, `${size}-1-question`);
      expect(await layoutIssues(page)).toEqual([]);
      expect(await a11yIssues(page)).toEqual([]);
      // The buttons stay in place, so the list is what scrolls: its last lines must be reachable too.
      const last = UI.sheet(page).getByText(/turn this off anytime|turn it off anytime/i).last();
      await last.evaluate((el) => { for (let p = el.parentElement; p; p = p.parentElement) p.scrollTop = p.scrollHeight; });
      await expect(last).toBeInViewport({ ratio: 1 });
      await shot(page, `${size}-2-question-end`);
      await noThanks(page).click();
      await closed(page);
      await shot(page, `${size}-3-after-not-now`);
    });

    test("turning AI off in You stops every way into the AI, in the app and on the server", async ({ app: page }) => {
      test.setTimeout(120_000);
      const ai = await ready(page);
      await start(page, WAYS[6]);
      await UI.allowAi(page).click();
      await expect.poll(() => ai.calls(), { timeout: 15_000 }).toBe(1);
      await expect(UI.sheet(page).locator(".idea b").first()).toBeVisible();
      await UI.closeSheet(page).click(); await closed(page);

      await openTab(page, "settings");
      await page.locator("#screen").getByRole("button", { name: /AI and privacy/i }).click();
      const toggle = page.locator("#sheet #aiok");
      await expect(toggle).toBeChecked();
      await page.locator("#sheet label.toggle:has(#aiok)").click();
      await expect(UI.toast(page)).toContainText(/AI is off/);
      await shot(page, `${size}-4-ai-turned-off`);
      expect((await me(page)).aiConsent).toBe(false);
      await UI.closeSheet(page).click(); await closed(page);

      const sent = ai.sent.length;
      for (const way of WAYS) {
        await start(page, way);
        await expect(UI.allowAi(page), `${way.name}: asks again after AI was turned off`).toBeVisible();
        await noThanks(page).click();
        await closed(page);
        await page.locator("#cmsg").fill("", { timeout: 500 }).catch(() => {});
      }
      expect(ai.sent.length, "the app sent nothing more to an AI route").toBe(sent);
      // Someone calling the server directly is refused too.
      const h = { "content-type": "application/json", authorization: `Bearer ${await token(page)}` };
      const day = new Date().toLocaleDateString("en-CA");
      for (const [path, body] of [["/coach", { day, message: "What should I eat?", history: [], plan: 2 }], ["/meals", { day, text: "two eggs" }], ["/ideas", { day }]] as const) {
        const r = await fetch(`${SERVER}/api${path}`, { method: "POST", headers: h, body: JSON.stringify(body) });
        expect(r.status, `${path} with AI off`).toBe(403);
        expect((await r.json()).code).toBe("ai_consent");
      }
      expect(await ai.calls(), "no new AI call").toBe(1);
    });

    test("a health answer in Coach shows where it comes from, with links that open", async ({ app: page }) => {
      const ai = await ready(page);
      await openTab(page, "coach");
      await page.locator("#cmsg").fill("What can I eat when I feel queasy?"); await page.locator("#csend").click();
      await UI.allowAi(page).click();
      await expect.poll(() => ai.calls(), { timeout: 15_000 }).toBe(1);
      await expect(page.locator(".bubble.ai").last()).toContainText(/small, bland bites/i);
      await checkSources(page, page.locator("#screen .sources").last(), ["nausea"]);
      expect(await layoutIssues(page)).toEqual([]);
      expect(await a11yIssues(page)).toEqual([]);
      await shot(page, `${size}-5-health-answer`);
      // Still there after the app is closed and opened again.
      await page.reload(); await openTab(page, "coach");
      await checkSources(page, page.locator("#screen .sources").last(), ["nausea"]);
    });

    test("a safety message gets help at once, without the AI", async ({ app: page }) => {
      const ai = await ready(page);
      await start(page, WAYS[7]);
      await UI.allowAi(page).click();
      await expect.poll(() => ai.calls(), { timeout: 15_000 }).toBe(1);
      await expect(page.getByRole("status", { name: /coach is responding/i })).toHaveCount(0);
      await page.locator("#cmsg").fill("I can't keep water down"); await page.locator("#csend").click();
      await expect(page.locator(".bubble.ai").last()).toContainText(/call your doctor now, or 911/i);
      expect(await ai.calls(), "the safety answer is fixed, not written by the AI").toBe(1);
      await inView(page);
      await shot(page, `${size}-6-safety-answer`);
      await checkSources(page, page.locator("#screen .sources").last(), ["emergency", "semaglutide", "tirzepatide"]);
      expect(await layoutIssues(page)).toEqual([]);
    });
  });
}

// GitHub's wider font pushed the first line of the safety answer under the clock on a small screen; large text on a real
// phone does the same. The answer must open at its first line, clear of the clock, and its end must still be reachable.
test("a long safety answer opens at its first line, also with large text and a clock at the top", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const ai = await ready(page);
  await start(page, WAYS[7]);
  await UI.allowAi(page).click();
  await expect.poll(() => ai.calls(), { timeout: 15_000 }).toBe(1);
  await expect(page.getByRole("status", { name: /coach is responding/i })).toHaveCount(0);
  await page.addStyleTag({ content: ":root{--safe-top:59px!important}.bubble{font-size:23px!important;line-height:1.4!important}" });
  await page.locator("#cmsg").fill("I can't keep water down"); await page.locator("#csend").click();
  const answer = page.locator(".bubble.ai").last();
  await expect(answer).toContainText(/call your doctor now, or 911/i);
  await page.waitForTimeout(600);
  const [top, height] = await answer.evaluate((b) => [b.getBoundingClientRect().top, b.getBoundingClientRect().height]);
  expect(height, "the answer is taller than the room, or this test proves nothing").toBeGreaterThan(450);
  expect(top, "below the clock and its strip").toBeGreaterThanOrEqual(59 + 16);
  expect(top, "at the top of the room, not lower").toBeLessThanOrEqual(59 + 60);
});

// A yes on a slow connection: the AI request must wait until the server has the yes, or the first answer is refused.
test("Allow AI on a slow connection: the yes is saved before the first AI request", async ({ app: page }) => {
  const ai = await ready(page);
  const order: string[] = [];
  await page.route("**/api/consent", async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); const a = await r.fetch(); order.push("yes saved"); await r.fulfill({ response: a }); });
  page.on("request", (r) => { if (/\/api\/coach$/.test(r.url())) order.push("AI request"); });
  await start(page, WAYS[7]);
  await UI.allowAi(page).click();
  await expect.poll(() => ai.calls(), { timeout: 15_000 }).toBe(1);
  expect(order).toEqual(["yes saved", "AI request"]);
});

// 1.0 listed "only" the photo or words, goals, meals, side effects and food preferences, while Coach also got the first
// name, the medicine, 7 days of protein and the recent chat. So the list is now checked against what really goes out.
test("the list in the question covers everything Coach really sends, and the never-sent list is true", async ({ app: page }) => {
  await signUpAndSetup(page, { name: "Quillon", medication: "Zepbound", weight: "213", goal: "171" }); await dismissPaywall(page); await makePro(page);
  const address = (await me(page)).email as string;
  await start(page, WAYS[7]);
  const said = await UI.sheet(page).innerText();
  await UI.allowAi(page).click();
  const mine = async () => (await aiRequests()).map((r: any) => JSON.stringify(r.body)).filter((b: string) => b.includes("Quillon"));
  await expect.poll(async () => (await mine()).length, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(page.getByRole("status", { name: /coach is responding/i })).toHaveCount(0);
  await page.locator("#cmsg").fill("And for lunch?"); await page.locator("#csend").click();
  await expect.poll(async () => (await mine()).length, { timeout: 15_000 }).toBeGreaterThan(1);
  const out = (await mine()).at(-1)!;
  for (const [what, inRequest, inList] of [
    ["the words", /And for lunch/, /words you choose/i], ["the first name", /Quillon/, /first name/i], ["the medicine", /Zepbound/, /medicine/i],
    ["goals", /Daily goals/, /goals/i], ["today's meals", /Meals today/, /today's meals/i], ["recent chat", /What should I have for dinner/, /recent Coach messages/i],
  ] as const) {
    expect(out, `${what} is really sent (else the list says too much)`).toMatch(inRequest);
    expect(said, `${what} is sent but not listed`).toMatch(inList);
  }
  expect(out, "the email never goes to the AI").not.toContain(address);
  expect(out, "weight is not in a Coach message").not.toMatch(/\b21[23]\b/);
});

test("a link or a source the AI makes up never reaches the screen", async ({ app: page }) => {
  await ready(page); await openTab(page, "coach");
  await page.locator("#cmsg").fill("qa-bad-source water?"); await page.locator("#csend").click();
  await UI.allowAi(page).click();
  await expect(page.locator(".bubble.ai").last()).toContainText(/sip water/i, { timeout: 15_000 });
  await expect(page.locator("#screen")).not.toContainText(/made-up|fakehealth|https?:/i);
  await checkSources(page, page.locator("#screen .sources").last(), ["water"]);
});

test("meal ideas and a meal result show sources for their advice", async ({ app: page }) => {
  await ready(page);
  await UI.whatToEat(page).click(); await UI.allowAi(page).click();
  await expect(UI.sheet(page).locator(".idea b").first()).toBeVisible({ timeout: 15_000 });
  await checkSources(page, UI.sheet(page).locator(".sources"), ["glp1-nutrition"]);
  await shot(page, "iphone-7-meal-ideas");
  await UI.closeSheet(page).click(); await closed(page);
  await camera(page, /take a photo/i);
  await expect(UI.sheet(page).locator("#done")).toBeVisible({ timeout: 15_000 });
  await checkSources(page, UI.sheet(page).locator(".sources"), ["glp1-nutrition"]);
  await shot(page, "iphone-8-meal-result");
  // The same tip on Today keeps a link to where it comes from.
  await UI.sheet(page).locator("#done").click(); await closed(page);
  const tip = page.locator("#screen .meal .tip").first();
  await expect(tip.getByRole("link", { name: /^source/i })).toHaveAttribute("href", /^https:/);
  expect(SOURCES.map((x) => x.url), "on the checked list").toContain(await tip.getByRole("link", { name: /^source/i }).getAttribute("href"));
  await tip.evaluate((el) => el.scrollIntoView({ block: "center" }));
  expect((await layoutIssues(page)).filter((i) => i.rule === "tap-target" || i.rule === "overlap"), "the source link is easy to tap").toEqual([]);
  await tip.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await shot(page, "iphone-9-today-tip");
});

// Coding, Dec 23: the wording changed, so a yes to the old wording (no version) is not a yes to the new one.
test("a phone that agreed to the old wording is asked again", async ({ app: page }) => {
  const ai = await ready(page);
  await fetch(`${SERVER}/api/consent`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await token(page)}` }, body: JSON.stringify({ ai: true }) });
  await page.evaluate(() => { // what the old app kept on the phone
    for (const k of Object.keys(localStorage)) if (/prefs/i.test(k)) { try { const v = JSON.parse(localStorage[k]); localStorage[k] = JSON.stringify({ ...v, aiOk: true }); } catch {} }
  });
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await start(page, WAYS[7]);
  await expect(UI.allowAi(page)).toBeVisible();
  await ai.nothing("old yes only");
});

test("if the yes can't be saved, the question stays with an error and nothing is sent", async ({ app: page }) => {
  const ai = await ready(page);
  await page.route("**/api/consent", (r) => r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "Try again in a moment." }) }));
  await start(page, WAYS[7]);
  await UI.allowAi(page).click();
  await expect(page.locator("#sheet #aierr")).not.toBeEmpty();
  await expect(UI.allowAi(page)).toBeVisible();
  await ai.nothing("the yes was not saved");
});

test("advice the AI can't back with a source is replaced by the doctor line", async ({ app: page }) => {
  const ai = await ready(page); await openTab(page, "coach");
  await page.locator("#cmsg").fill("qa-no-source"); await page.locator("#csend").click();
  await UI.allowAi(page).click();
  await expect(page.locator(".bubble.ai").last()).toHaveText(/^\s*That's one for your doctor or a dietitian\./, { timeout: 15_000 });
  expect(await ai.calls(), "it was asked once more, no further").toBe(2);
});

test("advice that gets its source on the second try shows it", async ({ app: page }) => {
  await ready(page); await openTab(page, "coach");
  await page.locator("#cmsg").fill("qa-late-source"); await page.locator("#csend").click();
  await UI.allowAi(page).click();
  await expect(page.locator(".bubble.ai").last()).toBeVisible({ timeout: 15_000 });
  await checkSources(page, page.locator("#screen .sources").last(), []);
});

test("a logged meal keeps its answer but loses a health claim nobody backs", async ({ app: page }) => {
  await ready(page); await openTab(page, "coach");
  await page.locator("#cmsg").fill("qa-log-claim"); await page.locator("#csend").click();
  await UI.allowAi(page).click();
  const last = page.locator(".bubble.ai").last();
  await expect(last).toContainText(/logged/i, { timeout: 15_000 });
  await expect(last).not.toContainText(/hair/i);
});
