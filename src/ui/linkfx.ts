// What a building does, drawn on the town: arcs from a building to what it boosts, with a
// "+X%" bubble on each, and little residents walking from homes to the shops near them. A
// light SVG layer over the 3D town (no extra draws in the scene), placed by the buildings'
// screen spots every frame while it shows. Used by the lot chooser (a preview of the role
// picked), when a building is placed (a short burst), and by the Needs chip (a ring round the
// best lot). Less motion: no drawing-in and no walkers, just the lines for a moment.
import { gfxLow } from "../render3d/quality";
import { esc, stillMotion } from "./dom";
import "./purpose.css";

/** Where a building stands on screen: its top (for the arcs) or its foot (for walkers). */
export type SpotFn = (key: string, top: boolean) => [number, number] | null;
export interface LinkTarget { key: string; label: string }
type Tone = "home" | "park" | "shop";

interface Run {
  from: string; targets: LinkTarget[]; tone: Tone; mode: "preview" | "burst" | "walk"; t0: number;
  /** Walkers: from → to pairs (keys), each with a few people. */
  walks: [string, string][];
}

const BURST_MS = 4200, WALK_MS = 3200;

export class LinkFx {
  private root: HTMLDivElement;
  private svg: SVGSVGElement;
  private runs: Run[] = [];
  private ringKey = ""; private ringUntil = 0;
  private raf = 0;
  /** (Pictures and tests: keep everything on screen, fully drawn.) */
  hold = false;

  constructor(private at: SpotFn) {
    this.root = document.createElement("div");
    this.root.className = "lk-layer";
    this.root.setAttribute("aria-hidden", "true");
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.root.appendChild(this.svg);
    (document.getElementById("tycity") ?? document.body).appendChild(this.root);
  }

  /** Lines from a building to what it boosts. "preview" stays until cleared; "burst" plays once. */
  show(from: string, targets: LinkTarget[], tone: Tone, mode: "preview" | "burst" = "burst", walks: [string, string][] = []): void {
    this.runs = this.runs.filter(r => r.mode === "walk" || (mode === "burst" && r.mode === "burst" && r.from !== from));
    this.runs.push({ from, targets: targets.slice(0, 8), tone, mode, t0: performance.now(), walks: walks.slice(0, 4) });
    this.go();
  }
  /** A few residents walking from a home to a shop (now and then, when the town is calm). */
  walk(pairs: [string, string][]): void {
    if (stillMotion() || gfxLow() || !pairs.length) return;
    this.runs.push({ from: "", targets: [], tone: "home", mode: "walk", t0: performance.now(), walks: pairs.slice(0, 3) });
    this.go();
  }
  /** A pulsing ring round a lot (the Needs chip's pick). */
  ring(key: string, ms = 6000): void { this.ringKey = key; this.ringUntil = performance.now() + ms; this.go(); }
  /** Takes the preview (and the ring) away. */
  clear(previewOnly = true): void {
    this.runs = this.runs.filter(r => r.mode !== "preview" && (previewOnly || r.mode === "walk"));
    if (!previewOnly) this.ringKey = "";
    this.go();
  }
  get busy(): boolean { return this.runs.length > 0 || !!this.ringKey; }
  /** A placement's burst of lines and bubbles is playing (the Needs chip steps aside for it). */
  get bursting(): boolean { return this.runs.some(r => r.mode === "burst"); }

  private go(): void { if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }

  private frame(): void {
    this.raf = 0;
    const now = performance.now(), still = stillMotion();
    this.runs = this.runs.filter(r => this.hold || r.mode === "preview" || now - r.t0 < (r.mode === "walk" ? WALK_MS : BURST_MS));
    if (this.ringKey && !this.hold && now > this.ringUntil) this.ringKey = "";
    let svg = "", html = "";
    for (const r of this.runs) {
      const e = this.hold ? 2000 : now - r.t0;
      const fade = r.mode === "burst" && !this.hold ? Math.max(0, Math.min(1, (BURST_MS - e) / 600)) : 1;
      const a = r.from ? this.at(r.from, true) : null;
      if (r.mode !== "walk" && a) {
        r.targets.forEach((tg, i) => {
          const b = this.at(tg.key, true);
          if (!b) return;
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.min(90, 26 + Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.28);
          const draw = r.mode === "preview" || still ? 1 : Math.max(0, Math.min(1, (e - i * 90) / 650));
          svg += `<path class="lk-arc ${r.tone}${r.mode === "preview" ? " pv" : ""}" d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}" pathLength="1" stroke-dasharray="${r.mode === "preview" ? "0.04 0.03" : `${draw} 1`}" style="opacity:${fade.toFixed(2)}"/>`;
          svg += `<circle class="lk-dot ${r.tone}" cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="5" style="opacity:${(draw >= 1 ? fade : 0).toFixed(2)}"/>`;
          // (A target off screen keeps its bubble at the screen's edge, on its line's side.)
          const vw = window.innerWidth, vh = window.innerHeight, bx = Math.max(72, Math.min(vw - 72, b[0])), by = Math.max(70, Math.min(vh - 120, b[1] - 14));
          if (tg.label && draw >= 0.98) html += `<span class="lk-bub ${r.tone}${bx !== b[0] || by !== b[1] - 14 ? " edge" : ""}" style="left:${bx.toFixed(0)}px;top:${(by + i * (bx !== b[0] ? 26 : 0)).toFixed(0)}px;opacity:${fade.toFixed(2)}">${esc(tg.label)}</span>`;
        });
        svg += `<circle class="lk-src ${r.tone}" cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="7" style="opacity:${fade.toFixed(2)}"/>`;
      }
      // Residents walking along the street from a home to a shop (people, not lines).
      if (!still && !gfxLow()) for (const [w, [fk, tk]] of r.walks.entries()) {
        const p = this.at(fk, false), q = this.at(tk, false);
        if (!p || !q) continue;
        for (let k = 0; k < 3; k++) {
          const f = this.hold ? 0.35 + k * 0.18 : (e - 300 - k * 380 - w * 150) / (WALK_MS - 900);
          if (f < 0 || f > 1) continue;
          const x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f - Math.abs(Math.sin(f * 40)) * 2;
          svg += `<g class="lk-walker" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" style="opacity:${(Math.min(1, f * 6, (1 - f) * 6) * fade).toFixed(2)}"><circle r="3.6" cy="-9" class="hd"/><rect x="-3" y="-6" width="6" height="8" rx="3" class="bd b${(k + w) % 4}"/></g>`;
        }
      }
    }
    if (this.ringKey) {
      const p = this.at(this.ringKey, false);
      if (p) svg += `<ellipse class="lk-ring${still ? "" : " pulse"}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" rx="46" ry="24"/>`;
    }
    this.svg.innerHTML = svg;
    // (Bubbles are HTML, for crisp text at any size.)
    for (const el of Array.from(this.root.querySelectorAll(".lk-bub"))) el.remove();
    if (html) this.root.insertAdjacentHTML("beforeend", html);
    this.root.hidden = !svg && !html;
    if (this.busy) this.go();
  }
}
