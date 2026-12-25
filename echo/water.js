// The sea of the Harbour: real moving water, worked out for every point of the picture on the graphics chip.
// The swell, the ripples, what the water mirrors (sky, moon, lamps), the foam round rocks and hulls and the wake of a boat all
// come from one moving surface, so they always agree. swellAt() is the same swell in plain numbers: whatever floats rides on it.
"use strict";
const WATER = (() => {
  const EYE = 26;   // how far the eye stands from the line she flies along, in metres
  const MAXL = 7, MAXR = 5;
  // Water waves of one length all travel at one speed: the long ones fast, the short ones slow. That is what an eye knows as the sea.
  const G = 9.81, pace = l => Math.sqrt(G * 2 * Math.PI / l);
  // The long waves: [length in m, across, away, height, speed]. They roll in from the right and towards you, as the great waves do.
  const SWELL = [[31, -0.86, -0.51, 0.42], [19, -0.97, 0.24, 0.24], [11.5, -0.72, -0.69, 0.13], [7.3, -0.99, -0.12, 0.07]].map(w => [...w, pace(w[0])]);
  // The smaller ones, two squares of sea that fit against themselves: 46 waves each, spread round the wind, every one at its own true speed.
  const WIND = Math.atan2(-0.42, -0.91), square = (size, lo, hi, steep, seed) => { let q = seed; const rnd = () => ((q = Math.imul(q, 1664525) + 1013904223 | 0) >>> 0) / 4294967296, out = [], seen = {}; for (let tries = 0; out.length < 46 && tries < 4000; tries++) { const k = lo * Math.pow(hi / lo, out.length / 45), a = WIND + (rnd() + rnd() + rnd() - 1.5) * 1.25, i = Math.round(k * Math.cos(a)), j = Math.round(k * Math.sin(a)), n = Math.hypot(i, j); if (n < lo * 0.8 || seen[[i, j]]) continue; seen[[i, j]] = 1; out.push([i, j, steep * (0.6 + 0.8 * rnd()) / Math.sqrt(23), Math.sqrt(G * 2 * Math.PI * n / size), rnd() * 6.283, n]); } return out; };
  const TILE = [[47, square(47, 3, 17, 0.12, 11), 128], [9.7, square(9.7, 2, 19, 0.15, 29), 256]], SLOPE = 0.7;
  const tileFS = ([size, list, px]) => `precision highp float; uniform float t; void main(){ vec2 p=gl_FragCoord.xy/${px.toFixed(1)}*6.283185, n=vec2(0.); float h=0., f;
${list.map(([i, j, a, w, ph, n]) => `f=dot(p,vec2(${i}.,${j}.))-t*${w.toFixed(4)}+${ph.toFixed(3)}; f+=.35*cos(f); n+=vec2(${(i / n * a).toFixed(5)},${(j / n * a).toFixed(5)})*cos(f); h+=${(a / n * list[0][5]).toFixed(5)}*sin(f);`).join("\n")}
gl_FragColor=vec4(n/${(2 * SLOPE).toFixed(2)}+.5,h+.5,1.); }`;
  const swellAt = (x, z, t, k = 1) => { let h = 0, sx = 0; for (const [l, a, b, m, w] of SWELL) { const f = 2 * Math.PI / l, p = (x * a + z * b) * f - t * w; h += m * Math.sin(p); sx += m * f * a * Math.cos(p); } return { h: h * k, s: sx * k }; };
  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;
uniform vec2 size; uniform float px, E, s, cam, t, storm, warm, moon; uniform vec4 L[${MAXL}]; uniform vec4 C[${MAXL}]; uniform vec4 K[${MAXR}]; uniform vec4 B; uniform vec4 H[3]; uniform sampler2D ta, tb;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*p.y*7.3); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
vec2 g2(vec2 i){ float a=h1(i)*6.2832; return vec2(cos(a),sin(a)); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1.,0.)),f-vec2(1.,0.)),u.x),mix(dot(g2(i+vec2(0.,1.)),f-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),f-vec2(1.,1.)),u.x),u.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.03+7.1)*.3+vn(p*4.1+3.7)*.15; }
float lacy(vec2 p){ float a=1.-abs(gn(p))*2.3, b=1.-abs(gn(p*2.1+5.))*2.1; return clamp(a*.62+b*.45,0.,1.); }
vec3 sky(float e){ vec3 a=vec3(.42,.555,.55),b=vec3(.175,.32,.345),c=vec3(.062,.17,.215),d=vec3(.025,.082,.115); vec3 k=mix(a,b,smoothstep(0.,.2,e)); k=mix(k,c,smoothstep(.16,.5,e)); return mix(k,d,smoothstep(.45,1.1,e)); }
vec3 oa(vec2 w){ return (texture2D(ta,w/${TILE[0][0].toFixed(1)}).xyz-.5)*vec3(${(2 * SLOPE).toFixed(2)},${(2 * SLOPE).toFixed(2)},1.); }
vec3 ob(vec2 w){ return (texture2D(tb,w/${TILE[1][0].toFixed(1)}).xyz-.5)*vec3(${(2 * SLOPE).toFixed(2)},${(2 * SLOPE).toFixed(2)},1.); }
// The same square again, turned and larger, so the eye finds no pattern.
vec3 ob2(vec2 w){ vec3 a=ob(vec2(w.x*.81-w.y*.59,w.x*.59+w.y*.81)*.57+4.3); return vec3(a.x*.81+a.y*.59,-a.x*.59+a.y*.81,a.z); }
void main(){
  vec2 f=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px; float v=max(f.y,.35), q=v/E;
  // Far out the water lies deeper than plain perspective says, and forgets the camera's small rises and zooms: the rows at the horizon stay almost still.
  float far=smoothstep(205.,60.,v), k=v/mix(E,360.,far)*min(1.,pow(v/125.,1.1)), z=${EYE.toFixed(1)}/k, x=cam+(f.x-size.x*.5)/(mix(s,20.3,far)*k); vec2 w=vec2(x,z);
  float near=smoothstep(.06,.5,q), hgt=0.; vec2 sl=vec2(0.);
  ${SWELL.map(([l, a, b, m, sp]) => { const k = (2 * Math.PI / l).toFixed(4); return `{ float ph=dot(w,vec2(${a.toFixed(2)},${b.toFixed(2)}))*${k}-t*${sp.toFixed(2)}; hgt+=${m.toFixed(2)}*sin(ph); sl+=vec2(${a.toFixed(2)},${b.toFixed(2)})*${m.toFixed(2)}*${k}*cos(ph); }`; }).join("\n  ")}
  hgt*=storm; sl*=storm;
  // The smaller waves. Far away they melt together, so nothing flickers.
  vec3 A=oa(w), Q=(ob(w)*.72+ob2(w)*.62)*mix(.3,1.,smoothstep(60.,170.,v)); if(v<150.){ vec3 a=oa(vec2(w.x*.87-w.y*.5,w.x*.5+w.y*.87)*.39+11.); A=mix(A,A*.6+vec3(a.x*.87+a.y*.5,-a.x*.5+a.y*.87,a.z)*.95,smoothstep(150.,70.,v)); } vec2 bend=A.xy*4.; vec2 n=sl*.75+(A.xy+Q.xy)*mix(.5,1.,smoothstep(8.,95.,v))*mix(1.,.45+1.1*fb(w*vec2(.011,.006)+t*.02),smoothstep(150.,60.,v)); float b1=clamp(.5+A.z*1.2+Q.z*.9,0.,1.);
  // Below the horizon single ripples can't be told apart: only long flat glints are left, never a repeating square.
  float hz=smoothstep(100.,52.,v); if(hz>0.){ float r=58.*log(v+14.)-t*.6; vec2 u=vec2(x*.09+t*.05,r); float a=vn(u+vec2(r*.31,0.))*.6+vn(vec2(u.x*2.3-r*.23,r*1.7)+19.)*.4-.5; float patchy=.55+.9*vn(vec2(x*.011,r*.22)+t*.02); n=mix(n,vec2(a*.12,a*.5*patchy)*smoothstep(2.,45.,v)+sl*.2,hz); }
  float zp=${EYE.toFixed(1)}/q, graze=clamp(18./sqrt(zp*zp+324.),0.,1.), up=clamp(graze*1.05-n.y*1.15+abs(n.x)*.25,0.,1.3), fr=mix(.2,1.,pow(1.-clamp(graze-n.y*.55,0.,1.),2.6));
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
  float fo=0.,cap0=hgt/max(storm,.01); bool wet=storm>1.05&&cap0>.1, wall=false; for(int i=0;i<${MAXR};i++){ vec4 k=K[i]; if(k.z>0.&&length((w-k.xy)/vec2(1.,k.w))<k.z+6.) wet=true; } for(int i=0;i<3;i++){ vec4 k=H[i]; if(k.w>0.&&w.x>k.x-7.&&w.x<k.y+7.&&abs(w.y-k.z)<k.w*1.6+12.){ wet=true; wall=true; } }
  if(B.z>0.&&abs(w.y-B.y)<34.&&w.x<B.x+B.z+4.) wet=true;
  if(wet){ float fn=fb(w*vec2(1.5,.75)+vec2(-t*.35,t*.12)),lc=lacy(w*vec2(1.5,.8)+bend*.5+vec2(-t*.3,t*.1)), fine=(lacy(w*vec2(1.7,1.1)+bend*.4+vec2(t*.25,-t*.1))*.5+lacy(w*vec2(3.3,2.1)+bend+vec2(t*.4,0.))*.5)*.62+lc*.1+.04;
  for(int i=0;i<${MAXR};i++){ vec4 k=K[i]; if(k.z<=0.) continue; vec2 d=(w-k.xy)/vec2(1.,k.w); float r=length(d)-k.z, lap=.55+.45*sin(t*1.5+k.x+atan(d.y,d.x)*2.); float ring=smoothstep(1.5+lap*1.3,0.,r+fn*1.9-.5)*step(-1.2,r); float out2=smoothstep(.5,0.,abs(r-2.2-1.5*fract(t*.32+k.x*.1)+fn*1.4))*(1.-fract(t*.32+k.x*.1)); fo=max(fo,max(ring*smoothstep(.2,.42,fine+.12),out2*.5*smoothstep(.36,.52,fine))); }
  if(B.z>0.){ vec2 d=w-B.xy; float along=B.z-d.x; // from the bow, back
    float hull=length(vec2(d.x/(B.z+.5),d.y/3.)); fo=max(fo,smoothstep(1.2,.9,hull+fn*.3)*smoothstep(.3,.66,fine)*.8);
    float v2=abs(abs(d.y)-1.2-along*.34); float arm=smoothstep(.55+along*.035,0.,v2+fn*.6-.25)*smoothstep(0.,1.5,along)*exp(-along*.075); float mid=smoothstep(2.4,0.,abs(d.y)+fn*2.2)*smoothstep(B.z,B.z*1.9,along)*exp(-along*.05); fo=max(fo,B.w*max(arm,mid*.8)*smoothstep(.25,.5,fine+.1)); }
  if(wall){ vec2 hw=vec2(w.x*1.5+t*.3,(v-E)/s*2.1-t*.35)+bend*.5; float hl=lacy(hw*1.05)*.5+lacy(hw*2.3+4.)*.5; float shade=0.; for(int i=0;i<3;i++){ vec4 k=H[i]; if(k.w<=0.) continue; float dx=max(max(k.x-w.x,w.x-k.y),0.), dz=w.y-k.z; float lap=.5+.5*sin(t*1.3+w.x*.35); float d=length(vec2(dx,dz>0.?dz*2.:dz*.75));
    fo=max(fo,smoothstep(1.7+lap*1.1,.1,d+fn*1.3-.3)*smoothstep(.3,.95,hl)*.7); float away=2.4+lap*1.4; fo=max(fo,smoothstep(.45,0.,abs(d-away+fn*1.5))*.3*smoothstep(.4,.95,hl));
    float cx=w.x+n.x*5.; shade=max(shade,smoothstep(k.x-.6,k.x+.6,cx)*smoothstep(k.y+.6,k.y-.6,cx)*step(dz,.4)*smoothstep(-k.w*1.6,0.,dz+n.y*4.)); }
  c=mix(c,vec3(.03,.075,.095),shade*.72); }
  { float cap=smoothstep(.72,1.02,hgt/max(storm,.01)+fn*.55-.05)*smoothstep(1.05,1.7,storm); fo=max(fo,cap*smoothstep(.5,.8,fine+.06)*.1*smoothstep(.86,.6,q)); }
  vec3 lit=vec3(.6,.72,.71)*(.62+.38*q); for(int i=0;i<${MAXL};i++){ vec4 l=L[i]; vec2 d=(w-l.xy); lit+=C[i].rgb*C[i].a*1.1/(1.+dot(d,d)/(l.z*l.z*1.4)); } c=mix(c,min(lit,vec3(1.)),clamp(fo,0.,1.)*.92); }
  c=mix(vec3(.545,.66,.65),c,smoothstep(0.,26.,v)*.75+.25);   // the haze on the horizon
  c*=mix(1.,.8,smoothstep(.75,1.25,q)); c=mix(c,c*vec3(1.3,1.04,.86)+vec3(.05,.028,.0),warm);
  gl_FragColor=vec4(c+(h1(gl_FragCoord.xy)-.5)*.012,1.);
}`;
  // The great wave: a hill in the same sea, found by following the eye's line for every point until it meets the water. Steep in front, long
  // behind. It is made of the same small waves as the rest, so it is the same water; its crest breaks and the foam runs down the front.
  const FW = `precision highp float;
