// What drifts through the air on a later island (data/isles.ts), drawn over the town like the
// weather: light snow on the snowy island, red and gold leaves in the autumn, specks of warm
// dust in the canyon and pollen in the jungle. Fewer than real weather, and none at all in
// Smooth graphics or with reduced motion.
import type { IsleFall } from "../data/isles";
import type { Paint } from "../render/paint";

interface Bit { x: number; y: number; v: number; s: number; ph: number; c: number }

const COUNT: Record<Exclude<IsleFall, "">, number> = { snow: 60, leaves: 18, dust: 26, pollen: 30 };
const LEAF = ["#d9481f", "#f08a24", "#f2c230", "#b8321a"];

export class IsleFallFx {
  private kind: IsleFall = "";
  private bits: Bit[] = [];

  private set(kind: IsleFall): void {
    this.kind = kind;
    // (A steady random, so the first frame looks the same every time.)
    let a = 12345;
    const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    this.bits = kind ? Array.from({ length: COUNT[kind] }, () => ({ x: r(), y: r(), v: 0.7 + r() * 0.6, s: 0.6 + r() * 0.8, ph: r() * 6.3, c: Math.floor(r() * LEAF.length) })) : [];
  }

  /** `k`: how much of the town is on screen (0 hides it). */
  draw(p: Paint, dt: number, kind: IsleFall, k: number): void {
    if (kind !== this.kind) this.set(kind);
    if (!kind || k < 0.05) return;
    const { ctx, view, env } = p, { W, H } = view, t = env.time;
    ctx.save();
    for (const b of this.bits) {
      if (kind === "snow") {
        b.y += dt * 0.06 * b.v; b.x += dt * 0.015 * Math.sin(t * 0.7 + b.ph);
      } else if (kind === "leaves") {
        b.y += dt * 0.05 * b.v; b.x += dt * (0.03 + 0.03 * Math.sin(t * 1.1 + b.ph));
      } else {
        // Dust and pollen float: a slow drift, rising a little.
        b.y -= dt * 0.012 * b.v; b.x += dt * 0.02 * Math.sin(t * 0.4 + b.ph);
      }
      if (b.y > 1.03) { b.y = -0.03; } else if (b.y < -0.03) b.y = 1.03;
      if (b.x > 1.03) b.x -= 1.06; else if (b.x < -0.03) b.x += 1.06;
      const x = b.x * W, y = b.y * H;
      if (kind === "snow") {
        ctx.globalAlpha = k * (0.45 + b.s * 0.3);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, 1 + b.s * 1.1, 0, Math.PI * 2); ctx.fill();
      } else if (kind === "leaves") {
        ctx.globalAlpha = k * 0.85;
        ctx.fillStyle = LEAF[b.c];
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5 * b.v + b.ph); ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + b.ph)));
        const s = 3 + b.s * 2.5;
        ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        ctx.globalAlpha = k * (0.25 + 0.25 * Math.sin(t * 1.3 + b.ph) ** 2);
        ctx.fillStyle = kind === "dust" ? "#ffe0a8" : "#fff6a0";
        ctx.beginPath(); ctx.arc(x, y, 0.8 + b.s * 0.9, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
}
