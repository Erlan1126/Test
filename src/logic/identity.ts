// The town's identity: what kind of city the mayor makes it. At City Hall level 3 (gates.ts
// GATE_HALL.identity) the player picks a direction, Tourist Town, Tech City or Cozy Village,
// and at City Hall 5 and 7 a specialty that deepens it or mixes in a little of another
// direction (two options each: a small branching tree, 3 × 2 × 2 = 12 different towns).
//
// Each choice changes what's worth building (logic/lotroles.ts asks idFx for the homes', the
// parks' and the shops' boosts, the landmarks' and the district projects'), which businesses
// earn more (logic/tycoon.ts bizMult), how big the tips are and how often visitors come, and
// how the town looks (render3d/identity3d.ts: its colours, flags, a sign on the City Hall
// square, the shops' style) and what it's called ("Pipton, the Cozy Village").
//
// The three paths are about equal in power (scripts/identity-sim.ts runs the pacing model
// with each). The player can change direction later: free once a few days have passed, else
// for a few crystals. Pure: no DOM, no three.js.
import { HAS_CITY } from "../edition";
import type { SaveData } from "./save";
import { hallLevel } from "./tycoon";
import { GATE_HALL, gateOpen } from "./gates";
import { PROJ_EFFECT, PROJ_KINDS, projLevel, type ProjState } from "./dprojects";
import type { CityDistrict } from "../render3d/citydistricts";

export type IdentityId = "tourist" | "tech" | "cozy";
export const IDENTITIES: IdentityId[] = ["tourist", "cozy", "tech"];

/** What a choice does. Every number is "+this much" (0.2 = +20%). */
export interface IdFx {
  /** These businesses earn more. */
  biz?: { ids: string[]; pct: number };
  /** Every business earns more. */
  all?: number;
  /** Lot homes pay more rent. */
  home?: number;
  /** The player's parks raise their homes' rent more (and the cap on it). */
  park?: number;
  /** The player's shops on lots earn more. */
  shop?: number;
  /** Tips (golden customers, VIPs, happy customers) are bigger. */
  tips?: number;
  /** Visitors come this much more often (0.15: the wait is 15% shorter). */
  visits?: number;
  /** The quarters' landmarks help more. */
  landmark?: number;
  /** District projects of this kind do more (logic/dprojects.ts). */
  proj?: { kind: "tram" | "market" | "school"; pct: number };
}

export interface IdOption {
  id: string;
  icon: string;
  name: string;
  /** One plain line of what it does (shown under its name). */
  text: string;
  fx: IdFx;
  /** The other direction it mixes in ("" when it deepens its own). */
  mix?: IdentityId;
}

export interface Identity extends IdOption {
  id: IdentityId;
  /** The town's title: "{city}, the Cozy Village". */
  title: string;
  /** The town's colours: main, second, light (flags, banners, the sign, the shops). */
  colors: [string, string, string];
  /** Its specialties: at City Hall 5, then at City Hall 7. */
  spec: [IdOption[], IdOption[]];
}

const COZY_BIZ = ["coffee", "flowers", "bakery"], STAY_BIZ = ["cinema", "hotel", "casino"], BIG_BIZ = ["mall", "airport", "spaceport"];

