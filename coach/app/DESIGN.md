# Sately design system (v4)

Owner: Design team. Coding team implements. Nothing ships to TestFlight until Design signs off on the build (see "Review gate").

Sately should feel like a calm, expensive instrument: Apple Fitness and Oura, not a children's game. The previous look (Sprout mascot, lavender world, Nunito, emoji, 3px "sticker" shadows, bouncy springs, garden and badges) is retired.

## 1. Principles

1. **Content first, chrome last.** Numbers and the next action lead. Surfaces are quiet neutrals; nothing decorates. (Oura's redesign rests on progressive disclosure and a semantic color language, with the interface "in the background so insights lead" [3][4].)
2. **One accent.** Deep green `--accent` means progress, selection and the primary action. Everything else is greyscale. Amber and red are semantic only (warning, error, delete), never decoration.
3. **The system font, the system sizes.** SF Pro through `-apple-system`, at Apple's text styles, following Dynamic Type on device [1].
4. **Restraint in motion.** Short, critically damped, purposeful; never bouncy, never in the way, always optional [2]. Things 3 is the bar: few features, each animation earns its place [5][6].
5. **No emoji, no mascots, no cartoons.** Line icons from one set at one stroke weight. Copy is plain and adult.
6. **Every pixel on the grid.** 4/8 spacing, fixed radii, aligned baselines. A design error is a bug.

## 2. Tokens (www/app.css, section 1)

Tokens live only in `:root` of `www/app.css`. Never hard-code a color, size, radius or duration in app.js. Inline `style=` is allowed only for data-driven values (a width percentage, a bar height).

### Color

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #F2F2F7 | #000000 | Screen background (iOS grouped) |
| `--surface` | #FFFFFF | #1C1C1E | Cards, list groups, sheet content |
| `--surface-2` | #F7F7F9 | #2C2C2E | Nested surface inside a card |
| `--ink` | #0B0B0F | #FFFFFF | Primary text |
| `--ink-2` | #636368 | #A1A1A8 | Secondary text (5.2:1+ on every light surface and fill, 4.97:1+ on dark fills) |
| `--ink-3` | #AEAEB2 | #5A5A5F | Placeholder, disabled, chevrons. Never body text |
| `--sep` | rgba(60,60,67,.18) | rgba(84,84,88,.55) | 0.5px hairlines |
| `--fill` / `--fill-2` | grey 12% / 20% | grey 24% / 36% | Inputs, segmented track, meter track, pressed |
| `--accent` | #1A6B4C | #4CC38A | THE accent (6.46:1 on white, 5.29:1 on fills, 7.68:1 on #1C1C1E) |
| `--accent-soft` | accent 10% | accent 14% | Selected backgrounds, pills |
| `--on-accent` | #FFFFFF | #00180D | Text on accent |
| `--warn` / `--warn-soft` | #A35200 | #FFB340 | Above range, heavy meal, rough day dot |
| `--bad` / `--bad-soft` | #D70015 | #FF6961 | Errors, delete |

Neutrals follow Apple's system greys so the app sits naturally next to iOS. Light secondary text is darkened from Apple's 60% grey to pass WCAG AA at 13pt.

### Type (Apple text styles at the default size [1])

Root is `font: -apple-system-body`, so `1rem` = the user's Body size and every token scales with Dynamic Type on iPhone. Browser fallback is 17px.

| Token | Size | Weight | Use |
|---|---|---|---|
| `--t-large` | 34 | 700 | Screen titles (h1) |
| `--t-title1` | 28 | 700 | Sheet titles |
| `--t-title2` | 22 | 600 | Stat values |
| `--t-title3` | 20 | 700 | Section titles (h2) |
| `--t-body` | 17 | 400 / 600 | Body / headline |
| `--t-subhead` | 15 | 400-600 | Secondary lines, controls |
| `--t-footnote` | 13 | 400-500 | Captions, helper text |
| `--t-caption` / `--t-caption2` | 12 / 11 | 500 | Axis labels, tab labels, legal |
| `--t-num-xl` | 56 | 700 | Hero numeral (protein ring, setup result) |
| `--t-num-l` | 34 | 700 | Tile numeral |

Rules: only 400, 500, 600, 700. All numbers use `font-variant-numeric: tabular-nums`. Sentence case everywhere; no ALL CAPS except the date eyebrow and section labels (13pt, +0.02em). Max 2 type sizes inside one card.

### Space, radius, elevation

- Spacing: 4, 8, 12, 16, 20, 24, 32, 40, 48 (`--s1`..`--s12`). Screen gutter 20 (16 under 380px wide). Card padding 16. Gap between cards 12. Section title top margin 32.
- Radius: 6 (cells), 10 (inputs), 14 (buttons, small tiles), 16 (cards), 22 (sheet top), full (pills, tab bar).
- Elevation: cards have **no shadow**; separation comes from `--surface` on `--bg`. Only floating layers carry `--shadow-float`: tab bar, toast. Sheets sit on a scrim.
- Hairlines are 0.5px `--sep`. No 2px borders anywhere.

### Motion

| Token | Value | Use |
|---|---|---|
| `--d-press` | 100ms | Button press (scale .98, opacity .85) |
| `--d-fast` | 160ms | Toggles, segmented, color changes |
| `--d-base` | 240ms | Screen fade, toast, scrim |
| `--d-sheet` | 380ms `--ease-sheet` | Sheet up |
| `--d-data` | 600ms `--ease` | Ring, meters, count-up |

Curves: `--ease` (0.2,0,0,1), `--ease-out` (0,0,0.2,1), `--ease-sheet` (0.32,0.72,0,1). No overshoot. No looping animation except the loading spinner and skeleton. No staggered entrances. Screens fade in once (opacity only). `prefers-reduced-motion` turns everything off. Never block input on an animation [2].

### Motion rules (Sately 5)

1. **Animate arrivals, not repetitions.** A screen fades in only when you arrive at a new screen. Redrawing the same screen after a log has no entrance animation (the `lastScreenKey` guard in app.js).
2. **Repeated taps get haptics, not motion.** Water +/-, easy protein, usuals and segment changes: no scale pop, count-up or toast on the 2nd and later taps within 3 seconds. The haptic still fires every time. The value changes instantly.
3. **Data moves once.** The ring and meters animate (600ms, `--ease`) only when the value changes by 10% of the goal or more, or on first draw that day. Smaller changes jump.
4. **One moving thing at a time.** If a sheet is opening, nothing else on the screen animates. A milestone sheet never opens within 2 seconds of another sheet closing.
5. **Nothing loops** except the spinner and the skeleton shimmer, which stop as soon as content arrives.
6. **Never block input.** Every animation can be interrupted. A tap during a sheet animation is handled immediately.
7. **Reduce Motion** (`prefers-reduced-motion: reduce`, read on each render): no transforms or scale. Sheets and the toast cross-fade over 160ms instead of sliding. The ring and meters jump to their value. Count-ups show the final number. Shimmer becomes a static `--skel` block. Haptics are unchanged. The CSS global rule already removes CSS animation. JS-driven motion (count-up, ring offset) must check `reduceMotion()`.
8. **Low Power Mode or slow devices:** never drop haptics; drop count-ups first.

### Haptics (Capacitor Haptics)

| Moment | Call |
|---|---|
| Segmented choice, switch, plan option, tab change | `selectionChanged()` |
| Log water, easy protein, usual, strength, shot, weight | `impact({style:"LIGHT"})` |
| Meal analyzed and saved | `impact({style:"MEDIUM"})` |
| Protein goal reached (once a day), milestone sheet | `notification({type:"SUCCESS"})` |
| Error toast | `notification({type:"WARNING"})` |

Match the haptic to the visual weight and never stack two on one action [2].

### Icons

`www/icons.svg`: 49 Lucide line icons (ISC license) [7], one viewBox, stroke set in CSS (`.i`: 1.75 stroke, 22px; `.i.sm` 16px; `.i.lg` 28px). Markup: `<svg class="i" aria-hidden="true"><use href="icons.svg#i-NAME"/></svg>`. If an external `<use>` ever fails in WKWebView, inline the file's symbols into index.html once, hidden with `width="0" height="0" style="position:absolute"`, and drop the `icons.svg` prefix.

Ids: syringe, pill, drop, dumbbell, camera, photos, barcode, pencil, bulb, chart, bars, lock, check, check-circle, star, star-fill, flame, trophy, utensils, scale, target, clock, alert, info, chevron-left, chevron-right, chevron-down, plus, minus, shield, calendar, today, person, file, share, heart, x, trash, cloud-off, external, settings, bell, apple-health, sparkle, refresh, search, type, history, list.

No other icon source, no emoji, no unicode glyphs as icons (✓ ★ ▼ ▲ 💉 ⚠︎ ⏳ 🌿 etc.).

## 3. Components

All live in `www/app.css`. Class names kept where the component survives.

| Component | Classes | Notes |
|---|---|---|
| Primary button | `button`, `.big` | Accent fill, 50-52px, radius 14. `.purple` is a legacy alias: rename to nothing (bare `button`) |
| Secondary | `.ghost` | `--fill` background, ink text |
| Destructive | `.danger` | `--bad-soft` background, red text |
| Text button | `.link` | Accent text, 44px hit target |
| Compact | `.small` | 34px capsule |
| Icon button | `button.icon` | 36px circle, `--fill` |
| Card | `.card` | Surface, radius 16, padding 16, no shadow |
| Card header | `.weekhead` | Title 17/600 left, accessory right |
| Grouped list | `.list` (new) | iOS settings rows: 48px min, hairlines, `.val` right, `.chev` icon |
| Pill | `.pill`, `.pill.warn`, `.pill.neutral` | Status only |
| Note | `.hint`, `.sync-note` | Neutral box, 16px icon left, 13pt grey text |
| Segmented | `.seg` | iOS segmented control (radio inputs or buttons) |
| Switch | `.toggle` | iOS 51x31 switch, accent when on |
| Field | `input`, `select`, `textarea` | Filled, no border, focus ring accent |
| Protein ring | `.hero-ring`, `.ring`, `.status`, `.feel-label` (new) | Replaces Sprout |
| Week strip | `.week` | 36px day circles, `.now` accent, `.shot` icon on fill, `.rough` amber dot |
| Goal rows | `.goal`, `.meter`, `.drops` | 6px meters, all accent |
| Tiles | `.duo`, `.tile`, `.big-num`, `.mini` | Equal height 132px |
| Picker rows | `.easy .scroller`, `.usual` | 128-148px cards on `--surface-2`, text only |
| Meals | `.meal` | Hairline rows |
| Chips | `.chip.l1/.l2/.l3` | Severity by weight: outline, ink outline, ink fill |
| Consistency grid | `.grid28`, `.grid28-x` (new) | Replaces garden |
| Stats row | `.stats` | 3 columns, hairline dividers |
| Milestones | `.milestones`, `.milestone`, `.milestone.on` (new) | Replaces badges |
| Weekly summary | `.summary` on a `.card` (new) | Replaces the letter from Sprout |
| Charts | `.chart .line/.area/.goal-line/.dot/.lbl`, `.bars` | Accent line, soft area, dashed grey goal |
| Sheet | `.sheet`, `.panel`, `.grab`, `[data-close]` | Bottom sheet, radius 22, scrim |
| Toast | `#toast` | Ink capsule above the tab bar, optional icon |
| Tab bar | `nav#tabs` | Floating material capsule, icons 24px |
| Loading | `.skel`, `.spinner` | Neutral |
| Empty state | `.empty` (new) | Icon 28px + one line |
| Focus card | `.card.focus`, `.eyebrow`, `.focus-text` (Sately 5) | One sentence + optional action, top of Today |
| Setup checklist | `.card.checklist`, `.steps-list`, `.tick` (Sately 5) | 3 steps, dismissible |
| Check-in | `.checkin` (Sately 5) | Fine / Queasy / Rough in the ring card |

### Removed classes (delete the markup that uses them)

`.sprout`, `.buddy`, `.bubble`, `.faces`, `.garden`, `.badges`, `.badge`, `.pot`, `.letter` (+ `.top`, `.sig`), `.grow`, `.celebrate`, `.easy .e` (emoji), `.idea` border, `.legend` stays only on the shot sheet. `button.purple` keeps working but should be dropped. Nunito: delete `www/fonts/nunito.woff2` and its preload in index.html. Update `<meta name="theme-color">` to #F2F2F7 (light) and #000000 (dark).

## 4. Copy voice

- The app speaks as itself, rarely, in short plain sentences. No mascot voice, no "Sprout", no baby talk ("tummy"), no exclamation marks, no emoji.
- Lead with the number or the action: "48 g to go", "Shot day", "Log a meal".
- Sentence case for every label and button. Verbs on buttons.
- Medical tone: calm and factual; "Not medical advice" stays in footers and sheets that give guidance.

## 5. Accessibility

- Text contrast at least 4.5:1 (checked for every token pair above), large numerals 3:1.
- Tap targets at least 44x44 measured on the element box (QA checks bounding boxes). Compact controls (`.small`, `.chip`, icon buttons) reach 44 with a transparent 5px border, so they look smaller than they are.
- Links inside sentences are underlined, never color alone.
- Every icon-only control has `aria-label`. Decorative icons get `aria-hidden="true"`.
- The ring has `role="img"` and an `aria-label` with the numbers.
- Layout must hold at Dynamic Type sizes up to AX1 without clipping: rows wrap, tiles grow, nothing has fixed text heights.

## 6. Review gate (Design sign-off)

Coding team sends the commit of every build candidate. Design renders every screen and sheet in `design/specs` at iPhone SE (375x667), iPhone 16 (393x852) and iPhone 16 Pro Max (440x956), light and dark, plus Dynamic Type XL on the standard size, and checks:

1. No emoji, no mascot, no unicode glyph icons, no Nunito, no lavender or legacy hex colors anywhere.
2. Matches the screen spec: order, copy, components, states (empty, loading, error, offline, free vs Pro).
3. Grid: 20px gutters (16 on SE), 16px card padding, 12px between cards, baselines aligned.
4. Type: only token sizes and weights, tabular numbers.
5. Color: one accent; amber and red only for their meanings.
6. Motion: calm springs only (about 1% overshoot, spec 17), stagger only on the first launch of the day, nothing on tab switches, Reduce Motion respected.
7. No overlap with the tab bar, notch or home indicator; nothing clipped or wrapping badly.
8. Dark mode: no light-only colors, no white flashes, readable contrast.
9. No console errors.

Result is either **signed off** (commit hash) or a numbered fix list with screen, size, mode and the exact expected value.

### UI craft check (before anything is shown to Alejandro)

Agreed with Alejandro on Dec 13 2026 (lesson L32). No Sately screen, board, icon, motion preview or build goes in front of him until it has passed a **UI craft check**, down to the smallest detail:

1. **Independent taste review**: a separate reviewer (a subagent that did not make the work) gets only the pictures or frames and this doc, and returns MUST / SHOULD / keep.
2. **Codex critique**: the same pictures go to Codex (`codex exec -i ...`, prompt saved next to the pictures in `design/review/<release>/`), which returns MUST / SHOULD / keep with exact fixes.
3. Every MUST is fixed or answered in writing (why it stays). Then re-render and look again.
4. The card to Alejandro says the check ran and links the critiques. The critiques are saved in `/mnt/project-files/sately/design/<release>/`.

This applies to Design's own work and to Coding's builds before Design signs off.


## Sources

1. Apple Human Interface Guidelines, Typography (Dynamic Type, text styles): https://developer.apple.com/design/human-interface-guidelines/typography
2. Apple HIG, Motion and Playing haptics: https://developer.apple.com/design/human-interface-guidelines/motion, https://developer.apple.com/design/human-interface-guidelines/playing-haptics
3. Instrument, Oura app case study (progressive disclosure, semantic color, simplified component system): https://instrument.com/work/oura-app
4. Oura, new app design: https://ouraring.com/blog/new-app-design/ ; 9to5Google on the 2025 redesign: https://9to5google.com/2025/10/20/oura-app-redesign/
5. Apple developer story on Cultured Code's restraint (Things 3): https://apps.apple.com/us/story/id1462498106
6. MacStories, Things 3 review: https://www.macstories.net/reviews/things-3-beauty-and-delight-in-a-task-manager/
7. Lucide icons, ISC license: https://lucide.dev
8. Bevel (clean, minimal health app reference): https://apps.apple.com/us/app/bevel-all-in-one-health-app/id6456176249


## Sately 6 changes (Dec 12 2026)
- Actions are **ink**: `--primary` is #0B0B0F light and #FFF dark. Green (`--accent`) is reserved for progress data. Fiber and water have their own bar hues. See specs/09-sately6.md §1 for the full role table.
- All buttons are capsules. There is one primary per screen. `.small` is grey by default.
- Press feedback comes through the `is-pressed` class (app.js) plus `:active`, using `--press-bg` and `--press-scale` per control family.
- Inputs are never under 16px. `touch-action:manipulation` is set everywhere (this fixes the zoom bug).
- Yes/no habits log with two quick choices (type and minutes), never a bare checkbox.
- Research: design/research-sately6.md.

## Identity and Today welcome (Dec 13 2026)

- **App icon = "Golden hour"** (Alejandro's pick, polished): a porcelain bowl in front of the sun rising
  over the horizon in a plum-to-peach sunrise sky. Light, dark and tinted 1024 px variants rendered
  from vector with resvg. The green ring, Morning S and Morning bowl are retired.
  Web symbol `#i-mark`, coloured by `--mark-bg/--mark-s/--mark-sun`.
- **Today sky band**: a soft time-of-day gradient (dawn, day, evening, night) with the icon's sun
  travelling across the day, the brand mark beside "Today", a first-name greeting ("Welcome back" after
  20 h away) and one line of real data. Flat on past days, still under Reduce Motion. Spec 12.
- The sun orange (#F2A65A) appears only in the mark and the band. It is never a UI colour.


## Wordmark (Dec 13 2026)
Lowercase "sately." in a soft serif (Fraunces, outlined) in plum-black ink, ended by an amber sun full stop ("Sun full stop", picked Dec 13). Files in design/brand/, symbol #i-wordmark, rules in specs/15-wordmark.md.
