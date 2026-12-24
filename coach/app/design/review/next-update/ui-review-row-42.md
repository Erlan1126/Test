# Row 42: pop-ups stay glass when scrolled, Progress offline
Drawn on 6117f57 with round one and round two. Waiting for Alejandro's pick. Look only.

## Pop-ups (popups-scrolled.png, popup-with-keyboard.png)
- The pop-up keeps the same glass at rest and scrolled. A short strip behind the X, in the glass's own shade, hides the words, and they fade into it.
- Not a blur, on purpose: the pop-up is see-through itself, so sharp words shine through a second blur inside it (tried, seen). The strip has no blur, so scrolling costs nothing extra.
- Replaces rule 76's solid sheet in app.css (line 2564) and one line in round-2-drawing.css: the one that turns the AI pop-up solid when `.scrolled`. The Pro page stays solid. Android is the same, pixel for pixel. Reduce Transparency turns it solid once scrolled.

## Progress offline (progress-offline.png)
- The last saved charts with one line: "You're offline. Last updated today at 2:12 PM", or "yesterday", or "Dec 24". Nothing saved on the phone: today's message stays.
- app.js, word for word in the spec file: history() also saves its result on the phone; progress() uses it when the request fails for lack of internet.
- For Coding to settle: refresh by itself when the internet is back; show the line too when the charts come from memory (today that shows with no line); clear the saved copy on sign out and delete, as the other saved data. The streak and the marked day belong to the saved day, not to today.

## Checked
Light and dark, 2:12 PM and 9:12 PM (pop-ups), short screen as with the keyboard open, saved today and two days ago. Offline line: 11 to 1 or better against its background.
Not checked: a real iPhone, Safari's engine, big text on the offline line. The "yesterday" wording wasn't pictured. Numbers in the pictures are made up.
