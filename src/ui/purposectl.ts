// Ties what buildings do to the town on screen: the lot chooser's picked role and its preview
// lines, the burst of lines when something is placed, residents walking from homes to the
// shops near them now and then, and the Needs chip (tap: glide to the best lot, ring it, open
// its card with the right role picked). ui/tycoon.ts owns the cards; this keeps the rest.
import { t } from "../i18n";
import { BUSINESSES } from "../data/tycoon";
import type { SaveData } from "../logic/save";
import { buildOf } from "../logic/builds";
import { placedOn } from "../logic/placedecor";
import { isLot, propLevel } from "../logic/props";
import { dist, roleOf, townModel, ROLE_RANGE, type LotRole } from "../logic/lotroles";
import { cityNeeds, freeLots, lotPreview, placementLinks, rolesOpen } from "../logic/purpose";
import { gfxLow } from "../render3d/quality";
import { $, stillMotion } from "./dom";
import { HAS_CITY } from "../edition";
import { LinkFx, type LinkTarget } from "./linkfx";
import { renderNeeds } from "./needs";
import { bestRole } from "./purposeui";
import { requestRow } from "./townrequestui";
import { claimRequest, requestToday } from "../logic/townrequest";
import { parkHomes } from "../data/chapters";
import { propBlock, propPrice } from "../logic/props";

export interface PurposeHost {
  save: SaveData;
  bizScreen(i: number, height: number): { base: [number, number]; top: [number, number] } | null;
  bizHomes(): string[];
  /** Opens a property's card (the camera glides to it). */
  selectProp(key: string): void;
  /** The town is on screen with nothing over it (no card, no sheet). */
  calm(): boolean;
  inCity(): boolean;
  /** Saves the game (a town request collected). */
  persist?(): void;
  /** Opens the Build sheet (a town request for a district project). */
  openBuild?(): void;
  /** A town request collected: the toast and the sound. */
  collected?(text: string): void;
}

const pct = (x: number) => `+${Math.round(x * 100)}%`;
const bizShort = (id: string) => t(BUSINESSES.find(b => b.id === id)?.name ?? id);

export class PurposeCtl {
  /** The role picked on the empty lot whose card is open. */
  role: LotRole = "home";
  private roleKey = "";
  private pvKey = "";
  private walkAt = 0;
  readonly links: LinkFx;

  constructor(private h: PurposeHost) {
    this.links = new LinkFx((key, top) => this.spot(key, top));
    $("tcy-needs").addEventListener("click", e => {
      e.stopPropagation();
      const req = (e.target as Element).closest<HTMLElement>("[data-req]");
      if (req) this.reqTap(req.dataset.req ?? ""); else this.needTap();
    });
  }

  /** Where a business or a property stands on screen (null when it isn't drawn). */
  spot(key: string, top: boolean): [number, number] | null {
    const bi = BUSINESSES.findIndex(b => b.id === key);
    const p = bi >= 0 ? this.h.bizScreen(bi, -1) : ((hi: number) => (hi >= 0 ? this.h.bizScreen(-100 - hi, -1) : null))(this.h.bizHomes().indexOf(key));
    return p ? (top ? p.top : p.base) : null;
  }

  /** The role shown picked on this empty lot (the best one for it, until the player picks). */
  roleFor(key: string): LotRole {
    if (this.roleKey !== key) { this.roleKey = key; this.role = rolesOpen(this.h.save) ? bestRole(lotPreview(this.h.save, key), this.h.save) : "home"; }
    return this.role;
  }
  pick(key: string, role: LotRole): void { this.roleKey = key; this.role = role; }

  /** What the lines show for a role on an empty lot. */
  private targets(key: string, role: LotRole): LinkTarget[] {
    const p = lotPreview(this.h.save, key)[role];
    if (role === "home") return [...p.biz.map(b => ({ key: b.id, label: `${pct(b.pct)} ${bizShort(b.id)}` })), ...p.shops.map(x => ({ key: x.key, label: "🛍️" }))];
    if (role === "park") return p.homes.map(x => ({ key: x.key, label: pct(x.pct) }));
    return townModel(this.h.save).homes.filter(x => { const c = /^[a-z]:(-?\d+),(-?\d+)$/.exec(key); return c && dist(x.cell, [Number(c[1]), Number(c[2])]) <= ROLE_RANGE; }).map(x => ({ key: x.key, label: "🛍️" }));
  }

