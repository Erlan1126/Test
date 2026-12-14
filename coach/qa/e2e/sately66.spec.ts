// Sately 6.6 (spec 16): the Coach tab. Chat with the AI coach, log a meal by telling it, honest states when it
// can't answer (limit, offline, error, a server without /api/coach), and dictation that never sends on its own.
import { test, expect, signUpAndSetup, dismissPaywall, aiRequests } from "./fixtures";
import { makePro } from "./fixtures";
import type { Page } from "@playwright/test";

const chat = (p: Page) => p.locator("#screen .chat");
async function openCoachTab(page: Page) {
  await page.locator('nav [data-tab="coach"], [data-tab="coach"]').first().click();
  await expect(page.locator("#cmsg")).toBeVisible();
}
async function send(page: Page, text: string) {
  await page.locator("#cmsg").fill(text);
  await expect(page.locator("#csend")).toBeVisible();
  await page.locator("#csend").click();
  await allowIfAsked(page);
}
// 1.0 (launch audit): the first Coach message asks for AI consent; Allow sends the waiting message.
async function allowIfAsked(page: Page) {
  const allow = page.locator("#sheet #aiyes");
  if (await allow.waitFor({ state: "visible", timeout: 800 }).then(() => true, () => false)) await allow.click();
}

test("Coach tab: greets by first name, sends, shows typing, answers with the real protein left", async ({ app: page }) => {
  await signUpAndSetup(page, { name: "Maria Lopez" }); await dismissPaywall(page);
  await openCoachTab(page);
  await expect(page.locator("#screen h1")).toHaveText(/Hi Maria/);
  await expect(page.locator("#mic")).toBeVisible(); // mic until there are words, then Send
  let release!: () => void; const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/coach", async (r) => { await held; await r.continue(); });
  await send(page, "What should I have for dinner?");
  await expect(chat(page).locator(".bubble.me")).toHaveText("What should I have for dinner?");
  await expect(page.getByRole("status", { name: /coach is responding/i })).toBeVisible();
  await expect(page.locator("#cmsg")).toHaveValue("");
  release();
  await expect(chat(page).locator(".bubble.ai").last()).toContainText(/g protein to go/i, { timeout: 15_000 });
  await expect(page.getByRole("status", { name: /coach is responding/i })).toHaveCount(0);
  const reqs = (await aiRequests()).filter((q: any) => JSON.stringify(q).includes("What should I have for dinner?"));
  expect(reqs.length, "the coach call reached the AI").toBeGreaterThan(0);
  for (const q of reqs) expect(JSON.stringify(q)).not.toMatch(/@example\.com/); // no email to the AI
  // The conversation survives a relaunch.
  await page.reload();
  await openCoachTab(page);
  await expect(chat(page)).toContainText("What should I have for dinner?");
});

test("telling the coach a meal logs it: Logged line, Undo for 5 s then only Edit, and Today counts it", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openCoachTab(page);
  await send(page, "I had a turkey sandwich");
  const logged = chat(page).locator(".logged").last();
  await expect(logged).toContainText(/Logged: about 25 g/, { timeout: 15_000 });
  await expect(logged.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(logged.getByRole("button", { name: "Edit" })).toBeVisible();
  await expect(logged.getByRole("button", { name: "Undo" })).toHaveCount(0, { timeout: 7_000 });
  await expect(logged.getByRole("button", { name: "Edit" })).toBeVisible();
  await page.locator('[data-tab="today"]').click();
  await expect(page.locator("#screen")).toContainText(/turkey sandwich/i);
  // A second meal, undone in time, leaves Today alone.
  await openCoachTab(page);
  await send(page, "I just ate a protein bar");
  const second = chat(page).locator(".logged").last();
  await expect(second.getByRole("button", { name: "Undo" })).toBeVisible({ timeout: 15_000 });
  await second.getByRole("button", { name: "Undo" }).click();
  await expect(chat(page).locator(".logged").last()).toContainText(/Removed/);
  await page.locator('[data-tab="today"]').click();
  await expect(page.locator("#screen")).toContainText(/turkey sandwich/i);
  await expect(page.locator("#screen")).toContainText(/\b25\s*of \d+ g/); // only the turkey sandwich counts
});

test("an unclear meal gets a question and logs nothing", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openCoachTab(page);
  await send(page, "log my lunch");
  await expect(chat(page).locator(".bubble.ai").last()).toBeVisible({ timeout: 15_000 });
  await expect(chat(page).locator(".logged")).toHaveCount(0);
});

