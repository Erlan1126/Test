# 11: Sately 6b design: Monday note, shot-aware plan line, coach memory, photo range, weekly share card, rating prompt

CSS is in `www/app.css` section 18. **[Coding]** marks app.js work. Specs 09 and 10 still apply: ink actions, one primary per screen, green only for progress, fixed Today order, undo on quick logs.

## 1. Monday note card (Today)
**Position in the fixed order:** right after the focus card (slot 2b), and only while the note is unseen or "kept". It never replaces the focus card.

**Markup:**
```
section.card.note[data-unseen]
  span.eyebrow "Monday note"
  h3.note-head {headline}
  dl.note-rows
    dt "Win" / dd {win}
    dt "Watch" / dd {watch}
    dt "This week" / dd {focus}
  div.note-actions: button.small "Got it" + button.link "Keep on Today"
```

**Seen and unseen states:**
- **Unseen:** a 6px ink dot before the eyebrow, `.note[data-unseen] .eyebrow:before`.
- **Becomes seen:** after 2 s at least 50% in view (IntersectionObserver) or a tap on "Got it". **[Coding]**: store `noteSeen: weekKey`.
- **"Got it":** removes the card for the week. The text stays on Progress under "This week's note", so nothing is lost.
- **"Keep on Today":** keeps it until Sunday.

**Copy rules:**
- Headline is 60 characters at most, and each row 90 at most, one sentence each.
- No exclamation marks and no emoji. Numbers come from their logs ("Protein goal on 5 of 7 days").
- Sentence case.

**De-duplication:** if the focus card would say the same thing as the note's "This week" row, the focus card wins. Hide the `This week` row (`dd` empty → `dt` hidden by CSS `:has`).

## 2. Shot-aware plan line
- **One line, not a card.** It sits inside the protein ring card, under the ring numeral label, above the feel segment: `p.plan-line[data-phase=gentle|post_shot|steady]`, holding the icon and then `{label}: {note}`.
- **Phase looks:**
  - `steady`: **hidden** (no news is good news).
  - `post_shot`: calendar icon, ink-2 text.
  - `gentle`: drop icon, ink text on `--fill`, radius 10, padding 8×12.
  - Never green or warning colours: this is guidance, not an alarm.
- **Per-meal limit:** when `max_protein_per_meal` is set, the ring's sub-label becomes "of 110 g · about 25 g a meal", using the same `.mid span`. No extra element.
- **Avoid saying it twice**, using this priority:
  1. If the user picked Queasy or Rough today, the existing **gentle card or banner** owns the message. The plan line is hidden.
  2. Else, if the **focus card** text is about the shot phase (focus rule "post-shot" or "gentle"), the plan line is hidden.
  3. Else, the plan line shows.
  - Rule: at most **one** shot or gentle message on screen at a time. QA test: Today never has `.plan-line:not([hidden])` and `.gentle` both visible.

## 3. "What your coach knows" (You → Coach)
- **Entry:** a list row on You, "What your coach knows", with a chevron. The value shows the count, e.g. "7 items".
- **Sheet** (`.panel.coach-memory`), top to bottom:
  1. h1 "What your coach knows".
  2. One-line explainer, muted: "Used for meal ideas and your Monday note. Only you can see it."
  3. **Likes** (label) → `.chips.editable`: chips with an × (`button.chip` > `span` + `svg.i-x`, aria-label "Remove {x}"), then an `input.chip-input` ("Add a food", enter adds, 40-character limit, up to 12; when full the input disables with the hint "12 is the limit").
  4. **Avoid** (label) → the same pattern.
  5. **Note** → `textarea` with a `maxlength=300` counter `.count` right-aligned ("120 / 300", turning `--warn` at 280 or more).
  6. "Save" (primary). Saving runs only on Save, never on each keystroke.
  7. "Clear everything" as a destructive link at the bottom (with a confirm step, since it can't be undone).
- **Chips:** a duplicate (case-insensitive) is rejected with a short shake? **No shake** (no motion for errors). The existing chip briefly gets `.flash`, a 160 ms fill-2 background.

## 4. Photo result with a range (confirms spec 10 §7)
- **Headline:** `.range` "About 32 to 45 g protein" (Title 3, tabular), with `.pill.neutral` confidence after it: "Rough guess", "Good guess" or "Confident". The pill stays neutral at every level, never green, so a "Confident" estimate doesn't read as a reward.
- **Clarifying question:** `.clarify` holds the question text (Subhead, ink-2), then `.chips` with 2 to 4 options. Picking one sets `aria-pressed`, narrows the range, and swaps the number over a 240 ms `--d-base` fade. Only **one** question, and it is optional. "Save" works without answering and saves the midpoint, with the range stored.
- **Meal row afterwards:** "32 to 45 g protein" in the meta line (no confidence word in the list).

## 5. Weekly share card (Progress → "Share my week")
- **Entry:** a secondary button on Progress, "Share my week" (share icon), under the weekly summary. It is not on Today.
- **Image:** 1080×1920 PNG drawn to a canvas **[Coding]**, then saved with Filesystem, then sent through the Share plugin.
  - **Background:** #0B0B0F, regardless of the phone theme, so it looks the same in any feed.
  - **Content** (safe area 120px top and bottom, 96px left and right):
    1. Small ring logo and "Sately", 44px, white at 60%.
    2. Week dates, e.g. "Dec 8 to 14", 40px, white at 60%.
    3. Three stacked stats, each a value at 168px semibold white, tabular, with its label at 40px, white at 60%:
       - "5/7" "protein days"
       - "3" "strength sessions"
       - Trend arrow plus "Steady" or "Trending down" or "Trending up" (label "this week").
    4. The 7-day dots row (green #4CC38A for a hit day, white at 20% otherwise). This is the only colour.
    5. Footer: "Made with Sately" at 36px, white at 40%.
- **Weight** is hidden by default. A switch in the share preview sheet, "Show weight change", adds a fourth stat ("−2.4 lb"). Never the absolute weight, and never the medicine name.
- **Preview sheet** (`.panel.share-week`): the image at `max-width:280px` with radius 22 and shadow-float, the switch, then the primary "Share". No custom share targets.

## 6. Rating prompt
- **API:** use the system review request (`SKStoreReviewController.requestReview(in:)` via a plugin, e.g. `@capacitor-community/in-app-review`). **No custom pre-prompt.** App Review Guideline 5.6.1 requires the system API for review prompts, and a "Do you like Sately?" gate that filters unhappy users is the pattern Apple rejects. The system already limits it to 3 displays a year.
- **When:** right after the **3rd day** the protein goal is hit (lifetime count), on the next calm moment: Today, after the success haptic and toast have finished (wait 2 s), with no sheet open.
- **Never:**
  - after an error;
  - on a Rough or Queasy day;
  - within 7 days of install;
  - more than once per app version (store `reviewAskedVersion`).
- **Fallback:** You → About gets a plain "Rate Sately" row that opens the App Store write-review URL. That is always allowed.
