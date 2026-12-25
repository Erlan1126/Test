---
name: ai-team-standard
description: Use when starting, running or reviewing any team of Claude threads for Alejandro's ventures (Sately, Walter & Bruce, Gary, Orvessa, games). Defines roles, gates, lessons files, the weekly retro, the metric each team owns and the shared knowledge file.
---

# AI team standard

One way of working for every venture, so quality comes from the system and not from Alejandro texting "make it better". Research and sources: [research.md](research.md). Registry of every team: [docs/teams/README.md](../../teams/README.md).

## The honest premise

The models do not learn between threads. Nothing improves on its own. A team gets smarter only through four things it writes down and re-reads:

1. **Lessons files**: what went wrong and what changed because of it.
2. **Playbooks** (this folder): rules that held, loaded by every new thread.
3. **Checks**: tests, gates and scripts that catch a mistake automatically, forever.
4. **Real-world numbers**: views, retention, installs, revenue. These outrank any AI opinion.

A lesson that stays a sentence can be forgotten. A lesson that becomes a check cannot. The goal of every loop below is to turn mistakes into checks.

## 1. Roles

Every venture has the same five roles. A role is a hat a thread wears at a gate, not an always-on bot (usage rule: few big threads).

| Role | Owns | Never does |
| --- | --- | --- |
| **Research** | Evidence before decisions (`research-standard`), weekly outside look at what works | Builds the thing it recommended and then grades it |
| **Build** | The product: code, script, render, listing | Signs off its own work |
| **Review** | Independent check against the gate list: Design, QA, fact check | Fixes what it found in the same pass (it reports; Build fixes) |
| **Growth** | Getting it in front of people and reading the numbers | Spends above the cap or publishes without the rules for public releases |
| **Lead** | One thread per venture that runs the gates, keeps the lessons file and reports to the coordinator | Overrides a failed gate without Alejandro's typed OK |

Above all teams sits the **Auditor** ([ai-audit](../ai-audit/SKILL.md)): a fresh thread, a different model where possible, that checks the teams and the coordinator (claims vs evidence, quality, money and usage, security and privacy, the lessons loop) and reports straight to Alejandro. It never builds or fixes.

Rules:

- **The builder never reviews its own work.** Models rate their own output too kindly and rarely catch their own reasoning errors without outside feedback (research.md, sources 4 and 5). Review is always a different thread, and for high-stakes items a different model too (Codex is the standing second model).
- Specialists only where they earn it. Split a role into a new thread only when a gate keeps failing for the same kind of reason (as Visuals split from Production for W&B).

## 2. Gates

Every output passes gates in order before it reaches Alejandro or the public. Each gate has a written checklist and a pass/fail result tied to the exact version (commit hash, file sha256).

| Gate | Question | Who | Typical check |
| --- | --- | --- | --- |
| G0 Brief | Is the goal clear, and which lessons apply? | Lead | Brief starts with `Lessons applied: L4, L9` or `Lessons applied: none new` |
| G1 Evidence | Is the decision grounded in current sources? | Research | Citations per `research-standard` |
| G2 Automated checks | Does it pass every test and script? | Build runs, Review reads | QA gate, frame scan, script check, evals |
| G3 Independent review | Would a careful outsider ship this? | Review (other thread, often other model) | Gate checklist plus `premium-design-rules` |
| G4 Release | Is this a public release or spend above cap? | Auditor runs the pre-release audit, then Lead asks Alejandro | Pre-release audit PASS, plus his typed OK where the operating rules require it |

Rules:

- A gate result names the exact version it passed. A changed file needs a new pass.
- Gates are enforced by tools where possible (Codemagic refuses builds without the Sately check; the W&B uploader refuses videos without a PASS stamp). A rule only a thread remembers is the weakest kind.
- Overrides need Alejandro's own typed words and are logged. A card tap is not enough for anything destructive.

### Finish first, check early, ask last (since Dec 24 2026)

- **Do what was asked, and only that.** No extra changes, renames or moves. A better idea is one sentence after the work, never part of it.
- **If the meaning isn't clear, ask first.** One short question before touching anything. Dictation is often garbled, so say back in a few words what you understood.
- **Picture first.** Anything the owner looks at is shown as a picture first, and goes live after their yes.
- **Finish first.** The project closest to release gets help before anything new starts. No more new teams until the Sately launch.
- **Check early.** Every project passes the early check before building starts, and again before the final build: name, privacy, permissions, AI consent, account deletion and store rules. Second Check owns the list (project files, `checks/EARLY-CHECK.md`). Nobody calls a version "final" before the second pass.
- **Know the user first.** No new product, big update or rebuild starts without one page from Research with real user words and links.
- **Rough before polish.** People who didn't build it, and weren't told how it works, try a rough version first. Research runs the test and does not give the verdict. The owner picks from what survives. Paid testers need the owner's OK.
- **Set the limit before the work.** Strategy and Ideas writes the most time it may take and the result that ends it. Audit and Quality calls the stop. Only the owner can extend it.
- **Could we do it ourselves?** Ask this before any request reaches the owner. If yes, do it. If no, the request says in a few words why only they can. Money, public releases, legal steps and anything that can't be undone still need their OK.

## 3. Evals: grade outcomes, not effort

