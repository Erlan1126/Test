# Skyrise server

One small **Cloudflare Worker** (free plan is plenty) that does two jobs:

1. **Worldwide rankings** for the apps and the website. After each Classic or Daily
   tower, the game sends the tower's seed and the timing of each tap. The server
   **replays the tower with the same game rules** (it imports `src/logic/replay.ts`) and
   ranks the score it computes itself, so a made-up score can't get onto the board. It
   keeps today's Daily, this week's and all-time boards in a **D1** database.
2. **Sky Crystal packs on the website** with Stripe Checkout (optional). The phone apps
   sell packs through the App Store and Google Play and don't need this part.

## Part 1: worldwide rankings (about 10 minutes, works from an iPad)

GitHub deploys the server for you (`.github/workflows/server.yml`). You only need a free
Cloudflare account and two secrets:

1. Sign up at **dash.cloudflare.com** (free plan).
2. **Account id:** on the dashboard home, open **Workers & Pages**; the **Account ID** is
   in the right-hand column. Copy it.
3. **API token:** profile icon → **My Profile** → **API Tokens** → **Create Token** → use
   the **Edit Cloudflare Workers** template. Under **Permissions**, add one more row:
   **Account → D1 → Edit**. Then **Continue to summary** → **Create Token**, and copy it
   (it's shown once).
4. On GitHub: repository → **Settings** → **Secrets and variables** → **Actions** → add
   `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.
5. Actions → **Server** → **Run workflow**. When it's green, its summary shows the
   server's address, like `https://skyrise.yourname.workers.dev`.
6. In the game, set `SERVER_URL` in `src/data/server.ts` to that address (or ask Claude
   to), and the next app build has worldwide rankings.

To check it's running, open `<address>/board?board=all&period=0` in a browser: it should
show an empty board.

With a computer instead: from this folder run `npx wrangler login`,
`npx wrangler d1 create skyrise` (paste its id into `wrangler.toml`),
`npx wrangler d1 execute skyrise --remote --file=schema.sql`, then `npx wrangler deploy`.

**Moderation:** names are cleaned (letters, numbers and a little punctuation, 16
characters) and a short list of offensive words is blocked. To change a name by hand,
use the D1 console in the Cloudflare dashboard:
`UPDATE players SET name = '' WHERE name = 'bad name';`
To delete a player who asks (privacy requests):
`DELETE FROM scores WHERE player = '<id>'; DELETE FROM players WHERE id = '<id>';`

## Part 2: crystal packs on the website (optional, about 30 minutes)

Only if you sell on a website (the apps don't need this).

1. **Stripe.** Create a Stripe account and stay in test mode. Create one product per pack
   in `src/data/premium.ts` (`CRYSTAL_PACKS`) with the same prices and copy each **price id**.
2. **Settings.** In `wrangler.toml`, paste the price ids, set `ALLOWED_ORIGINS` to your
   website, and uncomment the `ENTITLEMENTS` KV block after running
   `npx wrangler kv namespace create ENTITLEMENTS`.
3. **Secrets.** `npx wrangler secret put STRIPE_SECRET_KEY` (your `sk_test_…` key).
4. **Deploy** again with `npx wrangler deploy`.
5. **Webhook.** In Stripe → Developers → Webhooks, add `<address>/webhook` for the events
   `checkout.session.completed` and `checkout.session.async_payment_succeeded`, then
   `npx wrangler secret put STRIPE_WEBHOOK_SECRET` with its signing secret.
6. In the game, set `WEB_PAYMENTS = true` in `src/data/server.ts` and rebuild.
7. Test with Stripe's card `4242 4242 4242 4242`, then switch to live keys and prices.

## How it fits together

| Route | What it does |
|---|---|
| `POST /players` | Registers a new random player id once and returns its private token |
| `POST /runs` | Replays a tower and saves the player's best on each board |
| `GET /board` | Top 100 of a board, plus your own rank |
| `POST /checkout` | Website only: starts a Stripe checkout for a crystal pack |
| `POST /webhook` | Website only: Stripe confirms a payment (signature checked) |
| `GET /entitlements` | Website only: packs bought, so the game adds each once |

Tests for all of this are in `tests/rankings.test.ts` and `tests/worker.test.js`.

## Trying purchases without a server

Add `?testpay` to the game's address. Crystal packs are then added instantly and the shop
says clearly that it's test mode and nothing is charged.

## Community Spire (new, not deployed yet)

The weekly Community Spire adds each checked ranked tower's perfect drops (up to 60 per
tower) to one shared tower for the week. The game asks `GET /spire` for the week's total;
until the server has it, the game simply doesn't show the Spire.

To turn it on, when you decide to release it:

1. Run the new part of `schema.sql` on the database (the `spire` table). Running the whole
   file again is safe: every table uses `CREATE TABLE IF NOT EXISTS`.
2. Deploy the worker again, the same way as in Part 1.

Nothing else changes for players who haven't updated.

## Buildaroo: friends' towns and the city board (new, needs a redeploy)

The city game shares each player's town with their friend code (`POST /city`, now with a
`town` part) and ranks the shared towns on `GET /cityboard?by=people|hall`. Nothing new to
set up in the database: it reads the `cities` table that's already there. Until the worker
is redeployed, visits still work for old shares and the board says it can't reach the
server. To turn it on, from this folder: `npx wrangler deploy`.

