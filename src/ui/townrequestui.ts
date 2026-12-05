// Today's town request in words, as a row of the Needs chip (ui/needs.ts): what the town asks,
// how far along, and the reward; once done, a tap collects it. No pop-up ever: the chip only
// bounces when the row changes. The request itself is logic/townrequest.ts's.
import { t } from "../i18n";
import { BUSINESSES, coins } from "../data/tycoon";
import type { SaveData } from "../logic/save";
import { requestHave, requestDone, requestToday, RUSH_BOOST_MS, type TownRequest } from "../logic/townrequest";
import { esc } from "./dom";

const bizName = (id: string) => t(BUSINESSES.find(b => b.id === id)?.name ?? id);

/** The request in words: its line and its reward. */
export function requestText(r: TownRequest): { text: string; reward: string; icon: string } {
  const gems = `💎${r.crystals}`;
  switch (r.kind) {
    case "rush": return { text: (r.need === 1 ? t("Rush at the {name}: build a home near it today", { name: bizName(r.who ?? "") }) : t("Rush at the {name}: build {n} homes near it today", { name: bizName(r.who ?? ""), n: r.need })), reward: t("2× sales there for {m} min", { m: Math.round(RUSH_BOOST_MS / 60e3) }), icon: "🏃" };
    case "park": return { text: t("Build a park next to {n} homes", { n: r.need }), reward: gems, icon: "🌳" };
    case "shop": return { text: t("Upgrade any shop once"), reward: gems, icon: "🏪" };
    case "home": return { text: t("Upgrade any home once"), reward: gems, icon: "🏡" };
    case "project": return { text: t("Fund a district project"), reward: gems, icon: "🚋" };
    case "earn": return { text: t("Earn {n} today", { n: coins(r.need) }), reward: gems, icon: "💰" };
  }
}

/** The chip's request row ("" when there's none to show: closed, or done and collected). */
export function requestRow(s: SaveData, now = Date.now()): string {
  const r = requestToday(s, now);
  if (!r || r.claimed) return "";
  const w = requestText(r), done = requestDone(s, r);
  const prog = r.kind === "earn" ? `${Math.round((requestHave(s, r) / r.need) * 100)}%` : `${requestHave(s, r)}/${r.need}`;
  const sub = done ? t("Done! Tap to collect {reward}", { reward: w.reward }) : t("{progress} · reward {reward}", { progress: prog, reward: w.reward });
  return `<span class="nd-req${done ? " done" : ""}" data-req="${done ? "claim" : r.kind}"><span class="nd-ico req" aria-hidden="true">${w.icon}</span><span class="nd-txt"><i class="nd-tag">${esc(t("Today's request"))}</i><b>${esc(w.text)}</b><small>${esc(sub)}</small></span></span>`;
}
