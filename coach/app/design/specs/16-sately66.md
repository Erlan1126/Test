# Spec 16: Sately 6.6 (Coach tab, AI made visible, honest logging, Sately's own You)

Status: approved by Alejandro on Dec 13 2026 (card "Yes, build them", 03:23 UTC) after two rounds of pictures.
Pictures: `design/review/6.6/R2-1..5.png`. Exact markup for every screen is in `design/review/6.6/reference-markup.js`
(the strings `COACH0`, `COACH1`, `STATE_A`, `STATE_B`, `YOU`, `PREFS`, `QTY`, `LOG`, `tabs()`). Copy that markup; all the CSS
is already in `www/app.css` section 24 and its r2/r3 blocks. Icons are new in `icons.svg`: `i-sunmark`, `i-message`, `i-mic`, `i-arrow-up`, `i-hash`.
Reviews folded in: an independent taste review and Codex (`/mnt/project-files/sately/design/6.6/codex-critique.md`). Lessons: L24, L28.

## 1. Header band (his notes: "just the sun next to Today", "what is that white light", day and night versions)
- Brandmark next to "Today" = `<svg class="brandmark sunmark" aria-hidden="true"><use href="#i-sunmark"/></svg>` (replaces `#i-mark`). Keep it: his ask, even though both reviewers suggested removing it.
- The sky already has `data-tod` (dawn/day/evening/night). The CSS gives each one its own colour, a smaller sun that is never clipped, and at night a moon (CSS mask) with stars only on the right. No white glow. No markup change.
- Copy fix: the data line repeats "Gentle day" (it is already the pill). The line becomes "**58 g** protein to go".
- VoiceOver: the heading reads "Today, Sunday, December 13". Sun and moon stay aria-hidden. The arrows are labelled "Previous day" and "Next day" and get 44 pt hit areas.

## 2. Coach tab (new; his ask: an AI tab next to Today, Progress and You, with a calm presence, no character)
- Tab bar order: Today, Coach, Progress, You (`data-tab="coach"`). The Coach icon is `#i-sunmark` with `style="stroke:none"`. The trailing Log circle (`#fab-log`) stays on every tab, Coach included.
- First open (no messages yet): `.coach-top` with `.presence` (breathing, 5.5 s, static under Reduce Motion), "Hi {first name}",
  "I'm your AI coach. I use your goals and the meals you log to help you choose what to eat." Four `.suggest` rows: Ideas for 30 g protein / Log a meal by telling me / Gentle food ideas / How was my week?
- After the first message, the header becomes `.coach-top.compact` (small sun + "Coach"). There are no avatars beside messages. Day stamps use `.chat-day`. Add `.coach-fade` above the composer, and bottom padding equal to the composer plus tab bar plus 16 px, so the last message never hides.
- Bubbles: `.bubble.me` and `.bubble.ai`. Every number takes a unit without a line break (`.nb`), and amounts say "about".
- Composer `.composer`: placeholder "Ask your coach", plus a persistent aria-label. Empty shows mic only; once there is text the send button replaces the mic. 1 to 5 lines, then it scrolls. When the keyboard is open, hide the tab bar and dock the composer 8 px above the keyboard.
- Log by talking: when the coach logs a meal, its reply carries `.logged` = check icon, "Logged: **about 32 g**", Edit, Undo. Undo works like the existing 5 s undo. Edit opens the meal. Ambiguous meals (unknown size or type) get one question back before anything is saved.
- States (the `STATE_A` and `STATE_B` markup): thinking = `.bubble.ai.typing` (three dots, VoiceOver says "Coach is responding" once). Failures = `.bubble.ai.note`, one of:
  - no connection: "I couldn't reach your coach" + "Try again"
  - daily limit: "That's today's coach chats", "You can still log meals any way you like. Chats come back at midnight." (wording follows the real cap from Platform)
  - offline: "You're offline", "I'll answer when you're back. Anything you log is saved on this phone."
