# Sately: GLP-1 meal coach

An iPhone app for people on Ozempic, Wegovy, Mounjaro or Zepbound. Snap your plate and the AI
estimates the protein, fiber and calories. It also suggests easy meals for how you feel today, and
tracks water, shot day and side effects, with a summary to show your doctor. A monthly subscription
through the App Store pays for it. Owner: Erlen & Co. LLC. It ships on Alejandro's Apple account for now.

| Folder | What it is |
| --- | --- |
| `app/` | The iPhone app (Capacitor 8.6, same setup as Lumen Rush). Screens are plain HTML/JS in `app/www/`. |
| `server/` | The backend on Vercel (Next.js 16): accounts, the AI, the logs, plus the marketing, privacy and terms pages. |

## How it works

- **Accounts:** email and password (scrypt). The app keeps a bearer token on the phone. Settings has
  **Delete my account**, which Apple requires.
- **AI:** Claude Opus 5.5 at low effort, with structured JSON output. A meal photo costs about
  $0.016. Photos are shrunk to 1024px on the phone and are **never stored**. Only the numbers are saved.
- **Safety:** the AI is told never to advise on doses or medicine, and to point to a doctor or 911
  for serious symptoms. Side effects are a fixed list, and shot doses are the user's own label.
- **Paying:** App Store subscription. RevenueCat reads the receipts, and the server checks the `pro`
  entitlement (cached 10 minutes, rechecked right after a purchase). New users get **3 free AI checks**
  before the paywall. The free week is an App Store introductory offer.
- **Without keys:** if `REVENUECAT_SECRET_KEY` is empty, everything is unlocked (testing). If
  `rcKey` in `app/www/config.js` is empty, the paywall says "opens when in the App Store".

## Checks (all run on Dec 11 2026)

- `cd server && npm test` (6 tests), `npx tsc --noEmit`, and `npx next build`.
- `cd app && npm test` (6 tests).
- End-to-end against a local Postgres and a stand-in AI service: sign up, duplicate email refused,
  wrong password 401, goals, photo meal, typed meal, "not food" refused, water, shot, symptom
  (bad value refused), edit meal, day totals, ideas, 14-day summary, another user can't delete your
  meal, CORS allowed only for the app, logout, account delete. With billing on: 3 free checks and
  then 402 on meals and ideas.
- The app's screens were driven in a phone-sized browser against that backend: welcome, sign up,
  goals, Today, typed meal result, water, symptom rating, shot, ideas, history, doctor summary, settings.
  There were no console errors.

## Going live (in order)

1. **Name (done: Sately).** Domains to buy later: `sately.app` and `getsately.com`. Social handles:
   Instagram `@sately`, TikTok `@satelyapp`. If the name ever changes, update `server/lib/brand.ts`,
   `app/www/config.js`, `app/capacitor.config.json`, `Info.plist`, the Xcode project and `codemagic.yaml`.
2. **Server on Vercel:** new project from this repo, **Root Directory `coach/server`**. Add Neon Postgres
   (sets `DATABASE_URL`), the schema is applied automatically on every Vercel build (`vercel-build` runs `scripts/migrate.mjs`, which is safe to repeat). Set `ANTHROPIC_API_KEY`.
3. **App Store Connect:** register bundle id `com.erlenco.sately`. Create the app (iPhone only) and an
   auto-renewable subscription "Pro Monthly" at $9.99 with a 1-week free introductory offer.
   Privacy URL is `https://<server>/privacy`, Terms URL is `https://<server>/terms`.
4. **RevenueCat (free under $2.5k/month):** create the project, connect the App Store app, add an entitlement `pro`
   with that product, and make it the current offering's monthly package. Put the **public Apple key**
   in `app/www/config.js` (`rcKey`) and the **secret key** in Vercel (`REVENUECAT_SECRET_KEY`).
5. In `app/www/config.js`, set `api` and `site` to the Vercel address.
6. **First TestFlight build:** Codemagic → this repo → Start new build → **GLP-1 meal coach iPhone
   app → TestFlight**.

## Next

- Weekly progress card to share on socials (the growth loop), and a streak.
- Barcode scan for protein shakes and bars.
- Weight entry and a monthly chart.
- Android later, if iPhone works.
