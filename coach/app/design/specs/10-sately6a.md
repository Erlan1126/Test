# 10: Sately 6a design: Today order, reachable "Log a meal", undo, strength coach, "marked" state

This covers pillar 6 of the Sately 6 plan, plus the visual side of pillars 1, 2 and 7. CSS is ready in `www/app.css` section 17. **[Coding]** marks app.js work. Spec 09 rules still apply: ink actions, one primary per screen, green only for progress.

## 1. Today order (fixed, never reshuffled by state)
1. Header: date eyebrow, "Today", day arrows.
2. Focus card (one sentence and a small grey action). Hidden when nothing is useful, never replaced by another card.
3. Protein ring and feel segment.
4. Easy protein scroller.
5. Daily goals: Protein, Fiber, Water.
6. Shot week.
7. Tiles: Strength and Weigh in.
8. "Log a meal" (inline primary), "Type it", "Meal ideas".
9. Usuals, Meals, Side effects.

The first-day setup checklist sits between 2 and 3 until it's done. A fixed order builds spatial memory: people find things by position. Moving sections around based on state is the main reason dashboards feel "random".

## 2. "Log a meal" always reachable [Coding]
- When the inline "Log a meal" button scrolls out of view, use an IntersectionObserver on `#snap` (threshold 0) to show `#fab-log`: `<button id="fab-log" class="fab-log" aria-label="Log a meal">camera icon<span>Log meal</span></button>`. It is placed bottom-right above the tab bar.
- Hide it again when the inline button is visible, so there are never two primaries on screen. It shows on Today only, and is hidden while a sheet is open or the keyboard is up.
- Add `.in` to show it. CSS fades and slides it in over 160 ms. With Reduce Motion it only fades.
- It is a 52pt-tall ink capsule (an icon plus a short label, not an icon alone, because labelled buttons are recognised faster than icons alone; [NN/g, icon usability](https://www.nngroup.com/articles/icon-usability/)).

## 3. Undo on every quick log [Coding]
- **Quick logs:** easy protein, usuals, a water glass, the daily pill, strength from Apple Health, the weigh-in, and the shot.
- **What to show:** a toast with the message plus an **Undo** button: `toast(msg, icon, {undo: fn})` renders `<span>…</span><button class="undo">Undo</button>`.
- **Timing:** the toast lasts **5 s** when it has Undo (2.2 s without). A press on it pauses the timer. Undo reverts the log, fires a LIGHT haptic and shows "Removed" for 1.5 s.
- Deleting from an edit sheet keeps its confirm step. Undo is for one-tap actions only.
- **Why:** undo beats "Are you sure?" for frequent, reversible actions, because confirmations get tapped through on autopilot ([NN/g, confirmation dialogs](https://www.nngroup.com/articles/confirmation-dialog/)).

## 4. Honest logging states (pillar 1) [Coding]
- A tile or check that was tapped without details gets `.marked`:
  - The icon turns ink-3.
  - The label reads "Marked".
  - The sub line is "Add details to count it".
  - No green and no streak.
- Tapping a marked tile opens the log sheet pre-opened on the missing detail.
- Counted entries (Apple Health, guided session, or a logged type and minutes) show the green done check as now.
- In the history and the doctor report, a counted entry shows its source on the right in ink-2 ("Apple Health", "Guided", "Logged"). Marked entries are listed as "Marked, no details".

## 5. Strength coach player (pillar 2) [Coding]
The full-height sheet is `.panel.player`. From top to bottom:
1. Progress segments (`.player .segs > i`, `.on` for done, `.now` for current).
2. Eyebrow "Move 2 of 5".
3. Move name (Title 1).
4. One line of how-to in ink-2.
5. The target, big: `.player .target` "10 reps" or "30 sec".
6. "Set 2 of 3" in ink-2.
7. **Primary "Done set"**.
8. Text buttons "Easier version" and "Finish early".

- **Rest:** the target block swaps to a countdown, `.player .rest` with the big tabular number "0:45". It has a grey "Skip rest" button and ±15 s small capsules. A LIGHT haptic fires at 3 s left and a SUCCESS haptic when rest ends. No sound by default.
- **End:** a summary card with moves done, minutes (real elapsed, rounded) and "Log session" (primary). This creates the strength entry with source "Guided".
- **Behaviour:** keep the screen awake while the player is open. With Reduce Motion, no countdown ring animation, only the number.

## 6. Text sizes (pillar 7)
- Everything already uses rem, so it scales with the iPhone text size. Minimums: inputs 16px, and tap targets 44pt by element box.
- At the largest accessibility sizes:
  - The two tiles stack to one column (CSS done: when `html` has `data-big-type`. **[Coding]:** set it when `getComputedStyle(document.documentElement).fontSize` is 23px or more, at start and on `resize`).
  - The tab labels drop and only icons stay. Each tab still has an `aria-label` **[Coding: add aria-label to each tab button]**.
- QA checks extra small, default, extra large and the largest accessibility size.

## 7. Photo protein range (pillar 5, ships in 6b, styles ready)
- `.range` shows "28 to 36 g" (Title 3, tabular) with `.pill.neutral` confidence: "Rough guess", "Good guess" or "Confident".
- Under it, one clarifying question as a chip row ("How much chicken?" with options "Palm", "Two palms", "More"). Choosing one tightens the range with a 240 ms number change.


## Update (Dec 12, review of 9d56db4): Log meal becomes a tab-bar accessory
- **Why the floating capsule went:** it covered controls, and hiding it on overlap made it fade in and out 8 to 12 times per scroll of Today. It was visible only about a third of the time.
- **The replacement:** a 62pt round glass button with an ink camera icon, in the tab bar row to the right of a shortened tab bar. This is the iOS 26 tab bar accessory pattern (like Music's search button).
- **Where it shows:** on every main tab. It is hidden only when the tabs are hidden, when a sheet is open, or when the keyboard is up.
- **What it is:** chrome, not a second primary, so the inline ink "Log a meal" on Today stays the screen's one primary.
- **[Coding]:**
  - `.in` = tabs visible, no keyboard, signed in. Drop the snap observer and the overlap and scroll checks.
  - Give it `aria-label="Log a meal"` and keep the label span for VoiceOver.
- CSS: app.css section 19.
