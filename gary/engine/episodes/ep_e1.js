// e1: Gary Ranks People at the Office Party. Line indexes follow episodes/e1.json.
(() => {
const BOSS = { skin: C.skin[0], shirt: C.navy, pants: '#2A2F45', tie: C.red, hairStyle: 'bald', hat: 'santa' };
const SWEATER = { skin: C.skin[2], shirt: '#2E8B57', pants: '#3B3F58', hair: '#1E1A1A' };
const PLATE = { skin: C.skin[1], shirt: C.purple, pants: '#33364D', hair: '#5A3A22', hairStyle: 'long' };
function party(ctx, T, dark = 0, ban = false) {
  wall(ctx, '#4A3F7A', '#C9A27A', 1480);
  ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 0; x < W; x += 120) ctx.fillRect(x, 0, 60, 1480);
  windowCity(ctx, 80, 690, 340, 400, true, T);
  stringLights(ctx, 560, T);
  if (ban) banner(ctx, 'HOLIDAY PARTY', 790, 1060, 460, '#C93A3A');
  if (dark) { ctx.fillStyle = `rgba(10,8,25,${dark})`; ctx.fillRect(0, 0, W, H); }
}
function notes(ctx, T, x, y, n = 3, col = '#FFFFFF') { for (let i = 0; i < n; i++) { const u = (T * .8 + i / n) % 1; ctx.save(); ctx.globalAlpha = 1 - u; note(ctx, x + Math.sin(u * 6 + i) * 40 + i * 40, y - u * 300, 1.1, col); ctx.restore(); } }
function garyAt(ctx, T, x, y, s, o = {}) { gary(ctx, x, y, Object.assign({ s, beak: window.TMref.beak(T), blink: (T % 3.1) < .12 ? 1 : 0, bob: Math.sin(T * 3) * 3 }, o)); }
let TMg = null;
window.EP = { shots: [
  // HOOK: boss already singing on frame 0
  { line: 0, push: .06, fy: 1200, draw(ctx, T, lt, TM) { TMg = TM; party(ctx, T, 0, true);
      rr(ctx, 160, 1560, 560, 90, 12); P(ctx, '#7A2E2E');
      human(ctx, 430, 1570, Object.assign({ s: 1.6, mouth: 'sing', t: T, armR: 2.6, armL: .5 + Math.sin(T * 4) * .3, bob: Math.sin(T * 8) * 6 }, BOSS));
      mic(ctx, 430 + 155, 1570 - 1.6 * 430, -.3, 1.6);
      notes(ctx, T, 700, 980, 3, C.yellow);
      human(ctx, 140, 1860, { s: 1.0, shirt: C.pink, hairStyle: 'bun', hair: '#2B1B12', mouth: 'o', armL: 2.9, armR: 2.9 });
      garyAt(ctx, T, 920, 1880, 1.0, { face: -1, look: -1 });
  } },
  // #3 ugly sweater
  { line: 2, zoom: 1, push: .05, fy: 1100, draw(ctx, T, lt, TM) { party(ctx, T);
      const lit = T >= TM.w(4, 1) ? T : undefined;
      human(ctx, 540, 1700, Object.assign({ s: 2.1, mouth: T >= TM.w(5, 1) ? 'grin' : 'flat', sweaterLights: lit === undefined ? -1 : lit, armL: .3, armR: .3 }, SWEATER));
      if (lit === undefined) { /* bulbs drawn off */ }
      if (T >= TM.w(5, 1)) notes(ctx, T, 620, 1050, 4, C.yellow);
      if (T >= TM.L(6).start - .05) { // the toast
        const p = pop(T, TM.L(6).start, .3);
        scaleAt(ctx, 880, 1500, p, () => { human(ctx, 880, 1880, { s: 1.2, shirt: '#E7E2D6', tie: C.blue, hair: '#6B4A2B', armR: 2.8, mouth: 'o' }); rr(ctx, 958, 1180, 40, 70, 8); P(ctx, '#F7E7A0'); });
        speech(ctx, 790, 1000, 'To a great year...', 40);
      }
  } },
  // #2 the plate
  { line: 7, push: .05, fy: 1150, draw(ctx, T, lt, TM) { party(ctx, T);
      table(ctx, 260, 1430, 420, '#8B5E3C'); rr(ctx, 60, 1400, 400, 40, 6); P(ctx, '#FFFFFF');
      const hands = human(ctx, 640, 1830, Object.assign({ s: 1.75, mouth: T >= TM.L(9).start ? 'smile' : 'flat', armL: .75, armR: .75 }, PLATE));
      const px = 640, py = 1830 - 1.75 * 250; const wob = T > TM.w(12, 2) ? Math.sin(T * 30) * 4 * Math.max(0, 1 - (T - TM.w(12, 2)) * 2) : 0;
      ctx.save(); ctx.translate(wob, 0);
      plate(ctx, px, py, 1.9);
      if (T >= TM.L(10).start - .05) for (let i = 0; i < 6; i++) scaleAt(ctx, px - 110 + (i % 3) * 70, py - 20 - Math.floor(i / 3) * 40, pop(T, TM.L(10).start + i * .07, .22), () => meatball(ctx, px - 110 + (i % 3) * 70, py - 20 - Math.floor(i / 3) * 40, 28));
      if (T >= TM.L(11).start - .05) for (let i = 0; i < 4; i++) scaleAt(ctx, px + 60 + (i % 2) * 60, py - 40 - Math.floor(i / 2) * 46, pop(T, TM.L(11).start + i * .08, .22), () => shrimp(ctx, px + 60 + (i % 2) * 60, py - 40 - Math.floor(i / 2) * 46, .8, i));
      if (T >= TM.w(12, 2) - .05) scaleAt(ctx, px, py - 90, pop(T, TM.w(12, 2), .32), () => cake(ctx, px, py - 80, 1.25));
      ctx.restore();
      if (T >= TM.L(9).start - .05 && T < TM.L(10).start + .6) scaleAt(ctx, 500, 760, pop(T, TM.L(9).start, .25), () => speech(ctx, 500, 760, "I'm just grabbing a little.", 42));
  } },
  // #1 the boss karaoke, 8 minutes, a love song to accounting
  { line: 13, push: .06, fy: 1150, draw(ctx, T, lt, TM) { party(ctx, T);
      rr(ctx, 520, 640, 520, 320, 16); P(ctx, '#15131F'); rr(ctx, 540, 660, 480, 280, 10); P(ctx, '#2C2350', null);
      if (T >= TM.L(16).start - .05) scaleAt(ctx, 780, 740, pop(T, TM.L(16).start), () => text(ctx, '8:00', 780, 740, 96, C.yellow));
      if (T >= TM.L(17).start - .05 && T < TM.L(18).start - .05) scaleAt(ctx, 780, 860, pop(T, TM.L(17).start), () => text(ctx, '\u2665 LOVE SONG \u2665', 780, 860, 50, '#FF8AD8'));
      if (T >= TM.L(18).start - .05) { scaleAt(ctx, 780, 860, pop(T, TM.L(18).start), () => text(ctx, '\u2665 TO ACCOUNTING \u2665', 780, 860, 38, '#FFFFFF')); }
      human(ctx, 340, 1640, Object.assign({ s: 1.75, mouth: 'sing', t: T, armR: 2.5, armL: T >= TM.L(17).start ? 2.3 : .3, bob: Math.sin(T * 6) * 5 }, BOSS));
      mic(ctx, 340 + 170, 1640 - 1.75 * 430, -.35, 1.7);
      if (T >= TM.L(17).start) { const u = (T * 1.2) % 1; ctx.save(); ctx.globalAlpha = 1 - u; text(ctx, '♥', 300 + u * 60, 760 - u * 260, 90, '#FF5C8A'); ctx.restore(); }
      if (T >= TM.L(18).start) { rr(ctx, 700, 1500, 300, 200, 10); P(ctx, '#FFFFFF'); for (let r = 0; r < 4; r++) line(ctx, [720, 1540 + r * 40, 980, 1540 + r * 40], '#9FB9D9', 4); text(ctx, '$ $ $', 850, 1480, 50, C.green); }
      garyAt(ctx, T, 930, 1880, .85, { face: -1, look: -1, blink: .35 });
  } },
  // FOLLOW: Gary center, moving
  { line: 19, push: .08, fy: 1300, draw(ctx, T, lt, TM) { const dark = T >= TM.L(20).start ? clamp((T - TM.L(20).start) * 2, 0, .55) : 0; party(ctx, T, dark);
      garyAt(ctx, T, 540, 1600, 2.0, { bob: Math.abs(Math.sin(T * 5)) * -18, look: Math.sin(T * 2) });
  } },
  // SELF-OWN: Gary crashed the party
  { line: 21, push: .05, fy: 1300, draw(ctx, T, lt, TM) { party(ctx, T, 0, true);
      table(ctx, 540, 1380, 900, '#8B5E3C'); rr(ctx, 100, 1350, 880, 40, 6); P(ctx, '#FFFFFF');
      const ate = T >= TM.w(23, 4); const left = ate ? Math.max(0, 6 - Math.floor((T - TM.w(23, 4)) * 10)) : 6;
      for (let i = 0; i < left; i++) shrimp(ctx, 300 + (i % 3) * 50 - Math.floor(i / 3) * 0, 1330 - Math.floor(i / 3) * 50 - (i % 3 === 1 ? 20 : 0), .9, i * .7);
      garyAt(ctx, T, 620, 1350, 1.2, { face: -1, look: -1 });
      if (T >= TM.L(24).start) { const gx = 620 - 1.2 * 150, gy = 1350 - 1.2 * 280; line(ctx, [gx, gy, gx - 60, gy + 90, gx - 140, gy + 120, gx - 230, gy + 80], INK, 30); line(ctx, [gx, gy, gx - 60, gy + 90, gx - 140, gy + 120, gx - 230, gy + 80], '#2E7D46', 20); for (let i = 0; i < 5; i++) { ell(ctx, gx - 30 - i * 48, gy + 60 + Math.sin(i) * 40, 11, 11); P(ctx, ['#FF4D4D', '#FFD23F', '#4DD2FF'][i % 3], INK, 3); } }
      if (T >= TM.L(25).start - .05) { const p = pop(T, TM.L(25).start, .35);
        scaleAt(ctx, 300, 840, p, () => { rr(ctx, 120, 560, 360, 470, 14); P(ctx, '#C9A227'); rr(ctx, 150, 590, 300, 300, 8); P(ctx, '#FFF7DF'); gary(ctx, 300, 880, { s: .62 }); rr(ctx, 150, 910, 300, 96, 6); P(ctx, '#2A2833', null); text(ctx, 'EMPLOYEE', 300, 940, 38, C.yellow); text(ctx, 'OF THE MONTH', 300, 980, 30, '#FFFFFF'); });
        for (let i = 0; i < 3; i++) sparkle(ctx, 140 + i * 160, 560 + (i % 2) * 480, .8, T + i); }
  } },
]};
})();
