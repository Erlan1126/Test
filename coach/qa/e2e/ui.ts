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
  next: (p: Page) => p.locator("#screen").getByRole("button", { name: /^(next|continue)$/i }),
  weightNow: (p: Page) => p.getByLabel(/weight now|current weight/i),
  goalWeight: (p: Page) => p.getByLabel(/goal weight/i),
  confirmProtein: (p: Page) => btn(p, /looks good|use this goal/i),
  remindersOn: (p: Page) => btn(p, /turn on reminders/i),
  remindersNotNow: (p: Page) => btn(p, /not now/i),
  // tabs
  tabToday: (p: Page) => p.locator("#tabs").getByRole("button", { name: /today/i }),
  tabProgress: (p: Page) => p.locator("#tabs").getByRole("button", { name: /progress/i }),
  tabMe: (p: Page) => p.locator("#tabs").getByRole("button", { name: /^(me|you)$/i }),
  // today
  // Since 6.5 (spec 14) Log meal lives only in the tab-bar accessory; typing is one step in its sheet.
  addMeal: (p: Page) => p.locator("#fab-log"),
  typeMeal: (p: Page) => ({ click: async () => { await p.locator("#fab-log").click(); await sheet(p).getByRole("button", { name: /describe it instead/i }).click(); } }),
  whatToEat: (p: Page) => p.locator("#screen").getByRole("button", { name: /what to eat|meal ideas|ideas/i }).first(),
  addWater: (p: Page) => p.locator("#screen").getByRole("button", { name: /add 8 (ounces|oz)/i }).first(),
  logShot: (p: Page) => p.locator("#screen").getByRole("button", { name: /log shot/i }).last(), // the focus card can say "Log shot" too
  mealsList: (p: Page) => p.locator("#meals"),
  editMeal: (p: Page, name: RegExp) => p.getByRole("button", { name: new RegExp(`edit .*${name.source}`, "i") }),
  freeChecksNote: (p: Page) => p.getByText(/free AI checks? left/i),
  feeling: (p: Page, name: RegExp) => p.locator("#screen").getByRole("radio", { name }),
  checklist: (p: Page) => p.locator("#checklist"),
  syncNote: (p: Page) => p.getByText(/saved on this phone/i).first(),
  // sheets
  sheet,
  takePhoto: (p: Page) => sheet(p).getByRole("button", { name: /take a photo/i }),
  scanBarcode: (p: Page) => sheet(p).getByRole("button", { name: /scan a barcode/i }),
  allowAi: (p: Page) => sheet(p).getByRole("button", { name: /allow ai/i }),
  mealText: (p: Page) => sheet(p).getByRole("textbox"),
  checkIt: (p: Page) => sheet(p).getByRole("button", { name: /check it/i }),
  logIt: (p: Page) => sheet(p).getByRole("button", { name: /^log it$/i }),
  typeInstead: (p: Page) => sheet(p).getByRole("button", { name: /type it instead|describe it/i }),
  closeSheet: (p: Page) => sheet(p).getByRole("button", { name: /^(close|nice!|ok|done|maybe later|not now|cancel)$/i }).last(),
  maybeLater: (p: Page) => sheet(p).getByRole("button", { name: /maybe later|not now/i }),
  continue: (p: Page) => sheet(p).getByRole("button", { name: /^continue$/i }),
  planYearly: (p: Page) => sheet(p).getByRole("radio", { name: /yearly/i }),
  planMonthly: (p: Page) => sheet(p).getByRole("radio", { name: /monthly/i }),
  buy: (p: Page) => sheet(p).getByRole("button", { name: /start .*free|subscribe for/i }),
  restore: (p: Page) => sheet(p).getByRole("button", { name: /restore purchase/i }),
  saveShot: (p: Page) => sheet(p).getByRole("button", { name: /^log shot$/i }),
  deleteMeal: (p: Page) => sheet(p).getByRole("button", { name: /delete meal|tap again to delete/i }),
  // me
  logOut: (p: Page) => p.locator("#screen").getByRole("button", { name: /log out|sign out/i }),
  deleteAccount: (p: Page) => p.locator("#screen").getByRole("button", { name: /delete (my )?account/i }),
  toast: (p: Page) => p.locator("#toast"),
};
