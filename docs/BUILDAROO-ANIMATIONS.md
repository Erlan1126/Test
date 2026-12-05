# Buildaroo animations, one by one (Dec 2026 motion pass)

The game had 138 CSS animations and about a dozen 3D town moments, written over many rounds.
Each one was fine alone, but together they didn't feel like one game: big cards bounced 20-40%
past their spot, small things barely moved, a dozen buttons bobbed non-stop at seven different
speeds, things popped in but vanished in a single frame, and two animations were broken.

## The motion language (src/ui/motion.css, src/core/ease.ts)

| Rule | Value |
|---|---|
| Come in | ease-out, `--ease-out` cubic-bezier(0.22, 1, 0.36, 1), 300 ms for cards and pop-ups |
| Leave | ease-in, about two thirds of the time (190 ms). Nothing blinks out |
| Overshoot | big surfaces ~3% (`--ease-settle`); small icons, badges, coins ~10-20% (`--ease-spring`, `--ease-pop`) |
| Press / release | press 70 ms, release springs back in 240 ms |
| "Tap me" | one hop and a rest on a shared 2.4 s beat (`--beat`) |
| Squash & stretch | 3D buildings keep their volume: taller means narrower (`keepVolume`) |
| Cost | only transform and opacity animate every frame (nothing relays the page) |
| Less motion | every new loop and bounce is off with the phone's or the game's "Less motion" |

## The list

| # | Animation | Where | What was off | What it does now |
|---|---|---|---|---|
| 1 | Confetti shower | `fx.confetti()` (level-ups, goals, big moments) | **Broken.** A second `@keyframes fx-fall` (the Flower Shop's petals) overrode it, so confetti drifted 36 px and faded | Bursts out, falls with gravity, flutters (`fx-confetti`); the petals got their own name (`room-fall`) |
| 2 | Fireworks trail | `fx.fireworks()` | **Broken.** A second `@keyframes fx-rise` (the businesses' steam) overrode it: no rocket climbed | The rocket climbs and slows before the burst (`fx-trail`); the steam got its own name (`room-rise`) |
| 3 | Sparks | `fx.burst()` on buys and rewards | Grew while they faded out, so they ended at full size | Pop bigger, fly out, shrink to nothing |
| 4 | Pop on a tapped reward | `.pop` | Uniform scale up and back | Squash, stretch, settle |
| 5 | Floating word ("Speed ×2!") | `fx.floatLabel()` | One curve for the whole thing | Pops in, drifts, speeds up as it fades |
| 6 | Message pop-up (toast) | `#toast` | 40% overshoot on the whole card; vanished in one frame | Slides down and settles, icon pops a beat later, slides up and fades when it goes |
| 7 | Building card | `#tcy-card` | Bounced 30% past; vanished in one frame on close | Rises and settles; slides down when closed; level badge squashes and stretches |
| 8 | Menus (sheets) | `.modal > .sheet`, card cascade | Cards in the cascade overshot 30% | Slide up and settle; cascade is a gentle 40 ms stagger; closing is ease-in |
| 9 | Next step pill and coach | `.tcy-next`, `.tcy-coach` | 30-40% overshoot; the pill vanished in one frame; the arrow nudged non-stop; the press scale never showed (the entrance held the transform) | Settles in, slides away on hide, arrow nudges on the shared beat, press shows |
| 10 | Mayor Pip's card | `.mayor-card` | 40% overshoot on a big card | Up and settle |
| 11 | "Tap me" bobbing | 14 selectors on `ready-bob` | Non-stop bobbing at 0.7-1.6 s, all out of step | One hop with a squash, then rest, on one beat |
| 12 | Bubbles over the town | `.tag` | Appeared with no entrance; their float **restarted every time the bubbles redrew** (every second while a countdown runs), so they jumped | Pop in when new; float on one beat whose phase survives redraws (`tagMotion` in `ui/motion.ts`); shrink a little as they fade; squish on press |
| 13 | Button press | `.card-main`, sheet/card/bar buttons, `.btn` | Snapped back in 60-80 ms (stiff) | Instant press, springy release |
| 14 | Guide hand | `#guide-hand` | Floated by animating `margin-top` (relays the page every frame) | Taps: down, squash, back up, rest, on `translate` |
| 15 | Reaction bubbles | `.tcy-react .react-bub` | Drift animated `margin-top` | Same look on `translate`/`scale` |
| 16 | Level-up confetti | `.lu-confetti span` | Fell at one flat speed | Falls with gravity |
| 17 | City Hall banner | `.hall-banner` | Fine; exit a bit slow | Same pop, quicker exit |
| 18 | Parade banner | `.parade-banner` | 50% overshoot | Settles like every other card |
| 19 | Coins flying to the counter | `.fly-coin` | Shrank to half and faded before arriving | Wind-up, accelerating arc, lands on the counter |
| 20 | Money counter | `#tcy-coins.pulse` | Uniform scale | Squash-and-glow as coins land |
| 21 | Buy bounce (3D) | `BizJuice.pulse` | 300 ms, 2.5 wobbles: read as a shiver | Anticipation squash, stretch past its height, damped settle (`bounce`), 440 ms, keeps its volume |
| 22 | Sale bounce (3D) | `bizcity` live pulse | Every sale stretched the building 20% taller with wobbles: the street was always jumping | A soft 5% breath, once |
| 23 | Building grows (3D) | `bizcity` rising + `juiceLive` | Rose, then a second separate bounce 1.25 s later | One rise: up fast, a touch past, settle, narrower going up and wider landing; confetti as it lands |
| 24 | New city blocks / district rise (3D) | `bizcity` | Its own curve | Same `riseSpring` as every building |
| 25 | City Hall level-up rise (3D) | `renderer3d.hallLive` | Its own back-ease | Same `riseSpring` + squash as every building |
| 26 | Camera glide (3D) | `renderer3d` town camera | Jumped to full speed on the first frame (exponential follow), so every tap jolted | Critically damped spring: eases out and in; a finger still moves it 1:1 |
| 27 | Selection ring (3D) | `renderer3d.selRing` | Appeared at full size | Pops in under the tapped building |

| 28 | Build shop | `#tcy-modes` (`openCityShop`) | Rows appeared all at once; the story star pulsed on its own faster beat | Rows and items cascade in on opening or switching shelf (not on a redraw after a buy); the picked tab pops; tabs and items press and spring back; the star twinkles on the shared beat |
| 29 | Placing a building | `.lot-bar`, `.tag.bub.lot-place` | The bar vanished in one frame; every "+" appeared at once with a growing-shadow pulse | The bar settles in and slides away (`leaveRemove`); the "+" bubbles pop in one after another and breathe with a ring on the shared beat; a burst where the building is placed |

Untouched on purpose (already right, or Skyrise-only): the splash, count-ups (`fx.countUp`),
coin bursts (`fx-coin`), tab slides, the Hall banner's rays, the parade, weather, people and cars.

## The new Build button and placement

The "Redesign Buildaroo building and progression" thread is replacing the build flow (central
Build button, then pick a spot). Its menu and placement ghost should use the same tokens:
`--ease-out` / `--ease-settle` for the menu coming in, `--t-exit` + `--ease-in` going out,
`--ease-pop` for the item icons, `hop` for a spot that can be built on, and `riseSpring` +
`keepVolume` from `src/core/ease.ts` for the building landing on its spot.

## Checking it

Frame strips at iPhone SE size (375x667) come from a virtual clock (every frame is a fixed
step of game time), before and after, for each animation that can be triggered from `?debug`
(`__fx`, `__toast`, `__modal`, `__app`).
