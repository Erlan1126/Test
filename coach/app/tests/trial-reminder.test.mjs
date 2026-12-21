// Trial reminder timing (Codex review, Dec 21): from the store-confirmed expiry, with a buffer before the cancel cutoff.
process.env.TZ = "America/New_York";
import { test } from "node:test";
import assert from "node:assert/strict";
import { trialReminderPlan } from "../www/lib.js";

const H = 3600e3;
const at = (iso) => Date.parse(iso);
const local = (ms) => { const d = new Date(ms); return { day: d.getDate(), hour: d.getHours(), min: d.getMinutes() }; };

test("7-day trial bought at noon: reminder 2 days ahead, inside waking hours, a day before Apple's cutoff", () => {
  const now = at("2027-01-12T12:00:00-05:00"), end = now + 7 * 24 * H;
  const p = trialReminderPlan({ expiresAt: new Date(end).toISOString(), now, store: "ios" });
  assert.equal(p.at, end - 48 * H);
  assert.deepEqual(local(p.at), { day: 17, hour: 12, min: 0 });
  assert.ok(p.at <= p.cutoff - 24 * H, "at least a day before the 24-hour cutoff");
  assert.match(p.body, /Settings → your name → Subscriptions/);
  assert.match(p.body, /cancel by/);
});

test("expiry 48 h ahead lands at night: moved EARLIER to 8 PM, never later", () => {
  const end = at("2027-01-19T07:30:00-05:00"); // 48 h before = 7:30 AM Jan 17 -> the evening before, 8 PM Jan 16
  const p = trialReminderPlan({ expiresAt: end, now: at("2027-01-12T07:30:00-05:00"), store: "ios" });
  assert.deepEqual(local(p.at), { day: 16, hour: 20, min: 0 });
  const late = trialReminderPlan({ expiresAt: at("2027-01-19T23:15:00-05:00"), now: at("2027-01-12T23:15:00-05:00") });
  assert.deepEqual(local(late.at), { day: 17, hour: 20, min: 0 });
  for (const q of [p, late]) assert.ok(q.at < q.cutoff);
});

test("an early expiry (short trial or late confirmation) reminds in 5 minutes if still well before the cutoff, else promises nothing", () => {
  const now = at("2027-01-12T12:00:00-05:00");
  const soon = trialReminderPlan({ expiresAt: now + 30 * H, now, store: "ios" }); // cutoff in 6 h
  assert.equal(soon.at, now + 5 * 60e3);
  assert.equal(trialReminderPlan({ expiresAt: now + 25 * H, now, store: "ios" }), null, "Apple cutoff under an hour away: no reminder");
  assert.ok(trialReminderPlan({ expiresAt: now + 25 * H, now, store: "android" }), "Google charges at the end, so 25 h is still enough");
  assert.equal(trialReminderPlan({ expiresAt: now - 1, now }), null, "already ended");
});

test("unknown or unreadable expiry: no plan, so nothing timed is promised", () => {
  for (const v of [null, undefined, "", "not a date", NaN]) assert.equal(trialReminderPlan({ expiresAt: v, now: Date.now() }), null);
});

test("daylight saving: the 48-hour gap is real hours across the March change, and the hour check uses local time", () => {
  // DST starts Sun Mar 14 2027 2 AM in New York. Expiry Mar 15 10:00 EDT -> 48 h earlier is Mar 13 09:00 EST.
  const end = at("2027-03-15T10:00:00-04:00");
  const p = trialReminderPlan({ expiresAt: end, now: at("2027-03-08T10:00:00-05:00") });
  assert.equal(end - p.at, 48 * H);
  assert.deepEqual(local(p.at), { day: 13, hour: 9, min: 0 });
  // Fall back (Nov 7 2027): expiry Nov 8 07:30 EST -> 48 real hours earlier is Nov 6 08:30 EDT (clock hour moved by
  // the change) -> before 9 AM, so the evening before, 8 PM Nov 5.
  const q = trialReminderPlan({ expiresAt: at("2027-11-08T07:30:00-05:00"), now: at("2027-11-01T08:30:00-04:00") });
  assert.deepEqual(local(q.at), { day: 5, hour: 20, min: 0 });
  assert.ok(q.at < q.cutoff - 24 * H);
});

test("other time zones: same instant rules, local waking hours", () => {
  process.env.TZ = "Asia/Tokyo";
  try {
    const end = at("2027-01-19T00:30:00+09:00"); // 48 h before = 00:30 Jan 17 Tokyo -> 8 PM Jan 16
    const p = trialReminderPlan({ expiresAt: end, now: at("2027-01-12T00:30:00+09:00") });
    assert.deepEqual(local(p.at), { day: 16, hour: 20, min: 0 });
  } finally { process.env.TZ = "America/New_York"; }
});

test("Google Play wording: its own subscription path and no 24-hour rule", () => {
  const now = at("2027-01-12T12:00:00-05:00");
  const p = trialReminderPlan({ expiresAt: now + 7 * 24 * H, now, store: "android" });
  assert.match(p.body, /Play Store → your profile → Payments & subscriptions → Subscriptions/);
  assert.doesNotMatch(p.body, /Settings → your name/);
  assert.match(p.body, /cancel before then/);
  assert.equal(p.cutoff, now + 7 * 24 * H);
});
