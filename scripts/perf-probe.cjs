// Performance probe for older iPhones: opens a build the way an iPhone SE 2nd gen sees it
// (375x667 at 2x, iPhone browser, CPU slowed 4x) and measures what a player would feel:
//   - cold start: time until the first full island frame (the splash can lift),
//   - per frame: main-thread script time (median / 95th percentile / worst), frames over
//     the 16.7 ms budget, draw calls, triangles, shadow-map redraws,
//   - memory: JS heap, live geometries, textures and shader programs.
// The browser here draws in software (no graphics chip), so its frame rate is not a phone's:
// trust the script time, draw calls and memory, not the fps line.
//
//   npm run build:skyrise && (cd dist && python3 -m http.server 8811) &
//   NODE_PATH=$(npm root -g) node scripts/perf-probe.cjs http://localhost:8811/ sky-menu
// Scenes: sky-menu, sky-play (autoplays perfect floors), city (Buildaroo's town; SAVE=a.json).
// THROTTLE=4 (CPU slowdown), SECONDS=8 (how long each scene is measured), QUALITY=auto|high|low.

const { chromium } = require('playwright');
const fs = require('fs');
const [URL, SCENE = 'sky-menu'] = process.argv.slice(2);
const W = Number(process.env.W || 375), H = Number(process.env.H || 667);
const THROTTLE = Number(process.env.THROTTLE || 4), SECONDS = Number(process.env.SECONDS || 8);
const SAVE = process.env.SAVE ? fs.readFileSync(process.env.SAVE, 'utf8') : '';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

