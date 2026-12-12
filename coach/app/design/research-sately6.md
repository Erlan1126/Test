# Sately 6 design research (Dec 12 2026)

Alejandro's feedback after Sately 5: the app **zooms out by itself** and he can't get back without restarting it. It is **"all green"**. The **buttons "still feel off"**. The **Strength tile checks off with one tap**, so logging feels low effort and pointless.

## 1. Why the buttons feel off
- **iOS WebKit does not reliably apply `:active` to a tapped element.** It is skipped unless a touch listener exists, and it is still flaky on buttons in iOS 17 and later. Our CSS also turns off the system tap highlight, so on a real iPhone most taps showed **no visual response at all**. That is the "off" feeling. Sources: [WebKit 138816](https://bugs.webkit.org/show_bug.cgi?id=138816), [WebKit 281755](https://bugs.webkit.org/show_bug.cgi?id=281755) (Safari 17.6.1, :active not triggered on buttons), [WebKit 310540](https://bugs.webkit.org/show_bug.cgi?id=310540) (2026), [Google WebFundamentals #25](https://github.com/google/WebFundamentals/issues/25) (if you remove the tap highlight, add your own press style).
- **Fix:** app.js toggles an `is-pressed` class on `pointerdown` and removes it on `pointerup`, `pointercancel` and scroll. It also adds a passive `touchstart` listener so `:active` works too. CSS darkens the fill and scales to 0.97 within 100 ms, then releases over 160 ms.
- **Shape and weight.** Apple's HIG says to use one or two prominent buttons per view, with weaker styles for the rest ([HIG Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)). The iOS 26 Liquid Glass button styles default to a capsule shape ([Apple glass style docs](https://developer.apple.com/documentation/swiftui/primitivebuttonstyle/glass); [community reference](https://github.com/conorluddy/LiquidGlassReference)). Sately 5 used green rounded rectangles everywhere, and small pills were also filled green, so every screen had three to five "primary" buttons competing.

## 2. Why it reads "all green"
- **Audit of the Sately 5 stylesheet:** the accent colored **more than 40 elements**: every primary button, small pills, links, the active tab, the week strip, every meter, tile icons, plan selection, onboarding dots, focus rings and bullet points.
- **Apple's guidance:**
  - "Use color sparingly in non-game apps" ([HIG Color](https://developer.apple.com/design/human-interface-guidelines/color)).
  - Apply the accent "judiciously", because brand color used too broadly "dilutes its impact" ([HIG Branding](https://developer.apple.com/design/human-interface-guidelines/branding)).
  - Liquid Glass guidance: use color sparingly, and put brand color in the content layer ([HIG Color](https://developer.apple.com/design/human-interface-guidelines/color)).
  - SwiftUI: tint is for "additional meaning" ([tint docs](https://developer.apple.com/documentation/swiftui/view/tint(_:))).
- **What Oura, Things 3, Bevel and Apple Fitness have in common:** the controls are neutral (ink or white capsules, grey secondaries), and color carries data such as rings, scores and charts. This is our inference from those products, not a quoted rule.
- **Decision:**
  - Actions become **ink**: black in light mode, white in dark mode.
  - Green appears **only where it means progress**: the protein ring, charts, the 28-day grid, protein bars and done ticks.
  - The fiber and water bars get their own quiet hues (violet and blue). The bar is the only colored thing in its row, the way Apple Health colors categories.

## 3. Why it zooms out and won't come back
- iOS zooms the page when you focus an input whose text is **under 16px**, and the zoom **stays after you leave the field** ([West Wind](https://weblog.west-wind.com/posts/2023/Apr/17/Preventing-iOS-Textbox-Auto-Zooming-and-ViewPort-Sizing), [CSS-Tricks](https://css-tricks.com/16px-or-larger-text-prevents-ios-form-zoom/), [Takazudo](https://takazudo-zudo-tauri.pages.dev/pj/zudo-tauri/docs/mobile/ios-input-auto-zoom)).
- Our inputs follow Dynamic Type (`1rem`). With a smaller iPhone text size, 1rem drops under 16px, so every meal or weight field zoomed the app. A **double-tap** on any non-input area can also zoom a WKWebView.
- **Fixes:**
  - CSS (done in this drop): inputs `font-size:max(16px,1rem)`, `touch-action:manipulation` on the page and buttons (this kills double-tap zoom), and `overflow-x:hidden` on html.
  - index.html (Coding): viewport `maximum-scale=1`. This stops automatic zoom on iOS while still allowing a deliberate pinch. Do not use `user-scalable=no`, for accessibility.

## 4. Why one-tap strength feels pointless
- There is no study on one-tap "gaming" itself. The adjacent evidence:
  - Logging friction drives people to abandon tracking ([PMC5428074](https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074)).
  - Manual logging, done in the moment, builds **reflection, awareness and accountability**, and in-the-moment entries are more accurate than recall ([arXiv 2101.11743](https://arxiv.org/pdf/2101.11743)).
  - Streaks and reminders help only when the record means something ([DIS 2016, long-term engagement](https://mail.mwnewman.people.si.umich.edu/fulltext/dis2016_longtermengage.pdf)).
- **Decision:** a log should take **two small choices, not one tap and not a form**: what kind of session, and how long. If Apple Health already has a strength workout today, it is offered pre-filled, so the honest path is also the fastest. Specified in spec 09 §5.
