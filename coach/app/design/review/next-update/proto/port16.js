const {chromium}=require('playwright');const fs=require('fs');const OUT=process.argv[2]||'p16';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'no-preference'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 const shot=n=>p.screenshot({path:`${OUT}/${n}-${scheme}.png`});
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(1200);await shot('1welcome');
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await shot('2setup');
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);
 await shot('2bremind');
 await p.click('#skip');await W(1800);
 await shot('3plan');
 await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/^Continue$/.test(b.textContent.trim()))?.click());await W(1500);
 await shot('4pro');
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});await W(1500);
 await shot('5today');
 await p.evaluate(()=>{const r=document.getElementById('screen');r.classList.add('goal-hit');});await W(850);
 await shot('6goal');await W(2500);
 await shot('7after');
 await c.close();}
await b.close();console.log('done');})();
