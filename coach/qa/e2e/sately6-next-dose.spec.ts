// Next update item 26: the shot's dose is an optional number of milligrams, and Progress shows the dose steps.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";

test("dose in mg: refuses words, saves the number, Progress shows the step", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.logShot(page).click();
  const sheet = UI.sheet(page), dose = sheet.locator("#dose");
  await expect(sheet).toContainText(/never works out doses/i);
  // Zepbound: the label's pen strengths are chips; tapping one fills the dose, tapping again clears it.
  await sheet.getByRole("radio", { name: /^5\s*mg$/ }).click();
  await expect(dose).toHaveValue("5");
  await sheet.getByRole("radio", { name: /^5\s*mg$/ }).click();
  await expect(dose).toHaveValue("");
  await sheet.getByRole("button", { name: /other dose/i }).click();
  await dose.fill("20 units");
  await UI.saveShot(page).click();
  await expect(page.locator("body")).toContainText(/type the dose in mg/i);
  await expect(sheet).toBeVisible();
  await dose.fill("2,5");
  await UI.saveShot(page).click();
  await expect(sheet).toBeHidden();
  await UI.tabProgress(page).click();
  const card = page.locator("#dose-steps");
  await expect(card).toContainText("2.5 mg");
  await expect(card).toContainText(/since .* 1 shot/i);
  await expect(card).toContainText(/not advice/i);
});

test("no dose typed: shot still logs and no dose steps card", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.logShot(page).click();
  await expect(UI.sheet(page).getByRole("radio", { name: /mg$/ }).first()).toHaveAttribute("aria-checked", "false");
  await UI.saveShot(page).click();
  await expect(UI.sheet(page)).toBeHidden();
  await UI.tabProgress(page).click();
  await expect(page.locator("h1")).toContainText("Progress");
  await expect(page.locator("#dose-steps")).toHaveCount(0);
});
