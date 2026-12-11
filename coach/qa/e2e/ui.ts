// The gate's map of the app: every control a journey touches, found by what a person (and VoiceOver)
// sees, never by CSS classes. When the design changes a label, update it here, in one place.
// If a control can't be found by an accessible name, that is itself an accessibility bug.
import type { Page } from "@playwright/test";

const btn = (p: Page, name: RegExp) => p.getByRole("button", { name });
const sheet = (p: Page) => p.locator("#sheet");

export const UI = {
  // welcome + account
  getStarted: (p: Page) => btn(p, /get started/i),
  haveAccount: (p: Page) => btn(p, /already have an account/i),
  nameField: (p: Page) => p.getByLabel(/first name/i),
  emailField: (p: Page) => p.getByLabel(/^email/i),
  passwordField: (p: Page) => p.getByLabel(/^password/i),
  createAccount: (p: Page) => btn(p, /create account/i),
  logIn: (p: Page) => btn(p, /^log in$/i),
  formError: (p: Page) => p.locator(".err:not(:empty)").first(),
  // setup
  medicineSelect: (p: Page) => p.getByLabel(/^medicine/i),
  next: (p: Page) => btn(p, /^next$/i),
  weightNow: (p: Page) => p.getByLabel(/weight now/i),
  goalWeight: (p: Page) => p.getByLabel(/goal weight/i),
  confirmProtein: (p: Page) => btn(p, /looks good/i),
  remindersOn: (p: Page) => btn(p, /turn on reminders/i),
  remindersNotNow: (p: Page) => btn(p, /not now/i),
  // tabs
  tabToday: (p: Page) => p.locator("#tabs").getByRole("button", { name: /today/i }),
  tabProgress: (p: Page) => p.locator("#tabs").getByRole("button", { name: /progress/i }),
  tabMe: (p: Page) => p.locator("#tabs").getByRole("button", { name: /^me$/i }),
  // today
  addMeal: (p: Page) => p.locator("#screen").getByRole("button", { name: /your plate|add a meal|snap|log a meal/i }).first(),
  typeMeal: (p: Page) => p.locator("#screen").getByRole("button", { name: /type a meal/i }),
  whatToEat: (p: Page) => p.locator("#screen").getByRole("button", { name: /what to eat/i }),
  addWater: (p: Page) => p.locator("#screen").getByRole("button", { name: /add 8 ounces/i }).first(),
  logShot: (p: Page) => p.locator("#screen").getByRole("button", { name: /log shot/i }),
  mealsList: (p: Page) => p.locator("#meals"),
  editMeal: (p: Page, name: RegExp) => p.getByRole("button", { name: new RegExp(`edit .*${name.source}`, "i") }),
  freeChecksNote: (p: Page) => p.getByText(/free AI checks? left/i),
  syncNote: (p: Page) => p.getByText(/saved on this phone/i).first(),
  // sheets
  sheet,
  takePhoto: (p: Page) => sheet(p).getByRole("button", { name: /take a photo/i }),
  scanBarcode: (p: Page) => sheet(p).getByRole("button", { name: /scan a barcode/i }),
  allowAi: (p: Page) => sheet(p).getByRole("button", { name: /allow ai/i }),
  mealText: (p: Page) => sheet(p).getByRole("textbox"),
  checkIt: (p: Page) => sheet(p).getByRole("button", { name: /check it/i }),
  logIt: (p: Page) => sheet(p).getByRole("button", { name: /^log it$/i }),
  typeInstead: (p: Page) => sheet(p).getByRole("button", { name: /type it instead/i }),
  closeSheet: (p: Page) => sheet(p).getByRole("button", { name: /^(close|nice!|ok|maybe later|not now)$/i }).last(),
  maybeLater: (p: Page) => sheet(p).getByRole("button", { name: /maybe later/i }),
  continue: (p: Page) => sheet(p).getByRole("button", { name: /^continue$/i }),
  planYearly: (p: Page) => sheet(p).getByRole("radio", { name: /yearly/i }),
  planMonthly: (p: Page) => sheet(p).getByRole("radio", { name: /monthly/i }),
  buy: (p: Page) => sheet(p).getByRole("button", { name: /start my free|subscribe for/i }),
  restore: (p: Page) => sheet(p).getByRole("button", { name: /restore purchase/i }),
  saveShot: (p: Page) => sheet(p).getByRole("button", { name: /^log shot$/i }),
  deleteMeal: (p: Page) => sheet(p).getByRole("button", { name: /delete meal/i }),
  // me
  logOut: (p: Page) => p.locator("#screen").getByRole("button", { name: /log out|sign out/i }),
  deleteAccount: (p: Page) => p.locator("#screen").getByRole("button", { name: /delete my account/i }),
  toast: (p: Page) => p.locator("#toast"),
};
