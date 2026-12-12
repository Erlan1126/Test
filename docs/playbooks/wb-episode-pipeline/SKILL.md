---
name: wb-episode-pipeline
description: Use for any Walter & Bruce episode work (script, voice, proof, 4K final, QA, scheduling, swapping a live post). Encodes the owner's proof-then-go rule, audio rule, 2.8 words/s density and every-frame QA.
---

# Walter & Bruce episode pipeline

Where it lives: Alejandro's Mac, `~/Desktop/Walter And Bruce` (EPxxx-prompt-for-Claude.md briefs, `*-AUDIO` folders, ANIMATION LIBRARY v2.7 with `episodes/<ep>/film.js`, STANDING-RULE-v2.3, QA tools `qa-video.sh`, `qa-voice.py`, `qa-sync.js`, `qa-frames.js`). Scheduler: `~/WalterBruceUploader`.

## The two stages (never skip)

1. **PROOF** (half-res, `node episodes/render3d.js <ep> <dir> 0.5 1`) with the real voice take and music. Then STOP and wait for Alejandro's "go".
2. **4K FINAL** (`... 2 1.5 <from s> <to s> 1 i/n`, in parts) only after "go". He hears the final with sound before any scheduling or swap.

## Script rules

- **Density**: Walter talks from frame 0 to the end, about **2.8 words per second** (72-92 words per 32 s). A brief with only 1-2 lines gets FLAGGED and a full script written for his approval first (EP123 shipped with 2 lines; he was very upset).
- Deadpan "Bruce. ..." closer. Cast tag when Walter plays a role (e.g. "WALTER AS EARLE / BRUCE AS HIS WIFE").
- January test themes and running bits live in project memory (channels-jan-test).

## Audio rule (owner standard)

- Voice = ElevenLabs "Mark - Natural Conversations" `UgBBYS2sOqTuMpoF3BR0` on `eleven_v4`, generated in the flow "Walter EP113-114 voice". Prompt style: `[pause]` between sentences, emotion tags.
- Walter's WHOLE script as ONE take. Never chop words to fit captions, never older models or scratch voices.
- Fit a take to beats by tightening pauses between sentences + `atempo` up to 1.05, then re-time captions (words.json + LINES) and re-render.
- Music audible from frame 0.
- Level the voice first, plain master gain. A master limiter wrecks `qa-voice`.

## QA (every mix, every final)

- 30 fps. Run `qa-video.sh`, `qa-voice.py`, `qa-sync.js` and `qa-frames.js` (every frame checked) on the final. Fix and re-run until clean.
- Voice word onsets within ~0.1 s of an SFX cue steal `qa-sync` onsets: move the sentence, not the cue.
- The project-files mount alters MP4 bytes: compare stream md5s. Commit limit 25 MB: split, then `cat` on the Mac.
- Small overlay fixes: re-render only the changed frames and splice with ffmpeg concat, `-c:a copy`.
- Background (`nohup`) renders die when the turn ends: render in the foreground in chunks within the 10-minute limit.

## Scheduling and live posts

- EP numbers are date slots (2/day, 7 PM + 9 PM ET) from GROWTH PLAN 26-27. Check the plan before numbering.
- `STANDING_APPROVAL.md` covers scheduling FINISHED episodes only.
- Replacing or deleting a live or scheduled post needs Alejandro's own TYPED message in the thread. Card taps and relayed notes don't count. Delete by exact ID only (`ig-delete.js`, `yt-delete.js` via Remote Control).
- Stats: vidIQ live for YouTube + IG @walter.and.bruce; "stayed to watch" only via `stats-pull.js` on the Mac (read-only).

## Review

A second reviewer (Codex or a separate Claude thread) checks the script and the proof before the owner sees them. The thread that made the episode does not approve its own work.
