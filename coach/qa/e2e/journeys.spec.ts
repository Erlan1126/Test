// Every user journey, end to end, through the real screens and the real server.
import { test, expect, signUpAndSetup, dismissPaywall, login, aiRequests, PASSWORD, email, SERVER } from "./fixtures";
import { UI } from "./ui";

const token = (page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const serverDay = async (page, day?: string) => {
  const t = await token(page);
  const d = day ?? (await page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; }));
  return (await fetch(`${SERVER}/api/day?day=${d}`, { headers: { authorization: `Bearer ${t}` } })).json();
};

test.describe("account", () => {
  test("sign up, set up, land on Today, and stay signed in after a relaunch", async ({ app: page }) => {
    await signUpAndSetup(page);
    await dismissPaywall(page);
    await expect(page.locator("#screen h1").first()).toHaveText(/today/i);
    await page.reload();
    await expect(UI.tabToday(page)).toBeVisible();
    await expect(UI.getStarted(page)).toHaveCount(0);
  });

  test("sign up rejects a bad email, a short password and a taken email with clear messages", async ({ app: page }) => {
    const taken = await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click(); await UI.logOut(page).click();
    await UI.getStarted(page).click();
    await UI.emailField(page).fill("not-an-email"); await UI.passwordField(page).fill(PASSWORD); await UI.createAccount(page).click();
    await expect(UI.formError(page)).toContainText(/valid email/i);
    await UI.emailField(page).fill(email()); await UI.passwordField(page).fill("short"); await UI.createAccount(page).click();
    await expect(UI.formError(page)).toContainText(/8 characters/i);
    await UI.emailField(page).fill(taken); await UI.passwordField(page).fill(PASSWORD); await UI.createAccount(page).click();
    await expect(UI.formError(page)).toContainText(/already has an account/i);
    await expect(UI.createAccount(page)).toBeEnabled(); // the button comes back so they can fix it
  });

  test("log in: wrong password is refused, right password lands on Today", async ({ app: page }) => {
    const address = await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click(); await UI.logOut(page).click();
    await login(page, address, "wrong password!!");
    await expect(UI.formError(page)).toContainText(/wrong/i);
    await UI.passwordField(page).fill(PASSWORD); await UI.logIn(page).click();
    await expect(UI.tabToday(page)).toBeVisible();
  });

  test("setup refuses impossible weights and protein goals", async ({ app: page }) => {
    await page.goto("/");
    await UI.getStarted(page).click();
    await UI.nameField(page).fill("Sam"); await UI.emailField(page).fill(email()); await UI.passwordField(page).fill(PASSWORD);
    await UI.createAccount(page).click();
    await UI.next(page).click();
    await expect(UI.formError(page)).toContainText(/choose your medicine/i);
    await UI.medicineSelect(page).selectOption("Wegovy"); await UI.next(page).click();
    await UI.weightNow(page).fill("5000"); await UI.next(page).click();
    // Either the phone's own check or the app's message may stop it; what matters is it can't go on.
    await expect(UI.goalWeight(page)).toBeVisible();
    expect(await UI.weightNow(page).evaluate((i: HTMLInputElement) => i.checkValidity() === false || !!document.querySelector(".err:not(:empty)"))).toBe(true);
    await UI.weightNow(page).fill("200"); await UI.goalWeight(page).fill("160"); await UI.next(page).click();
    await page.getByLabel(/daily protein/i).fill("5"); await UI.confirmProtein(page).click();
    await expect(page.getByLabel(/daily protein/i)).toBeVisible();
    await expect(UI.remindersOn(page)).toHaveCount(0);
  });

  test("delete account removes it: the old login stops working", async ({ app: page }) => {
    const address = await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click();
    await UI.deleteAccount(page).click();
    await UI.sheet(page).getByRole("button", { name: /delete everything/i }).click();
    await expect(UI.getStarted(page)).toBeVisible();
    await login(page, address);
    await expect(UI.formError(page)).toContainText(/wrong/i);
  });
});

