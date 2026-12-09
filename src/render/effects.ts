// Short-lived visual effects: sparkles, glass shards, dust, falling pieces and score popups.
import { clamp, hexRgb, lerp, mixRgb, rand, rgb, type RGB } from "../core/util";
import { DISPLAY_FONT } from "../data/constants";
import type { Look } from "../data/skins";
import type { Box } from "../logic/rules";
import type { Floor } from "../logic/sim";
import { drawBlock } from "./buildings";
import { footprint } from "./footprint";
import type { Shape } from "../data/shapes";
import { poly, type Paint } from "./paint";

interface Particle {
  kind: "spark" | "shard" | "dust";
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number;
  size: number;
  color: string;
  rot: number;
}

export interface Debris extends Floor {
  axis: "x" | "z";
  /** Drawn this many floors higher (a missed floor falls from where it was riding). */
  lift?: number;
  color: RGB;
  look: Look;
  vy: number;
  vside: number;
  life: number;
  /** Behind the tower (drawn before it) or in front. */
  back: boolean;
}

interface Popup {
  text: string;
  sub: string;
  y: number;
  life: number;
  color: string;
  big?: boolean;
  /** Its starting life (for the pop-in), and a little tilt so each one feels alive. */
  max: number;
  tilt: number;
}

export class Effects {
  particles: Particle[] = [];
  debris: Debris[] = [];
  popups: Popup[] = [];
  /** The current perfect streak and fever, for the screen-edge glow. */
  combo = 0;
  fever = false;
  private glow = 0;
  /** Residents' speech bubbles out of the tower's windows. */
  bubbles: { text: string; y: number; life: number; max: number; side: -1 | 1 }[] = [];
  /** Landing squash on the top floor, 1 to 0. */
  bounce = 0;
  /** Seconds since the last floor landed, and whether it was perfect (the 3D tower's fall
   *  and squash, see feel.ts). */
  landAge = 9;
  landPerfect = false;
  /** The tower's sway after a landing: the top's largest swing (world units), along which
   *  axis and which way, and seconds since the kick. */
  sway = { amp: 0, axis: "x" as "x" | "z", age: 9 };

  /** A floor just landed: start its fall and squash, and give the tower a push. */
  landed(perfect: boolean, swayAmp: number, axis: "x" | "z"): void {
    this.landAge = 0;
    this.landPerfect = perfect;
    this.sway = { amp: swayAmp, axis, age: 0 };
  }
  /** Outline flash on a perfect drop, 1 to 0. */
  flash = 0;
  flashGold = false;
  shake = 0;
  /** A small camera push-in on good drops. */
  punch = 0;
  whiteFlash = 0;
  /** A shockwave on perfect drops, drawn by the shader: center (0-1 screen), age in seconds, strength. */
  ripple = { x: 0.5, y: 0.5, age: 9, strength: 0 };

  startRipple(x: number, y: number, strength: number): void {
    this.ripple = { x, y, age: 0, strength };
  }

  clear(): void {
    this.particles = [];
    this.debris = [];
    this.popups = [];
    this.bubbles = [];
    this.bounce = this.flash = this.shake = this.punch = this.whiteFlash = 0;
    this.landAge = 9;
    this.sway = { amp: 0, axis: "x", age: 9 };
  }

