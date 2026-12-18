// App Store and safety review, the listing's part (description, notes, screenshots). The gate reports it on every
// run; it blocks only an App Store submission (QA_STORE_SUBMIT=1), since TestFlight builds don't use the listing.
// What it checks: Apple's rules for a health app with a subscription and a third-party AI
// (App Review Guidelines 1.4.1, 2.3, 3.1.2, 5.1.1, 5.1.2(i), 5.1.3) against the listing, the iOS
// purpose strings and privacy manifest, the privacy policy, and the paywall text in the app.
// The manual part (screenshots look like the app, review notes, demo login) is in store/README.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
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

test("listing makes no medical claims and says what Sately is not (1.4.1)", () => {
  const claims = /\b(cures?|treats?|treatment for|prevents?|diagnos\w*|guarantee\w*|clinically proven|FDA[- ]approved app|lose \d+\s?(lb|lbs|pounds|kg)|dose calculator|calculates? (your )?doses?)\b/i;
  const hit = claims.exec(allListingText.replace(/never calculates doses/gi, ""));
  assert.equal(hit, null, `medical claim in the listing: "${hit?.[0]}"`);
  assert.match(listing.description, /not medical advice/i);
  assert.match(listing.description, /follow your doctor|talk to your doctor|ask your doctor/i);
});

test("listing describes the app as it is now, not retired features (2.3.1)", () => {
  const retired = /\bSprout\b|garden|flower|\bpots?\b|weekly letter|Me tab/i;
  const hit = retired.exec(allListingText);
  assert.equal(hit, null, `the listing still mentions "${hit?.[0]}", which Sately 4 no longer has`);
});

test("listing states both plans, the trial, auto-renewal and links Terms and Privacy (3.1.2)", () => {
  const d = listing.description;
  assert.match(d, /\$9\.99 (a|per) month/i, "monthly price");
  assert.match(d, new RegExp(`\\$${listing.yearly.price.replace(".", "\\.")} (a|per) year`, "i"), "yearly price in the description");
  assert.match(d, /renews automatically/i);
  assert.match(d, /24 hours/i);
  assert.match(d, /terms/i); assert.match(d, /https:\/\/\S+\/terms/);
  assert.match(listing.privacyPolicyUrl, /^https:\/\/\S+\/privacy$/);
  for (const note of [listing.subscriptionReviewNote, listing.yearly.reviewNote]) assert.doesNotMatch(note, /\bMe tab\b/, "the tab is called You now");
});

test("App Store screenshots were made after the current design", (t) => {
  const when = (p) => { try { return Number(execSync(`git log -1 --format=%ct -- ${p}`, { cwd: coach }).toString().trim()) || 0; } catch { return 0; } };
  const shots = when("store/screenshots"), design = when("app/DESIGN.md");
  if (!shots || !design) return t.skip("no git history here");
  assert.ok(shots >= design, `store screenshots (${new Date(shots * 1000).toISOString().slice(0, 10)}) are older than the current design (${new Date(design * 1000).toISOString().slice(0, 10)}): they show an app that no longer exists (2.3.3)`);
});
