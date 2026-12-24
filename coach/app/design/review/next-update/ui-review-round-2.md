# Second round (row 39): setup sun, AI sheets, one tile color
Drawn on 6117f57 with the first round's css. NOT approved, nothing built.

- Setup (problem 4): horizon at 187 px and sun at the same spot on all four steps, light and dark. Before, the horizon sat at 135, 146, 146 and 187. Titles keep room for two lines, step 1 keeps the empty Back row, and no cloud comes and goes. Only on screens 740 px or taller and at normal text size. scene.js: two small changes (sun rule, no clouds on steps). The empty lower half is not solved.
- AI sheets (problem 6): same glass as the other sheets. Behind the pinned answers it is solid, so text never shows through. AI and privacy turns solid when scrolled, like the others. No word or button changed.
- Tiles (problem 10): one color made from the card's glass, --tile on cards and --tile-sheet in sheets. It replaces --surface-2 there, so notes and small boxes follow too. Android stays solid.

Contrast on sample lines, one time of day: lowest 5.5 light, 9.0 dark (needs 4.5).
Not checked: noon and night skies, small and large iPhones, big text, Android, Reduce Transparency, a real iPhone.