export const IDENTITY: Record<IdentityId, Identity> = {
  tourist: {
    id: "tourist", icon: "🎡", name: "Tourist Town", title: "the Tourist Town", colors: ["#ff6b5a", "#ffc83a", "#fff1d6"],
    text: "Visitors come more often and tip more. Landmarks and hotels earn more.",
    fx: { tips: 0.3, visits: 0.15, landmark: 0.05, biz: { ids: STAY_BIZ, pct: 0.12 }, proj: { kind: "school", pct: 0.5 } },
    spec: [
      [
        { id: "hotels", icon: "🏨", name: "Hotel Strip", text: "Big hotels and shows line the main street.", fx: { biz: { ids: STAY_BIZ, pct: 0.12 } } },
        { id: "festival", icon: "🎉", name: "Festival Town", text: "Something is always on: crowds, music and big tips.", fx: { tips: 0.25, visits: 0.1, all: 0.02 } },
      ],
      [
        { id: "resort", icon: "🏖️", name: "Seaside Resort", text: "Resort gardens by the sea: a cozy touch.", fx: { park: 0.3, home: 0.06 }, mix: "cozy" },
        { id: "expo", icon: "🏛️", name: "Expo City", text: "A glass expo hall for the crowds: a tech touch.", fx: { shop: 0.3, landmark: 0.05 }, mix: "tech" },
      ],
    ],
  },
  cozy: {
    id: "cozy", icon: "🌻", name: "Cozy Village", title: "the Cozy Village", colors: ["#3fae5a", "#ffd25a", "#f3fbe6"],
    text: "Parks raise rent more, homes pay more, and the little shops earn more.",
    fx: { park: 0.5, home: 0.1, biz: { ids: COZY_BIZ, pct: 0.08 }, proj: { kind: "tram", pct: 0.5 } },
    spec: [
      [
        { id: "flowers", icon: "🌷", name: "Flower Town", text: "Flowers on every corner and the finest parks around.", fx: { park: 0.4, all: 0.02 } },
        { id: "family", icon: "🏡", name: "Family Town", text: "Homes full of families who love it here.", fx: { home: 0.12 } },
      ],
      [
        { id: "garden", icon: "🎪", name: "Garden Resort", text: "Visitors come to see your gardens: a tourist touch.", fx: { tips: 0.3, visits: 0.1, all: 0.02 }, mix: "tourist" },
        { id: "maker", icon: "🛠️", name: "Maker Village", text: "Workshops and little makers: a tech touch.", fx: { shop: 0.35, all: 0.02 }, mix: "tech" },
      ],
    ],
  },
  tech: {
    id: "tech", icon: "💡", name: "Tech City", title: "the Tech City", colors: ["#2f7bff", "#35d6c8", "#e6f1ff"],
    text: "Shops and offices grow taller and earn more. Big businesses earn more.",
    fx: { shop: 0.4, biz: { ids: BIG_BIZ, pct: 0.12 }, proj: { kind: "market", pct: 0.5 }, all: 0.03 },
    spec: [
      [
        { id: "startup", icon: "🚀", name: "Startup Row", text: "Little shops grow into busy startups.", fx: { shop: 0.35, all: 0.01 } },
        { id: "towers", icon: "🏙️", name: "Skyscraper District", text: "The big businesses build up and up.", fx: { biz: { ids: BIG_BIZ, pct: 0.12 } } },
      ],
      [
        { id: "suburbs", icon: "🏘️", name: "Smart Suburbs", text: "Green streets for the people who work here: a cozy touch.", fx: { home: 0.1, park: 0.25 }, mix: "cozy" },
        { id: "convention", icon: "🎤", name: "Convention Center", text: "Conferences bring crowds and big tips: a tourist touch.", fx: { tips: 0.3, visits: 0.1, all: 0.02 }, mix: "tourist" },
      ],
    ],
  },
};

/** The City Hall levels of the two specialties. */
export const SPEC_HALL = [5, 7] as const;
/** Changing direction: free once this long has passed since the last choice, else crystals. */
export const CHANGE_FREE_MS = 3 * 864e5, CHANGE_CRYSTALS = 40;

/** Saved: the direction, the specialties picked (option ids, by slot), when it was last chosen. */
export interface IdentityState { id: IdentityId; spec: string[]; at: number; changes?: number }

export const identityOf = (s: Pick<SaveData, "identity">): Identity | null => (s.identity ? IDENTITY[s.identity.id] ?? null : null);

