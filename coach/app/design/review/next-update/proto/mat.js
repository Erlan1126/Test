const {chromium}=require('playwright');const fs=require('fs');const OUT='mat';fs.mkdirSync(OUT,{recursive:true});
const MARK='/* 55 (Design, Dec 17';
const PRODS=[{code:'1',product_name:'Core Power Elite Chocolate',brands:'Fairlife',serving_size:'1 bottle (414 ml)',serving_quantity:414,nutriments:{proteins_serving:42,fiber_serving:1,'energy-kcal_serving':230}},
 {code:'2',product_name:'Core Power Vanilla',brands:'Fairlife',serving_size:'1 bottle (414 ml)',serving_quantity:414,nutriments:{proteins_serving:26,fiber_serving:0,'energy-kcal_serving':170}},
 {code:'3',product_name:'Nutrition Plan Chocolate',brands:'Fairlife',serving_size:'1 bottle (340 ml)',serving_quantity:340,nutriments:{proteins_serving:30,fiber_serving:1,'energy-kcal_serving':150}}];
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 if(v==='before') await p.route('**/app.css',async r=>{const res=await r.fetch();let t=await res.text();const i=t.indexOf(MARK);if(i>0)t=t.slice(0,i);await r.fulfill({response:res,body:t});});
 await p.route('**/demo.js',async r=>{const res=await r.fetch();let t=await res.text();t=t.replace('if (route === "/prefs")','if (route === "/food/search") return { products: '+JSON.stringify(PRODS)+' };\n    if (route === "/prefs")');await r.fulfill({response:res,body:t});});
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(900);
 const shot=async n=>{await W(600);await p.screenshot({path:`${OUT}/${n}-${scheme}-${v}.png`});};
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(400);
 await shot('0-setup-weight');
 await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.evaluate(()=>document.querySelector('#skip')?.click());await W(1800);
 // Pro week sheet after first meal
 await p.evaluate(()=>document.querySelector(".easy .scroller button")?.click());await W(1200);await p.evaluate(()=>document.querySelector("#sheet button.big")?.click());await W(9000);
 console.log('pro',await p.evaluate(()=>!!document.querySelector('#sheet:not([hidden]) .nu-week')));await shot('1-pro-week');
 await p.evaluate(()=>document.querySelector('#sheet [data-close]')?.click());await p.keyboard.press('Escape').catch(()=>{});await W(800);
 await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Not now|Continue free/.test(b.textContent))?.click());await W(800);
 // search
 await p.click('#fab-log');await W(700);await p.evaluate(()=>document.querySelector('#sheet #find').click());await W(800);
 await p.fill('#fq','fairlife core');await W(1500);await p.evaluate(()=>document.activeElement.blur());await shot('2-search');
 await p.evaluate(()=>document.querySelector('#sheet [data-close]')?.click());await p.keyboard.press('Escape').catch(()=>{});await W(800);
 // units
 await p.evaluate(()=>document.querySelector('nav#tabs button:last-child, #tabs [data-tab=you]')?.click());await W(1200);
 await p.evaluate(()=>document.querySelector('#units')?.click());await W(1000);
 console.log('units',await p.evaluate(()=>!!document.querySelector('#sheet .units-set')));await shot('3-units');
 await c.close();}
await b.close();console.log('done');})();
