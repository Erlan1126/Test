import { randomBytes, scrypt, timingSafeEqual, createHash, type ScryptOptions } from "node:crypto";

// Passwords: scrypt with a per-user salt. Always the async scrypt: one hash takes about 65 ms, and the sync one
// stops every other request on the server while it runs (busy-day test, Dec 23).
const derive = (pw: string, salt: Buffer, len: number, o: ScryptOptions) =>
  new Promise<Buffer>((ok, fail) => scrypt(pw, salt, len, o, (e, key) => (e ? fail(e) : ok(key))));
const N = 16384, R = 8, P = 1;
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await derive(pw, salt, 32, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${h.toString("base64")}`;
}
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [tag, n, r, p, salt, hash] = stored.split("$");
  if (tag !== "scrypt") return false;
  const expected = Buffer.from(hash, "base64");
  const got = await derive(pw, Buffer.from(salt, "base64"), expected.length, { N: +n, r: +r, p: +p });
  return timingSafeEqual(got, expected);
}

// A real scrypt hash of a random password, checked when an email has no account.
let dummy: Promise<string> | null = null;
export const dummyHash = () => (dummy ??= hashPassword(randomBytes(12).toString("hex")));

export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
