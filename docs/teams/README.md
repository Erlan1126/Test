# Team registry

Every venture's AI team, run by the [AI team standard](../playbooks/ai-team-standard/SKILL.md). The Lead thread of each venture keeps its row current; the Sunday retro checks it. Metrics come from real sources with a date; "not measured" is better than a guess.

Last updated: Dec 13 2026 (weekly retro, [retros/2026-12-13.md](retros/2026-12-13.md)).

## Org chart (set Dec 16 2026)

The Big Terminal is the brain of Erlan & Co. It runs the eight steps and controls two teams, and every product gets its own crew. The board with the full picture: [Big Terminal operating board](https://claude.ai/artifact/WCrWpRCiKr5AGZx6z2TG3J).

```
                      Alejandro (owner, final say)
                                 |
                     Big Terminal HQ (the brain)
   Chief of staff | Strategy and Ideas | Operations | Audit and Quality | Finance | Knowledge
                                 |
        down: rulebook, playbooks, gates, budget and usage caps, his notes
        up:   numbers, lessons, issues, anything that needs his OK
                                 |
               +-----------------+-----------------+
               |                                   |
          Media Channel                         Software Channel
      (channels and socials)               (apps and games)
   Walter & Bruce (training ground)    Sately (main goal)
   App launch socials                  Orvessa AI (queued)
   Gary (cut Dec 14)                   Skyrise, Lumen Rush, Buildaroo (paused)
```

Names picked by Alejandro on Dec 16 2026: Media Channel and Software Channel.

### Big Terminal HQ

HQ is a new home for functions that mostly run already. It builds no product. It sets the standard, holds the money and the memory, and connects the two teams.

| HQ role | What it does | Run by | Status |
| --- | --- | --- | --- |
| Chief of staff | Talks with Alejandro, turns each ask into a job for the right team, routes his notes to that team's lessons file, reports at milestones | Coordinator (project chat) | Running |
| Strategy and Ideas | Weekly scan of trends, app stores and real pain points; scores ideas on demand, cost and mission fit; brings him the top 3 with sources; runs the demand test on a picked idea | Idea team | Proposed, starts on his word |
| Operations | Daily ops check (9:14 AM ET, read-only), schedules, weekly usage budget | Thread "Run a daily check that nothing has stalled" | Running |
| Audit and Quality | Sunday audit and pre-release audit, the release-gate standard, Codex second review, real-iPhone pass after every TestFlight build | Auditor ([ai-audit](../playbooks/ai-audit/SKILL.md)), QA, Codex | Running |
| Finance | Spend ledger, monthly cap ($100 until Jan 12 2027), Sately ad budget ($1,000 a month from Jan 12, at most $30 of ads per paying user), AI spend caps ($25 a day, $180 a month) | Growth and Platform ledgers today | Running inside the teams; one HQ ledger is proposed |
| Knowledge | Company rulebook ([KNOWLEDGE.md](KNOWLEDGE.md)), playbooks, weekly promotion of lessons Held >= 3, one lesson a week turned into an automated check | Sunday retro | Running |

### The two channels

| Team | Goal | Products | Crew | Status |
| --- | --- | --- | --- | --- |
| Media Channel | Lift a channel from the ground up and earn as many views, likes and as much interaction as possible. What it learns becomes the playbook for every app launch's socials | Walter & Bruce (training ground) | Research, Script, Visuals, Production, QA, Growth | Fully automatic, 2 episodes a day |
| Media Channel | | Gary | None | Cut Dec 14 2026; channel left up, lessons kept |
| Software Channel | Turn picked ideas into apps and games that are premium, tested and ready for the store | Sately | Coding, Design, QA, Platform & AI, Growth | At the release gate; launch Jan 12 2027 |
| Software Channel | | Orvessa AI | Forms after Sately launches (reuses the Sately stack) | Queued next |
| Software Channel | | Skyrise, Lumen Rush, Buildaroo (Big Bruce Studios) | None while paused | Paused Dec 10 2026 |

**Experience flow (his words, Dec 16).** Small projects are practice: a channel, a game or an experiment runs, it teaches lessons, the brain keeps the ones that hold as rules, and every other team starts from those rules.

**Five ways the channels feed the brain (his OK, Dec 16).**

| Upgrade | What it means | Status |
|---|---|---|
| Lanes inside each channel | Each channel is split into lanes by subject (Media: history stories; Software: health, work tools). Each lane keeps its own playbook, and what works in one lane gets tried in the others. | Agreed |
| Listening team per channel | Reads comments, reviews and messages every week and turns what people ask for into ideas for Strategy and Ideas. | Proposed, not running yet |
| Media tests Software ideas | Before anything is built, the media audience checks demand with a poll, a short video or a waitlist link. | Agreed |
| One experiment library | Every test result is stored by lane (openings, titles, pricing, onboarding), so a new lane starts with proven moves. | Agreed |
| Rival watch per lane | Each week: what the top competitors changed and what worked for them. | Proposed, not running yet |

**The one number per channel (Dec 16).** Media Channel: shares and follows per 1,000 views. Software Channel: paying users and trial-to-paid. If a channel's number does not move in a week, the team changes something that week.

**Next channels (roadmap he agreed, Dec 16).**

| Channel | What | When | Gate |
|---|---|---|---|
| Services Channel | Done-for-you work for businesses (Orvessa fits here) | About Feb 2027 | After the Sately launch |
| Learning Channel | Teaching what the company has proven | About Apr to May 2027 | Sately paying users plus a Media growth result worth teaching |
| Product Channel | Physical products | Long run | The channels above pay for it |


**Links.** Down from HQ: the rulebook and playbooks, gates G0 to G4, budget and usage caps, Alejandro's notes. Up to HQ: each team's number, new lesson rows, issues, and anything that needs his OK. Every idea and product moves through the same eight steps: idea team, his pick, demand test, build crew, release gate, launch and grow, run and measure, Sunday audit and retro.

## Active

### Sately (Erlan & Co., main goal until about Jan 10 2027)

- **Lead:** Coding thread "Build an AI subscription app for social audiences".
- **Roles:** Build = Coding; Review = Design ("Make Sately feel premium in motion") and QA ("Make Sately bug-free before every release"); Platform & AI ("Make Sately's data and AI coach trustworthy") reviews server and coach; Growth = "Plan how Sately gets its first users"; Codex = second-model reviewer.
- **Gates:** `sately-release-gate` playbook. G2 = GitHub "Sately release gate" (web checks + real iPhone Simulator check); G3 = Design sign-off on the exact commit; Codemagic refuses builds without the green check.
- **Lessons:** `docs/sately/LESSONS.md` (reference format; QA bumps Held at each PASS).
- **Golden set:** QA gate tests (each escape adds one); coach eval (weekly, Mondays 09:00 UTC, Platform).
- **Venture metric:** paying subscribers (launch target Jan 12 2027). Before launch: TestFlight beta testers active weekly.

| Team | Owns this number | Now |
| --- | --- | --- |
| Coding | First-pass rate of candidates through the gate | Dec 13: 5 releases (6.6-6.10) through the gate, all with `Lessons applied:`; first-pass rate not yet logged in RELEASES.md |
| Design | Fix items per candidate (falling) | not measured; Dec 13: 2 of 13 design notes were repeats (L22, L23) |
| QA | Escapes: bugs reaching TestFlight or Alejandro | Dec 12: 2 (L4, L8). Dec 13: 0; 4 caught by the pre-release audit (L33-L36) |
| Platform & AI | Coach eval score; AI cost per active user per day (cap $15/day total) | see `coach/server/PLATFORM.md` |
| Growth | Beta signups, then trial-to-paid | not measured |

### Walter & Bruce (2 posts a day)

- **Lead:** the W&B production thread; charter on Alejandro's Mac at `~/Desktop/Walter And Bruce/TEAMS/TEAMS.md`.
- **Roles:** Research, Script, Visuals, Production (Build), QA (Review, never the producer), Growth. Codex reviews scripts and finals.
- **Gates:** `wb-episode-pipeline` playbook. G2 = `qa-gate.js <EP>` (script check, every-frame scan, voice, sync, cover); G3 = independent review naming the sha256; the uploader refuses any video without a PASS stamp.
- **Lessons:** `TEAMS/LESSONS.md` on the Mac (master; gate FAILs append automatically), mirror `/mnt/project-files/walter-bruce/teams/LESSONS.md`. Scripts open with `Lessons applied:` from EP129.
- **Research:** scheduled "W&B weekly research", Saturdays 1:47 PM ET, writes `/mnt/project-files/walter-bruce/research/week-<date>.md`.
- **Venture metric:** follows per 1,000 views (the January head-to-head metric against Gary).

| Team | Owns this number | Now |
| --- | --- | --- |
| Research | Share of episodes beating the channel median at 48 h | week of Dec 12: best EP119 (IG 2,004), worst EP112 (IG 187) |
| Script | Codex FIX verdicts per script (falling) | Dec 12: FIX on 4 of 4 (EP125-128) |
| Visuals + Production | Frame-scan fails per final (falling) | not measured |
| QA | Escapes: problems found after upload | Dec 12: 7 finals (EP118-124 ending cross-fade; EP119/120/123 transitions) |
| Growth | Follows per 1,000 views | not measured as of Dec 13 (vidIQ credits 0 until Jan 10; needs `stats-pull.js` on the Mac) |

### Gary (cut Dec 14 2026; kept here for its lessons)

- **Lead:** the Gary episode thread (playbook: the `gary-episode` account skill).
- **Roles:** Build makes and posts; Review = a fresh pass on the script and final before posting.
- **Gates:** G2 = the episode skill's own checks; G3 = fresh review before the 7 PM and 9 PM ET posts.
- **Lessons:** [lessons/gary.md](lessons/gary.md).
- **Venture metric:** follows per 1,000 views (same as W&B, so the test is fair).

## On paper only (paused or waiting)

These follow the same standard the day they restart. Lessons from their past audits are in [KNOWLEDGE.md](KNOWLEDGE.md).

| Venture | Status | Metric when active | Gates when active |
| --- | --- | --- | --- |
| Orvessa AI | Waits for January (Erlan rename and sales) | Paying offices (target 2 by Mar 1 2027) | Hosted web app: tests + Review before each customer demo |
| Skyrise (Big Bruce Studios) | Paused by Alejandro, Dec 10 | Day-1 retention, gate 35% | Automated bug hunt + stranger playtest, then Review |
| Lumen Rush (Big Bruce Studios) | Paused | Day-1 retention; premium unlock rate | Same |
| Buildaroo (Big Bruce Studios) | Paused | Day-1 retention | Same; nothing ships incomplete |

Not part of this system: Scam Shield (vaulted).

## Ops check (daily, across ventures)

- **Playbook:** [ops-check.md](ops-check.md). Thread "Run a daily check that nothing has stalled", scheduled daily at 9:14 AM ET (before the W&B 10 AM run).
- **Role:** reads only, never fixes. Checks with evidence: W&B next 48 h of slots (uploader log on the Mac), Gary 7 PM + 9 PM posts (YouTube RSS), the Sately post queue, threads stuck or blocked over 24 h, failed or stopped threads, and that scheduled-task chains are still alive.
- **Output:** `/mnt/project-files/ops/daily-<date>.md`; gaps go to the coordinator the same morning, silent when all pass.

| Metric | Now |
| --- | --- |
| Gaps Alejandro found before the ops check did (target 0) | Dec 13: 1 (W&B empty Monday). Check started that night |
| Gaps flagged the same day | Dec 13 first run: 2 (W&B Mon/Tue slots, Gary dark since Dec 10) |

## Audit (above all teams)

- **Playbook:** [ai-audit](../playbooks/ai-audit/SKILL.md). Template: [AUDIT-TEMPLATE.md](AUDIT-TEMPLATE.md). Reports in `docs/teams/audits/`.
- **Who:** a fresh thread each run, not anyone who did that week's work; Codex (second model) where reachable.
- **When:** first part of the Sunday 7 PM ET check-in, before the retro; before any public release; same day for a Critical finding.
- **Areas:** claims vs evidence, quality against playbooks, money and usage, security and privacy, the lessons loop. Coordinator included.
- **Reports to:** Alejandro directly, word for word in the check-in.

| Metric | Now |
| --- | --- |
| False claims found | Dec 13: 0 of 5 sampled ([audits/2026-12-13.md](audits/2026-12-13.md)) |
| Critical and Major findings closed by next Sunday | Dec 13: 0 Critical, 2 Major; A1 closed Dec 14, A2 closed pending deploy Dec 14 |

## The coordinator (Big Terminal)

- **Owns:** the weekly retro, this registry, `KNOWLEDGE.md`, and the playbooks folder.
- **Metric:** times Alejandro has to ask for the same fix twice, or send "make it better" (target: zero). Each one is logged as a Process lesson in the venture's file.
