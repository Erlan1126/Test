// A release never loses a Coach rule that is live today. On Dec 24 2026 the big update was missing the live 988 line,
// and every other check was green. The list is live-coach-rules.txt, copied from the live commit.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const at = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const rules = at("./live-coach-rules.txt").split("\n").filter((l) => l.startsWith("- "));
const has = new Set(at("../../server/lib/ai.ts").split("\n"));
test("the list of live rules is there", () => { assert.ok(rules.length >= 10, `${rules.length} rules`); assert.ok(rules.some((r) => r.includes("988"))); });
test("every Coach rule that is live today is still in this version", () => { assert.deepEqual(rules.filter((r) => !has.has(r)), []); });
