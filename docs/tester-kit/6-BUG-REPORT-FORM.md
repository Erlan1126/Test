# Bug report form

Two ways to use this: testers copy the **template** into a text or email, or you build the
**Google Form** below once and send everyone the link (easier for them, and the answers land
in a spreadsheet you can bring straight back to Claude).

---

## Template (copy, fill in, send)

```
GAME: Skyrise / Buildaroo / Lumen Rush
PHONE: (e.g. iPhone 13 mini)
iOS VERSION: (Settings → General → About → iOS Version)
GAME VERSION: (top line of the error report, or TestFlight → the game → version)

WHAT HAPPENED:
(one or two sentences)

WHAT I EXPECTED:

STEPS TO MAKE IT HAPPEN:
1.
2.
3.

HOW OFTEN: every time / sometimes / once
HOW BAD: game crashed or froze / can't continue / annoying / small detail / just an idea

SCREENSHOT OR SCREEN RECORDING: (attach)

ERROR REPORT: (Settings → Copy error report, then paste here)
```

Tip for testers: a **screen recording** (Control Center → ⏺) is the best possible bug report
for "it stuttered" or "the button didn't work".

---

## Google Form: exact fields (about 5 minutes to build)

forms.google.com → Blank form → title **"Big Bruce Studios: report a bug"**, description
"Takes about a minute. Thank you for testing!" Then add these questions in order:

| # | Question | Type | Options / notes | Required |
|---|---|---|---|---|
| 1 | Which game? | Multiple choice | Skyrise · Buildaroo · Lumen Rush | Yes |
| 2 | What kind of report? | Multiple choice | Something broke or crashed · It was slow or stuttered · Something looks wrong · I was confused or stuck · An idea or opinion | Yes |
| 3 | What happened? | Paragraph | "One or two sentences is perfect." | Yes |
| 4 | How can we make it happen? | Paragraph | "What were you doing just before? Steps if you know them." | No |
| 5 | How often? | Multiple choice | Every time · Sometimes · Only once | No |
| 6 | How bad is it? | Multiple choice | Crashed or froze · I couldn't continue · Annoying · Small detail · Just an idea | Yes |
| 7 | Your phone | Short answer | "For example iPhone 13 mini" | Yes |
| 8 | iOS version | Short answer | "Settings → General → About → iOS Version" | No |
| 9 | Error report | Paragraph | "In the game: Settings → Copy error report, then paste here. Fine if it says no errors." | No |
| 10 | Screenshot or recording | File upload | Images and videos, max 10 files, 100 MB | No |
| 11 | Your name (so we can thank you) | Short answer | | No |

Settings to change:
- **Responses → Collect email addresses: Off** (testers shouldn't have to sign in to answer).
  Note: Google requires testers to sign in to a Google account for the **file upload**
  question. If that's a problem for your testers, delete question 10 and ask them to send
  screenshots through TestFlight's **Share Beta Feedback** instead.
- **Responses → Link to Sheets:** on. That sheet is your bug log.

Then **Send → link icon → Shorten URL** and paste the link into the invite.
