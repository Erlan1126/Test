// How long one picture of the game takes to draw, old look against new look, in any browser (made for the iPhone simulator).
//   node tools/speed.cjs [port] [level]     then open http://localhost:<port>/speed?look=2d  and  /speed
// The page plays the level by itself, draws every frame on a phone sized canvas, and sends its numbers back here as one JSON line.
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, ".."), port = +(process.argv[2] || 4173), level = +(process.argv[3] || 1);
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".bin": "application/octet-stream" };
const drive = level => {
  const raf = window.requestAnimationFrame.bind(window), L = [36, 35, 39, 38, 41, 34, 40, 34, 40, 41, 44, 33, 42, 33, 38, 44, 44], G = [-6, -20, 2, -6, -13, 2, 2, 2, -6, -20, 2, -20, -6, 2, 2, 2, -13]; let g = 0;
  window.requestAnimationFrame = () => 0;
  const r = runSave(); r.tutDone = true; stageSave().unlocked = 60; save.chapSeen = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }; save.tipsSeen = { drop: 1, dash: 1 };
  const begin = () => { g = 0; startStage(level); };
  const bot = () => { const R = run; if (!R || R.over || R.cleared) return; if (R.teth) { if (R.px > R.teth.x && R.vx > 2 && Math.atan2(R.vy, R.vx) * 57.3 >= (L[g % 17])) swingHold(false); return; } if (R.hold) swingHold(false); if (R.roof) { if (R.aimOk && R.px > R.roof.x1 - 9) swingHold(true); return; } if (R.aimOk && (R.aim.final ? R.vy < 1 : R.vy < G[g % 17] || R.py < 12 || R.aim.x - R.px < 4)) { swingHold(true); g++; } };
  const c = document.createElement("canvas"), d = 3, W = innerWidth, H = innerHeight; c.width = W * d; c.height = H * d; c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:99999"; document.body.appendChild(c);
  const x = c.getContext("2d"), one = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); one.canvas.width = one.canvas.height = 1;
  const N = +(/[?&]frames=(\d+)/.exec(location.search) || [0, 1380])[1], A = Math.round(N * 0.13), Z = Math.round(N * 0.78), call = [], full = [], gap = []; let n = 0, last = 0, restarts = 0; begin();
  // Three parts: 180 frames to warm up, 900 played normally (gap between frames), 300 where the chip must finish each frame before we stop the clock.
  const pct = (a, q) => { const s = [...a].sort((p, v) => p - v); return +(s[Math.floor(s.length * q)] || 0).toFixed(2); };
  const step = now => {
    if (run.over || run.cleared && run.t - (run.homeAt || run.t) > 6) { restarts++; begin(); }
    const dt = last ? Math.min(50, now - last) : 16.7; last = now; for (let k = Math.max(1, Math.round(dt / 16.667)); k--;) { bot(); runUpdate(1 / 60); }
    x.setTransform(d, 0, 0, d, 0, 0); const t0 = performance.now(); runDraw(x, W, H); const t1 = performance.now();
    if (n >= Z) { one.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1); one.getImageData(0, 0, 1, 1); full.push(performance.now() - t0); } else if (n >= A) { call.push(t1 - t0); gap.push(dt); }
    if (++n < N) return raf(step);
    const out = { look: "look " + window.OURS, nell: typeof NELL !== "undefined" ? NELL.state && NELL.state() : null, screen: `${W}x${H}x${d}`, call: [pct(call, 0.5), pct(call, 0.95), pct(call, 0.99), pct(call, 1 - 1e-9)], gap: [pct(gap, 0.5), pct(gap, 0.95), pct(gap, 0.99)], slowFrames: gap.filter(v => v > 25).length, withChip: [pct(full, 0.5), pct(full, 0.95), pct(full, 0.99)], restarts, agent: navigator.userAgent };
    fetch("/result", { method: "POST", body: JSON.stringify(out) }); document.title = "done"; document.body.insertAdjacentHTML("beforeend", `<pre style="position:fixed;inset:40px 10px auto;z-index:100000;background:#fff;color:#000;font:12px monospace;white-space:pre-wrap">${JSON.stringify(out, null, 1)}</pre>`);
  };
  raf(step);
};
http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/result") { let b = ""; q.on("data", v => { b += v; }); q.on("end", () => { console.log(b); r.end("ok"); }); return; }
  if (p === "/speed") { const h = fs.readFileSync(path.join(root, "echo.html"), "utf8").replace("</body>", `<script>window.onerror=(m,s,l)=>fetch("/result",{method:"POST",body:"ERROR "+m+" "+s+":"+l});setTimeout(()=>(${drive})(${level}),1500)</script></body>`); r.writeHead(200, { "content-type": "text/html" }); return r.end(h); }
  const f = path.join(root, p); if (!f.startsWith(root + path.sep)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" }); r.end(b); });
}).listen(port, "127.0.0.1", () => console.log("ready on " + port));
