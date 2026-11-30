import { describe, expect, it } from "vitest";
import { ADMOB, ADS_LIVE, admobIds, packForStoreId, STORE_IDS, STORE_PURCHASES, storeId } from "../src/monetization";
import { CRYSTAL_PACKS, STARTER_PACK } from "../src/data/premium";
import { VIP_ID, VIP_ID_IOS } from "../src/logic/vip";
import { admobProvider, startAds } from "../src/admob";
import { adsReady, setAdProvider, showRewarded } from "../src/ads";

describe("money settings (src/monetization.ts)", () => {
  it("ships with ads and store purchases switched off (until the store products exist)", () => {
    expect(ADS_LIVE).toBe(false);
    expect(STORE_PURCHASES).toBe(false);
    expect(admobIds("ios")).toBeNull();
    expect(admobIds("android")).toBeNull();
  });

  it("keeps every store id the game has always used", () => {
    for (const p of [...CRYSTAL_PACKS, STARTER_PACK]) {
      expect(storeId(p.id, "ios")).toBe(p.id);
      expect(storeId(p.id, "android")).toBe(p.id);
      expect(packForStoreId(p.id, "ios")).toBe(p.id);
    }
    expect(VIP_ID).toBe("vip_monthly");
    expect(VIP_ID_IOS).toBe("skyrise_vip_monthly");
    expect(storeId("vip", "ios")).toBe("skyrise_vip_monthly");
    expect(packForStoreId("vip_monthly", "android")).toBe("vip");
    expect(packForStoreId("something_else", "android")).toBeNull();
  });

  it("lists a store id for every pack sold", () => {
    for (const p of [...CRYSTAL_PACKS, STARTER_PACK]) expect(STORE_IDS[p.id], p.id).toBeTruthy();
  });

  it("only takes AdMob ids of the right shape, and only with ads on", () => {
    const saved = JSON.parse(JSON.stringify(ADMOB));
    try {
      ADMOB.ios = { appId: "ca-app-pub-3940256099942544~1458002511", rewarded: "ca-app-pub-3940256099942544/1712485313" };
      expect(admobIds("ios", true)).toEqual(ADMOB.ios);
      expect(admobIds("ios", false)).toBeNull();
      expect(admobIds("web", true)).toBeNull();
      // (The two swapped, a common paste slip.)
      ADMOB.ios = { appId: "ca-app-pub-3940256099942544/1712485313", rewarded: "ca-app-pub-3940256099942544~1458002511" };
      expect(admobIds("ios", true)).toBeNull();
    } finally { Object.assign(ADMOB, saved); }
  });

  it("does nothing outside the phone apps", async () => {
    expect(await startAds()).toBe(false);
    expect(adsReady()).toBe(false);
  });
});

/** A stand-in for the AdMob plugin. */
function fakeAdMob(o: { reward: boolean; failLoad?: boolean }) {
  const listeners = new Map<string, ((data: unknown) => void)[]>();
  const fire = (ev: string) => (listeners.get(ev) ?? []).forEach(cb => cb(undefined));
  return {
    loads: 0,
    initialize: async () => {},
    requestConsentInfo: async () => ({ status: "OBTAINED", canRequestAds: true }),
    showConsentForm: async () => ({ status: "OBTAINED" }),
    trackingAuthorizationStatus: async () => ({ status: "authorized" }),
    requestTrackingAuthorization: async () => {},
    async prepareRewardVideoAd() { this.loads++; if (o.failLoad) throw new Error("no fill"); return {}; },
    showRewardVideoAd: async () => {
      if (o.reward) fire("onRewardedVideoAdReward");
      setTimeout(() => fire("onRewardedVideoAdDismissed"), 5);
      return o.reward ? { type: "coins", amount: 1 } : undefined;
    },
    addListener: async (ev: string, cb: (data: unknown) => void) => {
      listeners.set(ev, [...(listeners.get(ev) ?? []), cb]);
      return { remove: async () => { listeners.set(ev, (listeners.get(ev) ?? []).filter(x => x !== cb)); } };
    },
  };
}

describe("AdMob rewarded ads", () => {
  it("pays only for an ad watched to the end, and loads the next one", async () => {
    const ad = fakeAdMob({ reward: true });
    const p = admobProvider(ad, "ca-app-pub-1/2", { testing: true, npa: true });
    expect(p.ready()).toBe(false);
    await p.load();
    expect(p.ready()).toBe(true);
    expect(await p.show()).toBe(true);
    expect(ad.loads).toBe(2);
  });

  it("pays nothing for an ad closed early", async () => {
    const ad = fakeAdMob({ reward: false });
    const p = admobProvider(ad, "ca-app-pub-1/2", { testing: true, npa: true });
    await p.load();
    expect(await p.show()).toBe(false);
  });

  it("offers no ad when none could be loaded", async () => {
    const p = admobProvider(fakeAdMob({ reward: true, failLoad: true }), "ca-app-pub-1/2", { testing: true, npa: true });
    await p.load();
    expect(p.ready()).toBe(false);
    expect(await p.show()).toBe(false);
  });

  it("plugs into the game's ad buttons", async () => {
    const p = admobProvider(fakeAdMob({ reward: true }), "ca-app-pub-1/2", { testing: true, npa: true });
    await p.load();
    setAdProvider(p);
    try {
      expect(adsReady()).toBe(true);
      expect(await showRewarded("test")).toBe(true);
    } finally { setAdProvider(null); }
  });
});
