// Nell from Blender, bent live. Her parts (echo/art/nell.bin) each lie along a bone; every frame the joints from hero.js say
// where the bones are, and the graphics chip bends, lights and draws her. Without it she is drawn as before (hero.js).
"use strict";
const FIGURE = (file, R0, CY) => {
  const { mix, clamp, ease } = LOOK, N = 12; let gl, cv, prog, info, state = 0, U = {}, buf; const Q = new Float32Array(16 * N * 4), Z = new Float32Array(16 * 2);
  const VS = `attribute vec3 p;attribute vec2 wc;attribute vec4 nc;attribute vec4 c,m;uniform vec4 C[192];uniform vec2 Z[16];uniform vec4 V;varying vec3 vn,vp,vc;varying vec4 vm;varying float ao;
  void at(float k,vec3 q,vec3 n,out vec3 P,out vec3 M){int b=int(k*12.+.5);float h=abs(C[b].w),s=sign(C[b].w),u=q.x/h,i=clamp(floor(u),0.,10.),f=u-i;int j=b+int(i);vec4 A=C[j],B=C[j+1];float g=clamp(f,0.,1.),a=mix(A.z,B.z,g);vec2 t=vec2(cos(a),sin(a)),w=s*vec2(t.y,-t.x);vec2 o=mix(A.xy,B.xy,g)+t*(f-g)*h;float z=mix(Z[int(k)].x,Z[int(k)].y,clamp(q.x/h/11.,0.,1.));P=vec3(o+w*q.y,q.z+z);M=vec3(t*n.x+w*n.y,n.z);}
  void main(){vec3 q=p/600.,n=nc.xyz/127.,A,B,a,b;at(wc.y,q,n,A,a);if(wc.x>0.){float k=nc.w<0.?nc.w+256.:nc.w;at(k,q,n,B,b);float w=wc.x/255.;A=mix(A,B,w);a=mix(a,b,w);}vn=a;vp=A;vc=c.rgb*c.rgb;ao=c.a;vm=m;gl_Position=vec4((A.x-V.x)/V.z,-(A.y-V.y)/V.z,-A.z/60.,1.);}`;
  const FS = `precision mediump float;varying vec3 vn,vp,vc;varying vec4 vm;varying float ao;uniform vec3 L;uniform vec2 up;uniform float lum,nt;
  void main(){vec3 n=normalize(vn);vec3 col=vc;if(!gl_FrontFacing){n=-n;if(vm.y<.5)col=vec3(.42,.13,.08);}if(vm.z>.5){float q=n.z*n.z;gl_FragColor=vec4(mix(vec3(1.,.70,.28),vec3(1.,.985,.90),smoothstep(0.,.75,q)),1.);return;}
  float hi=dot(n.xy,up),o=ao*ao*.35+ao*.65;vec3 l=L-vp;float d=length(l);l/=d;float w=mix(.12,.38,vm.y),nl=max(0.,(dot(n,l)+w)/(1.+w)),fall=1./(1.+d*d/190.);
  vec3 key=normalize(vec3(.35,-.45,.82));key.xy=key.x*vec2(-up.y,up.x)+(-key.y)*up;float kd=max(0.,(dot(n,key)+w)/(1.+w));
  vec3 sky=mix(mix(vec3(.17,.20,.36),vec3(.26,.28,.50),hi*.5+.5)*.9,mix(vec3(.66,.36,.31),vec3(.46,.36,.50),hi*.5+.5)*.72,nt);vec3 e=sky*o+vec3(1.,.86,.72)*kd*mix(.42,.92,nt)*mix(.45,1.,o)+vec3(1.,.62,.28)*nl*fall*lum*1.7*mix(.5,1.,o);
  float rim=pow(1.-max(0.,n.z),3.);vec3 h=normalize(key+vec3(0.,0.,1.)),h2=normalize(l+vec3(0.,0.,1.));float s=pow(max(0.,dot(n,h)),28.)*.5+pow(max(0.,dot(n,h2)),18.)*fall*lum;
  vec3 r=col*e+vec3(1.,.55,.30)*rim*(.16+.22*(hi*.5+.5))*o*(.35+vm.x*.6)+vm.x*s*vec3(1.,.80,.60)*.5;r+=col*vm.y*vec3(.35,.08,.03)*(1.-nl)*.35;r=r/(1.+r*.22);gl_FragColor=vec4(sqrt(max(r,0.))+vm.z,1.);}`;
  function start(base) {
    if (state) return; state = 1; if (typeof fetch !== "function") return;
    Promise.all([fetch(base + file + ".json").then(r => r.json()), fetch(base + file + ".bin").then(r => r.arrayBuffer())]).then(([j, b]) => { info = j; buf = b; setup(); }).catch(() => { state = 3; });
  }
  function setup() {
    try { cv = document.createElement("canvas"); cv.width = cv.height = 64; gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, preserveDrawingBuffer: true }); if (!gl || gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 220) throw 0;
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); ["p", "wc", "nc", "c", "m"].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
      const cut = info.n * info.stride; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 0, cut), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, cut), gl.STATIC_DRAW);
      [[3, gl.SHORT, false, 0], [2, gl.UNSIGNED_BYTE, false, 6], [4, gl.BYTE, false, 8], [4, gl.UNSIGNED_BYTE, true, 12], [4, gl.UNSIGNED_BYTE, true, 16]].forEach((a, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], a[1], a[2], info.stride, a[3]); });
      for (const n of ["C", "Z", "V", "L", "up", "lum", "nt"]) U[n] = gl.getUniformLocation(prog, n); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); cv.addEventListener("webglcontextlost", e => { e.preventDefault(); state = 1; }); cv.addEventListener("webglcontextrestored", setup); state = 2;
    } catch (e) { state = 3; if (window.console) console.error(file, e && e.message); }
  }
  const TAU = Math.PI * 2, near = (a, b) => { while (a - b > Math.PI) a -= TAU; while (a - b < -Math.PI) a += TAU; return a; };
  // A chain from points: walked at an even pace; len is how long the part is at rest; sg: 1 hangs down, -1 stands up.
  const spline = (P, n = 8) => { const g = i => P[clamp(i, 0, P.length - 1)], o = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n + (i === P.length - 2 ? 1 : 0); k++) { const u = k / n, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), v = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); o.push([v(0), v(1)]); } return o; };
  function chain(k, P, len, sg, z0 = 0, z1 = z0) { const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = D[D.length - 1], pt = d => { let i = 1; while (i < P.length - 1 && D[i] < d) i++; const u = (d - D[i - 1]) / ((D[i] - D[i - 1]) || 1); return [mix(P[i - 1][0], P[i][0], u), mix(P[i - 1][1], P[i][1], u)]; }; let was = null; const e = T / 22;
    for (let i = 0; i < N; i++) { const d = T * i / (N - 1), q = pt(d), a = pt(Math.max(0, d - e)), b = pt(Math.min(T, d + e)); let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (was != null) r = near(r, was); was = r; const o = (k * N + i) * 4; Q[o] = q[0]; Q[o + 1] = q[1]; Q[o + 2] = r; Q[o + 3] = sg * len / (N - 1); } Z[k * 2] = z0; Z[k * 2 + 1] = z1; }
  const rigid = (k, x, y, a, sg, z = 0) => { for (let i = 0; i < N; i++) { const o = (k * N + i) * 4; Q[o] = x + Math.cos(a) * i; Q[o + 1] = y + Math.sin(a) * i; Q[o + 2] = a; Q[o + 3] = sg * 11 / (N - 1); } Z[k * 2] = Z[k * 2 + 1] = z; };
  // Every bone is set: light and draw it into x. skip: the parts to leave out.
  function render(x, px, L, turn, skip) { const size = clamp(Math.ceil(px * R0 * 4 / 64) * 64, 256, 1536); if (cv.width !== size) cv.width = cv.height = size;
    gl.viewport(0, 0, size, size); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4fv(U.C, Q); gl.uniform2fv(U.Z, Z); gl.uniform4f(U.V, 0, CY, R0, 0); gl.uniform3f(U.L, L[0], L[1], L[2]); gl.uniform2f(U.up, -Math.sin(turn), -Math.cos(turn)); gl.uniform1f(U.lum, L[3]); { const h = x.canvas.height, y = x.getTransform().f / h; gl.uniform1f(U.nt, ease((y - 0.12) / 0.38)); }   // high in the picture is night, low is the last of the sunset
   
    let from = 0, count = 0; const go = () => { if (count) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2); }; for (const [nm, o, k] of info.parts) { if (skip.includes(nm)) { go(); from = o + k; count = 0; } else count += k; } go();
    const q = x.imageSmoothingQuality; x.imageSmoothingQuality = "high"; x.drawImage(cv, -R0, CY - R0, R0 * 2, R0 * 2); x.imageSmoothingQuality = q; }
  const on = () => { if (state === 0) start("echo/art/"); return state === 2; };
  return { on, start, spline, chain, rigid, render, Z, state: () => state };
};
const NELL = (() => {
  const { mix, clamp, ease } = LOOK, { on: awake, start, spline, chain, rigid, render, Z, state } = FIGURE("nell", 54, -7);
  const dn = Math.PI / 2;
  // Draws her into x, in her own units with the hips at 0,0 (x is already moved, turned and scaled). px: screen pixels in one unit.
  function draw(x, S, j, turn, px, foot, hide) {
    if (!awake()) return false; const p = S.p, on = j.on;
    const sp = []; for (let i = 0; i <= 20; i++) sp.push(on(i, 0)); chain(0, sp, 20, -1);
    const nk = j.neck, ht = p.look + (p.lean + p.bend * 0.65) * 0.35; rigid(1, nk[0], nk[1], ht - dn, -1);
    const limb = (k, a, e, h, cut, len, z) => { const l = Math.hypot(h[0] - e[0], h[1] - e[1]) || 1, q = [h[0] - (h[0] - e[0]) / l * cut, h[1] - (h[1] - e[1]) / l * cut]; chain(k, spline([a, [mix(a[0], e[0], 0.6), mix(a[1], e[1], 0.6)], e, [mix(e[0], q[0], 0.4), mix(e[1], q[1], 0.4)], q]), len, 1, z, z); return Math.atan2(h[1] - e[1], h[0] - e[0]); };
    const up = j.hn[1] < -26 ? ease((-26 - j.hn[1]) / 8) : 0; let a = limb(2, j.sn, j.en, j.hn, 2.2, 22.4, 0); Z[4] = -4.6 * up; Z[5] = -11 * up; rigid(3, j.hn[0], j.hn[1], a, 1, -11 * up); a = limb(4, j.sf, j.ef, j.hf, 2.2, 22.4, 0); rigid(5, j.hf[0], j.hf[1], a, 1);
    for (const [k, hx, kn, an, t, far] of [[6, j.pn, j.kn, j.an, p.tn, false], [9, j.pf, j.kf, j.af, p.tf, true]]) { const s = limb(k, [hx, 0.2], kn, an, 0, 25, 0); if (!far) { Z[k * 2] = -3; Z[k * 2 + 1] = -0.6; } rigid(k + 1, an[0], an[1], s, 1); rigid(k + 2, an[0], an[1], s + foot(s - dn, t, far), 1); }
    { const a = on(4, 0), b = on(15, 0); grip = { at: on(5.8, -8.5), turn: Math.atan2(b[1] - a[1], b[0] - a[0]) + dn, dy: p.dy || 0, top: on(17.4, 0.2), hold: on(13.6, 4.6), scarf: on(19.6, 3.4), knee: on(3.4, 0.6) }; }
    const seat = p.seat || 0, wF = on(1, 4.6), wB = on(1, -4.6), cb = S.cb || [p.hemB, p.hemB, p.hemB], cf = S.cf || [p.hemF, p.hemF], fl = mix(99, 3.6, seat), strip = (o, A, len, sit) => { const P = [o]; let [X, Y] = o; A.forEach((an, i) => { X += Math.sin(an) * len / A.length; Y += Math.cos(an) * len / A.length; P.push([X, sit ? Math.min(Y, fl) : Y + seat * 1.4 * (i + 1) / A.length]); }); return spline(P); };
    chain(12, strip(wB, cb, mix(17, 7.5, seat), true), 17, 1); { const th = (k, h) => Math.atan2(k[0] - h, k[1] - 0.2), hi = Math.max(th(j.kn, j.pn), th(j.kf, j.pf)), len = mix(18, 9.5, seat) * (1 - 0.13 * ease((hi - 0.7) / 0.6)), lift = p.tuck ? 0 : ease((hi - 0.1) / 0.5), lo = Math.min(cf[1], 0.25), F = [hi + 0.9, hi + 0.28, hi + 0.04, hi - 0.1, hi * 0.6 + lo * 0.3, lo], A = F.map((v, i) => mix(cf[i < 3 ? 0 : 1], i < 3 ? Math.max(v, cf[0]) : v, lift));   // over a raised knee the front of the coat lies on the thigh and falls from there
      chain(13, strip(wF, A, len), 17, 1); }
    const c = Math.cos(ht), n = Math.sin(ht), hb = (f, v) => [nk[0] + f * c + v * n, nk[1] + f * n - v * c]; { let q = hb(-4.7, 9.9); const P = [q]; for (const h of S.hair) { q = [q[0] + Math.sin(h + turn) * 3.6, q[1] + Math.cos(h + turn) * 3.6]; P.push(q); } chain(14, spline(P), 14.5, 1, -3.4); }
    const la = p.lamp + turn, lx = j.hf[0] + Math.cos(a) * 1.1, ly = j.hf[1] + Math.sin(a) * 1.1; rigid(15, lx, ly, dn - la, 1, -5.6);
    { const m = x.getTransform(), X = lx + Math.sin(la) * 7.3, Y = ly + Math.cos(la) * 7.3; lit = [m.a * X + m.c * Y + m.e, m.b * X + m.d * Y + m.f]; }
    render(x, px, [lx + Math.sin(la) * 7.3, ly + Math.cos(la) * 7.3, 0.5, 1], turn, [p.open > 0.5 ? "fistN" : "palmN"]); return [lx, ly, la];
  }
  // Rolled up after a hard landing: brow on her knees, arms round her shins, the light held inside. px, py is the middle of the ball.
  function ball(x, S, px, py, s, rot, flip, shine) {
    if (!awake()) return false; const f = flip ? -1 : 1, turn = rot * f; x.save(); x.translate(px, py); x.rotate(rot); x.scale(s * f, s); x.translate(-4.4, 6);
    const back = spline([[0, 0], [-2.8, -4.6], [-1.6, -9.8], [1.8, -12.8], [5.6, -12.2]], 10), at = i => { const u = clamp(i / 20, 0, 1) * (back.length - 1), k = Math.min(back.length - 2, Math.floor(u)), a = back[k], b = back[k + 1]; return [mix(a[0], b[0], u - k), mix(a[1], b[1], u - k), Math.atan2(b[1] - a[1], b[0] - a[0])]; };
    const j = { on: (i, n) => { const q = at(i); return [q[0] - Math.sin(q[2]) * n, q[1] + Math.cos(q[2]) * n]; }, neck: [5.6, -12.2], sn: [2.4, -10], en: [6.4, -3.2], hn: [14.6, -1.2], sf: [3, -9.6], ef: [8, -5], hf: [11.4, -4], pn: 0.6, kn: [11.2, -5.4], an: [9.4, 4.4], pf: -0.4, kf: [12.6, -4], af: [11.6, 5] };
    const T = { p: { look: 1.45, lean: 0, bend: 0, tn: 0, tf: 0, lamp: 0.3 - turn, open: 1, seat: 0, tuck: 1 }, hair: [0, 1, 2, 3].map(i => -1.5 + i * 0.35 - turn), cb: [0.75, 1.25, 1.6], cf: [1.5, 1.5] };
    const m = x.getTransform(), got = draw(x, T, j, turn, Math.hypot(m.a, m.b), () => 0.1); if (got) shine(x, got[0] + Math.sin(got[2]) * 7.3, got[1] + Math.cos(got[2]) * 7.3, 17, "255,196,112", 0.5); x.restore(); return !!got; }
  // Where her lantern is, for whoever is near it: m is their own transform.
  let lit = null, grip = null; const light = m => { if (!lit) return null; const d = m.a * m.d - m.b * m.c || 1, X = lit[0] - m.e, Y = lit[1] - m.f; return [(m.d * X - m.c * Y) / d, (m.a * Y - m.b * X) / d, 1, 1]; };
  return { draw, ball, start, state, light, grip: () => state() === 2 ? grip : null };
})();
// Milo, on her back or on his own feet. q: the points of his arms and legs (downtown.js); L: where her lantern is, in his units.
const MILO = (() => {
  const { mix } = LOOK, { on, start, spline, chain, rigid, render, state } = FIGURE("milo", 30, -4), dn = Math.PI / 2, dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  function draw(x, q, o, turn, L) { if (!on()) return false; const m = x.getTransform(), px = Math.hypot(m.a, m.b);
    if (o.ride) chain(0, spline([[0.2, 7], [-0.7, 1.4], [-0.5, -4.6], [1.0, -10.4]]), 17.6, -1); else rigid(0, 0, 7, -dn, -1); rigid(1, o.ride ? 0.1 : 0.4, o.ride ? -10.2 : -9.8, (o.nod || (o.ride ? -0.08 : 0)) - dn, -1);
    const arm = (k, P, len, z) => { const a = dir(P[1], P[2]), e = [P[2][0] - Math.cos(a) * 1.5, P[2][1] - Math.sin(a) * 1.5]; chain(k, spline(o.ride ? [P[0], [mix(P[0][0], P[1][0], 0.6), mix(P[0][1], P[1][1], 0.6) - 0.5], P[1], [mix(P[1][0], e[0], 0.55) + 0.5, mix(P[1][1], e[1], 0.55) - 0.3], e] : [P[0], P[1], e]), len, 1, o.ride ? z - 1.3 : z, z); rigid(k + 1, P[2][0] - Math.cos(a) * 0.2, P[2][1] - Math.sin(a) * 0.2, a, 1, z); };
    arm(2, o.hide ? [[0, -7], [5.6, -9.6], [3.8, -14.4]] : q.hold, 13, o.hide ? 2.4 : 0); if (o.ride) { rigid(5, q.hold[2][0] + 0.5, q.hold[2][1] + 1.3, dir(q.hold[1], q.hold[2]) + 0.25, 1, -0.9); chain(4, [q.hold[2], [q.hold[2][0], q.hold[2][1] + 1]], 14, 1, -9); } else arm(4, q.cage, 14, o.behind ? -6 : 0);
    for (const [k, P] of [[6, q.near], [9, q.far || q.near]]) { chain(k, spline(P.slice(0, 3)), 12, 1, o.ride ? -3.4 : 0, 0); rigid(k + 1, P[2][0], P[2][1], dir(P[1], P[2]), 1); rigid(k + 2, P[2][0], P[2][1] - (o.far ? 0.4 : 0), dir(P[2], P[3]) + dn - (o.far ? 0.26 : 0), 1); }
    if (o.ride && q.scarf) { const h = q.hold[2], k = q.scarf; chain(12, [k, h], 9, 1, 0.3, -0.5); rigid(13, h[0] + 0.3, h[1] + 1.0, dn - 0.25 - turn * 0.5, 1, -0.6); }
    render(x, px, L || [30, -10, 0, 0.0], turn, o.far ? ["tug", "tail", "fringe"] : o.ride ? ["legF", "shaftF", "footF", "soleF", "armC", "fistC"] : ["tug", "tail", "fringe", "legF", "shaftF", "footF", "soleF"]); return true; }
  return { draw, start, state, ready: on };
})();
// Clara, Milo's mother. Her hips stand at 0,0 and the floor is 23 below. e: 0 standing, 1 on her knees; walk: where she is in a step; hold: her arms closed round him.
const CLARA = (() => {
  const { mix } = LOOK, { on, start, spline, chain, rigid, render, state } = FIGURE("clara", 34, -1), dn = Math.PI / 2, F = 23;
  const FRONT = ["armN", "foreN", "palmN"], ALL = ["torso", "collar", "bow", "skirt", "lining", "armN", "foreN", "armF", "foreF", "palmN", "palmF", "legN", "shoeN", "soleN", "legF", "shoeF", "soleF", "face", "eye", "spark", "lash", "brow", "lids", "hair"], REST = ALL.filter(n => !FRONT.includes(n));
  function draw(x, e, walk, front, hold, t, L) {
    if (!on()) return false; const m = x.getTransform(), px = Math.hypot(m.a, m.b), w = walk ? Math.sin(walk) : 0, br = Math.sin(t * 1.7) * 0.12, drop = 10.6 * e + Math.abs(w) * 0.35, tl = 0.06 + 0.27 * e, c = Math.cos(tl), n = Math.sin(tl), B = (f, v) => [f * c + v * n, drop + f * n - v * c], bend = 1.1 * e;
    chain(0, spline([B(0, 0), B(-bend * 0.7, 6), B(-bend * 0.4, 12 + br), B(0.2, 17.5 + br)]), 17.5, -1); const nk = B(0.2, 17.2 + br); rigid(1, nk[0], nk[1], tl * 0.5 + 0.20 * e - dn, -1);
    const arm = (k, s, h, z) => { const U = 9.4, V = 9.6, dx = h[0] - s[0], dy = h[1] - s[1], d = Math.min(Math.hypot(dx, dy), U + V - 0.3), a = Math.atan2(dy, dx), q = Math.acos((U * U + d * d - V * V) / (2 * U * d)), el = [s[0] + Math.cos(a + q) * U, s[1] + Math.sin(a + q) * U], r = [s[0] + Math.cos(a) * d, s[1] + Math.sin(a) * d], f = Math.atan2(r[1] - el[1], r[0] - el[0]); chain(k, spline([s, [mix(s[0], el[0], 0.6), mix(s[1], el[1], 0.6)], el, [mix(el[0], r[0], 0.4), mix(el[1], r[1], 0.4)], r]), 19, 1, z, z); rigid(k + 1, r[0] + Math.cos(f) * 1.6, r[1] + Math.sin(f) * 1.6, f + (k === 2 ? -0.35 : 0.7) * hold, 1, z); };
    const sw = w * 1.2 * (1 - e), P = (a, b) => [mix(a[0], b[0], hold), mix(a[1], b[1], hold)]; arm(2, B(-0.2, 14.8), P([14.6 - sw, -12.6 + br], [15.4, 4.4]), -1.6 * hold); arm(4, B(0.6, 14.8), P([13.0 + sw, -20.4 + br], [15.0, -1.6]), 0);
    for (const [k, s, hx] of [[6, 1, 0.3], [8, -1, -0.5]]) { const st = [hx + 5.6 * w * s, F - 1.7 - (walk ? Math.max(0, Math.cos(walk) * s) * 2.2 : 0)], kn = [mix(mix(hx, st[0], 0.5) + 0.7 + (walk ? 1 : 0), hx + 0.8 * s + 1.8, e), mix(10.6, F - 2.4, e)], an = [mix(st[0], hx - 9.6 + s, e), mix(st[1], F - 2.7, e) - Math.sin(Math.PI * e) * 1.6]; chain(k, spline([[hx, drop + 0.2], kn, an]), 21.6, 1); const a = Math.atan2(an[1] - kn[1], an[0] - kn[0]); rigid(k + 1, an[0], an[1], mix(dn + (walk ? 0.25 * -w * s : 0), a + 1.15, e), 1); }
    const by = drop, lag = Math.sin(walk - 0.7) * (walk ? 1 : 0), K = (a, b) => a.map((q, i) => [mix(q[0], b[i][0], e), mix(q[1], b[i][1], e)]), sway = Math.sin(t * 1.3) * 0.15;
    chain(10, spline(K([B(-3.3, 2.8), [-5.0, by + 3], [-5.6 - Math.max(0, lag) + sway, by + 9], [-5.9 - 2 * Math.max(0, lag) + sway, by + 14.6]], [B(-3.3, 2.8), [-5.6, by + 2.4], [-8.0, by + 7.6], [-13.4, F - 1.1]])), 17.4, 1);
    chain(11, spline(K([B(3.3, 2.8), [4.8, by + 3], [5.5 + w * w * 0.8 + sway, by + 9], [5.8 + 1.8 * Math.abs(w) + sway, by + 14.6]], [B(3.3, 2.8), [5.8, by + 2.2], [7.6, by + 8], [11.4, F - 0.6]])), 17.4, 1);
    render(x, px, L || [30, -20, 0, 0], 0, front ? REST : FRONT.concat(e > 0.6 ? ["eye", "spark", "lash"] : ["lids"])); return true;
  }
  return { draw, start, state };
})();
