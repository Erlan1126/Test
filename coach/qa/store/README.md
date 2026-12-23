# App Store and safety review

`binary.test.mjs` checks what ships inside every build: iOS purpose strings, the privacy manifest, the paywall's
subscription text, AI consent, and the privacy policy. It **blocks the release gate**, TestFlight included.

`listing.test.mjs` checks the App Store listing (`coach/store/listing.json`) and screenshots: no medical claims, no
retired features, both plans priced, renewal terms, Terms and Privacy links, and screenshots newer than the current
design. The gate reports it on every run, and it blocks only when `QA_STORE_SUBMIT=1` (set that for an App Store
submission build).

Before each App Store submission, QA also checks by hand: the demo login in the review notes works; the review notes say
where the paywall and Restore are and that Apple Health is optional; brand drug names appear only as "works with",
next to the not-affiliated line, and never in the name, subtitle or keywords; the age rating answers; and the App Privacy
answers in App Store Connect match the privacy policy.

`build-cost.test.mjs`: every Codemagic workflow prints what it cost, and RELEASES.md keeps it. `update.test.mjs`: the
1.1.0 page (`store/listing-1.1.0.json`, `store/screenshots-1.1.0`) and the script that fills and sends it
(`store/update-1.1.0.py`). Both block the gate.
