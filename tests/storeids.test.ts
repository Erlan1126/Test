import { describe, expect, it, vi } from "vitest";

describe("store product ids, Buildaroo (full edition)", () => {
  it("uses the ids in STORE_IDS on both stores", async () => {
    vi.resetModules();
    const m = await import("../src/monetization");
    expect(m.storeId("crystals_200", "ios")).toBe("crystals_200");
    expect(m.storeId("crystals_200", "android")).toBe("crystals_200");
    expect(m.storeId("vip", "ios")).toBe("skyrise_vip_monthly");
    expect(m.storeId("vip", "android")).toBe("vip_monthly");
    expect(m.packForStoreId("skyrise_vip_monthly", "ios")).toBe("vip");
    expect(m.packForStoreId("crystals_200", "ios")).toBe("crystals_200");
  });
});

describe("store product ids, Skyrise edition", () => {
  it("asks the App Store for skyrise.-prefixed ids and maps them back", async () => {
    vi.resetModules();
    vi.doMock("../src/edition", async orig => ({ ...(await orig<typeof import("../src/edition")>()), EDITION: "skyrise", HAS_CITY: false }));
    const m = await import("../src/monetization");
    expect(m.storeId("crystals_200", "ios")).toBe("skyrise.crystals_200");
    expect(m.storeId("starter_pack", "ios")).toBe("skyrise.starter_pack");
    expect(m.storeId("vip", "ios")).toBe("skyrise.vip_monthly");
    expect(m.packForStoreId("skyrise.crystals_200", "ios")).toBe("crystals_200");
    expect(m.packForStoreId("skyrise.vip_monthly", "ios")).toBe("vip");
    // Buildaroo's App Store ids are not Skyrise's.
    expect(m.packForStoreId("crystals_200", "ios")).toBeNull();
    // Google Play ids are per app: the same as Buildaroo's.
    expect(m.storeId("crystals_200", "android")).toBe("crystals_200");
    expect(m.storeId("vip", "android")).toBe("vip_monthly");
    vi.doUnmock("../src/edition");
  });
});
