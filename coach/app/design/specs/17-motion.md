# Spec 17: Sately 6.7 motion craft

Status: DRAFT, waiting on Alejandro's OK after the preview videos (`/mnt/project-files/sately/design/6.7/sately-6.7-motion-{light,dark}.mp4`).
Source: the reel he shared ("high craft transitions"), plus `design/review/6.7/microinteractions-playbook.md` (Apple HIG feedback and haptics, Emil Kowalski's animation standards). An independent motion review is folded in.
CSS: `www/app.css` section 27, all written. The reference JS is `design/review/6.7/motion-harness.js` (the `H` helpers show the hooks app.js needs). Lessons: L31, L32 (UI craft check).

## UI craft check
This spec passed the UI craft check (DESIGN.md section 6, L32) before he saw it: an independent taste review, then a Codex critique (`design/review/6.7/craft/codex-67.md`, which lists each MUST and what was done). The frames after the fixes are `craft/after-*.png`.

## Principles
- Calm and native. Things that appear ease out. Sheets use the iOS sheet curve `cubic-bezier(.32,.72,0,1)` with no overshoot. No gooey or wobbly effects, no halos, no confetti.
- Never animate what people do 100 times a day. Tab switches stay instant.
- One haptic per moment, never stacked. If a log reaches the goal, play success only.
- No layout changes during a confirmation: don't insert new cards (Meet your coach, nudges) on the re-render after a log; they wait for the next visit.
- Interruptions win: a drag, a tab change or Undo cancels pending choreography at once. Undo restores the exact prior total without replaying anything.
- Reduce Motion keeps the feedback and drops the movement: crossfades, no counting (jump to the value), no shimmer, no animated scroll, no shake. VoiceOver announces the final total once, never the digits in between.

## Moments (app.js hooks)
1. **Entrance:** add `.enter` to `#screen` on cold launch and the first Today render of each day only, and remove it after 600 ms. The header stays put; the next three blocks rise 6 px in 260 ms, 40 ms apart.
2. **Sheets:** the panel rises in 340 ms. The scrim fades on its own, so the panel stays opaque. On close, add `.leaving` to `#sheet`, wait 260 ms, then hide it. Drag-to-dismiss follows the finger: past 30% of the height or a fast flick closes the sheet; otherwise it settles back on the same curve.
3. **Logged:** lock the log button on the first tap, and if saving takes over 200 ms, show a small spinner in it. When the sheet starts leaving, start the scroll back to the ring at the same moment. The toast is one 52 pt row reading "Protein shake · +45 g" plus Undo (food name, middle dot, amount; no "1½ ×" and no full stop). It shows 120 ms after the sheet has gone, stays 3 s (4 s with Undo, paused while touched) and swipes down to dismiss. Its check draws itself. The arc and the total move together from the value on screen over 500 ms with a decelerating curve. A second quick log retargets from the current value and swaps the toast text without animating it in again. Haptic: light impact on the log press.
4. **AI reading a photo:** while the photo is analysed, insert `.meal.reading` with the SAME structure as a meal row: `.n` holding a sparkle icon and "Reading your photo…", then `<span class="sk">` and `<span class="sk short">`, plus a hidden Edit button. The height matches the final row, so nothing jumps. The shimmer starts after 250 ms, so fast answers never flash. Then swap in the real row with `.meal.revealed` (a 180 ms crossfade, no blur). If it fails, keep the row and show a Retry action. Use the same pattern for the Monday note and meal ideas.
   *Decision (Dec 13, after the build started):* photos keep the 6b flow, a working sheet and then a result sheet with the range and Smaller/About that/Bigger. The working sheet's result area uses `.reading-block` (skeleton lines in the result's shape, shimmer after 250 ms) and crossfades into the result with `.revealed-block`. After confirming, the new meal row appears in Meals with `.meal.revealed`. The inline `.meal.reading` row is used for meal ideas and the Monday note, and for any photo still being read when the sheet is closed early.
5. **Goal reached** (protein reaches the goal, once per day, guarded against re-render): the number keeps showing the true total (for example 131, with "of 110 g" under it; only the arc is capped at full). Drop the "about N g a meal" sub-label once the goal is met. The data line becomes `<svg class="goal-mark">` (a 16 pt check drawn in 220 ms) plus "Protein goal reached." inside `.goal-line`. Haptic: success, and no log haptic before it.
6. **Wrong input** (out of range or empty): keep the typed value, add `.shake` to the field wrapper (200 ms, ±4 pt, horizontal only), add `.bad` to the input, and add `<span class="field-err">` with the reason ("Up to 300 g."), which stays visible. Error haptic. Clear `.bad` and the reason on the next keystroke.
7. **Card to detail:** OUT of 6.7. The sheet's own rise gives the continuity, and a view-transition snapshot fights it. The CSS stays for a later full-screen detail view.
8. **Icon swap** (save as usual, mark strength): `.swap-in` on the new icon (a 200 ms crossfade).
9. **Press:** the existing 0.97 press (`.is-pressed`) stays on every tappable element, cards included.
10. **Selection** (Fine / Queasy / Rough, portions): selection haptic.

## Acceptance
- 60 fps on an iPhone 12 and smooth on ProMotion, with no drops while the sheet closes, the page scrolls and the ring updates at the same time. Only transform and opacity animate.
- Reduce Motion and VoiceOver are checked on a device.
- No motion on tab switches.
- The goal moment plays once per day and shows the true total.
- A double log never restarts the count.
- No card appears or disappears during a confirmation.

## Next (6.8 visual backlog from the craft check, not motion)
Ring stroke 11–12 pt; Edit as a quiet text action; dark sky without stars; "1½ bottles · 16.5 oz · 45 g protein" in the portions summary; fewer AI badges in Log a meal (one footer); a Meet your coach card without the orb and with shorter copy; less commentary copy overall; a smaller greeting. The Today sun and the Coach sun stay (his asks) unless he says otherwise.