  /** Keeps the screen in step (each time the town redraws its labels). */
  sync(selectedProp: string, now = Date.now()): void {
    const s = this.h.save;
    const empty = !!selectedProp && isLot(selectedProp) && propLevel(s, selectedProp) === 0 && !placedOn(s, selectedProp) && !buildOf(s, "home", selectedProp) && rolesOpen(s);
    const k = empty ? `${selectedProp}|${this.roleFor(selectedProp)}` : "";
    if (k !== this.pvKey) {
      this.pvKey = k;
      this.links.clear();
      if (empty) this.links.show(selectedProp, this.targets(selectedProp, this.role), this.role, "preview");
    }
    renderNeeds(s, $("tcy-needs"), this.h.inCity() && this.h.calm(), HAS_CITY ? requestRow(s, now) : "");
    // (While a placement's "+3%" bubbles play, the chip fades out of their way.)
    $("tcy-needs").classList.toggle("nd-away", this.links.bursting);
    // Now and then, a few residents walk from their homes to a shop near them.
    if (now - this.walkAt > 24000 && this.h.inCity() && this.h.calm() && !stillMotion() && !gfxLow() && !this.links.busy) {
      this.walkAt = now;
      const m = townModel(s), pairs: [string, string][] = [];
      for (const h of m.homes) {
        if (!h.key.startsWith("g:")) continue;
        const b = m.biz.find(x => dist(x.cell, h.cell) <= ROLE_RANGE) ?? m.shops.find(x => dist(x.cell, h.cell) <= ROLE_RANGE);
        if (b) pairs.push([h.key, "id" in b ? b.id : b.key]);
      }
      if (pairs.length) this.links.walk([pairs[Math.floor(Math.random() * pairs.length)]]);
    }
  }

  /** Something was just built on a lot (or a lot started building): lines to what it boosts. */
  placed(key: string): void {
    const s = this.h.save, role = roleOf(s, key), links = propLevel(s, key) >= 1 ? placementLinks(s, key) : null;
    const targets: LinkTarget[] = links ? links.map(l => ({ key: l.target, label: l.pct > 0 ? (l.kind === "biz" ? `${pct(l.pct)} ${bizShort(l.target)}` : pct(l.pct)) : "🛍️" })) : this.targets(key, role);
    const walks: [string, string][] = role === "home" ? targets.map(x => [key, x.key] as [string, string]) : role === "shop" ? targets.map(x => [x.key, key] as [string, string]) : [];
    this.links.show(key, targets, role, "burst", walks);
  }

  /** The Needs chip was tapped: the best lot for it, its card open, the right role picked. */
  needTap(): void {
    const n = cityNeeds(this.h.save)[0];
    if (!n) return;
    this.pick(n.lot, n.role);
    this.h.selectProp(n.lot);
    this.links.ring(n.lot, 25000);
  }

  /** Today's town request was tapped: collect it when done, else go where it's done. */
  reqTap(what: string): void {
    const s = this.h.save, r = requestToday(s);
    if (!r) return;
    if (what === "claim") {
      const got = claimRequest(s);
      if (!got) return;
      this.h.persist?.();
      this.h.collected?.(got.boost ? t("Request done! The {name} sells twice as much for 30 minutes", { name: bizShort(got.boost) }) : t("Request done! +{n} 💎", { n: got.crystals }));
      return;
    }
    const m = townModel(s), free = freeLots(s);
    const go = (key: string | undefined, role?: LotRole) => { if (!key) return; if (role) this.pick(key, role); this.h.selectProp(key); this.links.ring(key, 25000); };
    if (r.kind === "rush") {
      const b = m.biz.find(x => x.id === r.who);
      go(b ? free.find(k => { const c = /^g:(-?\d+),(-?\d+)$/.exec(k); return c && dist([Number(c[1]), Number(c[2])], b.cell) <= ROLE_RANGE; }) : undefined, "home");
    } else if (r.kind === "park") {
      const best = free.slice(0, 40).map(k => ({ k, n: lotPreview(s, k).park.homes.length })).sort((a, b) => b.n - a.n)[0];
      if (best && best.n > parkHomes(s)) go(best.k, "park");
    } else if (r.kind === "shop" || r.kind === "home") {
      const want = r.kind;
      const keys = Object.keys(s.props).filter(k => (want === "shop" ? isLot(k) && roleOf(s, k) === "shop" : !isLot(k) || roleOf(s, k) === "home") && !/^d\d+:/.test(k) && propLevel(s, k) >= 1 && !propBlock(s, k));
      go(keys.sort((a, b) => propPrice(s, a) - propPrice(s, b))[0]);
    } else if (r.kind === "project") this.h.openBuild?.();
  }

  /** The lot to show off (pictures, the guide): the top need's, else the first empty one. */
  bestLot(): string { return cityNeeds(this.h.save)[0]?.lot ?? freeLots(this.h.save)[0] ?? ""; }

  /** A toast for a lot just built, by its role. */
  builtLine(key: string): string {
    const role = roleOf(this.h.save, key);
    if (role === "park") return t("🌳 Park open! The homes round it pay more rent.");
    if (role === "shop") return t("🏪 Shop open! It earns more with homes nearby.");
    return t("🏡 Built! New neighbors moved in: they shop at your businesses and pay rent.");
  }
}