test.describe("logging food", () => {
  test("typed meal: asks AI consent once, shows the result, adds to today's totals, and edits stick", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.typeMeal(page).click();
    await expect(UI.allowAi(page)).toBeVisible();
    await UI.allowAi(page).click();
    await UI.mealText(page).fill("two eggs and toast");
    await UI.checkIt(page).click();
    await expect(UI.sheet(page)).toContainText("31");
    // The estimate is a preview: nothing is on Today until Log it.
    await expect(UI.sheet(page)).toContainText(/not logged yet/i);
    await expect(UI.mealsList(page)).not.toContainText(/two eggs and toast/i);
    await UI.logIt(page).click();
    await expect(UI.mealsList(page)).toContainText(/two eggs and toast/i);
    await expect(page.locator("#screen .sky .line"), "protein left in the band (6.5: the ring is the only protein display)").toContainText(/79 g protein to go/i);
    // What went to the AI: only the meal words, never the email or name.
    // Other tests run at the same time, so only look at this meal's request.
    const sent = JSON.stringify((await aiRequests()).filter((r) => JSON.stringify(r).includes("<note>two eggs and toast</note>")));
    expect(sent).toContain("two eggs and toast");
    expect(sent).not.toMatch(/@example\.com|Maria/);
    // Second time: no consent sheet again.
    await UI.typeMeal(page).click();
    await expect(UI.mealText(page)).toBeVisible();
    await UI.closeSheet(page).click();
    // Change the amount (numbers are never typed: his Dec 17 rule) and see it after a relaunch.
    await UI.editMeal(page, /two eggs/).click();
    await UI.sheet(page).locator('.portion [data-k="1.25"]').click();
    await UI.sheet(page).getByRole("button", { name: /^save$/i }).click();
    await expect(UI.sheet(page)).toBeHidden(); // the PUT finishes before the sheet closes; reloading earlier aborts it
    await page.reload();
    await expect(UI.mealsList(page)).toContainText("39 g protein"); // 31 g × 1¼
    // Delete it.
    await UI.editMeal(page, /two eggs/).click();
    await UI.deleteMeal(page).click();
    if (await UI.deleteMeal(page).isVisible()) await UI.deleteMeal(page).click(); // "tap again to delete"
    await expect(UI.mealsList(page)).not.toContainText(/two eggs/i);
    expect((await serverDay(page)).meals).toHaveLength(0);
  });

  test("photo meal: camera photo is checked by the AI and saved", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const posted = page.waitForRequest((r) => r.url().includes("/api/meals") && r.method() === "POST");
    await UI.addMeal(page).click();
    await UI.takePhoto(page).click();
    await UI.allowAi(page).click();
    const body = (await posted).postDataJSON();
    expect(body.image, "the photo was sent").toBeTruthy();
    expect(body.image.length, "photo is shrunk on the phone first").toBeLessThan(1_500_000);
    await expect(UI.sheet(page)).toContainText(/salmon/i);
    const reached = (await aiRequests()).some((r) => r.body.messages[0].content.some?.((c) => c.type === "image" && c.source.data === body.image));
    expect(reached, "the same photo reached the AI").toBe(true);
    await UI.closeSheet(page).click();
    await expect(UI.mealsList(page)).toContainText(/salmon/i);
  });

  test("photo meal: camera permission denied explains how to fix it and sends nothing", async ({ app: page }) => {
    await page.addInitScript(() => { (window as any).__qa.camera = "denied"; });
    await signUpAndSetup(page); await dismissPaywall(page);
    const meals: string[] = []; page.on("request", (r) => { if (r.url().includes("/api/meals") && r.method() === "POST") meals.push(r.url()); });
    await UI.addMeal(page).click(); await UI.takePhoto(page).click(); await UI.allowAi(page).click();
    await expect(UI.toast(page)).toContainText(/settings/i);
    expect(meals, "nothing sent").toHaveLength(0);
  });

  test("not food: a friendly message, and the free check is not used up", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await expect(UI.freeChecksNote(page)).toContainText("3");
    await UI.typeMeal(page).click(); await UI.allowAi(page).click();
    await UI.mealText(page).fill("my left shoe"); await UI.checkIt(page).click();
    await expect(UI.sheet(page)).toContainText(/doesn't look like food/i);
    await UI.closeSheet(page).click();
    await expect(UI.freeChecksNote(page)).toContainText("3");
  });

  test("barcode found: logs the label numbers with no AI and no free check", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const aiBodies: any[] = []; page.on("request", (r) => { if (/\/api\/(meals|ideas)$/.test(r.url()) && r.method() === "POST") aiBodies.push(r.postDataJSON()); });
    await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
    await expect(UI.sheet(page)).toContainText(/protein shake/i);
    await UI.logIt(page).click();
    await expect(UI.mealsList(page)).toContainText(/protein shake/i);
    await expect(UI.mealsList(page)).toContainText("30 g protein");
    expect(aiBodies.filter((b) => b.text || b.image), "no AI check for a barcode").toHaveLength(0);
    await expect(UI.freeChecksNote(page)).toContainText("3");
  });

  test("barcode not in the database: falls back to typing it", async ({ app: page }) => {
    await page.addInitScript(() => { (window as any).__qa.barcode = "9999999999999"; });
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
    await expect(UI.sheet(page)).toContainText(/not in the food database/i); // item 28: enter from the label, or describe it
    await UI.typeInstead(page).click();
    await UI.allowAi(page).click();
    await expect(UI.mealText(page)).toBeVisible();
  });

  test("barcode with missing protein says so instead of silently logging zero", async ({ app: page }) => {
    await page.addInitScript(() => { (window as any).__qa.barcode = "0000000000017"; });
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
    await expect(UI.sheet(page)).toContainText(/missing protein/i);
  });

  test("barcode label (1.0.1): fat, carbs, sugar and sodium rows, a rich-food note and a light-protein tip, all from the label", async ({ app: page }) => {
    await page.addInitScript(() => { (window as any).__qa.barcode = "0000000000024"; }); // peanut butter, per 100 g + a 32 g serving
    await signUpAndSetup(page); await dismissPaywall(page);
    const aiBodies: any[] = []; page.on("request", (r) => { if (/\/api\/(meals|ideas)$/.test(r.url()) && r.method() === "POST") aiBodies.push(r.postDataJSON()); });
    await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
    const s = UI.sheet(page);
    await expect(s).toContainText(/peanut butter/i);
    const rows = s.locator("dl.label-rows");
    await expect(rows).toBeVisible();
    for (const [t, v] of [["Fat", "16 g"], ["Carbs", "7 g"], ["Sugar", "2.9 g"], ["Sodium", "144 mg"]]) await expect(rows.locator("div", { has: page.locator("dt", { hasText: t }) }).locator("dd")).toHaveText(v);
    await expect(s).toContainText("Rich: 16 g fat in this portion");
    await expect(s).toContainText(/Light on protein for its calories/);
    await UI.logIt(page).click();
    await expect(UI.mealsList(page)).toContainText(/peanut butter/i);
    expect(aiBodies.filter((b) => b.text || b.image), "label notes are rules, no AI").toHaveLength(0);
  });

  test("barcode label (1.0.1): a sparse entry shows no label rows and no tip", async ({ app: page }) => {
    await page.addInitScript(() => { (window as any).__qa.barcode = "0000000000031"; });
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
    const s = UI.sheet(page);
    await expect(s).toContainText(/rice cakes/i);
    await expect(s.locator("dl.label-rows")).toHaveCount(0);
    await expect(s).not.toContainText(/Protein-dense|Light on protein|Rich:|Sweet:/);
  });

  test("meal ideas come back and use a free check", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.whatToEat(page).click(); await UI.allowAi(page).click();
    await expect(UI.sheet(page)).toContainText(/cottage cheese/i);
    await UI.closeSheet(page).click();
    await expect(UI.freeChecksNote(page)).toContainText("2");
  });

  test("a doctor or urgent safety note from the server shows above the ideas (1.0.1)", async ({ app: page }) => {
    const note = "Please call your doctor before changing your dose.";
    await page.route("**/api/ideas", async (route) => {
      const res = await route.fetch(); const body = await res.json();
      await route.fulfill({ response: res, json: { ...body, safety_note: note } });
    });
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.whatToEat(page).click(); await UI.allowAi(page).click();
    const card = UI.sheet(page).getByRole("note");
    await expect(card).toContainText(note);
    const firstIdea = UI.sheet(page).locator(".card.idea").first();
    await expect(firstIdea).toBeVisible();
    // measure both in one frame once the sheet has finished sliding in
    const gap = await page.evaluate(async () => {
      await Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))); // the living scene loops forever
      const n = document.querySelector(".idea-safety")!.getBoundingClientRect(), i = document.querySelector(".card.idea")!.getBoundingClientRect();
      return { noteBottom: n.bottom, ideaTop: i.top, first: document.querySelector(".idea-safety")!.compareDocumentPosition(document.querySelector(".card.idea")!) & 4 };
    });
    expect(gap.first).toBeTruthy();
    expect(gap.noteBottom).toBeLessThanOrEqual(gap.ideaTop);
    await expect(card).toBeInViewport();
  });

  test("no safety note card when the server sends none", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.whatToEat(page).click(); await UI.allowAi(page).click();
    await expect(UI.sheet(page)).toContainText(/cottage cheese/i);
    await expect(UI.sheet(page).locator(".idea-safety")).toHaveCount(0);
  });
});

