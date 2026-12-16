const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,timezoneId:'America/New_York'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');});
 await p.goto('http://localhost:8771/?demo');await W(800);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';}});
 if(v==='before') await p.addStyleTag({content:'@media (prefers-reduced-motion:no-preference){html.sea-on .sky svg.art g.cl,#scene-sea .refl path[filter="url(#rblur)"],#scene-sea .refl path[stroke],#scene-sea>svg>path[stroke="url(#rip)"]{animation-timing-function:ease-in-out!important}}'});
 await W(1500);
 const cdp=await c.newCDPSession(p);const ev=[];cdp.on('Tracing.dataCollected',d=>ev.push(...d.value));
 await cdp.send('Tracing.start',{categories:'devtools.timeline',transferMode:'ReportEvents'});
 await W(5000);
 const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));await cdp.send('Tracing.end');await done;
 const paints=ev.filter(e=>e.name==='Paint').length, frames=new Set(ev.filter(e=>e.name==='Paint').map(e=>Math.round(e.ts/16000))).size;
 console.log(v,'Paint events',paints,'frames with paint',frames,'in 5 s');
 await c.close();}
await b.close();})();
