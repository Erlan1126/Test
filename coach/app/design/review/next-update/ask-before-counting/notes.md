# Ask before counting (Design, Dec 24 2026). DRAWING ONLY: nothing is built until Alejandro says yes
Pictures: iphone.png, small-android-large-text.png. Values and words: drawing.patch (on top of 13b4fd1b plus sun-off-words). The patch draws the look; it does NOT stop any counting yet.
## Where
Its own short step, the last one in setup, after Reminders. One tap and the person is on Today. Not on the Reminders step: that one already has its own yes and no, and two questions on one screen get mixed up. Setup shows 5 bars instead of 4.
## Words
Share how you use the app? / It shows us where people get stuck.
What we count: Steps like opening the app, logging a meal or starting Pro, and app errors.
What we never count: What you eat, weigh or take, or anything you write.
No thanks | Yes, share
Goodserving works the same either way. Change it any time in You, AI and privacy. Privacy Policy
## Rules for the look
- Both answers use one css rule: same width, fill, edge and weight. Never style one alone. No thanks comes first. Nothing is pre-chosen.
- Pop-up: same words in glass (solid on Android). X, a tap outside and a swipe down all count as No thanks.
## What must be true before these words can ship (today's code says otherwise)
1. Off today means "not passed to PostHog", but our own server still saves every step (api/events). With a no, nothing may be sent or saved.
2. The app counts before anyone could answer: welcome, sign-up, each setup step. Hold them on the phone until the answer. Yes sends them, no deletes them.
3. The switch is on unless turned off (shareStats !== false). It must be off until a yes. Same for crash reports (Sentry), which use the same switch.
4. "Where did you hear about us" and Apple's ad code (RevenueCat) need the same answer, or their own.
5. People who already turned the switch off are not asked. Everyone else is asked once, after an update, never on top of another pop-up. Nothing is counted while they haven't answered.
6. Save the answer with the account's settings, so a new phone doesn't ask again.
7. The "Share usage stats" row in You, AI and privacy and the privacy page should use the same words.
## The price
People who leave during setup never reach the question, so we won't see where they left. Asking earlier would show that, but it would put a privacy question before the app has shown anything useful.
## Checked
iPhone 393 and 375, Android 360, day and night, light and dark, text at 28 and 53 px. At large text the answers stack and the page scrolls. Not checked: a real phone, Safari's engine, a screen reader.
