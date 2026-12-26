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
  // hip: the pelvis turned on its own (plus: forward); tw: the chest turned to us (plus) or away; sh: the near shoulder pulled up;
  // le: which way the lantern elbow bends;
  // eb: which way the near elbow bends (-1 back, 1 down); bend: the back itself, curled forward (plus) or arched open (minus).
  const base = { lean: 0.12, bend: 0, look: 0.05, gx: 9, gy: -42, lx: 15.5, ly: -13.5, nx: 1, ny: 23, fx: -4, fy: 23, tn: 0, tf: 0, dy: 0, open: 0, seat: 0, eb: 1, hip: 0, tw: 0, sh: 0, le: 1, ga: 0, gl: 24 };
  const lerp = (a, b, k) => { const o = {}; for (const i in base) o[i] = mix(a[i] ?? base[i], b[i] ?? base[i], k); return o; };
  // The key poses of one swing, drawn first as a sheet and only then set in motion. ga, gl: where the near hand is, as an angle
  // from the shoulder (0 up, plus: ahead) and a distance; on the line the angle is counted from the line itself.
  const KEYS = {
    reach: { rot: 0.62, ga: 0.12, gl: 25, open: 1, lean: 0.16, bend: -0.5, hip: -0.1, look: -0.55, tw: 0.1, sh: 0.8, eb: -1, lx: 17, ly: -3, nx: -13, ny: 21, fx: -4, fy: 25.5, tn: 1.5, tf: 1.35 },
    wind: { rot: 0.22, ga: -0.75, gl: 21, lean: -0.12, bend: -0.55, hip: 0.1, look: -0.1, tw: 0.7, sh: 0.3, eb: -1, lx: 17, ly: -19, nx: 13, ny: 8.5, fx: -11, fy: 22, tn: 0.5, tf: 1.45 },
    throw: { rot: 0.32, ga: 0, gl: 25, lean: 0.5, bend: 0.55, hip: -0.15, look: -0.42, tw: 0.2, sh: 0.5, eb: -1, lx: 15, ly: -4, nx: 8, ny: 22, fx: -19, fy: 14, tn: 0.3, tf: 1.75 },
    catch: { rot: 0.55, ga: 0, gl: 18.5, lean: 0.12, bend: 0.45, hip: 0.1, look: -0.3, tw: -0.05, sh: 0.5, eb: 1, lx: 16.5, ly: -6, nx: 9.5, ny: 12, fx: -1, fy: 17, tn: 0.7, tf: 1.2 },
    stretch: { rot: 0.62, ga: 0, gl: 26, lean: 0.02, bend: -0.12, hip: -0.06, look: 0.3, tw: -0.15, sh: 1, eb: 1, lx: 14.5, ly: -3, nx: -1.5, ny: 25, fx: -6, fy: 24.2, tn: 1.45, tf: 1.6, dy: 1.6 },
    sweep: { rot: 0.34, ga: 0, gl: 26, lean: 0.1, bend: -0.95, hip: -0.12, look: -0.05, tw: 0.05, sh: 0.9, eb: -1, lx: 13, ly: -20, nx: -14, ny: 20, fx: -19.5, fy: 13.5, tn: 1.5, tf: 2 },
    bottom: { rot: -0.02, ga: 0, gl: 26, lean: 0.12, bend: 0.55, hip: 0.2, look: 0.1, tw: 0.15, sh: 1, eb: -1, lx: 14, ly: -8, nx: 7.5, ny: 13, fx: -2.5, fy: 16.5, tn: 1.1, tf: 1.6 },
    kick: { rot: -0.42, ga: 0, gl: 26, lean: -0.05, bend: 0.4, hip: -0.1, look: 0.22, tw: 0.35, sh: 0.8, eb: -1, lx: 18.5, ly: -13, nx: 24.6, ny: 1.5, fx: 22.5, fy: 8.5, tn: -0.7, tf: -0.3 },
    pull: { rot: -0.4, ga: -0.42, gl: 19, lean: 0.06, bend: -0.45, hip: -0.12, look: 0, tw: 0.5, sh: 0.4, eb: -1, lx: 18, ly: -17, nx: 13, ny: 21, fx: 4.5, fy: 24.6, tn: 0.9, tf: 1.35 },
    letgo: { rot: -0.12, ga: -1.35, gl: 25, open: 1, lean: 0.02, bend: -0.9, hip: 0, look: -0.4, tw: 0.9, sh: 0.2, eb: 1, lx: 16.5, ly: -29, nx: 11, ny: 21, fx: -12.5, fy: 21.5, tn: 1.2, tf: 1.7 },
    stride: { rot: 0.12, ga: -2.3, gl: 20, open: 1, lean: 0.22, bend: 0.1, hip: 0.05, look: -0.08, tw: 0.4, eb: 1, lx: 18, ly: -15, nx: 14.5, ny: 11.5, fx: -17, fy: 16.5, tn: 0.1, tf: 1.6 },
    dive: { rot: 1.02, ga: -1.1, gl: 25, open: 1, lean: 0.02, bend: -0.7, hip: 0, look: -0.75, tw: 0.6, eb: 1, lx: 10, ly: -36, nx: -4, ny: 25, fx: -12, fy: 20.5, tn: 1.5, tf: 1.75 },
    tuck: { rot: 2.5, ga: 2.35, gl: 19, lean: 0.5, bend: 0.95, hip: 0.2, look: 0.4, tw: 0.2, eb: 1, lx: 21, ly: -9, nx: 18, ny: 8, fx: 12.5, fy: 14, tn: 0.5, tf: 0.9 },
    fall: { rot: 0.2, ga: -0.75, gl: 24, open: 1, lean: 0.2, bend: -0.35, hip: 0.1, look: -0.3, tw: 0.5, eb: 1, lx: 19, ly: -26, nx: 11, ny: 15.5, fx: -9, fy: 18, tn: 0.6, tf: 1.5 },
    // too long on the line: she swings back, folded, legs in front
    back: { rot: 0, ga: 0, gl: 25, lean: 0.12, bend: 0.4, hip: 0.1, look: 0.15, tw: 0.1, sh: 0.8, eb: -1, lx: 14, ly: -10, nx: 13, ny: 18, fx: 5, fy: 21.5, tn: 0.4, tf: 0.8 },
  };
  const LINE = [[0.6, KEYS.stretch], [0.2, KEYS.sweep], [-0.06, KEYS.bottom], [-0.38, KEYS.kick], [-0.7, KEYS.pull]];
  const onLine = a => { let i = 0; while (i < 3 && a < LINE[i + 1][0]) i++; return lerp(LINE[i][1], LINE[i + 1][1], clamp((LINE[i][0] - a) / (LINE[i][0] - LINE[i + 1][0]))); };
  // No two parts of her arrive together: the hips lead, the chest and near leg follow, the far leg, the light and the head come last.
  const LATE = { hip: -0.07, nx: 0, ny: 0, tn: 0.05, fx: 0.08, fy: 0.08, tf: 0.12, lx: 0.07, ly: 0.07, look: 0.05 };
  // The spine: the pelvis points one way, the chest another, and the waist between them does the bending.
  const spine = p => { const b = p.bend || 0, a0 = p.lean - b * 0.35 + (p.hip || 0), a1 = p.lean + b * 0.65, X = [0], Y = [0], A = []; for (let i = 0; i <= 20; i++) { const a = a0 + (a1 - a0) * ease((i - 2.5) / 10); A.push(a); X.push(X[i] + Math.sin(a)); Y.push(Y[i] - Math.cos(a)); } return (u, f) => { const i = clamp(Math.floor(u), 0, 19), k = u - i, a = mix(A[i], A[i + 1], clamp(k)); return [X[i] + Math.sin(A[i]) * k + Math.cos(a) * f, Y[i] - Math.cos(A[i]) * k + Math.sin(a) * f]; }; };
  const grip = (p, a, l) => { const h = shoulder(p); p.gx = h[0] + Math.sin(a) * l; p.gy = h[1] - Math.cos(a) * l; return p; }, shoulder = p => spine(p)(SHOULDER + (p.sh || 0) * 2.6, -0.4 - 2.6 * (p.tw || 0));
  const WANT = {
    swing: o => {
      const w = clamp(o.w || 0, -4, 4), a = o.angle - 0.05 * w, th = o.calm ? 1 : o.th; let p = onLine(a); for (const k in LATE) p[k] = onLine(a + LATE[k])[k];
      const bk = ease((-w - 0.15) / 0.9); if (bk) p = lerp(p, KEYS.back, bk * 0.85);
      // Caught: knees still up and the elbow bent, then her weight comes and pulls all of her long.
      const c = o.calm ? 1 : o.ct, ca = 1 - ease((c - 0.03) / 0.08), st = ease(o.angle / 0.3) * (1 - ease((c - 0.13) / 0.16)); if (st) p = lerp(p, KEYS.stretch, st); if (ca) p = lerp(p, o.still ? { ...KEYS.catch, gl: 24, eb: -1 } : KEYS.catch, ca); if (o.free) p = lerp(p, o.still ? { ...KEYS.reach, ga: 0, gl: 25 } : KEYS.throw, o.free);
      if (!o.calm) { const q = o.t * 3.1; p.nx += 1 * Math.sin(q); p.ny -= 0.5 * Math.cos(q); p.fx += 1 * Math.sin(q + 2.2); } if (o.reel) { p.nx += 1; p.ny -= 1; }
      // The arm points at the lantern. Throwing: it goes back, whips over past the lantern, and settles onto the rope.
      // Reaching already: the hand only closes. The arm stays out ahead until her weight draws it onto the line.
      const off = o.still ? 0.5 * (o.free ? 1 : 1 - ease(c / 0.26)) : th < 0.045 ? -1.15 : th < 0.13 ? mix(-1.15, 0.5, ease((th - 0.045) / 0.075)) : 0.5 * (1 - ease((th - 0.13) / 0.2)); p.lean += o.still ? 0 : th < 0.045 ? -0.2 : th < 0.2 ? 0.1 : 0;
      return grip(p, clamp(o.angle - o.rot, -2.6, 2.6) + off + p.ga * (1 - (o.free || 0)), p.gl - (th < 0.06 && !o.still ? 6 : 0)); },
    // In the air: thrown open by the swing, then a stride, a dive or a tight turn over, by how fast and high she goes; then the fall,
    // legs running and the coat up. With a lantern in reach she stretches for it, or whirls the line.
    fly: o => { const k = o.calm ? 0.4 : 1, air = o.air || 0, q = ease((-o.vy - 1) / 9), a = air * 6; let p = lerp(o.kind === 1 ? KEYS.dive : KEYS.stride, KEYS.fall, o.kind === 1 ? q * 0.55 : q);
      const run = k * ease(air / 0.2) * (o.kind === 1 ? 0.25 + 0.5 * q : 0.6 + 0.4 * q), hop = o.kind === 1 ? 0 : (1 - q) * ease((air - 0.12) / 0.3);
      p.nx += (3 * Math.sin(a) - 7 * hop) * run; p.ny -= 2 * Math.max(0, Math.cos(a)) * run; p.fx -= (3 * Math.sin(a) - 7 * hop) * run; p.fy -= 2 * Math.max(0, -Math.cos(a)) * run; p.ga += 0.28 * Math.sin(a * 0.7) * run; p.gl += 1.5 * Math.cos(a * 0.7) * run; p.lx += 1.6 * Math.cos(a * 0.6) * run; p.ly += 1.8 * Math.sin(a * 0.6) * run; p.lean += 0.05 * Math.sin(a * 0.5) * run; p.bend += 0.12 * Math.sin(a * 0.5 + 1) * run; p.hip += 0.08 * Math.sin(a + 0.8) * run;
      const f = o.fling || 0; if (f) p = lerp(p, KEYS.letgo, f); if (o.tuck) p = lerp(p, KEYS.tuck, o.tuck);
      const r = (o.reach || 0) * ease((air - 0.2) / 0.2) * ease((5 - o.vy) / 7) * (1 - (o.tuck || 0)); if (r) { const to = o.aim - o.rot, K = o.still ? KEYS.reach : KEYS.wind, c = o.t * 14; p = lerp(p, K, r * k ** 0.5); if (o.still) p.ga = mix(p.ga, clamp(to, -0.7, 0.75), r); else { p.ga += 0.32 * Math.cos(c) * r; p.gl += 2.5 * Math.sin(c) * r; } p.look = mix(p.look, clamp((to - 1.5) * 0.45, -0.6, 0.1), r * 0.7); p.open = o.still ? 1 : 1 - r; }
      return grip(p, p.ga, p.gl); },
    // A hard landing goes into a roll: down over the front foot, round as a ball (drawBall), and up again off one foot.
    roll: o => o.up ? { lean: 0.95, look: -0.1, gx: 10, gy: 2, lx: 17, ly: -7, nx: 11, ny: 23, fx: -13, fy: 20.5, tn: 0, tf: 1, dy: 11, eb: 1 } : { lean: 1.15, look: 0.35, gx: 17, gy: 6, lx: 9, ly: -3, nx: 8, ny: 22.6, fx: -8, fy: 21, tn: 0, tf: 0.9, dy: 10, eb: 1, open: 1 },
    // Standing still on a roof: she shifts her weight, and holds the light up to look for the next lantern.
    stand: o => ({ lean: 0.04 + 0.015 * Math.sin(o.t * 1.7), look: -0.12 + 0.08 * Math.sin(o.t * 0.9), gx: -2.6 + 0.4 * Math.sin(o.t * 1.7), gy: 6.4, lx: 18, ly: -20 - 0.5 * Math.sin(o.t * 1.7), nx: 4, ny: 23.2, fx: -3.6, fy: 23.2, dy: 0.25 * Math.sin(o.t * 1.7), eb: 0.6 }),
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
  // The coat is two loose chains, tail and front flap, each piece hanging from the one above and later than it; the thighs push it
  // out of the way. The lantern is a real pendulum. Angles are from straight down, plus is ahead.
  function cloth(S, h, G, vx, vy, rot, hi, lo, seat, gust, o) {
    const X = G[0] * 0.55 - vx * 0.045, Y = G[1] * 0.55 + 0.32 + vy * 0.045, len = Math.hypot(X, Y), run = o.mode === "run", near = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return b + d; };
    const air = near(Math.atan2(X, Y) + rot, -0.35), pull = clamp(len, 0.35, 2), fl = (o.calm ? 0 : 1) * clamp(Math.hypot(vx, vy) / 18), b = S.cb, f = S.cf;
    const go = (A, V, i, to, w, z) => { V[i] += ((to - A[i]) * w * w - 2 * z * w * V[i]) * h; A[i] += V[i] * h; };
    for (let i = 0; i < 3; i++) { const wave = Math.sin(S.t * 11 - i * 1.5) * (0.03 + 0.06 * i) * fl + gust * (1 + i * 0.5), free = clamp(air, i ? -2.7 : -1.7, i ? 1.2 : 0.35), up = i ? b[i - 1] : Math.min(lo * 0.7 - 0.1, 0.1), to = i ? mix(up, free, 0.55) : Math.min(mix(-0.24, free, 0.6), up); go(b, S.cbv, i, mix(to + wave, -1.25, seat), (15 - i * 2.6) * mix(0.8, 1.2, pull / 2), 0.42); }
    for (let i = 0; i < 2; i++) { const wave = Math.sin(S.t * 10 - i * 1.7 + 2) * (0.03 + 0.05 * i) * fl + gust, free = clamp(air, -0.7, 1.9), th = hi * mix(run ? 0.86 : 0.72, 0.98, seat) + 0.04, to = i ? mix(f[0], Math.max(free, -0.5), 0.45) : mix(Math.max(mix(0.16, free, 0.4), th, b[0] + 0.3), b[0] + 0.3, o.tuck || 0); go(f, S.cfv, i, to + wave, 14 - i * 3, 0.45); }
    if (f[1] < b[2] + 0.12 && b[2] > -1.8) f[1] = b[2] + 0.12; S.p.hemF = f[0]; S.p.hemB = b[0]; S.v.hemB = S.cbv[0];
    const lx = G[0] - vx * 0.012, ly = G[1] + vy * 0.012, sway = o.calm ? 0 : Math.sin(S.t * 1.7) * 0.05; S.v.lamp = (S.v.lamp || 0) + (56 * (lx * Math.cos(S.p.lamp) - ly * Math.sin(S.p.lamp) + sway) - 2.2 * S.v.lamp) * h; { const over = S.p.lamp > 0.95 ? S.p.lamp - 0.95 : S.p.lamp < -0.6 ? S.p.lamp + 0.6 : 0; if (over) S.v.lamp -= (420 * over + 16 * S.v.lamp) * h; } S.p.lamp = clamp(S.p.lamp + S.v.lamp * h, -1, 1.35);   // it trails and swings, but never floats up beside her hand
  }
  function make() { return { p: null, load: 1, tk: 0, w: 0, v: {}, ph: 0, mode: "", hair: [0, 0, 0, 0], hv: [0, 0, 0, 0], tail: [0, 0, 0, 0, 0, 0], tv: [0, 0, 0, 0, 0, 0], blinkAt: 2.2, t: 0 }; }
  // o: { mode, t, vx, vy (metres a second, up is plus), rot, angle, reel, calm }
  function step(S, dt, o) {
    dt = clamp(dt, 0, 0.05); S.t += dt; S.air = o.mode === "fly" ? (S.air || 0) + dt : 0; S.fa = clamp((S.fa || 0) + (o.mode === "fly" || o.mode === "swing" ? dt : -dt) * 7); const vx = o.vx || 0, vy = o.vy || 0, rot = o.rot || 0; S.ph += dt * clamp(vx * 1.05, 5, 16.5);
    // How heavy she is right now (1 = her own weight), and how fast the line turns: that is what bends a hanging body.
    const held = o.mode === "swing"; if (dt > 0.004) { const g = S.pv ? clamp(Math.hypot((vx - S.pv[0]) / dt, (vy - S.pv[1]) / dt + 28) / 28, 0, 5) : 1; S.load += (g - S.load) * (1 - Math.exp(-dt * 16)); S.pv = [vx, vy]; const w = held && S.pa != null ? clamp((S.pa - (o.angle || 0)) / dt, -4, 4) : 0; S.w += (w - S.w) * (1 - Math.exp(-dt * 12)); S.pa = held ? o.angle || 0 : null; }
    const free = held && o.caught === false ? 1 : 0, st = held && !free && !o.calm ? ease((S.load - 1.5) / 2) : 0; S.tk = held ? Math.max(st, S.tk - dt / 0.42) : 0; S.st = st;
    S.th = held ? (S.was === "swing" ? (S.th || 0) + dt : 0) : 0;
    S.ct = held && !free ? (S.was === "swing" ? (S.ct ?? 0) + dt : 0) : 0; if (o.mode === "fly" && S.was === "swing") { const big = vy > 15; S.kind = big && !S.dived ? 1 : 0; S.dived = big ? !S.dived : S.dived; } else if (o.mode !== "fly" && o.mode !== "swing") S.kind = 0;
    const want = { ...base, ...WANT[o.mode]({ th: S.th, ct: S.ct, kind: S.kind || 0, tuck: o.tuck || 0, still: held ? S.from : (S.from = !!(o.calm || o.still)), w: S.w, st, tk: ease(S.tk) - st, free, t: o.t || 0, vx: Math.abs(vx), vy, angle: o.angle || 0, rot, reel: o.reel, ph: S.ph, air: S.air, calm: o.calm, up: o.up, fling: ease(S.fl || 0) * clamp(Math.hypot(vx, vy) / 24, 0.4, 1), reach: S.re, aim: o.aim || 0 }) };
    // A near miss: she pulls in, knees up and the light against her, then opens out again.
    const fl = o.calm ? 0 : o.flinch || 0; if (fl && o.mode !== "run") { want.ny = mix(want.ny, 4, fl); want.fy = mix(want.fy, 7, fl); want.nx = mix(want.nx, 10, fl); want.fx = mix(want.fx, 2, fl); want.lean += 0.5 * fl; want.look = mix(want.look, 0.5, fl); want.lx = mix(want.lx, 11, fl); want.ly = mix(want.ly, -5, fl); if (o.mode === "fly") { want.gx = mix(want.gx, 9, fl); want.gy = mix(want.gy, -25, fl); } }
    if (!S.p) { S.p = { ...want, hemF: 0.2, hemB: -0.35, lamp: 0 }; S.cb = [-0.3, -0.35, -0.4]; S.cbv = [0, 0, 0]; S.cf = [0.2, 0.2]; S.cfv = [0, 0]; for (const k in S.p) S.v[k] = 0; }
    const landed = (o.mode === "run" || o.mode === "roll") && (S.mode === "fly" || S.mode === "swing"); const fall = Math.max(clamp(-(S.vy || 0), 0, 26), clamp(-vy, 0, 26)); if (landed) { S.v.dy = 60 + 9.5 * fall; S.v.lean += 1.6 + fall * 0.12; S.v.lamp += 3 + fall * 0.25; S.v.look += fall * 0.12; } S.vy = vy; if (o.mode === "fly" && S.mode === "swing") S.fl = 1; S.fl = o.mode === "fly" ? Math.max(0, (S.fl || 0) - dt / 0.4) : 0; S.mode = o.mode;
    S.re = o.mode === "fly" ? (S.re || 0) + ((o.near ? 1 : 0) - (S.re || 0)) * Math.min(1, dt * 14) : 0;
    if (o.mode === "swing" && S.was !== "swing") { S.v.gx *= 0.3; S.v.gy *= 0.3; } if (o.mode === "fly" && S.was === "swing") { S.p.open = 1; S.v.open = 0; }   // letting go: the hand is open at once
    S.was = o.mode; S.ball = o.ball || null; if (S.ball) { S.p = { ...S.p, ...base, ...WANT.roll({ up: 1 }) }; for (const k in base) S.v[k] = 0; }   // she comes out of the ball already on one foot
    if (o.mode === "swing") { S.p.open = 0; S.v.open = 0; }   // a hand on the line is a closed hand, from the first moment
    // The air: gravity and the wind of moving, as seen from the tilted body.
    const wx = -vx * 0.05, wy = 1 + vy * 0.03, an = Math.atan2(wx, Math.max(0.12, wy)), air = an + rot, gust = o.calm ? 0 : Math.sin(S.t * 2.1) * 0.05 + Math.sin(S.t * 5.3) * 0.02 + Math.sin(S.t * 13) * 0.045 * clamp(Math.hypot(vx, vy) / 20);
    // What her clothes and her light feel: gravity less her own speeding up. In free fall that is nothing, and the air decides.
    { const k = 1 - Math.exp(-dt * 22), P = S.pv2, A = S.acc || (S.acc = [0, 0]); if (P && dt > 0.004) { A[0] += (clamp((vx - P[0]) / dt, -90, 90) - A[0]) * k; A[1] += (clamp((vy - P[1]) / dt, -60, 110) - A[1]) * k; } if (dt > 0.004) S.pv2 = [vx, vy]; }
    const G = o.calm ? [0, 1] : [-S.acc[0] / 28, 1 + S.acc[1] / 28];
    const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const w = o.mode === "run" ? 34 : o.mode === "roll" ? 48 : fl > 0.3 ? 24 : held ? S.ct < 0.35 ? 30 : 23 : o.mode === "fly" ? S.air < 0.25 ? 18 : 13 : 9;
      for (const k in base) spring(S, k, want[k], k === "gx" || k === "gy" ? held ? S.th < 0.2 ? 58 : 40 : 24 : k === "fx" || k === "fy" ? w * 0.82 : k === "dy" ? 19 : k === "look" ? 7 : k === "lean" ? o.mode === "roll" ? 40 : Math.min(w, 15) : k === "hip" ? w * 1.15 : k === "tw" ? 8 : k === "lx" || k === "ly" ? Math.min(w, 13) : w, k === "dy" ? 0.55 : k === "gx" || k === "gy" ? 0.82 : held || o.mode === "fly" ? 0.6 : 0.82, h);
      const j = joints(S.p), th = [j.kn, j.kf].map(k => Math.atan2(k[0], Math.max(0.01, k[1]))), hi = Math.max(...th), lo = Math.min(...th), seat = S.p.seat;
      cloth(S, h, G, vx, vy, rot, hi, lo, seat, gust, o);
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
    const on = spine(p), tw = p.tw || 0, sh = p.sh || 0, sn = on(SHOULDER + sh * 2.6, -0.4 - 2.6 * tw), sf = on(SHOULDER - sh * 1.2, 1.6 + 2.8 * tw), d = p.dy, ha = (p.hip || 0) + tw * 0.25, hx = 1.5 * Math.sin(ha);
    const [kn, an] = bones([0.4 + hx, 0.6], [p.nx, p.ny - d], THIGH, SHIN, -1), [kf, af] = bones([-0.8 - hx, 0.6], [p.fx, p.fy - d], THIGH, SHIN, -1), [en, hn] = bones(sn, [p.gx, p.gy - (p.gy < -30 && !p.open ? 0 : d * 0.3)], UPPER, FORE + 1.6, p.eb, true), [ef, hf] = bones(sf, [p.lx, p.ly], 10.4, 10.6, p.le ?? 1);
    return { on, sn, sf, kn, an, kf, af, en, hn, ef, hf, pn: 0.4 + hx, pf: -0.8 - hx, neck: on(NECK, 0.4 + tw * 0.3) };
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
  // A boot is two pieces: the shaft always follows the shin, and the foot turns under it at the ankle. In the air the toes trail
  // behind the leg; on the ground the sole lies where the pose puts it.
  const SHAFT = D("M-2.15 -5.6 C-0.8 -5.95 0.8 -5.95 2.15 -5.6 C2.15 -3.6 2 -1.9 2.15 -0.3 C2.3 1.5 0.9 2.5 -0.3 2.4 C-1.7 2.3 -2.5 1.2 -2.3 -0.3 C-2.1 -2 -2.25 -3.6 -2.15 -5.6 Z"), FOOT_ = D("M-2.2 -0.5 C-1.9 -2.1 1.5 -2.3 2.3 -0.8 C3.3 0.3 5.2 0.4 6.5 1.4 C7.4 2.1 7.6 2.9 7.3 3.5 C4.6 3.8 1.6 3.3 -2.2 3.5 C-2.8 2.4 -2.6 0.8 -2.2 -0.5 Z"), SOLE = D("M-2.4 3.2 C0.6 3.1 4.4 3.5 7.4 3.2 C7.6 3.9 7.2 4.3 6.5 4.3 C4.6 4.4 2.8 4 1.3 3.9 L0.9 4.6 H-2.3 C-2.6 4.2 -2.6 3.7 -2.4 3.2 Z"), CUFF = D("M-2.3 -5.7 C-0.8 -6.1 0.8 -6.1 2.3 -5.7 V-4.6 C0.8 -4.95 -0.8 -4.95 -2.3 -4.6 Z"), BRIM = D("M2.3 -0.8 C3.3 0.3 5.2 0.4 6.5 1.4"), FRONT = D("M2.1 -4.6 C2.1 -3.4 2 -1.9 2.15 -0.6"), turned = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
  const ankle = (s, ang, far, air) => { let r = clamp(turned(ang - s), -0.5, 1.05); return air ? Math.max(r, (far ? 0.72 : 0.85) * air * ease((turned(s) + 0.1) / 0.6)) : r; };
  const boot = (x, a, ang, far, knee, air) => { const s = knee ? Math.atan2(a[1] - knee[1], a[0] - knee[0]) - Math.PI / 2 : ang; const r = ankle(s, ang, far, air);
    put(x, a[0], a[1], s, x => { x.translate(0, 0.65); x.scale(0.86, 0.86); const skin = far ? "#573440" : lg(x, 4, -5, -3, 4, [[0, "#8d5749"], [1, "#4a2c37"]]), rim = far ? "rgba(240,168,112,.4)" : "rgba(240,168,112,.8)", edge = p => { if (!LOOK.printing) { x.strokeStyle = rim; x.lineWidth = 0.45; x.stroke(p); } };
      x.save(); x.translate(-0.2, 0.2); x.rotate(r); x.translate(0.2, -0.2); x.fillStyle = skin; x.fill(FOOT_); x.fillStyle = "#2a1a2a"; x.fill(SOLE); edge(BRIM); x.restore(); x.fillStyle = skin; x.fill(SHAFT); x.fillStyle = far ? "#8a5a50" : "#b57a58"; x.fill(CUFF); edge(FRONT); }); };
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
  function lantern(x) { shine(x, 0, 7, 17, C.glow || "255,204,124", 0.8); x.strokeStyle = "#3a2030"; x.lineWidth = 0.5; x.stroke(D("M-1.5 3 C-1.4 0.4 1.4 0.4 1.5 3")); x.fillStyle = "#3a2030"; x.fill(D("M-2.2 2.6 H2.2 V3.7 H-2.2 Z M-2 10.8 H2 V11.8 H-2 Z")); const h = x.createRadialGradient(0, 7.4, 0, 0, 7.4, 5); (C.glass || ["#fffef6", "#fff0c4", "#ffc873"]).forEach((c, i) => h.addColorStop([0, .6, 1][i], c)); x.fillStyle = LOOK.printing ? "#fff3cf" : h; x.fill(GLASS); x.strokeStyle = "rgba(58,32,48,.75)"; x.lineWidth = 0.42; x.stroke(GLASS); }
  const chain = (A, a, len, w, turn) => { const P = [[a[0], a[1], w[0]]]; let [X, Y] = a; A.forEach((an, i) => { X += Math.sin(an + turn) * len; Y += Math.cos(an + turn) * len; P.push([X, Y, w[i + 1]]); }); return P; };

  // Where the hand, the neck and the light are on the screen.
  function place(S, px, py, s, rot = 0, flip = false) { if (S.ball) { S.neck = LOOK.at(px, py, s, rot, [-1.6, -9.6], flip); S.hand = LOOK.at(px, py, s, rot, [11, 4], flip); S.lamp = LOOK.at(px, py, s, rot, [4.5, -0.5], flip); return S; } const j = joints(S.p), at = (X, Y) => LOOK.at(px, py, s, rot, [X, Y + S.p.dy], flip), la = S.p.lamp + rot * (flip ? -1 : 1); S.hand = at(j.hn[0], j.hn[1] - 1.4); S.neck = at(j.neck[0] - 1.4, j.neck[1] + 0.4); S.lamp = at(j.hf[0] + 2.1 + Math.sin(la) * 7, j.hf[1] + 1 + Math.cos(la) * 7); return S; }

  // Rolled up small: brow on her knees, boots tight in, the coat round her back and the light held inside. px, py is the
  // middle of the ball; low(turn) is how far below it she reaches, so that some part of her always touches the roof.
  const BACK = D("M4.4 -9.8 C1.4 -12.6 -3.6 -12.4 -7.4 -9.2 C-11.6 -5.6 -13 0.6 -11 5.6 C-9.8 8.8 -7.6 11 -4.6 12 C-2.8 12.6 -0.4 12.4 1 11.4 C2.6 10 1.6 7.6 0.8 5.4 C-0.2 2.4 0.4 -1.2 2.2 -3.4 C4 -5.6 5.8 -8 4.4 -9.8 Z"), SKIRT = D("M-10.6 6 C-9.6 9.4 -6.6 12.6 -2.6 13.4 C1.4 14 5.6 12.8 8.2 10.6 C7.4 8.6 6 7.6 4.6 7 C1.6 8.6 -4 8 -10.6 6 Z"), LINING = D("M8.4 10.9 C7.6 8.8 6.2 7.6 4.6 7 C5.2 9 5 11 4 12.9 Z");
  const EDGE = [[4, -11.4], [-3.4, -11.8], [-9.6, -7.2], [-12.2, 0], [-10.8, 6.4], [-6.4, 11.8], [0, 13.6], [6, 12.8], [13, 13.4], [5, 13.4], [13.6, 6], [14, 0], [13.4, -5], [10.4, -10]], low = a => Math.max(...EDGE.map(p => p[0] * Math.sin(a) + p[1] * Math.cos(a)));
  function drawBall(x, S, px, py, s, rot, flip) {
    x.save(); x.translate(px, py); x.rotate(rot); x.scale(flip ? -s : s, s); x.lineJoin = x.lineCap = "round"; LX = 7; LY = 0; const rim = "rgba(240,168,112,.8)", nk = [1.6, -7.8];
    tube(x, [[-3, 7.6, 3.4], [4, 2.6, 3], [10, -1.6, 2.4], [8, 4.4, 2.1], [5.4, 8.6, 1.6]], C.legFar || (LOOK.printing ? "#3f4577" : "#262a4c"), null); boot(x, [5.4, 8.8], 0.1, true);
    if (C.back) { x.save(); x.translate(-3, 5); x.rotate(0.45); x.scale(0.62, 0.62); C.back(x, S); x.restore(); } put(x, 4.4, -5.6, 0, lantern);
    put(x, nk[0], nk[1], 1.72, x => head(x, S), HEAD * 0.96);
    x.fillStyle = lg(x, 7, 0, -12, 3, [[0, COAT[1]], [0.4, COAT[0]], [1, COAT[2]]]); x.fill(BACK);
    tube(x, [[-1.6, 8.8, 3.6], [4.6, 3.8, 3.1], [10.8, -0.6, 2.5], [9.2, 5, 2.2], [7.4, 9, 1.7]], lg(x, 12, 0, -4, 14, (C.leg || (LOOK.printing ? ["#6a70a6", "#575c92", "#4a4f84"] : ["#565880", "#35385c", "#22264a"])).map((c, i) => [i / 2, c])), C.legRim || rim); boot(x, [7.2, 9.2], 0.16, false);
    x.fillStyle = "#8c4f48"; x.fill(LINING); x.fillStyle = lg(x, 8, 6, -11, 8, [[0, COAT[1]], [0.4, COAT[0]], [1, COAT[2]]]); x.fill(SKIRT); if (C.cloth) for (const w of [BACK, SKIRT]) { x.save(); x.clip(w); x.rotate(0.45); C.cloth(x, S); x.restore(); } if (C.trim) { x.strokeStyle = C.trim; x.lineWidth = 0.7; x.stroke(D("M-10.6 6 C-9.6 9.4 -6.6 12.6 -2.6 13.4 C1.4 14 5.6 12.8 8.2 10.6")); } x.strokeStyle = SEAM; x.lineWidth = 0.4; x.stroke(D("M-10.6 6 C-4 8 1.6 8.6 4.6 7 M-8.8 -7.6 C-5.6 -4.4 -4 0.6 -4.4 6.6 M-2.4 9 C-2.6 10.6 -3 12 -3.8 13"));
    x.fillStyle = C.button || "#8d5a48"; for (const b of C.noButtons ? [] : [[-3, 7.1], [-6.6, 6.4]]) { x.beginPath(); x.arc(b[0], b[1], 0.5, 0, 7); x.fill(); }
    tube(x, [[-3.2, -5.4, 3.7], [-0.6, 0.4, 3.1], [2, 3.4, 2.6], [6, 3.8, 2.1], [10, 3.6, 1.5]], lit(x, COAT), null); x.strokeStyle = SEAM; x.lineWidth = 0.36; x.stroke(D("M-6.6 -4.4 C-6 -1.6 -3.6 1.6 -1.2 3.8 C1.4 6 6 6 9.4 5.2 M-0.8 -2.8 C0.6 -0.2 2 0.8 5 1.6")); put(x, 11, 3.5, 1.5, x => { x.fillStyle = SKIN[0]; x.fill(FIST); x.strokeStyle = SKIN[2]; x.lineWidth = 0.22; x.stroke(KNUCKLE); });
    put(x, nk[0] - 0.4, nk[1] - 0.4, 1.2, x => { x.fillStyle = lg(x, 5, 1, -5, -1, (C.collar || ["#ffdb98", "#f3a04e", "#cc5f3a"]).map((c, i) => [i / 2, c])); x.beginPath(); x.ellipse(0, 0.4, 4.2, 2.1, 0.1, 0, 7); x.fill(); });
    x.restore(); return S;
  }

  // rot turns the whole body; flip looks left. o.tail draws her scarf too (the swing view draws its own).
  function draw(x, S, px, py, s, rot = 0, flip = false, o = {}) { const seam = SEAM; if (LOOK.printing) SEAM = "rgba(0,0,0,0)"; try { return drawn(x, S, px, py, s, rot, flip, o); } finally { SEAM = seam; } }
  // Sitting or kneeling, her scarf lies over her coat, from the collar down along her back: never through the ledge, never out from under the coat.
  const resting = S => S.mode === "sit" || S.mode === "kneel";
  function drawn(x, S, px, py, s, rot, flip, o) { if (S.ball) return (window.OURS && typeof NELL !== "undefined" && !C.id && !LOOK.printing && NELL.ball(x, S, px, py, s, rot, flip, shine)) ? S : drawBall(x, S, px, py, s, rot, flip);
    const p = S.p, j = joints(p), f = flip ? -1 : 1, down = rot * f; x.save(); x.translate(px, py); x.rotate(rot); x.scale(s * f, s); x.translate(0, p.dy); x.lineJoin = "round";
    const la = p.lamp + down, lampAt = [j.hf[0] + 2.1, j.hf[1] + 1]; LX = lampAt[0] + Math.sin(la) * 7; LY = lampAt[1] + Math.cos(la) * 7; if (window.OURS && typeof NELL !== "undefined" && !C.id && !LOOK.printing) { const m = x.getTransform(), got = NELL.draw(x, S, j, down, Math.hypot(m.a, m.b), (s, a, far) => ankle(s, a, far, S.fa || 0)); if (got) { LX = got[0] + Math.sin(got[2]) * 7.3; LY = got[1] + Math.cos(got[2]) * 7.3; shine(x, LX, LY, 19, "255,196,112", 0.5); x.restore(); return S; } } const on = j.on, coat = lit(x, COAT), rim = "rgba(240,168,112,.8)";
    // The coat below the waist: a back tail of three pieces and a front flap of two, each coming after the one above it. Far apart, they open and show the lining.
    const short = C.short || 0, seat = p.seat, wF = on(2, 4.8), wB = on(2, -4.8), bl = mix(mix(16.4, 7, seat), 4.6, short), fl = mix(mix(14, 8.6, seat), 3.8, short), cb = S.cb || [p.hemB, p.hemB, p.hemB], cf = S.cf || [p.hemF, p.hemF], floor = mix(99, 3.6, seat);
    const strip = (a, A, len, sit) => { const P = [a]; let [X, Y] = a; A.forEach((an, i) => { X += Math.sin(an) * len / A.length; Y += Math.cos(an) * len / A.length; P.push([X, sit ? Math.min(Y, floor) : Y + seat * 1.4 * (i + 1) / A.length]); }); return P; };
    const cg = Math.abs(cf[1] - cb[2]), ck = clamp(0.72 - 0.36 * cg, 0.2, 0.62), wM = on(2.4, 0), eB = strip(wB, cb, bl, true), eF = strip(wF, cf, fl), iB = strip(wM, cb.map((a, i) => mix(a, cf[i ? 1 : 0], ck)), bl * 0.97, true), iF = strip(wM, [mix(cf[0], cb[0], ck), mix(cf[1], cb[1], ck)], fl * 1.03), hB = eB[3], hF = eF[2];
    const flow = (g, P, back) => { const Q = back ? P.slice().reverse() : P; for (let i = 1; i < Q.length - 1; i++) { const m = i === Q.length - 2 ? Q[i + 1] : [(Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2]; g.quadraticCurveTo(Q[i][0], Q[i][1], m[0], m[1]); } };
    const hemTo = (g, a, b, r) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; g.quadraticCurveTo((a[0] + b[0]) / 2 - (b[1] - a[1]) / l * r, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * r, b[0], b[1]); };
    // Behind: the far leg, the lining, the hair.
    tube(x, [[j.pf, 0.6, 3.4], [mix(j.pf, j.kf[0], 0.55), mix(0.6, j.kf[1], 0.55), 2.9], [j.kf[0], j.kf[1], 2.35], [mix(j.kf[0], j.af[0], 0.5), mix(j.kf[1], j.af[1], 0.5), 2.1], [j.af[0], j.af[1], 1.5]], C.legFar || (LOOK.printing ? "#3f4577" : "#262a4c"), C.legRim || "rgba(240,168,112,.35)"); boot(x, j.af, p.tf, true, j.kf, S.fa || 0);
    if (seat < 0.5 && !short) { const g = new Path2D(); g.moveTo(...wB); flow(g, eB); hemTo(g, hB, hF, 1.2); flow(g, eF, true); g.closePath(); x.fillStyle = lg(x, wF[0], wF[1], hB[0], hB[1], [[0, "#8c4f48"], [0.6, "#a65e4c"], [1, "#6b3b4b"]]); x.fill(g); }
    tube(x, [[j.pn, 0.6, 3.5], [mix(j.pn, j.kn[0], 0.55), mix(0.6, j.kn[1], 0.55), 3], [j.kn[0], j.kn[1], 2.45], [mix(j.kn[0], j.an[0], 0.5), mix(j.kn[1], j.an[1], 0.5), 2.25], [j.an[0], j.an[1], 1.6]], lg(x, 12, 0, -10, 18, (C.leg || (LOOK.printing ? ["#6a70a6", "#575c92", "#4a4f84"] : ["#565880", "#35385c", "#22264a"])).map((c, i) => [i / 2, c])), C.legRim || rim); boot(x, j.an, p.tn, false, j.kn, S.fa || 0);
    // The arm that carries the lantern.
    const arm = (a, e, h, w, fill, r) => { const k = Math.hypot(h[0] - e[0], h[1] - e[1]) || 1, q = [h[0] - (h[0] - e[0]) / k * 1.4, h[1] - (h[1] - e[1]) / k * 1.4]; tube(x, [[a[0], a[1], w[0]], [mix(a[0], e[0], 0.55), mix(a[1], e[1], 0.55), w[1]], [e[0], e[1], w[2]], [mix(e[0], q[0], 0.55), mix(e[1], q[1], 0.55), w[3]], [q[0], q[1], w[4]]], fill, r); };
    if (C.lampBack) put(x, lampAt[0], lampAt[1] - 0.6, -la, x => C.lampBack(x, S)); arm(j.sf, j.ef, j.hf, [2.6, 2.3, 2, 1.7, 1.35], lit(x, C.coatFar || ["#d6c4b4", "#fff0d4", "#9d8a98"]));
    put(x, lampAt[0], lampAt[1] - 0.6, -la, x => { if (C.ringBack) C.ringBack(x, S); lantern(x); if (C.lampFront) C.lampFront(x, S); }); put(x, j.hf[0], j.hf[1], 0.1, x => { x.fillStyle = lg(x, 4, 1, 0, -2, [[0, SKIN[1]], [1, SKIN[0]]]); x.fill(HOLD); x.strokeStyle = SKIN[2]; x.lineWidth = 0.22; x.stroke(HOLDK); });
    const nk = j.neck, ht = p.look + (p.lean + p.bend * 0.65) * 0.35, hb = (X, Y) => [nk[0] + (X *= HEAD) * Math.cos(ht) - (Y *= HEAD) * Math.sin(ht), nk[1] + X * Math.sin(ht) + Y * Math.cos(ht)];
    if (o.tail && C.trail) C.trail(x, S, chain(S.tail, [nk[0] - 1.6, nk[1] + 0.4], 8.6, [1, 1, 1, 1, 1, 1, 1], down)); const scarf = (P, w) => tube(x, P, lg(x, nk[0], nk[1], nk[0] - w, nk[1] + (w > 20 ? 6 : 14), (C.scarf || ["#ffc678", "#f3a04e", "#dc6c40"]).map((c, i) => [i / 2, c])), null, false); if (o.tail && !C.noTail && !resting(S)) scarf(chain(S.tail, [nk[0] - 1.6, nk[1] + 0.4], 5.6, [1.7, 2, 2.3, 2.1, 2.3, 1.9, 1.1], down), 30);
    if (C.tail !== 0) tube(x, chain(S.hair, hb(-3.6, -7), C.tail || 3.3, C.tailW || [1.9, 2, 1.7, 1.1, 0.25], down), C.tailC || "#231c38", null); if (C.back) { x.save(); x.translate(...on(0, 0)); x.rotate(p.lean); C.back(x, S); x.restore(); } const face = () => put(x, nk[0], nk[1], ht, x => head(x, S), HEAD), up = (!(p.open > 0.5) || (S.re || 0) > 0.3 || S.mode === "fly") && Math.min(j.hn[1], j.en[1] + 2) < -20; if (!up) face();
    // The coat, one shape from collar to hem.
    const wd = C.wide || 1, tw = p.tw || 0, P = (u, v) => on(u, v * wd), br = 0.18 * Math.sin(S.t * 1.7), sr = (p.sh || 0) * 1.8, T = new Path2D(), B = new Path2D(), F = new Path2D();
    T.moveTo(...P(19.4, -1.6)); T.bezierCurveTo(...P(18.6, -3.4), ...P(17.6 + sr, -4.6), ...P(16 + sr, -4.8 - tw * 0.8)); T.bezierCurveTo(...P(13, -5 - tw * 0.6), ...P(11, -4.2), ...P(8.6, -3.7)); T.bezierCurveTo(...P(6.4, -3.7), ...P(4, -4.4), ...wB); T.quadraticCurveTo(...P(0.4, 0), ...wF); T.bezierCurveTo(...P(4.4, 4.5), ...P(6.4, 3.6), ...P(8.6, 3.7)); T.bezierCurveTo(...P(10.6, 4.1), ...P(12, 5 + tw * 0.6), ...P(14, 5 + br + tw * 0.7)); T.bezierCurveTo(...P(16.4, 4.8 + tw * 0.6), ...P(18, 4.2), ...P(19, 3.4)); T.closePath();
    const wav = Math.sin(S.t * 4.2) * clamp(Math.abs(S.v.hemB || 0) * 0.4 + 0.1);
    B.moveTo(...wB); flow(B, eB); hemTo(B, hB, iB[3], -1 - wav); flow(B, iB, true); B.closePath(); F.moveTo(...wM); flow(F, iF); hemTo(F, iF[2], hF, 1 - wav); flow(F, eF, true); F.closePath();
    x.fillStyle = coat; x.strokeStyle = coat; x.fill(B); x.fill(T); x.fill(F); if (C.cloth) { const U = new Path2D(); U.addPath(B); U.addPath(T); U.addPath(F); x.save(); x.clip(U); x.translate(...on(0, 0)); x.rotate(p.lean); C.cloth(x, S); x.restore(); }
    if (C.trim) { x.save(); x.strokeStyle = C.trim; x.lineWidth = .7; x.beginPath(); x.moveTo(...hB); hemTo(x, hB, iB[3], -1 - wav); x.moveTo(...iF[2]); hemTo(x, iF[2], hF, 1 - wav); flow(x, eF, true); x.stroke(); x.restore(); }
    // Seams: the opening down the front (it comes round to us when her chest turns), the belt, and the slit between the tail and the flap.
    x.lineCap = "round"; x.strokeStyle = LOOK.printing ? COAT[2] : SEAM; x.lineWidth = LOOK.printing ? 0.6 : 0.36; const fo = 3 - 3.6 * clamp(tw), hf = [mix(hF[0], iF[2][0], 0.2), mix(hF[1], iF[2][1], 0.2)]; x.beginPath(); x.moveTo(...P(17.4, Math.min(2.8, fo + 0.6))); x.bezierCurveTo(...P(13, fo + 0.4), ...P(9, fo - 0.4), ...P(3, 2.9)); x.quadraticCurveTo(mix(eF[1][0], iF[1][0], 0.2), mix(eF[1][1], iF[1][1], 0.2), ...hf); x.moveTo(...P(8.2, -3.6)); x.quadraticCurveTo(...P(7.5, 0), ...P(8.2, 3.7)); x.moveTo(...P(4.6, -0.4)); flow(x, cg > 0.8 ? [P(4.6, -0.4), wM, wM] : [P(4.6, -0.4), ...iF.slice(1)]); x.stroke();
    x.fillStyle = C.button || "#8d5a48"; if (tw > -0.35) for (const b of C.noButtons ? [] : [P(14.4, fo + 0.9), P(11, fo + 0.4), P(5.4, mix(3.7, fo + 0.7, 0.4)), P(1.8, 3.9)]) { x.beginPath(); x.arc(b[0], b[1], 0.46, 0, 7); x.fill(); }
    if (o.tail && !C.noTail && resting(S)) scarf([[nk[0] - 1.6, nk[1] + 0.6, 1.8], ...[[16, -3.9, 1.9], [12.4, -4.1, 1.9], [8.8, -3.6, 1.8], [5.6, -3.7, 1.8], [2.6, -4.3, 1.4]].slice(0, S.mode === "sit" ? 5 : 2).map(([u, v, w]) => [...P(u, v), w])], 10);   // kneeling, its end is behind her arm
    const strap = () => { if (C.front) { x.save(); x.rotate(p.lean); C.front(x, S); x.restore(); } }; if (!up) strap();
    const collar = () => put(x, nk[0], nk[1], (p.lean + p.bend * 0.65) * 0.6, x => { x.fillStyle = lg(x, 5, 1, -5, -1, (C.collar || ["#ffdb98", "#f3a04e", "#cc5f3a"]).map((c, i) => [i / 2, c])); x.beginPath(); x.moveTo(-3.6, -1.6); x.bezierCurveTo(-1, -2.9, 3, -2.7, 4, -1.3); x.bezierCurveTo(4.7, 0.2, 3.4, 2, 1, 2.6); x.bezierCurveTo(-1.6, 3.2, -4.4, 2.4, -4.8, 0.8); x.bezierCurveTo(-5, -0.2, -4.4, -1.1, -3.6, -1.6); x.fill(); }); if (!up) collar();
    const E = j.en, H = j.hn, fa = Math.atan2(H[0] - E[0], -(H[1] - E[1])); if (o.line) { x.strokeStyle = "#FFE9C4"; x.lineWidth = 0.85; x.beginPath(); x.moveTo(H[0], H[1] - 1); x.quadraticCurveTo(H[0] - 0.6, H[1] + 4, H[0] + Math.sin(down) * 8, H[1] + 1 + Math.cos(down) * 7); x.stroke(); }
    arm(j.sn, E, H, [4, 3.5, 2.75, 2.2, 1.5], LOOK.printing ? COAT[0] : coat, H[1] < -24 && !(p.open > 0.5) ? "rgba(255,236,200,.55)" : H[1] > -6 ? "rgba(122,88,108,.5)" : null); x.strokeStyle = SEAM; x.lineWidth = 0.34; put(x, E[0], E[1], fa, x => x.stroke(D("M-2.1 0.8 C-0.8 1.9 0.6 2 1.7 1.4 M-1.5 -8.4 L1.4 -8.4"))); put(x, j.sn[0], j.sn[1], Math.atan2(E[0] - j.sn[0], -(E[1] - j.sn[1])), x => x.stroke(D("M-3.6 1.6 C-1.6 3 1.4 3 3.4 1.8")));
    if (up) { strap(); face(); collar(); }   // a raised arm passes behind her head, so her face is never covered
    put(x, H[0], H[1], fa - 0.3 + (S.mode === "sit" ? 1 : S.mode === "kneel" ? 0.75 : 0), x => { x.fillStyle = lg(x, 3, -3, -2.5, 3.4, [[0, SKIN[1]], [0.5, SKIN[0]], [1, SKIN[2]]]); if (p.open > 0.5) { x.translate(0.2, 0.4); x.rotate(0.3); x.fill(PALM); } else { x.fill(FIST); x.strokeStyle = SKIN[2]; x.lineWidth = 0.22; x.stroke(KNUCKLE); x.fillStyle = "#efb98d"; x.fill(THUMB); } });
    x.restore(); return S;
  }
  // Half see-through, as one picture (so the joints don't show through each other).
  let pad = null;
  function faded(x, S, px, py, s, rot, flip, o, a, back = 0) { const m = Math.abs(x.getTransform().d) || 1, z = Math.ceil(70 * s * m) * 2; if (!pad) pad = document.createElement("canvas"); if (pad.width < z) pad.width = pad.height = z; const y = pad.getContext("2d"); y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, pad.width, pad.height); y.setTransform(m, 0, 0, m, z / 2 - px * m, z / 2 - py * m); draw(y, S, px, py, s, rot, flip, o); if (back) { y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = "source-atop"; const L = S.lamp || [px, py - 1e4], X = z / 2 + (L[0] - px) * m, Y = z / 2 + (L[1] - py) * m, g = y.createRadialGradient(X, Y, 0, X, Y, 8 * s * m); g.addColorStop(0.6, "rgba(104,58,62,0)"); g.addColorStop(1, `rgba(104,58,62,${back})`); y.fillStyle = g; /* the light in her hand keeps shining */ y.fillRect(0, 0, z, z); y.globalCompositeOperation = "source-over"; } const ga = x.globalAlpha; x.globalAlpha = ga * a; x.drawImage(pad, 0, 0, z, z, px - z / 2 / m, py - z / 2 / m, z / m, z / m); x.globalAlpha = ga; }
  // One still moment, for the icon and the ghost.
  function still(mode, o = {}) { const S = make(), v = { t: 0.6, vx: 12, vy: 4, ...o, mode, calm: true }; for (let i = 0; i < 160; i++) step(S, 0.02, v); S.blinkAt = S.t + 1e9; return S; }
  // Whoever carries the light (cast.js): the same bones and moves for everyone, in their own clothes. No one is given: the lamplighter.
  const cast = c => { C = c || {}; SKIN = C.skin || ["#c4835f", "#f6c69a", "#84504c"]; COAT = C.coat || ["#efe0c6", "#fffaee", "#a994a2"]; SEAM = C.seam || (C.coat ? "rgba(90,62,84,.5)" : "rgba(112,82,104,.5)"); };
  return { KEYS, cast, look: () => C, D, FOOT, low, make, step, place, draw, faded, still, joints };
})();
