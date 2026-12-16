// PREVIEW ONLY: batch 2 of the next-update prototypes (dose, level curve, meal idea, Pro after first meal, shorter setup).
const { chromium } = require('playwright');const OUT=process.argv[2]||'out';require('fs').mkdirSync(OUT,{recursive:true});
const S=[];const ONLY=process.env.ONLY;
for(const scheme of ['light','dark']){
  S.push({n:`setup-before-${scheme}`,stop:'setup4'}); S.push({n:`setup-after-${scheme}`,stop:'setup4',p2:{setupShort:true}});
  S.push({n:`pro-before-${scheme}`,stop:'plan'}); S.push({n:`pro-after-${scheme}`,stop:'plan',p2:{pro:true}}); S.push({n:`pro-after-bottom-${scheme}`,stop:'plan',p2:{pro:true},panelBottom:true});
  S.push({n:`shot-before-${scheme}`,shot:true}); S.push({n:`shot-after-${scheme}`,shot:true,p2:{shot:true}}); S.push({n:`shot-after-bottom-${scheme}`,shot:true,p2:{shot:true},panelBottom:true});
  S.push({n:`curve-before-progress-${scheme}`,tab:'Progress',scrollText:'Your shot cycle',orig:true});
  S.push({n:`curve-after-today-${scheme}`,today:{},p2:{curve:true},scrollTo:'.proto-level'});
  S.push({n:`idea-after-today-${scheme}`,today:{},p2:{idea:true},scrollTo:'.proto-check'});
  S.push({n:`source-after-today-${scheme}`,today:{},p2:{source:true},scrollTo:'.proto-src'});
  for(const s of S.slice(-12)) s.scheme=scheme;
}
(async()=>{const b=await chromium.launch();
for(const s of S){if(ONLY&&!new RegExp(ONLY).test(s.n))continue;
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,colorScheme:s.scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8769/?demo');await W(600);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);
 const after=s.orig||s.n.includes('-before')?false:true;
 const style=async()=>{await p.addStyleTag({url:'/proto.css'});await p.addScriptTag({url:'/proto.js'});if(after)await p.evaluate(()=>document.documentElement.classList.add('font-b'));};
 if(s.stop!=='setup4'){
  await p.click('#skip').catch(()=>{});await W(1300);
  if(s.stop!=='plan') await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
  if(s.tab){await p.evaluate(t=>{[...document.querySelectorAll('nav#tabs button')].find(b=>new RegExp(t,'i').test(b.getAttribute('aria-label')||b.textContent))?.click()},s.tab);await W(1200);}
  if(s.shot){await p.click('#shot');await W(700);}
 }
 await style();
 if(s.today) await p.evaluate(o=>window.__proto({today:o}),s.today);
 if(s.p2) await p.evaluate(o=>window.__proto2(o),s.p2);
 await p.evaluate(()=>document.fonts.ready);await W(500);
 if(s.scrollTo) await p.evaluate(q=>{const e=document.querySelector(q);if(e)window.scrollTo(0,e.getBoundingClientRect().top+scrollY-120)},s.scrollTo);
 if(s.scrollText) await p.evaluate(t=>{const e=[...document.querySelectorAll('b')].find(x=>x.textContent.trim()===t);if(e)window.scrollTo(0,e.getBoundingClientRect().top+scrollY-140)},s.scrollText);
 if(s.panelBottom) await p.evaluate(()=>{const e=document.querySelector('#sheet .panel');if(e)e.scrollTop=e.scrollHeight;});
 await W(350);await p.screenshot({path:`${OUT}/${s.n}.png`});await c.close();}
await b.close();console.log(S.length);})();
