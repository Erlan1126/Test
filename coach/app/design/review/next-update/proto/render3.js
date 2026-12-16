const {chromium}=require('playwright');const ONLY=process.env.ONLY;const OUT=process.argv[2]||'tabs';require('fs').mkdirSync(OUT,{recursive:true});
const S=[];for(const scheme of ['light','dark'])for(const v of ['before','after']){
 for(const t of ['today','coach','chat','progress','progress-low','you','you-low','progress-full','you-full']) S.push({n:`${t}-${v}-${scheme}`,t,v,scheme});
 for(const t of ['sheet-weigh','sheet-log','sheet-shot','sheet-doctor','sheet-report','sheet-remind']) S.push({n:`${t}-${v}-${scheme}`,t,v,scheme});}
(async()=>{const b=await chromium.launch();
for(const s of S){if(ONLY&&!new RegExp(ONLY).test(s.n))continue;
 const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,colorScheme:s.scheme,timezoneId:'America/New_York',reducedMotion:'reduce'});
 const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>console.log('ERR',s.n,e.message));
 await p.clock.setFixedTime(new Date('2026-12-14T12:35:00-05:00'));
 await p.addInitScript(()=>{localStorage.setItem('introSeen','1');document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent=':root{--safe-top:59px!important;--safe-bottom:34px!important}';document.head.appendChild(st);});});
 await p.goto('http://localhost:8769/?demo');await W(600);await p.click('#go-signup');await W(250);await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1000);
 await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(250);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(250);await p.click('form#s button.big');await W(900);await p.click('#skip').catch(()=>{});await W(1300);
 await p.evaluate(()=>{const s=document.getElementById('sheet'); if(s){s.hidden=true;s.innerHTML='';} document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
 const sk=await p.evaluate(()=>{const cs=getComputedStyle(document.body);return {sk:[1,2,3].map(i=>cs.getPropertyValue('--sk'+i).trim()),tod:document.querySelector('.sky')?.dataset.tod}});
 const tab=s.t.startsWith('chat')||s.t==='coach'?'coach':s.t.startsWith('progress')||s.t==='sheet-weigh'||s.t==='sheet-doctor'?'Progress':s.t.startsWith('you')||s.t==='sheet-report'||s.t==='sheet-remind'?'You':null;
 if(tab){await p.evaluate(t=>{[...document.querySelectorAll('nav#tabs button')].find(b=>new RegExp(t,'i').test(b.getAttribute('aria-label')||b.textContent))?.click()},tab);await W(900);}
 if(s.t==='chat'){await p.click('.suggest button');await W(900);await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>/Allow AI/.test(b.textContent))?.click());await W(4000);}
 await p.addStyleTag({url:'/proto.css'});await p.addScriptTag({url:'/proto.js'});
 if(s.v==='after'){ if(tab) await p.evaluate(o=>window.__tab(o),{tab:tab.toLowerCase(),...sk});
   else await p.evaluate(()=>window.__proto({art:'mix',font:'b',ink:true,card:'both',sea:true,today:{explain:true}})); }
 await p.evaluate(()=>document.fonts.ready);await W(500);
 if(s.t==='sheet-weigh'){await p.click('#weigh');await W(900);}
 if(s.t==='sheet-log'){await p.click('#fab-log');await W(900);}
 if(s.t==='sheet-shot'){await p.evaluate(()=>document.querySelector('#shot,#cl-shot')?.click());await W(1200);}
 if(s.t==='sheet-doctor'){await p.evaluate(()=>[...document.querySelectorAll('#screen button')].find(b=>/doctor/i.test(b.textContent))?.click());await W(1400);}
 if(s.t==='sheet-report'){await p.click('#help');await W(900);}
 if(s.t==='sheet-remind'){await p.click('#rem');await W(900);}
 if(s.v==='after'&&/sheet-(doctor|report|remind)/.test(s.t)){await p.evaluate(k=>window.__more(k),s.t.slice(6));await W(300);await p.evaluate(()=>document.querySelector('#sheet .panel')?.scrollTo(0,0));}
 if(s.t.endsWith('-low')) await p.evaluate(()=>window.scrollTo(0,1e6));
 if(s.t.endsWith('-full')) await p.addStyleTag({content:'nav#tabs,#fab-log,.composer{visibility:hidden!important}body::after{display:none!important}'});
 await W(300);await p.screenshot({path:`${OUT}/${s.n}.png`,fullPage:s.t.endsWith('-full')});
 if(s.v==='after'&&/full/.test(s.t)){const buf=await p.screenshot({fullPage:true});const pts=await p.evaluate(()=>{const out=[];const pick=[...document.querySelectorAll('#screen td,#screen th,#screen .small,#screen small,#screen .muted,#screen .val,#screen li,#screen .line span,#screen p')].filter(e=>e.offsetParent&&e.textContent.trim());
  for(const e of pick){const r=e.getBoundingClientRect();if(r.width<4)continue;const cs=getComputedStyle(e);out.push({t:e.textContent.trim().slice(0,24),c:cs.color,x:Math.max(2,r.left-3),y:r.top+scrollY+r.height/2})}return out});
  require('fs').writeFileSync(`${OUT}/${s.n}.pts.json`,JSON.stringify(pts));require('fs').writeFileSync(`${OUT}/${s.n}.raw.png`,buf);}await c.close();}
await b.close();console.log('done');})();
