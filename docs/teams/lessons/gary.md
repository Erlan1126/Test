# Gary lessons

How the Gary team gets smarter instead of repeating mistakes. Every thread on Gary reads this file before making an episode. Rules: [AI team standard, section 4](../../playbooks/ai-team-standard/SKILL.md#4-lessons-file-one-per-venture).

1. Log it the day it happens. No row without a change.
2. Every episode brief opens with `Lessons applied: G1` or `Lessons applied: none new`.
3. Each clean episode adds 1 to Held for lessons it tested. A repeat resets Held to 0 and adds a row.
4. Held 3 or more: promote into the `gary-episode` skill with the ID in brackets.

Kinds: QA fail · Escape · Review · Design · Metric · Process · Audit.

## Lessons

| ID | Date | Kind | What happened | What changed because of it | Held | Status |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | Dec 11 | Process | The noon post slot was dropped. | Posts at 7 PM and 9 PM ET only; Instagram reels go out with "Share now". | 0 | active |
| G2 | Dec 13 | Process | Gary went dark after Wed Dec 10 7 PM ET: 6 slots missed (Dec 11-13). Nothing ran Gary on its own: the skill posted only when someone asked, and no check watched the next slots. | One daily scheduled run (7:40 AM ET, thread "Keep Gary posting automatically") checks the next 48 h (4 slots) and makes + schedules any missing episode with the gary-episode skill and its checks, no proof approval. It reports only when blocked. The 9:14 AM ops check flags Gary if the next slot is empty. Missed days are not backfilled. | 0 | active |
