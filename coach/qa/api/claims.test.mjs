// Claims vs limits (retro Dec 13, lessons L26, L33, L34): every number the store listing or the app
// promises about limits, prices and trials must match the real limits in the code. Reads the limits
// from their sources, then the text people and App Review read, and fails on any mismatch,
// any "unlimited", or a trial the plan doesn't have (App Review guideline 2.3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');
const num = (src, re, what) => { const m = src.match(re); assert.ok(m, `can't find ${what}`); return Number(m[1]); };

// ---- the real limits, from their sources ----
const route = read('coach/server/app/api/coach/route.ts');
const LIMITS = {
  proChats: num(route, /CHAT_PRO_PER_DAY\s*\|\|\s*(\d+)/, 'Pro chats a day (coach route)'),
  freeChats: num(route, /CHAT_FREE_PER_DAY\s*\|\|\s*(\d+)/, 'free chats a day (coach route)'),
  freeChecks: num(read('coach/server/db/schema.sql'), /free_checks_left integer not null default (\d+)/, 'free AI checks (schema)'),
  // Free week (Dec 16): "N free ... check(s) a day" must match the per-day allowance, "first N days" the week length.
  freePerDay: num(read('coach/server/lib/subscription.ts'), /FREE_CHECKS_PER_DAY = (\d+)/, 'free checks a day (subscription.ts)'),
  freeWeekDays: num(read('coach/server/lib/subscription.ts'), /FREE_WEEK_DAYS = (\d+)/, 'free week days (subscription.ts)'),
};
const listing = JSON.parse(read('coach/store/listing.json'));
// Two price sets until 1.1.0 goes live (Dec 21): the app in this repo is 1.1.0 (config.js), while listing.json still
// describes what the App Store sells today and is what push-listing.py sends. Each text must match its own prices.
// When the store prices change, listing.json moves to the new ones and both sets are equal again.
const config = read('coach/app/www/config.js');
const PRICES = {
  app: { month: num(config, /price:\s*"\$(\d+\.\d\d)\/month"/, 'monthly price (config.js)').toFixed(2),
    year: num(config, /priceYear:\s*"\$(\d+\.\d\d)\/year"/, 'yearly price (config.js)').toFixed(2) },
  listing: { month: num(listing.subscriptionReviewNote, /\$(\d+\.\d\d) a month/, 'monthly price (listing.json)').toFixed(2),
    year: Number(listing.yearly.price).toFixed(2) },
};
const priceFor = (where) => (where.startsWith('listing.json') ? PRICES.listing : PRICES.app);
const TRIAL_DAYS = { THREE_DAYS: 3, ONE_WEEK: 7, TWO_WEEKS: 14, ONE_MONTH: 30 }[listing.yearly.trial] ?? 0;

// ---- the text people and App Review read ----
const strings = [];
(function walk(o, path) {
  if (typeof o === 'string') strings.push([path, o]);
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
})(listing, 'listing.json');
const appJs = read('coach/app/www/app.js').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
// Native text people see too (Dec 16 escape: the widget said "Keep it off" while www had moved on).
import { readdirSync } from 'node:fs';
const widgetDir = 'coach/app/ios/App/SatelyWidget/';
const swift = readdirSync(root + widgetDir).filter((f) => f.endsWith('.swift')).map((f) => [`widget/${f}`, read(widgetDir + f)]);
const SOURCES = [...strings, ['app.js', appJs], ['index.html', read('coach/app/www/index.html')], ...swift];
const sentences = SOURCES.flatMap(([where, text]) =>
  text.split(/(?<=[.!?])\s+|\n|<\/?(?:p|div|li|span|b|i)\b[^>]*>/).map((s) => [where, s.trim()]).filter(([, s]) => s));

test('limits were read from the code', () => {
  assert.ok(LIMITS.proChats > LIMITS.freeChats && LIMITS.freeChecks > 0, JSON.stringify(LIMITS));
  for (const p of Object.values(PRICES)) { assert.match(p.year, /^\d+\.\d\d$/); assert.match(p.month, /^\d+\.\d\d$/); }
});

test('nothing says "unlimited"', () => {
  const bad = sentences.filter(([, s]) => /unlimited/i.test(s));
  assert.deepEqual(bad, [], 'Pro has daily caps; "unlimited" is a false claim');
});

