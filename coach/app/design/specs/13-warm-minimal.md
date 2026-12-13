# Spec 13: Warm minimal (Golden hour palette + welcoming pass)

Dec 13 2026. Owner: Design. CSS: `www/app.css` section 21 (overrides the base tokens; no other file needed
for the colours). Lessons: L17, L23.

## Why

Alejandro: "what about all that green on the app", then "make it user friendly and welcoming and
minimalistic at the same time, teams do research". He approved the before/after on a card ("Yes, go warm").

## Research (sources)

- Warm accents on a calm neutral base read as friendly; cool colours read calmer, so warm is used as the
  accent only: [UXmatters, colour psychology in health and wellness apps (2024)](https://uxmatters.com/mt/archives/2024/07/leveraging-the-psychology-of-color-in-ux-design-for-health-and-wellness-apps.php).
- Warm colours suit apps meant to feel enjoyable, cool ones utilitarian apps:
  [Journal of Research in Interactive Marketing, 2024](https://emerald.com/insight/content/doi/10.1108/JRIM-03-2024-0149/full/html).
- Headspace's warmth comes from a warm off-white canvas and warm charcoal text instead of pure white and
  black, with one saturated colour: [Apple, Behind the Design: Headspace](https://developer.apple.com/news/?id=fkfnhq8u).
- Older users struggle with small, light text and small targets; keep 4.5:1 text contrast, 44 pt targets,
  16 px+ text, user-adjustable size: [NN/g, designing for older adults](https://www.nngroup.com/alertbox/seniors.html),
  [Smashing Magazine](https://www.smashingmagazine.com/2015/02/designing-digital-technology-for-the-elderly/).
- Empty states should be simple and give one clear next step:
  [NN/g, empty states](https://nngroup.com/articles/empty-state-interface-design),
  [Smashing Magazine, empty states in onboarding](https://smashingmagazine.com/2017/02/user-onboarding-empty-states-mobile-apps).

## 1. Palette (done in CSS)

| Token | Light | Dark | Contrast (text pairs) |
|---|---|---|---|
| --bg | #F7F4EF warm off-white | #12100E warm black | |
| --ink / --ink-2 | #1C1815 / #6A625B | #FBF7F2 / #ADA59C | ink-2 5.45 on bg, 4.96 on pressed; dark 7.05 on surface |
| --primary (buttons) | #1C1815 | #FBF7F2 | |
| --accent (progress only) | #A8501F sunrise amber | #F2A65A | 4.99 on bg, 5.48 on white; dark 8.47 on surface |
| --c-fiber / --c-water | #7A4E9A / #2F6DB5 | #C3A3E0 / #7DB6F0 | 6.21 / 5.28; dark 7.86 / 8.02 |
| --warn | #9C3D63 rose | #F08AA6 | 6.44 on white; dark 7.26 |

Green is gone everywhere. Amber means progress (ring, streak grid, milestones, ticks), nothing else.
Cards are 20 px radius. The widget accent is amber too (`SatelyWidgetViews.swift`).

## 2. Coding: the few app.js changes

1. Share card canvas: the week dots `#4CC38A` become `#F2A65A` (search app.js for `4CC38A`).
2. Empty states and copy, warmer and each with a next step (keep them short):
   - Meals: "No meals yet..." becomes "Your first meal goes here. Snap a photo, scan a barcode or tap an easy protein."
   - Weight: "Weigh in once a week and your trend appears here." becomes "Weigh in once a week. Your trend shows up here, smoothed so one day never worries you."
   - Coach memory count "Nothing yet" becomes "Nothing yet. Tell your coach what you like."
   - Offline errors: "Couldn't load this right now. Try again when you're online." becomes "You're offline. Everything you log is saved and syncs when you're back."
     (only where that is true: logging screens. Leave the paywall error as is.)
3. Nothing else changes in markup. The `.empty` icon now sits in a soft amber circle (CSS).

## 3. Design review checks

Today, Progress, You, the log sheet and the paywall at SE, standard and Pro Max, light and dark: no green
pixels in UI chrome, amber only on progress, contrast spot-checks, no overflow, no page errors.
