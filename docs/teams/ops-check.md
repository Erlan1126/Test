# Ops check

A daily, read-only check that every recurring piece of work is on track, so gaps are found by us before Alejandro finds them. Rule behind it: [KNOWLEDGE.md K23](KNOWLEDGE.md).

**Why it exists:** on Dec 13 2026 Alejandro noticed that no Walter & Bruce episodes were scheduled for Monday. Production ran only when someone asked, and nothing looked at the upcoming slots. The same night the first ops check found that Gary had posted nothing since Dec 10.

**Who and when:** the thread "Run a daily check that nothing has stalled", once a day at 9:14 AM ET (before the W&B 10 AM production run). One pass, about 10 tool calls, no fixing.

**Checks (each line is PASS, GAP or UNKNOWN, with evidence):**

| # | Check | Evidence | GAP when |
| --- | --- | --- | --- |
| 1 | W&B: 7 PM and 9 PM ET slots, today plus 2 days, on YouTube and Instagram | Uploader `log.txt` on the Mac (read-only), parsed by `wb-slots.py`; yesterday's posts in the public YouTube feed; the next "W&B daily production run" task exists | any slot not scheduled on both platforms |
| 2 | Gary: 2 Shorts a day (7 PM, 9 PM ET) | Public YouTube feed of the Gary channel | fewer than 2 in the last 24 h |
| 3 | Sately socials: daily post queue | Project memory `sately-growth-queue` and the scheduled review task | queue ends within a day with no review due first |
| 4 | Sately release path | Thread list | a Sately thread blocked over 24 h or working with no activity for 24 h |
| 5 | Threads and scheduled tasks | Thread list, scheduled-task list | a thread failed or stopped; a chain task missing; a recurring task's last run failed |

Not checked: the paused games, Scam Shield, and threads parked on purpose (Orvessa until January).

**Output:** `/mnt/project-files/ops/daily-<date>.md`. Any GAP goes to the coordinator the same morning, one line each, naming the owning thread. All PASS means no message. UNKNOWN two days running counts as a GAP.

**Runbook:** `/mnt/project-files/ops/RUNBOOK.md` (exact steps and commands).
