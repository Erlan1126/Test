// App Store product ids are unique across the whole Apple developer account, so the two games
// can't share them. The Skyrise App Store app already has the plain ids (checked in App Store
// Connect on 2026-12-05: crystals_200, _1250, _2600, _8000, _14000, crystals_650, starter_pack,
// and skyrise_vip_monthly in the "Skyrise VIP" group). Buildaroo takes "buildaroo."-prefixed ids.
import { describe, expect, it, vi } from "vitest";

describe("store product ids, Skyrise edition", () => {
  it("asks the App Store for exactly the products in the Skyrise app, and maps them back", async () => {
    vi.resetModules();
    vi.doMock("../src/edition", async orig => ({ ...(await orig<typeof import("../src/edition")>()), EDITION: "skyrise", HAS_CITY: false }));
    const m = await import("../src/monetization");
    const inAppStoreConnect = ["crystals_200", "crystals_1250", "crystals_2600", "crystals_8000", "crystals_14000", "crystals_650", "starter_pack"];
    for (const id of inAppStoreConnect) {
      expect(m.storeId(id, "ios")).toBe(id);
      expect(m.packForStoreId(id, "ios")).toBe(id);
    }
    expect(m.storeId("vip", "ios")).toBe("skyrise_vip_monthly");
    expect(m.packForStoreId("skyrise_vip_monthly", "ios")).toBe("vip");
    // Google Play ids are per app.
    expect(m.storeId("crystals_200", "android")).toBe("crystals_200");
    expect(m.storeId("vip", "android")).toBe("vip_monthly");
    vi.doUnmock("../src/edition");
  });
});

describe("store product ids, Buildaroo", () => {
  it("asks the App Store for buildaroo.-prefixed ids (Skyrise owns the plain ones) and maps them back", async () => {
    vi.resetModules();
    const m = await import("../src/monetization");
    expect(m.storeId("crystals_200", "ios")).toBe("buildaroo.crystals_200");
    expect(m.storeId("starter_pack", "ios")).toBe("buildaroo.starter_pack");
    expect(m.storeId("vip", "ios")).toBe("buildaroo.vip_monthly");
    expect(m.packForStoreId("buildaroo.crystals_200", "ios")).toBe("crystals_200");
    expect(m.packForStoreId("buildaroo.vip_monthly", "ios")).toBe("vip");
    // Skyrise's App Store ids are not Buildaroo's.
    expect(m.packForStoreId("crystals_200", "ios")).toBeNull();
    // Google Play ids are per app: the same as Skyrise's.
    expect(m.storeId("crystals_200", "android")).toBe("crystals_200");
    expect(m.storeId("vip", "android")).toBe("vip_monthly");
  });
});
