// PREVIEW ONLY: renders the next-update prototypes. Usage: node render.js <outdir>  (server on :8769 serving www with proto.* copied in)
const { chromium } = require('playwright');const OUT=process.argv[2]||'out';require('fs').mkdirSync(OUT,{recursive:true});
const T={dawn:'07:10',day:'12:35',evening:'17:20',night:'22:30'};
const S=[];const ONLY=process.env.ONLY;
for(const art of ['now','hills','clouds','coast']) for(const t of ['dawn','day','evening','night']) S.push({n:`sky-${art}-${t}-light`,art,t,scheme:'light'});
for(const art of ['now','hills','clouds','coast']) for(const t of ['day','night']) S.push({n:`sky-${art}-${t}-dark`,art,t,scheme:'dark'});
for(const f of ['a','b','c']) for(const scheme of ['light','dark']) { S.push({n:`font-${f}-today-${scheme}`,font:f,t:'day',scheme}); S.push({n:`font-${f}-coach-${scheme}`,font:f,t:'day',scheme,tab:'Coach'}); S.push({n:`font-${f}-today-scrolled-${scheme}`,font:f,t:'day',scheme,scroll:700}); }
for(const scheme of ['light','dark']) {
  S.push({n:`today-before-${scheme}`,t:'day',scheme}); S.push({n:`today-before-scrolled-${scheme}`,t:'day',scheme,scroll:620});
  S.push({n:`today-day1-${scheme}`,t:'day',scheme,today:{day1:true}});
  S.push({n:`today-mood-queasy-${scheme}`,t:'day',scheme,today:{feel:'queasy'},scroll:180});
  S.push({n:`today-explain-activity-${scheme}`,t:'day',scheme,today:{explain:true,activity:true},scrollTo:'.proto-card'});
}
if(process.env.FINAL){S.length=0;
 for(const scheme of ['light','dark']){
  for(const [v,o] of [['before',{}],['r1',{art:'mix',font:'b',ink:1,card:'both',sea:1,segments:false}],['r2',{art:'mix',font:'b',ink:1,card:'both',sea:1}]])
   for(const [pos,sc] of [['top',null],['mid','.proto-card'],['end','END']]) S.push({n:`final-${v}-${pos}-${scheme}`,t:'day',scheme,today:{explain:true},...o,scrollTo:sc});
  for(const t of ['dawn','evening','night']) for(const [pos,sc] of [['top',null],['end','END']]) S.push({n:`final-r2-${t}-${pos}-${scheme}`,t,scheme,today:{explain:true},art:'mix',font:'b',ink:1,card:'both',sea:1,scrollTo:sc});
 }}
if(process.env.PICK){S.length=0;
 for(const t of ['dawn','day','evening','night']) S.push({n:`pick-sky-${t}-light`,art:'mix',t,scheme:'light',font:'b',ink:1});
 for(const t of ['day','night']) S.push({n:`pick-sky-${t}-dark`,art:'mix',t,scheme:'dark',font:'b',ink:1});
 for(const scheme of ['light','dark']){S.push({n:`pick-today-${scheme}`,art:'mix',t:'day',scheme,font:'b',ink:1,today:{explain:true}});S.push({n:`pick-today-scrolled-${scheme}`,art:'mix',t:'day',scheme,font:'b',ink:1,today:{explain:true},scrollTo:'.proto-card'});for(const [v,card,full] of [['now',null,0],['glass',"glass",0],['glassfull',"glass",1],['sun',"sun",0],['both',"both",1]]){S.push({n:`card-${v}-top-${scheme}`,art:'mix',t:'day',scheme,font:'b',ink:1,today:{explain:true},card,full});S.push({n:`card-${v}-low-${scheme}`,art:'mix',t:'day',scheme,font:'b',ink:1,today:{explain:true},card,full,scrollTo:'.duo'});}
 S.push({n:`pick-coach-${scheme}`,t:'day',scheme,font:'b',ink:1,tab:'Coach'});}}
(async()=>{const b=await chromium.launch();
for(const s of S){if(ONLY&&!new RegExp(ONLY).test(s.n))continue;
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,colorScheme:s.scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);
 await p.clock.setFixedTime(new Date(`2026-12-14T${T[s.t]}:00-05:00`));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8769/?demo');await W(600);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 if(s.tab){await p.evaluate(t=>{[...document.querySelectorAll('nav#tabs button')].find(b=>new RegExp(t,'i').test(b.getAttribute('aria-label')||b.textContent))?.click()},s.tab);await W(900);}
 await p.addStyleTag({url:'/proto.css'});await p.addScriptTag({url:'/proto.js'});
 await p.evaluate(o=>window.__proto(o),{art:s.art&&s.art!=='now'?s.art:null,font:s.font&&s.font!=='a'?s.font:null,ink:!!s.ink,card:s.card||null,full:!!s.full,sea:!!s.sea,segments:s.segments,today:s.today||null});
 await p.evaluate(()=>document.fonts.ready);await W(400);
 if(s.scroll) await p.evaluate(y=>window.scrollTo(0,y),s.scroll);
 if(s.scrollTo==='END') await p.evaluate(()=>window.scrollTo(0,1e6)); else if(s.scrollTo) await p.evaluate(q=>{const e=document.querySelector(q);if(e)window.scrollTo(0,e.getBoundingClientRect().top+scrollY-120)},s.scrollTo);
 await W(300);await p.screenshot({path:`${OUT}/${s.n}.png`});await c.close();}
await b.close();console.log(S.length);})();
