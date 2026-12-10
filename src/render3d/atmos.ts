// Buildaroo's town look, as a whole picture: the diorama camera, the late-afternoon light,
// the sky round the island and the final grade (with a tilt-shift blur on high graphics).
// Kept apart from renderer3d.ts so the camera and light numbers live in one place.
import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// ---------- Camera ----------

/** How far above the horizon the town camera looks down. (True isometric is 35.26°: a touch
 *  lower shows more of every facade, so the buildings read taller and closer.) */
export const TOWN_TILT = (32 * Math.PI) / 180;
/** The town camera's vertical field of view: a long lens, so the town stays calm and readable
 *  like the old straight-isometric view, with just enough perspective that it reads as a
 *  little model on a table (near things a bit bigger, far streets drawing together). */
export const TOWN_FOV = 24;
const ISO_ELEV = Math.asin(1 / Math.sqrt(3));
/** How much of a vertical drag moves along the island, relative to isometric (the ground is
 *  foreshortened a little more at the lower tilt). */
export const TILT_PAN = Math.sin(TOWN_TILT) / Math.sin(ISO_ELEV);
/** The town's default framing comes this much closer than the old fit-the-whole-island view
 *  (which left a grown town a small map in the middle of the phone): the player's blocks fill
 *  the screen, and the rest is a short drag (or a pinch out) away. */
export const TOWN_CLOSER = 1.9;
/** How far the player can pinch out: the whole island in view. */
export const TOWN_ZOOM_MIN = 0.32;
/** ...and in (a single building fills the screen). */
export const TOWN_ZOOM_MAX = 2.9;

/** Points the town's perspective camera at `target` so that, at the target's distance, one
 *  world unit is `S` screen pixels and the target lands at (cx, cy) on screen, exactly like
 *  the orthographic view it replaces (so every on-screen label, pan and fit stays right).
 *  Returns the camera's distance from the target. */
export function placeTownCamera(cam: THREE.PerspectiveCamera, target: THREE.Vector3, azimuth: number, S: number, cx: number, cy: number, W: number, H: number): number {
  const D = H / (2 * S) / Math.tan((TOWN_FOV * Math.PI) / 360);
  const hx = Math.cos(azimuth) + Math.sin(azimuth), hz = Math.cos(azimuth) - Math.sin(azimuth), hl = Math.hypot(hx, hz) || 1;
  const ce = Math.cos(TOWN_TILT) * D, se = Math.sin(TOWN_TILT) * D;
  cam.position.set(target.x + (hx / hl) * ce, target.y + se, target.z + (hz / hl) * ce);
  cam.up.set(0, 1, 0);
  cam.lookAt(target);
  const near = Math.max(2, D * 0.2), far = D + 420, f = near / (D * S);
  cam.near = near; cam.far = far; cam.fov = TOWN_FOV; cam.aspect = W / Math.max(1, H);
  // (An off-centre frustum: the target sits where the game wants it, not in the middle.)
  cam.projectionMatrix.makePerspective(-cx * f, (W - cx) * f, cy * f, -(H - cy) * f, near, far);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld();
  return D;
}

// ---------- Light ----------

/** Where the sun sits relative to what the camera looks at: behind the town on the right,
 *  fairly low (about 38° up), so every building throws a long soft shadow toward the viewer's
 *  left and its two visible faces read as one sunlit, one in warm shade. */
export const SUN_OFFSET = new THREE.Vector3(62, 112, -96);
/** The key light by day over the town: butter-gold, not orange. */
export const SUN_WARM = new THREE.Color(1, 0.9, 0.74);
/** The town's evening key light: honey-gold (the sun is already warm by day, so this is
 *  only a little deeper), never orange. */
export const TOWN_DUSK_SUN = new THREE.Color(1, 0.8, 0.56);
/** The town's evening fill: a soft cream, not the sunset sky's pink. */
export const TOWN_DUSK_FILL = new THREE.Color(0.96, 0.9, 0.84);
/** The sky half of the soft fill: a pale warm blue-lilac (shadows go soft lilac, never cold grey). */
export const HEMI_SKY = new THREE.Color(0.8, 0.84, 1.0);
/** The ground half: sunlit lawns and paving bouncing warm light up under eaves. */
export const HEMI_GROUND = new THREE.Color(0.62, 0.5, 0.36);

// ---------- Sky ----------

