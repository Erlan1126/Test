# Sately 6 · Independent product and code review

**Make Today answer “What can I manage right now?”** On a queasy morning that might mean waiting, choosing half a familiar breakfast, or saving the rest for later. A ring can show progress. The coach earns its place by helping someone decide what to do next and remembering how it went.

The strength complaint is partly out of date. This branch requires both duration and activity before saving. The real gap is that **Start strength** opens a form about the past. Keep quick logging for completed work. Spend the extra interaction on helping someone actually begin.

Reviewed `claude/project-thread-2de2bd` in Erlan1126/Test. Paths below are relative to `coach/app/www` unless prefixed with `server/` under `coach`. Line numbers refer to the reviewed source. I traced the Capacitor UI and Next.js day, summary and log routes and ran isolated Node examples against lib.js. Device behavior, production data and competitor builds were not tested. **Bug** marks a code defect, **risk** a conditional failure worth testing. Checks below are proposed acceptance criteria.

## 15 changes in priority order

### 1. Keep pill timing and food advice consistent · Bug
**lib.js focusFor (564–566), app.js today (774–779), tickPillTimer (910–918).** With 18 minutes left and gentle mode on, the helper returned “high-protein bites and steady sips” while the pill card says to wait. Even without gentle mode, only the pill card ticks, leaving the focus countdown stale. Derive both from one deadline, prioritize an active wait over food prompts and refresh on expiry and foreground. Keep prescription guidance visible. Check nausea at minute 12, then resume at minute 31. Both cards must agree without a manual refresh.

### 2. Preserve symptom history when someone feels better · Bug
**app.js today (745, 858, 881), setFeelingNow (1077–1087).** Changing the check-in deletes all matching nausea and appetite logs, sometimes fatigue too, regardless of severity or origin. “Fine” in the evening can erase severe morning nausea from the doctor report. Record the current feeling separately, timestamp it and replace only a check-in's own generated entries. Use latest feeling for current advice and daily peak for reporting. Test severe nausea → fine → reopen → export.

### 3. Stop turning rejected saves into disappearing records · Bug
**app.js send, saved, sync (69, 164–205), server/lib/http.ts body, server/lib/nutrition.ts LogInput.** A 400 on strength, weight, waist or a quick meal can produce a local success message. Replay drops the item on another 400. Separate validation from transport failures. Keep invalid drafts editable with the server message, retry transient failures using the existing client ID, and expose unresolved items in Today. Test a rejected strength payload across restart and reconnect. It must remain recoverable.

### 4. Protect the pill button from double submission · Risk
**app.js today (880), takePill, guard, server/app/api/logs/route.ts POST.** Two taps before the first response can create two client IDs. Server deduplication covers retries of one ID only. Lock by user and day through refresh, reuse the pending ID, and show “Saving…” then the recorded time with a correction action. Test two rapid taps over slow networking and a lost response. Expect one record and one reminder.

### 5. Fix the numbers clinicians receive · Bug
**lib.js doctorSummary (43–56), server/app/api/summary/route.ts GET.** Running two food days with 50 g protein each and 10 g then 0 g fiber produced “10 g/day” over two days. The helper excludes zeros but prints the protein-day count. Return a meal count per day, average over logged food days including real zeros, and label unknown nutrients separately. Verify 5 g/day in text and PDF, unchanged by a third unlogged day.

### 6. Make strength a coached session · Product
**app.js ACT, toggleStrengthNow, MOVES (778, 963–1002), lib.js focusFor (571), server/lib/nutrition.ts LogInput.** Offer “Start routine” and “Log completed workout.” Start with one movement, show the next set, allow rest, substitutions and early finish, then prefill actual minutes for confirmation. Let manual entries use 1–300 minutes. “45+” currently becomes exactly 45. Show “1 of 2 in the last 7 days” with a second-session option after recovery. The current focus rule only activates at zero. Opening or abandoning the routine earns no session.

### 7. Give every session its own identity · Bug
**app.js toggleStrengthNow (972–981), lib.js strengthThisWeek, earnedBadges, doctorSummary.** “Remove this session” loops through every strength row that day. Show individual entries with source, duration, edit and remove, plus “Add another.” Decide what earns the badge. I recommend two distinct training days for “Two strength days,” with separate session totals. Seed two same-day entries. Removing one must retain the other, and neither scenario should award two days.

### 8. Make the main action predictable · Design
**app.css button, button.big, button.ghost (106–118), app.js openSheet (495), toggleStrengthNow (990).** Every plain button inherits full-width green. The appended Cancel can look more actionable than disabled Save. Make the base neutral, opt into a filled primary treatment, and use a quiet Cancel in a consistent location. Give disabled Save a visible explanation such as “Choose time and activity.” Check strength, camera and edit sheets before and after selection. Each should have one obvious way forward.

### 9. Separate brand color from data · Design
**app.css tokens (18, 63, 70), .ring .val, .meter i, .tile .i, .bars div.hit.** Multiple nutrient tokens alias the accent and meters force it with !important. Reserve deep green for the primary action. Try indigo for protein, blue for water, ochre for fiber and graphite for idle icons on warm white. Bind the actual SVG strokes and meter fills to metric tokens. Pair completion with a check and text. Verify light and dark palettes at 4.5∶1 for normal text and 3∶1 for meaningful graphics, then check grayscale.

