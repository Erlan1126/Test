# A yes for keeping health data (Design, final pass, Dec 24 2026)
Drawing only, on 13b4fd1b plus the sun fix and the counting question. Nothing is built. Words: the end of launch-check/health-data-yes.md.

## Pictures
- for-alejandro/question-and-not-now.png and for-alejandro/first-minutes.png: the two for Alejandro, light and dark.
- turn-it-off.png, existing-account.png, other-phones.png: for Coding and Platform.

## How it works
- Everyone sees it after the account is made and before the medicine question: email, Apple or Google. Nothing is chosen in advance. Both buttons are the same size and style.
- "Not now", new account: Go back, Delete my account, and a small Log out.
- "Not now", old account: the date the log goes (30 days on), Save a copy, Go back, Delete my log now, then small Delete my account and Log out. Pro payers also read that the subscription goes on, with the link to manage it. They see the question once as a full step, and the usage question waits for a later opening.
- You, AI and privacy: the switch "Keep my health data". Turning it off opens the confirm. "Keep my log" and "Delete my log" are the same size, "Save a copy first" is the small one. The switch stays on until the delete is done.

## The first minutes
Sign-up, then 5 questions before Today: health data, medicine, weight, protein goal, reminders. The usage question moves to the second day, as the pop-up already drawn. "Where did you hear about us" follows a yes to it. The setup bar has four parts now. The move needs Alejandro's yes. The cost: usage counts miss everyone's first day; our own server still counts meals, trials and payments.
Not in the picture: the phone's own reminder pop-up, the widget card, and the AI question at the first AI use.

## For Coding and Platform (the drawing only pretends)
- The server: save the yes (account, time, version, language), refuse health entries without it, "delete my log, keep my account", the 30-day date and its email a week before. In the drawing the date is counted on the phone and nothing is deleted.
- The delete must also take the Monday notes, usage steps and AI call records tied to the log, and what the phone holds (offline copy, photos), or the words must change.
- "Save a copy" covers only the last 3 months today (exportCSV). It must be the whole log.
- "This includes what you import from Apple Health": strength sessions do go to the server (app.js, saveStrength with source health). Coding confirms weights. Steps stay on the phone. Android says Health Connect.
- The second-day pop-up has no trigger or working buttons in this patch.

## Decided
"You can stop any time in You, AI and privacy, and we delete it" stands in the card, above the buttons, so it is read before the yes. Only the Privacy Policy link is under them.

## Checked
29 of 29 runs passed: iPhone and Android, noon and night, light and dark, 393, 375, 360 and 320 wide, and large text. At normal text size both answers are in view without scrolling, except on the smallest phone (320 x 568), where the bottom 15 px of "Not now" need a short scroll. At large text the page scrolls. On phones 667 px tall or less, the two-line title moves the sun up behind the setup bar; it covers no words.
Not checked: a real phone, VoiceOver, contrast in numbers.
