// The swing drawn in fast 2D on the run canvas, no WebGL at all, in the blue-hour look of look.js:
// the city is cold ahead of you and warm behind you, and you are the seam between the two.
// Everything costly is an image drawn once and copied each frame, so phones keep a steady 60 fps.
// It reads the game state (swing.js) and gives the overlay in run.js the screen positions it needs.
"use strict";

const SW2D = (() => {
  const L = LOOK, { mix, clamp, ease: smooth, shine, glow } = L;
  const DU = 25.8;   // design pixels in one metre (a phone screen, 852 tall, shows 33 m)
  const AMBER = "255,190,110", CREAM = "255,236,200", INK_COLD = "#0a1a35", INK_WARM = "#2c1833";
  // Which district you're in: 0 Downtown, 1 Markets, 2 Harbour, 3 Arcade, 4 Park, 5 Tower (Night shift: by theme).
  const district = R => R.stageInfo && !R.stageInfo.daily ? Math.min(5, Math.floor((R.stageInfo.n - 1) / 10)) : Math.max(0, RUNNER_THEMES.indexOf(runnerTheme(R.px)));

  // ---------- Her cord, its hook, and the ring under every lantern ----------
  // Ring and hook are Blender pictures, 2.4 by 4.2 units; 0,0 is the middle of the ring and the inside of the hook's bend.
  const pic_ = n => { const i = new Image(); i.src = `echo/art/downtown/${n}.webp`; return i; }, BR = { get ring() { const v = pic_("ring"); Object.defineProperty(this, "ring", { value: v }); return v; }, get hook() { const v = pic_("hook"); Object.defineProperty(this, "hook", { value: v }); return v; } };
  const HU = 12.5, RT = 0.62, unit = (x, im, U) => im.complete && im.naturalWidth && x.drawImage(im, -1.2 * U, -0.7 * U, 2.4 * U, 4.2 * U);
  // Drawn hanging from (x0, y0), turned by a. `front` draws only the half that passes in front of the hook.
  // One tall mast. (x, y): where the hook lets go of the lantern. The pictures are 60 px a metre: the hook at 1 m, the post at 4.6 m. Other cities than Downtown get it in their own ink.
  const MASTS = {};
  function mastPic(n, tone) { if (!window.OURS) return null; let im = MASTS[n]; if (!im) { im = MASTS[n] = new Image(); im.src = `echo/art/downtown/${n}.webp`; } if (!im.complete || !im.naturalWidth) return null; if (!tone) return im; const k = n + tone; if (MASTS[k]) return MASTS[k]; const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.drawImage(im, 0, 0); x.globalCompositeOperation = "source-atop"; x.globalAlpha = 0.8; x.fillStyle = tone === "warm" ? INK_WARM : INK_COLD; x.fillRect(0, 0, c.width, c.height); return MASTS[k] = c; }
  function mastAt(ctx, x, y, s, gy, H, tone, kind) {   // kind: 0 iron lattice, 1 a green iron tube, 2 two timbers
    const K = ["", "_tube", "_wood"][kind || 0];
    const top = mastPic("mast_top" + K, tone), seg = mastPic("mast_seg" + K, tone), base = mastPic("mast_base" + K, tone), end = Math.min(gy, H + 4 * s);
    if (!top || !seg || !base) { ctx.strokeStyle = tone === "cold" ? INK_COLD : INK_WARM; ctx.lineWidth = 0.22 * s; ctx.beginPath(); ctx.moveTo(x + 3.6 * s, end); ctx.lineTo(x + 3.6 * s, y - 2.2 * s); ctx.moveTo(x + 3.6 * s, y - 1.6 * s); ctx.bezierCurveTo(x + 2 * s, y - 3.6 * s, x, y - 3 * s, x, y); ctx.stroke(); return; }
    const x0 = x - s, y0 = y - 5.25 * s, put = (im, h, at) => ctx.drawImage(im, x0, at, 6 * s, h * s + 0.5);   // the ring's lowest point is 5.25 m under the picture's top
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, 6 * s, Math.max(0, end - y0)); ctx.clip(); put(top, 13, y0); for (let q = y0 + 13 * s; q < end - 4 * s; q += 4 * s) put(seg, 4, q); if (gy < H + 4 * s && gy - 4 * s > y0 + 5 * s) { put(base, 4, gy - 4 * s); } ctx.restore();
  }
  function ringAt(x, x0, y0, du, a, front) { const U = HU * du; x.save(); x.translate(x0, y0); x.rotate(a); x.translate(0, RT * U); if (front) { x.beginPath(); x.rect(0, -U * 0.55, U, U * 1.4); x.clip(); } unit(x, BR.ring, U); x.restore(); }
  let took = -9, wasOn = null, flung = null;
  function cord(x, R, { hand, X, Y, LS, du, t, calm, bow }) {
    const U = HU * du, on = R.teth && !R.over ? R.teth : null, tail = 3.2 * U;   // from the bend of the hook to where the cord is tied
    if (on && R.caught && wasOn !== on) { took = t; wasOn = on; } if (!on) wasOn = null;
    const rope = (x0, y0, x1, y1, side, sag, live) => { const dx = x1 - x0, dy = y1 - y0, path = () => { x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(x0 + dx * 0.5 - dy * side, y0 + dy * 0.5 + dx * side + sag, x1, y1); }; x.save(); x.lineCap = "round"; path();
      x.globalCompositeOperation = "screen"; for (const [w, k] of [[22, 0.03], [19, 0.04], [16.5, 0.05], [14, 0.06], [11.5, 0.07], [9.2, 0.09], [7, 0.12], [5.4, 0.16]]) { x.strokeStyle = `rgba(255,186,98,${k})`; x.lineWidth = w * du; x.stroke(); } x.globalCompositeOperation = "source-over";
      x.strokeStyle = "rgba(150,76,30,.75)"; x.lineWidth = 4 * du; x.stroke(); x.strokeStyle = "#fff3d6"; x.lineWidth = 2.9 * du; x.stroke(); x.lineCap = "butt"; x.setLineDash([2.4 * du, 2.6 * du]); x.strokeStyle = "#ffcf7c"; x.lineWidth = 1.5 * du; x.stroke(); x.setLineDash([]);
      // Light runs along it, from the lamp down to her hand.
      if (live && !calm) for (const o of [0, 0.5]) { const u = (t * 1.5 + o) % 1, v = 1 - u, m = v * (1 - v) * 2, px = x0 * (1 - v) ** 2 + (x0 + dx * 0.5 - dy * side) * m + x1 * v * v, py = y0 * (1 - v) ** 2 + (y0 + dy * 0.5 + dx * side + sag) * m + y1 * v * v; shine(x, px, py, 15 * du, CREAM, 0.95 * Math.sin(u * Math.PI)); }
      x.restore(); };
    const hook = (px, py, a) => { x.save(); x.translate(px, py); x.rotate(a); unit(x, BR.hook, U); x.restore(); };
    if (on) {
      const ax = X(on.x), ay = Y(on.y) + 8 * LS, u = clamp((R.tethT || 0) / (R.flyT || 0.08)), fo = R.caught ? 1 : 1 - (1 - u) ** 2, lean = R.caught ? clamp(Math.atan2(ax - hand[0], hand[1] - ay), -1.1, 1.1) * 0.45 : 0;
      const bx = ax - Math.sin(lean) * RT * 2 * U * 0.92, by = ay + Math.cos(lean) * RT * 2 * U * 0.92, px = mix(hand[0], bx, fo), py = mix(hand[1], by, fo), a0 = Math.atan2(px - hand[0], hand[1] - py), kick = R.caught && !calm ? Math.exp(-(t - took) * 9) * Math.sin((t - took) * 34) * 0.32 : 0, a = R.caught ? a0 + kick : a0 + (1 - fo) * 1.1;
      const ex = px - Math.sin(a) * tail, ey = py + Math.cos(a) * tail, dist = Math.hypot(px - hand[0], py - hand[1]), sag = R.caught && !R.brake ? clamp((R.L - Math.hypot(R.px - on.x, R.py - on.y)) / R.L - 0.02, 0, 0.5) * dist * 1.1 : 0;
      ringAt(x, ax, ay, du, lean); if (dist > tail * 1.1) rope(hand[0], hand[1], ex, ey, R.caught || calm ? bow * 2 : 0.3 * (1 - fo * 0.8), sag, R.caught); hook(px, py, a); if (fo > 0.92) ringAt(x, ax, ay, du, lean, true);
      if (R.caught) { const f = 1 - (t - took) / 0.3; if (f > 0 && !calm) { shine(x, bx, by, 34 * du * (1.25 - f * 0.25), CREAM, 0.9 * f); x.save(); x.strokeStyle = `rgba(255,232,180,${f})`; x.lineWidth = 1.7 * du; x.lineCap = "round"; for (let i = 0; i < 7; i++) { const g = i * 0.9 + 0.3, q = (12 + 26 * (1 - f)) * du * (0.8 + (i % 3) * 0.2), l = 7 * f * du; x.beginPath(); x.moveTo(bx + Math.cos(g) * q, by + Math.sin(g) * q); x.lineTo(bx + Math.cos(g) * (q + l), by + Math.sin(g) * (q + l)); x.stroke(); } x.restore(); } shine(x, bx, by, 15 * du, CREAM, 0.35); }
      flung = [px, py, a];
    } else if (R.snap && !R.over && flung) {   // Let go: the hook lifts out of the ring and comes back to her hand, turning.
      const k = R.snap.t / 0.2; if (k < 1) { const ax = X(R.snap.x), ay = Y(R.snap.y) + 8 * LS + RT * 2 * U * 0.92, e = k * k * (3 - 2 * k), px = mix(ax, hand[0], e) - 16 * du * Math.sin(k * Math.PI), py = mix(ay, hand[1], e) - 26 * du * Math.sin(k * Math.PI), chord = Math.atan2(px - hand[0], hand[1] - py), a = chord + mix(flung[2] - Math.atan2(flung[0] - hand[0], hand[1] - flung[1]), 0, clamp(k * 5)) - 0.5 * Math.sin(k * Math.PI), ex = px - Math.sin(a) * tail, ey = py + Math.cos(a) * tail; rope(hand[0], hand[1], ex, ey, 0.35 * Math.sin(k * Math.PI), 0, false); hook(px, py, a); }
    }
  }

  // ---------- The city behind: warm and cold strips that repeat without a seam ----------
  const PARX = [0.05, 0.11, 0.24], PARY = [0.04, 0.08, 0.17], BQ = 1.5;
  let city = null, next = null;
  const parts = (W, d, dark) => [0, 1].flatMap(w => [c => (c.sky[w] = L.sky(W, !!w, d, BQ)), ...[0, 1, 2].map(i => c => (c.st[w][i] = L.strip(i, !!w, d, BQ, dark)))]);
  const cityJob = (W, d, dark) => ({ key: Math.round(W) + "|" + d + "|" + dark, sky: [], st: [[], []], todo: parts(W, d, dark) });
  function cityFor(W, d, dark) {
    const key = Math.round(W) + "|" + d + "|" + dark;
    if (city && city.key === key) return city;
    if (!city) { city = cityJob(W, d, dark); while (city.todo.length) city.todo.shift()(city); return city; }
    // A new district is drawn one image per frame behind the scenes, then swapped in whole.
    if (!next || next.key !== key) next = cityJob(W, d, dark);
    next.todo.shift()(next); if (!next.todo.length) { city = next; next = null; } return city;
  }
  // Called while the title is up: draws the next stage's city ahead of time, one image a call, so
  // the first swing starts without a pause. True once it is ready.
  function warm(W, n) {
    const d = Math.min(5, Math.floor((n - 1) / 10)), key = Math.round(W) + "|" + d + "|false"; if (city && city.key === key) return maskFor(W), true;
    if (!next || next.key !== key) next = cityJob(W, d, false);
    next.todo.shift()(next); if (!next.todo.length) { city = next; next = null; } return false;
  }
  function paintCity(x, C, warm, W, H, camX, camY, x1, far) {   // far: the same rows made in Blender, once they have loaded
    const k = H / L.REF; x.drawImage(C.sky[warm], 0, 0, W, H);
    for (let i = 0; i < 3; i++) { const c = C.st[warm][i], tw = c.tile * k, dy = (c.topY + (camY - 32) * DU * PARY[i]) * k, h = c.hh * k, im = far && far("far" + i) || c; let X = -((camX * DU * PARX[i] * k) % tw); if (X > 0) X -= tw; for (; X < x1; X += tw) x.drawImage(im, X, dy, tw + 0.5, h); }
  }
  // The soft edge between the two, wider in the sky than at the street.
  let mask = null, veil = null, skyW = 0;
  const SOFT = 170;
  function maskFor(W) {
    if (mask && mask.W === W) return mask; const W1 = Math.ceil(W / 2) * 2, w = W1 + SOFT * 2, [c, x] = L.canvas(w, L.REF / 2, 0.5); x.fillRect(0, 0, W1, L.REF);   // W1 is even: on half a pixel the join shows as a thin line down the sky
   
    for (let y = 0; y < L.REF / 2; y += 2) { const s = mix(60, SOFT, Math.max(0, 1 - y / (L.REF * 0.31))), st = []; for (let i = 0; i <= 12; i++) { const t = i / 12; st.push([t, `rgba(0,0,0,${1 - t * t * (3 - 2 * t)})`]); } x.clearRect(W1, y, SOFT * 2, 2); x.fillStyle = L.lg(x, W1 + SOFT - s, 0, W1 + SOFT + s, 0, st); x.fillRect(W1, y, SOFT * 2, 2); }
    c.W = W; c.W1 = W1; c.w = w; return (mask = c);
  }

  // ---------- The buildings you swing over ----------
  const bld = new Map(), PAD = 10, UP = 96, NQ = 1.25;
  // What stands on a roof, as [from, to, kind] along it. Nothing overlaps, sticks out over the edge, or stands where a springy awning or a lamp post does.
  function kit(b, d) {
    if (b.kit) return b.kit; const w = (b.x1 - b.x0) * DU, r = seeded(Math.floor((b.seed || 0.5) * 1e6) + 3), roll = r(), A = [];
    if (d === 2 && roll < 0.6) { const n = Math.max(2, Math.round(w / 74)); for (let q = 0; q < n; q++) A.push([w * (q + 0.12) / n, w * (q + 0.8) / n, "tooth"]); }
    else if (d === 3 && roll < 0.5) { const bw = Math.min(w * 0.7, 130); A.push([(w - bw) / 2, (w + bw) / 2, "sign"]); }
    else if (roll < 0.34 && w > 150) { const c = w * (0.22 + r() * 0.5); A.push([c - 13.6, c + 13.6, "tank"]); }
    else if (roll < 0.62) { const c = w * (0.2 + r() * 0.6); A.push([c, c + 21, "mast"], [w * 0.12, w * 0.12 + 20, 9]); }
    else A.push([w * 0.16, w * 0.16 + 15, 15], [w * 0.16 + 21, w * 0.16 + 31, 10], [w * 0.68, w * 0.68 + 26, 12]);
    const ok = []; if (!b.pad) for (const a of A) if (a[0] >= 2 && a[1] <= w - 2 && !ok.some(o => a[0] < o[1] + 3 && a[1] > o[0] - 3) && !(b.keep && a[0] < b.keep[1] && a[1] > b.keep[0])) ok.push(a);
    return (b.kit = ok);
  }
  // Which birds have a free place on the roof to sit.
  const perch = (b, d, i, n) => { const x = (b.x1 - b.x0) * DU * (0.2 + i * 0.6 / n); return !b.pad && !kit(b, d).some(a => x > a[0] - 14 && x < a[1] + 14); };
  function bldImg(b, lit, d) {
    const key = b.n + (lit === "W" ? "W" : lit ? "L" : "D") + d + b.x0.toFixed(1); let c = bld.get(key); if (c) return c;
    const w = (b.x1 - b.x0) * DU, h = Math.max(10, b.h * DU), N = L.NEAR, k = N.k, col = (lit ? N.warm : N.cold).map(v => L.tint(v, lit, d, 0.16)), seed = Math.floor((b.seed || 0.5) * 1e6); let x;
    [c, x] = L.canvas(w + PAD * 2, h + UP + 4, NQ); x.translate(PAD, UP); x.fillStyle = L.lg(x, 0, 0, 0, Math.min(h, 520), [[0, col[0]], [1, col[1]]]); x.fillRect(0, 0, w, h + 4);
    if (lit === "W") { x.clearRect(-PAD, -UP, w + PAD * 2, h + UP + 4); L.windows(x, { x: 0, w, top: 4, s: seed, hole: b.hole }, N, true, h, false); bld.set(key, c); return c; }   // only the lit panes, for a house she has just passed
    const f = (a, y, q, e) => x.fillRect(a, y, q, e);
    f(-1.6 * k, -1.5 * k, w + 3.2 * k, 3.4 * k);   // the roof edge you can land on
    if (d === 1) { x.beginPath(); x.moveTo(1, 2); x.lineTo(-9, 13); x.lineTo(-9, 17); x.lineTo(1, 14); x.moveTo(w - 1, 2); x.lineTo(w + 9, 13); x.lineTo(w + 9, 17); x.lineTo(w - 1, 14); x.fill(); }
    for (const [a, z, what] of kit(b, d)) {
      if (what === "tooth") { x.beginPath(); x.moveTo(a, 0); x.lineTo(a, -15); x.lineTo(z, 0); x.fill(); }
      else if (what === "sign") { const bw = z - a; f(a + 10, -34, 3, 34); f(z - 13, -34, 3, 34); f(a, -58, bw, 28); x.strokeStyle = lit ? "rgba(255,206,136,.9)" : "rgba(120,160,190,.35)"; x.lineWidth = 1.6; x.strokeRect(a + 5, -53, bw - 10, 18); L.sign(x, a + 5, -53, bw - 10, 18, lit, seed); x.fillStyle = col[0]; }
      else if (what === "tank") L.tank(x, (a + z) / 2, 0, 1.7); else if (what === "mast") L.mast(x, a, 0, 1.7); else f(a, -what, z - a, what + 1);
    }
    L.windows(x, { x: 0, w, top: 4, s: seed, hole: b.hole }, N, lit, h, false);
    if (lit) { x.fillStyle = "rgba(255,205,140,.5)"; f(-1.6 * k, -1.5 * k, w + 3.2 * k, 1.4); }
    x.fillStyle = L.lg(x, 0, h - 260, 0, h, [[0, lit ? "rgba(255,150,90,0)" : "rgba(80,120,150,0)"], [1, lit ? "rgba(255,150,90,.2)" : "rgba(80,120,150,.2)"]]); x.fillRect(0, Math.max(0, h - 260), w, 264);
    L.grain(x, 0, 0, 0.07, "source-atop"); bld.set(key, c); if (bld.size > 34) bld.delete(bld.keys().next().value); return c;
  }

  // A park tree: a forked trunk under four depths of small leaves, dark inside and lighter where the sky reaches. Its top is flat enough to land on.
  const TREE = 34;
  function treeImg(b, lit) {
    const key = "T" + b.n + (lit ? "L" : "D") + b.x0.toFixed(1); let c = bld.get(key); if (c) return c;
    const w = (b.x1 - b.x0) * DU, h = Math.max(40, b.h * DU), ch = Math.min(w * 0.62, h * 0.7), r = seeded(Math.floor((b.seed || 0.5) * 1e6) + 11), cx = w / 2; let x;
    [c, x] = L.canvas(w + TREE * 2, h + TREE + 4, NQ); x.translate(TREE, TREE);
    const ink = lit ? "#2a1730" : "#0a1a33", tones = lit ? ["#331b37", "#54293f", "#7a3f49", "#a25f55"] : ["#0d2039", "#15324f", "#204663", "#316079"];
    x.fillStyle = ink; const top = ch * 0.62, limb = p => L.limb(x, p); limb([[cx - 2, h + 6, w * 0.062], [cx + w * 0.012, h * 0.75, w * 0.04], [cx - w * 0.01, ch * 1.05, w * 0.034], [cx, top, w * 0.026]]);
    for (const [ex, ey, z] of [[-0.3, 0.42, 0.022], [0.32, 0.4, 0.022], [-0.15, 0.22, 0.016], [0.17, 0.2, 0.016]]) limb([[cx, ch * 1.1, w * z], [cx + ex * w * 0.55, ch * (ey + 0.42), w * z * 0.8], [cx + ex * w, ch * ey, w * z * 0.4]]);
    // Boughs: middle, half width and half height, as shares of the crown.
    const boughs = [[-0.33, 0.52, 0.2, 0.24], [0.33, 0.5, 0.2, 0.25], [-0.16, 0.3, 0.24, 0.27], [0.18, 0.29, 0.24, 0.27], [0, 0.56, 0.26, 0.24], [-0.4, 0.74, 0.11, 0.13], [0.41, 0.72, 0.1, 0.13]];
    for (let d = 0; d < 4; d++) for (const [bx, by, bw, bh] of boughs) { const n = Math.round([70, 62, 46, 24][d] * bw / 0.2), sz = 1 - d * 0.13; x.fillStyle = tones[d];
      for (let i = 0; i < n; i++) { const an = r() * 6.283, q = Math.sqrt(r()) * sz, X = cx + (bx + Math.cos(an) * q * bw * 1.06 - (d > 1 ? 0.012 * d : 0)) * w, Y = Math.max(3, (by + Math.sin(an) * q * bh - d * 0.045) * ch), z = (3.6 + r() * 3.4) * (1 - d * 0.1); x.beginPath(); x.ellipse(X, Y, z, z * 0.56, (r() - 0.5) * 1.9 + (Math.cos(an) > 0 ? 0.5 : -0.5), 0, 7); x.fill(); } }
    L.grain(x, 0, 0, 0.06, "source-atop"); bld.set(key, c); if (bld.size > 34) bld.delete(bld.keys().next().value); return c;
  }

  // ---------- Small line signs for the things you can pick up ----------
  const SIGN = { magnet: "M7 5v7a5 5 0 0 0 10 0V5 M7 8.5h0 M4.8 5h4.4 M14.8 5h4.4", shield: "M12 4l6.5 2.4v5c0 4-2.8 6.8-6.5 8.6-3.7-1.8-6.5-4.6-6.5-8.6v-5z", comet: "M15.5 8.5m-3.4 0a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0-6.8 0 M11.6 11.4L5 18 M13.4 13.4L9.5 18.6 M10.2 9.4L5.4 13", shard: "M12 4l5 8-5 8-5-8z M7 12h10" }, signs = {};
  const sign = (x, k, cx, cy, sz, col) => { const p = signs[k] || (signs[k] = new Path2D(SIGN[k] || SIGN.shard)); x.save(); x.translate(cx - sz / 2, cy - sz / 2); x.scale(sz / 24, sz / 24); x.strokeStyle = col; x.lineWidth = 1.7; x.lineCap = x.lineJoin = "round"; x.stroke(p); x.restore(); };
  const smoke = L.canvas(64, 64, 1)[0]; { const x = smoke.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(4,9,22,.95)"); g.addColorStop(0.55, "rgba(6,14,32,.5)"); g.addColorStop(1, "rgba(6,14,32,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }

  const hist = [];
  let cam = null, sCur = 24, rot = 0, rotV = 0, sweep = 0, runK = 0, bow = 0, bowV = 0, wasHeld = false, air = 0, lifeS = 1, flipA = 0;
  const me = HERO.make(), ROLL = 0.56; let flipOn = false, wasFlip = false, lift = 0, liftV = 0, footUp = 0;

  function draw(ctx, W, H, P) {
    const R = run, t = R.t, calm = !!(save.settings && save.settings.calm);
    // A new run: forget the last run's scarf trail and camera.
    if (draw.lastR !== R) { hist.length = 0; cam = null; draw.lastR = R; draw.lt = null; rot = 0; air = 0; flipA = 0; lifeS = 1; }
    // ---------- Camera: frames you and your next anchor, zooms out a little with speed ----------
    const spd = R.v || 10, punch = calm ? 1 : 1 + 0.05 * Math.min(1, (R.ringT || 0) / 0.35) + 0.04 * Math.min(1, (R.perfT || 0) / 0.45), sTarget = H / ((R.attract ? 33 : R.streets ? (R.sea ? (R.sea.waves.some(w => w.x1 > R.px - 4 && w.x0 < R.px + 62) ? 41 : 36) : 41) + (R.cleared ? 0 : Math.max(0, R.py - 32)) - runK : 36) + (R.homeAt != null ? 0 : Math.min(8, Math.max(0, spd - 17) * 0.45)) + (R.homeAt == null && !R.attract && (R.cleared || R.teth && R.teth.final || R.lastLet && R.lastLet.final) ? 7 : 0) - (R.homeAt != null && !R.sea ? 5 * smooth((t - R.homeAt) / 0.9) + 5 * smooth((t - R.homeAt - 1.25) / 0.95) : 0)) * punch;
    // Smoothing by time, not by frame, so it feels the same at 30 or 60 frames per second.
    const fdt = Math.min(0.1, Math.max(0, t - (draw.lt ?? t))); draw.lt = t; const ease = k => 1 - Math.exp(-k * fdt);
    if (!cam) sCur = sTarget; sCur += (sTarget - sCur) * ease(punch > 1.01 ? 7 : 2.5); const s = sCur;
    const ran = R.rough && !R.teth && !R.aimOk && !R.cleared && !(R.roof && R.roof.ground); runK += ((ran ? 1 : 0) - runK) * ease(2.2);
    const aim = R.teth || R.aim, halfW = W / 2 / s, halfH = H / 2 / s;
    // The figure sits a steady third from the left, a little ahead with speed; up and down follows
    // you, leaning gently toward the anchor you're heading for.
    let tx = R.px + halfW * (R.attract || R.cleared ? 0.3 : 0.52) + Math.max(0, Math.min(25, R.vx)) * 0.08, ty = R.py + 3;
    if (runK > 0.01) tx = mix(tx, R.px + halfW * 0.68, runK);   // on the roofs she keeps left, so the next gap is in the picture early
    if (aim) ty = ty * 0.8 + (aim.y - 3) * 0.2;
    // The Long Drop: the picture hardly moves up and down, so you see the lantern, the pavement and how far she is from it.
    if (R.streets && !R.cleared) ty = Math.min(19.5 + (R.py - 19.5) * 0.22, halfH - 1.4);
    // The last swing: the camera looks ahead, so you see their home while you still hold the lantern.
    const lastOne = !R.cleared && !R.attract && !R.fell && (R.teth && R.teth.final || R.lastLet && R.lastLet.final); if (lastOne) { tx = R.px + halfW * 0.68; ty -= 5; }
    // Then it goes along with her, and settles on their home: the lamp she lit and the window, both whole.
    if (R.cleared && R.stageLen) { const k = smooth((t - (R.clearAt ?? t)) / 0.8); tx = mix(tx, R.stageLen + HOME.X + (R.sea ? mix(11, 5.5, R.homeAt != null ? smooth((t - R.homeAt - 0.5) / 1.5) : 0) : 9), k); const dn = R.homeAt != null ? smooth((t - R.homeAt - 1.25) / 0.95) : 0; ty = mix(ty, R.homeAt != null ? mix(18.5, 17, dn) : Math.max(17.5, R.py * 0.62 + 6), k); }
    if (!R.cleared) ty = Math.max(9, Math.min(60, ty));
    // On the line the picture stays with the lantern and she sweeps across it, from the left third to the right one: that is what makes it a swing.
    { const on = R.teth && R.caught && !R.teth.final && !R.cleared && !R.attract; sweep += ((on ? 1 : 0) - sweep) * ease(on ? 5 : 3.2); if (on) tx = mix(tx, R.teth.x + (R.px - R.teth.x) * 0.45 + halfW * 0.12, 0.9); }
    if (!cam || Math.abs(cam.x - tx) > 80) cam = { x: tx, y: ty };
    // In a fall the camera stays with the city, and she drops out of the picture.
    if (!R.fell) { cam.x += (tx - cam.x) * ease(4); cam.y += (ty - cam.y) * ease(2.6); }
    if (R.sea && R.cleared) cam.x = Math.max(cam.x, R.px - halfW * 0.66);   // she never leaves the picture on the way to the lamp
    else if (R.cleared && !R.fell) { cam.x = Math.max(R.px - halfW * 0.72, Math.min(R.px + halfW * 0.72, cam.x)); cam.y = Math.max(R.py - halfH * 0.74, Math.min(R.py + halfH * 0.6, cam.y)); }
    if (!R.cleared && !R.fell) { cam.x = Math.max(R.px + halfW * mix(0.1, -0.42, sweep), Math.min(R.px + halfW * 0.68, cam.x)); cam.y = Math.max(R.py - halfH * (R.streets ? 0.84 : 0.5), Math.min(R.py + halfH * 0.55, cam.y)); }
    if (R.town && !R.fell) cam.y = Math.max(cam.y, halfH - 3.3);   // never an empty band under the street
    const sh = R.shake > 0 && !calm ? R.shake * 6 : 0, ox = W / 2 + (Math.random() - 0.5) * sh, oy = H / 2 + (Math.random() - 0.5) * sh + (calm ? 0 : (R.kick || 0) * 8);
    const X = x => ox + (x - cam.x) * s, Y = y => oy - (y - cam.y) * s, du = s / DU, LS = s * 0.05;
    const dist = district(R), hx = X(R.px), body = Y(R.py + 1.1);

    // ---------- The city: cold ahead, warm where you have been, and warm everywhere once you arrive ----------
    const C = cityFor(W, dist, !!P.blackout), came = smooth((R.px + 4) / 26), home = R.homeAt != null ? smooth((t - R.homeAt - 0.15) / 1.1) : 0;
    const seam = mix(mix(-SOFT, R.streets ? -SOFT : hx - 14, came) , W + SOFT + 20, R.streets ? 0 : home) + (R.town ? 9999 : 0), q = ctx.getTransform().a || 1;
    if (!R.sea) { const far = cam.x - (R.town ? 12 : 0); if (seam < W + SOFT) paintCity(ctx, C, 0, W, H, far, cam.y, W); else paintCity(ctx, C, 1, W, H, far, cam.y, W, R.town && window.OURS ? DOWNTOWN.pic : null); }   // 12: so no far tower stands between the boy and his mother at the end
    if (!R.sea && !R.town && R.streets && (R.awake || home > 0)) { const k = 0.7 * (R.awake || 0) / (R.streets.length - 1); skyW += (k - skyW) * ease(1.6); ctx.globalAlpha = mix(skyW, 1, home); paintCity(ctx, C, 1, W, H, cam.x, cam.y, W); ctx.globalAlpha = 1; } else if (!R.awake) skyW = 0;   // the far city warms a little with every street she wakes
    if (!R.sea && seam > -SOFT && seam < W + SOFT) {
      const vw = Math.round(W * q), vh = Math.round(H * q); if (!veil || veil.width !== vw || veil.height !== vh) { veil = document.createElement("canvas"); veil.width = vw; veil.height = vh; }
      const v = veil.getContext("2d"), x1 = Math.min(W, seam + SOFT); v.setTransform(q, 0, 0, q, 0, 0); v.globalCompositeOperation = "source-over"; paintCity(v, C, 1, W, H, cam.x, cam.y, x1);
      const m = maskFor(W); v.globalCompositeOperation = "destination-in"; v.drawImage(m, seam - SOFT - m.W1, 0, m.w, H); ctx.drawImage(veil, 0, 0, Math.ceil(x1 * q), vh, 0, 0, Math.ceil(x1 * q) / q, H);
    }
    const streetAt = x => { const g = cam.x + (x - ox) / s; for (const S of R.streets) if (S.woke != null && g > S.x0 - 10 && g < S.x1 + 10) return smooth(S.woke / 0.7); return 0; }, warmAt = x => R.streets && home < 1 ? Math.max(streetAt(x), cam.x + (x - ox) / s > R.stageLen + 4 ? home : 0) : smooth((seam + 60 - x) / 120);   // 0 cold, 1 warm, at a place on the screen

    // The tall masts: every lantern hangs from the arm of one, and a cable runs from mast to mast. They stand behind the houses.
    const mx = 3.6;
    // Some hang from the cable itself: one that drifts rolls along it on a little wheel, one right under a high gold lantern shares that lantern's taller mast,
    // and one that only burns when she is falling has its mast too, with a small dark bulb on it until it lights.
    const onWire = a => a.on === 9999, masts = () => {
      let last = null, high = null; const ink = x => warmAt(x) > 0.5 ? "rgba(48,22,40,.6)" : "rgba(6,18,38,.7)", to = q => { if (last && q[0] > -20 && last[0] < W + 20) L.wire(ctx, last, q, (q[0] - last[0]) * 0.05, ink((q[0] + last[0]) / 2), 1); last = q; };
      const mast = (a, p) => { if (p[0] > -7 * s && p[0] < W + 2 * s) mastAt(ctx, p[0], p[1] - 0.2 * s, s, Y(0), H, R.town ? "" : warmAt(p[0] + mx * s) > 0.5 ? "warm" : "cold", a.id % 3); };
      R.anchors.forEach((a, i) => { if (a.tree || a.id >= 5000) return; const p = a.sway ? [X(a.bx), Y(a.by + 4)] : [X(a.x), Y(a.y) - 12 * LS], roll = a.type === "drift"; high = R.anchors[i + 1]; if (!high || high.id !== a.id + 5000) high = null;
        if (roll || high) { const up = 1.8 * s; to([p[0], p[1] - up]); if (p[0] > -20 && p[0] < W + 20) { ctx.strokeStyle = ctx.fillStyle = ink(p[0]); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p[0], p[1] - up); ctx.lineTo(p[0], p[1]); ctx.stroke(); if (roll) { ctx.beginPath(); ctx.arc(p[0], p[1] - up - 0.12 * s, 0.26 * s, 0, 7); ctx.fill(); } }
          if (high) { const h = [X(high.x), Y(high.y) - 12 * LS]; to([h[0] + mx * s, p[1] - 2.6 * s]); mast(high, h); } return; }
        to([p[0] + mx * s, p[1] - 3.35 * s]); mast(a, p); }); };
    // ---------- The street, or the harbour ----------
    const water = !!runnerTheme(R.px).water, gy = Y(R.tide || 0);
    if (R.sea) HARBOUR.draw(ctx, { R, W, H, s, X, Y, cam, t, calm, fdt});
    else if (R.town) DOWNTOWN.draw(ctx, { R, W, H, s, X, Y, cam, t, calm, masts });
    else if (gy < H) { const g = L.lg(ctx, seam - 90, 0, seam + 90, 0, water ? [[0, "#5a3550"], [1, "#14304e"]] : [[0, "#241229"], [1, "#081429"]]); ctx.fillStyle = g; ctx.fillRect(0, gy, W, H - gy + 1);
      if (water) { ctx.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const yy = gy + 7 + i * 9, w = 30 + (i * 37) % 60, xx = ((i * 97 + t * (7 + i)) % (W + w)) - w; ctx.fillStyle = `rgba(${xx < seam ? "255,196,130" : "150,190,215"},${0.26 - i * 0.02})`; ctx.fillRect(xx, yy, w, 1.3); } }
      if (!R.streets) for (let lx = Math.floor((cam.x - halfW) / 16) * 16; lx < cam.x + halfW + 16; lx += 16) { if (swingBldAt(R, lx) || swingBldAt(R, lx - 0.7) || swingBldAt(R, lx + 0.7)) continue; const x = X(lx), w = warmAt(x), top = Y(6.2); ctx.fillStyle = w > 0.5 ? INK_WARM : INK_COLD; ctx.fillRect(x - 1, top, 2, gy - top + 1); L.lantern(ctx, x, top - 4 * LS, LS * 0.8, w); } }

    if (!R.sea && !R.town) masts();
    // ---------- The buildings under you ----------
    let spare = 1;
    // The Long Drop: the houses at the back of each street. Dark, until her lantern passes their windows.
    if (R.streets && !R.sea) for (const S of R.streets) {
      for (const b of S.houses) { const x0 = X(b.x0), x1 = X(b.x1), top = Y(b.h), bot = Y(0);
      if (x1 < -30) continue; if (x0 > W + 20) { if (spare && x0 < W * 2.4) for (const lit of [false, "W", true]) if (spare && !bld.has(b.n + (lit === "W" ? "W" : lit ? "L" : "D") + dist + b.x0.toFixed(1))) { bldImg(b, lit, dist); spare = 0; } continue; }
      const put = im => ctx.drawImage(im, x0 - PAD * du, top - UP * du, im.width / NQ * du, im.height / NQ * du);
      put(bldImg(b, false, dist)); ctx.fillStyle = "rgba(14,34,66,.34)"; ctx.fillRect(x0, top, x1 - x0, bot - top);
      if (S.path && S.path.length || home > 0 && S.woke != null) {
        // Windows come on one by one as she passes. If the street wakes, they spread to the whole house and its walls warm up.
        const w = S.woke == null ? 0 : smooth((S.woke - 0.1) / 0.9);
        if (w < 1) {
          // Each pane is found once, when she passes it, then only drawn.
          const p1 = L.panes((b.x1 - b.x0) * DU, b.h * DU, 0, 0, 1, 1), bx = p1 ? (p1.x - 4.2) / DU : 0, by = p1 ? (p1.y - 5.8) / DU : 0, cw = 2 * 9.6 * L.NEAR.k / DU, g = 2 * 14 * L.NEAR.k / DU, nx = Math.ceil((b.x1 - b.x0 - bx) / cw),   /* two by two whole windows, never half of one */ im = bldImg(b, "W", dist), z = DU * NQ, cells = b.cells || (b.cells = new Map()), q = S.path || [];
          for (b.done = b.done || 0; b.done < q.length; b.done++) { const p = q[b.done], a = 3.6; for (let gx = Math.max(0, Math.floor((p.x - a - b.x0 - bx) / cw)); gx < nx && gx <= (p.x + a - b.x0 - bx) / cw; gx++) for (let gy = Math.max(0, Math.floor((b.h - p.y - a - by) / g)); gy <= (b.h - p.y + a - by) / g; gy++) { const e = Math.hypot(b.x0 + bx + (gx + 0.5) * cw - p.x, b.h - by - (gy + 0.5) * g - p.y), key = gx * 100 + gy; if (e < a && !cells.has(key)) cells.set(key, p.t + e * 0.07); } }
          for (const [key, at] of cells) { const k = clamp((t - at) / 0.12); if (k <= 0) continue; const gx = Math.floor(key / 100), gy = key % 100; ctx.globalAlpha = k; ctx.drawImage(im, ((bx + gx * cw) * DU + PAD) * NQ, ((by + gy * g) * DU + UP) * NQ, cw * z, g * z, x0 + (bx + gx * cw) * s, top + (by + gy * g) * s, cw * s, g * s); } ctx.globalAlpha = 1;
          if (S.woke != null) { const a = (6 + 56 * smooth(S.woke / 1.1)) * s; ctx.save(); ctx.beginPath(); ctx.arc(X(S.wx + 14 * S.woke), Y(S.wy), a, 0, 7); ctx.clip(); put(im); ctx.restore(); }
        }
        if (w > 0) { ctx.globalAlpha = w; put(bldImg(b, true, dist)); ctx.globalAlpha = 1; }
        if (S.woke != null && S.woke < 1.1) shine(ctx, X(S.wx), Y(S.wy), (6 + 18 * S.woke) * s, AMBER, 0.5 * (1 - S.woke / 1.1));
        // Someone comes to a window on her floor, and waves.
        if (S.woke > 0.5 && !R.attract) { const r = seeded(b.n * 31 + 7), fade = clamp((S.woke - 0.5) / 0.35), pw = L.panes((b.x1 - b.x0) * DU, b.h * DU, (b.x1 - b.x0) * DU * (0.18 + r() * 0.5), (b.h - 9 - r() * 5) * DU, 3, 3); if (!pw) continue; const ww = pw.w * du, wh = pw.h * du, wx = x0 + pw.x * du, wy = top + pw.y * du; ctx.globalAlpha = fade; shine(ctx, wx + ww / 2, wy + wh / 2, 3 * s, AMBER, 0.5); ctx.fillStyle = "#24142a"; ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4); ctx.fillStyle = "#ffd99a"; ctx.fillRect(wx, wy, ww, wh); ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip(); SCENES.neighbour(ctx, b.n, wx + ww * 0.4, wy + wh, wh / 205, "#43202f", calm ? 0 : t); ctx.restore(); ctx.globalAlpha = 1; }
      } }
    }
    if (!R.sea && !R.town) for (const b of R.blds) {
      const x0 = X(b.x0), x1 = X(b.x1); if (x1 < -30) continue;
      const near = R.stageLen && b.x1 > R.stageLen + 2; if (near && b.x0 < R.stageLen + 16) continue;   // their building stands here
      if (x0 > W + 20) { if (spare && x0 < W * 1.9 && !b.tree) for (const lit of [false, true]) if (spare && !bld.has(b.n + (lit ? "L" : "D") + dist + b.x0.toFixed(1))) { bldImg(b, lit, dist); spare = 0; } continue; }   // drawn ahead of time, one a frame
      const top = Y(b.h), bot = Y(0), k = Math.max(b.litT < 0 ? 0 : smooth(b.litT / 0.7), R.streets ? 0 : home), cxp = (x0 + x1) / 2;
      if (b.hall) {   // a market hall: pale glass and a striped awning, easy to see against the dark houses
        const w = x1 - x0, h = bot - top, n = 9; ctx.fillStyle = "#16294b"; ctx.fillRect(x0 + 0.05 * w, top + 0.3 * h, w * 0.9, h * 0.7);
        for (const [a, wall, bar, roof, alt] of [[1, "#3a5a86", "#1b335a", "#9fb9d6", "#5f7fa8"], [k, "#ffcf8a", "#7a3b45", "#fff0d2", "#e07a55"]]) { if (!a) continue; ctx.globalAlpha = a; ctx.fillStyle = wall; for (let i = 0; i < 6; i++) ctx.fillRect(x0 + w * (0.08 + i * 0.143), top + 0.42 * h, w * 0.115, h * 0.58);
          ctx.fillStyle = bar; ctx.fillRect(x0 + 0.05 * w, top + 0.64 * h, w * 0.9, 2);
          for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? alt : roof; const a0 = x0 + w * i / n, a1 = x0 + w * (i + 1) / n, t0 = x0 + w * (0.09 + 0.82 * i / n), t1 = x0 + w * (0.09 + 0.82 * (i + 1) / n), y1 = top + 0.32 * h; ctx.beginPath(); ctx.moveTo(t0, top); ctx.lineTo(t1, top); ctx.lineTo(a1, y1); ctx.arc((a0 + a1) / 2, y1, (a1 - a0) / 2, 0, Math.PI); ctx.lineTo(t0, top); ctx.fill(); } }
        ctx.globalAlpha = 1; if (k > 0) shine(ctx, cxp, top + 0.6 * h, w * 0.7, AMBER, 0.35 * k); continue;
      }
      if (b.tree) {
        const put = im => ctx.drawImage(im, x0 - TREE * du, top - TREE * du, im.width / NQ * du, im.height / NQ * du);
        if (k < 1) put(treeImg(b, false)); if (k > 0) { ctx.globalAlpha = k; put(treeImg(b, true)); ctx.globalAlpha = 1; const r = seeded(b.n + 5), w = x1 - x0; for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, lx = x0 + w * (0.06 + 0.88 * u), ly = top + (0.75 + 0.9 * Math.sin(u * Math.PI * 2.4 + b.n) * 0.5 + r() * 0.5 + 0.5) * s, a = k * (calm ? 0.85 : 0.68 + 0.32 * Math.sin(t * 1.6 + i * 1.3)); shine(ctx, lx, ly, 0.5 * s, AMBER, a * 0.9); ctx.fillStyle = `rgba(255,236,200,${a})`; ctx.beginPath(); ctx.arc(lx, ly, 1.5 * du, 0, 7); ctx.fill(); } }
        continue;
      }
      const put = im => ctx.drawImage(im, x0 - PAD * du, top - UP * du, im.width / NQ * du, im.height / NQ * du);
      if (k < 1) put(bldImg(b, false, dist)); if (k > 0) { ctx.globalAlpha = k; put(bldImg(b, true, dist)); ctx.globalAlpha = 1; }
      if (k > 0 && k < 1) shine(ctx, cxp, mix(bot, top, k), (x1 - x0) * 0.6, AMBER, Math.sin(k * Math.PI) * 0.5);
      // Someone wakes with their building: for a few seconds they come to a window and wave.
      if (b.litT > 0.8 && b.litT < 6.5 && bot - top > 5 * s && !R.attract) { const r = seeded(b.n * 31 + 7), fade = clamp((b.litT - 0.8) / 0.4) * clamp(6.5 - b.litT), pw = L.panes((b.x1 - b.x0) * DU, b.h * DU, (b.x1 - b.x0) * DU * (0.2 + r() * 0.45), (1.1 + r() * 1.5) * DU, 3, 3); if (pw) { const ww = pw.w * du, wh = pw.h * du, wx = x0 + pw.x * du, wy = top + pw.y * du;   /* their window takes the place of nine small ones, so it never cuts through any */
        ctx.globalAlpha = fade; shine(ctx, wx + ww / 2, wy + wh / 2, 2.2 * s, AMBER, 0.5); ctx.fillStyle = "#24142a"; ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4); ctx.fillStyle = "#ffd99a"; ctx.fillRect(wx, wy, ww, wh); ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip(); SCENES.neighbour(ctx, b.n, wx + ww * 0.4, wy + wh, wh / 205, "#43202f", calm ? 0 : t); ctx.restore(); ctx.fillStyle = "#24142a"; ctx.fillRect(wx, wy + wh * 0.13, ww, 0.05 * s); ctx.globalAlpha = 1; } }
      // A springy awning: it throws you back up.
      if (b.pad) { const hit = Math.max(0, 1 - (t - (b.padHit ?? -9)) * 3), w = (x1 - x0) * 0.34, y = top - 2, sag = (0.35 + hit * 0.6) * s; ctx.strokeStyle = ctx.fillStyle = "#F7B468"; shine(ctx, cxp, y - 0.6 * s, 2.6 * s, AMBER, 0.45 + hit * 0.5); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cxp - w, y); ctx.lineTo(cxp - w, y - 0.8 * s); ctx.moveTo(cxp + w, y); ctx.lineTo(cxp + w, y - 0.8 * s); ctx.stroke(); ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(cxp - w, y - 0.8 * s); ctx.quadraticCurveTo(cxp, y - 0.8 * s + sag * 1.6, cxp + w, y - 0.8 * s); ctx.stroke(); ctx.lineWidth = 2; const up = calm ? 0 : ((t * 1.3) % 1) * 0.5 * s; for (const o of [0, 0.55]) { ctx.globalAlpha = 0.9 - o; ctx.beginPath(); ctx.moveTo(cxp - 0.4 * s, y - (1.25 + o) * s - up); ctx.lineTo(cxp, y - (1.6 + o) * s - up); ctx.lineTo(cxp + 0.4 * s, y - (1.25 + o) * s - up); ctx.stroke(); } ctx.globalAlpha = 1; }
      // Birds on some rooftops: they scatter into the sky when you swing close.
      if (b.n % 3 === 1 && b.h > 9 && !R.attract) { if (b.birdT == null && Math.abs(R.px - (b.x0 + b.x1) / 2) < 9 && R.py < b.h + 12) b.birdT = t; const n = 3 + b.n % 3, fl = b.birdT == null ? 0 : t - b.birdT; if (fl < 4) { ctx.strokeStyle = ctx.fillStyle = k > 0.5 ? "#2c1833" : "#0a1a35"; ctx.lineWidth = Math.max(1.3, 0.09 * s); ctx.lineCap = "round"; for (let i = 0; i < n; i++) { if (!perch(b, dist, i, n)) continue; const x = X(b.x0 + (b.x1 - b.x0) * (0.2 + i * 0.6 / n) - fl * (5 + i * 1.3)), y = Y(b.h + 0.3 + fl * (6 + i) + (fl ? Math.sin(fl * 3 + i) * 0.5 : 0)), sp = 0.42 * s; ctx.beginPath(); if (!fl) { ctx.ellipse(x, y - sp * 0.4, sp * 0.6, sp * 0.36, -0.25, 0, 7); ctx.arc(x + sp * 0.5, y - sp * 0.8, sp * 0.24, 0, 7); ctx.fill(); } else { const f = Math.sin(fl * 20 + i * 2) * sp * 0.7; ctx.moveTo(x - sp, y - f); ctx.quadraticCurveTo(x - sp * 0.4, y - sp * 0.4, x, y); ctx.quadraticCurveTo(x + sp * 0.4, y - sp * 0.4, x + sp, y - f); ctx.stroke(); } } } }
    }
    // The pavement in front of the houses: lamps and doors that wake with their street.
    if (R.streets && !R.sea && !R.town && gy < H) { ctx.fillStyle = "rgba(150,180,210,.16)"; ctx.fillRect(0, gy, W, 1.5);
      for (const S of R.streets) { const a = X(S.x0), z = X(S.x1); if (z < -40 || a > W + 40) continue; const w = S.woke != null ? smooth(S.woke / 0.6) : S.near && t - S.near < 0.9 ? 0.55 * (1 - (t - S.near) / 0.9) * (calm ? 1 : 0.6 + 0.4 * Math.sin(t * 38)) : 0;
        if (w > 0) { const g = L.lg(ctx, 0, gy, 0, Math.min(H, gy + 9 * s), [[0, `rgba(255,170,96,${0.42 * w})`], [1, "rgba(255,170,96,0)"]]); ctx.fillStyle = g; const e = 5 * s, n = 10, d = Math.ceil(e / n), ga = ctx.globalAlpha; ctx.fillRect(a + n * d, gy, z - a - 2 * n * d, 9 * s); for (let i = 0; i < n; i++) { ctx.globalAlpha = ga * smooth((i + 0.5) / n); ctx.fillRect(a + i * d, gy, d, 9 * s); ctx.fillRect(z - (i + 1) * d, gy, d, 9 * s); } ctx.globalAlpha = ga; }   // the light fades out at both ends of the street
        for (let i = 0; i < 4; i++) { const lx = S.x0 + (S.x1 - S.x0) * (i + 0.5) / 4; if (S.hall && lx > S.hall.x0 - 1 && lx < S.hall.x1 + 1) continue; const x = X(lx), y = Y(4.6); ctx.fillStyle = w > 0.5 ? INK_WARM : INK_COLD; ctx.fillRect(x - 1, y, 2, gy - y + 1); L.lantern(ctx, x, y - 4 * LS, LS * 0.7, w); } } }
    // The Rising Tide: water in front of the buildings, climbing.
    if (R.tide > 0.2 && !R.sea) { const y = Y(R.tide); if (y < H) { ctx.fillStyle = "rgba(16,48,78,.82)"; ctx.fillRect(0, y, W, H - y); ctx.strokeStyle = "rgba(190,220,236,.7)"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let x = 0; x <= W; x += 12) { const yy = y + Math.sin(x * 0.04 + t * 3) * 3; x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.stroke(); } }

    // ---------- Updrafts and wind: thin pale lines moving with the air ----------
    ctx.lineCap = "round";
    for (const u of R.updrafts) { const a = X(u.x0), b = X(u.x1); if (b < 0 || a > W) continue; ctx.strokeStyle = "rgba(214,232,242,.4)"; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < 9; i++) { const r = seeded(i * 97 + Math.floor(u.x0)), xx = a + r() * (b - a), yy = H - ((t * 230 + r() * H) % (H + 60)); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 5, yy + 16, xx, yy + 34); } ctx.stroke(); }
    for (const w of R.winds) { const a = X(w.x0), b = X(w.x1); if (b < 0 || a > W) continue; const sp = w.f > 0 ? 1 : -1; ctx.strokeStyle = "rgba(214,232,242,.3)"; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < 14; i++) { const r = seeded(i * 13 + Math.floor(w.x0)), yy = r() * H, len = 30 + r() * 34, xx = a + (((r() * (b - a) + t * 240 * sp) % (b - a)) + (b - a)) % (b - a); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + len * sp * 0.5, yy - 5, xx + len * sp, yy); } ctx.stroke(); }

    // ---------- Wires, and the lanterns that hang on them ----------
    const hang = a => a.sway ? [X(a.bx), Y(a.by + 4)] : [X(a.x), Y(a.y) - 12 * LS];
    const best = !R.teth && R.aimOk ? R.aim : null;
    // The first stages point at things; after that only the lantern itself warms up. Someone who keeps failing gets the pointing back.
    const aids = !R.stageInfo || R.stageInfo.daily ? (R.tut || R.free ? 1 : 0) : R.stageInfo.n <= 4 || R.gentle || R.assist || R.extraHeart ? 1 : clamp((8 - R.stageInfo.n) / 4) * 0.8;
    for (const a of R.anchors) {
      const x = X(a.x), y = Y(a.y + (a.broken ? -(a.fallY = (a.fallY || 0) + 18 * fdt) : 0)); if (x < -60 || x > W + 60) continue;
      if (a === R.teth) a.got = true; const want = a.off ? 0 : a.got || a.x < R.px - 3 || home > 0.5 ? 1 : 0; a.lt = (a.lt || 0) + (want - (a.lt || 0)) * ease(want ? 12 : 20);
      const shape = a.type === "gold" ? "gold" : a.type === "drift" ? "drift" : a.type === "crumble" || a.type === "spring" ? "round" : "paper", mk = a.type === "crumble" ? "torn" : a.type === "spring" ? "spring" : "", hot = a === best || a === R.teth;
      if (a.sway) { const p = hang(a); ctx.strokeStyle = warmAt(x) > 0.5 ? "rgba(48,22,40,.8)" : "rgba(6,18,38,.85)"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(x, y - 11 * LS); ctx.stroke(); }
      const wired = onWire(a); a.show = wired ? (a.show || 0) + ((a.off ? 0 : 1) - (a.show || 0)) * ease(14) : 1;
      if (wired && a.show < 0.98) { ctx.globalAlpha = 1 - a.show; ctx.fillStyle = "#3a2740"; ctx.beginPath(); ctx.ellipse(x, y - 8 * LS, 0.24 * s, 0.32 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = "rgba(190,170,200,.5)"; ctx.beginPath(); ctx.ellipse(x - 0.08 * s, y - 10 * LS, 0.05 * s, 0.1 * s, 0.3, 0, 7); ctx.fill(); }
      if (wired && a.show < 0.02) { ctx.globalAlpha = 1; continue; }   // nothing to grab, so nothing that looks like it
      ctx.globalAlpha = (a.broken ? 0.45 : a.off && !wired ? 0.35 : 1) * a.show;
      // The one a press will grab warms up a little before you touch it.
      const near = hot && !a.off ? mix(0.62, 0.34, aids) : 0, z = LS * (a.final ? 1.5 : shape === "paper" ? 1.1 : 1.2) * (hot ? 1.06 : 1);
      L.lantern(ctx, x, y - 12 * z, z, Math.max(a.lt, near), shape, mk, a.lt > near ? 1 : 0.8, shape === "paper" && R.town && DOWNTOWN.pic("lantern_D") && DOWNTOWN.pic("lantern_L") ? [DOWNTOWN.pic("lantern_D"), DOWNTOWN.pic("lantern_L")] : null);
      if (window.OURS && a !== R.teth) ringAt(ctx, x, y + 8 * LS, s / DU, 0);
      if (a.off && !wired && Math.sin(t * 40 + a.id) > 0.85) shine(ctx, x, y, 22 * LS, CREAM, 0.7); ctx.globalAlpha = 1;
    }
    // Which one you'd grab: it breathes a warm light; in the first stages a fine ring and a faint line point to it too.
    if (best && aids < 1 && !R.attract && !R.cleared && !R.over) shine(ctx, X(best.x), Y(best.y), (2.5 + (calm ? 0 : 0.25 * Math.sin(t * 5))) * s, "255,206,136", 0.62 * (1 - aids) * clamp((W + 6 - X(best.x)) / 30));
    if (R.aim && !R.attract && !R.cleared && !R.over) {
      const a = R.aim, ax = X(a.x), ay = Y(a.y);
      if (!R.teth && aids > 0) { ctx.save(); ctx.globalAlpha = aids; ctx.strokeStyle = R.aimOk ? "rgba(255,243,222,.5)" : "rgba(190,206,222,.22)"; ctx.lineWidth = 1.2; ctx.setLineDash([2, 7]); ctx.lineDashOffset = calm ? 0 : -t * 26; const an = Math.atan2(ay - body, ax - hx), l = Math.hypot(ax - hx, ay - body); if (l > 60) { ctx.beginPath(); ctx.moveTo(hx + Math.cos(an) * 1.9 * s, body + Math.sin(an) * 1.9 * s); ctx.lineTo(ax - Math.cos(an) * 1.1 * s, ay - Math.sin(an) * 1.1 * s); ctx.stroke(); } ctx.setLineDash([]);
        ctx.strokeStyle = R.aimOk ? "rgba(255,243,222,.95)" : "rgba(190,206,222,.45)"; ctx.lineWidth = R.aimOk ? 1.8 : 1.1; ctx.beginPath(); ctx.arc(ax, ay, (R.aimOk && !calm ? 0.98 + 0.07 * Math.sin(t * 7) : 0.98) * s, 0, 7); ctx.stroke(); ctx.restore(); }
      if (R.fizzle > 0) { ctx.globalAlpha = Math.min(1, R.fizzle * 3); ctx.strokeStyle = "#F0907A"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ax, ay, (1.6 - R.fizzle * 0.5) * s, 0, 7); ctx.stroke(); ctx.fillStyle = "#FFD9CB"; ctx.textAlign = "center"; ctx.font = L.font(15, 500); ctx.fillText(R.aimWhy === "below" ? "Below you" : "Too far", clamp(ax, 40, W - 40), ay - 1.9 * s); ctx.globalAlpha = 1; }
    }

    // ---------- Their window, far ahead: one dark window with light on its edges, closer as you go. In front of the roofs, so none of them cuts the name ----------
    if (!R.sea && R.stageLen && !R.cleared && !R.attract && typeof stagePerson === "function") {
      const left = R.stageLen - R.px, bx = W * 0.5 + W * 0.4 * Math.min(1, left / Math.max(120, R.stageLen * 0.6)), by = R.streets ? H - 74 : H * 0.6, clear = R.over || R.town && (R.msgs.length || R.banner > 0) ? 0 : clamp(Math.max((Math.abs(bx - hx) - 74) / 26, (Math.abs(by + 10 - body) - 62) / 26)), fade = clamp((left - 30) / 40) * clear;   // it steps aside while she swings past, so the name is never written across her
      if (fade > 0) { const pulse = calm ? 0.8 : 0.72 + 0.28 * Math.sin(t * 2.2); ctx.globalAlpha = fade; shine(ctx, bx, by, 34, "255,214,150", 0.55 * pulse); if (R.town) { ctx.fillStyle = "#3a1c36"; ctx.strokeStyle = "#FFE3B0"; ctx.lineWidth = 1.6; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(bx - 9, by + 8); ctx.lineTo(bx - 9, by - 3); ctx.lineTo(bx - 12, by - 3); ctx.lineTo(bx, by - 13); ctx.lineTo(bx + 12, by - 3); ctx.lineTo(bx + 9, by - 3); ctx.lineTo(bx + 9, by + 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#FFD08A"; ctx.fillRect(bx - 3.5, by - 3.5, 7, 7); } else { ctx.fillStyle = "#081429"; ctx.fillRect(bx - 5, by - 7, 10, 14); ctx.strokeStyle = `rgba(255,224,170,${0.6 + 0.4 * pulse})`; ctx.lineWidth = 1.2; ctx.strokeRect(bx - 5, by - 7, 10, 14); }
        ctx.font = L.font(16, 500); ctx.textAlign = "center"; const nm = R.town ? "Home" : stagePerson(R.stageInfo.n)[0], hw = ctx.measureText(nm).width / 2, nx = Math.min(bx, W - hw - 18); ctx.save(); ctx.translate(nx, by + 24); ctx.scale((hw + 34) / 40, 0.62); ctx.globalAlpha = fade * 0.62; ctx.drawImage(smoke, -40, -40, 80, 80); ctx.restore(); ctx.fillStyle = "#FFEFD6"; ctx.fillText(nm, nx, by + 29); ctx.globalAlpha = 1; }
    }

    // ---------- Dangers: a bare live wire, a prowling lamp-eater ----------
    for (const z of R.haz) {
      if (z.kind === "wire") {
        // Ice white over a dark edge: the one cold, bright line in the picture, so it reads on the sunset and on the night.
        const a = X(z.x0), b = X(z.x1), y = Y(z.y); if (b < 0 || a > W) continue; const n = Math.max(4, Math.round((b - a) / 11)), hit = R.lastWhy === WIRE_WHY && t - (R.hurtT || -9) < 0.5;
        ctx.beginPath(); ctx.moveTo(a, y); for (let i = 1; i < n; i++) ctx.lineTo(a + (b - a) * i / n, y + (seeded(Math.floor((calm ? 3 : 12) * t) * 7 + i)() - 0.5) * 10); ctx.lineTo(b, y);
        ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(10,14,38,.7)"; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = "#9FDBFF"; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.5; ctx.stroke();
        for (const e of [a, b]) { ctx.fillStyle = "#081429"; ctx.fillRect(e - 2.5, y - 8, 5, 22); shine(ctx, e, y, hit ? 46 : 26, "170,222,255", 0.9); ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(e, y, 2.6, 0, 7); ctx.fill(); }
      }
      else if (!z.dead) { const x = X(z.x), y = Y((z.y ?? z.y0) + 0.9); if (x < -40 || x > W + 40) continue; const f = Math.sin(t * 14) * 0.35, w = 1.35 * s; shine(ctx, x, y, 1.7 * s, "240,110,90", 0.55); ctx.fillStyle = "#050c1c"; ctx.beginPath(); ctx.ellipse(x, y, 0.42 * s, 0.5 * s, 0, 0, 7); for (const d of [-1, 1]) { ctx.moveTo(x, y - 0.3 * s); ctx.quadraticCurveTo(x + d * w * 0.55, y - (0.9 + f) * s, x + d * w, y - (0.35 + f) * s); ctx.quadraticCurveTo(x + d * w * 0.75, y - 0.1 * s, x + d * w * 0.55, y + 0.2 * s); ctx.quadraticCurveTo(x + d * w * 0.3, y, x, y + 0.35 * s); } ctx.fill(); ctx.fillStyle = "#FF9C84"; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * 0.15 * s, y - 0.12 * s, 0.075 * s, 0, 7); ctx.fill(); }
        if (z.warn > 0.05) { ctx.globalAlpha = z.warn; ctx.strokeStyle = "#F0907A"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, (1.5 + (calm ? 0 : 0.2 * Math.sin(t * 20))) * s, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } }
    }

    // ---------- Sparks to catch, and the rarer finds ----------
    for (const c of R.motes) { const x = X(c.x), y = Y(c.y + (c.got ? 0 : Math.sin(t * 2.4 + c.x) * 0.12)); if (x < -20 || x > W + 20) continue; const k = c.got ? Math.max(0, 1 - c.t / 0.35) : 1; shine(ctx, x, y, (c.got ? 26 : 15) * du, "255,200,120", 0.8 * k); ctx.fillStyle = `rgba(255,240,206,${k})`; ctx.beginPath(); ctx.arc(x, y, 2.9 * du * k, 0, 7); ctx.fill(); }
    for (const u of R.ups) {
      const x = X(u.x), y = Y(u.y + Math.sin(t * 2.4) * 0.2); if (x < -40 || x > W + 40) continue;
      if (u.kind === "shard" && R.bossK === 4) { const v = clamp((28 - Math.abs(u.x - R.px)) / 14); if (v <= 0.02) continue; ctx.globalAlpha = v; }
      const rr = 0.72 * s, c = u.kind === "shard" ? "216,190,255" : CREAM; shine(ctx, x, y, 2.4 * s, c, 0.75);
      if (u.kind === "letter") { ctx.fillStyle = "#FFF3DE"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = L.font(Math.round(0.86 * s), 500); ctx.fillText(u.ch, x, y + 1); ctx.textBaseline = "alphabetic"; } else sign(ctx, u.kind, x, y, rr * 2.1, `rgba(${c},1)`); ctx.globalAlpha = 1;
    }
    // Hoops of moving air: fly through for speed.
    for (const b of R.boosts) { const x = X(b.x), y = Y(b.y); if (x < -60 || x > W + 60) continue; const k = b.got ? 1 - b.t / 0.6 : 1, rr = b.r * s * (b.got ? 1 + b.t * 1.6 : 1); if (k <= 0) continue; ctx.globalAlpha = k; shine(ctx, x, y, rr * 1.8, "255,190,110", 0.5); ctx.strokeStyle = "rgba(255,186,110,.5)"; ctx.lineWidth = 6 * du; ctx.beginPath(); ctx.ellipse(x, y, rr * 0.36, rr, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = "#FFF1D4"; ctx.lineWidth = 2.6 * du; ctx.stroke(); ctx.globalAlpha = 1; }

    if (!R.teth) R.pNow = false;
    // A splash in the harbour, and dust from a landing.
    if (R.splash) { const k = R.splash.t / 0.9, x = X(R.splash.x), y = Y(R.splash.y || 0); ctx.strokeStyle = `rgba(206,230,242,${0.8 * (1 - k)})`; ctx.lineWidth = 1.6; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(x, y + 3, (1 + k * 6 + i * 2) * s, (0.25 + k * 0.6) * s, 0, 0, 7); ctx.stroke(); } ctx.fillStyle = `rgba(220,238,246,${0.9 * (1 - k)})`; for (let i = 0; i < 11; i++) { const a = Math.PI * (0.15 + 0.7 * i / 10), v = 8 + (i * 5 % 7) * 1.5, tt = R.splash.t, px = x + Math.cos(a) * v * tt * s * 0.5, py = y - (Math.sin(a) * v * tt - 14 * tt * tt) * s * 0.5; if (py <= y + 2) { ctx.beginPath(); ctx.ellipse(px, py, (0.07 + (i * 3 % 4) * 0.03) * s, (i % 4 === 1 ? 0.42 : 0.08 + (i * 3 % 4) * 0.03) * s, Math.PI / 2 - a, 0, 7); ctx.fill(); } } }
    if (R.dust) { const k = R.dust.t / 0.5, x = X(R.dust.x), y = Y(R.dust.y); ctx.fillStyle = `rgba(255,220,180,${0.3 * (1 - k) * R.dust.k})`; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + d * (0.6 + k * 2.2) * s, y - 0.2 * s, (0.5 + k * 0.8) * s, (0.16 + k * 0.2) * s, 0, 0, 7); ctx.fill(); } }
    // Where you'd fly if you let go now; it turns bright amber at the perfect moment.
    if (R.teth && !R.attract) {
      const ang = Math.atan2(R.vy, R.vx) * 180 / Math.PI, sp = Math.hypot(R.vx, R.vy), pw = perfectWindow(R), perfect = R.vx > 2.5 && ang > pw[0] && ang < pw[1] && sp > pw[2]; R.pNow = perfect;
      let px = R.px, py = R.py + 1, vx = R.vx * (perfect ? 1.1 : 1), vy = R.vy * (perfect ? 1.1 : 1); ctx.fillStyle = perfect ? "#FFD08A" : "rgba(255,243,222,.8)";
      for (let i = 1; i <= 13; i++) { for (let j = 0; j < 4; j++) { vy -= SWING.G * (R.mod === "moon" ? 0.72 : 1) * 0.02; px += vx * 0.02; py += vy * 0.02; } if (py < 0) break; if (i < 3 || (!perfect && aids <= 0)) continue; ctx.globalAlpha = (1 - i / 14) * (perfect ? 1 : 0.6 * aids); ctx.beginPath(); ctx.arc(X(px), Y(py), Math.max(1.1, (perfect ? 2.9 : 2) * du * (1 - i / 22)), 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    }
    if (!R.sea) for (const b of R.bursts) { const k = b.t / 0.8; if (k >= 1) continue; shine(ctx, X(b.x), Y(b.y), ((b.big ? 3 : 1.6) + k * (b.big ? 6 : 3)) * s, "255,214,150", 0.8 * (1 - k) * (1 - k)); }

    // ---------- Their building, just past the last lantern ----------
    // The lamp post on the roof (it is drawn again in front of her while she is behind it).
    const sinceHome = R.homeAt != null ? t - R.homeAt : -1;
    const post = front => { if (R.sea) return HARBOUR.lampRoom(ctx, { R, s, X, Y, t, since: sinceHome }, smooth(sinceHome / 0.16), front); const px = X(R.stageLen + HOME.X + HOME.POST), y0 = Y(HOME.H), y1 = Y(HOME.TOP), on = smooth(sinceHome / 0.16), w = 0.17 * s, metal = on > 0.5 || R.town ? "#3d2238" : "#142c4c", edge = on > 0.5 || R.town ? "#b9744e" : "#3f668e";
      if (on > 0 && !front) { const pop = 1 + 0.5 * Math.max(0, 1 - sinceHome / 0.45); shine(ctx, px, y1 - 1.1 * s, 15 * s * pop, "255,176,96", 0.7 * on); shine(ctx, px, y1 - 1.1 * s, 5 * s * pop, "255,232,184", 0.95 * on); }
      if (R.town && window.OURS && DOWNTOWN.pic("home_lamp_D") && DOWNTOWN.pic("home_lamp_L")) { for (const [n, k] of [["D", 1], ["L", on]]) if (k > 0) { ctx.globalAlpha = k; ctx.drawImage(DOWNTOWN.pic("home_lamp_" + n), px - 1.2 * s, y1 - 3 * s, 2.4 * s, 10.7 * s); } ctx.globalAlpha = 1; if (on > 0) shine(ctx, px, y1 - 0.8 * s, 3.2 * s, "255,232,184", 0.5 * on); return; }
      ctx.fillStyle = metal; ctx.fillRect(px - w, y1, w * 2, y0 - y1); ctx.fillRect(px - w * 2.6, y0 - 0.9 * s, w * 5.2, 0.9 * s); ctx.fillRect(px - w * 1.8, y0 - 1.5 * s, w * 3.6, 0.6 * s); ctx.fillRect(px - w * 1.7, y1 + 0.35 * s, w * 3.4, 0.16 * s); ctx.fillRect(px - w * 1.9, y1 - 0.02 * s, w * 3.8, 0.22 * s);
      ctx.fillStyle = edge; ctx.fillRect(px - w, y1 + 0.2 * s, w * 0.55, y0 - y1 - 1.7 * s);
      const g = [[-0.5, 0], [0.5, 0], [0.82, -1.7], [-0.82, -1.7]]; ctx.beginPath(); g.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](px + p[0] * s, y1 + p[1] * s)); ctx.closePath(); ctx.fillStyle = on > 0 ? L.lg(ctx, 0, y1 - 1.7 * s, 0, y1, [[0, "#fff3d2"], [1, "#ffc470"]]) : "#1d3f63"; ctx.globalAlpha = on > 0 ? 0.35 + 0.65 * on : 0.9; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = metal; ctx.lineWidth = 0.14 * s; ctx.stroke();
      ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(px - 1.1 * s, y1 - 1.7 * s); ctx.lineTo(px + 1.1 * s, y1 - 1.7 * s); ctx.lineTo(px + 0.32 * s, y1 - 2.4 * s); ctx.lineTo(px - 0.32 * s, y1 - 2.4 * s); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(px, y1 - 2.5 * s, 0.17 * s, 0, 7); ctx.fill(); };
    if (R.stageLen && !R.attract) {
      const HX = R.stageLen + HOME.X, bx = X(HX), ex = X(HX + HOME.W);
      if (ex > -40 && bx < W + 40) {
        // The light goes from her to the lamp first, then down to the window.
        const lit = smooth((sinceHome - 0.32) / 0.45), top = Y(HOME.H), b = { n: "home" + R.stageInfo.n, x0: 0, x1: HOME.W, h: HOME.H, seed: 0.37 + R.stageInfo.n * 0.013, hole: [6.15 * DU, (HOME.H - 14.7) * DU, 11.85 * DU, (HOME.H - 8.3) * DU], keep: [(HOME.POST - 2) * DU, (HOME.POST + 2) * DU] }, put = im => ctx.drawImage(im, bx - PAD * du, top - UP * du, im.width / NQ * du, im.height / NQ * du);
        if (R.sea) { post(); } else if (R.town) { DOWNTOWN.homeHouse(ctx, { R, s, X, Y, t, calm, since: sinceHome }); post(); } else { put(bldImg(b, false, dist)); if (lit > 0) { ctx.globalAlpha = lit; put(bldImg(b, true, dist)); ctx.globalAlpha = 1; }
        const wx = X(HX + 6.9), ww = 4.2 * s, wy = Y(13.8), wh = 5 * s, fr = lit > 0.5 ? "#6d4550" : "#1c3554"; R.winBox = { y0: wy, y1: wy + wh };
        if (lit > 0) shine(ctx, wx + ww / 2, wy + wh / 2, 12 * s, "255,170,96", 0.75 * lit);
        ctx.fillStyle = fr; ctx.fillRect(wx - 0.35 * s, wy - 0.5 * s, ww + 0.7 * s, wh + 0.6 * s); ctx.fillStyle = lit > 0.5 ? "#8a5a58" : "#27476b"; ctx.fillRect(wx - 0.55 * s, wy - 0.75 * s, ww + 1.1 * s, 0.32 * s); ctx.fillRect(wx - 0.6 * s, wy + wh, ww + 1.2 * s, 0.34 * s); ctx.fillStyle = "#081429"; ctx.fillRect(wx, wy, ww, wh);
        if (lit > 0) { ctx.globalAlpha = lit; ctx.fillStyle = L.lg(ctx, 0, wy, 0, wy + wh, [[0, "#ffd48f"], [0.6, "#ffc074"], [1, "#ef9a58"]]); ctx.fillRect(wx, wy, ww, wh); ctx.globalAlpha = 1; } else { const p = calm ? 0.8 : 0.7 + 0.3 * Math.sin(t * 2.2); ctx.strokeStyle = `rgba(255,224,170,${p})`; ctx.lineWidth = 1.4; ctx.strokeRect(wx, wy, ww, wh); shine(ctx, wx + ww / 2, wy + wh / 2, 5 * s, "255,214,150", 0.3 * p); }
        // Whoever lives here waits at the glass.
        ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip(); SCENES.people(ctx, R.stageInfo.n, wx + ww * 0.46, wy + wh, wh / 230, lit > 0.5 ? "#43202F" : "rgba(120,152,180,.4)"); ctx.fillStyle = lit > 0.5 ? "#24142a" : "#0a1a35"; ctx.fillRect(wx, wy + wh * 0.16, ww, 0.1 * s); ctx.restore();
        post(); }
      }
    }

    // ---------- You: the scarf, the line, the figure ----------
    if (fdt > 0 || !hist.length) { hist.unshift([R.px, R.py + 1.9, t]); if (hist.length > 90) hist.pop(); }
    const inAir = !R.teth && !R.roof; air += ((inAir ? 1 : 0) - air) * ease(inAir ? 6 : 14);
    let want, line = 0, flip = 0; const fs = (R.sea ? 2 : 1.72) * du;
    if (R.teth) want = (line = Math.atan2(X(R.teth.x) - hx, body - Y(R.teth.y))), want = line < -0.4 ? -0.5 + (Math.max(line, -1.25) + 0.4) * 0.25 : Math.min(line, 1.25) - 0.1; else if (R.roof || R.fell && R.fell.g) want = 0; else if (R.homePose === "pole") want = R.homeLean || 0; else if (R.wallRun > 0) want = -1.3; else { const q = smooth(clamp((8 - R.vy) / 32)), near = me.re || 0; want = me.kind === 1 ? mix(mix(-0.1, 0.95, smooth(clamp((me.air || 0) / 0.4))), 0.45, smooth(clamp((-R.vy - 4) / 14)) * 0.6) : mix(0.05, 0.34, q); want = mix(want, 0.5, near * 0.6); }   // a dive lies flat, a stride stays upright
    if (R.rollNew) { R.rollNew = false; if (calm || flipA > 0.4) R.rollT = 0; }   // no roll with Reduce motion, or on top of a somersault
    const rolling = R.rollT > 0 && R.roof && !R.roof.home, rk = rolling ? 1 - R.rollT / ROLL : 0, ball = rolling && rk > 0.14 && rk < 0.7;   // down on the front foot, once round as a ball, up off one foot
    // Her body is a weight on the end of the arm: it comes after the line and swings a little past it.
    if (R.teth && !calm && !R.over) { const n = Math.max(1, Math.ceil(fdt / 0.008)), h = fdt / n; for (let i = 0; i < n; i++) { rotV += ((want - rot) * 190 - rotV * 14) * h; rot += rotV * h; } } else { const o = rot; rot += (want - rot) * ease(R.fell && R.fell.g ? 30 : R.teth ? 16 : me.kind === 1 ? 8 : 4.6); rotV = fdt > 0 ? (rot - o) / fdt * 0.6 : 0; } // A somersault that is cut short by the next line or a roof finishes the short way round; it never jumps upright.
    if (R.flipT > 0 && !R.teth && !wasFlip) { flipOn = R.vy > 21 && !calm && !R.town;   /* never with a child on her back */ } wasFlip = R.flipT > 0 && !R.teth; if (R.flipT > 0 && !R.teth && !R.roof && flipOn) flipA = Math.PI * 2 * smooth(1 - R.flipT / 0.6); else if (rolling) flipA = ball ? mix(0.7, Math.PI * 2 - 0.2, (rk - 0.14) / 0.56) : rk <= 0.14 ? rk * 2.5 : 0; else if (flipA) { const to = flipA > Math.PI * 0.8 ? Math.PI * 2 : 0; flipA += (to - flipA) * ease(13); if (Math.abs(to - flipA) < 0.02) flipA = 0; } flip = flipA; const down = R.fell && R.fell.g > 0; if (R.over && !down) { const u = R.over, k = u < 0.3 ? u * u / 0.6 : u - 0.15; flip += (R.fell && R.fell.wall ? -4.2 : 7) * k; }   // she tips over from the pose she is in, slowly at first
    // She moves on springs (hero.js): here we only say what she is doing and how fast the air goes by.
    HERO.step(me, fdt, { ball, up: rk > 0.5, mode: down || rolling && rk < 0.86 ? "roll" : R.roof ? R.cleared ? R.homePose || "stand" : "run" : R.homePose === "pole" ? "pole" : R.teth && !R.over ? "swing" : R.wallRun > 0 ? "run" : "fly", t, vx: R.vx, vy: R.vy, rot, angle: line, caught: !R.teth || !!R.caught, reel: R.hold && R.tethT > 0.12 && R.L > SWING.LMIN + 0.05, calm, still: (R.grabs || 0) % 3 !== 1, near: R.aimOk && R.aim && !R.attract && !R.over && Math.abs(flipA) < 0.01, aim: R.aim ? Math.atan2(X(R.aim.x) - hx, body - Y(R.aim.y)) : 0, flinch: clamp((R.flinchT || 0) / 0.16), tuck: flipOn && !rolling && flipA > 0 && !R.teth ? smooth(clamp(flipA / 0.9)) * (1 - smooth(clamp((flipA - 4.4) / 1.6))) : 0 });
    // Hips go where the body's middle (13 above them) sits a little over the feet.
    // On a roof she is placed by her feet, in the air by her middle. So that a jump doesn't pull her down through the roof first, nor a landing pop her up, her feet stay on top of
    // the roof she is over, and past its edge the difference goes little by little.
    if (R.town && !down) { const f = Math.max(0, (HERO.FOOT + 13) * fs - 1.1 * s), b = !R.teth && !R.roof && R.blds.find(z => z.thin && !z.top && !z.ground && R.px >= z.x0 - 0.2 && R.px <= z.x1 + 0.2 && R.py >= roofY(z, R.px) - 0.6), k = R.roof ? f : b ? clamp(f - (R.py - roofY(b, R.px)) * s, 0, f) : 0; footUp = Math.max(k, footUp * (1 - ease(9))); } else footUp = 0;
    const rr = rot + flip, tall = Math.max(14, (HERO.FOOT + 13) * Math.cos(rr)) * fs, mid = down ? [hx, Y(R.py) - tall] : R.roof || R.homePose === "pole" ? [hx, Y(R.py) - (ball ? HERO.low(rr) : HERO.FOOT + 13) * fs] : [hx, runnerTheme(R.px).water ? body : Math.min(body - footUp, Y(0) - tall)], cx = 0, cy = ball ? 0 : -13, hip = [mid[0] - (cx * Math.cos(rr) - cy * Math.sin(rr)) * fs, mid[1] - (cx * Math.sin(rr) + cy * Math.cos(rr)) * fs], _l = (() => { // A bent arm lifts her up the line; when her weight comes, she drops onto it.
      const to = R.teth && R.caught && !calm ? clamp(25.5 - me.p.gl, 0, 9) : 0, n = Math.max(1, Math.ceil(fdt / 0.01)), h = fdt / n; for (let i = 0; i < n; i++) { liftV += ((to - lift) * 520 - liftV * 30) * h; lift += liftV * h; } if (lift && !R.roof) { hip[0] += Math.sin(line) * lift * fs * 0.8; hip[1] -= Math.cos(line) * lift * fs * 0.8; } })(), { neck, hand, lamp } = HERO.place(me, hip[0], hip[1], fs, rr); if (R.sea) HARBOUR.beam(ctx, { R, W, H, s, X, Y, cam }, lamp);
    const blink = !R.cleared && R.inv > 0.3 && Math.floor(R.inv * 9) % 2, show = !R.shatter, chain = R.cleared ? 0 : R.pChain || 0, hotk = clamp((chain - 2) / 5), sunk = R.fell ? clamp((R.py + 2.5) / 2.5) * (R.fell.g > 0.17 ? 0 : 1) : 1, gone = R.fell ? sunk * (1 - clamp(R.fell.t / 0.5) * 0.7) : 1;
    if (show) {
      // The light you carry grows with every spark you catch, and every hit takes some of it, and of your scarf.
      const share = R.stageLen ? clamp((R.motesGot || 0) / Math.max(1, R.motesTotal || 1)) : 0.5, pn = R.pNow ? 0.25 : 0, life = R.free || R.gentle || R.attract || R.cleared ? 1 : clamp((R.hearts || 0) / 3, 0, 1); lifeS += (life - lifeS) * ease(3); const dim = 0.45 + 0.55 * lifeS;
      if (!R.sea) shine(ctx, lamp[0], lamp[1], (170 + 70 * share + 60 * pn) * du, "255,176,96", (0.4 + 0.16 * share + pn + hotk * 0.12) * gone * dim); shine(ctx, lamp[0], lamp[1], (64 + 26 * share) * (R.sea ? 1.35 : 1) * du, HERO.look().glow || "255,220,160", (0.55 + pn) * gone * dim);
      // The arc you have just flown.
      { const A = [], B = [], soft = i => { let X0 = 0, Y0 = 0, n = 0; const m = Math.min(5, i, hist.length - 1 - i); for (let j = i - m; j <= i + m; j++) { const w = m + 1 - Math.abs(j - i); X0 += hist[j][0] * w; Y0 += hist[j][1] * w; n += w; } return [X0 / n, Y0 / n, hist[i][2]]; };   /* the ribbon of light has no corners */ let far = null; const near = [X(R.px), Y(R.py + 0.5)];
        for (let i = 1; i < Math.min(hist.length - 1, 46); i++) { const a = soft(i), b = soft(i + 1), u = (t - a[2]) / 0.75; if (u > 1) break; const x = X(a[0]), y = Y(a[1] - 1.4), dx = X(b[0]) - x, dy = Y(b[1] - 1.4) - y, l = Math.hypot(dx, dy); if (l < 0.01) continue; const w = 1.7 * (1 - u) ** 1.2 * Math.min(1, i / 5) * du * (1 + hotk); A.push([x - dy / l * w, y + dx / l * w]); B.push([x + dy / l * w, y - dx / l * w]); far = [x, y]; }
        if (A.length > 2 && far) { const c = k => `rgba(${HERO.look().glow || "255,196,120"},${(0.42 + hotk * 0.3) * k * gone})`; ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.fillStyle = L.lg(ctx, near[0], near[1], far[0], far[1], [[0, c(0.2)], [0.15, c(1)], [0.6, c(0.45)], [1, c(0)]]); ctx.beginPath(); A.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = B.length - 1; i >= 0; i--) ctx.lineTo(B[i][0], B[i][1]); ctx.closePath(); ctx.fill(); ctx.restore(); } }
      // The scarf follows where your neck has been.
      const back = u => { for (let i = 1; i < hist.length; i++) if (t - hist[i][2] >= u) return hist[i]; return hist[hist.length - 1]; }, pts = [neck], n0 = hist[0]; const reach = 0.38 + 0.62 * lifeS; for (let i = 1; i <= 5; i++) { const v = back(i * 0.05 * reach), wv = calm ? 0 : 1; const dx = mix(-i * 13 * reach * du, (v[0] - n0[0]) * s, 0.72), dy = -(v[1] - n0[1]) * s * 0.9, far = Math.min(1, i * 21 * du / Math.max(1, Math.hypot(dx, dy))); pts.push([neck[0] + dx * far, neck[1] + dy * far + (i * 1.7 + Math.sin(t * 10 - i * 1.3) * i * 1.1 * wv) * du]); }
      if (sunk > 0) { const own = HERO.look(), k = own.scarf; ctx.globalAlpha = sunk;
        if (own.trail) { ctx.save(); ctx.translate(neck[0], neck[1]); ctx.scale(fs, fs); own.trail(ctx, me, pts.map(p => [(p[0] - neck[0]) / fs * 1.35, (p[1] - neck[1]) / fs * 1.35])); ctx.restore(); }
        if (!own.noTail) L.scarf(ctx, pts, (4.3 + hotk * 1.6) * du, k ? [[0, k[0]], [0.5, k[1]], [1, k[2]]] : [[0, "#ffe0a8"], [0.5, hotk > 0.5 ? "#ffc070" : "#f7ae66"], [1, "rgba(224,110,64,.5)"]]); ctx.globalAlpha = 1; }
    }
    // The line. Thrown, it flies out in a loose curve; when it takes her weight it snaps straight and shivers; what is left runs out through her hand.
    { const held = !!(R.teth && R.caught); if (held && !wasHeld) bowV += calm ? 0 : 1.1; wasHeld = held; const n = Math.max(1, Math.ceil(fdt / 0.006)), h = fdt / n, to = held && !calm ? clamp(-me.w * 0.004, -0.008, 0.008) : 0; for (let i = 0; i < n; i++) { bowV += ((to - bow) * 900 - bowV * 11) * h; bow += bowV * h; } if (!R.teth) bow = bowV = 0; }
    const ROPE = R.sea ? 2.3 : 1.7;
    if (window.OURS) cord(ctx, R, { hand, X, Y, s, LS, du, t, calm, bow, fdt }); else {
    if (R.rough && R.hold && !R.teth && !R.roof && !R.over && !R.cleared && !R.attract) {   // her thumb is down and nothing is in reach yet: a thread of light feels ahead, so she knows the press counts
      const len = (4.5 + (calm ? 0 : 0.8 * Math.sin(t * 9))) * s, ex = hand[0] + len * 0.8, ey = hand[1] - len * 0.6, g = ctx.createLinearGradient(hand[0], hand[1], ex, ey); g.addColorStop(0, "rgba(255,226,160,.95)"); g.addColorStop(1, "rgba(255,226,160,0)"); ctx.strokeStyle = g; ctx.lineCap = "round"; ctx.lineWidth = 0.14 * s; ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); ctx.quadraticCurveTo(hand[0] + len * 0.45, hand[1] - len * (0.12 + (calm ? 0 : 0.1 * Math.sin(t * 13))), ex, ey); ctx.stroke(); }
    if (R.teth && R.over) { /* she has let go: no line hangs in the air without her */ } else if (R.teth) { const u = clamp((R.tethT || 0) / (R.flyT || 0.08)), fo = R.caught ? 1 : 1 - (1 - u) ** 2, ax = mix(hand[0], X(R.teth.x), fo), ay = mix(hand[1], Y(R.teth.y) + 8 * LS, fo), dx = ax - hand[0], dy = ay - hand[1], b = R.caught || calm ? bow : 0.24 * (1 - fo * 0.8), sag = R.caught && !R.brake ? clamp((R.L - Math.hypot(R.px - R.teth.x, R.py - R.teth.y)) / R.L - 0.02, 0, 0.5) * Math.hypot(dx, dy) * 1.1 : 0, reel = R.hold && R.tethT > 0.12 && !R.brake && !R.streets && R.L > SWING.LMIN + 0.05;
      const line = () => { ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); if (R.caught) ctx.quadraticCurveTo(hand[0] + dx * 0.5 - dy * b * 2, hand[1] + dy * 0.5 + dx * b * 2 + sag, ax - (window.OURS ? dx / Math.hypot(dx, dy) * 23 * du : 0), ay + (window.OURS ? 7 * du - dy / Math.hypot(dx, dy) * 23 * du : 0)); else ctx.bezierCurveTo(hand[0] + dx * 0.3 - dy * b * 1.6, hand[1] + dy * 0.3 + dx * b * 1.6, hand[0] + dx * 0.72 + dy * b * 1.2, hand[1] + dy * 0.72 - dx * b * 1.2, ax, ay); };
      ctx.lineCap = "round"; ctx.strokeStyle = "rgba(255,190,110,.28)"; ctx.lineWidth = (reel ? 6 : 4) * du; line(); ctx.stroke(); if (window.OURS) { // a lamplighter's cord: cloth-covered, two threads twisted, a brass hook at its end
        const w = 3.5 * du, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, hk = 16 * du; ctx.strokeStyle = "#5a2a1e"; ctx.lineWidth = w + 1.7 * du; ctx.stroke(); ctx.strokeStyle = "#ffe2a6"; ctx.lineWidth = w; ctx.stroke(); ctx.lineCap = "butt"; ctx.setLineDash([2.6 * du, 2 * du]); ctx.strokeStyle = "#eeb563"; ctx.lineWidth = w * 0.42; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = "round";
        ctx.save(); ctx.translate(ax, ay + 7 * du); const ink = (f, w, c = "#f2bf5e") => { f(); ctx.strokeStyle = "#4a2418"; ctx.lineWidth = (w + 1.8) * du; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w * du; ctx.stroke(); };
        ink(() => { ctx.beginPath(); ctx.arc(0, 0, 3.4 * du, 0, 7); }, 1.5, "#c98f3c"); ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2); ink(() => { ctx.beginPath(); ctx.moveTo(0, 20 * du); ctx.lineTo(0, 15 * du); ctx.bezierCurveTo(0, 11 * du, -5.4 * du, 11 * du, -5.4 * du, 5.5 * du); ctx.bezierCurveTo(-5.4 * du, 0.6 * du, 4.6 * du, 0.6 * du, 4.6 * du, 6 * du); }, 2.4); ink(() => { ctx.beginPath(); ctx.moveTo(0, 19 * du); ctx.lineTo(0, 25 * du); }, 4.4, "#d99a45"); ctx.restore(); ctx.strokeStyle = "#e8983c"; }
      else { ctx.strokeStyle = "#FFF4DE"; ctx.lineWidth = Math.max(1.4, ROPE * du); ctx.stroke(); }
      const left = R.brake ? clamp((R.let - R.L) / 12) : 0; if (left > 0.02) { const l = left * 58 * du, k = Math.sin(t * 23) * 7 * du; ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); { const g = clamp((-R.vy - 8) / 14) * 1.1 - 0.95; ctx.bezierCurveTo(hand[0] - l * 0.3 + k, hand[1] - l * 0.25 * g, hand[0] - l * (0.3 + 0.45 * Math.abs(g)) - k, hand[1] - l * 0.5 * g, hand[0] - l * (0.3 + 0.6 * Math.abs(g)), hand[1] - l * g + k); } ctx.lineWidth = Math.max(1.1, 1.3 * du); ctx.stroke(); }
      if (reel && !calm) { const u = 1 - (t * 2.6) % 1; shine(ctx, mix(ax, hand[0], 1 - u), mix(ay, hand[1], 1 - u), 12 * du, CREAM, 0.8 * Math.sin(u * Math.PI)); } } }
    // Ready to throw: the line goes round above her hand.
    if (!R.teth && !calm && show && (R.grabs || 0) % 3 === 1 && (me.re || 0) > 0.3 && me.air > 0.25 && !R.over && !R.cleared && !R.roof) { const k = clamp((me.re - 0.3) / 0.5), a = t * 14; ctx.strokeStyle = `rgba(255,244,222,${0.85 * k})`; ctx.lineWidth = Math.max(1.2, 1.4 * du); ctx.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14, g = a - u * 4.6, q = (5 + 19 * Math.sin(u * Math.PI * 0.62)) * du, x = hand[0] + Math.cos(g) * q * u * 1.25, y = hand[1] - Math.sin(g) * q * u * 0.42 - u * 5 * du; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    // Let go, the line whips back up to the lantern it still hangs from.
    if (R.snap && !R.teth && !window.OURS) { const k = R.snap.t / 0.18; if (k < 1) { const ax = X(R.snap.x), ay = Y(R.snap.y) + 8 * LS, l = 0.97 * (1 - k) ** 1.6, ex = mix(ax, hand[0], l), ey = mix(ay, hand[1], l), c = 30 * du * Math.sin(k * Math.PI); ctx.strokeStyle = "#FFF4DE"; ctx.lineWidth = ROPE * du; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.bezierCurveTo(mix(ax, ex, 0.4) - c, mix(ay, ey, 0.4), mix(ax, ex, 0.75) + c, mix(ay, ey, 0.75) + c, ex, ey); ctx.stroke(); } }
    if (R.shatter) for (const p of R.shatter) { const x = X(p.x), y = Y(p.y); shine(ctx, x, y, 0.8 * s, "255,200,130", 0.8); ctx.fillStyle = "#FFF4DE"; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
    // In front of the lit lamp room she stands in her own shade, or a white sleeve is lost against the bright glass.
    const figure = line => { const o = line ? { line } : {}, back = R.sea && home > 0 ? 0.34 * home : 0; if (back) HERO.faded(ctx, me, hip[0], hip[1], fs, rr, false, o, 1, back); else HERO.draw(ctx, me, hip[0], hip[1], fs, rr, false, o); if (R.town && DOWNTOWN.carrying(R)) DOWNTOWN.boy(ctx, R, hip[0], hip[1], fs, rr, t, calm); };
    if (show && sunk > 0) { if (sunk < 1) HERO.faded(ctx, me, hip[0], hip[1], fs, rr, false, {}, sunk); else if (blink) HERO.faded(ctx, me, hip[0], hip[1], fs, rr, false, { line: !!R.teth }, 0.4); else figure(!!R.teth); if (R.power && R.power.kind === "shield") { ctx.strokeStyle = "rgba(255,236,200,.7)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(hx, body, 2.5 * s, 0, 7); ctx.stroke(); } }
    if (down) { const g = R.fell.g, u = clamp((g - 0.07) / 0.1), a = u * (1 - clamp((g - 0.22) / 0.25)) * (calm ? 0.45 : 1); if (a > 0) { shine(ctx, hx, body, (12 + 18 * u) * s, "255,176,92", 0.56 * a); shine(ctx, hx, body, (4 + 4 * u) * s, "255,214,150", 0.74 * a); shine(ctx, hx, body, (3 + 2 * u) * s, "255,232,190", 0.8 * a); } }
    if (R.town && R.homeAt != null) { DOWNTOWN.arrive(ctx, { R, X, Y, s, t, calm, hip, fs }); DOWNTOWN.answer(ctx, R, lamp, s, t, calm); }
    // Small sparks (moved and faded by real time); the ones you catch fly to you.
    if (R.parts && R.parts.length) { const A = R.parts; for (let i = A.length - 1; i >= 0; i--) { const p = A[i]; p.t += fdt; if (p.t >= p.life) { A.splice(i, 1); continue; } const k = p.t / p.life; if (p.ring) { if (!R.sea) shine(ctx, X(p.x), Y(p.y), (0.8 + k * p.size * 1.3) * s, "255,214,150", 0.55 * (1 - k) * (1 - k)); continue; } if (p.home) { const e = Math.min(1, k * k * 1.6) * 0.35; p.x += (R.px + (lamp[0] - hx) / s - p.x) * e; p.y += (R.py + 1.1 - (lamp[1] - body) / s - p.y) * e; } else { p.x += p.vx * fdt; p.y += p.vy * fdt; p.vx *= 0.9; p.vy *= 0.9; if (p.grav) p.vy -= 20 * fdt; } const x = X(p.x), y = Y(p.y), z = p.size * s * (1 - k * 0.6); if (LOOK.printing) { const q = z * 0.55 * (1 - k * 0.5), a = i * 1.7 + p.t * 5, c = Math.cos(a) * q, d = Math.sin(a) * q; ctx.fillStyle = i % 3 ? "#f8d27a" : "#fff3cf"; ctx.beginPath(); ctx.moveTo(x + c, y + d); ctx.lineTo(x - d * 0.55, y + c * 0.55); ctx.lineTo(x - c, y - d); ctx.lineTo(x + d * 0.55, y - c * 0.55); ctx.fill(); } else shine(ctx, x, y, z * 1.1, "255,204,130", 1 - k); } }
    // A short chain of perfect releases, counted quietly beside you.

    // A ghost of your best run (or a friend's).
    const gp = R.ghostTrace && !R.attract ? stageGhostAt(R.ghostTrace, R.stageT || 0) : null;
    if (gp) { const x = X(gp[0]), y = Y(gp[1] + 1.1); if (x > -60 && x < W + 60) { // Only a small light, so it never looks like a second person.
      for (let i = 6; i >= 0; i--) { const q = stageGhostAt(R.ghostTrace, Math.max(0, (R.stageT || 0) - i * 0.05)); if (q) shine(ctx, X(q[0]), Y(q[1] + 1.1), (i ? 7 - i * 0.7 : 20) * du, "206,226,244", i ? 0.4 * (1 - i / 7) : 0.6); } ctx.fillStyle = "#F2F8FF"; ctx.beginPath(); ctx.arc(x, y, 2.6 * du, 0, 7); ctx.fill(); ctx.globalAlpha = 0.8; ctx.font = L.font(12); ctx.textAlign = "center"; ctx.fillStyle = "#DCE8F2"; const g = String(R.ghostLabel || "Your best"); ctx.fillText(g === g.toUpperCase() ? g[0] + g.slice(1).toLowerCase() : g, x, y - 2.7 * s); ctx.globalAlpha = 1; } }
    const gv = R.ghost && !R.attract ? R.ghost[Math.floor(Math.max(0, R.px)) + 6] : null; if (gv != null) { ctx.globalAlpha = 0.4; shine(ctx, X(R.px + 6), Y(gv + 1), s, "214,232,242", 0.8); ctx.globalAlpha = 1; }

    // ---------- The dark that follows: a soft wall of night ----------
    const dx = X(R.darkX);
    if (dx > -W * 0.2 && !R.free && !R.cleared) {
      ctx.fillStyle = "#040916"; ctx.fillRect(0, 0, Math.max(0, dx - 5 * s), H); const g = L.lg(ctx, dx - 5 * s, 0, dx + 2 * s, 0, [[0, "#040916"], [0.5, "rgba(4,9,22,.86)"], [1, "rgba(6,14,32,0)"]]); ctx.fillStyle = g; ctx.fillRect(Math.max(0, dx - 5 * s), 0, 7 * s, H);
      for (let i = 0; i < 8; i++) { const a = t * (0.35 + i * 0.05) + i, z = (8 + Math.sin(a * 2) * 2) * s; ctx.drawImage(smoke, dx + Math.sin(a) * 1.6 * s - z * 0.6, (i / 8) * H + Math.cos(a * 1.3) * 2 * s - z / 2, z, z); }
      // Its front edge is a cold, moving line, so it never passes for an ordinary shadow at the side of the screen.
      ctx.save(); ctx.lineCap = "round"; for (let q = 0; q < 2; q++) { ctx.strokeStyle = q ? "rgba(196,208,255,.7)" : "rgba(120,134,220,.28)"; ctx.lineWidth = q ? 1.3 : 7; ctx.beginPath(); for (let y = -10; y <= H + 10; y += 14) { const e = dx + (Math.sin(y * 0.021 + t * 1.7) * 0.7 + Math.sin(y * 0.05 - t * 2.3) * 0.3) * 0.9 * s; y < 0 ? ctx.moveTo(e, y) : ctx.lineTo(e, y); } ctx.stroke(); } ctx.restore();
      if (R.ev && R.ev.kind === "heart") { const x = dx + 2 * s, y = Y(R.py + 2 + Math.sin(t * 1.3) * 1.5), r = 2.7 * (1 - R.ev.hits * 0.18) * s; ctx.drawImage(smoke, x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4); ctx.fillStyle = "#02050d"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); shine(ctx, x + r * 0.3, y - r * 0.1, r * 0.8, "216,190,255", 0.8); ctx.fillStyle = "#EBDCFF"; ctx.beginPath(); ctx.ellipse(x + r * 0.35, y - r * 0.1, r * 0.13, r * 0.26, 0, 0, 7); ctx.fill(); }
    }
    // ---------- Air: embers in the Markets, fireflies in the Park, fog on the Harbour ----------
    if ((typeof pace === "undefined" || pace.d2 > 1.3) && !calm) { const v0 = cam.x - halfW;
      if (dist === 1 || dist === 4) for (let i = 0; i < 14; i++) { const r = seeded(i * 31 + 7), wx = v0 + ((r() * 120 - cam.x * 0.4 + i * 9) % (W / s + 8) + W / s + 8) % (W / s + 8), up = dist === 1 ? ((t * 1.6 + r() * 34) % 34) : 4 + r() * 24 + Math.sin(t * 0.8 + i), a = dist === 1 ? 0.6 * Math.sin(up / 34 * Math.PI) : Math.max(0, Math.sin(t * (1.1 + r()) + i * 1.7)) * 0.8, x = X(wx + Math.sin(t * 0.8 + i) * 0.8), y = Y(up); if (a < 0.06) continue; shine(ctx, x, y, 8, dist === 1 ? "255,170,90" : "226,240,160", a); ctx.fillStyle = `rgba(255,240,206,${a})`; ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); }
      else if (dist === 2 && !R.sea && Y(0) < H + 4 * s) for (let i = 0; i < 2; i++) { const w = W * (1 + i * 0.3), x = ((t * (9 + i * 6) + i * W) % (W * 2)) - W; ctx.globalAlpha = 0.3; ctx.drawImage(glow("170,196,214"), x, Y(0) - 3 * s, w, 5 * s); ctx.globalAlpha = 1; } }
    if (P.rain && !calm) { ctx.strokeStyle = "rgba(206,224,238,.26)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 56; i++) { const r = seeded(i * 31), x = (r() * W * 1.2 + t * 40) % (W * 1.2), y = (r() * H + t * (560 + r() * 160)) % (H + 20) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 15); } ctx.stroke(); }
    // Festival lanterns rise when there is something to celebrate.
    if (!R.sea) for (const f of R.fireworks) { const r = seeded(Math.floor(f.seed * 1e6)); const hm = R.homeAt != null, set = R.fireworks.indexOf(f) % 2; for (let i = 0; i < (hm ? 6 : 9); i++) { const q = r(), side = i % 2, x = hm ? W * (side ? 0.8 + q * 0.13 : 0.07 + q * 0.13) + Math.sin(f.t * 0.9 + i) * 5 : W * q + Math.sin(f.t * 0.9 + i) * 10, y = hm ? H * (0.8 + 0.2 * (i >> 1) + 0.1 * set + 0.05 * side) - f.t * (150 + r() * 10) : H * (0.75 + r() * 0.4) - f.t * (110 + r() * 80), a = clamp(f.t * 2) * clamp((2.6 - f.t) * 1.4); if (a <= 0) continue; ctx.globalAlpha = a; L.lantern(ctx, x, y, LS * (0.7 + r() * 0.5), 1, "drift"); ctx.globalAlpha = 1; } }
    // The street is close and nothing is in reach: a warm red breath from below.
    if (R.danger > 0.01 && !R.attract) { ctx.fillStyle = L.lg(ctx, 0, H, 0, H * 0.74, [[0, `rgba(226,92,74,${0.42 * R.danger})`], [1, "rgba(226,92,74,0)"]]); ctx.fillRect(0, H * 0.74, W, H * 0.26); }
    // On the line, the lantern after this one: run.js lights the edge of the screen at its height.
    let after = null; if (R.teth) for (const a of R.anchors) if (!a.broken && a.x > R.teth.x + 3 && a.x > R.px && (!after || a.x < after.x)) after = a;
    // The lights you have left are small flames that circle her own lantern: shown at the start, whenever one is lost or won, and all the time on the last one.
    if (show && !R.free && !R.gentle && !R.attract && !R.cleared && !R.over) {
      if (R.pipN !== R.hearts) { R.pipWas = R.pipN; R.pipN = R.hearts; R.pipT = t; R.pipMax = Math.max(R.pipMax || 3, R.hearts); if (R.hard) R.pipMax = 1; }
      const age = t - R.pipT, last = R.hearts === 1 && R.pipMax > 1, a = rolling || Math.abs(flipA) > 0.05 ? 0 : last ? Math.max(0.8, clamp(3 - age)) : clamp(3 - age), n = R.pipMax, rad = 27 * du, z = Math.max(3.2, 3.6 * du);
      if (a > 0.01) { ctx.save(); ctx.lineCap = "round"; if (!R.sea) { ctx.globalAlpha = a * 0.22; ctx.strokeStyle = "#FFE3A6"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(lamp[0], lamp[1], rad, 0, 7); ctx.stroke(); }
        for (let i = 0; i < n; i++) { const an = -0.3 + (i - (n - 1) / 2) * 0.62 + (calm ? 0 : 0.06 * Math.sin(t * 2.2 + i * 1.7)),   /* ahead of the lamp, never over her */ x = lamp[0] + Math.cos(an) * rad, y = lamp[1] + Math.sin(an) * rad, on = i < R.hearts, lost = !on && i < (R.pipWas || 0), k = clamp(age / 0.6); ctx.globalAlpha = a;
          if (on) { if (!R.sea) shine(ctx, x, y, z * 2.6, "255,196,110", 0.45); ctx.fillStyle = "#FFF3D2"; ctx.beginPath(); ctx.arc(x, y, z, 0, 7); ctx.fill(); } else { ctx.fillStyle = "#0b1730"; ctx.beginPath(); ctx.arc(x, y, z * 0.8, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(222,232,246,.7)"; ctx.lineWidth = 1.1; ctx.stroke(); }
          if (lost && k < 1) { const f = k * 26 * du; shine(ctx, x + Math.cos(an) * f, y + Math.sin(an) * f + k * k * 30 * du, z * 4 * (1 - k * 0.5), "255,176,96", 1 - k); } }
        ctx.restore(); }
    }
    // A fall: the night closes over her, and opens again on the next try.
    if (R.fadeIn > 0) R.fadeIn = Math.max(0, R.fadeIn - fdt * 3.2);
    { const k = R.again ? clamp((R.fell.t - 0.3) / 0.25) : R.fadeIn || 0; if (k > 0) { ctx.fillStyle = `rgba(5,11,26,${k})`; ctx.fillRect(0, 0, W, H); } }
    { const a = R.teth ? after : R.aim; R.scrAim = a && !R.fell && !(R.fadeIn > 0.4) ? [X(a.x), Y(a.y), a.hall] : null; } R.scrDark = dx;
    return () => [hx, Y(R.py + 2.6)];
  }
  return { draw, warm, kit, perch, maskFor, get pxU() { return 1; } };
})();
