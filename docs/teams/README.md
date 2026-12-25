# Team registry

Every venture's AI team, run by the [AI team standard](../playbooks/ai-team-standard/SKILL.md). The Lead thread of each venture keeps its row current; the Sunday retro checks it. Metrics come from real sources with a date; "not measured" is better than a guess.

Last updated: Dec 24 2026. Numbers come from the latest weekly retro, [retros/2026-12-20.md](retros/2026-12-20.md), unless a row says otherwise. This repository is public: no budgets, legal details or account details go in this file.

## Org chart

The Big Terminal is the brain of Erlan & Co. It runs the eight steps and controls three channels. Each channel has its own teams, 22 teams in all. The board with the full picture: [Big Terminal operating board](https://claude.ai/artifact/WCrWpRCiKr5AGZx6z2TG3J).

```
                      Alejandro (owner, final say)
                                 |
                     Big Terminal HQ (the brain)
   Chief of staff | Strategy and Ideas | Operations | Audit and Quality
               Second Check | Finance | Knowledge
                                 |
        down: rulebook, playbooks, gates, budget and usage caps, the owner's notes
        up:   numbers, lessons, issues, anything that needs the owner's OK
                                 |
      +--------------------------+--------------------------+
      |                          |                          |
 Media Channel            Automation Channel         Software Channel
 (channels and socials)   (our own company)          (apps and games)
 Walter & Bruce (active)  Fewer hand steps           Sately (active, comes first)
 App launch socials                                  Lumen Rush (active again Dec 22)
 Gary (cut Dec 14)                                   Skyrise, Buildaroo, Orvessa AI (paused)
```

### Big Terminal HQ (7 teams)

HQ builds no product. It sets the standard, holds the budget and the memory, and connects the channels.

| HQ team | What it does | Run by | Status |
| --- | --- | --- | --- |
| Chief of staff | Talks with Alejandro, turns each ask into a job for the right team, routes notes to that team's lessons file, reports at milestones | Coordinator (project chat) | Running |
| Strategy and Ideas | Weekly scan for ideas people already pay for. Scores each one on demand, build cost, time to revenue, mission fit and reuse, and brings the best with sources. Plans the demand test on a picked idea | Thread "Find and score new ideas weekly" | Running since Dec 16. One idea is picked for a test after the Sately launch, planning only |
| Operations | Daily check at 9:14 AM ET. Closes gaps that can be undone, sends the rest to the owning team, and flags decisions and promises that are due ([ops-check.md](ops-check.md)) | Thread "Run a daily check that nothing has stalled" | Running |
| Audit and Quality | Sunday audit and pre-release audit, the release-gate standard, second-model review, real-iPhone pass after every TestFlight build | Auditor ([ai-audit](../playbooks/ai-audit/SKILL.md)), QA, Codex | Running. Codex joins every Sunday audit, read-only |
| Second Check | Before a name, purchase, filing, store send, public release or request to another company, someone who did not do the work tries to prove it wrong at the official source. An open problem stops the step. Every mistake that gets through adds a question to later checks. Its number: serious mistakes caught in time, out of all serious mistakes that week | Thread "Find launch mistakes before they happen", or any team that did not do the work | Running since Dec 24, only when something needs checking |
| Finance | Keeps one spend ledger, checked against the caps on Mondays. Amounts stay out of this file | The daily check thread | Running since Dec 17. Open: paid builds have no ledger line yet ([audit A1](audits/2026-12-20.md)) |
| Knowledge | Company rulebook ([KNOWLEDGE.md](KNOWLEDGE.md)) and playbooks. On Sundays and Wednesdays it promotes lessons that held 3 cycles and counts the rules teams really used | The daily check thread | Running since Dec 16; first pass added 10 rules (K24 to K33) |

### The three channels (15 teams)

Teams belong to the company, never to one product. Each one works for any app, game, film or future project, under the general rulebooks: [Media](rulebooks/media.md) and [Software](rulebooks/software.md).

| Channel | Goal | Teams | What it runs |
| --- | --- | --- | --- |
| Media Channel | Lift a channel from the ground up and earn as many views, likes and as much interaction as possible. What it learns becomes the playbook for every app launch | Research, Script, Visuals, Production, QA, Growth | Walter & Bruce, 2 episodes a day, fully automatic behind the gates. Gary was cut on Dec 14 2026; its lessons are kept |
| Software Channel | Turn picked ideas into apps and games that are premium, tested and ready for the store | Research, Design, Coding, Platform and AI, QA, Growth | Sately comes first, launch Jan 12 2027. Lumen Rush is building its new-look update. Skyrise, Buildaroo and Orvessa AI are paused |
| Automation Channel | The company runs without the owner's hands. It works on our own company first and sells nothing | Hands-off, Access, Handoffs | Started Dec 24. Counts every step the owner does by hand, then removes it for good. Operations finds what stalled today; Automation changes the way of working so it can't come back |

"Product" is kept for physical products later. Only one new product gets built at a time.

**Software Research (since Dec 24).** Finds out what users of any app or game want, love and quit over, before we build. It also runs the rough-version test with people who didn't build the thing. Gate: no new product, big update or rebuild starts without its page. Number: things we built that users or the owner said missed the point, aim for zero. Strategy and Ideas picks what to make; Media Research studies what people watch.

**Who answers customers.** Platform and AI owns the company inbox and customer answers. Growth keeps public comments and passes on what people ask for.

**Who says stop.** Strategy and Ideas writes a time limit and a stopping result before work starts. Audit and Quality calls the stop, the Chief of staff carries it out, and only the owner can extend it.

**Finish first.** The project closest to release gets help before anything new starts. No more new teams until the Sately launch.

**How experience flows.** Small projects are practice. A channel, a game or an experiment runs and teaches lessons, the brain keeps the ones that hold as rules, and every other team starts from those rules.

**The one number per channel.** Media Channel: shares and follows per 1,000 views. Software Channel: paying users and trial-to-paid. Automation Channel: things the owner did by hand that week, lower is better. Each channel runs one growth experiment a week. If its number does not move, the team changes something that week.

**Five ways the channels feed the brain.**

| Upgrade | What it means | Status |
| --- | --- | --- |
| Lanes inside each channel | Each channel is split into lanes by subject. Each lane keeps its own playbook, and what works in one gets tried in the others | Agreed |
| Listening team per channel | Reads comments, reviews and messages every week and turns what people ask for into ideas for Strategy and Ideas | Proposed, not running yet |
| Media tests Software ideas | Before anything is built, the media audience checks demand with a poll, a short video or a waitlist link | Agreed |
| One experiment library | Every test result is stored by lane, so a new lane starts with proven moves | Agreed |
| Rival watch per lane | What the top competitors changed and what worked for them | Started in the Media Channel, inside its research scans. Not running in Software yet |

**Next channels.** None of these opens before the Sately launch.

| Channel | What | When | Gate |
| --- | --- | --- | --- |
| Services Channel | Done-for-you work for businesses | About Feb 2027 | After the Sately launch |
| Learning Channel | Teaching what the company has proven | About Apr to May 2027 | Paying users, plus a Media growth result worth teaching |
| Product Channel | Physical products | Long run | The channels above pay for it |

### The eight steps

Find ideas, the owner's pick, demand test, build, release gate, launch and grow, run and measure, Sunday audit and retro.

The Sunday retro starts by looking back. It scores decisions that are due against the real number, then closes last week's promises: done with proof, re-dated, or dropped with a reason. Only then does it write new lessons. A mistake seen twice becomes an automated check that blocks the release ([template](RETRO-TEMPLATE.md)).

## Active

### Sately (Erlan & Co., comes first; launch Jan 12 2027)

- **Lead:** Coding thread "Build an AI subscription app for social audiences".
- **Roles:** Build = Coding; Review = Design ("Make Sately feel premium in motion") and QA ("Make Sately bug-free before every release"); Platform & AI ("Make Sately's data and AI coach trustworthy") reviews server and coach; Growth = "Plan how Sately gets its first users"; Codex = second-model reviewer.
- **Gates:** `sately-release-gate` playbook. G2 = GitHub "Sately release gate" (web checks + real iPhone Simulator check); G3 = Design sign-off on the exact commit; Codemagic refuses builds without the green check.
- **Lessons:** `docs/sately/LESSONS.md` (reference format; QA bumps Held at each PASS).
- **Golden set:** QA gate tests (each escape adds one); coach eval (weekly, Mondays 09:00 UTC, Platform).
- **Venture metric:** paying subscribers (launch target Jan 12 2027). Before launch: TestFlight beta testers active weekly.

| Team | Owns this number | Now |
| --- | --- | --- |
| Coding | First-pass rate of candidates through the gate | Dec 20: 0 of 3 releases stayed clean after QA passed them |
| Design | Fix items per candidate (falling) | not measured since Dec 13 (2 of 13 design notes were repeats) |
| QA | Escapes: bugs reaching TestFlight or Alejandro | Dec 12: 2 (L4, L8). Dec 13: 0. Dec 20: 7, worse. Being built: a simulator check with the real iOS keyboard before any paid build |
| Platform & AI | Coach eval score; AI cost per active user per day (inside the daily cap) | see `coach/server/PLATFORM.md` |
| Growth | Before launch: waitlist signups and social follows. After: paying users and trial-to-paid | Dec 20: 0 paying (not public yet); TikTok about 102 views a post, flat |

### Walter & Bruce (2 posts a day)

- **Lead:** the W&B production thread; charter on Alejandro's Mac at `~/Desktop/Walter And Bruce/TEAMS/TEAMS.md`.
- **Roles:** Research, Script, Visuals, Production (Build), QA (Review, never the producer), Growth. Codex reviews scripts and finals.
- **Gates:** `wb-episode-pipeline` playbook. G2 = `qa-gate.js <EP>` (script check, every-frame scan, voice, sync, cover); G3 = independent review naming the sha256; the uploader refuses any video without a PASS stamp.
- **Lessons:** `TEAMS/LESSONS.md` on the Mac (master; gate FAILs append automatically), mirror `/mnt/project-files/walter-bruce/teams/LESSONS.md`. Scripts open with `Lessons applied:` from EP129.
- **Research:** scheduled "W&B weekly research", Saturdays 1:47 PM ET, writes `/mnt/project-files/walter-bruce/research/week-<date>.md`, plus hand scans on Wednesdays and Saturdays.
- **Growth tests:** one test always running, judged by a separate reviewer and never by production. Current test: the opening. Readout Jan 4 2027.
- **Venture metric:** shares and follows per 1,000 views.

| Team | Owns this number | Now |
| --- | --- | --- |
| Research | Share of episodes beating the channel median at 48 h | not measured as a share. Week of Dec 19: best EP124 (IG 1,931), weakest EP131 (YouTube 7) |
| Script | Codex FIX verdicts per script (falling) | Dec 12: FIX on 4 of 4 (EP125-128). Not counted since |
| Visuals + Production | Films that pass the first render (rising) | Dec 20: 0 of 6 |
| QA | Escapes: problems found after upload | Dec 12: 7 finals (EP118-124 ending cross-fade; EP119/120/123 transitions). Dec 20: 3 (EP132, EP133, EP135), better |
| Growth | Shares and follows per 1,000 views | Dec 20: Instagram 0.0 (0.11 the week before), down. YouTube 0.8 on Dec 14, not measured since in the retro |

### Lumen Rush (Big Bruce Studios, active again since Dec 22 2026)

- **Now:** building one big new-look update. Sately keeps first call on the teams.
- **Teams:** the Software Channel teams. The build gets separate design and code reviews before Alejandro sees it.
- **Gates:** automated tests, then Alejandro's OK on pictures of the real game, then the iPhone Simulator, then a real phone. A paid build, a public test and a release each need a separate OK.
- **Venture metric:** day-1 retention, then premium unlock rate. Not measured yet, the game is not public.

### Gary (cut Dec 14 2026)

No team and no new posts; the channel was left up. Its lessons stay in [lessons/gary.md](lessons/gary.md).

## Paused

These follow the same standard the day they restart. Lessons from their past audits are in [KNOWLEDGE.md](KNOWLEDGE.md).

| Venture | Status | Metric when active | Gates when active |
| --- | --- | --- | --- |
| Skyrise (Big Bruce Studios) | Paused Dec 10 2026 | Day-1 retention, gate 35% | Automated bug hunt + stranger playtest, then Review |
| Buildaroo (Big Bruce Studios) | Paused Dec 10 2026 | Day-1 retention | Same; nothing ships incomplete |
| Orvessa AI | Paused, code kept | Paying offices | Hosted web app: tests + Review before each customer demo |

Not part of this system: Scam Shield (vaulted).

## Ops check (daily, across ventures)

- **Playbook:** [ops-check.md](ops-check.md). Thread "Run a daily check that nothing has stalled", scheduled daily at 9:14 AM ET (before the W&B 10 AM run).
- **Role:** checks with evidence, closes gaps that can be undone, and sends anything public, paid or destructive to the coordinator. Covers the next Walter & Bruce slots, the Sately post queue and release path, stuck or failed threads, scheduled tasks, and decisions or promises that are due. The same run carries Finance (Mondays) and Knowledge (Sundays and Wednesdays).
- **Output:** `/mnt/project-files/ops/daily-<date>.md`; gaps go to the coordinator the same morning, silent when all pass.

| Metric | Now |
| --- | --- |
| Gaps Alejandro found before the ops check did (target 0) | Dec 13: 1. Dec 20: 0, better |
| Gaps flagged the same day | Dec 20: 2 of 2, both closed within 24 h |

## Audit (above all teams)

- **Playbook:** [ai-audit](../playbooks/ai-audit/SKILL.md). Template: [AUDIT-TEMPLATE.md](AUDIT-TEMPLATE.md). Reports in `docs/teams/audits/`.
- **Who:** a fresh thread each run, not anyone who did that week's work; Codex (second model) joins every Sunday, read-only.
- **When:** first part of the Sunday 7 PM ET check-in, before the retro; before any public release; same day for a Critical finding.
- **Areas:** claims vs evidence, quality against playbooks, money and usage, security and privacy, the lessons loop. Coordinator included.
- **Reports to:** Alejandro directly, word for word in the check-in.

| Metric | Now |
| --- | --- |
| False claims found | Dec 13: 0 of 5 sampled ([audits/2026-12-13.md](audits/2026-12-13.md)). Dec 20: 0 of 6 ([audits/2026-12-20.md](audits/2026-12-20.md)) |
| Critical and Major findings closed by next Sunday | Dec 13: 0 Critical, 2 Major; A1 closed Dec 14, A2 closed by Dec 20 (2 of 2). Dec 20: 0 Critical, 1 Major open, due Dec 27 |

## The coordinator (Big Terminal)

- **Owns:** the weekly retro, this registry, `KNOWLEDGE.md`, and the playbooks folder.
- **Metric:** times Alejandro has to ask for the same fix twice, or send "make it better" (target: zero). Dec 13: 2. Dec 20: not counted. Each one is logged as a Process lesson in the venture's file.
