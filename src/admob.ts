// Google AdMob rewarded ads, in the phone apps, once switched on in src/monetization.ts.
//
// This talks to the AdMob plugin (@capacitor-community/admob) by name, without importing it,
// so the game builds and runs the same whether or not the plugin is installed: while ads are
// off, or the IDs aren't pasted, or the plugin isn't in the app, nothing here runs and the
// game's "watch an ad" buttons stay hidden (ads.ts: no provider, no ads).
//
// When it does run: Google's consent message first (players in the EU and UK must be asked),
// then, if turned on, Apple's "Allow tracking?", then one rewarded ad is loaded and kept
// ready. A watched ad counts only once AdMob says the reward was earned.
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { setAdProvider, type AdProvider } from "./ads";
import { ADS_ASK_TRACKING, ADS_TEST_MODE, admobIds } from "./monetization";
import { isNative, platform } from "./native";

/** The parts of the plugin's API used here (its v8: see launch/MONETIZATION.md). */
interface AdMobPlugin {
  initialize(o: { initializeForTesting?: boolean }): Promise<void>;
  requestConsentInfo(): Promise<{ status: string; isConsentFormAvailable?: boolean; canRequestAds?: boolean }>;
  showConsentForm(): Promise<{ status: string; canRequestAds?: boolean }>;
  trackingAuthorizationStatus(): Promise<{ status: string }>;
  requestTrackingAuthorization(): Promise<void>;
  prepareRewardVideoAd(o: { adId: string; isTesting?: boolean; npa?: boolean }): Promise<unknown>;
  showRewardVideoAd(): Promise<{ type?: string; amount?: number } | undefined>;
  addListener(event: string, cb: (data: unknown) => void): Promise<PluginListenerHandle>;
}

/** The plugin's event names (RewardAdPluginEvents). */
const EV = { rewarded: "onRewardedVideoAdReward", dismissed: "onRewardedVideoAdDismissed", failedToShow: "onRewardedVideoAdFailedToShow" };

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** A rewarded-ad provider for the game (ads.ts), over the AdMob plugin. */
export function admobProvider(ad: AdMobPlugin, adId: string, opts: { testing: boolean; npa: boolean }): AdProvider & { load(): Promise<void> } {
  let loaded = false, loading = false, tries = 0;
  const load = async (): Promise<void> => {
    if (loaded || loading) return;
    loading = true;
    try {
      await ad.prepareRewardVideoAd({ adId, isTesting: opts.testing, npa: opts.npa });
      loaded = true; tries = 0;
    } catch {
      // (No ad to be had right now, or no connection: try again later, less and less often.)
      tries++;
      setTimeout(() => void load(), Math.min(10 * 60_000, 30_000 * 2 ** Math.min(tries, 5)));
    } finally { loading = false; }
  };
  return {
    load,
    ready: () => loaded,
    async show(): Promise<boolean> {
      if (!loaded) return false;
      loaded = false;
      let rewarded = false, closed = false;
      const handles: PluginListenerHandle[] = [];
      const on = (ev: string, cb: () => void) => ad.addListener(ev, cb).then(h => { handles.push(h); }, () => {});
      const ended = new Promise<void>(res => {
        void on(EV.dismissed, () => { closed = true; res(); });
        void on(EV.failedToShow, () => { closed = true; res(); });
      });
      void on(EV.rewarded, () => { rewarded = true; });
      try {
        const item = await Promise.race([ad.showRewardVideoAd(), ended.then(() => undefined)]);
        if (item && ((item.amount ?? 0) > 0 || !!item.type)) rewarded = true;
        // (The game carries on once the ad has closed, with a little grace for the reward
        // message to arrive.)
        if (!closed) await Promise.race([ended, sleep(rewarded ? 1500 : 90_000)]);
      } catch { /* not shown */ }
      handles.forEach(h => void h.remove());
      void load();
      return rewarded;
    },
  };
}

/** Starts the ads, if they're switched on and set up (call once, after the game has shown). */
export async function startAds(): Promise<boolean> {
  if (!isNative()) return false;
  const ids = admobIds(platform());
  if (!ids) return false;
  const ad = registerPlugin<AdMobPlugin>("AdMob");
  let npa = true;
  try {
    await ad.initialize({ initializeForTesting: ADS_TEST_MODE });
    // Google's consent message (EU/UK), set up in AdMob → Privacy & messaging.
    let info = await ad.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === "REQUIRED") info = { ...info, ...(await ad.showConsentForm()) };
    if (info.canRequestAds === false) return false;
    if (platform() === "ios" && ADS_ASK_TRACKING) {
      const st = await ad.trackingAuthorizationStatus();
      if (st.status === "notDetermined") await ad.requestTrackingAuthorization();
      npa = (await ad.trackingAuthorizationStatus()).status !== "authorized";
    } else npa = platform() === "ios";
  } catch {
    // (The plugin isn't in this build, or AdMob couldn't start: no ads, as before.)
    return false;
  }
  const p = admobProvider(ad, ids.rewarded, { testing: ADS_TEST_MODE, npa });
  setAdProvider(p);
  void p.load();
  return true;
}
