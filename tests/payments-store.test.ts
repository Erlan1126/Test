// The App Store / Google Play purchase plugin starting up inside the phone apps.
//
// iPhone 1.0.1 crashed with "undefined is not an object (evaluating 'X.Platform.APPLE_APPSTORE')":
// Capacitor's Cordova loader first sets window.CdvPurchase to the plugin's empty module object
// and the plugin swaps in its real object a tick later. The store must wait for the real one.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reported: unknown[] = [];
vi.mock("../src/native", () => ({ isNative: () => true, platform: () => "ios" }));
// Store purchases are switched off until the App Store products exist; these tests are for
// when they're switched on.
vi.mock("../src/monetization", async orig => ({ ...await orig<typeof import("../src/monetization")>(), STORE_PURCHASES: true }));
vi.mock("../src/diag", () => ({ reportError: (e: unknown) => { reported.push(e); } }));

import { choosePayments, pluginReady, purchasePlugin } from "../src/payments";
import { CRYSTAL_PACKS } from "../src/data/premium";

/** A page with a document that can fire Cordova's "deviceready". */
function fakeWindow() {
  const listeners = new Map<string, Set<() => void>>();
  const document = {
    addEventListener: (t: string, f: () => void) => { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t)!.add(f); },
    removeEventListener: (t: string, f: () => void) => { listeners.get(t)?.delete(f); },
    fire: (t: string) => { for (const f of [...listeners.get(t) ?? []]) f(); },
    listeners,
  };
  return { document } as unknown as Window & { CdvPurchase?: unknown; document: typeof document };
}

/** A stand-in for the real plugin object (the parts the game uses). */
function realPlugin() {
  const calls: string[] = [];
  const approved: ((t: unknown) => void)[] = [];
  const when = {
    approved(cb: (t: unknown) => void) { approved.push(cb); return when; },
    productUpdated() { return when; },
    receiptsReady() { return when; },
  };
  const products = new Map<string, { pricing: { price: string }; getOffer: () => { order: () => Promise<undefined> } }>();
  const store = {
    register(list: { id: string; platform: string }[]) {
      calls.push(`register ${list.length} ${list[0].platform}`);
      for (const p of list) products.set(p.id, { pricing: { price: "$0.99" }, getOffer: () => ({ order: async () => { calls.push(`order ${p.id}`); return undefined; } }) });
    },
    async initialize(platforms: string[]) { calls.push(`initialize ${platforms.join(",")}`); return []; },
    get: (id: string) => products.get(id),
    when: () => when,
    owned: () => false,
    async restorePurchases() { calls.push("restore"); return undefined; },
    error() {},
  };
  return {
    calls, approved,
    plugin: {
      store,
      Platform: { APPLE_APPSTORE: "ios-appstore", GOOGLE_PLAY: "android-playstore" },
      ProductType: { CONSUMABLE: "consumable", PAID_SUBSCRIPTION: "paid subscription" },
      ErrorCode: { PAYMENT_CANCELLED: 6777006 },
    },
  };
}

