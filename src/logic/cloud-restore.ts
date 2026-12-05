// Cloud backup and "restore with recovery code": the two halves of moving a player's
// progress to a new phone. Kept here (not in app.ts / online.ts) so they can be tested.
import type { RunRecord } from "./replay";
import { normalize, type SaveData } from "./save";

/** What the server keeps as the player's backup. The token and the queue of unsent towers
 *  stay on this device (a restore makes new ones); the boosts those queued towers used go
 *  along, so the server can tell they were the player's own. */
export function backupData(save: SaveData): string {
  const queued = { rewind: [] as string[], gold: [] as string[] };
  for (const r of save.pendingRuns as RunRecord[]) {
    if (r.boosts?.rewind) queued.rewind.push(`${r.week}:${r.seed}`);
    if (r.boosts?.gold) queued.gold.push(`${r.week}:${r.seed}`);
  }
  return JSON.stringify({ ...save, onlineToken: "", pendingRuns: [], queuedBoosts: queued });
}

/** The save to use after a restore. `data` is the server's backup (null when the player
 *  never backed up: this device's progress stays, under the restored identity). A broken
 *  backup also keeps this device's progress instead of wiping it. */
export function applyCloudRestore(
  current: SaveData,
  r: { player: string; token: string; data: string | null },
  code: string,
): SaveData {
  let restored: SaveData = current;
  if (r.data) { try { restored = normalize(JSON.parse(r.data)); } catch { /* keep this device's save */ } }
  restored.playerId = r.player;
  restored.onlineToken = r.token;
  restored.recoveryCode = code;
  restored.pendingRuns = [];
  return restored;
}
