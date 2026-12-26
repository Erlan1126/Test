const {chromium}=require('playwright');const fs=require('fs');const OUT='g2';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'no-preference'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 const shot=n=>p.screenshot({path:`${OUT}/${n}-${scheme}.png`});
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(1000);
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1500);
 await shot('s1');
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);
 await shot('s4');
 await p.click('#skip');await W(1800);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=coach]').click());await W(900);
 await p.click('.suggest button');await W(900);await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Allow AI/.test(b.textContent))?.click());await W(3500);
 for(const m of ['I had 2 eggs and Greek yogurt','I made salmon for dinner']){await p.fill('.composer textarea',m);await p.click('.composer .send');await W(3500);}
 await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=today]').click());await W(2500);
 console.log(scheme,await p.evaluate(()=>document.querySelector('.ring, .nu-ring, svg')?.closest('section,div')?.innerText?.slice(0,40)));
 await p.evaluate(()=>window.scrollTo(0,0));await W(1200);
 await shot('g0');
 await p.evaluate(()=>document.getElementById('screen').classList.add('goal-hit'));await W(840);
 await shot('g1');
 await c.close();}
await b.close();console.log('done');})();
