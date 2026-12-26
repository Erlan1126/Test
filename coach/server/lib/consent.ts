// AI consent lives on the server (audit must-fix #1/#2): turning AI off in the app stops every AI path for the
// account, and background AI work (the Monday note) runs only for people who said yes on the server.
// Transition: builds before 6.8 ask on the phone but never tell the server (ai_consent is null). Their requests
// stay allowed because the phone already gated them, unless AI_CONSENT_STRICT=1. Set that once every tester is
// on 6.8 or later; then null is refused too.
import { q } from "./db.ts";
import { HttpError } from "./errors.ts";

export const CONSENT_ERROR = "Turn on AI in You to use this.";
const strict = () => process.env.AI_CONSENT_STRICT === "1";

/** Pure: may a request go to the AI for this consent state? */
export function consentAllows(state: boolean | null, strictMode = strict()): boolean {
  return state === true || (state === null && !strictMode);
}
export async function consentState(userId: string): Promise<boolean | null> {
  const [r] = await q<{ ai_consent: boolean | null }>("select ai_consent from users where id = $1", [userId]);
  return r?.ai_consent ?? null;
}
export async function aiOk(userId: string): Promise<boolean> {
  return (await consentState(userId)) === true;
}
/** The wording people agree to now. 2 (Dec 2026) names Anthropic and lists everything that is sent. 1 is every yes
 * before it, and any yes that comes without a number (app 1.0 and the first 1.1.0 test builds). Raise it, together
 * with the app's sheet, whenever what is sent or who gets it changes. */
export const CONSENT_VERSION = 2;
/** A yes to older wording still lets that phone's own requests through, because its app showed that wording first.
 * Work we start ourselves (the Monday note) needs a yes to the current wording. A second phone with the old app never
 * lowers a newer yes; turning AI off clears it. */
export async function setAiConsent(userId: string, on: boolean, version = 1): Promise<boolean> {
  await q(`update users set ai_consent = $2,
             ai_consent_at = case when not $2 then null when ai_consent is true and coalesce(ai_consent_version, 1) >= $3::int then coalesce(ai_consent_at, now()) else now() end,
             ai_consent_version = case when not $2 then null when ai_consent is true then greatest(coalesce(ai_consent_version, 1), $3::int) else $3::int end
           where id = $1`, [userId, on, version]);
  return on;
}
export async function consentVersion(userId: string): Promise<number | null> {
  const [r] = await q<{ v: number | null }>("select case when ai_consent then coalesce(ai_consent_version, 1) end as v from users where id = $1", [userId]);
  return r?.v ?? null;
}
/** Throws 403 {code: "ai_consent"} when this person turned AI off (or never said yes, in strict mode). */
export async function requireAiConsent(userId: string) {
  if (!consentAllows(await consentState(userId))) throw new HttpError(403, CONSENT_ERROR, "ai_consent");
}
