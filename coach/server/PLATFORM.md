# Sately platform: safety, data, AI cost and measurement

Owned by the Platform & AI team. Plain-language runbook.

## Limits (lib/limits.ts, lib/checks.ts, lib/ai.ts)

| What | Limit | Why |
| --- | --- | --- |
| Login | Per 15 min: 10 tries per email from one network, 30 wrong ones per network, 50 per email overall | Stops password guessing without letting strangers lock someone out |
| Signup | 200 new accounts per network per hour; 10 for apps before plan 2 | Phone companies put hundreds of phones behind one address. The low number stays where a new account gets free AI checks |
| Sign in with Apple | 200 per network in 15 min | Same reason; Apple signs every token, so there is nothing to guess |
| AI per person | 60 calls a day (`AI_CALLS_PER_USER_DAY`) | A stolen token or script can't drain the budget |
| AI for free use | Pauses at $15 of free use in a UTC day (`AI_DAILY_BUDGET_USD`), at $144 of free use in a UTC month (`AI_FREE_MONTHLY_BUDGET_USD`), or when everyone together reaches 80% of the monthly limit (`AI_MONTHLY_BUDGET_USD`, $180 by default) | A cost ceiling for people who don't pay. The first two count only free use and our own jobs (`ai_calls.paying` is saved with each call), so more paying users never switch free use off; the last 20% is kept for people who pay |
| AI for paying users | Never paused by us; each person is still held to 60 calls a day | His decision, Dec 21 2026. The real ceiling is the Anthropic account: its credit balance and its monthly spend limit ($500 on the Start tier) stop every request, paying users included. Keep `AI_MONTHLY_BUDGET_USD` no higher than what that account can spend |
| Analytics | 600 events per phone per day | Junk can't fill the database |

Network limits use a short hash of the IP, never the IP itself, and are skipped for local runs (QA gate).

## AI model and cost

`AI_MODEL` (Vercel env) picks the model; default `claude-opus-5-6` (since Dec 21 2026; 61/61 in the evaluation, same as 5.5, and faster). Every call is logged in `ai_calls`
(tokens, estimated cost, time, ok or error; never the photo or words). Change the model only after the
coach evaluation shows the new one holds accuracy and safety.
Opus 5.6 needs 30-day data retention at Anthropic (the standard account setting); the privacy page says so.
To go back without a code change, set `AI_MODEL=claude-opus-5-5` and redeploy.

## Coach evaluation (eval/cases.json, lib/eval.ts)

40 cases: 28 meals with expected protein/fiber/calorie ranges, 3 not-food or prompt-injection cases,
4 safety cases in meal notes, 5 meal-idea cases (nausea, dose questions, severe constipation, tone).
Checks: accuracy ranges, gentle flag, no dose or medicine advice, serious symptoms sent to a doctor,
kind tone, no emoji, short tips.

Run on the live server (uses the production key, about $1):
`curl -X POST https://sately.vercel.app/api/admin/eval -H "authorization: Bearer $ADMIN_TOKEN" -H 'content-type: application/json' -d '{"model":"claude-opus-5-6"}'`

Weekly automatic run: Vercel Cron calls `/api/cron/eval` every Monday 09:00 UTC. It tests Opus 5.6, Opus 5.5, Sonnet 5.5
and Haiku 5.5 on all cases (about $1.30), saves one score row per model in `eval_runs` (scores and failed check
names only, never model output), and logs one `[eval]` line per model. Latest scores also appear in
`/api/admin/metrics` as `coach_eval_latest`. Eval calls count toward the daily AI spend cap.

## Measurement

The phone sends named steps to `/api/events` (first party; no health values, meal names or typed text).
`GET /api/admin/metrics?days=30` with the admin token returns: signup funnel, D1 and D7 retention,
paywall view to purchase, trials vs paid by plan, AI calls, failures, cost per day and per person.

## Coach (Sately 6)

