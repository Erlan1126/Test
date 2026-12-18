# 07 Sately 5: Today additions

Builds on 03-today.md. Tokens, components and motion rules come from `../../DESIGN.md`. New classes are already in `www/app.css`, section 14.

## New Today order

1. Day bar. Shows `span.pill.neutral` "Gentle day" next to the date eyebrow while gentle mode is on.
2. **First-day checklist** (A), only until it is done or dismissed.
3. **Focus card** (C).
4. Protein ring card. The `.status` line moves into the focus card and is removed from the ring card. The feeling segmented control is replaced by the check-in (B).
5. The rest as in 03-today.md. In gentle mode the order changes (B3).

The rule: at most one "do this" message on screen. The checklist and the focus card never say the same thing. While the checklist is visible, the focus card skips any focus the checklist already covers.

---

## A. First-day checklist (`.card.checklist`)

Shown from the end of setup until all 3 steps are done or the user dismisses it. It never comes back after either.

```html
<section class="card checklist" aria-labelledby="cl-h">
  <div class="weekhead"><b id="cl-h">Get set up</b>
    <button class="icon" id="cl-close" aria-label="Hide setup steps"><svg class="i sm"><use href="#i-x"/></svg></button></div>
  <p class="small muted">1 of 3 done</p>
  <div class="meter"><i style="width:33%"></i></div>
  <ol class="steps-list">
    <li class="done"><span class="tick"><svg class="i sm"><use href="#i-check"/></svg></span><span class="grow1">Log your first meal</span></li>
    <li><button id="cl-shot"><span class="tick"></span><span class="grow1">Set your shot day<small>So reminders and your shot week line up</small></span><svg class="i sm chev"><use href="#i-chevron-right"/></svg></button></li>
    <li><button id="cl-widget"><span class="tick"></span><span class="grow1">Add the widget<small>Protein left and your next shot, on your Home Screen</small></span><svg class="i sm chev"><use href="#i-chevron-right"/></svg></button></li>
  </ol>
</section>
```

- Steps: **Log your first meal** opens the Log a meal sheet. **Set your shot day** opens the shot sheet. Pill users see **Set your pill time** instead, which opens the reminder time. **Add the widget** opens the Widget sheet below.
- A done step shows a filled accent tick and grey label text, with no strikethrough. The row stops being a button.
- When a step completes: the tick fills (`--d-fast` color change only), LIGHT haptic, and the count and meter update. No toast.
- All 3 done: the card is replaced, in place, by the line "You're set up." with a check icon for 2 seconds, then the card fades out (`--d-base`) and the layout closes the gap with no slide.
- **Widget sheet:** anchor `i-today` icon. h1 **Add the Sately widget**. Three numbered `.plan` rows: "Touch and hold an empty area of your Home Screen" / "Tap Edit, then Add Widget" / "Search for Sately and pick a size". Primary button **Done, I added it**, which marks the step done (iOS does not let the app check this). Close button **Not now**.

## B. Shot-week check-in (`.checkin`) and gentle mode

### B1. When it shows
- Injectables: on shot day +1, +2 and +3, until the user answers that day. Pill users: daily for the first 14 days, then only after they mark a day Queasy or Rough.
- It sits inside the ring card where the feeling control used to be, so Today does not gain another card.

```html
<div class="checkin">
  <p class="feel-label">Day 2 after your shot. How are you feeling?</p>
  <div class="seg" role="radiogroup" aria-label="How are you feeling?">
    <button role="radio" aria-checked="false" data-f="fine">Fine</button>
    <button role="radio" aria-checked="false" data-f="nausea">Queasy</button>
    <button role="radio" aria-checked="false" data-f="rough">Rough</button>
  </div>
</div>
```
On days when the check-in isn't due, the same control reads "How do you feel today?" with Fine / Queasy / Rough, so there is one feeling control everywhere. Rough logs "no appetite" + "fatigue" at level 1, the same data model as before.

### B2. After one tap
- Selection haptic. The control stays visible with the choice selected, so changing it is one more tap. No confirmation, no toast.
- Fine: nothing else changes.
- Queasy or Rough: **gentle mode** turns on for the rest of the day, immediately and without animation.

### B3. Gentle mode (no new colors; the one accent stays)
- Day bar: `.pill.neutral` "Gentle day".
- Focus card: the gentle focus (see C).
- Order: the Easy protein card moves directly under the ring. The daily goals card moves up next, with **Water** as the first row: in this mode the row reads "Fluids" with the helper "Small sips all day".
- Easy protein shows the gentle list first (cool, soft, small): shake, yogurt, cottage cheese, broth, eggs.
- Meal ideas sheet: title **Gentle ideas**, and the AI request asks for small, bland, high-protein options.
- The protein ring and goal stay the same. Never lower a goal silently. The status copy acknowledges the day instead.
- Gentle mode ends at midnight, or as soon as the user taps Fine.

## C. Focus card (`.card.focus`)

One sentence, plus at most one action. It sits at the top so the person knows the one thing to do without reading the whole screen.

```html
<section class="card focus" aria-live="polite">
  <span class="eyebrow">Today's focus</span>
  <p class="focus-text">Get 30 g of protein at lunch. You're at 22 of 110 g.</p>
  <button class="small" id="focus-act">Log lunch</button>   <!-- optional -->
</section>
```

- Eyebrow: 13/600, `--ink-2`, uppercase +0.02em. Text: 17/600 `--ink`, max 2 lines. Action: `button.small` on the left under the text, or a text link.
- Pick the first rule that matches, and recompute after every log:

| Priority | Condition | Focus | Action |
|---|---|---|---|
| 1 | Shot day, not logged | "It's shot day. Log it when it's done." | Log shot |
| 2 | Gentle mode | "Go gentle: small, cool, high-protein bites and steady sips." | Easy protein (scrolls to the card) |
| 3 | Pill taken, timer running | "24 min until you can eat. Start with protein after." | none |
| 4 | Rough day predicted from the pattern | "Days 2 and 3 after your shot tend to be harder. Keep easy protein close." | none |
| 5 | Protein under 25% after 2 PM | "You're at 22 of 110 g. A shake or yogurt gets you 20 to 30 g fast." | Log a meal |
| 6 | No meals yet | "Start with protein at your first meal, about 30 g." | Log a meal |
| 7 | Strength 0 this week and it's Thursday or later | "One short strength session this week protects muscle." | I did strength |
| 8 | Protein left > 0 | "{left} g to go. Aim for about {perMeal} g at your next meal." | none |
| 9 | Goal reached | "Protein goal reached. Water and an early night are your focus now." | none |

- When the focus text changes after a log, cross-fade the text only (`--d-fast`). The card never resizes with motion.
- Past days: the card is hidden.

## D. Copy and voice

All new copy follows DESIGN.md section 4: plain, short, no emoji, no exclamation marks, numbers first.