/** Paints the town's sky: a soft gradient from a clear warm blue overhead to a creamy haze at
 *  the horizon, a glow where the sun is, and a few flat stylised clouds. Drawn once per change
 *  into a small canvas (the scene background), so it costs nothing per frame. */
export function paintTownSky(g: CanvasRenderingContext2D, W: number, H: number, top: [number, number, number], bot: [number, number, number], night: number): void {
  const mix = (a: number[], b: number[], k: number) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const css = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const day = 1 - night;
  // (By day the top is softened toward a powdery blue and the bottom toward cream.)
  const t = mix(top, [126, 178, 222], 0.35 * day), b = mix(bot, [255, 236, 212], 0.45 * day);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, css(t));
  grad.addColorStop(0.55, css(mix(t, b, 0.55)));
  grad.addColorStop(0.85, css(mix(b, [255, 214, 186], 0.25 * day)));
  grad.addColorStop(1, css(b));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // The sun's glow, top right, warm.
  if (day > 0.05) {
    const gl = g.createRadialGradient(W * 0.86, H * 0.12, 0, W * 0.86, H * 0.12, H * 0.55);
    gl.addColorStop(0, `rgba(255,244,214,${0.55 * day})`);
    gl.addColorStop(1, "rgba(255,244,214,0)");
    g.fillStyle = gl;
    g.fillRect(0, 0, W, H);
  }
  // A few stylised clouds: flat-bottomed puffs with a lighter top and a soft lilac belly.
  const clouds: [number, number, number][] = [[0.18, 0.12, 0.2], [0.62, 0.07, 0.16], [0.82, 0.3, 0.13], [0.3, 0.38, 0.11], [0.55, 0.52, 0.09]];
  const lit = mix([255, 250, 240], [120, 120, 170], night), belly = mix([236, 222, 236], [70, 72, 120], night);
  for (const [cx, cy, s] of clouds) {
    const x = cx * W, y = cy * H, r = s * W;
    const puffs: [number, number, number][] = [[-0.9, 0, 0.55], [-0.35, -0.35, 0.75], [0.3, -0.25, 0.65], [0.85, 0.05, 0.5], [0, 0.05, 0.6]];
    g.save();
    g.beginPath();
    g.rect(x - r * 2, y - r * 2, r * 4, r * 2.2); // (flat bottoms)
    g.clip();
    for (const [dx, dy, pr] of puffs) {
      const px = x + dx * r, py = y + dy * r, rr = pr * r;
      const cg = g.createLinearGradient(0, py - rr, 0, py + rr);
      cg.addColorStop(0, css(lit, 0.92));
      cg.addColorStop(1, css(belly, 0.92));
      g.fillStyle = cg;
      g.beginPath(); g.ellipse(px, py, rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  if (night > 0) {
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,248,230,${night * (0.35 + (i % 5) * 0.12)})`;
      g.fillRect((i * 37.7) % W, (i * 91.3) % (H * 0.7), 1, 1);
    }
  }
}

// ---------- The final picture ----------

/** The last step of the picture on high graphics: tone mapping and sRGB (what three.js's
 *  output step does), a light sharpen, the colour grade, a soft vignette and a tilt-shift blur
 *  at the top and bottom of the screen, all in one full-screen pass. */
export class GradePass extends Pass {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly material: THREE.RawShaderMaterial;
  private readonly quad: FullScreenQuad;
  constructor() {
    super();
    this.uniforms = {
      tDiffuse: { value: null }, toneMappingExposure: { value: 1 },
      uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) }, uSharp: { value: 0.32 }, uCon: { value: 0.07 }, uVib: { value: 0.14 }, uVig: { value: 0.22 },
      uT: { value: 0 }, uWarm: { value: 0 }, uShim: { value: new THREE.Vector4() }, uAspect: { value: 0.5 }, uRays: { value: 0 },
      uTilt: { value: 0 }, uFocus: { value: 0.6 }, uBand: { value: 0.2 }, uTown: { value: 0 },
    };
    this.material = new THREE.RawShaderMaterial({
      name: "TownGrade",
      uniforms: this.uniforms,
      defines: { NEUTRAL_TONE_MAPPING: "", SRGB_TRANSFER: "" },
      vertexShader: `precision highp float;
        uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
        attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `precision highp float;
        uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uSharp; uniform float uCon; uniform float uVib; uniform float uVig;
        uniform float uT; uniform float uWarm; uniform vec4 uShim; uniform float uAspect; uniform float uRays;
        uniform float uTilt; uniform float uFocus; uniform float uBand; uniform float uTown;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        varying vec2 vUv;
        vec3 tm(vec3 c) { return NeutralToneMapping(c); }
        void main() {
          vec2 uv = vUv;
          // Heat shimmer: the air over the hot sand wobbles a little.
          if (uShim.w > 0.0) {
            vec2 d = (uv - uShim.xy) * vec2(uAspect, 1.0);
            float m = smoothstep(uShim.z, 0.0, length(d)) * uShim.w;
            uv += vec2(sin(uv.y * 140.0 + uT * 7.0), cos(uv.x * 110.0 + uT * 5.5)) * 0.0011 * m;
          }
          vec3 c = texture2D(tDiffuse, uv).rgb;
          // Tilt-shift: the top and bottom of the screen go softly out of focus, like a photo of
          // a model town; the band where the camera looks stays sharp.
          float blur = uTilt * smoothstep(uBand, uBand + 0.4, abs(vUv.y - uFocus));
          vec3 nb = texture2D(tDiffuse, uv + vec2(uTexel.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(uTexel.x, 0.0)).rgb
                  + texture2D(tDiffuse, uv + vec2(0.0, uTexel.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, uTexel.y)).rgb;
          if (blur > 0.04) {
            vec2 r = uTexel * blur;
            vec3 s = c * 0.5 + nb * 0.125;
            s += texture2D(tDiffuse, uv + r * vec2(2.6, 0.9)).rgb + texture2D(tDiffuse, uv + r * vec2(-2.6, -0.9)).rgb
               + texture2D(tDiffuse, uv + r * vec2(-0.9, 2.6)).rgb + texture2D(tDiffuse, uv + r * vec2(0.9, -2.6)).rgb
               + texture2D(tDiffuse, uv + r * vec2(1.6, -1.9)).rgb + texture2D(tDiffuse, uv + r * vec2(-1.6, 1.9)).rgb;
            c = s / 7.0;
          } else {
            // Crisp edges where it's in focus: a light sharpen (the picture minus a blur of its
            // four neighbours).
            c = max(c + (c - nb * 0.25) * uSharp, 0.0);
          }
          // (Tone mapping and sRGB first, as three.js's own output step does: the grade below works
          // on the picture as it will be seen.)
          c = sRGBTransferOETF(vec4(clamp(tm(c * toneMappingExposure), 0.0, 1.0), 1.0)).rgb;
          // A gentle S-curve: deeper shadows, brighter highlights, the middle left alone.
          c = mix(c, c * c * (3.0 - 2.0 * c), uCon);
          // Vibrance: dull colors get a little richer, already-bright ones stay as they are.
          float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, 1.0 + uVib * (1.0 - (mx - mn)));
          // The town's grade: shadows lifted toward a warm plum (never inky black or cold grey),
          // highlights eased toward cream (never pure white), a whisper of gold in the mids.
          if (uTown > 0.0) {
            float sh = 1.0 - smoothstep(0.0, 0.45, l), hi = smoothstep(0.62, 1.0, l);
            vec3 g = c;
            g += vec3(0.03, 0.017, 0.034) * sh;
            g *= mix(vec3(1.0), vec3(1.0, 0.975, 0.92), hi);
            g *= vec3(1.015, 1.0, 0.975);
            c = mix(c, g, uTown);
          }
          // A gentle vignette, so the eye goes to the middle of the screen.
          vec2 d = vUv - 0.5;
          c *= 1.0 - uVig * smoothstep(0.35, 0.85, length(d * vec2(1.0, 0.8)) * 1.25);
          // Soft rays of sunlight fanning down from the sun's corner (top right), slowly shifting.
          if (uRays > 0.0) {
            vec2 sv = (uv - vec2(1.05, 1.08)) * vec2(uAspect, 1.0);
            float ang = atan(sv.y, sv.x), fall = smoothstep(0.85, 0.0, length(sv));
            float bands = 0.55 + 0.45 * sin(ang * 26.0 + uT * 0.25) * sin(ang * 11.0 - uT * 0.17);
            c += vec3(1.0, 0.95, 0.8) * fall * fall * bands * uRays;
          }
          // Sunset: a warm golden light over everything.
          c = mix(c, c * vec3(1.12, 0.96, 0.8) + vec3(0.04, 0.015, 0.0), uWarm);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(this.material);
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose(): void { this.material.dispose(); this.quad.dispose(); }
}
