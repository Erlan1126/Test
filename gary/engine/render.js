// usage: node render.js <ep> <out.mp4> [workers=3]      full render (video only, 30 fps)
//        node render.js <ep> --frames 0,4.2,12 <dir>     test frames as PNG at those times (s)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { spawn } = require('child_process');
const [ep, a2, a3, a4] = process.argv.slice(2); const D = __dirname, FPS = 30;
const timing = JSON.parse(fs.readFileSync(`${D}/episodes/timing_${ep}.json`)); const amp = JSON.parse(fs.readFileSync(`${D}/episodes/amp_${ep}.json`));
async function page(browser) { const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.join(D, 'render.html')); await p.addScriptTag({ path: `${D}/episodes/ep_${ep}.js` });
  await p.evaluate(([t, a, f]) => window.setup(t, a, f), [timing, amp, FPS]); return p; }
(async () => {
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  if (a2 === '--frames') { const p = await page(browser); fs.mkdirSync(a4, { recursive: true });
    for (const t of a3.split(',').map(Number)) { await p.evaluate(T => window.frame(T), t); const d = await p.evaluate(() => window.grab(.92)); fs.writeFileSync(`${a4}/${ep}_${t.toFixed(2)}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
    await browser.close(); return; }
  const N = Math.ceil(timing.duration * FPS), workers = Number(a3 || 3), chunk = Math.ceil(N / workers), parts = [];
  await Promise.all([...Array(workers).keys()].map(async w => {
    const p = await page(browser), from = w * chunk, to = Math.min(N, from + chunk), out = `/tmp/${ep}_part${w}.mp4`; parts[w] = out;
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out]);
    for (let i = from; i < to; i++) { await p.evaluate(T => window.frame(T), i / FPS); const d = await p.evaluate(() => window.grab(.93)); if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); }));
  fs.writeFileSync(`/tmp/${ep}_list.txt`, parts.map(p => `file '${p}'`).join('\n'));
  await new Promise(r => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `/tmp/${ep}_list.txt`, '-c', 'copy', a2]).on('close', r));
  await browser.close(); console.log('rendered', a2, N, 'frames');
})();
