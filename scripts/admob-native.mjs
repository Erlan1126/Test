// Puts the AdMob App IDs from src/monetization.ts into the iPhone and Android projects, so
// they're pasted in one place only. Runs in the app builds right after `npx cap sync`
// (codemagic.yaml, .github/workflows/android.yml and ios.yml).
//
//   node scripts/admob-native.mjs           (does nothing while ADS_LIVE is false)
//   node scripts/admob-native.mjs --check   (only says what it would do)
//
// While ads are off it changes nothing and exits happily, so the builds are exactly as before.
// With ads on, it stops the build with a plain message if something is missing (an ID, or
// the ad plugin), rather than making an app that would close itself at launch: Google's ad
// library quits the app on start if it finds no App ID.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const src = readFileSync(join(root, "src", "monetization.ts"), "utf8");

const flag = name => { const m = src.match(new RegExp(`export const ${name}: boolean = (true|false)`)); if (!m) throw new Error(`${name} not found in src/monetization.ts`); return m[1] === "true"; };
const ids = plat => {
  const m = src.match(new RegExp(`${plat}: \\{ appId: "([^"]*)", rewarded: "([^"]*)" \\}`));
  if (!m) throw new Error(`The ${plat} AdMob IDs weren't found in src/monetization.ts (keep the line's shape: ${plat}: { appId: "...", rewarded: "..." })`);
  return { appId: m[1].trim(), rewarded: m[2].trim() };
};
const fail = msg => { console.error(`\nAdMob setup: ${msg}\n(See launch/MONETIZATION.md. Or set ADS_LIVE back to false in src/monetization.ts.)\n`); process.exit(1); };

if (!flag("ADS_LIVE")) { console.log("AdMob: ads are off (ADS_LIVE is false in src/monetization.ts): nothing to do."); process.exit(0); }

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
if (!pkg.dependencies?.["@capacitor-community/admob"]) fail("ADS_LIVE is true, but the ad plugin isn't installed. Run once: npm install @capacitor-community/admob@8.3.0  (then npx cap sync)");

const APP_ID = /^ca-app-pub-\d+~\d+$/, UNIT_ID = /^ca-app-pub-\d+\/\d+$/;
const want = [];
for (const plat of ["ios", "android"]) {
  const v = ids(plat);
  if (!APP_ID.test(v.appId)) fail(`the ${plat} App ID "${v.appId}" doesn't look like an AdMob App ID (ca-app-pub-1234567890123456~1234567890).`);
  if (!UNIT_ID.test(v.rewarded)) fail(`the ${plat} rewarded ad unit ID "${v.rewarded}" doesn't look like an ad unit ID (ca-app-pub-1234567890123456/1234567890).`);
  want.push([plat, v.appId]);
}
const askTracking = flag("ADS_ASK_TRACKING");

// ---- Android: the App ID in the app's manifest ----
const manifest = join(root, "android", "app", "src", "main", "AndroidManifest.xml");
if (existsSync(manifest)) {
  let xml = readFileSync(manifest, "utf8");
  const id = want.find(w => w[0] === "android")[1];
  const tag = `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${id}" />`;
  if (/com\.google\.android\.gms\.ads\.APPLICATION_ID/.test(xml)) xml = xml.replace(/<meta-data android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"[^>]*\/>/, tag);
  else xml = xml.replace(/(<application[^>]*>)/, `$1\n        <!-- AdMob App ID: from src/monetization.ts (scripts/admob-native.mjs) -->\n        ${tag}`);
  console.log(`AdMob: Android App ID ${id}${check ? " (check only)" : ""}`);
  if (!check) writeFileSync(manifest, xml);
}

// ---- iPhone: the App ID, Google's ad network ID and (if asked) the tracking question ----
const plist = join(root, "ios", "App", "App", "Info.plist");
if (existsSync(plist)) {
  let xml = readFileSync(plist, "utf8");
  const id = want.find(w => w[0] === "ios")[1];
  const setKey = (key, value) => {
    const re = new RegExp(`\\s*<key>${key}</key>\\s*(<string>[^<]*</string>|<array>[\\s\\S]*?</array>|<true/>|<false/>)`);
    xml = re.test(xml) ? xml.replace(re, `\n\t<key>${key}</key>\n\t${value}`) : xml.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${key}</key>\n\t${value}\n</dict>\n</plist>\n`);
  };
  setKey("GADApplicationIdentifier", `<string>${id}</string>`);
  // (Google's own ad network ID; Google's iOS guide lists more for other networks' ads.)
  setKey("SKAdNetworkItems", "<array>\n\t\t<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>cstr6suwn9.skadnetwork</string>\n\t\t</dict>\n\t</array>");
  if (askTracking) setKey("NSUserTrackingUsageDescription", "<string>Lets the free game show ads that suit you better. You can say no: the ads still show.</string>");
  console.log(`AdMob: iPhone App ID ${id}${askTracking ? ", with the tracking question" : ""}${check ? " (check only)" : ""}`);
  if (!check) writeFileSync(plist, xml);
}
