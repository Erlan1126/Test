// The product name is spelled out in as few places as possible, so a new name is one command (scripts/rename.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FILES, currentName } from "../scripts/rename.mjs";

const COACH = fileURLToPath(new URL("../../", import.meta.url));
const read = (f) => readFileSync(COACH + f, "utf8");
const NAME = currentName();
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;,{}()])\/\/[^\n]*/g, "$1");

test("no screen, message or email spells the name out: they use BRAND", () => {
  const code = [
    ...readdirSync(`${COACH}app/www`).filter((f) => f.endsWith(".js")).map((f) => `app/www/${f}`),
    ...["server/app", "server/lib"].flatMap((d) => readdirSync(COACH + d, { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => `${d}/${f}`)),
  ].filter((f) => !FILES.includes(f));
  assert.ok(code.length > 30, "found the source files");
  const found = code.flatMap((f) => noComments(read(f)).split("\n").filter((l) => new RegExp(`\\b${NAME}\\b`).test(l)).map((l) => `${f}: ${l.trim().slice(0, 120)}`));
  assert.deepEqual(found, [], "use BRAND (app: www/config.js, server: lib/brand.ts)");
});

test("every file that has to spell the name out has the same one", () => {
  for (const f of FILES) assert.match(read(f), new RegExp(`\\b${NAME}\\b`), `${f} should say ${NAME}`);
  assert.match(read("server/lib/brand.ts"), new RegExp(`BRAND = "${NAME}"`));
  assert.equal(JSON.parse(read("app/capacitor.config.json")).appName, NAME);
});

test("what accounts, data and subscriptions hang on never changes with the name", () => {
  assert.equal(JSON.parse(read("app/capacitor.config.json")).appId, "com.erlenco.sately");
  assert.match(read("app/android/app/build.gradle"), /applicationId "com\.erlanandco\.goodserving"/);
  // Google Play's id is its own and permanent: the same in the build, the store links and the native files.
  assert.match(read("app/android/app/build.gradle"), /namespace = "com\.erlanandco\.goodserving"/);
  assert.match(read("app/android/app/src/main/java/com/erlanandco/goodserving/MainActivity.java"), /^package com\.erlanandco\.goodserving;/);
  for (const f of ["app/android/app/src/main/res/values/strings.xml", "app/www/app.js"]) assert.equal(read(f).match(/com\.erlanandco\.goodserving/g)?.length, 2, f);
  const ids = read("app/ios/App/App.xcodeproj/project.pbxproj").match(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+/g);
  assert.deepEqual([...new Set(ids)].sort(), ["PRODUCT_BUNDLE_IDENTIFIER = com.erlenco.sately", "PRODUCT_BUNDLE_IDENTIFIER = com.erlenco.sately.widget"]);
  assert.match(read("app/www/config.js"), /api: "https:\/\/goodserving\.app\/api"/);
});

test("browser tests write the name with its capital, so a rename reaches them too", () => {
  const dir = new URL("../../qa/e2e/", import.meta.url), low = NAME.toLowerCase();
  const bad = readdirSync(dir).filter((f) => f.endsWith(".ts")).flatMap((f) => readFileSync(new URL(f, dir), "utf8").split("\n")
    .map((l, i) => [`${f}:${i + 1}`, l]).filter(([, l]) => new RegExp(` ${low}( [a-z]|/i)`).test(l)).map(([w]) => w));
  assert.deepEqual(bad, []);
});

test("no personal name ships inside the app, comments included", () => {
  const files = readdirSync(`${COACH}app/www`).filter((f) => /\.(js|css|html|svg)$/.test(f));
  assert.ok(files.length > 5, "found the app files");
  for (const f of files) assert.doesNotMatch(read(`app/www/${f}`), /alejandro|erlan ?rios/i, f);
});
