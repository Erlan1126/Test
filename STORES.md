# Putting Skyrise on the App Store and Google Play

> **Where the Skyrise app lives.** Skyrise is its own app (Android `com.bigbrucestudios.skyrise`;
> iPhone TestFlight builds use `com.erlanstudios.skyrise` until the company developer account
> exists, then `com.bigbrucestudios.skyrise`) on
> the `skyrise-app` branch. The shared game code is still made on `claude/new-session-klw8t6`
> (which builds Buildaroo, `com.bigbrucestudios.buildaroo`). To bring new game work into
> Skyrise, merge that branch into `skyrise-app`; never merge `skyrise-app` back, or Buildaroo
> becomes Skyrise. On this branch, Codemagic, the iPhone and the Android builds run for
> `skyrise-app`. The shared server is deployed only from the Buildaroo branch.

The phone apps are the same game wrapped as a native app with Capacitor (`android/`,
`ios/`). GitHub builds them for you (`.github/workflows/`), so you don't need a Mac or
Android Studio. This page lists the steps only you can do, because they need your own
accounts, payments and identity.

Store text, screenshots, product lists, age rating and privacy answers for all three games
are in `store/` (start with `store/README.md`):

- `store/skyrise/LISTING.md`, `store/buildaroo/LISTING.md`, `store/lumen-rush/LISTING.md`:
  every App Store Connect and Play Console field, with screenshots in the same folders
- `store/RATINGS-AND-PRIVACY.md`: age rating, App Privacy, IARC and Data safety answers
- `store/site/`: the privacy, support and studio pages for bigbrucestudios.com

## Costs and timing

| | Google Play | App Store |
|---|---|---|
| Developer account | $25 once | $99 per year |
| Store's cut of sales | 15% (on your first $1M a year) | 15% (Small Business Program; apply for it) |
| Before you can go public | 12 testers for 14 days (new personal accounts) | App review, usually 1–2 days |
| Identity check | Government ID, can take a few days | Apple ID with two-factor, a day or two |

GitHub's Mac build machines use more of your free Actions minutes than Linux ones (each
Mac minute counts as 10). A Skyrise iPhone build takes about 10–15 minutes.

## Step 0: things both stores ask for

- [x] **Domain:** bigbrucestudios.com (Porkbun, WHOIS privacy on).
- [x] **Studio contact email:** support@bigbrucestudios.com, forwarded to your Gmail with
      Porkbun's free email forwarding. Already filled in across `launch/`.
- [ ] **Privacy policy link:** https://www.bigbrucestudios.com/privacy/ (already filled in
      across `store/`). It works once the studio site in `store/site/` is live on Cloudflare Pages.

The publisher is **Big Bruce Studios LLC** (Florida). Enroll both store accounts as an
**Organization** under the LLC (D-U-N-S number required), not as an individual.

## Step 0b: switch on the worldwide rankings (free, about 10 minutes)

The leaderboard, rival line and "#12 worldwide" on the game-over card need the Skyrise
server. Follow **Part 1** of `server/README.md`: a free Cloudflare account, two GitHub
secrets, then run the **Server** action. Send Claude the address it prints, and it will
switch the game over to it.

## Step 1: try the Android app on a phone today (free)

- [ ] On GitHub, open the repository → **Actions** → **Android app** → the latest green
      run → **Artifacts** → download `skyrise-debug-apk`.
- [ ] Unzip it and send `app-debug.apk` to an Android phone. Open it and allow
      "install unknown apps" when asked.
- [ ] Play a few towers. Check sound, vibration, the back button, sharing, and the
      daily reminder (🔥 streak button → Remind me every day).

This test build can't make purchases. Purchases only work in builds installed from the
store's own testing tracks.

## Step 2: Google Play

- [ ] Create a developer account at https://play.google.com/console/signup
      (Personal, $25) and finish the identity check.
