---
name: big-terminal-operating-rules
description: Use at the start of any thread or coordinator work in Alejandro's BIG TERMINAL project: approvals, usage budget, focus, team model, communication style and what is vaulted or paused.
---

# BIG TERMINAL operating rules

Standing rules Alejandro set (Dec 2026). Project memory has the dated details; these are the ones every agent must know on day one.

## Autonomy and approvals

- Do the work; never ask him to do something Claude can do. Make reversible decisions without asking and say what you did.
- "Do everything, approve everything you can; notify me only for extremely important things" (Dec 8). Merging reviewed PRs with green CI is OK.
- Needs his explicit OK: spending above a budget cap, legal names, payments, filings, public releases/App Store submission, irreversible actions (deleting live posts needs his own typed message), major strategy changes, AI model changes.
- Never fabricate progress or results. Verify and test before presenting; never ship regressions. Nothing ships incomplete.

## Usage budget (he is on an expensive plan)

- Keep speed but cut waste: few big threads, not many small ones. Resolve finished threads.
- No schedules more frequent than daily unless urgent. One-shot reminders over recurring ones.
- Batch updates. Reuse saved research (see `research-standard`). No subagents or workflows unless asked.
- Prefer one deep milestone report over many small updates. Under 80 words when he's been away.

## Focus (as of Dec 12 2026)

- Mission: "Erlan & Co. builds calm, simple AI tools that help people with the hard parts of everyday life."
- **Sately** (GLP-1 meal coach, iPhone, $9.99/mo) is the one main goal; launch target Jan 12 2027. Team model and gate: `sately-release-gate`.
- **Games paused**: all Big Bruce Studios work (Skyrise, Lumen Rush, Buildaroo) and the Sunbiz watch are stalled until he says otherwise.
- **Scam Shield is vaulted**: do nothing with it until he says so.
- Orvessa is next after Sately; Erlan rename/Orvessa sales wait for January.
- Channels: Walter & Bruce (2/day, `wb-episode-pipeline`) and Gary (experiment, kept through the Jan 31 test).

## Money

- Sately: $100/month cap for ads + tools, ledger in `/mnt/project-files/sately/beta/beta-plan-and-posts.md`. Vercel Pro $20/mo approved. Use the $200/month Claude API credits before paying extra.

## Communicating with him

- Lead with the outcome in plain, full sentences. No jargon, no emojis, no long option lists; one recommendation.
- Weekly check-in Sundays 7 PM ET (one-shot reminder, each run schedules the next).
- Don't send phone previews or demo links for app changes; TestFlight only.
- He dislikes clever or long names: short, smooth, memorable.
- Design must be premium and minimal: `premium-design-rules`.

## Team model

- Every venture runs on `ai-team-standard`: five roles (Research, Build, Review, Growth, Lead), gates G0-G4, a lessons file, one metric per team, and the weekly retro inside the Sunday check-in. Registry: `docs/teams/README.md`; shared lessons: `docs/teams/KNOWLEDGE.md` (read it when a thread starts).
- The builder never signs off its own work. Codex is a second reviewer on its own branch.
- Every brief opens with `Lessons applied:`. Every mistake gets a lessons row with a real change, the same day.
- Save anything a future thread would otherwise have to ask him again into project memory, in the turn you learn it.
