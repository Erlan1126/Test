// Row 40: the Google button can only ship when the phone is set up for it, and Facebook's code never comes along.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const id = (k) => new RegExp(`${k}: "([^"]*)"`).exec(read("www/config.js"))[1];

test("an iPhone client id also needs its URL scheme, or Google's code stops the app when the button is tapped", () => {
  const ios = id("googleIos");
  if (!ios) return; // no id, no button
  assert.match(ios, /^[\w-]+\.apps\.googleusercontent\.com$/);
  assert.ok(read("ios/App/App/Info.plist").includes(`<string>${ios.split(".").reverse().join(".")}</string>`), "add the reversed client id under CFBundleURLSchemes in Info.plist");
});

test("both phones get their Google id together", () => assert.equal(!!id("googleIos"), !!id("googleWeb")));

test("the sign-in plugin brings only Google: Facebook, Apple and Twitter stay switched off", () => {
  const c = JSON.parse(read("capacitor.config.json"));
  assert.deepEqual(c.plugins.SocialLogin.providers, { google: true, facebook: false, apple: false, twitter: false });
  assert.ok(c.android.includePlugins.includes("@capgo/capacitor-social-login"));
});
