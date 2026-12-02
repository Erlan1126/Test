# Big Bruce Studios tester kit

Everything you need to run a TestFlight test of **Skyrise**, **Buildaroo** and **Lumen Rush**
with 10 to 20 people. Copy, paste, send.

| File | Who it's for | What it is |
|---|---|---|
| [1-INVITE.md](1-INVITE.md) | You → testers | The invite text (text message and email versions), a reminder and a thank-you |
| [2-TESTER-GUIDE.md](2-TESTER-GUIDE.md) | Testers | One page: install TestFlight, how to send a bug, where "Copy error report" is |
| [3-SKYRISE-CHECKLIST.md](3-SKYRISE-CHECKLIST.md) | Testers | What to try in Skyrise (about 20 minutes) |
| [4-BUILDAROO-CHECKLIST.md](4-BUILDAROO-CHECKLIST.md) | Testers | What to try in Buildaroo (about 25 minutes) |
| [5-LUMEN-RUSH-CHECKLIST.md](5-LUMEN-RUSH-CHECKLIST.md) | Testers | What to try in Lumen Rush (about 15 minutes) |
| [6-BUG-REPORT-FORM.md](6-BUG-REPORT-FORM.md) | Testers (and a Google Form) | The bug report template, plus the exact fields to build a Google Form in 5 minutes |
| [pdf/](pdf/) | Testers | **Ready-to-send PDF packet per game**: tester guide + that game's checklist + bug template. Attach the one for their game to the invite. |
| [bug-log.csv](bug-log.csv) | You | A ready bug log: open it in Google Sheets or Numbers and add one row per report |

## How to run the test (your side)

1. **Get a public TestFlight link for each game.** App Store Connect → the app → TestFlight →
   External Testing → add a group (for example "Friends") → add the build → turn on
   **Public Link**. The first external build needs Apple's beta review (usually under a day).
   Paste the three links into the invite in [1-INVITE.md](1-INVITE.md) where it says
   `[SKYRISE LINK]` and so on.
2. **Make the bug form** (optional but easiest for testers): build a Google Form with the
   fields in [6-BUG-REPORT-FORM.md](6-BUG-REPORT-FORM.md) and put its link where the invite says
   `[BUG FORM LINK]`. If you skip the form, testers send the same template by text or email.
3. **Send the invite** and the tester guide. Give each tester **one game first** (spread them so
   each game gets at least 5 people), and ask them to try a second game only if they want to.
4. **Ask for device variety.** You want at least one small/older iPhone (SE 2nd or 3rd gen,
   iPhone 11 or older), one phone with a Dynamic Island (iPhone 14 Pro or newer), and one big
   phone (Plus / Pro Max). Older phones find the slowdowns; the newest find notch problems.
5. **Log every report** in [bug-log.csv](bug-log.csv), even small ones. Bring the log back to the
   project chat and Claude will sort, reproduce and fix them.
6. **Send the reminder** after 3 days, and the thank-you when the test closes (about a week).

## What testers check that we can't

Everything below was already checked in a browser on every screen size, so testers only spend
time on what needs a **real phone**:

- **Smoothness:** steady motion, no stutter (target 60 fps) on mid-range phones.
- **Start-up time:** under 3 seconds from tapping the icon to the first screen.
- **Notch, Dynamic Island and home bar:** nothing important covered or cut off.
- **VoiceOver:** buttons are read out with sensible names (only for testers who want to try).
- **Offline:** the game still plays in airplane mode; online bits fail politely.
- **Kill and reopen:** progress survives closing the app mid-game.
- **First impressions:** where they got confused, bored or stuck. This matters most of all.

## Where error reports end up

All three games already send anonymous crash reports on their own (no name, no player id,
just the error, the game version and the phone model). They go to the studio's report server
and can be read with the **Diagnostics** workflow on GitHub. Skyrise also sends how smoothly
each tower ran (fps), so even testers who never write a report help.

The **Copy error report** button (in each game's Settings) lets a tester paste the last errors
on their phone straight into the bug form. Note: this button is part of the release-polish
updates (PR #29 for Skyrise and Buildaroo, PR #28 for Lumen Rush). **Builds made before those
are merged don't have it.** If a tester can't find it, they just use TestFlight's screenshot
feedback instead (see the tester guide), which works in every build.

## Lumen Rush on TestFlight

Lumen Rush becomes an iPhone app with PR #34 (Capacitor wrapper, Codemagic uploads it to
TestFlight). Until that build exists, Lumen Rush testers can play the web version in Safari
instead. They should tap Share → **Add to Home Screen** first so it opens full screen like an app.

## Merge these before inviting testers

Checked on 2026-11-28: the branches TestFlight builds come from today (`skyrise-app` for
Skyrise, `main` for Lumen Rush) don't have the tester-facing pieces yet.

- **Copy error report**: Skyrise and Buildaroo get it with PR #29, Lumen Rush with PR #28.
- **Restore purchases** (Settings → 🧾): Skyrise and Buildaroo get it with PR #30. Apple
  requires it for the Starter Pack and VIP, and App Review checks it, so testers should try it.

Merge those, upload fresh builds, then send the invites. If you'd rather start testing sooner,
the kit still works on older builds: testers use TestFlight's screenshot feedback instead, and
the checklist lines for missing buttons say "if you see it".

## Also check TestFlight itself

App Store Connect → the app → TestFlight → **Feedback** shows screenshots and comments testers
sent from inside TestFlight, and **Crashes** shows crash logs with the phone model. Look there
too: some testers will never fill a form.
