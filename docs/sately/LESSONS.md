# Sately lessons

How the Sately teams get smarter instead of repeating mistakes. **Every thread (Coding, Design, QA,
Platform & AI, Marketing) reads this file before starting work on Sately.**

## The loop

1. **Log it the day it happens.** Every QA fail, bug that slipped to TestFlight, App Store or Beta App
   Review rejection, design note from Alejandro, and post or metric result gets one line below, with
   what changed because of it. Whoever hit it writes it (QA writes gate fails and slipped bugs, Design
   writes Alejandro's design notes, Marketing writes post and metric results, Coding writes App Store
   rejections). No line without a change: "noted" isn't a change; a test, a rule, a script or a
   decision is.
2. **Apply it.** Every release brief (the candidate message to Design + QA, and its entry in
   `coach/app/RELEASES.md`) starts with `Lessons applied: L4, L9` (the lessons this release used or
   was checked against) or `Lessons applied: none new`. The QA gate (`coach/qa/api/lessons.test.mjs`) fails any release after 6.3 without that line,
   or one that names a lesson not in this file.
3. **Count it.** At each QA PASS, QA adds 1 to "Held" for every lesson whose fix was in that release
   and didn't repeat. A repeat resets it to 0 and gets a new line saying why the fix wasn't enough.
4. **Promote it.** A lesson that holds for **3 releases** moves into the standing playbook:
   `docs/playbooks/sately-release-gate` (process, testing, release) or
   `docs/playbooks/premium-design-rules` (look and feel). Mark it "promoted" here and keep the line.

