# Changing name, email and password (row 23): the drawing
Design, Dec 24 2026. Drawn in the real app at 6117f57 with the looks Alejandro picked. The server in the pictures is pretend. Not approved, nothing built. Safety follows rules.md.

## Pictures
- account-now-and-new.png: the Account pop-up, now and new
- email-light/dark.png: change email, done, wrong password, wrong or old code, no internet
- name-password-light/dark.png: name, saving, done, password, wrong password, done
- apple-light/dark.png: Apple, hidden email, no email, older account, Google
- more-messages-light/dark.png: same email, too many codes, address taken meanwhile, demo account
- largest-text.png

## Choices
- Three rows (Name, Email, Password) above the rows of today. "Log out" gets a door icon, because the person icon now means Name.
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

## Checked
Light and dark at 393x852, 375x667, largest text and Android (412x915, solid pop-ups). Nothing is wider than the screen. The longest states scroll a little at the largest text size.
Not checked: a real iPhone, Safari's engine, the pop-ups with the keyboard open, VoiceOver, wrong Apple or Google account, "mail could not be sent" (same place and style as the other messages).
