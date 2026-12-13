# Spec 18: Sately Pro screens (6.9)

CSS: app.css sections 34, 34b and 34c. Pictures and a DOM reference mock are in design/review/6.9/ (reference-mock.js shows the exact markup the CSS expects).
Craft check: the taste review scored it 7.5 and Codex scored it 7.5 (codex-69.md is on the Mac). Every MUST below is fixed in the design. The items marked Coding need markup or logic changes.

## Paywall (showPaywall page 2 and every Pro entry)
1. Sheet bar with a round X close button (44pt) at the top. Swipe to dismiss stays on. Remove the bottom "Not now"/"Close" text button.
2. Optional `div.limit-why` above the h1, only when opened from a limit. It holds one honest sentence plus `button.link` "Type this meal instead", which closes the paywall and opens typed entry with the meal context kept. Say when the limit resets if it does.
3. `h1` "Plan your week with Sately Pro" (left-aligned). Drop the old muted subtitle.
4. `ul.pro-list`, each item `li > svg.i(check) + span`, in this order:
   - A Monday review of your past week
   - A meal plan for the days after your shot
   - A coach that remembers your preferences
   - Photo estimates with portion ranges
   
   Then `p.small.muted` "Includes up to 20 coach chats a day."
5. Plan cards, with the price as the biggest pricing element (App Store 3.1.2):
   - Order: `b` plan name, then `span` price written as `$49.99<i> / year</i>`, then `small` monthly equivalent, then `em` "Save 58%" (now inside the card, not a floating badge).
   - Round the monthly equivalent normally: $4.17, not $4.16. money() currently floors it, so prefer pricePerMonthString.
6. `p.pro-free` (check icon) "Tracking, export and safety stay free."
7. Show the timeline ONLY when the yearly plan is picked AND Apple says this person is trial-eligible:
   - "Today: Start your free trial"
   - "<real end date, e.g. Dec 21>: $49.99 a year unless you cancel at least 24 hours before."
   - Remove "Nothing due today" (the CSS also hides .nopay).
8. Button `#pw-buy`, which stays on screen while the sheet scrolls (CSS handles this):
   - Eligible yearly: "Start 7 days free", with "Then $49.99 a year. Renews automatically." directly under it.
   - Ineligible yearly: "Subscribe for $49.99 a year", with "Billed today. Renews every year."
   - Monthly: "Subscribe for $9.99 a month", with "Billed today. Renews every month." No trial wording anywhere.
   - Use "7 days" everywhere, never "1 week".
9. From setup only: `button.ghost#pw-free` "Continue free", right under the purchase line.
10. "Restore purchase" link, then the full App Store 3.1.2 legal text (QA store check, a7b9925). It must keep three facts: auto-renewal, cancel at least 24 hours before the period ends, and trial conversion. "Payment is charged to your Apple ID when you confirm, or when the free trial ends. The subscription renews automatically at the same price each period unless you cancel at least 24 hours before the end of the period, in Settings, your name, Subscriptions. When the free trial ends (yearly plan, eligible new subscribers), the paid subscription starts." Then Terms of Use · Privacy Policy, then "Sately's coach is AI, not a medical professional." Never shorten it below those three facts.
11. Never open on app launch.

## Today, Pro user
`section.card.shotplan` sits after the Monday note, on days 2 to 4 of the shot week. It holds:
- `.eyebrow` "Shot week"
- `h3` "Day N of your shot week"
- `p.small`, one line
- `ul.sw-ideas li > span + b`: give the food with a real portion ("Greek yogurt with honey, ¾ cup" / "16 g"), using verified values and the person's saved likes first
- `button#sw-ask` "More meal ideas"

A Pro user must ALWAYS see the full Monday note. Never show a locked note to Pro (Codex M5).

## Today, free user (one quiet Pro per card, Codex S4)
- `.card.note.locked` and `.shotplan.locked` each get role=button and open the paywall on tap. The CSS puts the plain word "Pro" at the right of the eyebrow.
- Body is one line plus a chevron: `p.note-lock > span + svg.i(chevron-right)`.
  - Note: "Read your weekly review and plan ahead."
  - Shot week: `p.small > span + chevron`, "See meal ideas for today."
- No See Pro buttons, and no "with Pro" in the body text.
- General safety lines (the gentle line, fluids, "Call your doctor") and the day count stay free.

## Food preferences, free user
- Lede: "Your saved preferences stay here, and you can remove them anytime. With Pro, you can add more and your coach uses them in meal ideas."
- Chips stay removable. Add an undo toast after a removal.
- Hide the add inputs and Clear all.
- Show the saved note as `p.cm-note-ro` text instead of a textarea.
- `button.small#cm-pro`: plus icon, "Add preferences", then `span.pro-word` "Pro". It opens the paywall.

## Accessibility (Codex M6, QA to verify)
- Every tap target is 44pt: chip remove buttons, the locked cards, the plan cards and the X.
- Plan cards use role=radio with the label "Yearly, $49.99 a year, selected".
- Chips get labels like "Remove Greek yogurt".
- At big type, stack the plan cards (html[data-big-type] .plans{grid-template-columns:1fr}).
- The last Today row scrolls fully clear of the tab bar.
