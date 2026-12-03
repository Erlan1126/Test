// The daily town request as it's saved (logic/townrequest.ts draws and checks it). Kept apart,
// with nothing but the business list, so the save can read it without the town's logic.
import { BUSINESSES } from "../data/tycoon";

export type RequestKind = "rush" | "park" | "shop" | "home" | "project" | "earn";
export const REQUEST_KINDS: RequestKind[] = ["rush", "park", "shop", "home", "project", "earn"];

export interface TownRequest {
  /** The local day it's for ("2026-12-3"). */
  day: string;
  kind: RequestKind;
  /** rush: the business. */
  who?: string;
  /** How many (homes, park neighbours, levels, cash). */
  need: number;
  /** The count when it was drawn (progress is from here). */
  base: number;
  /** Crystals it pays (0 for the rush, which pays a boost). */
  crystals: number;
  /** Done and paid. */
  claimed?: boolean;
}

export function normalizeTownRequest(v: unknown): TownRequest | undefined {
  if (!v || typeof v !== "object") return undefined;
  const r = v as Record<string, unknown>;
  if (typeof r.day !== "string" || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(r.day) || !REQUEST_KINDS.includes(r.kind as RequestKind)) return undefined;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);
  const who = typeof r.who === "string" && BUSINESSES.some(b => b.id === r.who) ? r.who : undefined;
  if (r.kind === "rush" && !who) return undefined;
  return { day: r.day, kind: r.kind as RequestKind, ...(who ? { who } : {}), need: Math.max(1, num(r.need)), base: num(r.base), crystals: Math.min(50, Math.floor(num(r.crystals))), ...(r.claimed === true ? { claimed: true } : {}) };
}