/** The specialties picked (in order), as options. */
export function specsOf(s: Pick<SaveData, "identity">): IdOption[] {
  const me = identityOf(s);
  if (!me || !s.identity) return [];
  return s.identity.spec.map((id, k) => me.spec[k]?.find(o => o.id === id)).filter((o): o is IdOption => !!o);
}

/** Every effect the town's identity has now, added up. */
export function idFx(s: Pick<SaveData, "identity">): Required<Omit<IdFx, "biz" | "proj">> & { biz: Record<string, number>; proj: Record<string, number> } {
  const out = { all: 0, home: 0, park: 0, shop: 0, tips: 0, visits: 0, landmark: 0, biz: {} as Record<string, number>, proj: {} as Record<string, number> };
  const me = identityOf(s);
  if (!HAS_CITY || !me) return out;
  for (const f of [me.fx, ...specsOf(s).map(o => o.fx)]) {
    out.all += f.all ?? 0; out.home += f.home ?? 0; out.park += f.park ?? 0; out.shop += f.shop ?? 0;
    out.tips += f.tips ?? 0; out.visits += f.visits ?? 0; out.landmark += f.landmark ?? 0;
    if (f.biz) for (const id of f.biz.ids) out.biz[id] = (out.biz[id] ?? 0) + f.biz.pct;
    if (f.proj) out.proj[f.proj.kind] = (out.proj[f.proj.kind] ?? 0) + f.proj.pct;
  }
  return out;
}

// (Asked for many times a second by the earnings: a tiny cache on the state object.)
const fxCache = new WeakMap<object, { k: string; fx: ReturnType<typeof idFx> }>();
function fx(s: Pick<SaveData, "identity">): ReturnType<typeof idFx> {
  const st = s.identity;
  if (!st) return idFx(s);
  const k = `${st.id}|${st.spec.join(",")}`, hit = fxCache.get(st);
  if (hit && hit.k === k) return hit.fx;
  const v = idFx(s);
  fxCache.set(st, { k, fx: v });
  return v;
}

/** What the identity multiplies one business by. */
export const identityBizMult = (s: SaveData, id: string): number => (s.identity ? 1 + (fx(s).biz[id] ?? 0) : 1);
/** What it multiplies every business by. */
export const identityAllMult = (s: SaveData): number => (s.identity ? 1 + fx(s).all : 1);
/** What it multiplies tips by. */
export const identityTipMult = (s: SaveData): number => (s.identity ? 1 + fx(s).tips : 1);
/** The wait between visitors, times this. */
export const identityVisitMult = (s: SaveData): number => (s.identity ? Math.max(0.6, 1 - fx(s).visits) : 1);
/** The boosts the town model needs (logic/lotroles.ts): undefined without an identity. */
export function identityModelFx(s: SaveData): { home: number; park: number; shop: number; landmark: number; proj: Record<string, number> } | undefined {
  if (!s.identity) return undefined;
  const f = fx(s);
  return { home: f.home, park: f.park, shop: f.shop, landmark: f.landmark, proj: f.proj };
}
/** A number that changes whenever the identity does (for the town model's fingerprint). */
export function identityHash(s: Pick<SaveData, "identity">): number {
  const st = s.identity;
  if (!st) return 0;
  let h = IDENTITIES.indexOf(st.id) + 1;
  for (const id of st.spec) for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0;
  return h;
}

/** Is the choice open (City Hall level 3: gates.ts GATE_HALL.identity)? */
export const identityOpen = (s: SaveData): boolean => HAS_CITY && gateOpen(s, "identity");
export const identityHall = (): number => GATE_HALL.identity;

/** What's waiting to be chosen now: the direction, or the specialty for City Hall 5 or 7
 *  (slot 0 or 1). Null when there's nothing to choose. */
export function identityDue(s: SaveData): { kind: "dir" } | { kind: "spec"; slot: 0 | 1; level: number } | null {
  if (!identityOpen(s)) return null;
  if (!s.identity) return { kind: "dir" };
  const h = hallLevel(s);
  for (const slot of [0, 1] as const) if (h >= SPEC_HALL[slot] && !s.identity.spec[slot]) return { kind: "spec", slot, level: SPEC_HALL[slot] };
  return null;
}

