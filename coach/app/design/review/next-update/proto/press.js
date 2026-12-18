const {chromium}=require('playwright');const fs=require('fs');const OUT='press';fs.mkdirSync(OUT,{recursive:true});
const SC=[['today','.seg button:not([aria-pressed=true])','seg'],['today','nav#tabs button[data-tab=progress]','tab'],['today','#fab-log','cam'],
 ['coach','.suggest button','suggest'],['progress','#weigh','weigh'],['settings','.you-hero button','editplan'],['shot','.panel button.big','logshot'],['shot','.nu-doses button[aria-checked=false]','dose']];
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(600);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 if(v==='after') await p.addStyleTag({url:'/s49.css'});
 for(const [tab,sel,name] of SC){
  if(tab==='shot'){await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=today]').click());await W(900);if(!await p.$('#sheet:not([hidden]) .panel'))await p.evaluate(()=>document.querySelector('#shot,#cl-shot')?.click());await W(1200);}
  else{await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s&&!s.hidden){s.querySelector('[data-close]')?.click();}});await W(500);
   await p.evaluate(t=>document.querySelector(`nav#tabs button[data-tab=${t}]`)?.click(),tab);await W(1200);}
  const el=await p.$(sel); if(!el){console.log('missing',name);continue;}
  await el.scrollIntoViewIfNeeded();await W(300);
  const bb=await el.boundingBox();const clip={x:Math.max(0,bb.x-16),y:Math.max(0,bb.y-16),width:Math.min(393-Math.max(0,bb.x-16),bb.width+32),height:bb.height+32};
  await p.screenshot({path:`${OUT}/${name}-${scheme}-${v}-rest.png`,clip});
  await p.evaluate(s=>document.querySelector(s).classList.add('is-pressed'),sel);await W(250);
  await p.screenshot({path:`${OUT}/${name}-${scheme}-${v}-press.png`,clip});
  await p.evaluate(s=>document.querySelector(s).classList.remove('is-pressed'),sel);
 }
 if(true){await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s&&!s.hidden){s.querySelector('[data-close]')?.click();}});await W(500);
  await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=coach]').click());await W(900);
  await p.click('.suggest button');await W(900);await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Allow AI/.test(b.textContent))?.click());await W(4000);
  await p.screenshot({path:`${OUT}/coachbottom-${scheme}-${v}.png`});
  await p.focus('.composer textarea').catch(()=>{});await p.evaluate(()=>document.documentElement.classList.add('kb-coach'));await p.setViewportSize({width:393,height:520});await W(900);
  await p.screenshot({path:`${OUT}/coachkb-${scheme}-${v}.png`});}
 await c.close();}
await b.close();console.log('done');})();
