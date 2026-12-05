// What every building is for, in words: the lot chooser's three role tiles (homes, a park, a
// shop) with the numbers for that exact lot, and the purpose line on every card: the player's
// lots, the neighborhoods' homes, the districts' buildings, the town's parks, its landmarks,
// the Rainbow Tower, the rank landmarks and the City Hall. The numbers come from
// logic/purpose.ts and logic/lotroles.ts.
import { t } from "../i18n";
import { BUSINESSES, coins } from "../data/tycoon";
import { LAND, LAND_BONUS } from "../data/land";
import { PROP_BONUS } from "../data/props";
import { RANK_BONUS } from "../data/ranks";
import { districtAt, type CityDistrict } from "../render3d/citydistricts";
import type { SaveData } from "../logic/save";
import { hallLevel, LIGHTHOUSE_TIPS, townRank } from "../logic/tycoon";
import { lotsFor } from "../logic/props";
import { CITY_PARK_RENT, LANDMARK_BOOST, PARK_VISIT, ROLE_RANGE, SHOP_NEED, cellOf, homesNear, townModel, type LotRole } from "../logic/lotroles";
import { buildingPurpose, lotPreview, type BizGain, type RolePreview } from "../logic/purpose";
import { esc } from "./dom";
import { idRoleTag } from "./identityui";
import { capHallNeed, capOf, capRoom, capUsed } from "../logic/caps";
import { BUILD_CATS, CAT_NAME, capFor } from "../data/townhall";

const pct = (x: number) => `+${Math.round(x * 100)}%`;
const bizName = (id: string) => t(BUSINESSES.find(b => b.id === id)?.name ?? id);
export const QUARTER_NAME: Record<CityDistrict, string> = { grove: "Maple Grove", seafront: "Seafront", midtown: "Midtown", arts: "Arts Quarter" };
export const quarterName = (q: CityDistrict | ""): string => (q ? t(QUARTER_NAME[q]) : t("the edge of town"));

/** "+3% to Cloud Bakery", "+6% to Coffee Cart & Cloud Bakery", "+3% to 3 businesses". */
export function bizList(gains: BizGain[]): string {
  if (!gains.length) return "";
  const top = Math.max(...gains.map(g => g.pct));
  if (gains.length === 1) return t("{pct} to {name}", { pct: pct(gains[0].pct), name: bizName(gains[0].id) });
  if (gains.length === 2) return t("{pct} to {a} & {b}", { pct: pct(top), a: bizName(gains[0].id), b: bizName(gains[1].id) });
  return t("{pct} to {n} businesses", { pct: pct(top), n: gains.length });
}

export const ROLE_ICON: Record<LotRole, string> = { home: "🏡", park: "🌳", shop: "🏪" };
export const ROLE_NAME: Record<LotRole, string> = { home: "Homes", park: "Park", shop: "Shop" };
const BUILD_LABEL: Record<LotRole, string> = { home: "Build homes", park: "Build a park", shop: "Build a shop" };
export const buildLabel = (r: LotRole): string => t(BUILD_LABEL[r]);

/** A little picture of each role (the tile's preview). */
export const ROLE_ART: Record<LotRole, string> = {
  home: `<svg viewBox="0 0 58 40" aria-hidden="true"><ellipse cx="29" cy="36" rx="27" ry="4" fill="#cfe9b8"/><path d="M6 34V20l9-7 9 7v14z" fill="#ffd8a8"/><path d="M4 21l11-9 11 9" fill="none" stroke="#e0533a" stroke-width="3.2" stroke-linejoin="round"/><rect x="12" y="25" width="6" height="9" rx="1" fill="#8a5a3a"/><path d="M28 34V16l11-8 11 8v18z" fill="#bfe3ff"/><path d="M26 17l13-10 13 10" fill="none" stroke="#5a6fd0" stroke-width="3.2" stroke-linejoin="round"/><rect x="32" y="19" width="5" height="5" rx="1" fill="#fff"/><rect x="41" y="19" width="5" height="5" rx="1" fill="#fff"/><rect x="36" y="26" width="6" height="8" rx="1" fill="#5a3a2a"/></svg>`,
  park: `<svg viewBox="0 0 58 40" aria-hidden="true"><ellipse cx="29" cy="35" rx="27" ry="5" fill="#9fdc8a"/><rect x="13" y="20" width="3" height="13" fill="#8a5a3a"/><circle cx="14.5" cy="15" r="9" fill="#3fae5a"/><circle cx="20" cy="19" r="6" fill="#57c46d"/><rect x="40" y="23" width="2.5" height="10" fill="#8a5a3a"/><circle cx="41" cy="19" r="7" fill="#2f9a4c"/><rect x="25" y="28" width="11" height="2.4" rx="1" fill="#b07a4a"/><rect x="25" y="24.5" width="11" height="2" rx="1" fill="#b07a4a"/><rect x="26" y="30" width="1.6" height="4" fill="#555"/><rect x="33.4" y="30" width="1.6" height="4" fill="#555"/><circle cx="48" cy="33" r="2" fill="#ff7aa8"/><circle cx="8" cy="34" r="2" fill="#ffd23a"/></svg>`,
  shop: `<svg viewBox="0 0 58 40" aria-hidden="true"><ellipse cx="29" cy="36" rx="27" ry="4" fill="#d6dbe8"/><rect x="11" y="14" width="36" height="21" rx="2" fill="#fff3df"/><path d="M9 14h40l-2 7H11z" fill="#2f7bff"/><path d="M15 14l-1 7M23 14v7M31 14v7M39 14l1 7" stroke="#fff" stroke-width="3"/><rect x="15" y="24" width="12" height="8" rx="1" fill="#9fd8ff"/><rect x="32" y="24" width="9" height="11" rx="1" fill="#5a3a2a"/><rect x="17" y="6" width="24" height="7" rx="3" fill="#ffd23a"/><circle cx="29" cy="9.5" r="2" fill="#e0533a"/></svg>`,
};

