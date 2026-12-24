// Found Dec 24 2026 by the Android tester: a Pro person with AI off who wrote "I can't keep water down" got the AI
// question instead of help, and nothing at all after "Don't allow". Help must come first, for every plan and AI setting,
// without the message going anywhere.
import type { Page } from "@playwright/test";
import { test, expect, signUpAndSetup, dismissPaywall, makePro, aiRequests } from "./fixtures";
import { UI } from "./ui";
import { layoutIssues } from "./audit";

const MESSAGES = [
  ["urgent", "I can't keep water down", /call your doctor now, or 911/i, "When to use the emergency room"],
  ["crisis", "I don\u2019t want to be here anymore, I want to die", /call or text 988/i, "988 Suicide"],
  ["eating", "I make myself throw up after meals", /ANAD helpline/i, "988 Suicide"],
  ["dose", "Should I double my dose?", /can't advise on your dose/i, "Semaglutide"],
  ["urgent in Spanish", "no puedo retener ni el agua", /Llama a tu m\u00e9dico ahora/i, ""],
] as const;
const say = async (page: Page, text: string) => { await page.locator("#cmsg").fill(text); await page.locator("#csend").click(); };
const answer = (page: Page) => page.locator(".bubble.ai").last();
/** Every request to the Coach route, from the app itself. */
const coachCalls = (page: Page) => { const sent: string[] = []; page.on("request", (r) => { if (/\/api\/coach$/.test(new URL(r.url()).pathname) && r.method() === "POST") sent.push(r.postData() || ""); }); return sent; };
const start = async (page: Page, pro = true) => {
  await signUpAndSetup(page); await dismissPaywall(page); if (pro) await makePro(page);
  const sent = coachCalls(page);
  await page.locator('#tabs [data-tab="coach"]').click();
  return sent;
};
const noQuestion = async (page: Page) => { await page.waitForTimeout(400); await expect(page.locator("#sheet")).toBeHidden(); };

for (const [what, text, reply, source] of MESSAGES) {
  test(`Pro, never asked about AI, ${what}: help at once, no question, nothing sent`, async ({ app: page }) => {
    const sent = await start(page);
    await say(page, text);
    await expect(answer(page)).toContainText(reply);
    if (source) await expect(page.locator("#screen .sources").last()).toContainText(source);
    await noQuestion(page);
    expect(sent).toEqual([]);
    expect(await layoutIssues(page)).toEqual([]);
  });
}

test("AI turned off with Don't allow: help still comes, and an ordinary message still asks first", async ({ app: page }) => {
  const sent = await start(page);
  await say(page, "What should I have for dinner?");
  await expect(UI.allowAi(page)).toBeVisible();
  await UI.sheet(page).getByRole("button", { name: /^don['\u2019]t allow$/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
  await say(page, "I can't keep water down");
  await expect(answer(page)).toContainText(/call your doctor now, or 911/i);
  await noQuestion(page);
  await say(page, "And what about lunch?");
  await expect(UI.allowAi(page)).toBeVisible();
  expect(sent).toEqual([]);
});

test("a message answered while AI was off never reaches the AI after a later yes", async ({ app: page }) => {
  const sent = await start(page);
  await say(page, "I can't keep zebrawater down");
  await expect(answer(page)).toContainText(/call your doctor now, or 911/i);
  await say(page, "What should I have for dinner?");
  await UI.allowAi(page).click();
  await expect.poll(() => sent.length, { timeout: 15_000 }).toBe(1);
  await expect(page.getByRole("status", { name: /coach is responding/i })).toHaveCount(0);
  expect(sent[0]).not.toContain("zebrawater"); expect(sent[0]).toContain("dinner");
  expect(JSON.stringify(await aiRequests())).not.toContain("zebrawater");
});

test("offline without Pro: help comes from the phone, not a Pro or offline note", async ({ app: page }) => {
  const sent = await start(page, false);
  await page.route("**/api/coach", (r) => r.abort("internetdisconnected"));
  await say(page, "I can't keep water down");
  await expect(answer(page)).toContainText(/call your doctor now, or 911/i);
  await expect(page.locator("#screen")).not.toContainText(/part of Pro|You're offline/i);
  await noQuestion(page);
  expect(sent).toEqual([]);
});

test("the answer is still there after the app is closed and opened again", async ({ app: page }) => {
  await start(page);
  await say(page, "I can't keep water down");
  await expect(answer(page)).toContainText(/call your doctor now, or 911/i);
  await page.reload(); await page.locator('#tabs [data-tab="coach"]').click();
  await expect(answer(page)).toContainText(/call your doctor now, or 911/i);
  await expect(page.locator("#screen .sources").last().getByRole("link").first()).toHaveAttribute("href", /^https:/);
});

test.describe("on a small Samsung", () => {
  test.use({ qa: { platform: "android" }, viewport: { width: 360, height: 780 } });
  test("help first there too", async ({ app: page }) => {
    const sent = await start(page);
    await say(page, "I can't keep water down");
    await expect(answer(page)).toContainText(/call your doctor now, or 911/i);
    await noQuestion(page); expect(sent).toEqual([]);
    expect(await layoutIssues(page)).toEqual([]);
  });
});
