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
