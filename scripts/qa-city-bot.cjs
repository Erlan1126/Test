// Buildaroo UI bot: plays a brand-new city for a while, only through what's on screen (the
// Next step card, the labels over the town, the buttons in each sheet), with the clock running
// fast, and reports every page error, any "undefined"/"NaN"/{placeholder} text it sees, and a
// log of coins, City Hall level and businesses so stalls show up. Screenshots every 45 s.
// Complements tests/city-playtest.test.ts (logic only) and scripts/qa-city-screens.cjs (layout).
//   npm run build:city && (cd dist && python3 -m http.server 8765) &
//   node scripts/qa-city-bot.cjs [minutes=6] [clock speed=10] [outdir=/tmp/walk]
// A stall in the log is a lead, not a verdict: check the screenshots, the bot is simpler than
// a player (it never buys with crystals and only taps what's labeled).
const { chromium } = require('playwright');
const fs = require('fs');
const [MIN, SPEED, OUT] = [Number(process.argv[2] || 6), Number(process.argv[3] || 10), process.argv[4] || '/tmp/walk'];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await p.addInitScript((S) => { const r = Date.now, t0 = r(); Date.now = () => t0 + (r() - t0) * S; }, SPEED);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::|AudioContext|vibrate/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  await p.goto('http://localhost:8765/?debug'); await p.waitForFunction(() => window.__app, null, { timeout: 90000 });
  await p.evaluate(() => { const a = window.__app; a.save.settings.quality = 'low'; a.persist(); });
  await p.reload(); await p.waitForFunction(() => window.__app, null, { timeout: 90000 }); await p.waitForTimeout(3000);
  const t0 = Date.now(); let step = 0, lastShot = 0; const log = [], bad = new Set(), clicks = {};
  while (Date.now() - t0 < MIN * 60000) {
    step++;
    const r = await p.evaluate(() => {
      const vis = e => e && e.getClientRects().length > 0 && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden';
      const label = e => (e.id ? '#' + e.id + ' ' : '') + (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
      // bad text anywhere visible
      const bodyText = document.body.innerText; const badT = (bodyText.match(/.{0,30}(undefined|NaN|\{[a-z]+\}|Infinity|\[object).{0,30}/g) || []);
      const modals = [...document.querySelectorAll('.modal, .overlay, [role=dialog], #tycoon')].filter(vis);
      const top = modals[modals.length - 1];
      let pick;
      if (top) {
        const btns = [...top.querySelectorAll('button')].filter(b => vis(b) && !b.disabled && !/close|×|not now|later|no thanks|skip/i.test(label(b)) && !/crystal|💎|\$\d+\.\d\d|watch|ad\b/i.test(label(b)));
        const coins = window.__app.save.tycoon.coins;
        const price = t => { const m = t.match(/\$\s?\$?([\d.,]+)\s?([KMBT]?)/); if (!m) return null; return parseFloat(m[1].replace(/,/g, '')) * ({ '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2]]); };
        const x1 = btns.find(b => label(b) === '×1' && !b.classList.contains('on') && !b.getAttribute('aria-pressed'));
        const afford = btns.filter(b => { const pr = price(label(b)); const L = label(b); if (/earns|for lease/i.test(L)) return false; const ms = [...L.matchAll(/\$\s?\$?([\d.,]+)\s?([KMBT]?)/g)]; if (!ms.length) return false; const m = ms[0]; const v = parseFloat(m[1].replace(/,/g, '')) * ({ '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2]]); return v <= coins && /buy|open|manager|build|hire|upgrade|\+/i.test(L); });
        const pref = afford[0] || btns.find(b => /claim|collect|continue|start|next|yes|great|nice|got it|^ok|let's|play|go\b/i.test(label(b)));
        pick = pref || (Math.random() < 0.3 ? x1 : null);
        if (!pick) pick = [...top.querySelectorAll('button')].find(b => vis(b) && /close|×|not now|later/i.test(label(b) + b.className + (b.getAttribute('aria-label')||'')));
      } else {
        const nx = document.getElementById('tcy-next');
        const cands = [nx, ...document.querySelectorAll('#tcy-labels button, #tcy-labels [role=button], #tcy-card button, #tcy-builds, #tcy-needs, #tcy-goal')].filter(e => vis(e) && !e.disabled);
        pick = Math.random() < 0.6 && vis(nx) ? nx : cands[Math.floor(Math.random() * cands.length)];
      }
      const a = window.__app, s = a.save;
      const st = { coins: s.tycoon.coins, hall: s.chapters?.done, pop: s.population, biz: Object.keys(s.tycoon.levels).length, mgr: JSON.stringify(s.tycoon.managers ?? null).length, lv: Object.values(s.tycoon.levels).reduce((a,b)=>a+b,0), state: a.state, modal: top ? (top.id || top.className) : '' };
      if (pick) { const lb = label(pick); pick.click(); return { st, clicked: lb, badT }; }
      return { st, clicked: null, badT };
    });
    r.badT.forEach(x => bad.add(x));
    if (r.clicked) clicks[r.clicked] = (clicks[r.clicked] || 0) + 1;
    else { // tap the town centre-ish like a player would
      await p.mouse.click(120 + Math.random() * 140, 250 + Math.random() * 200);
    }
    if (step % 25 === 0) log.push(`${((Date.now() - t0) / 1000).toFixed(0)}s game+${(((Date.now() - t0) * SPEED) / 60000).toFixed(0)}m ${JSON.stringify(r.st)}`);
    if (Date.now() - lastShot > 45000) { lastShot = Date.now(); await p.screenshot({ path: `${OUT}/s${String(step).padStart(4, '0')}.png` }); }
    await p.waitForTimeout(350);
  }
  await p.screenshot({ path: `${OUT}/zz-final.png` });
  const top = Object.entries(clicks).sort((a, b) => b[1] - a[1]).slice(0, 25);
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify({ errs, bad: [...bad], log, top }, null, 1));
  console.log(log.join('\n')); console.log('ERRS', errs.length, JSON.stringify(errs.slice(0, 10))); console.log('BAD', JSON.stringify([...bad].slice(0, 20))); console.log('TOP', JSON.stringify(top));
  await b.close();
})();