// Runs in the page before the game: times every animation-frame callback (the game's whole
// frame: update, three.js, overlay) and counts long main-thread stalls.
function probe() {
  const P = window.__perf = { frames: [], long: [], cur: 0, curAt: -1, on: false };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(ts => {
    const t = performance.now();
    try { cb(ts); } finally {
      const d = performance.now() - t;
      if (P.on) { if (ts !== P.curAt) { if (P.curAt >= 0) P.frames.push(P.cur); P.cur = 0; P.curAt = ts; } P.cur += d; }
    }
  });
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (P.on) P.long.push(e.duration); }).observe({ type: 'longtask', buffered: false }); } catch { /* none */ }
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
  if (SAVE || process.env.QUALITY) {
    await ctx.addInitScript(([save, q]) => {
      if (sessionStorage.getItem('perf-set')) return;
      sessionStorage.setItem('perf-set', '1');
      if (save) localStorage.setItem('skyrise.save.v2', save);
      // (A town with no scrapbook picture yet takes one on its first visit: not part of a normal launch.)
      if (save && !localStorage.getItem('skyrise.memories.v1')) localStorage.setItem('skyrise.memories.v1', '{"1":{"at":1,"pic":null}}');
      if (q) { try { const s = JSON.parse(localStorage.getItem('skyrise.save.v2') || 'null'); if (s) { s.settings.quality = q; localStorage.setItem('skyrise.save.v2', JSON.stringify(s)); } } catch { /* fresh */ } }
    }, [SAVE, process.env.QUALITY || '']);
  }
  await ctx.addInitScript(probe);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await cdp.send('Performance.enable');

  const sep = URL.includes('?') ? '&' : '?';
  await p.goto(URL + sep + 'debug', { waitUntil: 'commit' });
  await p.waitForFunction(() => document.body?.classList.contains('scene-ready'), null, { timeout: 180000, polling: 50 });
  const start = await p.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    return { ready: Math.round(performance.now()), dcl: Math.round(nav.domContentLoadedEventEnd), html: Math.round(nav.responseEnd) };
  });
  // QUALITY applies from the first launch, so the save written then gets it on a reload.
  if (process.env.QUALITY && !SAVE) {
    await p.evaluate(q => { const a = window.__app; a.save.settings.quality = q; a.persist(); }, process.env.QUALITY);
    await p.reload({ waitUntil: 'commit' });
    await p.waitForFunction(() => document.body?.classList.contains('scene-ready'), null, { timeout: 180000, polling: 50 });
  }
  await p.waitForTimeout(3000); // let the start-up work and the first pop-ups settle
  // Close whatever greets the player, so the scene itself is measured.
  await p.evaluate(() => document.querySelectorAll('#mayor:not([hidden]) #mayor-ok, #welcome:not([hidden]) button, #levelup:not([hidden]) button, #rewards:not([hidden]) button, #starter:not([hidden]) .close').forEach(e => e.click()));

  if (SCENE === 'sky-play') {
    await p.evaluate(() => window.__app.state === 'menu' && window.__app.play('classic'));
    if ((await p.evaluate(() => window.__app.state)) !== 'playing') await p.mouse.click(W / 2, H * 0.62);
    await p.waitForFunction(() => window.__app.state === 'playing', null, { timeout: 30000 });
    // Autoplay: drop every floor when it is perfect, for the whole measurement.
    await p.evaluate(() => { const a = window.__app; const tick = () => { if (a.state !== 'playing') return; const m = a.sim.mover; if (a.countIn <= 0 && m && a.sim.wouldBePerfect()) a.drop(); requestAnimationFrame(tick); }; tick(); });
    await p.waitForTimeout(4000);
  }
  if (SCENE === 'city') await p.waitForTimeout(2000);

  const info0 = await p.evaluate(() => { const r = window.__app.renderer; return r.gl ? { shadowUpd: 0 } : {}; });
  // Count shadow-map redraws while measuring.
  await p.evaluate(() => {
    const r = window.__app.renderer; if (!r.gl) return;
    const sm = r.gl.shadowMap; let n = 0; const orig = sm.render.bind(sm);
    window.__perf.shadow = () => n;
    sm.render = (...a) => { if (sm.enabled && (sm.autoUpdate || sm.needsUpdate) && a[0] && a[0].length) n++; return orig(...a); };
    // three.js resets info every render call; tally the calls across one frame.
    const gi = r.gl.info; gi.autoReset = false;
    window.__perf.gl = [];
    const raf = window.requestAnimationFrame;
    const step = () => { window.__perf.gl.push({ calls: gi.render.calls, tris: gi.render.triangles }); gi.reset(); raf(step); };
    raf(step);
  });
  const m0 = await cdp.send('Performance.getMetrics');
  await p.evaluate(() => { window.__perf.on = true; window.__perf.t0 = performance.now(); });
  // The graphics work (here done in software by the GPU process) is read from a trace.
  await b.startTracing(p, { path: '/tmp/perf-trace.json', categories: ['gpu', 'devtools.timeline'] });
  await p.waitForTimeout(SECONDS * 1000);
  await b.stopTracing();
  const r = await p.evaluate(() => {
    const P = window.__perf; P.on = false;
    const el = performance.now() - P.t0, f = P.frames.slice().sort((a, b) => a - b), q = k => f[Math.min(f.length - 1, Math.floor(f.length * k))] || 0;
    const gl = P.gl.slice(2), avg = k => gl.length ? Math.round(gl.reduce((s, x) => s + x[k], 0) / gl.length) : 0;
    const R = window.__app.renderer, mem = R.gl ? R.gl.info.memory : {}, progs = R.gl ? (R.gl.info.programs || []).length : 0;
    return {
      fps: +(f.length / (el / 1000)).toFixed(1), frames: f.length,
      jsMedian: +q(0.5).toFixed(2), jsP95: +q(0.95).toFixed(2), jsWorst: +(f[f.length - 1] || 0).toFixed(1),
      over16: f.filter(x => x > 16.7).length, long: P.long.length, longWorst: Math.round(Math.max(0, ...P.long)),
      calls: avg('calls'), tris: avg('tris'), shadowRedraws: P.shadow ? P.shadow() : 0,
      geos: mem.geometries, textures: mem.textures, programs: progs,
      heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
      state: window.__app.state, low: !!R.low, dpr: R.dpr,
    };
  });
  const m1 = await cdp.send('Performance.getMetrics');
  const g = (m, k) => m.metrics.find(x => x.name === k)?.value || 0;
  r.cpuBusy = +(((g(m1, 'TaskDuration') - g(m0, 'TaskDuration')) / SECONDS) * 100).toFixed(0) + '%';
  r.scriptPerSec = +(((g(m1, 'ScriptDuration') - g(m0, 'ScriptDuration')) / SECONDS) * 1000).toFixed(0);
  {
    const tr = JSON.parse(fs.readFileSync('/tmp/perf-trace.json', 'utf8')), ev = tr.traceEvents || tr, names = {};
    for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') names[e.pid + ':' + e.tid] = e.args.name;
    let gpu = 0;
    for (const e of ev) if (e.ph === 'X' && e.name === 'CommandBufferService:PutChanged' && names[e.pid + ':' + e.tid] === 'CrGpuMain') gpu += e.dur;
    r.gpuMsPerFrame = +(gpu / 1000 / Math.max(1, r.frames)).toFixed(0);
  }
  console.log(JSON.stringify({ scene: SCENE, url: URL, throttle: THROTTLE, start, ...r, errors: errs.slice(0, 5) }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
