// The story card. In Buildaroo, Mayor Pip is the friendly face of Skyhaven: a strip on the
// home screen shows the current chapter's next goal; Pip pops up to start each chapter and to
// celebrate finishing one. Skyrise has no mayor (Pip belongs to Buildaroo): its guide is
// Zephyr, a swift in an aviator cap who tells the Sky City plan's chapters.
import { identityRowHtml, wireIdentityRow } from "./identityui";
import { hallPurpose } from "./purposeui";
import { playerStarted } from "../edition";
import { CHAPTERS, GOAL_HOW, chapterIndex, chapterReady, claimChapter, goalDone, goalName, type Chapter, type ChapterGoal } from "../data/chapters";
import { CITY_NAME } from "../logic/city";
import { townText } from "../logic/townname";
import { fmt } from "../core/util";
import { coins } from "../data/tycoon";
import { HAS_CITY } from "../edition";
import { hallOpens } from "../logic/tycoon";
import { hallUnlocks } from "../logic/levelup";
import { GATE_NAME } from "../logic/gates";
import { RANK_BONUS, RANKS } from "../data/ranks";
import { landHall } from "../logic/land";
import { LAND } from "../data/land";
import { t } from "../i18n";
import type { SaveData } from "../logic/save";
import { $, esc } from "./dom";
import { askForReviewIf } from "../native";
import { confetti, fireworks } from "./fx";
import { HALL_BEATS, HALL_TITLES, NEIGHBOR_BEATS } from "../data/story";
import { cityComplete } from "../logic/island";
import { isleHello, isleLine } from "../logic/isles";
import { BUILD_CATS, CAT_ICON, CAT_NAME, capFor } from "../data/townhall";
import { PLACE_ITEMS } from "../logic/placedecor";
import { PROP_TIERS } from "../data/props";

/** Mayor Pip, drawn: a round, kind face with shading, grey sideburns and a curled
 *  moustache, a navy suit with a gold mayor's sash and a red bow tie, and a glossy top hat.
 *  The eyes blink; on happy moments they become smiling arcs. */
export function mayorSvg(mood: "talk" | "happy" = "talk"): string {
  const eyes = mood === "happy"
    ? `<path d="M44 58q6-6 12 0M64 58q6-6 12 0" stroke="#2a1f3e" stroke-width="3.2" fill="none" stroke-linecap="round"/>`
    : `<g class="mp-eyes">
        <ellipse cx="50" cy="58" rx="4.6" ry="5.4" fill="#fff"/><ellipse cx="70" cy="58" rx="4.6" ry="5.4" fill="#fff"/>
        <circle cx="50.8" cy="59" r="3.2" fill="#3a2a1a"/><circle cx="70.8" cy="59" r="3.2" fill="#3a2a1a"/>
        <circle cx="52" cy="57.6" r="1.2" fill="#fff"/><circle cx="72" cy="57.6" r="1.2" fill="#fff"/>
      </g>`;
  const mouth = mood === "happy"
    ? `<path d="M50 75q10 10 20 0z" fill="#8a2a2a"/><path d="M53 78q7 4 14 0" fill="#ff8a8a"/>`
    : `<path d="M52 76q8 6 16 0" stroke="#8a3a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <radialGradient id="mp-skin" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="#ffe6cf"/><stop offset="0.7" stop-color="#f6c49e"/><stop offset="1" stop-color="#e3a57d"/></radialGradient>
    <linearGradient id="mp-suit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b4cc0"/><stop offset="1" stop-color="#1f2a78"/></linearGradient>
    <linearGradient id="mp-hat" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c1640"/><stop offset="0.35" stop-color="#3a2f80"/><stop offset="0.55" stop-color="#5a4ab0"/><stop offset="1" stop-color="#1c1640"/></linearGradient>
    <linearGradient id="mp-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="0.5" stop-color="#ffc93c"/><stop offset="1" stop-color="#d0901a"/></linearGradient>
  </defs>
  <ellipse cx="60" cy="114" rx="36" ry="5" fill="rgba(20,20,60,0.18)"/>
  <path d="M22 116c2-22 18-33 38-33s36 11 38 33z" fill="url(#mp-suit)"/>
  <path d="M52 84l8 18 8-18z" fill="#fff"/>
  <path d="M44 86l12 22-6 4zM76 86l-12 22 6 4z" fill="#2a3590"/>
  <path d="M30 96l52 18-4 4-50-16z" fill="url(#mp-gold)"/>
  <path d="M53 88l7 4 7-4-2 7-5-2-5 2z" fill="#e8334f"/><circle cx="60" cy="92" r="2" fill="#b81f38"/>
  <circle cx="33" cy="62" r="6" fill="#efb48b"/><circle cx="87" cy="62" r="6" fill="#efb48b"/>
  <circle cx="60" cy="61" r="27" fill="url(#mp-skin)"/>
  <path d="M34 52q-2 10 3 17l4-12zM86 52q2 10-3 17l-4-12z" fill="#c9c9d6"/>
  <ellipse cx="44" cy="68" rx="5.5" ry="3.5" fill="#ff8a8a" opacity="0.45"/><ellipse cx="76" cy="68" rx="5.5" ry="3.5" fill="#ff8a8a" opacity="0.45"/>
  <path d="M44 50q6-4 11-1M65 49q5-3 11 1" stroke="#7a7a8a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  ${eyes}
  <ellipse cx="60" cy="66" rx="4" ry="3.2" fill="#e8a07a"/>
  <path d="M60 70c-5-1-10 0-14 3-3 2-5 1-6-1 1 4 5 6 9 4 4-2 8-3 11-2 3-1 7 0 11 2 4 2 8 0 9-4-1 2-3 3-6 1-4-3-9-4-14-3z" fill="#9a9aa8"/>
  ${mouth}
  <ellipse cx="60" cy="37" rx="33" ry="6.5" fill="#1c1640"/>
  <path d="M39 9q21-6 42 0v27q-21 4-42 0z" fill="url(#mp-hat)"/>
  <path d="M39 27q21 4 42 0v6q-21 4-42 0z" fill="url(#mp-gold)"/>
  <path d="M44 12q5-2 8-1v16q-4 0-8-1z" fill="rgba(255,255,255,0.18)"/>
</svg>`;
}
export const MAYOR_SVG = HAS_CITY ? mayorSvg() : "";

