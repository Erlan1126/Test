import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

// Passwords: scrypt with a per-user salt.
const N = 16384, R = 8, P = 1;
export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  const h = scryptSync(pw, salt, 32, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${h.toString("base64")}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [tag, n, r, p, salt, hash] = stored.split("$");
  if (tag !== "scrypt") return false;
  const expected = Buffer.from(hash, "base64");
  const got = scryptSync(pw, Buffer.from(salt, "base64"), expected.length, { N: +n, r: +r, p: +p });
  return timingSafeEqual(got, expected);
}

// A real scrypt hash of a random password, checked when an email has no account.
export const DUMMY_HASH = hashPassword(randomBytes(12).toString("hex"));

export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
