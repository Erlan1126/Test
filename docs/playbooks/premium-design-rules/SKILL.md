---
name: premium-design-rules
description: Use before designing, building, restyling or reviewing any screen, app, game, slide, thumbnail or video for Alejandro's ventures (Sately, Erlan & Co., Big Bruce Studios, channels). Minimal, premium, no emojis, nothing childish.
---

# Premium design rules (all ventures)

Alejandro's standing verdict on past work: "childish", "generic", "looks like MyFitnessPal", "all green", "buttons feel off". The bar is Oura, Apple Fitness, Things 3, Bevel: calm, expensive, seamless. These rules apply to every app, game, site, deck and video unless he says otherwise for one piece.

## Hard rules (a violation is a bug)

1. **No emoji anywhere.** Not in UI, copy, buttons, captions, store listings, slides or thumbnails. No unicode glyphs as icons either (check marks, stars, arrows, warning signs).
2. **No mascots, cartoon buddies, faces or playful clutter** by default. No "sticker" shadows, bouncy springs, confetti, badges-as-decoration, gardens, pots.
3. **One line-icon set, one stroke weight** (Lucide, ISC license, 1.75 stroke). Decorative icons `aria-hidden`, icon-only controls get `aria-label`.
4. **One accent, used with meaning.** Greyscale everything else. Accent only for progress/data or the one primary action, never decoration. Red and amber only for error and warning. Sately 6: actions are ink (black light / white dark) capsules; green only for progress data.
5. **System font** (SF via `-apple-system`), Apple text styles, Dynamic Type. Weights 400-700 only. Tabular numbers for every figure. Sentence case. Max two type sizes per card.
6. **4/8 grid, fixed radii** (6 / 10 / 14 / 16 / 22 / full), 20px gutters (16 under 380px), 16px card padding, 12px between cards. No card shadows; only floating layers (tab bar, toast) get one.
7. **Motion is short and critically damped**: no overshoot, no stagger, nothing loops except a spinner/skeleton, animate arrivals not repetitions, never block input, respect Reduce Motion. Repeated taps get haptics, not motion.
8. **One primary action per screen.** Everything else secondary or text.
9. **Copy is plain and adult**: lead with the number or the action ("48 g to go", "Log a meal"), no exclamation marks, no baby talk, no mascot voice. Medical apps: calm, factual, "Not medical advice" where guidance is given.
10. **Accessibility is part of the look**: text contrast 4.5:1 (large numerals 3:1), 44x44pt tap targets measured on the element box, inputs never under 16px (iOS auto-zoom), links in sentences underlined.

## Effort and feel

- Habit check-offs must take a real choice (type + minutes), never a bare one-tap tick: he called one-tap "no effort".
- Press states must work on iOS (WKWebView does not fire `:active` reliably: toggle an `is-pressed` class in JS).
- "Alive" means precise detail and real content, not more decoration.

## Games and video

- Same restraint: no cartoon UI chrome, no emoji, clean type, one accent per scene. A game's identity comes from mechanics, light, sound and real specificity, not clutter.
- Thumbnails and slides: one idea, big clean type (Inter or SF), off-white / near-black with one accent, no stickers or emoji.

## Before you hand anything over

Render every screen at 375x667, 393x852 and 440x956, light and dark, plus large Dynamic Type, and check against this list and the product's own design doc (Sately: `coach/app/DESIGN.md`, specs in `coach/app/design/specs`). The builder never signs off its own work: a separate Design review signs off with a commit hash or returns a numbered fix list (screen, size, mode, expected value).

## Don't

- Don't send him phone previews, demo links or browser mockups of app changes. Deliver through TestFlight only (he said "forget about it" to previews).
- Don't ask him to pick between many near-identical options. Offer at most 2-3 clearly different directions, with a recommendation.

## Promoted from Sately lessons (held 3+ QA-passed releases; scored Dec 14 in docs/sately/LESSONS.md)

- A check-off must mean something: it takes a real choice, shows what was logged and can be undone. [L5]
- Colour follows the brand: the accent appears in at most 1 to 2 places on a screen, for progress only. [L17]
- Press states are set in JS on pointerdown (iOS `:active` is unreliable) and every control family visibly changes. [L18]
- Brand marks are warm and open (light ground, one friendly form), never a cold abstract shape on black. [L20]
- A home screen greets the person and leads with the one line that matters today; still under Reduce Motion. [L21]
- No brand asset ships without a check at its real sizes (1024, 180, 110, 60), full-res files, an independent taste review, and a flat version for social avatars checked after a ~320 px JPEG squeeze. [L22]
- When the brand changes, re-derive the UI accent from it the same day and show before/after screenshots first. [L23]
- Brand colour lives in the icon plus one small accent; letters stay in one ink. "Polish" means a visible signature detail, not only spacing. [L24]
- Borrow iOS behaviour (sheets, tab bar, gestures), never copy iOS Settings looks; every screen looks like the product, not like Apple. [L28]
- Motion confirms one thing once, uses only transform and opacity, never plays on actions repeated all day, and is shown as video before it is built. [L31]
- Nothing reaches Alejandro that only its maker has checked: an independent taste review plus a Codex critique on the real pictures. [L32]
- Measure the visible gaps between stacked text (line box plus margin), not just the margins, and lead with the person, not the screen name. [L37]
- Before launch, every paid tier must answer "what does a person get every week that they can't get free?"; their own data (export, doctor summary) and safety answers stay free. [L38]
- Judge a logo at its smallest real size first, and plan each brand mark as a stage toward a simpler one. [L39]
