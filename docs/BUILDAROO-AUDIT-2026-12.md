# Buildaroo audit, 8 December 2026

Buildaroo is the city tycoon (the `city` build of this repo, `npm run build:city`). The master
plan paused it with a decision due 9 March. This audit says where it really stands, what a
well-loved city or tycoon game has that it still lacks, and a launch date that leaves Skyrise
(soft launch 9 February) and Lumen Rush (worldwide 15 June) alone.

## Where it stands

It is much further along than "paused" suggests.

- **Content:** 62 businesses (10 in town, 4 in the Arts Quarter, 6 in each of 8 districts),
  10 City Hall levels told as Mayor Pip's City Plan, homes, shops, parks and decorations on
  lots, headquarters that grow, builders, a New Era reset, daily goals, events (snow days,
  festivals, Advent), friends' cities and a leaderboard.
- **Systems that interact:** where a lot goes matters. Homes give nearby businesses
  customers, parks raise the rent of homes in range, shops need homes nearby
  (`src/logic/lotroles.ts`, `src/logic/purpose.ts`). This is the Pocket City kind of
  decision, not only "buy the next level".
- **Store package:** name, listing, screenshots, preview video, privacy answers and app id
  `com.bigbrucestudios.buildaroo` are in `store/buildaroo/`.
- **Quality bar:** `docs/BUILDAROO-QUALITY-BAR.md`. Every line that a browser can check
  passed on 28 November (PR #30).

## Automated bug hunt (this audit)

| Check | Result |
|---|---|
| `npm run typecheck` | Clean |
| `npm test` | 700 of 700 pass (88 files) |
| `npm run build:city` | Builds |
| Every screen and sheet at 375 px (`scripts/qa-city-screens.cjs`) | 0 script errors. Only notes: long shop item descriptions are clamped (by design) |
| New UI bot (`scripts/qa-city-bot.cjs`): 5 runs, 1.5 to 4 game-hours each, tapping a brand-new city only through the screen | 0 script errors, no "undefined", "NaN" or {placeholder} text. The bot itself still stalls at City Hall 1 (it does not yet pick a lot in the Build sheet), so it covers the first hour's screens, not the whole game; teaching it to build is the next step |
| 35-day simulated player (`tests/city-playtest.test.ts`) | Finishes; see the pacing risk below |

**Pacing risk found.** In the repo's simulated player, City Hall 4 to 5 takes from day 2 to
day 9 (about 4 hours of play over 7 days) with no new business. The goal that holds it up is
"Build or upgrade 24 homes": with one builder, and that builder also busy on headquarters
(45 minutes to 1.5 hours each), only about 3 home builds finish a day. The other pacing model
(`scripts/pacing-model.ts`, a player who always puts the builder on the goal first) reaches
City Hall 5 in about 3 hours, so the wall appears only for players who spend their builder on
headquarters. A free second builder at City Hall 4 removes it (City Hall 5 by day 3.7 in the
simulated player) but also moves City Hall 10 from about day 16 to day 11 and breaks four of
the pacing model's tuning tests. This needed a deliberate retune, not a quick patch.

**Retuned (9 December):** the goal now asks for 15 homes. Past the first fifteen, home builds
take 15 minutes to 1.5 hours each, and one builder finishes about one a visit. The simulated
player (now following the Next step card, homes before headquarters) reaches City Hall 5 after
2 hours of play (about day 4) instead of 3.5 to 4.7 hours (day 7 to 9); the goal-first model is unchanged (2 h 33 m). All 700 tests pass. PR #89.

## What well-loved city and tycoon games have, and Buildaroo's gaps

| What players love (source) | Buildaroo today | Gap |
|---|---|---|
| Decisions with consequences: systems that affect each other, swings that matter, "easy to learn, hard to master" ([Game Developer, Bobrov](https://www.gamedeveloper.com/design/what-should-we-do-with-mediocre-gameplay-depth-in-management-games-)) | Lot placement matters (customers, rent, parks) | Mostly upward numbers; nothing ever goes wrong or needs fixing. One "problem" system (a busy street, a complaint, a power cut) would add the swings |
| Goal variety; monotony is the main cause of churn; events and live ops ("no events, no game") ([AppQuantum 2025](https://appquantum.com/news/october-2025/once-again-on-how-to-make-tycoons-in-2025-with-links-and-examples.html)) | Varied City Plan goals, daily goals, seasonal events | Good. Too many side systems compete in the first days (Advent, spin, contest, pass); the earlier purpose review asked for one progress system in front (`docs/PURPOSE-PLAN.md`), not done yet |
| A living city you can look into; great look and sound at every zoom; cities shared with friends ([TouchArcade, Pocket City 2](https://toucharcade.com/2023/04/18/pocket-city-2-review-mobile-iphone-ipad-premium-city-builder/)) | Shoppers, tram, the first neighbor's story, "Look inside", friends' cities | The neighbor's story stops early: a story beat for every City Hall level was planned and not built |
| Not buried in menus (the main complaint about Pocket City 2, same source) | Company, Build, Goals, Shop, More, Earnings, Collection, Scrapbook, Land, Spin, Advent... | Many sheets. Trim or fold for launch |
| Device heat and bugs in big cities (same source) | Untested on a real phone | Needs TestFlight: smooth town with every district, cold start under 3 s, battery saver |

## What still blocks launch

1. **Real-phone checks** (performance, safe areas, offline, killing the app mid-build): needs
   TestFlight and a Play internal track, which need the store accounts, which need the LLC.
2. **The City Hall 4 pacing retune** (above).
3. **First-days focus:** one progress system in front; side systems open later.
4. **A five-person playtest** of the first 30 minutes ("What is the goal? What did you change?
   What are you looking forward to?").
5. **Store screenshots** retaken from the final build.

## Launch timeline (keeps Skyrise and Lumen Rush first)

Buildaroo and Skyrise share one codebase, so every Skyrise fix helps Buildaroo too.

| When | What |
|---|---|
| Now to 9 Feb | Skyrise soft launch has priority. Buildaroo: tooling and small fixes only |
| 4 Jan to 28 Mar | Lumen Rush identity pass (the main build work) |
| Feb to Jun, in gaps | Buildaroo pacing retune, first-days focus, neighbor story beats (each a small PR) |
| 15 Jun | Lumen Rush worldwide (untouched) |
| 12 Jul to 27 Aug | Buildaroo closed beta on TestFlight and Play internal: real-phone checks, five-person playtest, fixes |
| Tue 5 Oct 2027 | Buildaroo soft launch (same countries as Skyrise) |
| Tue 16 Nov 2027 | Buildaroo worldwide, only if day-1 retention is at least 35% over 200+ installs (the Skyrise gate), in time for the holidays |

Alejandro chose "later, after summer" on 9 December 2026 (over a 13 July soft launch). This
replaces the 9 March "decide" date in the master plan.
