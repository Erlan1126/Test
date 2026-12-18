// App Store screenshots (iPhone 6.9", 1320 x 2868), made from the real app screens with a realistic
// six-week history. Runs on demand only: QA_STORE_SHOTS=1 npx playwright test --project=store-shots
// Writes straight to coach/store/screenshots (sately-1.png ...), which push-listing.py uploads.
// Same rules as the gate: local server, stand-in AI, no real data.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import { fileURLToPath } from "node:url";
import path from "node:path";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../store/screenshots");
const TODAY = "2026-12-14";
const dayOffset = (n: number) => { const d = new Date(`${TODAY}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

test.use({ reducedMotion: "reduce" });

test("store screenshots", async ({ app: page }) => {
  test.setTimeout(180_000);
  await page.clock.setFixedTime(new Date(`${TODAY}T13:10:00-05:00`));
  const shot = async (n: number) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `sately-${n}.png`), animations: "disabled", caret: "hide" });
  };

  // Welcome first: it is what people see in the listing before anything else.
  await page.goto("/");
  await expect(UI.getStarted(page)).toBeVisible();
  await shot(1);

  const tokenP = page.waitForResponse((r) => r.url().includes("/api/auth/signup")).then((r) => r.json()).then((j) => j.token as string);
  await signUpAndSetup(page, { name: "Maria", weight: "212", goal: "170" });
  const token = await tokenP;
  await dismissPaywall(page);

  // Six weeks on Zepbound: weekly shots rotating sites, weight drifting down, most days near protein.
  const api = (p: string, b: unknown) => fetch(`${SERVER}${p}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(b) })
    .then((r) => { if (!r.ok) throw new Error(`${p} ${r.status}`); });
  const SITES = ["Left belly", "Right belly", "Left thigh", "Right thigh", "Left arm", "Right arm"];
  for (let w = 6; w >= 1; w--) await api("/api/logs", { kind: "shot", day: dayOffset(w * 7), label: SITES[(6 - w) % 6] });
  const weights = [212, 210.6, 209.8, 208.2, 207.4, 206.0, 205.2, 204.6, 203.4, 202.8, 201.6, 200.8, 199.6];
  for (let i = 0; i < weights.length; i++) await api("/api/logs", { kind: "weight", day: dayOffset(42 - i * 3.5 | 0), amount: weights[i] });
  for (let d = 1; d <= 13; d++) {
    await api("/api/meals", { day: dayOffset(d), quick: { name: "Greek yogurt with berries", protein_g: 24, fiber_g: 4, calories: 230 } });
    await api("/api/meals", { day: dayOffset(d), quick: { name: "Chicken and rice bowl", protein_g: 58, fiber_g: 6, calories: 610 } });
    if (d % 3) await api("/api/meals", { day: dayOffset(d), quick: { name: "Protein shake", protein_g: 30, fiber_g: 1, calories: 160 } });
    await api("/api/logs", { kind: "water", day: dayOffset(d), amount: 48 + (d % 3) * 8 });
  }
  // Today so far: breakfast and lunch, some water.
  await api("/api/meals", { day: TODAY, quick: { name: "Two eggs and toast", protein_g: 18, fiber_g: 3, calories: 320 } });
  await api("/api/meals", { day: TODAY, quick: { name: "Turkey and avocado wrap", protein_g: 31, fiber_g: 7, calories: 480 } });
  await api("/api/logs", { kind: "water", day: TODAY, amount: 40 });
  await api("/api/logs", { kind: "weight", day: TODAY, amount: 199.2 });
  await page.reload();
  await expect(UI.mealsList(page)).toContainText(/wrap/i);
  await page.waitForTimeout(2800); // let any toast go
  await shot(2);

  // 6.6: the Coach. Ask what to eat (real numbers from today), then log dinner by telling it.
  await page.locator("#tabs").getByRole("button", { name: /^(ai )?coach$/i }).click();
  await expect(page.locator("#cmsg")).toBeVisible();
  const say = async (t: string) => { await page.locator("#cmsg").fill(t); await page.locator("#csend").click(); if (await page.locator("#sheet #aiyes").waitFor({ state: "visible", timeout: 800 }).then(() => true, () => false)) await page.locator("#sheet #aiyes").click(); await expect(page.getByRole("status", { name: /coach is responding/i })).toHaveCount(0, { timeout: 15_000 }); };
  // Realistic answers for the listing (the stand-in AI is generic); same shape as /api/coach, numbers add up
  // with Today (49 of 110 g).
  const answers = [
    { reply: "You have about 61 g protein to go. A salmon fillet with quinoa and greens covers about 38 g of it, and it's gentle on the stomach.", meal: null },
    { reply: "Nice choice. I logged salmon, quinoa and broccoli, about 38 g protein. That leaves about 23 g for today.",
      meal: { id: "00000000-0000-4000-8000-000000000038", name: "Salmon, quinoa and broccoli", protein_g: 38, fiber_g: 7, calories: 560, source: "coach" } },
  ];
  await page.route("**/api/coach", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answers.shift()) }));
  await say("What should I have for dinner?");
  await say("I had grilled salmon with quinoa and roasted broccoli");
  await expect(page.locator("#screen .logged").last()).toContainText(/38 g/);
  await page.locator("#cmsg").blur();
  await page.waitForTimeout(5300); // Undo goes after 5 s; the receipt keeps Edit
  await shot(3);
  await page.unroute("**/api/coach");
  await UI.tabToday(page).click();

  // Shot day: the site picker remembers where the last one went.
  await UI.logShot(page).click();
  await expect(UI.sheet(page)).toBeVisible();
  await shot(4);
  await UI.closeSheet(page).click();
  await expect(UI.sheet(page)).toBeHidden();

  // A rough day: the plan gets gentler.
  await UI.feeling(page, /rough/i).click();
  await expect(page.locator("#screen")).toContainText(/gentle day/i);
  await page.locator("#meetx").click().catch(() => {}); // the coach was met in shot 3
  await page.evaluate(() => window.scrollTo(0, 0)); // Gentle day pill, Rough picked, "about 20 g a meal"
  await page.waitForTimeout(2800);
  await shot(5);

  // Progress over six weeks.
  await UI.tabProgress(page).click();
  await page.waitForLoadState("networkidle");
  await shot(6);

  // The paywall App Review sees next to the subscriptions (push-listing.py uploads it): the real 6.9+ sheet,
  // yearly selected, trial line only where Apple says the person is eligible. Apple takes it only at an iPhone
  // screenshot size, so it is rendered straight at 6.9" (440x956 at 3x = 1320x2868), not tall and fitted
  // (a 1320x3720 picture failed IMAGE_INCORRECT_DIMENSIONS, Dec 14). It shows the screen exactly as a person
  // sees it: plans, prices, the trial timeline and the sticky Subscribe footer with the renewal line.
  await UI.tabToday(page).click();
  await page.setViewportSize({ width: 440, height: 956 });
  await page.locator("#upgrade").click();
  await expect(page.locator("#pw-buy")).toBeInViewport();
  await expect(page.locator("#sheet").getByText(/\$49\.99/).first()).toBeInViewport();
  await expect(page.locator("#sheet").getByText(/renews automatically/i).first()).toBeInViewport();
  await page.waitForTimeout(600);
  const review = await page.screenshot({ path: path.join(OUT, "../paywall-review.png"), animations: "disabled", caret: "hide" });
  expect([review.readUInt32BE(16), review.readUInt32BE(20)], "App Review screenshot is exactly 1320x2868").toEqual([1320, 2868]);
  // Restore and Terms/Privacy are one scroll down in the same sheet (Apple 3.1.2 needs them in the app).
  for (const t of [/restore purchase/i, /terms of use/i, /privacy policy/i]) {
    const el = page.locator("#sheet").getByText(t).first(); await el.scrollIntoViewIfNeeded(); await expect(el).toBeInViewport();
  }
});