Each team keeps a small fixed **golden set**: 10 to 30 real past cases with the known right answer or the known failure (bad episodes, slipped bugs, coach answers that were wrong). Every meaningful change to a prompt, pipeline or playbook runs against it before it is used.

- Grade what was produced, not the path taken.
- Prefer code checks (exact, cheap). Use an AI grader with a written rubric only where code can't judge (tone, story), and spot-check the grader against Alejandro's own past verdicts.
- Track consistency, not best case: a gate that passes 3 runs out of 3 beats one that passes once.
- Every escape (a problem found after the gates, by Alejandro, a tester or the public) is added to the golden set the same day.

## 4. Lessons file (one per venture)

Format: the Sately file (`docs/sately/LESSONS.md`) is the reference. Template: [docs/teams/LESSONS-TEMPLATE.md](../../teams/LESSONS-TEMPLATE.md).

1. **Log it the day it happens.** One row per gate fail, escape, review note from Alejandro, rejection, or metric result. Columns: ID, Date, Kind, What happened, What changed because of it, Held, Status.
2. **No row without a change.** "Noted" is not a change. A test, a rule, a script or a decision is.
3. **Apply it.** Every brief opens with `Lessons applied:`. Where a gate can check that line, it does.
4. **Count it.** Each clean release or episode adds 1 to Held for lessons that were tested and did not repeat. A repeat resets Held to 0 and adds a new row saying why the fix wasn't enough.
5. **Promote it.** Held 3 or more: move the rule into a playbook with the ID in brackets, mark the row "promoted". If it applies to more than one venture, also add it to [docs/teams/KNOWLEDGE.md](../../teams/KNOWLEDGE.md).

Kinds: QA fail, Escape, Review (Apple, Codex, platform), Design (Alejandro's note), Metric, Process, Audit.

## 5. Weekly retro (inside the Sunday 7 PM ET check-in)

No new schedule. The Sunday check-in runs the audit first ([ai-audit](../ai-audit/SKILL.md)), then the retro, so audit findings feed the retro. The retro is part of the existing Sunday check-in; the W&B Saturday research run feeds it. Budget: one pass, about 15 minutes of work. Template: [docs/teams/RETRO-TEMPLATE.md](../../teams/RETRO-TEMPLATE.md). Output: `docs/teams/retros/<YYYY-MM-DD>.md`.

1. **Look back before looking forward.** Run the decision list (`node /mnt/project-files/brain/brain.js` in the project files, not in this public repo). For every decision that is due, write the real number next to what we expected, mark it worked, missed or mixed, and name what changes because of it. No number means "not measured", never a guess.
2. **Close last week's promises.** Every check or fix a past retro promised is either done with proof (file and line, test run or log), re-dated with a reason, or dropped with a reason. A promise that slips twice becomes this week's one check (step 7).
3. Read the audit result and the rows added this week in every active lessons file.
4. Promote every lesson with Held 3 or more (one PR for all playbook edits).
5. Copy lessons that apply across ventures into `KNOWLEDGE.md`, including what a scored decision taught us.
6. Update each team's metric in the registry from real data, with the date and source.
7. Pick the **one** recurring lesson with the most cost and turn it into an automated check this week. Name the owner thread.
8. Add this week's new decisions and the promised check to the list, each with an owner and a check date.
9. Report to Alejandro in three lines: what the teams learned (lead with a decision that was scored), which metric moved, the one check being built. Under 80 words.

## 6. Metrics

Each team owns one number it can move, plus two quality numbers every team tracks:

- **Escapes**: problems found after the gates. Target: falling week over week. This is the measure of whether the team is getting smarter.
- **First-pass rate**: share of candidates that pass every gate on the first try.

Venture and team metrics live in the registry. A metric must come from a real source (App Store Connect, YouTube or Instagram stats, the server, the gate) with its date. No estimates presented as results.

## 7. Shared knowledge across ventures

[docs/teams/KNOWLEDGE.md](../../teams/KNOWLEDGE.md) holds lessons that are true everywhere (for example: the builder never grades itself; desktop browsers can't see iPhone-only bugs). Every Lead reads it when a thread starts. Ventures stay separate in their files and approvals; they share this file, the playbooks and the tools.

## 8. Autonomy is earned

A team that has zero escapes for four weeks may batch more steps between check-ins (for example, ship routine fixes after G3 without a separate report). An escape that reaches the public drops it back for four weeks. Public releases, spending above cap, deleting live posts and legal or payment steps always stay with Alejandro.

## 9. Pushing the models further (used where the stakes justify the tokens)

- **Second model as reviewer.** Codex reviews scripts, finals and code on its own branch. Disagreement between two models is a signal to look closer.
- **Generate several, pick with a rubric.** For things the public sees first (hooks, titles, thumbnails, App Store screenshots, first screen) make 3 to 5 versions and pick with a written rubric, then check the pick against the real numbers a week later.
- **Pre-mortem before launches.** Review writes "it is three weeks later and this failed; why?" and the top three answers become checks.
- **Real users over AI judges.** TestFlight testers, playtest strangers, view retention and conversion decide; AI grading only filters before them.
- **Skills, not long prompts.** Rules live in short playbooks that load only when relevant, so every thread starts with them at low cost.

Not used by default: always-on bots, multi-agent swarms or subagents for routine work. Multi-agent setups burn many times the tokens of a single thread (research.md, source 2), so they are kept for big research jobs Alejandro asks for.
