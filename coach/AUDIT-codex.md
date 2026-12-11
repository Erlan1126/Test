# Codex audit of Sately

Reviewed commit [`9de2b154b4848c800a430e621afff63282606d0b`](https://github.com/Erlan1126/Test/commit/9de2b154b4848c800a430e621afff63282606d0b) on `claude/project-thread-2de2bd`. File and line references are relative to the repository at that commit.

Reviewed the Capacitor web app, Next.js API routes and AI prompts, database schema, privacy and terms pages, and relevant native plugin contracts. All 31 app tests, 7 server tests, and the server typecheck passed. Targeted local checks reproduced the pure-helper examples identified below. Other reproductions are source-traced and intended for test accounts, mocked requests, or StoreKit sandbox. Native iPhone behavior, production configuration, provider retention settings, and App Store Connect metadata were outside this verification.

## Critical

### 1. Offline records can appear in and upload to a different account

**Where** · `coach/app/www/app.js:77–109, 383–390, 486–490, 1174–1186`.

**Impact** · The outbox is a device-wide list. Entries carry no owner, sign-out leaves them in memory and storage, and both the day view and the sync loop use them with the current login. Meals, weights, doses and symptoms can cross account boundaries and become permanent records on the server.

**Reproduce** · Using two test accounts on the same installation, load Today in A, disable networking, and use an easy-protein shortcut. Sign out, reconnect, and sign in as B. The pending meal appears in B's Today view. Relaunch while signed in as B and inspect its server-backed history after sync.

**Fix** · Bind and persist each queue under the authenticated user ID. Resolve the session owner before displaying or syncing the queue, capture that owner and session for the whole operation, and discard results if the session changes. Quarantine legacy entries whose owner cannot be established. Clear in-memory account state on every transition.

## High

### 2. HealthKit preferences and locally stored health details cross accounts

**Where** · `coach/app/www/app.js:123–130, 248–288, 479–490, 541–546, 1163–1186`; `coach/server/app/privacy/page.tsx:17–26`.

**Impact** · B inherits A's HealthKit switch and import markers, usual meals, and local maintenance settings. The iOS Health grant is app-wide. Once the import interval expires, a launch under B can send device weights and workouts to B without a new in-app opt-in. Dose labels also survive local account deletion in `shots`. Pending notifications and generated CSV cache files have no account cleanup at `app.js:228–245, 633–640, 1094–1107, 1163–1168`. This creates privacy and deletion risks under 5.1.1 and sensitive-data risks under 5.1.3.

**Reproduce** · On a test iPhone, connect Apple Health in A and save a usual. Sign out and sign in as B. Check the switch and usuals, then relaunch after the hourly throttle with an eligible new sample. For deletion, inspect Sately Preferences and pending notifications on a test build after deleting A.

**Fix** · Scope preferences and generated files to the account. Require HealthKit sync opt-in per account, cancel stale notifications, and stop in-flight imports on account changes or opt-out. Purge the account's preference keys and export cache on deletion. Explain which records remain in Apple Health, how to remove them, and what revocation changes.

### 3. AI receives personal data without a specific disclosure and opt-in

**Where** · `coach/app/www/app.js:373–380, 793–805, 919–930, 973–980`; `coach/server/app/api/meals/route.ts:30–38`; `coach/server/app/api/ideas/route.ts:18–23`; `coach/server/lib/ai.ts:42–49, 60–75`; `coach/server/app/privacy/page.tsx:15–22`.

**Impact** · The signup agreement and system photo permission are the only disclosures before the app forwards photos or descriptions. Meal ideas also send symptom names and ratings plus derived nutrition goals to Anthropic. The policy describes photo processing and says health logs are never shared, while the ideas prompt carries symptom history for the selected day. The policy's provider retention claim needs confirmation against the production agreement. This is a review risk under 5.1.1(i)–(ii) and 5.1.2(i).

**Reproduce** · In a fresh test account, log a symptom and select What to eat. Inspect the outbound prompt using a stub Anthropic client. Repeat with a typed meal and a test photo. No screen names the recipient and the specific data before sending.

**Fix** · Explain the recipient, purpose, data and retention before first use and obtain explicit, revocable permission. Enforce consent and minimize data on the server. Keep free manual tracking available if declined. Align the policy with actual processor handling and verify retention and deletion terms.

### 4. Pills and injections become interchangeable in the log

**Where** · `coach/app/www/app.js:229–235, 477–479, 522–525, 553–557, 616–636, 1029–1032, 1069–1070`; `coach/app/www/lib.js:260–274`; `coach/server/app/api/me/route.ts:23–25`; `coach/server/app/api/summary/route.ts:19–21`.

**Impact** · Both routes use kind `shot`. After a switch, a real injection can mark the pill as taken and hide its action. A pill can mark an injection as logged, start a “shot week,” influence the 7-day reminder, and feed the symptom-cycle analysis. Historical rows use the current medication to pick their icon.

**Reproduce** · Log a pill, then change medication to an injection in Me on the same date. Today says “Shot logged” and hides Log shot. Reverse the order on another date and observe “Taken” under Today's pill. Include pill entries in history and check the shot cycle after changing back.

**Fix** · Store administration form and medication on every dose event, with a pill event type distinct from injections. Migrate explicit legacy pill labels, serve separate histories and use matching events for Today, reminders and summaries. Add same-day medication-switch cases.

### 5. The drug-level chart models unknown units and different drugs as comparable doses

**Where** · `coach/app/www/lib.js:223–253`; `coach/app/www/app.js:332–335, 1000–1014, 1029–1032, 1059–1062`; `coach/server/app/api/me/route.ts:23–25`.

**Impact** · The first number in free text is treated as a comparable dose. Missing doses become 1, `.5 mg` becomes 5, and syringe units are treated on the same scale as milligrams. All injection history is modeled using the user's current drug and a fixed absorption curve, including a six-day fallback for Other. The UI claims a published half-life while the chart can visibly imply a different exposure pattern. The caveat is present, but the inputs cannot support this forecast under 1.4.1 scrutiny.

**Reproduce** · Locally, `doseNumber(".5 mg")` returns 5 and `doseNumber("20 units")` returns 20. With test records, log semaglutide, change to tirzepatide, and open Progress. The old dose contributes to the new drug's curve. Select Other and the curve can still appear.

**Fix** · Prefer a dose and symptom timeline until the methodology is validated. If the curve ships, record drug, formulation, timestamp and validated comparable dose at entry. Omit unknown or incompatible inputs, remove the generic fallback, and disclose sources, assumptions and limitations at the chart.

### 6. Medication prompts can override the context of a missed or changed prescription schedule

**Where** · `coach/app/www/app.js:225–245, 616–642, 742–755`; `coach/app/www/lib.js:35–37, 92–102, 139–150`.

**Impact** · Injection reminders are inferred from the last log plus seven days, including Other and tapering, while missing or old records can trigger “Is today shot day?” Prior dose and a guessed injection site are prefilled in a historical record. The oral timer promises a notification even if permissions are off, and its copy omits the wait before other oral medicines for oral semaglutide. These are medication-safety and 1.4.1 review risks.

**Reproduce** · Set Other or Tapering, log a shot, and inspect the inferred next-dose reminder. Open Log shot on a past day and inspect the prefilled dose and site. For Wegovy pill or Rybelsus, decline notifications, log an entry and read the running timer.

**Fix** · Let people set reminders from their prescribed schedule and write neutral check-in copy. Require confirmation of the actual dose and site, especially for backdated records. Verify instructions against each applicable label, defer to the prescriber, and promise a timer alert only after successful scheduling.

### 7. The paywall advertises a free week regardless of StoreKit eligibility or product period

**Where** · `coach/app/www/app.js:167–201, 243–245, 582, 1114–1116`; `coach/server/app/api/meals/route.ts:31`; `coach/server/app/api/ideas/route.ts:17`.

**Impact** · The trial timeline renders before the offer loads, and the purchase button treats the existence of a zero-price intro offer as proof of eligibility. The fallback can choose an arbitrary package while describing a monthly charge. Day 5 and 7 copy and the notification are fixed even if the offer is absent or a different duration. A returning customer can expect a trial and face an immediate charge in StoreKit. This is a 3.1.2(c) review risk.

**Reproduce** · In StoreKit sandbox, use an Apple ID that previously redeemed an intro offer. Open the paywall and compare its promise with the purchase sheet. Repeat with no intro offer or with an annual-only offering in a test configuration.

**Fix** · Use a known product or render its actual billing period, localized price and eligible offer. Show a neutral purchase CTA when eligibility is unknown. Derive reminders from the confirmed transaction and expiration, and describe photo checks, typed checks and ideas accurately at entry points.

### 8. Concurrent AI requests overrun the free allowance

**Where** · `coach/server/lib/subscription.ts:38–48`; `coach/server/app/api/meals/route.ts:30–37`; `coach/server/app/api/ideas/route.ts:16–22`; `coach/server/app/api/auth/signup/route.ts:14–19`.

**Impact** · Both AI routes read the remaining quota before the provider call and decrement later. Concurrent requests can both consume the last check, and the clamped counter hides the extra use. Rejected non-food analyses still incur provider cost without a debit. The API has no independent rate or concurrency limits in the reviewed routes.

**Reproduce** · In an integration test with a stub AI provider and one check remaining, overlap one meal check and one ideas request. Both can succeed. Also verify that a non-food response reaches the provider with the counter unchanged.

**Fix** · Reserve quota atomically before AI work and finalize or refund according to a defined policy. Make reservations idempotent, and independently rate-limit signup and AI calls, including non-food attempts.

### 9. Older requests can overwrite the selected tab, date or signed-out screen

**Where** · `coach/app/www/app.js:486–499, 511–523, 595–610, 927–946, 1021–1040`.

**Impact** · Today and Progress commit to the shared screen after awaiting network calls. An old Today response can supply the rows for a new date while handlers use the new `state.day`. A late response after logout can also replace Welcome with an error or reach `state.me.access` when `state.me` is null. Completing meal analysis calls Today even after the user navigates elsewhere.

**Reproduce** · In a network-stubbed run, delay Today, tap Progress or Me, then release Today. Repeat with two date changes and release the older response last. Compare the headline and visible rows. With Today pending, log out through Me and release the response.

**Fix** · Tie each screen request to a session, route and date generation, then discard stale results. Bind action handlers to the date and rows actually rendered. Keep mutation completion from forcing navigation.

## Medium

### 10. Offline replay duplicates logs and can strand rejected writes

**Where** · `coach/app/www/app.js:75–103, 511–517, 1174–1186`; `coach/server/app/api/logs/route.ts:7–11`; `coach/server/app/api/meals/route.ts:23–28`.

**Impact** · A lost response after commit makes the client queue a second insert. Overlapping sync runs can replay the same queue entries. Quick-meal and selected log 400s are treated as retryable indefinitely. The user receives a “saved” message for some entries the server will never accept. Today also requires a fresh response, so an offline save can immediately leave the user at Try again.

**Reproduce** · In a test proxy, let a water POST commit and drop the response. Relaunch with connectivity and see two 8-oz records. Separately, simulate a validation 400 for a quick meal and check that it stays pending through retries.

**Fix** · Persist per-operation IDs and enforce uniqueness per account server-side. Serialize replay and classify permanent failures with visible recovery. Keep an account-scoped cached day so queued entries are visible offline, and sync once authenticated on login and after reconnect.

### 11. HealthKit strength credit includes workouts that may contain no strength training

**Where** · `coach/app/www/lib.js:384–386, 402–409`; `coach/app/www/app.js:278–281, 576–577, 670–674`.

**Impact** · Every HIIT, boot camp, barre and cross-training entry counts as a strength session, regardless of its content. Users can reach the “Muscle shield” target with aerobic workouts. Tapping the completed strength tile deletes imported Sately rows for that day with no confirmation or distinction from manually logged workouts.

**Reproduce** · Feed two cardio-only HIIT workouts on different dates to the Health import helper or use equivalent test-device data. Check the weekly badge, then tap the completed tile on an imported date.

**Fix** · Auto-credit unambiguous resistance types and let users classify mixed sessions. Identify imported sessions and provide explicit removal or exclusion controls.

### 12. Barcode estimates silently turn unknown nutrients into zero

**Where** · `coach/app/www/lib.js:440–460`; `coach/app/www/app.js:842–866`.

**Impact** · If any serving-level value is present, the code ignores per-100-g values for missing nutrients. It converts missing data to zero and can undercount the primary protein metric. The log also silently caps large totals below the values shown on the confirmation screen.

**Reproduce** · The local helper returns 0 g protein for a product with `serving_quantity: 50`, `energy-kcal_serving: 120`, and `proteins_100g: 20`. A confirmed 50-g serving should yield 10 g. In the scanner test UI, increase a high-protein item's count above 300 g protein and compare preview to log.

**Fix** · Choose the source per nutrient and convert only with a known compatible serving unit. Label missing values and allow correction before saving. Keep the accepted limits and shown totals consistent.

### 13. Doctor summary can omit relevant records and misstate the reporting window

**Where** · `coach/app/www/lib.js:42–60`; `coach/app/www/app.js:1025–1033, 1080–1085`.

**Impact** · A strength-only or weight-only period can say “No days logged,” bypassing the code that reports both. Food, water and symptom entries all contribute to the same denominator, so a symptom-only day reads as zero intake. The four-week summary also uses an all-history weight change and a longer symptom-pattern window without distinguishing their periods.

**Reproduce** · Locally call `doctorSummary` with a single strength day and zero protein, water, symptoms and shots. Add a protein day and a symptom-only day to see the average drop. In the UI, open the four-week summary with a weight logged months earlier.

**Fix** · Include any recorded category in the summary, calculate per-metric averages over observed days with counts, and limit each metric to the stated period or label its separate date range. Describe AI, manual and label-derived nutrition accurately.

### 14. Symptom history infers symptom-free days from missing check-ins

**Where** · `coach/app/www/app.js:533, 565, 729–735`; `coach/app/www/lib.js:260–274`; `coach/server/app/api/summary/route.ts:13–21`.

**Impact** · Logging food or water selects “Great” even without a check-in. “Great” deletes two symptom types but leaves no positive observation. Cycle analysis counts every calendar day in its denominator, so missed check-ins are treated as absence of symptoms. The range formatter also fills gaps between nonconsecutive rough days.

**Reproduce** · Log water as the first entry and inspect the selected face. In a test history, enter symptoms on cycle days 2, 4 and 6 in multiple weeks and leave intervening days blank. Inspect the text “days 2 to 6” and compare it to the actual days.

**Fix** · Persist an explicit feeling observation separate from symptom ratings. Treat unobserved days as unknown, require evidence from multiple observed cycles, and list the actual cycle days.

### 15. Browser photo decode failure hangs, and a late account refresh can hide a successful meal save

**Where** · `coach/app/www/app.js:793–796, 898–915, 927–946`.

**Impact** · The file picker promise never settles if its async callback encounters a decode error or FileReader fails. In both web and native flows, after a meal has been inserted and the result drawn, a failed `/me` refresh replaces the result with an error. Retrying can create a second meal and spend another AI check.

**Reproduce** · Select a corrupt image in the web app. In a separate stubbed run, return success from the meal POST and then fail only the follow-up `/me` request. Check that the meal exists even though the result shows an error.

**Fix** · Settle the picker on cancellation, read error and decode error, and show an actionable message. Keep the successful result visible, retry the account refresh separately and use an idempotent meal submission ID.

### 16. Login lacks throttling and bearer tokens persist in general-purpose preferences

**Where** · `coach/server/app/api/auth/login/route.ts:7–14`; `coach/server/lib/crypto.ts:4–15`; `coach/server/lib/auth.ts:6,14–17`; `coach/app/www/app.js:25–30, 383–389, 486–490`.

**Impact** · No application-layer throttle protects password retries or the synchronous scrypt path. One valid bearer token lasts 180 days and is stored in iOS Preferences or web localStorage. Offline sign-out clears the local copy while server revocation can fail silently.

**Reproduce** · In a test environment, verify repeated invalid sign-ins never return a throttling response. Inspect where a test login token is stored and verify a simulated failed logout leaves the session row active.

**Fix** · Apply per-account and per-origin throttling and use asynchronous password verification with bounded work. Use Keychain on iOS and a secure session design for the web. Shorten and rotate sessions and define server revocation behavior for offline logout.

### 17. Dialogs lack accessible focus behavior, and filled water buttons announce the opposite action

**Where** · `coach/app/www/app.js:339–346, 494–499, 574, 602, 919–924`; `coach/app/www/index.html:15–21`; `coach/app/www/app.css:104–109`.

**Impact** · The sheet overlay does not move and contain focus, make the background inert, give the dialog a name, or restore focus. Keyboard users can reach background controls. The entire main view is a live region, so rerenders can produce verbose announcements. Every water drop says “Add 8 ounces,” including full drops wired to delete a record.

**Reproduce** · With a hardware keyboard, open the shot or paywall sheet and tab through it. Check focus on opening and after close. With VoiceOver, log water and activate a filled drop announced as adding water.

**Fix** · Use a labelled modal with initial focus, Escape dismissal, inert background, and focus restoration. Keep announcements in a scoped status region. Expose the current navigation item and use distinct, accurately named add and undo actions.

### 18. Primary buttons fail text contrast in both themes

**Where** · `coach/app/www/app.css:4–6, 17–23, 199–206`; `coach/app/www/app.js:186, 580`.

**Impact** · White text on the purple button background measures 4.35:1 in light mode and 2.94:1 in dark mode, below WCAG AA's 4.5:1 for normal text. Dark mode also falls below the 3:1 threshold for large text.

**Reproduce** · Calculate contrast for white against `#7c5cff` and `#9b84ff`, or sample the paywall CTA in each theme.

**Fix** · Choose a foreground and background pair meeting at least 4.5:1 in both themes and verify the pressed and disabled states.

## Low

### 19. Impossible calendar dates pass API validation

**Where** · `coach/server/lib/nutrition.ts:4, 49–54`; `coach/server/app/api/day/route.ts:9–14`; `coach/server/app/api/summary/route.ts:11–18`.

**Impact** · JavaScript normalizes some invalid calendar dates, while PostgreSQL rejects them. A caller can receive a generic 500 instead of the intended validation error.

**Reproduce** · Locally, parsing `2026-02-30T00:00:00Z` produces March 2. Pass the date through the shared schema and confirm the day query fails against test PostgreSQL.

**Fix** · Validate year, month and date by round-tripping to the exact input and reject unsupported years. Return a 400 before querying.

### 20. Protein guidance can disagree with its own math and overstate what it measures

**Where** · `coach/app/www/app.js:325–330, 417–424, 709–712, 935–941`; `coach/app/www/lib.js:175–186`.

**Impact** · Setup describes the unbounded formula even when the 80–120 g clamp determines the result. A custom 300 g goal still yields “about 35 g a meal” with an assumed four eating times. Copy equates lean mass with muscle and implies logging can guarantee muscle preservation. The photo result labels a meal “Gentle on a GLP-1 stomach” without making the individual uncertainty clear next to the result.

**Reproduce** · Enter a 100-lb goal and compare 80 g shown with the quoted formula's roughly 64 g. Enter 300 g as the daily target and reopen the protein explanation. Read a test photo result marked gentle.

**Fix** · Describe rounding and bounds where the suggestion appears. Make the meal calculation consistent with the chosen target or remove it for unsupported targets. Use “lean mass” when citing lean-mass findings, qualify individual tolerance and muscle claims, and label nutrient numbers as estimates at the result.

### 21. Past-day logging and rolling weight ranges use misleading dates

**Where** · `coach/app/www/app.js:619–629, 679–693, 1049–1052`; `coach/app/www/lib.js:192–199`.

**Impact** · The pill card says “Today's pill” on a past day; its timer can render today's countdown into that historical view. Weigh-in always writes today's date even when launched from a past day. The maintenance range counts back from the last weigh-in, so a months-old measurement can contribute to the display's “last 4 weeks.”

**Reproduce** · Log a timed pill today, navigate to yesterday and inspect the card. Open Weigh in there and check the saved date. Open maintenance Progress in a test account with only old weights and inspect the time label.

**Fix** · Show the active date in logging forms and bind each write to an explicit date. Restrict the live timer to Today. Anchor rolling windows to the current local day and show the most recent observation date.

## App Review references

- Medical accuracy and methodology, 1.4.1. [Physical harm](https://developer.apple.com/app-store/review/guidelines/#physical-harm)
- Privacy policy, consent and deletion, 5.1.1; third-party AI disclosure and permission, 5.1.2(i); health data restrictions, 5.1.3. [Privacy guidelines](https://developer.apple.com/app-store/review/guidelines/#privacy)
- Subscription information before purchase, 3.1.2(c). [Payments guidelines](https://developer.apple.com/app-store/review/guidelines/#payments)
