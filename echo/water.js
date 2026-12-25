// The sea of the Harbour: real moving water, worked out for every point of the picture on the graphics chip.
// The swell, the ripples, what the water mirrors (sky, moon, lamps), the foam round rocks and hulls and the wake of a boat all
// come from one moving surface, so they always agree. swellAt() is the same swell in plain numbers: whatever floats rides on it.
"use strict";
const WATER = (() => {
  const EYE = 26;   // how far the eye stands from the line she flies along, in metres
  const MAXL = 7, MAXR = 5;
  // The long waves: [length in m, across, away, height, speed]
  const SWELL = [[31, 0.86, 0.51, 0.42, 0.9], [19, 0.97, -0.24, 0.26, 1.15], [11.5, 0.72, 0.69, 0.15, 1.5], [7.3, 0.99, 0.12, 0.08, 1.9]];
  const swellAt = (x, z, t, k = 1) => { let h = 0, sx = 0; for (const [l, a, b, m, w] of SWELL) { const f = 2 * Math.PI / l, p = (x * a + z * b) * f - t * w; h += m * Math.sin(p); sx += m * f * a * Math.cos(p); } return { h: h * k, s: sx * k }; };
  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;
uniform vec2 size; uniform float px, E, s, cam, t, storm, warm, moon; uniform vec4 L[${MAXL}]; uniform vec4 C[${MAXL}]; uniform vec4 K[${MAXR}]; uniform vec4 B; uniform vec4 H[3];
float h1(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*p.y*7.3); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
vec2 g2(vec2 i){ float a=h1(i)*6.2832; return vec2(cos(a),sin(a)); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1.,0.)),f-vec2(1.,0.)),u.x),mix(dot(g2(i+vec2(0.,1.)),f-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),f-vec2(1.,1.)),u.x),u.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.03+7.1)*.3+vn(p*4.1+3.7)*.15; }
float lacy(vec2 p){ float a=1.-abs(gn(p))*2.3, b=1.-abs(gn(p*2.1+5.))*2.1; return clamp(a*.62+b*.45,0.,1.); }
vec3 sky(float e){ vec3 a=vec3(.42,.555,.55),b=vec3(.175,.32,.345),c=vec3(.062,.17,.215),d=vec3(.025,.082,.115); vec3 k=mix(a,b,smoothstep(0.,.2,e)); k=mix(k,c,smoothstep(.16,.5,e)); return mix(k,d,smoothstep(.45,1.1,e)); }
void main(){
  vec2 f=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px; float v=max(f.y,.35), q=v/E, z=${EYE.toFixed(1)}/q, x=cam+(f.x-size.x*.5)/(s*q); vec2 w=vec2(x,z);
  float near=smoothstep(.06,.5,q), hgt=0.; vec2 sl=vec2(0.);
  vec2 wp=w+vec2(vn(w*.07+t*.05),vn(w*.07+9.-t*.04))*5.;
  ${SWELL.map(([l, a, b, m, sp]) => { const k = (2 * Math.PI / l).toFixed(4); return `{ float ph=dot(wp,vec2(${a.toFixed(2)},${b.toFixed(2)}))*${k}-t*${sp.toFixed(2)}; hgt+=${m.toFixed(2)}*sin(ph); sl+=vec2(${a.toFixed(2)},${b.toFixed(2)})*${m.toFixed(2)}*${k}*cos(ph); }`; }).join("\n  ")}
  hgt*=storm; sl*=storm;
  // Ripples: small sharp waves that slide over the swell. Far away they melt together, so nothing flickers.
  vec2 bend=vec2(gn(w*.16+t*.1),gn(w*.16+31.-t*.09))*1.6;
  vec2 u1=(w+bend)*vec2(.42,.62)+vec2(-t*.5,t*.3)+sl*2., u2=(w-bend*.6)*vec2(.95,1.35)+vec2(t*.5,t*.55)-sl, u3=(w+bend*.4)*vec2(2.1,2.9)+vec2(-t*.7,t*.8);
  float e=.12,a1=gn(u1),b1=gn(u2),d1=gn(u3); vec2 r1=vec2(gn(u1+vec2(e,0.))-a1,gn(u1+vec2(0.,e))-a1)/e, r2=vec2(gn(u2+vec2(e,0.))-b1,gn(u2+vec2(0.,e))-b1)/e, r3=vec2(gn(u3+vec2(e,0.))-d1,gn(u3+vec2(0.,e))-d1)/e;
  vec2 rip=r1*.1*smoothstep(.02,.3,q)+r2*.1*smoothstep(.16,.5,q)+r3*.085*smoothstep(.36,.85,q); vec2 n=sl+rip; b1=.5+b1*.7+d1*.35;
  float graze=clamp(18./sqrt(z*z+324.),0.,1.), up=clamp(graze*1.05-n.y*1.15+abs(n.x)*.25,0.,1.3), fr=mix(.2,1.,pow(1.-clamp(graze-n.y*.55,0.,1.),2.6));
  vec3 deep=mix(vec3(.02,.075,.105),vec3(.05,.2,.225),clamp(.5+hgt*.62+n.y*.9,0.,1.)); vec3 c=mix(deep,sky(up),fr*.92);
  c+=vec3(.05,.12,.12)*smoothstep(.25,.95,hgt/ max(storm,.4))*near*(.5+.5*b1);   // light through the top of a swell
  // The moon lies on the water in pieces.
  { float d=(f.x-moon)/(16.+v*.2); float g=exp(-pow(d+n.x*2.6,2.)); float m=smoothstep(.27,.4,n.y*1.25+n.x*.4+.24-.03*q); c+=vec3(.8,.88,.8)*g*m*(.62-.32*smoothstep(0.,1.,q)); c+=vec3(.2,.27,.26)*exp(-d*d*.5)*.32; }
  // Every lamp: its light lies on the water as a broken path towards you, and warms the water round it.
  for(int i=0;i<${MAXL};i++){ vec4 l=L[i]; vec4 k=C[i]; if(k.a<=.003) continue; float dz=z-l.y, dx=x-l.x, lq=${EYE.toFixed(1)}/l.y;
    float pool=1./(1.+(dx*dx+dz*dz*.5)/(l.z*l.z)); pool*=pool; c+=k.rgb*k.a*pool*(.2+.3*clamp(.5+n.x*1.6+n.y*1.4,0.,1.));
    float sx=size.x*.5+(l.x-cam)*s*lq, v0=E*lq, vm=(E+l.w*s)*lq, len=26.+l.w*s*lq*.75; float up2=smoothstep(v0-5.,v0+9.,v); float dd=(f.x-sx+n.x*46.*q)/(5.+l.z*1.1*q+(v-v0)*.075);
    float path=exp(-dd*dd)*up2*exp(-max(0.,abs(v-vm)-len*.45)/len); float br=smoothstep(.2,.36,n.y*1.35+n.x*.3+.23); c+=k.rgb*k.a*path*(br*1.05+.16); }
  // Foam: rings that breathe round rocks and hulls, the wake, and the caps of the tallest waves.
  float fo=0.,fn=fb(w*vec2(1.5,.75)+vec2(-t*.35,t*.12)),lc=lacy(w*vec2(1.5,.8)+bend*.5+vec2(-t*.3,t*.1)), fine=lc*.72+.04;
  for(int i=0;i<${MAXR};i++){ vec4 k=K[i]; if(k.z<=0.) continue; vec2 d=(w-k.xy)/vec2(1.,k.w); float r=length(d)-k.z, lap=.55+.45*sin(t*1.5+k.x+atan(d.y,d.x)*2.); float ring=smoothstep(1.5+lap*1.3,0.,r+fn*1.9-.5)*step(-1.2,r); float out2=smoothstep(.5,0.,abs(r-2.2-1.5*fract(t*.32+k.x*.1)+fn*1.4))*(1.-fract(t*.32+k.x*.1)); fo=max(fo,max(ring*smoothstep(.2,.42,fine+.12),out2*.5*smoothstep(.36,.52,fine))); }
  if(B.z>0.){ vec2 d=w-B.xy; float along=B.z-d.x; // from the bow, back
    float hull=length(vec2(d.x/(B.z+.5),d.y/3.)); fo=max(fo,smoothstep(1.2,.9,hull+fn*.3)*smoothstep(.3,.66,fine)*.8);
    float v2=abs(abs(d.y)-1.2-along*.34); float arm=smoothstep(.55+along*.035,0.,v2+fn*.6-.25)*smoothstep(0.,1.5,along)*exp(-along*.075); float mid=smoothstep(2.4,0.,abs(d.y)+fn*2.2)*smoothstep(B.z,B.z*1.9,along)*exp(-along*.05); fo=max(fo,B.w*max(arm,mid*.8)*smoothstep(.25,.5,fine+.1)); }
  float hl=lacy(vec2(w.x*1.25-t*.35,(v-E)/s*1.7+t*.45)+vec2(gn(vec2(w.x*.6,t*.5)),gn(vec2(w.x*.6+7.,(v-E)/s-t*.4)))*.55); float shade=0.; for(int i=0;i<3;i++){ vec4 k=H[i]; if(k.w<=0.) continue; float dx=max(max(k.x-w.x,w.x-k.y),0.), dz=w.y-k.z; float lap=.5+.5*sin(t*1.3+w.x*.35); float d=length(vec2(dx,dz>0.?dz*2.:dz*.75));
    fo=max(fo,smoothstep(1.7+lap*1.1,.1,d+fn*1.3-.3)*smoothstep(.42,.78,hl)*.95); float away=2.4+lap*1.4; fo=max(fo,smoothstep(.45,0.,abs(d-away+fn*1.5))*.4*smoothstep(.5,.82,hl));
    float cx=w.x+n.x*5.; shade=max(shade,smoothstep(k.x-.6,k.x+.6,cx)*smoothstep(k.y+.6,k.y-.6,cx)*step(dz,.4)*smoothstep(-k.w*1.6,0.,dz+n.y*4.)); }
  c=mix(c,vec3(.03,.075,.095),shade*.72);
  { float cap=smoothstep(.72,1.02,hgt/max(storm,.01)+fn*.55-.05)*smoothstep(1.05,1.7,storm); fo=max(fo,cap*smoothstep(.5,.8,fine+.06)*.1*smoothstep(.86,.6,q)); }
  vec3 lit=vec3(.6,.72,.71)*(.62+.38*q); for(int i=0;i<${MAXL};i++){ vec4 l=L[i]; vec2 d=(w-l.xy); lit+=C[i].rgb*C[i].a*1.1/(1.+dot(d,d)/(l.z*l.z*1.4)); } c=mix(c,min(lit,vec3(1.)),clamp(fo,0.,1.)*.92);
  c=mix(vec3(.545,.66,.65),c,smoothstep(0.,26.,v)*.75+.25);   // the haze on the horizon
  c*=mix(1.,.8,smoothstep(.75,1.25,q)); c=mix(c,c*vec3(1.3,1.04,.86)+vec3(.05,.028,.0),warm);
  gl_FragColor=vec4(c+(h1(gl_FragCoord.xy)-.5)*.012,1.);
}`;
  // The great wave: a wall of water she has to pass over. Water streams up its face, the light comes through near the top, and the
  // lip breaks into foam that falls down in front.
  const NOISE = FS.slice(FS.indexOf("float h1"), FS.indexOf("vec3 sky"));
  const FW = `precision highp float;
