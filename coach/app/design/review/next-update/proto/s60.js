const {chromium}=require('playwright');const fs=require('fs');const OUT='s60';fs.mkdirSync(OUT,{recursive:true});
const MARK='/* 60 (Design, Dec 18';const cp=require('child_process');
const OHTML=cp.execSync('git -C /home/user/Test show HEAD:coach/app/www/index.html').toString();
const N=['Fairlife Milk, Ultra-Filtered','Fairlife Whole Ultra-Filtered Milk','Fairlife Yogurt, Ultra-Filtered, Peach','Fairlife Fat Free Ultra-Filtered Milk','Fairlife Whole Ultra-Filtered Milk - 52 Ounce','Fairlife Lactose-Free 2% Milk - 52 Fl Oz','Fairlife Chocolate Milk','Fairlife Core Power Vanilla'];
const PRODS=N.map((n,i)=>({code:String(i+1),product_name:n,brands:'Fairlife',serving_size:'1 serving (240 g)',serving_quantity:240,nutriments:{proteins_serving:13,fiber_serving:0,'energy-kcal_serving':150}}));
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark'])for(const v of ['before','after']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 if(v==='before'){await p.route('**/app.css',async r=>{const res=await r.fetch();let t=await res.text();const i=t.indexOf(MARK);if(i>0)t=t.slice(0,i);await r.fulfill({response:res,body:t});});
  await p.route(u=>/localhost:8771\/(\?demo|index\.html)?$/.test(u.href)||u.pathname==='/',async r=>{await r.fulfill({contentType:'text/html',body:OHTML});});}
 await p.route('**/demo.js',async r=>{const res=await r.fetch();let t=await res.text();t=t.replace('if (route === "/prefs")','if (route === "/food/search") return { products: '+JSON.stringify(PRODS)+' };\n    if (route === "/prefs")');await r.fulfill({response:res,body:t});});
 await p.clock.setFixedTime(new Date('2026-12-14T21:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(900);
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1200);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(400);
 await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(1500);await p.evaluate(()=>document.querySelector('#skip')?.click());await W(1800);
 await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Not now|Continue free/.test(b.textContent))?.click());await W(800);
 const tb=await p.evaluate(()=>{const r=document.querySelector('#tabs').getBoundingClientRect();return {x:0,y:r.top-10,width:innerWidth,height:r.height+20}});
 console.log(scheme,v,'night',await p.evaluate(()=>document.documentElement.hasAttribute('data-night')),await p.evaluate(()=>document.querySelector('#tabs [data-tab=coach] .night-only use').getAttribute('href')));
 await p.screenshot({path:`${OUT}/tabs-${scheme}-${v}.png`,clip:tb});
 await p.evaluate(()=>document.querySelector('#tabs [data-tab=coach]').click());await W(1200);
 await p.screenshot({path:`${OUT}/tabs-coach-${scheme}-${v}.png`,clip:tb});
 await p.evaluate(()=>document.querySelector('#tabs [data-tab=today]').click());await W(1200);
 await p.click('#fab-log');await W(700);await p.evaluate(()=>document.querySelector('#sheet #find').click());await W(800);
 await p.fill('#fq','fairlife');await W(1500);
 await p.evaluate(()=>{const r=document.documentElement;r.dataset.kb='';r.style.setProperty('--kb-h','336px');});await W(700);
 console.log(' panel',await p.evaluate(()=>{const r=document.querySelector('#sheet .panel').getBoundingClientRect();return [r.top,r.bottom]}));
 await p.screenshot({path:`${OUT}/search-${scheme}-${v}.png`});
 await c.close();}
await b.close();console.log('done');})();
