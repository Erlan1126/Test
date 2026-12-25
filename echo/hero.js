// The lamplighter: one person with real joints, drawn live. Nothing here is a fixed picture: each moment only
// says where the hands, feet, chest and head want to be, and springs carry the body there. The coat, hair and
// lantern are looser springs that follow late, pulled by gravity and by the air going past.
// Units: the hips are at 0,0, up is minus, and she looks to the right. Standing, the soles are at y = HERO.FOOT.
"use strict";

const HERO = (() => {
  const { mix, clamp, ease, lg, shine } = LOOK, FOOT = 28, THIGH = 12.6, SHIN = 12.4, UPPER = 12.4, FORE = 12.6, NECK = 19.4, SHOULDER = 16.4, HEAD = 0.9;
  let C = {}, SKIN = ["#c4835f", "#f6c69a", "#84504c"], COAT = ["#efe0c6", "#fffaee", "#a994a2"], SEAM = "rgba(112,82,104,.5)"; const PATHS = {}, D = s => PATHS[s] || (PATHS[s] = new Path2D(s));

  // ---------- Where each moment wants the body to be ----------
  // lean: chest forward; look: head tilt; g: the hand on the line; l: the hand with the lantern; n, f: near and far
  // ankle; tn, tf: how far each toe points down; dy: the whole body lower; open: the near hand is open;
  // eb: which way the near elbow bends (-1 back, 1 down); bend: the back itself, curled forward (plus) or arched open (minus).
  const base = { lean: 0.12, bend: 0, look: 0.05, gx: 9, gy: -42, lx: 15.5, ly: -13.5, nx: 1, ny: 23, fx: -4, fy: 23, tn: 0, tf: 0, dy: 0, open: 0, seat: 0, eb: 1 };
  const lerp = (a, b, k) => { const o = {}; for (const i in base) o[i] = mix(a[i] ?? base[i], b[i] ?? base[i], k); return o; };
  // On the line: arched with the legs left behind, then the kick through the bottom, then long and open at the front.
  const ARCH = { eb: -1, lean: 0.34, bend: -0.6, look: -0.02, lx: 15, ly: -17, nx: -5, ny: 23.4, fx: -16, fy: 17.4, tn: 1, tf: 1.45 };
  const PIKE = { eb: -1, lean: 0.06, bend: 0.5, look: 0.05, lx: 15.5, ly: -9, nx: 15.6, ny: 14.4, fx: 7.6, fy: 21.4, tn: 0.1, tf: 0.5 };
  const FLOAT = { eb: -1, lean: -0.12, bend: -0.4, look: -0.14, lx: 17, ly: -17, nx: 20, ny: 12.4, fx: 13.4, fy: 18.8, tn: 0.35, tf: 0.75 };
  const BACK_ = { eb: -1, lean: 0.12, bend: 0.3, look: 0.1, lx: 14.5, ly: -10, nx: 11, ny: 18.6, fx: 1.5, fy: 21, tn: 0.4, tf: 0.8 };
  // Her weight comes onto the arm: everything is pulled long. Then it lets go of her a little and the knees come up.
  const HANG = { eb: -1, lean: 0.1, bend: -0.12, look: 0.3, lx: 9.5, ly: 1.5, nx: 1.4, ny: 25, fx: -3.4, fy: 24.6, tn: 1.1, tf: 1.3, dy: 3.4 };
  const TUCK = { eb: -1, lean: 0.16, bend: 0.62, look: 0.12, lx: 13, ly: -8, nx: 11.6, ny: 10.6, fx: 3.4, fy: 15.6, tn: 0.5, tf: 1 };
  const THROW = { eb: -1, lean: 0.42, bend: 0.22, look: -0.3, lx: 9, ly: -4, nx: 11, ny: 18.4, fx: -16, fy: 17, tn: 0.2, tf: 1.3 };
  const RISE = { lean: 0.16, bend: -0.55, look: -0.26, gx: -15, gy: -27, lx: 17, ly: -14, nx: 8.6, ny: 19.4, fx: -15, fy: 18.6, tn: 0.7, tf: 1.3, open: 1 };
  const TOP = { lean: 0.26, bend: 0.4, look: 0.1, gx: -13, gy: -20, lx: 17, ly: -12, nx: 11.4, ny: 12, fx: -2.6, fy: 14.6, tn: 0.4, tf: 1.1, open: 1 };
  const DROP = { lean: 0.42, bend: -0.55, look: 0.02, gx: -17, gy: -27, lx: 21, ly: -22, eb: -0.5, nx: 3, ny: 18.4, fx: -14, fy: 12.6, tn: 0.9, tf: 1.6, open: 1 };
  // The spine, a true arc: a point u up the back and f in front of it.
  const spine = p => { const k = (p.bend || 0) / 19, a0 = p.lean - (p.bend || 0) * 0.35, s0 = Math.sin(a0), c0 = Math.cos(a0); return (u, f) => { const a = a0 + k * u, S = Math.sin(a), K = Math.cos(a); return Math.abs(k) < 1e-4 ? [s0 * u + c0 * f, -c0 * u + s0 * f] : [(c0 - K) / k + K * f, (s0 - S) / k + S * f]; }; };
  const WANT = {
    swing: o => {
      // Where she is on the arc, a little ahead of itself with speed; the far leg comes after the near one.
      const w = clamp(o.w || 0, -3, 3), at = q => q < 0.5 ? lerp(ARCH, PIKE, ease(q / 0.5)) : lerp(PIKE, FLOAT, ease((q - 0.5) / 0.5)), q = 0.42 - o.angle / 1.2 + 0.1 * w; let p = at(q); const f = at(q - 0.2); p.fx = f.fx; p.fy = f.fy; p.tf = f.tf;
      const bk = ease((-w - 0.15) / 0.9); if (bk) p = lerp(p, BACK_, bk * 0.8); if (o.free) p = lerp(p, THROW, o.free);
      const st = o.st || 0, tk = (o.tk || 0) * (1 - st); if (tk) p = lerp(p, TUCK, tk * 0.8); if (st) p = lerp(p, HANG, st);
      if (!o.calm) { const a = o.t * 3.1; p.nx += 1.9 * Math.sin(a); p.ny -= 0.9 * Math.cos(a); p.fx += 1.7 * Math.sin(a + 2.2); p.bend += 0.05 * Math.sin(a * 0.7); } if (o.reel) { p.nx += 1.4; p.ny -= 1.6; }
      // The arm always points straight at the lantern, even when the body has swung up beside or above it.
      // Throwing the line: the arm goes back first, whips over past the lantern, and settles onto the rope.
      const th = o.calm ? 1 : o.th, off = th < 0.045 ? -1.15 : th < 0.13 ? mix(-1.15, 0.5, ease((th - 0.045) / 0.075)) : 0.5 * (1 - ease((th - 0.13) / 0.2)); p.lean += th < 0.045 ? -0.2 : th < 0.2 ? 0.16 : 0;
      const d = clamp(o.angle - o.rot, -2.6, 2.6) + off, l = mix(23.6, 25.6, st) - (th < 0.06 ? 5 : 0), h = spine(p)(SHOULDER, -0.4); p.gx = h[0] + Math.sin(d) * l; p.gy = h[1] - Math.cos(d) * l; p.open = 0; return p; },
    // In the air nothing is still: thrown open by the swing, gathered at the top, then long and flat into the fall, arms
    // and legs working. With a lantern in reach the free hand whirls the line, ready to throw it.
    fly: o => { const q = ease(0.5 - o.vy / 24), top = (1 - ease(Math.abs(o.vy + 2) / 9)) * ease((o.air || 0) / 0.25), k = o.calm ? 0.4 : 1, a = (o.air || 0) * 9; let p = lerp(lerp(RISE, DROP, q), TOP, top * 0.85); const m = k * (0.45 + 0.55 * clamp(-o.vy / 12)) * ease((o.air || 0) / 0.18);
      p.nx += 5.2 * Math.sin(a) * m; p.ny -= 3.4 * Math.max(0, Math.cos(a)) * m; p.fx -= 5.2 * Math.sin(a) * m; p.fy -= 3.4 * Math.max(0, -Math.cos(a)) * m; p.gx += 5 * Math.cos(a * 0.8) * m; p.gy += 5 * Math.sin(a * 0.8) * m; p.lean += 0.07 * Math.sin(a * 0.5) * m; p.bend += 0.12 * Math.sin(a * 0.5 + 1) * m;
      const f = o.fling || 0; if (f) { p.lean -= 0.42 * f; p.bend -= 0.4 * f; p.look -= 0.16 * f; p.nx += 11 * f; p.ny -= 5 * f; p.fx += 21 * f; p.fy += 1 * f; p.gx -= 4 * f; p.gy -= 14 * f; p.lx += 4 * f; p.ly -= 7 * f; }
      const r = (o.reach || 0) * ease(((o.air || 0) - 0.2) / 0.2); if (r) { const to = o.aim - o.rot, d = clamp(to, -0.62, 0.62), h = spine(p)(SHOULDER, -0.4), c = o.t * 14, X = o.still ? h[0] + Math.sin(d) * 23 : h[0] - 3 + Math.sin(d) * 8 + 7 * Math.cos(c), Y = o.still ? h[1] - Math.cos(d) * 23 : h[1] - 20 - 3 * Math.sin(c); p.gx = mix(p.gx, X, r); p.gy = mix(p.gy, Y, r); p.look = mix(p.look, clamp((to - 1.5) * 0.45, -0.5, 0.1), r * 0.8); p.eb = mix(p.eb, -1, r); p.open = mix(p.open, 0, r); }
      return p; },
    // A hard landing goes into a roll: down over the front foot, round as a ball (drawBall), and up again off one foot.
    roll: o => o.up ? { lean: 0.95, look: -0.1, gx: 10, gy: 2, lx: 17, ly: -7, nx: 11, ny: 23, fx: -13, fy: 20.5, tn: 0, tf: 1, dy: 11, eb: 1 } : { lean: 1.15, look: 0.35, gx: 17, gy: 6, lx: 9, ly: -3, nx: 8, ny: 22.6, fx: -8, fy: 21, tn: 0, tf: 0.9, dy: 10, eb: 1, open: 1 },
    // Standing still on a roof: she shifts her weight, and holds the light up to look for the next lantern.
    stand: o => ({ lean: 0.04 + 0.015 * Math.sin(o.t * 1.7), look: -0.12 + 0.08 * Math.sin(o.t * 0.9), gx: 3 + 0.4 * Math.sin(o.t * 1.7), gy: 7, lx: 18, ly: -20 - 0.5 * Math.sin(o.t * 1.7), nx: 4, ny: 23.2, fx: -3.6, fy: 23.2, dy: 0.25 * Math.sin(o.t * 1.7), eb: 0.6 }),
    run: o => { if (o.vx < 6) { const k = ease(o.vx / 6); if (k < 0.02) return WANT.stand(o); return lerp(WANT.stand(o), WANT.run({ ...o, vx: 9 }), k); }
      // One foot pushes along the roof while the other is carried forward.
      const leg = p => { const u = ((p / (Math.PI * 2)) % 1 + 1) % 1; if (u < 0.42) { const k = u / 0.42; return [mix(13.4, -14, k), 22.8 - Math.max(0, k - 0.8) * 9, mix(-0.3, 0.8, k * k)]; } const k = (u - 0.42) / 0.58; return [mix(-14, 13.4, ease(k)), 22.8 - 1.8 * (1 - k) - Math.sin(k * Math.PI) * 12.5, mix(0.8, -0.3, k) + Math.sin(k * Math.PI) * 0.75]; };
      const a = leg(o.ph), b = leg(o.ph + Math.PI), s = Math.sin(o.ph + 0.6);
      return { lean: 0.33, look: 0.02, gx: 0.5 - s * 10.5, gy: -1.4 - Math.abs(s) * 2.4 + s * 3.4, lx: 18.6 + s * 1.4, ly: -14.6 - s * 1.2, nx: a[0], ny: a[1], tn: a[2], fx: b[0], fy: b[1], tf: b[2], dy: 3 - 2.6 * Math.abs(Math.sin(o.ph + 0.3)) };
    },
    wave: o => ({ lean: 0.03, look: -0.08 + 0.05 * Math.sin(o.t * 1.6), gx: 15.6 + 3.6 * Math.sin(o.t * 6.4), gy: -31 + 1.6 * Math.abs(Math.sin(o.t * 6.4)), lx: 11.4, ly: -3.6, nx: 3.4, ny: 23.2, fx: -3.4, fy: 23.2, dy: 0.25 * Math.sin(o.t * 3.2), open: 1 }),
    // Round a lamp post: one hand on it, leaning out, the outside leg flying.
    pole: o => ({ lean: -0.3, look: 0.18, gx: 13.4, gy: -25, lx: -14, ly: -20, nx: 8.5, ny: 19, fx: -13, fy: 17, tn: 0.6, tf: 1.1, eb: -1 }),
    // On the roof at home: the legs swing, she looks up, at the dark window, and holds the light out to it.
    sit: o => {
      const t = o.t, c = t % 19, seen = (a, b) => ease((c - a) / 0.9) * (1 - ease((c - b) / 1.1)), up = seen(4, 7.4), out = seen(9.5, 13.6), down = seen(15.4, 17.6), sw = 0.65 + 0.35 * Math.sin(t * 0.31);
      return { lean: -0.1 + 0.02 * Math.sin(t * 1.5) + 0.13 * out - 0.07 * up, look: 0.1 - 0.42 * up + 0.34 * down - 0.06 * out, gx: -17.2, gy: 0.6, eb: 0.35, open: 1, lx: 14.6 + 6.2 * out + 0.4 * Math.sin(t * 1.5), ly: -11.4 - 9.4 * out - 0.3 * Math.sin(t * 1.5),
        nx: 13.6 + 3.2 * sw * Math.sin(t * 1.35), ny: 12.4, fx: 9.6 + 3 * sw * Math.sin(t * 1.35 + 2.5), fy: 13, tn: 0.25 + 0.2 * Math.sin(t * 1.35 - 0.7), tf: 0.3 + 0.2 * Math.sin(t * 1.35 + 1.8), seat: 1 };
    },
    // On the sill of a window that has just lit up.
    kneel: o => ({ lean: 0.16 + 0.015 * Math.sin(o.t * 1.6), look: 0.02 + 0.05 * Math.sin(o.t * 0.8), gx: 8.4, gy: -2.8, open: 1, lx: 20.4 + 0.5 * Math.sin(o.t * 0.9), ly: -27 - 0.6 * Math.sin(o.t * 1.6), nx: -11, ny: 8, fx: 12.6, fy: 10.6, tn: 1.2, tf: 0 }),
  };

  // ---------- Springs ----------
  function spring(s, k, to, w, z, dt) { const v = s.v[k] || 0, a = (to - s.p[k]) * w * w - 2 * z * w * v; s.v[k] = v + a * dt; s.p[k] += s.v[k] * dt; }
  function make() { return { p: null, load: 1, tk: 0, w: 0, v: {}, ph: 0, mode: "", hair: [0, 0, 0, 0], hv: [0, 0, 0, 0], tail: [0, 0, 0, 0, 0, 0], tv: [0, 0, 0, 0, 0, 0], blinkAt: 2.2, t: 0 }; }
  // o: { mode, t, vx, vy (metres a second, up is plus), rot, angle, reel, calm }
  function step(S, dt, o) {
    dt = clamp(dt, 0, 0.05); S.t += dt; S.air = o.mode === "fly" ? (S.air || 0) + dt : 0; const vx = o.vx || 0, vy = o.vy || 0, rot = o.rot || 0; S.ph += dt * clamp(vx * 1.05, 5, 16.5);
    // How heavy she is right now (1 = her own weight), and how fast the line turns: that is what bends a hanging body.
    const held = o.mode === "swing"; if (dt > 0.004) { const g = S.pv ? clamp(Math.hypot((vx - S.pv[0]) / dt, (vy - S.pv[1]) / dt + 28) / 28, 0, 5) : 1; S.load += (g - S.load) * (1 - Math.exp(-dt * 16)); S.pv = [vx, vy]; const w = held && S.pa != null ? clamp((S.pa - (o.angle || 0)) / dt, -4, 4) : 0; S.w += (w - S.w) * (1 - Math.exp(-dt * 12)); S.pa = held ? o.angle || 0 : null; }
    const free = held && o.caught === false ? 1 : 0, st = held && !free && !o.calm ? ease((S.load - 1.5) / 2) : 0; S.tk = held ? Math.max(st, S.tk - dt / 0.42) : 0; S.st = st;
    S.th = held ? (S.was === "swing" ? (S.th || 0) + dt : 0) : 0;
    const want = { ...base, ...WANT[o.mode]({ th: S.th, still: o.calm || o.still, w: S.w, st, tk: ease(S.tk) - st, free, t: o.t || 0, vx: Math.abs(vx), vy, angle: o.angle || 0, rot, reel: o.reel, ph: S.ph, air: S.air, calm: o.calm, up: o.up, fling: ease(S.fl || 0) * clamp(Math.hypot(vx, vy) / 24, 0.4, 1), reach: S.re, aim: o.aim || 0 }) };
    // A near miss: she pulls in, knees up and the light against her, then opens out again.
    const fl = o.calm ? 0 : o.flinch || 0; if (fl && o.mode !== "run") { want.ny = mix(want.ny, 7, fl); want.fy = mix(want.fy, 9, fl); want.nx = mix(want.nx, 7, fl); want.fx = mix(want.fx, 2, fl); want.lean += 0.5 * fl; want.look = mix(want.look, 0.5, fl); want.lx = mix(want.lx, 11, fl); want.ly = mix(want.ly, -5, fl); if (o.mode === "fly") { want.gx = mix(want.gx, 9, fl); want.gy = mix(want.gy, -25, fl); } }
    if (!S.p) { S.p = { ...want, hemF: 0.2, hemB: -0.35, lamp: 0 }; for (const k in S.p) S.v[k] = 0; }
    const landed = (o.mode === "run" || o.mode === "roll") && (S.mode === "fly" || S.mode === "swing"); const fall = Math.max(clamp(-(S.vy || 0), 0, 26), clamp(-vy, 0, 26)); if (landed) { S.v.dy = 60 + 9.5 * fall; S.v.lean += 1.6 + fall * 0.12; S.v.lamp += 3 + fall * 0.25; S.v.look += fall * 0.12; } S.vy = vy; if (o.mode === "fly" && S.mode === "swing") S.fl = 1; S.fl = o.mode === "fly" ? Math.max(0, (S.fl || 0) - dt / 0.4) : 0; S.mode = o.mode;
    S.re = o.mode === "fly" ? (S.re || 0) + ((o.near ? 1 : 0) - (S.re || 0)) * Math.min(1, dt * 14) : 0;
    if (o.mode === "swing" && S.was !== "swing") { S.v.gx *= 0.3; S.v.gy *= 0.3; } if (o.mode === "fly" && S.was === "swing") { S.p.open = 1; S.v.open = 0; }   // letting go: the hand is open at once
    S.was = o.mode; S.ball = o.ball || null; if (S.ball) { S.p = { ...S.p, ...base, ...WANT.roll({ up: 1 }) }; for (const k in base) S.v[k] = 0; }   // she comes out of the ball already on one foot
    if (o.mode === "swing") { S.p.open = 0; S.v.open = 0; }   // a hand on the line is a closed hand, from the first moment
    // The air: gravity and the wind of moving, as seen from the tilted body.
    const wx = -vx * 0.05, wy = 1 + vy * 0.03, an = Math.atan2(wx, Math.max(0.12, wy)), air = an + rot, gust = o.calm ? 0 : Math.sin(S.t * 2.1) * 0.05 + Math.sin(S.t * 5.3) * 0.02 + Math.sin(S.t * 13) * 0.045 * clamp(Math.hypot(vx, vy) / 20);
    const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const w = o.mode === "run" ? 34 : o.mode === "roll" ? 48 : fl > 0.3 ? 24 : held ? 15 : o.mode === "fly" ? 12 : 9;
      for (const k in base) spring(S, k, want[k], k === "gx" || k === "gy" ? held ? S.th < 0.2 ? 58 : 40 : 24 : k === "fx" || k === "fy" ? w * 0.82 : k === "dy" ? 19 : k === "look" ? 7 : k === "lean" ? o.mode === "roll" ? 40 : Math.min(w, 13) : w, k === "dy" ? 0.55 : k === "gx" || k === "gy" ? 0.82 : held || o.mode === "fly" ? 0.6 : 0.82, h);
      const j = joints(S.p), th = [j.kn, j.kf].map(k => Math.atan2(k[0], Math.max(0.01, k[1]))), hi = Math.max(...th), lo = Math.min(...th), seat = S.p.seat;
      spring(S, "hemF", Math.max(0.16 + air * 0.3, hi * mix(o.mode === "run" ? 0.86 : 0.6, 0.98, seat) + 0.04) + gust, 12, 0.42, h); spring(S, "hemB", mix(Math.min(-0.24 + air * 0.4, lo * 0.7 - 0.12), -1.25, seat) + gust * (1 - seat) * 1.6, 10, 0.4, h);
      spring(S, "lamp", clamp(an * 0.55 + (o.calm ? 0 : Math.sin(S.t * 1.7) * 0.05), -0.9, 0.9), 7.5, 0.16, h);
      for (const [A, V, w0, sag] of [[S.hair, S.hv, 15, 0.35], [S.tail, S.tv, 13, 0.55]]) for (let q = 0; q < A.length; q++) { const wind = (o.wind ?? 0.3) * (o.calm ? 1 : 1 + 0.4 * Math.sin(S.t * 1.1) * Math.sin(S.t * 0.43)), a0 = Math.atan2(wx - wind, sag * (vx > 3 ? 0.5 : 1) + vy * 0.03), wave = o.calm ? 0 : Math.sin(S.t * (3 + clamp(vx / 12) * 6) - q * 1.15) * (0.1 + q * 0.045), to = mix(q ? A[q - 1] : a0, a0, 0.45) + wave; V[q] += ((to - A[q]) * w0 * w0 - 2 * 0.5 * w0 * V[q]) * h; A[q] += V[q] * h; }
    }
    if (S.t > S.blinkAt + 0.14) S.blinkAt = S.t + 1.8 + 3.4 * ((S.t * 7.13) % 1);
    return S;
  }

  // ---------- Joints ----------
  // Two bones from a to b; side says which way the middle joint bends. A hand on the line never lets go: the arm gives a little.
  function bones(a, b, l1, l2, side, give) {
    let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.01; const m = (l1 + l2) * 0.995; if (d > m) { if (give) { const k = d / m; l1 *= k; l2 *= k; } else { dx *= m / d; dy *= m / d; d = m; b = [a[0] + dx, a[1] + dy]; } }
    const u = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - u * u)) * side; return [[a[0] + dx / d * u - dy / d * h, a[1] + dy / d * u + dx / d * h], b];
  }
  function joints(p) {
    const on = spine(p), sn = on(SHOULDER, -0.4), sf = on(SHOULDER, 1.6), d = p.dy;
    const [kn, an] = bones([0.4, 0.6], [p.nx, p.ny - d], THIGH, SHIN, -1), [kf, af] = bones([-0.8, 0.6], [p.fx, p.fy - d], THIGH, SHIN, -1), [en, hn] = bones(sn, [p.gx, p.gy - (p.gy < -30 && !p.open ? 0 : d * 0.3)], UPPER, FORE + 1.6, p.eb, true), [ef, hf] = bones(sf, [p.lx, p.ly], 10.4, 10.6, 1);
    return { on, sn, sf, kn, an, kf, af, en, hn, ef, hf, neck: on(NECK, 0.4) };
  }

  // ---------- Drawing ----------
  const curve = (P, n = 9) => { const g = i => P[clamp(i, 0, P.length - 1)], o = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n + (i === P.length - 2 ? 1 : 0); k++) { const u = k / n, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), v = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); o.push([v(0), v(1), mix(b[2], c[2], u)]); } return o; };
  let LX = 17, LY = -6;   // where the light is, for every edge it touches
  const lit = (x, c) => { const l = Math.hypot(LX, LY + 6) || 1, ux = LX / l, uy = (LY + 6) / l; return lg(x, ux * 17, -8 + uy * 17 - 5, -ux * 15, -8 - uy * 15 + 7, [[0, c[1]], [0.42, c[0]], [1, c[2]]]); };
  // A limb or a ribbon through [x, y, half width] points, with a thin warm edge on the side of the light.
  function tube(x, P, fill, rim, cap = true) {
    const C = curve(P), n = C.length, A = [], B = []; for (let i = 0; i < n; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, r = C[i][2]; A.push([C[i][0] + nx * r, C[i][1] + ny * r, nx, ny]); B.push([C[i][0] - nx * r, C[i][1] - ny * r, -nx, -ny]); }
    x.fillStyle = fill; x.beginPath(); A.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); for (let i = n - 1; i >= 0; i--) x.lineTo(B[i][0], B[i][1]); x.closePath(); x.fill();
    x.beginPath(); for (const p of cap ? P : [P[0]]) { x.moveTo(p[0] + p[2] * 0.985, p[1]); x.arc(p[0], p[1], p[2] * 0.985, 0, 7); } x.fill();
    if (rim && !LOOK.printing) { x.strokeStyle = rim; x.lineWidth = 0.5; x.lineCap = "round"; x.beginPath(); for (const E of [A, B]) { let on = false; for (const p of E) { const ok = p[2] * (LX - p[0]) + p[3] * (LY - p[1]) > 6; if (ok) { on ? x.lineTo(p[0] - p[2] * 0.25, p[1] - p[3] * 0.25) : x.moveTo(p[0] - p[2] * 0.25, p[1] - p[3] * 0.25); } on = ok; } } x.stroke(); }
  }
  const put = (x, X, Y, a, f, k = 1) => { x.save(); x.translate(X, Y); x.rotate(a); if (k !== 1) x.scale(k, k); f(x); x.restore(); };
  const BOOT = D("M-2 -5.4 L2 -5.4 C2.1 -3.4 1.9 -1.6 2.4 -0.6 C3.4 0.3 5.6 0.6 6.8 1.7 C7.4 2.3 7.5 3 7.2 3.5 L-2.3 3.5 C-2.7 2.4 -2.4 1 -2.2 -0.4 Z"), SOLE = D("M-2.4 3.2 H7.3 C7.5 3.9 7.2 4.3 6.6 4.3 H1.4 L1 3.9 H0.6 L0.4 5 H-2.4 Z"), CUFF = D("M-2.3 -5.7 H2.3 V-4.5 H-2.3 Z"), BRIM = D("M2 -5.2 C2.1 -3.4 1.9 -1.6 2.4 -0.6 C3.4 0.3 5.6 0.6 6.8 1.7");
  const boot = (x, a, ang, far) => put(x, a[0], a[1], ang, x => { x.translate(0, 0.65); x.scale(0.86, 0.86); x.fillStyle = far ? "#573440" : lg(x, 4, -5, -3, 4, [[0, "#8d5749"], [1, "#4a2c37"]]); x.fill(BOOT); x.fillStyle = "#2a1a2a"; x.fill(SOLE); x.fillStyle = far ? "#8a5a50" : "#b57a58"; x.fill(CUFF); if (!LOOK.printing) { x.strokeStyle = far ? "rgba(240,168,112,.4)" : "rgba(240,168,112,.8)"; x.lineWidth = 0.45; x.stroke(BRIM); } });
  const FIST = D("M-2.5 3 C-3 1.2 -2.8 -1 -1.8 -2.1 C-0.8 -3 0.9 -3 1.9 -2.4 C2.6 -2 2.7 -1.3 2.3 -0.9 C2.8 -0.6 2.8 0.1 2.3 0.4 C2.7 0.8 2.6 1.5 2 1.7 C2.2 2.2 1.9 2.8 1.2 2.9 C0.4 3.2 -0.2 3.7 -0.8 4.2 Z"), KNUCKLE = D("M2.2 -0.9 L0.5 -0.8 M2.2 0.4 L0.5 0.5 M1.9 1.7 L0.5 1.8"), THUMB = D("M-2.4 1 C-1.8 -0.2 -0.6 -1 0.5 -1.2 C1.1 -1.2 1.3 -0.6 0.8 -0.2 C0 0.3 -0.5 1 -0.8 2 Z");
  const PALM = D("M-1.5 1 C-2 -0.6 -1.9 -2.4 -1.6 -4 C-1.7 -5.6 -1.8 -6.4 -1.7 -7 C-1.4 -7.6 -0.8 -7.4 -0.7 -6.8 L-0.5 -4.8 L-0.2 -7.6 C0 -8.3 0.7 -8.2 0.7 -7.5 L0.6 -4.8 L1.4 -7.1 C1.7 -7.7 2.3 -7.4 2.2 -6.8 L1.6 -4.4 L2.7 -5.8 C3.1 -6.2 3.6 -5.8 3.3 -5.3 L2.2 -2.8 C2 -1.2 1.8 0 1.4 1 Z M-1.5 -1 C-2.4 -1.8 -3 -2.8 -3.4 -3.8 C-3.6 -4.4 -3 -4.7 -2.6 -4.2 L-1.4 -2.8 Z");
  const HOLD = D("M-0.2 -1.4 C0.6 -2.4 2.2 -2.8 3.4 -2.2 C4.2 -1.7 4.4 -0.8 4 -0.1 C4 0.7 3.4 1.2 2.6 1.2 C1.6 1.3 0.6 1 -0.2 0.8 Z"), HOLDK = D("M1.6 -1.1 L1.5 0.9 M2.8 -1.1 L2.7 0.9");
  // The head, from the bottom of the neck.
  const FACE = D("M-1.6 -1.8 C-2.6 -5.6 -2 -10.6 2.2 -11.4 C4.4 -11.7 5.8 -10.6 6.1 -8.8 C6.2 -8.2 6 -7.9 6.2 -7.5 L7.1 -6.1 C7.3 -5.8 7 -5.5 6.5 -5.5 L6.4 -5 C6.6 -4.7 6.5 -4.5 6.2 -4.4 C6.3 -4 6.2 -3.8 5.9 -3.7 C6 -2.7 5.2 -2 4 -2.2 L1.8 -2.6 L1.6 1.6 L-2.8 1.6 Z");
  const HAIR = D("M5.6 -10.5 C5.8 -12.2 3.8 -13.6 0.8 -13.1 C-3 -12.6 -5.6 -10 -5.2 -6.2 C-5 -4 -4 -2.4 -2.2 -2.2 C-0.6 -2.2 0.2 -3.2 0.4 -4.4 C0.2 -5.2 0.4 -6.2 1.2 -6.4 C2.2 -7 2.2 -8.4 2.4 -9.8 C3.2 -10.8 4.4 -10.9 5.6 -10.5 Z"), LOCK = D("M-3.4 -9.6 C-1.6 -11.6 1 -12.2 3.4 -11.7 M-3.8 -7 C-2.6 -9 -0.8 -10 0.8 -10.2");
  function head(x, S) {
    const shut = S.t > S.blinkAt ? 1 : 0, lx = clamp(-S.p.look * 0.2, -0.05, 0.1); x.fillStyle = lg(x, 7, -3, -3, -9, [[0, SKIN[1]], [0.5, SKIN[0]], [1, SKIN[2]]]); x.fill(C.face || FACE); x.lineCap = "round";
    if (!shut) { x.fillStyle = "#fff1de"; x.fill(D("M4 -7.3 C4.5 -8.3 5.6 -8.4 6 -7.8 C5.9 -6.9 4.8 -6.7 4 -7.3 Z")); x.fillStyle = "#33202e"; x.beginPath(); x.ellipse(5.3 + lx, -7.55 - S.p.look * -0.25, 0.52, 0.66, 0, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(5.5 + lx, -7.82, 0.17, 0, 7); x.fill(); }
    x.strokeStyle = "#33202e"; x.lineWidth = 0.34; x.stroke(shut ? D("M3.9 -7.3 C4.5 -6.8 5.4 -6.8 6 -7.2") : D("M3.7 -7.2 C4.3 -8.3 5.4 -8.5 6.1 -7.9")); x.strokeStyle = C.browC || "#3a2a40"; x.lineWidth = C.browW || 0.42; x.stroke(C.brow || D("M3.3 -9.3 C4 -10.1 5.1 -10.2 5.8 -9.7"));
    x.strokeStyle = "rgba(128,52,56,.85)"; x.lineWidth = 0.32; x.stroke(S.mode === "kneel" || S.mode === "wave" ? SMILE : MOUTH); if (!LOOK.printing) { x.fillStyle = "rgba(240,120,92,.22)"; x.beginPath(); x.ellipse(3.5, -5.5, 1.2, 0.9, 0, 0, 7); x.fill(); }
    x.fillStyle = lg(x, 6, -11, -5, -5, [[0, "#6d4a56"], [0.45, "#2d2440"], [1, "#1b1731"]]); if (C.under) C.under(x, S); if (C.hairFill) x.fillStyle = C.hairFill(x); if (!C.noHair) { x.fill(HAIR); if (!LOOK.printing) { x.strokeStyle = "rgba(255,190,130,.16)"; x.lineWidth = 0.45; x.stroke(LOCK); } } if (C.over) C.over(x, S);
  }
  // The lantern hangs from the hand and swings on its own.
  const SMILE = D("M4.4 -4.9 C4.7 -4.3 5.4 -4.1 6.1 -4.35"), MOUTH = D("M4.7 -4.5 C5.2 -4.35 5.7 -4.35 6.15 -4.45"), GLASS = D("M-1.9 3.7 C-5 5.2 -4.6 9.2 -1.8 10.8 H1.8 C4.6 9.2 5 5.2 1.9 3.7 Z");
  function lantern(x) { shine(x, 0, 7, 17, C.glow || "255,204,124", 0.8); x.strokeStyle = "#3a2030"; x.lineWidth = 0.5; x.stroke(D("M-1.5 3 C-1.4 0.4 1.4 0.4 1.5 3")); x.fillStyle = "#3a2030"; x.fill(D("M-2.2 2.6 H2.2 V3.7 H-2.2 Z M-2 10.8 H2 V11.8 H-2 Z")); const h = x.createRadialGradient(0, 7.4, 0, 0, 7.4, 5); (C.glass || ["#fffef6", "#fff0c4", "#ffc873"]).forEach((c, i) => h.addColorStop([0, .6, 1][i], c)); x.fillStyle = LOOK.printing ? "#fff3cf" : h; x.fill(GLASS); }
  const chain = (A, a, len, w, turn) => { const P = [[a[0], a[1], w[0]]]; let [X, Y] = a; A.forEach((an, i) => { X += Math.sin(an + turn) * len; Y += Math.cos(an + turn) * len; P.push([X, Y, w[i + 1]]); }); return P; };

  // Where the hand, the neck and the light are on the screen.
  function place(S, px, py, s, rot = 0, flip = false) { if (S.ball) { S.neck = LOOK.at(px, py, s, rot, [-1.6, -9.6], flip); S.hand = LOOK.at(px, py, s, rot, [11, 4], flip); S.lamp = LOOK.at(px, py, s, rot, [4.5, -0.5], flip); return S; } const j = joints(S.p), at = (X, Y) => LOOK.at(px, py, s, rot, [X, Y + S.p.dy], flip), la = S.p.lamp + rot * (flip ? -1 : 1); S.hand = at(j.hn[0], j.hn[1] - 1.4); S.neck = at(j.neck[0] - 1.4, j.neck[1] + 0.4); S.lamp = at(j.hf[0] + 2.1 + Math.sin(la) * 7, j.hf[1] + 1 + Math.cos(la) * 7); return S; }

  // Rolled up small: brow on her knees, boots tight in, the coat round her back and the light held inside. px, py is the
  // middle of the ball; low(turn) is how far below it she reaches, so that some part of her always touches the roof.
  const BACK = D("M4.4 -9.8 C1.4 -12.6 -3.6 -12.4 -7.4 -9.2 C-11.6 -5.6 -13 0.6 -11 5.6 C-9.8 8.8 -7.6 11 -4.6 12 C-2.8 12.6 -0.4 12.4 1 11.4 C2.6 10 1.6 7.6 0.8 5.4 C-0.2 2.4 0.4 -1.2 2.2 -3.4 C4 -5.6 5.8 -8 4.4 -9.8 Z"), SKIRT = D("M-10.6 6 C-9.6 9.4 -6.6 12.6 -2.6 13.4 C1.4 14 5.6 12.8 8.2 10.6 C7.4 8.6 6 7.6 4.6 7 C1.6 8.6 -4 8 -10.6 6 Z"), LINING = D("M8.4 10.9 C7.6 8.8 6.2 7.6 4.6 7 C5.2 9 5 11 4 12.9 Z");
  const EDGE = [[4, -11.4], [-3.4, -11.8], [-9.6, -7.2], [-12.2, 0], [-10.8, 6.4], [-6.4, 11.8], [0, 13.6], [6, 12.8], [13, 13.4], [5, 13.4], [13.6, 6], [14, 0], [13.4, -5], [10.4, -10]], low = a => Math.max(...EDGE.map(p => p[0] * Math.sin(a) + p[1] * Math.cos(a)));
  function drawBall(x, S, px, py, s, rot, flip) {
    x.save(); x.translate(px, py); x.rotate(rot); x.scale(flip ? -s : s, s); x.lineJoin = x.lineCap = "round"; LX = 7; LY = 0; const rim = "rgba(240,168,112,.8)", nk = [1.6, -7.8];
    tube(x, [[-3, 7.6, 3.4], [4, 2.6, 3], [10, -1.6, 2.4], [8, 4.4, 2.1], [5.4, 8.6, 1.6]], C.legFar || "#262a4c", null); boot(x, [5.4, 8.8], 0.1, true);
    if (C.back) { x.save(); x.translate(-3, 5); x.rotate(0.45); x.scale(0.62, 0.62); C.back(x, S); x.restore(); } put(x, 4.4, -5.6, 0, lantern);
    put(x, nk[0], nk[1], 1.72, x => head(x, S), HEAD * 0.96);
    x.fillStyle = lg(x, 7, 0, -12, 3, [[0, COAT[1]], [0.4, COAT[0]], [1, COAT[2]]]); x.fill(BACK);
    tube(x, [[-1.6, 8.8, 3.6], [4.6, 3.8, 3.1], [10.8, -0.6, 2.5], [9.2, 5, 2.2], [7.4, 9, 1.7]], lg(x, 12, 0, -4, 14, (C.leg || ["#565880", "#35385c", "#22264a"]).map((c, i) => [i / 2, c])), C.legRim || rim); boot(x, [7.2, 9.2], 0.16, false);
    x.fillStyle = "#8c4f48"; x.fill(LINING); x.fillStyle = lg(x, 8, 6, -11, 8, [[0, COAT[1]], [0.4, COAT[0]], [1, COAT[2]]]); x.fill(SKIRT); if (C.cloth) for (const w of [BACK, SKIRT]) { x.save(); x.clip(w); x.rotate(0.45); C.cloth(x, S); x.restore(); } if (C.trim) { x.strokeStyle = C.trim; x.lineWidth = 0.7; x.stroke(D("M-10.6 6 C-9.6 9.4 -6.6 12.6 -2.6 13.4 C1.4 14 5.6 12.8 8.2 10.6")); } x.strokeStyle = SEAM; x.lineWidth = 0.4; x.stroke(D("M-10.6 6 C-4 8 1.6 8.6 4.6 7 M-8.8 -7.6 C-5.6 -4.4 -4 0.6 -4.4 6.6 M-2.4 9 C-2.6 10.6 -3 12 -3.8 13"));
    x.fillStyle = C.button || "#8d5a48"; for (const b of C.noButtons ? [] : [[-3, 7.1], [-6.6, 6.4]]) { x.beginPath(); x.arc(b[0], b[1], 0.5, 0, 7); x.fill(); }
    tube(x, [[-3.2, -5.4, 3.7], [-0.6, 0.4, 3.1], [2, 3.4, 2.6], [6, 3.8, 2.1], [10, 3.6, 1.5]], lit(x, COAT), null); x.strokeStyle = SEAM; x.lineWidth = 0.36; x.stroke(D("M-6.6 -4.4 C-6 -1.6 -3.6 1.6 -1.2 3.8 C1.4 6 6 6 9.4 5.2 M-0.8 -2.8 C0.6 -0.2 2 0.8 5 1.6")); put(x, 11, 3.5, 1.5, x => { x.fillStyle = SKIN[0]; x.fill(FIST); x.strokeStyle = SKIN[2]; x.lineWidth = 0.22; x.stroke(KNUCKLE); });
    put(x, nk[0] - 0.4, nk[1] - 0.4, 1.2, x => { x.fillStyle = lg(x, 5, 1, -5, -1, (C.collar || ["#ffdb98", "#f3a04e", "#cc5f3a"]).map((c, i) => [i / 2, c])); x.beginPath(); x.ellipse(0, 0.4, 4.2, 2.1, 0.1, 0, 7); x.fill(); });
    x.restore(); return S;
  }

  // rot turns the whole body; flip looks left. o.tail draws her scarf too (the swing view draws its own).
  function draw(x, S, px, py, s, rot = 0, flip = false, o = {}) { const seam = SEAM; if (LOOK.printing) SEAM = "rgba(0,0,0,0)"; try { return drawn(x, S, px, py, s, rot, flip, o); } finally { SEAM = seam; } }
  function drawn(x, S, px, py, s, rot, flip, o) { if (S.ball) return drawBall(x, S, px, py, s, rot, flip);
    const p = S.p, j = joints(p), f = flip ? -1 : 1, down = rot * f; x.save(); x.translate(px, py); x.rotate(rot); x.scale(s * f, s); x.translate(0, p.dy); x.lineJoin = "round";
    const la = p.lamp + down, lampAt = [j.hf[0] + 2.1, j.hf[1] + 1]; LX = lampAt[0] + Math.sin(la) * 7; LY = lampAt[1] + Math.cos(la) * 7; const on = j.on, coat = lit(x, COAT), rim = "rgba(240,168,112,.8)";
    // The coat's hem: where the front and back edges end.
    const short = C.short || 0, seat = p.seat, wF = on(2, 4.8), wB = on(2, -4.8), bl = mix(mix(15.6, 7, seat), 4.6, short), fl = mix(mix(13.6, 8.6, seat), 3.8, short), hF = [wF[0] + Math.sin(p.hemF) * fl, wF[1] + Math.cos(p.hemF) * fl + seat * 1.4], hB = [wB[0] + Math.sin(p.hemB) * bl, Math.min(wB[1] + Math.cos(p.hemB) * bl, mix(99, 3.6, seat))], mid = [(hF[0] + hB[0]) / 2, (hF[1] + hB[1]) / 2], l = Math.hypot(hF[0] - hB[0], hF[1] - hB[1]) || 1, nx = -(hF[1] - hB[1]) / l, ny = (hF[0] - hB[0]) / l;
    // Behind: the far leg, the lining, the hair.
    tube(x, [[-0.8, 0.6, 3.4], [mix(-0.8, j.kf[0], 0.55), mix(0.6, j.kf[1], 0.55), 2.9], [j.kf[0], j.kf[1], 2.35], [mix(j.kf[0], j.af[0], 0.5), mix(j.kf[1], j.af[1], 0.5), 2.1], [j.af[0], j.af[1], 1.5]], C.legFar || "#262a4c", C.legRim || "rgba(240,168,112,.35)"); boot(x, j.af, p.tf, true);
    if (seat < 0.5 && !short) { const b2 = [hB[0] - 1.6 + Math.sin(p.hemB - 0.3) * 1.5, hB[1] + 0.8]; x.fillStyle = lg(x, wF[0], wF[1], b2[0], b2[1], [[0, "#8c4f48"], [0.6, "#a65e4c"], [1, "#6b3b4b"]]); x.beginPath(); x.moveTo(wB[0], wB[1]); x.quadraticCurveTo(mix(wB[0], b2[0], 0.5) - 1.4, mix(wB[1], b2[1], 0.5), b2[0], b2[1]); x.quadraticCurveTo(mid[0], mid[1] - 1.2, hF[0] - 0.4, hF[1] - 1); x.lineTo(wF[0], wF[1]); x.fill(); }
    tube(x, [[0.4, 0.6, 3.5], [mix(0.4, j.kn[0], 0.55), mix(0.6, j.kn[1], 0.55), 3], [j.kn[0], j.kn[1], 2.45], [mix(j.kn[0], j.an[0], 0.5), mix(j.kn[1], j.an[1], 0.5), 2.25], [j.an[0], j.an[1], 1.6]], lg(x, 12, 0, -10, 18, (C.leg || ["#565880", "#35385c", "#22264a"]).map((c, i) => [i / 2, c])), C.legRim || rim); boot(x, j.an, p.tn, false);
    // The arm that carries the lantern.
    const arm = (a, e, h, w, fill, r) => { const k = Math.hypot(h[0] - e[0], h[1] - e[1]) || 1, q = [h[0] - (h[0] - e[0]) / k * 1.4, h[1] - (h[1] - e[1]) / k * 1.4]; tube(x, [[a[0], a[1], w[0]], [mix(a[0], e[0], 0.55), mix(a[1], e[1], 0.55), w[1]], [e[0], e[1], w[2]], [mix(e[0], q[0], 0.55), mix(e[1], q[1], 0.55), w[3]], [q[0], q[1], w[4]]], fill, r); };
    if (C.lampBack) put(x, lampAt[0], lampAt[1] - 0.6, -la, x => C.lampBack(x, S)); arm(j.sf, j.ef, j.hf, [2.6, 2.3, 2, 1.7, 1.35], lit(x, C.coatFar || ["#d6c4b4", "#fff0d4", "#9d8a98"]));
    put(x, lampAt[0], lampAt[1] - 0.6, -la, x => { if (C.ringBack) C.ringBack(x, S); lantern(x); if (C.lampFront) C.lampFront(x, S); }); put(x, j.hf[0], j.hf[1], 0.1, x => { x.fillStyle = lg(x, 4, 1, 0, -2, [[0, SKIN[1]], [1, SKIN[0]]]); x.fill(HOLD); x.strokeStyle = SKIN[2]; x.lineWidth = 0.22; x.stroke(HOLDK); });
    const nk = j.neck, ht = p.look + (p.lean + p.bend * 0.65) * 0.35, hb = (X, Y) => [nk[0] + (X *= HEAD) * Math.cos(ht) - (Y *= HEAD) * Math.sin(ht), nk[1] + X * Math.sin(ht) + Y * Math.cos(ht)];
    if (o.tail && C.trail) C.trail(x, S, chain(S.tail, [nk[0] - 1.6, nk[1] + 0.4], 8.6, [1, 1, 1, 1, 1, 1, 1], down)); if (o.tail && !C.noTail) tube(x, chain(S.tail, [nk[0] - 1.6, nk[1] + 0.4], 5.6, [1.7, 2, 2.3, 2.1, 2.3, 1.9, 1.1], down), lg(x, nk[0], nk[1], nk[0] - 30, nk[1] + 6, (C.scarf || ["#ffc678", "#f3a04e", "#dc6c40"]).map((c, i) => [i / 2, c])), null, false);
    if (C.tail !== 0) tube(x, chain(S.hair, hb(-3.6, -7), C.tail || 3.3, C.tailW || [1.9, 2, 1.7, 1.1, 0.25], down), C.tailC || "#231c38", null); if (C.back) { x.save(); x.translate(...on(0, 0)); x.rotate(p.lean); C.back(x, S); x.restore(); } const face = () => put(x, nk[0], nk[1], ht, x => head(x, S), HEAD), up = (!(p.open > 0.5) || (S.re || 0) > 0.3) && j.hn[1] < -21; if (!up) face();
    // The coat, one shape from collar to hem.
    const wd = C.wide || 1, P = (u, v) => on(u, v * wd), br = 0.18 * Math.sin(S.t * 1.7); x.fillStyle = coat; x.beginPath(); const a0 = P(19.4, -1.6), a1 = P(16, -4.8), a2 = P(9, -4), b0 = P(19, 3.4), b1 = P(14, 5 + br), b2 = P(8.6, 4); x.moveTo(...a0); x.bezierCurveTo(...P(18.6, -3.4), ...P(17.6, -4.6), ...a1); x.bezierCurveTo(...P(13, -5), ...P(11, -4.2), ...a2); x.bezierCurveTo(...P(6.4, -3.9), ...P(4, -4.4), ...wB); x.quadraticCurveTo(mix(wB[0], hB[0], 0.5) + 0.6, mix(wB[1], hB[1], 0.5) - 0.6, hB[0], hB[1]);
    const wav = Math.sin(S.t * 4.2) * clamp(Math.abs(S.v.hemB) * 0.4 + 0.1), c1 = [mix(hB[0], hF[0], 0.3) + nx * (1.7 + wav), mix(hB[1], hF[1], 0.3) + ny * (1.7 + wav)], c2 = [mix(hB[0], hF[0], 0.72) + nx * (1.1 - wav), mix(hB[1], hF[1], 0.72) + ny * (1.1 - wav)]; x.bezierCurveTo(...c1, ...c2, ...hF); x.quadraticCurveTo(mix(wF[0], hF[0], 0.5) + ny * 0.3, mix(wF[1], hF[1], 0.5) - 0.3, ...wF); x.bezierCurveTo(...P(4.4, 4.5), ...P(6.4, 3.8), ...b2); x.bezierCurveTo(...P(10.6, 4.3), ...P(12, 5), ...b1); x.bezierCurveTo(...P(16.4, 4.8), ...P(18, 4.2), ...b0); x.closePath(); x.fill(); if (C.cloth) { x.save(); x.clip(); x.translate(...on(0, 0)); x.rotate(p.lean); C.cloth(x, S); x.restore(); } if (C.trim) { x.save(); x.strokeStyle = C.trim; x.lineWidth = .7; x.beginPath(); x.moveTo(...hB); x.bezierCurveTo(...c1, ...c2, ...hF); x.quadraticCurveTo(mix(wF[0], hF[0], 0.5) + ny * 0.3, mix(wF[1], hF[1], 0.5) - 0.3, ...wF); x.stroke(); x.restore(); }
    x.lineCap = "round"; x.strokeStyle = SEAM; x.lineWidth = 0.36; const hf = [mix(hF[0], hB[0], 0.16), mix(hF[1], hB[1], 0.16)], h3 = [mix(hF[0], hB[0], 0.52) + nx, mix(hF[1], hB[1], 0.52) + ny]; x.beginPath(); x.moveTo(...P(17.4, 2.8)); x.bezierCurveTo(...P(13, 3.4), ...P(9, 2.4), ...P(3, 2.9)); x.quadraticCurveTo(mix(P(3, 2.9)[0], hf[0], 0.5), mix(P(3, 2.9)[1], hf[1], 0.5), ...hf); x.moveTo(...P(8.2, -3.8)); x.quadraticCurveTo(...P(7.5, 0), ...P(8.2, 3.9)); x.moveTo(...P(4.6, -0.8)); x.quadraticCurveTo(mix(P(4.6, -0.8)[0], h3[0], 0.5) - 0.5, mix(P(4.6, -0.8)[1], h3[1], 0.5), h3[0], h3[1] - 0.4); x.stroke();
    x.strokeStyle = LOOK.printing ? "rgba(0,0,0,0)" : "rgba(112,82,104,.16)"; x.lineWidth = 1.5; const h4 = [mix(hF[0], hB[0], 0.78), mix(hF[1], hB[1], 0.78)]; x.beginPath(); x.moveTo(...P(4.6, -3)); x.quadraticCurveTo(mix(P(4.6, -3)[0], h4[0], 0.5), mix(P(4.6, -3)[1], h4[1], 0.5), ...h4); x.stroke(); x.fillStyle = "#8d5a48"; x.fillStyle = C.button || "#8d5a48"; for (const b of C.noButtons ? [] : [P(14.4, 3.9), P(11, 3.4), P(5.4, 3.7), P(1.8, 3.9)]) { x.beginPath(); x.arc(b[0], b[1], 0.46, 0, 7); x.fill(); }
    const strap = () => { if (C.front) { x.save(); x.rotate(p.lean); C.front(x, S); x.restore(); } }; if (!up) strap();
    const collar = () => put(x, nk[0], nk[1], (p.lean + p.bend * 0.65) * 0.6, x => { x.fillStyle = lg(x, 5, 1, -5, -1, (C.collar || ["#ffdb98", "#f3a04e", "#cc5f3a"]).map((c, i) => [i / 2, c])); x.beginPath(); x.moveTo(-3.6, -1.6); x.bezierCurveTo(-1, -2.9, 3, -2.7, 4, -1.3); x.bezierCurveTo(4.7, 0.2, 3.4, 2, 1, 2.6); x.bezierCurveTo(-1.6, 3.2, -4.4, 2.4, -4.8, 0.8); x.bezierCurveTo(-5, -0.2, -4.4, -1.1, -3.6, -1.6); x.fill(); }); if (!up) collar();
    const E = j.en, H = j.hn, fa = Math.atan2(H[0] - E[0], -(H[1] - E[1])); if (o.line) { x.strokeStyle = "#FFE9C4"; x.lineWidth = 0.85; x.beginPath(); x.moveTo(H[0], H[1] - 1); x.quadraticCurveTo(H[0] - 0.6, H[1] + 4, H[0] + Math.sin(down) * 8, H[1] + 1 + Math.cos(down) * 7); x.stroke(); }
    arm(j.sn, E, H, [4, 3.5, 2.75, 2.2, 1.5], coat, H[1] < -24 && !(p.open > 0.5) ? "rgba(255,236,200,.55)" : H[1] > -6 ? "rgba(122,88,108,.5)" : null); x.strokeStyle = SEAM; x.lineWidth = 0.34; put(x, E[0], E[1], fa, x => x.stroke(D("M-2.1 0.8 C-0.8 1.9 0.6 2 1.7 1.4 M-1.5 -8.4 L1.4 -8.4"))); put(x, j.sn[0], j.sn[1], Math.atan2(E[0] - j.sn[0], -(E[1] - j.sn[1])), x => x.stroke(D("M-3.6 1.6 C-1.6 3 1.4 3 3.4 1.8")));
    if (up) { strap(); face(); collar(); }   // a raised arm passes behind her head, so her face is never covered
    put(x, H[0], H[1], fa - 0.3 + (S.mode === "sit" ? 1 : S.mode === "kneel" ? 0.75 : 0), x => { x.fillStyle = lg(x, 3, -3, -2.5, 3.4, [[0, SKIN[1]], [0.5, SKIN[0]], [1, SKIN[2]]]); if (p.open > 0.5) { x.translate(0.2, 0.4); x.rotate(0.3); x.fill(PALM); } else { x.fill(FIST); x.strokeStyle = SKIN[2]; x.lineWidth = 0.22; x.stroke(KNUCKLE); x.fillStyle = "#efb98d"; x.fill(THUMB); } });
    x.restore(); return S;
  }
  // Half see-through, as one picture (so the joints don't show through each other).
  let pad = null;
  function faded(x, S, px, py, s, rot, flip, o, a) { const m = x.getTransform().a || 1, z = Math.ceil(70 * s * m) * 2; if (!pad) pad = document.createElement("canvas"); if (pad.width < z) pad.width = pad.height = z; const y = pad.getContext("2d"); y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, pad.width, pad.height); y.setTransform(m, 0, 0, m, z / 2 - px * m, z / 2 - py * m); draw(y, S, px, py, s, rot, flip, o); const ga = x.globalAlpha; x.globalAlpha = ga * a; x.drawImage(pad, 0, 0, z, z, px - z / 2 / m, py - z / 2 / m, z / m, z / m); x.globalAlpha = ga; }
  // One still moment, for the icon and the ghost.
  function still(mode, o = {}) { const S = make(), v = { t: 0.6, vx: 12, vy: 4, ...o, mode, calm: true }; for (let i = 0; i < 160; i++) step(S, 0.02, v); S.blinkAt = S.t + 1e9; return S; }
  // Whoever carries the light (cast.js): the same bones and moves for everyone, in their own clothes. No one is given: the lamplighter.
  const cast = c => { C = c || {}; SKIN = C.skin || ["#c4835f", "#f6c69a", "#84504c"]; COAT = C.coat || ["#efe0c6", "#fffaee", "#a994a2"]; SEAM = C.seam || (C.coat ? "rgba(90,62,84,.5)" : "rgba(112,82,104,.5)"); };
  return { cast, look: () => C, D, FOOT, low, make, step, place, draw, faded, still, joints };
})();
