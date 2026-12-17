const {chromium}=require('playwright');const fs=require('fs');const OUT='fields';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 if(v==='before') await p.route('**/app.css',async r=>{const res=await r.fetch();let t=await res.text();const i=t.indexOf('/* 53 (Design, Dec 17');if(i>0)t=t.slice(0,i);await r.fulfill({response:res,body:t});});
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(800);
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.click('#skip');await W(1800);
 const shot=async n=>{await W(500);await p.screenshot({path:`${OUT}/${n}-${scheme}-${v}.png`});};
 const closeSheet=async()=>{await p.keyboard.press('Escape').catch(()=>{});await p.evaluate(()=>document.querySelector('#sheet [data-close]')?.click());await W(700);};
 // 1 search
 await p.click('#fab-log');await W(700);await p.evaluate(()=>document.querySelector('#sheet #find').click());await W(800);
 await p.fill('#fq','fairlife core');await p.focus('#fq');await shot('1-search');await closeSheet();
 // 2 enter numbers with fold open, sugar focused
 await p.click('#fab-log');await W(700);await p.evaluate(()=>document.querySelector('#sheet #num').click());await W(800);
 await p.evaluate(()=>{const d=document.querySelector('#sheet details.extras');if(d)d.open=true;});
 const ins=await p.$$('#sheet input');console.log('inputs',ins.length);
 await p.evaluate(()=>{const s=[...document.querySelectorAll('#sheet input')];const set=(i,v)=>{if(s[i]){s[i].value=v;}};set(0,'Greek yogurt and berries');set(1,'22');set(3,'210');});
 const sug=await p.$('#sheet input[name=sugar]')||ins[ins.length-1];await sug.fill('16');await sug.focus();await shot('2-numbers');
 // save it so a meal exists
 await p.evaluate(()=>document.querySelector('#sheet button.big')?.click());await W(2500);await closeSheet();
 // 3 edit meal, time focused
 await p.evaluate(()=>document.querySelector('[data-meal]')?.click());await W(900);
 const t=await p.$('#mt');console.log('time',!!t);if(t){await t.focus();}await shot('3-editmeal');await closeSheet();
 await c.close();}
await b.close();console.log('done');})();
