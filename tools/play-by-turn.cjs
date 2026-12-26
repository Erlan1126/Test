// Lets a reviewer who can only read and write files play Lumen Rush, one move at a time.
// The game's clock stands still between moves, so thinking takes no game time.
//   node tools/play-by-turn.cjs <folder> [path to Chrome]
// Write moves to <folder>/move.txt (one per line). The answer is <folder>/turn-N.json with pictures turn-N-*.png.
//   hold 600      press for 600 ms, then let go        press / release   press or let go, no time passes
//   wait 400      let 400 ms pass (finger as it is)     tap 196 740       tap the screen at x y
//   dash          swipe right                           shot              take an extra picture here
//   new           start over as a new player            quit              stop
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const dir = path.resolve(process.argv[2] || "play"), exe = process.argv[3], W = 393, H = 852;
const page0 = "file://" + path.resolve(__dirname, "../www/index.html");
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(exe ? { executablePath: exe } : {});
  let c, p, down = false, n = 0, errs = [];
  const fresh = async () => {
    if (c) await c.close();
    c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); p = await c.newPage(); down = false;
    p.on("pageerror", e => errs.push(e.message));
    await p.clock.install({ time: new Date("2026-12-22T20:00:00") }); await p.goto(page0); await p.clock.runFor(1500);
  };
  const finger = async on => { if (on === down) return; if (on) { await p.mouse.move(W / 2, H * 0.76); await p.mouse.down(); } else await p.mouse.up(); down = on; };
  const pass = ms => p.clock.runFor(Math.max(0, Math.min(15000, ms || 0)));
  const state = () => p.evaluate(() => ({
    screen, stage: run && run.stageInfo ? run.stageInfo.n : null, hearts: run ? run.hearts : null, progress: run && run.stageInfo && run.stageInfo.len ? Math.round(100 * run.dist / run.stageInfo.len) : null,
    onLine: !!(run && run.teth), paused: !!(run && run.paused), finished: !!(run && run.cleared),
    buttons: [...document.querySelectorAll("button,a,[role=button]")].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || getComputedStyle(e).visibility === "hidden") return false; const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t && (e === t || e.contains(t)); }).map(e => { const r = e.getBoundingClientRect(); return { text: (e.innerText || e.getAttribute("aria-label") || "").trim().slice(0, 60), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })
  }));
  const turn = async moves => {
    n++; let k = 0; const pics = [], bad = [], shot = async () => { await new Promise(r => setTimeout(r, 700)); /* fades run on real time */ const f = `turn-${n}-${++k}.png`; await p.screenshot({ path: path.join(dir, f) }); pics.push(f); };
    for (const m of moves) {
      const [w, x, y] = m.trim().split(/\s+/); if (!w) continue;
      if (w === "quit") { await b.close(); process.exit(0); }
      else if (w === "new") await fresh();
      else if (w === "hold") { await finger(true); await pass(+x); await finger(false); await pass(17); }
      else if (w === "press") await finger(true); else if (w === "release") await finger(false);
      else if (w === "wait") await pass(+x);
      else if (w === "tap") { await finger(false); await p.mouse.click(+x, +y); await pass(400); }
      else if (w === "dash") { await finger(false); await p.mouse.move(120, 640); await p.mouse.down(); await p.mouse.move(260, 640, { steps: 4 }); await p.mouse.up(); await pass(17); }
      else if (w === "shot") await shot(); else bad.push(m);
    }
    await shot(); fs.writeFileSync(path.join(dir, `turn-${n}.tmp`), JSON.stringify({ turn: n, pictures: pics, state: await state(), notUnderstood: bad, errors: errs.splice(0) }, null, 1)); fs.renameSync(path.join(dir, `turn-${n}.tmp`), path.join(dir, `turn-${n}.json`));
  };
  await fresh(); await turn([]); console.log("ready: " + dir);
  const f = path.join(dir, "move.txt");
  for (;;) { await new Promise(r => setTimeout(r, 150)); let t; try { t = fs.readFileSync(f, "utf8"); fs.unlinkSync(f); } catch (e) { continue; } try { await turn(t.split("\n")); } catch (e) { fs.writeFileSync(path.join(dir, `turn-${n}.json`), JSON.stringify({ turn: n, failed: e.message.slice(0, 400) })); } }
})();
