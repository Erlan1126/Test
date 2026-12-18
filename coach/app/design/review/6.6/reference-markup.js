const { chromium } = require('playwright');
const ic=(n,c='i')=>`<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const CH=ic('chevron-right','i sm chev');
const tabs=(on)=>[['today','today','Today'],['coach',null,'Coach'],['progress','bars','Progress'],['settings','person','You']].map(([t,i,l])=>`<button data-tab="${t}"${t===on?' class="on" aria-current="page"':''}>${i?ic(i):'<svg class="i" style="stroke:none" aria-hidden="true"><use href="#i-sunmark"/></svg>'}${l}</button>`).join('');
const nb=s=>s.replace(/(\d+) g\b/g,'<span class="nb">$1 g</span>');
const COMPOSER0=`<div class="composer"><span>Ask your coach</span><button class="icon" aria-label="Dictate">${ic('mic')}</button></div>`;
const COMPOSER1=`<div class="composer typed"><span>Is pasta okay tonight?</span><button class="icon send" aria-label="Send">${ic('arrow-up')}</button></div>`;
const COACH0=`<div class="coach-top"><div class="presence"></div><h1>Hi Maria</h1><p>I'm your AI coach. I use your goals and the meals you log to help you choose what to eat.</p></div>
<div class="suggest"><button>${ic('utensils')}<span>Ideas for 30 g protein</span>${CH}</button><button>${ic('message')}<span>Log a meal by telling me</span>${CH}</button><button>${ic('heart')}<span>Gentle food ideas</span>${CH}</button><button>${ic('chart')}<span>How was my week?</span>${CH}</button></div><div style="height:140px"></div>`;
const TOP=`<div class="coach-top compact"><div class="presence"></div><h1>Coach</h1></div>`;
const COACH1=TOP+`<div class="chat"><span class="chat-day">Today 8:14 AM</span>
 <div class="bubble me">Had two eggs and a yogurt for breakfast</div>
 <div class="bubble ai">${nb('Nice start. Two eggs and a cup of Greek yogurt is about 32 g of protein.')}<div class="logged">${ic('check-circle')}<span>Logged: <b>about ${nb('32 g')}</b></span><button class="undo">Edit</button><button class="undo">Undo</button></div></div>
 <div class="bubble me">What can I eat tonight if I'm not hungry?</div>
 <div class="bubble ai">${nb('Try something small and cool: cottage cheese with berries (about 14 g), or a protein shake sipped slowly (about 30 g). You\'re 58 g from your goal.')}</div>
