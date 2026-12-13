# 19 · First-launch logo reveal (1.0)

Status: design ready, craft check running. Approved in principle by Alejandro (Dec 13, 17:31 UTC, "Ok").
If it risks the 1.0 submit date, it moves to 1.0.1. Nothing else waits on it.

## What it is
- **First launch only:** a quiet reveal of about 1.6 s. The icon fades in, the sun rises behind the bowl,
  the "sately." wordmark wipes in from the left, then the overlay fades to the welcome screen.
- **Every later launch:** no logo. The app's main view fades in over 0.22 s (`body.launch`).
- Same story as the approved reel in `/mnt/project-files/sately/growth/logo-reveal/`, cut down to app speed,
  with the "Golden hour clear" icon.
- Never a long splash, never a sound, never a spinner.

Timeline (CSS in app.css section 35):

| t (s) | What happens |
|---|---|
| 0.05–0.55 | Icon fades in and settles from 94% to 100% |
| 0.12–1.02 | Sun rises 200 units from behind the horizon line (it is drawn under the ground) |
| 0.70–1.25 | Wordmark wipes in left to right |
| 1.45–1.77 | Overlay fades out, welcome screen shows |

## Markup (Coding, index.html)
Copy `design/review/1.0-reveal/intro-markup.html` as the first child of `<body>`. Notes:
- Gradient ids start with `in-` so they never clash with `#i-mark` (`mk-`).
- The sun is `circle.intro-sun`, drawn before the ground rect. Keep that order.
- The wordmark is `<svg class="intro-wm"><use href="#i-wordmark" width="100%" height="100%"/></svg>` with no
  viewBox on the outer svg. Adding one breaks its size.
- `aria-hidden="true"` on the overlay. VoiceOver never hears it.

## Behaviour (Coding, app.js)
1. Read the flag synchronously before first paint: `localStorage.getItem('introSeen')`.
2. **Seen:** remove `#intro` at once and add `body.launch` (remove the class after 300 ms).
3. **Not seen:** set `introSeen=1` immediately (so a crash mid-reveal never replays it), leave the overlay.
   Remove it on its own `animationend` (`animationName==='intro-out'`) **and** with a fallback timer at
   1900 ms (900 ms when `matchMedia('(prefers-reduced-motion: reduce)')` matches, because the global
   reduced-motion rule turns animations off and `animationend` never fires).
4. **Tap to skip:** a `pointerdown` on `#intro` adds `.out` (0.18 s fade), then removes it.
5. Never wait on the network, RevenueCat, auth or demo data. The app boots under the overlay.
6. Do not show it in `?demo` screenshot runs (QA baselines) unless `?intro=1` is in the URL.
7. Signing out does not replay it. Reinstalling does (fresh storage), which is fine.

## Native launch (Coding)
- The native splash is now a flat warm colour that matches the app (`Splash.imageset` launch-light
  `#F7F4EF`, launch-dark `#12100E`, committed by Design). No logo on the native splash: the reveal is the logo.
- Set the web view / Capacitor background to the same colours so there is no grey or black flash:
  `ios.backgroundColor` and `index.html` `theme-color` (light `#F7F4EF`, dark `#12100E`; today they are
  `#F2F2F7` and `#000000`).

## Reduce Motion
Everything is shown still and complete (icon, risen sun, wordmark) and the overlay simply goes away at 900 ms.

## QA
- First launch shows it once; second launch shows only the fade-in.
- Tap during the reveal skips it within 0.2 s.
- Reduce Motion: still lockup, gone by 1 s, no stuck overlay.
- Airplane mode on first launch: same timing.
- Frame references: `design/review/1.0-reveal/` (light/dark video, frames, Reduce Motion frame).
