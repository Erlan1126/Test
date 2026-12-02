# Ads and in-app purchases: the paste-and-go checklist (Buildaroo)

Everything the game needs is in **one file: `src/monetization.ts`**. You make the IDs in
AdMob, App Store Connect and Play Console, paste them into that file, flip a switch, and
build the apps again. Nothing else in the code needs to change.

Do this once the LLC and its bank account exist. Until then, leave the file as it is: the
game behaves exactly as it does today.

> **What's on today**
> - **Ads: off.** No ad network is contacted, and the "watch an ad" buttons stay hidden. There
>   are two, both rewarded and only ever on a tap: double what your businesses earned while you
>   were away (the welcome-back screen), and one more turn of the Daily spin. At most 5 ads a day.
> - **Store purchases: on in the phone apps, as they always have been.** The shop's crystal
>   packs and VIP go through the App Store and Google Play billing already. Until the products
>   below exist in the stores, a tap on a pack shows "Couldn't open the checkout". If you send a
>   build to Apple review **before** the products exist, set `STORE_PURCHASES` to `false` first:
>   the shop then says "Crystal packs are coming soon", as on the website. A reviewer who taps
>   a pack that errors can reject the app.
> - **Website: no purchases** ("coming soon"). That's the Stripe server, a separate step
>   (`server/README.md`), not covered here.

You never need a Stripe account, a Google Cloud project or a payment server for the phone
apps. Apple and Google take the money and pay it out to the LLC.

---

## 0. Before you start (one time, needs the LLC)

- [ ] **Apple:** App Store Connect → Business → **Paid Apps Agreement** accepted, with the
      LLC's bank account and US tax form (W-9). Without it, products never load in the app.
- [ ] **Google:** Play Console → Monetize → Monetization setup → **payments profile** for
      the LLC (bank account and tax info).
- [ ] **AdMob** (only if you want ads): admob.google.com, sign in with the Google account that
      owns the Play Console, and fill in **Payments** with the LLC's details.
- [ ] The apps exist: **Buildaroo** in App Store Connect and in Play Console, both with the
      app ID `com.bigbrucestudios.buildaroo`, and at least one build uploaded (Google only lets
      you create products after a build with billing is on a testing track).

---

## 1. In-app purchases (App Store Connect and Play Console)

Create these products with **exactly these Product IDs**. The game already knows them, so
if the stores accept them as they are, there is nothing to paste.

### Crystal packs and the Starter Pack: consumable

App Store Connect: your app → Monetization → **In-App Purchases** → + → **Consumable**.
Play Console: your app → Monetize with Play → Products → **One-time products** → Create
(consumable, one purchase option, "Buy").

| Product ID | Price (USD) | Name | Description (55 characters max) |
|---|---|---|---|
| `crystals_200` | $1.99 | 200 Sky Crystals | A pouch of Sky Crystals |
| `crystals_1250` | $10.99 | 1,250 Sky Crystals | 1,100 Sky Crystals + 14% bonus |
| `crystals_2600` | $20.99 | 2,600 Sky Crystals | 2,100 Sky Crystals + 24% bonus |
| `crystals_8000` | $59.99 | 8,000 Sky Crystals | 6,000 + 33% bonus and 7 days of VIP |
| `crystals_14000` | $99.99 | 14,000 Sky Crystals | 10,000 + 40% bonus and 30 days of VIP |
| `starter_pack` | $0.99 | Starter Pack | 300 crystals, Sunrise paint, a fountain |

Don't create `crystals_650` (retired; the game only keeps it so an old purchase still counts).

### VIP: auto-renewing monthly subscription

App Store Connect: Monetization → **Subscriptions** → create a group called "VIP" → +.
Play Console: Monetize with Play → Products → **Subscriptions** → Create, with one base
plan that renews monthly.

| Store | Product ID | Price | Length | Name | Description |
|---|---|---|---|---|---|
| App Store | `skyrise_vip_monthly` | $4.99 | 1 month | Buildaroo VIP | Daily crystals, an extra builder, faster builds |
| Google Play | `vip_monthly` | $4.99 | 1 month (one base plan, auto-renewing; any base plan id, e.g. `monthly`) | Buildaroo VIP | Daily crystals, an extra builder, faster builds |

