# Changing name, email and password (row 23): the drawing
Design, Dec 24 2026. Drawn in the real app at 6117f57 with the looks Alejandro picked. The server in the pictures is pretend. Shown to Alejandro Dec 24; Coding builds it, and they can still ask for changes. Safety follows rules.md.

## Pictures
- account-now-and-new.png: the Account pop-up, now and new
- email-light/dark.png: change email, done, wrong password, wrong or old code, no internet
- name-password-light/dark.png: name, saving, done, password, wrong password, done
- apple-light/dark.png: Apple, hidden email, no email, older account, Google
- more-messages-light/dark.png: same email, too many codes, address taken meanwhile, demo account
- largest-text.png
- keyboard-small-iphone.png: typing, with a grey block where the keys are

## Choices
- Three rows (Name, Email, Password) above the rows of today. "Log out" gets a door icon, because the person icon now means Name. Email has an envelope (MAIL_MARK), not the chat bubble, which means Coach.
- "Email already in use" is not said on screen. Everyone sees "If ... can be used, a 6-digit code is there"; the inbox that has an account gets a mail (rules.md). It is said only after the right code.
- An error sits right under the field it is about, with a red edge. Nothing typed is lost.
- The result is a line under "Account", not a floating message, which covered "Log out".
- "Send a new code" counts down from 60.

## For Coding
- account-drawing.js replaces accountSheet(); keep today's Delete account code. account-drawing.css goes last.
- The calls in the drawing are placeholders where they differ from rules.md: name is PUT /me, adding a password is today's reset code, Apple and Google need the real sign-in sheet.
- accountSheet() is called with a click from You. It must not print that as its message (it did in my first try).
- A wrong password must never answer 401: api() logs the phone out on 401.
- If the connection drops on the last step, the change may have gone through. Say only "No connection", then reload the account.
- Red words in light mode are #B00012; the app's red measured 4.5 on this glass, right at the limit.

## Keyboard open (added after the first version)
Before: on a small iPhone the main button sat under the keyboard in 11 of 16 states. Now, while typing:
- the title moves up beside the X, and the sentence under it steps aside (it is back when the keyboard closes);
- the pop-up scrolls by itself so the button and the red message both show (keep() in acctForm).
It needs class "acct-f" on each of the six forms and the last block of account-drawing.css. The max-height:480px part is for Android, which shrinks the page.
Measured in 16 states: 375x667 with 260 px of keys and 393x852 with 336 px, light and dark; Android 360x390, light. The button and message are in view in all of them.
Largest text, small iPhone, light: 15 of 16. In the longest one (wrong code while adding a password) the message shows and the button is a short scroll away.
The keyboard height was set through the app's own code. The heights are typical values, not measured on a phone. account-keyboard.spec.ts.txt repeats the check.

## Checked
Light and dark at 393x852, 375x667, largest text and Android (412x915, solid pop-ups). Nothing is wider than the screen. The longest states scroll a little at the largest text size.
Not checked: a real iPhone, Safari's engine, a real keyboard, VoiceOver, wrong Apple or Google account, "mail could not be sent" (same place and style as the other messages).
