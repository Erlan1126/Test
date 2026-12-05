# Launch deploy checklist: Buildaroo, Skyrise, Lumen Rush

Run this before every store release (TestFlight → App Store, Internal testing → Play production)
and before every server deploy. Tick each box in the release PR or a copy of this file. If any
"Rollback trigger" fires, stop and roll back first; investigate second.

**Hard rule (Dec 3 2026):** nothing goes public under a personal name. Public App Store / Play
releases wait until Big Bruce Studios LLC is on record, D-U-N-S is issued and both developer
accounts are organization accounts. TestFlight, internal tracks and QA can go ahead meanwhile.

## Where each game ships from

| Game | Code branch | iOS id | Android id | Built by |
|---|---|---|---|---|
| Buildaroo | `claude/new-session-klw8t6` (shared) | com.bigbrucestudios.buildaroo | com.bigbrucestudios.buildaroo | Codemagic / Mac, `android-play.yml` |
| Skyrise | `skyrise-app` (shared branch merged INTO it, never back) | TestFlight now: existing com.erlanstudios.skyrise record; public release: com.bigbrucestudios.skyrise once the company developer account exists | com.bigbrucestudios.skyrise | Codemagic / Mac, `android-play.yml` |
| Lumen Rush | `main` (`echo.html` + `echo/`) | com.bigbrucestudios.lumenrush | com.bigbrucestudios.lumenrush | Codemagic / Mac, `android-play.yml`; web on GitHub Pages |
| Game server | shared branch `server/` | n/a | n/a | `.github/workflows/server.yml` (Cloudflare Worker) |

## 1. Pre-deploy (code)

- [ ] Feature freeze respected: the release diff is fixes, polish, copy, art and tests only.
- [ ] Buildaroo/Skyrise: `npm ci && npx tsc --noEmit && npx vitest run` green (661+ tests).
- [ ] Skyrise: `npm run build:skyrise` builds; Skyrise-only logic has a `vi.mock("../src/edition")` test.
- [ ] Lumen Rush: `NODE_PATH=$(npm root -g) node tests/run.js` green (238+ checks, incl. accessibility).
- [ ] Every new UI string has de/es/fr/pt entries (`tests/i18n.test.ts`).
- [ ] Accessibility net green: `tests/a11y-markup.test.ts` (shared) and the "Lumen Rush: accessibility" section.
- [ ] Code review done on the release diff (correctness first; see `docs/TECH-DEBT.md` for known debt).
- [ ] Version bumped: `package.json`/native versions (Buildaroo/Skyrise); `GAME_VERSION` in `echo/core.js` **and** `CACHE` in `sw.js` (Lumen).
- [ ] Ranked rules: if anything changes the ranked tower sim, bump `RULES` in `sim.ts` and redeploy the server in the same release, or the server rejects runs.
- [ ] Skyrise app branch: shared branch merged into `skyrise-app`; identity commit intact (name, icons, ids, Zephyr/Cloudreach, no Pip/Skyhaven).
- [ ] Purchases: `STORE_PURCHASES` matches the plan for this release. Turning it on needs PR #61's plugin-wait fix (merged) and one real-iPhone sandbox purchase + restore.
- [ ] Ads/tracking: none added without updating `store/RATINGS-AND-PRIVACY.md` and the privacy pages.

## 2. Pre-deploy (store and legal)

- [ ] bigbrucestudios.com index, `/privacy`, `/support`, `/press` live (shared folder `site-upload/`).
- [ ] Privacy text matches `launch/privacy.md`, `lumen-rush-privacy.html` and the App Privacy / Data safety answers.
- [ ] Listing copy, screenshots and preview video from `store/<game>/` (Buildaroo: `store/buildaroo/v2/`).
- [ ] Age rating questionnaire answered from `store/RATINGS-AND-PRIVACY.md` (all three 4+/Everyone).
- [ ] In-app products created with the right ids (`src/monetization.ts` STORE_IDS; Skyrise iOS prefix `skyrise.`).
- [ ] Release notes written (short, player-facing, no internal jargon).

## 3. Build and upload

- [ ] iOS: archive from a clean `git archive` copy (never the dirty Mac checkout); Xcode SDK meets Apple's current minimum (iOS 27 SDK from April 2027).
- [ ] iOS: TestFlight build processed; internal testers on it for at least 48 h with the tester kit checklists.
- [ ] Android: dispatch "Android: all three games for Google Play"; all checks green (package, label, title, versionCode, targetSdk ≥ 35, signature, emulator launch without FATAL EXCEPTION).
- [ ] Android: first release of each app uploaded by hand to Internal testing; later ones via the workflow once `PLAY_SERVICE_ACCOUNT_JSON` is set.
- [ ] Web (Lumen Rush): merge to `main`, GitHub Pages deploy finished, a hard refresh shows the new `GAME_VERSION`.
- [ ] Server: `server.yml` run green and logged "STATS_KEY set on the Worker"; `/diag/report` answers.

## 4. Smoke test on real phones (15 minutes per game)

- [ ] Fresh install → first-session tutorial completes without a stuck step.
- [ ] Old save carries over after the update (install the previous build first, then update).
- [ ] Settings: sound, music, vibration, language, bigger text, one-handed, reduce motion all work.
- [ ] Offline: airplane mode at launch and mid-game shows the offline message, no crash.
- [ ] Background → foreground after 5 minutes: offline earnings / streak / daily reward correct.
- [ ] Smallest supported phone (iPhone SE / 320 px web) has no clipped buttons.
- [ ] VoiceOver quick pass: home buttons, close buttons and settings switches read sensible names.

## 5. Release

- [ ] Phased release ON (App Store 7-day phased release; Play staged rollout 10% → 50% → 100%).
- [ ] Watch the morning fix list (`fix-list/LATEST.md`) and `/diag/report` for the first 3 days.

## Rollback triggers

- Any crash or JS error reported by more than **1% of sessions** in a day (diag report), or any crash at launch.
- Save loss or corruption reported by **any** tester or player.
- A purchase that charges without granting, or grants without charging.
- Server rejecting valid ranked runs (RULES mismatch).

## How to roll back

- **App Store:** pause phased release; submit the previous build number again (expedited review if needed).
- **Play:** halt the staged rollout; promote the previous release from the internal track.
- **Lumen web:** revert the merge on `main`; Pages redeploys. The service worker picks up the reverted `CACHE`, so bump it again on the revert.
- **Server:** re-run `server.yml` on the previous commit of the shared branch.

## After release

- [ ] Tag the release commit (`buildaroo-1.x.y`, `skyrise-1.x.y`, `lumen-1.x.y`).
- [ ] Update the Notion 2027 Launch Plan and the tester kit's "current build" line.
- [ ] Close fixed bugs in `tester-kit/bug-log.csv` (Status Fixed) so the fix list stays short.
