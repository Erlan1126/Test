# 08 Home Screen widget (WidgetKit, SwiftUI)

Two sizes: `.systemSmall` and `.systemMedium`. The widget shows protein left today and the next shot (or today's pill). Tapping it opens Today.

Follows Apple's widget guidance: glanceable, one idea per widget, legible in every rendering mode [1][2].

## Data

Written by the app to a shared App Group (`group.com.erlenco.sately`) every time Today changes:
`proteinG`, `proteinGoalG`, `nextDoseKind` (shot/pill/none), `nextDoseDate`, `doseLoggedToday`, `gentle`, `updatedAt`.
The timeline refreshes at midnight and at the dose time. Never show data older than 1 day. If it is older, show the empty state.

## Visual system

- Background: `containerBackground` = `--surface` (light #FFFFFF, dark #1C1C1E). No gradients, images or mascot.
- Font: SF Pro, system text styles. Numbers use `.monospacedDigit()`.
- Accent: ring and figures in `--accent` (#1A6B4C light, #4CC38A dark). Everything else is primary or secondary label color.
- Ring: 12pt stroke, track = `Color.secondary.opacity(0.18)`, round caps, starting at 12 o'clock. It is the same ring as Today and the app icon.
- Margins: use the system content margins (`.contentMarginsDisabled()` OFF). Never hard-code the widget size. Families differ by device (about 148pt square on iPhone SE up to about 170pt on Pro Max; medium is the same height and about twice as wide).
- Accented and tinted rendering (iOS 18+ tinted, iOS 26 clear or glass): mark the ring and the protein figure `.widgetAccentable()`. Labels stay in the default group. Test in Full color, Tinted and Clear.
- Privacy: no medicine name on the widget. It is visible on the Lock Screen and to anyone near the phone. Use "Shot", "Pill" or "Dose".

## Small (`.systemSmall`)

```
┌───────────────────┐
│ ◔  58 g           │   ring 44pt (left), number 28/700 accent, "to go" 13 secondary below it
│    to go          │
│                   │
│ Shot · Thu        │   13/600 primary: next dose day ("Today", "Tomorrow", weekday)
│ 52 of 110 g       │   13 secondary
└───────────────────┘
```
- Goal reached: the ring is full and the number area reads "Goal reached" (17/600).
- Shot day, not logged: the dose line reads "Shot today" in accent.
- Pill user: "Pill · taken" or "Pill · due".

## Medium (`.systemMedium`)

```
┌──────────────────────────────────────────┐
│  ◔ 52        │  Next shot                │
│   of 110 g   │  Thursday                 │
│              │  Day 5 of your shot week  │
│  58 g to go  │  ───────────────          │
│              │  Gentle day  (if on)      │
└──────────────────────────────────────────┘
```
- Left half: ring 84pt with "52" (34/700) and "of 110 g" (12 secondary) centered, and "58 g to go" (15/500) under it.
- Right half: "Next shot" (13 secondary), day (20/700), week position (13 secondary). A 0.5pt separator, then "Gentle day" (13/500 secondary) only when gentle mode is on.

## States

| State | Small | Medium |
|---|---|---|
| Not set up / stale | ring empty, "Open Sately to start" 13 secondary | same, centered |
| No dose (stopped) | dose lines hidden; protein only, centered | right half shows "Keep it off" and the range |
| Placeholder (gallery) | `.redacted(reason: .placeholder)` | same |

## Gallery

Configuration display name "Sately". Description: "Protein left today and your next shot."

## Sources
1. Apple HIG, Widgets: https://developer.apple.com/design/human-interface-guidelines/widgets
2. Apple, Optimizing your widget for accented rendering mode and Liquid Glass: https://developer.apple.com/documentation/widgetkit/optimizing-your-widget-for-accented-rendering-mode-and-liquid-glass
3. `widgetAccentable(_:)`: https://developer.apple.com/documentation/swiftui/view/widgetaccentable(_:)
