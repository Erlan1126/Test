# 05 You (`settings()`)

Large title = first name (or "You"); footnote grey under it: "Mounjaro · Taking it". No avatar, no mascot. Then grouped sections with `.section-label` headings (13pt grey uppercase) and `.list` / `.card` groups, iOS Settings style.

## Subscription (`.list`)
- Row: `i-sparkle` **Sately Pro** · `.val` "Active" / "2 free checks left" / "Test build". Chevron. Tap: paywall (or Manage subscription when active).
- Row (native, not subscribed): `i-refresh` **Restore purchase**.
- Account email shown as footnote grey under the group.

## Your plan (`form#g.card`)
Fields unchanged (medicine, status `.seg`, goal weight + protein, fiber + water). Helper under protein: "Suggested: 110 g for a 170 lb goal." + `button.link.small` **How**. Primary **Save** at the end, disabled until a field changes.

## Reminders (`.card` of `.toggle` rows)
Label + footnote time under it: "Shot day reminder" / "Thursdays, 9 AM"; "Afternoon protein check" / "4 PM"; "Monday weigh-in" / "8 AM".

## Apple Health (`.card`)
`.toggle` "Sync with Apple Health", plain text label, no icon (do not imitate Apple's Health app icon). Footnote explanation unchanged.

## AI meal checks (`.card`)
`.toggle` "Use AI for meal checks". Footnote: the existing AI_WHAT text (remove "Sprout").

## About (`.list`)
`i-file` Privacy Policy (`i-external` trailing) · `i-file` Terms of Use (`i-external`) · `i-info` Support.

## Account (`.list`)
**Log out** (ink, centered row) · **Delete account** (red, centered row). Delete sheet: h1 **Delete your account?**, body, App Store note, `.danger` **Delete everything**, close **Cancel**.

Footer `.legal.center`: "Sately is a food and habit tracker, not medical advice." + version number "Version 4.0 (2612…)".
