// Mayor Pip's "pick one" card (logic/choices.ts) and the little tags on a business's card
// that show what its neighbors and the picks add (logic/neighbors.ts). Pip's own card and
// pick buttons are reused: no new dialog.
import { t } from "../i18n";
import { coins } from "../data/tycoon";
import { choiceCash, choiceDue, choicesFor, choiceShown, pickChoice, type ChoiceOption } from "../logic/choices";
import { homeNeighbors, neighborView, type NeighborPart } from "../logic/neighbors";
import { businessById } from "../logic/tycoon";
import type { SaveData } from "../logic/save";
import { esc, toast } from "./dom";
import { mayorChoice } from "./mayor";

const pct = (x: number) => `${x >= 0 ? "+" : "−"}${Math.round(Math.abs(x) * 100)}%`;

/** An option's line on its button, with today's cash filled in for "cash now". */
function optionSub(s: SaveData, o: ChoiceOption): string {
  const e = o.effect;
  return e.kind === "cash" ? `${t(o.text)} · ${coins(choiceCash(s, e.minutes))}` : t(o.text);
}

/** Pip offers the waiting pick-one, if there is one (and it's been long enough since the
 *  last). Returns true if the card opened. */
export function offerChoice(s: SaveData, persist: () => void, after: () => void, force = false): boolean {
  const due = choiceDue(s, Date.now(), force);
  if (!due) return false;
  choiceShown(s);
  persist();
  const { level, pair } = due;
  mayorChoice(t("City Hall Lv {n} · Pick one", { n: level }), `${t(pair.title)} ${t(pair.text)}`, pair.options.map(o => ({
    label: `${o.icon} ${t(o.name)}`,
    sub: optionSub(s, o),
    onPick: () => {
      const paid = pickChoice(s, level, o.id);
      if (paid < 0) return;
      persist();
      toast(paid > 0 ? t("{name}: +{n}!", { name: t(o.name), n: coins(paid) }) : t("{name} picked: it lasts for good", { name: t(o.name) }));
      after();
    },
  })), t("Decide later"));
  return true;
}

const partLabel = (p: NeighborPart): string =>
  p.kind === "homes" ? `🏠 ${t("Homes next door {pct}", { pct: pct(p.pct) })}`
    : p.kind === "noise" ? `🔊 ${t("Noisy for homes {pct}", { pct: pct(p.pct) })}`
    : p.kind === "park" ? `🌳 ${t("Park next door {pct}", { pct: pct(p.pct) })}`
    : p.kind === "customers" ? `🏡 ${t("Customers from {n} homes nearby {pct}", { n: p.n, pct: pct(p.pct) })}`
    : `🛍️ ${t("Busy street {pct}", { pct: pct(p.pct) })}`;

/** The tags on a business's card: what its neighbors add (one tag, with the reasons in its
 *  title), and each pick that makes it earn more. "" when there's nothing to show. */
export function bonusTags(s: SaveData, id: string): string {
  const v = neighborView(s, id), out: string[] = [];
  if (v.parts.length) {
    const why = v.parts.map(partLabel).join(" · ");
    out.push(`<i class="nb-tag${v.total < 0 ? " down" : ""}" title="${esc(why)}">🏘️ ${esc(t("{pct} neighbors", { pct: pct(v.total) }))}</i>`);
    for (const p of v.parts) out.push(`<i class="nb-tag why${p.pct < 0 ? " down" : ""}">${esc(partLabel(p))}</i>`);
  }
  for (const o of choicesFor(s, id)) {
    const e = o.effect;
    if (e.kind === "biz" || e.kind === "all") out.push(`<i class="nb-tag pick">${esc(o.icon)} ${esc(t(o.name))} ${esc(pct(e.mult - 1))}</i>`);
  }
  return out.length ? `<div class="nb-tags">${out.join("")}</div>` : "";
}

/** A short tag for a business in the Build list: what its neighbors add ("" if nothing). */
export function neighborChip(s: SaveData, id: string): string {
  const v = neighborView(s, id);
  if (!v.parts.length || Math.abs(v.total) < 0.005) return "";
  return t("{pct} neighbors", { pct: pct(v.total) });
}

/** A home's card: the businesses next door, and what growing the home does for each. */
export function homeNeighborLine(s: SaveData, key: string): string {
  const ns = homeNeighbors(s, key);
  if (!ns.length) return "";
  const bits = ns.map(n => {
    const b = businessById(n.id), name = b ? t(b.name) : n.id, d = n.next - n.now;
    return n.style === "noisy" ? `🔊 ${t("{name}: a little noisy", { name })}`
      : d > 0.0005 ? `☕ ${t("{name} {pct} when you grow it", { name, pct: pct(d) })}`
      : `🏘️ ${t("Next to {name}", { name })}`;
  });
  return `<div class="nb-tags">${bits.map(x => `<i class="nb-tag">${esc(x)}</i>`).join("")}</div>`;
}
