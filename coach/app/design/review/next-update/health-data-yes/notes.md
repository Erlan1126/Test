# A yes for keeping health data (Design, Dec 24 2026)
Drawing only, on 13b4fd1b plus the sun fix and the counting question. Nothing is built. Words: launch-check/health-data-yes.md.

## Pictures
- question-and-not-now.png: the question and the page after "Not now", light and dark.
- turn-it-off.png: the switch in You, AI and privacy, its confirm, and the page after deleting.
- other-phones.png: people who already have an account, small iPhone, Android.
- first-minutes.png: every screen from Welcome to the first logged meal, counted.

## How it works
- Everyone sees it after the account is made and before the medicine question: email, Apple or Google.
- Nothing is chosen in advance. Both buttons are the same size and style.
- "Not now" opens a calm page: Go back, Delete my account (with today's confirm), and a small Log out.
- The confirm lists what goes. "Save a copy first" is the big button, then "Keep my log". Delete is a small line under them. The switch stays on until the delete is confirmed.
- People with an account see the question once as a full step at the next opening. On that opening the usage question waits for the next one.

## Changed from the launch check's words, please read
1. "You can look around" is left out: nothing in the app works without the log, so there is nothing to look around in.
2. The text is split into two short rows. The sentence about stopping is under the buttons.
3. The confirm also names water, strength sessions, goals and what you told Coach, because the server keeps those too (server/db/schema.sql). **The question's own list leaves them out.** Suggested: "Meals, water, weight, medicine, shots, side effects, strength sessions, goals and what you tell Coach."

## Needed before it can be built
- The copy covers only the last 3 months today (exportCSV), while the delete takes everything. Coding: make this copy the whole log, or the button must say "last 3 months".
- The server saves the yes, refuses health entries without it, and needs a "delete my log, keep my account" call. The drawing only pretends: it saves a setting on the phone and deletes nothing.
- Launch check: someone with an account who says "Not now". The drawing keeps their old log untouched, adds nothing new, and offers a copy. Is that right, and for how long?
- Health data already on the phone (offline copy, photos) must go with the log.

## The first minutes, counted
Before Today: sign-up, then 6 questions (health data, medicine, weight, protein goal, reminders, usage). It was 5. After the first meal: the Pro page, then "Where did you hear about us" (only after a yes to usage). Not in the picture: iOS's own reminder pop-up, the widget card, and the AI question at the first AI use.

**One too many, and two of the six are about data.** I would move the usage question to the second day, as the pop-up already drawn for people with an account. Setup is then 5 questions again, and "Where did you hear" moves with it. The cost: usage counts miss everyone's first day. Meals, trials and payments still show, because our own server counts those. Alejandro picked that question at the end of setup, so this move needs their yes.
Not worth cutting: medicine, weight and protein goal (the app is empty without them), and reminders (one tap to skip).

## Checked
27 of 27 runs passed: iPhone and Android, noon and night, light and dark, 393, 375, 360 and 320 wide, and large text. At normal text size both answers are in view without scrolling, except on the smallest phone (320 x 568), where "Not now" is cut at the bottom edge.
Not checked: a real phone, VoiceOver, contrast in numbers.
