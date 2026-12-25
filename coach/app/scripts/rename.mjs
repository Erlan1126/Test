// Changes the product name everywhere it is spelled out:  node scripts/rename.mjs "New name"
// The app's screens read it from www/config.js and the server from server/lib/brand.ts. The phone systems can't read
// either one (icon label, permission questions, widget), so this writes the name into those files too, and into the tests.
//
// NEVER part of a rename, or people lose their accounts, data or subscription: the app ids com.erlenco.sately (iPhone)
// and com.erlanandco.goodserving (Android), the product ids sately_pro_monthly and sately_pro_yearly, the App Group, and
// the addresses goodserving.app, sately.vercel.app (phones with an older version still use it) and sately.app.
// Not done here: the wordmark and icon drawings, the store pages, and the RESET_FROM setting on Vercel.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const COACH = fileURLToPath(new URL("../../", import.meta.url));
/** Every file that must spell the name out. tests/brand.test.mjs checks this list. */
export const FILES = [
  "app/www/config.js", "app/www/lib.js", "app/www/index.html", "server/lib/brand.ts", "app/capacitor.config.json",
  "app/ios/App/App/Info.plist", "app/ios/App/SatelyWidget/Info.plist",
  "app/ios/App/SatelyWidget/SatelyWidget.swift", "app/ios/App/SatelyWidget/SatelyWidgetViews.swift",
  "app/android/app/src/main/res/values/strings.xml",
];
const TESTS = ["app/tests", "server/tests", "qa/e2e", "qa/api", "qa/harness", "qa/iphone", "qa/android"];

export const currentName = (root = COACH) => /^\s*brand: "([^"]+)"/m.exec(readFileSync(`${root}app/www/config.js`, "utf8"))[1];

export function rename(next, root = COACH) {
  if (!/^[A-Za-z][A-Za-z0-9 ]{1,28}[A-Za-z0-9]$/.test(next)) throw new Error("Use 3 to 30 letters, numbers or spaces.");
  const old = currentName(root), re = new RegExp(`\\b${old}\\b`, "g");
  const tests = TESTS.flatMap((d) => readdirSync(root + d).filter((f) => /\.(ts|mjs|js|py|sh)$/.test(f) && f !== "lessons.test.mjs").map((f) => `${d}/${f}`));
  const changed = [];
  for (const f of [...FILES, ...tests]) {
    const was = readFileSync(root + f, "utf8"), now = was.replace(re, next);
    if (now !== was) { writeFileSync(root + f, now); changed.push(f); }
  }
  return { old, changed };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.log(`The name is "${currentName()}". To change it: node scripts/rename.mjs "New name"`); process.exit(1); }
  const { old, changed } = rename(process.argv[2]);
  console.log(`${old} is now ${process.argv[2]} in ${changed.length} files:\n${changed.join("\n")}`);
}
