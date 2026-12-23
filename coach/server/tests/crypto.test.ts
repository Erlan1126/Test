import { test } from "node:test";
import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { hashPassword, verifyPassword } from "../lib/crypto.ts";

test("a password checks against its own hash only", async () => {
  const h = await hashPassword("correct horse 42");
  assert.equal(await verifyPassword("correct horse 42", h), true);
  assert.equal(await verifyPassword("correct horse 43", h), false);
  assert.equal(await verifyPassword("x", "plain$text"), false);
});

test("hashes saved before the async change still work", async () => {
  const salt = Buffer.from("0123456789abcdef");
  const old = `scrypt$16384$8$1$${salt.toString("base64")}$${scryptSync("old password", salt, 32, { N: 16384, r: 8, p: 1 }).toString("base64")}`;
  assert.equal(await verifyPassword("old password", old), true);
});

test("other work goes on while a password is hashed", async () => {
  let done = false, turns = 0;
  const work = Promise.resolve(hashPassword("correct horse 42")).then(() => { done = true; });
  while (!done) { await new Promise((r) => setImmediate(r)); if (!done) turns++; }
  await work;
  assert.ok(turns > 1, `the server was stuck during the hash (${turns} turns)`);
});
