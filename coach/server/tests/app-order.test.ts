// The app has no build step, so nothing told us when Today read a value before it was made (Dec 24: Today stopped
// drawing for every free person with a Monday note). TypeScript can see that in plain JavaScript, so ask it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// Used before it is made, used before it is set, no such name (and "did you mean"). Its other complaints are about types.
const NEVER = /error TS(2448|2454|2304|2552):/;

test("the app never uses a name before it exists", () => {
  const r = spawnSync(at("../node_modules/.bin/tsc"), ["--ignoreConfig", "--allowJs", "--checkJs", "--noEmit", "--skipLibCheck", "--target", "esnext", "--module", "esnext",
    "--moduleResolution", "bundler", "--lib", "esnext,dom,dom.iterable", "--listFiles", at("../../app/www/app.js")], { encoding: "utf8", cwd: at("..") });
  assert.match(r.stdout || "", /app\/www\/app\.js$/m, `the check read the app: ${r.error || r.stdout.slice(0, 200)}`);
  assert.deepEqual(r.stdout.split("\n").filter((l) => NEVER.test(l)), []);
});