beforeEach(() => { vi.useFakeTimers(); reported.length = 0; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("purchase plugin start-up", () => {
  it("doesn't take Cordova's empty placeholder for the plugin", () => {
    expect(pluginReady(undefined)).toBe(false);
    expect(pluginReady({})).toBe(false);
    expect(pluginReady({ store: {} })).toBe(false);
    const { plugin } = realPlugin();
    expect(pluginReady({ ...plugin, Platform: undefined })).toBe(false);
    expect(pluginReady(plugin)).toBe(true);
  });

  it("waits through the placeholder until the real plugin arrives", async () => {
    const win = fakeWindow();
    win.CdvPurchase = {}; // what Cordova's loader puts there first
    let got: unknown = "pending";
    void purchasePlugin(win).then(c => { got = c; });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(got).toBe("pending");
    const { plugin } = realPlugin();
    win.CdvPurchase = plugin;
    await vi.advanceTimersByTimeAsync(100);
    expect(got).toBe(plugin);
    expect(win.document.listeners.get("deviceready")?.size ?? 0).toBe(0);
  });

  it("picks the plugin up right after deviceready", async () => {
    const win = fakeWindow();
    let got: unknown = "pending";
    void purchasePlugin(win).then(c => { got = c; });
    const { plugin } = realPlugin();
    win.CdvPurchase = {};
    win.document.fire("deviceready");
    win.CdvPurchase = plugin; // the plugin's own setTimeout(initCDVPurchase, 0)
    await vi.advanceTimersByTimeAsync(1);
    expect(got).toBe(plugin);
  });

  it("gives up with null (not a crash) when the plugin never finishes", async () => {
    const win = fakeWindow();
    win.CdvPurchase = {};
    let got: unknown = "pending";
    void purchasePlugin(win, 2_000).then(c => { got = c; });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(got).toBeNull();
  });
});

describe("App Store purchases (StoreProvider)", () => {
  it("starts the store once the plugin is really there, and selling works", async () => {
    const win = fakeWindow();
    win.CdvPurchase = {};
    vi.stubGlobal("window", win);
    const prices = vi.fn();
    const pay = choosePayments(prices)!;
    expect(pay.store).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    // The placeholder is not used, and asking for prices meanwhile doesn't crash.
    expect(pay.price!(CRYSTAL_PACKS[0])).toBeNull();
    const { plugin, calls } = realPlugin();
    win.CdvPurchase = plugin;
    await vi.advanceTimersByTimeAsync(100);
    expect(calls[0]).toMatch(/^register \d+ ios-appstore$/); // the crystal packs + Starter Pack
    expect(calls.slice(1)).toEqual(["register 1 ios-appstore", "initialize ios-appstore"]); // VIP
    expect(prices).toHaveBeenCalled();
    expect(pay.price!(CRYSTAL_PACKS[0])).toBe("$0.99");
    expect(await pay.restore!()).toBe("ok");
    expect(reported).toEqual([]);
  });

  it("answers 'error' instead of crashing when the plugin never loads, then recovers on the next tap", async () => {
    const win = fakeWindow();
    win.CdvPurchase = {};
    vi.stubGlobal("window", win);
    const pay = choosePayments()!;
    const first = pay.restore!();
    await vi.advanceTimersByTimeAsync(15_000 + 3_000);
    expect(await first).toBe("error");
    // The plugin turns up late: the next tap starts the store and works.
    const { plugin, calls } = realPlugin();
    win.CdvPurchase = plugin;
    const second = pay.restore!();
    await vi.advanceTimersByTimeAsync(200);
    expect(await second).toBe("ok");
    expect(calls.filter(c => c.startsWith("register"))).toHaveLength(2); // registered once (packs + VIP)
  });

  it("a second tap while a purchase is open joins it instead of ordering again", async () => {
    const win = fakeWindow();
    const { plugin, calls } = realPlugin();
    win.CdvPurchase = plugin;
    vi.stubGlobal("window", win);
    const pay = choosePayments()!;
    await vi.advanceTimersByTimeAsync(10);
    const first = pay.buy(CRYSTAL_PACKS[0], "p1");
    const second = pay.buy(CRYSTAL_PACKS[0], "p1"); // double tap
    const vip = pay.buyVip!(); // another Buy button while the store sheet is up
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls.filter(c => c.startsWith("order"))).toHaveLength(1);
    const results = await Promise.all([first, second, vip]);
    expect(results[1]).toBe(results[0]);
    expect(results[2]).toBe(results[0]);
    // Once it has finished, the next tap orders again.
    const third = pay.buy(CRYSTAL_PACKS[0], "p1");
    await vi.advanceTimersByTimeAsync(120_000);
    await third;
    expect(calls.filter(c => c.startsWith("order"))).toHaveLength(2);
  });

  it("reports (instead of throwing) when the store fails to start", async () => {
    const win = fakeWindow();
    const { plugin } = realPlugin();
    plugin.store.initialize = async () => { throw new Error("no StoreKit"); };
    win.CdvPurchase = plugin;
    vi.stubGlobal("window", win);
    const pay = choosePayments()!;
    await vi.advanceTimersByTimeAsync(10);
    expect(reported.map(e => (e as Error).message)).toEqual(["no StoreKit"]);
    expect(pay.price!(CRYSTAL_PACKS[0])).toBeNull();
  });
});
