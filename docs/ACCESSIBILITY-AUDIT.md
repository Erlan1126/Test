# Accessibility audit: Buildaroo, Skyrise, Lumen Rush

**Standard:** WCAG 2.1 AA (+ Apple's 44 pt tap targets) · **Date:** 2026-12-05
**Method:** axe-core 4.x over every sheet reachable from the home screen at 390×844 (Buildaroo 15 sheets,
Skyrise 17, Lumen Rush 8), plus a tap-area sweep and a code read of the labels.
Screen-reader and real-phone checks are in the deploy checklist (`docs/LAUNCH-DEPLOY-CHECKLIST.md` §4).

## Summary

| | Before | After |
|---|---|---|
| Buildaroo axe violations | 4 rules / 15 nodes | **0** |
| Skyrise axe violations | 5 rules / 25 nodes | 1 rule (accepted, see below) |
| Lumen Rush axe violations | 2 rules / 3 nodes | **0** |

## Findings and fixes

| # | Issue | WCAG | Severity | Fix |
|---|---|---|---|---|
| 1 | Locked district buttons were an icon only, no name | 4.1.2 | 🔴 Critical | `aria-label="Locked"` (translated) |
| 2 | `aria-checked` on plain buttons (Buy ×1/×10/×100/MAX) | 4.1.2 | 🔴 Critical | `role="radio"` + `aria-checked` on every option |
| 3 | Mission reward tags: gold on cream, 1.35:1 | 1.4.3 | 🔴 Critical | Deeper gold `#8a6100` on light sheets (5.2:1) |
| 4 | Shop star prices / "Equipped": 1.4:1 and 2.6:1 | 1.4.3 | 🟡 Major | `#8a6100` (5:1) and `#c2185b` (5.9:1) on light sheets |
| 5 | Sheet subtitles and muted labels `#7a70a8`, 3.99:1 | 1.4.3 | 🟡 Major | `#665c96` everywhere (5.3:1); tab labels `#5e5490` (5.4:1) |
| 6 | Spoken names didn't contain the visible text (crystals counter, level button, journey stages, Lumen speed chip) | 2.5.3 | 🟡 Major | Names now start with what's shown, e.g. "Lv 4, Your builder profile", "120 Sky Crystals", "3. Niagara, 2 of 3 stars" |
| 7 | Small controls: mission Swap (22 px), segmented buttons (29 px), Lumen switches (30 px) and corner icons (36 px) | 2.5.5 | 🟢 Minor | Invisible `::before` hit areas grow them to 44 px; nothing moves on screen |
| 8 | Lumen sheets scroll but couldn't take keyboard focus | 2.1.1 | 🟢 Minor | `tabindex="0"` on the sheet cards (no ring on touch) |

## Accepted / not changed

- **Pinch-zoom is off** (`maximum-scale=1`): pinch drives the game camera. The in-game *Bigger text*
  setting covers 1.4.4 instead.
- **Skin cards and business cards** (Skyrise shop, tycoon rooms) say "Glass Tower, equipped" /
  "Run Coffee Cart": the name starts with the visible title, so voice control still works; axe flags
  the extra words. Left as is.
- **Gems and crystals share the 💎 icon** in a few toasts (copy review): a design call for after
  the freeze, logged in `docs/TECH-DEBT.md`.

## Regression tests

- `tests/a11y-markup.test.ts` (shared): button names, radio states, contrast of the fixed colours, tap areas.
- Lumen Rush `tests/run.js`, section "Lumen Rush: accessibility": names, voice-control names,
  switch states and 44 px tap areas on 7 screens (28 checks).
