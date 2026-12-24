// "First light" app icon (seven sun rays, picked Dec 23 2026). One drawing makes every icon file.
// Run from coach/app: node design/make-icons.cjs   Then: node scripts/inline-icons.mjs
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const app = path.resolve(__dirname, '..'), p = (...a) => path.join(app, ...a);
const RAYS = [[0, 790, 40], [-15, 810, 40], [-30, 850, 40], [-45, 920, 50], [-60, 850, 40], [-75, 810, 40], [-90, 790, 40]];
const ray = ([deg, x, r]) => ({ deg, d: `M400 854L${x} ${874 - r}A${r} ${r} 0 0 1 ${x} ${874 + r}L400 894A20 20 0 0 1 400 854Z` });
const rays = (cream, gold) => RAYS.map((q, i) => { const { deg, d } = ray(q); return `<path fill="${i === 3 ? gold : cream}" transform="rotate(${deg} 150 874)" d="${d}"/>`; }).join('\n');
const LOOK = {
  light: { sky: ['#3E2A5C', '#B4567A', '#F08F62'], cream: '#FFF8EC', gold: '#FFD98C' },
  dark: { sky: ['#1E1630', '#5E3352', '#C46A4C'], cream: '#FFEFD6', gold: '#FFB95E' },
  tinted: { sky: ['#000000', '#1C1C1C', '#3A3A3A'], cream: '#FFFFFF', gold: '#C4C4C4' },
};
// fit: 1 = the iPhone tile. Round crops (Android, social) need the fan smaller and centred on its own circle.
const ROUND = 'translate(512 512) scale(.9) translate(-497 -527)';
const grad = (id, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1024" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`;
const art = (look, { round, id = 'sky', cls = '' } = {}) => { const l = LOOK[look]; const g = `<g transform="translate(28 -28)">\n${rays(l.cream, l.gold)}\n</g>`;
  return `<defs>${grad(id, l.sky)}</defs>\n<rect width="1024" height="1024" fill="url(#${id})"/>\n` + (round ? `<g transform="${ROUND}">${g}</g>` : cls ? `<g class="${cls}">${g}</g>` : g); };
const svg = (inner, note = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${note && `<!-- ${note} -->`}${inner}</svg>\n`;
// Android's 108 grid shows its middle 72, so the drawing sits in the middle two thirds of a full-bleed sky.
const fg = () => { const l = LOOK.light; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-256 -256 1536 1536"><defs>${grad('sky', l.sky)}</defs><rect x="-256" y="-256" width="1536" height="1536" fill="url(#sky)"/><g transform="${ROUND}"><g transform="translate(28 -28)">${rays(l.cream, l.gold)}</g></g></svg>`; };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage();
  const png = async (s, size, out, clip = '0') => { await pg.setViewportSize({ width: size, height: size });
    await pg.setContent(`<style>*{margin:0}html,body{background:transparent}div{width:${size}px;height:${size}px;border-radius:${clip};overflow:hidden}svg{display:block;width:100%;height:100%}</style><div>${s}</div>`);
    fs.mkdirSync(path.dirname(out), { recursive: true }); await pg.screenshot({ path: out, omitBackground: clip !== '0' }); };
  const note = 'First light: seven sun rays, one per day of the shot week. Made by design/make-icons.cjs';
  const L = svg(art('light'), note), D = svg(art('dark'), note + ', dark'), T = svg(art('tinted'), note + ', tinted (greyscale)'), R = svg(art('light', { round: true }), note + ', for round crops');
  fs.writeFileSync(p('design/app-icon.svg'), L); fs.writeFileSync(p('design/app-icon-dark.svg'), D); fs.writeFileSync(p('design/app-icon-tinted.svg'), T); fs.writeFileSync(p('design/profile-photo.svg'), R);
  const ios = p('ios/App/App/Assets.xcassets/AppIcon.appiconset');
  await png(L, 1024, `${ios}/AppIcon-1024.png`); await png(D, 1024, `${ios}/AppIcon-1024-dark.png`); await png(T, 1024, `${ios}/AppIcon-1024-tinted.png`);
  await png(L, 512, p('../server/app/icon.png'), '22.37%'); await png(L, 180, p('../server/app/apple-icon.png'));
  const res = p('android/app/src/main/res');
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await png(fg(), 108 * k, `${res}/mipmap-${d}/ic_launcher_foreground.png`);
    await png(L, 48 * k, `${res}/mipmap-${d}/ic_launcher.png`, '22.37%'); await png(R, 48 * k, `${res}/mipmap-${d}/ic_launcher_round.png`, '50%');
  }
  const out = process.argv[2]; if (out) { await png(L, 512, `${out}/play-listing-icon-512.png`); await png(R, 1080, `${out}/profile-photo-1080.png`); }
  // Themed Android icon: the same rays as flat shapes on the 108 grid (18 = the 72 window's edge).
  const k = 72 / 1024, a = (x) => +x.toFixed(4);
  fs.writeFileSync(`${res}/drawable/ic_launcher_monochrome.xml`, `<?xml version="1.0" encoding="utf-8"?>
<!-- Themed icon (Android 13+): the seven sun rays as flat shapes, on the same grid as the colour icon. Made by design/make-icons.cjs -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <group android:translateX="${a(18 + 512 * k + .9 * k * (28 - 497))}" android:translateY="${a(18 + 512 * k + .9 * k * (-28 - 527))}" android:scaleX="${a(.9 * k)}" android:scaleY="${a(.9 * k)}">
${RAYS.map((q) => { const { deg, d } = ray(q); return `        <group android:rotation="${deg}" android:pivotX="150" android:pivotY="874"><path android:fillColor="#FF000000" android:pathData="${d.replace(/(\d)([A-Z])/g, '$1 $2')}"/></group>`; }).join('\n')}
    </group>
</vector>
`);
  fs.writeFileSync(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#3E2A5C</color>\n</resources>\n`);
  // In-app mark (#i-mark) and the opening's icon
  const ic = p('www/icons.svg'); let t = fs.readFileSync(ic, 'utf8'), n = 0;
  t = t.replace(/<symbol id="i-mark"[\s\S]*?<\/symbol>/, () => (n++, `<symbol id="i-mark" viewBox="0 0 1024 1024">${art('light', { id: 'mk-sky' })}\n</symbol>`)); fs.writeFileSync(ic, t);
  const ih = p('www/index.html'); let h = fs.readFileSync(ih, 'utf8');
  h = h.replace(/(<div class="intro-mark">)<svg[\s\S]*?<\/svg>/, (_, a) => (n++, `${a}<svg viewBox="0 0 1024 1024">${art('light', { id: 'in-sky', cls: 'intro-sun' })}\n</svg>`)); fs.writeFileSync(ih, h);
  if (n !== 2) throw new Error('mark not found in icons.svg or index.html');
  await b.close();
})();
