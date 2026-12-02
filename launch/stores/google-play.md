# Skyrise: Google Play Console

Copy each part into the matching field in the Play Console (play.google.com/console).

## Create app

| Field | Value |
|---|---|
| App name | Skyrise: Tower Stack (30 max) |
| Default language | English (United States) |
| App or game | **Game** |
| Free or paid | **Free** |

The package name is set by the first upload: **com.bigbrucestudios.buildaroo**. It can never be
changed after that.

## Store listing (Grow → Store presence → Main store listing)

**Short description** (80 max):

> Stack towers, welcome neighbors and grow Skyhaven into the Capital of the Sky.

**Full description:** use the English **Description** in `app-store.md` (the same text works here).

## Five screenshot captions (English)

Use these in sequence on both stores when the screenshot artwork is next regenerated. These are copy specifications; the existing PNGs are not changed in this PR.

1. **ONE NEIGHBOR. A WHOLE SKY TO GROW.** — Start a home in Skyhaven.
2. **STACK TOWERS. WELCOME NEW PEOPLE.** — Every floor helps your town grow.
3. **WATCH YOUR NEIGHBORHOOD COME ALIVE.** — Grow businesses and unlock landmarks.
4. **FROM HAMLET TO SKY CAPITAL.** — Seven ranks. One town to call home.
5. **YOUR CAPITAL ABOVE THE CLOUDS.** — Make the floating skyline your own.

**Graphics:**

- App icon (512 × 512): `play-icon-512.png`
- Feature graphic (1024 × 500): `feature-graphic.png`
- Phone screenshots: the seven files in `google-play-screenshots/` (1080 × 1920, 9:16), in order 1 to 7.

**Category:** Game → **Casual**. Tags: Stacking, Building, Arcade, Offline.

**Contact details:** your email (required), plus your itch.io page as the website.

## App content (Policy → App content)

- **Privacy policy:** https://www.bigbrucestudios.com/privacy/
- **Ads:** "No, my app does not contain ads."
- **App access:** "All functionality is available without special access."
- **Content rating:** start the questionnaire. Category: **Game**. Answer **No** to
  violence, fear, sexuality, gambling, language, controlled substances, crude humour and
  user interaction. Answer **Yes** to "digital purchases". Expected rating: **Everyone / PEGI 3**.
- **Target audience:** **13–15, 16–17 and 18+**. Picking under-13 groups puts the app
  under the Families policy, which needs extra review. You can add younger ages later.
- **Data safety:** "Does your app collect or share any of the required user data types?"
  → **Yes** (only for the worldwide leaderboard). Not shared with anyone. Declare:
  - **Personal info → User IDs** (a random player id the game makes)
  - **Personal info → Name** (the optional leaderboard nickname)
  - **App activity → Other actions** (scores and the taps of ranked towers, to check them)
  - **App info and performance → Crash logs** and **→ Diagnostics** (anonymous error
    reports and frame rate, to fix bugs). Collected **Yes**, shared **No**, required,
    purpose **Analytics**, not linked to a person
  - **App activity → Other user-generated content** (the notes players send from Settings →
    Send feedback). Collected **Yes**, shared **No**, **Optional**, purpose **App functionality**
  For each: collected **Yes**, shared **No**, processed ephemerally **No**, collection
  **Required** (Classic and Daily towers are posted automatically), purpose **App functionality**. Encrypted in transit → **Yes**. Users can request deletion →
  **Yes** (by emailing support@bigbrucestudios.com). Google Play handles purchases. No ads or analytics.
- **Government app:** No. **Financial features:** None. **Health:** None.
- **News app:** No.

## In-app products (Monetize → Products → In-app products)

You can only create these after the first build has been uploaded to a testing track
(Google needs to see the billing permission first). Make each one **active**.

These are **consumable** crystal packs (in the current Play Console they're "one-time
products"; leave them as consumable, which is the default for this game's purchase code).

| Product ID | Name | Description | Price |
|---|---|---|---|
| crystals_200 | 200 Sky Crystals | A pouch of Sky Crystals | $1.99 |
| crystals_650 | 650 Sky Crystals | 600 Sky Crystals + 8% bonus | $5.99 |
| crystals_1250 | 1,250 Sky Crystals | 1,100 Sky Crystals + 14% bonus | $10.99 |
| crystals_2600 | 2,600 Sky Crystals | 2,100 Sky Crystals + 24% bonus | $20.99 |
| crystals_8000 | 8,000 Sky Crystals | 6,000 Sky Crystals + 33% bonus | $59.99 |
| crystals_14000 | 14,000 Sky Crystals | 10,000 Sky Crystals + 40% bonus | $99.99 |

Skins, islands, shapes, the Sky Pass premium track and Skyhaven Inc. boosts (cash booster,
time warps, doubling away earnings, hiring a chosen advisor) are bought with Sky Crystals
inside the game, so they don't need their own products. Nothing bought with crystals is
random.

Product IDs must match exactly. Set up a **payments profile** (Monetize → Monetization
setup) before you can sell anything.

## Starter Pack (Monetize → Products → One-time products)

One more consumable product, set up like the crystal packs:

| Product ID | Name | Description | Price |
|---|---|---|---|
| starter_pack | Starter Pack | 300 Sky Crystals, the Sunrise skin and one of each boost | $0.99 (Spanish console: 0,99) |

The game only offers it once per player, after their fifth tower, for 48 hours.

## Subscription: Skyrise VIP (Monetize → Products → Subscriptions)

Create **one** subscription. The id must match exactly.

| Field | Value |
|---|---|
| Product ID | `vip_monthly` |
| Name | Skyrise VIP |
| Description | 50 Sky Crystals and a free rewind every day, plus the Platinum skin |
| Base plan ID | `monthly` |
| Type | Auto-renewing, billing period **1 month** |
| Price | $4.99 (Spanish console: 4,99) |
| Grace period | the default is fine |

Then **Activate** the base plan. Until it's active, the VIP card in the game's shop
can't open a checkout.

## Themed bundles

Tokyo Nights (550 💎) and Cherry Blossom (600 💎) are bought with crystals inside the game,
so they need nothing in the Play Console.

## Testing before release

New personal developer accounts must run a **closed test with at least 12 testers for
14 days in a row** before they can apply for production. Plan for it:

1. Testing → Closed testing → create a track, upload `skyrise-release.aab`.
2. Add testers by email (a Google Group is easiest) and send them the opt-in link.
3. Ask them to keep the app installed and open it a few times over the two weeks.
4. Then apply for production access (Dashboard), answering the short questionnaire.