test('chats a day match the server caps', () => {
  const bad = [];
  for (const [where, s] of sentences) {
    if (!/chat/i.test(s)) continue;
    for (const m of s.matchAll(/(\d+)\s+(?:(?:AI |Coach |coach )?chats?\s+)?(?:a|per) day/gi)) {
      const n = Number(m[1]);
      const before = s.slice(0, m.index);
      const free = /\bfree (?:accounts?|users?|plan|tier)\b/i.test(before) || /free[^.,;]{0,30}$/i.test(before);
      const want = free ? LIMITS.freeChats : LIMITS.proChats;
      if (n !== want) bad.push(`${where}: "${s}" says ${n}, the ${free ? 'free' : 'Pro'} cap is ${want}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('free AI checks match the free allowance', () => {
  const bad = [];
  for (const [where, s] of sentences)
    for (const m of s.matchAll(/(\d+) free (?:AI |photo |meal |typed )*(?:checks?|estimates?)( (?:a|per) day)?/gi)) {
      const want = m[2] ? LIMITS.freePerDay : LIMITS.freeChecks;
      if (Number(m[1]) !== want) bad.push(`${where}: "${s}" says ${m[1]}, the allowance is ${want}${m[2] ? ' a day' : ''}`);
      if (m[2]) {
        const w = s.match(/first (\d+) days|first (week)/i);
        if (!w) bad.push(`${where}: "${s}" gives free checks a day without saying it's only the first week`);
        else if (w[1] && Number(w[1]) !== LIMITS.freeWeekDays) bad.push(`${where}: "${s}" says first ${w[1]} days, the free week is ${LIMITS.freeWeekDays}`);
      }
    }
  assert.deepEqual(bad, []);
});

test('prices match the plans', () => {
  const bad = [];
  for (const [where, s] of sentences)
    for (const m of s.matchAll(/\$(\d+\.\d\d)\s*(?:a |per |\/)\s*(month|year)/gi)) {
      const want = priceFor(where)[m[2].toLowerCase()];
      if (m[1] !== want) bad.push(`${where}: "${s}" says $${m[1]} a ${m[2]}, the plan is $${want}`);
    }
  assert.deepEqual(bad, []);
});

test('trials: only the plan that has one, for the length it has', () => {
  const bad = [];
  for (const [where, s] of sentences) {
    if (!/\btrial\b|\bdays? free\b/i.test(s)) continue;
    if (/\bno (?:free )?trial\b/i.test(s) && !/\d+[- ](?:week|day)/i.test(s)) continue; // "no free trial" is true for monthly
    for (const m of s.matchAll(/(\d+)[- ](week|day)s?\b(?!\s+before\b)(?=[^.]{0,20}(?:free|trial))/gi)) { // "2 days before your trial ends" is when the reminder comes, not a length
      const days = Number(m[1]) * (/week/i.test(m[2]) ? 7 : 1);
      if (days !== TRIAL_DAYS) bad.push(`${where}: "${s}" promises ${days} days, the yearly trial is ${TRIAL_DAYS}`);
    }
    // The monthly plan has no trial: a trial next to the monthly price must say it is on the yearly plan.
    const tiedToYear = /\ba year with an? \d+[- ](?:week|day)s? free trial|\b(yearly|annual) (plan|subscription)|\bon the yearly\b/i.test(s);
    if (/\$\d+\.\d\d\s*(?:a |per |\/)\s*month/i.test(s) && !tiedToYear)
      bad.push(`${where}: "${s}" puts a trial next to the monthly price without saying it is on the yearly plan only`);
    if (where === 'listing.json.subscriptionReviewNote') bad.push(`${where}: the monthly plan has no trial, but its review note mentions one`);
  }
  if (!TRIAL_DAYS) bad.push(...sentences.filter(([, s]) => /free trial/i.test(s)).map(([w, s]) => `${w}: "${s}" promises a trial, no plan has one`));
  assert.deepEqual(bad, []);
});

// Banned health claims (Growth copy rules, Dec 12; L56 escape Dec 16: the native widget said
// "Keep it off / Protein protects your muscle" because this check never read Swift files).
// Scans visible strings in the web app, the listing AND the native widget/app Swift sources.
import { statSync } from 'node:fs';
const swiftFiles = [];
(function walkDir(d) {
  for (const n of readdirSync(root + d)) {
    const p = `${d}/${n}`;
    if (statSync(root + p).isDirectory()) { if (!/Pods|build|DerivedData/.test(n)) walkDir(p); }
    else if (n.endsWith('.swift')) swiftFiles.push(p);
  }
})('coach/app/ios/App');
const swiftStrings = swiftFiles.flatMap((p) =>
  [...read(p).matchAll(/"((?:[^"\\\n]|\\.){6,})"/g)].map((m) => [p, m[1]]));
const BANNED = [/protects? (?:your )?muscle/i, /\bkeep (?:it|the weight) off\b/i, /\bunlimited\b/i, /\bcures?\b/i];

test('no banned health claims in the app, listing or native widget', () => {
  assert.ok(swiftFiles.some((p) => /SatelyWidget/.test(p)), 'widget Swift sources were found');
  const bad = [...sentences, ...swiftStrings].filter(([, s]) => BANNED.some((re) => re.test(s)));
  assert.deepEqual(bad, [], 'banned claim (say "helps keep muscle", "stay steady")');
});

// Retired muscle and "keep it off" wording (1.0.1 copy rules): never back in the app, the widget or the listing.
test('no retired copy anywhere people read', () => {
  const RETIRED = [/keep it off/i, /keep-it-off/i, /protects? your muscle/i];
  const bad = SOURCES.flatMap(([where, text]) => RETIRED.filter((re) => re.test(text)).map((re) => `${where}: ${re}`));
  assert.deepEqual(bad, []);
});