/** What changing direction costs now (0: free). */
export function changePrice(s: SaveData, now = Date.now()): number {
  if (!s.identity) return 0;
  return now - s.identity.at >= CHANGE_FREE_MS ? 0 : CHANGE_CRYSTALS;
}

/** Picks (or changes) the town's direction. A change pays changePrice and starts the
 *  specialties over (the new direction's are offered next). */
export function chooseIdentity(s: SaveData, id: IdentityId, now = Date.now()): "ok" | "same" | "locked" | "crystals" {
  if (!identityOpen(s) || !IDENTITY[id]) return "locked";
  if (s.identity?.id === id) return "same";
  if (s.identity) {
    const price = changePrice(s, now);
    if (s.crystals < price) return "crystals";
    s.crystals -= price;
  }
  s.identity = { id, spec: [], at: now, ...(s.identity ? { changes: (s.identity.changes ?? 0) + 1 } : {}) };
  return "ok";
}

/** Picks the specialty for slot 0 (City Hall 5) or 1 (City Hall 7). */
export function chooseSpec(s: SaveData, slot: 0 | 1, optionId: string): boolean {
  const me = identityOf(s);
  if (!me || !s.identity || hallLevel(s) < SPEC_HALL[slot] || s.identity.spec[slot]) return false;
  if (slot === 1 && !s.identity.spec[0]) return false;
  if (!me.spec[slot].some(o => o.id === optionId)) return false;
  s.identity.spec[slot] = optionId;
  return true;
}

/** The town's colours ("" ids for none). */
export const identityColors = (s: Pick<SaveData, "identity">): [string, string, string] | null => identityOf(s)?.colors ?? null;

/** What the 3D town needs: the direction, its colours, and the mixed-in direction (if any). */
export interface IdentityLook { id: IdentityId; colors: [string, string, string]; spec: string[]; mix: IdentityId | "" }
export function identityLook(s: Pick<SaveData, "identity">): IdentityLook | null {
  const me = identityOf(s);
  if (!me || !s.identity || !HAS_CITY) return null;
  return { id: me.id, colors: me.colors, spec: [...s.identity.spec], mix: specsOf(s).find(o => o.mix)?.mix ?? "" };
}

export function normalizeIdentity(v: unknown): IdentityState | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== "string" || !(o.id in IDENTITY)) return undefined;
  const id = o.id as IdentityId, me = IDENTITY[id];
  const spec: string[] = [];
  const raw = Array.isArray(o.spec) ? o.spec : [];
  for (let k = 0; k < 2; k++) {
    const x = raw[k];
    if (typeof x === "string" && me.spec[k].some(p => p.id === x)) spec.push(x);
    else break;
  }
  const at = typeof o.at === "number" && Number.isFinite(o.at) && o.at > 0 ? Math.min(o.at, 1e15) : 0;
  const changes = Number.isInteger(o.changes) && (o.changes as number) > 0 ? Math.min(9999, o.changes as number) : 0;
  return { id, spec, at, ...(changes ? { changes } : {}) };
}

/** A quarter's district projects with the identity's favourite kind doing more (as
 *  logic/dprojects.ts projBoost, each kind times 1 + `mult[kind]`). */
export function idProjBoost(st: ProjState | undefined, q: CityDistrict | "", mult: Record<string, number>): { home: number; shop: number } {
  const out = { home: 0, shop: 0 };
  if (!q || !st) return out;
  for (const k of PROJ_KINDS) {
    const lv = projLevel(st, q, k), m = 1 + (mult[k] ?? 0);
    out.home += PROJ_EFFECT[k].home * lv * m;
    out.shop += PROJ_EFFECT[k].shop * lv * m;
  }
  return out;
}
