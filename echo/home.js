// The home screen: the game's name is a sign on a roof, she sits on it with her lantern, and one window below is still dark.
// The sign, the roof and the windows are made in Blender (echo/art/home, from tools/blender/home/sign.py). Sky, city, light and people move.
// Everything is measured in points of a 402 × 874 phone; k makes it fit the screen it is on.
"use strict";
const SIGNHOME = (() => {
  const { shine, clamp, ease, mix } = LOOK, ART = "echo/art/", P = {}, SRC = { roof: "home/roof", off: "home/sign_off", mid: "home/window_lit", far0: "downtown/far0", far1: "downtown/far1" };
  const X0 = -101.5, Y0 = 195, WIDE = 605, BAY = 121, ROOF = 442, SEAT = [310, 212], BOY = [250, 196];
  let asked = false, failed = false, lamp = null, me = null, was = 0, S = null, lit = null;
  function load() { if (asked) return; asked = true; for (const n in SRC) { const i = P[n] = new Image(); i.onerror = () => { if (n === "roof") failed = true; }; i.src = ART + SRC[n] + ".webp"; } }
  const has = n => P[n] && P[n].complete && P[n].naturalWidth > 0;
  // The name and her light come first: a short screen loses wall at the bottom, never the sign.
  const fit = (W, H) => { const k = Math.min(W / 402, (H - 215) / 470, Math.max(1.1, H / 874)); return { k, w: W / k, h: H / k, x: (W / k - 402) / 2, y: -clamp((770 - H / k) * 0.6, 0, 62) }; };   // y: a short screen starts a little lower in the sky
  function sky(w, h, q) { const key = [Math.round(w), Math.round(h), q.toFixed(2)].join(); if (!S || S.key !== key) S = { key, z: h / LOOK.REF, pic: LOOK.sky(Math.ceil(w * LOOK.REF / h), true, 0, q, { plain: 1 }), life: LOOK.skyLife(Math.ceil(w * LOOK.REF / h), true) }; return S; }
  // A row of far houses, side by side over the whole width.
  function row(x, n, h, foot, from, a, x0, x1) { if (!has(n)) return; const im = P[n], w = h * im.naturalWidth / im.naturalHeight; let v = from; while (v > x0) v -= w; x.globalAlpha = a; for (; v < x1; v += w) x.drawImage(im, v, foot - h, w + 0.5, h); x.globalAlpha = 1; }
  const boyPose = (t, calm) => { const s = calm ? 0 : Math.sin(t * 1.9) * 0.5, u = calm ? 0 : Math.sin(t * 1.9 - 0.9) * 0.4; return { near: [[1, 5], [7, 5.2], [7.6 + s, 10.6], [10.6 + s, 11 - s * 0.3]], far: [[-1, 5], [5.6, 5.4], [5.6 + u, 10.8], [8.6 + u, 11.2 - u * 0.3]], hold: [[0, -7], [3.4, -2], [6.6, 1.2]], cage: [[-2.4, -7.4], [-6, -2], [-8.6, 4]] }; };
  // o: { t, calm, done, wait }. wait: the studio's light has not reached her lantern yet, so the sign is still dark.
  function draw(x, W, H, o) {
    load(); if (failed) return false;
    const { k, w, h, x: ox, y: oy } = fit(W, H), a = x.getTransform().a || 1, t = o.t, calm = o.calm, x0 = -ox, x1 = w - ox, B = sky(w, h, Math.min(2, a * k)), now = performance.now() / 1000;
    if (lit == null && !o.wait && has("roof")) lit = now + (calm ? -9 : 0.15); const on = lit == null ? 0 : now - lit;
    x.save(); x.scale(k, k); x.save(); x.scale(B.z, B.z); x.drawImage(B.pic, 0, 0, w / B.z + 1.5, LOOK.REF); LOOK.drawLife(x, w / B.z, B.life, now, { calm }); x.restore(); x.translate(ox, oy);
    row(x, "far0", 300, 560, -40, 0.5, x0, x1); row(x, "far1", 300, 640, -120, 0.8, x0, x1);
    // A few far windows go out and come back.
    if (!calm) for (let i = 0; i < 9; i++) { const v = Math.sin(t * (0.16 + i * 0.023) + i * 2.4); if (v > 0.55) { x.fillStyle = `rgba(255,236,190,${(v - 0.55) * 1.6})`; x.fillRect(16 + (i * 83.7) % 370, 392 + (i * 37) % 42, 1.7, 2.4); } }
    const br = calm ? 1 : 0.95 + 0.05 * Math.sin(t * 1.3), full = clamp(on / 1.1);
    if (full > 0) { x.save(); x.translate(175, 275); x.scale(1, 0.62); shine(x, 0, 0, 235, "255,190,112", 0.46 * full * br); x.restore(); }
    if (lamp) shine(x, lamp[0], lamp[1], 125, "255,186,104", 0.5 * br);
    if (has("roof")) {
      // Wider than the picture: the same house goes on, one window at a time.
      for (const s of [-1, 1]) for (let i = 0, at = s < 0 ? X0 : X0 + WIDE; s < 0 ? at > x0 : at < x1; i++, at += s * BAY) { const im = P.roof, z = im.naturalWidth / WIDE, y = ROOF - Y0; x.save(); x.translate(at, 0); if (i % 2 === 0) { x.scale(-1, 1); if (s > 0) x.translate(-BAY, 0); } else if (s < 0) x.translate(-BAY, 0); x.drawImage(im, (s < 0 ? 0 : WIDE - BAY) * z, y * z, BAY * z, im.naturalHeight - y * z, -0.3, ROOF, BAY + 0.6, im.naturalHeight / z - y); x.restore(); }
      x.drawImage(P.roof, X0, Y0, WIDE, P.roof.naturalHeight * WIDE / P.roof.naturalWidth);
      // The letters light up from her lantern outwards; until then each strip of the sign shows unlit.
      if (on < 1.5 && has("off")) { const im = P.off, z = im.naturalWidth / 335, N = 24; for (let i = 0; i < N; i++) { const u = (on - (1 - i / N) * 0.75) / 0.3, f = u <= 0 ? 1 : u < 0.25 ? 0.25 : u < 0.45 ? 0.7 : clamp((1 - u) / 0.55) * 0.7; if (f <= 0) continue; const c = 335 / N; x.save(); x.globalAlpha = f; x.drawImage(im, i * c * z, 0, c * z, im.naturalHeight, 10 + i * c, Y0, c + 0.25, im.naturalHeight / z); x.restore(); } }
      // The next window: dark, with a warm glow that comes and goes. When every home is lit, so is this one.
      if (o.done) { if (has("mid")) x.drawImage(P.mid, 150, 515, 102, 110); } else { const g = calm ? 0.55 : 0.4 + 0.28 * Math.sin(t * 1.9); shine(x, 201, 563, 74, "255,190,110", 0.5 * g); }
      if (!calm) { const f = 0.5 + 0.5 * Math.sin(t * 0.7); shine(x, 80, 563, 58, "255,176,92", 0.10 * f); shine(x, 322, 563, 58, "255,176,92", 0.10 * (1 - f)); }
    }
    // Her, and the boy in front, so her hair never blows across his face.
    if (!me) me = HERO.make(); HERO.step(me, was ? Math.min(0.1, now - was) : 0, { mode: "sit", t, wind: 1.05, calm }); was = now;
    lamp = HERO.place(me, SEAT[0], SEAT[1], 2.5).lamp; api.at = [(lamp[0] + ox) * k, (lamp[1] + oy) * k];
    HERO.draw(x, me, SEAT[0], SEAT[1], 2.5, 0, false, { tail: 1 }); shine(x, lamp[0], lamp[1], 40, "255,214,150", 0.62 * br);
    if (typeof MILO !== "undefined" && window.OURS) { x.save(); x.translate(BOY[0], BOY[1]); x.scale(2.5, 2.5); MILO.draw(x, boyPose(t, calm), { far: 1, nod: -0.12 + (calm ? 0 : 0.05 * Math.sin(t * 0.8)) }, 0, [(lamp[0] - BOY[0]) / 2.5, (lamp[1] - BOY[1]) / 2.5, 1, 1]); x.restore(); }
    x.restore();
    // Dark under the words, however tall the screen is.
    const y = H - Math.min(330, H * (H < 760 ? 0.46 : 0.4)), g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, "rgba(30,13,42,0)"); g.addColorStop(H < 760 ? 0.24 : 0.36, H < 760 ? "rgba(30,13,42,.95)" : "rgba(30,13,42,.86)"); g.addColorStop(0.55, "rgba(28,12,40,.96)"); g.addColorStop(1, "rgb(22,9,33)"); x.fillStyle = g; x.fillRect(0, y, W, H - y); return true;
  }
  const api = { draw, load, foot: (W, H) => { const f = fit(W, H); return (365 + f.y) * f.k; }, at: null, lamp: () => failed ? SCENES.homeLamp() : has("roof") ? api.at : null, get failed() { return failed; } }; load(); return api;
})();