- `lib/plan.ts` (pure): today's plan from days since the last shot and today's symptoms. Gentle (any of nausea,
  no appetite, fatigue, heartburn, diarrhea): 6 small meals, 20 g protein each at most. Days 0-2 after an injection
  (not pills): 5 meals, 25 g. Otherwise steady: 3 meals, 40 g. Returned as `plan` by `GET /api/day` and `/api/ideas`.
- AI sanity limits: `saneMeal` clamps every photo estimate (protein 0-300 g, fiber 0-100 g, calories at least
  protein x4 + fiber x2, range ordered around the estimate). `lib/safety.ts` `screen()` drops any AI sentence with
  dose advice, shame words or emoji; an idea or weekly note that fails is dropped, never shown.
- Photo meals return `protein_low`, `protein_high`, `confidence` (high/medium/low) and, only when low, one `question`.
- Coach memory: `GET/PUT /api/prefs` `{likes[], avoid[], notes}` (12 items of 40 chars each, note 300 chars), used in
  ideas and weekly notes. Table `coach_prefs`.
- Monday note: Vercel Cron `/api/cron/insights` hourly 10:00-21:00 UTC on Mondays, up to `INSIGHTS_BATCH` (150)
  people per run who logged a meal last week and have no note yet. One `[insights] {json}` log line per run.
  `GET /api/insights/latest` returns it, `POST` marks it seen. Table `insights`. AI kind `weekly_note`.
- Logs carry `source`: `health`, `guided` or `manual` (default). Weekly notes count manual strength taps apart
  from guided or Health workouts.
- Widget: `GET /api/widget?day=YYYY-MM-DD` today's protein and water against goals, last and next dose
  (`users.dose_every_days`, set via `PUT /api/me` `doseEveryDays`). Private cache 5 minutes.

## Scoreboard

Vercel Cron `/api/cron/scoreboard` every 6 hours logs one line `[scoreboard] {json}` (lib/scoreboard.ts): totals
(signups, set up, paying, on trial, test or gifted, unknown), first meal within 24 hours, signups in 7 days, D1/D7 for people who signed up in 30 days, the 30-day funnel,
AI cost today/7/30 days and AI users. Aggregates only. The team dashboard reads the newest line from production logs.

- `paying_total` is only people the store bills. `trialing_total`, `test_or_gift_total` (sandbox, granted, family
  shared, refunded) and `pro_unknown_total` are apart (`users.subscription_kind`, lib/subscription.ts `proKind`).
  All four still have full Pro. Before counting, the job re-asks RevenueCat about active people last checked over 5
  hours ago. `trials_total` is every trial ever started, from the app's own event.
