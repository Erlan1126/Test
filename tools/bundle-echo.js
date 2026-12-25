// Builds a single self-contained copy of Rooftop Lantern (echo.html) with every script inlined, for
// sharing as one file (for example as a preview page). The game itself runs from echo.html and
// echo/*.js.
//   node tools/bundle-echo.js out.html
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const out = process.argv[2];
if (!out) {
  console.error("Usage: node tools/bundle-echo.js <output.html>");
  process.exit(1);
}
const html = fs.readFileSync(path.join(root, "echo.html"), "utf8");
const bundled = html
  .replace(/<script src="(echo\/[^"]+\.js)"><\/script>/g, (_, file) =>
    `<script>\n${fs.readFileSync(path.join(root, file), "utf8").replace(/<\/script/gi, "<\\/script")}</script>`)
  // So do the harbour's pictures: harbour.js looks in ART_IN before it asks for a file.
  .replace("<script>\n// The harbour level", () => { const dir = path.join(root, "echo/art/harbour"), pics = Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith(".webp")).map(f => [f.slice(0, -5), "data:image/webp;base64," + fs.readFileSync(path.join(dir, f)).toString("base64")])); return `<script>window.ART_IN = ${JSON.stringify(pics)};</script>\n<script>\n// The harbour level`; })
  // The font goes inside too, so the one file needs nothing else.
  .replace(/<link rel="preload" href="echo\/fonts\/[^"]+"[^>]*>\n?/, "")
  .replace(/url\((echo\/fonts\/[^)]+\.woff2)\)/g, (_, file) =>
    `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, file)).toString("base64")})`);
fs.writeFileSync(out, bundled);
console.log(`Wrote ${out} (${Math.round(bundled.length / 1024)} KB)`);
