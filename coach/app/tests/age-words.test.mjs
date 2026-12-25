// The privacy page says what the phone keeps about age. With adults only on, the app also keeps an "under 18" answer,
// so the page must say so, and only then (found Dec 25: the app was set to adults only, the page had the other words).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
test("the privacy page says what the app is set to keep about age", () => {
  const adultsOnly = /^\s*adultsOnly:\s*true\b/m.test(read("../www/config.js"));
  const page = read("../../server/app/privacy/page.tsx");
  assert.match(page, /<h2>Your age range<\/h2>/);
  assert.equal(/or that the answer was under 18/.test(page), adultsOnly, `adultsOnly is ${adultsOnly} in config.js, the page says otherwise`);
});
