# 03 Today (`today()`) and its sheets

Order is fixed. Cards are `.card` unless noted; 12px between them.

## 1. Day bar (`.daybar`)

```html
<div class="daybar">
  <div><span class="date">Thursday, Dec 11</span><h1>Today</h1></div>
  <div class="nav">
    <button class="icon" id="prev" aria-label="Previous day"><svg class="i sm"><use href="icons.svg#i-chevron-left"/></svg></button>
    <button class="icon" id="next" aria-label="Next day" disabled><svg class="i sm"><use href="icons.svg#i-chevron-right"/></svg></button>
  </div>
</div>
```
Title is "Today", "Yesterday" or the weekday ("Tuesday"); the eyebrow always shows the full date. Left aligned, never centered.

## 2. Protein ring (`section.hero-ring`), replaces Sprout, bubble and faces

```html
<section class="hero-ring">
  <div class="ring" role="img" aria-label="52 of 110 grams of protein">
    <svg viewBox="0 0 184 184" aria-hidden="true">
      <circle class="track" cx="92" cy="92" r="80"/>
      <circle class="val" cx="92" cy="92" r="80" pathLength="100" stroke-dasharray="100" stroke-dashoffset="53"/>
    </svg>
    <div class="mid"><b data-count="52" data-from="40">52</b><span>of 110 g protein</span></div>
  </div>
  <p class="status">58 g to go. Aim for about 30 g at dinner.</p>
  <p class="feel-label">How do you feel today?</p>
  <div class="seg" role="group" aria-label="How do you feel today?">
    <button data-f="good" aria-pressed="true">Good</button>
    <button data-f="nausea" aria-pressed="false">Queasy</button>
    <button data-f="no appetite" aria-pressed="false">Low appetite</button>
  </div>
</section>
```
- `stroke-dashoffset` = `100 - min(100, pct*100)`. At 0 g hide `.val` (`opacity:0`) so no stray round cap dot shows.
- On load, animate the offset from the previous value (`--d-data`); count-up the number in the same 600ms. No other animation.
- Goal reached: ring full, status "Goal reached. Nice work today.", `notification SUCCESS` haptic once per day. No toast, no confetti.
- Status line (replaces `sproutSays`), first match wins, one sentence, no name, no emoji:

| Condition | Status |
|---|---|
| Not today | "Here's how Tuesday went." |
| Queasy or low appetite | "Go gentle today: small, cool, high-protein bites. Easy picks are below." |
| Shot day, not logged | "Shot day. Log it when it's done." |
| Rough day from the pattern | "Days 2 and 3 after your shot tend to be harder. Plan easy protein." |
| Regain flag | "Up a little from your low. Keep protein and strength steady." |
| No meals yet, morning | "Start with protein at breakfast, about 30 g." |
| Protein left > 0 | "{left} g to go. Aim for about {perMeal} g at your next meal." |
| Goal reached | "Goal reached. Nice work today." |

- Feeling control: Good clears both symptoms (same logic as today), selection haptic.

## 3. Offline note
`.sync-note` with `i-cloud-off` when the outbox has items (copy in 00-shell).

## 4. Easy protein (`.card.easy`), first when queasy/low appetite/rough day, else after usuals
Header `.weekhead`: **Easy protein** / footnote "One tap, no photo". Scroller items are text only:
`<button data-easy="0">Protein shake<b>30 g</b></button>`. Remove the `.e` emoji span and the emoji field from `EASY_PROTEIN` in lib.js. Tap: LIGHT haptic, toast "Protein shake added, 30 g".

## 5. Dose card
**Shot (`.card`)**
- Header: title "Day 4 of your shot week" / "Shot day" / "5 days since your last shot"; right side `button.small` **Log shot** or `span.pill` with `i-check` sm icon + "Logged".
- `.week` strip: weekday letter above a 36px circle. Number in the circle; on a shot day the circle shows `i-syringe` (sm) on `--fill`; current day `.now` accent; `.rough` adds the amber dot.
- Footnote grey: "Last site: left belly. Next: right belly." (sentence case sites).
- Pattern note as `.hint` with `i-info`: "You tend to feel off on days 2 and 3 after your shot."

**Pill (`pillCard`)**: header "Today's pill" with **Took my pill** (`button.small`) or the Logged pill. Timer line: `i-clock` sm + "**24 min** until you can eat, drink or take other pills." then "You can eat now. Start with protein." Remove ⏳ and ✓ glyphs. Notification copy: "You can eat now" / "30 minutes are up. Start with protein."

## 6. Keep it off (`button.card.keep`, only when tapering, stopped or at goal)
Plain `.card` look (no green gradient). Header **Keep it off** + `.pill` ("In your range") or `.pill.warn` ("3 lb above"). Footnote line, then a trailing `chevron-right` sm icon at the header right instead of "Tap for your plan."

