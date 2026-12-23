// Draws the app icon and the launch picture with the game's own drawing kit (echo/look.js).
//   node tools/make-icon.cjs <out folder>
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), out = process.argv[2] || "assets";
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent("<p>");
  await p.addScriptTag({ content: "const seeded = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };" + fs.readFileSync(path.join(__dirname, "../echo/look.js"), "utf8") + ";window.LOOK=LOOK" });
  const save = async (name, v) => { const u = await p.evaluate(v => {
    const L = LOOK, Q = 1024, c = document.createElement("canvas"); c.width = c.height = v === "launch" ? 2732 : Q; const x = c.getContext("2d");
    if (v === "launch") { x.fillStyle = L.lg(x, 0, 0, 0, 2732, [[0, "#081226"], [0.5, "#12274a"], [1, "#0b1a35"]]); x.fillRect(0, 0, 2732, 2732); return c.toDataURL("image/png"); }
    // The dusk: warm where the light has been, cold where it has not.
    x.fillStyle = L.lg(x, 0, 0, 0, Q, [[0, "#0b1733"], [0.45, "#1b3a63"], [0.8, "#4a7090"], [1, "#6b90a8"]]); x.fillRect(0, 0, Q, Q);
    const w = document.createElement("canvas"); w.width = w.height = Q; const y = w.getContext("2d");
    y.fillStyle = L.lg(y, 0, 0, 0, Q, [[0, "#2a1c40"], [0.4, "#6f3f58"], [0.72, "#cf7a58"], [1, "#ffc27c"]]); y.fillRect(0, 0, Q, Q); y.globalCompositeOperation = "destination-in"; y.fillStyle = L.lg(y, 260, 0, 760, 0, [[0, "#000"], [1, "rgba(0,0,0,0)"]]); y.fillRect(0, 0, Q, Q); x.drawImage(w, 0, 0);
    const block = (X, Y, W, col) => { x.fillStyle = col; x.fillRect(X, Y, W, Q - Y); };
    block(0, 880, 150, "#5b3148"); block(130, 830, 120, "#4a2a44"); block(250, 920, 170, "#54304a"); block(610, 850, 150, "#23456a"); block(760, 740, 130, "#1c3a5e"); block(890, 810, 134, "#23456a");
    // Lit windows where the light has already been.
    x.fillStyle = "#FFD48C"; for (const [X, Y] of [[40, 920], [84, 920], [84, 972], [160, 870], [160, 928], [290, 955], [340, 955]]) x.fillRect(X, Y, 22, 32);
    const s = 10.4, rot = 0.14, px = 512, py = 822, J = L.pose.air(0), h = L.at(px, py, s, rot, J.hand), n = L.at(px, py, s, rot, J.neck), X = 742, Y = 28, k = 13;
    L.wire(x, [-40, 70], [1064, 20], 0, "rgba(8,14,32,.9)", 9); L.shine(x, X, Y + 150, 620, "255,184,104", 0.8);
    x.strokeStyle = "#FFE9C4"; x.lineWidth = 10; x.lineCap = "round"; x.beginPath(); x.moveTo(h[0], h[1]); x.lineTo(X, Y + 19 * k); x.stroke();
    // The paper lantern, drawn at full size so its edges stay sharp.
    x.save(); x.translate(X, Y); x.scale(k, k); x.fillStyle = "#4a2f3c"; x.fillRect(-0.7, 0, 1.4, 5); x.beginPath(); x.moveTo(-3.2, 5.6); x.bezierCurveTo(-8.6, 8, -7.4, 16, -3, 18.6); x.lineTo(3, 18.6); x.bezierCurveTo(7.4, 16, 8.6, 8, 3.2, 5.6); x.closePath();
    const g = x.createRadialGradient(0, 12, 0, 0, 12, 8.5); g.addColorStop(0, "#FFFDF2"); g.addColorStop(0.55, "#FFEBB8"); g.addColorStop(1, "#FFC36E"); x.fillStyle = g; x.fill(); x.fillStyle = "#4a2f3c"; x.fillRect(-3.6, 4.4, 7.2, 1.7); x.fillRect(-3.4, 18, 6.8, 1.5); x.restore();
    L.shine(x, px, py, 430, "255,214,150", 0.5); L.scarf(x, [n, [n[0] - 120, n[1] - 26], [n[0] - 220, n[1] + 34], [n[0] - 330, n[1] - 14]], 34, [[0, "#F6AE64"], [1, "#F08A4A"]]); L.figure(x, J, px, py, s, rot); L.collar(x, n, rot, s);
    L.grain(x, Q, Q, 0.05); return c.toDataURL("image/png"); }, v); fs.writeFileSync(path.join(out, name), Buffer.from(u.split(",")[1], "base64")); };
  await save("icon-only.png", "icon"); await save("splash.png", "launch"); fs.copyFileSync(path.join(out, "splash.png"), path.join(out, "splash-dark.png")); await b.close();
})();
