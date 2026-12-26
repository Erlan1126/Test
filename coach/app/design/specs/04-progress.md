# 04 Progress (`progress()`) and its sheets

Large title **Progress**. Cards in this order:

## 1. Weight
- `.stat`: left `.big-num` "−12 lb" (U+2212) with footnote grey "5.6% since Oct 16 · 1.4 lb a week"; right `button.small` **Weigh in**.
- Line chart (`lineChart`): 2px accent `.line`, `.area` soft fill under it, dashed `.goal-line` with right-aligned `.lbl` "Goal 170", last point `.dot`. Axis labels `.lbl` only first and last date. No gridlines. Height 140.
- Footnote: "42 lb to your 170 lb goal." / "You reached your goal weight."
- Regain: `.hint` (`i-info`) "Up a little from your low of 202 lb. Common when doses change. Keep protein and strength steady, and tell your doctor if it keeps climbing."
- No weights: `.empty` (`i-scale`) "Weigh in once a week and your trend appears here." + `button.small` **Weigh in**.

## 2. Consistency (replaces "Sprout's garden" and badges)
Header `.weekhead`: **Protein goal, last 4 weeks** + `.pill` "5-day streak" (or `.pill.neutral` "12 of 28 days").
```html
<div class="grid28">  <!-- 28 cells, oldest first, Monday-aligned rows -->
  <div class="hit" aria-label="Dec 1: goal reached"></div>
  <div class="some" aria-label="Dec 2: 64 g"></div>
  <div aria-label="Dec 3: nothing logged"></div> … <div class="hit today"></div>
</div>
<div class="grid28-x"><span>M</span>…<span>S</span></div>
```
`.stats` row under it: **5** "Current streak" · **11** "Best streak" · **18** "Goal days".

## 3. Milestones (replaces badges)
`.card` header **Milestones**, then `.milestones` with 8 `.milestone` rows (icon, name, how/date):

| id | Icon | Name | How |
|---|---|---|---|
| first-meal | utensils | First meal logged | Log your first meal |
| first-shot | syringe / pill | First dose logged | Log your first shot or pill |
| protein-1 | target | First protein goal | Reach your protein goal once |
| streak-3 | flame | 3-day streak | Protein goal 3 days in a row |
| streak-7 | trophy | 7-day streak | Protein goal 7 days in a row |
| strong-2 | dumbbell | Two strength days | 2 strength sessions in one week |
| water-5 | drop | Hydrated | Water goal on 5 days |
| weigh-4 | scale | Four weigh-ins | Log your weight 4 times |

Earned rows `.on` (accent icon, secondary line shows "Earned Dec 4" if known, else "Earned"). Unearned: `--ink-3` icon, secondary line = How. Show earned first. Rename the lib.js BADGES names to these.

## 4. Progress photos
Header **Progress photos** + `.pill.neutral` with `i-lock` sm "On this phone". Footnote "Same spot, same light, once a month." `.thumbs` grid; `button.ghost` `i-plus` **Add a photo**; with 2+ photos `button.link` **Compare**. Sheets: photo view (date h1, weight muted, `.danger` **Delete photo**), compare (slider `#slide` accent).

## 5. Keep it off (only when keeping)
Header **Keep it off** + `button.link.small` "168–174 lb". Status `b.good` / `b.warn`, footnote, optional `.hint`, `button.ghost.small` **My keep-it-off plan**.

## 6. Shot cycle (injectables only)
Header **Your shot cycle** + footnote medicine name. Level chart: accent line, soft area, dashed future, `.lbl` "Today". Footnote "A rough estimate from your logged shots and the medicine's published half-life. Not a blood test." + `button.link.small` **How this works**. Pattern `.hint` `i-info` (no 🌿).

## 7. This week (replaces the letter from Sprout)
`.card.summary`: header **This week** + footnote "Mon–Sun". `ul` of the weeklyLetter lines, rewritten neutral, e.g. "Protein goal on 3 of 7 days", "Water goal on 3 of 7 days", "Fiber averaged 19 g a day (goal 25 g)", "2 strength sessions". Drop greeting, signature, "Proud of you", "Your muscles thank you".

## 8. Protein, last 14 days
Header **Protein, last 14 days** + footnote "Goal on 1 of 14 days". `.bars`: non-goal bars `--fill-2`, goal days accent, dashed goal line across at goal height (1px `--ink-3`). `.bars-x` shows day numbers, today's label in `--ink` 600.

## 9. Daily log table
`table`: Day · Protein · Water · (icons). Icon column uses `i-syringe`/`i-pill`, `i-dumbbell`, `i-alert` (sm, `--ink-2`). No emoji.

## 10. Export
`.list` with two rows: `i-file` **Summary for your doctor** (chevron) and `i-share` **Export data (CSV)** (chevron). Footnote centered: "Both are free. Your data is yours."

Doctor summary sheet: h1 **Summary for your doctor**, muted "Last 4 weeks.", readonly textarea (13pt, `--surface`), primary **Share as PDF**, `.ghost` **Copy text**.

## Sheets: keep-it-off plan, range, how protein works, how the curve works
Text sheets: h1, body in 17/400 with 15px paragraphs, numbered steps as `.plan` rows using numerals in the 36px squares (accent text on accent-soft). No mascot.
