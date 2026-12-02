# Reminders (local notifications)

Buildaroo's "come back" reminders are **local notifications only**: planned on the phone by the
game itself, with no server, no push certificates and no accounts. On the website none of this
shows (there are no notifications there).

## What was there before (audit, December 2026)

`src/native.ts` already had `scheduleReminders()` built for the tower game (Skyrise) with
some city additions bolted on, and `@capacitor/local-notifications` 8.0.2 was installed.

- **What was scheduled:** a daily reminder at the time the player picked (ids 101-103, the next
  3 days, skipped today once played), plus extras (ids 104-112): rent full, "managers' vault is
  full" (fixed text, no amount), "builders are done" (fixed text), city event's last evening
  (6 h before the end), holiday end, Friday 19:30 fireworks, Season Pass end, near a population
  milestone, tomorrow's free spin at 10:30.
- **When it was planned:** when the app went to the background (`pause`), after a tower run,
  and when a build started or finished. Nothing on resume, so a reminder could pop up while the
  game was open.
- **Permission:** asked only from the tower game's "Play streak" sheet ("Remind me every day"
  with a time picker). That sheet's button is hidden until the player has built a tower, and
  Buildaroo players don't build towers, so **in Buildaroo the permission was never asked and
  `reminderTime()` was always empty, so `scheduleReminders()` returned before planning
  anything. Buildaroo sent no notifications at all.**
- **Rules:** no daily cap (up to 12 could land on one day), quiet hours were inconsistent
  (rent/vault 22:00-9:00, builds 23:00-8:30, fireworks 19:30, nothing for the rest), and every
  text had a single wording.
- **Settings:** no switch in Settings; only the tower game's streak sheet could turn it off.
- **Native setup:** the plugin was in `android/capacitor.settings.gradle`,
  `android/app/capacitor.build.gradle` and `ios/App/Podfile`; `capacitor.config.json` set the
  small icon `ic_stat_skyrise` (present in `res/drawable`) and the accent color. The Android 13
  `POST_NOTIFICATIONS` permission came in only through the plugin's own merged manifest. iOS
  needed nothing more (local notifications need no Info.plist key and no entitlement).

## How it works now (Buildaroo)

The tower game (Skyrise) keeps its old behaviour unchanged (`scheduleReminders()`).

| Kind | When | Text (3 wordings each, through `t()`, es/de/fr/pt) |
| --- | --- | --- |
| Vault is full | When the last managed business hits the away cap: its last sale + `offlineHours(save)` | "Your businesses earned **$4.2B** while you were away. The vault is full!" The amount is the real one: `tick()` run on a copy of the save up to that moment, the same sum the welcome-back card pays. |
| Builder finished | The next 3 builds in `save.tycoon.builds` to finish (homes, offices, land, headquarters), each when it's done | "Your builders finished the Pizza Palace headquarters in Pipton..." |
| Daily gift / streak | 18:00 local, once a day, for the next 3 days (skips today once claimed), from City Hall 2 | "🔥 Keep your 5-day streak going" while the streak is alive, otherwise "🎁 Your daily gift is ready" |
| Weekly contest | Sunday 18:00 local before the week ends (or 2 h before the end where it ends Sunday afternoon), only if this week's board has the player on it | "🏆 The weekly contest ends soon: 6 hours left..." |
| Rainbow Tower | When the stage going up tops out (`stageEnds()` in `logic/skytower.ts`), from City Hall 7 | "🌈 Rainbow Tower: stage 2 topped out!" |

Rules (all in `src/logic/notify.ts`, tested in `tests/notify.test.ts`):

- **At most 2 a day**, at least 2 hours apart. When a day is full the most useful win:
  contest, vault, tower, build, gift.
- **Never between 21:00 and 9:00 local time.** Something that finishes at night is told at 9:00
  the next morning; a deadline moves back to the evening before. The latest planned time is
  20:30, so an Android alarm that runs a little late still lands before 21:00.
- **Cancelled and planned again** every time the app goes to the background (`pause`) or comes
  back (`resume`), and when a build starts or ends. While the game is open, nothing in the next
  hour.
- **Nothing during the first session.** Sessions are counted on the device (a new one after 30
  minutes away). A player who already had a city when this shipped starts past the first.
- **Permission:** asked at a good moment, never at launch: 1.5 s after the first City Hall
  level-up card closes (once the screen is free), a friendly "Want a heads-up?" card explains
  what they'd get. Only "Yes, remind me" brings up the system dialog. "Not now" is remembered,
  and the card isn't shown again; the Settings switch is the way back in.
- **Settings → Reminders** (from City Hall 2): one switch, and when it's on, one switch per
  kind (the contest and tower ones appear once those features open). Turning it on asks the
  phone if needed; if the phone says no, a toast says where to turn it on.
- The player's choice lives on the device (`localStorage` key `buildaroo.reminders`), apart from
  the save, like the tower game's reminder time.
- Notification ids 201-243 (the tower game's are 101-112). Planning again cancels every pending
  notification, the old ids included.

Testing on the website: `?debug&notify=1` shows the card and the Settings switches, and
`__app.reminders()` lists what would be planned for the current save.

Example (a City Hall 8 save, New York time, planned on a Monday at 20:30 when the app went to
the background): Tue 09:00 vault ("$52.4T is waiting in your vault..."), Tue 11:00 Rainbow
Tower stage 1, Wed 09:00 a new home finished, Wed 18:00 and Thu 18:00 daily gift, Sun 17:00
contest ends in 2 hours. The headquarters build finishing at 01:30 and Tuesday's gift reminder
were left out: Tuesday already had its two.

## Native configuration

- **Plugin:** `@capacitor/local-notifications` 8.0.2 (matches Capacitor 8.6). After
  `npm ci`, run `npx cap sync` so both platforms pick it up (already listed in
  `android/capacitor.settings.gradle`, `android/app/capacitor.build.gradle`, `ios/App/Podfile`).
- **capacitor.config.json:** `plugins.LocalNotifications.smallIcon = "ic_stat_skyrise"` and
  `iconColor = "#ff8a3d"`. The icon is a white vector in
  `android/app/src/main/res/drawable/ic_stat_skyrise.xml` (Android needs a white-on-transparent
  status bar icon; the app icon would show as a white square).
- **Android (changed):** `AndroidManifest.xml` now lists `POST_NOTIFICATIONS` (the Android 13+
  runtime permission) and `RECEIVE_BOOT_COMPLETED` (reminders survive a restart) explicitly.
  The plugin already merged them in, so this changes nothing at runtime; it makes the
  permission visible and keeps it if the plugin's manifest ever changes. `targetSdkVersion` is
  36, so the system dialog only appears when the game calls `requestPermissions()`, which it
  does only after the pre-prompt card.
- **Android channel (changed):** reminders go to their own channel "Reminders" (id
  `reminders`, default importance), created before planning, so the phone's notification
  settings name it.
- **Exact alarms:** not requested. Without `SCHEDULE_EXACT_ALARM` (denied by default on Android
  14, and allowed by Play only for alarm/calendar apps) the plugin falls back to
  `setAndAllowWhileIdle`, which may run some minutes late; the 20:30 latest time keeps that
  clear of the quiet hours.
- **iOS:** nothing to add. Local notifications need no `Info.plist` key, no capability and no
  push entitlement. The system dialog appears on the first `requestPermissions()`, which again
  only follows the pre-prompt card. iOS keeps at most 64 pending notifications; the plan holds
  at most about 8.
- **Store forms:** no data leaves the phone for this; nothing to add to the privacy label.
