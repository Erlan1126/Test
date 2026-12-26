// "First light" app icon (seven sun rays, picked Dec 23 2026; "Lit by the sun" polish picked Dec 25 2026). One drawing makes every icon file.
// Run from coach/app: node design/make-icons.cjs   Then: node scripts/inline-icons.mjs
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const app = path.resolve(__dirname, '..'), p = (...a) => path.join(app, ...a);
const RAYS = [[0, 800, 43], [-15, 828, 44], [-30, 866, 46], [-45, 918, 53], [-60, 866, 46], [-75, 828, 44], [-90, 800, 43]];
const ray = ([deg, x, r]) => ({ deg, d: `M400 853L${x} ${874 - r}A${r} ${r} 0 0 1 ${x} ${874 + r}L400 895A21 21 0 0 1 400 853Z` });
const LOOK = {
  light: { sky: ['#33224F', '#A94B76', '#F4966A'], cream: '#FFF9EE', croot: '#FFC062', gold: '#FFD27A', groot: '#FFA544', glow: '#FFC98A', glowA: .5 },
  dark: { sky: ['#171027', '#54304F', '#C0664A'], cream: '#FFF0DA', croot: '#F7A24C', gold: '#FFBE62', groot: '#FFA544', glow: '#F09A5E', glowA: .5 },
  tinted: { sky: ['#000000', '#1C1C1C', '#3A3A3A'], cream: '#FFFFFF', croot: '#C8C8C8', gold: '#C4C4C4', groot: '#9C9C9C', glow: '#FFFFFF', glowA: .1 },
};
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
// Each ray is gold at the sun and white at the tip. The plain fill="" stays as a fallback: the share picture reads it.
const rays = (l, id) => RAYS.map((q, i) => { const { deg, d } = ray(q), m = i === 3; return `<path fill="${m ? l.gold : l.cream}" style="fill:url(#${id}-${m ? 'g' : 'c'})" transform="rotate(${deg} 150 874)" d="${d}"/>`; }).join('\n');
// fit: 1 = the iPhone tile. Round crops (Android, social) need the fan smaller and centred on its own circle.
const ROUND = 'translate(512 512) scale(.9) translate(-497 -527)';
const lit = (id, a, b) => `<linearGradient id="${id}" x1="380" y1="0" x2="820" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${a}"/><stop offset=".3" stop-color="${mix(a, b, .42)}"/><stop offset=".65" stop-color="${mix(a, b, .85)}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
// The sky, and the light of the sun itself, low in the corner the rays come from (cx, cy follow the fan in round crops)
const defs = (id, l, round) => { const [cx, cy, r] = round ? [182, 848, 630] : [130, 900, 700];
  return `<defs><linearGradient id="${id}" x1="123" y1="0" x2="0" y2="1024" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${l.sky[0]}"/><stop offset=".55" stop-color="${l.sky[1]}"/><stop offset="1" stop-color="${l.sky[2]}"/></linearGradient><radialGradient id="${id}-s" cx="${cx}" cy="${cy}" r="${r}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${l.glow}" stop-opacity="${l.glowA}"/><stop offset=".45" stop-color="${l.glow}" stop-opacity="${+(l.glowA * .35).toFixed(3)}"/><stop offset="1" stop-color="${l.glow}" stop-opacity="0"/></radialGradient>${lit(id + '-c', l.croot, l.cream)}${lit(id + '-g', l.groot, l.gold)}</defs>`; };
const sky = (id, box) => `<rect ${box} fill="url(#${id})"/><rect ${box} fill="url(#${id}-s)"/>`;
const FULL = 'width="1024" height="1024"', MOVE = 'translate(26 -26)';
const art = (look, { round, id = 'sky', cls = '' } = {}) => { const l = LOOK[look], g = `<g transform="${MOVE}">\n${rays(l, id)}\n</g>`;
  return `${defs(id, l, round)}\n${sky(id, FULL)}\n` + (round ? `<g transform="${ROUND}">${g}</g>` : cls ? `<g class="${cls}">${g}</g>` : g); };
const svg = (inner, note = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${note && `<!-- ${note} -->`}${inner}</svg>\n`;
// Android's 108 grid shows its middle 72, so the drawing sits in the middle two thirds of a full-bleed sky.
const fg = () => { const l = LOOK.light; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-256 -256 1536 1536">${defs('sky', l, true)}${sky('sky', 'x="-256" y="-256" width="1536" height="1536"')}<g transform="${ROUND}"><g transform="${MOVE}">${rays(l, 'sky')}</g></g></svg>`; };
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
    <group android:translateX="${a(18 + 512 * k + .9 * k * (26 - 497))}" android:translateY="${a(18 + 512 * k + .9 * k * (-26 - 527))}" android:scaleX="${a(.9 * k)}" android:scaleY="${a(.9 * k)}">
${RAYS.map((q) => { const { deg, d } = ray(q); return `        <group android:rotation="${deg}" android:pivotX="150" android:pivotY="874"><path android:fillColor="#FF000000" android:pathData="${d.replace(/(\d)([A-Z])/g, '$1 $2')}"/></group>`; }).join('\n')}
    </group>
</vector>
`);
  fs.writeFileSync(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#33224F</color>\n</resources>\n`);
  // In-app mark (#i-mark) and the opening's icon
  const ic = p('www/icons.svg'); let t = fs.readFileSync(ic, 'utf8'), n = 0;
  t = t.replace(/<symbol id="i-mark"[\s\S]*?<\/symbol>/, () => (n++, `<symbol id="i-mark" viewBox="0 0 1024 1024">${art('light', { id: 'mk-sky' })}\n</symbol>`)); fs.writeFileSync(ic, t);
  const ih = p('www/index.html'); let h = fs.readFileSync(ih, 'utf8');
  h = h.replace(/(<div class="intro-mark">)<svg[\s\S]*?<\/svg>/, (_, a) => (n++, `${a}<svg viewBox="0 0 1024 1024">${art('light', { id: 'in-sky', cls: 'intro-sun' })}\n</svg>`)); fs.writeFileSync(ih, h);
  if (n !== 2) throw new Error('mark not found in icons.svg or index.html');
  await b.close();
})();