### 10. Put meal capture within reach · UX
**app.js today (817–853), snapMeal (1172–1181), index.html #tabs.** Setup, focus, ring, check-in, dose, goals and two tiles can precede the main meal button. A focus action sometimes duplicates it. Put a compact “Log meal” above the tab bar with safe-area padding, reserve scroll space and collapse setup into a resumable row. When focus is a meal, use that same action. Test a small iPhone with setup open and a dose due. Capture should require no scrolling and the final row must remain reachable.

### 11. Keep the displayed date and write target together · Risk
**app.js today (708–725, 866–877), easyProtein, logUsual.** Previous changes state.day immediately while the old content stays interactive. A tap on yesterday's still-loading screen can use one day's visible totals and another day's write target. Render a pending date immediately and suspend writes until its data is bound. Capture the displayed date in each handler and sheet. Test Previous → water during latency and rapid Previous → Next. No entry should land on an unseen date.

### 12. Give quick logs an immediate, reversible response · UX
**app.js today (873–877), easyProtein, logUsual, repeatSaved, removeItem.** Keep repeat taps useful for water. Show the pending increment beside the meter and an accessible “Undo last 8 oz” linked to the exact item. For food, offer portion adjustment and undo from the receipt. Reconcile pending items by client ID, including undo during replay. Verify three water taps and one undo produce +16 oz online and offline. Avoid replacing the user's scroll position.

### 13. Make first paint independent of eight weeks of history · Performance
**app.js today (712, 734, 817), history, send, server/app/api/summary/route.ts GET.** Every send invalidates history and Promise.all delays the day until summary returns. Render day totals and capture first, then hydrate streaks and patterns with generation checks. Keep unknown history distinct from zero. Coalesce refreshes and group server rows by day once instead of filtering every array per date. Delay summary by three seconds. Measure time to usable logging and requests after five taps. Logging should work throughout the delay.

### 14. Keep dialogs named after async updates · Accessibility bug
**app.js openSheet (495–501), scan results (1225–1233), sendMeal (1336–1351), seg (577), toggleStrengthNow (988–989).** Replacing panel HTML removes the heading referenced by aria-labelledby. Strength group labels also have IDs that seg never consumes. Keep a stable title node, update a content region, announce results and focus the next meaningful control. Use fieldset and legend or pass label IDs into seg. Verify VoiceOver announces the result title and both group names, then returns to the opener on dismissal.

### 15. Let larger text change the layout · Accessibility
**index.html viewport (5), app.css .seg button (443–456), app.js today (834), toggleStrengthNow.** Remove maximum-scale and user-scalable restrictions. Replace nowrap and smaller type on narrow screens with wrapping or a two-column group. Preserve the existing 44 px minimum and verify Dynamic Type in WKWebView. At 320 pt and 200% text, “Weighted walk,” the feeling choices and Save must remain readable, selectable and clear of the home indicator.

## Five features worth competing on

Against Shotsy, MeAgain, Glapp and Pep, test one promise head to head — **can someone get from “food sounds awful” to a tolerable meal and a better plan for next time?** These are differentiation hypotheses. No claim of rival feature absence is implied.

| Feature | First useful experience | How to judge it |
| --- | --- | --- |
| **1. Personal tolerance menu** | Extend usuals and cyclePattern. After eating, optionally record comfort, portion and texture. Surface “Half a cold yogurt worked twice on similar days” with sample size and a correction option. Start with user favorites when history is thin. | Compare time to a meal rated tolerable and repeat use on difficult days. |
| **2. Split my plate** | From a photo estimate, log the fraction actually eaten. Save the remainder as a linked portion for later, with “finished,” “shared” or “discarded.” Show estimated nutrients for each portion. | Two halves must sum to one original even across midnight. Track corrections and duplicate logs. |
| **3. Prepare for my next dose week** | Turn recurring difficult days into an opt-in prep plan before the next expected window. Pick two tolerated foods, scale a shopping list to small portions and schedule a prep reminder. Reconfirm after a medication change. | Compare planned foods actually used with unused purchases. Suppress predictions when evidence is sparse. |
| **4. Strength continuity coach** | Link the guided routine to Apple Health imports and a weekly function check such as how stairs felt. Recall the last comfortable movement and offer repeat, easier or rest. Show function alongside weight without inferring muscle mass. | Measure four-week return to activity and perceived usefulness, with rest days free of streak penalties. |
| **5. Bring one question to my visit** | Build on doctorSummary. Let someone select a concern, inspect aligned dose, meal and symptom timelines with missing days marked, and share a redacted one-page question with supporting observations. Keep medication decisions with the clinician. | In a mock visit, can both people identify the concern, dates and gaps in under a minute? Verify omitted fields stay out of the export. |

**Release sequence.** Fix the contradictory advice and record integrity issues first, including session deletion. Prototype the Today and strength changes together. Test them with a first-time user, a returning user with nausea and a VoiceOver user. For the first ambitious feature, start with Split my plate. It addresses early fullness in the moment and improves the portion data the tolerance menu would learn from.
