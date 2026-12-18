// Copies the iPhone app's web files to public/phone, so the same app runs at
// https://sately.vercel.app/phone in a browser (for quick previews at phone size).
import { cpSync, existsSync, rmSync } from "node:fs";
const src = new URL("../../app/www/", import.meta.url);
const dest = new URL("../public/phone/", import.meta.url);
if (existsSync(src)) {
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
  console.log("Copied app/www to public/phone");
} else console.log("app/www not found, skipping phone preview");
