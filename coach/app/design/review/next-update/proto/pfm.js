const {chromium}=require('playwright');const fs=require('fs');const OUT='pfm';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:20px!important;--safe-bottom:0px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(800);
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.click('#skip');await W(1800);
 await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Not now/.test(b.textContent))?.click());await W(1500);await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Continue free|Not now/.test(b.textContent))?.click());await W(1200);
 if(v==='before') await p.addStyleTag({content:'html.sea-on .panel .pw-cta::before,html.tab-art .panel .pw-cta::before{display:none!important}html.sea-on .panel .pw-cta,html.tab-art .panel .pw-cta{box-shadow:0 -1px 0 color-mix(in srgb,var(--ink) 10%,transparent)!important}'});
 await p.evaluate(()=>document.querySelector(".easy .scroller button").click());await W(1200);await p.evaluate(()=>document.querySelector("#sheet button.big")?.click());await W(9000);console.log(await p.evaluate(()=>!!document.querySelector("#sheet:not([hidden]) .pw-cta")));
 await p.screenshot({path:`${OUT}/${scheme}-${v}.png`});
 await c.close();}
await b.close();console.log('done');})();
