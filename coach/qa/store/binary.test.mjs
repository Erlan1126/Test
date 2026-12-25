// App Store and safety review, the build's part. Blocks the release gate (`npm run gate`): these ship in every build, TestFlight included.
// What it checks: Apple's rules for a health app with a subscription and a third-party AI
// (App Review Guidelines 1.4.1, 2.3, 3.1.2, 5.1.1, 5.1.2(i), 5.1.3) against the listing, the iOS
// purpose strings and privacy manifest, the privacy policy, and the paywall text in the app.
// The manual part (screenshots look like the app, review notes, demo login) is in store/README.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const coach = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => readFileSync(coach + p, "utf8");
const listing = JSON.parse(read("store/listing.json"));
const plist = read("app/ios/App/App/Info.plist");
const app = read("app/www/app.js");
const privacy = read("server/app/privacy/page.tsx");
const purpose = (key) => (new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(plist) || [])[1] || "";
const allListingText = [listing.subtitle, listing.description, listing.promotionalText, listing.keywords, listing.subscriptionReviewNote, listing.yearly?.reviewNote, listing.yearly?.description].join("\n");

test("paywall in the app: price, period, renewal terms, trial wording, Restore, Terms and Privacy (3.1.2)", () => {
  for (const must of [/renews automatically/i, /Renews every \$\{per\}/, /24 hours/, /Restore purchase/, /\/terms"[^>]*>Terms of Use/, /\/privacy"[^>]*>Privacy Policy/, /charged to your \$\{OS\.acct\}/i, /When the free trial ends/i, /cancel at least 24 hours before/i, /Settings, your name, Subscriptions/]) {
    assert.match(app, must, `paywall is missing ${must}`);
  }
  // The account word comes from OS since the Android version: "Apple ID" on iPhone, "Google account" on Android.
  assert.match(app, /store: "App Store", acct: "Apple ID", payer: "Apple"/, "on iPhone the paywall says the payment is charged to your Apple ID");
  assert.match(app, /store: "Google Play", acct: "Google account", payer: "Google Play"/, "on Android it names the Google account");
});

test("AI: the app asks before sending anything to the AI and names who gets it (5.1.2(i))", () => {
  assert.match(app, /Anthropic/, "the consent text names the AI company");
  // The app's consent text and the privacy page must state the same retention (Dec 21: only the page did).
  for (const [where, text] of [["app", app], ["privacy page", privacy]]) {
    assert.match(text, /for 30 days, then deletes them/, `${where} says how long Anthropic keeps the data`);
    assert.match(text, /up to 2 years/, `${where} says when it can be longer`);
  }
  assert.match(app, /aiOk/, "consent is remembered and checked");
  assert.match(privacy, /Anthropic/);
});

test("iOS purpose strings cover every use of the camera and photos (5.1.1)", () => {
  const cam = purpose("NSCameraUsageDescription"), lib = purpose("NSPhotoLibraryUsageDescription");
  assert.ok(cam && lib, "camera and photo library purpose strings exist");
  // The camera and library are used for meal photos and for progress photos; the library also for feedback screenshots.
  assert.match(cam, /meal/i); assert.match(cam, /progress/i, `camera purpose string doesn't mention progress photos: "${cam}"`);
  assert.match(cam, /barcode/i, `camera purpose string doesn't mention barcodes: "${cam}"`); assert.match(cam, /label/i, `camera purpose string doesn't mention food labels: "${cam}"`);
  assert.match(lib, /meal/i); assert.match(lib, /progress/i, `photo library purpose string doesn't mention progress photos: "${lib}"`);
  assert.match(lib, /screenshot|feedback/i, `photo library purpose string doesn't mention feedback screenshots: "${lib}"`);
  assert.match(purpose("NSHealthShareUsageDescription"), /Apple Health/);
  assert.match(purpose("NSHealthUpdateUsageDescription"), /Apple Health/);
});