uniform vec2 size; uniform float px, E, s, cam, t, h, low, at, y0, hx; uniform sampler2D ta, tb;
${FS.slice(FS.indexOf("float h1"), FS.indexOf("void main"))}
float side(float z){ float a=(z-23.)/(z<23.?9.5:10.5); return exp(-a*a*a*a*.8); }
float local(vec2 w){ return w.x-at-(w.y-26.)*.24+sin(w.y*.21+1.)*.6; }
float hill(vec2 w){ float u=local(w)+4.; float p=u<0.?pow(smoothstep(-19.,0.,u),1.35):exp(-pow(u/25.,2.)); float r=.5*sin(w.x*.62+w.y*.35+t*1.7)+.34*sin(w.x*1.07-w.y*.71+t*2.5)+.2*sin(w.x*1.9+w.y*1.3+t*3.6)+.12*sin(w.x*3.3-w.y*2.1+t*5.); return side(w.y)*p*(h+r*(.34+.22*smoothstep(-6.,0.,u)*smoothstep(7.,0.,u))); }
void main(){
  vec2 f=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px; float v=f.y+y0, F=s*${EYE.toFixed(1)}, up0=E/s, dx=(f.x-size.x*.5)/F, dy=v/F;
  if(dy<=0.&&up0-dy*24.>h+4.){ gl_FragColor=vec4(0.); return; }
  float zb=dy>0.?min(44.,up0/dy+1.):44., z=dy>0.?clamp((up0-h-1.9)/dy,10.,44.):10.; if(z>zb){ z=max(10.,zb-1.); } float dz=max(.12,(zb-z)/22.), best=1e3, bz=0.; bool hit=false;
  for(int i=0;i<23;i++){ float g=up0-dy*z-hill(vec2(cam+dx*z,z)); float pxl=g*F/z; if(pxl<best){ best=pxl; bz=z; } if(g<0.){ hit=true; break; } z+=dz; }
  float cover=1.;
  if(hit){ float a=z-dz,b=z; for(int i=0;i<7;i++){ float m=(a+b)*.5; if(up0-dy*m-hill(vec2(cam+dx*m,m))<0.) b=m; else a=m; } z=b; }
  else { if(best>s*3.){ gl_FragColor=vec4(0.); return; } float w2=dz*.55; z=bz; for(int i=0;i<6;i++){ float g0=(up0-dy*(z-w2)-hill(vec2(cam+dx*(z-w2),z-w2)))*F/(z-w2), g1=(up0-dy*(z+w2)-hill(vec2(cam+dx*(z+w2),z+w2)))*F/(z+w2); if(g0<best){ best=g0; z-=w2; } else if(g1<best){ best=g1; z+=w2; } w2*=.55; } cover=0.; }
  vec2 w=vec2(cam+dx*z,z); float y=hill(w), u=local(w)+4., k=clamp(y/h,0.,1.), sd=side(z);
  vec2 gr=vec2(hill(w+vec2(.2,0.))-hill(w-vec2(.2,0.)),hill(w+vec2(0.,.2))-hill(w-vec2(0.,.2)))/.4;
  vec3 A=oa(w), Q=ob(w), Q2=ob(w*.43+3.); vec2 n=gr+A.xy*1.1+Q.xy*.8+Q2.xy*.6; vec3 N=normalize(vec3(-n.x,1.,-n.y)), V=normalize(vec3(-dx*z,up0-y,-z)), Rf=reflect(-V,N);
  float fr=.03+.97*pow(1.-clamp(dot(N,V),0.,1.),5.), q=${EYE.toFixed(1)}/z, front=smoothstep(3.,-3.,u);
  vec3 c=mix(vec3(.018,.07,.098),vec3(.045,.19,.215),clamp(.35+k*.4+n.y*.5+A.z,0.,1.));
  c+=vec3(.05,.3,.28)*pow(k,2.2)*(.35+.65*front)*(.55+.9*clamp(.5+Q2.z+A.z*1.5,0.,1.))*.62;   // the moon shines through where the water is thin
  c=mix(c,sky(clamp(Rf.y*1.05+.05,0.,1.2)),clamp(fr*1.1+.1,0.,1.));
  // the small waves on it catch the sky exactly as they do on the rest of the sea
  { vec2 m=A.xy+Q.xy*.72+Q2.xy*.7; float gz=clamp(18./sqrt(z*z+324.),0.,1.), up=clamp(gz*.72-m.y*1.7+abs(m.x)*.25-gr.x*.04,0.,1.3), f2=mix(.2,1.,pow(1.-clamp(gz-m.y*.75,0.,1.),2.6)); c=mix(c,sky(up),f2*(.95-.5*k)); }
  vec3 M=normalize(vec3(-.3,.42,.86)), Hf=normalize(M+V); c+=vec3(.75,.86,.8)*pow(max(dot(normalize(N+vec3(Q.x,0.,Q.y)*-.9),Hf),0.),220.)*.2*front;
  float d=length(vec2(w.x-hx-3.,(z-26.)*.7)); vec3 lamp=vec3(1.,.7,.38)*low/(1.+d*d/50.); c+=lamp*(.1+.55*smoothstep(.1,.5,-n.x*.4+Q.x*1.4+Q2.x));
  // Foam: thick on the crest, torn into strings as it slides down the front, thin old lace behind.
  vec2 fp=vec2(u*.62+k*1.6+t*.5,w.y*.8)+A.xy*.7+Q2.xy*.35; float ln=lacy(fp*1.3)*.5+lacy(fp*2.9+4.)*.5, fine=lacy(fp*6.3+9.), big=fb(vec2(w.y*.45,t*.35)+Q2.xy*.8), tongue=fb(vec2(w.y*1.25+Q2.x,u*.16+t*.3));
  float down=clamp(-u/(.8+big*1.6+smoothstep(.35,.75,tongue)*6.),0.,1.6), cap=smoothstep(1.3,.1,down)*smoothstep(1.6,-.2,u-tongue*2.), behind=smoothstep(15.,.5,u)*step(0.,u)*.5, threads=smoothstep(-15.,-3.,u)*step(u,0.)*smoothstep(.5,.72,fb(vec2(w.y*1.7+Q2.x*2.,u*.1+t*.25)))*.55;
  float tex=ln*.62+fine*.38, fo=smoothstep(1.0-cap*.8,1.12-cap*.62,tex*.8+.2); fo=max(fo,behind*smoothstep(.48,.8,tex)); fo=max(fo,threads*smoothstep(.45,.85,tex)); fo*=smoothstep(.1,.5,sd);
  float body=fb(fp*2.6)*.6+fb(fp*6.)*.4; vec3 lit=vec3(.70,.835,.825)*(.60+.40*clamp(dot(normalize(N+vec3(Q.x,0.,Q.y)*1.6),normalize(vec3(-.35,.8,.3))),0.,1.))*(.42+.62*body+.42*smoothstep(.35,.8,tex))*(.78+.26*k)+lamp*.7; c=mix(c,lit,fo*.95);
  c*=mix(1.,.8,smoothstep(.75,1.25,q));
  float a=smoothstep(.03,.2,k); if(cover<.5){ float edge=smoothstep(2.4,-.2,best); vec2 w0=vec2(cam+dx*24.,24.); float u0=local(w0)+4., m=max(0.,up0-dy*24.-hill(w0)), on=smoothstep(-5.,-1.,u0)*smoothstep(5.,0.,u0);
    // spray torn off the crest and carried back by the wind
    vec2 g=vec2((w0.x-t*3.-m*1.2)*1.9,(up0-dy*24.)*1.9+t*.8), id=floor(g), e2=fract(g)-.5-.42*vec2(h1(id)-.5,h1(id+7.)-.5); float sp=step(.55,h1(id+3.))*smoothstep(.05+.12*h1(id+5.),.02,length(e2))*smoothstep(2.4,.2,m), mist=smoothstep(2.8,0.,m)*smoothstep(.28,.72,fb(vec2(w0.x*.8-t*2.4-m,m*1.1+t*.7)))*.5;
    float air=on*max(sp*.8,mist); a=mix(air,a,edge); c=mix(vec3(.6,.74,.74),c,edge); }
  gl_FragColor=vec4(c,1.)*a;
}`;
  let gl = null, cv = null, loc = null, dead = false, sea = null, wall = null, wl = null, tiles = [];
  function setup() {
    cv = document.createElement("canvas"); gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl) { dead = true; return; }
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; }); cv.addEventListener("webglcontextrestored", () => { gl = null; cv = null; });
    const sh = (k, src) => { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("water: " + gl.getShaderInfoLog(o)); return o; };
    try { const make = fs => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("water: " + gl.getProgramInfoLog(p)); return p; }, p = sea = make(FS); wall = make(FW); const an = gl.getExtension("EXT_texture_filter_anisotropic");
      tiles = TILE.map(T => { const pr = make(tileFS(T)), tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, T[2], T[2], 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { pr, tex, fb, px: T[2], t: gl.getUniformLocation(pr, "t") }; });
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      loc = {}; for (const n of ["size", "px", "E", "s", "cam", "t", "storm", "warm", "moon", "L", "C", "K", "B", "H", "ta", "tb"]) loc[n] = gl.getUniformLocation(p, n); wl = {}; for (const n of ["size", "px", "E", "s", "cam", "t", "h", "low", "at", "y0", "hx", "ta", "tb"]) wl[n] = gl.getUniformLocation(wall, n); }
    catch (e) { gl = null; dead = true; if (typeof diag !== "undefined" && diag.report) diag.report(e, "caught"); else throw e; }
  }
  const FL = new Float32Array(MAXL * 4), FC = new Float32Array(MAXL * 4), FK = new Float32Array(MAXR * 4), FH = new Float32Array(12);
  // o: { y: horizon on the screen, E: from there down to the sea under her, s: px a metre, cam, t, storm, warm, moon, lamps: [[x, z, reach, height, [r,g,b], power]], rocks: [[x, z, radius, depth]], boat: [x, z, half length, speed] }
  function draw(ctx, W, H, o) {
    const h = H - o.y; if (h < 2) return;
    if (!gl && !dead) setup();
    if (!gl) { ctx.fillStyle = LOOK.lg(ctx, 0, o.y, 0, H, [[0, "#6f9291"], [0.12, "#3a6468"], [0.45, "#16394a"], [1, "#071a26"]]); ctx.fillRect(0, o.y, W, h); return; }
    const q = Math.min(2, ctx.getTransform().a || 1), hh = Math.ceil(H * 0.62), w = Math.round(W * q), hp = Math.round(hh * q); if (cv.width !== w || cv.height !== hp) { cv.width = w; cv.height = hp; }
    // First the two squares of small waves for this moment, then the sea that is made of them.
    tiles.forEach((T, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.px, T.px); gl.useProgram(T.pr); gl.uniform1f(T.t, o.t); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, T.tex); gl.generateMipmap(gl.TEXTURE_2D); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const seen = Math.min(hp, Math.ceil(h * q) + 2); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, hp - seen, w, seen);
    gl.useProgram(sea); gl.uniform1i(loc.ta, 0); gl.uniform1i(loc.tb, 1); gl.viewport(0, 0, w, hp); FH.fill(0); (o.hulls || []).slice(0, 3).forEach((k, i) => FH.set(k, i * 4)); gl.uniform4fv(loc.H, FH); FL.fill(0); FC.fill(0); FK.fill(0);
    (o.lamps || []).slice(0, MAXL).forEach((l, i) => { FL.set([l[0], l[1], l[2], l[3]], i * 4); FC.set([...l[4], l[5]], i * 4); }); for (let i = 0; i < MAXL; i++) if (!FL[i * 4 + 1]) { FL[i * 4 + 1] = 1; FL[i * 4 + 2] = 1; }
    (o.rocks || []).slice(0, MAXR).forEach((r, i) => FK.set(r, i * 4));
    gl.uniform2f(loc.size, W, hh); gl.uniform1f(loc.px, q); gl.uniform1f(loc.E, o.E); gl.uniform1f(loc.s, o.s); gl.uniform1f(loc.cam, o.cam); gl.uniform1f(loc.t, o.t); gl.uniform1f(loc.storm, o.storm ?? 1); gl.uniform1f(loc.warm, o.warm || 0); gl.uniform1f(loc.moon, o.moon ?? -999);
    gl.uniform4fv(loc.L, FL); gl.uniform4fv(loc.C, FC); gl.uniform4fv(loc.K, FK); const b = o.boat || [0, 1, 0, 0]; gl.uniform4f(loc.B, b[0], b[1], b[2], b[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); ctx.drawImage(cv, 0, 0, w, Math.round(Math.min(h, hh) * q), 0, o.y, W, Math.min(h, hh)); if (h > hh) { ctx.fillStyle = "#04121a"; ctx.fillRect(0, o.y + hh - 1, W, h - hh + 1); }
  }
  // Right after draw(). o: { hz: horizon on the screen, E, s, cam, t, at: where the wave is in metres, h: height in metres, low: how much of her light falls on it, hx: where she is }
  function wave(ctx, W, H, o) {
    const mid = W / 2 + (o.at - o.cam) * o.s, q = Math.min(2, ctx.getTransform().a || 1); if (mid < -60 * o.s || mid > W + 50 * o.s) return;
    if (!gl) { if (!dead) return; const y = o.hz + o.E; ctx.fillStyle = LOOK.lg(ctx, 0, y - o.h * o.s, 0, y, [[0, "#cfe0dc"], [0.12, "#3f8584"], [1, "#0c2f3a"]]); ctx.beginPath(); ctx.moveTo(mid - 23 * o.s, y + 9); for (let u = -23; u <= 44; u++) { const v = u + 4; ctx.lineTo(mid + u * o.s, y - o.s * o.h * (v < 0 ? Math.pow(LOOK.clamp((v + 19) / 19), 2) : Math.exp(-(v / 25) * (v / 25)))); } ctx.lineTo(mid + 44 * o.s, y + 9); ctx.fill(); return; }
    const hh = cv.height / q, y0 = Math.max(0, H - hh);
    gl.useProgram(wall); gl.uniform1i(wl.ta, 0); gl.uniform1i(wl.tb, 1); gl.viewport(0, 0, cv.width, cv.height);
    // Only the piece of the picture it can stand in; the rest of the old picture is wiped.
    const F = o.s * EYE, far = [-26, 60].map(u => [11, 26, 40].map(z => W / 2 + (o.at + u + (z - 26) * 0.24 - o.cam) * F / z)), l = Math.max(0, Math.floor(Math.min(...far[0]))), r = Math.min(W, Math.ceil(Math.max(...far[1]))), top = Math.max(0, Math.floor(o.hz + o.E - (o.h + 5) * o.s * 1.1 - y0)); if (r <= l || top >= hh) return;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(l * q), 0, Math.ceil((r - l) * q), Math.ceil((hh - top) * q)); gl.uniform2f(wl.size, W, hh); for (const [n, v] of [["px", q], ["E", o.E], ["s", o.s], ["cam", o.cam], ["t", o.t], ["h", o.h], ["low", o.low || 0], ["at", o.at], ["y0", y0 - o.hz], ["hx", o.hx]]) gl.uniform1f(wl[n], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); const sx = Math.floor(l * q), sy = cv.height - Math.min(cv.height, Math.ceil((hh - top) * q)), sw = Math.min(cv.width - sx, Math.ceil((r - l) * q)), sh = cv.height - sy; ctx.drawImage(cv, sx, sy, sw, sh, sx / q, y0 + sy / q, sw / q, sh / q);
  }
  return { draw, wave, swellAt, EYE, get ok() { return !dead; } };
})();
