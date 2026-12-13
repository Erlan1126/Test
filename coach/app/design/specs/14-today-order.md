# Spec 14: Today, protein first and said once

Asked by QA's polish audit (Dec 13, /mnt/project-files/sately/qa/polish-audit-dec13.md, items 2, 6 and 7),
on top of spec 13 (warm minimal). Why: logging effort and hard-to-find numbers are the top reasons people
quit food apps (JMIR mHealth 2023, doi 10.2196/39515; usability is the most-cited barrier, PMC10337335).
The reason people open Sately is "how much protein is left", so it goes first and is said once.

## 1. New Today order (top to bottom)
1. Sky band (spec 12). Its line always says protein left: "62 g protein to go" or "Protein goal reached".
   Coding is doing this. The line never disappears, so no empty gap after the first meal.
2. Ring (`.hero-ring`): ring, plan line, status, the "How are you feeling" check-in. Unchanged inside.
3. Meals: `<div class="sec-head"><h2>Meals</h2><button class="small" id="ideas">Ideas</button></div>`,
   then `#meals`. The empty state stays as written in spec 13.
4. Focus card, then the Monday note, then the setup checklist (same rules as today, only moved down).
5. Easy protein, then Your usuals.
6. Goals card with fiber (and water) only.
7. Dose or pill card, Keep it off card.
8. The duo: Strength tile and Weigh in tile.
9. Side effects, legal line.

Target: at 375x667 the ring is fully above the fold, and the Meals heading is visible within one scroll
(QA will test both).

## 2. Say each thing once
- **Protein:** the ring is the only protein display. Remove the protein row from the goals card.
  The band line gives the number left, the ring gives the progress. Nothing else.
- **Strength:** the Strength tile is the only strength display. Remove the strength step from the setup
  checklist (the tile does that job). When `focusFor` would pick the strength focus, skip it and use the
  next one (the tile already shows "1 of 2 this week").
- **Log a meal:** the tab-bar accessory (spec 10/6.2) is the one way in. Remove the in-page
  `.actions` block (big "Log a meal", "Type it", "Meal ideas"). "Ideas" moves to the Meals heading,
  "Type it" stays in the Log meal sheet as "Describe it instead". Keep the free-checks quota line,
  now right under the Meals list.

## 3. Photo-first Log meal
- If at least 2 of the last 3 meals were photos (source camera or library), the Log meal accessory opens
  the camera straight away.
- If the camera is cancelled, open the usual Log meal sheet, so "other ways" (library, barcode, describe,
  enter numbers) is one tap away. A long press on the accessory always opens the sheet.
- Same gates as now: paywall check and AI consent before the camera. First-time users always get the sheet.

## 4. CSS (Design, app.css section 22)
`.sec-head` puts the heading and its small button on one line, aligned on the text baseline, with the
h2's normal top margin. Nothing else changes visually.
