# Android: all three games on Google Play

One GitHub Actions workflow builds the Google Play bundles for every game:
**Actions → "Android: all three games for Google Play" → Run workflow**
(`.github/workflows/android-play.yml`). No Mac, no Android Studio, no Android SDK needed.

| Game | App id (never changes after the first upload) | Built from |
|---|---|---|
| Skyrise | `com.bigbrucestudios.skyrise` | `skyrise-app` |
| Buildaroo | `com.bigbrucestudios.buildaroo` | `claude/new-session-klw8t6` |
| Lumen Rush | `com.bigbrucestudios.lumenrush` | `main` |

Each run, for each game:

1. Builds the game (Skyrise and Buildaroo also run their test suites first) and the Android project.
2. Makes a **signed release `.aab`** (artifact `<game>-release-aab`, the file Google Play takes)
   and a **debug `.apk`** (artifact `<game>-debug-apk`, installs straight onto an Android phone).
3. Checks the bundle and stops the run if anything is off: wrong app id, wrong app name, the
   wrong game's web build inside (the Skyrise/Buildaroo edition trap), unsigned, invalid, or a
   target SDK Google Play would refuse. The run's summary page shows each app's version, size
   and upload-key fingerprint.
4. Opens the debug app on an Android emulator and fails if it crashes or quits within 40 s
   (artifact `<game>-emulator` has a screenshot and the log).
5. If you ticked **Upload to Google Play** and the `PLAY_SERVICE_ACCOUNT_JSON` secret is set,
   sends each bundle to that app's **Internal testing** track.

All three games get the same **version code** in a run: the minutes since 1 Jan 2025 (UTC). It
always goes up, so Google Play never rejects a bundle as "version code already used". It is
much higher than the run numbers the older per-branch "Android app" workflows used, so once a
bundle from this workflow is on Play, upload only bundles from this workflow for that app.

The version name players see stays each app's own (Skyrise and Buildaroo `1.0.1`, Lumen Rush
`1.0.0`) unless you type one in **Version name** when you start the run.

Signing uses the four upload-key secrets that are already set in this repository
(`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD`). One upload key may sign all three apps. Keep a copy of that `.jks`
file and its passwords somewhere safe outside GitHub (a password manager): you can't read a
secret back out of GitHub.

## What only the account owner can do

These need your identity, payment or Google account, so they can't be done from the code.

### 1. Google Play developer account (once)

- [ ] play.google.com/console/signup → choose **an organization** account for
      Big Bruce Studios LLC (one-time US$25). An organization account needs the LLC's
      **D-U-N-S number** (free from Dun & Bradstreet, can take a few days) and the website
      `bigbrucestudios.com`.
      Why an organization: new *personal* accounts must run a closed test with at least
      12 testers for 14 days before they may publish; organization accounts skip that, and the
      store shows "Big Bruce Studios" as the developer.
- [ ] Finish identity verification and set the developer contact email to
      `support@bigbrucestudios.com`.

### 2. Create the three apps (once each)

- [ ] Play Console → **Create app**, three times: `Skyrise`, `Buildaroo`, `Lumen Rush`.
      Game, Free. (In-app purchases are allowed in a free app.)
- [ ] For each, open **Testing → Internal testing → Testers**, make an email list
      (e.g. "Big Bruce testers") with your testers' Google account emails, and copy the
      **join link** to send them.

### 3. First upload of each app: by hand (once each)

Google's upload API can't make an app's very first release, so the first one goes in by hand.

- [ ] Actions → **Android: all three games for Google Play** → **Run workflow**
      (leave Upload unticked) → wait for it to go green (about 15 minutes).
- [ ] On the run page, download `skyrise-release-aab`, `buildaroo-release-aab`,
      `lumen-rush-release-aab` and unzip them.
- [ ] For each app: **Testing → Internal testing → Create new release**. When asked about
      app signing, keep **"Let Google manage and protect your app signing key"**
      (Play App Signing). Upload that game's `.aab`, then **Save → Review → Start rollout**.
- [ ] Play asks for a few required answers before the first rollout (app access, ads,
      content rating, target audience, data safety). All answers are already written in
      `store/RATINGS-AND-PRIVACY.md` and `store/<game>/LISTING.md` (PR #33).

### 4. Let GitHub upload every later build (optional, recommended)

- [ ] Google Cloud console (console.cloud.google.com) → create a project
      "Big Bruce Play upload" → **APIs & Services → Enable APIs** → enable
      **Google Play Android Developer API**.
- [ ] **IAM & Admin → Service accounts → Create**: name `github-play-upload`, no roles.
      Open it → **Keys → Add key → JSON**. A `.json` file downloads.
- [ ] Play Console → **Users and permissions → Invite new users** → paste the service
      account's email (ends in `iam.gserviceaccount.com`) → **App permissions** → add the
      three apps → tick **Release to testing tracks** (and "View app information") → Invite.
- [ ] GitHub → this repository → **Settings → Secrets and variables → Actions →
      New repository secret**: name `PLAY_SERVICE_ACCOUNT_JSON`, value = the whole content
      of the `.json` file. Then delete the downloaded file.
- [ ] From then on: **Run workflow → tick "Upload to Google Play"**. Each game lands on its
      Internal testing track, and testers get the update from the Play Store within minutes.
      (If a run says "Only releases with status draft may be created on draft app", that app's
      first release in step 3 hasn't been rolled out yet; finish step 3, or pick
      release status **draft** and roll it out by hand in the Play Console.)

## Try a build on an Android phone today (free, no account)

Download `<game>-debug-apk` from any green run, unzip it, send the `.apk` to an Android
phone, open it and allow "install unknown apps". The debug app is the same game; it just
isn't signed for the store.