- [ ] **Upload key:** Google needs every upload signed with your own key. Tell me when
      you get here and I'll create one for you, along with the four secrets to paste
      into GitHub. Keep the key file and its password somewhere safe (a password
      manager). If it's ever lost, Google can reset it, because Play App Signing holds
      the real app key.
- [ ] Add the secrets on GitHub: repository → **Settings** → **Secrets and variables**
      → **Actions** → **New repository secret**: `ANDROID_KEYSTORE_BASE64`,
      `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`.
- [ ] Run the build again (Actions → Android app → **Run workflow**) and download
      `skyrise-release-aab`. That `.aab` file is what you upload to Google Play.
- [ ] In the Play Console: **Create app**, then fill in everything from
      `store/skyrise/LISTING.md`.
- [ ] Testing → **Closed testing**: upload the `.aab`, add at least 12 testers and send
      them the link. Wait 14 days.
- [ ] Create the 6 Sky Crystal packs (Monetize → Products; ids and prices are in
      `store/skyrise/LISTING.md`) and set up your payments profile.
- [ ] Apply for production and publish.

## Step 3: App Store

- [ ] Join the Apple Developer Program at https://developer.apple.com/programs/enroll
      (Individual, $99 a year).
- [x] App id and App Store Connect app (TestFlight, for now): Skyrise's iPhone builds go into
      its original record, `com.erlanstudios.skyrise` (the "Skyrise" app in TestFlight). Its
      signing profile is already in Codemagic, so nothing to register. Decided 2026-12-05: the
      Big Bruce Studios record (`com.bigbrucestudios.skyrise`) is created once the company
      developer account exists, and the public release goes out under that one. Switching then
      means changing the id in `codemagic.yaml`, `ios/App/App.xcodeproj/project.pbxproj` and
      `ios/App/App/Info.plist`.
- [ ] **Let GitHub sign and upload builds:** in App Store Connect → **Users and Access**
      → **Integrations** → **App Store Connect API** → Team Keys → **+**. Name it
      "GitHub", access **Admin**, then download the `.p8` file. It can only be downloaded once.
- [ ] **Build in the cloud with Codemagic.** GitHub hasn't been giving this repository
      Mac machines, so Codemagic builds the iPhone app instead (free, 500 Mac minutes a month):
      1. Sign in at https://codemagic.io with GitHub and add the `Test` repository.
      2. Team settings → **Integrations** → **Developer Portal** → Connect. Enter the
         Issuer ID, the Key ID and the `.p8` file from the step above, and name it exactly
         `App Store Connect key`.
      3. Start a new build: branch `claude/new-session-klw8t6`, workflow
         **Skyrise iPhone app → TestFlight**. Codemagic reads `codemagic.yaml`, signs the
         app and uploads it to TestFlight. It appears there 10–30 minutes after the build
         turns green.
      4. Optional: see each build's result next to the commit on GitHub. Steps in
         `launch/CODEMAGIC_STATUS.md` (a GitHub token, one Codemagic variable, two lines).
- [ ] Install **TestFlight** on your iPhone, add yourself as an internal tester, and play it.
- [ ] Business → **Agreements**: accept the Paid Apps Agreement and add bank and tax info.
- [ ] Create the 6 Sky Crystal packs (consumable) from `store/skyrise/LISTING.md`.
- [ ] On the 1.0 version page: pick the build, add screenshots and the in-app purchases,
      then **Add for Review** → **Submit**.

## Changing the app later

Every push to the branch makes new builds with a higher build number. For an update,
upload the new `.aab` to Google Play, and pick the new TestFlight build for a new App
Store version.

The app ids can't change once the first build is uploaded to a record: Android
`com.bigbrucestudios.skyrise`; iPhone TestFlight testing uses `com.erlanstudios.skyrise` for now,
and the public release will be a new record with `com.bigbrucestudios.skyrise`.
Players never see these ids; the store shows the seller, Big Bruce Studios LLC.
