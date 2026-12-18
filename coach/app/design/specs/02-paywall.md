# 02 Plan summary and paywall (`showPaywall`)

## Page 1 (only after setup): "Your plan"

Sheet. Top: 56px accent-soft circle with `i-check-circle` (lg). h1 centered **Your plan is ready**.
`.plan` list, each row: 36px accent-soft rounded square with an icon, then `<p><strong>Title</strong>Detail</p>`:

| Icon | Title | Detail |
|---|---|---|
| `target` | 110 g of protein a day | About 37 g a meal, to protect your muscle |
| `syringe` / `pill` | Your shot week / Your daily pill | Site rotation and the days that tend to be harder / With the 30-minute timer |
| `dumbbell` | Two strength sessions a week | Tracked on Today |
| `chart` | A trend line to 170 lb | Then a range that keeps it off |

Primary **Continue**. Close label **Not now**.

## Page 2: subscription

Order, top to bottom:

1. h1 centered **Sately Pro** (from setup: **Start with Pro**). `p.muted.center`: "Unlimited meal photos, typed meals and meal ideas."
2. `.plans` two `.plan-opt` radio cards, yearly first and preselected. Yearly: `b` Yearly, `span` "$49.99 a year", `small` "$4.16 a month", badge `em` "Save 58%". Monthly: `b` Monthly, `span` "$9.99 a month", `small` "Billed monthly". Selected = 2px accent inset border plus a 16px `check-circle` icon top right (accent). Haptic `selectionChanged()`.
3. If trial eligible: `.timeline` with three steps (Today / Day 5 reminder / Day 7 billing), then `.nopay` with `i-check` icon: "Nothing due today".
4. Primary `button.big`: "Start 1-week free trial" or "Subscribe for $49.99 a year".
5. Footnote grey centered: "1 week free, then $49.99 a year. Renews automatically. Cancel anytime."
6. `button.link` centered **Restore purchase**.
7. `.legal` Apple renewal text plus Terms and Privacy links.
8. `.legal.center`: "Logging doses, weight, water, side effects, easy protein, usuals and barcodes is free."

Remove: Sprout, "Grow with Sprout", the 🌱💊💉💪📈 icons, purple. The skeleton while offerings load is one `.skel` 220px tall.

Errors: replace the body with an `.empty` (`alert` icon) and the message, plus a `.ghost` **Try again**.
