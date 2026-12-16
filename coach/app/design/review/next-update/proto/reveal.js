const {chromium}=require('playwright');const fs=require('fs');const OUT='rv';fs.mkdirSync(OUT,{recursive:true});
const TS=[0.55,0.9,1.28,1.63,1.91,2.4];
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'no-preference'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(800);
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.click('#skip');await W(1800);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';}});
 // sign-off: bottom of Today and Progress
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await W(900);await p.screenshot({path:`${OUT}/foot-today-${scheme}.png`});
 await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=progress]').click());await W(1500);
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await W(900);await p.screenshot({path:`${OUT}/foot-progress-${scheme}.png`});
 // Coach typing (simulated keyboard)
 await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=coach]').click());await W(1200);
 await p.evaluate(()=>window.scrollTo(0,0));await p.evaluate(()=>document.querySelector('.suggest button').click());await W(900);await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Allow AI/.test(b.textContent))?.click());await W(3500);
 await p.focus('.composer textarea');await p.setViewportSize({width:393,height:520});await W(600);await p.evaluate(()=>{const h=document.documentElement;h.classList.add('kb-coach');new MutationObserver(()=>{if(!h.classList.contains('kb-coach'))h.classList.add('kb-coach');}).observe(h,{attributes:true,attributeFilter:['class']});});await W(600);await p.screenshot({path:`${OUT}/kbsheet-${scheme}.png`});
 await p.screenshot({path:`${OUT}/kb-${scheme}.png`});
 await p.setViewportSize({width:393,height:852});
 // reveal
 await p.evaluate(()=>{localStorage.removeItem('introSeen');});
 await p.addInitScript(()=>{const r=Element.prototype.remove;Element.prototype.remove=function(){if(this.id==='intro'&&!window.__letGo)return;return r.call(this);};});
 await p.goto('http://localhost:8771/?demo&intro=1');
 await p.waitForFunction(()=>document.querySelector('#intro.go'),null,{timeout:5000});
 await p.evaluate(()=>document.getAnimations().forEach(a=>a.pause()));
 await W(1500); // let Today render under it
 for(const t of TS){await p.evaluate(t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t*1000;}),t);await W(150);
  if(t>=2.4) await p.evaluate(()=>{window.__letGo=true;document.getElementById('intro')?.remove();});
  await p.screenshot({path:`${OUT}/rv-${t}-${scheme}.png`});}
 await c.close();}
await b.close();console.log('done');})();
