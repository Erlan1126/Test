const { chromium } = require('playwright');
const CHK='<svg class="i" aria-hidden="true"><use href="#i-check"/></svg>';
(async()=>{const b=await chromium.launch();const errs=[];
for(const scheme of ['light','dark']){
const c=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,colorScheme:scheme,timezoneId:'America/New_York',reducedMotion:'reduce',hasTouch:true,isMobile:true});
const p=await c.newPage();const W=ms=>p.waitForTimeout(ms);p.on('pageerror',e=>errs.push(scheme+':'+e.message));
const sh=async(n,full)=>{await W(400);await p.screenshot({path:`r69/${n}-${scheme}.png`,fullPage:!!full});};
const clr=()=>p.evaluate(()=>{const s=document.getElementById('sheet');if(s){s.hidden=true;s.innerHTML='';}document.querySelectorAll('[inert]').forEach(e=>e.inert=false);});
await p.clock.setFixedTime(new Date('2026-12-14T19:40:00-05:00'));
await p.goto('http://localhost:8766/?demo');await W(700);await p.click('#go-signup');await W(400);
await p.fill('#name','Maria');await p.fill('#email','m@example.com');await p.fill('#password','password123');await p.click('#submit');await W(1100);
await p.selectOption('#medication',{index:3}).catch(()=>{});await p.click('form#s button.big');await W(300);await p.fill('#weight','212');await p.fill('#goalWeight','170');await p.click('form#s button.big');await W(300);await p.click('form#s button.big');await W(1000);await p.click('#skip').catch(()=>{});await W(1200);
for(let i=0;i<3;i++){const buy=p.locator('#sheet').getByRole('button',{name:/start .*free|subscribe for/i}); if(await buy.count())break; const cont=p.locator('#sheet').getByRole('button',{name:/continue/i}); if(await cont.count()) await cont.first().click(); await W(900);}
const pw=async(limit)=>p.evaluate(({CHK,limit})=>{const pn=document.querySelector('#sheet .panel')||document.querySelector('#sheet');
 const I=n=>`<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
 pn.querySelectorAll('.mk').forEach(e=>e.remove());
 const h=pn.querySelector('h1'); h.classList.remove('center'); h.textContent='Plan your week with Sately Pro';
 pn.querySelector('h1+p.muted')?.remove(); pn.querySelector('.pro-list')?.remove();
 if(!pn.querySelector('.sheet-bar')) h.insertAdjacentHTML('beforebegin',`<div class="sheet-bar mk"><button type="button" class="round" aria-label="Close">${I('x')}</button></div>`);
 const items=['A Monday review of your past week','A meal plan for the days after your shot','A coach that remembers your preferences','Photo estimates with portion ranges'];
 h.insertAdjacentHTML('afterend',`<ul class="pro-list mk">${items.map(t=>`<li>${CHK}<span>${t}</span></li>`).join('')}</ul><p class="small muted mk" style="margin:-8px 0 16px">Includes up to 20 coach chats a day.</p>`);
 if(limit) h.insertAdjacentHTML('beforebegin','<div class="limit-why mk">You’ve used your 3 free photo estimates. You can still log this meal by typing it.<br><button class="link">Type this meal instead</button></div>');
 pn.querySelectorAll('.plan-opt').forEach(o=>{const y=/Yearly/.test(o.textContent); o.querySelector('span').innerHTML=y?'$49.99<i> / year</i>':'$9.99<i> / month</i>'; o.querySelector('small').textContent=y?'$4.17 a month':'Billed monthly'; const em=o.querySelector('em'); if(em){em.textContent='Save 58%'; o.appendChild(em);}});
 pn.querySelector('.plans').insertAdjacentHTML('afterend',`<p class="pro-free mk">${I('check')}Tracking, export and safety stay free.</p>`);
 const tls=[...pn.querySelectorAll('.timeline>div')]; if(tls[0]){tls[0].querySelector('span').textContent='Start your free trial'; const l=tls[tls.length-1]; l.querySelector('b').textContent='Dec 21'; l.querySelector('span').textContent='$49.99 a year unless you cancel at least 24 hours before.'; tls.slice(1,-1).forEach(x=>x.remove());}
 const bb=pn.querySelector('#pw-buy'); bb.textContent='Start 7 days free';
 const fp=bb.nextElementSibling; fp.textContent='Then $49.99 a year. Renews automatically.';
 if(!limit) fp.insertAdjacentHTML('afterend','<button class="ghost mk" id="pw-free">Continue free</button>');
 const leg=pn.querySelector('.legal:not(.center)'); if(leg) leg.innerHTML='Payment is charged to your Apple ID when the trial ends. Cancel in Settings, your name, Subscriptions. <a>Terms of Use</a> · <a>Privacy Policy</a><br>Sately’s coach is AI, not a medical professional.';
 pn.querySelectorAll('.legal.center').forEach(e=>e.style.display='none');
 [...pn.children].filter(e=>e.matches('[data-close]')||e.querySelector?.('[data-close]')&&!e.classList.contains('sheet-bar')).forEach(e=>e.style.display='none');
 pn.scrollTop=0;},{CHK,limit});
await pw(false); await p.setViewportSize({width:393,height:1300}); await sh('paywall-setup'); await p.setViewportSize({width:393,height:852}); await sh('paywall-setup-fold');
await pw(true); await sh('paywall-limit');
await clr(); await W(6000);
// Today: locked Monday note + shot-week plan
const today=async(locked)=>p.evaluate(({locked})=>{document.querySelectorAll('.mock69').forEach(e=>e.remove());
 const I=n=>`<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
 let note=document.querySelector('#note');
 note.classList.toggle('locked',locked); note.querySelectorAll('.note-lock,[data-see-pro]').forEach(e=>e.remove());
 if(locked){note.setAttribute('role','button'); note.querySelector('h3').insertAdjacentHTML('afterend',`<p class="note-lock"><span>Read your weekly review and plan ahead.</span>${I('chevron-right')}</p>`);}
 const ideas=[['Greek yogurt with honey, ¾ cup','16 g'],['Cottage cheese and peaches, ½ cup','14 g'],['Protein shake, 1 bottle','20 g']];
 note.insertAdjacentHTML('afterend',`<section class="card shotplan mock69${locked?' locked':''}"${locked?' role="button"':''}><span class="eyebrow">Shot week</span><h3>Day 4 of your shot week</h3>${locked?`<p class="small"><span>See meal ideas for today.</span>${I('chevron-right')}</p>`:`<p class="small">Appetite often comes back around now. Small, cool meals still help.</p><ul class="sw-ideas">${ideas.map(([a,g])=>`<li><span>${a}</span><b>${g}</b></li>`).join('')}</ul><button class="small" id="sw-ask">More meal ideas</button>`}</section>`);
 (locked?note:document.querySelector('.shotplan')).scrollIntoView({block:locked?'start':'center'}); if(locked) window.scrollBy(0,-120);},{locked});
await today(false); await sh('today-shotplan');
await today(true); await sh('today-locked');
await p.evaluate(()=>window.scrollTo(0,0));
// Food prefs locked
await p.evaluate(()=>[...document.querySelectorAll('#tabs button,nav button')].find(x=>/You/.test(x.textContent))?.click()); await W(1200);
await p.evaluate(()=>document.querySelector('#prefs')?.click()); await W(1000);
await p.evaluate(()=>{const pn=document.querySelector('#sheet .panel')||document.querySelector('#sheet');
 pn.querySelectorAll('.chip-input,#cm-clear,#cm-save,#cm-count').forEach(e=>e.style.display='none');
 const l=pn.querySelector('.lede'); l.textContent='Your saved preferences stay here, and you can remove them anytime. With Pro, you can add more and your coach uses them in meal ideas.';
 const ta=pn.querySelector('#cm-note'); ta.style.display='none'; ta.insertAdjacentHTML('afterend','<p class="cm-note-ro">I work nights</p>');
 pn.querySelector('#cm-err').insertAdjacentHTML('beforebegin','<button class="small" id="cm-pro"><svg class="i"><use href="#i-plus"/></svg>Add preferences<span class="pro-word">Pro</span></button>');});
await sh('prefs-locked');
await c.close();}
console.log('errs',errs);await b.close();})();