test("privacy manifest declares the required-reason APIs the app uses (ITMS-91053)", () => {
  const p = coach + "app/ios/App/App/PrivacyInfo.xcprivacy";
  assert.ok(existsSync(p), "app/ios/App/App/PrivacyInfo.xcprivacy is missing (Capacitor Preferences uses UserDefaults)");
  const m = readFileSync(p, "utf8");
  assert.match(m, /NSPrivacyAccessedAPICategoryUserDefaults/);
  assert.match(m, /CA92\.1/);
  assert.match(read("app/ios/App/App.xcodeproj/project.pbxproj"), /PrivacyInfo\.xcprivacy in Resources/, "the manifest must be in the app target's Copy Bundle Resources");
});

test("privacy policy covers everything the app collects and where it goes (5.1.1, 5.1.3)", () => {
  const need = { "Apple Health": /Apple Health/, "the AI company": /Anthropic/, "subscriptions (RevenueCat)": /RevenueCat/,
    "in-app feedback and the survey": /feedback/i, "feedback screenshots": /screenshot/i, "deleting the account": /delete/i,
    "barcode lookups (Open Food Facts)": /Open Food Facts/i, "no selling or ads": /sell/i,
    "Google Play payments": /Google Play on Android/, "speech on Android": /On Android, your phone's speech service/, "deleting without the app": /\/delete-account/ };
  const missing = Object.entries(need).filter(([, re]) => !re.test(privacy)).map(([k]) => k);
  assert.deepEqual(missing, [], `privacy policy doesn't mention: ${missing.join(", ")}`);
});

test("privacy manifest names crash reports while the app sends them (Sentry)", () => {
  if (!/sentryDsn: "https/.test(read("app/www/config.js"))) return;
  assert.match(read("app/ios/App/App/PrivacyInfo.xcprivacy"), /NSPrivacyCollectedDataTypeCrashData/);
});

test("the privacy manifest says the same as the App Privacy answers of Dec 24, 2026", () => {
  const x = read("app/ios/App/App/PrivacyInfo.xcprivacy"), T = "NSPrivacyCollectedDataType";
  const has = Object.fromEntries([...x.matchAll(/<dict>\s*<!--[^]*?-->\s*<key>NSPrivacyCollectedDataType<\/key>[^]*?<\/dict>/g)].map(([b]) => [new RegExp(`<string>${T}(\\w+)<`).exec(b)[1],
    [/Linked<\/key>\s*<true/.test(b) ? "linked" : "not linked", ...[...b.matchAll(/Purpose(AppFunctionality|Analytics|ProductPersonalization|\w*Advertising)</g)].map((m) => m[1])].join(", ")]));
  const app = "AppFunctionality", an = "Analytics", me = "ProductPersonalization";
  assert.deepEqual(has, { EmailAddress: `linked, ${app}`, Name: `linked, ${app}`, Health: `linked, ${app}, ${me}`, Fitness: `linked, ${app}`, PhotosorVideos: `linked, ${app}`, OtherUserContent: `linked, ${app}, ${me}`,
    CustomerSupport: `linked, ${app}`, UserID: `linked, ${app}, ${an}`, PurchaseHistory: `linked, ${app}, ${an}`, ProductInteraction: `linked, ${an}`, OtherDiagnosticData: `linked, ${app}`, CrashData: `not linked, ${app}`,
    SearchHistory: `not linked, ${app}`, CoarseLocation: `linked, ${app}`, OtherDataTypes: `linked, ${an}` });
  assert.doesNotMatch(x, /Tracking<\/key>\s*<true/);
});

test("no Apple ad code: the app never asks for the AdServices token (Apple 5.1.1(ii), Dec 24)", () => {
  assert.doesNotMatch(read("app/www/app.js"), /AdServices/);
});

// L93, Dec 24: the widget's bridge was registered in MainViewController, but SceneDelegate starts another screen, so the widget
// never got a number. The browser tests use a fake phone, and the app hides the error on purpose, so nothing showed it.
test("every phone feature written in the app itself is hooked to the screen that really starts", () => {
  const dir = "app/ios/App/App/", swift = readdirSync(coach + dir).filter((f) => f.endsWith(".swift")).map((f) => read(dir + f)).join("\n").replace(/^\s*\/\/.*$/gm, "");
  const own = [...swift.matchAll(/class (\w+): CAPPlugin[\s\S]*?jsName = "(\w+)"/g)].map(([, cls, js]) => ({ cls, js }));
  assert.ok(own.some((p) => p.js === "SatelyWidget"), "the widget's bridge is in the app");
  let screen = swift.match(/rootViewController = (\w+)\(/)?.[1], hooked = "";
  assert.ok(screen, "SceneDelegate starts a screen this test can read");
  const started = screen;
  for (let hops = 0; screen && screen !== "CAPBridgeViewController" && hops < 5; hops++) {
    const at = swift.search(new RegExp(`class ${screen}: \\w+`)); assert.ok(at >= 0, `${screen} is in the app`);
    hooked += swift.slice(at, at + swift.slice(at).search(/\n}/)); screen = swift.slice(at).match(/class \w+: (\w+)/)[1];
  }
  for (const { cls, js } of own) if (app.includes(`plugin("${js}")`))
    assert.match(hooked, new RegExp(`registerPluginInstance\\(${cls}\\(`), `the app calls ${js}, but ${started}, the screen that starts, never registers ${cls}`);
});

// Apple 5.1.3(ii), Dec 24: iCloud Backup copied the progress photos, though the app says they stay on this phone.
test("progress photos are kept out of iCloud Backup, in the folder the app really writes to", () => {
  const swift = read("app/ios/App/App/SatelyPhotos.swift").replace(/^\s*\/\/.*$/gm, "");
  assert.match(swift, /\.documentDirectory[^]*?"photos"[^]*?isExcludedFromBackup = true[^]*?setResourceValues/);
  assert.match(read("app/ios/App/App/SceneDelegate.swift"), /capacitorDidLoad\(\) \{[^}]*ProgressPhotos\.keepOutOfBackup\(\)/);
  assert.match(app, /path: \(id\) => `photos\/\$\{id\}\.jpg`/); assert.match(app, /photoFiles[^]*?writeFile\(\{ path: this\.path\(id\), data: b64, directory: "DATA"/);
});

// The same rule for what a person logs and says to Coach: UserDefaults is always backed up, so it can't be kept there.
test("saved days and Coach chats are kept in a folder left out of iCloud Backup, and written whole or not at all", () => {
  const swift = read("app/ios/App/App/SatelyPrivate.swift").replace(/^\s*\/\/.*$/gm, "");
  assert.match(swift, /isExcludedFromBackup = true[^]*?setResourceValues/); assert.match(swift, /\.write\(to: url, options: \[\.atomic/);
  assert.match(read("app/ios/App/App.xcodeproj/project.pbxproj"), /SatelyPrivate\.swift in Sources \*\/,/);
  assert.match(app, /Private: ANDROID \? undefined : plugin\("SatelyPrivate"\)/);
  const kept = app.match(/isPrivate = .*?\/\^\(([^)]*)\):\//)[1].split("|");
  for (const k of ["outbox", "shots", "me", "day", "days", "note", "chat", "hist"]) assert.ok(kept.includes(k), k);
});

// Apple 5.1.1(iii), Dec 24: choosing one photo asked for the whole library first, and a "no" blocked it.
test("iPhone picks one photo with Apple's own picker, never asking for the library", () => {
  const swift = read("app/ios/App/App/SatelyPhotos.swift").replace(/^\s*\/\/.*$/gm, "");
  assert.match(swift, /PHPickerConfiguration\(\)/); assert.doesNotMatch(swift, /PHPhotoLibrary|requestAuthorization/);
  assert.match(app, /if \(source === "photos" && !ANDROID\) return pickOnePhoto\(max\);/);
});
