import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The barcode plugin also holds Google's ML Kit, which reports device details when it is used. The privacy page and
// Google's data form say we don't collect those, so the scanner must stay on ZXing, the plugin's own default.
const breaks = (src) => /mlkit/i.test(src) || /scanningLibrary/.test(src);

test("scanning a barcode never turns on Google's ML Kit", () => {
  const src = readFileSync(new URL("../www/app.js", import.meta.url), "utf8");
  const calls = [...src.matchAll(/scanBarcode\((\{[^}]*\})\)/g)].map((m) => m[1]);
  assert.equal(calls.length, (src.match(/\.scanBarcode\(/g) || []).length, "every scan passes its options in place, so this test can read them");
  assert.ok(calls.length > 0);
  assert.equal(breaks(src), false);
  assert.equal(breaks(src.replace("scanBarcode({", 'scanBarcode({ android: { scanningLibrary: "mlkit" },')), true, "the check notices it when someone adds it");
});
