const {chromium}=require('playwright');const fs=require('fs');const OUT='nc';fs.mkdirSync(OUT,{recursive:true});const V=process.argv[2]||'before';
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.clock.setFixedTime(new Date(scheme==='dark'?'2026-12-14T21:35:00-05:00':'2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(600);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=coach]').click());await W(900);
 await p.click('.suggest button');await W(900);await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Allow AI/.test(b.textContent))?.click());await W(4000);
 await p.fill('.composer textarea','What should I eat for lunch today?');await p.click('.composer .send');await W(3500);
 await p.evaluate(()=>scrollTo(0,0));await W(500);
 console.log(scheme,await p.evaluate(()=>{const e=document.querySelector('#newchat');if(!e)return 'none';const r=e.getBoundingClientRect(),cs=getComputedStyle(e);const h=document.querySelector('.coach-top h1').getBoundingClientRect();return JSON.stringify({r:[r.left,r.top,r.width,r.height],bg:cs.backgroundColor,bd:cs.border,sh:cs.boxShadow,h1:[h.top,h.height],vw:innerWidth})}));
 await p.screenshot({path:`${OUT}/${V}-${scheme}.png`});
 await p.screenshot({path:`${OUT}/${V}-${scheme}-top.png`,clip:{x:0,y:40,width:393,height:160}});
 await c.close();}
await b.close();console.log('done');})();
