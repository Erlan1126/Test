// District projects in words: their rows in the Build sheet, the card of the park they stand
// in (what each does, and the quarter's next one to fund), and the line said when one is
// funded. The numbers are logic/dprojects.ts's and logic/dprojtown.ts's.
import { t } from "../i18n";
import { coins } from "../data/tycoon";
import type { CityDistrict } from "../render3d/citydistricts";
import type { SaveData } from "../logic/save";
import { PROJ_EFFECT, PROJ_ICON, PROJ_KINDS, PROJ_MAX, projLevel, type ProjKind } from "../logic/dprojects";
import { buyProject, projectOffers, projectPicks, projectQuarterAt, type ProjOffer } from "../logic/dprojtown";
import { esc } from "./dom";
import { quarterName } from "./purposeui";

const pct = (x: number) => `+${Math.round(x * 100)}%`;
const LV_NAME: Record<ProjKind, string[]> = {
  tram: ["Tram stop", "Tram station", "Tram hub"],
  market: ["Market square", "Covered market", "Grand market"],
  school: ["School", "Big school", "Academy"],
};
/** A project's name at a level (1-3). */
export const projName = (k: ProjKind, lv: number): string => t(LV_NAME[k][Math.max(0, Math.min(PROJ_MAX, lv) - 1)]);

/** What one more level does, in words: "+10% rent for homes in Maple Grove". */
export function projEffect(k: ProjKind, q: CityDistrict, lv = 1): string {
  const e = PROJ_EFFECT[k], quarter = quarterName(q);
  if (k === "tram") return t("{pct} rent for homes in {quarter}", { pct: pct(e.home * lv), quarter });
  if (k === "market") return t("{pct} earnings for shops in {quarter}", { pct: pct(e.shop * lv), quarter });
  return t("{pct} rent and shop earnings in {quarter}", { pct: pct(e.home * lv), quarter });
}

/** The line under a project's name: what it does, and what it would add now. */
function offerSub(o: ProjOffer): string {
  const what = projEffect(o.kind, o.q);
  if (o.cash > 0) return t("{effect} · about +{cash}/s now", { effect: what, cash: coins(o.cash) });
  return t("{effect} · build {what} there first", { effect: what, what: o.kind === "market" ? t("shops") : t("homes") });
}

/** The Build sheet's rows: the cheapest few projects (useful ones first), or nothing while closed. */
export function projectRows(s: SaveData, coinSvg: string): string[] {
  const picks = projectPicks(s, 3);
  if (!picks.length) return [];
  return [`<h3 class="tcy-build-head">${esc(t("District projects"))}</h3>`, ...picks.map(o => {
    const short = s.tycoon.coins < o.price, title = o.lv ? t("{name} in {quarter}: level {n}", { name: projName(o.kind, o.lv + 1), quarter: quarterName(o.q), n: o.lv + 1 }) : t("{name} in {quarter}", { name: projName(o.kind, 1), quarter: quarterName(o.q) });
    return `<button type="button" class="tcy-mode city dproj${short ? " short" : ""}" data-build="dproj" data-id="${o.q}:${o.kind}"><span class="mode-ico">${PROJ_ICON[o.kind]}</span><span><b>${esc(title)}</b><small>${esc(offerSub(o))}</small></span><span class="mode-price">${coinSvg}${esc(coins(o.price))}</span></button>`;
  })];
}

/** The card of a park with projects in it: each one and what it does, and the next to fund there. */
export function projectCard(s: SaveData, key: string, coinSvg: string): string {
  const m = /^g(-?\d+),(-?\d+)$/.exec(key), q = m ? projectQuarterAt(s, [Number(m[1]), Number(m[2])]) : "";
  if (!q) return "";
  const lines = PROJ_KINDS.filter(k => projLevel(s.dproj, q, k) > 0).map(k => {
    const lv = projLevel(s.dproj, q, k);
    return `<p class="pp-purpose dproj">${PROJ_ICON[k]} <b>${esc(projName(k, lv))}</b> · ${esc(t("Level {n}", { n: lv }))}<small>${esc(projEffect(k, q, lv))}</small></p>`;
  }).join("");
  const next = projectOffers(s).find(o => o.q === q);
  const btn = next ? `<div class="card-acts"><button type="button" class="card-main${s.tycoon.coins < next.price ? " short" : ""}" data-card="dproj" data-id="${next.q}:${next.kind}"><b>${PROJ_ICON[next.kind]} ${esc(next.lv ? t("Grow to {name}", { name: projName(next.kind, next.lv + 1) }) : t("Fund a {name}", { name: projName(next.kind, 1) }))}</b><small>${esc(projEffect(next.kind, q))} · ${coinSvg}${esc(coins(next.price))}</small></button></div>` : "";
  return `${lines}<p class="card-info">${esc(t("District projects make {quarter} a better place to live and shop. Each one has three levels.", { quarter: quarterName(q) }))}</p>${btn}`;
}

/** Funds a project from a tap ("grove:tram"). Returns the toast to show, and whether it was bought. */
export function fundProject(s: SaveData, id: string): { ok: boolean; text: string } {
  const [q, k] = id.split(":") as [CityDistrict, ProjKind];
  if (!PROJ_KINDS.includes(k)) return { ok: false, text: "" };
  const r = buyProject(s, q, k);
  if (r === "short") return { ok: false, text: t("Not enough cash yet") };
  if (r !== "ok") return { ok: false, text: "" };
  const lv = projLevel(s.dproj, q, k);
  return { ok: true, text: t("{icon} {name} opened in {quarter}: {effect}", { icon: PROJ_ICON[k], name: projName(k, lv), quarter: quarterName(q), effect: projEffect(k, q, lv) }) };
}

/** The guide's next step when a useful project is affordable now ("Fund a district project"), else null. */
export function projectStep(s: SaveData): { text: string; sub: string } | null {
  const o = projectPicks(s, 1)[0];
  if (!o || o.cash <= 0 || s.tycoon.coins < o.price) return null;
  return { text: t("Fund a district project"), sub: `${PROJ_ICON[o.kind]} ${projName(o.kind, o.lv + 1)} · ${projEffect(o.kind, o.q)}` };
}
