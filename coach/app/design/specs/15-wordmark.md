# Spec 15: Wordmark "Soft serif"

Picked by Alejandro on a card, Dec 13 2026 (option 1 of 3: soft serif, round sans, quiet caps).
His ask: "make the name logo and needs to match the style of the logo design".

## What it is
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
- Minimum size: 16 px tall for the word (tested at actual size).
- Clear space around it: at least the height of the "a".
- Never recolour it with gradients, never stretch it, never set "Sately" in another font as the logo.
- In the app the icon (#i-mark) and the wordmark appear together only on the welcome screen.

## Coding (app.js, welcome())
Right under `${MARK}` in the welcome hero add:
`<svg class="wordmark" role="img" aria-label="Sately"><use href="#i-wordmark"/></svg>`
