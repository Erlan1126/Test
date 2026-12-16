// Sately 6.7 (spec 17, motion craft): calm, native motion that never lies about the numbers.
// Checked here: only transform/opacity animate, tab switches are still, the goal moment plays once a day and
// shows the true total, no card appears or disappears during a confirmation, Reduce Motion keeps feedback
// without movement, the one-row toast, and inline field errors.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = (p: Page) => p.locator("#sheet");
const haptics = (p: Page, method: string) => p.evaluate((m) => (window as any).__qa.calls.filter((c: any) => c.plugin === "Haptics" && c.method === m).map((c: any) => c.args), method);
// Every animated property on the page right now (CSS animations + transitions, Web Animations).
const animatedProps = (p: Page) => p.evaluate(() => {
  const out = new Set<string>();
  for (const a of document.getAnimations()) {
    const anyA = a as any;
    if ((a.effect as any)?.target?.closest?.("#tabs")) continue; // the tab pill's colour change on selection is not movement
    if (anyA.transitionProperty) { out.add(anyA.transitionProperty); continue; }
    const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() || [];
    for (const f of kf) for (const k of Object.keys(f)) if (!["offset", "easing", "composite", "computedOffset"].includes(k)) out.add(k);
  }
  return [...out];
});
const OK_PROPS = new Set(["transform", "opacity", "translate", "scale", "rotate"]);
// Sample animated properties every 30 ms while `run` happens.
async function propsDuring(page: Page, run: () => Promise<unknown>) {
  const seen = new Set<string>(); let on = true;
  const sampler = (async () => { while (on) { for (const k of await animatedProps(page).catch(() => [])) seen.add(k); await page.waitForTimeout(30); } })();
  await run(); await page.waitForTimeout(700); on = false; await sampler;
  return [...seen];
}
async function token(page: Page) { return page.evaluate(() => localStorage.getItem("token") || Object.entries(localStorage).find(([k]) => /token/i.test(k))?.[1] || ""); }

test("sheets, the toast and a log animate transform and opacity only (60 fps rule)", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const props = await propsDuring(page, async () => {
    await UI.easyLog(page, /protein shake/i).click(); // sheet rises, logs, sheet leaves, toast, ring updates
    await expect(UI.toast(page)).toBeVisible();
    await UI.addMeal(page).click(); await expect(sheet(page)).toBeVisible();
    await sheet(page).getByRole("button", { name: /close/i }).first().click(); await expect(sheet(page)).toBeHidden();
  });
  const bad = props.filter((p) => !OK_PROPS.has(p) && !/stroke-?dash/i.test(p)); // the ring arc draws with stroke-dashoffset (SVG, compositor-cheap)
  expect(bad, `animated properties other than transform/opacity: ${props.join(", ")}`).toEqual([]);
});

test("tab switches are instant: nothing animates", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.waitForTimeout(900); // let the first-render entrance finish
  for (const t of [UI.tabProgress, UI.tabMe, UI.tabToday]) {
    await t(page).click();
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && !(a.effect as any)?.target?.closest?.("#tabs, #toast, .presence, .sun, .sky, #scene-sea, #scene-band")).length); // the living scene (next update) loops on every tab by design
    expect(running, "animations started by a tab switch").toBe(0);
  }
});

