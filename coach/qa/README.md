# Sately release gate (QA)

Nothing goes to TestFlight unless this passes. GitHub Actions runs it on every push that touches
`coach/` (workflow **Sately release gate**), and Codemagic's TestFlight build checks the result for the
exact commit first (`coach/app/scripts/require-qa-gate.sh`). The QA team never writes features.

## What it checks

| Part | Where | What |
| --- | --- | --- |
| API suite | `api/server.test.mjs` | Accounts, every route needs a login, bad input gives a clear 400 (never a 500), one person can't touch another's data, logging round trip, not-food, 3 free checks then 402, no overspending by tapping twice, what the AI is sent, CORS, account deletion, public pages. |
| Journeys | `e2e/journeys.spec.ts`, `paywall.spec.ts`, `offline.spec.ts` | Sign up, setup, log in, typed meal, photo meal, camera denied, barcode (found, unknown, missing protein), ideas, water, shot, slow answers, both paid plans, no trial for returning people, cancelled purchase, store outage, restore, offline logging and sync, offline launch, two people on one phone, delete account. |
| Screens | `e2e/screens.spec.ts` | 16 screens on iPhone SE, standard and Pro Max, light and dark. Each one: screenshot compared with the approved one, accessibility (WCAG 2.2 AA via axe: contrast, labels, names), and the "looks finished" checks in `e2e/audit.ts` (no undefined/NaN, no emoji, no sideways scroll, nothing cut off or overlapping, 44 pt tap targets). |
| Complete picture sets | `e2e/strict.ts`, `.github/sately-pictures/take.mjs` | Every picture run has a list of the pictures it must take and what each must show. It fails when one is missing or shows another screen, when Fraunces (the brand font) is not loaded or not used, or when day and night are mixed up. The gate also takes 7 screens at 9:30 PM. |
| Tap bot | `e2e/monkey.spec.ts` | Random taps (seeded, so failures replay) looking for crashes, server errors, broken text, blank screens. |

After every test it also fails on any JavaScript error, any server 5xx, and any request that leaves the
phone for a non-local address.

## How it runs

- The real screens (`coach/app/www`) in a phone-sized browser, with a fake iPhone bridge
  (`harness/cap-shim.js`: camera, barcode, App Store, Health, files, reminders).
- The real server (`coach/server`) on a throwaway local Postgres. It refuses any non-local database.
- Stand-ins for the AI and RevenueCat (`harness/stubs.mjs`). No real AI calls, no real money, no
  production data.

Locally: start a Postgres, then `cd coach/qa && npm ci && QA_DATABASE_URL=postgres://...@127.0.0.1:5432/sately_qa npm run gate`.

## When the design changes on purpose

Screens will differ from the approved screenshots. Run the workflow by hand (Actions → Sately release
gate → Run workflow → "Approve the current look"), which saves and commits the new screenshots and then
starts the full gate on that commit. QA reviews the changed images before the next release.

The approved screenshots are always made on GitHub's runner. A local run draws fonts slightly
differently, so locally only the layout and accessibility lines of a screens failure count.

## Before any build: is the batch big enough? (his rule, Dec 18)

Every TestFlight build costs money, so a build goes out only as a big, researched, fully tested batch:

- Fixes and small polish wait on the branch with the gate green. They never get a build of their own.
- Before his go, he gets one written list of everything in the batch and is asked what else belongs in it.
- QA sends PASS for a build only when that list is his pick, the full gate is green on the exact commit, and the real-phone items from the last pass are covered.

## What Apple rejected in 1.0 (Dec 23): part of every gate run

`e2e/sately6-apple-review.spec.ts` repeats the reviewer's steps on an 11-inch iPad size, the small iPhone-shaped window and
an iPhone size. The builds are blocked while it is red, because it runs in "Sately release gate". A new way into the AI is
added to `WAYS` in that file, and new health advice needs a source in `coach/server/lib/sources.ts`.
Pictures for the reviewer: `QA_EVIDENCE=<folder> npx playwright test --project=journeys e2e/sately6-apple-review.spec.ts`.

## Before any paid iPhone build: the keyboard and sheets check

Start the workflow "Sately keyboard check" by hand on the exact release commit (free macOS runner). It runs the real app
on an iPhone SE simulator with the real on-screen keyboard: Save on Weigh in and Edit plan, Coach (the message box sits
right above the keyboard, typing and Send work, a tap and a drag put the keyboard away), then every tab and the main
sheets, opened and closed by touch. `codemagic.yaml` refuses to build the iPhone app unless the job "Sately iPhone
keyboard and sheets check" passed on that commit. The pictures are kept with the run.

## After every TestFlight build: real-phone pass (his rule, Dec 17)

Before Alejandro is told a build is ready, the build gets a pass on a real iPhone. The coordinator
starts a Remote Control session on his Mac (approved folder `/Users/erlanrios/WalterBruceUploader`)
that drives iPhone Mirroring with computer use, so QA tells the coordinator as soon as the build
lands. It is the first pass, not his. The report goes to `/mnt/project-files/FINDINGS.md`. Rules: no
purchases and no settings changes, undo any test data it adds, keep screenshots lean. HIGH findings
are fixed (or he decides) before the build is called ready.

## Release notes: the "Lessons applied:" line

Every RELEASES.md entry starts with `Lessons applied:` and names the L ids from
docs/sately/LESSONS.md that shaped the release, plus any company K rules from
docs/teams/KNOWLEDGE.md (for example `Lessons applied: L56, L61, K24`). The gate checks the L ids;
Knowledge counts the K ids every Wednesday.

## Android (Google Play) builds: what a release needs

- The Android journeys (`e2e/sately6-android.spec.ts`, the harness running as Android) are part of the "journeys" project, so the release gate already runs them.
- A Play build also needs "Sately Android emulator check" green on the exact commit: the debug app starts on a real Android 15 system, draws Welcome, opens the first step, shows no iPhone words and raises no errors (`coach/qa/android/emulator-check.mjs`). Both Play lanes in `codemagic.yaml` call `scripts/require-qa-gate.sh` twice, once for each check.
- If the build commit has no emulator run, start one by hand: Actions, "Sately Android compile", Run workflow on the branch.
- The same rules as iPhone apply: big batch only, his go, then a real-device pass before he is told it is ready.

## For the Coding team

`e2e/ui.ts` is the map of every control the journeys use, found by its visible or spoken name. If a
redesign renames a button, update it there. If a control has no accessible name, that is a bug.