test.describe("logging the rest", () => {
  test("water and a shot are saved to the server and survive a relaunch", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addWater(page).click();
    await expect(page.locator("#screen")).toContainText(/Water 8 \//);
    await UI.logShot(page).click();
    await UI.sheet(page).getByRole("radio", { name: /^5\s*mg$/ }).click(); // Zepbound pen strengths (item 26)
    await UI.saveShot(page).click();
    await expect(page.locator("#screen")).toContainText(/shot logged|logged/i);
    await page.reload();
    await expect(page.locator("#screen")).toContainText(/Water 8 \//);
    const day = await serverDay(page);
    expect(day.logs.filter((l) => l.kind === "water")).toHaveLength(1);
    expect(day.logs.filter((l) => l.kind === "shot")).toHaveLength(1);
  });

  test("a slow Today answer never replaces the screen the person moved to", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await page.route("**/api/day?**", async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue().catch(() => {}); });
    await page.locator("#screen").getByRole("button", { name: /previous day/i }).click();
    await UI.tabProgress(page).click();
    await page.waitForTimeout(3500);
    await expect(UI.tabProgress(page)).toHaveClass(/on/);
    await expect(page.locator("#screen .sky, #screen .dayrow, #screen .daybar")).toHaveCount(0);
  });
});

