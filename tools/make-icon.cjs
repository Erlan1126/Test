// Draws the app icon and the launch picture with the game's own drawing kit (echo/look.js).
//   node tools/make-icon.cjs <out folder>
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), out = process.argv[2] || "assets";
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent("<p>");
  await p.addScriptTag({ content: "const seeded = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };" + fs.readFileSync(path.join(__dirname, "../echo/look.js"), "utf8") + fs.readFileSync(path.join(__dirname, "../echo/hero.js"), "utf8") + ";window.LOOK=LOOK;window.HERO=HERO" });
  const save = async (name, v) => { const u = await p.evaluate(v => {
    const L = LOOK, Q = 1024, c = document.createElement("canvas"); c.width = c.height = v === "launch" ? 2732 : Q; const x = c.getContext("2d");
    if (v === "launch") { x.fillStyle = L.lg(x, 0, 0, 0, 2732, [[0, "#081226"], [0.5, "#12274a"], [1, "#0b1a35"]]); x.fillRect(0, 0, 2732, 2732); return c.toDataURL("image/png"); }
    // The dusk: warm where the light has been, cold where it has not.
    x.fillStyle = L.lg(x, 0, 0, 0, Q, [[0, "#0b1733"], [0.45, "#1b3a63"], [0.8, "#4a7090"], [1, "#6b90a8"]]); x.fillRect(0, 0, Q, Q);
    const w = document.createElement("canvas"); w.width = w.height = Q; const y = w.getContext("2d");
    y.fillStyle = L.lg(y, 0, 0, 0, Q, [[0, "#2a1c40"], [0.4, "#6f3f58"], [0.72, "#cf7a58"], [1, "#ffc27c"]]); y.fillRect(0, 0, Q, Q); y.globalCompositeOperation = "destination-in"; y.fillStyle = L.lg(y, 260, 0, 760, 0, [[0, "#000"], [1, "rgba(0,0,0,0)"]]); y.fillRect(0, 0, Q, Q); x.drawImage(w, 0, 0);
    // Android crops its icon to the middle two thirds, so there the same picture sits smaller inside its sky.
    if (v === "wide") { x.translate(Q * 0.465, Q / 2); x.scale(0.78, 0.78); x.translate(-Q / 2, -Q / 2); }
    const block = (X, Y, W, col) => { x.fillStyle = col; x.fillRect(X, Y, W, Q * 2 - Y); };
    block(0, 880, 150, "#5b3148"); block(130, 830, 120, "#4a2a44"); block(250, 920, 170, "#54304a"); block(610, 850, 150, "#23456a"); block(760, 740, 130, "#1c3a5e"); block(890, 810, 134, "#23456a");
    // Lit windows where the light has already been.
    x.fillStyle = "#FFD48C"; for (const [X, Y] of [[40, 920], [84, 920], [84, 972], [160, 870], [160, 928], [290, 955], [340, 955]]) x.fillRect(X, Y, 22, 32);
    // The lamplighter, close, holding her light up to see who is next.
    const S = HERO.still("stand", { t: 0.9, vx: 0, vy: 0, wind: 9 }), s = 21, px = 400, py = 930; HERO.place(S, px, py, s, 0.04);
    L.shine(x, S.lamp[0], S.lamp[1], 640, "255,184,104", 0.85); L.shine(x, S.lamp[0], S.lamp[1], 300, "255,226,170", 0.6);
    const n = S.neck; L.scarf(x, [n, [n[0] - 130, n[1] + 6], [n[0] - 250, n[1] - 40], [n[0] - 420, n[1] + 16]], 66, [[0, "#F6AE64"], [1, "#E9763E"]]);
    HERO.draw(x, S, px, py, s, 0.04, false, { tail: 0 });
    x.setTransform(1, 0, 0, 1, 0, 0); L.grain(x, Q, Q, 0.05); return c.toDataURL("image/png"); }, v); fs.writeFileSync(path.join(out, name), Buffer.from(u.split(",")[1], "base64")); };
  await save("icon-only.png", "icon"); await save("icon-android.png", "wide"); await save("splash.png", "launch"); fs.copyFileSync(path.join(out, "splash.png"), path.join(out, "splash-dark.png")); await b.close();
})();