/** The tile's short number line for a role on this lot. */
function tileSub(r: RolePreview): string {
  if (r.role === "home") return r.biz.length ? bizList(r.biz) : r.shops.length ? t("Customers for your shop") : t("{n} people move in", { n: r.people });
  if (r.role === "park") return r.homes.length ? t("{pct} rent · {n} homes", { pct: pct(r.rentPct), n: r.homes.length }) : t("No homes nearby yet");
  return r.need ? t("{n}/s · needs {m} more homes", { n: coins(r.cash), m: r.need }) : t("{n}/s at full strength", { n: coins(r.cash) });
}

/** The one-line effect for the role picked on this lot (under the tiles). */
function roleLine(r: RolePreview): string {
  if (r.role === "home") {
    const where = r.biz.length ? t("They shop at the businesses within {r} blocks: {list}.", { r: ROLE_RANGE, list: bizList(r.biz) })
      : r.shops.length ? t("They shop at your shop next door: it runs closer to full strength.")
      : t("No business within {r} blocks yet: a shop beside them would earn more.", { r: ROLE_RANGE });
    return `<b>${esc(t("Homes"))}:</b> ${esc(t("{n} people move in and pay rent as the homes grow.", { n: r.people }))} ${esc(where)}`;
  }
  if (r.role === "park") return r.homes.length
    ? `<b>${esc(t("Park"))}:</b> ${esc(t("The {n} homes within {r} blocks pay {pct} rent (+{cash}/s), and visitors come a little more often.", { n: r.homes.length, r: ROLE_RANGE, pct: pct(r.rentPct), cash: coins(r.cash) }))}`
    : `<b>${esc(t("Park"))}:</b> ${esc(t("No homes within {r} blocks yet. Homes built beside it will pay more rent.", { r: ROLE_RANGE }))}`;
  return `<b>${esc(t("Shop"))}:</b> ${esc(t("A small business of its own: +{cash}/s at full strength, with {n} homes nearby as customers.", { cash: coins(r.need ? r.cash / shopFrac(r.have) : r.cash), n: SHOP_NEED }))}`;
}
const shopFrac = (have: number) => 0.25 + 0.75 * Math.min(1, have / SHOP_NEED);

/** The best role for this lot (a gentle hint): a shop with its customers, a park among homes, else homes. */
export function bestRole(p: Record<LotRole, RolePreview>, s?: SaveData): LotRole {
  // (Only a kind there's room for under City Hall's limits.)
  if (s) {
    const ok = (r: LotRole) => capRoom(s, r);
    if (!p.shop.need && ok("shop")) return "shop";
    if (p.park.homes.length >= 3 && !p.home.biz.length && ok("park")) return "park";
    return ok("home") ? "home" : ok("park") ? "park" : ok("shop") ? "shop" : "home";
  }
  if (!p.shop.need) return "shop";
  if (p.park.homes.length >= 3 && !p.home.biz.length) return "park";
  return "home";
}

/** The lot chooser on an empty lot's card: three role tiles with this lot's numbers, and the
 *  picked role's line. `sel`: the role picked. */
