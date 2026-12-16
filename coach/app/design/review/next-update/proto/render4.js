const {chromium}=require('playwright');const ONLY=process.env.ONLY;const OUT=process.argv[2]||'pol4';require('fs').mkdirSync(OUT,{recursive:true});
const SK={light:null,dark:null};
const S=[];for(const scheme of ['light','dark'])for(const v of ['before','after']) for(const t of ['welcome','setup','plan','pro','described','photo','barcode']) S.push({n:`${t}-${v}-${scheme}`,t,v,scheme});
if(process.env.REVIEW) {S.length=0; for(const v of ['before','after']) S.push({n:`pro-review-${v}`,t:'pro',v,scheme:'light',review:1});}
const PROD={status:1,product:{product_name:'Greek Yogurt, Plain Nonfat',brands:'Fage',serving_size:'170 g',serving_quantity:170,nutriments:{proteins_100g:10.3,fiber_100g:0,'energy-kcal_100g':54,fat_100g:0.2,carbohydrates_100g:3.6,sugars_100g:3.2,sodium_100g:0.036}}};
(async()=>{const b=await chromium.launch();
for(const s of S){if(ONLY&&!new RegExp(ONLY).test(s.n))continue;
 const vp=s.review?{width:440,height:956}:{width:393,height:852};
 const c=await b.newContext({viewport:vp,deviceScaleFactor:s.review?3:2,colorScheme:s.scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',s.n,e.message));
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.route('**/world.openfoodfacts.org/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(s.t==='barcode'?PROD:{status:0})}));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8769/?demo');await W(800);
 const sk=s.scheme==='light'?{sk:['#93C2E6','#BCD8EE','#E4EEF4'],tod:'day'}:null;
 const inject=async()=>{await p.addStyleTag({url:'/proto.css'});await p.addScriptTag({url:'/proto.js'});};
 const fin=async()=>{await p.evaluate(()=>document.fonts.ready);await W(500);await p.screenshot({path:`${OUT}/${s.n}.png`});await c.close();};
 const skyOf=async()=>p.evaluate(()=>{const cs=getComputedStyle(document.body);return {sk:[1,2,3].map(i=>cs.getPropertyValue('--sk'+i).trim()),tod:'day'}});
 // sky colours: take them from the real Today of the same scheme, cached
 if(!SK[s.scheme]){const c2=await b.newContext({viewport:{width:393,height:852},colorScheme:s.scheme,timezoneId:'America/New_York'});const q=await c2.newPage();await q.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));await q.addInitScript(()=>localStorage.setItem('introSeen','1'));
   await q.goto('http://localhost:8769/?demo');await q.waitForTimeout(600);await q.click('#go-signup');await q.fill('#name','Maria');await q.fill('#email','m@example.com');await q.fill('#password','password123');await q.click('#submit');await q.waitForTimeout(1000);
   await q.selectOption('#medication',{index:3}).catch(()=>{});await q.click('form#s button.big');await q.waitForTimeout(250);await q.fill('#weight','212');await q.fill('#goalWeight','170');await q.click('form#s button.big');await q.waitForTimeout(250);await q.click('form#s button.big');await q.waitForTimeout(900);await q.click('#skip').catch(()=>{});await q.waitForTimeout(1300);
   SK[s.scheme]=await q.evaluate(()=>{const cs=getComputedStyle(document.body);return {sk:[1,2,3].map(i=>cs.getPropertyValue('--sk'+i).trim()),tod:document.querySelector('.sky')?.dataset.tod}});await c2.close();}
 const scene=async(tab)=>{await inject();if(s.v==='after')await p.evaluate(o=>window.__tab(o),{tab,...SK[s.scheme]});};
 if(s.t==='welcome'){await scene('welcome');await fin();continue;}
 await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 if(s.t==='setup'){await scene('setup');await fin();continue;}
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);
 if(s.t==='plan'||s.t==='pro'){await p.click('#allow').catch(()=>{});await W(1500);}
 if(s.t==='plan'||s.t==='pro'){ if(s.t==='pro'){await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/^Continue$/.test(b.textContent.trim()))?.click());await W(900);}
   await inject();if(s.v==='after')await p.evaluate(()=>window.__proto({art:'mix',font:'b',ink:true,card:'both',sea:true,today:{explain:true}}));await W(300);await fin();continue;}
 await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 await inject(); if(s.v==='after') await p.evaluate(()=>window.__proto({art:'mix',font:'b',ink:true,card:'both',sea:true,today:{explain:true}}));
 await W(300);
 const sheet=()=>p.locator('#sheet');
 await p.click('#fab-log');await W(700);
 if(s.t==='barcode'){await sheet().getByRole('button',{name:/scan a barcode/i}).click();await W(1500);}
 else {await sheet().getByRole('button',{name:/scan a barcode/i}).click();await W(1500);await sheet().getByRole('button',{name:/describe it instead/i}).click();await W(900);
   const a=sheet().getByRole('button',{name:/allow ai/i});if(await a.count()){await a.click();await W(900);}
   await sheet().getByRole('textbox').fill('grilled salmon with rice and broccoli');await sheet().getByRole('button',{name:/check it/i}).click();await W(2600);}
 if(s.v==='after') await p.evaluate(k=>window.__food&&window.__food(k),s.t);
 await p.evaluate(()=>document.querySelector('#sheet .panel')?.scrollTo(0,0));
 await fin();}
await b.close();console.log('done');})();