</div><div style="height:150px"></div><div class="coach-fade"></div>`;
const STATE_A=TOP+`<div class="chat"><span class="chat-day">Today 7:02 PM</span><div class="bubble me">Is pasta okay tonight?</div><div class="bubble ai typing" aria-label="Coach is thinking"><i></i><i></i><i></i></div></div><div style="height:150px"></div>`;
const STATE_B=TOP+`<div class="chat"><span class="chat-day">Today 7:02 PM</span><div class="bubble me">Is pasta okay tonight?</div>
<div class="bubble ai note"><b>I couldn't reach your coach</b>Check your connection and try again.<br><button class="retry">Try again</button></div>
<div class="bubble ai note"><b>That's today's coach chats</b>You can still log meals any way you like. Chats come back at midnight.</div>
<div class="bubble ai note"><b>You're offline</b>I'll answer when you're back. Anything you log is saved on this phone.</div></div><div style="height:150px"></div>`;
const row=(i,t,v='')=>`<button><span class="ico">${ic(i)}</span><span class="grow1">${t}</span>${v?`<span class="val">${v}</span>`:''}${CH}</button>`;
const ln=(i,t,v='')=>`<button class="line">${ic(i)}<span class="grow1">${t}</span>${v?`<span class="val">${v}</span>`:''}${CH}</button>`;
const sc=t=>`<span>${t}</span>`;
const YOU=`<h1>You</h1>
<section class="you-hero"><div class="who"><b>Maria</b><span>Zepbound, every Monday</span></div>
<div class="stats"><div><b>110 g</b><small>protein a day</small></div><div><b>170 lb</b><small>goal weight</small></div><div><b>Day 38</b><small>on your plan</small></div></div>
<button class="edit">Edit plan</button></section>
<section class="y-card"><div class="y-head"><div class="presence"></div><b>What your coach uses</b><button class="act">Edit</button></div>
<div class="tags">${sc('Likes Greek yogurt')}${sc('Likes salmon')}${sc('Skips pork')}${sc('+2 more')}</div>
${ln('file','Monday notes','Dec 7')}</section>
<div class="pro-strip"><div class="grow1"><b>2 free AI checks left</b><span>Pro gives you unlimited photos and coach chats.</span></div><button>See Pro</button></div>
<p class="y-label">Settings</p>
<section class="y-card" style="padding-top:var(--s1)">${ln('bell','Reminders','3 on').replace('class="line"','class="line" style="border-top:0"')}${ln('heart','Apple Health','Connected')}${ln('shield','AI and privacy')}${ln('person','Account')}${ln('message','Help and feedback')}</section>
<div class="you-foot"><svg class="wordmark" aria-label="Sately"><use href="#i-wordmark"/></svg><span>Version 6.6</span></div><div style="height:120px"></div>`;
const chip=t=>`<button class="chip"><span>${t}</span>${ic('x')}</button>`;
const BAR=(ok)=>`<div class="sheet-bar"><button class="round" aria-label="Close">${ic('x')}</button>${ok?`<button class="round ok" aria-label="Save">${ic('check')}</button>`:''}</div>`;
const PREFS=BAR(true)+`<h1>Food preferences</h1><p class="lede">Your coach uses these for meal ideas and your Monday note. Change them any time.</p>
<label>Foods you like</label><div class="chips editable">${chip('Greek yogurt')}${chip('Salmon')}${chip('Cottage cheese')}<input class="chip-input" placeholder="Add a food" style="flex:1;min-width:120px;margin:0"></div>
<label>Foods to skip</label><div class="chips editable">${chip('Pork')}${chip('Spicy food')}<input class="chip-input" placeholder="Add a food" style="flex:1;min-width:120px;margin:0"></div>
<label>Anything else</label><textarea rows="3" placeholder="I work nights, or I'm trying to eat more fish"></textarea>
<button class="danger-link">Clear all</button>`;
const QTY=BAR(false)+`<h1>Greek yogurt</h1><p class="lede">How much did you have?</p>
<div class="portions"><button>½</button><button class="on">1</button><button>1½</button><button>2</button></div>
<p class="qty-unit" style="margin:0 0 var(--s5)">1 cup (150 g) · <b>15 g protein</b></p>
<div class="actions"><button class="big">Log 15 g protein</button></div>`;
const AI=`<span class="ai-tag">${ic('sparkle')}AI</span>`;
const LOG=BAR(false)+`<h1>Log a meal</h1>
<div class="list"><button>${ic('camera')}<span class="grow1">Take a photo</span>${AI}${CH}</button>
<button>${ic('photos')}<span class="grow1">Choose from library</span>${AI}${CH}</button>
<button>${ic('message')}<span class="grow1">Describe a meal</span>${AI}${CH}</button>
<button>${ic('barcode')}<span class="grow1">Scan a barcode</span>${CH}</button>
<button>${ic('hash')}<span class="grow1">Enter numbers</span>${CH}</button></div>
<p class="muted" style="font-size:13px;margin:var(--s3) var(--s1) 0">AI gives an estimate. You can adjust any meal after.</p>`;
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light','dark']) {
    const ctx = await b.newContext({ viewport:{width:393,height:852}, deviceScaleFactor:2, colorScheme:scheme, hasTouch:true, isMobile:true });
    const p = await ctx.newPage();
    await p.goto(`http://localhost:8768/?demo`); await p.waitForTimeout(800);
    await p.click('#go-signup'); await p.waitForTimeout(600); await p.fill('#name','Maria'); await p.fill('#email','m@example.com'); await p.fill('#password','password123'); await p.click('#submit'); await p.waitForTimeout(1400);
    await p.selectOption('#medication',{index:3}).catch(()=>{}); await p.click('form#s button.big'); await p.waitForTimeout(600);
    await p.fill('#weight','212'); await p.fill('#goalWeight','170'); await p.click('form#s button.big'); await p.waitForTimeout(600); await p.click('form#s button.big'); await p.waitForTimeout(1200);
    await p.click('#skip'); await p.waitForTimeout(1100);
    const sheet=async(html,name)=>{ await p.evaluate((html)=>{const s=document.getElementById('sheet'); s.innerHTML=`<div class="panel" role="dialog">${html}</div>`; s.hidden=false;},html); await p.waitForTimeout(400); await p.screenshot({path:`shots/r2-${name}-${scheme}.png`}); };
    await p.evaluate((t)=>{document.getElementById('tabs').innerHTML=t;},tabs('today'));
    await sheet(LOG,'log'); await sheet(QTY,'qty');
    const put=async(html,name,on)=>{ await p.evaluate(([html,t])=>{const s=document.getElementById('sheet'); s.hidden=true; s.innerHTML=''; document.getElementById('screen').innerHTML=html; window.scrollTo(0,0); document.getElementById('tabs').innerHTML=t;},[html,tabs(on)]); await p.waitForTimeout(300); await p.screenshot({path:`shots/r2-${name}-${scheme}.png`}); };
    await put(COACH0+COMPOSER0,'coach0','coach');
    await put(COACH1+COMPOSER1,'coach1','coach');
    await put(STATE_A+COMPOSER0,'stateA','coach');
    await put(STATE_B+COMPOSER0,'stateB','coach');
    await put(YOU,'you','settings'); await p.evaluate(()=>window.scrollTo(0,99999)); await p.waitForTimeout(300); await p.screenshot({path:`shots/r2-youb-${scheme}.png`}); await p.evaluate(()=>window.scrollTo(0,0));
    await sheet(PREFS,'prefs');
    await ctx.close();
  }
  await b.close();
})();
