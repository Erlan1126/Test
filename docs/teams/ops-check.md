# Ops check

A daily, read-only check that every recurring piece of work is on track, so gaps are found by us before Alejandro finds them. Rule behind it: [KNOWLEDGE.md K23](KNOWLEDGE.md).

**Why it exists:** on Dec 13 2026 Alejandro noticed that no Walter & Bruce episodes were scheduled for Monday. Production ran only when someone asked, and nothing looked at the upcoming slots. The same night the first ops check found that Gary had posted nothing since Dec 10.

**Who and when:** the thread "Run a daily check that nothing has stalled", once a day at 9:14 AM ET (before the W&B 10 AM production run). One pass, about 10 tool calls. From Dec 17 2026 it also closes gaps that can be undone (see below).

**Checks (each line is PASS, GAP or UNKNOWN, with evidence):**

| # | Check | Evidence | GAP when |
| --- | --- | --- | --- |
| 1 | W&B: 7 PM and 9 PM ET slots, today plus 2 days, on YouTube and Instagram | Uploader `log.txt` on the Mac (read-only), parsed by `wb-slots.py`; yesterday's posts in the public YouTube feed; the next "W&B daily production run" task exists | any slot not scheduled on both platforms |
| 2 | Gary | Cut by Alejandro on Dec 14 2026 | not checked |
| 3 | Sately socials: daily post queue | Project memory `sately-growth-queue` and the scheduled review task | queue ends within a day with no review due first |
| 4 | Sately release path | Thread list | a Sately thread blocked over 24 h or working with no activity for 24 h |
| 5 | Threads and scheduled tasks | Thread list, scheduled-task list | a thread failed or stopped; a chain task missing; a recurring task's last run failed |

Not checked: the paused games, Scam Shield, and threads parked on purpose (Orvessa until January).

**Output:** `/mnt/project-files/ops/daily-<date>.md`. Any GAP goes to the coordinator the same morning, one line each, naming the owning thread. All PASS means no message. UNKNOWN two days running counts as a GAP.

**Runbook:** `/mnt/project-files/ops/RUNBOOK.md` (exact steps and commands).

## Operations, Finance and Knowledge (added Dec 17 2026)

Alejandro named Operations and Knowledge as teams that should work harder (Dec 16). The same thread now owns three Big Terminal HQ teams, all inside the one daily run (no extra schedules):

| Team | When | What it does | Its number |
| --- | --- | --- | --- |
| Operations | every day | Runs the checks above. Closes gaps that can be undone itself (nudges the owning thread, refreshes the factory floor). Logs each finding and each fix as its own line in the factory floor activity log. Anything public, paid or destructive still goes to the coordinator. | Gaps found vs gaps closed within 24 h, reported weekly |
| Finance | Mondays | Updates the ledger `/mnt/project-files/ops/finance-<date>.md`: Sately cash against its cap, AI spend against the daily and monthly caps, Codemagic builds, Vercel, paid tools. Every number has a source or says "not verified". Anything over a cap goes to the coordinator the same day. | Share of ledger lines verified from a real source |
| Knowledge | Sundays (before the retro) and Wednesdays | Reads every team's lessons file, promotes lessons that held 3 or more cycles and apply across ventures into [KNOWLEDGE.md](KNOWLEDGE.md), and counts how many K rules the week's briefs and releases actually named. | Rules promoted, and rules applied in a brief |

First Knowledge pass (Dec 16): 10 rules promoted (K24 to K33).
