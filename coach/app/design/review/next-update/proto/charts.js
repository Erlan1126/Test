const {chromium}=require('playwright');const fs=require('fs');const OUT='charts';fs.mkdirSync(OUT,{recursive:true});
const MARK='/* 56 (Design, Dec 17';
const ORIG=require('child_process').execSync('git -C /home/user/Test show HEAD:coach/app/www/app.js').toString();
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 if(v==='before'){await p.route('**/app.css',async r=>{const res=await r.fetch();let t=await res.text();const i=t.indexOf(MARK);if(i>0)t=t.slice(0,i);await r.fulfill({response:res,body:t});});
  await p.route('**/app.js',async r=>{const res=await r.fetch();await r.fulfill({response:res,body:ORIG});});}
 await p.clock.setFixedTime(new Date('2026-12-14T21:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(900);
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.evaluate(()=>document.querySelector('#skip')?.click());await W(1800);
 await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Not now|Continue free/.test(b.textContent))?.click());await W(600);
 await p.evaluate(()=>[...document.querySelectorAll('nav#tabs button')].find(b=>/Progress/.test(b.textContent))?.click());await W(1500);
 const ids=await p.evaluate(()=>({grid:!!document.querySelector('.grid28'),bars:!!document.querySelector('.bars'),chart:!!document.querySelector('svg.chart')}));console.log(scheme,v,JSON.stringify(ids));
 for(const [sel,n] of [['.grid28','1-heat'],['.bars','2-bars'],['svg.chart[aria-label^=Estimated]','3-level']]){
  const el=await p.$(sel);if(!el)continue;const card=await el.evaluateHandle(e=>e.closest('.card')||e);await card.evaluate(e=>e.scrollIntoView({block:'center'}));await W(500);
  await card.screenshot({path:`${OUT}/${n}-${scheme}-${v}.png`});}
 await c.close();}
await b.close();console.log('done');})();