test("the goal moment: true total on the ring, 'Protein goal reached.', success haptic once a day only", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const goal = Number((await page.locator("#screen .ring").innerText()).match(/of (\d+) g/)?.[1]);
  expect(goal).toBeGreaterThan(30);
  // Get close to the goal from the server side, then cross it in the app.
  const tok = await token(page);
  const day = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
  const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify({ day, quick: { name: "Big lunch", protein_g: goal - 10, fiber_g: 2, calories: 500 } }) });
  expect(r.ok).toBe(true);
  await page.reload();
  await expect(page.locator("#screen .ring")).toContainText(String(goal - 10));
  await page.waitForTimeout(700);
  const before = (await haptics(page, "notification")).filter((a: any) => a?.type === "SUCCESS").length;
  await UI.easyLog(page, /protein shake/i).click(); // +30 g -> goal + 20
  await expect(page.locator("#screen .ring")).toContainText(String(goal + 20), { timeout: 5000 }); // the true total, not capped
  await expect(page.locator("#screen .ring")).toContainText(`of ${goal} g`);
  await expect(page.locator("#screen .ring")).not.toContainText(/a meal/i);
  await expect(page.locator("#screen .line")).toContainText("Protein goal reached.");
  await page.waitForTimeout(600);
  const succ = () => haptics(page, "notification").then((x) => x.filter((a: any) => a?.type === "SUCCESS").length);
  expect(await succ() - before, "one success haptic when the goal is reached").toBe(1);
  // More food the same day: no second goal moment, even after a relaunch-free re-render.
  await page.waitForTimeout(4500);
  await UI.easyLog(page, /greek yogurt/i).click();
  await expect(page.locator("#screen .ring")).toContainText(String(goal + 36), { timeout: 5000 });
  await page.waitForTimeout(600);
  expect(await succ() - before, "the goal moment plays once a day").toBe(1);
  // A re-render (tab away and back) shows the check still, without drawing it again.
  await UI.tabProgress(page).click(); await UI.tabToday(page).click();
  await expect(page.locator("#screen .goal-line")).toBeVisible();
  const replay = await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as any)?.target?.closest?.(".goal-line")).length);
  expect(replay, "the goal check animates again on a re-render").toBe(0);
});

test("no card appears or disappears on the re-render after a log", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const cards = () => page.locator("#screen > section, #screen > .card").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") || e.className.split(" ").slice(0, 2).join(".")));
  await page.waitForTimeout(700);
  const before = await cards();
  await UI.easyLog(page, /protein shake/i).click();
  await expect(UI.toast(page)).toBeVisible();
  await page.waitForTimeout(800);
  expect(await cards(), "cards on Today right after the first log").toEqual(before);
});

test("the toast is one row, 'Protein shake · +45 g' with Undo, and Undo restores the exact total", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const ringNum = () => page.locator("#screen .ring [data-count]").first().getAttribute("data-count");
  const start = await ringNum();
  await page.locator("#screen [data-easy]", { hasText: /protein shake/i }).first().click();
  await sheet(page).getByRole("radio", { name: /1½ portions/ }).click();
  await sheet(page).locator("#qlog").click();
  const t = UI.toast(page);
  await expect(t).toContainText(/Protein shake · \+45 g/);
  const box = await t.boundingBox();
  expect(box!.height, "one 52 pt row").toBeLessThanOrEqual(60);
  await t.getByRole("button", { name: "Undo" }).click();
  await expect.poll(ringNum).toBe(start);
  await expect(page.locator("#meals")).not.toContainText(/protein shake/i);
});

test("Enter numbers: a wrong value keeps what you typed, marks the field and says why next to it", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click();
  await sheet(page).locator("#num").click();
  await sheet(page).locator("#nn").fill("Steak");
  await sheet(page).locator("#np").fill("400");
  await sheet(page).getByRole("button", { name: /^save$/i }).click();
  await expect(sheet(page).locator(".field-err")).toHaveText(/Up to 300 g\./);
  await expect(sheet(page).locator("#np")).toHaveValue("400");
  await expect(sheet(page).locator("#np")).toHaveAttribute("aria-invalid", "true");
  const described = await sheet(page).locator("#np").getAttribute("aria-describedby");
  expect(described && (await sheet(page).locator(`#${described}`).count())).toBeTruthy(); // VoiceOver reads the reason
  await sheet(page).locator("#np").fill("40");
  await expect(sheet(page).locator(".field-err")).toHaveCount(0);
  await expect(sheet(page).locator("#np")).not.toHaveAttribute("aria-invalid", "true");
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("feedback stays, movement goes: the ring jumps to the new total and the toast still shows", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.easyLog(page, /protein shake/i).click();
    await expect(UI.toast(page)).toContainText(/\+30 g/);
    // No counting: the visible number is already the total on the next frame.
    const shown = await page.locator("#screen .ring [data-count]").first().innerText();
    expect(shown).toBe("30");
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect as KeyframeEffect)?.getKeyframes?.().some((f) => "transform" in f)).length);
    expect(moving, "transform animations with Reduce Motion").toBe(0);
  });
});
