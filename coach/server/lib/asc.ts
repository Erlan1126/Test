// Proves a caller holds Sately's App Store Connect API key without sharing any new secret: the release
// workflow already signs short-lived ASC tokens (ES256, at most 20 minutes) for its own Apple calls. We pass
// such a token straight to Apple and accept the caller only if Apple answers with the Sately app.
// Apple checks the signature; we only check the token is short-lived and meant for App Store Connect.
const ASC = "https://api.appstoreconnect.apple.com";
export const bundleId = () => process.env.APPLE_BUNDLE_ID || "com.erlenco.sately";

type Jwt = { header: { alg?: string; kid?: string }; payload: { aud?: string; exp?: number; iat?: number; iss?: string } };

export function readJwt(token: string): Jwt | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const dec = (s: string) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));
    return { header: dec(parts[0]), payload: dec(parts[1]) };
  } catch { return null; }
}

/** Pure: is this the shape of an App Store Connect API token that is valid now and lives 20 minutes or less? */
export function looksLikeAscToken(t: Jwt | null, now = Date.now()): boolean {
  if (!t || t.header.alg !== "ES256" || !t.header.kid || t.payload.aud !== "appstoreconnect-v1") return false;
  const exp = Number(t.payload.exp), sec = now / 1000;
  if (!Number.isFinite(exp) || exp <= sec || exp - sec > 20 * 60 + 30) return false;
  return true;
}

/** True when Apple accepts the token and it can see the Sately app. */
export async function holdsAscKey(token: string, opts: { fetchFn?: typeof fetch; now?: number } = {}): Promise<boolean> {
  if (!looksLikeAscToken(readJwt(token), opts.now)) return false;
  const res = await (opts.fetchFn ?? fetch)(`${ASC}/v1/apps?filter[bundleId]=${encodeURIComponent(bundleId())}&limit=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return false;
  const j = (await res.json().catch(() => null)) as { data?: { attributes?: { bundleId?: string } }[] } | null;
  return j?.data?.[0]?.attributes?.bundleId === bundleId();
}