export function roleTiles(s: SaveData, key: string, sel: LotRole): string {
  const p = lotPreview(s, key), best = bestRole(p, s);
  // (Each kind has a City Hall limit: a full one says when the next fits, instead of its numbers.)
  const tiles = (["home", "park", "shop"] as LotRole[]).map(r => {
    const room = capRoom(s, r), cnt = `${capUsed(s, r)}/${capOf(s, r)}`;
    return `<button type="button" class="lr-tile ${r}${room ? "" : " full"}" data-card="role" data-role="${r}" aria-pressed="${r === sel}">
      ${r === best && room ? `<i class="lr-best">${esc(t("Best"))}</i>` : ""}${idRoleTag(s, r)}<i class="lr-cnt">${esc(cnt)}</i>${ROLE_ART[r]}<b>${esc(t(ROLE_NAME[r]))}</b><small>${esc(room ? tileSub(p[r]) : `🔒 ${t("City Hall Lv {n}", { n: capHallNeed(s, r) })}`)}</small></button>`;
  }).join("");
  const r = p[sel];
  const warn = sel === "shop" && r.need ? `<p class="lr-warn">⚠️ ${esc(t("Needs {n} more homes within {r} blocks to run at full strength: {cash}/s for now.", { n: r.need, r: ROLE_RANGE, cash: coins(r.cash) }))}</p>` : "";
  return `<div class="lr-tiles" role="group" aria-label="${esc(t("What goes on this lot?"))}">${tiles}</div><p class="lr-line ${sel}">${roleLine(r)}</p>${warn}`;
}

/** The first lot (before the chooser opens): it's homes, and why. */
export const firstLotLine = (): string => t("Your first lot is homes: people move in, shop at your businesses and pay rent. From City Hall Lv 2 you can choose parks and shops too.");

/** The purpose line on a property's card (a lot built as homes, a park or a shop; a home in a
 *  neighborhood; a district's building). */
export function propPurpose(s: SaveData, key: string): string {
  const p = buildingPurpose(s, key), lm = p.landmark ? ` ${t("{landmark}: {pct}.", { landmark: landmarkOf(p.quarter), pct: pct(p.landmark) })}` : "";
  const box = (cls: string, main: string, sub = "") => `<p class="pp-purpose ${cls}">${esc(main)}${sub ? `<small>${esc(sub)}</small>` : ""}</p>`;
  if (/^d\d+:/.test(key)) return box("home", t("District homes: {n} residents. They work in the district's businesses, and each level makes every business earn +{pct}%.", { n: p.people, pct: Math.round(PROP_BONUS * 100) }));
  if (p.role === "park") return box("park", p.homes
    ? t("This park: {pct} rent for {n} homes nearby (+{cash}/s), and visitors come {v}% more often.", { pct: pct(p.rentPct), n: p.homes, cash: coins(p.cash), v: Math.round(PARK_VISIT * 100) })
    : t("This park: no homes within {r} blocks yet. Homes built beside it pay {pct} rent.", { r: ROLE_RANGE, pct: pct(p.rentPct) }), lm);
  if (p.role === "shop") return box("shop", t("This shop: +{cash}/s, with {n} homes nearby shopping here.", { cash: coins(p.cash), n: p.have }),
    (p.need ? t("Needs {n} more homes within {r} blocks to run at full strength ({pct} now).", { n: p.need, r: ROLE_RANGE, pct: `${Math.round(p.strength * 100)}%` }) : t("Running at full strength.")) + lm);
  const shops = p.biz.length > 2 ? t("These homes: {n} residents, shopping at {count} businesses nearby ({pct} each).", { n: p.people, count: p.biz.length, pct: pct(Math.max(...p.biz.map(b => b.pct))) })
    : p.biz.length ? t("These homes: {n} residents, shopping at {list}.", { n: p.people, list: `${p.biz.map(b => bizName(b.id)).join(" & ")} (${pct(Math.max(...p.biz.map(b => b.pct)))})` })
    : key.startsWith("t:") ? t("These homes: {n} residents. They shop in town and pay rent: each level makes every business earn +{pct}%.", { n: p.people, pct: Math.round(PROP_BONUS * 100) })
    : t("These homes: {n} residents. No business within {r} blocks: a shop beside them would earn more.", { n: p.people, r: ROLE_RANGE });
  const park = p.parks ? t("Parks nearby: {pct} rent.", { pct: pct(p.parkPct) }) : t("No park nearby: one would raise their rent.");
  return box("home", shops, park + lm);
}

const LANDMARK_NAME: Record<CityDistrict, string> = { grove: "Clock tower", midtown: "Stadium", seafront: "Lighthouse", arts: "Opera house" };
const landmarkOf = (q: CityDistrict | ""): string => (q ? t(LANDMARK_NAME[q]) : "");

/** The purpose line on a sight's card (a park, a landmark, a district's sight, a rank landmark,
 *  the Rainbow Tower, the town lighthouse). "" when it has none to say. */