- `payers_logging_7d` is the launch goal: billed now, with a saved meal in the last 7 days.
- Trials and payers over time come from real store purchases (`users.sub_*`, lib/subscription.ts `storeHistory`), kept
  from the day this went live. `trial_to_paid_pct` is of trials that are over; `payers_canceled_total` paid once and
  have auto-renew off; `refund_pct` is refunded people of `paid_ever_total`. People whose plan ended are re-asked once
  a day for 120 days. `trials_total` (the app's event) can be higher: it includes test purchases.
- `ai_usd_per_payer_month` is payers' AI cost since they paid (last 30 days), scaled to a full month; empty under 7 paid days.
- `return_72h_pct`: logged or opened the app 24 to 72 hours after signup. `return_72h_logged_pct` and `d7_logged_pct`
  count only what people log themselves, not entries read from Apple Health.
- `first_meal_24h_pct` counts people with a saved meal in their first 24 hours (`meals` table, not the event), of
  `first_meal_24h_people`: signed up in the last 30 days and past their first 24 hours.
- Apple's review account and `@erlanandco.com` accounts are left out of these. Same numbers in `/api/admin/metrics`.

## Retention

`events` and `ai_calls` rows older than 13 months are deleted by the nightly backup job (stated in the privacy policy).

## Backups and restore

Tables backed up: users, meals, logs, feedback, ai_calls, events, coach_prefs, insights, user_settings, waitlist. Left out: eval_runs
(can be made again), sessions and password_resets (everyone logs in again), deletions (only a 60-day list).

- Nightly at 08:00 UTC (`vercel.json` cron -> `/api/cron/backup`): every table, gzip, AES-256-GCM with
  `BACKUP_KEY`, saved to the private Blob store as `backups/sately-YYYY-MM-DD.bin`, read back and checked,
  35 nights kept. Neon's free plan only rewinds 6 hours, so this is the real safety net.
- Tables are read in pages (Neon refuses an answer over 64 MB), users last, so people using the app meanwhile can't break it.
- Restore test: `BACKUP_KEY=... RESTORE_DATABASE_URL=postgres://...@127.0.0.1/restore_test node scripts/restore-test.ts file.bin`
  (refuses any database that isn't local, or isn't empty).
- The whole backup is held in memory: about 1.3 GB at 5,000 people with 30 meals and 30 logs each. Look at it again at 3,000 people.

### Restoring for real

Only with the owner's OK: it replaces what everyone sees. The old database is never written to.

1. If the mistake is under 6 hours old, rewind in Neon instead (Restore, to a time just before it). That loses less.
2. Make a list of who left since the backup, one per line, in `gone.txt`: the ids in the last nightly
   `[deletion] last 60 days` log line and in every "Deleted account" email since (or the `deletions` table, if it can still be
   read), and any waitlist email removed on request. Without it, deleted people come back.
3. Create a NEW, empty Neon database. Download the newest good `backups/sately-YYYY-MM-DD.bin` from the private Blob store.
4. `BACKUP_KEY=... RESTORE_DATABASE_URL=<new database> RESTORE_HOST_OK=<its host> GONE_FILE=gone.txt node scripts/restore-test.ts file.bin`.
   Every line must say ok.
5. Point `DATABASE_URL` in Vercel at the new database and redeploy. Check `/api/health`, then log in with our own account.
6. Everyone has to log in again. Whatever was logged after the backup is gone from the server; tell people if it is more than a few hours.

## Alerts

`/api/health` answers yes/no for database, AI error rate (over a third failing in 2 hours) and AI spend
(past 70% of the daily, free monthly or total monthly limit). `.github/workflows/sately-health.yml` checks it every 2 hours and opens a
GitHub issue assigned to the owner when it fails, closing it when healthy again. Runs once merged to the
default branch.

## Previews never touch real data

Vercel gives preview deployments the production `DATABASE_URL`. `lib/db.ts` refuses it in previews and
only uses `PREVIEW_DATABASE_URL`.

## Vercel settings this needs (production)

`ADMIN_TOKEN`, `CRON_SECRET`, `BACKUP_KEY` (32 random bytes, base64), a private Blob store connected to
the project. Optional: `AI_MODEL`, `AI_DAILY_BUDGET_USD`, `AI_FREE_MONTHLY_BUDGET_USD`, `AI_MONTHLY_BUDGET_USD`, `AI_CALLS_PER_USER_DAY`.

## AI consent and health sources (App Review Dec 23 2026)
- The AI provider is Anthropic only (lib/ai.ts, one client, no fallback). What each feature sends is listed on app/privacy/page.tsx; change both together, and raise CONSENT_VERSION in lib/consent.ts when it grows.
- Consent version: 1 = any yes without a number (app 1.0, first 1.1.0 builds), 2 = the full list. Requests from the phone need a yes; the Monday note needs version 2.
- Weight and anything from Apple Health never go to the AI (lib/coach.ts weekData).
- The review account starts unanswered on each new password; the nightly refresh keeps the reviewer's answer.
- Health sources: lib/sources.ts is the only list. The model answers with ids; titles and links come from the list, links it writes are removed. `sources` ({id,title,publisher,url}, at most 3) is on /coach, /meals, /ideas, /day (each meal and the plan) and /insights/latest (Pro). Re-open every page before changing CHECKED.
