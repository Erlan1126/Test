// Promise T5: every paid build has a cost line. The build prints it, and RELEASES.md keeps it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const RATE = { mac_mini_m2: "0.095", linux_x2: "0.045" };

test("every Codemagic workflow starts the cost clock and prints the cost, at its machine's price", () => {
  const blocks = readFileSync(root + "codemagic.yaml", "utf8").split(/^(?=  [a-z][a-z0-9-]*:(?: &\w+)?$)/m).slice(1);
  assert.ok(blocks.length >= 9);
  let last = "";
  for (const b of blocks) {
    const name = b.trim().split(":")[0];
    const type = (/instance_type: (\w+)/.exec(b) || [])[1] || (/<<: \*sately_android/.test(b) ? "linux_x2" : "");
    assert.ok(RATE[type], `${name}: no price known for machine "${type}"`);
    assert.ok(b.includes(`build-cost.sh" end ${RATE[type]} ${name}`), `${name}: no cost line at the end`);
    if (/^    scripts:/m.test(b)) assert.match(b, /^    scripts:\n      - name: Start the cost clock\n        script: bash "\$CM_BUILD_DIR\/coach\/app\/scripts\/build-cost.sh" start/m, `${name}: the clock must start first`);
    last = name;
  }
  assert.ok(last);
});

test("no empty value in codemagic.yaml: Codemagic refuses the whole file and starts no build (L82)", () => {
  const lines = readFileSync(root + "codemagic.yaml", "utf8").split("\n");
  const empty = lines.flatMap((l, i) => (/^\s*(?:- )?[\w-]+:\s*(?:""|''|null|~)\s*(?:#.*)?$/.test(l) ? [`${i + 1}: ${l.trim()}`] : []));
  assert.deepEqual(empty, []);
  const vars = lines.flatMap((l, i) => (/^        [A-Z][A-Z0-9_]*:\s*(?:#.*)?$/.test(l) ? [`${i + 1}: ${l.trim()}`] : []));
  assert.deepEqual(vars, [], "a variable with nothing after it");
});

test("the cost line does the sum, and says so when the build never started", () => {
  const mark = join(mkdtempSync(join(tmpdir(), "cost-")), "t");
  const run = (...a) => execFileSync("bash", [root + "coach/app/scripts/build-cost.sh", ...a], { env: { ...process.env, BUILD_COST_MARK: mark, CM_COMMIT: "2c1691f000" } }).toString();
  assert.match(run("end", "0.095", "x"), /^Cost: unknown/);
  run("start");
  writeFileSync(mark, String(Math.floor(Date.now() / 1000) - 1200));
  assert.match(run("end", "0.095", "glp-coach-ios"), /^Cost: about \$1\.90 \(20\.0 min x \$0\.095, list price\), glp-coach-ios, 2c1691f0, \d{4}-/);
});

test("RELEASES.md: each paid build since Dec 20 2026 has its cost", () => {
  const s = readFileSync(root + "coach/app/RELEASES.md", "utf8").split(/^## /m).slice(1);
  const cut = s.findIndex((x) => x.includes("build 2612200044"));
  assert.ok(cut >= 0);
  for (const x of s.slice(0, cut + 1)) assert.match(x, /^Cost: about \$\d+\.\d\d \(/m, `${x.split("\n")[0]}: add the "Cost:" line the build printed`);
});
