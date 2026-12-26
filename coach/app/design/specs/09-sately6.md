# 09: Sately 6: ink actions, restrained color, real press feedback, honest logging

Research and sources: `design/research-sately6.md`. CSS is in `www/app.css` section 16, plus token and section 3 changes. The **[Coding]** items need app.js or index.html work.

## 1. Color roles
| Role | Light | Dark | Used for |
|---|---|---|---|
| `--primary` / `--on-primary` | #0B0B0F / #FFF | #FFF / #000 | The one primary button, selected chips and plans, the week-strip "today" circle, plan badge |
| `--primary-press` | #3A3A3F | #C7C7CC | Primary while pressed |
| `--fill`, `--fill-2` | system greys | system greys | Secondary buttons, small capsules, tracks; pressed secondary |
| `--surface-press` | #E5E5EA | #3A3A3C | Tiles, list rows, cards while pressed |
| `--accent` (progress green) | #1A6B4C | #4CC38A | **Only:** protein ring, weight chart, 28-day grid, protein bars, done ticks and done tile icons, toggles (the iOS convention), `.pill.good`, `b.good` |
| `--c-fiber` | #6B4FBB | #B19CFF | Fiber bar only |
| `--c-water` | #0A6CC2 | #5EB1FF | Water bar and glasses only |
| `--warn`, `--bad` | unchanged | unchanged | Semantic only |

Rules: links, text buttons, the active tab, focus rings, tile icons, onboarding progress, bullets and the body-map selection are **ink**. Data hues never color text or buttons. A screen should show green in at most one or two places.

## 2. Buttons
- **Primary:** ink capsule (`border-radius:999px`), 52pt tall, 17pt semibold. At most **one per screen**. On Today that is "Log a meal".
- **Secondary** (`.ghost` and the default `.small`): grey fill with ink text, capsule. `.small` is now **grey by default**. Use `.small.primary` only when a small control really is the primary action (rare).
- **Text** (`.link`, `[data-close]`): ink, semibold, no background. Pressed state is opacity 0.5.
- **Destructive:** red text on a soft red fill.
- **Press feedback, every tappable thing:** 100 ms in, 160 ms out. Primary darkens to `--primary-press`. Secondary goes to `--fill-2`. Tiles, rows and cards go to `--surface-press` and scale to 0.98. Buttons scale to 0.97. Tabs and segments change fill only. With Reduce Motion there is no scaling, only the color change.
- **[Coding] required, without it presses stay invisible on iPhone:** add the `is-pressed` class on `pointerdown` for `button, .btn` (use `closest()`), and remove it on `pointerup`, `pointercancel`, `pointerleave` and the first `scroll`. Also add `document.addEventListener('touchstart', () => {}, {passive:true})`.
- **Haptics:** none on ordinary buttons, as in Apple's own apps.
  - `selectionChanged` on segments, chips and day arrows.
  - LIGHT on toggles and steppers.
  - SUCCESS on a completed log (meal, shot, strength, weigh-in).
  - WARNING on errors.
  - Fire on release, not on press-down. Within 3 s of the same action, haptic only, no toast (motion rule 2).
- **Labels:** verb first, sentence case, at most 3 words ("Log a meal", "Log session").

## 3. Zoom-out bug
- **CSS (done):**
  - Inputs, selects and textareas use `font-size:max(16px,1rem)`.
  - `html{touch-action:manipulation;overflow-x:hidden}`, and buttons get `touch-action:manipulation`.
- **[Coding]:**
  - Viewport `width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover`. No `user-scalable=no`.
  - Any input styled inline must stay at 16px or larger.
  - QA check: at the iPhone text size xSmall, focus each input and confirm `visualViewport.scale` stays 1.

## 4. Today hierarchy (top to bottom)
1. Date eyebrow, "Today", day arrows (grey circles).
2. **Focus card:** one sentence plus a small **grey** capsule action.
3. **Protein ring:** the only large green on the screen, with the feel segment below it.
4. Easy protein scroller (grams in ink-2, no green).
5. **Daily goals card:** Protein bar (green), Fiber bar (violet), Water row (blue). **[Coding]:** add `data-k="protein" | "fiber" | "water"` to each `.goal` div. Until then the bars render ink.
6. Shot week card ("Log shot" is a grey small capsule; today is an ink circle).
7. Tiles: Strength and Weigh in (ink icons; green check only when done).
8. **"Log a meal"**, the ink primary capsule, with "Type it" and "Meal ideas" as grey capsules.
9. Usuals, Meals, Side effects.

## 5. Strength logging (replaces the one-tap check) [Coding]
- **Tapping the Strength tile, or the focus action "I did strength", opens a sheet** (`.panel.log-strength`). It no longer toggles.
  - Title: "Log strength".
  - If Apple Health has a strength workout today that isn't logged yet, show `.from-health` first: dumbbell icon, **"Traditional strength, 32 min"**, "From Apple Health", and an ink button "Use this".
  - **Type** chips (`.chips` > `button.chip`, `aria-pressed`): Weights, Bodyweight, Bands, Class. One choice is required; nothing is preselected.
  - **Minutes** chips: 10, 20, 30, 45, 60+. One choice is required; 20 is preselected if they logged 20 before (remember their last value).
  - Primary "Log session" stays disabled until a type is chosen. Then: SUCCESS haptic, close the sheet, and the tile reads "Strength done" with `.sub` "Weights, 30 min".
- **Undo:** tapping a done tile reopens the sheet showing the session, with a destructive "Remove session". No silent un-check.
- **Store:** `kind:"strength"`, `amount: minutes`, `label: type`. Weekly count rule unchanged (2 a week).
- The same principle applies to any future yes/no habit: two quick choices, never a bare checkbox. Water and easy protein stay one tap, because the tap is the quantity.

## 6. Empty states and motion
- **Empty states:** ink-3 line icon at 28pt, one sentence in ink-2, and one grey secondary capsule. Never green, never a primary.
- **Motion:** the Sately 5 rules stand. Sheets 380 ms with the system curve. Data animates only on changes of 10% of goal or more. No bounce, no stagger.

## 7. Review checklist for the Sately 6 build
- Green appears only in the places listed in §1.
- Every button shows a press state on a real tap (Playwright: dispatch pointerdown and check the computed background).
- No auto zoom at text size xSmall.
- The strength sheet works in light and dark at SE, standard and Pro Max sizes.
- 44pt targets.
- AA contrast for ink on fill and white on ink.
