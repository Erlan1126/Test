# Buildaroo: getting 10 to 20 outside testers

This is the owner's checklist for a small outside test: a TestFlight public link for iPhone
players and a Google Play test track for Android players. Nothing here has been done for
you. Every step happens in your own App Store Connect and Play Console accounts.

Plan on **two weeks**: one to get the links approved and people playing, one to fix what
they find. Give the link to people who don't know the game well: friends of friends, a
small Discord, a parents' group. Family who'll be polite won't tell you much.

---

## 1. How testers report problems

Testers don't need email or a form. The game has its own button:

- **Settings → Send feedback** (the first row of Settings), and
- **Me → Profile → "Send feedback or report a bug"** (at the bottom of the profile).

The tester picks how bad it was (Crashed or froze, I got stuck, Annoying, Looks wrong,
Idea), writes what happened, and can add a name. The game adds the rest by itself, so you
never have to ask "which phone? which version?":

| Sent automatically | Example |
|---|---|
| App version and build | Buildaroo 2.0 (14) |
| Phone model, graphics chip and system | iPhone · Apple GPU · iOS 18.1 |
| City Hall level and island | City Hall 4 · island 1 |
| Graphics setting | Auto (Smooth), battery saver |
| Language and the screen that was open | de · menu city settings |
| The last five errors on the phone | `2026-12-01T10:05:00Z  Cannot read properties of undefined (app.js:1:4242)` |

Before sending, the tester can open "Sent with it, to help us fix it" to see exactly that
list. Without a connection the note waits on the phone and goes the next time the game is
online (the tester can also tap "Copy it instead" and paste it into a message).

The notes go to the game's own server (the same anonymous error reports it already sends).
**Deploy the server once** before testers start, so it keeps the notes:
`cd server && npx wrangler deploy` (see `server/README.md`). Nothing in the database changes.

TestFlight also has its own feedback: an iPhone tester can take a screenshot and tap
"Share Beta Feedback". Those arrive in App Store Connect → TestFlight → **Feedback**. Copy
anything useful from there into the bug log (section 5).

---

## 2. iPhone: turn on TestFlight's public link

You need: a build already uploaded to TestFlight (Codemagic does this, see `STORES.md` Step
3), and to have played it yourself as an internal tester.

### 2a. Fill in the test information (once)

App Store Connect → **Apps** → Buildaroo → **TestFlight** tab → left column, under
"Additional Information", **Test Information**. Fill in:

- **Beta App Description:**
  > Buildaroo is a cozy city-builder. Start with one coffee cart on a floating island, grow
  > it into a busy city with shops, homes and landmarks, and help Mayor Pip finish his story.
  > This test is about the first three days: is it clear, is it fun, does anything break?
- **Feedback Email:** support@bigbrucestudios.com
- **Marketing URL:** https://www.bigbrucestudios.com (optional)
- **Privacy Policy URL:** https://www.bigbrucestudios.com/privacy/

