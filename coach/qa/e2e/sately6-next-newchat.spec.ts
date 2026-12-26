// His ask (Dec 16): "reset the AI chat ... show the initial window, like the beginning again".
// A quiet New chat button in the Coach header clears the conversation on the phone and brings back the start
// screen. Undo on the toast brings the conversation back. Nothing is sent to the server for it.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";

test("Coach > New chat: back to the start screen, Undo brings the chat back, and it stays cleared after a reload", async ({ app: page }) => {
  await signUpAndSetup(page, { name: "Maria" }); await dismissPaywall(page); await makePro(page); // 1.1.0: chatting is Pro
  await page.locator('nav [data-tab="coach"]').first().click();
  await expect(page.getByRole("heading", { name: /hi maria/i })).toBeVisible();
  await expect(page.locator("#newchat"), "no button before there is a chat").toHaveCount(0);
  await page.locator("#cmsg").fill("What should I eat for dinner?"); await page.locator("#cmsg").press("Enter");
  const allow = page.locator("#sheet #aiyes"); await allow.waitFor({ timeout: 2500 }).then(() => allow.click()).catch(() => {});
  await expect(page.locator(".chat .bubble.ai:not(.typing)")).toHaveCount(1, { timeout: 15000 });
  const fresh = page.getByRole("button", { name: "New chat" });
  const box = await fresh.boundingBox();
  expect(Math.min(box!.width, box!.height), "tap target").toBeGreaterThanOrEqual(44);
  const calls: string[] = [];
  page.on("request", (r) => { if (/\/api\//.test(r.url()) && r.method() !== "GET") calls.push(r.url()); });
  await fresh.click();
  await expect(page.getByRole("heading", { name: /hi maria/i })).toBeVisible();
  await expect(page.locator(".chat .bubble")).toHaveCount(0);
  await expect(page.locator(".suggest button").first()).toBeVisible();
  await expect(page.locator("#toast")).toContainText("New chat started");
  await page.locator("#toast .undo").click();
  await expect(page.locator(".chat .bubble")).toHaveCount(2);
  await expect(page.locator(".chat")).toContainText("What should I eat for dinner?");
  await page.waitForTimeout(1800); // the "Chat back" toast leaves
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.locator(".chat .bubble")).toHaveCount(0);
  expect(calls.filter((u) => !/\/events/.test(u)), "New chat changes nothing on the server").toEqual([]);
  await page.reload();
  await page.locator('nav [data-tab="coach"]').first().click();
  await expect(page.getByRole("heading", { name: /hi maria/i })).toBeVisible();
  await expect(page.locator(".chat .bubble")).toHaveCount(0);
});