test.describe("beta feedback", () => {
  test("Send feedback on the You tab: needs words, sends the note, screen, build and an optional screenshot", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click();
    await UI.sendFeedback(page).click();
    const sheet = UI.sheet(page);
    await expect(sheet).toContainText(/send feedback/i);
    const send = sheet.getByRole("button", { name: /^send$/i });
    await expect(send, "nothing to send yet").toBeDisabled();
    await sheet.getByLabel(/your note/i).fill("   ");
    await expect(send, "spaces alone are not feedback").toBeDisabled();
    await sheet.getByLabel(/your note/i).fill("The water button is hard to hit");
    await expect(sheet).toContainText(/31 of 500/);
    await sheet.getByRole("button", { name: /screenshot/i }).click();
    await expect(sheet).toContainText(/screenshot added/i);
    const req = page.waitForRequest((r) => r.url().endsWith("/api/feedback") && r.method() === "POST");
    await send.click();
    const body = (await req).postDataJSON();
    expect(body).toMatchObject({ kind: "feedback", text: "The water button is hard to hit", screen: "you" });
    expect(typeof body.build).toBe("string");
    expect(body.image, "screenshot is a small base64 JPEG").toMatch(/^[A-Za-z0-9+/=]{100,400000}$/);
    await expect(UI.toast(page)).toContainText(/feedback was sent/i);
    await expect(sheet).toBeHidden();
  });

  test("Send feedback with no signal keeps the note and says why", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click();
    await UI.sendFeedback(page).click();
    await UI.sheet(page).getByLabel(/your note/i).fill("Crashes when I tap Progress");
    await page.route("**/api/feedback", (r) => r.abort("internetdisconnected"));
    await UI.sheet(page).getByRole("button", { name: /^send$/i }).click();
    await expect(UI.sheet(page).getByRole("alert")).not.toBeEmpty();
    await expect(UI.sheet(page).getByLabel(/your note/i), "the note is not lost").toHaveValue("Crashes when I tap Progress");
    await expect(UI.sheet(page).getByRole("button", { name: /^send$/i })).toBeEnabled();
  });

  const threeDaysIn = async (page) => {
    await page.evaluate(() => {
      const uid = localStorage.getItem("CapacitorStorage.uid");
      const k = `CapacitorStorage.prefs:${uid}`;
      const p = JSON.parse(localStorage.getItem(k) || "{}");
      localStorage.setItem(k, JSON.stringify({ ...p, surveyFrom: Date.now() - 4 * 864e5, surveyDone: false, pendingMilestone: null }));
    });
    await page.reload();
  };

  test("day-3 survey: shows once on Today, single-choice answers, sends them, never shows again", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await expect(UI.sheet(page).filter({ hasText: /three days in/i }), "not on day one").toBeHidden();
    await threeDaysIn(page);
    const sheet = UI.sheet(page).filter({ hasText: /three days in/i });
    await expect(sheet).toBeVisible({ timeout: 10_000 });
    // Nothing chosen: says so instead of sending an empty survey.
    await sheet.getByRole("button", { name: /send answers/i }).click();
    await expect(sheet.getByRole("alert")).toContainText(/at least one/i);
    const easy = sheet.getByRole("radiogroup", { name: "easy" });
    await easy.getByRole("radio", { name: "2" }).click();
    await easy.getByRole("radio", { name: "4" }).click();
    await expect(easy.getByRole("radio", { checked: true }), "one answer per question").toHaveCount(1);
    await expect(easy.getByRole("radio", { name: "4" })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("radiogroup", { name: "pay" }).getByRole("radio", { name: /maybe/i }).click();
    await sheet.getByLabel(/one thing you'd change/i).fill("Bigger numbers");
    const req = page.waitForRequest((r) => r.url().endsWith("/api/feedback") && r.method() === "POST");
    await sheet.getByRole("button", { name: /send answers/i }).click();
    expect((await req).postDataJSON()).toMatchObject({ kind: "survey", answers: { easy: 4, pay: "maybe", change: "Bigger numbers" } });
    await expect(UI.toast(page)).toContainText(/thanks/i);
    await page.reload();
    await expect(page.locator("#screen")).toContainText(/today/i);
    await page.waitForTimeout(3000);
    await expect(UI.sheet(page).filter({ hasText: /three days in/i }), "asked once only").toBeHidden();
  });

  test("day-3 survey: Not now closes it for good and sends nothing", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    let sent = 0;
    page.on("request", (r) => { if (r.url().endsWith("/api/feedback")) sent++; });
    await threeDaysIn(page);
    const sheet = UI.sheet(page).filter({ hasText: /three days in/i });
    await expect(sheet).toBeVisible({ timeout: 10_000 });
    await sheet.getByRole("button", { name: /not now/i }).click();
    await expect(sheet).toBeHidden();
    await page.reload();
    await page.waitForTimeout(3000);
    await expect(UI.sheet(page).filter({ hasText: /three days in/i })).toBeHidden();
    expect(sent).toBe(0);
  });
});