test("limit: a clear note, See Pro for free people, and logging still works", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/coach", (r) => r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "That's today's free coach chats." }) }));
  await openCoachTab(page);
  await send(page, "Ideas for dinner?");
  const note = chat(page).locator(".bubble.note").last();
  await expect(note).toContainText(/coach chats for today|today's (free )?coach chats/i);
  await expect(note).toContainText(/log meals any way you like/i);
  await expect(note.getByRole("button", { name: "See Pro" })).toBeVisible();
  await expect(note.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("offline: the message waits with a note and is answered by itself when the phone is back online", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openCoachTab(page);
  let off = true;
  await page.route("**/api/coach", (r) => (off ? r.abort("internetdisconnected") : r.continue()));
  await send(page, "Is yogurt a good snack?");
  await expect(chat(page).locator(".bubble.note").last()).toContainText(/You're offline/);
  off = false;
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(chat(page).locator(".bubble.note")).toHaveCount(0, { timeout: 15_000 });
  await expect(chat(page).locator(".bubble.ai").last()).toContainText(/protein/i);
  await expect(chat(page).locator(".bubble.me")).toHaveCount(1); // not sent twice
});

test("an AI outage says so (503 short break, not a 500 or 'check your connection') with Try again, which resends the same words once", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openCoachTab(page);
  await send(page, "qa-ai-error please");
  const note = chat(page).locator(".bubble.note").last();
  await expect(note).toBeVisible({ timeout: 20_000 });
  await expect(note).toContainText(/short break/i);
  await expect(note.getByRole("button", { name: "Try again" })).toBeVisible();
  let bodies: string[] = [];
  await page.route("**/api/coach", async (r) => {
    bodies.push(r.request().postData() || "");
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: "Here you go.", meal: null }) });
  });
  await note.getByRole("button", { name: "Try again" }).click();
  await expect(chat(page).locator(".bubble.ai").last()).toContainText("Here you go.");
  expect(bodies.length).toBe(1);
  expect(JSON.parse(bodies[0]).message).toBe("qa-ai-error please");
  await expect(chat(page).locator(".bubble.note")).toHaveCount(0);
  await expect(chat(page).locator(".bubble.me")).toHaveCount(1);
  // The one 503 is this test's point; anything else still fails it.
  expect(problems.serverErrors).toEqual(["503 POST http://localhost:3100/api/coach"]);
  problems.serverErrors.length = 0;
  problems.errors = problems.errors.filter((e) => !/status of 503/.test(e));
});

test("an older server without /api/coach (404) shows an error with Try again, not a crash", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/coach", (r) => r.fulfill({ status: 404, contentType: "text/html", body: "<!DOCTYPE html><h1>404</h1>" }));
  await openCoachTab(page);
  await send(page, "Hello coach");
  const note = chat(page).locator(".bubble.note").last();
  await expect(note).toContainText(/couldn't reach your AI coach/i);
  await expect(note).not.toContainText(/DOCTYPE|<h1>/);
  await expect(note.getByRole("button", { name: "Try again" })).toBeVisible();
});

test.describe("dictation", () => {
  test.use({ qa: { speech: "a bowl of lentil soup" } });
  test("puts the words in the box to check and never sends them", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await openCoachTab(page);
    let sent = 0; await page.route("**/api/coach", (r) => { sent++; return r.continue(); });
    await page.locator("#mic").click();
    await expect(page.locator("#cmsg")).toHaveValue(/a bowl of lentil soup/);
    await expect(page.locator("#csend")).toBeVisible();
    await page.waitForTimeout(500);
    expect(sent).toBe(0);
    const calls = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "SpeechRecognition").map((c: any) => c.method));
    expect(calls).toEqual(expect.arrayContaining(["requestPermissions", "start"]));
  });
});

test.describe("dictation denied", () => {
  test.use({ qa: { speech: "denied" } });
  test("tells you where to turn it on and doesn't start", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await openCoachTab(page);
    await page.locator("#mic").click();
    await expect(page.locator("#toast, .toast").first()).toContainText(/Settings/);
    const started = await page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.plugin === "SpeechRecognition" && c.method === "start"));
    expect(started).toBe(false);
    await expect(page.locator("#cmsg")).toHaveValue("");
  });
});

// ---------- Logging honesty and sheets (spec 16 §3-§6) ----------
const sheet = (p: Page) => p.locator("#sheet");

test("Log a meal: every AI way carries the AI tag; barcode and Enter numbers don't", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator("#fab-log").click();
  await expect(sheet(page).locator("#num")).toBeVisible();
  for (const id of ["#cam", "#lib", "#desc"]) await expect(sheet(page).locator(`${id} .ai-tag`), `${id} shows AI`).toHaveCount(1);
  for (const id of ["#bar", "#num"]) await expect(sheet(page).locator(`${id} .ai-tag`), `${id} shows no AI`).toHaveCount(0);
  await expect(sheet(page)).toContainText(/AI gives an estimate/i);
});

test("easy protein opens a portion step: 1½ logs 45 g, and Today shows it", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator("[data-easy]", { hasText: /protein shake/i }).first().click();
  await expect(sheet(page).getByRole("radiogroup", { name: "Portions" })).toBeVisible();
  await expect(sheet(page).locator("#qlog")).toHaveText("Log 30 g protein");
  await sheet(page).getByRole("radio", { name: /1½ portions/ }).click();
  await expect(sheet(page).getByRole("radio", { name: /1½ portions/ })).toHaveAttribute("aria-checked", "true");
  await expect(sheet(page).locator("#qlog")).toHaveText("Log 45 g protein");
  await sheet(page).locator("#qlog").click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#meals")).toContainText(/protein shake/i);
  await expect(page.locator("#meals")).toContainText(/45 g protein/i);
});

