// The still moments of Lumen Rush: the rooftop at home, the window you bring the light to, and the
// constellation your run drew. Each one is painted once and then lives a little: the scarf moves,
// the dark window glints. Drawn in "design pixels", 852 tall, like look.js.
"use strict";

const SCENES = (() => {
  const L = LOOK, { mix, clamp, ease, lg, shine } = L, REF = L.REF;
  // Screen sizes: k scales 852 design pixels to the screen, w is how many of them fit across.
  const fit = (W, H) => ({ k: H / REF, w: W * REF / H });
  const layer = (w, q) => L.canvas(w, REF, q);

  // ---------- The people ----------
  const isGroup = who => /^(The (?!lift)|Everyone|Mo and Ari)/.test(who);
  const lookOf = n => { const who = stagePerson(n)[0]; return PEOPLE_LOOK[who] || (isGroup(who) ? "group" : ["short", "long", "curly", "short", "long"][n % 5]); };
  const P = (g, f) => { g.beginPath(); f(g); g.closePath(); g.fill(); }, oval = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  function head(g, hair) {   // a face in profile, looking right, its middle at 0,0
    P(g, x => { x.moveTo(-8, 20); x.bezierCurveTo(-21, 11, -22, -13, -8, -20); x.bezierCurveTo(3, -25, 15, -20, 16, -9); x.lineTo(15.6, -4.5); x.bezierCurveTo(17.6, -0.5, 21.4, 2.4, 21.2, 4.2); x.bezierCurveTo(21, 5.8, 17.6, 5.6, 17, 6.2); x.bezierCurveTo(18.6, 7.6, 18.6, 9.2, 16.8, 10); x.bezierCurveTo(18.2, 12, 17.4, 14.6, 15, 17); x.bezierCurveTo(11, 20, 6, 18, 3, 22); });
    if (hair === "bun") oval(g, -18, -13, 9.2, 8.6, -0.5);
    if (hair === "topbun") { oval(g, -9, -25, 9, 8); oval(g, -6, -10, 13, 13); }
    if (hair === "long") P(g, x => { x.moveTo(10, -21); x.bezierCurveTo(-14, -32, -27, -14, -25, 8); x.bezierCurveTo(-24, 24, -30, 38, -24, 47); x.bezierCurveTo(-14, 51, -5, 44, -6, 28); x.lineTo(2, 0); });
    if (hair === "curly") for (const [a, b, r] of [[-14, -12, 11], [-17, 1, 9.5], [-6, -20, 11], [6, -20, 9], [-12, 11, 8]]) oval(g, a, b, r, r);
    if (hair === "short") { oval(g, -6, -11, 15, 12.5, -0.2); P(g, x => { x.moveTo(4, -23); x.quadraticCurveTo(17, -24, 18, -12); x.lineTo(4, -13); }); }
    if (hair === "hat") { P(g, x => { x.moveTo(-15, -13); x.lineTo(-13, -29); x.quadraticCurveTo(1, -35, 13, -28); x.lineTo(16, -12); }); g.save(); g.rotate(0.05); oval(g, 3, -12, 25, 3.4); g.restore(); oval(g, 9, 16, 9, 8); }
    if (hair === "tuft") { oval(g, -4, -9, 17, 14); P(g, x => { x.moveTo(-8, -20); x.quadraticCurveTo(-4, -31, 5, -30); x.quadraticCurveTo(2, -25, 6, -20); }); }
    if (hair === "cap") oval(g, -4, -8.6, 17.6, 14.8, 0.08);
    if (hair === "bob") P(g, x => { x.moveTo(14, -17); x.bezierCurveTo(4, -31, -23, -28, -24, -6); x.bezierCurveTo(-25, 8, -24, 17, -18, 21); x.bezierCurveTo(-10, 24, -2, 20, 1, 13); x.lineTo(4, -8); x.lineTo(18, -9); });
    if (hair === "messy") { oval(g, -5, -11, 16, 13.5, -0.1); for (const [a, b, r] of [[-17, -18, 0.6], [-6, -25, 0.1], [6, -25, 0.5], [15, -18, 0.9]]) P(g, x => { x.moveTo(a - 7, b + 8); x.lineTo(a + r * 7, b - 6); x.lineTo(a + 7, b + 7); }); }
    if (hair === "tails") { oval(g, -4, -8, 17, 14.5); L.limb(g, [[-15, -11, 3.6], [-22, -9, 6], [-25.5, 0, 6], [-25, 11, 4.2], [-28, 18, 1.4]]); }
  }
  // One person: s is their size, reach is where their hand meets the glass (or null).
  function body(g, o) {
    const s = o.s || 1, hs = o.hs || s, dx = o.dx || 0; g.save(); g.translate(dx, 0); g.scale(s, s); if (o.stoop) g.rotate(0.05);
    P(g, x => { const w = o.wide || 0; x.moveTo(-31 - w, 8); x.bezierCurveTo(-27 - w, -30, -23 - w, -46, -26 - w, -70); x.bezierCurveTo(-29 - w, -92, -20 - w, -102, -6, -109); x.lineTo(-6, -120); x.lineTo(10, -120); x.lineTo(10, -109); x.bezierCurveTo(23 + w, -104, 29 + w, -94, 28 + w, -72); x.bezierCurveTo(25 + w, -48, 29 + w, -30, 35 + w, 8); });
    L.limb(g, [[-15, -98, 8], [-24, -82, 7], [-27, -58, 6], [-27, -30, 5.4], [-25, -6, 4.6]]); g.restore();
    g.save(); g.translate(dx + (o.stoop ? 13 : 5) * s, -119.5 * s - 19 * hs + (o.stoop ? 6 : 0)); g.scale(hs, hs); if (o.stoop) g.rotate(0.12); head(g, o.hair); g.restore();
    if (o.arm) L.limb(g, o.arm);
    if (o.reach) { const [hx, hy] = o.reach, sx = dx + 19 * s, sy = -96 * s, ex = mix(sx, hx, 0.66), ey = Math.max(sy, hy) + 15 * s; L.limb(g, [[sx, sy, 8.6 * s], [mix(sx, ex, 0.5), mix(sy, ey, 0.75), 7.4 * s], [ex, ey, 6.2 * s], [hx - 3.4, hy + 21, 4.8], [hx - 1, hy + 12, 4.1]]); L.limb(g, [[hx - 1, hy + 12, 4.4], [hx + 0.6, hy + 5, 4.4], [hx + 1.2, hy, 3.5]]); L.limb(g, [[hx - 2, hy + 11, 2.6], [hx - 6.6, hy + 6.4, 2]]); }
  }
  const REACH = [60.4, -108];
  const CAST = {
    bun: [{ hair: "bun" }], short: [{ hair: "short", wide: 3 }], long: [{ hair: "long" }], curly: [{ hair: "curly" }], hat: [{ hair: "hat", wide: 5 }], elder: [{ s: 0.93, hair: "topbun", stoop: 1, wide: 4 }], child: [{ s: 0.62, hs: 0.86, hair: "tuft", dx: 14 }],
    twins: [{ s: 0.6, hs: 0.84, hair: "tuft", dx: -30, still: 1 }, { s: 0.62, hs: 0.86, hair: "bun", dx: 22 }], couple: [{ hair: "short", dx: -36, wide: 3, still: 1 }, { s: 0.94, hair: "long", dx: 14 }], parent: [{ s: 0.6, hs: 0.84, hair: "tuft", dx: -44, still: 1 }, { hair: "long", dx: 8 }],
    // The first four greet you each in their own way (see WELCOME).
    mara: [{ hair: "bun", wide: 8, still: 1 }], son: [{ s: 0.6, hs: 0.84, hair: "tuft", still: 1 }], tomas: [{ s: 0.97, hs: 1, hair: "short", wide: 11, still: 1, arm: [[12, -88, 13], [30, -92, 11.5], [47, -101, 9.4], [52, -122, 7.4], [48, -146, 5.6]] }], ines: [{ s: 0.96, hs: 0.97, hair: "", wide: -6, still: 1 }],
    okafor: [{ hair: "short", wide: 13, still: 1 }], lena: [{ s: 0.98, hs: 0.98, hair: "bob", wide: -4, still: 1 }], rue: [{ s: 0.88, hs: 0.92, hair: "", wide: 4, still: 1, stoop: 1 }], theo: [{ hair: "messy", wide: -1, still: 1 }], nurse1: [{ s: 0.98, hs: 0.96, hair: "bun", wide: -3, still: 1 }], nurse2: [{ hair: "curly", wide: 2, still: 1 }], kid: [{ s: 0.6, hs: 0.84, hair: "curly", still: 1 }],
    // The Markets.
    paco: [{ hair: "hat", wide: 10, still: 1 }], kofi: [{ hair: "short", wide: 4, still: 1 }], yuki: [{ s: 0.95, hs: 0.96, hair: "bob", wide: -4, still: 1 }], amir: [{ hair: "short", wide: 8, still: 1 }], bea: [{ s: 0.97, hair: "topbun", wide: 5, still: 1 }], halloran: [{ s: 0.96, hs: 0.98, hair: "bun", wide: 6, still: 1 }], dev: [{ hair: "messy", wide: 5, still: 1 }], rosa: [{ s: 0.97, hs: 0.98, hair: "long", wide: -2, still: 1 }],
    group: [{ s: 0.95, hair: "curly", dx: -48, still: 1 }, { s: 1.04, hair: "short", dx: -12, wide: 3, still: 1 }, { s: 0.88, hair: "bun", dx: 20 }],
  };
  const BX = [-96, -196, 172, 204], cast = new Map();
  function personImg(n, col, q, wave) { const kind = typeof n === "string" ? n : lookOf(n), key = kind + col + q + (wave ?? ""); let c = cast.get(key); if (!c) { c = L.melt(BX[2], BX[3], q, 1.6, col, g => { g.translate(-BX[0], -BX[1]); for (const o of CAST[kind] || CAST.short) body(g, o.still || o.reach ? o : { ...o, reach: wave == null ? REACH : [57 + wave * 6.5, -162 + wave * wave * 1.6] }); }); cast.set(key, c); if (cast.size > 64) cast.delete(cast.keys().next().value); } return c; }
  // ---------- Welcomes: what each of the first people does when the light arrives ----------
  // Drawn live inside the window; x, y is the bottom left of the glass.
  const INK = "#43202F", folk = (g, kind, x, y, tilt = 0, col = INK) => { g.save(); g.translate(x, y); g.rotate(tilt); g.drawImage(personImg(kind, col, 3), BX[0], BX[1], BX[2], BX[3]); g.restore(); };
  // Up close the people have sleeves and hands, a shade lighter than the rest of them.
  const SLEEVE = "#5f2f3d", SKIN = "#9a5650";
  const arm = (g, pts, col = SLEEVE) => { g.fillStyle = col; L.limb(g, pts); };
  const fingers = (g, x, y, a, k = 1, col = SKIN) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.fillStyle = col; oval(g, -1.6, 0, 5.4, 5.6); for (let i = 0; i < 4; i++) { g.beginPath(); L.box(g, -1, -6 + i * 3.1, 8.2 - Math.abs(i - 1.3) * 0.7, 2.6, 1.3); g.fill(); } g.restore(); };
  const palm = (g, x, y, a, k = 1, col = INK) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.fillStyle = col; oval(g, 0, 0, 5, 5.6); for (const [u, l] of [[-0.42, 10.4], [-0.13, 12], [0.15, 11.6], [0.44, 9.8]]) L.limb(g, [[Math.sin(u) * 3.4, -Math.cos(u) * 3, 1.9], [Math.sin(u) * l, -Math.cos(u) * l, 1.6]]); L.limb(g, [[-3, 1.6, 2], [-8.4, -3.4, 1.6]]); g.restore(); };
  const steam = (g, x, y, t, k, h = 34, gap = 9) => { g.lineCap = "round"; for (let i = 0; i < 4; i++) { const u = k ? (t * 0.36 + i * 0.29) % 1 : 0.3 + i * 0.12, px = x + i * gap, py = y - u * h; g.strokeStyle = `rgba(255,250,232,${0.8 * Math.sin(u * Math.PI)})`; g.lineWidth = 2.3; g.beginPath(); g.moveTo(px + Math.sin(u * 7 + i) * 3, py + 9); g.quadraticCurveTo(px + Math.sin(u * 7 + i + 1.2) * 5, py + 3, px + Math.sin(u * 7 + i + 2.2) * 3, py - 5); g.stroke(); } };
  const star = (g, x, y, R, r, a = 0) => { g.beginPath(); for (let q = 0; q < 10; q++) { const m = q % 2 ? r : R, b = a + q * Math.PI / 5; g.lineTo(x + Math.cos(b) * m, y + Math.sin(b) * m); } g.fill(); };
  // The Markets are half outdoors: a string of bulbs across the top, and stalls made of slatted crates.
  const bulbs = (g, x, y, t, k, on = 9, sag = 16) => { g.strokeStyle = "rgba(96,46,58,.75)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 4, y); g.quadraticCurveTo(x + 105, y + sag * 2, x + 214, y); g.stroke(); for (let i = 0; i < 7; i++) { const u = (i + 0.6) / 7.2, bx = x - 4 + 218 * u, by = y + sag * 4 * u * (1 - u), lit = i < on; g.fillStyle = "#6d3542"; g.fillRect(bx - 1.8, by - 0.6, 3.6, 4); if (lit) shine(g, bx, by + 8, 15, "255,250,226", 0.75 + 0.12 * Math.sin(t * 1.3 + i * 2) * k); g.fillStyle = lit ? "#fffaf0" : "#b9774f"; oval(g, bx, by + 7.4, 3.7, 4.4); } };
  const crate = (g, x, y, w, h, a = "#a85f45", b = "#7d4044") => { g.fillStyle = b; g.fillRect(x, y, w, h); g.fillStyle = a; const n = Math.max(1, Math.round(h / 17)), e = h / n; for (let i = 0; i < n; i++) g.fillRect(x, y + i * e + 1.4, w, e - 3); g.fillStyle = "#8d4d42"; for (const q of [0.06, 0.94]) g.fillRect(x + w * q - 3.4, y, 6.8, h); };
  // Rue’s scarf: a ribbon of stripes, through [x, y, half width] points, never quite the same width.
  function knit(g, pts, t, k, end) {
    const C = []; for (let i = 0; i < pts.length - 1; i++) for (let q = 0; q < 8; q++) { const u = q / 8, a = pts[i], b = pts[i + 1], e = u * u * (3 - 2 * u); C.push([mix(a[0], b[0], e), mix(a[1], b[1], u), mix(a[2], b[2], e)]); } C.push(pts[pts.length - 1]);
    const col = ["#e2794a", "#ffe0a8", "#c25a4c", "#f0a85e"]; for (let i = 0; i < C.length - 1; i++) { const a = C[i], b = C[i + 1]; g.fillStyle = col[Math.floor((a[1] + 900) / 9) % 4]; g.beginPath(); g.moveTo(a[0] - a[2], a[1]); g.lineTo(a[0] + a[2], a[1]); g.lineTo(b[0] + b[2], b[1] + 0.7); g.lineTo(b[0] - b[2], b[1] + 0.7); g.fill(); }
    if (end) { const e = C[C.length - 1]; g.strokeStyle = "#ffe0a8"; g.lineWidth = 1.6; g.lineCap = "round"; g.beginPath(); for (let i = -4; i <= 4; i++) { g.moveTo(e[0] + i * e[2] / 4.4, e[1]); g.lineTo(e[0] + i * e[2] / 4.2 + Math.sin(t * 1.4 + i) * k, e[1] + 8); } g.stroke(); }
  }
  // A child kneeling up on the window seat, looking out. The two of them differ only in their hair.
  function twin(g, hair, x, y, tilt, up, rise = 0) {
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(1, 1 + rise / 80); g.fillStyle = INK;
    L.limb(g, [[1, -26, 11], [5, -13, 9.4], [5, -6, 6.6]]); L.limb(g, [[5, -5.4, 5.6], [-10, -4.8, 4.8], [-20, -4.6, 4]]); L.limb(g, [[-19, -5, 4], [-24, -10, 3.6]]);
    P(g, c => { c.moveTo(-15, -17); c.bezierCurveTo(-13, -34, -14, -46, -12, -56); c.bezierCurveTo(-10, -65, -5, -67, 0, -68); c.bezierCurveTo(8, -67, 13, -63, 14, -54); c.bezierCurveTo(14, -42, 14, -32, 18, -17); c.quadraticCurveTo(2, -11, -15, -17); });
    g.fillRect(-5.4, -74, 12, 12); g.save(); g.translate(3, -86); g.scale(0.84, 0.84); head(g, hair); g.restore();
    if (up != null) { L.limb(g, [[8, -58, 6.4], [20, -62, 5.6], [27, -76, 4.8], [28 + up * 3, -96, 3.8]]); palm(g, 28.4 + up * 4, -103, up * 0.24 + 0.08, 0.86); }
    g.restore();
  }
  // The drawing Ines makes of you, stroke by stroke: hair, face, coat, legs, the raised arm and the lantern.
  const SKETCH = [[[26, -15], [23, -19], [18, -19.5], [15.6, -16], [15.8, -12], [18, -9.4], [22, -9.6], [24.6, -12], [25, -15.4], [18, -16.6]], [[25.6, -15], [30, -13.4], [32, -9], [31.4, -5]], [[18, -8], [15.4, 0], [12, 11], [20, 12.6], [28.4, 11], [25, 0], [22.6, -8], [18, -8]], [[17, 12], [16, 21], [12.4, 21.6]], [[23.6, 12], [25, 21], [21.4, 21.8]], [[18, -5.6], [12.4, -7], [8.4, -13]], [[8.4, -13], [5, -9.6], [5, -2], [11.4, -2], [11.4, -9.6], [8.4, -13]]];
  const WELCOME = {
    // Mara has the kettle on: a cup for you, and her son with the book he can read again.
    1: { hero: "kneel", draw(g, x, y, t, k) {
      const br = Math.sin(t * 1.1) * k, mx = x + 72; folk(g, "mara", mx, y, 0.006 * br);
      // Her shawl, with its fringe.
      g.fillStyle = "#8a4249"; P(g, c => { c.moveTo(mx - 9, y - 117); c.bezierCurveTo(mx - 30, y - 110, mx - 38, y - 92, mx - 38, y - 66); c.lineTo(mx - 4, y - 42); c.lineTo(mx + 34, y - 68); c.bezierCurveTo(mx + 34, y - 94, mx + 26, y - 110, mx + 13, y - 117); c.quadraticCurveTo(mx + 2, y - 108, mx - 9, y - 117); });
      g.strokeStyle = "#8a4249"; g.lineWidth = 1.5; g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14, fx = u < 0.5 ? mix(mx - 37, mx - 4, u * 2) : mix(mx - 4, mx + 33, u * 2 - 1), fy = u < 0.5 ? mix(y - 67, y - 43, u * 2) : mix(y - 43, y - 69, u * 2 - 1); g.moveTo(fx, fy); g.lineTo(fx + 0.6 * Math.sin(t * 1.3 + i) * k, fy + 7); } g.stroke();
      // The cup: her fingers through the handle, the other hand under it.
      const cx = mx + 27, cy = y - 72 + 0.6 * br; arm(g, [[mx + 14, y - 74, 8], [mx + 8, y - 56, 7.4], [mx + 20, cy + 14, 5.4], [cx + 5, cy + 11, 4]]);
      g.fillStyle = g.strokeStyle = "#fff3d8"; g.lineWidth = 2.6; g.beginPath(); g.arc(cx - 1, cy - 1, 5, 1.5, 4.8); g.stroke(); P(g, c => { c.moveTo(cx - 1, cy - 10); c.lineTo(cx + 18, cy - 10); c.quadraticCurveTo(cx + 18, cy + 8, cx + 11, cy + 8); c.lineTo(cx + 6, cy + 8); c.quadraticCurveTo(cx - 1, cy + 8, cx - 1, cy - 10); }); g.fillStyle = "#c98a5a"; oval(g, cx + 8.5, cy - 9.8, 8.4, 1.5);
      fingers(g, cx - 2.4, cy, 0.06, 0.86); g.save(); g.translate(cx + 8.4, cy + 9.4); g.rotate(-Math.PI / 2 + 0.15); g.scale(0.8, 0.8); g.fillStyle = SKIN; for (let i = 0; i < 4; i++) { g.beginPath(); L.box(g, -2, -6.4 + i * 3.2, 5.4, 2.7, 1.3); g.fill(); } g.restore();
      for (let i = 0; i < 3; i++) { const u = k ? (t * 0.38 + i / 3) % 1 : 0.35 + i * 0.1, px = cx + 4 + i * 4.4, py = cy - 14 - u * 34; g.strokeStyle = `rgba(255,250,232,${0.75 * Math.sin(u * Math.PI)})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(px + Math.sin(u * 7 + i) * 3, py + 9); g.quadraticCurveTo(px + Math.sin(u * 7 + i + 1.2) * 5, py + 3, px + Math.sin(u * 7 + i + 2.2) * 3, py - 5); g.stroke(); }
      // Her son, and the book held open in both hands.
      folk(g, "son", x + 40, y, 0.012 * Math.sin(t * 0.9 + 1) * k, "#6a3440"); const bx = x + 66, by = y - 40, f = 0.5 + 0.5 * Math.sin(t * 0.9) * k; arm(g, [[x + 45, y - 54, 5.4], [x + 42, y - 38, 5], [bx - 13, by + 5, 3.8]], "#824651");
      g.fillStyle = "#b85a40"; P(g, c => { c.moveTo(bx - 16, by - 13); c.quadraticCurveTo(bx - 8, by - 17, bx, by - 11); c.quadraticCurveTo(bx + 8, by - 17, bx + 16, by - 13); c.lineTo(bx + 16, by + 7); c.quadraticCurveTo(bx + 8, by + 3, bx, by + 9); c.quadraticCurveTo(bx - 8, by + 3, bx - 16, by + 7); });
      g.fillStyle = "#ffe9bd"; P(g, c => { c.moveTo(bx - 13, by - 12); c.quadraticCurveTo(bx - 6, by - 15, bx - 0.8, by - 9.6); c.lineTo(bx - 0.8, by + 6); c.quadraticCurveTo(bx - 7, by + 1, bx - 13, by + 4.6); }); P(g, c => { c.moveTo(bx + 0.8, by - 9.6); c.quadraticCurveTo(bx + 7, by - 15, bx + 14, by - 12); c.lineTo(bx + 14, by + 4.6); c.quadraticCurveTo(bx + 8, by + 1, bx + 0.8, by + 6); });
      g.fillStyle = "rgba(255,248,224,.9)"; P(g, c => { c.moveTo(bx + 0.8, by - 9.6); c.quadraticCurveTo(bx + 6 * f, by - 16 - 3 * (1 - f), bx + 13 * f, by - 13 - 4 * (1 - f)); c.lineTo(bx + 13 * f, by + 3.6 - 4 * (1 - f)); c.quadraticCurveTo(bx + 6 * f, by, bx + 0.8, by + 6); });
      fingers(g, bx - 15, by + 4, 0.1, 0.62, "#b06a5c"); fingers(g, bx + 15.6, by + 4, Math.PI - 0.1, 0.62, "#b06a5c"); } },
    // Old Tomas takes his hat off to you, swaying to the late show on the radio. You sit and listen.
    2: { hero: "sit", bare: 1, draw(g, x, y, t, k) {
      const sw = Math.sin(t * 2.1) * 0.03 * k; folk(g, "tomas", x + 84, y + 3, sw); g.save(); g.translate(x + 84, y + 3); g.rotate(sw); g.save(); g.translate(47, -152); g.rotate(0.3 + Math.sin(t * 2.1 + 0.5) * 0.12 * k); g.fillStyle = INK; P(g, c => { c.moveTo(-15, -3); c.lineTo(-13, -19); c.quadraticCurveTo(0, -25, 13, -18); c.lineTo(15, -3); }); g.fillStyle = "#a8503f"; g.fillRect(-14.6, -8, 29.2, 4.6); g.fillStyle = INK; oval(g, 0, -2, 25, 3.6); fingers(g, 1, 2, -Math.PI / 2, 0.8); g.restore();
      // His grey beard and moustache.
      g.save(); g.translate(4.8, -135); g.fillStyle = "#77484a"; P(g, c => { c.moveTo(-5.4, -5); c.bezierCurveTo(-7, 4, -9, 14, -6, 22); c.quadraticCurveTo(-4.4, 27, -2, 26); c.quadraticCurveTo(-1, 33, 3, 31.4); c.quadraticCurveTo(5, 38, 9, 34.6); c.quadraticCurveTo(12, 38, 14, 33); c.quadraticCurveTo(18, 32, 17.4, 26.6); c.quadraticCurveTo(20, 21, 17.4, 14.6); c.bezierCurveTo(14, 13.4, 11, 14.4, 8, 12.6); c.bezierCurveTo(3, 10, -0.4, 4, -1.8, -5); });
      L.limb(g, [[18.2, 7.6, 1.5], [14, 8.6, 2.5], [9.4, 11.6, 2.3], [6.6, 16, 1.1]]); g.strokeStyle = "rgba(200,150,130,.3)"; g.lineWidth = 0.9; g.lineCap = "round"; g.beginPath(); for (const [a, b, l] of [[-3, 12, 9], [1.4, 17, 10], [6, 20, 11], [10.6, 20, 10]]) { g.moveTo(a, b); g.quadraticCurveTo(a - 0.6, b + l / 2, a + 1.4, b + l); } g.stroke(); g.restore();
      // The fold of the sleeve at the shoulder and the elbow.
      g.strokeStyle = "rgba(190,110,90,.4)"; g.lineWidth = 1.4; g.lineCap = "round"; g.beginPath(); g.moveTo(14, -78); g.quadraticCurveTo(26, -80, 36, -86); g.moveTo(43, -99); g.quadraticCurveTo(49, -103, 57, -103); g.stroke(); g.restore();
      const rx = x + 8, ry = y - 37; g.fillStyle = "#6d3542"; g.beginPath(); L.box(g, rx, ry, 56, 37, 6); g.fill(); g.strokeStyle = "#6d3542"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(rx + 8, ry); g.lineTo(rx + 2, ry - 30); g.stroke(); g.fillStyle = "rgba(255,206,140,.3)"; for (let i = 0; i < 5; i++) g.fillRect(rx + 6, ry + 8 + i * 4.6, 22, 1.8);
      const b = 0.75 + 0.25 * Math.sin(t * 4.2) * k; shine(g, rx + 42, ry + 13, 20, "255,226,150", 0.8 * b); g.fillStyle = "#ffefc0"; g.beginPath(); L.box(g, rx + 33, ry + 8, 18, 9, 2); g.fill(); g.fillStyle = "#c9503c"; g.fillRect(rx + 41 + 3 * Math.sin(t * 0.3) * k, ry + 8, 1.4, 9); g.fillStyle = "#e0a070"; oval(g, rx + 37, ry + 26, 3.2, 3.2); oval(g, rx + 47, ry + 26, 3.2, 3.2);
      g.lineCap = "round"; for (let i = 0; i < 3; i++) { const u = k ? (t * 0.55 + i / 3) % 1 : 0.3 + i * 0.22; g.strokeStyle = `rgba(150,62,50,${0.55 * Math.sin(u * Math.PI)})`; g.lineWidth = 2; g.beginPath(); g.arc(rx + 18, ry - 2, 12 + u * 40, -2.2, -0.95); g.stroke(); } } },
    // Ines is drawing you, so hold still.
    3: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const ix = x + 52; folk(g, "ines", ix, y, 0.006 * Math.sin(t * 0.9) * k); const board = f => { g.save(); g.translate(x + 82, y - 80); g.rotate(-0.16); f(); g.restore(); }, T = k ? (t + 4) % 22 : 21, n = Math.min(1, T / 7) * SKETCH.reduce((a, q) => a + q.length - 1, 0); let at = null;
      // Long hair down her back, and the bow of her apron.
      g.save(); g.translate(ix + 4.8, y - 133); g.fillStyle = "#86434a"; P(g, c => { c.moveTo(9, -20); c.bezierCurveTo(-6, -32, -26, -22, -25, 2); c.bezierCurveTo(-24, 22, -33, 40, -27, 60 + Math.sin(t * 0.9) * k); c.bezierCurveTo(-17, 64, -8, 54, -8, 36); c.bezierCurveTo(-8, 22, -1, 10, -2, 0); c.bezierCurveTo(-1, -8, 6, -12, 9, -20); }); g.strokeStyle = "rgba(255,190,140,.28)"; g.lineWidth = 1.2; g.lineCap = "round"; g.beginPath(); g.moveTo(-4, -18); g.bezierCurveTo(-18, -8, -14, 20, -22, 44); g.moveTo(0, -14); g.bezierCurveTo(-10, -4, -7, 20, -15, 48); g.stroke(); g.restore();
      arm(g, [[ix + 14, y - 84, 7], [ix + 12, y - 62, 6.4], [x + 80, y - 56, 4.6]]);
      board(() => { g.fillStyle = "#7d4044"; g.fillRect(-4, -32, 43, 62); g.fillStyle = "#fff3d6"; g.fillRect(-1, -29, 37, 56); g.fillStyle = "#c98a5a"; g.fillRect(10, -34, 15, 5);
        if (n >= SKETCH.reduce((a, q) => a + q.length - 1, 0)) { shine(g, 8.2, -5, 15, "255,176,80", 0.8); g.fillStyle = "#f7ae50"; g.fillRect(5.4, -9, 5.6, 6.6); g.fillStyle = "rgba(240,140,70,.75)"; P(g, c => { c.moveTo(17.6, -9); c.lineTo(23, -9); c.lineTo(23.4, -5.6); c.lineTo(17, -5.6); }); }
        g.strokeStyle = "#7a3038"; g.lineWidth = 1.5; g.lineJoin = g.lineCap = "round"; let left = n; g.beginPath(); for (const q of SKETCH) { if (left <= 0) break; g.moveTo(...q[0]); for (let i = 1; i < q.length && left > 0; i++, left--) { const f = Math.min(1, left); at = [mix(q[i - 1][0], q[i][0], f), mix(q[i - 1][1], q[i][1], f)]; g.lineTo(...at); } } g.stroke(); });
      // One hand holds the board, the other draws, then rests with the pencil on its edge.
      fingers(g, x + 80, y - 56, -0.16, 0.86);
      board(() => { const done = ease((T - 7) / 0.8) * (1 - ease((T - 21.2) / 0.8)), a = [mix(at ? at[0] : 26, 4, done), mix(at ? at[1] : -15, 25, done)]; g.strokeStyle = "#e07a48"; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); g.moveTo(...a); g.lineTo(a[0] - 8, a[1] + 14); g.stroke(); if (done < 0.98) { g.globalAlpha = 1 - done; fingers(g, a[0] - 8, a[1] + 12, -0.9, 0.74); g.globalAlpha = 1; } }); } },
    // The twins, up on the window seat: one waves, the other stays a little behind.
    4: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const hop = Math.abs(Math.sin(t * 3.4)) * 4 * k * (Math.sin(t * 0.7) > -0.2 ? 1 : 0), shy = ease(0.5 + 0.5 * Math.sin(t * 0.8) * k); g.fillStyle = "#9b4f45"; g.beginPath(); L.box(g, x + 12, y - 23, 112, 9, 4); g.fill(); g.fillStyle = "#7d4044"; g.fillRect(x + 15, y - 15, 106, 17);
      twin(g, "tuft", x + 40 + shy * 3, y - 22, -0.05 + shy * 0.07); twin(g, "tails", x + 93, y - 22, 0.02, Math.sin(t * 6.2) * k, hop);
      // The quiet one holds on to her sleeve.
      arm(g, [[x + 46 + shy * 3, y - 78, 5], [x + 57, y - 66, 4.8], [x + 77, y - 66 - hop * 0.6, 3.8]]); fingers(g, x + 80, y - 66 - hop * 0.6, -0.1, 0.66);
      // Their paper stars, turning on threads.
      for (let i = 0; i < 5; i++) { const sx = x + 44 + i * 33, l = 62 + ((i * 37) % 28), a = Math.sin(t * 0.8 + i * 1.7) * 0.12 * k; g.save(); g.translate(sx, y - 286); g.rotate(a); g.strokeStyle = "rgba(150,70,54,.5)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, 46); g.lineTo(0, l); g.stroke(); g.translate(0, l + 7); g.scale(k ? 0.55 + 0.45 * Math.abs(Math.cos(t * 0.6 + i)) : 1, 1); g.fillStyle = i % 2 ? "#fff3cf" : "#e2794a"; g.beginPath(); for (let q = 0; q < 10; q++) { const r = q % 2 ? 3.4 : 8, b = q * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(b) * r, Math.sin(b) * r); } g.fill(); g.restore(); } } },
    // Mr. Okafor, with the first tray out of the oven.
    5: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const px = x + 60, b = Math.sin(t * 1.2) * k, ty = y - 54 + b * 0.8; folk(g, "okafor", px, y, 0.006 * b);
      g.fillStyle = "#e9bd92"; P(g, c => { c.moveTo(px - 13, y - 88); c.lineTo(px + 18, y - 88); c.lineTo(px + 24, y - 58); c.quadraticCurveTo(px + 36, y - 30, px + 37, y + 2); c.lineTo(px - 32, y + 2); c.quadraticCurveTo(px - 28, y - 34, px - 20, y - 58); }); g.strokeStyle = "#e9bd92"; g.lineWidth = 3; g.beginPath(); g.moveTo(px - 11, y - 88); g.lineTo(px - 14, y - 108); g.moveTo(px + 16, y - 88); g.lineTo(px + 18, y - 107); g.stroke();
      g.save(); g.translate(px + 4, y - 158); g.rotate(-0.08); g.fillStyle = "#fff0d4"; for (const [a, q, r] of [[-12, -10, 11], [1, -15, 13], [13, -9, 10]]) oval(g, a, q, r, r * 0.92); g.fillRect(-17, -9, 34, 12); g.fillStyle = "rgba(190,110,80,.35)"; g.fillRect(-17, -1, 34, 1.6); g.restore();
      arm(g, [[px + 31, y - 88, 9.4], [px + 44, y - 66, 8.2], [px + 47, ty + 14, 6], [px + 43, ty + 9, 4.8]]);
      g.fillStyle = "#7a3b34"; g.beginPath(); L.box(g, x + 44, ty - 2, 66, 5, 2.4); g.fill(); arm(g, [[px - 26, y - 88, 9.4], [px - 30, y - 64, 8.6], [px - 12, ty + 10, 6.4], [px - 1, ty + 8, 4.8]]);
      for (let i = 0; i < 3; i++) { const lx = x + 56 + i * 20.4; g.fillStyle = ["#d88a48", "#e39a54", "#d08142"][i]; P(g, c => { c.moveTo(lx - 10.6, ty - 2); c.bezierCurveTo(lx - 13, ty - 15, lx + 13, ty - 16, lx + 10.6, ty - 2); }); g.strokeStyle = "#ffe0ae"; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); for (const q of [-5, 0, 5]) { g.moveTo(lx + q - 1.4, ty - 5); g.lineTo(lx + q + 1.6, ty - 9.6); } g.stroke(); }
      g.save(); g.globalAlpha = 0.6; steam(g, x + 59, ty - 19, t, k, 17, 6); g.restore(); fingers(g, px + 42, ty + 6, -Math.PI / 2, 0.86); fingers(g, px, ty + 6, -Math.PI / 2, 0.86); } },
    // Lena, still waving her phone.
    6: { hero: "sit", bare: 1, draw(g, x, y, t, k) {
      const lx = x + 66, w = Math.sin(t * 3.6) * k, sw = 0.02 * Math.sin(t * 1.8) * k; g.save(); g.translate(lx, y); g.rotate(sw); g.translate(-lx, -y); folk(g, "lena", lx, y);
      // Her big jumper, and the headphones round her neck.
      g.fillStyle = "#a9524a"; P(g, c => { c.moveTo(lx - 7, y - 108); c.bezierCurveTo(lx - 24, y - 104, lx - 30, y - 90, lx - 29, y - 68); c.lineTo(lx - 30, y - 24); c.quadraticCurveTo(lx, y - 17, lx + 31, y - 25); c.lineTo(lx + 28, y - 70); c.bezierCurveTo(lx + 28, y - 92, lx + 22, y - 104, lx + 12, y - 108); }); g.strokeStyle = "rgba(255,205,150,.5)"; g.lineWidth = 2.6; g.beginPath(); for (const q of [66, 57]) { g.moveTo(lx - 28, y - q); g.quadraticCurveTo(lx, y - q + 6, lx + 27, y - q); } g.stroke();
      g.fillStyle = "#bb6054"; g.beginPath(); L.box(g, lx - 11, y - 113, 26, 10, 5); g.fill(); g.strokeStyle = "rgba(255,190,130,.34)"; g.lineWidth = 1.5; g.lineCap = "round"; g.beginPath(); g.moveTo(lx + 12, y - 152); g.bezierCurveTo(lx - 2, y - 158, lx - 13, y - 148, lx - 14, y - 128); g.moveTo(lx + 4, y - 150); g.bezierCurveTo(lx - 5, y - 148, lx - 9, y - 138, lx - 8, y - 122); g.stroke();
      const hx = lx + 50 + w * 9, hy = y - 150 + Math.abs(w) * 3; arm(g, [[lx + 20, y - 92, 9], [lx + 38, y - 96, 8.2], [lx + 47, y - 116, 6.4], [hx - 1, hy + 9, 4.6]], "#a9524a"); arm(g, [[lx - 22, y - 90, 8.4], [lx - 29, y - 64, 7.4], [lx - 11, y - 43, 6]], "#93443f"); g.fillStyle = "#a9524a"; P(g, c => { c.moveTo(lx - 13, y - 53); c.lineTo(lx + 9, y - 47); c.lineTo(lx + 9, y - 29); c.lineTo(lx - 17, y - 31); }); g.strokeStyle = "rgba(255,205,150,.55)"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(lx - 13, y - 53); g.lineTo(lx + 9, y - 47); g.stroke();
      g.save(); g.translate(hx, hy); g.rotate(w * 0.3 + 0.08); shine(g, 0, -13, 62, "255,250,226", 0.75); g.fillStyle = INK; g.beginPath(); L.box(g, -8, -25, 16, 31, 3.4); g.fill(); g.fillStyle = "#fffdf0"; oval(g, 0, -18, 3.6, 3.6); g.restore(); fingers(g, hx - 2.5, hy + 2, w * 0.3 - 0.1, 0.84); g.restore(); } },
    // Sami, wrapped in his blanket, with the bear who counted along.
    7: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const sx = x + 66, b = Math.sin(t * 1.3) * k; g.fillStyle = "#9b4f45"; g.beginPath(); L.box(g, x + 14, y - 23, 100, 9, 4); g.fill(); g.fillStyle = "#7d4044"; g.fillRect(x + 17, y - 15, 94, 17);
      twin(g, "tuft", sx, y - 22, 0.015 * b, null);
      g.save(); g.translate(sx, y - 22); g.rotate(0.015 * b); g.fillStyle = "#c06a4e"; P(g, c => { c.moveTo(10, -107); c.bezierCurveTo(4, -121, -27, -113, -21, -78); c.bezierCurveTo(-19, -70, -21, -66, -26, -56); c.bezierCurveTo(-34, -38, -35, -16, -38, 1); c.lineTo(-2, 1); c.bezierCurveTo(0, -20, 9, -40, 11, -62); c.bezierCurveTo(6, -66, 2, -68, -1, -70); c.bezierCurveTo(-7, -78, -6, -95, 10, -107); }); g.fillStyle = "#ffe0a8"; for (const [a, q, r] of [[-14, -92, 2.2], [-15, -52, 2.8], [-25, -28, 2.6], [-8, -34, 2.2], [-15, -10, 2.8], [2, -52, 2]]) star(g, a, q, r * 1.7, r * 0.75, a); g.restore();
      for (const [a, c] of [[0, "#8d4a44"], [7, "#a85b4c"]]) { arm(g, [[sx - 2 + a, y - 30, 8], [sx + 20 + a, y - 29, 7], [sx + 23 + a, y - 14, 5.4], [sx + 22 + a, y - 5, 4.4]], c); g.fillStyle = "#ffe0a8"; P(g, q => { q.moveTo(sx + 17 + a, y - 7); q.lineTo(sx + 27 + a, y - 7); q.quadraticCurveTo(sx + 38 + a, y - 4, sx + 37 + a, y + 1); q.lineTo(sx + 17 + a, y + 1); }); }
      // The bear, held tight.
      g.save(); g.translate(sx + 22, y - 57 + b * 0.6); g.rotate(0.1 + 0.03 * b); g.fillStyle = "#9c5a3a"; for (const [a, q, r] of [[-7, -20, 4.2], [7, -20, 4.2], [0, -12, 10.4], [0, 7, 11.6], [-8, 17, 5], [8, 17, 5], [11, 1, 4]]) oval(g, a, q, r, r); g.restore();
      arm(g, [[sx + 6, y - 78, 5.4], [sx + 6, y - 60, 5.2], [sx + 17, y - 51, 4]]); fingers(g, sx + 20, y - 51, -0.1, 0.72); } },
    // Grandma Rue has knitted all through the dark, by feel.
    8: { hero: "sit", bare: 1, draw(g, x, y, t, k) {
      const rk = 0.028 * Math.sin(t * 1.25) * k, cx = x + 58; g.save(); g.translate(cx, y); g.rotate(rk); g.strokeStyle = "#7d4044"; g.lineCap = "round"; g.lineWidth = 5.4; g.beginPath(); g.moveTo(-30, -30); g.bezierCurveTo(-34, -56, -44, -76, -47, -97); g.stroke(); g.fillStyle = "#8f4c4c"; P(g, c => { c.moveTo(-51, -100); c.quadraticCurveTo(-46, -108, -38, -102); c.bezierCurveTo(-30, -78, -20, -54, -18, -30); c.lineTo(-32, -30); c.bezierCurveTo(-36, -58, -46, -80, -51, -100); }); g.lineWidth = 5; g.beginPath(); g.moveTo(-28, -32); g.lineTo(-33, -4); g.moveTo(24, -32); g.lineTo(28, -4); g.moveTo(-54, -9); g.quadraticCurveTo(-4, 9, 46, -8); g.stroke(); g.restore();
      folk(g, "rue", cx, y, rk); g.save(); g.translate(cx, y); g.rotate(rk);
      // Grey hair in a bun, glasses, a cardigan.
      g.fillStyle = "#cdbcc0"; oval(g, -19, -128, 9, 8.6); P(g, c => { c.moveTo(19, -138); c.bezierCurveTo(11, -149, -13, -146, -14, -126); c.bezierCurveTo(-14, -117, -9, -111, -4, -110); c.bezierCurveTo(-1, -114, -2, -121, 4, -124); c.bezierCurveTo(10, -127, 13, -134, 19, -138); }); g.strokeStyle = "rgba(125,95,110,.6)"; g.lineWidth = 1.2; g.lineCap = "round"; g.beginPath(); g.moveTo(14, -139); g.quadraticCurveTo(-4, -140, -10, -124); g.moveTo(7, -132); g.quadraticCurveTo(-3, -130, -7, -117); g.moveTo(-23, -132); g.quadraticCurveTo(-17, -132, -15, -125); g.stroke(); g.strokeStyle = "#ffe6b8"; g.lineWidth = 1.5; g.beginPath(); g.arc(23.4, -121, 4.6, 0, 7); g.moveTo(18.8, -121); g.lineTo(3, -123); g.stroke();
      g.fillStyle = "#94504f"; P(g, c => { c.moveTo(-4, -100); c.bezierCurveTo(-24, -96, -30, -78, -28, -56); c.lineTo(-30, 2); c.lineTo(-4, 2); c.bezierCurveTo(-8, -40, -4, -70, 8, -98); }); g.restore();
      // The armrest, then the work in her lap: two needles crossing well above her hands.
      g.strokeStyle = "#7d4044"; g.lineCap = "round"; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 27, y - 46); g.lineTo(cx + 18, y - 44); g.stroke();
      const n = Math.sin(t * 7) * k, hx = cx + 43, hy = y - 60; knit(g, [[hx, hy + 1, 9], [hx + 1, hy + 20, 13], [hx - 9, hy + 38, 13], [hx - 20, y - 6, 15], [hx - 26, y + 3, 13]], t, k);
      arm(g, [[cx + 16, y - 86, 7.4], [cx + 33, y - 82, 6.4], [cx + 48, y - 72, 5], [hx + 13, hy + 1 - n, 3.8]], "#94504f");
      g.lineWidth = 2.6; g.strokeStyle = INK; g.beginPath(); g.moveTo(hx - 13, hy + 3 + n); g.lineTo(hx + 13, hy - 29 - n); g.moveTo(hx + 14, hy + 1 - n); g.lineTo(hx - 10, hy - 30 + n); g.stroke(); g.fillStyle = "#e2794a"; oval(g, hx + 13, hy - 29 - n, 2.8, 2.8); oval(g, hx - 10, hy - 30 + n, 2.8, 2.8);
      arm(g, [[cx - 14, y - 82, 8.4], [cx - 12, y - 58, 7.6], [cx + 10, y - 50, 5.6], [hx - 16, hy + 5 + n, 4]], "#a65c57"); fingers(g, hx - 13, hy + 3 + n, -0.4, 0.74); fingers(g, hx + 13, hy + 1 - n, Math.PI + 0.3, 0.74);
    }, over(g, x, y, t, k) { const s = Math.sin(t * 0.9) * k, a = x + 76; knit(g, [[a - 1, y - 3, 14], [a - 3, y + 14, 12], [a + 1 + s, y + 32, 15], [a - 4 + s * 2, y + 50, 11.6], [a + s * 3, y + 66, 14]], t, k, 1); g.fillStyle = "#e2794a"; oval(g, x + 24, y - 7, 9.4, 9); g.strokeStyle = "rgba(255,220,170,.6)"; g.lineWidth = 1.2; g.beginPath(); for (const q of [-4, 0, 4]) { g.moveTo(x + 17, y - 9 + q); g.quadraticCurveTo(x + 24, y - 12 + q, x + 31, y - 5 + q); } g.stroke(); } },
    // Theo, two chapters from the end.
    9: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const tx = x + 56, b = Math.sin(t * 1.1) * k, nod = 0.012 * b; [[14, -226, -0.06, "#fffaf0"], [40, -232, 0.05, "#e98d5c"], [24, -200, 0.04, "#fffaf0"]].forEach(([a, q, r, c]) => { g.save(); g.translate(x + 26 + a, y + q); g.rotate(r); g.fillStyle = "rgba(150,74,50,.32)"; g.fillRect(1.6, 2, 18, 18); g.fillStyle = c; g.fillRect(0, 0, 18, 18); g.fillStyle = "rgba(130,60,50,.6)"; g.fillRect(3, 5, 12, 1.6); g.fillRect(3, 9, 9, 1.6); g.fillRect(3, 13, 11, 1.6); g.restore(); });
      folk(g, "theo", tx, y, nod); g.save(); g.translate(tx, y); g.rotate(nod); g.fillStyle = "#8a4249"; P(g, c => { c.moveTo(-8, -110); c.bezierCurveTo(-28, -106, -32, -90, -31, -66); c.lineTo(-32, -30); c.lineTo(31, -30); c.lineTo(29, -72); c.bezierCurveTo(29, -94, 24, -104, 12, -110); c.quadraticCurveTo(3, -100, -8, -110); });
      g.strokeStyle = "#ffe6b8"; g.lineWidth = 1.7; g.beginPath(); L.box(g, 17, -147, 9.6, 8.4, 3); g.moveTo(17, -144); g.lineTo(0, -146); g.stroke(); g.fillStyle = "rgba(255,240,200,.45)"; g.fillRect(18, -146, 7.6, 6.4); g.restore();
      // The desk: finished books, the open one, and a page turning.
      g.fillStyle = "#6d3542"; g.fillRect(x - 4, y - 38, 118, 6); g.fillRect(x + 104, y - 34, 5, 36); g.fillStyle = "rgba(109,53,66,.45)"; g.fillRect(x - 4, y - 32, 108, 34);
      [["#b5604c", 34, 7], ["#e0a060", 30, 6], ["#7d4a58", 33, 8], ["#d8794c", 27, 6]].reduce((q, [c, w, h], i) => { g.fillStyle = c; g.beginPath(); L.box(g, x + 4 + (i % 2) * 3, q - h, w, h - 0.8, 1.6); g.fill(); g.fillStyle = "rgba(255,236,200,.6)"; g.fillRect(x + 9 + (i % 2) * 3, q - h + 1.6, 2, h - 4); return q - h; }, y - 38);
      const bx = x + 78, by = y - 39, u = (t % 7) / 1.1, f = k && u < 1 ? ease(u) : 1; g.fillStyle = "#b85a40"; g.beginPath(); g.moveTo(bx - 25, by + 1); g.lineTo(bx + 25, by + 1); g.lineTo(bx + 25, by - 2); g.lineTo(bx - 25, by - 2); g.fill(); g.fillStyle = "#fff0cc"; P(g, c => { c.moveTo(bx - 24, by - 2); c.quadraticCurveTo(bx - 12, by - 11, bx, by - 3); c.quadraticCurveTo(bx + 12, by - 11, bx + 24, by - 2); }); if (f < 1) { const a = Math.PI * f, ex = bx + Math.cos(a) * 23, ey = by - 4 - Math.sin(a) * 21; g.fillStyle = "#fff8e2"; P(g, c => { c.moveTo(bx, by - 3); c.quadraticCurveTo(mix(bx, ex, 0.5), ey - 5, ex, ey); c.lineTo(ex, ey + 3); c.quadraticCurveTo(mix(bx, ex, 0.5), ey + 2, bx, by - 3); }); }
      arm(g, [[tx + 21, y - 92, 8.4], [tx + 34, y - 70, 7.4], [tx + 40, y - 51, 5.2], [bx + 14, by - 9, 3.8]], "#a9595a"); fingers(g, bx + 17, by - 8, 0.4, 0.78);
      // The other hand holds his head up.
      arm(g, [[tx - 20, y - 88, 8.4], [tx - 18, y - 62, 7.6], [tx - 4, y - 48, 6.4], [tx + 8, y - 72, 5.4], [tx + 11, y - 106, 4.2]], "#a9595a"); fingers(g, tx + 12, y - 111, -Math.PI / 2 + 0.1, 0.8); } },
    // The night nurses, and one patient who should be asleep.
    10: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const a = Math.sin(t * 4.2) * k, b = Math.sin(t * 4.8 + 1.2) * k, h = Math.abs(Math.sin(t * 2.4)) * 2 * k, n1 = x + 34, n2 = x + 84; g.strokeStyle = "rgba(150,76,60,.6)"; g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); g.moveTo(x + 57, y); g.lineTo(x + 57, y - 226); g.quadraticCurveTo(x + 57, y - 231, x + 62, y - 231); g.lineTo(x + 69, y - 231); g.quadraticCurveTo(x + 73, y - 231, x + 73, y - 226); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + 73, y - 226); g.lineTo(x + 73, y - 221); g.moveTo(x + 73, y - 194); g.bezierCurveTo(x + 73, y - 182, x + 60.5, y - 188, x + 60.5, y - 168); g.lineTo(x + 60.5, y - 60); g.stroke(); g.fillStyle = "#fff3da"; g.beginPath(); L.box(g, x + 65, y - 221, 16, 27, 4); g.fill(); g.fillStyle = "#ec9a68"; g.beginPath(); L.box(g, x + 67, y - 208, 12, 12, 2.4); g.fill();
      const scrubs = (nx, ny, w, col) => { g.fillStyle = col; P(g, c => { c.moveTo(nx - 7, ny - 108); c.bezierCurveTo(nx - 26 - w, ny - 104, nx - 30 - w, ny - 90, nx - 28 - w, ny - 68); c.lineTo(nx - 31 - w, ny + 4); c.lineTo(nx + 34 + w, ny + 4); c.lineTo(nx + 28 + w, ny - 70); c.bezierCurveTo(nx + 28 + w, ny - 92, nx + 24 + w, ny - 104, nx + 12, ny - 108); c.lineTo(nx + 6, ny - 90); }); };
      const cap = (hx, hy) => { g.save(); g.translate(hx, hy); g.rotate(-0.16); g.fillStyle = "#fff0d4"; P(g, c => { c.moveTo(-14, 1); c.lineTo(-16, -12); c.quadraticCurveTo(0, -17, 15, -11); c.lineTo(13, 1); }); g.fillStyle = "#d9714e"; g.fillRect(-14, -4.4, 27.4, 2.4); g.restore(); };
      folk(g, "nurse2", n2, y - h); scrubs(n2, y - h, 2, "#9c4c4a"); arm(g, [[n2 + 20, y - 94 - h, 8.6], [n2 + 31, y - 104 - h, 7.6], [n2 + 33, y - 128 - h, 6], [n2 + 30 + a * 5, y - 152 - h, 4.6]], "#9c4c4a"); palm(g, n2 + 30 + a * 7, y - 160 - h, a * 0.3 + 0.06, 1, SKIN); cap(n2 + 4, y - 158 - h);
      g.strokeStyle = "#ffe0a8"; g.lineWidth = 1.9; g.beginPath(); g.moveTo(n2 - 6, y - 107 - h); g.bezierCurveTo(n2 - 8, y - 78 - h, n2 + 12, y - 74 - h, n2 + 13, y - 106 - h); g.moveTo(n2 + 3, y - 83 - h); g.lineTo(n2 + 5, y - 66 - h); g.stroke(); g.fillStyle = "#ffe0a8"; oval(g, n2 + 5, y - 63 - h, 3.8, 3.8);
      folk(g, "nurse1", n1, y - 3 + h); scrubs(n1, y - 3 + h, -3, "#7f3f4a"); cap(n1 + 2, y - 157 + h);
      // The patient, in a gown with dots.
      folk(g, "kid", x + 68, y + 2, 0.02 * b, "#5a2b3a"); const kx = x + 68; g.fillStyle = "#e5b189"; P(g, c => { c.moveTo(kx - 6, y - 64); c.bezierCurveTo(kx - 17, y - 60, kx - 17, y - 40, kx - 21, y + 2); c.lineTo(kx + 23, y + 2); c.bezierCurveTo(kx + 18, y - 40, kx + 20, y - 58, kx + 8, y - 64); }); g.fillStyle = "#c9704f"; for (const [p, q] of [[-8, 48], [4, 40], [12, 50], [-10, 26], [2, 16], [13, 26], [-14, 8], [15, 6]]) oval(g, kx + p, y - q, 1.7, 1.7);
      arm(g, [[n1 + 6, y - 92 + h, 8.4], [n1 - 1, y - 66 + h, 7.4], [n1 + 12, y - 55 + h, 5.6], [n1 + 22, y - 57, 4.2]], "#93505a"); fingers(g, n1 + 26, y - 57, 0.15, 0.8);
      arm(g, [[kx + 9, y - 55, 5.6], [kx + 22, y - 56, 5], [kx + 31, y - 66, 4]], "#e5b189"); palm(g, kx + 34, y - 73, 0.2 + a * 0.12, 0.72, SKIN); } },
    // Paco, over a slope of fruit: one mango for you, and another, because one is never enough.
    11: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const px = x + 50, b = Math.sin(t * 1.2) * k, c = k ? t % 7 : 3, give = ease(clamp(c / 0.9)) * (1 - ease(clamp((c - 6.2) / 0.8))), two = ease(clamp((c - 2.4) / 0.7)) * (1 - ease(clamp((c - 6) / 0.8)));
      const mango = (a, q, r = 0, m = 1) => { g.save(); g.translate(a, q); g.rotate(r); g.scale(m, m); const f = h => { h.moveTo(-15, 3); h.bezierCurveTo(-16, -7, -4, -11, 5, -9.4); h.bezierCurveTo(13, -8, 16.4, -2, 14, 3); h.bezierCurveTo(11, 8.4, 2, 7, -4, 9); h.bezierCurveTo(-10, 10.6, -14.6, 8, -15, 3); }; g.fillStyle = lg(g, -15, 5, 14, -6, [[0, "#cf3b35"], [0.42, "#f0803a"], [0.74, "#f7b248"], [1, "#8fa04a"]]); P(g, f); g.fillStyle = "rgba(255,244,206,.7)"; oval(g, 0.6, -5.4, 5, 1.5, 0.08); g.strokeStyle = "#5a3a2c"; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); g.moveTo(12.6, -5); g.lineTo(16, -9); g.stroke(); g.fillStyle = "#5c7a3c"; oval(g, 19.6, -9.6, 5.4, 2, -0.15); g.restore(); };
      bulbs(g, x, y - 236, t, k); folk(g, "paco", px, y - 24, 0.05 + 0.03 * give);
      // His apron, and the arm that keeps the second one ready.
      g.save(); g.translate(px, y - 24); g.rotate(0.05 + 0.03 * give); g.fillStyle = "#c9584a"; P(g, h => { h.moveTo(-14, -84); h.lineTo(20, -84); h.lineTo(27, -52); h.lineTo(34, 10); h.lineTo(-30, 10); h.lineTo(-22, -52); }); g.strokeStyle = "#c9584a"; g.lineWidth = 3; g.beginPath(); g.moveTo(-12, -83); g.lineTo(-11, -106); g.moveTo(18, -83); g.lineTo(15, -106); g.stroke(); g.restore();
      // The slope of fruit, row on row: limes, oranges, plums, lemons.
      crate(g, x - 6, y - 30, 134, 34); g.fillStyle = "#7d4044"; P(g, h => { h.moveTo(x - 6, y - 58); h.lineTo(x + 116, y - 58); h.lineTo(x + 128, y - 26); h.lineTo(x - 6, y - 26); });
      [["#b9c25a", 0], ["", 1], ["#a8445c", 2]].forEach(([col, r]) => { for (let i = 0; i < (r === 1 ? 5 : 9); i++) { const a = x + (r === 1 ? 10 + i * 27 : 2 + i * 14.4), q = y - 58 + r * 13; if (a > x + 112 + r * 6) continue; g.fillStyle = "rgba(70,24,40,.35)"; oval(g, a + 0.8, q + 2.2, r === 1 ? 14 : 7.9, 7.6); if (r === 1) { mango(a, q - 1, i % 2 ? 0.1 : -0.14, 0.88); continue; } g.fillStyle = col; oval(g, a, q, 7.5, 7.2); g.fillStyle = "rgba(255,244,210,.5)"; oval(g, a + 2.4, q - 2.8, 2, 1.4); } });
      // The one he is holding out to you.
      const ex = px + 44 + 20 * give, ey = y - 110 - 8 * give + b; arm(g, [[px + 26, y - 112, 9.6], [px + 38, y - 94, 8.4], [mix(px + 40, ex - 20, 0.6), ey + 11, 6.4], [ex - 9, ey + 7, 4.9]]); mango(ex + 4, ey - 6, 0.06, 1.2); fingers(g, ex - 2, ey + 5, 0.12, 1.02);
      { const hx = px + 8 + 40 * two, hy = y - 66 - 17 * two; arm(g, [[px - 20, y - 112, 9.2], [px - 14, y - 84, 8.2], [mix(px, px + 24, two), y - 66 - 4 * two, 6.6], [hx - 8, hy + 6, 4.8]], "#6d3a48"); mango(hx + 5, hy - 6, -0.12, 1.04); fingers(g, hx, hy + 4, 0.1, 0.94); } } },
    // Little Juno, chin on the counter: the goldfish is fine. She checked.
    15: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const top = y - 62, bx = x + 97, by = top - 32, R = 33, a = k ? t * 0.85 : 0.6, fx = bx + Math.cos(a) * 17, fy = by + 7 + Math.sin(a * 2) * 4, dir = -Math.sin(a), near = Math.cos(a + Math.PI / 2), jx = x + 38, hy = top - 23, peek = 0.09 * Math.sin(a) * k;
      bulbs(g, x, y - 236, t, k);
      // Behind the counter: her shoulders, and two short plaits.
      g.fillStyle = "#c8574e"; P(g, h => { h.moveTo(jx - 34, top + 4); h.bezierCurveTo(jx - 32, top - 14, jx - 20, top - 22, jx - 6, top - 22); h.lineTo(jx + 8, top - 6); h.lineTo(jx + 14, top + 4); });
      g.save(); g.translate(jx, hy - 7); g.rotate(0.02 + peek); g.scale(1.14, 1.14); g.fillStyle = INK; head(g, "cap"); oval(g, -21, -21, 12.5, 11.4); g.fillStyle = "#e8705c"; oval(g, -14, -14.6, 3, 7.4, 0.75); 
      g.restore();
      // The bowl.
      shine(g, bx, by, 62, "255,250,226", 0.5); g.fillStyle = "rgba(255,250,232,.42)"; oval(g, bx, by, R, R * 0.96); g.save(); g.beginPath(); g.ellipse(bx, by, R - 2, R * 0.96 - 2, 0, 0, 7); g.clip(); g.fillStyle = "rgba(120,178,176,.5)"; g.fillRect(bx - R, by - 14, R * 2, R * 2); g.fillStyle = "rgba(255,255,244,.7)"; oval(g, bx, by - 14, 34, 2.6); g.fillStyle = "#c98a58"; for (let i = 0; i < 9; i++) oval(g, bx - 24 + i * 6, by + 32 - (i % 2) * 2, 4.6, 3.4); g.strokeStyle = "#5f8a5a"; g.lineWidth = 2.4; g.lineCap = "round"; for (const [q, h, w] of [[-17, 26, 3], [-12, 17, -3]]) { g.beginPath(); g.moveTo(bx + q, by + 31); g.quadraticCurveTo(bx + q + w + Math.sin(t * 1.4 + q) * 2 * k, by + 31 - h * 0.5, bx + q + Math.sin(t * 1.4 + q + 1) * 3 * k, by + 31 - h); g.stroke(); }
      g.save(); g.translate(fx, fy); g.scale((dir >= 0 ? 1 : -1) * Math.max(0.35, Math.abs(dir)) * (1 + near * 0.08), 1 + near * 0.08); const w = Math.sin(t * 9) * 2.4 * k; g.fillStyle = "#ee5a34"; oval(g, 1, 0, 11.4, 7); P(g, h => { h.moveTo(-8, 0); h.quadraticCurveTo(-15, -9 + w * 0.4, -21, -8 + w); h.quadraticCurveTo(-17, 0, -21, 8 + w); h.quadraticCurveTo(-15, 8, -8, 0); }); P(g, h => { h.moveTo(-3, -6); h.quadraticCurveTo(0, -13, 6, -11); h.lineTo(6, -4); }); g.fillStyle = "#ffb27a"; oval(g, 2, 3, 6.4, 2.6); g.fillStyle = "#fff6e0"; oval(g, 7.4, -1.6, 2.2, 2.2); g.fillStyle = "#2a1220"; oval(g, 7.9, -1.6, 1.1, 1.2); g.restore(); g.restore();
      g.strokeStyle = "rgba(255,252,240,.95)"; g.lineWidth = 2; g.beginPath(); g.ellipse(bx, by, R, R * 0.96, 0, -1.1, Math.PI + 1.1); g.stroke(); g.lineWidth = 3; g.beginPath(); g.ellipse(bx, by - R * 0.85, 18, 3.6, 0, 0, 7); g.stroke(); g.lineWidth = 3.4; g.strokeStyle = "rgba(255,255,248,.85)"; g.beginPath(); g.arc(bx, by, R - 7, -2.75, -2.15); g.stroke();
      // Folded arms, and the counter they lie on.
      arm(g, [[jx - 28, top - 7, 7], [jx - 6, top - 5, 6.4], [jx + 13, top - 5, 5]], "#d8695a"); fingers(g, jx + 17, top - 5, 0.02, 0.8);
      g.fillStyle = "#b86c4c"; g.fillRect(x - 6, top, 138, 8); g.fillStyle = "rgba(255,226,170,.6)"; g.fillRect(x - 6, top, 138, 1.6); crate(g, x - 4, top + 8, 128, 58); } },
    // Kofi has mended the old clock. Listen.
    19: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const c = k ? t % 9 : 4, go = clamp((c - 1.6) / 1.2) * (1 - clamp((c - 8.4) / 0.6)), sw = Math.sin((c - 1.6) * Math.PI) * 0.3 * ease(go) * (c > 1.6 ? 1 : 0), drop = ease(clamp((c - 2) / 0.28)) * (1 - ease(clamp((c - 8.3) / 0.6))), top = y - 40, cx = x + 30, fy = top - 134, kx = x + 75, tilt = -0.09;
      bulbs(g, x, y - 236, t, k);
      // The clock: a round face, a long case, and the pendulum behind its glass.
      g.fillStyle = "#8a4a38"; P(g, h => { h.moveTo(cx - 28, top); h.lineTo(cx - 28, top - 12); h.lineTo(cx - 20, top - 18); h.lineTo(cx - 20, fy + 24); h.lineTo(cx + 20, fy + 24); h.lineTo(cx + 20, top - 18); h.lineTo(cx + 28, top - 12); h.lineTo(cx + 28, top); }); P(g, h => { h.moveTo(cx - 28, fy + 26); h.lineTo(cx - 28, fy - 16); h.quadraticCurveTo(cx - 22, fy - 28, cx, fy - 32); h.quadraticCurveTo(cx + 22, fy - 28, cx + 28, fy - 16); h.lineTo(cx + 28, fy + 26); }); g.fillStyle = "#a9614a"; g.fillRect(cx - 31, fy + 24, 62, 4.6); g.fillRect(cx - 30, top - 5, 60, 5);
      g.fillStyle = "#e6b04e"; oval(g, cx, fy - 2, 23.6, 23.6); g.fillStyle = "#fff4d6"; oval(g, cx, fy - 2, 20.4, 20.4); g.strokeStyle = "#6d3542"; g.lineCap = "round"; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, m = i % 3 ? 15.6 : 14; g.lineWidth = i % 3 ? 1.3 : 2.5; g.beginPath(); g.moveTo(cx + Math.sin(a) * 17.8, fy - 2 - Math.cos(a) * 17.8); g.lineTo(cx + Math.sin(a) * m, fy - 2 - Math.cos(a) * m); g.stroke(); }
      for (const [a, l, w] of [[-1.05, 9, 2.8], [0.35, 13.6, 2]]) { g.lineWidth = w; g.beginPath(); g.moveTo(cx, fy - 2); g.lineTo(cx + Math.sin(a) * l, fy - 2 - Math.cos(a) * l); g.stroke(); } g.fillStyle = "#6d3542"; oval(g, cx, fy - 2, 2.2, 2.2);
      g.fillStyle = "#5a2a34"; g.beginPath(); L.box(g, cx - 14, fy + 36, 28, 68, 4); g.fill(); shine(g, cx, fy + 82, 30, "255,210,120", 0.35 * go); g.save(); g.beginPath(); g.rect(cx - 13, fy + 37, 26, 66); g.clip(); g.translate(cx, fy + 24); g.rotate(sw * 0.8); g.strokeStyle = "#e6b04e"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 58); g.stroke(); g.fillStyle = "#f4c65c"; oval(g, 0, 60, 8, 8); g.fillStyle = "rgba(255,248,214,.85)"; oval(g, -2.6, 57.4, 2.6, 2.1); g.restore();
      // Kofi leans back on the case, his ear to the wood, and looks at you.
      folk(g, "kofi", kx, y - 6, tilt); g.save(); g.translate(kx, y - 6); g.rotate(tilt); g.fillStyle = "#4f6a72"; P(g, h => { h.moveTo(-10, -110); h.bezierCurveTo(-28, -104, -36, -90, -34, -68); h.lineTo(-36, 6); h.lineTo(40, 6); h.lineTo(34, -70); h.bezierCurveTo(33, -92, 26, -104, 12, -110); h.quadraticCurveTo(2, -101, -10, -110); }); g.strokeStyle = "#e6b04e"; g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); g.moveTo(-4, -143); g.lineTo(-12, -146); g.stroke(); g.fillStyle = "#7d4650"; oval(g, 0, -139, 3.6, 5); g.restore();
      arm(g, [[kx - 24, y - 104, 9], [kx - 33, y - 82, 8], [kx - 28, y - 64, 6.4], [cx + 14, y - 72, 4.6]], "#5d7a80"); fingers(g, cx + 11, y - 73, 2.9, 0.86);
      // One finger up, out in front of him: wait for it.
      { const beat = drop * Math.max(0, Math.cos((c - 1.6) * Math.PI * 2)) * k, hx = kx + 41 + 3 * drop + 2 * beat, hy = y - 122 + 13 * drop + 5 * beat, r = 0.08 + 0.62 * drop + 0.2 * beat; arm(g, [[kx + 14, y - 103, 9], [kx + 27, y - 84, 8], [kx + 36, hy + 30 - 6 * drop, 6.2], [hx - 1.5, hy + 9, 4.5]], "#6c8a90"); g.save(); g.translate(hx, hy); g.rotate(r); g.fillStyle = SKIN; oval(g, 0, 2, 5.6, 6); L.limb(g, [[1.6, -1, 2.5], [2, -8, 2.2], [2.2, -15, 1.8]]); for (let i = 0; i < 3; i++) { g.beginPath(); L.box(g, -5.6 + i * 2.6, -4.6, 2.8, 5.6, 1.3); g.fill(); } g.restore(); }
      g.fillStyle = "#b86c4c"; g.fillRect(x - 6, top, 140, 7); g.fillStyle = "rgba(255,226,170,.6)"; g.fillRect(x - 6, top, 140, 1.6); crate(g, x - 4, top + 7, 130, 40, "#9c5a48"); } },
    // Yuki, and the lanterns that leave her hands.
    12: { hero: "sit", bare: 1, draw(g, x, y, t, k) {
      const px = x + 40, b = Math.sin(t * 1.1) * k; folk(g, "yuki", px, y, 0.008 * b - 0.02);
      const paper = (a, q, m, gl) => { g.save(); g.translate(a, q); g.scale(m, m); shine(g, 0, 0, 34, "255,214,196", 0.75 * gl); g.fillStyle = "#e98a86"; g.beginPath(); L.box(g, -12, -15, 24, 30, 7); g.fill(); g.fillStyle = "#ffd9c8"; g.globalAlpha *= 0.8; oval(g, 0, 3, 7, 10); g.globalAlpha /= 0.8; g.strokeStyle = "rgba(150,56,72,.5)"; g.lineWidth = 1.1; g.beginPath(); for (const v of [-8, -1, 6]) { g.moveTo(-11.6, v); g.quadraticCurveTo(0, v + 2.4, 11.6, v); } g.stroke(); g.fillStyle = "#8d3b4a"; g.fillRect(-7, -17.4, 14, 3.2); g.fillRect(-7, 14.2, 14, 3); g.restore(); };
      // Her robe, wide in the sleeve.
      g.save(); g.translate(px, y); g.rotate(0.008 * b - 0.02); g.fillStyle = "#7c4560"; P(g, c => { c.moveTo(-9, -104); c.bezierCurveTo(-27, -101, -32, -86, -31, -64); c.lineTo(-38, 4); c.lineTo(32, 4); c.lineTo(25, -66); c.bezierCurveTo(26, -88, 21, -100, 10, -104); c.lineTo(5, -88); }); g.fillStyle = "#e98a86"; g.fillRect(-31.6, -62, 57, 13); g.fillStyle = "#ffd9c8"; P(g, c => { c.moveTo(-9, -104); c.lineTo(5, -86); c.lineTo(10, -104); c.lineTo(13, -102); c.lineTo(6, -80); c.lineTo(-12, -102); }); g.restore();
      const ups = [0, 1, 2].map(i => { const u = k ? (t / 9.6 + i / 3) % 1 : [0, 0.38, 0.72][i], v = Math.max(0, u - 0.13) / 0.87; return [u, v]; }); for (const [u, v] of ups) { if (v <= 0) continue; paper(px + 51 + Math.sin(v * 9 + u) * 5 * v, y - 100 - Math.pow(v, 1.25) * 190, 1, 1); }
      for (const [d, c] of [[7, "#6a3a54"], [0, "#91546f"]]) { arm(g, [[px + 14 - d, y - 90, 8.6], [px + 24 + d * 0.5, y - 70, 8.4], [px + 38 + d, y - 74 + b, 6.8], [px + 44 + d, y - 78 + b, 5.4]], c); P(g, h => { h.moveTo(px + 22 + d, y - 72); h.lineTo(px + 46 + d, y - 80 + b); h.lineTo(px + 42 + d, y - 52 + b); h.lineTo(px + 27 + d, y - 50); }); fingers(g, px + 50 + d, y - 82 + b, -0.45, 0.86); }
      // The next one is still in her palms, coming alight.
      for (const [u, v] of ups) if (v <= 0) { const e = ease(clamp(u / 0.09)) * 0.999 || (k ? 0 : 1); g.save(); g.globalAlpha = e; paper(px + 51, y - 100 + 3 * (1 - e), 0.6 + 0.4 * e, 1); g.restore(); } } },
    // Amir lifts the lid, and breathes in.
    13: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const top = y - 50, tx = x + 84, px = x + 32, u = k ? (t % 6) / 6 : 0.35, br = Math.sin(Math.min(1, u * 1.7) * Math.PI) * k, tilt = 0.09 + 0.035 * br; bulbs(g, x, y - 236, t, k);
      folk(g, "amir", px, y - 10 - br * 2, tilt); g.save(); g.translate(px, y - 10 - br * 2); g.rotate(tilt); g.fillStyle = INK; P(g, c => { c.moveTo(-1, -128); c.quadraticCurveTo(6, -112, 18, -117); c.quadraticCurveTo(24, -124, 20, -131); c.lineTo(8, -133); }); g.fillStyle = "#3f6a63"; P(g, c => { c.moveTo(-10, -110); c.bezierCurveTo(-30, -104, -36, -90, -34, -68); c.lineTo(-36, 4); c.lineTo(38, 4); c.lineTo(34, -70); c.bezierCurveTo(34, -92, 28, -104, 12, -110); c.quadraticCurveTo(2, -101, -10, -110); }); g.restore();
      // From the tin, one soft curl of gold, up to his face.
      shine(g, tx, top - 34, 46, "255,226,140", 0.55); for (let i = 0; i < 11; i++) { const v = i / 10, qx = tx + 5 + Math.sin(v * 5.6 - t * 1.2 * k) * 8 * (0.3 + v) - v * 4, qy = top - 28 - v * 84; shine(g, qx, qy, 9 + 11 * v, "255,250,228", 0.62 * Math.pow(1 - v, 0.6) + 0.04); }
      // The lid, stood against the tin: its round face, and the knob.
      { const lx = tx + 37, ly = top - 20; g.save(); g.translate(lx, ly); g.rotate(-0.16); g.fillStyle = "#a96f28"; oval(g, 2.4, 0.8, 18.6, 20); g.fillStyle = "#e0a540"; oval(g, 0, 0, 18, 20); g.strokeStyle = "#fbd98a"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 13, 14.8, 0, 0, 7); g.stroke(); g.fillStyle = "#a96f28"; oval(g, 0.8, 0.8, 4.4, 4.8); g.fillStyle = "#fbd98a"; oval(g, 0, 0, 3.6, 4); g.restore(); }
      g.fillStyle = "#c98a34"; g.beginPath(); L.box(g, tx - 25, top - 25, 50, 25, 4); g.fill(); g.fillStyle = "#f3bd4c"; oval(g, tx, top - 25, 25, 6); g.fillStyle = "#e2741f"; oval(g, tx, top - 25.5, 20.6, 4.2); g.fillStyle = "rgba(255,240,190,.7)"; g.fillRect(tx - 19, top - 17, 3, 13); g.fillStyle = "#8d4d2c"; g.fillRect(tx - 25, top - 9, 50, 2.4);
      arm(g, [[px + 36, y - 114, 9], [px + 37, y - 88, 8], [px + 38, y - 74, 6.4], [tx - 30, top - 17, 4.8]], "#54837a"); fingers(g, tx - 25, top - 15, 0, 0.9);
      arm(g, [[px + 24, y - 112, 9], [px + 28, y - 88, 8], [tx - 34, top - 30, 6.2], [tx - 21, top - 25, 4.6]], "#6a998e"); fingers(g, tx - 15, top - 24, 0.12, 0.9);
      // The other spices, in their bowls.
      for (const [a, c] of [[x + 6, "#c8452f"], [x + 32, "#e9b23c"]]) { g.fillStyle = c; P(g, h => { h.moveTo(a - 11, top - 9); h.quadraticCurveTo(a, top - 27, a + 11, top - 9); }); g.fillStyle = "#7a3b44"; P(g, h => { h.moveTo(a - 13, top - 10); h.lineTo(a + 13, top - 10); h.quadraticCurveTo(a + 9, top, a, top); h.quadraticCurveTo(a - 9, top, a - 13, top - 10); }); }
      g.fillStyle = "#b86c4c"; g.fillRect(x - 6, top, 136, 7); g.fillStyle = "rgba(255,226,170,.6)"; g.fillRect(x - 6, top, 136, 1.6); crate(g, x - 4, top + 7, 126, 47, "#a4604a"); } },
    // Bea counts what she couldn't see: it's all there, and the last one goes up to your lamp.
    14: { hero: "sit", bare: 1, draw(g, x, y, t, k) {
      const top = y - 50, px = x + 34, b = Math.sin(t * 1.2) * k, turn = Math.cos(1.1 * Math.sin(t * 0.9) * k), hx = px + 57, hy = y - 122 + b; bulbs(g, x, y - 236, t, k);
      const tilt = 0.02; folk(g, "bea", px, y - 12, tilt); g.save(); g.translate(px, y - 12); g.rotate(tilt); g.fillStyle = "#9d5a3c"; P(g, h => { h.moveTo(-9, -107); h.bezierCurveTo(-28, -102, -37, -88, -36, -66); h.lineTo(-40, 6); h.lineTo(42, 6); h.lineTo(36, -68); h.bezierCurveTo(33, -90, 27, -101, 12, -107); h.quadraticCurveTo(2, -98, -9, -107); }); g.fillStyle = "#f0c890"; P(g, h => { h.moveTo(-14, -82); h.lineTo(20, -82); h.lineTo(29, 6); h.lineTo(-24, 6); }); g.strokeStyle = "#fff0d0"; g.lineWidth = 1.7; g.beginPath(); g.ellipse(18, -138, 5.4, 4.8, 0, 0, 7); g.moveTo(12.6, -139); g.lineTo(-2, -143); g.stroke(); g.restore();
      // Thin stacks, counted.
      [5, 4, 2].forEach((n, i) => { const cx = x + 80 + i * 16; for (let j = 0; j < n; j++) { const a = cx + (j * 7 % 3 - 1) * 0.5, q = top - 1.8 - j * 3; g.fillStyle = "#8a4a22"; oval(g, a, q + 1, 6.6, 2.1); g.fillStyle = j === n - 1 ? "#f6b765" : "#d58a45"; oval(g, a, q - 0.4, 6.6, 1.9); } });
      // The twelfth, turning in the light: a round face, a rim, and a star struck on it.
      shine(g, hx, hy - 12, 40, "255,236,180", 0.85); { const c = Math.max(0.16, Math.abs(turn)); g.save(); g.translate(hx + 1, hy - 13); g.fillStyle = "#a85a28"; oval(g, 1.6, 0.4, 11 * c, 11); g.fillStyle = "#f2a04e"; oval(g, 0, 0, 11 * c, 11); g.fillStyle = "#ffd08a"; oval(g, 0, 0, 8.6 * c, 8.6); g.scale(c, 1); g.fillStyle = "#c8743a"; star(g, 0, 0, 5.4, 2.4, -Math.PI / 2); g.restore(); }
      arm(g, [[px + 20, y - 106, 9], [px + 36, y - 84, 8.2], [px + 49, y - 98, 6.2], [hx - 2, hy + 9, 4.5]], "#b87250"); g.save(); g.translate(hx, hy + 3); g.rotate(-0.1); g.fillStyle = SKIN; oval(g, 0, 1, 5.4, 5.6); L.limb(g, [[-2, -2, 2.4], [-3.4, -7, 2], [-1.4, -10, 1.6]]); L.limb(g, [[2.4, -2, 2.4], [4.6, -7, 2], [3, -10.4, 1.6]]); g.restore();
      arm(g, [[px - 24, y - 104, 9], [px - 32, y - 82, 8.2], [px - 26, top - 10, 6.6], [px - 10, top - 5, 4.8]], "#b87250"); fingers(g, px - 5, top - 4, 0.05, 0.86);
      g.fillStyle = "#b86c4c"; g.fillRect(x - 6, top, 136, 7); g.fillStyle = "rgba(255,226,170,.6)"; g.fillRect(x - 6, top, 136, 1.6); crate(g, x - 4, top + 7, 126, 47, "#94554a"); } },
    // Mrs. Halloran, the broom, and an old song.
    16: { hero: "sit", bare: 1, draw(g, x, y, t, k) {
      const sw = Math.sin(t * 1.25) * k, px = x + 46 + sw * 4, tilt = -0.05 + sw * 0.045, bx = x + 100 + sw * 6, br = 0.09 + sw * 0.06; bulbs(g, x, y - 236, t, k);
      g.save(); g.translate(bx, y - 4); g.rotate(br); g.fillStyle = "#c98a58"; g.fillRect(-2.3, -176, 4.6, 146); g.fillStyle = "#8d3b4a"; g.beginPath(); L.box(g, -9, -38, 18, 11, 3); g.fill(); g.fillStyle = "#e8b45c"; P(g, h => { h.moveTo(-9, -28); h.lineTo(9, -28); h.quadraticCurveTo(15 - sw * 4, -12, 18 - sw * 9, 3); h.lineTo(-17 - sw * 9, 3); h.quadraticCurveTo(-14 - sw * 4, -12, -9, -28); }); g.strokeStyle = "rgba(140,74,40,.5)"; g.lineWidth = 1.2; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(i * 3.4, -26); g.lineTo(i * 6.8 - sw * 9, 2); } g.stroke(); g.restore();
      // A long plum skirt that swings a beat behind her.
      g.save(); g.translate(px, y); g.rotate(tilt); g.save(); g.translate(5, -113); g.rotate(-0.2); g.translate(-5, 113); g.fillStyle = INK; g.save(); g.translate(5, -115 - 18.6); g.scale(0.98, 0.98); head(g, "bun"); g.fillStyle = "#ffc87e"; oval(g, 17.4, 9.6, 3.2 + 0.4 * Math.sin(t * 2.4) * k, 2.6 + 1.3 * Math.abs(Math.sin(t * 1.25)) * k); g.restore(); g.restore(); g.restore();
      g.save(); g.translate(px, y); g.rotate(tilt); g.fillStyle = INK; g.fillRect(-6, -122, 14, 20); g.fillStyle = "#93344c"; P(g, h => { h.moveTo(-9, -108); h.bezierCurveTo(-27, -104, -31, -90, -26, -66); h.bezierCurveTo(-34, -40, -40 - sw * 5, -18, -42 - sw * 8, 5); h.lineTo(42 - sw * 8, 5); h.bezierCurveTo(37 - sw * 5, -20, 30, -44, 25, -66); h.bezierCurveTo(29, -90, 24, -103, 12, -108); h.quadraticCurveTo(2, -100, -9, -108); }); g.fillStyle = "#6f2740"; g.fillRect(-26.4, -68, 52, 6); g.fillStyle = "#ffd9a0"; P(g, h => { h.moveTo(-10, -109); h.quadraticCurveTo(2, -98, 13, -109); h.lineTo(14, -103); h.quadraticCurveTo(2, -92, -11, -103); }); g.restore();
      const at = d => [bx + Math.sin(br) * d, y - 4 - Math.cos(br) * d], h1 = at(132), h2 = at(88);
      arm(g, [[px + 14, y - 96, 8.8], [px + 24, y - 82, 7.8], [mix(px + 24, h2[0], 0.62), h2[1] + 8, 6], [h2[0] - 7, h2[1] + 1, 4.6]], "#a8485e"); fingers(g, h2[0] - 2, h2[1], 0, 0.9);
      arm(g, [[px + 17, y - 100, 8.8], [px + 30, y - 98, 7.8], [mix(px + 30, h1[0], 0.6), h1[1] + 14, 6], [h1[0] - 7, h1[1] + 2, 4.6]], "#b9566a"); fingers(g, h1[0] - 2, h1[1], -0.1, 0.9); } },
    // Dev thumps the sign once more. There.
    17: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const c = k ? t % 8 : 5, lit = !k ? 1 : c < 0.5 ? 0.12 : c < 0.66 ? 0.9 : c < 1 ? 0.15 : c < 1.12 ? 1 : c < 1.4 ? 0.25 : 1, hold = ease(clamp((c - 1.5) / 0.5)) * (1 - ease(clamp((c - 7.4) / 0.6))), top = y - 58, px = x + 32, nx = x + 108, ny = y - 186, jolt = k && c < 0.18 ? 2.5 * (1 - c / 0.18) : 0;
      // The truck, with its hatch propped open.
      g.fillStyle = "#4f6a72"; g.strokeStyle = "#6d3542"; g.lineWidth = 2; g.beginPath(); for (const a of [-20, 20]) { g.moveTo(nx + a, y - 260); g.lineTo(nx + a + jolt, ny - 25); } g.stroke();
      folk(g, "dev", px, y - 14, 0.04 + 0.03 * hold); g.save(); g.translate(px, y - 14); g.rotate(0.04 + 0.03 * hold); g.fillStyle = "#e9dcc6"; P(g, h => { h.moveTo(-9, -110); h.bezierCurveTo(-28, -104, -33, -90, -31, -68); h.lineTo(-33, 4); h.lineTo(37, 4); h.lineTo(32, -70); h.bezierCurveTo(32, -92, 27, -104, 12, -110); h.quadraticCurveTo(2, -101, -9, -110); }); g.fillStyle = "#d9626e"; P(g, h => { h.moveTo(-15, -84); h.lineTo(21, -84); h.lineTo(29, 4); h.lineTo(-24, 4); }); g.restore();
      // The neon: a bowl, two chopsticks, and its steam.
      g.save(); g.translate(nx + jolt, ny); g.fillStyle = "#3a1c30"; g.beginPath(); L.box(g, -30, -26, 60, 56, 9); g.fill(); if (lit > 0.3) shine(g, 0, 2, 66, "255,120,170", 0.7 * lit); const neon = f => { for (const [w, col] of [[6.5, `rgba(255,96,156,${0.42 * lit})`], [2.8, lit > 0.3 ? "#ffd6e6" : "#7d4a62"]]) { g.lineWidth = w; g.strokeStyle = col; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); f(); g.stroke(); } };
      neon(() => { g.moveTo(-19, 2); g.lineTo(19, 2); g.quadraticCurveTo(17, 20, 7, 22); g.lineTo(-7, 22); g.quadraticCurveTo(-17, 20, -19, 2); }); neon(() => { g.moveTo(4, -3); g.lineTo(20, -18); g.moveTo(10, -3); g.lineTo(24, -13); }); neon(() => { for (const a of [-12, -3]) { g.moveTo(a, -5); g.bezierCurveTo(a - 5, -10, a + 5, -13, a, -18); } }); g.restore();
      // His fist, just off the sign; then he points at it, very pleased.
      const hx = mix(nx - 10, nx - 16, hold), hy = mix(ny + 40, ny + 56, hold) - (k && c < 0.3 ? 4 : 0); arm(g, [[px + 24, y - 112, 9.2], [px + 40, y - 98, 8.2], [mix(px + 44, hx, 0.62), hy + 22, 6.4], [hx - 3, hy + 9, 4.8]], "#f3e8d4"); g.save(); g.translate(hx, hy); g.rotate(0.35 + 0.25 * hold); g.fillStyle = SKIN; oval(g, 0, 0, 6.8, 6.8); if (hold > 0.02) L.limb(g, [[2, -3, 2.6], [3, -4 - 8 * hold, 2.2], [3.2, -5 - 12 * hold, 1.8]]); g.strokeStyle = "rgba(67,32,47,.4)"; g.lineWidth = 1; g.beginPath(); for (const v of [-2, 1.2]) { g.moveTo(-1, v); g.lineTo(5.6, v - 0.6); } g.stroke(); g.restore();
      arm(g, [[px - 24, y - 110, 9.4], [px - 34, y - 86, 8.4], [px - 26, top - 9, 6.8], [px - 10, top - 4, 5]], "#f3e8d4"); fingers(g, px - 5, top - 3, 0.05, 0.92); g.fillStyle = "#4f6a72"; g.fillRect(x - 6, top + 6, 140, 60); g.fillStyle = "#6b8a90"; g.fillRect(x - 6, top + 20, 140, 3); g.fillStyle = "#c7d0c8"; g.fillRect(x - 6, top, 140, 7); g.fillStyle = "rgba(255,255,240,.7)"; g.fillRect(x - 6, top, 140, 1.8);
      for (let i = 0; i < 3; i++) { const a = x + 62 + i * 21; g.fillStyle = "#fff0d4"; P(g, h => { h.moveTo(a - 9, top - 9); h.lineTo(a + 9, top - 9); h.quadraticCurveTo(a + 7, top, a, top); h.quadraticCurveTo(a - 7, top, a - 9, top - 9); }); } steam(g, x + 58, top - 20, t, k, 20, 15); } },
    // Rosa holds one flower to the light, and the red comes back to all of them.
    18: { hero: "sit", bare: 1, draw(g, x, y, t, k) {
      const c = k ? t % 10 : 6, spread = (c - 1) * 34 * (c < 9.2 ? 1 : 0) + (k ? 0 : 200), px = x + 32, top = y - 44, b = Math.sin(t * 1.1) * k; bulbs(g, x, y - 236, t, k);
      folk(g, "rosa", px, y - 8, 0.03 + 0.008 * b); g.save(); g.translate(px, y - 8); g.rotate(0.03 + 0.008 * b); g.fillStyle = "#5b7058"; P(g, h => { h.moveTo(4, -107); h.lineTo(12, -106); h.bezierCurveTo(23, -101, 27, -90, 26, -68); h.lineTo(32, 4); h.lineTo(-29, 4); h.lineTo(-24, -58); h.bezierCurveTo(-16, -56, -6, -62, -5, -76); }); g.restore();
      const bloom = (a, q, m, red, sd) => { const q1 = red > 0.5 ? ["#8e1f2c", "#d32f38", "#f0574e"] : ["#7f7274", "#a39695", "#bcafab"]; g.save(); g.translate(a, q); g.rotate(sd); g.scale(m * (1 + 0.12 * Math.sin(Math.min(1, red) * Math.PI)), m); g.fillStyle = q1[0]; for (let i = 0; i < 6; i++) oval(g, Math.cos(i * 1.047) * 6.4, Math.sin(i * 1.047) * 5.8, 5.6, 5.2); g.fillStyle = q1[1]; for (let i = 0; i < 5; i++) oval(g, Math.cos(i * 1.257 + 0.5) * 3.8, Math.sin(i * 1.257 + 0.5) * 3.4, 4.6, 4.2); g.fillStyle = q1[2]; oval(g, -0.6, -0.8, 3.6, 3.2); g.restore(); };
      // Buckets of them, across the stall.
      const F = [[54, 40], [70, 52], [86, 38], [101, 50], [116, 40], [62, 27], [78, 29], [94, 25], [109, 28], [8, 30], [22, 40], [37, 28]]; g.strokeStyle = "#58724c"; g.lineWidth = 2; g.lineCap = "round"; g.beginPath(); for (const [a, q] of F) { const base = a < 45 ? 22 : a < 90 ? 68 : 105; g.moveTo(x + mix(base, a, 0.3), top - 8); g.lineTo(x + a, top - q); } g.stroke(); g.fillStyle = "#6b8458"; for (const [a, q] of F) oval(g, x + a - 6, top - q + 10, 6.4, 2.5, 0.6);
      F.forEach(([a, q], i) => bloom(x + a, top - q, 0.94, clamp((spread - Math.abs(a - 84)) / 9), i * 1.3)); for (const [a, w] of [[22, 30], [68, 36], [105, 34]]) { g.fillStyle = "#8e9a9a"; P(g, h => { h.moveTo(x + a - w / 2, top - 19); h.lineTo(x + a + w / 2, top - 19); h.lineTo(x + a + w / 2 - 4, top); h.lineTo(x + a - w / 2 + 4, top); }); g.fillStyle = "#b9c2bc"; g.fillRect(x + a - w / 2 - 1, top - 20.5, w + 2, 3); }
      const hx = px + 53, hy = y - 118 + b; g.strokeStyle = "#58724c"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(hx - 1, hy + 18); g.quadraticCurveTo(hx + 4, hy, hx + 2, hy - 18); g.stroke(); g.fillStyle = "#6b8458"; oval(g, hx + 7, hy - 5, 7, 2.7, -0.5); shine(g, hx + 2, hy - 24, 30, "255,214,170", 0.7); bloom(hx + 2, hy - 25, 1.36, 1, 0.2);
      arm(g, [[px + 18, y - 106, 8.8], [px + 30, y - 88, 7.8], [px + 40, hy + 14, 5.8], [hx - 7, hy + 6, 4.4]], "#728868"); fingers(g, hx - 2, hy + 4, -0.15, 0.88);
      g.fillStyle = "#b86c4c"; g.fillRect(x - 6, top, 136, 7); g.fillStyle = "rgba(255,226,170,.6)"; g.fillRect(x - 6, top, 136, 1.6); crate(g, x - 4, top + 7, 126, 41, "#9c5a48"); } },
    // The market choir: the whole street, stall by stall, and then the sky.
    20: { hero: "kneel", bare: 1, draw(g, x, y, t, k) {
      const c = k ? t % 13 : 9, on = i => ease(clamp((c - 0.6 - i * 0.9) / 0.6)) * (k ? 1 - ease(clamp((c - 12.3) / 0.7)) : 1), beat = Math.sin(t * 2.6) * k, vx = x + 92, vy = y - 128, sky = on(3.4), all = (on(0) + on(1) + on(2)) / 3;
      g.fillStyle = lg(g, 0, y - 290, 0, vy + 14, [[0, "#231c44"], [0.6, "#58325a"], [1, "#b0604e"]]); g.fillRect(x - 4, y - 290, 218, 300); shine(g, vx, vy, 90, "255,176,104", 0.25 + 0.5 * all);
      // The street itself, warming as the stalls come on.
      g.fillStyle = lg(g, 0, vy, 0, y, [[0, `rgba(255,214,150,${0.3 + 0.7 * on(2)})`], [0.45, `rgba(246,178,112,${0.22 + 0.78 * on(1)})`], [1, `rgba(226,140,92,${0.22 + 0.78 * on(0)})`]]); P(g, h => { h.moveTo(vx - 7, vy); h.lineTo(vx + 7, vy); h.lineTo(x + 300, y + 60); h.lineTo(x - 110, y + 60); });
      const ROW = [[2, 17, 27, 40, vy + 5], [1, 32, 48, 76, vy + 32], [0, 62, 86, 138, y - 22]], CO = [["#d9626e", "#5f8f8a"], ["#e9a23c", "#93344c"], ["#5f8f8a", "#d9626e"]];
      for (const [r, off, w, h, by] of ROW) { const l = on(r), m = w / 86; [-1, 1].forEach((sd, q) => {
        const a = sd < 0 ? vx - off - w : vx + off, ty = by - h; g.fillStyle = "#5a2f45"; g.fillRect(a, ty, w, h + (r ? 8 : 40)); g.fillStyle = `rgba(255,210,136,${0.92 * l})`; g.fillRect(a + 4 * m, ty + 12 * m, w - 8 * m, h * 0.56); if (l > 0.02) shine(g, a + w / 2, by - h * 0.5, w * 0.95, "255,196,110", 0.45 * l);
        if (r) { const z = r === 1 ? 0.34 : 0.19, up = Math.sin(t * 2.6 + q * 2 + r) * 0.8 * k; g.save(); g.beginPath(); g.rect(a, ty, w, h * 0.72); g.clip(); g.translate(a + w * (r === 1 ? (sd < 0 ? 0.36 : 0.66) : 0.5), by - h * 0.2 + 18 * z + up); g.scale(-sd * z, z); g.globalAlpha = 0.3 + 0.7 * l; folk(g, [["", ""], ["rosa", "paco"], ["dev", "bea"]][r][q], 0, 0, 0); g.restore(); }
        g.fillStyle = "#8a4d4a"; g.fillRect(a, by - h * 0.3, w, h * 0.3 + (r ? 8 : 40)); g.fillStyle = `rgba(255,226,170,${0.2 + 0.5 * l})`; g.fillRect(a, by - h * 0.3, w, 1.6 * m + 0.4);
        const n = 6, e = w / n; for (let j = 0; j < n; j++) { g.globalAlpha = 0.55 + 0.45 * l; g.fillStyle = j % 2 ? "#fff0d4" : CO[r][q]; P(g, zz => { const b = a + j * e; zz.moveTo(b, ty - 10 * m); zz.lineTo(b + e + 0.3, ty - 10 * m); zz.lineTo(b + e + 0.3, ty + 10 * m); zz.quadraticCurveTo(b + e / 2, ty + 21 * m, b, ty + 10 * m); }); } g.globalAlpha = 1;
        for (let j = 0; j < 4; j++) { const bx = a + w * (0.14 + j * 0.24), yy = ty - 14 * m; if (l > 0.02) shine(g, bx, yy, 10 * m + 2, "255,244,206", 0.9 * l); g.fillStyle = l > 0.4 ? "#fffaf0" : "#7b4d5e"; oval(g, bx, yy, 2.8 * m + 0.4, 3.2 * m + 0.4); } }); }
      // And last, the strings across the sky.
      [[y - 226, y - 232, 24, 9, 1], [y - 200, y - 204, 15, 9, 0.72], [vy - 50, vy - 51, 8, 7, 0.5]].forEach(([a, b, sag, n, m], i) => { const w = [112, 66, 36][i], l = ease(clamp(sky * 3 - (2 - i) * 0.8)); g.strokeStyle = "rgba(40,18,48,.8)"; g.lineWidth = 1.3 * m; g.beginPath(); g.moveTo(vx - w, a); g.quadraticCurveTo(vx, (a + b) / 2 + sag * 2, vx + w, b); g.stroke(); for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, bx = vx - w + 2 * w * u, yy = mix(a, b, u) + sag * 4 * u * (1 - u) + 3 * m; if (l > 0.02) shine(g, bx, yy, 13 * m, "255,240,196", 0.95 * l); g.fillStyle = l > 0.4 ? "#fffaf0" : "#6d4a62"; oval(g, bx, yy, 2.7 * m, 3.3 * m); } });
      // Three singers, turned to the one who keeps them together.
      [["yuki", 75, "#93344c", 0.5], ["amir", 98, "#3f6a63", 0.57], ["dev", 121, "#7c4560", 0.46]].forEach(([w, a, col, m], i) => { const up = Math.abs(Math.sin(t * 1.3 + i * 0.5)) * 2 * k, o = 3.4 + 2.2 * Math.abs(beat); g.save(); g.translate(x + a, y - up); g.scale(-m, m); g.rotate(-0.1); folk(g, w, 0, 0, 0); g.fillStyle = col; P(g, h => { h.moveTo(-9, -108); h.bezierCurveTo(-26, -102, -30, -88, -29, -66); h.lineTo(-38, 12); h.lineTo(40, 12); h.lineTo(29, -68); h.bezierCurveTo(27, -92, 24, -103, 12, -108); h.quadraticCurveTo(2, -99, -9, -108); }); g.fillStyle = "#ffd596"; P(g, h => { const mx = 26, my = [-125, -131, -131][i]; h.moveTo(mx, my - o); h.quadraticCurveTo(mx - 11, my - o * 0.7, mx - 11, my); h.quadraticCurveTo(mx - 10, my + o * 0.8, mx, my + o); }); g.fillStyle = "#fff0d4"; P(g, h => { h.moveTo(12, -80); h.lineTo(40, -86); h.lineTo(43, -64); h.lineTo(15, -58); }); g.restore(); });
      { const m = 0.68; g.save(); g.translate(x + 23, y); g.scale(m, m); folk(g, "kofi", 0, 0, 0.02 * beat); g.fillStyle = "#e6b04e"; P(g, h => { h.moveTo(-9, -110); h.bezierCurveTo(-28, -104, -34, -90, -33, -68); h.lineTo(-38, 6); h.lineTo(40, 6); h.lineTo(33, -70); h.bezierCurveTo(31, -92, 26, -104, 12, -110); h.quadraticCurveTo(2, -101, -9, -110); }); arm(g, [[-14, -100, 9], [2, -82, 8], [22, -76 - beat * 3, 6.2], [38, -80 - beat * 5, 4.6]], "#d99f3e"); fingers(g, 43, -81 - beat * 5, -0.15, 0.95); arm(g, [[18, -101, 9], [34, -98, 8], [46, -112 - beat * 5, 6], [54 + beat * 2, -128 - beat * 8, 4.6]], "#f0c468"); fingers(g, 56 + beat * 2, -133 - beat * 8, -0.9, 0.95); g.restore(); } } },
    // end of the Markets
  };
  // Used by the swing view too: cx, base is the bottom middle of the person, scale 1 is about 190 tall.
  function people(x, n, cx, base, scale, col) {
    const a = /rgba?\((\d+), ?(\d+), ?(\d+)(?:, ?([\d.]+))?\)/.exec(col), hex = a ? "#" + [1, 2, 3].map(i => (+a[i]).toString(16).padStart(2, "0")).join("") : col, o = x.globalAlpha;
    x.globalAlpha = o * (a && a[4] ? +a[4] : 1); x.drawImage(personImg(n, hex, scale > 1.4 ? 3 : 1.5), cx + BX[0] * scale, base + BX[1] * scale, BX[2] * scale, BX[3] * scale); x.globalAlpha = o;
  }

  // A neighbour waving from a lit window as you pass: five positions of the arm, each drawn once.
  const FOLK = ["short", "long", "curly", "bun", "hat", "elder"];
  function neighbour(x, i, cx, base, scale, col, t) { x.drawImage(personImg(FOLK[i % FOLK.length], col, 0.5, Math.round(Math.sin(t * 7) * 2)), cx + BX[0] * scale, base + BX[1] * scale, BX[2] * scale, BX[3] * scale); }
  // The same person at the same glass, small, for the city map.
  const thumbs = new Map();
  function thumb(n, lit) {
    const key = n + (lit ? "L" : "D"); if (thumbs.has(key)) return thumbs.get(key); const [c, x] = L.canvas(58, 58, 3), g = lg(x, 0, 0, 0, 58, lit ? [[0, "#ffd48f"], [0.6, "#ffc074"], [1, "#ef9a58"]] : [[0, "#0a1730"], [1, "#0d2240"]]);
    x.fillStyle = lit ? "#6d4550" : "#264668"; x.beginPath(); L.box(x, 0, 0, 58, 58, 5); x.fill(); x.fillStyle = g; x.beginPath(); L.box(x, 3, 3, 52, 52, 2.5); x.fill(); x.save(); x.clip(); people(x, n, 26, 59, 0.255, lit ? "#43202F" : "#3d607f"); x.restore();
    x.fillStyle = lit ? "#6d4550" : "#264668"; x.fillRect(3, 12, 52, 1.6); const u = c.toDataURL(); thumbs.set(key, u); return u;
  }

  // ---------- Copy ----------
  const tie = w => w.replace(/ /g, "\u00a0"), own = who => tie(who) + "’s";
  // "Mara’s window is dark." / "The twins are still in the dark."
  const dark = (n, still) => { const who = stagePerson(n)[0]; return isGroup(who) ? `${stageWaiting(n).replace(/ waiting$/, "")} ${still ? "still " : ""}in the dark.` : `${own(who)} window is ${still ? "still " : ""}dark.`; };
  const them = n => { const [who, line] = stagePerson(n), a = /\b(she|her)\b/i.exec(line), b = /\b(he|his|him)\b/i.exec(line); return isGroup(who) ? "them" : a && (!b || a.index < b.index) ? "her" : b ? "him" : "them"; };
  const home = n => { const who = stagePerson(n)[0]; return /nurses/i.test(who) ? "The ward is lit." : isGroup(who) ? `${tie(who)} ${/^Everyone/.test(who) ? "is" : "are"} home.` : `${tie(who)} is home.`; };
  const says = n => n && STAGE_SAYS[n - 1] ? `“${STAGE_SAYS[n - 1]}”` : stagePerson(n)[1];
  const NUM = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"], count = k => `${NUM[k] || k} lantern${k === 1 ? "" : "s"}, one night`;

  // A scene is three layers: the painting, what moves, and the shade the words sit on.
  // Each canvas keeps its own painted scene, so two on screen never repaint each other; it is let go when that canvas rests.
  const shots = new WeakMap(), rest = c => { if (shots.delete(c)) c.width = c.height = 0; };
  function scene(c, key, make) { let shot = shots.get(c); if (!shot || shot.key !== key) { shot = make(); shot.key = key; shots.set(c, shot); } return shot; }
  const put = (x, c, w) => x.drawImage(c, 0, 0, w, REF);

  // ---------- Home: a rooftop, the last light, and one dark window ----------
  // lit is how much of the city you have relit (0 to 1): it turns warm from the left.
  const RY = 560, WIN = [287, 490], spot = i => [WIN[0] - 7.5 + (i % 2) * 15, WIN[1] - 16 + Math.floor(i / 2) * 19];
  function homeSet(w, d, lit, q) {
    const dy = [20, 10, 60], [near, x] = layer(w, q), o1 = { bare: 1 }, set = W => ({ sky: L.sky(w, W, d, q, { plain: 1 }), city: L.still(w, W, d, q, dy, [0, 1, 2], o1) }), cold = set(false), warm = set(true);
    x.fillStyle = "#081429"; x.fillRect(0, RY, 238, REF); x.fillRect(-4, RY - 5, 250, 8); L.tank(x, 46, RY - 5, 2.1);
    x.fillStyle = lg(x, 0, RY + 20, 0, REF, [[0, "rgba(8,18,38,0)"], [0.33, "rgba(8,18,38,.93)"], [1, "#081226"]]); x.fillRect(0, RY + 20, w, REF);
    L.grain(x, 0, 0, 0.07, "source-atop"); return { cold, warm, near, life: L.skyLife(w, false), glow: L.skyLife(w, true) };
  }
  function seamed(x, w, cold, warm, seam, q, S) {   // warm left of seam, cold right of it
    if (seam < w + 150) put(x, cold, w); if (seam <= -150) return; if (seam >= w + 150) { put(x, warm, w); return; }
    if (!S.veil) S.veil = layer(w, q); const [c, v] = S.veil; v.globalCompositeOperation = "source-over"; v.clearRect(0, 0, w, REF); put(v, warm, w); v.globalCompositeOperation = "destination-in"; const st = []; for (let i = 0; i <= 10; i++) st.push([i / 10, `rgba(0,0,0,${1 - ease(i / 10)})`]); v.fillStyle = lg(v, seam - 150, 0, seam + 150, 0, st); v.fillRect(0, 0, w, REF); put(x, c, w);
  }
  // o: { t, calm, d, lit, seam, me, glint } (me and glint fade the figure and the window in, for the opening)
  function drawHome(x, W, H, o) {
    const { k, w } = fit(W, H), q = Math.min(2, (x.getTransform().a || 1) * k * 1.0), d = o.d || 0, S = scene(x.canvas, ["home", Math.round(w), d, q.toFixed(2)].join(), () => homeSet(w, d, 0, q)), t = o.t || 0, me = o.me ?? 1;
    x.save(); x.scale(k, k); const seam = o.seam ?? (o.lit > 0 ? (o.lit >= 1 ? w + 200 : w * o.lit) : -200), sk = seam <= -150 ? "cold" : seam >= w + 150 ? "warm" : seam.toFixed(1);
    // Sky, then what lives in it, then the city in front. A still seam is composed once; only the opening moves it.
    const now = performance.now() / 1000, put2 = part => { if (o.seam != null) { const V = S["v" + part] || (S["v" + part] = {}); seamed(x, w, S.cold[part], S.warm[part], seam, q, V); return; } const K = "b" + part; if (S[K + "k"] !== sk) { S[K + "k"] = sk; S[K] = layer(w, q); seamed(S[K][1], w, S.cold[part], S.warm[part], seam, q, S); } put(x, S[K][0], w); };
    put2("sky"); L.drawLife(x, w, seam > w / 2 ? S.glow : S.life, now, { calm: o.calm, clear: [190, 70, 185] }); put2("city");
    const fx = 231, fy = RY - 11, fs = 1.6, lamp = S.me ? HERO.place(S.me, fx, fy, fs).lamp : [fx + 24, fy - 8], br = o.calm ? 1 : 0.94 + 0.06 * Math.sin(t * 1.3); if (me > 0) { shine(x, lamp[0], lamp[1], 190, "255,170,90", 0.55 * me * br); }
    put(x, S.near, w);
    if (me > 0) {
      if (!S.me) S.me = HERO.make(); HERO.step(S.me, S.was ? now - S.was : 0, { mode: "sit", t, wind: 1.05, calm: o.calm }); S.was = now;
      shine(x, lamp[0], lamp[1], 80, "255,214,150", 0.5 * me * br); x.save(); x.globalAlpha = me; x.globalCompositeOperation = "screen"; x.fillStyle = lg(x, 60, 0, 246, 0, [[0, "rgba(255,170,90,0)"], [1, "rgba(255,190,110,.75)"]]); x.fillRect(60, RY - 5, 186, 1.6); x.restore();
      if (me < 1) HERO.faded(x, S.me, fx, fy, fs, 0, false, { tail: 1 }, me); else HERO.draw(x, S.me, fx, fy, fs, 0, false, { tail: 1 }); x.save(); x.beginPath(); x.rect(0, RY + 3, 238, 150); x.clip(); shine(x, fx, RY, 120, "255,160,84", 0.34 * br); x.restore(); x.globalAlpha = 1;
    }
    // The ten homes of the district, on the building across the way: the ones you lit glow, the next one waits with a bright edge.
    const gl = (o.glint ?? 1) * (o.calm ? 0.9 : 0.78 + 0.22 * Math.sin(t * 1.9)), H10 = o.homes; x.save();
    if (H10) H10.forEach((st, i) => { const [a, b] = spot(i); if (st === 2) return; if (st) { const f = o.calm ? 1 : 0.9 + 0.1 * Math.sin(t * 0.7 + i * 2.1); shine(x, a, b, 15, "255,190,110", 0.42 * f); x.fillStyle = "#ffd58f"; x.fillRect(a - 3.6, b - 5.4, 7.2, 10.8); x.fillStyle = "rgba(150,74,58,.55)"; x.fillRect(a - 0.5, b - 5.4, 1, 10.8); x.fillRect(a - 3.6, b - 1.2, 7.2, 1); } else { x.fillStyle = "rgba(8,20,41,.62)"; x.fillRect(a - 3.6, b - 5.4, 7.2, 10.8); } });
    const nx = H10 ? H10.indexOf(2) : 0, W1 = nx < 0 ? null : spot(nx);
    if (W1 && gl > 0) { x.translate(...W1); x.fillStyle = o.done ? "#ffdf9e" : "#081429"; x.fillRect(-4.4, -6.4, 8.8, 12.8); x.strokeStyle = `rgba(255,220,160,${gl})`; x.lineWidth = 1.2; x.strokeRect(-4.4, -6.4, 8.8, 12.8); shine(x, 0, 0, 26, "255,214,150", 0.42 * gl); } x.restore();
    x.restore();
  }

  // ---------- The window ----------
  const WY = 214, WW = 210, WH = 286;
  function awning(x, wx, n, won) { const c = ["#d9772e", "#cf6f78", "#d69a2c", "#b8683c", "#cf4c36", "#93344c", "#d85a86", "#c23238", "#b98a35", "#c8574e"][n - 11], e = WW / 9; for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? (won ? "#fff0d4" : "#2b4664") : won ? c : "#16294a"; x.beginPath(); x.moveTo(wx + i * e, WY); x.lineTo(wx + (i + 1) * e + 0.3, WY); x.lineTo(wx + (i + 1) * e + 0.3, WY + 30); x.quadraticCurveTo(wx + (i + 0.5) * e, WY + 47, wx + i * e, WY + 30); x.fill(); } x.fillStyle = lg(x, 0, WY, 0, WY + 40, [[0, "rgba(40,14,36,.34)"], [0.7, "rgba(40,14,36,.05)"], [1, "rgba(40,14,36,.16)"]]); x.fillRect(wx, WY, WW, 40); }
  function windowSet(w, n, won, q) {
    const [b, x] = layer(w, q), [front, y] = layer(w, q), d = n ? Math.min(5, Math.floor((n - 1) / 10)) : 0, r = seeded(n * 57 + 3), t = (h, k = 0.24) => L.tint(h, won, d, k), wx = w / 2 - WW / 2 - 0.5;
    x.fillStyle = lg(x, 0, 0, w, REF, won ? [[0, t("#3a2238")], [0.55, t("#2a1a34")], [1, "#141a34"]] : [[0, t("#12233f")], [0.55, t("#0d1b34")], [1, "#081226"]]); x.fillRect(0, 0, w, REF);
    const brick = won ? "255,190,150" : "150,186,214"; for (let Y = 0, k = 0; Y < REF; Y += 11, k++) for (let X = -(k % 2) * 13; X < w; X += 26) { const v = r(); x.fillStyle = v < 0.5 ? `rgba(${brick},${0.012 + v * 0.05})` : `rgba(4,6,18,${(v - 0.5) * 0.26})`; x.fillRect(X + 0.6, Y + 0.6, 24.8, 9.8); }
    if (won) shine(x, w / 2, WY + WH / 2, 430, "255,160,84", 0.62);
    x.fillStyle = won ? "#6d4550" : "#1b3352"; x.fillRect(wx - 15, WY - 20, WW + 30, WH + 22); x.fillStyle = won ? "#8a5a58" : "#264668"; x.fillRect(wx - 22, WY - 29, WW + 44, 11); x.fillStyle = won ? "#24142a" : "#0a1830"; x.fillRect(wx - 5, WY - 5, WW + 10, WH + 8);
    x.save(); x.beginPath(); x.rect(wx, WY, WW, WH); x.clip();
    x.fillStyle = lg(x, 0, WY, 0, WY + WH, won ? [[0, "#ffd48f"], [0.6, "#ffc074"], [1, "#ef9a58"]] : [[0, "#0a1628"], [1, "#10233c"]]); x.fillRect(wx, WY, WW, WH);
    // Their room, a different one for each stage.
    const ink = won ? "rgba(180,96,60,.35)" : "rgba(90,130,165,.12)", pale = won ? "rgba(255,226,172,.6)" : "rgba(90,130,165,.1)", room = n % 4; x.fillStyle = ink;
    if (n === 5) { for (const Y of [92, 136, 180]) { x.fillRect(wx + 110, WY + Y, 100, 4); for (let i = 0; i < 4; i++) { const lx = wx + 126 + i * 24, w = i % 2 === (Y === 136 ? 0 : 1) ? 9 : 11; x.beginPath(); x.moveTo(lx - w, WY + Y); x.bezierCurveTo(lx - w - 1, WY + Y - 17, lx + w + 1, WY + Y - 17, lx + w, WY + Y); x.fill(); } } x.fillRect(wx + 112, WY + 66, 4, 150); }
    else if (n === 10) { x.fillRect(wx + 92, WY + 54, 118, 3.4); for (let i = 0; i < 6; i++) { const a = wx + 126 + i * 14; x.fillStyle = i % 2 ? pale : "rgba(200,116,72,.3)"; x.beginPath(); x.moveTo(a, WY + 59); x.lineTo(a + 14, WY + 59); x.lineTo(a + 13, WY + 222); x.quadraticCurveTo(a + 7, WY + 227, a, WY + 222); x.fill(); x.fillStyle = ink; x.fillRect(a + 6, WY + 54, 2, 6); } }
    else if (d === 1) { x.fillStyle = won ? "rgba(180,96,60,.13)" : "rgba(90,130,165,.07)"; for (let i = 0; i < 9; i++) x.fillRect(wx + i * 25 - 4, WY, 1.6, WH); x.fillStyle = ink; x.fillRect(wx + 128, WY + 128, 90, 4); for (let i = 0; i < 3; i++) { const a = wx + 136 + i * 25, h = [22, 15, 26][(i + n) % 3]; x.beginPath(); L.box(x, a, WY + 128 - h, 18, h, 4); x.fill(); x.fillRect(a + 3, WY + 125 - h, 12, 4); } }   // the back of a market stall: boards, and a shelf of jars
    else if (room === 1) { x.fillRect(wx + 126, WY + 60, 44, 56); x.fillStyle = pale; x.fillRect(wx + 131, WY + 65, 34, 46); x.fillStyle = ink; x.fillRect(wx + 110, WY + 176, 100, 4); [[118, 24], [126, 30], [133, 22], [140, 28], [172, 18]].forEach(([a, h]) => x.fillRect(wx + a, WY + 176 - h, 6, h)); }
    else if (room === 2) { for (const Y of [96, 146, 196]) { x.fillRect(wx + 112, WY + Y, 100, 4); for (let a = 118; a < 196; a += 7 + r() * 5) { const h = 18 + r() * 15; x.fillRect(wx + a, WY + Y - h, 5.4, h); } } }
    else if (room === 3) { x.beginPath(); x.moveTo(wx + 148, WY); x.lineTo(wx + 149.4, WY); x.lineTo(wx + 149.4, WY + 62); x.lineTo(wx + 148, WY + 62); x.fill(); x.beginPath(); x.moveTo(wx + 122, WY + 84); x.quadraticCurveTo(wx + 148, WY + 40, wx + 175, WY + 84); x.fill(); x.fillRect(wx + 118, WY + 190, 100, 5); x.fillRect(wx + 158, WY + 168, 18, 22); }
    else { x.beginPath(); x.arc(wx + 154, WY + 92, 25, 0, 7); x.fill(); x.fillStyle = pale; x.beginPath(); x.arc(wx + 154, WY + 92, 20, 0, 7); x.fill(); x.strokeStyle = ink; x.lineWidth = 2.4; x.beginPath(); x.moveTo(wx + 154, WY + 92); x.lineTo(wx + 154, WY + 78); x.moveTo(wx + 154, WY + 92); x.lineTo(wx + 164, WY + 97); x.stroke(); }
    if (won) shine(x, wx + 46, WY + 74, 130, "255,246,214", 0.85);
    const act = won && WELCOME[n]; if (!act) people(x, n, wx + 78, WY + WH, 1, won ? "#43202F" : "rgba(104,142,176,.5)");
    // Curtains, a blind, or bare glass.
    const drape = won ? ["rgba(170,76,60,.9)", "rgba(196,96,66,.86)"] : ["rgba(20,40,66,.95)", "rgba(26,50,78,.95)"], kind = n === 1 || (n === 4 && won) ? 0 : n % 3;
    // The Markets hang a striped awning where the houses hang curtains; each stall has its own colour.
    if (d === 1) { if (!won) awning(x, wx, n, won); }
    else if (kind < 2) [[wx, 1], [wx + WW, -1]].forEach(([e, s]) => { const z = kind ? 0.62 : 1; for (let i = 0; i < 4; i++) { x.fillStyle = drape[i % 2]; x.beginPath(); x.moveTo(e + s * i * 9 * z, WY); x.lineTo(e + s * (i + 1) * 9.5 * z, WY); x.bezierCurveTo(e + s * (i + 1) * 9.5 * z, WY + 110, e + s * (i * 5 + 9) * z, WY + 170, e + s * (i * 6 + 7) * z, WY + WH); x.lineTo(e + s * i * 5 * z, WY + WH); x.closePath(); x.fill(); } });
    else for (let i = 0; i < 5; i++) { x.fillStyle = drape[i % 2]; x.fillRect(wx, WY + i * 9, WW, 9.4); }
    x.restore(); x.fillStyle = won ? "#24142a" : "#0a1830"; if (d !== 1) x.fillRect(wx, WY + 42, WW, 4.5); if (d !== 1 && kind < 2) [1 / 3, 2 / 3].forEach(u => x.fillRect(wx + WW * u - 1.6, WY, 3.2, 43));
    x.fillStyle = won ? "#9a6759" : "#2b4c6f"; x.fillRect(wx - 28, WY + WH + 2, WW + 56, 14); x.fillStyle = won ? "#4c2d3e" : "#12253f"; x.fillRect(wx - 22, WY + WH + 16, WW + 44, 6); x.fillStyle = won ? "rgba(255,214,150,.75)" : "rgba(170,205,228,.4)"; x.fillRect(wx - 28, WY + WH + 2, WW + 56, 1.4);
    // On the sill: herbs, a cat, or a jar.
    const pot = won ? "#5a3040" : "#152a47", leaf = won ? "#3b2636" : "#0f2039", thing = n % 3, by = WY + WH; x.fillStyle = pot;
    if (act && act.bare) { /* the sill is theirs */ } else if (thing === 1) { x.fillRect(wx + 4, by - 14, 30, 16); x.strokeStyle = leaf; x.lineWidth = 1.6; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(wx + 8 + i * 2.8, by - 13); x.quadraticCurveTo(wx + 6 + i * 3, by - 30, wx - 2 + i * 5.2, by - 30 - r() * 16); x.stroke(); } }
    else if (thing === 2) x.drawImage(L.melt(70, 60, q * 1.2, 1.2, won ? leaf : "#1f3d60", g => { P(g, c => { c.moveTo(14, 60); c.bezierCurveTo(8, 38, 18, 26, 30, 24); c.lineTo(44, 60); }); oval(g, 34, 20, 9.5, 8.6); P(g, c => { c.moveTo(26, 16); c.lineTo(27, 5); c.lineTo(34, 12); c.lineTo(41, 6); c.lineTo(42, 17); }); L.limb(g, [[16, 55, 3.4], [6, 54, 3], [3, 47, 2.6], [7, 41, 2.2]]); }), wx - 10, by - 57, 70, 60);
    else { x.beginPath(); L.box(x, wx + 8, by - 24, 20, 26, 4); x.fill(); x.strokeStyle = leaf; x.lineWidth = 1.5; for (const [a, h] of [[-9, 30], [0, 40], [9, 32]]) { x.beginPath(); x.moveTo(wx + 18, by - 22); x.quadraticCurveTo(wx + 18 + a * 0.3, by - 22 - h * 0.6, wx + 18 + a, by - 22 - h); x.stroke(); x.fillStyle = won ? "#c9665a" : "#27476b"; oval(x, wx + 18 + a, by - 24 - h, 4.6, 4.2); } }
    L.grain(x, 0, 0, 0.09); const c = won ? "20,16,38" : "8,18,38"; y.fillStyle = lg(y, 0, 560, 0, REF, [[0, `rgba(${c},0)`], [0.4, `rgba(${c},.84)`], [1, `rgb(${c})`]]); y.fillRect(0, 560, w, REF); let aw = null; if (won && d === 1) { const [c, z] = layer(w, q); z.beginPath(); z.rect(wx, WY, WW, WH); z.clip(); awning(z, wx, n, won); aw = c; }
    return { b, front, wx, aw };
  }
  function drawWindow(x, W, H, o) {
    const { k, w } = fit(W, H), q = Math.min(3, (x.getTransform().a || 1) * k), S = scene(x.canvas, ["window", Math.round(w), o.n, o.won, q.toFixed(2)].join(), () => windowSet(w, o.n, o.won, q)), t = o.t || 0; x.save(); x.scale(k, k); put(x, S.b, w);
    const act = o.won && WELCOME[o.n]; if (act) { x.save(); x.beginPath(); const cut = S.aw ? 0 : 46; x.rect(S.wx, WY + cut, WW, WH - cut); x.clip(); act.draw(x, S.wx, WY + WH, t, o.calm ? 0 : 1); x.restore(); if (S.aw) put(x, S.aw, w); if (act.over) act.over(x, S.wx, WY + WH, t, o.calm ? 0 : 1); }
    if (o.won) { const mode = act ? act.hero : "kneel", sit = mode === "sit", z = 2.45, c = S.wx + WW - (sit ? 42 : 16), y = WY + WH + 2, hy = y - (sit ? 3.4 : 15.4) * z, now = performance.now() / 1000; if (!S.me) S.me = HERO.make(); HERO.step(S.me, S.was ? now - S.was : 0, { mode, t, wind: 0.5, calm: o.calm }); S.was = now; const [gx, gy] = HERO.place(S.me, c, hy, z, 0, true).lamp, br = o.calm ? 1 : 0.95 + 0.05 * Math.sin(t * 1.7); shine(x, gx, gy, 210, "255,196,120", 0.55 * br); shine(x, gx, gy, 60, "255,236,190", 0.5 * br);
      HERO.draw(x, S.me, c, hy, z, 0, true, { tail: 1 }); }
    put(x, S.front, w); x.restore();
  }

  // ---------- The constellation: your real route, hung along a gentle curve that ends at their window ----------
  function skyPoints(pts, w, top = 150) {   // top: how far down the words reach
    const e = [w - 131, 556], S = [[52, 372], [w * 0.24, 262], [w * 0.56, 186], [w - 50, 250], [w - 74, 400], e], ys = pts.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), mid = (lo + hi) / 2, x0 = pts[0].x, x1 = pts[pts.length - 1].x, amp = 34 / Math.max(6, (hi - lo) / 2);
    const at = u => { const m = S.length - 1, v = clamp(u) * m, i = Math.min(m - 1, Math.floor(v)), f = v - i, g = j => S[clamp(j, 0, m)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f)); };
    const keep = Math.max(1, Math.ceil(pts.length / 11)), out = pts.map((p, i) => { const u = (p.x - x0) / Math.max(1, x1 - x0) * 0.93, a = at(u), b = at(u + 0.01), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = (p.y - mid) * amp; return [clamp(a[0] + (b[1] - a[1]) / l * h, 16, w - 16), clamp(a[1] - (b[0] - a[0]) / l * h, 150, 540), i % keep ? 0 : p.gold ? 1.8 : 0.95 + ((p.x * 7.3) % 1) * 0.6]; });
    if (top > 150) { const y0 = Math.min(...out.map(p => p[1])), k = (e[1] - Math.max(y0, top)) / (e[1] - y0); for (const p of out) p[1] = e[1] - (e[1] - p[1]) * k; }
    out.push([...e, 1]); return out;
  }
  function skySet(w, n, pts, q, top) {
    const [b, x] = layer(w, q), d = n ? Math.min(5, Math.floor((n - 1) / 10)) : 0; put(x, L.still(w, true, d, q, [90, 140, 190], [0, 1, 2], { clear: [290, 50, 135] }), w);
    x.fillStyle = lg(x, 0, 0, 0, REF * 0.62, [[0, "#0c1430"], [0.55, "rgba(24,24,58,.85)"], [1, "rgba(74,47,82,0)"]]); x.fillRect(0, 0, w, REF * 0.62);
    const r = seeded(77); for (let i = 0; i < 150 * w / 393; i++) { const y = r() * REF * 0.5, a = (0.1 + 0.5 * r()) * (1 - y / (REF * 0.52)), sx = r() * w, sr = 0.3 + r() * 0.7; if (sx < 290 && y > 50 && y < 135) continue; x.fillStyle = `rgba(230,236,255,${a})`; x.beginPath(); x.arc(sx, y, sr, 0, 7); x.fill(); }
    const A = skyPoints(pts, w, top), e = A[A.length - 1]; x.save(); x.globalCompositeOperation = "multiply"; x.fillStyle = lg(x, 0, 520, 0, 720, [[0, "#8a5468"], [1, "rgba(200,150,150,0)"]]); x.fillRect(e[0] - 21, 525, 42, 195); x.restore();
    x.save(); x.shadowColor = "rgba(255,196,120,.9)"; x.shadowBlur = 7 * q; x.strokeStyle = "rgba(255,226,176,.85)"; x.lineWidth = 1.15; x.beginPath(); A.forEach((p, i) => i ? x.quadraticCurveTo((p[0] + A[i - 1][0]) / 2, (p[1] + A[i - 1][1]) / 2 + Math.min(26, Math.hypot(p[0] - A[i - 1][0], p[1] - A[i - 1][1]) * 0.24), p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.restore();
    A.forEach((p, i) => { if (i === A.length - 1) return; if (!p[2]) { x.fillStyle = "rgba(255,236,200,.7)"; x.beginPath(); x.arc(p[0], p[1], 1, 0, 7); x.fill(); return; } shine(x, p[0], p[1], 20 * p[2], "255,196,120", 0.5); x.fillStyle = "#FFF4DC"; x.beginPath(); x.arc(p[0], p[1], 2.3 * p[2], 0, 7); x.fill(); });
    x.fillStyle = "#FFF6DE"; x.fillRect(e[0] - 3.4, e[1] - 5, 6.8, 10); shine(x, e[0], e[1], 70, "255,226,170", 0.75);
    x.fillStyle = lg(x, 0, 600, 0, REF, [[0, "rgba(36,18,40,0)"], [0.5, "rgba(36,18,40,.72)"], [1, "#1c1026"]]); x.fillRect(0, 600, w, REF); L.grain(x, 0, 0, 0.09); return { b, A };
  }
  function drawSky(x, W, H, o) { const { k, w } = fit(W, H), q = Math.min(3, (x.getTransform().a || 1) * k), S = scene(x.canvas, ["sky", Math.round(w), o.n, o.pts.length, o.pts[0].x, q.toFixed(2)].join(), () => skySet(w, o.n, o.pts, q, Math.min(330, 176 / k))), t = o.t || 0; x.save(); x.scale(k, k); put(x, S.b, w); if (!o.calm) S.A.forEach((p, i) => p[2] && shine(x, p[0], p[1], 20 * p[2], "255,230,180", 0.3 * Math.max(0, Math.sin(t * 1.4 + i * 1.9)))); x.restore(); }
  // The same picture to share, with its words on it.
  function skyCard(pts, n, W, H) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), { k, w } = fit(W, H), S = skySet(w, n, pts, Math.max(1.5, k)); x.scale(k, k); put(x, S.b, w); x.textAlign = "left";
    x.fillStyle = "#FFF3DE"; x.font = L.font(38, 300); x.fillText(n == null ? "One night shift" : `The way to ${midName(stagePerson(n)[0])}`, 32, 92, w - 64); x.fillStyle = "rgba(226,226,246,.85)"; x.font = L.font(18); x.fillText(count(pts.length), 32, 120);
    x.fillStyle = "#FFF3DE"; x.font = L.font(26, 300); x.fillText("Lumen Rush", 32, 800); return c;
  }
  // A district seen for the first time.
  function drawCity(x, W, H, o) { const { k, w } = fit(W, H), q = Math.min(2, (x.getTransform().a || 1) * k), S = scene(x.canvas, ["city", Math.round(w), o.d, o.warm, q.toFixed(2)].join(), () => { const b = L.still(w, !!o.warm, o.d, q, [0, 0, 20], [0, 1, 2], {}), y = b.getContext("2d"), c = o.warm ? "36,18,40" : "8,18,38"; y.fillStyle = lg(y, 0, 500, 0, REF, [[0, `rgba(${c},0)`], [0.45, `rgba(${c},.85)`], [1, `rgb(${c})`]]); y.fillRect(0, 500, w, REF); return { b }; }); x.save(); x.scale(k, k); put(x, S.b, w); x.restore(); }

  // Keeps one canvas sized to the screen and drawn while it is showing.
  function live(c, draw, on) { const t0 = performance.now(); const f = now => { if (!on()) { rest(c); return; } const d = Math.min(2, window.devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (W && H) { const cw = Math.round(W * d), ch = Math.round(H * d); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); try { draw(x, W, H, (now - t0) / 1000); } catch (e) { diag.report(e, "caught"); } } requestAnimationFrame(f); }; f(t0); }
  return { SILL: WY + WH + 16, people, neighbour, thumb, home: drawHome, window: drawWindow, sky: drawSky, skyCard, city: drawCity, live, rest, dark, them, homeLine: home, says, count };
})();
