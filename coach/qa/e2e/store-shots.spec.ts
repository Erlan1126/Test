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

  // Checking a meal: the AI result sheet.
  await UI.typeMeal(page).click();
  await UI.allowAi(page).click();
  await UI.mealText(page).fill("grilled salmon, quinoa and roasted broccoli");
  await UI.checkIt(page).click();
  await expect(UI.sheet(page)).toContainText(/protein/i);
  await shot(3);
  await UI.closeSheet(page).click();
  await expect(UI.sheet(page)).toBeHidden();

  // Shot day: the site picker remembers where the last one went.
  await UI.logShot(page).click();
  await expect(UI.sheet(page)).toBeVisible();
  await shot(4);
  await UI.closeSheet(page).click();
  await expect(UI.sheet(page)).toBeHidden();

  // A rough day: the plan gets gentler.
  await UI.feeling(page, /rough/i).click();
  await expect(page.locator("#screen")).toContainText(/gentle day/i);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(2800);
  await shot(5);

  // Progress over six weeks.
  await UI.tabProgress(page).click();
  await page.waitForLoadState("networkidle");
  await shot(6);
});
