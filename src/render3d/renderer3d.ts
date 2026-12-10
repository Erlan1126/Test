// The game drawn in real 3D on the graphics chip (WebGL, through three.js): lit and
// shadowed buildings, glass that reflects, windows that glow at night. The camera matches
// the old isometric view exactly, so anything drawn in 2D on the overlay canvas on top
// (score popups, sparks, rain, labels) lines up with the 3D scene underneath.
import * as THREE from "three";
import { easeOutBack, keepVolume, riseSpring } from "../core/ease";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { clamp, lerp, mixRgb, rand, rgb, type RGB } from "../core/util";
import { HOVER, fallOffset, playZoom, squashScale, swayAt } from "../logic/feel";
import { BLOCK_SIZE, ISLAND, MILESTONES, UI_FONT } from "../data/constants";
import { LAND } from "../data/land";
import type { Look } from "../data/skins";
import { shapeById, type Shape } from "../data/shapes";
import { skinById } from "../data/skins";
import type { Floor, FloorKind, PowerUp } from "../logic/sim";
import { landmarkIndex, metersFor, type Box } from "../logic/rules";
import type { SkylineTower } from "../logic/skyline";
import { drawLandmarkLabel, drawLandmarkShape, landmarkAspect, Weather } from "../render/atmosphere";
import { floorColor, lookFor } from "../render/buildings";
import { drawGuide, drawLandingEdge, Effects, type Debris } from "../render/effects";
import { clipConvex, footprint, type XZ } from "../render/footprint";
import { ISO_X, View, type Env, type Paint } from "../render/paint";
import type { Frame, Shot } from "../render/renderer";
import { clockSky, nightAt, skyAt, sunAt } from "../render/scenery";
import { t } from "../i18n";
import { facadeFor } from "./facade";
import { boxFoot, FH, prism } from "./geom";
import { buildIsland, type IslandAnim } from "./world";
import { kitVersion } from "./kitmodels";
import { gfxLow, gfxVersion, setGfxLow } from "./quality";
import { buildParade, type Parade, type ParadeTheme } from "./parade";
import { buildBigScene, type BigPlace, type BigScene } from "./bigevents";
import type { BigKind } from "../logic/bigevents";
import { CITY_LOTS, buildBizCity, lotPos, plotPos, streetFocus, townBounds, type BizCity, type BizStyle } from "./bizcity";
import { buildRoof, roofFor, type RoofKind } from "./rooftops";
import { TownRainbow } from "./rainbow";
import { SkyLife } from "./skylife";
import { GradePass, HEMI_GROUND, HEMI_SKY, TOWN_DUSK_FILL, TOWN_DUSK_SUN, SUN_OFFSET, SUN_WARM, TILT_PAN, TOWN_CLOSER, TOWN_ZOOM_MAX, TOWN_ZOOM_MIN, paintTownSky, placeTownCamera } from "./atmos";
import { BizJuice } from "./bizjuice";
import { IsleFallFx } from "./islefall";
import type { IsleNow } from "../data/isles";
import { HAS_CITY } from "../edition";
import { reportError } from "../diag";

/** Most triangles the landing shadow can need (round floors have many sides). */
/** The home screen's best tower is shown at most this many floors high. */
const HOME_FLOORS = 12;
/** Seconds it takes to rise on the home screen, and to sink when a tower starts. */
const HOME_RISE = 1.1, HOME_SINK = 0.35;
const SHADOW_MAX = 128;
// Line icons on a 24-unit grid, drawn white on the power-up badges and ghost tags.
const POWER_ICON: Record<PowerUp, string> = {
  slow: "M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9",
  wide: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9M12 11.2v1.6",
  steady: "M5 19c0-8 5-13 15-14-1 10-6 15-14 15M5 19l7-7",
};
const MAGNET_ICON = "M6 4v8a6 6 0 0 0 12 0V4M6 4h4v8a2 2 0 0 0 4 0V4h4M6 8h4M14 8h4";
const GHOST_ICON = "M5 21V10a7 7 0 0 1 14 0v11l-2.5-2-2.3 2-2.2-2-2.2 2-2.3-2zM9.5 10.5v1M14.5 10.5v1";
const ICON_PATHS = new Map<string, Path2D>();
const iconPath = (d: string): Path2D => { let p = ICON_PATHS.get(d); if (!p) { p = new Path2D(d); ICON_PATHS.set(d, p); } return p; };
/** The camera sits this far from what it looks at, along (1, 1, 1). */
const CAM_DIST = 160;
/** Seconds the first home screen's sunrise takes to warm into the day. */
const DAWN = 2.5;
/** Pixels per world unit, relative to the 2D view's scale (true isometric). */
const ISO_SCALE = ISO_X / Math.SQRT1_2;

const toColor = (c: RGB) => new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255);
/** Where district islands float around the home island (world units, height in floors). */
const DISTRICT_SLOTS = [
  { x: -38, z: -38, y: 3 }, { x: -46, z: -22, y: 1 }, { x: -22, z: -46, y: -3 },
  { x: -58, z: -40, y: -14 }, { x: -40, z: -58, y: 4 }, { x: -64, z: -64, y: -6 },
];
/** Where Skyhaven Inc.'s business district floats. */
const BIZ_SLOT = { x: 48, z: -48, y: 0 };
/** How close the camera comes over the district. */
const BIZ_ZOOM = 1.18;
/** How close the camera comes to a tapped building (the first visit's close look). */
const SEL_ZOOM = 2.0;
/** Floors merged per block. */
const CHUNK = 16;

/** Bakes a floor's color into its vertices: walls in the color, the roof a little lighter. */
function paintGeo(geo: THREE.BufferGeometry, c: RGB): void {
  const wall = toColor(c), roof = toColor(c.map(v => Math.min(255, v * 1.12)) as RGB);
  const nor = geo.attributes.normal as THREE.BufferAttribute, n = nor.count;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = nor.getY(i) > 0.9 ? roof : wall;
    out[i * 3] = k.r; out[i * 3 + 1] = k.g; out[i * 3 + 2] = k.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
}

/** Merges floors into one geometry with all walls first (material 0) and all roofs after
 *  (material 1), so a whole block draws in two steps. */
function mergeWithGroups(geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  const part = (g: THREE.BufferGeometry, k: number) => {
    const gr = g.groups[k], p = g.clone();
    p.setIndex(Array.from(g.index!.array.slice(gr.start, gr.start + gr.count)));
    p.clearGroups();
    return p;
  };
  const walls = mergeGeometries(geos.map(g => part(g, 0)), false);
  const roofs = mergeGeometries(geos.map(g => part(g, 1)), false);
  if (!walls || !roofs) return null;
  const merged = mergeGeometries([walls, roofs], true);
  walls.dispose(); roofs.dispose();
  return merged;
}

/** Can this device draw WebGL? (Very old phones and some browsers can't.) */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

interface FloorMats { wall: THREE.MeshStandardMaterial; roof: THREE.MeshStandardMaterial }

