// Big Bruce Studios, before every game: the studio's name for a good second while the game loads behind it. One window is lit;
// its light flies to the lantern in her hand, spreads over the city, and the menu is there. A tap moves on.
// The logo and its timings: Big Bruce Studios brand files (logo picked Dec 25, 2026). To swap the sound: echo/snd/studio.mp3.
const STUDIO = (() => {
  const box = document.getElementById("studio"); if (!box) return { on: false };
  const end = () => { box.remove(); document.body.classList.remove("studio"); S.on = false; };
  const S = { on: true, t: 0, ready: false, draw: null, tap: null };
  // Automatic tests go straight to the menu, except the ones about this.
  if (navigator.webdriver && !/[?&]studio/.test(location.search)) { end(); return S; }
  const ROWS = ["M0 0L122.67 0A9 9 0 0 1 131.67 9L131.67 63.13L117.01 69L144.69 74.86L144.69 129A9 9 0 0 1 135.69 138L0 138ZM48.99 25.53L82.68 25.53L82.68 56.23L48.99 56.23ZM48.99 81.77L82.68 81.77L82.68 112.47L48.99 112.47ZM151.69 0L204.6 0L204.6 138L151.69 138ZM211.6 9A9 9 0 0 1 220.6 0L351 0A9 9 0 0 1 360 9L360 46.4L311.01 55.2L311.01 25.53L260.59 25.53L260.59 112.47L311.01 112.47L311.01 84.83L290.43 84.83L290.43 64.89L360 73.69L360 129A9 9 0 0 1 351 138L220.6 138A9 9 0 0 1 211.6 129Z", "M0 145L53.67 145A9 9 0 0 1 62.67 154L62.67 198.07L50.35 203L68.87 207.93L68.87 252A9 9 0 0 1 59.87 261L0 261ZM23.78 168.2L38.89 168.2L38.89 191.4L23.78 191.4ZM23.78 214.6L38.89 214.6L38.89 237.8L23.78 237.8ZM75.87 145L127.48 145A9 9 0 0 1 136.48 154L136.48 197.2L120.24 203L144.74 208.8L144.74 261L120.96 261L120.96 214.6L99.65 214.6L99.65 261L75.87 261ZM99.65 168.2L112.7 168.2L112.7 191.4L99.65 191.4ZM151.74 145L175.52 145L175.52 237.8L195.07 237.8L195.07 145L218.85 145L218.85 252A9 9 0 0 1 209.85 261L160.74 261A9 9 0 0 1 151.74 252ZM225.85 154A9 9 0 0 1 234.85 145L283.96 145A9 9 0 0 1 292.96 154L292.96 191.4L269.18 191.4L269.18 168.2L249.63 168.2L249.63 237.8L269.18 237.8L269.18 214.6L292.96 214.6L292.96 252A9 9 0 0 1 283.96 261L234.85 261A9 9 0 0 1 225.85 252ZM299.96 145L360 145L360 168.2L323.74 168.2L323.74 191.4L355.8 191.4L355.8 214.6L323.74 214.6L323.74 237.8L360 237.8L360 261L299.96 261Z", "M0 277A9 9 0 0 1 9 268L49.19 268L49.19 278.75L15 278.75L15 287.62L40.19 287.62A9 9 0 0 1 49.19 296.62L49.19 309A9 9 0 0 1 40.19 318L0 318L0 307.25L34.19 307.25L34.19 298.38L9 298.38A9 9 0 0 1 0 289.38ZM56.19 268L104.05 268L104.05 278.75L87.62 278.75L87.62 318L72.62 318L72.62 278.75L56.19 278.75ZM111.05 268L126.05 268L126.05 307.25L146.58 307.25L146.58 268L161.58 268L161.58 309A9 9 0 0 1 152.58 318L120.05 318A9 9 0 0 1 111.05 309ZM168.58 268L208.43 268A12 12 0 0 1 220.43 280L220.43 306A12 12 0 0 1 208.43 318L168.58 318ZM183.58 278.75L201.23 278.75A4.2 4.2 0 0 1 205.43 282.95L205.43 303.05A4.2 4.2 0 0 1 201.23 307.25L183.58 307.25ZM227.43 268L243.63 268L243.63 318L227.43 318ZM250.63 277A9 9 0 0 1 259.63 268L294.81 268A9 9 0 0 1 303.81 277L303.81 309A9 9 0 0 1 294.81 318L259.63 318A9 9 0 0 1 250.63 309ZM265.63 278.75L288.81 278.75L288.81 307.25L265.63 307.25ZM310.81 277A9 9 0 0 1 319.81 268L360 268L360 278.75L325.81 278.75L325.81 287.62L351 287.62A9 9 0 0 1 360 296.62L360 309A9 9 0 0 1 351 318L310.81 318L310.81 307.25L345 307.25L345 298.38L319.81 298.38A9 9 0 0 1 310.81 289.38Z"];
  const LOGO = 1.15, FLY = 0.5, LOAD = 0.7, MENU = 0.45, LIT = [48.99, 25.53, 33.69, 30.7], OFF = [20, 34, 60], ON = [140, 159, 187], NIGHT = "5,13,28";
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), p = (t, a, b) => cl((t - a) / (b - a)), io = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, out = x => 1 - Math.pow(1 - x, 3), mix = (a, b, k) => a + (b - a) * k, rgb = (a, b, k) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], k)))})`;
  const c = box.querySelector("canvas"), x = c.getContext("2d"), rows = ROWS.map(d => new Path2D(d));
  let calm = false, sfx = 0.8; try { const s = JSON.parse(localStorage.getItem("echo-save-v1") || "{}").settings || {}; calm = !!s.calm; if (s.sfx != null) sfx = s.sfx; } catch (e) {} try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) calm = true; } catch (e) {}
  let last = 0, ld = 0, skip = 0, born = performance.now();
  function draw(t) {
    const W = box.clientWidth, H = box.clientHeight, d = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(W * d), ch = Math.round(H * d); if (!W || !H) return; if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H);
    const s = Math.min(W * 0.615, H * 0.32) / 360, ox = (W - 360 * s) / 2, oy = H * 0.296, home = typeof SCENES !== "undefined" && SCENES.homeLamp && SCENES.homeLamp() || [W * 0.65, H * 0.64];
    const gone = out(p(t, LOGO, LOGO + 0.28)), k = calm ? 1 : io(p(t, LOGO, LOGO + FLY));
    // Loading: the lantern's light opens over the city as fast as the game really gets ready.
    if (calm) { x.fillStyle = `rgba(${NIGHT},${1 - ld})`; x.fillRect(0, 0, W, H); }
    else if (ld < 1) { const R = (20 + 980 * Math.pow(ld, 1.7)) * Math.max(1, Math.hypot(W, H) / 930), g = x.createRadialGradient(home[0], home[1], 0, home[0], home[1], R); g.addColorStop(0, `rgba(${NIGHT},${1 - cl(ld * 5)})`); g.addColorStop(0.45, `rgba(${NIGHT},${mix(1, 0.35, cl(ld * 3))})`); g.addColorStop(1, `rgba(${NIGHT},${1 - Math.pow(ld, 6)})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    const on = calm ? 1 : t > 0.14 ? (t > 0.19 && t < 0.225 ? 0.35 : 1) : 0;   // the switch: on, one flicker, on
    if (gone < 1) { x.save(); x.translate(ox, oy); x.scale(s, s); x.globalAlpha = 1 - gone; rows.forEach((r, i) => { x.fillStyle = rgb(OFF, ON, calm ? 1 : on && out(p(t, 0.3 + i * 0.1, 0.5 + i * 0.1))); x.fill(r, "evenodd"); }); x.restore(); }
    const w0 = LIT[2] * s, h0 = LIT[3] * s, a = [ox + LIT[0] * s + w0 / 2, oy + LIT[1] * s + h0 / 2], e = out(k), left = 1 - p(t, LOGO + FLY, LOGO + FLY + 0.15), lx = calm ? a[0] : mix(a[0], home[0], k), ly = calm ? a[1] : mix(a[1], home[1], k) - Math.sin(k * Math.PI) * 26, lw = calm ? w0 : mix(w0, 9, e), lh = calm ? h0 : mix(h0, 9, e), show = calm ? 1 - gone : left;
    const halo = on * (calm ? 1 - gone : 1 - p(t, LOGO + FLY, LOGO + FLY + 0.3)); if (halo > 0) { const g = x.createRadialGradient(lx, ly, 0, lx, ly, 70); g.addColorStop(0, `rgba(255,210,122,${0.75 * halo})`); g.addColorStop(0.35, `rgba(255,190,92,${0.25 * halo})`); g.addColorStop(1, "rgba(255,190,92,0)"); x.fillStyle = g; x.fillRect(lx - 70, ly - 70, 140, 140); }
    if (show > 0) { x.globalAlpha = show; x.fillStyle = on ? rgb([90, 72, 50], [255, 190, 61], on) : "rgb(9,18,36)"; const q = calm ? 0 : Math.min(lw, lh) / 2 * e; x.beginPath(); x.moveTo(lx - lw / 2 + q, ly - lh / 2); x.arcTo(lx + lw / 2, ly - lh / 2, lx + lw / 2, ly + lh / 2, q); x.arcTo(lx + lw / 2, ly + lh / 2, lx - lw / 2, ly + lh / 2, q); x.arcTo(lx - lw / 2, ly + lh / 2, lx - lw / 2, ly - lh / 2, q); x.arcTo(lx - lw / 2, ly - lh / 2, lx + lw / 2, ly - lh / 2, q); x.closePath(); x.fill(); x.globalAlpha = 1; }
  }
  // A slow frame while the game starts never makes it jump: time moves at most a twentieth of a second at once.
  function loop(now) {
    if (!S.on) return; try {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; S.t += dt; if (skip) { S.t = Math.max(S.t, LOGO + 0.02); skip = 0; }
      if (S.t > LOGO + FLY * 0.8) { const late = now - born > 6000, cap = S.ready || late ? 1 : 0.5; ld = Math.max(ld, Math.min(cap, ld + dt / (LOAD + FLY * 0.2))); }
      draw(S.t); if (ld >= 1) { document.body.classList.remove("studio"); end(); return; }
    } catch (e) { end(); return; }
    requestAnimationFrame(loop);
  }
  S.draw = draw; S.tap = () => { if (S.t < LOGO) skip = 1; };
  box.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); S.tap(); }); box.addEventListener("click", e => e.stopPropagation());
  // Its sound: a player of its own, so the game's sounds can load in their own time. Where sound needs a touch first, it stays quiet.
  if (sfx > 0) (async () => { try { const A = window.AudioContext || window.webkitAudioContext, C = new A(), r = await (await fetch("echo/snd/studio.mp3")).arrayBuffer(), b = await new Promise((ok, no) => { const q = C.decodeAudioData(r, ok, no); if (q && q.catch) q.catch(no); }); if (C.state !== "running" || !S.on || S.t > 0.6) { C.close(); return; } const n = C.createBufferSource(), g = C.createGain(); n.buffer = b; g.gain.value = sfx; n.connect(g); g.connect(C.destination); n.start(0, S.t); n.onended = () => C.close(); } catch (e) {} })();
  draw(0); requestAnimationFrame(loop); return S;
})();
