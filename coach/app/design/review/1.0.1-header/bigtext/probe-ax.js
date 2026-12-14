const { chromium } = require('playwright');const OUT=process.argv[2]||'pol/ax';require('fs').mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();
for(const fs of [40,53]){
const c=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:1,timezoneId:'America/New_York',reducedMotion:'reduce'});
const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);
await p.clock.setFixedTime(new Date(`2026-12-14T12:35:00-05:00`));
await p.goto('http://localhost:8769/?demo');await W(700);await p.click('#go-signup');await W(300);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1100);
await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(300);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(300);await p.click('form#s button.big');await W(1000);await p.click('#skip').catch(()=>{});await W(1400);
await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
await p.evaluate(fs=>{document.documentElement.style.fontSize=fs+'px';document.documentElement.setAttribute('data-big-type','');},fs);await W(500);
for(const tab of ['Today','Coach','Progress','You']){
 await p.evaluate(t=>{[...document.querySelectorAll('nav#tabs button')].find(b=>new RegExp(t).test(b.getAttribute('aria-label')||b.textContent))?.click()},tab);await W(700);
 await p.evaluate(fs=>{document.documentElement.style.fontSize=fs+'px';document.documentElement.setAttribute('data-big-type','');},fs);await W(300);
 const off=await p.evaluate(()=>{const r=[];const sel=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className=='string'?'.'+e.className.trim().split(/\s+/).join('.'):'');
  document.querySelectorAll('main *').forEach(e=>{const b=e.getBoundingClientRect();if(b.width&&b.right>window.innerWidth+1&&!e.closest('nav#tabs')){const par=e.parentElement;if(!(par.getBoundingClientRect().right>window.innerWidth+1))r.push(sel(par)+' > '+sel(e)+' +'+Math.round(b.right-innerWidth)+' "'+(e.textContent||'').trim().slice(0,30)+'"')}});return r.slice(0,12)});
 console.log(fs,tab,JSON.stringify(off));
 await p.screenshot({path:`${OUT}/ax${fs}-${tab}.png`});}
await c.close();}
await b.close();})();
