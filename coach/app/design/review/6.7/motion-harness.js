// Records the Sately 6.7 motion preview on the real app (demo mode). Harness helpers stand in for the app.js hooks of spec 17.
const { chromium } = require('playwright'); const fs=require('fs');
const scheme=process.argv[2]||'light', rm=process.argv[3]==='rm';
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,colorScheme:scheme,reducedMotion:rm?'reduce':'no-preference',hasTouch:true,isMobile:true});
  const p=await ctx.newPage(); const cdp=await ctx.newCDPSession(p); const frames=[]; const dir=`vid/fr-${scheme}${rm?'-rm':''}`; fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true});
  cdp.on('Page.screencastFrame',async f=>{frames.push(f.metadata.timestamp); fs.writeFileSync(`${dir}/${String(frames.length).padStart(5,'0')}.jpg`,Buffer.from(f.data,'base64')); cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
  let t0=Date.now(); const marks=[]; const mark=s=>marks.push([((Date.now()-t0)/1000).toFixed(2),s]);
  const W=ms=>p.waitForTimeout(ms);
  await p.goto('http://localhost:8766/?demo'); await W(800);
  await p.click('#go-signup'); await W(500); await p.fill('#name','Maria'); await p.fill('#email','m@example.com'); await p.fill('#password','password123'); await p.click('#submit'); await W(1300);
  await p.selectOption('#medication',{index:3}).catch(()=>{}); await p.click('form#s button.big'); await W(500);
  await p.fill('#weight','212'); await p.fill('#goalWeight','170'); await p.click('form#s button.big'); await W(500); await p.click('form#s button.big'); await W(1100);
  await p.click('#skip'); await W(900);
  await p.evaluate(()=>{const s=document.getElementById('sheet'); s.hidden=true; s.innerHTML=''; document.querySelectorAll('[inert]').forEach(e=>e.inert=false); document.querySelector('.meet')?.remove(); new MutationObserver(()=>{document.querySelector('.meet')?.remove(); const sp=document.querySelector('#toast span'); if(sp&&/Protein shake:/.test(sp.textContent)) sp.textContent='Protein shake · +45 g';}).observe(document.body,{childList:true,subtree:true});});
  // helpers
  await p.evaluate(()=>{
    window.H={
      enter(){const s=document.getElementById('screen'); s.classList.remove('enter'); void s.offsetWidth; s.classList.add('enter'); setTimeout(()=>s.classList.remove('enter'),900);},
      delta(g){const r=document.querySelector('.ring'); if(!r) return; const d=document.createElement('span'); d.className='delta'; d.textContent=`+${g} g`; r.appendChild(d); setTimeout(()=>d.remove(),1300);
        setTimeout(()=>{const b=r.querySelector('.mid b'); b?.classList.remove('pop'); void b?.offsetWidth; b?.classList.add('pop');},640);},
      done(){const r=document.querySelector('.ring'); const v=r.querySelector('.val'); v.style.opacity=1; v.style.strokeDashoffset=0; const nb=r.querySelector('.mid b'); let n=+nb.textContent; const to=n+34; const st=performance.now(); const f=()=>{const k=Math.min(1,(performance.now()-st)/500); nb.textContent=Math.round(n+(to-n)*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(f)}; f(); const sp=r.querySelector('.mid span'); sp&&(sp.textContent='of 110 g');
        setTimeout(()=>{const l=document.querySelector('.sky .line'); l&&(l.innerHTML='<span class="goal-line"><svg class="goal-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>Protein goal reached.</span>');},500);},
      reading(){const list=document.querySelector('.meal')?.parentElement; if(!list) return; const row=document.createElement('div'); row.className='meal reading'; row.id='rd';
        row.innerHTML='<div><div class="n"><svg class="i sm" aria-hidden="true"><use href="#i-sparkle"/></svg>Reading your photo…</div><span class="sk"></span><span class="sk short"></span></div><button class="small" style="visibility:hidden" tabindex="-1">Edit</button>'; list.prepend(row); window.__rh=row.getBoundingClientRect().height;},
      reveal(){const row=document.getElementById('rd'); row.className='meal revealed'; row.innerHTML='<div><div class="n">Salmon, rice and greens</div><div class="m">about 34 g protein · 9 g fiber</div><span class="source">Photo · AI estimate</span></div><button class="small">Edit</button>'; window.__rh2=row.getBoundingClientRect().height;},
    };
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:786,maxHeight:1704,everyNthFrame:1}); t0=Date.now(); await W(400);
  mark('Cards ease in, one after another'); await p.evaluate(()=>{window.scrollTo(0,0);H.enter();}); await W(1600);
  mark('Sheets rise and settle, no bounce'); await p.evaluate(()=>document.querySelector('[data-easy]')?.scrollIntoView({block:'center'})); await W(500);
  await p.evaluate(()=>document.querySelector('[data-easy]').click()); await W(1100);
  await p.evaluate(()=>document.querySelector('[data-p="1.5"]')?.click()); await W(700);
  mark('Logged: the check draws, the total counts up'); await p.evaluate(()=>{document.querySelector('#qlog').click(); window.scrollTo({top:0,behavior:'smooth'}); const sp=document.querySelector('#toast span'); sp&&(sp.textContent='Protein shake · +45 g');}); await W(150); await p.evaluate(()=>{const sp=document.querySelector('#toast span'); sp&&(sp.textContent='Protein shake · +45 g');}); await W(900); await p.evaluate(()=>{const g=parseInt(document.querySelector('#toast')?.textContent.match(/\+(\d+)/)?.[1]||'45');}); await W(1700);
  mark('AI reads a photo, then the meal resolves'); await p.evaluate(()=>{document.querySelector('.meal')?.scrollIntoView({block:'center'}); H.reading();}); await W(2200); await p.evaluate(()=>H.reveal()); await W(1700);
  mark('Goal reached: the number stays, a small check'); await p.evaluate(()=>window.scrollTo({top:0,behavior:'smooth'})); await W(600); await p.evaluate(()=>H.done()); await W(2600);
  mark('Wrong number: one short shake'); await p.evaluate(()=>{document.querySelector('#fab-log').click();}); await W(900);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('#sheet button')].find(b=>/Enter numbers/.test(b.textContent)); b&&b.click();}); await W(1000);
  await p.evaluate(()=>{const ins=[...document.querySelectorAll('#sheet input')]; const i=ins[1]; if(i){const i0=document.getElementById('np')||i; i0.focus(); i0.value='950'; i0.classList.add('bad'); const f=i0.parentElement; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); if(!f.querySelector('.field-err')){const e=document.createElement('span'); e.className='field-err'; e.textContent='Up to 300 g.'; f.appendChild(e);}}}); await W(1400);
  console.log('rowh',await p.evaluate(()=>[window.__rh,window.__rh2])); mark('end'); await W(300);
  await cdp.send('Page.stopScreencast'); await W(300); await ctx.close(); await b.close();
  const t00=frames[0]; let list=''; for(let i=0;i<frames.length;i++){const d=(i+1<frames.length?frames[i+1]-frames[i]:0.04); list+=`file 'fr-${scheme}${rm?'-rm':''}/${String(i+1).padStart(5,'0')}.jpg'\nduration ${d.toFixed(4)}\n`;}
  fs.writeFileSync(`vid/${scheme}${rm?'-rm':''}.txt`,list); fs.writeFileSync(`vid/${scheme}${rm?'-rm':''}.t0`,String((t0/1000)-0)); fs.writeFileSync(`vid/${scheme}${rm?'-rm':''}.json`,JSON.stringify(marks));
  console.log(JSON.stringify(marks));
})();
