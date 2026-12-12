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
