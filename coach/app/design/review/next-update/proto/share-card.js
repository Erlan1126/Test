// Design (Dec 24 2026), next big update, item 19: "Share my week" picture. Look APPROVED by Alejandro Dec 24 2026, without "GLP-1" in the bottom line, so sharing never reveals the medicine. Not in the app yet.
// Replaces drawWeekCard(w, withWeight) in app.js. Call it as drawWeekCard(w, withWeight, matchMedia("(prefers-color-scheme:dark)").matches)
// and draw once more after document.fonts.load('560 250px "Fraunces"').
// w needs one new field from weekShareData: letters, the seven weekday letters, oldest first.
// Everything people must read sits between y 250 and y 1650, clear of the bars that story apps lay over a 9:16 picture.
// The icon and the name logo are read from the page's own symbols (#i-mark, #i-wordmark), so they can never go stale again.
function drawWeekCard(w, withWeight, dark) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
  const x = c.getContext("2d"), L = 96, R = 984, HZ = 1080, SX = 846, SY = HZ - 78, T = Math.PI * 2;
  const UI = '-apple-system, "SF Pro Display", "Helvetica Neue", system-ui, sans-serif', SERIF = `"Fraunces", Georgia, serif`;
  const K = dark
    ? { sky: ["#22466A", "#1E3850", "#2A3A48"], sea: ["#1B2B3A", "#10171F"], hill: "#193550", cloud: "rgba(255,255,255,.07)", ink: "#FBF4EA", ink2: "rgba(251,244,234,.78)", glow: "255,170,90", glowA: .3,
        card: "rgba(255,255,255,.09)", edge: "rgba(255,255,255,.2)", line: "rgba(255,255,255,.16)", off: "rgba(251,244,234,.5)", rip: "255,255,255" }
    : { sky: ["#93C2E6", "#BBD9EC", "#DCE9EF"], sea: ["#B4CDDD", "#8DB9DA"], hill: "#85ABCB", cloud: "rgba(255,255,255,.5)", ink: "#1F1B16", ink2: "rgba(31,27,22,.8)", glow: "255,226,170", glowA: .75,
        card: "rgba(255,255,255,.52)", edge: "rgba(255,255,255,.85)", line: "rgba(31,27,22,.14)", off: "rgba(31,27,22,.5)", rip: "255,255,255" };
  const lin = (y0, y1, cs) => { const g = x.createLinearGradient(0, y0, 0, y1); cs.forEach((v, i) => g.addColorStop(i / (cs.length - 1), v)); return g; };
  const sun = (cx, cy, r) => { const g = x.createRadialGradient(cx - r * .2, cy - r * .28, 0, cx, cy, r); g.addColorStop(0, "#FFF0D0"); g.addColorStop(.55, "#FFCB7E"); g.addColorStop(1, "#F7A452"); return g; };
  const disc = (cx, cy, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r, 0, T); x.fill(); };
  const text = (s, tx, ty, font, f, max) => { x.font = font; x.fillStyle = f; x.fillText(s, tx, ty, max); };
  x.textBaseline = "alphabetic"; x.textAlign = "left";

  // the app's sky: gradient, glow, clouds, far headland, sun
  x.fillStyle = lin(0, HZ, K.sky); x.fillRect(0, 0, 1080, HZ);
  const gl = x.createRadialGradient(SX, SY, 0, SX, SY, 460); gl.addColorStop(0, `rgba(${K.glow},${K.glowA})`); gl.addColorStop(.42, `rgba(${K.glow},${K.glowA * .3})`); gl.addColorStop(1, `rgba(${K.glow},0)`);
  x.fillStyle = gl; x.fillRect(0, 0, 1080, HZ);
  for (const [cx, cy, s] of [[900, 610, 1.25], [560, 985, .95], [60, 140, 1.3]]) { x.fillStyle = K.cloud; x.beginPath();
    for (const [dx, dy, rx, ry] of [[0, 0, 138, 27], [66, -18, 84, 32], [-54, -15, 60, 24]]) { x.moveTo(cx + (dx + rx) * s, cy + dy * s); x.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, T); } x.fill(); }
  disc(SX, SY, 62, sun(SX, SY, 62));
  x.fillStyle = K.hill; x.beginPath(); x.moveTo(0, HZ - 24); x.bezierCurveTo(76, HZ - 56, 162, HZ - 74, 254, HZ - 52); x.bezierCurveTo(330, HZ - 34, 405, HZ - 10, 530, HZ); x.lineTo(0, HZ); x.fill();
  // the sea, the sun's path on it, a few ripples
  x.fillStyle = lin(HZ, 1920, K.sea); x.fillRect(0, HZ, 1080, 1920 - HZ);
  const N = 11; for (let i = 0; i < N; i++) { const y = HZ + 4 + i * 24, half = 40 + i * 7, g = x.createLinearGradient(SX - half * 1.8, 0, SX + half * 1.8, 0), a = (dark ? .2 : .42) * (1 - i / N);
    g.addColorStop(0, `rgba(${K.glow},0)`); g.addColorStop(.5, `rgba(${K.glow},${a})`); g.addColorStop(1, `rgba(${K.glow},0)`); x.fillStyle = g; x.fillRect(SX - half * 1.8, y - 4, half * 3.6, 24); }
  x.lineCap = "round";
  for (const [rx, ry, rw] of [[150, 1112, 90], [420, 1128, 130], [640, 1108, 70], [90, 1690, 170], [560, 1722, 220], [250, 1786, 260], [700, 1840, 200]]) { const g = x.createLinearGradient(rx, 0, rx + rw, 0);
    g.addColorStop(0, `rgba(${K.rip},0)`); g.addColorStop(.5, `rgba(${K.rip},${dark ? .16 : .5})`); g.addColorStop(1, `rgba(${K.rip},0)`); x.strokeStyle = g; x.lineWidth = 3; x.beginPath(); x.moveTo(rx, ry); x.quadraticCurveTo(rx + rw / 2, ry - 3, rx + rw, ry); x.stroke(); }

  // the icon and the name logo, from the page's own symbols
  const box = (px, py, pw, ph, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + pw, py, px + pw, py + ph, r); x.arcTo(px + pw, py + ph, px, py + ph, r); x.arcTo(px, py + ph, px, py, r); x.arcTo(px, py, px + pw, py, r); x.closePath(); }; // roundRect needs iOS 16
  const S = 116, TY = 256;
  x.save(); box(L, TY, S, S, S * .2237); x.clip(); x.translate(L, TY); x.scale(S / 1024, S / 1024);
  x.fillStyle = lin(0, 1024, dark ? ["#1E1630", "#8A4A5C", "#C46A4C"] : ["#3E2A5C", "#A75277", "#F08F62"]); x.fillRect(0, 0, 1024, 1024); x.translate(28, -28);
  document.querySelectorAll("#i-mark path").forEach((p) => { const deg = +(p.getAttribute("transform")?.match(/rotate\((-?[\d.]+)/)?.[1] || 0);
    x.save(); x.translate(150, 874); x.rotate(deg * Math.PI / 180); x.translate(-150, -874); x.fillStyle = p.getAttribute("fill"); x.fill(new Path2D(p.getAttribute("d"))); x.restore(); });
  x.restore();
  const wm = document.querySelector("#i-wordmark"), k = 400 / 11813;
  x.save(); x.translate(L + S + 30 - 54 * k, TY + 57); x.scale(k, k); x.fillStyle = K.ink; x.fill(new Path2D(wm.querySelector("path").getAttribute("d"))); disc(11693, -175, 175, "#F2A65A"); x.restore();
  text(w.dates, L + S + 30, TY + 110, `500 36px ${UI}`, K.ink2);

  // the one big number
  text(`${w.hit} of 7`, L - 8, 712, `560 250px ${SERIF}`, K.ink, R - L);
  text(`protein ${w.hit === 1 ? "day" : "days"} this week`, L, 800, `500 52px ${UI}`, K.ink);

  // the week on glass: a sun for every day the goal was reached
  const more = []; if (w.strength > 0) more.push([String(w.strength), `strength session${w.strength === 1 ? "" : "s"}`]);
  // Weight direction only when the person turns it on: never a hidden hint, never an arrow that reads as good news.
  if (withWeight && w.change != null) more.push([w.change === 0 ? "0 lb" : `${w.change < 0 ? "−" : "+"}${w.changeText}`, "weight this week"]);
  const top = 1170, h = more.length ? 404 : 216, step = (R - L - 96) / 7;
  x.save(); x.shadowColor = dark ? "rgba(0,0,0,.3)" : "rgba(30,55,95,.16)"; x.shadowBlur = 50; x.shadowOffsetY = 18; box(L, top, R - L, h, 56); x.fillStyle = dark ? "#22313F" : "#D6E4EE"; x.fill(); x.restore();
  box(L, top, R - L, h, 56); x.fillStyle = K.card; x.fill(); x.strokeStyle = K.edge; x.lineWidth = 2; x.stroke();
  w.dots.forEach((on, i) => { const cx = L + 48 + step * (i + .5), cy = top + 134;
    x.textAlign = "center"; text(w.letters[i], cx, top + 66, `600 32px ${UI}`, K.ink2);
    if (on) disc(cx, cy, 32, sun(cx, cy, 32)); else { x.strokeStyle = K.off; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, 29, 0, T); x.stroke(); } });
  x.textAlign = "left";
  if (more.length) { x.fillStyle = K.line; x.fillRect(L + 48, top + 208, R - L - 96, 2);
    more.forEach(([v, l], i) => { const tx = L + 48 + i * (R - L - 48) / 2; text(v, tx, top + 302, `560 76px ${SERIF}`, K.ink, 380); text(l, tx, top + 352, `500 34px ${UI}`, K.ink2, 380); }); }

  // Story shares drop any text, so the words on the image are what people can follow (Growth, 1.0.1).
  text(`${BRAND} · AI meal coach on ${ANDROID ? "Google Play" : "the App Store"}`, L, 1640, `500 34px ${UI}`, dark ? K.ink2 : K.ink, R - L);
  return c.toDataURL("image/png");
}