export class Renderer3D {
  readonly view = new View();
  readonly fx = new Effects();
  readonly weather = new Weather();
  private readonly ctx: CanvasRenderingContext2D;
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  // A tight near/far range keeps depth precise on phones (some have 16-bit depth
  // buffers), so flat things like roads and water don't flicker against the lawn.
  private readonly ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 20, CAM_DIST + 260);
  /** Buildaroo's town is seen through a long-lens perspective camera (see atmos.ts), framed
   *  exactly like the straight-isometric one (the tower game keeps that). */
  private readonly pcam = new THREE.PerspectiveCamera();
  private cam: THREE.OrthographicCamera | THREE.PerspectiveCamera = HAS_CITY ? this.pcam : this.ocam;
  private readonly renderPass: RenderPass;
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x6a5a4a, 1.2);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.2);
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly envScene = new THREE.Scene();
  private readonly envSky: THREE.Mesh;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envKey = "";
  /** The island whose sky colors are showing (each island has its own sky). */
  private skyTheme = "";
  /** A later island's look (data/isles.ts): its sky, light, lying snow and what drifts by. */
  private isle: IsleNow | null = null;
  private readonly isleFall = new IsleFallFx();
  private skyExtra = "";
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  /** The last touch: livelier colors and a soft vignette (off in low quality). */
  private readonly grade: GradePass;
  private readonly env: Env = { nf: 0, skyTop: [0, 0, 0], skyBot: [0, 0, 0], climb: 0, time: 0, low: false, post: false };
  private readonly paint: Paint;
  // Scratch objects reused every frame (making new ones each frame makes the phone pause
  // now and then to clean up).
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpC = new THREE.Color();
  /** Less motion (the phone's setting or the game's): no screen shake or flashes. */
  private readonly calmMq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  private get calm(): boolean {
    return !!this.calmMq?.matches || (typeof document !== "undefined" && document.documentElement.classList.contains("still"));
  }
  private dpr = 1;
  private low = false;

  // Sky
  private readonly skyCanvas = document.createElement("canvas");
  private readonly skyTex: THREE.CanvasTexture;
  private skyKey = "";

  // Island
  private island: THREE.Group | null = null;
  private islandAnim: IslandAnim | null = null;
  private islandKey = "";

  // Tower
  private readonly tower = new THREE.Group();
  private chunks: { floors: Floor[]; obj: THREE.Group }[] = [];
  private tail: { floor: Floor; mesh: THREE.Mesh }[] = [];
  private firstBuilt: Floor | null = null;
  private warmMats: THREE.Material[] = [];
  private topMesh: THREE.Mesh | null = null;
  private topOf: Floor | null = null;
  private towerKey = "";
  private readonly mats = new Map<string, FloorMats>();
  private readonly wallMats = new Set<THREE.MeshStandardMaterial>();
  private moverMesh: THREE.Mesh | null = null;
  private moverOf: unknown = null;
  private readonly landShadow: THREE.Mesh;
  private readonly roofGear = new THREE.Group();
  private roofKey = "";
  /** Shared shader inputs: the glass ripple after a perfect drop, rain and snow. */
  private readonly fxU = {
    uTime: { value: 0 }, uRipY: { value: -999 }, uRipAmp: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 },
    /** The sky's color (reflected in the glass), where the camera looks, and fever glow. */
    uSky: { value: new THREE.Color(0.5, 0.7, 1) }, uFocusY: { value: 0 }, uFever: { value: 0 },
  };
  /** Materials (the lawn) that turn white when it snows. */
  private snowable: THREE.MeshStandardMaterial[] = [];
  /** Little floating rocks under the island: hidden on the home screen, where they
   *  peeked through the glass buttons at the bottom. */
  private floaters: THREE.Object3D[] = [];
  /** Home screen camera: a slow sunrise intro, then a gentle sway around the island. */
  private menuTime = 0;
  private introDone = false;
  private azimuth = 0;
  private shown = false;

  // Falling pieces
  private readonly debrisMeshes = new Map<Debris, THREE.Mesh>();

  // Landmark silhouette and clouds
  private readonly landmark: THREE.Mesh;
  private landmarkIndex = -1;
  /** The previous island, freed after the new one's first frame (see updateIsland). */
  private oldIsland: THREE.Group | null = null;
  /** Getting the first island's shaders ready before showing it (see updateIsland). */
  private compiling = false;
  private precompiled = false;
  /** The tower's floor shaders, prepared once the first frame is up (see updateTower). */
  private warmLater: (() => void) | null = null;
  private shownAt = 0;
  /** Buildaroo at launch: the town waits (until this time) for the artist-made models. */
  private kitWaitUntil = 0;
  private kitWaiting = false;
  private readonly clouds: THREE.Sprite[] = [];
  /** Birds, balloons and planes passing behind a growing tower. */
  readonly sky = new SkyLife();

  // Skyline island
  private skyline: THREE.Group | null = null;
  /** Your best tower, standing on the building spot on the home screen. */
  private home: THREE.Group | null = null;
  private homeKey = "";
  /** 0 to 1: how far it has risen (it sinks away when a tower starts, rises again after). */
  private homeK = 0;
  private skylineKey = "";
  private skylineIn: unknown = null;
  private biz: BizCity | null = null;
  private bizKey = "";
  /** How much snow lies on the town (0 to 1): its roofs, lawns and squares turn white. */
  private readonly townSnow = { value: 0 };
  private snowShown = false;
  /** A rainbow over the town after rain (the app sets it from data/season.ts rainbowNow). */
  rainbow = false;
  private readonly rainbowFx = new TownRainbow();
  private bizCafeIn: unknown = null;
  /** Each business's stage at the last rebuild (-1 while not open). */
  private bizPrev = new Map<string, number>();
  /** Where on Main Street the camera looks (eases as the street grows). */
  /** The first-visit close-up of the starter tower (allowed closer than the island's width). */
  private bizFraming = false;
  private bizLook = { x: 0, z: 0, zoom: 1, tx: 0, tz: 0, tzoom: 1 };
  /** How fast the town camera is gliding (its spring, see bizLive). */
  private bizVel = { x: 0, z: 0, zoom: 0 };
  /** When the selection ring last moved to a building (it pops in). */
  private selRingAt = 0;
  /** The glowing ring under the selected building. */
  private selRing: THREE.Mesh | null = null;
  /** Cranes over buildings under construction, by job. */
  private craneMap = new Map<string, THREE.Group>();
  private cranes(list: { kind: string; id: string }[]): void {
    if (!this.biz) return;
    const want = new Set<string>(), t = performance.now() / 1000;
    for (const j of list) {
      let at: { x: number; z: number; y: number } | null = null;
      if (j.kind === "home") { const h = this.biz.homes().find(x => x.key === j.id); if (h) at = { x: h.x, z: h.z, y: h.y }; }
      else if (j.kind === "land") { const k = LAND.findIndex(l => l.id === j.id); at = k >= 0 ? this.biz.landAt(k) : null; }
      else if (j.kind === "terrace") { const p = plotPos(); at = { x: p.x + 2.4, z: p.z, y: 0 }; }
      if (!at) continue;
      const key = `${j.kind}:${j.id}`;
      want.add(key);
      let c = this.craneMap.get(key);
      if (!c) { c = makeCrane(); this.scene.add(c); this.craneMap.set(key, c); }
      c.position.set(BIZ_SLOT.x + at.x + 1.3, BIZ_SLOT.y + at.y + 0.2, BIZ_SLOT.z + at.z - 1.3);
      c.visible = this.bizK > 0.5;
      const jib = c.userData.jib as THREE.Object3D;
      jib.rotation.y = Math.sin(t * 0.4 + at.x) * 1.1;
    }
    for (const [k, c] of this.craneMap) if (!want.has(k)) { this.scene.remove(c); disposeTree(c); this.craneMap.delete(k); }
  }
  private bizIn: unknown = null;
  private bizStyleKey = "";
  /** 0 = looking at the home island, 1 = over the business district. */
  private bizK = 0;
  /** A building's card is open (the district sits higher to make room). */
  private bizCardK = 0;
  private districtsIn: unknown = null;

  constructor(private readonly canvas: HTMLCanvasElement, glCanvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.paint = { ctx: this.ctx, view: this.view, env: this.env };
    glCanvas.hidden = false;
    document.body.classList.add("webgl"); // the scene fades in on its first full frame
    this.gl = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: "high-performance" });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    // The phone took the graphics chip away (memory pressure, or the app was in the
    // background too long): worth knowing how often that happens out there.
    glCanvas.addEventListener("webglcontextlost", () => reportError(new Error("WebGL context lost")));
    // Checking every new shader for errors makes the browser stop and wait for it to finish
    // compiling, a visible hitch each time. The shaders are fixed and tested, so only check
    // when asked to (?shadercheck).
    this.gl.debug.checkShaderErrors = new URLSearchParams(location.search).has("shadercheck");
    // Neutral tone mapping keeps colors rich instead of washing them out.
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.toneMappingExposure = 1;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap; // soft enough with a small radius, and cheaper
    // If the phone takes the graphics away (low on memory, or the app went to the background)
    // and then gives them back, everything is rebuilt fresh: shaders, the town and the shadow
    // map, instead of carrying on half-drawn.
    this.gl.domElement.addEventListener("webglcontextrestored", () => {
      this.scene.traverse(o => { const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) x.needsUpdate = true; });
      this.bizKey = "";
      this.bizIn = null as unknown as typeof this.bizIn;
      this.shadowAt.set(1e9, 0, 0);
      this.gl.shadowMap.needsUpdate = true;
    });
    // Reflections start from a soft studio light; once the sky is known, the glass
    // reflects the real sky instead (see updateEnvironment).
    this.pmrem = new THREE.PMREMGenerator(this.gl);
    // (At the same small size as the sky ones, so shaders prepared now stay valid.)
    const room = new RoomEnvironment();
    this.envTarget = this.pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
    this.scene.environment = this.envTarget.texture;
    room.dispose();
    this.scene.environmentIntensity = 0.9;
    this.envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0.3, 0.6, -0.7) }, sunCol: { value: new THREE.Color(1, 0.95, 0.85) } },
      vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bot; uniform vec3 gnd; uniform vec3 sun; uniform vec3 sunCol; varying vec3 vDir;" +
        "void main() { float h = vDir.y; vec3 c = mix(bot, top, smoothstep(-0.1, 0.7, h));" +
        "c = mix(c, gnd, smoothstep(0.0, -0.4, h));" +
        "float s = max(dot(normalize(vDir), normalize(sun)), 0.0); c += sunCol * (pow(s, 400.0) * 18.0 + pow(s, 12.0) * 0.5);" +
        "gl_FragColor = vec4(c, 1.0); }",
    }));
    this.envScene.add(this.envSky);
    // Buildaroo: start unpacking the town's models now, while the rest of the game starts up.
    if (HAS_CITY) kitVersion();
    // A soft glow on the brightest things (sun glints on glass, lit windows at night).
    // The glow pass draws the scene off screen first; give that image edge smoothing
    // (multisampling) too, or edges turn jagged whenever the glow is on.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.gl, target);
    this.renderPass = new RenderPass(this.scene, this.cam);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.45, 0.92);
    this.composer.addPass(this.bloom);
    // Tone mapping, sharpen, colour grade, vignette and (in town) the tilt-shift, in one pass.
    this.grade = new GradePass();
    this.composer.addPass(this.grade);

    // (The town's sky has clouds drawn in, so it needs a few more pixels.)
    this.skyCanvas.width = HAS_CITY ? 192 : 64; this.skyCanvas.height = HAS_CITY ? 384 : 256;
    this.skyTex = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.skyTex;
    // Only far things (the skyline island, distant rocks) fade into the sky.
    this.scene.fog = new THREE.Fog(0xbfe8fb, CAM_DIST + 45, CAM_DIST + 190);

    this.scene.add(this.hemi, this.sun, this.sun.target, this.tower);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 260;
    this.sun.shadow.bias = -0.0004;
    // (The town's shadows are a little softer: a sunny afternoon, not a spotlight.)
    this.sun.shadow.radius = HAS_CITY ? 3 : 2;
    this.sun.shadow.normalBias = 0.03;

    // The landing shadow takes the exact shape of the overlap, so it is rebuilt in place.
    const shadowGeo = new THREE.BufferGeometry();
    shadowGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SHADOW_MAX * 9), 3).setUsage(THREE.DynamicDrawUsage));
    this.landShadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x0a1432, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    this.landShadow.frustumCulled = false;
    this.landShadow.renderOrder = 2;
    this.scene.add(this.landShadow);

    // The finished tower's rooftop (antenna, garden, helipad, spire or crown).
    this.roofGear.visible = false;
    this.scene.add(this.roofGear);

    this.landmark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }));
    this.landmark.renderOrder = -1;
    this.scene.add(this.landmark);
    this.scene.add(this.sky.group);

    const cloudTex = makeCloudTexture();
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.9, fog: false }));
      const size = rand(12, 26);
      s.scale.set(size, size * 0.55, 1);
      // Spread from the island up past the clouds band, behind and around the tower.
      s.userData = { x: rand(-60, 40), z: rand(-70, -25), y: rand(-6, 90) * FH, v: rand(0.3, 0.9) };
      this.clouds.push(s);
      this.scene.add(s);
    }
  }

  /** The finished frame (3D scene plus overlay) as one canvas, for the share picture. */
  get output(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext("2d")!;
    // (Drawn the way the screen is, through the colour grade when it's on: a plain draw to
    // the screen needs its own variant of every shader, dozens compiled just for the picture.)
    this.present();
    g.drawImage(this.gl.domElement, 0, 0, c.width, c.height);
    g.drawImage(this.canvas, 0, 0);
    return c;
  }

  /** Runs fn (preparing shaders) with the image the frame is really drawn into bound: the
   *  glow and grade passes' off-screen image unless direct(). Shaders prepared against the
   *  screen are a different variant (tone mapping, colour space) that a graded frame never
   *  uses, so preparing them that way only doubled the work. */
  private forTarget<T>(fn: () => T): T {
    const prev = this.gl.getRenderTarget();
    if (!this.direct()) this.gl.setRenderTarget(this.composer.readBuffer);
    try { return fn(); } finally { this.gl.setRenderTarget(prev); }
  }
  /** Before the very first frame: every shader that frame needs is handed to the graphics
   *  driver in one go, then the frame is drawn. (Left to the draw, each shader is prepared
   *  and waited for in turn; handed over together, the driver can work on them side by side,
   *  which took about a third off the first frame's wait on a slow phone.) Only what that
   *  frame shows: hidden things and things out of view are set aside meanwhile, so nothing
   *  extra is prepared at launch; they get theirs when they first show, as before. */
  private prepareFirstFrame(): void {
    const cam = this.cam;
    this.scene.updateMatrixWorld();
    cam.updateMatrixWorld();
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const aside: [THREE.Object3D, THREE.Object3D, number][] = [];
    const walk = (o: THREE.Object3D): void => {
      for (let i = o.children.length - 1; i >= 0; i--) {
        const c = o.children[i], m = c as THREE.Mesh;
        const outOfView = (m.isMesh || (c as THREE.Points).isPoints || (c as THREE.Line).isLine) && !c.children.length && c.frustumCulled && !view.intersectsObject(c);
        if (!c.visible || outOfView) { aside.push([o, c, i]); o.children.splice(i, 1); } else walk(c);
      }
    };
    walk(this.scene);
    try { this.forTarget(() => this.gl.compile(this.scene, cam)); } catch { /* best effort: the draw prepares the rest */ }
    // (Put back exactly where they were, parents and order unchanged.)
    for (let k = aside.length - 1; k >= 0; k--) { const [p, c, i] = aside[k]; p.children.splice(i, 0, c); }
  }
  /** Whether the frame is drawn straight to the screen (no glow or grade passes). */
  private direct(): boolean { return this.low || (!HAS_CITY && this.env.nf < 0.12); }
  /** Draws the scene to the screen, through the glow and grade passes unless direct(). */
  private present(): void {
    if (this.direct()) this.gl.render(this.scene, this.cam);
    else this.composer.render();
  }

  resize(low: boolean, scale = 1): void {
    const v = this.view;
    this.low = low;
    setGfxLow(low);
    // Up to 2x: on a phone it looks the same as 3x for less than half the pixels. The game
    // lowers `scale` by itself if the phone can't keep a smooth frame rate.
    this.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2) * scale);
    v.W = this.canvas.clientWidth || window.innerWidth;
    v.H = this.canvas.clientHeight || window.innerHeight;
    const overlayDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(v.W * overlayDpr);
    this.canvas.height = Math.round(v.H * overlayDpr);
    this.ctx.setTransform(overlayDpr, 0, 0, overlayDpr, 0, 0);
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(v.W, v.H, false);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(v.W, v.H);
    // Bloom at a quarter of the pixels: it's blurry anyway, and much cheaper.
    this.bloom.resolution.set(Math.round(v.W * this.dpr / 2), Math.round(v.H * this.dpr / 2));
    this.grade.uniforms.uTexel.value.set(1 / Math.max(1, v.W * this.dpr), 1 / Math.max(1, v.H * this.dpr));
    this.gl.shadowMap.enabled = !low;
    this.sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.shadowAt.set(1e9, 0, 0);
    v.s = Math.min(v.W * 0.56, v.H * 0.36) / (BLOCK_SIZE * 2 * ISO_X);
    v.th = v.s * 1.3;
    if (!v.originY) v.originY = v.H * 0.56;
    if (!v.cx) v.cx = v.W / 2;
  }

  /** Eases the camera toward the framing for the current shot (same framing as before). */
  camera(dt: number, shot: Shot, level: number, full = false, follow = 0): void {
    const v = this.view, { W, H, s, th } = v;
    // (While building, the camera eases back as the tower grows: see playZoom.)
    let tZoom = shot === "play" ? playZoom(level) : 1, tLevel = Math.max(0, level - Math.floor(H * 0.2 / th)), tOrigin = H * 0.6, tCx = W / 2;
    // follow: how far the top floor sits off the middle (x - z, world units). Past the last
    // landmark the camera slides over to keep the tower centered.
    if (shot === "play" && follow) tCx = W / 2 - follow * ISO_X * s * tZoom;
    if (shot === "menu") { tZoom = 0.64; tOrigin = H * 0.56; tLevel = 0; }
    if (shot === "over") {
      const above = Math.max((level + 4.8) * th, ISLAND * s);
      const room = v.wide || full ? H * 0.84 : H * 0.44;
      const width = v.wide && !full ? W * 0.52 : W * 0.96;
      const content = above + ISLAND * s + 3 * th;
      tZoom = Math.min(1, room / content, width / (4 * ISLAND * ISO_X * s));
      tLevel = 0;
      tOrigin = H * 0.08 + Math.max(0, (room - content * tZoom) / 2) + above * tZoom;
      if (v.wide && !full) tCx = W * 0.27;
    }
    const k = Math.min(1, dt * (shot === "over" ? 3 : 6));
    v.zoom = lerp(v.zoom, tZoom, k);
    if (Math.abs(v.zoom - tZoom) < 0.0006) v.zoom = tZoom;
    v.level = lerp(v.level, tLevel, k);
    v.originY = lerp(v.originY, tOrigin, k);
    v.cx = lerp(v.cx, tCx, k);
  }

  /** The video clip's camera, t from 0 to 1: rise up the tower from the street to the
   *  roof, then pull back to show the whole tower and the city around it. */
  cinematic(t: number, level: number): void {
    const v = this.view, ease = (x: number) => x * x * (3 - 2 * x);
    if (t < 0.65) {
      const k = ease(t / 0.65);
      v.zoom = lerp(1.15, 0.95, k);
      v.level = lerp(-2, Math.max(0, level - 3), k);
      v.originY = v.H * 0.62;
      v.cx = v.W / 2;
    } else {
      // Ease from the roof into the finished-tower framing.
      for (let i = 0; i < 60; i++) this.camera(1, "over", level, true);
      const to = { zoom: v.zoom, level: v.level, originY: v.originY }, k = ease((t - 0.65) / 0.35);
      v.zoom = lerp(0.95, to.zoom, k);
      v.level = lerp(Math.max(0, level - 3), to.level, k);
      v.originY = lerp(v.H * 0.62, to.originY, k);
      v.cx = v.W / 2;
    }
  }

  /** The 3D canvas (for recording the video clip). */
  get glCanvas(): HTMLCanvasElement { return this.gl.domElement; }

  snap(shot: Shot, level: number): void {
    for (let i = 0; i < 60; i++) this.camera(1, shot, level);
  }

  /** The home screen camera stays put. (It used to open swung round to one side and then
   *  sway, which brought the floating district islands into view behind the title and
   *  between the bottom buttons.) The first home screen still opens on a short sunrise. */
  private updateMenuCamera(dt: number, f: Frame): void {
    if (f.shot === "menu") this.menuTime += dt;
    else this.introDone = true;
    if (this.menuTime > DAWN) this.introDone = true;
    this.azimuth = 0;
  }

  /** The finished tower's rooftop: grander the taller the tower. */
  private updateRoof(f: Frame): void {
    const top = f.sim.top, n = f.sim.stack.length;
    const show = f.shot === "over" && n > 1;
    this.roofGear.visible = show;
    if (!show) return;
    const kind: RoofKind = roofFor(n - 1);
    const square = f.shape.id === "square";
    const half = Math.min(top.x1 - top.x0, top.z1 - top.z0) / 2 * (square ? 0.95 : 0.7);
    const key = `${kind}|${half.toFixed(1)}`;
    if (key !== this.roofKey) {
      this.roofKey = key;
      for (const c of [...this.roofGear.children]) { this.roofGear.remove(c); disposeTree(c); }
      this.roofGear.add(buildRoof(kind, half));
    }
    this.roofGear.position.set((top.x0 + top.x1) / 2, (top.y + 1) * FH, (top.z0 + top.z1) / 2);
    const t = this.env.time;
    this.roofGear.traverse(o => {
      const m = o as THREE.Mesh;
      if (o.userData.blink) (m.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.floor(t / 0.6) % 2 ? 0.2 : 3;
      if (o.userData.spin) o.rotation.y = t * 0.8;
    });
  }

  /** Drives the shared shader inputs: a shimmer that runs down the glass after a perfect
   *  drop, rain streaks and a wet sheen in the rain, and snow settling on roofs and lawn. */
  private updateShaderFx(dt: number, f: Frame): void {
    const u = this.fxU, r = this.fx.ripple, kind = this.weather.kind;
    u.uTime.value = this.env.time;
    const top = f.sim.top;
    const life = 1.1;
    if (r.age < life && !this.calm) {
      u.uRipY.value = (top.y + 1) * FH - r.age * 30;
      u.uRipAmp.value = r.strength * 1.6 * (1 - r.age / life);
    } else u.uRipAmp.value = 0;
    u.uFocusY.value = Math.max(0, this.view.level) * FH;
    u.uSky.value.setRGB(this.env.skyTop[0] / 255, this.env.skyTop[1] / 255, this.env.skyTop[2] / 255);
    u.uFever.value = lerp(u.uFever.value, f.fever && !this.calm ? 1 : 0, Math.min(1, dt * 4));
    const ease = Math.min(1, dt * 0.6);
    u.uWet.value = lerp(u.uWet.value, kind === "rain" ? 1 : 0, ease);
    u.uSnow.value = lerp(u.uSnow.value, kind === "snow" ? 1 : 0, ease);
    const snow = u.uSnow.value;
    for (const m of this.snowable) {
      m.color.setScalar(1 - 0.5 * snow);
      m.emissive.setScalar(0.62 * snow);
    }
  }

  /** Adds the ripple, rain and snow effects to a building material's shader. */
  private addFx(m: THREE.Material, part: "wall" | "roof", special?: Look["fx"]): void {
    // Legendary skins' living light, added on top of everything else.
    const legend = !special ? "" : {
      aurora: `{ float h = fract(vFxW.y * 0.025 - uTime * 0.07 + (vFxW.x - vFxW.z) * 0.01);
          vec3 c = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
          totalEmissiveRadiance += mix(vec3(0.2, 1.0, 0.75), c, 0.6) * (0.25 + 0.35 * metalnessFactor) * (0.6 + 0.4 * sin(vFxW.y * 0.4 - uTime * 1.5)); }`,
      gold: `{ float s = pow(max(0.0, sin((vFxW.x - vFxW.z) * 0.9 + vFxW.y * 0.25 - uTime * 2.2)), 18.0);
          totalEmissiveRadiance += vec3(1.0, 0.82, 0.35) * (0.08 + s * 0.55); }`,
      lava: `{ float p = 0.5 + 0.5 * sin(vFxW.y * 0.7 - uTime * 1.8 + sin((vFxW.x + vFxW.z) * 0.8) * 1.5);
          totalEmissiveRadiance += vec3(1.0, 0.32, 0.05) * (1.0 - metalnessFactor) * (0.15 + 0.6 * pow(p, 4.0)); }`,
      diamond: `{ vec3 cell = floor(vFxW * 2.5);
          float r = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float tw = pow(max(0.0, sin(uTime * (1.5 + r * 3.0) + r * 40.0)), 30.0) * step(0.7, r);
          totalEmissiveRadiance += vec3(0.95, 0.97, 1.0) * (0.1 + tw * 1.4) + vec3(0.6, 0.4, 1.0) * 0.06 * sin(vFxW.y * 0.3 + uTime); }`,
    }[special];
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.fxU);
      const decl = "uniform float uTime; uniform float uRipY; uniform float uRipAmp; uniform float uWet; uniform float uSnow; uniform vec3 uSky; uniform float uFocusY; uniform float uFever; varying vec3 vFxW;\n";
      shader.vertexShader = "varying vec3 vFxW;\n" + shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvFxW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = decl + (part === "wall"
        ? shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
          // Soft shade where the tower meets the island, so it stands on the ground.
          if (abs(vFxW.x) < 16.0 && abs(vFxW.z) < 16.0) diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 3.6, vFxW.y));`)
          .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          // The glass picks up the sky, more of it higher up, with slow diagonal light bands.
          float skyK = smoothstep(-30.0, 25.0, vFxW.y - uFocusY);
          float band = 0.5 + 0.5 * sin((vFxW.x - vFxW.z) * 0.35 + vFxW.y * 0.05);
          totalEmissiveRadiance += metalnessFactor * (uSky * (0.05 + 0.11 * skyK) + vec3(0.07) * pow(band, 8.0));
          ${legend}
          // Fever: a warm pulse running up the tower.
          totalEmissiveRadiance += vec3(1.0, 0.55, 0.2) * uFever * (0.22 + 0.14 * sin(uTime * 8.0 - vFxW.y * 0.6));
          // A bright band sweeping down the glass after a perfect drop.
          totalEmissiveRadiance += vec3(0.55, 0.85, 1.0) * uRipAmp * exp(-pow((vFxW.y - uRipY) / 1.3, 2.0));
          // Every few seconds a soft glint of sunlight slides diagonally across the glass
          // (only the mirror-like windows catch it, not the walls).
          float glintD = gl_FragCoord.x + gl_FragCoord.y * 0.55;
          float glintAt = mod(uTime * 520.0, 4200.0) - 600.0;
          totalEmissiveRadiance += vec3(1.0, 0.97, 0.9) * metalnessFactor * 0.32 * exp(-pow((glintD - glintAt) / 70.0, 2.0));
          // Raindrops running down the glass.
          if (uWet > 0.01) {
            float u = (vFxW.x - vFxW.z) * 2.2;
            float h = fract(sin(floor(u) * 12.9898) * 43758.5453);
            float run = fract((vFxW.y + uTime * (2.0 + h * 3.0)) * 0.09 + h * 7.0);
            float line = 1.0 - smoothstep(0.0, 0.07, abs(fract(u) - 0.5));
            totalEmissiveRadiance += vec3(0.8, 0.9, 1.0) * smoothstep(0.75, 1.0, run) * line * step(0.4, h) * uWet * 0.45;
          }`)
        : shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.97, 1.0), uSnow * 0.9);")
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor *= 1.0 - 0.65 * uWet;"));
    };
    m.customProgramCacheKey = () => `skyfx-${part}-${special ?? ""}`;
  }

  /** Points the 3D camera so world points land exactly where View.project puts them. */
  private placeCamera(shake: number): void {
    const v = this.view, k = this.bizK * this.bizK * (3 - 2 * this.bizK);
    // Over the district the island fills the screen's width (a little past its edges, which are
    // only trees and shore, so the town reads bigger on a phone); the camera then only slides up
    // and down the town.
    // (A young town, only a block or two, comes closer still: there's little else to see.)
    // Close-ups (the neighbor, a landmark) lift the limit; it comes back smoothly, never in a jump.
    const zk = Math.max(0, Math.min(1, (this.bizLook.zoom - 1.12) / 0.23));
    const tb = townBounds(true), fitS = ((v.W * 0.94) / (tb.tMax - tb.tMin)) * (1.16 + 0.24 * zk) * (HAS_CITY ? TOWN_CLOSER : 1);
    const rawS = ISO_SCALE * v.s * BIZ_ZOOM * this.bizLook.zoom;
    const bizS = lerp(Math.min(rawS, fitS), rawS, this.bizFrameK);
    this.townS = bizS;
    const S = lerp(ISO_SCALE * v.s * v.zoom, bizS, k);
    // Over the business district, the camera looks at its plaza instead of the tower.
    const target = this.tmpA.set(lerp(0, BIZ_SLOT.x + this.bizLook.x, k), lerp(v.level * FH, BIZ_SLOT.y + 2, k), lerp(0, BIZ_SLOT.z + this.bizLook.z, k));
    // Straight isometric while playing; on the home screen the camera can swing around the
    // island (nothing on the overlay needs to line up there).
    const sx = shake ? rand(-1, 1) * 10 * shake : 0, sy = shake ? rand(-1, 1) * 10 * shake : 0;
    const cx = lerp(v.cx, v.W / 2, k) + sx, cy = lerp(v.originY, v.H * this.selCy, k) + sy;
    if (HAS_CITY) {
      // The town: a long-lens perspective view with the same framing (see atmos.ts). Only
      // the far edge of the island fades a touch into the haze.
      this.cam = this.pcam;
      const D = placeTownCamera(this.pcam, target, this.azimuth, S, cx, cy, v.W, v.H);
      const fog = this.scene.fog as THREE.Fog;
      fog.near = D + 80; fog.far = D + 280;
    } else {
      const d = CAM_DIST / Math.sqrt(3), a = this.azimuth, cam = this.ocam;
      this.cam = cam;
      cam.position.copy(target).add(this.tmpB.set(d * (Math.cos(a) + Math.sin(a)), d, d * (Math.cos(a) - Math.sin(a))));
      cam.up.set(0, 1, 0);
      cam.lookAt(target);
      cam.left = -cx / S; cam.right = (v.W - cx) / S;
      cam.top = cy / S; cam.bottom = -(v.H - cy) / S;
      cam.updateProjectionMatrix();
    }
    this.renderPass.camera = this.cam;
    // The sun follows what the camera looks at, so shadows stay sharp where you are.
    const focus = this.tmpA.set(lerp(0, BIZ_SLOT.x + this.bizLook.x, k), lerp(Math.max(0, v.level) * FH, BIZ_SLOT.y, k), lerp(0, BIZ_SLOT.z + this.bizLook.z, k));
    // (In the town the sun's aim moves in steps of a few meters, with a wider shadow area to
    // match, so dragging the view redraws the shadows only now and then, not every frame.)
    // The shadow map covers just what's on screen (plus a margin), so the closer you zoom the
    // sharper shadows get: up close each shadow pixel is a few centimetres, not half a metre.
    const view = (v.H / S) * 0.75;
    const span = k >= 1 ? Math.max(10, (v.H / S) * 0.95) + 4 : Math.max(34, view);
    if (k >= 1) { const STEP = Math.max(1, Math.min(5, span * 0.12)); focus.x = Math.round(focus.x / STEP) * STEP; focus.z = Math.round(focus.z / STEP) * STEP; }
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).add(HAS_CITY ? SUN_OFFSET : this.tmpB.set(35, 120, -100));
    const sc = this.sun.shadow.camera;
    if (k > 0.99) this.fitTownShadow(sc);
    else if (Math.abs(sc.top - span) > Math.max(0.6, span * 0.08) || sc.left !== -sc.right || sc.top !== -sc.bottom) { sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix(); this.shadowAt.set(1e9, 0, 0); }
    // In the town almost nothing that casts a shadow moves, so the shadow map is redrawn only
    // when the view moves (or a few times a second for the odd growing building): about a
    // third less work per frame. Everywhere else it's redrawn every frame as before.
    if (k >= 1) {
      this.gl.shadowMap.autoUpdate = false;
      this.shadowTick++;
      // (Every frame while a building rises or bounces: its shadow moves with it.)
      if (this.shadowAt.distanceToSquared(focus) > 0.04 || this.shadowTick >= 20 || this.biz?.group.userData.moving) { this.gl.shadowMap.needsUpdate = true; this.shadowAt.copy(focus); this.shadowTick = 0; }
    } else this.gl.shadowMap.autoUpdate = true;
  }
  private shadowAt = new THREE.Vector3(1e9, 0, 0);
  /** The town's scale on screen right now (px per metre), so a touch starts from exactly it. */
  private townS = 0;
  /** The sun's view, to work out where the screen's corners fall in the shadow map. */
  private readonly lightCam = new THREE.OrthographicCamera();
  /** In the town the shadow map covers exactly what's on screen, corners and all (the square
   *  round the middle used to leave the bottom of the screen without shadows, so they popped
   *  in and out along the island's edge as you dragged). Its edges move in whole shadow pixels
   *  (and only every couple of metres), so shadows never shimmer while the view slides. */
  private fitTownShadow(sc: THREE.OrthographicCamera): void {
    const lc = this.lightCam, cam = this.cam;
    lc.position.copy(this.sun.position);
    lc.lookAt(this.sun.target.position);
    lc.updateMatrixWorld();
    cam.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const a = this.tmpV, b = this.tmpV2, q = this.tmpB;
    for (const nx of [-1, 1]) for (const ny of [-1, 1]) {
      a.set(nx, ny, -1).unproject(cam); b.set(nx, ny, 1).unproject(cam);
      // (The ground, and rooftops: whatever the corner of the screen shows.)
      for (const gy of [BIZ_SLOT.y - 0.5, BIZ_SLOT.y + 8]) {
        const t = (a.y - gy) / (a.y - b.y || 1e-6);
        q.set(a.x + (b.x - a.x) * t, gy, a.z + (b.z - a.z) * t).applyMatrix4(lc.matrixWorldInverse);
        x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
      }
    }
    if (!Number.isFinite(x0 + x1 + y0 + y1)) return;
    const n = this.sun.shadow.mapSize.x || 2048, M = 1.5, STEP = 2;
    // (Sizes in steps of 4 m with room to spare, so the edges can snap without cutting a corner.)
    const W = Math.ceil((x1 - x0 + 2 * M + STEP) / 4) * 4 + 4, H = Math.ceil((y1 - y0 + 2 * M + STEP) / 4) * 4 + 4;
    const gx = (W / n) * Math.max(1, Math.round(STEP / (W / n))), gy = (H / n) * Math.max(1, Math.round(STEP / (H / n)));
    const L = Math.floor((x0 - M) / gx) * gx, B = Math.floor((y0 - M) / gy) * gy;
    if (sc.left === L && sc.right === L + W && sc.bottom === B && sc.top === B + H) return;
    sc.left = L; sc.right = L + W; sc.bottom = B; sc.top = B + H;
    sc.updateProjectionMatrix();
    this.shadowAt.set(1e9, 0, 0);
  }
  private shadowTick = 0;

  /** Where a point on the island shows on screen (page px), or null when off screen. */
  screenOf(x: number, y: number, z: number): [number, number] | null {
    const v = new THREE.Vector3(x, y, z);
    if (this.island) { this.island.updateMatrixWorld(); v.applyMatrix4(this.island.matrixWorld); }
    v.project(this.cam);
    if (!Number.isFinite(v.x) || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
    const r = this.gl.domElement.getBoundingClientRect();
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }

  draw(dt: number, f: Frame): void {
    const { view, env, fx } = this;
    const sim = f.sim, stack = sim.stack, n = stack.length;
    env.time += dt;
    env.low = f.low;
    if (!view.s || !view.W || !view.H) { if (view.W && view.H) this.resize(f.low); return; } // hidden / not laid out yet
    // The sky follows the tower's climb and the real time of day, whichever is later.
    const skyN = Math.max(n, clockSky());
    [env.skyTop, env.skyBot] = skyAt(skyN, f.theme.id);
    this.skyTheme = f.theme.id;
    if (f.tint) { env.skyTop = mixRgb(env.skyTop, f.tint, 0.22); env.skyBot = mixRgb(env.skyBot, f.tint, 0.18); }
    if (f.shot === "over") env.skyBot = mixRgb(env.skyBot, skyAt(0, f.theme.id)[1], 0.6);
    // The first home screen opens on a sunrise that warms into the day.
    // (Not at night: orange on a night sky turns it muddy.)
    const dawn = this.introDone || f.shot !== "menu" || skyN > 30 ? 0 : clamp(1 - this.menuTime / DAWN, 0, 1);
    // What else colours the sky right now, so the glass reflection follows it too.
    this.skyExtra = `${dawn > 0 ? Math.round(dawn * 4) : ""}|${f.shot === "over" ? "o" : ""}|${f.tint ? f.tint.join(",") : ""}`;
    // A later island's own sky: cool over the snow, warm over the canyon and the autumn.
    this.isle = HAS_CITY ? f.bizCafe?.isle ?? null : null;
    if (this.isle) {
      env.skyTop = mixRgb(env.skyTop, this.isle.sky, this.isle.skyK);
      env.skyBot = mixRgb(env.skyBot, this.isle.sky, Math.min(1, this.isle.skyK * 1.3));
      this.skyExtra += `|${this.isle.id}${this.isle.round % 2}`;
    }
    if (dawn > 0) {
      const k = dawn * dawn * (3 - 2 * dawn);
      env.skyTop = mixRgb(env.skyTop, [255, 170, 120], 0.55 * k);
      env.skyBot = mixRgb(env.skyBot, [255, 214, 150], 0.7 * k);
    }
    // Looking at the high islands in town: the sky turns deep blue, then the dark of space.
    if (this.biz && this.bizK > 0.5) {
      let h = 0;
      for (let k = 0; k < LAND.length; k++) {
        const a = this.biz.landAt(k);
        if (!a || a.y < 14) continue;
        const d = Math.hypot(this.bizLook.x - (a.x - a.y), this.bizLook.z - (a.z - a.y));
        h = Math.max(h, a.y * clamp(1 - (d - 14) / 22, 0, 1));
      }
      const sk = clamp((h - 14) / 28, 0, 1) * this.bizK;
      if (sk > 0.01) {
        env.skyTop = mixRgb(env.skyTop, [6, 8, 34], sk);
        env.skyBot = mixRgb(env.skyBot, sk > 0.7 ? [40, 26, 96] : [70, 90, 190], sk * 0.85);
        this.skyExtra += `|s${Math.round(sk * 20)}`;
      }
    }
    env.nf = nightAt(skyN);
    env.climb = view.level * view.th * view.zoom;
    if (f.low !== this.low) this.resize(f.low);

    this.updateSky(skyN);
    this.updateLights(skyN);
    this.updateIsland(f);
    this.updateSkyline(f);
    this.updateHome(dt, f);
    this.updateBiz(f, dt);
    // Your skyline island is for looking at between towers, not while you build.
    if (this.skyline) {
      // Shown around a finished tower. Not while building, and not on the home screen,
      // where their towers crowded the title and showed through the glass buttons.
      this.skyline.visible = f.shot === "over" && !this.inTown();
    }
    this.updateEnvironment(n); // before the tower, so its shaders are prepared against it
    this.updateTower(f);
    this.updateSway(f); // before the sliding floor, which follows it
    this.updateMover(f);
    this.updateDebris(f.shape);
    this.updateLandmark(f);
    this.updateClouds(dt);
    this.sky.update(dt, env.time, f.sim.level, f.shot === "play" && f.showMover && !f.low && this.bizK < 0.5, env.nf);
    this.islandAnim?.update(env.time, env.nf);
    // Windows glow warmly at night, without turning the tower into a lamp.
    const wallGlow = (m: THREE.MeshStandardMaterial) => (m.userData.alwaysLit ? Math.max(0.6, env.nf * 0.9) : env.nf * 0.85);
    for (const m of this.wallMats) m.emissiveIntensity = wallGlow(m);

    // The floor that just landed drops the last bit onto the tower and squashes (feel.ts).
    if (this.topMesh && this.topOf) {
      const fresh = n > 1;
      this.topMesh.scale.y = fresh ? squashScale(fx.landAge, fx.landPerfect) : 1;
      this.topMesh.position.y = (this.topOf.y + (fresh ? fallOffset(fx.landAge) : 0)) * FH;
    }

    for (const o of this.floaters) o.visible = f.shot !== "menu";
    this.updateRoof(f);
    this.updateShaderFx(dt, f);
    this.updateMenuCamera(dt, f);

    // In the town, the tower game's own island (its meadow, its road and the tower built on
    // it) is out of sight: it would float beside the city as a second island. (Set last, as
    // the steps above switch some of these on.)
    if (this.inTown()) {
      if (this.island) this.island.visible = false;
      this.tower.visible = false;
      this.landShadow.visible = false;
      this.roofGear.visible = false;
      this.landmark.visible = false;
    } else {
      if (this.island) this.island.visible = true;
      this.tower.visible = true;
    }
    this.placeCamera(fx.shake > 0 && !this.calm ? fx.shake : 0);
    this.updateEnvironment(n);
    // Still preparing the first island's shaders: wait (the scene isn't shown yet).
    if ((this.compiling || this.kitWaiting) && !this.shown) return;
    // By day the glow barely shows, so it's skipped there: a cheaper frame.
    // (Buildaroo's town keeps its final grade by day too on high graphics: the colour grade
    // and the tilt-shift are part of its look. The glow pass only runs at night.)
    if (!this.direct()) {
      this.bloom.enabled = env.nf >= 0.12;
      // Subtle by day (only sun glints), stronger at night when windows glow.
      this.bloom.strength = 0.12 + env.nf * 0.16;
      this.bloom.threshold = lerp(0.95, 0.88, env.nf);
    }
    if (!this.shown) this.prepareFirstFrame();
    this.present();
    if (this.oldIsland) { disposeTree(this.oldIsland); this.oldIsland = null; }
    this.drawOverlay(dt, f);
    // Show the scene only once its first complete frame is drawn, so the island, camera and
    // layout never appear half-set-up.
    if (!this.shown) { this.shown = true; this.shownAt = performance.now(); requestAnimationFrame(() => document.body.classList.add("scene-ready")); }
    // The tower's floor shaders: a few seconds after the scene is up, or as a game starts.
    else if (this.warmLater && (f.shot === "play" || performance.now() - this.shownAt > 4000)) { const w = this.warmLater; this.warmLater = null; w(); }
  }

  /** The glass reflects the real sky: rebuilt as the sky changes color with height. */
  private updateEnvironment(n: number): void {
    const { env } = this;
    // Rebuilt only when the sky moves to a new stage (a handful of times in a tall tower):
    // rebuilding is a heavy job, and doing it every few floors made the game stutter.
    const sunset = clamp((n - 18) / 30, 0, 1);
    const key = `${Math.round(sunset * 3)}|${Math.round(env.nf * 4)}|${this.skyTheme}|${this.skyExtra}`;
    if (key === this.envKey) return;
    this.envKey = key;
    const u = (this.envSky.material as THREE.ShaderMaterial).uniforms;
    u.top.value.copy(toColor(env.skyTop)).convertSRGBToLinear();
    u.bot.value.copy(toColor(env.skyBot)).convertSRGBToLinear();
    u.gnd.value.copy(u.bot.value).multiplyScalar(0.55);
    // Buildaroo's town by day: the light bouncing up from the ground is warm (sunlit lawns
    // and paving), not sky blue, so walls and shadows don't all turn cyan.
    if (HAS_CITY) u.gnd.value.lerp(this.tmpC.setRGB(0.42, 0.33, 0.22), 0.6 * (1 - env.nf));
    // (The town's reflections by day and at dusk: a soft neutral-warm sky, so snow and pale
    // walls don't pick up the sunset sky's pink. Night keeps its own dark blue.)
    if (HAS_CITY) {
      const k = 0.6 * (1 - env.nf);
      u.top.value.lerp(this.tmpC.setRGB(0.62, 0.68, 0.78), k);
      u.bot.value.lerp(this.tmpC.setRGB(0.92, 0.86, 0.76), k);
    }
    u.sun.value.set(0.35, lerp(0.6, 0.12, sunset), -1).normalize();
    u.sunCol.value.setRGB(1, lerp(0.95, 0.6, sunset), lerp(0.85, 0.4, sunset)).multiplyScalar(1 - env.nf * 0.85);
    const old = this.envTarget;
    this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 100, { size: 64 });
    this.scene.environment = this.envTarget.texture;
    old?.dispose();
  }

  // ---------- Sky and light ----------

  private updateSky(n: number): void {
    const { env, view } = this;
    const key = `${env.skyTop.join()}|${env.skyBot.join()}|${Math.round(env.nf * 20)}|${view.W}x${view.H}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    const c = this.skyCanvas, g = c.getContext("2d")!, W = c.width, H = c.height;
    // Buildaroo's town: its own soft sky with a few stylised clouds (see atmos.ts).
    if (HAS_CITY) {
      paintTownSky(g, W, H, env.skyTop, env.skyBot, env.nf);
      this.skyTex.needsUpdate = true;
      (this.scene.fog as THREE.Fog).color.copy(toColor(mixRgb(env.skyBot, env.skyTop, 0.3)));
      return;
    }
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, rgb(env.skyTop));
    // By day a soft warm haze low in the sky, so it isn't one flat blue (cheap: drawn once).
    if (env.nf < 1) grad.addColorStop(0.72, rgb(mixRgb(mixRgb(env.skyTop, env.skyBot, 0.8), [255, 236, 214], 0.28 * (1 - env.nf))));
    grad.addColorStop(1, rgb(env.skyBot));
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    // The sun sinks toward the horizon as the tower climbs.
    const sun = sunAt(n, W, H);
    if (sun.t < 1) {
      const r = H * 0.5, col = mixRgb([255, 247, 214], [255, 150, 90], sun.t);
      const gl = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, r);
      gl.addColorStop(0, rgb(col, 1, 0.6));
      gl.addColorStop(1, rgb(col, 1, 0));
      g.fillStyle = gl;
      g.fillRect(0, 0, W, H);
    }
    if (env.nf > 0) {
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(255,255,255,${env.nf * (0.3 + (i % 5) * 0.12)})`;
        g.fillRect((i * 37.7) % W, ((i * 91.3) % (H * 0.8)), 0.6, 0.35);
      }
    }
    this.skyTex.needsUpdate = true;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(toColor(mixRgb(env.skyBot, env.skyTop, 0.3)));
  }

  private updateLights(n: number): void {
    // Over the business district night is softer, so the town stays bright and readable.
    const nf = this.env.nf * (1 - 0.55 * this.bizK), sunset = Math.max(clamp((n - 18) / 30, 0, 1) * (1 - nf), this.townDusk * this.bizK * 0.8);
    this.sun.color.setRGB(1, 0.97, 0.9).lerp(this.tmpC.setRGB(1, 0.62, 0.38), sunset).lerp(this.tmpC.setRGB(0.55, 0.65, 1), nf);
    if (this.isle && this.bizK > 0.01) { const [r, g, b] = this.isle.sun, k = this.bizK * (1 - nf); this.sun.color.multiply(this.tmpC.setRGB(lerp(1, r, k), lerp(1, g, k), lerp(1, b, k))); }
    // (Over the town by day, a touch of golden-hour warmth: soft cream light instead of a
    // cool white one, so lawns, roofs and roads don't read grey-blue.)
    const warm = this.bizK * (1 - nf);
    if (HAS_CITY) this.sun.color.multiply(this.tmpC.setRGB(1, 1, 1).lerp(SUN_WARM, warm));
    else this.sun.color.multiply(this.tmpC.setRGB(1, lerp(1, 0.95, warm), lerp(1, 0.86, warm)));
    this.sun.intensity = lerp(2.4, 0.95, nf);   // moonlight, not darkness
    const top = this.env.skyTop;
    this.hemi.color.setRGB(top[0] / 255, top[1] / 255, top[2] / 255).lerp(this.tmpC.setRGB(1, lerp(1, 0.96, warm), lerp(1, 0.86, warm)), lerp(0.5, 0.7, warm));
    this.hemi.groundColor.set(0x6a5a4a).lerp(this.tmpC.set(0x86684a), warm * 0.6).lerp(this.tmpC.set(0x2a3466), nf);
    this.hemi.intensity = lerp(0.85, 0.62, nf);
    // (Buildaroo's town by day: a soft lilac-blue sky fill and a warm bounce from the ground,
    // so shade reads cosy rather than grey, and a little more of it, for softer shadows.)
    if (HAS_CITY) {
      this.hemi.color.lerp(HEMI_SKY, 0.6 * warm);
      this.hemi.groundColor.lerp(HEMI_GROUND, 0.7 * warm);
      this.hemi.intensity = lerp(this.hemi.intensity, 0.98, warm);
      // The town's evening (the real clock's late afternoon and sunset): golden light, not the
      // tower game's orange sunset under a pink sky, which turned the snow pink and the roads
      // mauve. The sun warms to honey, the fill stays a soft cream instead of taking the
      // sky's pink, so white snow stays white in a warm light. (See atmos.ts.)
      const dusk = this.townDusk * warm;
      if (dusk > 0) {
        this.sun.color.lerp(TOWN_DUSK_SUN, dusk);
        this.hemi.color.lerp(TOWN_DUSK_FILL, dusk * 0.85);
      }
    }
    this.gl.toneMappingExposure = lerp(0.95, 1, nf);
  }

  private updateClouds(dt: number): void {
    for (const s of this.clouds) {
      const u = s.userData as { x: number; z: number; y: number; v: number };
      u.x += u.v * dt;
      if (u.x > 50) u.x = -60;
      s.position.set(u.x, u.y, u.z);
      // (Over the town they fade out: up close they'd be white smudges between the camera and the streets.)
      (s.material as THREE.SpriteMaterial).opacity = 0.85 * (1 - this.env.nf * 0.7) * (1 - this.bizK);
      s.visible = this.bizK < 0.98;
    }
  }

  /** Looking at the town (the city game is always there): the tower game's island and
   *  tower are put away. */
  private inTown(): boolean { return HAS_CITY || this.bizK > 0.98; }

  // ---------- Island and skyline ----------

  private updateIsland(f: Frame): void {
    // (Buildaroo is always in its town, where the tower game's island is never shown: it
    // isn't built at all. Building it and preparing its shaders cost old phones a few
    // seconds at every launch, for an island nobody saw. See inTown.)
    if (HAS_CITY) return;
    const key = `${f.theme.id}|${f.islandLevel}|${f.city.join()}|${JSON.stringify(f.place ?? {})}`;
    if (key === this.islandKey) return;
    this.islandKey = key;
    // The old island is thrown away only after the new one has been drawn once: its
    // shaders are then still in use and get reused, instead of being freed and compiled
    // again from scratch (a long freeze on phones).
    if (this.island) { this.scene.remove(this.island); this.oldIsland = this.island; }
    const { group, anim } = buildIsland({ theme: f.theme, level: f.islandLevel, city: f.city, place: f.place });
    this.island = group;
    this.islandAnim = anim;
    this.snowable = [];
    this.floaters = [];
    group.traverse(o => { if (o.userData.floater) this.floaters.push(o); });
    group.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && !Array.isArray(m) && m.userData?.snowable && !this.snowable.includes(m)) this.snowable.push(m);
    });
    this.scene.add(group);
    // The very first island: get its shaders ready in the background (on phones that can
    // compile in parallel) before the scene appears, instead of freezing on the first frame.
    if (!this.shown && !this.precompiled) {
      this.precompiled = true;
      this.compiling = true;
      const done = () => { this.compiling = false; };
      setTimeout(done, 4000); // never wait longer than this
      this.forTarget(() => this.gl.compileAsync(this.scene, this.cam)).then(done, done);
    }
  }

  /** The city: the current district's best towers on the island just behind, and every
   *  other district you've built in floating around it with its own towers. */
  private updateSkyline(f: Frame): void {
    if (f.skyline === this.skylineIn && f.districts === this.districtsIn) return;
    this.skylineIn = f.skyline;
    this.districtsIn = f.districts;
    const list = [{ theme: f.theme, towers: f.skyline }, ...f.districts].filter(d => d.towers.length).slice(0, DISTRICT_SLOTS.length);
    const key = JSON.stringify(list.map(d => [d.theme.id, d.towers]));
    if (key === this.skylineKey) return;
    this.skylineKey = key;
    if (this.skyline) { this.scene.remove(this.skyline); disposeTree(this.skyline, false); }
    this.skyline = null;
    if (!list.length) return;
    const city = new THREE.Group();
    list.forEach((d, i) => city.add(this.districtIsland(d.theme, d.towers, DISTRICT_SLOTS[i])));
    this.skyline = city;
    this.scene.add(city);
  }

  /** On the home screen your best tower stands on the building spot, as a reminder of what
   *  you've built. Taller towers are shown at most HOME_FLOORS high so the title stays clear.
   *  When a tower starts it sinks into the ground (quickly, while the camera moves in); back
   *  on the home screen it rises again. */
  private updateHome(dt: number, f: Frame): void {
    const tw = f.home ?? null, want = !!tw && f.shot === "menu" && !this.inTown() && f.sim.stack.length <= 1;
    this.homeK = want ? Math.min(1, this.homeK + dt / HOME_RISE) : Math.max(0, this.homeK - dt / HOME_SINK);
    if (tw && want) {
      const base = f.sim.stack[0];
      const key = `${tw.f}|${tw.s}|${tw.h}|${base.x0},${base.x1},${base.z0},${base.z1}`;
      if (key !== this.homeKey) {
        this.homeKey = key;
        if (this.home) { this.scene.remove(this.home); disposeTree(this.home, false); }
        this.home = this.homeTower(tw, base);
        this.scene.add(this.home);
      }
    }
    if (!this.home) return;
    const k = this.homeK, e = k * k * (3 - 2 * k);
    this.home.visible = k > 0.001;
    this.home.scale.y = Math.max(0.001, e);
    if (!this.home.visible) return;
    // Its rooftop gear blinks and turns like a finished tower's.
    const t = this.env.time;
    this.home.traverse(o => {
      if (o.userData.blink) ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = Math.floor(t / 0.6) % 2 ? 0.2 : 3;
      if (o.userData.spin) o.rotation.y = t * 0.8;
    });
  }

  private homeTower(tw: SkylineTower, base: Box): THREE.Group {
    const g = new THREE.Group(), skin = skinById(tw.s), shape = shapeById(tw.h);
    const floors = Math.min(tw.f, HOME_FLOORS), h = floors * FH;
    const foot = shape.id === "square" ? boxFoot(base) : footprint(shape, base, 0);
    const mats = this.floorMats(lookFor(skin, "normal"));
    const geo = prism(foot, 0, h, shape.id === "round" || shape.id === "pill");
    paintGeo(geo, floorColor(skin, 8, "normal"));
    const m = new THREE.Mesh(geo, [mats.wall, mats.roof]);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    // Its rooftop, the one it earned with its real height.
    const square = shape.id === "square";
    const roof = buildRoof(roofFor(tw.f), Math.min(base.x1 - base.x0, base.z1 - base.z0) / 2 * (square ? 0.95 : 0.7));
    roof.position.set((base.x0 + base.x1) / 2, h, (base.z0 + base.z1) / 2);
    g.add(roof);
    g.position.y = FH;
    g.userData.dynamic = true;
    return g;
  }

  private districtIsland(theme: Frame["theme"], towers: SkylineTower[], slot: { x: number; z: number; y: number }): THREE.Group {
    const { x: CX, z: CZ } = slot, R = 7.2, Y = slot.y * FH, g = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.rockL), roughness: 1, flatShading: true });
    rockMat.userData.own = true;
    const lawnMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.lawn), roughness: 0.9 });
    lawnMat.userData.own = true;
    g.add(new THREE.Mesh(new THREE.ConeGeometry(R * 1.35, R * 1.6, 4).rotateY(Math.PI / 4).rotateX(Math.PI).translate(CX, Y - R * 0.8, CZ), rockMat));
    // The lawn sits a hair below the towers' feet and draws first, so far away (where the
    // depth buffer is coarse) the ground never flickers through the towers' bases.
    lawnMat.polygonOffset = true;
    lawnMat.polygonOffsetFactor = 1;
    lawnMat.polygonOffsetUnits = 2;
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(R * 2, 0.8, R * 2).translate(CX, Y - 0.42, CZ), lawnMat);
    lawn.receiveShadow = false;
    g.add(lawn);
    const spots = [-4.4, 0, 4.4].flatMap(a => [-4.4, 0, 4.4].map(b => [CX + a, CZ + b] as const)).sort((p, q) => p[0] + p[1] - (q[0] + q[1]));
    [...towers].sort((a, b) => b.f - a.f).forEach((tw, i) => {
      const spot = spots[i];
      if (!spot) return;
      const skin = skinById(tw.s), shape = shapeById(tw.h), h = clamp(tw.f * 0.2, 1.6, 16) * FH, half = 1.35;
      const box = { x0: spot[0] - half, x1: spot[0] + half, z0: spot[1] - half, z1: spot[1] + half };
      const foot = shape.id === "square" ? boxFoot(box) : footprint(shape, box, 0);
      const mats = this.floorMats(lookFor(skin, "normal"));
      const geo = prism(foot, Y - 0.06, Y + h, shape.id === "round" || shape.id === "pill");
      paintGeo(geo, floorColor(skin, 8, "normal"));
      const m = new THREE.Mesh(geo, [mats.wall, mats.roof]);
      m.castShadow = true;
      g.add(m);
    });
    return g;
  }

  /** Lets snow settle on a town material: every surface facing up turns white as the
   *  town's snow builds up (roads and water stay clear; the street shader does its own). */
  private snowOn(m: THREE.Material): void {
    const sm = m as THREE.MeshStandardMaterial;
    if (!sm.isMeshStandardMaterial || sm.userData.snowP || sm.userData.noSnow || sm.transparent) return;
    sm.userData.snowP = true;
    const prev = sm.onBeforeCompile, U = this.townSnow;
    sm.onBeforeCompile = (s, r) => {
      prev.call(sm, s, r);
      s.uniforms.uTownSnow = U;
      s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float uTownSnow;\nvoid main() {").replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  if (uTownSnow > 0.001) {
    float up = (vec4(normal, 0.0) * viewMatrix).y;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.965, 0.955), min(1.0, uTownSnow * 1.6) * smoothstep(0.55, 0.85, up));
  }`);
    };
    const pk = sm.customProgramCacheKey;
    sm.customProgramCacheKey = () => pk.call(sm) + "|snow";
    sm.needsUpdate = true;
  }

  /** Skyhaven Inc.'s business district: rebuilt when a lot changes, alive every frame. */
  private updateBiz(f: Frame, dt: number): void {
    // The camera flies over when the Tycoon opens, and back after.
    this.bizK = lerp(this.bizK, f.bizFocus ? 1 : 0, Math.min(1, dt * 3.2));
    this.bizCardK = lerp(this.bizCardK, f.bizCard ? 1 : 0, Math.min(1, dt * 6));
    if (Math.abs(this.bizK - (f.bizFocus ? 1 : 0)) < 0.002) this.bizK = f.bizFocus ? 1 : 0;
    const lots = f.bizLots ?? [];
    const look = lookFor(f.skin, "normal"), th = f.theme;
    const style: BizStyle = { lawn: th.lawn, rock: th.rockL, dirt: th.dirtL, plaza: th.plaza, road: th.road, leaf: th.leaf[0], trunk: th.trunk, tree: th.tree, glass: look.glass, lit: look.lit[0] ?? "#ffd99a" };
    const styleKey = `${th.id}|${f.skin.id}|${kitVersion()}|${gfxVersion()}`;
    // At launch the town waits a moment for the artist-made models to unpack, so it is built
    // once, with them. (It used to be built first from stand-in shapes and then all over again
    // when the models arrived: on a big town that second build froze the screen for seconds
    // and briefly held two towns in memory.) If they take too long, it's built without them.
    if (HAS_CITY && !this.biz && lots.length && kitVersion() === 0) {
      if (!this.kitWaitUntil) this.kitWaitUntil = performance.now() + 5000;
      this.kitWaiting = performance.now() < this.kitWaitUntil;
      if (this.kitWaiting) return;
    }
    this.kitWaiting = false;
    if (lots !== this.bizIn || styleKey !== this.bizStyleKey || f.bizCafe !== this.bizCafeIn) {
      this.bizIn = lots;
      this.bizCafeIn = f.bizCafe;
      this.bizStyleKey = styleKey;
      const cafe = f.bizCafe ?? null;
      const key = JSON.stringify(lots) + styleKey + JSON.stringify(cafe ? { b: cafe.starter?.b, f: cafe.starter?.floors, t: cafe.terrace, c: cafe.contract, d: cafe.done, o: cafe.offered, gt: cafe.ghostTerrace, dc: cafe.decor, rk: cafe.rank, hl: cafe.hall, sn: cafe.season, pl: cafe.placed, ax: cafe.annex, ld: cafe.land, pp: cafe.props, tw: cafe.tower, id: cafe.identity, h: cafe.hq ? Object.entries(cafe.hq).map(([k, v]) => [k, v.b.length, v.glass, v.b[0]]) : null } : null);
      if (key !== this.bizKey) {
        this.bizKey = key;
        // (The old town is let go only after the new one is in the scene: its materials keep
        // their compiled shaders alive meanwhile, so the new town reuses them instead of
        // compiling every shader again, which was most of the hitch when a business grew.)
        const old = this.biz;
        if (old) this.scene.remove(old.group);
        this.biz = null;
        // Businesses that just grew (or opened) rise out of the ground.
        const grown = this.bizPrev.size ? lots.filter(l => l.state === "open" && (this.bizPrev.get(l.id) ?? -1) < l.s).map(l => l.id) : [];
        // (Dust as it rises, then confetti and a bounce once it's up.)
        if (grown.length) { this.grewAt = performance.now(); this.grew = grown; this.grewDust = false; }
        this.bizPrev = new Map(lots.map(l => [l.id, l.state === "open" ? l.s : -1]));
        // (The City Hall went up a level: its new building rises in place, see hallLive.)
        const hl = cafe?.hall ?? 0, hallUp = this.hallPrev > 0 && hl > this.hallPrev;
        this.hallPrev = hl;
        if (lots.length) {
          this.biz = buildBizCity(lots, style, grown, cafe ?? undefined);
          if (hallUp) this.hallRise();
          // (The town rebuilt for something else while the old hall was sinking: it stays sunk.)
          else if (this.hallFx?.kind === "sink") { const g = this.biz.hall(); if (g) Object.assign(this.hallFx, { g, sx: g.scale.x, sy: g.scale.y, sz: g.scale.z, y: g.position.y }); }
          this.shadowAt.set(1e9, 0, 0);
          this.biz.group.position.set(BIZ_SLOT.x, BIZ_SLOT.y, BIZ_SLOT.z);
          this.scene.add(this.biz.group);
          // Ground textures seen at a slant (lawns, paving, roads) stay sharp instead of
          // smearing: anisotropic filtering, up to 8x (cheap on every phone GPU).
          const aniso = Math.min(8, this.gl.capabilities.getMaxAnisotropy());
          this.biz.group.traverse(o => {
            const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (m && !Array.isArray(m) && m.map && m.map.anisotropy !== aniso) { m.map.anisotropy = aniso; m.map.needsUpdate = true; }
            if (m && !Array.isArray(m)) this.snowOn(m);
          });
        }
        // (The parade carries on into the new town: it's taken out of the old one first.)
        if (this.parade) this.parade.group.removeFromParent();
        if (old) { const g0 = old.group; requestAnimationFrame(() => requestAnimationFrame(() => disposeTree(g0))); }
      }
    }
    if (!this.biz) return;
    this.paradeLive(dt);
    this.bigLive(dt);
    const fo = streetFocus(lots);
    this.bizLook.tx = fo.x; this.bizLook.tz = fo.z; this.bizLook.tzoom = fo.zoom;
    // The first visit: a close look at the player's first tower and the Coffee Cart together.
    const framing = !!f.bizLive?.frame;
    if (framing) { const a = plotPos(), b = lotPos(0); this.bizLook.tx = (a.x + b.x) / 2 + 1.5; this.bizLook.tz = (a.z + b.z) / 2 + 1.5; this.bizLook.tzoom = 2.0; }
    // A rank's new landmark: the camera visits it for a moment.
    // (Rank -4: the City Hall itself, for its level-up celebration.)
    // (Rank -5: a fly-over of the whole town, end to end, for a population milestone.)
    // (Watching the holiday parade: the camera follows the lead float for a few seconds.)
    const lm = this.paradeLook() ?? this.bigLookAt() ?? (this.bizVisit && performance.now() < this.bizVisit.until ? (this.bizVisit.rank === -4 ? { ...this.biz.spot("hall"), zoom: 2.0 } : this.bizVisit.rank === -5 ? this.flyOver() : this.biz.landmark(this.bizVisit.rank)) : null);
    if (lm) { this.bizLook.tx = lm.x + 0.4; this.bizLook.tz = lm.z + 0.4; this.bizLook.tzoom = lm.zoom ?? 1.8; }
    // A tapped building: the camera comes in close (as close as the first visit's look) and
    // holds it in the open sky above the card, wherever the building is.
    const si = f.bizLive?.sel ? lots.findIndex(l => l.id === f.bizLive!.sel) : -1;
    if (si >= 0) {
      // (A district's business: its own spot, further back the higher its island floats.)
      const db = this.biz.bizAt(si), p = db ? { x: db.x - db.y, z: db.z - db.y } : lotPos(si);
      this.bizLook.tx = p.x + 1.2; this.bizLook.tz = p.z + 1.2; this.bizLook.tzoom = SEL_ZOOM;
    }
    // A tapped property: the camera glides to it too (a higher island's shows further back).
    const hk = f.bizLive?.selHome, home = hk && si < 0 ? this.biz.homes().find(h => h.key === hk) : undefined;
    // (An empty lot is shown from a little further back: its card shows what each building
    // there would do for the blocks round it, and the lines reach them.)
    if (home) { this.bizLook.tx = home.x - home.y + 1.2; this.bizLook.tz = home.z - home.y + 1.2; this.bizLook.tzoom = home.top < 1.5 ? SEL_ZOOM * 0.6 : SEL_ZOOM; }
    // A tapped sight (a city block, a park, a landmark): the camera glides there as well
    // (a little further back: some of them are big).
    const sk = f.bizLive?.selSight, sight = sk && si < 0 && !home ? this.biz.sights().find(s => s.key === sk) : undefined;
    if (sight) { this.bizLook.tx = sight.x - sight.y + 1.2; this.bizLook.tz = sight.z - sight.y + 1.2; this.bizLook.tzoom = SEL_ZOOM * 0.85; }
    const picked = si >= 0 || !!home || !!sight;
    // (The player's own zoom isn't held to the fit-the-island limit either, nor is a close-up
    // on a tapped building.)
    this.bizFraming = framing || !!this.debugLook || !!lm || picked || (this.camUser.on && !f.bizLive?.sel);
    this.bizFrameK += ((this.bizFraming ? 1 : 0) - this.bizFrameK) * Math.min(1, dt * 2);
    {
      const key = si >= 0 ? `b${si}` : home ? `h${hk}` : sight ? `s${sk}` : "";
      if (key !== this.selKey) {
        // (Whatever the camera shows right now becomes the player's own view: no jump. On a
        // first tap, the zoom the player had is kept, and closing the card glides back to it.)
        if (this.bizK > 0.5) {
          const held = this.camUser.drag, was = this.camUser.on ? this.camUser.zoom : 1;
          this.grabTown();
          this.camUser.drag = held;
          if (key && !this.selKey) this.selZoom = was;
          if (!key) this.camUser.zoom = this.selZoom;
        }
        this.selKey = key;
        this.cardAt = 0;
        this.selRingAt = performance.now();
      }
    }
    // Where the building sits on screen: in the open sky above the card. The card's top is
    // measured now and then (it differs from phone to phone, and grows with what's on it).
    {
      const now = performance.now();
      if (picked && now - this.cardAt > 300) {
        this.cardAt = now;
        const el = document.getElementById("tcy-card"), r = el && !el.hidden ? el.getBoundingClientRect() : null, H = this.view.H;
        this.cardTop = r && r.height > 0 && H > 0 ? clamp((r.top - this.canvasRect().top) / H, 0.3, 1) : 1;
      }
      // (Two thirds of the way down the sky above the card: the building rises up from there.)
      const want = picked ? clamp(this.cardTop * 0.7, 0.24, 0.4) : this.bizCardK > 0.5 ? 0.34 : 0.4;
      this.selCy += (want - this.selCy) * Math.min(1, dt * 3);
    }
    // A crane over everything being built (a home upgrade, a new district).
    this.cranes(f.bizLive?.building ?? []);
    // The selected building glows: a pulsing ring on the ground under it.
    {
      const at = si >= 0 ? (() => { const db = this.biz!.bizAt(si); return db ? { x: db.x, z: db.z, y: db.y } : { ...lotPos(si), y: 0 }; })() : home ?? sight ?? null;
      if (at) {
        if (!this.selRing) {
          const m = new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.85, depthWrite: false });
          this.selRing = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.25, 40).rotateX(-Math.PI / 2), m);
          this.selRing.renderOrder = 5;
          this.scene.add(this.selRing);
        }
        // (It pops in under a newly tapped building: from 40% with a little spring.)
        const pop = this.calmMotion ? 1 : 0.4 + 0.6 * easeOutBack((performance.now() - this.selRingAt) / 320, 2.2);
        const k = (1 + Math.sin(performance.now() / 260) * 0.05) * pop;
        this.selRing.visible = this.bizK > 0.5;
        this.selRing.position.set(BIZ_SLOT.x + at.x, BIZ_SLOT.y + (at.y ?? 0) + 0.28, BIZ_SLOT.z + at.z);
        this.selRing.scale.setScalar(k);
        (this.selRing.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(performance.now() / 260) * 0.25;
      } else if (this.selRing) this.selRing.visible = false;
    }
    const cu = this.camUser, mine = cu.on && !framing && !lm && !picked;
    // (Staying put on a tapped building: the targets set above are replaced by the view.)
    this.bizBase.zoom = fo.zoom;
    // Momentum: after a flick the town keeps gliding and slows to a stop.
    if (mine && !cu.drag && (cu.vs || cu.vt)) {
      cu.ds += cu.vs * dt; cu.dt += cu.vt * dt;
      const k = Math.exp(-dt * 4.5);
      cu.vs *= k; cu.vt *= k;
      if (Math.abs(cu.vs) + Math.abs(cu.vt) < 0.05) cu.vs = cu.vt = 0;
    }
    if (mine) this.bizLook.tzoom = HAS_CITY ? Math.min(TOWN_ZOOM_MAX, Math.max(TOWN_ZOOM_MIN, fo.zoom * cu.zoom)) : Math.min(2.6, Math.max(1.0, fo.zoom * cu.zoom));
    // (A tapped building keeps the camera on it: only the player's own view and the overview
    // are held to the town's middle.)
    if (!framing && !lm && !picked) {
      const tb = townBounds(), tc = (tb.tMin + tb.tMax) / 2;
      let sv = (this.bizLook.tx + this.bizLook.tz) * Math.SQRT1_2;
      let tv = tc;
      this.bizBase.s = sv; this.bizBase.t = tc;
      if (mine) {
        const scale = ISO_SCALE * this.view.s * BIZ_ZOOM * this.bizLook.tzoom, fit = (this.view.W * 0.94) / (tb.tMax - tb.tMin);
        const room = Math.max(0, ((tb.tMax - tb.tMin) / 2) * (1 - fit / scale) + 0.8);
        const dt0 = cu.dt;
        cu.dt = Math.max(-room, Math.min(room, cu.dt));
        if (cu.dt !== dt0) cu.vt = 0;
        const sv0 = sv;
        sv = Math.min(tb.sMax - 3, Math.max(tb.sMin + 3, sv + cu.ds));
        if (sv - sv0 !== cu.ds) cu.vs = 0;
        cu.ds = sv - sv0;
        tv = tc + cu.dt;
      } else {
        sv = Math.min(tb.sMax - 6, Math.max(tb.sMin + 6, sv));
        // (Buildaroo's closer view no longer shows the island's whole width: it leans toward
        // the player's own blocks, as far as the island's edge allows.)
        if (HAS_CITY && this.townS > 0) {
          const fit = (this.view.W * 0.94) / (tb.tMax - tb.tMin), room = Math.max(0, ((tb.tMax - tb.tMin) / 2) * (1 - fit / this.townS));
          tv = tc + clamp((this.bizLook.tx - this.bizLook.tz) * Math.SQRT1_2 - tc, -room, room);
        }
      }
      this.bizLook.tx = (sv + tv) * Math.SQRT1_2;
      this.bizLook.tz = (sv - tv) * Math.SQRT1_2;
    }
    // (Testing: aim the town camera anywhere.)
    if (this.debugLook) { this.bizLook.tx = this.debugLook.x; this.bizLook.tz = this.debugLook.z; this.bizLook.tzoom = this.debugLook.zoom; }
    // The camera glides on a critically damped spring: it eases out of where it was and eases
    // into where it's going (the old glide jumped to full speed on the first frame, which
    // read as a jolt). A finger on the town, a flick and the first frame follow at once.
    {
      const L = this.bizLook, v = this.bizVel;
      if (this.bizK < 0.02 || (mine && (cu.drag || cu.vs || cu.vt))) { L.x = L.tx; L.z = L.tz; L.zoom = L.tzoom; v.x = v.z = v.zoom = 0; }
      else {
        const w = 4.2;
        for (let rem = Math.min(dt, 0.1); rem > 1e-6; rem -= 1 / 60) {
          const h = Math.min(rem, 1 / 60);
          v.x += (w * w * (L.tx - L.x) - 2 * w * v.x) * h; L.x += v.x * h;
          v.z += (w * w * (L.tz - L.z) - 2 * w * v.z) * h; L.z += v.z * h;
          v.zoom += (w * w * (L.tzoom - L.zoom) - 2 * w * v.zoom) * h; L.zoom += v.zoom * h;
        }
      }
    }
    this.biz.group.visible = this.bizK > 0.01;
    if (this.biz.group.visible) {
      // The town's shaders follow the real sky: its colors, sunset, night and rain.
      const nf = this.env.nf, wet = this.fxU.uWet.value;
      this.townDusk = clamp((clockSky() - 8) / 20, 0, 1) * (1 - nf);
      const L = this.townLook, st = this.env.skyTop, sb = this.env.skyBot;
      L.night = nf; L.dusk = this.townDusk; L.wet = wet;
      // Snow builds up slowly while it snows, and a light cover stays all Winter Lights.
      // (A snowy island keeps a cover of its own all year.)
      const lying = Math.max(f.bizCafe?.season === "winter" ? 0.55 : 0, this.isle?.snow ?? 0);
      const snowTo = this.weather.kind === "snow" ? 1 : lying;
      // (Opening the game in winter: the snow is already there, it doesn't fall in first.)
      if (!this.snowShown) { this.snowShown = true; this.townSnow.value = lying; }
      this.townSnow.value += (snowTo - this.townSnow.value) * Math.min(1, dt * 0.5);
      if (Math.abs(snowTo - this.townSnow.value) < 0.002) this.townSnow.value = snowTo;
      L.snow = this.townSnow.value;
      this.townRainbow(dt);
      L.skyTop.setRGB(st[0] / 255, st[1] / 255, st[2] / 255).convertSRGBToLinear();
      L.skyBot.setRGB(sb[0] / 255, sb[1] / 255, sb[2] / 255).convertSRGBToLinear();
      L.sun.copy(this.sun.position).sub(this.sun.target.position);
      this.biz.look(L);
      this.biz.update(this.env.time, this.env.nf, f.bizLive ?? { rush: "", vip: "", critic: "", power: "" }, lots);
      this.juiceLive(dt);
    } else this.rainbowFx.mesh.visible = false;
    this.updateGrade();
  }

  /** The town's celebrations (see BizJuice): made once, updated every frame. */
  private juice: BizJuice | null = null;
  private grew: string[] = [];
  private grewAt = 0;
  private grewDust = false;
  private juiceLive(dt: number): void {
    const biz = this.biz;
    if (!biz) return;
    if (!this.juice) { this.juice = new BizJuice(this.gl.getPixelRatio()); this.scene.add(this.juice.group); }
    const j = this.juice;
    j.group.visible = this.bizK > 0.5;
    // A business that just grew (or opened): dust round its feet as it rises, then confetti
    // and a happy bounce once it stands at its new height.
    if (this.grew.length) {
      const k = performance.now() - this.grewAt;
      if (!this.grewDust) { this.grewDust = true; for (const id of this.grew) { const at = this.bizSpot(id); if (at) j.burst("dust", at.x, at.y + 0.3, at.z, 18, 1.2); } }
      // (Confetti as it reaches its full height; the rise itself does the bounce and settle.)
      if (k > 600) {
        for (const id of this.grew) { const at = this.bizSpot(id); if (at) j.burst("confetti", at.x, at.y + at.top, at.z, 36); }
        this.grew = [];
      }
    }
    this.hallLive(j);
    j.px(this.gl.getPixelRatio());
    if (j.update(dt, biz)) biz.group.userData.moving = true;
  }
  // ---- The City Hall's level-up: the old hall sinks into a cloud of dust, the new one rises
  // in its place, then confetti and sparkles over it. ----
  private hallPrev = 0;
  private hallFx: { kind: "sink" | "rise"; at: number; ms: number; g: THREE.Group; sx: number; sy: number; sz: number; y: number; step: number } | null = null;
  private readonly calmMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** Where the City Hall stands in the world (its feet) and how tall it is. */
  private hallAt(): { x: number; y: number; z: number; top: number } | null {
    if (!this.biz) return null;
    const p = this.biz.spot("hall");
    return { x: BIZ_SLOT.x + p.x, y: BIZ_SLOT.y + 0.2, z: BIZ_SLOT.z + p.z, top: Math.max(2, this.biz.top(-4)) };
  }
  private hallFxOn(kind: "sink" | "rise", ms: number): void {
    const g = this.biz?.hall();
    if (!g || this.calmMotion) return;
    // (A sink that was still going is finished first: the old hall goes, the new one is new.)
    this.hallFx = { kind, at: performance.now(), ms, g, sx: g.scale.x, sy: g.scale.y, sz: g.scale.z, y: g.position.y, step: 0 };
    if (kind === "rise") g.scale.y = g.scale.y * 0.03;
  }
  /** The old City Hall sinks into the square in a cloud of dust (`ms` long). */
  hallSink(ms = 750): void { this.hallFxOn("sink", ms); }
  /** The new City Hall rises in its place (called when the town is rebuilt at a higher level). */
  private hallRise(): void { this.hallFxOn("rise", 1150); }
  /** Confetti, sparkles and a golden ring over the City Hall. */
  hallCheer(big = true): void {
    const at = this.hallAt();
    if (!at || this.bizK < 0.5) return;
    if (!this.juice) { this.juice = new BizJuice(this.gl.getPixelRatio()); this.scene.add(this.juice.group); }
    const j = this.juice;
    j.burst("confetti", at.x, at.y + at.top, at.z, big ? 56 : 36, big ? 1.5 : 1.2);
    j.burst("sparkle", at.x, at.y + at.top * 0.7, at.z, big ? 34 : 18, 1.3);
    if (big) j.ringAt3(at.x, at.y + 0.15, at.z, 1.0);
  }
  private hallLive(j: BizJuice): void {
    const fx = this.hallFx;
    if (!fx) return;
    const now = performance.now(), k = Math.max(0, (now - fx.at) / fx.ms), g = fx.g, at = this.hallAt();
    this.biz!.group.userData.moving = true;
    if (fx.kind === "sink") {
      // Dust bursts out as it starts to go, and again as it's swallowed.
      if (at && fx.step === 0) { fx.step = 1; j.burst("puff", at.x, at.y + 0.4, at.z, 34, 1.6); }
      if (at && fx.step === 1 && k > 0.5) { fx.step = 2; j.burst("puff", at.x, at.y + 0.6, at.z, 34, 2.0); }
      const e = Math.min(1, k) ** 2;
      g.scale.set(fx.sx * (1 + e * 0.06), fx.sy * Math.max(0.03, 1 - e), fx.sz * (1 + e * 0.06));
      // (A rumble as it goes.)
      g.position.y = fx.y - e * 0.15 + Math.sin(now * 0.09) * 0.03 * (1 - e);
      // (If the new hall never comes, the old one comes back rather than stay flat.)
      if (k > 1 && now - fx.at > fx.ms + 4000) { g.scale.set(fx.sx, fx.sy, fx.sz); g.position.y = fx.y; this.hallFx = null; }
      return;
    }
    if (at && fx.step === 0) { fx.step = 1; j.burst("puff", at.x, at.y + 0.3, at.z, 28, 1.5); }
    if (k >= 1) {
      g.scale.set(fx.sx, fx.sy, fx.sz);
      g.position.y = fx.y;
      this.hallFx = null;
      this.hallCheer();
      return;
    }
    // Up out of the ground, a touch past its height, then it settles: narrower as it
    // stretches up, wider as it lands (the same rise as every building, core/ease.ts).
    const e = riseSpring(k, 0.1), w = 1 + (keepVolume(Math.max(0.3, e)) - 1) * 0.5;
    g.scale.set(fx.sx * w, fx.sy * Math.max(0.03, e), fx.sz * w);
    if (at && fx.step === 1 && k > 0.4) { fx.step = 2; j.burst("sparkle", at.x, at.y + at.top * 0.5, at.z, 20, 1.4); }
  }
  /** Where a business stands in the world (its feet) and how tall it is, or null. */
  private bizSpot(id: string): { x: number; y: number; z: number; top: number } | null {
    const biz = this.biz, lots = (this.bizIn as { id: string }[] | null) ?? [];
    if (!biz) return null;
    const i = lots.findIndex(l => l.id === id);
    if (i < 0) return null;
    const db = biz.bizAt(i), p = db ?? { ...lotPos(i), y: 0, top: biz.top(i) };
    return { x: BIZ_SLOT.x + p.x, y: BIZ_SLOT.y + p.y, z: BIZ_SLOT.z + p.z, top: Math.max(1.2, p.top) };
  }
  /** A moment at a business in the town: `buy` a quick squash-and-stretch, `speed` (a speed
   *  milestone) a big bounce with a golden ring and sparkles, `hire` its new manager popping
   *  up by the door. */
  bizPulse(id: string, kind: "buy" | "speed" | "hire" | "first" = "buy"): void {
    const at = this.bizSpot(id);
    if (!this.biz || !at || this.bizK < 0.5) return;
    if (!this.juice) { this.juice = new BizJuice(this.gl.getPixelRatio()); this.scene.add(this.juice.group); }
    const j = this.juice;
    if (kind === "buy") { j.pulse(id); return; }
    // (A new game's first sale: the speed milestone's bounce and sparkles, and a little camera kick.)
    if (kind === "first") this.fx.shake = Math.max(this.fx.shake, 0.45);
    if (kind === "speed" || kind === "first") {
      j.pulse(id, true);
      j.ringAt3(at.x, at.y + 0.3, at.z);
      j.burst("sparkle", at.x, at.y + at.top * 0.6, at.z, 30);
      return;
    }
    // (The manager stands at the front corner, the side the camera looks from.)
    j.manager(at.x + 1.35, at.y + 0.22, at.z + 1.35);
    j.pulse(id);
    j.burst("sparkle", at.x + 1.35, at.y + 0.3, at.z + 1.35, 12, 0.6);
  }

  /** The rainbow after rain: a big arc behind the town, turned to face the camera and
   *  following it along the town (so it's always up in the sky). */
  private townRainbow(dt: number): void {
    const fx = this.rainbowFx, on = this.rainbow && this.weather.kind === "clear" && this.bizK > 0.5;
    if (!fx.mesh.parent) this.scene.add(fx.mesh);
    const a = this.azimuth, hx = Math.cos(a) + Math.sin(a), hz = Math.cos(a) - Math.sin(a), hl = Math.hypot(hx, hz) || 1;
    const tb = townBounds(true), r = (tb.tMax - tb.tMin) * 0.46, back = r * 0.9;
    fx.update(dt, on, BIZ_SLOT.x + this.bizLook.x - (hx / hl) * back, BIZ_SLOT.y - r * 0.08, BIZ_SLOT.z + this.bizLook.z - (hz / hl) * back, r, Math.atan2(hx, hz));
  }

  /** The final color pass: warmer at sunset in the town, and a heat shimmer over the beach
   *  on a clear sunny day. */
  private townDusk = 0;
  private readonly townLook = { night: 0, dusk: 0, wet: 0, snow: 0, skyTop: new THREE.Color(), skyBot: new THREE.Color(), sun: new THREE.Vector3() };
  /** Testing only: where the town camera looks (null: the game decides). */
  debugLook: { x: number; z: number; zoom: number } | null = null;
  /** The player's own look at the town: an offset along (s) and across (t) the island from
   *  where the game would look, and a zoom on top of the game's. */
  private camUser = { on: false, drag: false, ds: 0, dt: 0, zoom: 1, vs: 0, vt: 0, at: 0 };
  /** The tapped building (or home, or sight) the camera last reacted to, and whether it chose
   *  to stay put for it. */
  private selKey = "";
  /** The zoom the player had before tapping a building (closing the card goes back to it). */
  private selZoom = 1;
  /** Where the town camera's aim sits on screen (a fraction of the height), and the top of
   *  the business card (the same), measured every so often. */
  private selCy = 0.4;
  private cardTop = 1;
  private cardAt = 0;
  /** Where the game itself would look (along/across the island) and its zoom, so the
   *  player's own view starts exactly where the camera is (no jump on the first touch). */
  private bizBase = { s: 0, t: 0, zoom: 1 };
  /** The finger touches the town: it takes over the camera right where it is. */
  private grabTown(): void {
    const cu = this.camUser;
    cu.vs = cu.vt = 0;
    if (cu.drag) return;
    cu.drag = true;
    {
      const L = this.bizLook, s = (L.x + L.z) * Math.SQRT1_2, t = (L.x - L.z) * Math.SQRT1_2;
      // (Buildaroo: the town's default view is held to a fit, so the zoom is read off the
      // picture itself: a touch never pulls the camera in or out.)
      const unit = ISO_SCALE * this.view.s * BIZ_ZOOM;
      if (HAS_CITY && this.townS > 0 && unit > 0 && this.bizK > 0.98) L.zoom = this.townS / unit;
      cu.ds = s - this.bizBase.s; cu.dt = t - this.bizBase.t;
      cu.zoom = Math.min(this.userZoomMax, Math.max(this.userZoomMin, L.zoom / (this.bizBase.zoom || 1)));
      L.tx = L.x; L.tz = L.z; L.tzoom = L.zoom;
    }
    cu.on = true;
  }
  /** Drags the town by screen pixels (the finger moves the town with it, 1:1). */
  bizPan(dxPx: number, dyPx: number): void {
    const scale = ISO_SCALE * this.view.s * BIZ_ZOOM * this.bizLook.zoom;
    if (!(scale > 0)) return;
    this.grabTown();
    const cu = this.camUser, ddt = -dxPx / scale, dds = -dyPx / (scale * 0.62 * (HAS_CITY ? TILT_PAN : 1));
    cu.dt += ddt; cu.ds += dds;
    // How fast the finger moves (smoothed), for the glide after letting go.
    const now = performance.now(), gap = Math.max(4, Math.min(100, now - (cu.at || now - 16)));
    cu.at = now;
    const k = 0.4;
    this.flick.s = this.flick.s * (1 - k) + (dds / gap) * 1000 * k;
    this.flick.t = this.flick.t * (1 - k) + (ddt / gap) * 1000 * k;
  }
  private flick = { s: 0, t: 0 };
  /** How close the town camera is right now (bigger is closer). */
  bizZoomNow(): number { return this.bizLook.zoom; }
  /** How far the player's own zoom goes, relative to the game's framing. (Buildaroo's town
   *  pinches out to the whole island and in to a single building.) */
  private get userZoomMin(): number { return HAS_CITY ? TOWN_ZOOM_MIN / Math.max(0.5, this.bizBase.zoom || 1) : 0.75; }
  private get userZoomMax(): number { return HAS_CITY ? TOWN_ZOOM_MAX / Math.max(0.5, this.bizBase.zoom || 1) : 2.2; }
  /** Zooms the town by a factor (pinch, mouse wheel). */
  bizZoom(f: number): void {
    const cu = this.camUser, held = cu.drag;
    this.grabTown();
    cu.drag = held;
    cu.zoom = Math.min(this.userZoomMax, Math.max(this.userZoomMin, cu.zoom * f));
  }
  /** Two fingers on the town: the camera follows them (no easing) until they lift. */
  bizHold(): void { this.grabTown(); this.flick.s = this.flick.t = 0; }
  bizPanEnd(): void {
    const cu = this.camUser;
    if (!cu.drag) return;
    cu.drag = false;
    // A flick glides on; a finger that stopped before lifting doesn't.
    const fresh = performance.now() - cu.at < 70, sp = Math.hypot(this.flick.s, this.flick.t);
    if (fresh && sp > 2) { const m = Math.min(1, 60 / sp); cu.vs = this.flick.s * m; cu.vt = this.flick.t * m; }
    this.flick.s = this.flick.t = 0;
  }
  /** Back to the game's own view of the town. */
  bizCamReset(): void { this.camUser = { on: false, drag: false, ds: 0, dt: 0, zoom: 1, vs: 0, vt: 0, at: 0 }; }
  /** How far the close-up framing is on (0-1, eased), so leaving a close-up glides. */
  private bizFrameK = 0;
  /** The camera's visit to a town rank's landmark (see bizcity landmark()). */
  private bizVisit: { rank: number; until: number; ms?: number } | null = null;
  visitLandmark(rank: number, ms: number): boolean {
    if (!this.biz || (rank !== -4 && rank !== -5 && !this.biz.landmark(rank))) return false;
    this.bizVisit = { rank, until: performance.now() + ms, ms };
    return true;
  }
  /** The town camera is on a visit, or still gliding to where it's going (back from one). */
  camGliding(): boolean {
    const L = this.bizLook;
    return (!!this.bizVisit && performance.now() < this.bizVisit.until) || Math.hypot(L.tx - L.x, L.tz - L.z) > 0.35 || Math.abs(L.tzoom - L.zoom) > 0.06;
  }
  /** Where the town fly-over is now: a slow glide from one end of the town to the other. */
  private flyOver(): { x: number; z: number; zoom: number } {
    const v = this.bizVisit!, p = Math.max(0, Math.min(1, 1 - (v.until - performance.now()) / (v.ms || 1)));
    const e = p * p * (3 - 2 * p), b = townBounds(true);
    const t = b.tMin * 0.75 + (b.tMax * 0.75 - b.tMin * 0.75) * e, sm = (b.sMin + b.sMax) / 2;
    return { x: (sm + t) * Math.SQRT1_2, z: (sm - t) * Math.SQRT1_2, zoom: 1.55 - Math.sin(e * Math.PI) * 0.15 };
  }
  debugBounds(): ReturnType<typeof townBounds> { return townBounds(); }

  // ---- The holiday parade (render3d/parade.ts, logic/parade.ts) ----
  private parade: Parade | null = null;
  /** Testing only: holds the parade's lead this far along its route (null: it moves on). */
  debugParade: number | null = null;
  private paradeAsk = false;
  private paradeFollow = 0;
  private readonly paradeV = new THREE.Vector3();
  private readonly paradeLookAt = { x: 0, z: 0, zoom: 1.9 };
  /** Starts a parade down the town's streets (once the town is there). */
  startParade(theme: ParadeTheme = "holiday"): void { this.paradeAsk = true; this.paradeTheme = theme; }
  private paradeTheme: ParadeTheme = "holiday";
  /** A parade is on its way (asked for, or going by). */
  paradeOn(): boolean { return this.paradeAsk || !!this.parade; }
  /** The camera follows the lead float for `ms`, then the player has it back. */
  watchParade(ms: number): void { this.paradeFollow = performance.now() + ms; }
  private paradeLook(): { x: number; z: number; zoom: number } | null {
    if (!this.parade || performance.now() > this.paradeFollow || !this.parade.lead(this.paradeV)) return null;
    this.paradeLookAt.x = this.paradeV.x + 0.4; this.paradeLookAt.z = this.paradeV.z + 0.4;
    return this.paradeLookAt;
  }
  private paradeLive(dt: number): void {
    const biz = this.biz!;
    if (this.paradeAsk) {
      this.paradeAsk = false;
      if (this.parade) this.parade.dispose();
      const route = biz.paradeRoute(44);
      this.parade = route.length > 1 ? buildParade(route, this.paradeTheme) : null;
    }
    const p = this.parade;
    if (!p) return;
    if (p.group.parent !== biz.group) { biz.group.add(p.group); biz.paradeQuiet(true); }
    if (!p.update(this.env.time, dt, this.env.nf, this.debugParade ?? undefined)) {
      p.dispose();
      this.parade = null;
      this.paradeFollow = 0;
      biz.paradeQuiet(false);
    }
  }
  // ---- The big town events (render3d/bigevents.ts, logic/bigevents.ts) ----
  private big: BigScene | null = null;
  private bigAsk: { kind: BigKind; biz: number[]; roofs: number[] } | null = null;
  /** Puts a big event in the town: `biz` are the businesses involved (indices, as bizScreen
   *  takes them), `roofs` the properties the storm damaged (indices into bigRoofs()). */
  bigStart(kind: BigKind, biz: number[], roofs: number[]): void { this.bigAsk = { kind, biz, roofs }; }
  /** Target k was tapped. */
  bigDone(k: number): void { this.big?.done(k); }
  /** The event is over: it packs up and goes. */
  bigEnd(): void { this.bigAsk = null; this.big?.leave(); this.bigFollow = 0; }
  /** The camera goes to the event for `ms`, then the player has it back. */
  bigLook(ms: number): void { this.bigFollow = performance.now() + ms; }
  private bigFollow = 0;
  private readonly bigLookV = { x: 0, z: 0, zoom: 1.8 };
  private bigLookAt(): { x: number; z: number; zoom: number } | null {
    if (!this.big || performance.now() > this.bigFollow || !this.big.focus(this.bigV)) return null;
    this.bigLookV.x = this.bigV.x; this.bigLookV.z = this.bigV.z;
    return this.bigLookV;
  }
  /** The properties on the main island (the storm picks its roofs from these). */
  /** The properties nearest the City Hall on the main island (the storm picks its roofs from
   *  these, so the damage is together where the camera can show it). */
  private roofList(): ReturnType<BizCity["homes"]> {
    if (!this.biz) return [];
    const h = this.biz.spot("hall");
    return this.biz.homes().filter(p => Math.abs(p.y) < 0.01).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)).slice(0, 7);
  }
  bigRoofs(): number { return this.roofList().length; }
  private readonly bigV = new THREE.Vector3();
  /** Where each target's bubble goes on screen (page px), or null when it isn't showing. */
  bigPins(n: number): ([number, number] | null)[] {
    const out: ([number, number] | null)[] = [];
    const r = this.canvasRect(), v = this.bigV;
    for (let k = 0; k < n; k++) {
      if (!this.big || this.bizK < 0.5 || !this.big.anchor(k, v)) { out.push(null); continue; }
      v.set(BIZ_SLOT.x + v.x, BIZ_SLOT.y + v.y, BIZ_SLOT.z + v.z).project(this.cam);
      out.push(Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 ? null : [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]);
    }
    return out;
  }
  private bigLive(dt: number): void {
    const biz = this.biz!;
    if (this.bigAsk) {
      const ask = this.bigAsk;
      this.bigAsk = null;
      if (this.big) this.big.dispose();
      const place: BigPlace = {
        biz: ask.biz.map(i => {
          const db = i >= CITY_LOTS ? biz.bizAt(i) : null;
          if (db) return { x: db.x, z: db.z, fx: 0, fz: 1, top: db.top, y: db.y };
          const p = lotPos(i), side = Math.abs(p.a - Math.PI / 2) < 0.01;
          return { x: p.x, z: p.z, fx: side ? 1 : 0, fz: side ? 0 : 1, top: biz.top(i), y: 0 };
        }),
        roofs: (() => { const all = this.roofList(); return ask.roofs.map(k => all[k]).filter(Boolean).map(h => ({ x: h.x, z: h.z, top: h.top, y: h.y })); })(),
        route: [],
      };
      if (ask.kind === "bus") {
        // (In along the streets, stopping at the point nearest the first shop.)
        const route = biz.paradeRoute(40), b0 = place.biz[0];
        if (route.length > 1 && b0) {
          let best = route.length - 1, bd = Infinity;
          route.forEach((q, k) => { const d = Math.hypot(q.x - b0.x, q.z - b0.z); if (k >= 6 && d < bd) { bd = d; best = k; } });
          place.route = route.slice(Math.max(0, best - 14), best + 1);
        }
      }
      this.big = buildBigScene(ask.kind, place);
    }
    const b = this.big;
    if (!b) return;
    if (b.group.parent !== biz.group) biz.group.add(b.group);
    if (!b.update(dt, this.env.time)) { b.dispose(); this.big = null; }
  }
  /** Which float is under the finger (page px), or -1. */
  paradeHit(x: number, y: number): number {
    if (!this.parade || this.bizK < 0.5) return -1;
    const r = this.canvasRect(), v = this.paradeV;
    let best = -1, bd = 58;
    for (let k = 0; k < 4; k++) {
      if (!this.parade.floatAt(k, v)) continue;
      v.set(BIZ_SLOT.x + v.x, BIZ_SLOT.y + v.y, BIZ_SLOT.z + v.z).project(this.cam);
      const d = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - x, r.top + ((1 - v.y) / 2) * r.height - y);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private updateGrade(): void {
    const u = this.grade.uniforms, k = this.bizK;
    u.uT.value = this.env.time;
    // Over the town: a little more vibrance and contrast than the tower game, and a faint
    // warm grade by day that deepens into the sunset one.
    u.uWarm.value = k * Math.max(this.townDusk * (HAS_CITY ? 0.26 : 0.5), 0.14 * (1 - this.env.nf));
    u.uVib.value = 0.14 + 0.08 * k;
    u.uCon.value = 0.07 + (HAS_CITY ? 0.07 : 0.04) * k;
    u.uRays.value = k * (1 - this.env.nf) * (this.weather.kind === "clear" ? 1 : 0) * (0.05 + this.townDusk * 0.03);
    // The town's own grade, and the tilt-shift: sharp where the camera looks (or round the
    // tapped building), softly blurred toward the top and bottom of the screen.
    u.uTown.value = HAS_CITY ? k : 0;
    u.uTilt.value = HAS_CITY ? k * 1.6 : 0;
    u.uFocus.value = 1 - this.selCy;
    u.uBand.value = 0.2;
    const bs = this.biz?.beach(), clear = this.weather.kind === "clear" ? 1 : 0;
    const heat = k * (1 - this.env.nf) * (1 - this.townDusk) * clear * (this.calm ? 0 : 1);
    if (!bs || heat < 0.01) { u.uShim.value.w = 0; return; }
    const v = this.tmpV.set(BIZ_SLOT.x + bs.x, BIZ_SLOT.y + 0.4, BIZ_SLOT.z + bs.z).project(this.cam);
    const r = this.tmpV2.set(BIZ_SLOT.x + bs.x + 3, BIZ_SLOT.y + 0.4, BIZ_SLOT.z + bs.z).project(this.cam);
    u.uShim.value.set((v.x + 1) / 2, (v.y + 1) / 2, Math.max(0.05, Math.abs(r.x - v.x) / 2), heat);
    u.uAspect.value = this.view.W / Math.max(1, this.view.H);
  }

  /** Where a lot's building shows on screen: its base and its top (page px). */
  /** How many homes there are round town (they pay rent). */
  /** Which walker is talking (their bubble follows them). */
  private talkK = 0;
  bizTalk(k: number): void { this.talkK = k; }
  bizDesigns(): string[] { return this.biz ? this.biz.designs() : []; }
  bizHomes(): string[] { return this.biz && this.bizK >= 0.5 ? this.biz.homes().map(h => h.key) : []; }
  /** Everything else in the city worth a tap (index k is bizScreen(-1000 - k)). */
  bizSights(): { kind: string; key: string }[] { return this.biz && this.bizK >= 0.5 ? this.biz.sights().map(s => ({ kind: s.kind, key: s.key })) : []; }
  /** The canvas's place on the page, measured once a frame (not once per bubble). */
  private rectAt = -1;
  private rect: DOMRect | null = null;
  private canvasRect(): DOMRect {
    const now = performance.now();
    if (!this.rect || now - this.rectAt > 250) { this.rect = this.gl.domElement.getBoundingClientRect(); this.rectAt = now; }
    return this.rect;
  }
  /** The city's sights, listed once a frame (each bubble over one used to list them all again). */
  private sightsAt = -1;
  private sightsList: ReturnType<BizCity["sights"]> = [];
  private sightsOf: BizCity | null = null;
  private sightsNow(): ReturnType<BizCity["sights"]> {
    if (this.sightsAt !== this.env.time || this.sightsOf !== this.biz) { this.sightsAt = this.env.time; this.sightsOf = this.biz; this.sightsList = this.biz ? this.biz.sights() : []; }
    return this.sightsList;
  }
  private readonly scrV = new THREE.Vector3();
  bizScreen(i: number, height: number): { base: [number, number]; top: [number, number] } | null {
    if (!this.biz || this.bizK < 0.5) return null;
    // (-100 and below: the town's properties.)
    // (-1000 and below: the city's other sights.)
    const sight = i <= -1000 ? this.sightsNow()[-1000 - i] : null;
    if (i <= -1000 && !sight) return null;
    const home = i <= -100 && i > -1000 ? this.biz.homes()[-100 - i] : sight;
    if (i <= -100 && !home) return null;
    if (home && height < 0) height = home.top + 0.4;
    const land = i <= -10 && i > -100 ? this.biz.landAt(-10 - i) : null;
    if (i <= -10 && i > -100 && !land) return null;
    // (A district's business stands on its district; one not built yet has no spot.)
    const db = i >= CITY_LOTS ? this.biz.bizAt(i) : null;
    if (i >= CITY_LOTS && !db) return null;
    if (db && height < 0) height = db.top + 0.5;
    // (-6: a resident walking in the street who's saying something.)
    if (i === -6) {
      const w = this.biz.walker(this.talkK);
      if (!w) return null;
      const r6 = this.canvasRect(), at6 = (y: number): [number, number] => { const v = new THREE.Vector3(BIZ_SLOT.x + w.x, BIZ_SLOT.y + w.y + y, BIZ_SLOT.z + w.z).project(this.cam); return [r6.left + ((v.x + 1) / 2) * r6.width, r6.top + ((1 - v.y) / 2) * r6.height]; };
      return { base: at6(0), top: at6(0.75) };
    }
    const { x, z } = db ?? home ?? land ?? (i === -1 ? plotPos() : i === -2 ? this.biz.spot("flowers") : i === -3 ? this.biz.spot("play") : i === -4 ? this.biz.spot("hall") : i === -5 ? this.biz.spot("bottle") : lotPos(i)), r = this.canvasRect();
    // A negative height means "the top of whatever stands there", plus room for the bubble.
    if (height < 0) height = this.biz.top(i) + 0.5;
    // (Things on a higher island stand that much higher.)
    const y0 = db?.y ?? home?.y ?? land?.y ?? 0;
    const at = (y: number): [number, number] => {
      const v = this.scrV.set(BIZ_SLOT.x + x, BIZ_SLOT.y + y0 + y, BIZ_SLOT.z + z).project(this.cam);
      return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
    };
    return { base: at(0), top: at(height) };
  }

  /** Where the café block's neighbor stands on screen (their head), or null. */
  bizResident(): [number, number] | null {
    const p = this.biz && this.bizK >= 0.5 ? this.biz.resident() : null;
    if (!p) return null;
    const r = this.canvasRect();
    const v = this.scrV.set(BIZ_SLOT.x + p.x, BIZ_SLOT.y + p.y + 0.85, BIZ_SLOT.z + p.z).project(this.cam);
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }

  // ---------- The tower ----------

  /** Wall and roof materials for a look, shared by every floor in it: each floor's own
   *  color is baked into its vertices, so floors can be merged into a few big meshes. */
  private floorMats(look: Look, kind?: string): FloorMats {
    const key = `${look.glass}|${look.frame}|${look.kind}|${look.slab}|${look.lit.join()}|${look.neon ? 1 : 0}|${kind === "gold" ? "gold" : ""}|${look.fx ?? ""}`;
    let m = this.mats.get(key);
    if (m) return m;
    const fa = facadeFor(look);
    const gold = kind === "gold";
    // Glossy facades: glass is mirror-like (it reflects the sky), walls get a clear coat.
    // Glossy facades: the glass is mirror-like and reflects the sky. (A clear coat on top
    // looked a little richer but cost every wall a second lighting pass on phones.)
    const wall = new THREE.MeshStandardMaterial({
      vertexColors: true, map: fa.map, emissiveMap: fa.lit, emissive: 0xffffff, emissiveIntensity: 0,
      roughnessMap: fa.orm, metalnessMap: fa.orm, roughness: gold ? 0.5 : 0.85, metalness: 1, envMapIntensity: 1.75,
    });
    wall.userData.alwaysLit = !!look.alwaysLit || !!look.neon;
    this.addFx(wall, "wall", look.fx);
    this.wallMats.add(wall);
    const roof = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: gold ? 0.35 : 0.8, metalness: gold ? 0.7 : 0 });
    this.addFx(roof, "roof");
    m = { wall, roof };
    this.mats.set(key, m);
    return m;
  }

  /** A floor's geometry (with its color in the vertices), around its own center if asked. */
  private floorGeo(b: Floor, f: Frame, center: boolean): { geo: THREE.BufferGeometry; mats: FloorMats; cx: number; cz: number } {
    const cx = center ? (b.x0 + b.x1) / 2 : 0, cz = center ? (b.z0 + b.z1) / 2 : 0;
    const local = (q: Box) => ({ x0: q.x0 - cx, x1: q.x1 - cx, z0: q.z0 - cz, z1: q.z1 - cz });
    const shape = f.shape;
    let foot: XZ[] = shape.id === "square" ? boxFoot(local(b)) : footprint(shape, local(b) as Box, b.y, b.frame ? local(b.frame) as Box : undefined);
    if (foot.length < 3) foot = boxFoot(local(b));
    const smooth = shape.id === "round" || shape.id === "pill" || shape.id === "wave";
    const geo = prism(foot, center ? 0 : b.y * FH, (center ? 0 : b.y * FH) + FH, smooth, b.y);
    paintGeo(geo, floorColor(f.skin, b.y, b.kind));
    return { geo, mats: this.floorMats(lookFor(f.skin, b.kind), b.kind), cx, cz };
  }

  /** One floor as its own mesh (the top floor, which bounces, and the sliding floor). */
  private floorMesh(b: Floor, f: Frame, center: boolean): THREE.Mesh {
    const { geo, mats, cx, cz } = this.floorGeo(b, f, center);
    if (!center) geo.translate(0, -b.y * FH, 0);
    const mesh = new THREE.Mesh(geo, [mats.wall, mats.roof]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(cx, b.y * FH, cz);
    return mesh;
  }

  /** Finished floors are merged in blocks of CHUNK, one mesh per look in each block. A new
   *  landing only rebuilds the last block, so it never causes a hitch. */
  private buildChunk(floors: Floor[], f: Frame): THREE.Group {
    const g = new THREE.Group(), byMats = new Map<FloorMats, THREE.BufferGeometry[]>();
    for (const fl of floors) {
      const { geo, mats } = this.floorGeo(fl, f, false);
      const list = byMats.get(mats) ?? [];
      list.push(geo);
      byMats.set(mats, list);
    }
    for (const [mats, geos] of byMats) {
      const merged = geos.length === 1 ? geos[0] : mergeWithGroups(geos);
      if (geos.length > 1) geos.forEach(x => x.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, [mats.wall, mats.roof]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }

  /** Finished floors: full blocks of CHUNK merged into a few meshes, plus the newest
   *  floors (fewer than CHUNK) as single meshes. A landing adds one small mesh; only every
   *  CHUNK floors are the newest ones merged into a block. */
  private updateTower(f: Frame): void {
    const stack = f.sim.stack, n = stack.length, settled = Math.max(0, n - 1);
    const key = `${f.skin.id}|${f.shape.id}`;
    if (key !== this.towerKey) {
      this.towerKey = key;
      this.clearTower();
      // (Before the first frame it waits: the scene's own shaders come first, and the tower's
      // floors aren't needed until a game starts. Buildaroo never shows this tower (see
      // inTown), so there's nothing to prepare there.)
      const skin = f.skin;
      if (HAS_CITY) this.warmLater = null;
      else if (this.shown) this.warmUp(skin); else this.warmLater = () => this.warmUp(skin);
    }
    const covered = this.chunks.length * CHUNK + this.tail.length;
    const lastBuilt = this.tail.length ? this.tail[this.tail.length - 1].floor : this.chunks.length ? this.chunks[this.chunks.length - 1].floors[CHUNK - 1] : null;
    // Nothing changed (the usual case): no work at all.
    const same = covered === settled && (settled === 0 || stack[settled - 1] === lastBuilt) && (covered === 0 || this.firstBuilt === stack[0]);
    if (!same) {
      // Find the first floor that differs (a new tower, a rewind, or new floors on top).
      let first = 0;
      const at = (i: number) => (i < this.chunks.length * CHUNK ? this.chunks[Math.floor(i / CHUNK)].floors[i % CHUNK] : this.tail[i - this.chunks.length * CHUNK].floor);
      while (first < covered && first < settled && at(first) === stack[first]) first++;
      if (first < this.chunks.length * CHUNK) {
        for (const c of this.chunks.splice(Math.floor(first / CHUNK))) { this.tower.remove(c.obj); disposeTree(c.obj, false); }
        this.dropTail(0);
      } else this.dropTail(first - this.chunks.length * CHUNK);
      let idx = this.chunks.length * CHUNK + this.tail.length;
      while (idx < settled) {
        if (!this.tail.length && idx + CHUNK <= settled) {
          const floors = stack.slice(idx, idx + CHUNK), obj = this.buildChunk(floors, f);
          this.chunks.push({ floors, obj });
          this.tower.add(obj);
          idx += CHUNK;
          continue;
        }
        const mesh = this.floorMesh(stack[idx], f, false);
        this.tower.add(mesh);
        this.tail.push({ floor: stack[idx], mesh });
        idx++;
        if (this.tail.length === CHUNK) {
          const floors = this.tail.map(x => x.floor), obj = this.buildChunk(floors, f);
          this.dropTail(0);
          this.chunks.push({ floors, obj });
          this.tower.add(obj);
        }
      }
      this.firstBuilt = settled ? stack[0] : null;
    }
    const top = stack[n - 1];
    if (top !== this.topOf) {
      if (this.topMesh) { this.tower.remove(this.topMesh); this.topMesh.geometry.dispose(); }
      this.topMesh = top ? this.floorMesh(top, f, false) : null;
      this.topOf = top ?? null;
      if (this.topMesh) this.tower.add(this.topMesh);
    }
  }

  private dropTail(from: number): void {
    for (const t of this.tail.splice(from)) { this.tower.remove(t.mesh); t.mesh.geometry.dispose(); }
  }

  private clearTower(): void {
    for (const c of this.chunks) { this.tower.remove(c.obj); disposeTree(c.obj, false); }
    this.chunks = [];
    this.dropTail(0);
    this.firstBuilt = null;
    if (this.topMesh) { this.tower.remove(this.topMesh); this.topMesh.geometry.dispose(); this.topMesh = null; this.topOf = null; }
  }

  /** Prepares everything a tower in this skin can show (every floor kind's look, the
   *  see-through foggy floor, falling pieces) before play, so the first gold or icy floor
   *  doesn't freeze the game for a moment while the phone gets its shaders ready. */
  private warmUp(skin: Frame["skin"]): void {
    const g = new THREE.Group(), box = new THREE.BoxGeometry(0.01, 0.01, 0.01);
    box.addGroup(0, box.index!.count, 0);
    const kinds: FloorKind[] = ["normal", "gold", "ice", "garden", "shrink", "magnet", "ghost"];
    for (const kind of kinds) {
      const look = lookFor(skin, kind), mats = this.floorMats(look, kind);
      g.add(new THREE.Mesh(box, [mats.wall, mats.roof]));
      const see = [mats.wall.clone(), mats.roof.clone()];
      see.forEach((m, i) => { m.transparent = true; this.addFx(m, i === 0 ? "wall" : "roof"); });
      g.add(new THREE.Mesh(box, see));
      const piece = new THREE.MeshStandardMaterial({ color: 0xffffff, map: facadeFor(look).map, roughness: 0.8, transparent: true });
      g.add(new THREE.Mesh(box, piece));
    }
    g.position.set(0, -500, 0);
    this.scene.add(g);
    // (Only these, lit like the scene: the rest of the scene already has its shaders.)
    try { this.forTarget(() => this.gl.compile(g, this.cam, this.scene)); } catch { /* best effort */ }
    this.scene.remove(g);
    // The extra materials are kept (not thrown away) until the next skin: throwing one away
    // would also throw away the ready shader it was made for.
    const extra: THREE.Material[] = [];
    g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) for (const x of [m.material].flat()) if (!this.isShared(x)) extra.push(x); });
    this.warmMats.forEach(m => m.dispose());
    this.warmMats = extra;
    box.dispose();
  }

  private isShared(m: THREE.Material): boolean {
    for (const v of this.mats.values()) if (v.wall === m || v.roof === m) return true;
    return false;
  }

  /** How far the tower's top has swayed (world units), for the sliding floor to follow. */
  private swayX = 0;
  private swayZ = 0;

  /** The tower leans a touch after each landing and rocks back (feel.ts): it pivots at its
   *  foot, so the top moves most. None with reduced motion, or away from the game. */
  private updateSway(f: Frame): void {
    const sw = this.fx.sway, top = f.sim.stack.length ? f.sim.top : null;
    const h = top ? (top.y + 1) * FH : 0;
    const d = this.calm || f.shot !== "play" || h <= 0 ? 0 : swayAt(sw.age, sw.amp);
    this.swayX = sw.axis === "x" ? d : 0;
    this.swayZ = sw.axis === "z" ? d : 0;
    // (Turning about z moves the top along -x; turning about x moves it along +z.)
    this.tower.rotation.set(h > 0 ? Math.asin(clamp(this.swayZ / h, -1, 1)) : 0, 0, h > 0 ? -Math.asin(clamp(this.swayX / h, -1, 1)) : 0);
  }

  private updateMover(f: Frame): void {
    const m = f.showMover ? f.sim.mover : null;
    if (!m) {
      if (this.moverMesh) this.moverMesh.visible = false;
      this.landShadow.visible = false;
      return;
    }
    if (this.moverOf !== m || !this.moverMesh) {
      if (this.moverMesh) {
        this.scene.remove(this.moverMesh);
        this.moverMesh.geometry.dispose();
        for (const x of this.moverMesh.material as THREE.MeshStandardMaterial[]) { this.wallMats.delete(x); x.dispose(); }
      }
      this.moverMesh = this.floorMesh(m, f, true);
      // Its own copy of the materials, so a foggy floor can fade without fading the tower.
      const mats = this.moverMesh.material as THREE.MeshStandardMaterial[];
      this.moverMesh.material = mats.map((x, i) => { const c = x.clone(); c.transparent = m.kind === "ghost"; this.addFx(c, i === 0 ? "wall" : "roof"); if (i === 0) this.wallMats.add(c); return c; });
      this.moverOf = m;
      this.moverMesh.userData.width = m.width;
      this.scene.add(this.moverMesh);
    }
    const mesh = this.moverMesh;
    mesh.visible = true;
    // Shrinking floors get narrower along the way they slide.
    const w = m.axis === "x" ? m.x1 - m.x0 : m.z1 - m.z0, k = w / (mesh.userData.width || w);
    mesh.scale.set(m.axis === "x" ? k : 1, 1, m.axis === "z" ? k : 1);
    // (It rides a little above where it will land, and moves with the tower's sway so the
    // two always line up the way the rules see them.)
    mesh.position.set((m.x0 + m.x1) / 2 + this.swayX, (m.y + HOVER) * FH, (m.z0 + m.z1) / 2 + this.swayZ);
    if (m.kind === "ghost") {
      const a = 0.1 + 0.9 * Math.max(0, Math.sin(this.env.time * 4.2)) ** 0.6;
      for (const mat of mesh.material as THREE.MeshStandardMaterial[]) mat.opacity = a;
    }
    // Where it would land, shaded on the top floor.
    const top = f.sim.top;
    const foot = (b: Floor): XZ[] => {
      const p = f.shape.id === "square" ? boxFoot(b) : footprint(f.shape, b, b.y, b.frame);
      return p.length >= 3 ? p : boxFoot(b);
    };
    const over = clipConvex(foot(m), foot(top));
    const tris = Math.min(SHADOW_MAX, over.length - 2);
    this.landShadow.visible = tris > 0;
    if (tris > 0) {
      const attr = this.landShadow.geometry.getAttribute("position") as THREE.BufferAttribute;
      const a = attr.array as Float32Array;
      const put = (j: number, p: XZ) => { a[j] = p[0]; a[j + 1] = 0; a[j + 2] = p[1]; };
      for (let i = 0; i < tris; i++) {
        const o = i * 9;
        put(o, over[0]); put(o + 3, over[i + 1]); put(o + 6, over[i + 2]);
      }
      attr.needsUpdate = true;
      this.landShadow.geometry.setDrawRange(0, tris * 3);
      this.landShadow.position.set(this.swayX, (top.y + 1) * FH + 0.06, this.swayZ);
    }
  }

  private updateDebris(shape: Shape): void {
    const live = new Set(this.fx.debris);
    for (const [d, m] of this.debrisMeshes) {
      if (!live.has(d)) { this.scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material[]).forEach(x => x.dispose()); this.debrisMeshes.delete(d); }
    }
    for (const d of this.fx.debris) {
      let m = this.debrisMeshes.get(d);
      if (!m) {
        const cx = (d.x0 + d.x1) / 2, cz = (d.z0 + d.z1) / 2;
        const local = (q: Box) => ({ x0: q.x0 - cx, x1: q.x1 - cx, z0: q.z0 - cz, z1: q.z1 - cz });
        const foot = shape.id === "square" ? boxFoot(local(d)) : footprint(shape, local(d) as Box, d.y, d.frame ? local(d.frame) as Box : undefined);
        const wall = new THREE.MeshStandardMaterial({ color: toColor(d.color), map: facadeFor(d.look).map, roughness: 0.8, transparent: true });
        const roof = new THREE.MeshStandardMaterial({ color: toColor(d.color), roughness: 0.8, transparent: true });
        m = new THREE.Mesh(prism(foot.length >= 3 ? foot : boxFoot(local(d)), -FH / 2, FH / 2, false, d.y), [wall, roof]);
        m.castShadow = true;
        m.userData.spin = (d.vside > 0 ? -1 : 1) * rand(0.6, 1.4);
        this.debrisMeshes.set(d, m);
        this.scene.add(m);
      }
      m.position.set((d.x0 + d.x1) / 2, (d.y + (d.lift ?? 0)) * FH + FH / 2, (d.z0 + d.z1) / 2);
      // Tumbles as it falls.
      const fall = clamp((1.4 - d.life) / 1.4, 0, 1);
      if (d.axis === "x") m.rotation.z = m.userData.spin * fall * 1.6; else m.rotation.x = -m.userData.spin * fall * 1.6;
      for (const mat of m.material as THREE.MeshStandardMaterial[]) mat.opacity = clamp(d.life, 0, 1);
    }
  }

  // ---------- Landmark silhouette ----------

  private updateLandmark(f: Frame): void {
    const index = f.shot === "play" ? landmarkIndex(f.sim.meters) + 1 : -1;
    const ms = MILESTONES[index];
    this.landmark.visible = !!ms;
    if (!ms) return;
    const mat = this.landmark.material as THREE.MeshBasicMaterial;
    const aspect = landmarkAspect(index);
    if (index !== this.landmarkIndex) {
      this.landmarkIndex = index;
      // Drawn in its real proportions: a light, softly shaded silhouette that the haze
      // colour tints (see below).
      const c = document.createElement("canvas");
      c.height = 512; c.width = Math.max(32, Math.min(1024, Math.round(512 * aspect)));
      const g = c.getContext("2d")!;
      drawLandmarkShape(g, index, c.width / 2, 512, c.width, 506, "#d8dce8", true);
      mat.map?.dispose();
      mat.map = new THREE.CanvasTexture(c);
      mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.needsUpdate = true;
    }
    // Hazy and light, as far-off buildings look: the sky's colour lifted towards a pale
    // mist by day, and a soft moonlit blue at night (never a dark blot against the sky).
    const col = mixRgb(this.env.skyBot, this.env.skyTop, 0.4), nf = this.env.nf;
    mat.color.copy(toColor(mixRgb(col, mixRgb([236, 240, 250], [150, 172, 225], nf), 0.45 + nf * 0.1)));
    mat.opacity = 0.92;
    // Placed far behind the tower, at the same spot on screen as before.
    const v = this.view, S = ISO_SCALE * v.s * v.zoom;
    const floors = ms.m / 5, hW = floors * FH * Math.sqrt(2 / 3);
    const sx = -v.W * 0.34;              // screen offset from the tower, in pixels
    const u = sx / (v.s * v.zoom * ISO_X); // x - z for that offset
    const back = 70;
    this.landmark.position.set(u / 2 - back, -back, -u / 2 - back);
    this.landmark.quaternion.copy(this.cam.quaternion);
    const pxH = floors * v.th * v.zoom, wPx = Math.min(pxH * aspect, v.W * 0.5);
    this.landmark.scale.set(wPx / S, hW, 1);
  }

  // ---------- 2D overlay ----------

  private drawOverlay(dt: number, f: Frame): void {
    const { ctx, view, fx, paint: p, env } = this;
    const sim = f.sim, top = sim.top, m = sim.mover;
    ctx.clearRect(0, 0, view.W, view.H);
    // One invisible pixel every frame. A frame that only clears the canvas can be skipped
    // by the browser, which then keeps showing the last picture (gameplay labels and rain
    // stayed on the home screen after a tower).
    ctx.fillStyle = "rgba(0,0,0,0.004)";
    ctx.fillRect(0, 0, 1, 1);
    // A warm glow around the top of the tower during a perfect streak.
    if (sim.combo >= 5 && f.showMover) {
      const [gx, gy] = view.project((top.x0 + top.x1) / 2, top.y + 0.5, (top.z0 + top.z1) / 2);
      const gr = BLOCK_SIZE * 0.9 * view.s * view.zoom * (1 + Math.sin(env.time * 6) * 0.06);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, `rgba(255,190,80,${sim.combo >= 10 ? 0.35 : 0.22})`);
      g.addColorStop(1, "rgba(255,190,80,0)");
      ctx.fillStyle = g;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    if (m && f.showMover) {
      if (m.power || m.kind === "magnet") this.drawBadge(m, m.power ? POWER_ICON[m.power] : MAGNET_ICON);
      if (f.guide) drawGuide(p, top, m.y, sim.wouldBePerfect(), f.shape);
      // A streak's glow can wash out the edge the player aims at: outline it.
      else if (sim.combo >= 5 || sim.feverLeft > 0) drawLandingEdge(p, top, m.y, f.shape);
    }
    fx.drawFlash(p, top, f.shape);
    fx.drawParticles(p);
    this.weather.draw(p, dt, f.showMover && m ? sim.windFor(m.y) : 0, f.shot === "play");
    // (A later island's snow, leaves or dust, only in clear weather and full graphics.)
    if (this.isle && !f.low && !gfxLow() && !this.calmMotion) this.isleFall.draw(p, dt, this.weather.kind === "clear" ? this.isle.fall : "", this.bizK);
    if (f.shot === "play" && f.bestFloors > 2) this.drawBestLine(f);
    if (f.shot === "play" && f.ghost) this.drawGhost(f, f.ghost);
    if (f.shot === "play") drawLandmarkLabel(p, landmarkIndex(sim.meters) + 1, 1, f.hudBottom);
    if (f.shot === "play") fx.drawStreakGlow(p, dt, env.time);
    fx.drawBubbles(p, top, f.hudBottom);
    fx.drawPopups(p, top, f.hudBottom);
    // A soft vignette, so the eye goes to the middle.
    if (fx.whiteFlash > 0) {
      ctx.fillStyle = `rgba(255,248,220,${fx.whiteFlash * 0.5})`;
      ctx.fillRect(0, 0, view.W, view.H);
    }
  }

  private drawBadge(m: Box & { y: number }, icon: string): void {
    const { ctx, view, env } = this;
    const [x, y] = view.project((m.x0 + m.x1) / 2, m.y + 1.9 + Math.sin(env.time * 3) * 0.15, (m.z0 + m.z1) / 2);
    const r = Math.max(14, 20 * view.zoom);
    ctx.fillStyle = "rgba(14,18,48,0.85)";
    ctx.strokeStyle = "#7cf5ff";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    this.lineIcon(icon, x, y, r * 1.15);
  }

  /** One of the line icons above, centered on (x, y) and `size` px across. */
  private lineIcon(d: string, x: number, y: number, size: number): void {
    const { ctx } = this, k = size / 24;
    ctx.save();
    ctx.translate(x - size / 2, y - size / 2);
    ctx.scale(k, k);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(iconPath(d));
    ctx.restore();
  }

  /** The ghost you're racing: a see-through floor outline at the height its tower had
   *  reached by now, with the racer's name. Ahead of you it glows; behind, it fades. */
  private drawGhost(f: Frame, g: NonNullable<Frame["ghost"]>): void {
    const { ctx, view, env } = this, sim = f.sim, base = sim.stack[0];
    if (!base) return;
    const level = sim.level, ahead = g.floors > level;
    const y1 = g.floors + 1, P = (x: number, z: number, y = y1) => view.project(x, y, z);
    const pts = [P(base.x0, base.z0), P(base.x1, base.z0), P(base.x1, base.z1), P(base.x0, base.z1)];
    const top = Math.min(...pts.map(p => p[1]));
    ctx.save();
    const pulse = 0.75 + Math.sin(env.time * 4) * 0.25;
    if (top > f.hudBottom + 30) {
      if (ahead) {
        // A floating see-through floor: its top outline and the front edges down one floor.
        ctx.globalAlpha = 0.22 * pulse;
        ctx.fillStyle = "#c7b8ff";
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.8 * pulse;
        ctx.strokeStyle = "#c7b8ff";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.beginPath();
        for (const [x, z] of [[base.x0, base.z1], [base.x1, base.z1], [base.x1, base.z0]]) {
          const [ax, ay] = P(x, z), [bx, by] = P(x, z, y1 - 1);
          ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // The racer's name beside it.
      // (On the right: the landmark's name is on the left.)
      const [rx, ry] = P(base.x1, base.z0, y1 - 0.5);
      // Where the ghost's tower is right now (it keeps climbing at its own pace, even
      // while you wait), in metres like everything else on screen.
      this.ghostTag(t("👻 {name} · {m} m now", { name: g.name, m: metersFor(g.floors) }), Math.min(view.W - 8, rx + 8), ry, ahead ? 1 : 0.55, "left");
    } else if (ahead) {
      // Out of sight above: a tag at the top saying how far ahead it is.
      this.ghostTag(t("👻 {name} · {m} m ahead", { name: g.name, m: metersFor(g.floors) - metersFor(level) }), view.W - 10, f.hudBottom + 22, 1, "right");
    }
    ctx.restore();
  }

  private ghostTag(label: string, x: number, y: number, alpha: number, align: "left" | "right"): void {
    const { ctx } = this;
    ctx.font = `800 12px ${UI_FONT}`;
    label = label.replace(/\u{1F47B}\s*/u, "");
    const w = ctx.measureText(label).width + 36, left = align === "right" ? Math.max(6, x - w) : Math.min(x, this.view.W - w - 6);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(76, 58, 160, 0.88)";
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(left, y - 11, w, 22, 11) : ctx.rect(left, y - 11, w, 22); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, left + w / 2 + 9, y + 1);
    ctx.textBaseline = "alphabetic";
    this.lineIcon(GHOST_ICON, left + 16, y, 14);
    ctx.globalAlpha = 1;
  }

  private drawBestLine(f: Frame): void {
    const { ctx, view } = this, level = f.sim.level;
    const ahead = f.bestFloors - level;
    if (ahead < -3 || ahead > 40) return;
    const [, y] = view.project(0, f.bestFloors + 1, 0);
    if (y < f.hudBottom + 10 || y > view.H - 10) return;
    ctx.save();
    ctx.globalAlpha = ahead >= 0 ? 0.9 : Math.max(0, 0.9 + ahead * 0.3);
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ff6f9c";
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.W, y); ctx.stroke();
    ctx.setLineDash([]);
    const label = ahead >= 0 ? t("BEST {n} m", { n: f.bestFloors * 5 }) : t("NEW BEST!");
    ctx.font = `800 12px ${UI_FONT}`;
    const w = ctx.measureText(label).width + 18, x = view.W - w - 10;
    ctx.fillStyle = "#ff4f8b";
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y - 11, w, 22, 11) : ctx.rect(x, y - 11, w, 22); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + 1);
    ctx.restore();
  }
}

function makeCloudTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const g = c.getContext("2d")!;
  for (const [x, y, r] of [[70, 80, 46], [125, 62, 58], [180, 80, 44], [105, 90, 40], [155, 92, 40]]) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.7, "rgba(255,255,255,0.6)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Frees a group's GPU memory: geometry, instance buffers, and its materials (all of them,
 *  or with `materials` false only those marked as its own). Textures marked as its own
 *  (not the shared facade ones) go too. */
function disposeTree(o: THREE.Object3D, materials = true): void {
  o.traverse(c => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    if ((m as unknown as THREE.InstancedMesh).isInstancedMesh) (m as unknown as THREE.InstancedMesh).dispose();
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!materials && !x.userData.own) continue;
      const map = (x as THREE.MeshStandardMaterial).map;
      if (map?.userData.own) map.dispose();
      x.dispose();
    }
  });
}


/** A little yellow tower crane with a swinging jib (the jib turns: userData.jib). */
function makeCrane(): THREE.Group {
  const g = new THREE.Group(), yellow = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x333744, roughness: 0.7 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5).translate(0, 0.06, 0), dark));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.16).translate(0, 1.8, 0), yellow));
  const jib = new THREE.Group();
  jib.position.y = 3.5;
  jib.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.14).translate(0.7, 0, 0), yellow));
  jib.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.3).translate(-0.55, -0.05, 0), dark));
  jib.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 4).translate(1.6, -0.7, 0), dark));
  jib.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22).translate(1.6, -1.45, 0), new THREE.MeshStandardMaterial({ color: 0xc06a3a, roughness: 0.8 })));
  g.add(jib);
  g.userData.jib = jib;
  return g;
}
