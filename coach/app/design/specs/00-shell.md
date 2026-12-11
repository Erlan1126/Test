# 00 Shell: tab bar, headers, sheets, toast, states

Applies to every screen. Tokens and classes: `../../DESIGN.md`, `../../www/app.css`.

## index.html

- Remove the Nunito preload and delete `www/fonts/nunito.woff2`.
- `theme-color`: `#F2F2F7` (light), `#000000` (dark).
- Tab bar icons become sprite icons with labels **Today**, **Progress**, **You**:
  `<button data-tab="today" aria-label="Today"><svg class="i" aria-hidden="true"><use href="icons.svg#i-today"/></svg>Today</button>`
  Progress uses `i-bars`, You uses `i-person`. (Rename the label "Me" to "You"; the tab key stays `settings`.)

## Tab bar (`nav#tabs`)

- Floating capsule, centered, max 400px wide, 6px above the home indicator. Material background with blur, hairline edge, `--shadow-float`.
- Active tab: accent icon and label on a `--fill` capsule. Inactive: `--ink-2`.
- Tap: `selectionChanged()` haptic (replaces `tap()` impact), switch instantly, no slide.
- Hidden on welcome, auth and setup.

## Screen headers

- Top-level tabs use a left-aligned large title (h1, 34/700). Progress: `Progress`. You: the user's first name, or `You`.
- Today uses the day bar (see 03-today.md).
- Pushed screens (auth, setup) use a back text button: `<button class="link back"><svg class="i sm"><use href="icons.svg#i-chevron-left"/></svg>Back</button>`. Never the `‹` glyph.

## Sheets (`openSheet`)

- Structure inside `.panel`: `.grab`, then content, then the close button (`[data-close]`) as a text button in accent, centered, 44px.
- Sheet title is h1 at `--t-title1` (28). One line of `muted` body under it, max.
- Primary action is a full-width `button` placed **before** the close button. Never two filled buttons in one sheet; the second is `.ghost`.
- Close labels: `Close`, `Not now`, `Cancel`. Never "Yay!" or "Maybe later" with exclamation.
- Closing: add `.closing` to `#sheet`, wait `--d-base` (240ms), then hide. Swipe-down to close is welcome if cheap.
- No mascot or illustration at the top of any sheet. If a sheet needs a visual anchor, use a 56px circle in `--accent-soft` with a 28px accent icon (`.i.lg`), centered.

## Toast (`#toast`)

- Ink capsule above the tab bar, 15/500, optional 18px icon first (check for success, alert for warnings, cloud-off for offline).
- Copy: one short sentence, no emoji, no exclamation. "Water added", "Saved", "Saved on this phone. Syncs when you're online."
- The `saved()` helper's `✓` prefix becomes the check icon.
- Shows 2.2s, fade + 8px rise in, fade out.

## Loading, empty, error, offline

- First load of a tab: `.skel` blocks that match the real layout (Today: ring card 320px, card 120px, card 160px; Progress: 260, 200, 160). Neutral shimmer.
- Waiting on AI: sheet with `.spinner` and one `muted` line ("Reading your plate", "Looking it up", "Finding ideas"). No mascot.
- Empty: `.empty` with a 28px `--ink-3` icon and one line. Example meals: `utensils` + "No meals yet. Log one with a photo, a barcode or a few words."
- Error: card with the message in `--ink`, a `.ghost` "Try again" button. Never raw red text alone on the background.
- Offline queue: `.sync-note` card with `i-cloud-off`: "2 items saved on this phone. They sync when you're online."

## Global copy rules

- Remove every "Sprout" mention, every emoji and every unicode glyph icon from app.js and lib.js (`✓ ★ ☆ ▼ ▲ ⏳ 🌿 💡` etc.). Use sprite icons or words.
- Inline hard-coded colors in app.js (`#7c5cff`, `#231942`, `#ff9f43`, `#ffc83d`, `#5cc98a` …) must go. Use classes; the CSS already forces meters to the accent.
- `tap()` mapping: see DESIGN.md "Haptics". Replace `tap("HEAVY")` everywhere.
