// The App Review account (audit #7). Apple's reviewers need to sign in and see every paid feature, so this one
// account gets Pro from the server (users.review_access) instead of from an App Store purchase, plus two weeks
// of believable sample data. Its password is new for every submission: the release workflow makes one, sends
// it here (POST /api/admin/review-account, REVIEW_SETUP_TOKEN) and puts it in App Store Connect's review notes.
import { q } from "./db.ts";
import { hashPassword } from "./crypto.ts";

export const REVIEW_DAYS = 14;
export const reviewEmail = () => (process.env.REVIEW_EMAIL || "appreview@erlanandco.com").trim().toLowerCase();

type Meal = { day: string; name: string; protein_g: number; fiber_g: number; calories: number; source: string };
type LogRow = { day: string; kind: string; label: string; amount: number; source: string };

const MEALS: [string, number, number, number][] = [
  ["Greek yogurt with berries and chia", 24, 7, 290],
  ["Two eggs and whole-grain toast", 18, 4, 330],
  ["Cottage cheese and pineapple", 22, 1, 210],
  ["Protein shake", 30, 3, 180],
  ["Chicken and black bean bowl", 38, 11, 520],
  ["Turkey and avocado wrap", 29, 8, 430],
  ["Lentil soup with a side salad", 19, 14, 380],
  ["Tuna salad on crackers", 26, 3, 340],
  ["Salmon, rice and broccoli", 34, 5, 540],
  ["Tofu stir-fry with vegetables", 22, 7, 410],
  ["Lean beef chili", 31, 10, 460],
  ["Shrimp tacos with slaw", 27, 6, 440],
];
const SNACKS: [string, number, number, number][] = [
  ["String cheese and an apple", 8, 4, 180],
  ["Edamame", 11, 5, 120],
  ["Turkey jerky", 12, 0, 90],
  ["Hummus and carrots", 5, 6, 160],
];

/** Its email and password are saved with Apple and Google and used by the nightly refresh, so the app can't change them. */
export const isReviewAccount = (u: { email: string; reviewAccess?: boolean }) => u.reviewAccess === true || u.email === reviewEmail();

/** ISO day `n` days before `day` (both YYYY-MM-DD). */
export function minusDays(day: string, n: number): string {
  return new Date(Date.parse(day + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
}

/** Today's date where Apple's reviewers work (Cupertino). */
export const reviewToday = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

/**
 * Pure and deterministic: sample data for the `days` days ending on `today`. A weekly shot (with a mild day of
 * nausea after it), protein usually near the 110 g goal, water, strength twice a week, a weigh-in every few days
 * trending gently down. Today itself is only half done, so the Today screen shows progress still to make.
 */
export function sampleData(today: string, days = REVIEW_DAYS): { meals: Meal[]; logs: LogRow[] } {
  const meals: Meal[] = [];
  const logs: LogRow[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = minusDays(today, i);
    const k = days - 1 - i; // 0 = oldest day
    const isToday = i === 0;
    const pick = (list: typeof MEALS, j: number) => list[(k * 3 + j) % list.length];
    const plates = isToday ? [pick(MEALS, 0), pick(MEALS, 4)] : [pick(MEALS, 0), pick(MEALS, 4), pick(MEALS, 8)];
    if (!isToday && k % 2 === 0) plates.push(SNACKS[k % SNACKS.length]);
    plates.forEach(([name, p, f, c], j) =>
      meals.push({ day, name, protein_g: p, fiber_g: f, calories: c, source: j === 0 && k % 3 === 0 ? "usual" : "quick" }));

    logs.push({ day, kind: "water", label: "", amount: isToday ? 32 : 48 + (k % 3) * 8, source: "manual" });
    if (k % 7 === 2) logs.push({ day, kind: "shot", label: "0.5 mg", amount: 0, source: "manual" });
    if (k % 7 === 3) logs.push({ day, kind: "symptom", label: "nausea", amount: 1, source: "manual" });
    if (!isToday && (k % 7 === 1 || k % 7 === 4)) logs.push({ day, kind: "strength", label: "Full body", amount: 25, source: "guided" });
    if (k % 3 === 0) logs.push({ day, kind: "weight", label: "", amount: Math.round((212 - k * 0.25) * 10) / 10, source: "manual" });
  }
  return { meals, logs };
}

/**
 * Creates or resets the review account. With a password, sets it (and signs out old sessions); without one,
 * only refreshes the sample data. Always replaces the last REVIEW_DAYS days of meals and logs, so the account
 * looks lived-in whenever a reviewer opens it. Returns null when there is no account and no password to make one.
 */
export async function resetReviewAccount(password: string | null, today = reviewToday(), askAiAgain = false) {
  const email = reviewEmail();
  let [u] = await q<{ id: string }>("select id from users where email = $1", [email]);
  let created = false;
  if (!u && !password) return null;
  if (!u) {
    [u] = await q<{ id: string }>("insert into users (email, password_hash, password_set) values ($1, $2, true) returning id", [email, await hashPassword(password!)]);
    created = true;
  } else if (password) {
    await q("update users set password_hash = $2 where id = $1", [u.id, await hashPassword(password)]);
    await q("delete from sessions where user_id = $1", [u.id]);
  }
  await q(
    `update users set review_access = true, name = 'Sam', medication = 'Zepbound', med_status = 'on', dose_every_days = 7,
            protein_goal = 110, fiber_goal = 25, water_goal = 64, goal_weight = 185
      where id = $1`, [u.id]);
  // Consent is the reviewer's to give: a new submission starts unanswered, so the app asks and nothing goes to the AI
  // first (a new password, or askAiAgain to keep the password). The nightly refresh keeps their answer. (It used to say yes for them every night, even after a no.)
  if (password || askAiAgain) await q("update users set ai_consent = null, ai_consent_at = null, ai_consent_version = null where id = $1", [u.id]);
  await q("insert into coach_prefs (user_id, likes, avoid, notes) values ($1, $2, $3, $4) on conflict (user_id) do nothing",
    [u.id, ["Greek yogurt", "chicken", "berries"], ["very spicy food"], "Works days, cooks simple dinners."]);

  const from = minusDays(today, REVIEW_DAYS - 1);
  await q("delete from meals where user_id = $1 and day >= $2", [u.id, from]);
  await q("delete from logs where user_id = $1 and day >= $2", [u.id, from]);
  const { meals, logs } = sampleData(today);
  await q(
    `insert into meals (user_id, day, name, protein_g, fiber_g, calories, source)
     select $1, x.day::date, x.name, x.protein_g, x.fiber_g, x.calories, x.source
       from jsonb_to_recordset($2::jsonb) as x(day text, name text, protein_g numeric, fiber_g numeric, calories int, source text)`,
    [u.id, JSON.stringify(meals)]);
  await q(
    `insert into logs (user_id, day, kind, label, amount, source)
     select $1, x.day::date, x.kind, x.label, x.amount, x.source
       from jsonb_to_recordset($2::jsonb) as x(day text, kind text, label text, amount numeric, source text)`,
    [u.id, JSON.stringify(logs)]);
  return { email, created, from, to: today, meals: meals.length, logs: logs.length };
}