Then, on the same page, **Beta App Review Information** (Apple's reviewer reads this):

- **Contact:** your first name, last name, phone number and email.
- **Sign-in required:** **No** (there are no accounts).
- **Review Notes:**
  > Buildaroo is a single-player idle city builder. No account or sign-in is needed.
  > Tap the Coffee Cart to sell, then follow the glowing hand and Mayor Pip's goals.
  > Settings → Send feedback lets testers send us a note about a bug; it includes the app
  > version, the phone model and recent error messages, and no personal data.
  > Sky Crystal packs use Apple in-app purchase (sandbox in TestFlight, nothing is charged).

Press **Save**.

### 2b. Make the public group

1. TestFlight tab → left column → **External Testing** → the **+** next to it →
   **Create Group**. Name it `Outside testers`. Leave "Enable automatic distribution"
   switched on if you want every new build to reach testers without asking you.
2. In the group, **Builds** → **+** → pick the newest build → **Next**.
3. **What to Test** (testers see this in the TestFlight app):
   > Thanks for testing Buildaroo!
   > Day 1: play for 15 minutes from a fresh start. Was it clear what to tap?
   > Day 2: come back and collect your offline earnings. Was there something new to do?
   > Day 3: open a new district or reach City Hall level 3.
   > Something broke or felt wrong? Settings → Send feedback (it sends your phone model
   > and the game's state for us).
4. Answer **export compliance** if asked: the app uses no encryption beyond Apple's
   (this is already set in the app, `ITSAppUsesNonExemptEncryption = NO`).
5. Press **Submit for Review**. The first build of a group needs Apple's beta review,
   usually within a day. Later builds of the same version are often approved at once.

### 2c. Switch on the public link

Once the build's status reads **Ready to Test** in the group:

1. Open the `Outside testers` group → **Public Link** → **Enable Public Link**.
2. Set **Limit number of testers** to **20** (you can raise it later; up to 10,000).
3. Optional: **Set Criteria** → only iPhones on iOS 16 or newer, so nobody joins on an
   iPad or an old phone you can't support.
4. Copy the link (`https://testflight.apple.com/join/...`). That's the link you send.

Good to know:

- A TestFlight build **expires after 90 days**. Upload a new one before then.
- Testers install Apple's **TestFlight** app first; the link walks them through it.
- Purchases in TestFlight are free sandbox purchases. Testers see "[Environment: Sandbox]".
- To remove someone: open the group → **Testers** → select → **Remove**.

---

## 3. Android: Google Play testers

You need: the Play Console app set up and an `.aab` uploaded (see `STORES.md` Step 2).

**Internal testing** is the fastest (no review, up to 100 testers, live within minutes)
and is fine for 10 to 20 people you invite by email. **Closed testing** goes through a
short Google review, and is the track Google counts if your developer account is a new
personal one: those accounts must run a closed test with **at least 12 testers for 14 days
in a row** before they may publish to everyone. If that applies to you, use closed
testing from the start and keep 12 or more people opted in for two full weeks.

### Internal testing (quickest)

1. Play Console → Buildaroo → **Test and release** → **Testing** → **Internal testing**.
2. **Testers** tab → **Create email list** → name it `Outside testers` → paste the testers'
   Gmail addresses (the ones signed in to the Play Store on their phones), comma-separated →
   **Save changes**. Tick the list.
3. **Feedback URL or email address:** support@bigbrucestudios.com → **Save**.
4. **Releases** tab → **Create new release** → upload the `.aab` (or **Add from library**) →
   release notes, for example:
   > First outside test. Please play a little each day for three days and use
   > Settings → Send feedback for anything that breaks or feels wrong.
   → **Next** → **Save and publish**.
5. Back on the **Testers** tab, under "How testers join your test", **Copy link**. Send that
   link. Each tester opens it on their phone, taps **Accept invite**, then **Download it on
   Google Play**. (It can take a few minutes after accepting before the app shows.)

### Closed testing (if your account needs the 12-testers rule, or you want a review first)

1. **Test and release** → **Testing** → **Closed testing** → **Create track** (or use the
   default "Closed testing - Alpha") → **Manage track**.
2. **Testers** tab → add the same email list (or a Google Group) → feedback email → **Save**.
3. **Countries/regions** → add the countries your testers are in.
4. **Create new release** → add the `.aab` → notes → **Next** → **Save** → go to
   **Publishing overview** → **Send changes for review**. Approval usually takes from a few
   hours to two days.
5. Copy the opt-in link from the **Testers** tab and send it.

Purchases: add yourself (and any tester who should buy for free) as a **license tester**:
Play Console home → **Settings** → **License testing** → add their Gmail addresses.
Everyone else is charged real money even on a test track.

---

## 4. The message to send testers

Copy, paste, and put the right link in. Send iPhone people the TestFlight link and Android
people the Google Play link.

> Hi! Thanks for helping me test **Buildaroo**, a cozy city-builder game I'm making.
>
> **Install:** [link]
> (iPhone: it'll ask you to get Apple's TestFlight app first. Android: tap "Accept invite",
> then "Download it on Google Play".)
>
> Please play a little on three different days. It takes 10 to 15 minutes a day.
>
> **Day 1, first session (15 min).** Start fresh and don't look anything up. Tap the Coffee
> Cart and follow what the game shows you. Try to reach City Hall level 2. Then tell me: was
> it ever unclear what to tap next? Was anything too slow, or too much at once?
>
> **Day 2 (10 min).** Open the game again after at least a few hours. Collect what your town
> earned while you were away. Claim the daily reward, and try a goal from the Goals tab.
> Did you want to keep playing? Was there something new to do?
>
> **Day 3 (10 to 15 min).** Try to reach City Hall level 3 or open a new district. Look
> around the Me tab (profile, album) and Settings. Try the graphics setting Smooth if the
> phone gets warm.
>
> **Whenever something breaks or feels off:** open **Settings → Send feedback** (or Me →
> Profile → Send feedback). Pick how bad it was and write one or two sentences: what you
> did, and what happened. It sends your phone model and the game's state automatically, so
> you don't need to.
>
> At the end, I'll ask you three quick questions:
> 1. From 1 to 10, how much did you want to open it again the next day?
> 2. What was the most confusing moment?
> 3. What would make you play for a week?
>
> Thank you! Purchases in the test are free and nothing you buy carries over.

---

## 5. The fix list: what to fix first

`scripts/fix-list.mjs` turns everything testers send into one ranked list. Run it once a
day (or ask Claude to). It reads:

- **in-game feedback and error reports** from the server (`/diag/report`; needs the
  studio key, the `STATS_KEY` secret you set when deploying the server),
- **the bug log**, a spreadsheet you keep by hand for things testers tell you elsewhere
  (TestFlight screenshots, messages). Save it as CSV with these columns:
  `ID, Date, Game, Tester, Phone, iOS, Game version, Kind, How bad, What happened, Steps,
  Has error report, Status, Notes`.

```
node scripts/fix-list.mjs \
  --log tester-kit/bug-log.csv \
  --diag "https://skyrise.erlanstudios.workers.dev/diag/report?days=14" --key "$STATS_KEY" \
  --out fix-list --state fix-list/state.json
```

It writes `fix-list/LATEST.md` (and a dated copy). Leave out `--log` if you have no bug
log yet.

### How to read it

The top line is the summary, for example "7 open bugs: **1 P0**, 2 P1, 4 P2. 3 new since
the last list." Then:

- **New since the last list**: what came in since you last ran it. Read this first.
- **P0: fix before anything else.** A crash, a freeze, someone stuck or a lost save, or
  something many people hit. Don't send a new build to more testers until these are fixed.
- **P1: fix before launch.** Annoying and seen more than once, or by several testers.
- **P2: polish when there's time.** Small visual details and ideas.

Each bug shows:

- **Score** (higher is worse) and the evidence: how many reports from how many testers,
  how many error reports from players' phones, which phones and versions.
- **In the game:** the City Hall level, island, graphics setting and screen from the
  testers' notes. If every report says "graphics High" on older phones, that's your clue.
- **Errors:** the error messages behind it. Paste these to Claude when you ask for a fix.
- **Reports:** which bug-log rows it came from.

How the score works: how bad (crash 100, couldn't continue 85, annoying 45, small detail 18,
idea 6), plus 12 for every extra tester with the same problem, plus 8 or 15 for
"sometimes" or "every time", plus up to 35 for how often phones sent the same error. Notes
about the same thing are grouped together when they share an error message or most of their
words. A note only takes in errors that happened in the 15 minutes before it was sent, so
two unrelated notes from one phone don't get merged.

When you've fixed something, write **Fixed** in the bug log's Status column (or "Won't fix",
"Duplicate", "Can't reproduce") and it drops off the list. In-game notes drop off by
themselves after the `days=` window (14 days above).

### A daily routine that works

1. Run the fix list in the morning.
2. Fix the P0s first. Ship a new build to the same groups (TestFlight and Play pick it up).
3. Tell testers what you fixed: people keep testing when they see their notes matter.
4. After a week, send the three end-of-test questions from section 4.
