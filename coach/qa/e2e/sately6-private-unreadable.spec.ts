import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
// The phone can't read its private files at the start (locked phone, busy disk). What was there must survive the next save.
test("a private file that can't be read at the start is not overwritten by the next save", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => { const k = "Private.chat:" + localStorage.getItem("CapacitorStorage.uid"); localStorage.setItem(k, JSON.stringify([{ role: "user", text: "How much protein is in lentils?", at: Date.now() - 6e4 }])); });
  await page.addInitScript(() => { const t = setInterval(() => { const p = (window as any).Capacitor?.Plugins?.SatelyPrivate ?? (window as any).__priv; if (!p || p.__x) return; p.__x = 1; const g = p.get.bind(p); const end = Date.now() + 6000; p.get = async (a: any) => { if (Date.now() < end) throw new Error("not permitted"); return g(a); }; }, 1); setTimeout(() => clearInterval(t), 3000); });
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await page.locator('#tabs [data-tab="coach"]').click();
  await page.locator("#cmsg").fill("I can't keep water down"); await page.locator("#cmsg").press("Enter");
  await expect(page.locator(".bubble.ai").last()).toBeVisible(); await page.waitForTimeout(800);
  const kept = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /chat:/.test(k)).map(([k, v]) => k.split(":")[0] + " " + v).join("\n"));
  expect(kept).toContain("lentils");
});

// Reading the private files fails for as long as sessionStorage says so, also after a restart.
const lockable = (page: Page) => page.addInitScript(() => { const t = setInterval(() => { const p = (window as any).Capacitor?.Plugins?.SatelyPrivate; if (!p || p.__l) return; p.__l = 1; const g = p.get.bind(p); p.get = async (a: any) => { if (sessionStorage.getItem("locked")) throw new Error("not permitted"); return g(a); }; }, 1); setTimeout(() => clearInterval(t), 3000); });
const lock = (page: Page, on: boolean) => page.evaluate((v) => (v ? sessionStorage.setItem("locked", "1") : sessionStorage.removeItem("locked")), on);
const file = (page: Page, name: string, value?: unknown) => page.evaluate(([n, v]) => { const k = `Private.${n}:${localStorage.getItem("CapacitorStorage.uid")}`; if (v) localStorage.setItem(k, v); return localStorage.getItem(k) || ""; }, [name, value ? JSON.stringify(value) : ""]);
const coachTab = (page: Page) => page.locator('#tabs [data-tab="coach"]').click();
const say = async (page: Page, text: string) => { await page.locator("#cmsg").fill(text); await page.locator("#cmsg").press("Enter"); await expect(page.locator(".bubble.ai").last()).toBeVisible(); await page.waitForTimeout(800); };
const LENTILS = [{ role: "user", text: "How much protein is in lentils?", at: 1 }];

test("a chat saved while the file could not be read is joined to the old one after a restart", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await file(page, "chat", LENTILS);
  await lockable(page); await lock(page, true); await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await coachTab(page); await say(page, "I can't keep water down");
  await lock(page, false); await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await coachTab(page);
  await expect(page.getByText("How much protein is in lentils?")).toBeVisible(); await expect(page.getByText("I can't keep water down")).toHaveCount(1);
  expect(await file(page, "chat")).toMatch(/lentils.*water down/s);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("late:")))).toEqual([]);
});

test("a meal waiting for internet is still sent when its file could not be read at the start", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/meals", (r) => (r.request().method() === "POST" ? r.abort("internetdisconnected") : r.fallback()));
  await UI.easyLog(page, /protein shake/i).click(); await expect.poll(() => file(page, "outbox")).toContain("client_id");
  await lockable(page); await lock(page, true); await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await page.waitForTimeout(1500);
  expect(await file(page, "outbox")).toContain("client_id");
  const sent: string[] = []; await page.unroute("**/api/meals");
  page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/meals")) sent.push(r.postData() || ""); });
  await lock(page, false); await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => sent.length).toBe(1); await expect.poll(() => file(page, "outbox")).toBe("[]");
});

test("New chat stays new, also when the old file could not be read", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await file(page, "chat", LENTILS);
  await lockable(page); await lock(page, true); await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await coachTab(page); await say(page, "I can't keep water down");
  await page.locator("#newchat").click(); await page.waitForTimeout(500);
  await lock(page, false); await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await coachTab(page); await page.waitForTimeout(500);
  await expect(page.getByText("lentils")).toHaveCount(0); await expect(page.getByText("I can't keep water down")).toHaveCount(0);
});
