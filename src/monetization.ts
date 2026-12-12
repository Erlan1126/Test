// ============================================================================================
//  MONEY SETTINGS: the one place to paste the ad and store IDs (see launch/MONETIZATION.md).
// ============================================================================================
//
// Nothing here is secret: App IDs, ad unit IDs and product IDs are all public. Everything is
// read when the game starts; change a value, build the apps again, done.
//
// With ADS_LIVE false (as shipped) the game behaves exactly as before: no ad network is
// contacted and every "watch an ad" button stays hidden.

import { EDITION } from "./edition";

/** Turn on real rewarded ads through Google AdMob (phone apps only). Before turning it on,
 *  paste the four IDs below and install the ad plugin once (launch/MONETIZATION.md, step 3). */
export const ADS_LIVE: boolean = false;

/** While true, AdMob sends Google's test ads (with a "Test Ad" label) even with the real IDs
 *  pasted below. Keep it true for your own testing (clicking your own real ads gets an AdMob
 *  account closed); set it to false for the build you send to the stores. */
export const ADS_TEST_MODE: boolean = true;

/** Ask "Allow tracking?" on iPhone before the first ad (personalised ads, a little more money
 *  per ad). Off: ads still show, just not personalised, and Apple's question never appears. */
export const ADS_ASK_TRACKING: boolean = false;

/** Your AdMob IDs (AdMob → Apps → the app → App settings, and → Ad units). App IDs have a
 *  "~" in them; ad unit IDs a "/". One app per store, and one Rewarded ad unit per app. */
export const ADMOB = {
  ios: { appId: "", rewarded: "" },
  android: { appId: "", rewarded: "" },
};

/** Crystal packs and VIP through the App Store and Google Play, in the phone apps. On: the Skyrise
 *  App Store products exist (2026-12-05); true sells through the stores' own billing. (Until the
 *  products below exist in App Store Connect and Play Console, a tap on a pack says it
 *  couldn't open the checkout; set false to show "Crystal packs are coming soon" instead.) */
export const STORE_PURCHASES: boolean = true;

/** The store product IDs, as created in App Store Connect and Play Console. The left side
 *  is the game's own name for each pack (never change it: saves remember it); the right side
 *  is the ID in each store. They're the same by default: create the products with exactly
 *  these IDs, or paste the ID you used if a store wouldn't take one. */
export const STORE_IDS: Record<string, { ios: string; android: string }> = {
  crystals_200: { ios: "crystals_200", android: "crystals_200" },
  crystals_1250: { ios: "crystals_1250", android: "crystals_1250" },
  crystals_2600: { ios: "crystals_2600", android: "crystals_2600" },
  crystals_8000: { ios: "crystals_8000", android: "crystals_8000" },
  crystals_14000: { ios: "crystals_14000", android: "crystals_14000" },
  starter_pack: { ios: "starter_pack", android: "starter_pack" },
  // (No longer sold; kept so a purchase still waiting in the store is counted.)
  crystals_650: { ios: "crystals_650", android: "crystals_650" },
  // The monthly VIP subscription. ("vip_monthly" was used up on the App Store by mistake once,
  // and Apple never lets an ID be used again, hence the longer iPhone ID.)
  vip: { ios: "skyrise_vip_monthly", android: "vip_monthly" },
};

// ---------- (Nothing to paste below this line) ----------

export type StorePlatform = "ios" | "android";

/** Apple product IDs are unique across the whole developer account, not per app, and can never
 *  be used again. Buildaroo and Skyrise are two apps on one account. The Skyrise App Store app
 *  already has the plain IDs above (crystals_200 ... starter_pack, and skyrise_vip_monthly for
 *  VIP), so Skyrise uses STORE_IDS as they are. Buildaroo asks the App Store for its own IDs:
 *  "buildaroo." + the Google Play ID ("buildaroo.crystals_200", "buildaroo.vip_monthly").
 *  Google Play IDs are per app, so both games use the IDs above there. */
export const BUILDAROO_IOS_PREFIX = "buildaroo.";
const iosPrefix = (): string => (EDITION === "skyrise" ? "" : BUILDAROO_IOS_PREFIX);

/** The store's product ID for one of our packs ("vip" for the subscription). */
export function storeId(pack: string, p: StorePlatform): string {
  const pre = p === "ios" ? iosPrefix() : "";
  return pre ? pre + (STORE_IDS[pack]?.android || pack) : STORE_IDS[pack]?.[p] || pack;
}

/** Our pack for a store product ID, or null for one we don't sell. */
export function packForStoreId(id: string, p: StorePlatform): string | null {
  for (const pack of Object.keys(STORE_IDS)) if (storeId(pack, p) === id) return pack;
  return null;
}

/** The AdMob IDs for this phone, once both are pasted (and ads are on); null otherwise. */
export function admobIds(p: string, live = ADS_LIVE): { appId: string; rewarded: string } | null {
  if (!live || (p !== "ios" && p !== "android")) return null;
  const ids = ADMOB[p];
  return /^ca-app-pub-\d+~\d+$/.test(ids.appId.trim()) && /^ca-app-pub-\d+\/\d+$/.test(ids.rewarded.trim())
    ? { appId: ids.appId.trim(), rewarded: ids.rewarded.trim() } : null;
}
