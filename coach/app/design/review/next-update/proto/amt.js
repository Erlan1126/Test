const {chromium}=require('playwright');const fs=require('fs');const OUT='amt';fs.mkdirSync(OUT,{recursive:true});
const SHIM=fs.readFileSync('/home/user/Test/coach/qa/harness/cap-shim.js','utf8');const OFF=JSON.parse(fs.readFileSync('/home/user/Test/coach/qa/fixtures/openfoodfacts.json','utf8'));
const MARK=process.argv[2]||'/* 54 (Design, Dec 17';
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 if(v==='before') await p.route('**/app.css',async r=>{const res=await r.fetch();let t=await res.text();const i=t.indexOf(MARK);if(i>0)t=t.slice(0,i);await r.fulfill({response:res,body:t});});
 await p.route(/openfoodfacts\.org/,async r=>{const m=r.request().url().match(/product\/(\d+)/);const d=OFF[m&&m[1]]||{status:0};await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(d)});});
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{window.__qaInit={barcode:'0041196910759'};localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});

 await p.goto('http://localhost:8771/?demo');await W(900);
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.evaluate(()=>document.querySelector('#skip')?.click());await W(1800);
 const shot=async n=>{await W(600);await p.screenshot({path:`${OUT}/${n}-${scheme}-${v}.png`});};
 await p.click('#fab-log');await W(700);await p.evaluate(()=>document.querySelector('#sheet #bar').click());await W(1800);
 // switch to grams if possible
 await p.evaluate(()=>{const g=[...document.querySelectorAll('#sheet .seg.units button')].find(b=>/^(g|ml)$/.test(b.textContent.trim()));g?.click();});await W(500);
 await shot('1-product');
 await p.evaluate(()=>document.querySelector('#sheet #log')?.click());await W(2500);await p.keyboard.press('Escape').catch(()=>{});await W(600);
 const ids=await p.evaluate(()=>[...document.querySelectorAll('[data-meal]')].map(e=>e.textContent.trim().slice(0,30)));console.log(scheme,v,ids);
 let found=false;const n=await p.evaluate(()=>document.querySelectorAll('[data-meal]').length);
 for(let i=0;i<n&&!found;i++){await p.evaluate(i=>document.querySelectorAll('[data-meal]')[i].click(),i);await W(800);found=await p.evaluate(()=>!!document.querySelector('#sheet .edit-amount'));if(!found){await p.evaluate(()=>document.querySelector('#sheet [data-close]')?.click());await p.keyboard.press('Escape').catch(()=>{});await W(600);}}
 console.log('amount',found);
 await shot('2-editamount');await p.evaluate(()=>document.querySelector('#sheet [data-close]')?.click());await p.keyboard.press('Escape').catch(()=>{});await W(700);
 await p.evaluate(()=>{const e=[...document.querySelectorAll('[data-meal]')].find(e=>!/Shake/i.test(e.textContent));e?.click();});await W(900);
 console.log('portion2?',await p.evaluate(()=>!!document.querySelector('#sheet .seg.portion')));
 await p.evaluate(()=>{const b=document.querySelector('#sheet .seg.portion button[data-k="1.5"]');b?.click();});await W(400);
 await shot('3-portion');
 await c.close();}
await b.close();console.log('done');})();
