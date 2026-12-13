# Sately 1.0 App Store readiness (updated Dec 13 2026)

Goal: Apple approves 1.0, pre-order opens about Dec 29, release Tue Jan 12 2027.

## Done (in the repo, ships with the next builds and deploys)
- Listing text (`coach/store/listing.json`): Coach section, honest Pro wording (20 Coach chats a day, 3 free), promo text, copyright "2026 Erlan & Co. LLC", keywords, categories Health & Fitness / Food & Drink.
- Subscriptions: Pro Monthly $9.99 and Pro Yearly $49.99, 1-week free trial, review notes and paywall review screenshot, pushed by `sately-store-listing`.
- App Review details: notes (no demo account needed, AI consent, safety answers, Health, mic, account deletion); contact from the Codemagic `beta_review` group. New step in `push-listing.py`.
- Age rating answers, price (free app with subscriptions), availability, content rights: `push-listing.py`.
- Legal pages: privacy (Coach, speech, contact), terms (monthly or yearly, Coach not medical advice), support (working email hello@erlanandco.com). Live after the 6.6 server deploy.
- Paywall shows price, period, trial, Restore, Terms and Privacy links (Guideline 3.1.2). Account deletion in app (5.1.1(v)). AI consent screen before any data goes to Anthropic (5.1.2(i)).
- Privacy manifest `PrivacyInfo.xcprivacy` now lists every collected data type, matching the answers below. Export compliance: `ITSAppUsesNonExemptEncryption = false`.

## Teams, in order
1. QA gate + screenshot approval on 6.6, then Coding builds 6.6 to TestFlight.
2. Platform: 6.6 server deploy card (Coach endpoint + legal pages). Alejandro taps yes.
3. QA remakes the six 6.9" store screenshots in the 6.6 look; Coding runs `sately-store-listing` (text, screenshots, review details).
4. Coding attaches the 6.6 build to version 1.0 and asks Alejandro on a card before submitting for review.

## Only Alejandro (App Store Connect web, appstoreconnect.apple.com)
A. App Privacy (about 10 min, Apple's API can't do this)
   Apps > Sately > App Privacy (left sidebar) > Get Started (or Edit) > "Yes, we collect data from this app" > tick:
   - Contact Info: Name, Email Address
   - Health & Fitness: Health, Fitness
   - User Content: Photos or Videos, Customer Support, Other User Content
   - Identifiers: User ID
   - Purchases: Purchase History
   - Usage Data: Product Interaction
   - Diagnostics: Other Diagnostic Data
   Save. Then for each type tap Set Up: purpose App Functionality (Product Interaction: Analytics), "Yes, linked to the user", "No, not used for tracking". Then Publish (top right).
B. Agreements: Business (left menu) > Agreements: "Paid Apps" must say Active, with Tax and Banking filled. Subscriptions can't be sold without it.
C. EU Digital Services Act: Business > your account > Digital Services Act > choose trader status. As a trader your address, phone and email show on the EU store page; if you'd rather not publish them under your personal name, say "remove EU" and Coding drops EU countries from availability for now.
D. Pre-order (after we tell you 1.0 is approved): Apps > Sately > Pricing and Availability > App Availability > Set Up Availability > Publish as Pre-Order > Next > release date Jan 12 2027 > Next > all countries > Next > Confirm. Then open version 1.0 > Release This Version > Confirm. That publishes the pre-order page (the app downloads on Jan 12). Rules: release date 2 to 180 days after the pre-order goes live; subscriptions can't be bought until release.
E. Cards we send you: the 6.6 server deploy, and "submit 1.0 for review".

Sources: Apple pre-orders https://developer.apple.com/app-store/pre-orders/ ; pre-order help https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/publish-for-pre-order ; App Store Connect API App Pre-Orders https://developer.apple.com/documentation/appstoreconnectapi/app-pre-orders ; App Review details https://developer.apple.com/documentation/appstoreconnectapi/app-store-review-details ; age ratings https://developer.apple.com/help/app-store-connect/reference/age-ratings
