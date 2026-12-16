const {chromium}=require('playwright');const OUT='motion';
(async()=>{const b=await chromium.launch();
for(const scheme of ['light','dark']){
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'no-preference'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',e.message));
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8769/?demo');await W(600);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 await p.addStyleTag({url:'/proto.css'});await p.addScriptTag({url:'/proto.js'});
 await p.evaluate(()=>window.__proto({art:'mix',font:'b',ink:true,card:'both',sea:true,today:{explain:true}}));await p.evaluate(()=>document.fonts.ready);await W(1200);
 const clip={x:0,y:0,width:393,height:620};
 const at=async(t,filter)=>p.evaluate(([t,f])=>{document.getAnimations().forEach(a=>{const n=a.animationName||'';if(f&&!new RegExp(f).test(n)){a.pause();a.currentTime=0;return;}a.pause();a.currentTime=t*1000;});},[t,filter]);
 // living loop frames + video
 for(const [i,t] of [[0,0],[1,4],[2,8],[3,12]].entries()){await at(t[1],'pr-(drift|breathe|glint|rip)');await W(80);await p.screenshot({path:`${OUT}/live-${scheme}-${i}.png`,clip});}
 for(let f=0;f<120;f++){await at(f/12*1.6,'pr-(drift|breathe|glint|rip)');await p.screenshot({path:`${OUT}/v-${scheme}-${String(f).padStart(3,'0')}.png`,clip});}
 // goal hit
 await at(0,'pr-(drift|breathe|glint|rip)');await p.evaluate(()=>document.getElementById('screen').classList.add('goal-hit'));await W(100);
 for(const [i,t] of [0,0.5,0.9,1.4,2.4].entries()){await at(t,'pr-(warm|flare|spark)');await W(80);await p.screenshot({path:`${OUT}/goal-${scheme}-${i}.png`,clip});}
 await c.close();}
await b.close();console.log('done');})();
