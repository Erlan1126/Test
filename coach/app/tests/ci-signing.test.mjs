// The signing step of the paid iPhone build, run whole against pretend Apple tools. On Dec 25 2026 it stopped a good
// build: the tool saves profiles in Xcode's new folder and the script only looked in the old one. Free to find out here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../scripts/ci-signing.py", import.meta.url));
const NEW = "Library/Developer/Xcode/UserData/Provisioning Profiles", OLD = "Library/MobileDevice/Provisioning Profiles";
const AGE = "<key>com.apple.developer.declared-age-range</key><true/>";

// A pretend app-store-connect: answers what the script asks and saves a profile the way the real tool does (signed bytes around a plist).
const TOOL = `#!/usr/bin/env python3
import json, os, sys
a = sys.argv[1:]
def opt(n): return a[a.index(n) + 1]
if a[:2] == ["bundle-ids", "list"]:
    i = opt("--bundle-id-identifier"); print(json.dumps([{"id": i, "attributes": {"identifier": i}}]))
elif a[:2] == ["certificates", "list"]: print(json.dumps([{"id": "C1", "attributes": {"serialNumber": "0A"}}]))
elif a[:2] == ["apps", "list"]: print("[]")
elif a[:2] == ["profiles", "create"]:
    d = os.path.join(os.environ["HOME"], os.environ["SAVE_IN"]); os.makedirs(d, exist_ok=True)
    age = "" if a[2].endswith(".widget") else os.environ["AGE"]
    plist = '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>Name</key><string>%s</string><key>Entitlements</key><dict><key>application-identifier</key><string>T.%s</string>%s</dict></dict></plist>' % (opt("--name"), a[2], age)
    open(os.path.join(d, a[2] + "_new.mobileprovision"), "wb").write(b"0\\x82\\xff\\x00" + plist.encode() + b"\\x00\\xfe")
`;

function sign({ saveIn = NEW, age = AGE } = {}) {
  const home = mkdtempSync(join(tmpdir(), "signing-")), bin = join(home, "bin");
  mkdirSync(bin);
  const put = (name, body) => { writeFileSync(join(bin, name), body); chmodSync(join(bin, name), 0o755); };
  put("app-store-connect", TOOL.replace("/usr/bin/env python3", "/usr/bin/python3"));
  put("xcrun", "#!/bin/sh\necho 'Apple Swift version 6.3'\n");
  put("keychain", `#!/bin/sh\necho '[{"serial": 10}]'\n`);
  put("python3", "#!/bin/sh\nexit 0\n"); // the tool's own Python, which runs siwa-capability.py
  for (const d of [NEW, OLD]) {
    mkdirSync(join(home, d), { recursive: true });
    writeFileSync(join(home, d, "stale.mobileprovision"), "<string>T.com.erlenco.sately</string>");
    writeFileSync(join(home, d, "other-app.mobileprovision"), "<string>T.com.example.other</string>");
  }
  const r = spawnSync("/usr/bin/python3", [SCRIPT], { cwd: home, encoding: "utf8", env: { HOME: home, PATH: `${bin}:/usr/bin:/bin`, SAVE_IN: saveIn, AGE: age,
    APP_STORE_CONNECT_ISSUER_ID: "x", APP_STORE_CONNECT_KEY_IDENTIFIER: "x", APP_STORE_CONNECT_PRIVATE_KEY: "x" } });
  const left = [NEW, OLD].flatMap((d) => readdirSync(join(home, d)));
  rmSync(home, { recursive: true, force: true });
  return { ...r, left };
}

test("a profile with the age permission passes, in Xcode's new folder and in the old one", () => {
  for (const saveIn of [NEW, OLD]) {
    const r = sign({ saveIn });
    assert.equal(r.status, 0, `${saveIn}: ${r.stderr}`);
    assert.match(r.stdout, /New profile 'Sately Widget App Store/);
  }
});

test("old profiles of this app are cleared from both folders, other apps' are kept", () => {
  const { left } = sign();
  assert.equal(left.filter((f) => f === "stale.mobileprovision").length, 0);
  assert.equal(left.filter((f) => f === "other-app.mobileprovision").length, 2);
});

test("a profile without the age permission, or with it off, still stops the build", () => {
  for (const age of ["", AGE.replace("<true/>", "<false/>")]) {
    const r = sign({ age });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /does not allow Declared Age Range/);
  }
});

test("a profile that can't be found says so, instead of blaming the permission", () => {
  const r = sign({ saveIn: "somewhere-else" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /was not found/);
});