## 7. Daily goals card
Three `.goal` rows separated by hairlines:
- **Protein** "52 / 110 g" right: "58 g to go" or "Done". Meter accent.
- **Fiber** "12 / 25 g" right: "Beans, berries, chia" or "Done".
- **Water** "32 / 64 oz" right: "4 of 8 glasses". Replaces `.drops` (drops were under 44pt wide on SE):
  `<div class="water-row"><button class="icon" aria-label="Remove 8 ounces">minus icon sm</button><div class="meter"><i style="width:50%"></i></div><button class="small" aria-label="Add 8 ounces of water">plus icon sm + "8 oz"</button></div>`
  Minus is disabled at 0. Add: LIGHT haptic.
Remove inline gradient/colors on meters.

## 8. Tiles (`.duo`), equal height
- Strength: `i-dumbbell` top-left; `b` "Strength" ; `span` "1 of 2 this week" ; `.mini` meter. Done state: `b` "Strength done", icon `i-check-circle`. Toast "Strength logged". Rename "Muscle shield" to plain words.
- Weight: `.big-num` "212 lb" top; `b` "Weigh in"; `span` "−2 lb since start" (minus sign U+2212, no ▼). No weight yet: `.big-num` "–" replaced by `i-scale` icon and `b` "Add your weight", `span` "Weekly is enough".

## 9. Log a meal
- Primary `button.big.snap`: `i-camera` + **Log a meal**. Opens the add-meal sheet.
- `.row` of two `.ghost` buttons: `i-type` sm **Type it**, `i-bulb` sm **Meal ideas**.
- Free users: `p.quota` "2 free AI checks left · " + `button.link.small` **Go Pro**.

## 10. Your usuals (`.card.easy.usual`)
Header **Your usuals** / "Tap to log again". Item: name (2 lines max) + `b` grams. Pinned items show `i-star-fill` (14px, `--ink-2`) in `.star`, never the ★ glyph.

## 11. Meals
`h2` **Meals**, then `.card#meals` of `.meal` rows: name (17/500), meta line "24 g protein · 5 g fiber · 310 cal" footnote grey (drop the protein `.pill`; the first figure is `<b>` in `--ink`), tip in footnote grey, `button.link` **Edit** right. Empty: `.empty` (`i-utensils`) "No meals yet. Log one with a photo, a barcode or a few words."

## 12. More side effects (`details.more` as a card)
Summary row "Side effects" with the chevron, footnote "Tap to rate: once mild, twice moderate, three times severe." Chips `.chip.l0-l3`; level text inside the chip as `<span class="lvl">mild</span>` instead of bullets.

## 13. Footer
`.legal.center` "AI estimates can be off. Not medical advice."

---

## Sheets from Today

**Add a meal (`snapMeal`)**: h1 **Log a meal**; `.list` with three rows (icon, label, chevron): `camera` Take a photo · `photos` Choose from library · `barcode` Scan a barcode. Below, `button.ghost` `i-type` **Describe it instead**. Close **Cancel**.

**AI consent (`aiConsent`)**: anchor circle `i-lock`; h1 **Before Sately reads your food**; body text unchanged minus Sprout; primary **Allow AI meal checks**; close **Not now**.

**Working (`sendMeal`, `ideas`, barcode lookup)**: `.spinner` + muted line: "Reading your plate" / "Finding ideas for your next meal" / "Looking it up". Centered, min-height 200px so the sheet does not jump.

**Result / Edit meal (`editMeal`)**: h1 = meal name (28, wraps); stat row `.stats` Protein / Fiber / Calories; gentle flag as `.gentle.ok` (`i-check` sm) or `.gentle.heavy` (`i-alert` sm); tip as `.hint` `i-info`; editable fields; primary **Save**; `.ghost` with `i-star`/`i-star-fill` **Pin to usuals** / **Pinned**; `.danger` **Delete meal**.

**Type a meal (`typeMeal`)**: h1 **Describe your meal**; textarea placeholder "2 scrambled eggs, toast and half an avocado"; primary **Check it**.

**Meal ideas (`ideas`)**: h1 **Ideas for your next meal**; each idea a `.card` with name, "30 g protein" in accent `b`, one-line why in footnote grey. No left green border.

**Log shot (`shotSheet`)**: h1 **Log your shot**; muted "Tap where it went. Sately suggests the next spot so you rotate."; body map (`.bodymap`) with neutral outline `.outline`, sites per CSS; each `.site` group gets a first child `<circle class="hit" r="22">` so the target is 44pt; legend (Last / Suggested / Chosen); dose select; date row; primary **Log shot**.

**Weigh in (`weighIn`)**: no mascot. h1 **Weigh in** (+ " for yesterday"); muted "Same time, same scale. The trend matters more than one day."; Weight (lb) and Waist (in, optional); primary **Save**. Success toast: "Saved. Down 2 lb since you started." or "Saved".

**Milestone (`celebrate`)**: replaces Sprout growth, pots and badges sheets. Max one per day, never on first install sync. Anchor circle with the milestone icon (accent); h1 e.g. **7-day protein streak**; muted one line ("Seven days in a row at your protein goal. That's what protects muscle."); close **Done**. Haptic SUCCESS. Milestones list in 04-progress.md.