export function sightPurpose(s: SaveData, kind: string, key: string): string {
  const box = (cls: string, main: string, sub = "") => `<p class="pp-purpose ${cls}">${esc(main)}${sub ? `<small>${esc(sub)}</small>` : ""}</p>`;
  const m = townModel(s);
  const inQuarter = (q: CityDistrict) => [...m.homes, ...m.shops].filter(x => x.key.startsWith("g:") && m.grid.some(g => g[0] === x.cell[0] && g[1] === x.cell[1]) && quarterOfCell(m.hall, x.cell) === q).length;
  switch (kind) {
    case "park": {
      const c = /^g(-?\d+),(-?\d+)$/.exec(key), cell = c ? [Number(c[1]), Number(c[2])] as [number, number] : cellOf(key);
      const n = cell ? homesNear(m, cell).length : 0;
      return box("park", n ? t("This park: {pct} rent for {n} homes nearby.", { pct: pct(CITY_PARK_RENT), n }) : t("This park: homes built within {r} blocks pay {pct} rent.", { r: ROLE_RANGE, pct: pct(CITY_PARK_RENT) }));
    }
    case "th-grove": case "th-midtown": {
      const q: CityDistrict = kind === "th-grove" ? "grove" : "midtown";
      return box("lm", t("{landmark}: {pct} to every home and shop in {quarter}.", { landmark: landmarkOf(q), pct: pct(LANDMARK_BOOST), quarter: t(QUARTER_NAME[q]) }), t("{n} there now.", { n: inQuarter(q) }));
    }
    case "th-seafront": case "th-seawheel": {
      const owned = s.land.includes("meadow");
      return box("lm", t("{landmark}: {pct} to every Harbor District business.", { landmark: kind === "th-seawheel" ? t("Seafront wheel") : t("Lighthouse"), pct: pct(LANDMARK_BOOST) }), owned ? "" : t("Buy the Harbor District to use it."));
    }
    case "th-arts": return box("lm", t("Opera house: {pct} to every Arts Quarter business.", { pct: pct(LANDMARK_BOOST) }));
    case "skytower": return box("lm", t("Rainbow Tower: every few floors it climbs pays a big reward, and each stage it tops out pays more."));
    case "lighthouse": return box("lm", t("Town lighthouse: it guides the ferries in, so golden customers tip {pct} more.", { pct: pct(LIGHTHOUSE_TIPS - 1) }));
    case "home": case "lot": return "";
  }
  if (/^rank\d$/.test(kind)) return box("lm", t("A sign of Skyhaven's rank: every rank makes every business earn +{pct}% ({total} now).", { pct: Math.round(RANK_BONUS * 100), total: pct(RANK_BONUS * townRank(s)) }));
  if (/^block\d$/.test(kind)) return box("home", t("Its people work in your businesses: every home in town is a customer."));
  if (kind.startsWith("th-")) {
    const k = /^d(\d+):/.exec(key), land = k ? LAND[Number(k[1])] : undefined;
    return box("lm", land ? t("Part of {name}: owning it makes every business earn +{pct}%.", { name: t(land.name), pct: Math.round(LAND_BONUS * 100) }) : t("Part of a district you own: every district makes every business earn +{pct}%.", { pct: Math.round(LAND_BONUS * 100) }));
  }
  return "";
}

/** The Arts Quarter's and the Harbor District's businesses: what their landmark adds. */
export function bizPurpose(s: SaveData, id: string): string {
  const b = BUSINESSES.find(x => x.id === id), m = townModel(s);
  if (!b) return "";
  if (b.quarter === "arts") return `<p class="pp-purpose lm">${esc(m.landmarks.has("arts") ? t("Opera house: {pct} to every Arts Quarter business.", { pct: pct(LANDMARK_BOOST) }) : t("The opera house (City Hall Lv 8) will add {pct} to every Arts Quarter business.", { pct: pct(LANDMARK_BOOST) }))}</p>`;
  if (b.land === "meadow" && m.landmarks.has("seafront")) return `<p class="pp-purpose lm">${esc(t("The Seafront's lighthouse: {pct} to every Harbor District business.", { pct: pct(LANDMARK_BOOST) }))}</p>`;
  return "";
}

/** What the City Hall does (its card: Mayor Pip's story card). */
export function hallPurpose(s: SaveData): string {
  const h = hallLevel(s);
  const caps = BUILD_CATS.map(c => `${t(CAT_NAME[c])} ${capFor(h, c)}`).join(" · ");
  return `${t("City Hall Lv {n}: you can build on {m} lots, and every level opens new businesses, land and lots ({k} at the next).", { n: h, m: lotsFor(h), k: lotsFor(h + 1) })} ${t("Its limits now: {list}.", { list: caps })}`;
}

// (Which quarter a grid block is in, as the town draws it.)
const quarterOfCell = (hall: number, c: [number, number]) => districtAt(c[0], c[1], hall);