## The studio report (optional)
`npx wrangler secret put STATS_KEY` with a long password only the studio knows, then
`npx wrangler deploy`. Read it with
`curl -H "x-stats-key: YOUR-PASSWORD" https://<your worker>/stats/report?days=30`:
new installs, day-1 and day-7 returns, first-session steps, purchases per pack and ads
watched per spot. Without the secret the address answers "not found". (See docs/GROWTH_PLAN.md.)

Add `&game=skyrise` (or `&game=buildaroo`) to see one game alone: both send to this server,
so without it their numbers mix. A cohort only counts installs whose day 1 (or day 7) is over.
For Skyrise the report also has `gate` (the worldwide-launch rule: day-1 return of 35% or more
over at least 200 installs), `day1By` (day-1 return split by towers built on day 0 and by
whether the daily reminder was turned on), `firstSession` (each first-session step as a share
of new installs, in order) and `medians` (seconds from launch to the first tap on Play, and
day-0 play time).

The same key also opens `GET /diag/report?days=7`: every distinct error the games sent from
players' phones in that time (per game and version, how many times, on how many kinds of
phone, first and last seen) plus frame-rate summaries. The daily fix list
(`scripts/fix-list.mjs --diag https://<your worker>/diag/report --key YOUR-PASSWORD`) ranks
those errors together with the testers' bug reports. Needs a redeploy.

Its `funnel` part is Buildaroo's progress funnel (src/funnel.ts): per City Hall level 1–10,
how many different installs reached it for the first time in that window (`installs`; those
already playing before this was tracked are counted apart as `late`), and how many came back
on day 1, 3 and 7 (`returns`). The same table is printed by Actions → Diagnostics. Progress
rows keep their own cap (the newest 200,000) and aren't trimmed with the error reports.
`schema.sql` only adds an index for it (safe to run again; the deploy does that).

## Buildaroo: the weekly contest (new, needs the table and a redeploy)

"Most grown this week": every shared town's score is the people it gained since Monday
00:00 UTC. Each `POST /city` adds the growth since that town's previous share, clamped to
what a city can really grow in that time (`contestDelta` in `src/logic/contest.ts`), so an
impossible jump only counts as far as real play could go. `GET /cityweek` gives the top 50,
the number of cities and your rank; after the week ends, `POST /cityweek/claim` pays the top
10% 10 💎 and the top half 4 💎, once per week (the game asks the next time it opens).

To turn it on:

1. Run `schema.sql` again (`npx wrangler d1 execute skyrise --remote --file=schema.sql`):
   it adds the `city_weeks` table and leaves every other table as it is.
2. Deploy the worker again.

Until then the game shows the contest's prizes and time left and says it can't reach the
server; nothing breaks.
