// The town's needs, SimCity style but friendly: one line under the top bar saying what the
// town wants most right now ("The Cloud Bakery needs customers: build homes nearby", "Homes in
// Maple Grove want a park"), worked out from the town (logic/purpose.ts cityNeeds). Tapping it
// glides to the best lot for it, rings it, and opens its card with the right role picked.
import { t } from "../i18n";
import { BUSINESSES } from "../data/tycoon";
import type { SaveData } from "../logic/save";
import { cityNeeds, lotAddress, STREETS, type CityNeed } from "../logic/purpose";
import { esc } from "./dom";
import { quarterName } from "./purposeui";

const bizName = (id: string) => t(BUSINESSES.find(b => b.id === id)?.name ?? id);

/** A need in words: its line, its hint and its icon. */
export function needText(n: CityNeed): { text: string; sub: string; icon: string } {
  // (What waits for City Hall is this kind's own limit: logic/caps.ts.)
  const later = !n.hall ? "" : n.role === "park" ? t("Another park at City Hall Lv {n}", { n: n.hall }) : t("More homes at City Hall Lv {n}", { n: n.hall });
  if (n.kind === "customers") return { text: t("The {name} needs customers", { name: bizName(n.who) }), sub: later || t("Build homes nearby"), icon: "🏡" };
  if (n.kind === "shop") {
    const a = lotAddress(n.who);
    return { text: t("Your shop on {street} Street needs {n} more homes", { street: t(STREETS[a.street]), n: n.more }), sub: later || t("Build homes nearby"), icon: "🏪" };
  }
  return { text: t("Homes in {quarter} want a park", { quarter: quarterName(n.quarter) }), sub: later || t("Build a park nearby"), icon: "🌳" };
}

/** Draws the Needs chip (hidden when there's nothing, or `show` is false). Returns the need shown.
 *  `req`: today's town request as a row of its own under the need (ui/townrequestui.ts), or "". */
export function renderNeeds(s: SaveData, el: HTMLElement, show: boolean, req = ""): CityNeed | null {
  const n = show ? cityNeeds(s)[0] ?? null : null;
  if (!show) req = "";
  el.hidden = !n && !req;
  if (!n && !req) { el.dataset.key = ""; return null; }
  const w = n ? needText(n) : null, key = n ? `${n.kind}|${n.who}|${n.lot}` : `req|${req.length}`;
  const need = w && n ? `<span class="nd-ico ${n.role}" aria-hidden="true">${w.icon}</span><span class="nd-txt"><i class="nd-tag">${esc(t("Town needs"))}</i><b>${esc(w.text)}</b><small>${esc(w.sub)}</small></span>` : "";
  const html = req ? `${need ? `<span class="nd-need">${need}</span>` : ""}${req}` : need;
  if (el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
    el.classList.toggle("two", !!req);
    const reqLabel = req ? (el.querySelector(".nd-req")?.textContent ?? "") : "";
    el.setAttribute("aria-label", [w ? `${t("Town needs")}: ${w.text}. ${w.sub}` : "", reqLabel].filter(Boolean).join(" · "));
    // (A new need: the chip bounces twice, no pop-up.)
    if (el.dataset.key && el.dataset.key !== key) { el.classList.remove("fresh"); void el.offsetWidth; el.classList.add("fresh"); }
    el.dataset.key = key;
  }
  return n;
}