- Server (Coding + Platform): a chat endpoint with a per-user daily cap enforced on the server, inside the AI cost cap. GLP-1 dose questions get the approved safety refusal and a "talk to your prescriber" answer. The coach uses only this account's current data. Speech uses native dictation (permission prompt on first mic tap), and the transcript goes into the composer for review, never auto-sent.

## 3. AI made visible
- `.ai-tag` (sparkle + "AI", neutral grey; amber stays for progress and the sun) goes on every AI action: Take a photo, Choose from library, Describe a meal, and the Coach. Barcode and Enter numbers carry no tag (no "Free" labels).
- The Log sheet (`LOG`): one-line rows, the glass X leading, the footer "AI gives an estimate. You can adjust any meal after." "Describe a meal" opens Coach with the composer focused. "Enter numbers" uses `#i-hash`.
- First run: the first time Today shows after setup, one card "Meet your coach" with the sun, one line, and "Say hi" opening Coach. It is dismissible and shown once.
- Photo results already show a range. The wording becomes "AI estimates food and portions".

## 4. Honest logging (his note: "I just added that I did 100 grams of protein... people could lie")
- Easy protein and usuals no longer log on one tap. They open `QTY`: food name, "How much did you have?", portions ½ / 1 / 1½ / 2 (1 preselected), the serving line "1 cup (150 g) · **15 g protein**" updating live, and the button "Log 15 g protein". Lock the button while saving and use an idempotency key so it can't double-log.
- Enter numbers: one entry above 80 g protein asks once "That's a lot for one meal. Log 95 g?" (Log / Change). No blocking, no lecture.
- Every log keeps its source (photo, library, coach, barcode, entered, quick add). Meals show it as `.source` in small grey.

## 5. iOS 26/27 sheets
- Partial sheets are inset 8 px with 34 px corners (CSS done). The new `.sheet-bar` has a 44 pt glass X on the leading edge and, for forms, an ink checkmark (Save) on the trailing edge. Remove the stacked bottom Cancel buttons across 6.6 sheets. Unsaved edits on dismiss ask "Keep editing / Discard changes".

## 6. You (his notes: can't find Settings; "settings look like fake Apple")
- Use the `YOU` markup. No iOS-style coloured icon tiles anywhere.
  - `.you-hero`: name, medication line from the saved plan ("Zepbound, every Monday"; "Not set" if empty), three stats (protein goal, goal weight, day on plan), "Edit plan" (opens the existing plan fields).
  - `.y-card` "What your coach uses" + Edit: tags preview, then Monday notes with the latest date.
  - `.pro-strip`: the real entitlement ("2 free AI checks left", "Pro", or "Trial") + See Pro.
  - "Settings" `.y-card` with plain `.line` rows: Reminders, Apple Health, AI and privacy, Account (keeps email, Restore purchase, Manage subscription, Delete account), Help and feedback.
  - `.you-foot`: wordmark + version.
- Food preferences (`PREFS`, replaces "What your coach knows"): title "Food preferences", "Your coach uses these for meal ideas and your Monday note. Change them any time.", "Foods you like", "Foods to skip" (these are preferences, not allergy safety), "Anything else" (keep the 300-character limit, show the counter near the limit), and "Clear all" in rose behind a confirm. Each chip's remove target is 44 pt.

## 7. Keep
- The "My first goal" setup screen style (he likes it) and the onboarding look. Protein ring, Today order (spec 14), wordmark (spec 15), warm palette (spec 13).

## Acceptance (Design review at 375x667, 393x852, 440x956, light and dark)
- Nothing hidden under the tab bar or composer. No clipped sun. Every chevron uses `.i` (stroke currentColor) and is visible in dark mode.
- Placeholders and secondary text reach 4.5:1. Tap targets are 44 pt.
- Every AI action shows the AI tag. Quick add never logs without the amount step.
- VoiceOver labels as above. No page errors.
