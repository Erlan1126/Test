const {chromium}=require('playwright');const fs=require('fs');const OUT='se57';fs.mkdirSync(OUT,{recursive:true});
const MARK='/* 57 (Design, Dec 17';
const ORIG=require('child_process').execSync('git -C /home/user/Test show HEAD:coach/app/www/scene.js').toString();
(async()=>{const b=await chromium.launch();
for(const [vw,vh,st,sb] of [[375,667,20,0],[393,852,59,34]])for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:vw,height:vh},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 if(v==='before'){await p.route('**/app.css',async r=>{const res=await r.fetch();let t=await res.text();const i=t.indexOf(MARK);if(i>0)t=t.slice(0,i);await r.fulfill({response:res,body:t});});
  await p.route('**/scene.js',async r=>{const res=await r.fetch();await r.fulfill({response:res,body:ORIG});});}
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(([st,sb])=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const e=document.createElement('style');e.textContent=`:root{--safe-top:${st}px!important;--safe-bottom:${sb}px!important}`;document.head.appendChild(e);});},[st,sb]);
 await p.goto('http://localhost:8771/?demo');await W(800);
 const tag=`${vw}-${scheme}-${v}`;
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(1200);
 await p.screenshot({path:`${OUT}/1-setup-${tag}.png`});
 await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.evaluate(()=>document.querySelector('#skip')?.click());await W(1800);
 await p.evaluate(()=>document.querySelector(".easy .scroller button")?.click());await W(1200);await p.evaluate(()=>document.querySelector("#sheet button.big")?.click());await W(9000);
 await p.screenshot({path:`${OUT}/2-pro-${tag}.png`});
 await c.close();}
await b.close();console.log('done');})();
