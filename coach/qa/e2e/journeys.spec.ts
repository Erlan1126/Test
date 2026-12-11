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
    await UI.closeSheet(page).click();
    await expect(UI.mealsList(page)).toContainText(/two eggs and toast/i);
    await expect(page.locator("#screen")).toContainText(/Protein\s*31/);
    // What went to the AI: only the meal words, never the email or name.
    // Other tests run at the same time, so only look at this meal's request.
    const sent = JSON.stringify((await aiRequests()).filter((r) => JSON.stringify(r).includes("two eggs and toast")));
    expect(sent).toContain("two eggs and toast");
    expect(sent).not.toMatch(/@example\.com|Maria/);
    // Second time: no consent sheet again.
    await UI.typeMeal(page).click();
    await expect(UI.mealText(page)).toBeVisible();
    await UI.closeSheet(page).click();
    // Edit the numbers and see them after a relaunch.
    await UI.editMeal(page, /two eggs/).click();
    await page.getByLabel(/protein (g|\(g\))/i).fill("40");
    await UI.sheet(page).getByRole("button", { name: /^save$/i }).click();
    await page.reload();
    await expect(UI.mealsList(page)).toContainText("40 g protein");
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
    await expect(UI.sheet(page)).toContainText(/not found/i);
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

  test("meal ideas come back and use a free check", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.whatToEat(page).click(); await UI.allowAi(page).click();
    await expect(UI.sheet(page)).toContainText(/cottage cheese/i);
    await UI.closeSheet(page).click();
    await expect(UI.freeChecksNote(page)).toContainText("2");
  });
});

test.describe("logging the rest", () => {
  test("water and a shot are saved to the server and survive a relaunch", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addWater(page).click();
    await expect(page.locator("#screen")).toContainText(/Water 8 \//);
    await UI.logShot(page).click();
    await UI.sheet(page).getByLabel(/^dose/i).fill("5 mg");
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
    await expect(page.locator("#screen .daybar")).toHaveCount(0);
  });
});
