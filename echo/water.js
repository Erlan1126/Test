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
  const FS = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 size; uniform float px, E, s, cam, t, storm, warm, moon; uniform vec4 L[${MAXL}]; uniform vec4 C[${MAXL}]; uniform vec4 K[${MAXR}]; uniform vec4 B; uniform vec4 H[3];
float h1(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*p.y*7.3); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
vec2 g2(vec2 i){ float a=h1(i)*6.2832; return vec2(cos(a),sin(a)); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1.,0.)),f-vec2(1.,0.)),u.x),mix(dot(g2(i+vec2(0.,1.)),f-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),f-vec2(1.,1.)),u.x),u.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.03+7.1)*.3+vn(p*4.1+3.7)*.15; }
float lacy(vec2 p){ float a=1.-abs(gn(p))*2.3, b=1.-abs(gn(p*2.1+5.))*2.1; return clamp(a*.62+b*.45,0.,1.); }
#ifdef GL_OES_standard_derivatives
float cut(float a,float x){ float w=clamp(fwidth(x)*.8,.002,.3); return smoothstep(a-w,a+w,x); }
#else
float cut(float a,float x){ return smoothstep(a-.03,a+.03,x); }
#endif
const vec3 INK0=vec3(.043,.133,.176), INK1=vec3(.075,.224,.271), INK2=vec3(.137,.365,.392), INK3=vec3(.412,.596,.569), LIGHT=vec3(.933,.906,.804), WARM1=vec3(.427,.463,.369), WARM2=vec3(.973,.824,.478);
vec3 sky(float e){ vec3 a=vec3(.42,.555,.55),b=vec3(.175,.32,.345),c=vec3(.062,.17,.215),d=vec3(.025,.082,.115); vec3 k=mix(a,b,smoothstep(0.,.2,e)); k=mix(k,c,smoothstep(.16,.5,e)); return mix(k,d,smoothstep(.45,1.1,e)); }
void main(){
  vec2 f=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px; float v=max(f.y,.35), q=v/E, z=${EYE.toFixed(1)}/q, x=cam+(f.x-size.x*.5)/(s*q); vec2 w=vec2(x,z);
  float near=smoothstep(.06,.5,q), hgt=0.; vec2 sl=vec2(0.);
  vec2 wp=w+vec2(vn(w*.07+t*.05),vn(w*.07+9.-t*.04))*5.;
  ${SWELL.map(([l, a, b, m, sp]) => { const k = (2 * Math.PI / l).toFixed(4); return `{ float ph=dot(wp,vec2(${a.toFixed(2)},${b.toFixed(2)}))*${k}-t*${sp.toFixed(2)}; hgt+=${m.toFixed(2)}*sin(ph); sl+=vec2(${a.toFixed(2)},${b.toFixed(2)})*${m.toFixed(2)}*${k}*cos(ph); }`; }).join("\n  ")}
  hgt*=storm; sl*=storm;
  // Printed, not photographed: every shape on the water is one flat ink with a cut edge. Big shapes near us, long thin strips far away.
  vec2 bend=vec2(gn(w*.09+t*.08),gn(w*.09+31.-t*.07))*2.2; float far=1.-smoothstep(.05,.42,q);
  vec2 u=(w+bend)*vec2(.13,.34)+vec2(-t*.22,t*.24)+sl*1.4; float a1=gn(u), b1=gn((w-bend)*vec2(.31,.8)+vec2(t*.3,t*.42)-sl); 
  float strip=gn(vec2((f.x+cam*s*.2)*.011+t*.05,v*.16-t*.12))+.45*gn(vec2((f.x+cam*s*.2)*.03-t*.08,v*.34+t*.1));
  float shape=mix(a1*1.15+b1*.5*smoothstep(.2,.6,q)+hgt*.22,strip*.95,far*.9);
  float lift=mix(-.16,.34,exp(-v/26.))+mix(.0,-.1,smoothstep(.7,1.2,q)), n=shape+lift; float jag=b1*.5+a1*.6;
  vec3 c=INK0; c=mix(c,INK1,cut(-.2,n)); c=mix(c,INK2,cut(.17,n)); c=mix(c,INK3,cut(.52,n));
  // Every lamp lifts the water round it by one ink, and lies on it as a broken path of cut pieces towards you. The moon does the same.
  float path=0., pool=0., wgt=0.; { float d=(f.x-moon)/(9.+v*.13); path=max(path,max(0.,1.-abs(d+jag*1.6))*smoothstep(0.,6.,v)*(.8-.9*smoothstep(.05,.36,q))*smoothstep(-.35,.1,strip+.12)); } float mo=path; path=0.;
  for(int i=0;i<${MAXL};i++){ vec4 l=L[i]; vec4 k=C[i]; if(k.a<=.003) continue; float dz=z-l.y, dx=x-l.x, lq=${EYE.toFixed(1)}/l.y, on=min(1.,k.a);
    pool=max(pool,on*(1.15-(dx*dx+dz*dz*.35)/(l.z*l.z*1.5)));
    float sx=size.x*.5+(l.x-cam)*s*lq, v0=E*lq, vm=(E+l.w*s)*lq, len=20.+l.w*s*lq*.7; float dd=abs(f.x-sx+jag*30.*q)/(4.+l.z*.9*q+(v-v0)*.05);
    path=max(path,step(1.,l.w)*on*(1.-dd)*smoothstep(v0-3.,v0+5.,v)*smoothstep(vm+len*1.5,vm-len*.2,v)); }
  float brk=.30+.5*b1+.55*a1*(1.-far)+.5*strip*far; float pl=cut(.42,pool+jag*.6);
  c=mix(c,mix(INK1,WARM1,.55),pl*.9*(1.-cut(.17,n))); c=mix(c,WARM1,pl*cut(.17,n)); c=mix(c,INK3,cut(.42,mo+brk*.55-.12)*step(.001,mo)); c=mix(c,mix(INK3,LIGHT,.6),cut(.72,mo+brk*.55-.12)*step(.001,mo)); c=mix(c,WARM2,cut(.42,path+brk*.6-.14)*step(.001,path));
  // Hulls stand on their own dark shape.
  float fn=vn(w*vec2(.9,.6)+vec2(-t*.3,t*.12)), fo=0., shade=0.; 
  for(int i=0;i<3;i++){ vec4 k=H[i]; if(k.w<=0.) continue; float cx=x+a1*4.; shade=max(shade,smoothstep(k.x-.2,k.x+.2,cx)*smoothstep(k.y+.2,k.y-.2,cx)*step(z-k.z,.4)*cut(.5,1.-(k.z-z)/(k.w*1.3)+b1*.5)); float dx=max(max(k.x-x,x-k.y),0.), dz=z-k.z, d=length(vec2(dx,dz>0.?dz*2.:dz*.9)); fo=max(fo,1.-d/(1.1+.5*sin(t*1.3+x*.6))-fn*.5); }
  c=mix(c,INK0,shade);
  // Foam is one more ink: a cut collar round rocks and hulls, and two cut lines behind the boat.
  for(int i=0;i<${MAXR};i++){ vec4 k=K[i]; if(k.z<=0.) continue; vec2 d=(w-k.xy)/vec2(1.,k.w); float r=length(d)-k.z, lap=.5+.5*sin(t*1.5+k.x), g=fract(t*.3+k.x*.1); fo=max(fo,1.-abs(r-.5-lap*.4)/(.75+.3*lap)-fn*.55); fo=max(fo,(1.-g)*(1.-abs(r-1.6-2.*g)/.34)-fn*.75); }
  if(B.z>0.){ vec2 d=w-B.xy; float along=B.z-d.x, hull=length(vec2(d.x/(B.z+.4),d.y/2.7)); fo=max(fo,(1.12-hull)*3.-fn*1.1); float arm=1.-abs(abs(d.y)-1.1-along*.3+b1)/(.5+along*.02); fo=max(fo,B.w*arm*step(0.,along)*exp(-along*.06)-fn*.6); }
  c=mix(c,mix(INK3,LIGHT,.55+.45*pl),cut(.12,fo));
  c=mix(c,INK3,cut(.5,1.-v/5.+strip*.5)*.8); c=mix(c,c*vec3(1.25,1.05,.88)+vec3(.04,.02,0.),warm);
  gl_FragColor=vec4(c,1.);
}`;
  // The great wave: a wall of water she has to pass over. Water streams up its face, the light comes through near the top, and the
  // lip breaks into foam that falls down in front.
  const NOISE = FS.slice(FS.indexOf("float h1"), FS.indexOf("vec3 sky"));
  const FW = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 size; uniform float px, s, t, h, low; uniform vec2 at;
${NOISE}
float top(float u){ float e=exp(-pow(abs(u)/.56,3.2)); return h*e; }
void main(){
  vec2 f=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px, m=vec2(f.x-at.x,at.y-f.y)/s; float u=m.x/13.;
  float curl=smoothstep(h*.3,h*1.05,m.y); float xx=m.x+curl*curl*4.2-1.8; float u2=xx/13.;   // she leans over the boat: steep in front, a long back
  float e=exp(-pow(abs(u2)/(u2<0.?.4:.6),u2<0.?3.6:2.3)), edge=gn(vec2(xx*.3-t*.5,t*.4))*1.1*(.35+.65*e);
  float surf=h*e+edge*.75+.15, d=surf-m.y; if(d<-2.6||abs(u)>1.25){ gl_FragColor=vec4(0.); return; }
  float rise=clamp(m.y/h,0.,1.), in_=smoothstep(-.06,.06,d);
  // the face: streams bend up towards the lip
  vec2 g=vec2(xx*.5+m.y*.12*clamp(xx*.4,-1.,1.),d*.42+t*1.25); g+=vec2(gn(vec2(xx*.3,m.y*.25+t*.4)),gn(vec2(xx*.3+9.,m.y*.25-t*.3)))*1.4;
  float n1=gn(g*vec2(1.7,.55)), n2=gn(g*vec2(3.6,1.2)+4.), n3=fb(g*vec2(2.2,.7)); float facet=n1*.75+n2*.4;
  // Printed like the sea: four inks with cut edges, darkest at the foot, the light coming through under the lip.
  float thin=smoothstep(4.2,.3,d)*e, n=facet*.75+rise*.5+thin*.45-.32; vec3 c=INK0; c=mix(c,INK1,cut(-.12,n)); c=mix(c,INK2,cut(.2,n)); c=mix(c,INK3,cut(.6,n));
  float wm=low*exp(-pow((m.x+5.)/6.,2.)); c=mix(c,WARM1,cut(.3,wm*(.6+facet))*cut(-.12,n));
  // foam: the lip, tongues falling from it, and streaks left on the face
  float fq=xx*.62+gn(vec2(xx*.2,t*.25))*.9+.9, fall=-.35+3.5*pow(abs(sin(fq)),.5)*(.7+.3*sin(floor(fq/3.1416)*2.4+t*.9)); float lip=smoothstep(.3,-.3,d-fall*e)*smoothstep(h*.3,h*.42,m.y+gn(vec2(m.x*.6,t*.4)));   // two or three blunt pieces, not lace
  float ft=gn(vec2(m.x*.23-t*.3,t*.22))*5.5+gn(vec2(m.x*.61-t*.4+3.,t*.3))*1.6-.35, fb0=-1.+gn(vec2(m.x*.31-t*.3+7.,t*.3))*1.2; float foot=smoothstep(-.3,.3,ft-m.y)*smoothstep(-.3,.3,m.y-fb0); float fo=max(lip,foot); c=mix(c,mix(INK3,LIGHT,.75),cut(.5,fo)); c=mix(c,WARM2,cut(.5,fo)*cut(.45,wm));
  float a=in_*cut(.5,smoothstep(1.02,.74,abs(u)+gn(vec2(m.y*.5,t*.6))*.12))*cut(.5,smoothstep(-2.6,-.4,m.y+gn(vec2(m.x*.4,t*.7))*1.6));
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
    gl.getExtension("OES_standard_derivatives");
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
    if (!gl) { ctx.fillStyle = LOOK.lg(ctx, 0, o.y, 0, H, [[0, "#235d64"], [0.14, "#235d64"], [0.141, "#133945"], [0.5, "#133945"], [0.501, "#0b222d"], [1, "#0b222d"]]); ctx.fillRect(0, o.y, W, h); return; }
    const q = Math.min(2, ctx.getTransform().a || 1), hh = Math.ceil(H * 0.62), w = Math.round(W * q), hp = Math.round(hh * q); if (cv.width !== w || cv.height !== hp) { cv.width = w; cv.height = hp; }
    gl.useProgram(sea); gl.viewport(0, 0, w, hp); FH.fill(0); (o.hulls || []).slice(0, 3).forEach((k, i) => FH.set(k, i * 4)); gl.uniform4fv(loc.H, FH); FL.fill(0); FC.fill(0); FK.fill(0);
    (o.lamps || []).slice(0, MAXL).forEach((l, i) => { FL.set([l[0], l[1], l[2], l[3]], i * 4); FC.set([...l[4], l[5]], i * 4); }); for (let i = 0; i < MAXL; i++) if (!FL[i * 4 + 1]) { FL[i * 4 + 1] = 1; FL[i * 4 + 2] = 1; }
    (o.rocks || []).slice(0, MAXR).forEach((r, i) => FK.set(r, i * 4));
    gl.uniform2f(loc.size, W, hh); gl.uniform1f(loc.px, q); gl.uniform1f(loc.E, o.E); gl.uniform1f(loc.s, o.s); gl.uniform1f(loc.cam, o.cam); gl.uniform1f(loc.t, o.t); gl.uniform1f(loc.storm, o.storm ?? 1); gl.uniform1f(loc.warm, o.warm || 0); gl.uniform1f(loc.moon, o.moon ?? -999);
    gl.uniform4fv(loc.L, FL); gl.uniform4fv(loc.C, FC); gl.uniform4fv(loc.K, FK); const b = o.boat || [0, 1, 0, 0]; gl.uniform4f(loc.B, b[0], b[1], b[2], b[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); ctx.drawImage(cv, 0, 0, w, Math.round(Math.min(h, hh) * q), 0, o.y, W, Math.min(h, hh)); if (h > hh) { ctx.fillStyle = "#0b222d"; ctx.fillRect(0, o.y + hh - 1, W, h - hh + 1); }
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
