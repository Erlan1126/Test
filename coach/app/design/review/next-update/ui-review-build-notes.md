# Build notes: the three screens Alejandro picked (Dec 24 2026, card "All three")

For Coding, on top of 6117f57. Pictures: top-1-account, top-2-pro, top-2-pro-shot-logged, top-3-today-light, top-3-today-dark, top-three-at-night.

## What changes
1. **app.css**: everything in top-three-drawing.css (sections: account, Pro page, reading fixes).
2. **scene.js, whichScreen()**: add `#screen form#f` to the setup test, so sign up and Log in get the setup sky.
3. **app.js, Today**: move `${winCard}` and `${meetCard}` to right after `${quickCard}`, coach card first. Nothing else moves.
4. **app.js, Pro page**: `Dec 29` must not split (non-breaking space), and "Renews automatically." gets its own line. No price or trial word changes.

top-three-drawing.spec.ts.txt shows each app.js and scene.js change as an exact replacement.

## Found while measuring, and fixed in the css
- Red error text on the light sky was 2.1 to 3.2 (needs 4.5). Now a deeper red, only on the light sky. **The setup steps use the same red on the same sky in today's app**, so this fixes those too.
- "3 free AI checks left" on Today was 3.6 on the light night sky, also in today's app. Now full ink.
- On the Pro page, gentle days sat lower than the other days, also in today's app: `.gentle` gets a top margin meant for another element. Fixed.
- After Alejandro picked, I put the small words Shot, Gentle and Note back under the dots. With a shot logged, dots alone all looked the same. Without a shot, the only difference from the picked picture is "Note" under Monday.

## Reading contrast, measured
Needs 4.5 for small text, 3 for large. Each number is the weakest line of text on that screen, against the real pixels behind it. Noon 12:30, sunset 16:30, night 22:30.

| Weakest text | light noon | light sunset | light night | dark noon | dark sunset | dark night |
|---|---|---|---|---|---|---|
| Error message | 7.8 | 7.5 | 5.2 | 5.8 | 6.0 | 6.5 |
| Pro page | 7.2 | 7.0 | 5.8 | 7.8 | 7.6 | 7.9 |
| Sign up | 10.3 | 10.0 | 6.8 | 10.7 | 9.8 | 15.3 |
| Today | 5.7 | 5.5 | 5.9 | 5.0 | 5.9 | 7.6 |

No line of text is under its limit. Sign up includes the small lines and the legal line. The error row covers sign up and Log in. Pro was read at three scroll positions and Today at four.

## Not checked
Real iPhone, Safari's engine, small and large iPhones, big text, Android, Reduce Transparency, dawn. Typed text inside the fields and icons were not measured.