/** Zephyr, Skyrise's guide: a cheerful swift in a leather aviator cap with goggles pushed
 *  up, against a golden-hour sky. The eyes blink; on happy moments (a chapter done) they
 *  become smiling arcs, the wings lift and a few sparkles pop. Each copy gets its own
 *  gradient ids, as the home strip and the card can both be on screen. */
let zephyrIds = 0;
export function zephyrSvg(mood: "talk" | "happy" = "talk"): string {
  const id = `zp${++zephyrIds}`, happy = mood === "happy";
  const eyes = happy
    ? `<path d="M45 66q5-5 10 0M65 66q5-5 10 0" stroke="#1d1b3a" stroke-width="3.2" fill="none" stroke-linecap="round"/>`
    : `<g class="mp-eyes"><ellipse cx="50" cy="65" rx="6" ry="6.6" fill="#fff"/><ellipse cx="70" cy="65" rx="6" ry="6.6" fill="#fff"/>
        <circle cx="51" cy="66" r="3.6" fill="#1d1b3a"/><circle cx="71" cy="66" r="3.6" fill="#1d1b3a"/>
        <circle cx="52.4" cy="64.4" r="1.3" fill="#fff"/><circle cx="72.4" cy="64.4" r="1.3" fill="#fff"/></g>`;
  // Long swept wings, the swift's own shape: lifted in a cheer, or resting along the sides.
  const wings = happy
    ? `<path d="M34 78C22 70 10 52 6 36c10 10 22 22 34 30z" fill="url(#${id}-wing)"/><path d="M86 78c12-8 24-26 28-42-10 10-22 22-34 30z" fill="url(#${id}-wing)"/>`
    : `<path d="M34 76C22 82 10 94 4 104c12-4 26-12 36-20z" fill="url(#${id}-wing)"/><path d="M86 76c12 6 24 18 30 28-12-4-26-12-36-20z" fill="url(#${id}-wing)"/>`;
  const sparkles = happy
    ? `<g class="sp-sparkle" fill="#fff"><path d="M20 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M100 20l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z"/><path d="M96 54l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"/></g>` : "";
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3fc4"/><stop offset="0.6" stop-color="#c25ab8"/><stop offset="1" stop-color="#ffb36b"/></linearGradient>
    <radialGradient id="${id}-body" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="#5a6fd6"/><stop offset="0.6" stop-color="#2f3a8f"/><stop offset="1" stop-color="#1e2462"/></radialGradient>
    <linearGradient id="${id}-wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a4aa8"/><stop offset="1" stop-color="#1a1f55"/></linearGradient>
    <linearGradient id="${id}-cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9814a"/><stop offset="1" stop-color="#8a4f26"/></linearGradient>
    <radialGradient id="${id}-lens" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#e8fbff"/><stop offset="0.5" stop-color="#7fd6f0"/><stop offset="1" stop-color="#2a8ab0"/></radialGradient>
    <clipPath id="${id}-c"><circle cx="60" cy="60" r="56"/></clipPath>
  </defs>
  <circle cx="60" cy="60" r="56" fill="url(#${id}-sky)"/>
  <g clip-path="url(#${id}-c)">
    <path d="M4 96q12-9 26-3 9-9 22-3 12-5 18 5H4z" fill="#fff" opacity="0.55"/>
    <path d="M70 106q10-7 22-2 8-6 18 0 8 0 10 6H66q0-3 4-4z" fill="#fff" opacity="0.7"/>
    ${wings}
    <ellipse cx="60" cy="74" rx="27" ry="28" fill="url(#${id}-body)"/>
    <path d="M44 82q16 16 32 0q-4 18-16 18t-16-18z" fill="#fff"/>
    <path d="M52 112l8-12 8 12-8-4z" fill="#1e2462"/>
  </g>
  ${eyes}
  <path d="M56 74l4 6 4-6z" fill="#ffb02e" stroke="#c87a10" stroke-width="1" stroke-linejoin="round"/>
  <ellipse cx="44" cy="74" rx="4.5" ry="2.8" fill="#ff8aa8" opacity="0.5"/><ellipse cx="76" cy="74" rx="4.5" ry="2.8" fill="#ff8aa8" opacity="0.5"/>
  <path d="M33 56q0-24 27-24t27 24q-6-6-27-6t-27 6z" fill="url(#${id}-cap)"/>
  <path d="M33 56q-4 10-1 20l5-2q-2-8 1-14z" fill="#8a4f26"/><path d="M87 56q4 10 1 20l-5-2q2-8-1-14z" fill="#8a4f26"/>
  <rect x="36" y="42" width="48" height="5" rx="2.5" fill="#4a2f1e"/>
  <circle cx="49" cy="42" r="8" fill="url(#${id}-lens)" stroke="#d9a441" stroke-width="3"/>
  <circle cx="71" cy="42" r="8" fill="url(#${id}-lens)" stroke="#d9a441" stroke-width="3"/>
  <path d="M46 39q3-2 5 0M68 39q3-2 5 0" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <circle cx="60" cy="60" r="56" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="3"/>
  ${sparkles}
</svg>`;
}
/** The face on the story card and the home strip: Pip in Buildaroo, Zephyr in Skyrise. */
const storyFace = (mood: "talk" | "happy" = "talk") => (HAS_CITY ? mayorSvg(mood) : zephyrSvg(mood));

/** A goal's line: its target ({n}, cash for an earnings goal), level ({lv}) and business or HQ ({name}) filled in. */
export const goalText = (g: ChapterGoal): string => t(g.text, { n: num(g.need, g.cash), lv: g.lv !== undefined ? fmt(g.lv) : "", name: g.biz ? t(goalName(g)) : "" });
/** Pip's line, with the player's own name for the town once they've named it. */
const say = (line: string, save: SaveData) => townText(save, t(line, { city: save.cityName || t(CITY_NAME) }));

/** The home screen strip: the next goal of the current chapter, or "complete!". */
export function renderMayorStrip(save: SaveData, onTap: () => void): void {
  const el = $("mayor-strip"), i = chapterIndex(save), c = CHAPTERS[i];
  // New players meet the mayor after their first tower; after the last chapter Pip retires
  // (in the city game the strip stays: the city is complete, and a new island waits).
  el.hidden = !playerStarted(save) || (!c && !cityComplete(save));
  if (el.hidden) return;
  if (!c) {
    el.classList.add("ready");
    el.innerHTML = `<span class="mayor-mini">${storyFace("happy")}</span>
    <span class="mayor-goal"><small>${esc(t(hallTitle(hallMax())))}</small><b>${esc(t("Your city is complete! Tap here"))}</b>
    <i class="mayor-bar"><i style="width:100%"></i></i></span>`;
    el.onclick = onTap;
    return;
  }
  const ready = chapterReady(save);
  const next = c.goals.find(g => !goalDone(save, g)) ?? c.goals[0];
  const pct = ready ? 100 : Math.min(100, (next.have(save) / next.need) * 100);
  el.classList.toggle("ready", ready);
  el.innerHTML = `<span class="mayor-mini">${storyFace()}</span>
    <span class="mayor-goal"><small>${arrowHtml(head(i, c.title))}</small>
    <b>${esc(ready ? (HAS_CITY ? t("Upgrade the City Hall! Tap here") : t("Chapter complete! Tap to celebrate")) : goalText(next))}</b>
    <i class="mayor-bar"><i style="width:${pct}%"></i></i></span>`;
  el.onclick = onTap;
}

/** A heading with "→" as HTML: the arrow drawn (the display font has no good one), and each
 *  side kept on one line, so a long heading breaks at the arrow. */
const arrowHtml = (text: string): string =>
  !text.includes("→") ? esc(text) : text.split("→").map(p => `<span class="nw">${esc(p.trim())}</span>`).join(`<i class="arr" aria-hidden="true"></i>`);

/** In the city game the story is the City Hall's levels: chapter i takes it to level i + 2. */
const head = (i: number, title: string) => HAS_CITY
  ? t("Now: {now} (Lv {n}) → Next: {next} (Lv {m})", { now: t(hallTitle(i + 1)), n: i + 1, next: t(hallTitle(i + 2)), m: i + 2 })
  : t("Chapter {n}: {title}", { n: i + 1, title: t(title) });
/** What the town is called at a City Hall level (data/story.ts; the first level is the hamlet
 *  it starts as). Skyrise has no City Hall: its chapter titles stand in. */
export const hallTitle = (level: number): string => HAS_CITY
  ? HALL_TITLES[Math.max(1, Math.min(HALL_TITLES.length - 1, level))]
  : level <= 1 ? "Hamlet" : (CHAPTERS[level - 2] ?? CHAPTERS[CHAPTERS.length - 1]).title;
/** The City Hall's last level. */
const hallMax = () => CHAPTERS.length + 1;
/** Pip's story beat for a City Hall level (one short line). */
export const hallBeat = (save: SaveData, level: number): string => (HAS_CITY && HALL_BEATS[level] ? say((level === 1 && isleHello(save)) || HALL_BEATS[level], save) : "");
/** The first neighbor's own line for a City Hall level (data/story.ts NEIGHBOR_BEATS), as a
 *  row for the level-up card ("" when they have nothing to say at that level). */
export const neighborBeat = (save: SaveData, level: number): string => (HAS_CITY && NEIGHBOR_BEATS[level] ? say(NEIGHBOR_BEATS[level], save) : "");
const neighborBeatHtml = (save: SaveData, level: number): string => {
  const line = neighborBeat(save, level);
  return line ? `<li class="hu-neighbor"><span aria-hidden="true">☕</span><div><small>${esc(t("Your neighbor"))}</small><q>${esc(line)}</q></div></li>` : "";
};
/** A chapter's introduction, with this island's own line after it (data/isles.ts). */
const introText = (save: SaveData, i: number, c: Chapter): string => { const extra = HAS_CITY ? isleLine(save, i) : ""; return extra ? `${say(c.intro, save)} ${say(extra, save)}` : say(c.intro, save); };
/** What the City Hall's next level opens, as a line for the goal list ("" if nothing). */
function opensHtml(level: number): string {
  if (!HAS_CITY) return "";
  const names = hallOpens(level).map(b => t(b.name));
  // (A City Hall level can open more than one district: Downtown and the Beach Resort.)
  for (const land of LAND.filter(l => landHall(l.id) === level)) names.push(t(land.name));
  return names.length ? `<li class="plan-opens"><span>🔓</span>${esc(t("Level {n} opens: {list}", { n: level, list: names.join(", ") }))}</li>` : "";
}

function num(n: number, cash = false): string { return cash || n >= 1e6 ? coins(n) : fmt(n); }

/** The City Plan road: one step per chapter (done, this one, still ahead), and what's next. */
function planRoad(save: SaveData): string {
  // (The city game names the level its goals lead to: this chapter's.)
  const i = chapterIndex(save), next = HAS_CITY ? CHAPTERS[i] : CHAPTERS[i + 1];
  return `<li class="plan-road"><div>${CHAPTERS.map((c, k) => `<i class="${k < i ? "done" : k === i ? "now" : ""}" title="${esc(t(c.title))}"></i>`).join("")}</div>
    <small>${esc(next ? (HAS_CITY ? t("City Hall level {n} of {total} · next: {title}", { n: i + 1, total: CHAPTERS.length + 1, title: t(next.title) }) : t("City Plan: chapter {n} of {total} · next: {title}", { n: i + 1, total: CHAPTERS.length, title: t(next.title) })) : t("City Plan: the last chapter!"))}</small></li>`;
}

function goalsHtml(save: SaveData, c: Chapter): string {
  return planRoad(save) + (HAS_CITY ? `<li class="plan-to"><b>${esc(t("To reach City Hall level {n}:", { n: chapterIndex(save) + 2 }))}</b></li>` : "") + opensHtml(chapterIndex(save) + 2) + c.goals.map(g => {
    const done = goalDone(save, g), how = !done && g.kind ? GOAL_HOW[g.kind] : "";
    return `<li class="${done ? "done" : "todo"}"${!done && g.kind ? ` data-goal="${g.kind}"${g.biz ? ` data-biz="${esc(g.biz)}"` : ""} role="button" tabindex="0"` : ""}><span>${done ? "✓" : ""}</span><div class="g-txt">${esc(goalText(g))}${how ? `<small class="g-how">${esc(t(how))}</small>` : ""}</div>
      <em>${done ? "" : `${num(Math.min(g.have(save), g.need), g.cash)} / ${num(g.need, g.cash)}`}${!done && g.kind ? `<i class="g-go" aria-hidden="true"></i>` : ""}</em></li>`;
  }).join("");
}

function show(chapter: string, text: string, goals: string, reward: string, button: string, onOk: () => void, cancel = "", dismiss = !!cancel): void {
  const no = $<HTMLButtonElement>("mayor-no");
  // A choice or a question that can be turned down also closes by tapping outside the card.
  $("mayor").onclick = e => { if (dismiss && e.target === $("mayor")) $("mayor").hidden = true; };
  no.hidden = !cancel;
  no.textContent = cancel;
  no.onclick = () => { $("mayor").hidden = true; };
  $("mayor-face").innerHTML = storyFace(reward ? "happy" : "talk");
  // (Pip's name back, after a neighbour spoke; Skyrise's card is the Sky City plan.)
  $("mayor-name").textContent = HAS_CITY ? t("Mayor Pip") : t("Zephyr");
  $("mayor").classList.remove("neighbour", "hall-up", "fin-card");
  $("mayor-chapter").innerHTML = arrowHtml(chapter);
  $("mayor-text").textContent = text;
  $("mayor-goals").innerHTML = goals;
  $("mayor-goals").hidden = !goals;
  $("mayor-reward").innerHTML = reward;
  $("mayor-reward").hidden = !reward;
  const ok = $<HTMLButtonElement>("mayor-ok");
  ok.textContent = button;
  // A card that only closes (the residents list, a resident with no wish) gets a quiet
  // button: the bright pink one is kept for an action.
  const quiet = button === t("Close");
  ok.classList.toggle("btn-primary", !quiet);
  ok.classList.toggle("btn-secondary", quiet);
  ok.onclick = () => { $("mayor").hidden = true; onOk(); };
  $("mayor").hidden = false;
  ok.focus();
  // A goal not done yet: tapping it closes the card and takes you where you do it.
  $("mayor-goals").querySelectorAll<HTMLElement>("[data-goal]").forEach(li => {
    li.onclick = () => { $("mayor").hidden = true; goalTap(li.dataset.goal as NonNullable<ChapterGoal["kind"]>, li.dataset.biz); };
  });
}

/** Opens Pip for the current chapter: a celebration if it's done, else its goals. */
export function openMayor(save: SaveData, persist: () => void, celebrate: () => void, after: () => void): void {
  const i = chapterIndex(save), c = CHAPTERS[i];
  if (!c) return;
  // (The city game's level-up is its own celebration: see hallReward and the app's hallLevelUp.)
  if (chapterReady(save) && !HAS_CITY) {
    const r = claimChapter(save)!;
    persist();
    celebrate();
    confetti();
    fireworks(4);
    const next = CHAPTERS[i + 1];
    show(t("Chapter {n} complete!", { n: i + 1 }), say(c.outro, save), "",
      `<span>${r.cash ? `+${esc(coins(r.cash))}` : `+${r.stars} ★`}</span><span>+${r.crystals} 💎</span>`,
      next ? t("On to chapter {n}!", { n: i + 2 }) : t("Back to building!"),
      () => { if (next) { introduce(save, persist); } after(); });
    return;
  }
  // (The city game: what the City Hall itself does, under its goals.)
  show(head(i, c.title), introText(save, i, c), goalsHtml(save, c) + (HAS_CITY ? `${identityRowHtml(save)}<p class="pp-purpose lm">🏛️ ${esc(hallPurpose(save))}</p>` : ""), "", t("Let's build!"), after);
  // (The town's identity: its row opens the choice, logic/identity.ts.)
  wireIdentityRow($("mayor-goals"));
}

/** The City Hall's level-up card, after its celebration: one card with everything. The town's
 *  new title, the reward, what the level opens, and the next level's three goals; Pip says
 *  one line. One button. (It replaces the old chapter-done card and the next chapter's
 *  introduction, which came one after the other.) `level` is the hall's new level. */
export function hallReward(save: SaveData, level: number, r: { cash: number; crystals: number }, onOk: () => void, onShare?: () => void): void {
  const done = CHAPTERS[level - 2], next = CHAPTERS[level - 1], u = hallUnlocks(level);
  const title = t(hallTitle(level));
  const chips: string[] = [
    ...u.businesses.map(b => `<i class="hu-chip">${esc(t(b.name))}</i>`),
    ...u.lands.map(l => `<i class="hu-chip">${esc(l.icon)} ${esc(t(l.name))}</i>`),
    ...u.gates.map(g => `<i class="hu-chip">${esc(t(GATE_NAME[g]))}</i>`),
    // (The city game: more room for each kind, grander homes, and the decorations it opens.)
    ...(HAS_CITY ? BUILD_CATS.filter(c => capFor(level, c) > capFor(level - 1, c)).map(c => `<i class="hu-chip cap">${CAT_ICON[c]} ${esc(t(CAT_NAME[c]))} ${capFor(level - 1, c)} → ${capFor(level, c)}</i>`) : []),
    ...(HAS_CITY && level + 1 < PROP_TIERS.length ? [`<i class="hu-chip">🏙️ ${esc(t(PROP_TIERS[level + 1]))}</i>`] : []),
    ...(HAS_CITY ? PLACE_ITEMS.filter(it => !it.won && it.hall === level).map(it => `<i class="hu-chip">${it.icon} ${esc(t(it.name))}</i>`) : []),
  ];
  // (A new town rank: its landmark, and every business earning more for good.)
  if (u.rank > 0) chips.push(`<i class="hu-chip wide">✨ ${esc(t(RANKS[u.rank].unlock))}</i>`, `<i class="hu-chip">${esc(t("+{pct}% earnings", { pct: Math.round(RANK_BONUS * 100) }))}</i>`);
  const goals = next ? next.goals.map(g => {
    const ok = goalDone(save, g);
    return `<li class="${ok ? "done" : "todo"}"><span>${ok ? "✓" : ""}</span><div class="g-txt">${esc(goalText(g))}</div><em>${ok ? "" : `${num(Math.min(g.have(save), g.need), g.cash)} / ${num(g.need, g.cash)}`}</em></li>`;
  }).join("") : "";
  // (The last level: the finale comes next, and with it a new island.)
  if (!next && HAS_CITY) chips.push(`<i class="hu-chip wide">🏝️ ${esc(t("New island"))}</i>`);
  const html = `<li class="hu-hero"><small>${esc(save.cityName ? t("{city} is now", { city: save.cityName }) : t("Welcome to"))}</small><b>${esc(title)}</b>
      <div class="hu-pay"><i>+${esc(coins(r.cash))}</i><i>+${r.crystals} 💎</i></div>${onShare ? `<button type="button" class="hu-share" id="hu-share"><span aria-hidden="true">📮</span> ${esc(t("Share my city"))}</button>` : ""}</li>`
    + neighborBeatHtml(save, level)
    + (chips.length ? `<li class="hu-head">${esc(t("Now open"))}</li><li class="hu-chips">${chips.join("")}</li>` : "")
    + (next ? `<li class="hu-head">${esc(t("Next: City Hall level {n}", { n: level + 1 }))}</li>${goals}` : "");
  show(t("City Hall level {n}!", { n: level }), hallBeat(save, level) || (done ? say(done.outro, save) : ""), html, "", next ? t("Let's build!") : t("Let's celebrate!"), () => {
    onOk();
    // (Buildaroo has no towers, so the tower game's rating ask never comes: a City Hall
    // level-up, just celebrated and rewarded, is the city's happy moment to ask.)
    if (level >= 3) window.setTimeout(() => askForReviewIf(true), 1500);
  });
  $("mayor-face").innerHTML = mayorSvg("happy");
  $("mayor").classList.add("hall-up");
  $("mayor-goals").scrollTop = 0;
  // (Sharing keeps the card open: it's still the moment to celebrate.)
  const share = document.getElementById("hu-share");
  if (share && onShare) share.onclick = e => { e.stopPropagation(); onShare(); };
  // (This card was the next chapter's introduction too: Pip doesn't introduce it again.)
  if (next && save.chapters.seen < level - 1) save.chapters.seen = level - 1;
}

/** Pip introduces the current chapter once (the first time the player reaches it). */
export function introduce(save: SaveData, persist: () => void): boolean {
  const i = chapterIndex(save), c = CHAPTERS[i];
  if (!c || save.chapters.seen >= i) return false;
  save.chapters.seen = i;
  persist();
  // Its goals are already done: no introduction, the strip says "Chapter complete!" instead.
  if (chapterReady(save)) return false;
  show(head(i, c.title), introText(save, i, c), goalsHtml(save, c), "", t("Let's build!"), () => {});
  return true;
}

/** Pip says something outside the chapters (one button to close). */
/** Pip offers a choice: each option is a button in the list; the main button closes. */
export function mayorChoice(title: string, text: string, options: { label: string; sub: string; onPick: () => void; swatch?: [string, string]; on?: boolean }[], button: string): void {
  show(title, text, options.map((o, i) => `<li class="mayor-pick${o.on ? " on" : ""}"><button type="button" data-pick="${i}">${o.swatch ? `<i class="pick-sw" style="--p1:${esc(o.swatch[0])};--p2:${esc(o.swatch[1])}"></i>` : ""}<b>${esc(o.label)}</b><small>${esc(o.sub)}</small></button></li>`).join(""), "", button, () => {}, "", true);
  $("mayor-goals").scrollTop = 0;
  $("mayor-goals").querySelectorAll<HTMLButtonElement>("[data-pick]").forEach(b => { b.onclick = () => { $("mayor").hidden = true; options[Number(b.dataset.pick)].onPick(); }; });
}

/** Pip with a checklist (the same list as a chapter's goals). */
export function mayorList(title: string, text: string, items: { done: boolean; text: string; note: string }[], button: string, onOk: () => void = () => {}): void {
  show(title, text, items.map(x => `<li class="${x.done ? "done" : ""}"><span>${x.done ? "✓" : ""}</span>${esc(x.text)}<em>${esc(x.note)}</em></li>`).join(""), "", button, onOk);
}

/** Pip's card with any list of rows (the finale's stats, the new island's offer): `rows` is
 *  the list's HTML; one main button and an optional second one. */
export function mayorPanel(title: string, text: string, rows: string, button: string, onOk: () => void, cancel = "", cls = ""): void {
  show(title, text, rows, "", button, onOk, cancel, true);
  $("mayor-face").innerHTML = storyFace("happy");
  if (cls) $("mayor").classList.add(cls);
  $("mayor-goals").scrollTop = 0;
}

export function mayorNote(title: string, text: string, button: string, onOk: () => void = () => {}, cancel = ""): void {
  show(title, text, "", "", button, onOk, cancel);
}

/** The City Hall's level-up banner: a burst of light, "CITY HALL" and the new level, gone
 *  after a couple of seconds. */
export function hallBanner(level: number, city = "", sub = t("Your town grows!")): void {
  cityBanner(city ? `${city} · ${t("City Hall")}` : t("City Hall"), t("Level {n}", { n: level }), sub, 1900);
}
/** A big celebration banner (the City Hall's level-ups, population milestones). */
export function cityBanner(small: string, big: string, sub: string, ms = 2200): void {
  document.querySelector(".hall-banner")?.remove();
  const el = document.createElement("div");
  el.className = "hall-banner";
  el.setAttribute("role", "status");
  el.innerHTML = `<i class="hb-rays"></i><div class="hb-card"><small>${esc(small)}</small><b>${esc(big)}</b><em>${esc(sub)}</em></div>`;
  document.body.appendChild(el);
  window.setTimeout(() => el.classList.add("out"), ms);
  window.setTimeout(() => el.remove(), ms + 500);
}

/** A neighbour's face: a round, smiling face with their own skin, hair and shirt colours. */
export function neighbourFace(seed: number): string {
  const skins = ["#f6d0b0", "#e8b48a", "#c98a5e", "#8d5a3a", "#f2c39a", "#5a3a26"];
  const hairs = ["#3a2a1a", "#c0504d", "#f2c94c", "#1f1a17", "#8a5a3a", "#6a6f99", "#e8457a"];
  const shirts = ["#4f8bff", "#19a87a", "#ff8a3b", "#b48cff", "#ff4f8b", "#ffd23f"];
  const sk = skins[seed % skins.length], hr = hairs[(seed >> 3) % hairs.length], sh = shirts[(seed >> 5) % shirts.length], long = (seed >> 7) % 2 === 0;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#e9f4ff"/>
    <path d="M18 100c2-20 15-30 32-30s30 10 32 30z" fill="${sh}"/>
    ${long ? `<path d="M24 58c-4-26 6-42 26-42s30 16 26 42l-6-2c0-14-8-24-20-24s-20 10-20 24z" fill="${hr}"/>` : ""}
    <circle cx="50" cy="50" r="22" fill="${sk}"/>
    <path d="M28 46c0-15 10-24 22-24s22 9 22 24c-6-8-14-11-22-11s-16 3-22 11z" fill="${hr}"/>
    <circle cx="42" cy="51" r="2.8" fill="#2a1f3e"/><circle cx="58" cy="51" r="2.8" fill="#2a1f3e"/>
    <circle cx="37" cy="58" r="3.5" fill="#ff8aa8" opacity=".55"/><circle cx="63" cy="58" r="3.5" fill="#ff8aa8" opacity=".55"/>
    <path d="M43 60c4 4 10 4 14 0" fill="none" stroke="#2a1f3e" stroke-width="2.4" stroke-linecap="round"/></svg>`;
}

