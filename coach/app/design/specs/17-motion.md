# Spec 17: Sately 6.7 motion craft

Status: DRAFT, waiting on Alejandro's OK after the preview videos (`/mnt/project-files/sately/design/6.7/sately-6.7-motion-{light,dark}.mp4`).
Source: the reel he shared ("high craft transitions"), plus `design/review/6.7/microinteractions-playbook.md` (Apple HIG feedback and haptics, Emil Kowalski's animation standards). An independent motion review is folded in.
CSS: `www/app.css` section 27, all written. The reference JS is `design/review/6.7/motion-harness.js` (the `H` helpers show the hooks app.js needs). Lessons: L29, L30 (UI craft check).

## Principles
- Calm and native. Things that appear use ease-out. Things that move use `--spring-soft` (1% overshoot, 440 ms). Small marks use `--spring-pop`. No gooey or wobbly effects, and no confetti.
- Never animate what people do 100 times a day. Tab switches stay instant.
- One haptic per moment, never stacked.
- Reduce Motion keeps the feedback and drops the movement: crossfades, a count-up that jumps straight to the value, no shake.

## Moments (app.js hooks)
1. **Entrance:** add `.enter` to `#screen` on cold launch and the first Today render of each day only. Remove it after 900 ms. The CSS staggers the first 4 blocks 30 ms apart.
2. **Sheets:** the panel rises on the soft spring. The scrim fades on its own, so the panel stays opaque. On close, add `.leaving` to `#sheet`, wait 300 ms, then hide it (ease `cubic-bezier(.32,.72,0,1)`). Drag-to-dismiss follows the finger: past 30% of the height or a fast flick closes the sheet; otherwise it springs back.
3. **Logged:** show the toast about 120 ms after the sheet has gone. Its check draws itself. The ring total counts up from its current value; a second quick log continues the count, never restarts it, and swaps the toast text without springing it in again. Toasts with Undo stay 4 s, pause while touched, and swipe down to dismiss. Haptic: light impact on press of the log button.
4. **AI reading a photo:** while the photo is analysed, insert `.meal.reading` (the reading tag "AI is reading your plate" plus two `.sk` lines) with `--row-h` set to a normal meal row's height. Keep it at least 400 ms. Then swap in the real row with `.meal.revealed`. Same pattern for the Monday note and meal ideas while they load.
5. **Goal reached** (protein reaches the goal, once per day, guarded against re-render): the ring closes, the number counts to the goal, then `.ring.done` plus a `.done-mark` drawn check and one glow. After 1.5 s, remove the mark and add `.mid.back`. The data line reads "Goal reached. Nice work today." Haptic: success when the check starts. No log haptic just before it.
6. **Wrong input** (out of range or empty): add `.shake` to the field wrapper and `.bad` to the input, with an error haptic. Clear `.bad` on the next keystroke.
7. **Card to detail:** opening a meal from Meals uses `document.startViewTransition` when it exists, with `view-transition-name` on the meal row and the sheet title. Otherwise the sheet opens normally.
8. **Icon swap** (save as usual, mark strength): `.swap-in` on the new icon.
9. **Press:** the existing 0.97 press (`.is-pressed`) stays on every tappable element, cards included.
10. **Selection** (Fine / Queasy / Rough, portions): selection haptic.

## Acceptance
- 60 fps on an iPhone 12. Only transform and opacity animate; no box-shadow animation.
- Reduce Motion is checked on a device.
- No motion on tab switches.
- The goal moment plays once per day.
- A double log never restarts the count.
