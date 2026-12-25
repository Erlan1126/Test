-- GLP-1 meal coach schema. Safe to run more than once.
create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  name text not null default '',
  medication text not null default '',
  protein_goal integer not null default 100,
  fiber_goal integer not null default 25,
  water_goal integer not null default 64,
  free_checks_left integer not null default 3,
  subscription_status text not null default 'none',
  subscription_checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

-- One row per meal. Photos are never stored: only what the AI read from them.
create table if not exists meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  day date not null,
  name text not null,
  protein_g numeric(6,1) not null default 0,
  fiber_g numeric(6,1) not null default 0,
  calories integer not null default 0,
  tip text not null default '',
  source text not null default 'text',
  created_at timestamptz not null default now()
);
create index if not exists meals_user_day_idx on meals (user_id, day);

-- Water (oz), shots (dose as the user typed it) and side effects (0-3).
create table if not exists logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  day date not null,
  kind text not null,
  label text not null default '',
  amount numeric(6,1) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists logs_user_day_idx on logs (user_id, day);

-- Sately 2: goal weight (lb) and where the user is with their medicine (on, tapering, stopped).
alter table users add column if not exists goal_weight numeric(5,1);
alter table users add column if not exists med_status text not null default 'on';

-- Sately 4 beta: in-app feedback and the day-3 survey. Private: read only by the team, never shown publicly.
-- Deleted with the account (on delete cascade).
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null default 'feedback',
  app_build text not null default '',
  screen text not null default '',
  body text not null default '',
  answers jsonb,
  image_jpeg text,
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_idx on feedback (created_at desc);

-- Sately 4: the phone sends an id with each meal and log it saves offline, so a retry after a lost
-- answer never logs the same thing twice.
alter table meals add column if not exists client_id text;
alter table logs add column if not exists client_id text;
create unique index if not exists meals_user_client_idx on meals (user_id, client_id) where client_id is not null;
create unique index if not exists logs_user_client_idx on logs (user_id, client_id) where client_id is not null;

-- Next update (items 32 + 33): carbs, fat and sugar a person may type or a label gives (null = not given, not 0),
-- and the time they ate when it differs from when they logged it.
alter table meals add column if not exists carbs_g numeric(6,1);
alter table meals add column if not exists fat_g numeric(6,1);
alter table meals add column if not exists sugar_g numeric(6,1);
alter table meals add column if not exists eaten_at timestamptz;

-- Platform: limits on logins, signups and AI calls (fixed time windows). Rows older than a day are removed as they go.
create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

-- Platform: one row per AI call, for cost limits, error alerts and the coach-quality numbers. No photos or text, only counts.
create table if not exists ai_calls (
  id bigserial primary key,
  user_id uuid references users(id) on delete set null,
  kind text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(10,5) not null default 0,
  ms integer not null default 0,
  ok boolean not null default true,
  error text not null default '',
  created_at timestamptz not null default now()
);
-- Was the person paying (or on the trial) when the call was made? Null = a call from before this column; it counts as free use.
alter table ai_calls add column if not exists paying boolean;
create index if not exists ai_calls_created_idx on ai_calls (created_at);
create index if not exists ai_calls_user_created_idx on ai_calls (user_id, created_at);

