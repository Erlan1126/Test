# 06 App icon and launch screen

The mark is the protein ring: one accent ring, 78% closed, starting at 12 o'clock, round caps, on a near-black field. It ties the icon to the first thing people see on Today.

## Files (masters in `coach/app/design/`)

| File | Use |
|---|---|
| `app-icon.svg` | Default icon (dark field #16171B to #0B0B0F, ring #4CC38A, faint track) |
| `app-icon-dark.svg` | Dark appearance (Morning S, Dec 13; see spec 12). The old light-ring file is retired |
| `app-icon-tinted.svg` | iOS 18+ tinted appearance (grayscale on black) |

The master is a full-bleed 1024x1024 square with no rounded corners and no transparency; iOS applies the mask. Ring: center 512, radius 300, stroke 112.

## Coding team tasks

1. Render `app-icon.svg` to `AppIcon-1024.png` (sRGB, no alpha) and replace the AppIcon in `ios/App/App/Assets.xcassets/AppIcon.appiconset`. If the asset catalog uses the single-size 1024 format with appearances, add the dark appearance (same file) and the tinted appearance (`app-icon-tinted.svg`).
2. Launch screen (Splash): solid `#F2F2F7` in light and `#000000` in dark, no logo, no text. This matches the first frame of the app so launch feels instant (Apple HIG: the launch screen should look like the first screen, not a splash ad).
3. Remove the old cartoon splash images.
4. App Store screenshots must be re-shot after the redesign (Design will spec them separately).

## Update Dec 13 2026: "Golden hour clear" (current)
Alejandro approved a small-size legibility pass of Golden hour (lesson L39): bigger sun (r190), 3-stop sky, flat ground, no reflection or shadow, 40 px porcelain rim. The craft check was a taste review plus Codex (design/review/icon-legibility). app-icon.svg, app-icon-dark.svg and app-icon-tinted.svg are the sources. The three AppIcon-1024 PNGs are rendered with resvg and have no alpha. #i-mark in icons.svg and the brand lockups use the same art. A more minimal redesign is planned after launch.
