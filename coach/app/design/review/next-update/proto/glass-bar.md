# Rows 35 and 36: glass bottom menu, camera button and Coach's box
Drawn on 6117f57. Patch: glass-bar.patch (app.css only). Pictures: today-, coach- and close-up- (light, dark), search-tapped-.
Look only. Not built. Alejandro picks first.

## Why it looked solid
1. The menu fill was 86% solid in light and 91% in dark.
2. A sky-coloured fade covered everything that scrolls behind the menu, so even clear glass had nothing to show.
3. Coach's box went from glass to 82% (light) and 72% (dark) solid when tapped.

## New
- Menu, camera button and Coach's box use the fill of Today's ring card: 52% light, 45% dark, with its bright edge and shadow.
- Coach's box keeps that glass at rest, tapped and with the keyboard up. A thin warm ring shows the tap.
- Other text fields keep their resting look when tapped; the dark ring stays.
- Android and "Reduce Transparency" stay solid.

## Added beyond the cards' values
- Blur 18 px (the ring card has 14).
- The sky fade now only covers the strip under the menu.
- Dark only: what is behind the glass is dimmed to 80%. Without it, typed text over a white button measured 3.7 (needs 4.5).

## Worst contrast while scrolling (41 to 51 steps each)
| | Light | Dark | Needs |
|---|---|---|---|
| Menu words, 4 skies | 10.1 | 6.5 | 4.5 |
| Lit menu icon, 3 skies | 4.2 | 3.4 | 3 |
| Typed text in Coach's box, 1 PM | 7.1 | 5.1 | 4.5 |
The lit icon at 9:30 PM and the grey hint text were not measured.

## Other flat controls, not changed
- Seen: your own chat bubble (solid beige / brown); light pop-ups are close to white.
- From the code only: the small message that pops up after an action (80% solid), Quick add tiles, white lists inside pop-ups.

## Not checked
A real iPhone, Safari's engine, smooth scrolling, the full test suite.