Kinds: **QA fail** (caught by the gate) · **Slipped** (reached TestFlight or Alejandro) · **Review**
(Apple) · **Design** (Alejandro's design note) · **Metric** (post or product result) · **Process**
(how we work).

## Lessons

| ID | Date | Kind | What happened | What changed because of it | Held | Status |
| --- | --- | --- | --- | --- | --- | --- |
| L1 | Dec 10 | Design | Alejandro: v1 "looks like MyFitnessPal", "too simple and boring". | Bold identity pass, then the Sately 4 minimal redesign. | 3+ | promoted (premium-design-rules) |
| L2 | Dec 11 | Design | Alejandro: our apps look "childish". | No emoji, no mascots, one line-icon set, one accent with meaning. | 3+ | promoted (premium-design-rules) |
| L3 | Dec 11 | Process | The same AI built and checked its own work. | Separate Design and QA teams; no TestFlight without Design sign-off + green QA gate on the exact commit. | 3+ | promoted (sately-release-gate) |
| L4 | Dec 12 | Slipped | iPhone zoomed in on fields and couldn't zoom back: text followed the iPhone text size, so fields fell under 16 px at small sizes. Desktop tests couldn't see it. | Fields `max(16px,1rem)`, `maximum-scale=1`; `e2e/zoom.spec.ts` at 14/17 px; real iPhone Simulator check (16e, XS/L/AX5 text) in the gate, with a self-test that puts the bug back. | 2 | active |
| L5 | Dec 12 | Design | Alejandro: strength "check" with one tap and no effort feels useless. | A check-off must mean something: strength needs type + minutes, shows what was logged, can be removed; undo on quick logs. Tests in `sately6.spec.ts`. | 2 | active |
| L6 | Dec 12 | Process | Gate failed 8 tests between midnight and 5 AM UTC: Node helpers worked out "today" in UTC, the phones in New York time. | `TZ=America/New_York` in the gate config and workflow. | 3 | promote next |
| L7 | Dec 12 | QA fail | Photo estimate "Bigger": server updated, Today kept the old number until a redraw. | Any change made from a sheet redraws what's behind it; test checks Today after the sheet closes. | 2 | active |
| L8 | Dec 12 | Slipped | Fast taps on the check-in (Queasy then Rough) left nausea behind: the app looked up old entries in stale screen data. Then a tap during a save was dropped. | Delete by saved ids; last tap wins (queued, not dropped). Tests hold the network to force the race. Rule: test every quick control with double taps and slow networks. | 2 | active |
| L9 | Dec 12 | QA fail | The floating Log meal button covered "+ 8 oz", the feeling radios and the Easy protein tiles. | Moved into the tab bar row; gate test scrolls Today and fails if it covers any control or tab. | 1 | active |
| L10 | Dec 12 | QA fail | The new tab-bar Log meal was `aria-hidden`: VoiceOver users couldn't log a meal from Progress or You. Before that, its label "Log a meal" didn't match the visible "Log meal". | Every primary control must be reachable by VoiceOver and its name must contain its visible text; axe + layout audit on every screen. | 1 | active |
| L11 | Dec 12 | Review | Beta App Review submission refused: no review contact in App Store Connect. | `testflight-beta.py` reads the review contact from Codemagic env; checked before submitting. | 1 | active |
| L12 | Dec 12 | Process | Trigger builds sat 40 min and failed: a yaml-only trigger commit never ran the gate. | Trigger commits also touch `coach/` (RELEASES.md); nothing pushed until the build is past the gate step. | 2 | active |
| L13 | Dec 12 | QA fail | Store screenshots still showed the old look after a redesign. | Listing check compares screenshot and design dates; screenshots remade from the gate's store-shots run after every look change. | 2 | active |
| L14 | Dec 12 | QA fail | Nightly backup skipped the new coach memory and coach note tables; restore was never tested. | New tables join `lib/backup.ts` TABLES; a real backup-and-restore test runs in every gate. | 1 | active |
| L15 | Dec 12 | QA fail | Gift-code script printed 500 one-time codes (each a free year) into the build log. | Secrets and codes go to build artifacts, logs print counts only. | 1 | active |
| L16 | Dec 12 | Process | The new Mac simulator job hung and posted a false release-gate failure twice. | Time limits on every simulator call, one phone instead of two, a retry with fresh simulator + safaridriver; a stalled simulator is a warning, real app problems still block. | 0 | active |
| L17 | Dec 12 | Design | Alejandro: the app is "all green". Green was on 40+ elements (buttons, links, tabs, pills, meters). | Actions are ink (black/white), green only for progress data (ring, charts, done ticks), fiber violet and water blue as bar-only hues; spec 09 §1 role table; widget numbers ink too. Rule: a screen shows green in at most 1 to 2 places. | 2 | active |
| L18 | Dec 12 | Design | Alejandro: the buttons "still feel off". iOS WebKit doesn't reliably fire `:active`, and we had removed the tap highlight, so taps showed nothing. | `.is-pressed` set on pointerdown in app.js + per-family press colours (`--press-bg`) that win over component backgrounds; one primary per screen, capsules. Design review dispatches pointerdown on 7 control families and fails if any background doesn't change. | 1 | active |
| L19 | Dec 12 | Process | The iPhone check still stalled on 1 of 2 runs after L16: the Mac used Xcode 16.4 tools to drive an iOS 26.2 simulator, a hung Safari session was retried instead of replaced, and the retry ran against a wedged simulator service. | The check runs the newest iPhone runtime the runner's Xcode supports (switching to Xcode 26 broke safaridriver); a hung session gets a rebooted simulator; the retry restarts CoreSimulatorService. Rule: tools must match the OS they test. | 0 | active |
| L20 | Dec 13 | Design | Alejandro didn't like the logo (green ring on near-black) and wants it "user friendly and welcoming". | Three directions on a card; he picked "Morning S", then rejected it live (L22); after more rounds of pictures he picked "Golden hour", polished (a bowl in front of a sunrise, plum-to-peach sky). App icon, `#i-mark`, Today mark and profile photo use it. Brand options are always shown to him as pictures before anything is applied. Rule: brand marks are warm and open (light ground, one friendly letterform), never a cold abstract shape on black. Spec 12. | 1 | active |
| L21 | Dec 13 | Design | Alejandro: Today needs "something unique" and a welcome back, "not just the welcome back, some sort of design around it or under it". | Today opens with a sky band: a soft time-of-day gradient with the icon's sun travelling across the day, the brand mark beside "Today", a greeting with the first name ("Welcome back" after 20 h away) and one line that matters (shot-week day, yesterday's protein). No animation under Reduce Motion, plain on past days. Spec 12. | 1 | active |
| L22 | Dec 13 | Design | Alejandro saw Morning S on the new profiles: "doesn't look premium, also looks blurry". Causes: the PNG was rasterised by headless Chromium (faceted curves), a 320 px JPEG was uploaded to IG/TikTok, and the S was two stacked rings with a kink and a loose dot. | Redrawn as a custom S on a Bezier spine, 88 px stroke on 1024, flat colour, dot sized and spaced to the stroke; every size rendered natively from vector with resvg (no resampling, no Chromium); a separate small-size file. Rule: no brand asset ships or goes to Alejandro without (1) a size check at 1024, 180, 110 circle and 60, (2) full-res PNG handed over with the upload size named, (3) an independent taste review that says "premium", (4) for social avatars, a separate flat, hard-edged version checked after a simulated ~320 px JPEG squeeze (Dec 13: the polished icon still looked blurry on Instagram). | 1 | active |
| L23 | Dec 13 | Design | Alejandro, after L17 had already cut green to progress data only: "what about all that green on the app"; he wants it "user friendly and welcoming and minimalistic", researched. One leftover accent colour that clashed with the new brand still read as "all green". | Palette now follows the brand (Golden hour): warm off-white base, warm charcoal ink, sunrise amber for progress only, green removed everywhere including the widget; warmer empty states with one next step; spec 13 with sources. Rule: when the brand changes, re-derive the UI accent from it the same day, and show him before/after screenshots before building. | 1 | active |
| L24 | Dec 13 | Design | Alejandro: "make the name logo and needs to match the style of the logo design". | Three wordmarks shown as pictures first (soft serif, round sans, quiet caps), each with the icon in light and dark and at real small size. He picked the soft serif. The gradient-letter version was dropped after an independent review called it "startup, not premium". Then "polish it and make it better": finer cut, spacing by eye, plum ink from the icon; then 3 signature details, and he picked an amber sun full stop (the linked "te" looked off to him). Rule: brand colour lives in the icon plus one small sun accent, letters stay in one ink, outlined to paths. When he says "polish", show a visible signature detail, not only invisible spacing tweaks. Spec 15. | 0 | active |
| L25 | Dec 13 | QA fail | Polish audit: a failed AI meal check was a dead end (only Close; typed words and photo lost), and "Check it" did nothing with an empty box. | Try again (same words or photo), Edit words, Enter numbers instead; Check it disabled until there's text. Rule: every error state offers a way forward and keeps what the user gave. Tests in `sately65-polish.spec.ts`. | 0 | active |
| L26 | Dec 13 | QA fail | The AI consent screen promised free "typing numbers yourself", but no such path existed: after 3 free checks or "Not now" a free user couldn't log a normal meal. | Enter numbers (name + protein, no AI, offline-safe) from Log meal, consent, Describe and the failure sheet. Rule: every promise in app copy has a test that uses it. | 0 | active |
| L27 | Dec 13 | QA fail | Protein left, the reason people open Today, started about 1000 px down on SE; protein showed twice, strength three times, meals at the bottom; new users saw 14 rows of 0 g on Progress. | Band line always says protein left; spec 14 order (band, ring, meals); Progress starts at signup with one empty state. Gate checks ring above the fold at 375x667 and Meals within one scroll. Rule: measure the core job's taps and scroll on SE before every release. | 0 | active |

## Promoted

When a lesson is promoted, copy its rule (one or two lines, written as a rule) into the playbook and add
the lesson ID in brackets, so the playbook says where each rule came from.
