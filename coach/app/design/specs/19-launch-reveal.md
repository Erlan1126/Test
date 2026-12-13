# 19 · First-launch logo reveal (1.0)

Status: design final after the craft check (taste review 6/10 and Codex 8/10 on the first cut; every MUST fixed). Approved in principle by Alejandro (Dec 13, 17:31 UTC, "Ok").
If it risks the 1.0 submit date, it moves to 1.0.1. Nothing else waits on it.

## What it is
- **First launch only:** a quiet reveal of 1.6 s in all. The icon fades in, the sun rises behind the bowl,
  the "sately." wordmark fades up, the lockup dissolves, then the welcome screen fades in. Logo and welcome
  screen are never on screen together (no double logo).
- **Every later launch:** no logo. The app's main view fades in over 0.22 s (`body.launch`).
- Same story as the approved reel in `/mnt/project-files/sately/growth/logo-reveal/`, cut down to app speed,
  with the "Golden hour clear" icon. One expressive gesture (the sunrise); everything else stays quiet.
- Never a long splash, never a sound, never a spinner.

Timeline (CSS in app.css section 35):

| t (s) | What happens |
|---|---|
| 0.05–0.40 | Icon fades in and settles from 97% to 100% |
| 0.12–0.88 | Sun rises 200 units from behind the horizon (it is drawn under the ground), easing out |
| 0.62–0.98 | Wordmark fades in and rises 4 px |
| 1.20–1.38 | Icon and wordmark dissolve; the warm background stays |
| 1.38 | `intro-end` fires: app.js removes `#intro` and adds `body.launch` |
| 1.38–1.60 | Welcome screen fades in (`launch-in`) |

The welcome screen is held at opacity 0 while `#intro` exists (`body:has(#intro) main`). The welcome icon now
has the same rounded corners as the app icon (`.hero .mark`).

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
   Remove it on `animationend` where `animationName==='intro-end'` (1.38 s), then add `body.launch` (remove the
   class after 300 ms). Fallback timer 1700 ms; 550 ms when `matchMedia('(prefers-reduced-motion: reduce)')`
   matches, because the global reduced-motion rule turns most animations off.
4. **Tap to skip:** a `pointerdown` on `#intro` before 1.2 s adds `.out` (0.16 s dissolve), then removes it at
   200 ms and adds `body.launch`. Ignore taps after 1.2 s (the dissolve has already started; restarting it flashes).
5. Never wait on the network, RevenueCat, auth or demo data. The app boots under the overlay.
6. Do not show it in `?demo` screenshot runs (QA baselines) unless `?intro=1` is in the URL.
7. Signing out does not replay it. Reinstalling does (fresh storage), which is fine.

## Native launch (Coding)
- The native splash is now a flat warm colour that matches the app (`Splash.imageset` launch-light
  `#F7F4EF`, launch-dark `#12100E`, committed by Design). No logo on the native splash: the reveal is the logo.
- `index.html` `theme-color`: light `#F7F4EF`, dark `#12100E`.
- Web view background: `ios.backgroundColor` takes one colour only, so leave it unset and set the colour
  natively with a dynamic `UIColor` (light `#F7F4EF`, dark `#12100E`) on the bridge view controller's view and
  web view (`isOpaque=false`). If that change risks the 1.0 build, skip it: the native splash already covers the gap.

## Reduce Motion
The still, complete lockup (icon, risen sun, wordmark) shows at once, holds 0.35 s, dissolves over 0.18 s, and app.js removes the overlay at 550 ms.

## QA
- First launch shows it once; second launch shows only the fade-in.
- Tap during the reveal skips it within 0.2 s.
- Reduce Motion: still lockup, gone by 0.6 s, no stuck overlay.
- No frame shows the centred logo and the welcome screen together.
- Airplane mode on first launch: same timing.
- Frame references: `design/review/1.0-reveal/` (light/dark video, frames, Reduce Motion frame).
