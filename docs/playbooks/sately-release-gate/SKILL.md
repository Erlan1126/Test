---
name: sately-release-gate
description: Use before any Sately (or other Erlan & Co. app) build goes to TestFlight or the App Store, and whenever coding, design, QA or platform work on Sately starts. Covers team roles, the Design + QA sign-off gate and release steps.
---

# Sately release gate

Rule (Alejandro, Dec 11 2026): **nothing reaches TestFlight without BOTH Design sign-off and a green QA gate on the exact commit.** Root cause it fixes: the same AI built and checked its own work. The builder never signs off its own build.

## Teams (one thread each)

| Team | Owns | Never does |
| --- | --- | --- |
| Coding ("Build an AI subscription app for social audiences", branch `claude/project-thread-2de2bd`) | `app.js`, `lib.js`, `index.html`, features, server feature work | Signs off its own build |
| Design ("Make Sately look premium and polished") | `coach/app/DESIGN.md`, `design/specs/*`, `app.css`, `icons.svg`, app icon | Writes features |
| QA ("Make Sately bug-free before every release") | `coach/qa` gate, bug lists, store review checks, human beta | Writes features |
| Platform & AI ("Make Sately's data and AI coach trustworthy") | Server security, limits, AI cost cap, eval, backups, analytics, `coach/server/PLATFORM.md` | Changes the AI model without Alejandro's pick |
| Growth (Marketing thread) | Social posts, ASO, launch plan, budget ledger | Pays for ads above the cap |

Codex (his ChatGPT) works on its own branch as a second reviewer; Claude reviews its PRs before merge.

## Release steps

1. Coding posts the candidate commit to Design and QA.
2. **Design**: renders every screen and sheet at 375x667, 393x852, 440x956, light + dark + large Dynamic Type (Playwright `?demo` mode) and checks the review list in `coach/app/DESIGN.md` section 6 and `premium-design-rules`. Result = "signed off <hash>" or a numbered fix list.
3. **QA**: GitHub workflow "Sately release gate" (`npm run gate` in `coach/qa`): API suite, journeys, 16 screens x 6 projects with axe + "looks finished" audit, seeded tap bot, store binary/listing review, deep sweep. Fails on any JS error, any 5xx, any request to a non-local host.
4. Screenshot baselines are made ONLY on GitHub's runner (local fonts differ 2-10%). Approve an intended new look with workflow_dispatch "update_screenshots" on the candidate. That run pushes a bot commit, which is the real candidate, and Codemagic builds every push to the coding branch: tell Coding first.
5. Codemagic `glp-coach-ios` runs `coach/app/scripts/require-qa-gate.sh` and refuses to build without the green check for that commit. `QA_GATE_OVERRIDE=yes` only with Alejandro's own typed OK.
6. Only then TestFlight. Tell him in one short message what changed; no previews or demo links.

## Known traps (each one cost a release)

- Desktop Chromium can't see iOS-only bugs: inputs under 16px auto-zoom, `:active` not firing, WKWebView quirks. Gate has `e2e/zoom.spec.ts`; plan is a Codemagic iOS Simulator check.
- Gate runs with `TZ=America/New_York`; Node helpers must match the phones. [L6]
- `e2e/ui.ts` maps controls by accessible name. A redesign that renames a button updates it there; a control without an accessible name is a bug.
- Vercel previews build every branch; keep the preview DB guard (from PR #106) on every branch so previews never touch production data.
- Local Postgres for QA: `/tmp/pgq/data`, port 5433, refuses non-local DBs.
- Production server changes (migrations, deploys) are reversible but tell Alejandro; schema changes need the migration on prod before testers get the build.

## Money and approvals

- Sately budget cap: **$100/month** for ads + tools, keep the ledger in `/mnt/project-files/sately/beta/beta-plan-and-posts.md`. Spend inside the cap without asking; above it needs his OK.
- AI cost: pauses at $15/day; model changes are his decision after eval data (weekly eval Mondays 09:00 UTC).
- App Store submission, public release, price changes, and anything under his Apple account name are his to approve.

## Promoted from Sately lessons (held 3+ QA-passed releases; scored Dec 14 in docs/sately/LESSONS.md)

- Fields are never under 16 px at any iPhone text size, and the gate checks it on a real iOS Simulator with a self-test that puts the bug back. [L4]
- The gate runs in the phones' time zone (`TZ=America/New_York`); Node date helpers must match. [L6]
- Any change made from a sheet redraws the screen behind it; tests check that screen after the sheet closes. [L7]
- Every quick control is tested with double taps and a held, slow network; delete by saved ids, last tap wins. [L8]
- Floating controls never cover another control or tab; the gate scrolls every screen to prove it. [L9]
- Every primary control is reachable by VoiceOver and its name contains its visible text. [L10]
- Beta and store scripts read contact and review data from the build env and check it before submitting. [L11]
- A build trigger commit touches `coach/` and nothing is pushed until the build is past its gate step. [L12]
- Store screenshots are remade from the gate's store-shots run after every look change and checked by eye. [L13]
- Every new table joins the backup list, and a real backup-and-restore runs in every gate. [L14]
- Secrets and codes go to build artifacts; logs print counts only. [L15]
- Tools must match the OS they test; every simulator call has a time limit and a clean retry. [L19]
- Every error state offers a way forward and keeps what the person gave. [L25]
- Every promise in app or store copy has a test that uses it (see `coach/qa/api/claims.test.mjs`). [L26]
- Measure the core job's taps and scroll on a 375x667 phone before every release. [L27]
- A candidate that moves a control updates `e2e/ui.ts` in the same push; every safety refusal has a test that it still lets ordinary food questions through. [L30]
- Every privacy claim (toast, review notes, policy) has a test that tries to break it, in the app and on the server. [L33]
- Store and app text never states a limit, price or trial the code doesn't have; `claims.test.mjs` checks it every gate run. [L34]
- Safety tests come from real wording lists (curly apostrophes included), never from the regex being tested. [L35]
- Once money has moved, the app only reassures and retries quietly; it never shows a failure that invites paying twice. [L36]
