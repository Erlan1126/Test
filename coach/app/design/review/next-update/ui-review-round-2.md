# Second round (row 39): setup sun, AI sheets, one tile color
Alejandro, Dec 24, 4:58 PM ET: "the new one looks better". Drawn on 6117f57 with the first round's css. Look only, not a build OK.

## What changes
- Setup (problem 4): horizon at 187 px and sun at the same spot on all four steps. Before: 135, 146, 146, 187. Titles keep room for two lines, step 1 keeps the empty Back row, no cloud comes and goes. Only on screens 740 px or taller at normal text size; small iPhones and big text keep today's layout. scene.js: two small changes (sun rule, no clouds on steps), word for word in round-2-drawing.spec.ts.txt.
- AI sheets (problem 6): same glass as the other sheets, solid behind the pinned answers. No word or button changed.
- Tiles (problem 10): one color from the card's glass, --tile on cards and --tile-sheet in sheets, in place of --surface-2 there.

## Changed after the pictures (use the current round-2-drawing.css)
1. Small words on the setup steps ("Daily protein (grams)", "Where are you with it?", the doctor note) use the full ink. In light mode at night they were 3.7 to 4.4. Now 5.2 or better on those screens.
2. The AI sheet rules skip Android. Android's AI sheets are the same as today, pixel for pixel; its tiles too (a 0.1% difference is the "3 free AI checks left" line from round one).

## Full check: 18 runs, light and dark, every line of text against the real pixels
Noon, sunset, night; 375x667 (sunset and night), 393x852, 440x956; text at 28 px; Android; Reduce Transparency.
- Lowest real reading: 4.7, the end of the first setup line over the sun's light in dark at noon. Needs 4.5.
- AI sheets: 7.2 or better. Tiles: 7.9 or better in Quick add, apart from a tile cut off at the card's edge.
- 13 readings under the limit are all text half hidden while scrolling: a day number fading behind the menu, a line cut by the sheet's top edge, a tile cut at the card's edge. Looked at each kind by eye.
- Nothing is wider than the screen.
- Reduce Transparency: text reads the same, but the sheets stay partly see-through, as every sheet does today.
Not checked: a real iPhone, Safari's engine, dawn, icons and typed text.
