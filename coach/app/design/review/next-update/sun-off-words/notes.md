# Sun and moon off the words at large text (Design, Dec 24 2026)
Apply sun-off-words.patch on top of 13b4fd1b, in the same commit as the Google button. It changes scene.js and adds one test.
- Cause 1: when the text size changes while Log in or setup is open (iOS Settings, then back), the words move but the page height may not, so the sky wasn't drawn again. Now it is, on return.
- Cause 2: on 320 px phones the sun came within 4 to 6 px of the text on two setup steps at normal text size. When it would come closer than 8 px it now moves to the nearest free place, at least 12 px clear. If there were no free place, it and its light wouldn't be drawn.
- Where it already had room, nothing moves.
Test: sately6-big-sun-words.spec.ts. Log in, sign up and all four setup steps; 393, 375, 360, 320 px; text 17, 23, 28, 40, 53 px; sun and moon; drawn fresh and after a text size change. 8 of 8 pass, also with the Google button on. On the old code 6 of 8 fail.
Also passed: 27 existing tests for the sky, setup, the Google button and the new looks. Not run: the full suite. Not checked: a real phone, Safari's engine.