(The two IDs differ on purpose: `vip_monthly` can't be used on the App Store any more.)

For Apple, add a **review screenshot** to every product (Shop → Crystals on a TestFlight
build; one picture can serve them all), then tick them all under **In-App Purchases and
Subscriptions** on the version page, so they're reviewed with the app. The store text,
translations and review notes are in `store/buildaroo/LISTING.md`.

### The Skyrise app

The tables above are Buildaroo's. Skyrise is a separate app in the same Apple account, and
Apple IDs are unique across the account, so on the **App Store** the Skyrise app uses
`skyrise.` + the Google Play ID: `skyrise.crystals_200` … `skyrise.starter_pack` and
`skyrise.vip_monthly`. On **Google Play** Skyrise uses the same IDs as Buildaroo (Play IDs are
per app). The game adds the prefix itself (`SKYRISE_IOS_PREFIX` in `src/monetization.ts`).

### If a store won't take an ID

Product IDs are used up forever once made, even if deleted. If App Store Connect or Play
Console says an ID is taken (for example by the Skyrise app in the same account), make it
with a new ID, such as `buildaroo_crystals_200`, and paste that one into `STORE_IDS` in
`src/monetization.ts`, on the right-hand side:

```ts
crystals_200: { ios: "buildaroo_crystals_200", android: "crystals_200" },
```

Never change the left-hand names (`crystals_200:`): players' saves remember them.

### Switch: `STORE_PURCHASES`

Already `true` (the apps sell through the stores). Leave it. Set it to `false` only to show
"coming soon" in a build that goes out before the products exist.

---

## 2. Rewarded ads (AdMob)

In AdMob (admob.google.com):

1. **Apps → Add app** → Android → "Is the app listed on a supported app store?" Yes → find
   Buildaroo (or No, and name it "Buildaroo" with the app ID `com.bigbrucestudios.buildaroo`).
2. Inside that app: **Ad units → Add ad unit → Rewarded**. Name it "Rewarded" (the one unit
   serves both ad buttons).
   Reward: amount `1`, item `double`. Leave the rest as it is.
3. Do the same for **iOS**: Add app → iOS → Buildaroo → one **Rewarded** ad unit.
4. **Privacy & messaging → European regulations (GDPR) → Create message** for both apps, and
   publish it. The game shows this message to players in the EU and UK before the first ad
   (Google requires it). Optional: an **IDFA explainer** message for iPhone, used only if you
   turn on `ADS_ASK_TRACKING` below.
5. Write down the four IDs:

| Where in AdMob | Looks like | Paste into `src/monetization.ts` |
|---|---|---|
| Android app → App settings → **App ID** | `ca-app-pub-1234567890123456~1234567890` (a **~**) | `ADMOB.android.appId` |
| Android app → Ad units → Rewarded → **Ad unit ID** | `ca-app-pub-1234567890123456/1234567890` (a **/**) | `ADMOB.android.rewarded` |
| iOS app → App settings → **App ID** | `ca-app-pub-…~…` | `ADMOB.ios.appId` |
| iOS app → Ad units → Rewarded → **Ad unit ID** | `ca-app-pub-…/…` | `ADMOB.ios.rewarded` |

Only **Rewarded** ad units. No banners, interstitials or app-open ads: the game has no
place for them and never shows an ad without the player's tap.

### Paste and switch on

In `src/monetization.ts`:

```ts
export const ADS_LIVE: boolean = true;          // was false
export const ADS_TEST_MODE: boolean = true;     // keep true while you test
export const ADMOB = {
  ios: { appId: "ca-app-pub-…~…", rewarded: "ca-app-pub-…/…" },
  android: { appId: "ca-app-pub-…~…", rewarded: "ca-app-pub-…/…" },
};
```

### 3. Install the ad plugin (once)

The AdMob plugin isn't in the apps yet, on purpose: Google's ad library closes an app at
launch if it has no App ID, and adding it would also change the stores' privacy answers. So
it goes in on the day ads go live. One command (or ask Claude to do it):

```
npm install @capacitor-community/admob@8.3.0
```

and commit the changed `package.json` and `package-lock.json`. That's all: the app builds
(Codemagic for iPhone, GitHub for Android) run `scripts/admob-native.mjs`, which copies your
two App IDs from `src/monetization.ts` into the iPhone and Android projects by itself. If an
ID is missing or malformed, or the plugin isn't installed, that step stops the build with a
plain message instead of making an app that would crash. While `ADS_LIVE` is false it does
nothing.

### Test, then go live

- [ ] Build, install from TestFlight / the internal testing track. After today's free Daily
      spin, the spin sheet offers "Watch an ad for another spin"; and coming back after a while,
      the welcome-back screen offers to double the earnings. You'll see Google's **Test Ad**.
      Watch it to the end: you get the reward. Close one early: you don't.
- [ ] In the EU/UK (or with a VPN) the consent message appears once, before the first ad.
- [ ] Set `ADS_TEST_MODE` to `false` for the build you send to the stores. Never tap your own
      real ads: AdMob closes accounts for it.
- [ ] Optional: `ADS_ASK_TRACKING = true` asks iPhone players "Allow tracking?" for
      personalised ads (a bit more money per ad). Off, the ads are simply not personalised.

### Store forms change when ads go live

- [ ] **Google Play → App content → Data safety:** add *Device or other IDs* (advertising ID)
      and *App activity / App interactions*, collected and shared with Google AdMob for
      **Advertising** and **Analytics**. **Ads:** "Yes, my app contains ads".
- [ ] **App Store Connect → App Privacy:** add *Identifiers → Device ID*, *Usage Data →
      Advertising Data* and *Diagnostics*, used for **Third-Party Advertising** (and "used for
      tracking" only if `ADS_ASK_TRACKING` is on). Remove the line "There is no tracking and
      no third-party SDK" from your notes in `store/buildaroo/LISTING.md`.
- [ ] **app-ads.txt** on bigbrucestudios.com (AdMob → Apps → app-ads.txt shows the one line),
      and that website listed in both store listings.
- [ ] Privacy policy (`launch/privacy.md`): add a paragraph on AdMob.

---

## Where everything lives

| What | File |
|---|---|
| All IDs and switches | `src/monetization.ts` |
| Store purchases (App Store, Google Play) | `src/payments.ts` (uses `cordova-plugin-purchase`, already in the apps) |
| Rewarded ads (AdMob) | `src/admob.ts`, and `src/ads.ts` (the 5-a-day limit and the buttons) |
| App IDs into the native projects | `scripts/admob-native.mjs` (run by `codemagic.yaml` and `.github/workflows/*.yml`) |
| Store texts, screenshots, review notes | `store/buildaroo/` |
