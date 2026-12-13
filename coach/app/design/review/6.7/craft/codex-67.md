# Codex craft check, Sately 6.7 motion preview (Dec 13 2026)
Run on Alejandro's Mac with `codex exec`, using the frame sheets sheet-light.png and sheet-dark.png and the brief codex-prompt.txt. Full output: /mnt/project-files/sately/design/6.7/codex-67.md

## What Design did with each MUST
1. Too much happens after logging. FIXED: the scroll back starts as the sheet leaves, and no new card is inserted during a confirmation (Meet your coach waits for the next visit).
2. Toast too big and stays too long. FIXED: one 52 pt row, 15 pt text, "Protein shake · +45 g" with Undo, 3 s (4 s with Undo, paused on touch), softer in dark mode.
3. The arithmetic was wrong (97 + 34 shown as 110). FIXED: the ring shows the true total (131 of 110 g) and only the arc is capped.
4. The goal moment felt game-like. FIXED: the number stays, there's no halo and no swap, a 16 pt check draws in 220 ms beside "Protein goal reached.", and one success haptic plays.
5. The AI placeholder collapsed. FIXED: the placeholder has the same shape as the row it becomes (70 vs 70.6 px measured), the label is "Reading your photo…", it resolves with a 180 ms crossfade and no blur, and the shimmer starts after 250 ms.
6. The amber sun orbs. KEPT: the sun by "Today" and the calm sun for Coach are Alejandro's own asks (6.6, approved). Logged for him to revisit, not changed silently.
7. The tab bar looks over-built. KEPT: the iOS 26 tab bar with the Log accessory was approved in 6.2. Out of scope for a motion pass. The bottom inset was already verified in 6.6.
8. The shake chapter showed the wrong frames. FIXED: it now shows the field, the 950 entry, a 200 ms ±4 pt horizontal shake, and "Up to 300 g." which stays under the field. The value is kept.

The SHOULDs taken: an entrance of 6 pt, 260 ms, 40 ms apart, three groups, with the header still; sheets with no overshoot (340 ms in, 260 ms out); "Protein goal reached." replacing "Goal reached. Nice work today."; the per-meal sub-label dropped once the goal is met; haptic arbitration; Undo cancelling the choreography; Reduce Motion also dropping counting, shimmer and animated scroll; VoiceOver announcing the final total once. The visual-polish notes (ring stroke, Edit pills, dark sky stars, copy volume, AI badges in Log a meal) go to the 6.8 visual backlog, because they are outside motion.