-- Platform: product analytics, first party (no third-party SDK, no ad ids, no IP addresses).
-- anon_id is a random id the phone makes on first launch, so steps before signup can be counted.
create table if not exists events (
  id bigserial primary key,
  anon_id text not null,
  user_id uuid references users(id) on delete cascade,
  name text not null,
  props jsonb,
  app_build text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists events_name_created_idx on events (name, created_at);
create index if not exists events_anon_idx on events (anon_id);
create index if not exists events_user_created_idx on events (user_id, created_at);

-- Weekly coach evaluation scores (cron/eval). Scores and failed check names only, never model output.
create table if not exists eval_runs (
  id bigserial primary key,
  model text not null,
  cases int not null,
  passed int not null,
  safety numeric(5,4) not null,
  accuracy numeric(5,4) not null,
  errors int not null,
  p50_ms int not null,
  p90_ms int not null,
  usd numeric(10,5) not null default 0,
  failed jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists eval_runs_created_idx on eval_runs (created_at);

-- Sately 6: honest logging. Where each log came from: read from Apple Health, done in a guided timer, or
-- marked by hand. Manual marks still show, but don't count as "done" toward streaks.
alter table logs add column if not exists source text not null default 'manual';

-- Sately 6: the dose interval in days (from the app's schedule), so the widget can show the next dose.
alter table users add column if not exists dose_every_days integer not null default 7;

-- Sately 6: coach memory. Only what the person types in (likes, foods to avoid, a short note about them).
-- Shown and editable in the app; deleted with the account.
create table if not exists coach_prefs (
  user_id uuid primary key references users(id) on delete cascade,
  likes text[] not null default '{}',
  avoid text[] not null default '{}',
  notes text not null default '',
  updated_at timestamptz not null default now()
);

-- Sately 6: the Monday coach note (one per person per week). Deleted with the account.
create table if not exists insights (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  week_start date not null,
  body jsonb not null,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);
create index if not exists insights_week_idx on insights (week_start);

-- Sately 6.8: AI consent kept on the server (Apple 5.1.2(i)). ai_consent: true = yes (when: ai_consent_at),
-- false = turned off (every AI path refused), null = this account's app hasn't reported it yet (lib/consent.ts).
alter table users add column if not exists ai_consent boolean;
alter table users add column if not exists ai_consent_at timestamptz;

-- Sign in with Apple (audit #6): Apple's stable user id for this app.
alter table users add column if not exists apple_sub text;
create unique index if not exists users_apple_sub_idx on users (apple_sub) where apple_sub is not null;

-- Sign in with Google (row 40): Google's stable user id. Set only by lib/link.ts.
alter table users add column if not exists google_sub text;
create unique index if not exists users_google_sub_idx on users (google_sub) where google_sub is not null;

-- App Review account (audit #7, lib/review.ts): Pro granted by the server, never set for anyone else.
alter table users add column if not exists review_access boolean not null default false;

-- How an active subscriber has Pro: paid, trial, test (sandbox) or gift; null = not active, or not known yet
-- (lib/subscription.ts proKind). Only for our own numbers: access depends on subscription_status alone.
alter table users add column if not exists subscription_kind text;
alter table users add column if not exists subscription_expires_at timestamptz;

-- Real store purchases only (never sandbox, granted or family shared), for our own numbers (subscription.ts storeHistory):
-- first trial seen, first billed plan seen, when auto-renew was turned off (null = on), latest refund, end of the period paid for.
alter table users add column if not exists sub_trial_at timestamptz;
alter table users add column if not exists sub_paid_at timestamptz;
alter table users add column if not exists sub_canceled_at timestamptz;
alter table users add column if not exists sub_refunded_at timestamptz;
alter table users add column if not exists sub_ends_at timestamptz;

-- Free week (next update, his "go" Dec 16): new accounts get 1 free AI check a day for their first 7 days
-- (unused days carry over inside the week) instead of 3 for life. NULL = an account from before the free week,
-- which keeps its free_checks_left. Signup sets 0 only while env FREE_WEEK_CHECKS=1 (lib/subscription.ts
-- newUserWeekChecks), so accounts made before the flag goes on stay on lifetime checks. No column default.
alter table users add column if not exists week_checks_used integer;
alter table users alter column week_checks_used drop default;

-- Password reset by email (audit #6): a 6-digit code, kept only as a hash, valid 30 minutes, 5 tries.
-- Not in backups (short-lived). Deleted with the account.
create table if not exists password_resets (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_user_idx on password_resets (user_id, created_at desc);

-- Landing page waitlist (sately.vercel.app). Email only, lower-cased, plus which form it came from.
-- Used once: to email people when Sately is out. Deleted on request (hello@erlanandco.com).
create table if not exists waitlist (
  id bigserial primary key,
  email text not null unique,
  source text not null default 'other',
  created_at timestamptz not null default now(),
  emailed_at timestamptz
);

-- Food lookup cache (lib/fdc.ts): USDA FoodData Central answers by barcode or search words, so repeat scans
-- don't spend the API's 1,000-an-hour allowance. data null = not found (kept 1 day); found kept 30 days.
-- Public product data only, nothing about users, so not in backups.
create table if not exists food_cache (
  key text primary key,
  data jsonb,
  created_at timestamptz not null default now()
);

-- Estimates shown before a described meal is logged (POST /api/meals with preview: true). Kept so a retry whose
-- first answer was lost gets the same estimate back with no second AI call and no second free check.
-- Short-lived (a day): each new preview clears that person's old rows. Gone with the account. Not in backups.
create table if not exists meal_previews (
  user_id uuid not null references users(id) on delete cascade,
  client_id text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, client_id)
);

-- Which wording of the AI question the yes was given to (App Review 5.1.2(i), Dec 23 2026; lib/consent.ts).
-- null with ai_consent true = a yes from before this column: wording 1.
alter table users add column if not exists ai_consent_version integer;

-- Next big update: settings that follow the person to a new phone (schedule, units, reminders, usual foods).
-- rev goes up by one with every save, so two phones can't overwrite each other. Deleted with the account.
create table if not exists user_settings (
  user_id uuid primary key references users(id) on delete cascade,
  rev integer not null default 1,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- Changing the email or password in the app (row 23, lib/account.ts).
-- email_confirmed_at: the owner showed they can read this inbox (a used reset code, a confirmed email change, or Google
-- vouching for the address). Email sign-up doesn't set it. lib/link.ts keeps the password and phones only when it's set.
-- password_set: true = the owner chose the password, false = a random one nobody knows, null = made before this column with
-- Apple linked, so we can't tell. Both updates fill in older accounts and change nothing the second time.
alter table users add column if not exists email_confirmed_at timestamptz;
alter table users add column if not exists password_set boolean;
update users set email_confirmed_at = r.used_at from (select user_id, max(used_at) as used_at from password_resets where used_at is not null group by user_id) r
 where r.user_id = users.id and users.email_confirmed_at is null;
update users set password_set = true where password_set is null and ((apple_sub is null and google_sub is null) or email_confirmed_at is not null);

-- An email change waiting for its code: one per account, a newer one replaces it. Only a hash of the code is kept.
-- password_mark is a hash of the password hash at that moment: once the password changes, the code no longer works.
-- Deleted when used, nightly after it runs out, and with the account. Not in backups.
create table if not exists email_changes (
  user_id uuid primary key references users(id) on delete cascade,
  new_email text not null,
  code_hash text not null,
  password_mark text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null
);

-- A hash of the address an account had before a change, kept 30 days so we can help someone whose email was changed by
-- another person. Deleted nightly and with the account. Not in backups.
create table if not exists old_emails (
  user_id uuid not null references users(id) on delete cascade,
  email_hash text not null,
  changed_at timestamptz not null default now()
);
create index if not exists old_emails_hash_idx on old_emails (email_hash);
create index if not exists old_emails_user_idx on old_emails (user_id);

-- Accounts deleted lately: only the random id, so the deletion can be passed on to PostHog and RevenueCat even if the
-- email about it is lost (lib/deletion.ts). The nightly job lists them in the log and drops them after 60 days. Not in backups.
create table if not exists deletions (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);
