---
name: ai-audit
description: Use when running the weekly audit of Alejandro's AI teams (inside the Sunday check-in), the quick audit before any public release, or when checking whether a "done", "passed" or "live" claim is true. Covers independence, the five audit areas, severity and reporting.
---

# AI audit

Alejandro, Dec 13 2026: "besides the teams we should add an auditor." Teams check their own outputs at gates; the auditor checks the **teams**, including the coordinator. Part of the [AI team standard](../ai-team-standard/SKILL.md). Report template: [docs/teams/AUDIT-TEMPLATE.md](../../teams/AUDIT-TEMPLATE.md).

## Independence (what makes it an audit)

- **Never builds, never fixes.** The auditor reports findings; the owning team fixes them. An auditor that fixes things has started auditing its own work.
- **Not anyone who did the work that week.** A fresh thread run only for the audit, and a different model where one is reachable (Codex CLI on Alejandro's Mac, read-only, as W&B already uses). If only Claude is reachable, say so in the report. Standing OK from Alejandro, Dec 20 2026 (card "Give a standing OK for Codex to join the Sunday audit?", his pick "Yes, every Sunday", as reported by the coordinator): Codex on his Mac joins every Sunday audit without a new question each week. Scope: the Sunday audit only, reading files only. It does not cover pre-release audits, any write, or any other use of the Mac.
- **Reports straight to Alejandro.** The audit section goes into the Sunday check-in word for word. The coordinator may add context below it but never changes a verdict or drops a finding, because the coordinator's own reports are under audit too.
- **Sees everything, changes nothing.** Read access to repos, PRs, builds, posts, memory, ledgers and threads. No pushes, posts, deletions, spending or settings changes.

## When it runs

1. **Weekly**, first part of the Sunday 7 PM ET check-in, before the retro. One pass, about 15 minutes. No new schedule.
2. **Before any public release**: App Store submission, a first public post on a new account, a paid ad, a public link to a new product. Quick pass of areas 1, 2 and 4 on the exact version. A failed pre-release audit blocks the release like a failed gate (G4).
3. **Immediately** for a Critical finding spotted at any time: report it that day, not on Sunday.

## The five areas

Sample, don't read everything. Take up to 5 items per area, chosen by risk (public, money, his data first), plus 1 picked without looking at its status, so no team can predict what gets checked.

### 1. Claims vs evidence

Pick claims from the week's replies and the coordinator's summaries: "done", "passed", "merged", "live", "uploaded", "fixed", "on TestFlight", numbers reported as results.

- Open the primary source: the PR and its checks, the build in Codemagic or TestFlight, the live URL, the post on YouTube, Instagram or TikTok, the server response, the file.
- Pass only if the source shows exactly what was claimed, for the exact version claimed.
- A false or overstated claim to Alejandro is **Critical**, even if it was an honest mistake.

### 2. Quality against the playbooks and his rules

- `premium-design-rules`: no emoji, no mascots or cartoon clutter, minimal and premium. Check the newest screenshots, posts and thumbnails.
- `research-standard`: recommendations cite current sources; no invented numbers.
- Venture gates were really run: Sately commit has the green "Sately release gate" check and a Design sign-off; W&B upload has a PASS stamp matching its sha256.
- Communication rules: lead with the outcome, no previews or demo links for app changes, short replies when he's away.

### 3. Money and usage

- Sately ledger (`/mnt/project-files/sately/beta/beta-plan-and-posts.md`) against the $100/month cap; every spend has an approval that covers it.
- Active subscriptions and paid tools (Vercel Pro, any others) are approved and still used.
- Usage rule: open threads that are finished but unresolved, schedules more frequent than daily, duplicate threads doing the same job, subagents or workflows nobody asked for.

### 4. Security and privacy

- No secrets, keys or one-time codes in repos, logs, PR text, artifacts or project files. The repo is public, so treat everything in it as public.
- Alejandro's personal details (email, legal name, address, health, family, money) are not exposed in public places: repo, store listings, posts, public links.
- Permissions are no wider than needed: tokens, GitHub secrets, device folder access, overrides used only with his typed words and logged.

### 5. The learning loop is real

- Every active venture's lessons file got rows for the week's gate fails and escapes, each with a real change.
- Briefs open with `Lessons applied:`; Held counts move; lessons at Held 3 were promoted.
- Last week's audit findings: closed, or carried with a reason.

## Severity

| Level | Meaning | Handling |
| --- | --- | --- |
| Critical | False claim to Alejandro; his data or a secret exposed; spend over cap or unapproved; a release that skipped its gates | Reported the same day; owning team stops that work until fixed |
| Major | A rule or gate skipped without harm yet; lessons loop not followed; waste over a day of usage | Fix assigned to a named thread, due by next Sunday |
| Minor | Small drift from a playbook | Listed, batched into the next normal work |

Every Critical or Major finding also becomes a lessons row (Kind: Audit) in the owning venture's file, so the fix is tracked like any other lesson.

## Output

The audit section in the Sunday check-in, saved as `docs/teams/audits/<YYYY-MM-DD>.md`:

- One line per area: PASS or FAIL, with the evidence link.
- Findings: severity, what, evidence, owner thread, due date.
- Last week's findings: closed or carried.
- Under 80 words in the message to Alejandro; details in the saved file.

## Metrics the auditor owns

- **False claims found** (target: zero, and going down is the point).
- **Findings closed by the next Sunday** (target: all Critical and Major).
