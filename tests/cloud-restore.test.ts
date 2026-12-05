// Moving a player's progress to a new phone: the cloud backup, the server's answer to a
// recovery code, and the save the game switches to. If any of this breaks, a player who
// changes phones loses their towers, their town and the crystals they paid for.
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyCloudRestore, backupData } from "../src/logic/cloud-restore";
import { defaultSave, normalize } from "../src/logic/save";
import { PRODUCTS } from "../src/data/premium";
import { Online } from "../src/online";

const TOKEN_OLD = "a".repeat(48), TOKEN_NEW = "b".repeat(48);

/** A player well into the game, on their old phone. */
function playedSave() {
  const s = defaultSave();
  s.playerId = "old-phone-player";
  s.onlineToken = TOKEN_OLD;
  s.recoveryCode = "WRXNGCADE234";
  s.crystals = 1234;
  s.crystalTx = ["ios-tx-1", "ios-tx-2"];
  s.purchases = [PRODUCTS[0].id];
  s.profile.towers = 12;
  s.profile.level = 9;
  s.tycoon.lifetime = 987654;
  s.vip.until = 4_000_000_000_000;
  const saved = normalize(JSON.parse(JSON.stringify(s)));
  // Two towers played offline, not sent yet (set after loading: they're only kept on the device).
  saved.pendingRuns = [
    { v: 1, mode: "classic", seed: 7, week: 3, day: 0, boosts: { rewind: true, gold: false } },
    { v: 1, mode: "classic", seed: 8, week: 3, day: 0, boosts: { rewind: false, gold: true } },
  ];
  return saved;
}

describe("cloud backup", () => {
  it("never sends the device's sign-in token or its unsent towers", () => {
    const sent = JSON.parse(backupData(playedSave()));
    expect(sent.onlineToken).toBe("");
    expect(sent.pendingRuns).toEqual([]);
  });

  it("sends the boosts the unsent towers used, so the server knows they were the player's own", () => {
    const sent = JSON.parse(backupData(playedSave()));
    expect(sent.queuedBoosts).toEqual({ rewind: ["3:7"], gold: ["3:8"] });
  });
});

describe("restoring on a new phone", () => {
  it("brings back everything: towers, town, crystals, paid transactions, purchases, VIP", () => {
    const old = playedSave();
    const newPhone = defaultSave();
    const back = applyCloudRestore(newPhone, { player: old.playerId, token: TOKEN_NEW, data: backupData(old) }, "WRXNGCADE234");
    expect(back.crystals).toBe(1234);
    // Paid transactions come back too, so a store re-delivering one can't pay it twice.
    expect(back.crystalTx).toEqual(["ios-tx-1", "ios-tx-2"]);
    expect(back.purchases).toEqual([PRODUCTS[0].id]);
    expect(back.profile.towers).toBe(12);
    expect(back.profile.level).toBe(9);
    expect(back.tycoon.lifetime).toBe(987654);
    expect(back.vip.until).toBe(4_000_000_000_000);
  });

  it("takes the restored identity and the new token, and starts with no unsent towers", () => {
    const old = playedSave();
    const back = applyCloudRestore(defaultSave(), { player: "old-phone-player", token: TOKEN_NEW, data: backupData(old) }, "WRXNGCADE234");
    expect(back.playerId).toBe("old-phone-player");
    expect(back.onlineToken).toBe(TOKEN_NEW);
    expect(back.recoveryCode).toBe("WRXNGCADE234");
    expect(back.pendingRuns).toEqual([]);
  });

  it("with no backup on the server, keeps this phone's progress under the restored identity", () => {
    const here = playedSave();
    const back = applyCloudRestore(here, { player: "someone", token: TOKEN_NEW, data: null }, "WRXNGCADE234");
    expect(back.crystals).toBe(1234);
    expect(back.playerId).toBe("someone");
    expect(back.pendingRuns).toEqual([]);
  });

  it("a broken backup never wipes this phone's progress", () => {
    const here = playedSave();
    const back = applyCloudRestore(here, { player: "someone", token: TOKEN_NEW, data: '{"v":2,"crystals":12' }, "WRXNGCADE234");
    expect(back.crystals).toBe(1234);
    expect(back.profile.towers).toBe(12);
  });

  it("a backup with nonsense in it loads as a valid save instead of crashing", () => {
    for (const data of ["null", "[]", "42", '"text"', '{"crystals":"lots","profile":null,"tycoon":[]}']) {
      const back = applyCloudRestore(defaultSave(), { player: "p", token: TOKEN_NEW, data }, "WRXNGCADE234");
      expect(back.crystals).toBeGreaterThanOrEqual(0);
      expect(back.playerId).toBe("p");
    }
  });
});

describe("asking the server for a recovery code", () => {
  afterEach(() => vi.unstubAllGlobals());

  function online() {
    const o = new Online();
    o.kind = "global";
    return o;
  }
  const answer = (status: number, body: unknown = {}) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("a wrong code says 'bad'", async () => {
    answer(404); expect(await online().restore("WRONGCODE234")).toBe("bad");
    answer(400); expect(await online().restore("x")).toBe("bad");
  });

  it("a server problem or no network says 'offline' (never 'bad', which would blame the code)", async () => {
    answer(500); expect(await online().restore("WRXNGCADE234")).toBe("offline");
    answer(429); expect(await online().restore("WRXNGCADE234")).toBe("offline");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    expect(await online().restore("WRXNGCADE234")).toBe("offline");
  });

  it("a good code returns the player, a new token and the backup", async () => {
    answer(200, { player: "old-phone-player", token: TOKEN_NEW, data: "{}" });
    expect(await online().restore("WRXNGCADE234")).toEqual({ player: "old-phone-player", token: TOKEN_NEW, data: "{}" });
  });

  it("without the worldwide server it doesn't try", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const o = new Online();
    expect(await o.restore("WRXNGCADE234")).toBe("offline");
    expect(f).not.toHaveBeenCalled();
  });
});