uniform vec2 size; uniform float px, s, t, h, low; uniform vec2 at;
${NOISE}
float top(float u){ float e=exp(-pow(abs(u)/.56,3.2)); return h*e; }
void main(){
  vec2 f=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px, m=vec2(f.x-at.x,at.y-f.y)/s; float u=m.x/13.;
  float curl=smoothstep(h*.55,h,m.y); float xx=m.x+curl*curl*1.5-.5; float u2=xx/13.;
  float e=exp(-pow(abs(u2)/.56,3.2)), edge=(gn(vec2(xx*.55-t*.9,t*.5))*.8+gn(vec2(xx*1.7+t*1.6,t*.9))*.4)*(.35+.65*e);
  float surf=h*e+edge*.75+.15, d=surf-m.y; if(d<-2.6||abs(u)>1.25){ gl_FragColor=vec4(0.); return; }
  float rise=clamp(m.y/h,0.,1.), in_=smoothstep(-.06,.06,d);
  // the face: streams bend up towards the lip
  vec2 g=vec2(xx*.5+m.y*.12*clamp(xx*.4,-1.,1.),d*.42+t*1.25); g+=vec2(gn(vec2(xx*.3,m.y*.25+t*.4)),gn(vec2(xx*.3+9.,m.y*.25-t*.3)))*1.4;
  float n1=gn(g*vec2(1.7,.55)), n2=gn(g*vec2(3.6,1.2)+4.), n3=fb(g*vec2(2.2,.7)); float facet=n1*.75+n2*.4;
  vec3 c=mix(vec3(.022,.098,.13),vec3(.07,.285,.305),clamp(rise*.75+facet*.55,0.,1.)); float thin=smoothstep(3.6,.3,d)*e; c+=vec3(.1,.27,.245)*thin*(.65+.6*facet);
  c+=vec3(.3,.42,.41)*smoothstep(.2,.5,facet+.1*rise)*.36*(.35+.65*rise); float side=clamp(-u2*1.5+.25,0.,1.); c*=.8+.32*side;
  c+=vec3(1.,.66,.34)*low*(.1+.5*smoothstep(.05,.42,facet+.12))*exp(-pow((m.x+5.)/5.5,2.))*(.35+.65*rise);
  // foam: the lip, tongues falling from it, and streaks left on the face
  float fall=fb(vec2(xx*1.15,m.y*.2+t*1.5)+gn(vec2(xx*.6,t*.5)))*3.2-.55; float lip=smoothstep(.35,-.25,d-fall*e*1.05); float lace=smoothstep(.55,.7,fb(g*vec2(1.5,.8)+7.))*(.18+.5*smoothstep(6.,1.,d))*e;
  float foot=smoothstep(2.2,-.3,m.y+gn(vec2(m.x*.5,t*.8))*1.6)*(.12+.88*smoothstep(.45,.85,lacy(vec2(m.x*1.1-t*.5,m.y*1.5+t*.5)+gn(vec2(m.x*.7,t*.4+m.y))*.5))); float fo=max(max(lip,lace),foot*.85); c=mix(c,vec3(.69,.81,.79)*(.8+.3*n3)+vec3(.3,.17,.05)*low*exp(-pow((m.x+5.)/6.,2.)),fo*.95);
  float a=in_*smoothstep(1.02,.74,abs(u)+gn(vec2(m.y*.5,t*.6))*.12)*smoothstep(-2.6,-.4,m.y+gn(vec2(m.x*.4,t*.7))*1.6);
  // spray thrown off the top
  float sp=0.; if(d<.4){ for(int i=0;i<2;i++){ float k=float(i); vec2 q=vec2(xx*(1.5+k)+t*(2.6+k),m.y*(1.5+k)-t*(.7+k*.4)); vec2 id=floor(q); vec2 r=fract(q)-.5-.32*vec2(h1(id)-.5,h1(id+7.)-.5); float on=step(.62,h1(id+3.)); sp=max(sp,on*smoothstep(.17+.08*h1(id+5.),.05,length(r))); } sp*=smoothstep(-2.4,-.1,d)*smoothstep(.35,.9,e)*.8; }
  vec4 o=vec4(c,1.)*a; o=mix(o,vec4(.8,.88,.87,1.),sp*(1.-in_)); gl_FragColor=o;
}`;
  let gl = null, cv = null, loc = null, dead = false, sea = null, wall = null, wl = null;
  function setup() {
    cv = document.createElement("canvas"); gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl) { dead = true; return; }
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; }); cv.addEventListener("webglcontextrestored", () => { gl = null; cv = null; });
    const sh = (k, src) => { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("water: " + gl.getShaderInfoLog(o)); return o; };
    try { const make = fs => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("water: " + gl.getProgramInfoLog(p)); return p; }, p = sea = make(FS); wall = make(FW);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      loc = {}; for (const n of ["size", "px", "E", "s", "cam", "t", "storm", "warm", "moon", "L", "C", "K", "B", "H"]) loc[n] = gl.getUniformLocation(p, n); wl = {}; for (const n of ["size", "px", "s", "t", "h", "low", "at"]) wl[n] = gl.getUniformLocation(wall, n); }
    catch (e) { gl = null; dead = true; if (typeof diag !== "undefined" && diag.report) diag.report(e, "caught"); else throw e; }
  }
  const FL = new Float32Array(MAXL * 4), FC = new Float32Array(MAXL * 4), FK = new Float32Array(MAXR * 4), FH = new Float32Array(12);
  // o: { y: horizon on the screen, E: from there down to the sea under her, s: px a metre, cam, t, storm, warm, moon, lamps: [[x, z, reach, height, [r,g,b], power]], rocks: [[x, z, radius, depth]], boat: [x, z, half length, speed] }
  function draw(ctx, W, H, o) {
    const h = H - o.y; if (h < 2) return;
    if (!gl && !dead) setup();
    if (!gl) { ctx.fillStyle = LOOK.lg(ctx, 0, o.y, 0, H, [[0, "#6f9291"], [0.12, "#3a6468"], [0.45, "#16394a"], [1, "#071a26"]]); ctx.fillRect(0, o.y, W, h); return; }
    const q = Math.min(2, ctx.getTransform().a || 1), hh = Math.ceil(H * 0.62), w = Math.round(W * q), hp = Math.round(hh * q); if (cv.width !== w || cv.height !== hp) { cv.width = w; cv.height = hp; }
    gl.useProgram(sea); gl.viewport(0, 0, w, hp); FH.fill(0); (o.hulls || []).slice(0, 3).forEach((k, i) => FH.set(k, i * 4)); gl.uniform4fv(loc.H, FH); FL.fill(0); FC.fill(0); FK.fill(0);
    (o.lamps || []).slice(0, MAXL).forEach((l, i) => { FL.set([l[0], l[1], l[2], l[3]], i * 4); FC.set([...l[4], l[5]], i * 4); }); for (let i = 0; i < MAXL; i++) if (!FL[i * 4 + 1]) { FL[i * 4 + 1] = 1; FL[i * 4 + 2] = 1; }
    (o.rocks || []).slice(0, MAXR).forEach((r, i) => FK.set(r, i * 4));
    gl.uniform2f(loc.size, W, hh); gl.uniform1f(loc.px, q); gl.uniform1f(loc.E, o.E); gl.uniform1f(loc.s, o.s); gl.uniform1f(loc.cam, o.cam); gl.uniform1f(loc.t, o.t); gl.uniform1f(loc.storm, o.storm ?? 1); gl.uniform1f(loc.warm, o.warm || 0); gl.uniform1f(loc.moon, o.moon ?? -999);
    gl.uniform4fv(loc.L, FL); gl.uniform4fv(loc.C, FC); gl.uniform4fv(loc.K, FK); const b = o.boat || [0, 1, 0, 0]; gl.uniform4f(loc.B, b[0], b[1], b[2], b[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); ctx.drawImage(cv, 0, 0, w, Math.round(Math.min(h, hh) * q), 0, o.y, W, Math.min(h, hh)); if (h > hh) { ctx.fillStyle = "#04121a"; ctx.fillRect(0, o.y + hh - 1, W, h - hh + 1); }
  }
  // o: { x: middle on the screen, y: sea level on the screen, s, t, h: height in metres, low: how much of her light falls on it }
  function wave(ctx, W, H, o) {
    if (!gl) { if (!dead) return; ctx.fillStyle = LOOK.lg(ctx, 0, o.y - o.h * o.s, 0, o.y, [[0, "#cfe0dc"], [0.12, "#3f8584"], [1, "#0c2f3a"]]); ctx.beginPath(); ctx.moveTo(o.x - 13 * o.s, o.y + 9); for (let i = -20; i <= 20; i++) ctx.lineTo(o.x + i / 20 * 13 * o.s, o.y - o.s * o.h * Math.exp(-Math.pow(Math.abs(i / 20) / 0.56, 3.2))); ctx.lineTo(o.x + 13 * o.s, o.y + 9); ctx.fill(); return; }
    const q = Math.min(2, ctx.getTransform().a || 1), hh = cv.height / q, y0 = Math.max(0, H - hh), top = o.y - (o.h + 4) * o.s; if (o.x < -16 * o.s || o.x > W + 16 * o.s) return;
    gl.useProgram(wall); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(wl.size, W, hh); gl.uniform1f(wl.px, q); gl.uniform1f(wl.s, o.s); gl.uniform1f(wl.t, o.t); gl.uniform1f(wl.h, o.h); gl.uniform1f(wl.low, o.low || 0); gl.uniform2f(wl.at, o.x, o.y - y0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); const a = Math.max(0, Math.floor(top - y0)); if (a < hh) ctx.drawImage(cv, 0, a * q, cv.width, (hh - a) * q, 0, y0 + a, W, hh - a);
  }
  return { draw, wave, swellAt, EYE, get ok() { return !dead; } };
})();
