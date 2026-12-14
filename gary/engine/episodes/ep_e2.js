// e2: Gary Ranks People Waiting for Packages. Line indexes follow episodes/e2.json.
(() => {
const WAITER = { skin: C.skin[1], shirt: '#E0703A', pants: '#33415F', hair: '#2B1B12' };
let TMg = null;
function garyAt(ctx, T, x, y, s, o = {}) { gary(ctx, x, y, Object.assign({ s, beak: window.TMref.beak(T), blink: (T % 3.3) < .12 ? 1 : 0, bob: Math.sin(T * 3) * 3 }, o)); }
function living(ctx, T) {
  wall(ctx, '#E9DCC3', '#A9784F', 1500, false);
  for (let y = 1540; y < H; y += 70) line(ctx, [0, y, W, y], 'rgba(0,0,0,.12)', 4);
  rr(ctx, 0, 1440, W, 60, 0); P(ctx, '#CDBB9C', INK, 6);
}
function street(ctx, x, y, w, h, T, truckX) {
  rr(ctx, x, y, w, h, 10); P(ctx, '#A8DCF2'); ctx.save(); rr(ctx, x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = '#7CC36B'; ctx.fillRect(x, y + h * .62, w, h); ctx.fillStyle = '#6B6B76'; ctx.fillRect(x, y + h * .72, w, h * .14);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#E59C6B', '#D9C089', '#C97C6A', '#9DB0C9'][i]; ctx.fillRect(x + 20 + i * w / 4, y + h * .32, w / 4 - 40, h * .3); ctx.beginPath(); ctx.moveTo(x + 10 + i * w / 4, y + h * .32); ctx.lineTo(x + i * w / 4 + w / 8, y + h * .18); ctx.lineTo(x + (i + 1) * w / 4 - 10, y + h * .32); ctx.fillStyle = '#7A3B2E'; ctx.fill(); }
  // truck
  const tx = truckX, ty = y + h * .78; rr(ctx, tx - 70, ty - 60, 100, 60, 6); P(ctx, '#7A4B2A', INK, 5); rr(ctx, tx + 30, ty - 44, 44, 44, 6); P(ctx, '#7A4B2A', INK, 5); ell(ctx, tx - 40, ty + 2, 12, 12); P(ctx, INK, null); ell(ctx, tx + 50, ty + 2, 12, 12); P(ctx, INK, null);
  ctx.restore(); rr(ctx, x, y, w, h, 10); P(ctx, null, INK, 12); line(ctx, [x + w / 2, y, x + w / 2, y + h], INK, 9);
}
function porch(ctx, T) {
  ctx.fillStyle = '#B7D9EE'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#E8D9B5'; ctx.fillRect(0, 520, W, 1000); for (let y = 560; y < 1520; y += 52) line(ctx, [0, y, W, y], 'rgba(0,0,0,.12)', 4);
  rr(ctx, 590, 760, 300, 640, 8); P(ctx, '#2F5D8A'); ell(ctx, 850, 1090, 14, 14); P(ctx, C.yellow, INK, 4);
  rr(ctx, 630, 800, 220, 200, 6); P(ctx, null, '#244A70', 8); rr(ctx, 630, 1040, 220, 300, 6); P(ctx, null, '#244A70', 8);
  rr(ctx, 120, 820, 320, 300, 8); P(ctx, '#A8DCF2'); line(ctx, [280, 820, 280, 1120], INK, 8); line(ctx, [120, 970, 440, 970], INK, 8);
  ctx.fillStyle = '#9C6B45'; ctx.fillRect(0, 1400, W, 520); line(ctx, [0, 1400, W, 1400], INK, 8);
  for (let y = 1460; y < H; y += 90) line(ctx, [0, y, W, y], 'rgba(0,0,0,.18)', 5);
  rr(ctx, 600, 1404, 280, 40, 6); P(ctx, '#6E8F4E');
}
window.EP = { shots: [
  // HOOK: person at the window, phone says 1 stop away
  { line: 0, push: .05, fy: 1200, draw(ctx, T, lt, TM) { TMg = TM; living(ctx, T);
      street(ctx, 120, 600, 840, 760, T, 300 + T * 40);
      human(ctx, 520, 1840, Object.assign({ s: 1.8, mouth: 'o', armR: 2.2, armL: .2, face: 1, bob: Math.sin(T * 9) * 4 }, WAITER));
      phone(ctx, 330, 1240, .55, c => { c.fillStyle = '#DDEFD8'; c.fillRect(-130, -260, 260, 520); line(c, [-90, 160, -20, 40, 40, 0, 90, -150], '#3E7CC9', 14); ell(c, 90, -150, 20, 20); P(c, C.red, INK, 4); text(c, '1 stop', 0, 150, 52, INK); text(c, 'away', 0, 210, 52, INK); });
      garyAt(ctx, T, 920, 1880, 1.0, { face: -1, look: -1 });
  } },
  // #3 the tracker
  { line: 2, push: .05, fy: 1150, draw(ctx, T, lt, TM) { living(ctx, T);
      const spin = T >= TM.L(4).start ? (T - TM.L(4).start) * 9 : 0;
      phone(ctx, 430, 1260, 1.65, c => {
        c.fillStyle = '#F4F1EA'; c.fillRect(-130, -260, 260, 520); c.fillStyle = '#7A4B2A'; c.fillRect(-130, -260, 260, 80); text(c, 'TRACKING', 0, -218, 30, '#FFFFFF');
        c.save(); c.translate(0, -110); c.rotate(spin); c.beginPath(); c.arc(0, 0, 34, .4, Math.PI * 1.8); c.strokeStyle = '#3E7CC9'; c.lineWidth = 10; c.stroke(); c.beginPath(); c.moveTo(30, -26); c.lineTo(42, 6); c.lineTo(10, 0); c.closePath(); c.fillStyle = '#3E7CC9'; c.fill(); c.restore();
        if (T >= TM.L(5).start - .05) { rr(c, -112, -40, 224, 90, 14); P(c, '#FFE07A', INK, 4); text(c, 'Out for', 0, -14, 30, INK); text(c, 'delivery', 0, 22, 30, INK); }
        if (T >= TM.L(6).start - .05) { text(c, 'since', 0, 110, 26, '#6B6B76', 800); text(c, '6:00 AM', 0, 150, 40, C.red); }
      });
      if (T >= TM.L(4).start - .05) { const tap = Math.abs(Math.sin((T - TM.L(4).start) * 7)); ell(ctx, 580, 1120 + tap * 40, 46, 56); P(ctx, C.skin[1]); }
      if (T >= TM.L(6).start - .05) scaleAt(ctx, 880, 960, pop(T, TM.L(6).start), () => { clock(ctx, 880, 940, 100, 4, 55); rr(ctx, 760, 1060, 240, 70, 12); P(ctx, '#FFFFFF'); text(ctx, 'NOW 4:55 PM', 880, 1096, 34, C.red); });
  } },
  // #2 the note
  { line: 7, push: .05, fy: 1200, draw(ctx, T, lt, TM) { living(ctx, T);
      rr(ctx, 520, 560, 400, 900, 8); P(ctx, '#7A4E35'); rr(ctx, 560, 610, 320, 330, 6); P(ctx, null, '#5E3B27', 8); rr(ctx, 560, 990, 320, 400, 6); P(ctx, null, '#5E3B27', 8); ell(ctx, 870, 1040, 16, 16); P(ctx, C.yellow, INK, 4);
      if (T >= TM.L(9).start - .05) scaleAt(ctx, 720, 800, pop(T, TM.L(9).start, .3), () => sticky(ctx, 720, 800, 300, 230, 'Sorry we\nmissed you!', -.06, '#FFE98A', 40));
      if (T >= TM.L(10).start - .05) { const p = pop(T, TM.L(10).start, .3); scaleAt(ctx, 330, 1500, p, () => human(ctx, 330, 1860, Object.assign({ s: 1.6, mouth: T >= TM.L(11).start ? 'o' : 'flat', armR: .4 }, WAITER))); }
      if (T >= TM.L(11).start - .05) { line(ctx, [430, 1100, 505, 1100], C.red, 10); line(ctx, [490, 1085, 505, 1100, 490, 1115], C.red, 10); }
  } },
  // #1 the porch, twelve boxes
  { line: 12, push: .05, fy: 1300, draw(ctx, T, lt, TM) { porch(ctx, T);
      const t12 = TM.L(14).start; const shown = T < t12 - .05 ? 0 : Math.min(12, 1 + Math.floor((T - t12) * 18));
      for (let i = 0; i < shown; i++) { const r = Math.floor(i / 4), c = i % 4, bx = 160 + c * 120 + r * 40, by = 1640 - r * 112; scaleAt(ctx, bx, by - 50, pop(T, t12 + i / 18, .2), () => { box(ctx, bx, by, 118, 110, i); if (T >= TM.L(16).start - .05) { rr(ctx, bx - 40, by - 70, 80, 34, 4); P(ctx, '#FFFFFF', INK, 3); text(ctx, 'YOU', bx, by - 52, 24, INK); } }); }
      if (T >= TM.L(15).start - .05) { human(ctx, 820, 1860, Object.assign({ s: 1.5, mouth: 'smile', armL: .5, armR: .5 }, WAITER)); scaleAt(ctx, 740, 1050, pop(T, TM.L(15).start), () => speech(ctx, 740, 1050, "It's for my mom.", 44)); }
  } },
  // FOLLOW
  { line: 17, push: .08, fy: 1300, draw(ctx, T, lt, TM) { porch(ctx, T);
      garyAt(ctx, T, 540, 1700, 2.0, { bob: Math.abs(Math.sin(T * 5)) * -18, look: Math.sin(T * 2) });
      if (T >= TM.L(18).start - .05) { const u = easeOut((T - TM.L(18).start) * 3); box(ctx, 860, lerp(700, 1720, u), 170, 150, 1); }
  } },
  // SELF-OWN: Gary lives on your porch
  { line: 19, push: .05, fy: 1300, draw(ctx, T, lt, TM) { porch(ctx, T);
      box(ctx, 420, 1700, 260, 220, 0); box(ctx, 700, 1700, 220, 200, 2);
      const opened = T >= TM.L(21).start;
      if (opened) { ctx.beginPath(); ctx.moveTo(590, 1500); ctx.lineTo(540, 1440); ctx.lineTo(600, 1440); ctx.closePath(); P(ctx, '#D7A266'); ctx.beginPath(); ctx.moveTo(810, 1500); ctx.lineTo(860, 1440); ctx.lineTo(800, 1440); ctx.closePath(); P(ctx, '#D7A266'); }
      if (T >= TM.L(22).start - .05) scaleAt(ctx, 700, 1500, pop(T, TM.L(22).start, .3), () => { fries(ctx, 700, 1520, 1.3); sparkle(ctx, 610, 1280, .7, T); sparkle(ctx, 800, 1300, .6, T + 1); });
      garyAt(ctx, T, 420, 1480, 1.25, { face: 1, look: 1 });
      if (T >= TM.L(23).start - .05) scaleAt(ctx, 250, 1000, pop(T, TM.L(23).start, .3), () => { rr(ctx, 110, 820, 280, 360, 12); P(ctx, '#C9A27A'); rr(ctx, 130, 860, 240, 300, 6); P(ctx, '#FFFFFF'); text(ctx, 'SIGN HERE', 250, 900, 30, INK); ctx.beginPath(); ctx.moveTo(160, 1060); for (let i = 0; i < 8; i++) ctx.quadraticCurveTo(175 + i * 24, 980 + (i % 2) * 140, 190 + i * 24, 1050); ctx.strokeStyle = '#2D5BD0'; ctx.lineWidth = 6; ctx.stroke(); text(ctx, '- Gary', 300, 1120, 30, '#2D5BD0', 800); });
  } },
]};
})();
