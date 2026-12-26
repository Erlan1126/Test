const {chromium}=require('playwright');const fs=require('fs');const OUT='clong';fs.mkdirSync(OUT,{recursive:true});
const MSGS=['What should I eat for lunch today?','I feel full fast after my shot, is that normal?','Give me a high protein snack under 200 calories','How much water should I drink on shot day?','Can I have coffee in the morning?'];
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8771/?demo');await W(600);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 await p.evaluate(()=>document.querySelector('nav#tabs button[data-tab=coach]').click());await W(900);
 await p.click('.suggest button');await W(900);await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Allow AI/.test(b.textContent))?.click());await W(4000);
 for(const m of MSGS){await p.fill('.composer textarea',m);await p.click('.composer .send').catch(e=>console.log('send',e.message));await W(3500);}
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await W(800);
 console.log(scheme,'bubbles',await p.$$eval('.chat .msg, .chat > *',e=>e.length).catch(()=>'?'),'scrollH',await p.evaluate(()=>document.body.scrollHeight));
 await p.screenshot({path:`${OUT}/long-${scheme}.png`});
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight-1300));await W(600);
 await p.screenshot({path:`${OUT}/mid-${scheme}.png`});
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await W(400);
 await p.focus('.composer textarea').catch(()=>{});await p.evaluate(()=>document.documentElement.classList.add('kb-coach'));await p.setViewportSize({width:393,height:520});await W(900);
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await W(500);
 await p.screenshot({path:`${OUT}/kb-${scheme}.png`});
 const r=await p.evaluate(()=>{const e=document.querySelector('.composer');const b=e.getBoundingClientRect();return [b.top,b.bottom,innerHeight]});console.log('composer kb',r);
 await c.close();}
await b.close();console.log('done');})();