/** A neighbour talks (a request, a thank-you): their own face and name in Pip's card. */
export function neighbourNote(name: string, seed: number, eyebrow: string, text: string, reward: string, button: string, onOk: () => void, cancel = ""): void {
  show(eyebrow, text, "", reward, button, onOk, cancel);
  $("mayor-face").innerHTML = neighbourFace(seed);
  $("mayor-name").textContent = name;
  $("mayor").classList.add("neighbour");
}

/** Pip asks for a name: a text box in his card (with a suggestion filled in). */
export function mayorAsk(title: string, text: string, value: string, label: string, button: string, onOk: (v: string) => void, cancel = ""): void {
  show(title, text, `<li class="mayor-input"><input type="text" id="mayor-input" maxlength="18" autocomplete="off" spellcheck="false" aria-label="${esc(label)}" value="${esc(value)}"></li>`, "", button, () => onOk(($("mayor-input") as HTMLInputElement).value), cancel);
  const inp = $("mayor-input") as HTMLInputElement;
  inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("mayor-ok").click(); } };
  window.setTimeout(() => { inp.focus(); inp.select(); }, 50);
}

let goalTap: (kind: NonNullable<ChapterGoal["kind"]>, biz?: string) => void = () => {};
/** What tapping a goal does (set by the town: open Build, a business, the company...). */
export function setGoalTap(f: (kind: NonNullable<ChapterGoal["kind"]>, biz?: string) => void): void { goalTap = f; }
