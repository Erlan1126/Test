# Spec 15: Wordmark "Sun full stop"

Picked by Alejandro on a card, Dec 13 2026 (option 1 of 3: soft serif, round sans, quiet caps).
His ask: "make the name logo and needs to match the style of the logo design".

## Update, same day: polished, then "Sun full stop" (his pick)
He asked to "polish it and make it better". Round 2: finer optical-size cut (wght 420, opsz 110), letter pairs
re-spaced by eye (ink gaps 108/72/84/96/58 units), the y descender 16% shorter, ink = deep plum-black from the
icon's ground (#2A1F2D, dark #FBF4EA), squircle icon corners in the lockup with a faint edge in dark mode, the
name's x-height centred on the icon. Round 3 offered a linked "te" (he: "doesn't look that good with that line"),
a sun full stop and a light airy cut. He picked the SUN FULL STOP: an amber sun disc (radial #FFD9A0 > #F2A65A >
#E07A3C) ends the name, tying it to the icon. A sturdier "-small" cut (wght 480, opsz 48, bigger sun) is for
uses under 24 px tall. This section wins where the text below differs.

## What it was (round 1)
- Lowercase "sately" in Fraunces (SIL OFL 1.1) at weight 440, optical size 72, SOFT 100, WONK 0,
  tracking +1%, outlined to paths, so it's sharp at any size and needs no font file.
- Warm ink only: #1C1917 on light, #FBF7F2 on dark. The colour stays in the icon. An independent
  design review found sunrise colours in the letters read as "startup", not premium, so that option was dropped.
- Why a soft serif: its rounded terminals echo the porcelain bowl and the sunrise curve, and it reads
  warm rather than clinical (Alejandro: "user friendly and welcoming and minimalistic").

## Files (coach/app/design/brand/)
- sately-wordmark-on-light|on-dark .svg / .png / @2x / @3x (transparent)
- sately-lockup-on-light|on-dark (icon + name): icon height = 1.22 x the word's full height,
  gap = 0.42 x icon width, the word centred on the icon.
- Web: symbol #i-wordmark in icons.svg (fill = currentColor), class .wordmark in app.css section 23.
- Social banners: /mnt/project-files/sately/growth/banners/ (YouTube 2560x1440, Facebook 1640x624, X 1500x500).

## Rules
- Minimum size: 16 px tall for the word (tested at actual size); under 24 px use the "-small" files.
- Clear space around it: at least the height of the "a".
- The sun stays amber in every theme; the word is plum-black on light and cream on dark. Never recolour the letters with gradients, never stretch it, never set "Sately" in another font as the logo.
- In the app the icon (#i-mark) and the wordmark appear together only on the welcome screen.

## Coding (app.js, welcome()), updated after the 6.5 review
Wrap the mark and the wordmark together: `<div class="brand-lockup">${MARK with aria-hidden}<svg class="wordmark" ...></div>`.
Icon and name then sit side by side, left-aligned with the headline (app.css .brand-lockup). Centred name under a
left-aligned icon looked misaligned.

Original note:
Right under `${MARK}` in the welcome hero add:
`<svg class="wordmark" role="img" aria-label="Sately"><use href="#i-wordmark"/></svg>`
