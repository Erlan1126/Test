# The day Big Bruce Studios LLC goes active

Everything in the game, the listing, the privacy policy and the support page is ready before
this day. What's left is paperwork that needs the LLC to exist. Do it in this order: each step
needs the one before it. Checked against the official pages on 2026-12-08.

**Deadline math for the Skyrise soft launch (Tuesday, February 9, 2027):** aim to send the
build to App Review by **Monday, January 25** (two weeks of buffer for a rejection and a second
review). Working back: the store accounts need to be open by about January 11, so the D-U-N-S
number has to be requested by about **December 22**. The D-U-N-S wait spans Christmas and New
Year, so every day the LLC slips past December 18 costs about a day at the end.

## Day 0 (the day Sunbiz shows "Active"), about 1 hour

1. **Sunbiz:** search the name on [search.sunbiz.org](https://search.sunbiz.org/), confirm
   the status is **Active**, and save the PDF of the Articles of Organization. Write down the
   **exact legal name** as filed (for example `Big Bruce Studios LLC`, with or without a comma).
   Every form below must use it letter for letter: Apple refuses DBAs and trade names
   ([Apple: D-U-N-S](https://developer.apple.com/support/D-U-N-S/)).
2. **EIN (free, minutes):** apply at
   [IRS: apply online](https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online).
   Hours (Eastern): Mon–Fri 6 a.m. to 1 a.m., Sat 6 a.m. to 9 p.m., Sun 6 p.m. to midnight. It must be done in one
   sitting (15 minutes idle ends it), needs your SSN as the responsible party, and the number
   shows on screen at the end. **Download the confirmation letter (CP 575) right away**; it is
   only offered once. Never pay a website for an EIN; the IRS one is free.
3. **D-U-N-S (free, up to 5 business days + 2):** check Apple's
   [D-U-N-S lookup](https://developer.apple.com/enroll/duns-lookup/) first. If the LLC isn't
   listed, submit it there with the exact legal name and address. Dun & Bradstreet takes up to
   5 business days (paying to expedite doesn't help Apple), then Apple needs up to 2 more
   business days to see it. If D&B asks, send the Articles PDF. Past two weeks, email D&B
   through the link on Apple's page.
4. **Business bank account** (while you wait): most banks want the Articles PDF and the EIN
   letter. The stores pay into it, and App Store Connect needs it before purchases work.

## When the D-U-N-S number arrives

5. **Apple Developer Program, as an Organization** ($99 a year):
   [enroll](https://developer.apple.com/programs/enroll/). It asks for the legal name, the
   D-U-N-S number, the website (`https://www.bigbrucestudios.com/`, already live) and a work email on that domain (`support@bigbrucestudios.com`).
   Apple may phone to confirm you can sign for the LLC.
6. **App Store Connect → Business:** accept the **Paid Apps agreement**, add the bank account
   and the **W-9 tax form** with the EIN. In-app purchases can't be tested until this is done.
   Then apply for the **App Store Small Business Program** (15% instead of 30%).
7. **Google Play Console, as an Organization** ($25 once):
   [what Google asks for](https://support.google.com/googleplay/android-developer/answer/13628312).
   It needs the D-U-N-S number (through the Google payments profile), the organization's phone
   number and website, and a contact. Then set up the **payments profile** for selling in-app.

## Then tell Claude, and it does the rest

8. Create the two apps and the in-app products from `store/skyrise/LISTING.md` (sections 1 to 5).
9. Claude switches `STORE_PURCHASES` to `true` in `src/monetization.ts`, adds the signing
   secrets to the build, and makes the release builds.
10. Paste the store text and upload the screenshots and preview from `store/skyrise/`, fill in
    the age rating and privacy answers from `store/RATINGS-AND-PRIVACY.md`, and send for review.

## Before the soft launch, not tied to the LLC

- The studio site is live at www.bigbrucestudios.com (Cloudflare Pages). The Site workflow
  (`.github/workflows/site.yml`) uploads `store/site/` whenever it changes, so the privacy policy
  stays in step with the game. Both stores check those links during review.
- The day-1 numbers: `GET /stats/report?game=skyrise` with the studio key (see
  `server/README.md`). The `gate` field says "go" once at least 200 installs have had their
  day 1 and 35% or more came back.