test("Enter numbers above 80 g asks once (Log 95 g), Change goes back to protein, and a normal number doesn't ask", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator("#fab-log").click();
  await sheet(page).locator("#num").click();
  await sheet(page).locator("#nn").fill("Steak dinner");
  await sheet(page).locator("#np").fill("95");
  await sheet(page).getByRole("button", { name: /^save$/i }).click();
  await expect(sheet(page).locator("#err")).toContainText(/That's a lot for one meal\. Log 95 g\?/);
  await sheet(page).getByRole("button", { name: "Change" }).click();
  await expect(sheet(page).locator("#np")).toBeFocused();
  await sheet(page).locator("#np").fill("42");
  await expect(sheet(page).locator("#err")).toHaveText("");
  await sheet(page).getByRole("button", { name: /^save$/i }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#meals")).toContainText(/42 g protein/i);
  // Second time with a big number: confirm logs it.
  await page.locator("#fab-log").click();
  await sheet(page).locator("#num").click();
  await sheet(page).locator("#nn").fill("Big brunch");
  await sheet(page).locator("#np").fill("95");
  await sheet(page).getByRole("button", { name: /^save$/i }).click();
  await sheet(page).getByRole("button", { name: "Log 95 g" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#meals")).toContainText(/95 g protein/i);
});

test("unsaved edits ask before closing: Keep editing keeps them, Discard drops them, Save never asks", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('[data-tab="settings"]').click();
  await page.locator("#plan").click();
  const goal = sheet(page).locator("#proteinGoal");
  const before = await goal.inputValue();
  await goal.fill("140");
  await sheet(page).getByRole("button", { name: "Close" }).first().click();
  const ask = sheet(page).getByRole("alertdialog", { name: "Unsaved changes" });
  await expect(ask).toContainText("Discard your changes?");
  await ask.getByRole("button", { name: "Keep editing" }).click();
  await expect(ask).toHaveCount(0);
  await expect(goal).toHaveValue("140");
  await sheet(page).getByRole("button", { name: "Close" }).first().click();
  await sheet(page).getByRole("button", { name: "Discard changes" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#screen")).toContainText(`${before} g`);
  // Save (the checkmark) closes without asking and keeps the change.
  await page.locator("#plan").click();
  await sheet(page).locator("#proteinGoal").fill("140");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#screen")).toContainText("140 g");
  // A sheet with no edits closes straight away.
  await page.locator("#plan").click();
  await sheet(page).getByRole("button", { name: "Close" }).first().click();
  await expect(sheet(page)).toBeHidden();
});

test("Food preferences: add likes and skips, no duplicates, saved to the server and shown on You", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); // 6.9: adding preferences is Pro
  await page.locator('[data-tab="settings"]').click();
  await page.getByRole("button", { name: "Edit food preferences" }).click();
  await expect(sheet(page).locator("h1")).toHaveText("Food preferences");
  await sheet(page).locator("#ci-likes").fill("Salmon"); await sheet(page).locator("#ci-likes").press("Enter");
  await sheet(page).locator("#ci-likes").fill("salmon"); await sheet(page).locator("#ci-likes").press("Enter"); // duplicate
  await sheet(page).locator("#ci-avoid").fill("Pork"); await sheet(page).locator("#ci-avoid").press("Enter");
  await sheet(page).locator("#cm-note").fill("I work nights");
  await expect(sheet(page).locator("#cg-likes .chip")).toHaveCount(1);
  await sheet(page).getByRole("button", { name: "Remove Pork" }).click();
  await sheet(page).locator("#ci-avoid").fill("Spicy food"); await sheet(page).locator("#ci-avoid").press("Enter");
  await sheet(page).locator("#cm-save").click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#toast")).toContainText("Food preferences saved.");
  await expect(page.locator("#ytags")).toContainText(/salmon/i);
  // From the server, after a relaunch.
  await page.reload();
  await page.locator('[data-tab="settings"]').click();
  await page.getByRole("button", { name: "Edit food preferences" }).click();
  await expect(sheet(page).locator("#cg-likes")).toContainText("Salmon");
  await expect(sheet(page).locator("#cg-avoid")).toContainText("Spicy food");
  await expect(sheet(page).locator("#cg-avoid")).not.toContainText("Pork");
  await expect(sheet(page).locator("#cm-note")).toHaveValue("I work nights");
});

test("a slow Today answer never paints over Coach (tab switch while /day is loading)", async ({ app: page }) => {
  // Found as a flake on CI (Dec 14): Today's late /day answer replaced the Coach screen, so #cmsg vanished.
  await signUpAndSetup(page); await dismissPaywall(page);
  await openCoachTab(page);
  let release!: () => void; const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/day?*", async (r) => { await held; await r.continue(); });
  await page.locator('[data-tab="today"]').click();
  await page.waitForTimeout(300); // Today's /day request is now in flight
  await openCoachTab(page);
  release();
  await page.waitForTimeout(1500);
  await expect(page.locator("#cmsg"), "Coach is still on screen after Today's answer lands").toBeVisible();
  await expect(page.locator('#tabs [data-tab="coach"]')).toHaveClass(/\bon\b/);
});