  sparkle(b: Floor, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      const edge = Math.random(), onX = Math.random() < 0.5;
      const x = onX ? lerp(b.x0, b.x1, edge) : (Math.random() < 0.5 ? b.x0 : b.x1);
      const z = onX ? (Math.random() < 0.5 ? b.z0 : b.z1) : lerp(b.z0, b.z1, edge);
      this.particles.push({
        kind: "spark", x, z, y: b.y + 1,
        vx: (x - (b.x0 + b.x1) / 2) * 0.45, vz: (z - (b.z0 + b.z1) / 2) * 0.45,
        vy: rand(1, 3.2), life: rand(0.5, 1), max: 1, color, size: rand(2, 4.5), rot: 0,
      });
    }
  }

  shatter(p: Debris, glass: string): void {
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        kind: "shard", x: rand(p.x0, p.x1), z: rand(p.z0, p.z1), y: p.y + rand(0.2, 0.9),
        vx: rand(-3, 3) + (p.axis === "x" ? p.vside : 0), vz: rand(-3, 3) + (p.axis === "z" ? p.vside : 0),
        vy: rand(0, 3), life: rand(0.6, 1.1), max: 1.1, color: glass, size: rand(3, 6), rot: rand(0, 6),
      });
    }
  }

  dust(b: Floor): void {
    const corners = [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [(b.x0 + b.x1) / 2, b.z1], [b.x1, (b.z0 + b.z1) / 2]];
    for (const [x, z] of corners) {
      this.particles.push({ kind: "dust", x, z, y: b.y + 0.05, vx: rand(-0.6, 0.6), vz: rand(-0.6, 0.6), vy: 0.3, life: 0.5, max: 0.5, size: rand(4, 7), color: "#ffffff", rot: 0 });
    }
  }

  popup(text: string, sub: string, y: number, color = "#ffffff", life = 1.1, big = false): void {
    // A new label quickly fades the old ones of its size, so fast tapping never piles
    // "PERFECT" on top of "PERFECT".
    // One word at a time: a new one replaces whatever was showing.
    this.popups.length = 0;
    // The display font has no emoji: drop any, the words carry it.
    const clean = (x: string) => x.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, "").trim();
    this.popups.push({ text: clean(text), sub: clean(sub), y, life, color, big, max: life, tilt: rand(-0.07, 0.07) });
    if (this.popups.length > 4) this.popups.splice(0, this.popups.length - 4);
  }

  update(dt: number): void {
    this.bounce = Math.max(0, this.bounce - dt * 6);
    this.landAge = Math.min(9, this.landAge + dt);
    this.sway.age = Math.min(9, this.sway.age + dt);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.punch = Math.max(0, this.punch - dt * 2.5);
    this.whiteFlash = Math.max(0, this.whiteFlash - dt * 2);
    this.ripple.age += dt;
    for (const d of this.debris) {
      d.vy += 26 * dt;
      d.y -= d.vy * dt;
      const side = d.vside * dt;
      if (d.axis === "x") { d.x0 += side; d.x1 += side; } else { d.z0 += side; d.z1 += side; }
      if (d.frame) d.frame = d.axis === "x" ? { ...d.frame, x0: d.frame.x0 + side, x1: d.frame.x1 + side } : { ...d.frame, z0: d.frame.z0 + side, z1: d.frame.z1 + side };
      d.life -= dt * 0.7;
    }
    this.debris = this.debris.filter(d => d.life > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      p.vy -= (p.kind === "shard" ? 9 : p.kind === "dust" ? 0 : 3) * dt;
      p.life -= dt;
      if (p.kind === "shard") p.rot += dt * 8;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const p of this.popups) { p.life -= dt; p.y += dt * 1.3; }
    for (const b of this.bubbles) b.life -= dt;
    this.bubbles = this.bubbles.filter(b => b.life > 0);
    this.popups = this.popups.filter(p => p.life > 0);
  }

  drawDebris(p: Paint, back: boolean, shape: Shape): void {
    for (const d of this.debris) {
      if (d.back !== back) continue;
      const foot = shape.id === "square" ? undefined : footprint(shape, d, d.y, d.frame);
      drawBlock(p, d, d.y, d.y + 1, d.color, d.look, { alpha: clamp(d.life, 0, 1), kind: d.kind, foot });
    }
  }

  drawParticles(p: Paint): void {
    const { ctx, view } = p;
    for (const q of this.particles) {
      const [x, y] = view.project(q.x, q.y, q.z);
      const a = clamp(q.life / q.max * 1.6, 0, 1);
      const r = q.size * view.zoom;
      if (q.kind === "spark") {
        ctx.globalAlpha = a;
        ctx.fillStyle = q.color;
        ctx.beginPath();
        ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x + r * 0.5, y); ctx.lineTo(x, y + r * 1.6); ctx.lineTo(x - r * 0.5, y);
        ctx.closePath(); ctx.fill();
      } else if (q.kind === "shard") {
        ctx.globalAlpha = a;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(q.rot);
        ctx.fillStyle = rgb(mixRgb(hexRgb(q.color), [255, 255, 255], 0.4));
        ctx.beginPath(); ctx.moveTo(-r, -r * 0.4); ctx.lineTo(r, -r * 0.7); ctx.lineTo(0, r); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        const grow = 1 + (1 - q.life / q.max) * 2;
        ctx.globalAlpha = a * 0.45;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, r * grow, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** A bright outline that expands from a perfect floor. */
  drawFlash(p: Paint, t: Floor, shape?: Shape): void {
    if (this.flash <= 0) return;
    const { ctx, view } = p;
    const g = (1 - this.flash) * 2;
    // The floor's own outline (round, hexagon...), growing outward from its middle.
    let foot: [number, number][] = shape && shape.id !== "square" ? footprint(shape, t, t.y, t.frame) : [];
    if (foot.length < 3) foot = [[t.x0, t.z0], [t.x1, t.z0], [t.x1, t.z1], [t.x0, t.z1]];
    const cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2;
    const kx = 1 + g / Math.max(0.1, (t.x1 - t.x0) / 2), kz = 1 + g / Math.max(0.1, (t.z1 - t.z0) / 2);
    const pts = foot.map(([x, z]) => view.project(cx + (x - cx) * kx, t.y + 1, cz + (z - cz) * kz));
    ctx.strokeStyle = this.flashGold ? `rgba(255,210,63,${this.flash})` : `rgba(255,255,255,${this.flash})`;
    ctx.lineWidth = 4 * this.flash + 1;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
  }

  /** `minY` keeps popups below the score display at the top of the screen. */
  /** A resident says something from floor `y`, on the left or right side of the tower. */
  say(text: string, y: number, side: -1 | 1 = Math.random() < 0.5 ? -1 : 1): void {
    this.bubbles = [{ text, y, life: 2.6, max: 2.6, side }];
  }

  drawBubbles(p: Paint, top: Box, minY = 0): void {
    const { ctx, view } = p;
    for (const b of this.bubbles) {
      const edge = b.side < 0 ? view.project(top.x0, b.y + 0.5, top.z1) : view.project(top.x1, b.y + 0.5, top.z0);
      if (edge[1] < minY + 40 || edge[1] > view.H - 40) continue;
      const age = b.max - b.life, k = clamp(age / 0.25, 0, 1);
      const s = k >= 1 ? 1 : 1 + Math.sin(k * Math.PI) * 0.25 - (1 - k) * 0.8;
      ctx.save();
      ctx.globalAlpha = clamp(b.life * 3, 0, 1);
      ctx.font = `18px ${DISPLAY_FONT}`;
      const w = ctx.measureText(b.text).width + 30, h = 40;
      // The bubble sits against the screen edge on its side, clear of the tower.
      const ax = edge[0] + b.side * 10, bx = b.side < 0 ? 10 : view.W - w - 10, by = edge[1] - h - 14 - Math.sin(age * 3) * 2;
      if (b.side < 0 ? bx + w > edge[0] - 4 : bx < edge[0] + 4) continue; // no room beside the tower
      ctx.translate(ax, edge[1]);
      ctx.scale(Math.max(0.05, s), Math.max(0.05, s));
      ctx.translate(-ax, -edge[1]);
      ctx.shadowColor = "rgba(20,24,70,0.3)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 20); else ctx.rect(bx, by, w, h);
      ctx.fill();
      // The little tail pointing at the window.
      ctx.beginPath();
      const tx = clamp(ax, bx + 14, bx + w - 14);
      ctx.moveTo(tx - 7, by + h - 1);
      ctx.lineTo(edge[0], edge[1] - 4);
      ctx.lineTo(tx + 7, by + h - 1);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#2a1f6e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.text, bx + w / 2, by + h / 2 + 1);
      ctx.restore();
    }
    ctx.textBaseline = "alphabetic";
  }

  /** The screen's edges glow with the streak: warmer, brighter and pulsing faster the longer
   *  it runs, and fiery during a fever. */
  drawStreakGlow(p: Paint, dt: number, time: number): void {
    const { ctx, view } = p;
    const want = this.fever ? 1 : clamp((this.combo - 2) / 8, 0, 0.85);
    this.glow += (want - this.glow) * Math.min(1, dt * 4);
    if (this.glow < 0.02) return;
    const c: RGB = this.fever ? [255, 120, 40] : this.combo >= 8 ? [255, 79, 160] : this.combo >= 5 ? [255, 150, 60] : [90, 200, 255];
    const pulse = 0.75 + 0.25 * Math.sin(time * (4 + this.glow * 6));
    const a = this.glow * pulse * 0.55, W = view.W, H = view.H;
    const edge = Math.min(W, H) * (0.18 + this.glow * 0.12);
    const side = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`);
      g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    };
    side(0, 0, edge, 0, 0, 0, edge, H);
    side(W, 0, W - edge, 0, W - edge, 0, edge, H);
    side(0, H, 0, H - edge, 0, H - edge, W, edge);
  }

  drawPopups(p: Paint, _top: Box, minY = 0): void {
    const { ctx, view } = p;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const q of this.popups) {
      // Words sit in a band just under the score, never over the tower you're aiming at.
      const y = (minY || 150) + (q.big ? 40 : 34) - Math.min(q.max - q.life, 0.6) * 10;
      // Springy pop-in: overshoots, settles, then shrinks a touch as it fades.
      const age = q.max - q.life, k = clamp(age / 0.32, 0, 1);
      const spring = k >= 1 ? 1 : 1 + Math.sin(k * Math.PI * 1.5) * (1 - k) * 0.55 - (1 - k) * (1 - k) * 0.9;
      const scale = Math.max(0.05, spring) * (q.life < 0.25 ? 0.85 + q.life * 0.6 : 1);
      ctx.globalAlpha = clamp(q.life * 3, 0, 1);
      ctx.save();
      ctx.translate(view.W / 2, y);
      ctx.rotate(q.tilt * (q.big ? 1 : 0.5));
      ctx.scale(scale, scale);
      // Bigger words for longer streaks.
      const size = (q.big ? 36 : 28) + Math.min(this.combo, 14) * 0.9;
      if (q.big) {
        // Light rays turning slowly behind the big words.
        ctx.save();
        ctx.globalAlpha *= 0.55;
        ctx.rotate(age * 0.8);
        const rays = 12, R = size * 2.6;
        const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
        rg.addColorStop(0, q.color);
        rg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = rg;
        for (let i = 0; i < rays; i++) {
          const a0 = (i / rays) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, R, a0, a0 + Math.PI / rays * 0.7);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.font = `${size}px ${DISPLAY_FONT}`;
      const [r, g, b] = hexRgb(q.color);
      const dark = rgb(mixRgb([r, g, b], [20, 10, 50], 0.72));
      // A soft colored glow and a depth layer under a crisp white edge and a bright
      // gradient (modern and light, not a heavy arcade outline).
      ctx.save();
      ctx.shadowColor = q.color;
      ctx.shadowBlur = size * 0.6;
      ctx.fillStyle = dark;
      ctx.globalAlpha *= 0.85;
      ctx.fillText(q.text, 0, size * 0.1);
      ctx.restore();
      ctx.lineWidth = size * 0.12;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.strokeText(q.text, 0, 0);
      const grad = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.45);
      grad.addColorStop(0, rgb(mixRgb([r, g, b], [255, 255, 255], 0.65)));
      grad.addColorStop(0.5, q.color);
      grad.addColorStop(1, rgb(mixRgb([r, g, b], [0, 0, 0], 0.18)));
      ctx.fillStyle = grad;
      ctx.fillText(q.text, 0, 0);
      // A glossy highlight across the top half.
      ctx.save();
      ctx.beginPath();
      ctx.rect(-view.W, -size * 0.55, view.W * 2, size * 0.42);
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillText(q.text, 0, 0);
      ctx.restore();
      if (q.sub) {
        const sz = 13;
        ctx.font = `${sz}px ${DISPLAY_FONT}`;
        ctx.save();
        ctx.shadowColor = "rgba(30,20,90,0.7)";
        ctx.shadowBlur = 8;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(q.sub, 0, size * 0.62 + 4);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = "alphabetic";
  }

}

/** Shows where the sliding floor will land, to help aim. */
export function drawLandingShadow(p: Paint, mover: Box, top: Floor, bounce: number): void {
  const x0 = Math.max(mover.x0, top.x0), x1 = Math.min(mover.x1, top.x1);
  const z0 = Math.max(mover.z0, top.z0), z1 = Math.min(mover.z1, top.z1);
  if (x1 <= x0 || z1 <= z0) return;
  const y = top.y + 1 - bounce * 0.3, v = p.view;
  poly(p, [v.project(x0, y, z0), v.project(x1, y, z0), v.project(x1, y, z1), v.project(x0, y, z1)], "rgba(10,20,50,0.22)");
}

/** Beginner guide: a dashed outline where the sliding floor should land. It turns green
 *  when tapping now would be a perfect drop. */
export function drawGuide(p: Paint, top: Floor, moverY: number, ready: boolean, shape?: Shape): void {
  const { ctx, view, env } = p;
  const y0 = moverY, y1 = moverY + 1;
  const P = (x: number, y: number, z: number) => view.project(x, y, z);
  // The top floor's own outline (round, hexagon...), not just its bounding box.
  let foot: [number, number][] = shape && shape.id !== "square" ? footprint(shape, top, top.y, top.frame) : [];
  if (foot.length < 3) foot = [[top.x0, top.z0], [top.x1, top.z0], [top.x1, top.z1], [top.x0, top.z1]];
  const pts = foot.map(([x, z]) => P(x, y1, z));
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = ready ? "#8ce99a" : `rgba(255,255,255,${0.55 + Math.sin(env.time * 6) * 0.25})`;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  // Drop lines from the outline's left, right and nearest points.
  const sx = foot.map(([x, z]) => P(x, y1, z)[0]);
  const near = foot.reduce((b, q) => (q[0] + q[1] > b[0] + b[1] ? q : b));
  for (const [x, z] of [foot[sx.indexOf(Math.min(...sx))], foot[sx.indexOf(Math.max(...sx))], near]) {
    const [ax, ay] = P(x, y1, z), [bx, by] = P(x, y0, z);
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
  }
  ctx.stroke();
  if (ready) {
    ctx.globalAlpha = 0.25;
    poly(p, pts, "#8ce99a");
  }
  ctx.restore();
}

/** During a streak: a thin solid outline round the top floor's rim (where the moving floor
 *  lands), dark outside and light inside, so it stays readable through the fever glow, the
 *  glass tint and the night bloom. */
export function drawLandingEdge(p: Paint, top: Floor, y: number, shape?: Shape): void {
  const { ctx, view } = p;
  let foot: [number, number][] = shape && shape.id !== "square" ? footprint(shape, top, top.y, top.frame) : [];
  if (foot.length < 3) foot = [[top.x0, top.z0], [top.x1, top.z0], [top.x1, top.z1], [top.x0, top.z1]];
  const pts = foot.map(([x, z]) => view.project(x, y, z));
  ctx.save();
  ctx.lineJoin = "round";
  const path = () => { ctx.beginPath(); pts.forEach(([x, yy], i) => (i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy))); ctx.closePath(); };
  path(); ctx.lineWidth = 3; ctx.strokeStyle = "rgba(20, 24, 70, 0.55)"; ctx.stroke();
  path(); ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(255, 255, 255, 0.85)"; ctx.stroke();
  ctx.restore();
}
