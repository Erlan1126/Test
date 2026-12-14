# Shared knowledge

Lessons that are true across every venture. Every Lead reads this when a thread starts. Add a row when a venture lesson clearly applies elsewhere (at the weekly retro, or the day it happens). Each row names where it came from. Rules: [AI team standard, section 7](../playbooks/ai-team-standard/SKILL.md#7-shared-knowledge-across-ventures).

## How we work

| ID | Rule | Came from | Where it is enforced |
| --- | --- | --- | --- |
| K1 | The thread that built something never signs it off. Review is a different thread, and for high-stakes work a different model (Codex). | Sately L3 (Dec 11); W&B QA team | `sately-release-gate`, W&B `qa-gate.js` |
| K2 | A gate result names the exact version it passed (commit hash or sha256). A changed file needs a new pass. | Sately gate; W&B QA stamps | Codemagic `require-qa-gate.sh`; W&B uploader lock |
| K3 | A rule that only lives in a thread's memory will be forgotten. Turn repeat mistakes into a test, script or gate step. | W&B gate FAILs auto-append to LESSONS.md; Sately L4-L16 | Weekly retro step 5 |
| K4 | Anything destructive or public (deleting or swapping live posts, overriding a failed gate) needs Alejandro's own typed words. A card tap is not enough. | W&B EP124 swap (Dec 12) | W&B `--qa-override` logs his words |
| K5 | Check every time-dependent tool in the users' time zone (America/New_York), not UTC. | Sately L6 | Sately gate `TZ=America/New_York` |
| K6 | Secrets, codes and keys never go to logs; logs print counts only. | Sately L15 | Sately build scripts |
| K7 | Every long-running automated job has a time limit and a retry, and a stall is reported as a warning, not as a pass or a false failure. | Sately L16; W&B weekly research when the Mac is offline | Sately iPhone check |
| K8 | Record where each pipeline really lives (which machine, which branch) in the registry and memory. Work done in the wrong place is lost or duplicated. | W&B pipeline on the Mac; Sately coding branch | Registry, project memory |
| K23 | Every recurring output (posts, builds, reports) has an owner, a daily run that checks the next 48 hours, and a separate daily ops check that confirms it. Work that runs only when someone asks will stall without anyone noticing. | W&B Mon Dec 14: 4 empty slots found by Alejandro, not by us (request-driven production, no slot check); Gary dark Dec 11-13 (no run at all) | W&B `slot-check.js` in the 10 AM daily run; daily ops check ([ops-check.md](ops-check.md)) |

## Product and design

| ID | Rule | Came from | Where it is enforced |
| --- | --- | --- | --- |
| K9 | Premium and minimal: no emoji, no mascots or cartoon buddies, one line-icon set, one accent color with a meaning. | Alejandro, Dec 10-11 (Sately L1, L2; games "childish") | `premium-design-rules` |
| K10 | Desktop browsers can't see iPhone-only problems (input zoom under 16 px, tap states, web view quirks). Test on a real iPhone Simulator before shipping. | Sately L4 | Sately iPhone check |
| K11 | Every quick control is tested with double taps and a slow network; the last tap wins. | Sately L8 | Sately gate tests |
| K12 | A check-off must mean something: effort, a visible result, a way to undo. One-tap "done" with nothing behind it feels fake. | Sately L5; games "feels made up" diagnosis | Sately tests; `premium-design-rules` |
| K13 | Store screenshots and listings are remade after every look change. | Sately L13 | Sately listing check |
| K14 | Every video ending is checked frame by frame: no cross-fade back to the opening, no torn or blended frames. | W&B EP118-124 (Dec 12) | W&B `frame-scan.js` |
| K15 | Facts in scripts are checked against sources before voice is recorded; legends are told as legends. | W&B EP127-128 Codex review | W&B `script-check.js` + Codex script review |
| K20 | Every promise in user-facing copy (limits, privacy, "free", "first", "nobody", "only") has a test or two sources that try to break it. | Sately L26, L33, L34, N3; W&B EP127 (Dec 12-13) | Sately gate "unlimited" check (L34), claims-vs-limits check (retro Dec 13); W&B `script-check.js` + Codex |
| K21 | Judge a brand asset or video at its real final size and format (home-screen icon sizes, a ~320 px social squeeze, phone playback) before anyone sees it. | Sately L22, L39 (Dec 13) | `premium-design-rules` size check |
| K22 | When a post beats the average, make more of that exact message in new formats before moving to a new topic (Rabbit Hole). | W&B rule Dec 12; Sately L29 | W&B weekly research; Sately growth review |

## Working with Alejandro

| ID | Rule | Came from |
| --- | --- | --- |
| K16 | Do the work; ask only for spending above caps, public releases, legal or payment steps and major strategy. | Dec 8 and Dec 10 decisions |
| K17 | Deliver app changes through TestFlight only; no previews, demo links or phone mockups. | Dec 10 |
| K18 | Big milestone reports beat many small updates. Lead with the outcome, under 80 words when he's been away. | Dec 10 |
| K19 | Short, smooth, memorable names. No clever or long ones. | Dec 8 |
