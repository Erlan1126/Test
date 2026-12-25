// scene.js — Design (Dec 16, next update; approved by him 04:45 UTC). One scene for the whole app: sky, sun or moon,
// a calm sea with a soft light column and ripples. Styles: app.css section 47 and 65.
// Dec 19 (his note in the simulator: "the only thing that should move are the squares"): the scene is pinned to the
// screen. Every layer is position:fixed and one screen tall; the page scrolls over it. Coordinates read from the page
// (rect + scrollY) are where things sit when the page is at the top, which is where the pinned scene shows them.
// The sand shore lived at the end of the scroll, so the tabs have none: a pinned scene has no end of the page. The setup
// steps are single screens, so they keep the beach he approved on Dec 16 (Design 74), below the last button.
// Self-contained: it only adds classes on <html> and its own layers (#scene-sea on Today, #scene-band on other screens),
// and it never edits app state. It redraws itself when #screen is re-rendered or changes height, so app.js needs no
// call; drawScene()/redrawScene() are exported for an explicit redraw (for example right after a tab switch).
// Today's sky phase and sun position come from app.js (.sky[data-tod] and --sun-x from sunTimes/skyBand).

const root = document.documentElement;
// The approved look: mixed clouds + coast art, serif display font with the darker ink, glass cards, sunrise ring colors.
root.classList.add("art-mix", "art-coast", "art-clouds", "font-b", "ink-d", "card-glass", "card-sun");

const memo = { sk: null, tod: null };
// Before Today has drawn once (Welcome, Setup), use app.css's sky colors for the phase of the local hour.
const SKY = { light: { dawn: ["#C9BEE4", "#F2D6CC", "#F6E9E1"], day: ["#93C2E6", "#CBE1EF", "#E9EFF0"], evening: ["#E8AA98", "#F3D5CA", "#F6E8E0"], night: ["#7E8DBE", "#C9CFE3", "#ECE9EA"] },
  dark: { dawn: ["#3E2F52", "#2C1F28", "#1C1517"], day: ["#22466A", "#1C2A37", "#18171A"], evening: ["#7E3A36", "#371D1C", "#1A1311"], night: ["#172246", "#12162B", "#151319"] } };
const hourTod = () => { const h = new Date().getHours(); return h >= 5 && h < 9 ? "dawn" : h >= 9 && h < 16 ? "day" : h >= 16 && h < 19 ? "evening" : "night"; };
const R = (el) => el.getBoundingClientRect();
const pageH = () => Math.max(root.scrollHeight, document.body.scrollHeight, innerHeight);
const rng = (seed) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

function whichScreen() {
  const nav = document.getElementById("tabs");
  if (nav && !nav.hidden) return nav.querySelector("button.on")?.dataset.tab || "today";
  if (document.querySelector("#screen .brand-lockup")) return "welcome";
  if (document.querySelector("#screen form#s, #screen form#f, #screen .steps[aria-label=Setup]")) return "setup";
  return null;
}

/* ---------- Today: clouds + coast art inside the sky, then the sea down the whole page ---------- */
function todayArt(sky) {
  if (sky.querySelector("svg.art")) return;
  const fade = (id, cls) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="${cls}"/><stop offset="1" class="${cls}" style="stop-opacity:0"/></linearGradient>`;
  const svg = (inner) => `<svg class="art" viewBox="0 0 400 118" preserveAspectRatio="none" aria-hidden="true"><defs>${fade("fh1", "s-h1")}${fade("fh2", "s-h2")}${fade("fsea", "s-sea")}</defs>${inner}</svg>`;
  sky.insertAdjacentHTML("afterbegin", svg(
    `<g class="cl"><ellipse cx="64" cy="40" rx="46" ry="11"/><ellipse cx="92" cy="33" rx="28" ry="12"/><ellipse cx="48" cy="34" rx="20" ry="9"/></g>
     <g class="cl"><ellipse cx="236" cy="62" rx="58" ry="10"/><ellipse cx="262" cy="54" rx="30" ry="12"/><ellipse cx="214" cy="56" rx="22" ry="9"/></g>
     <g class="cl"><ellipse cx="352" cy="24" rx="34" ry="7"/><ellipse cx="368" cy="19" rx="18" ry="8"/></g>`));
  sky.insertAdjacentHTML("beforeend", svg(
    `<path class="hd" d="M0 66 C28 56 60 50 94 57 C122 63 150 71 196 74 L0 74 Z"/>
     <rect class="sea-r" fill="url(#fsea)" x="0" y="74" width="400" height="44"/>`));
}

/** Keeps the sun or moon SUN_GAP px clear of every word and button at the top of Today (Polish, Dec 24: at noon it touched
 *  "Day 4 of your shot week"). It moves the shortest way that is free, down or to a side, never under the horizon `hz`.
 *  --sl and --sb place the sun and its glow (app.css); the pinned copy of the sky takes them along. */
const SUN_GAP = 14;
function clearSun(sky, sun, hz) {
  ["--sl", "--sb"].forEach((p) => sky.style.removeProperty(p));
  const s = R(sun), box = R(sky), r = s.width / 2, x = s.left + r, y = s.top + r;
  const words = [...sky.querySelectorAll(".nav button")].map(R), tw = document.createTreeWalker(sky, NodeFilter.SHOW_TEXT), rg = document.createRange();
  while (tw.nextNode()) if (tw.currentNode.data.trim() && !tw.currentNode.parentElement.closest("button")) { rg.selectNodeContents(tw.currentNode); words.push(...rg.getClientRects()); }
  const free = (cx, cy) => words.every((w) => w.width < 2 || Math.hypot(Math.max(w.left - cx, 0, cx - w.right), Math.max(w.top - cy, 0, cy - w.bottom)) >= r + SUN_GAP);
  if (free(x, y)) return;
  const down = Math.max(0, hz - scrollY - (y + r)); let best = null;
  for (let dy = 0; dy <= down; dy++) for (let dx = 0; dx < innerWidth; dx += 2) {
    const far = Math.hypot(dx, dy); if (best && far >= best.far) break;
    const cx = [x + dx, x - dx].find((c) => c - r >= 8 && c + r <= innerWidth - 8 && free(c, y + dy));
    if (cx != null) { best = { far, dx: cx - x, dy }; break; }
  }
  if (!best) return;
  sky.style.setProperty("--sl", `${(x + best.dx - box.left).toFixed(1)}px`, "important");
  sky.style.setProperty("--sb", `${(box.bottom - s.bottom - best.dy).toFixed(1)}px`, "important");
}

function drawSea(sky) {
  const sun = sky.querySelector(".sun");
  root.classList.add("sea-on");
  document.getElementById("scene-sea")?.remove();
  const art = [...sky.querySelectorAll("svg.art")].pop(); if (!art) return;
  const ar = R(art), hz = ar.top + scrollY + 74 * (ar.height / 118), top = hz;
  if (sun) clearSun(sky, sun, hz);
  const H = Math.max(innerHeight - top, 240), W = innerWidth, sx = sun ? R(sun).left + sun.offsetWidth / 2 : W * 0.6;
  const r = rng(7), night = sky.dataset.tod === "night";
  // ripples: short, slightly wavy strokes that fade at both ends
  const lines = [`<defs><linearGradient id="rip" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="rp0"/><stop offset=".5" class="rp1"/><stop offset="1" class="rp0"/></linearGradient></defs>`];
  const c1 = document.querySelector("#screen .card, #screen section.ring, #screen .ring"), stop = c1 ? R(c1).top + scrollY - top - 8 : H; // never behind or between the cards
  for (let i = 0; i < Math.round(H / 26); i++) {
    const y = 14 + r() * (H - 150), w = 14 + r() * 46 * (0.6 + y / H), x = r() * (W - w), a = 0.4 + r() * 0.6, op = (0.12 + r() * 0.18) * (1 - (y / H) * 0.5);
    if (y > stop) continue;
    lines.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(w / 2).toFixed(0)} ${(-a).toFixed(1)} ${w.toFixed(0)} 0" stroke="url(#rip)" stroke-width="${(1 + y / H).toFixed(1)}" stroke-linecap="round" fill="none" opacity="${op.toFixed(2)}"/>`);
  }
  // reflection: one soft column that widens toward the viewer, plus 3 staggered faint highlights
  const RX = night ? 13 : 24, L = night ? 300 : 420, kx = 400 / ar.width;
  const sh = [[16 + r() * 8, -1], [46 + r() * 14, 1], [96 + r() * 24, -0.6]].map(([d, side], i) => {
    const w = [16, 11, 20][i] * (0.8 + r() * 0.4);
    return { d, x0: sx + side * (3 + r() * 5) - w / 2, w, amp: 0.4 + r() * 0.4, sw: 1.1 + r() * 0.5, op: (night ? 0.22 : 0.3) * (1 - i * 0.22) };
  });
  const topW = RX * 1.3, botW = RX * 4.2, y0 = 0;
  const col = `<path d="M${sx - topW / 2} ${y0} L${sx + topW / 2} ${y0} L${sx + botW / 2} ${y0 + L} L${sx - botW / 2} ${y0 + L} Z" fill="url(#rcol)" filter="url(#rblur)"/>`;
  const shim = sh.map((h) => { const y = y0 + h.d, x = h.x0, x2 = h.x0 + h.w, m = (x + x2) / 2;
    return `<path class="glim" d="M${x.toFixed(1)} ${y.toFixed(1)} C${((x + m) / 2).toFixed(1)} ${(y - h.amp).toFixed(1)} ${((m + x2) / 2).toFixed(1)} ${(y + h.amp).toFixed(1)} ${x2.toFixed(1)} ${y.toFixed(1)}" stroke="url(#rsh)" stroke-width="${h.sw.toFixed(1)}" stroke-linecap="round" fill="none" opacity="${h.op.toFixed(2)}" filter="url(#rsoft)"/>`; }).join("");
  const rdefs = `<defs><linearGradient id="rcol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="rc0"/><stop offset=".35" class="rc1"/><stop offset="1" class="rc2"/></linearGradient>
    <linearGradient id="rsh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="rs0"/><stop offset=".5" class="rs1"/><stop offset="1" class="rs0"/></linearGradient>
    <filter id="rblur" x="-1" y="-.1" width="3" height="1.2"><feGaussianBlur stdDeviation="${night ? 9 : 13}"/></filter>
    <filter id="rsoft" x="-.2" y="-4" width="1.4" height="9"><feGaussianBlur stdDeviation=".6"/></filter></defs>`;
  // clouds never sit across the sun or moon
  const svx = sx * kx;
  sky.querySelectorAll("svg.art g.cl").forEach((g) => { const b = g.getBBox(), c = b.x + b.width / 2, gap = b.width / 2 + 36;
    if (Math.abs(c - svx) < gap) {
      let t = c < svx ? svx - gap : svx + gap; if (t + b.width / 2 > 400 || t - b.width / 2 < 0) t = c < svx ? svx + gap : svx - gap;
      if (t + b.width / 2 <= 400 && t - b.width / 2 >= 0) g.setAttribute("transform", `translate(${(t - c).toFixed(0)} 0)`); else g.remove(); } });
  if (sun) { const sb = R(sun).bottom + scrollY - hz; sun.style.clipPath = sb > 0 ? `inset(-300px -300px ${sb.toFixed(0)}px -300px)` : ""; }
  // goal-hit sparkles (hidden until :root:has(.goal-hit))
  const spk = Array.from({ length: 9 }, (_, i) => { const d = 10 + i * 22 + r() * 10, x = sx + (r() - 0.5) * (RX * 1.3 + d * 0.5), s = 2.2 + r() * 1.6;
    return `<path class="spk" style="--d:${(i * 0.11).toFixed(2)}s" transform="translate(${x.toFixed(1)} ${(y0 + d).toFixed(1)})" d="M0 ${-s * 2} L${s * 0.4} ${-s * 0.4} L${s * 2} 0 L${s * 0.4} ${s * 0.4} L0 ${s * 2} L${-s * 0.4} ${s * 0.4} L${-s * 2} 0 L${-s * 0.4} ${-s * 0.4}Z"/>`; }).join("");
  document.body.insertAdjacentHTML("afterbegin", `<div id="scene-sea" aria-hidden="true" style="top:${top}px;height:${H}px;--hz:${top.toFixed(0)}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${lines.join("")}<g class="refl${night ? " moon" : ""}">${rdefs}${col}${shim}<g class="sparkle">${spk}</g></g></svg></div>`);
  pinSky(sky);
}

// Today's sky (gradient, clouds, headland, sun and its glow) is drawn by app.css on the .sky header, which scrolls.
// A copy of that header without its text is pinned behind the page and the header's own art is hidden (app.css 65),
// so the words scroll and the sky stays. The copy keeps the class and the sun variables, so it is styled identically.
function pinSky(sky) {
  document.getElementById("scene-sky")?.remove();
  const b = R(sky), fx = sky.cloneNode(true);
  [...fx.children].forEach((c) => { if (!c.matches("svg.art, .sun, .glint, .scape")) c.remove(); });
  fx.id = "scene-sky"; fx.setAttribute("aria-hidden", "true"); fx.removeAttribute("data-pin"); fx.removeAttribute("aria-label");
  fx.style.top = `${(b.top + scrollY).toFixed(1)}px`; fx.style.left = `${b.left.toFixed(1)}px`;
  fx.style.width = `${b.width.toFixed(1)}px`; fx.style.height = `${b.height.toFixed(1)}px`;
  document.getElementById("scene-sea")?.insertAdjacentElement("afterend", fx);
  sky.dataset.pin = "1";
}

/** Log in, sign-up and setup at large text or on a narrow phone: when the sun or moon would come within 8 px of a word or a button,
 *  it moves to the nearest free place on the right half of the sky, never lower than `low`. With no free place it isn't drawn. */
function offWords(screen, sun, low) {
  const at = [...screen.querySelectorAll("button, input, select")].map(R), tw = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT), rg = document.createRange();
  while (tw.nextNode()) if (tw.currentNode.data.trim() && !tw.currentNode.parentElement.closest("button, select")) { rg.selectNodeContents(tw.currentNode); at.push(...rg.getClientRects()); }
  const near = at.filter((b) => b.width > 1 && b.height > 1).map((b) => ({ left: b.left, right: b.right, top: b.top + scrollY, bottom: b.bottom + scrollY }));
  const gap = (x, y) => Math.min(...near.map((b) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)))) - sun.r;
  if (!near.length || gap(sun.x, sun.y) >= 8) return sun;
  let best = null;
  for (let y = Math.min(sun.y, ...near.map((b) => b.top + sun.r)); y <= low; y += 2) for (let x = innerWidth / 2; x <= innerWidth - 28; x += 2) {
    const far = Math.hypot(x - sun.x, y - sun.y); if ((!best || far < best.far) && gap(x, y) >= 12) best = { x, y, r: sun.r, far };
  }
  return best || { x: sun.x, y: sun.y, r: 0, none: true };
}

/* ---------- Coach, Progress, You, Welcome, Setup: the same scene behind the whole page ---------- */
function drawBand(tab, tod) {
  const W = innerWidth, screen = document.getElementById("screen");
  root.classList.add("sea-on", "tab-art", "tab-" + tab);
  const sk = memo.sk || SKY[matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"][tod];
  sk.forEach((v, i) => root.style.setProperty("--sk" + (i + 1), v));
  document.getElementById("scene-band")?.remove();
  let hz, sun, words = []; // words: the heading's lines and Back, on setup only, so clouds and the hill stay out of them
  if (tab === "welcome") {
    const mk = document.querySelector(".brand-lockup svg"); const b = mk ? R(mk) : { bottom: 140, left: 20, width: 48 };
    hz = b.bottom + scrollY + 14; sun = { x: b.left + b.width / 2, r: 0 }; // the logo mark is the sun
  } else if (tab === "coach") {
    const pr = document.querySelector(".coach-top .presence"); const b = pr ? R(pr) : { bottom: 140, left: W / 2 - 36, width: 72 };
    hz = b.bottom + scrollY + 10; sun = { x: b.left + b.width / 2, r: 0 }; // the coach orb is the sun
  } else {
    const h = screen?.querySelector("h1"); const hb = h ? R(h) : { bottom: 170 };
    hz = hb.bottom + scrollY + 16;
    // the sun sits beside the heading's last line, at least 44 px clear of every line it shares a height with
    let lines = []; if (h) { const rg = document.createRange(); rg.selectNodeContents(h); lines = [...rg.getClientRects()]; }
    if (tab === "setup") words = [...lines, ...[...screen.querySelectorAll("button")].map(R).filter((b) => b.height && b.bottom <= hb.top + 4)].map((l) => ({ left: l.left - 6, right: l.right + 6, top: l.top + scrollY, bottom: l.bottom + scrollY }));
    const sy = hb.bottom - 22, want = Math.max(W * 0.84, ...lines.filter((l) => l.bottom > sy - 18 && l.top < sy + 18).map((l) => l.right + 44));
    // QA Dec 17: on narrow phones there is no room beside the last line, so the sun rises above the heading instead,
    // at the right edge and 12 pt clear of the title's top (never clamped onto the text).
    const still = tab === "setup" && screen.querySelector(".steps") && innerHeight >= 740 && !("bigType" in root.dataset); // same screens as the css: the sun holds still
    sun = want <= W - 30 && !still ? { x: want, y: sy + scrollY, r: 15 } : { x: W - 34, y: (hb.top ?? hb.bottom - 40) - 15 - 12 + scrollY, r: 15 };
    if (tab === "setup") sun = offWords(screen, sun, hb.bottom - 22 + scrollY);
  }
  const Hb = innerHeight;
  const sug = document.querySelector(".suggest"), msgs = [...document.querySelectorAll(".chat > *")], last = msgs[msgs.length - 1];
  const textEnd = tab !== "coach" ? hz : sug && R(sug).height ? R(sug).top + scrollY - 8 : last ? R(last).bottom + scrollY + 8 : hz;
  // ripples never run under a card or text: through glass they read as strike-through
  const boxes = [...document.querySelectorAll("#screen .card, #screen section, #screen .pro-strip, .suggest button, .bubble, .composer, #screen > button, #screen > p, #screen > h1, #screen > div, #screen > svg, #screen > img, .legal, .coach-top, #screen form > *, #screen input, #screen select")]
    .map((e) => { const b = R(e); return { top: b.top + scrollY, bottom: b.bottom + scrollY, left: b.left, right: b.right }; });
  const r = rng(11), night = tod === "night";
  const cloud = (cx, cy, s) => `<g class="cl"><ellipse cx="${cx}" cy="${cy}" rx="${40 * s}" ry="${9 * s}"/><ellipse cx="${cx + 22 * s}" cy="${cy - 6 * s}" rx="${24 * s}" ry="${10 * s}"/><ellipse cx="${cx - 16 * s}" cy="${cy - 5 * s}" rx="${17 * s}" ry="${8 * s}"/></g>`;
  // no cloud that comes and goes between the setup steps
  const cls = tab === "setup" && screen.querySelector(".steps") ? [] : [[W * 0.16, hz - 70, 0.9], [W * 0.52, hz - 34, 0.75], [W * 0.9, hz - 96, 0.55]].filter(([cx, , s]) => Math.abs(cx - sun.x) >= 40 * s + 40 && hz - 96 > 70)
    .filter(([cx, cy, s]) => !words.some((l) => cx + 46 * s > l.left && cx - 40 * s < l.right && cy + 9 * s > l.top && cy - 16 * s < l.bottom));
  const up = (n) => (hz - n * (words.length ? 0.4 : 1)).toFixed(1); // a two-line setup heading reaches 16 px above the water: a lower hill there
  const head = hz < 170 ? "" : `<path class="hd" d="M0 ${up(22)} C${W * 0.07} ${up(31)} ${W * 0.15} ${up(35)} ${W * 0.24} ${up(29)} C${W * 0.31} ${up(24)} ${W * 0.38} ${up(6)} ${W * 0.5} ${hz} L0 ${hz} Z"/>`;
  const sunEl = sun.r ? (night ? `<mask id="bmoon"><rect width="${W}" height="${hz}" fill="#fff"/><circle cx="${sun.x + (sun.r - 2) * 0.5}" cy="${sun.y - (sun.r - 2) * 0.38}" r="${(sun.r - 2) * 0.82}" fill="#000"/></mask><circle class="mo" cx="${sun.x}" cy="${sun.y}" r="${sun.r - 2}" mask="url(#bmoon)"/>` : `<g class="bsun"><circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}" fill="url(#bsun)"/><circle cx="${sun.x}" cy="${sun.y}" r="${sun.r * 2.6}" fill="url(#bhalo)"/></g>`) : "";
  const RX = tab === "coach" ? 16 : tab === "welcome" ? 10 : 14, L = tab === "coach" ? 70 : tab === "welcome" ? 26 : 300;
  // On Welcome the headline sits right under the mark: in the dark the glow read as a smudge behind the words.
  const smudge = tab === "welcome" && matchMedia("(prefers-color-scheme: dark)").matches;
  const col = smudge || sun.none ? "" : `<path d="M${sun.x - RX * 0.7} ${hz} L${sun.x + RX * 0.7} ${hz} L${sun.x + RX * 2} ${hz + L} L${sun.x - RX * 2} ${hz + L} Z" fill="url(#bcol)" filter="url(#bblur)"/>`;
  // Setup only: the beach at the foot of the screen. Its crest stays 20 px under the last button or line, so it never runs
  // through words; where there is less room (small phone, large text) it sits lower, and under 56 px it is left out.
  let beach = 0;
  if (tab === "setup" && screen) {
    const q = "button, a, input, select, p, label", ends = [...screen.querySelectorAll(q)].filter((e) => e.offsetParent && !e.querySelector(q)).map((e) => R(e).bottom + scrollY);
    beach = Math.min(142, Hb - Math.max(0, ...ends) - 20); if (beach < 56) beach = 0;
  }
  const sy = Hb + 142 - beach; // the shape is drawn 142 px tall and slides down when there is less room
  const shore = beach ? `<path class="sand" d="M0 ${sy - 120} C${W * 0.25} ${sy - 150} ${W * 0.55} ${sy - 96} ${W} ${sy - 132} V${Hb} H0Z"/>
    <path class="foam" d="M0 ${sy - 120} C${W * 0.25} ${sy - 150} ${W * 0.55} ${sy - 96} ${W} ${sy - 132}" fill="none"/>
    <path class="foam f2" d="M0 ${sy - 106} C${W * 0.3} ${sy - 128} ${W * 0.6} ${sy - 86} ${W} ${sy - 116}" fill="none"/>` : "";
  const rip = [];
  for (let i = 0; i < Math.round((Hb - textEnd) / 30); i++) {
    const y = textEnd + 16 + r() * (Hb - textEnd - 150), w = 14 + r() * 40, x = r() * (W - w);
    if ((beach && y > Hb - beach - 10) || Math.abs(x + w / 2 - sun.x) < 50 || boxes.some((b) => y > b.top - 24 && y < b.bottom + 24 && x + w > b.left - 24 && x < b.right + 24)) continue;
    rip.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(w / 2).toFixed(0)} -0.6 ${w.toFixed(0)} 0" stroke="url(#brip)" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="${(0.12 + r() * 0.12).toFixed(2)}"/>`);
  }
  const svg = `<svg width="${W}" height="${Hb}" viewBox="0 0 ${W} ${Hb}"><defs>
    <linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="b-s1"/><stop offset=".55" class="b-s2"/><stop offset="1" class="b-s3"/></linearGradient>
    <linearGradient id="bsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="b-e0"/><stop offset=".45" class="b-e1"/><stop offset="1" class="b-e2"/></linearGradient>
    <radialGradient id="bsun"><stop offset="0" stop-color="#FFF1CF"/><stop offset=".7" stop-color="#FFD48A"/><stop offset="1" stop-color="#F6B35C"/></radialGradient>
    <radialGradient id="bhalo"><stop offset="0" stop-color="#FFE6B8" stop-opacity=".45"/><stop offset="1" stop-color="#FFE6B8" stop-opacity="0"/></radialGradient>
    <linearGradient id="bcol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#EEF2FA" : "#FFE6B8"}" stop-opacity="${tab === "coach" ? 0.45 : 0.6}"/><stop offset=".45" stop-color="${night ? "#E6ECF7" : "#FFE2B0"}" stop-opacity=".18"/><stop offset="1" stop-color="${night ? "#E6ECF7" : "#FFE2B0"}" stop-opacity="0"/></linearGradient>
    <linearGradient id="brip" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="rp0"/><stop offset=".5" class="rp1"/><stop offset="1" class="rp0"/></linearGradient>
    <filter id="bblur" x="-2" y="-.2" width="5" height="1.4"><feGaussianBlur stdDeviation="9"/></filter></defs>
    <rect class="b-top" width="${W}" height="${hz + 1}"/>
    <g class="sk"><rect width="${W}" height="${hz}" fill="url(#bsky)"/>${cls.map((c) => cloud(...c)).join("")}${sunEl}${head}</g>
    <rect y="${hz}" width="${W}" height="${Math.max(0, Hb - hz)}" fill="url(#bsea)"/>${rip.join("")}<g class="refl">${col}</g>${shore}</svg>`;
  document.body.insertAdjacentHTML("afterbegin", `<div id="scene-band" aria-hidden="true" style="height:${Hb}px">${svg}</div>`);
}

// Classes the next draw puts back stay on: taking them off for a moment lets the style reads below see the
// page without the scene, which starts card colour transitions on every redraw.
function clearLayers(keep = []) {
  document.getElementById("scene-sea")?.remove(); document.getElementById("scene-band")?.remove(); document.getElementById("scene-sky")?.remove();
  root.classList.remove(...["sea-on", "tab-art", "tab-coach", "tab-progress", "tab-settings", "tab-you", "tab-welcome", "tab-setup"].filter((c) => !keep.includes(c)));
  if (!keep.includes("tab-art")) ["--sk1", "--sk2", "--sk3"].forEach((p) => root.style.removeProperty(p));
}

/** Draw the scene for what #screen shows now. opts.tab / opts.tod override what scene.js reads from the page. */
export function drawScene(_screen = document.getElementById("screen"), opts = {}) {
  const tab = opts.tab || whichScreen();
  const sky = document.querySelector("#screen .sky[data-tod]");
  const sea = tab === "today" && sky && sky.dataset.tod !== "past", band = tab && tab !== "today" ? (tab === "settings" ? "you" : tab) : null;
  // Today before its sky is on screen (data still coming) keeps sea-on, so cards don't flash to the plain look and back.
  clearLayers(sea || (tab === "today" && !sky) ? ["sea-on"] : band ? ["sea-on", "tab-art", "tab-" + band] : []);
  if (!tab) return;
  if (sea) {
    memo.tod = opts.tod || sky.dataset.tod;
    const cs = getComputedStyle(document.body);
    memo.sk = [1, 2, 3].map((i) => cs.getPropertyValue("--sk" + i).trim());
    todayArt(sky); drawSea(sky);
  } else if (band) {
    drawBand(band, opts.tod || memo.tod || hourTod());
  }
}

let raf = 0, lastH = 0;
// The art is drawn for the page height; dataset.sceneH says which height, so tests can wait until it matches.
export function redrawScene() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { raf = 0; drawScene(); lastH = pageH(); root.dataset.sceneH = String(lastH); }); }

/* Meal segments on the ring (approved "meal-segment ring"). app.js calls this after drawing the ring, e.g.
   ringSegments(document.querySelector(".ring svg"), [{ name: "Breakfast", g: 24 }, { name: "Lunch", g: 28 }], 110)
   → one sunrise-gradient arc per meal with small gaps, and the legend under the ring. Over the goal, arcs stop at 100%. */
export function ringSegments(svgEl, meals, goal) {
  if (!svgEl || !goal) return;
  const ring = svgEl.closest(".ring");
  svgEl.querySelectorAll(".seg-val,#sunring-defs").forEach((e) => e.remove()); ring?.querySelector(".ring-legend")?.remove();
  const list = meals.filter((m) => m.g > 0), gap = list.length > 1 ? 4.2 : 0; let at = 0;
  const segs = list.map((m) => { const share = Math.min((m.g / goal) * 100, 100 - at); if (share <= 0) return "";
    const len = Math.max(0.6, share - gap), c = `<circle class="seg-val" cx="92" cy="92" r="80" pathLength="100" stroke="url(#sunring)" stroke-dasharray="${len.toFixed(2)} ${(100 - len).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`;
    at += share; return c; }).join("");
  const val = svgEl.querySelector(".val"); if (val) val.style.display = list.length ? "none" : "";
  svgEl.insertAdjacentHTML("afterbegin", `<defs id="sunring-defs"><linearGradient id="sunring" gradientUnits="userSpaceOnUse" x1="92" y1="12" x2="92" y2="172"><stop offset="0" class="sr1"/><stop offset="1" class="sr2"/></linearGradient></defs>`);
  svgEl.insertAdjacentHTML("beforeend", segs);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  if (ring && list.length) ring.insertAdjacentHTML("beforeend", `<div class="ring-legend">${list.slice(0, 4).map((m) => `<span><i></i>${esc(m.name)} ${Math.round(m.g)} g</span>`).join("")}</div>`);
}

function start() {
  const screen = document.getElementById("screen"); if (!screen) return;
  new MutationObserver(redrawScene).observe(screen, { childList: true });
  // Any height change redraws (one per frame at most), so the shoreline always sits at the real bottom of the page.
  // While the keyboard is up (a text box has focus) the art stays put: the keyboard shrinks the page, and redrawing
  // then made the Coach scene jump when you tapped the message box (his 1.1.0 review). It catches up on blur.
  const typing = () => !!document.activeElement?.matches?.("input, textarea, select");
  let held = false;
  const onSize = () => { if (typing()) { held = true; return; } if (pageH() !== lastH) redrawScene(); };
  const ro = new ResizeObserver(onSize); ro.observe(screen); ro.observe(document.body);
  document.addEventListener("focusout", () => setTimeout(() => { if (held && !typing()) { held = false; onSize(); } }, 350));
  // The tab bar only matters when it shows/hides or the selected tab changes. Finger-down/up toggles .is-pressed on its
  // buttons; redrawing the whole scene for that made every tab tap rebuild the sea (lag + a flash on switch).
  const nav = document.getElementById("tabs");
  if (nav) { let key = "";
    const navKey = () => `${nav.hidden}|${nav.querySelector("button.on")?.dataset.tab || ""}`;
    key = navKey();
    new MutationObserver(() => { const k = navKey(); if (k !== key) { key = k; redrawScene(); } }).observe(nav, { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] }); }
  addEventListener("resize", () => { if (typing()) held = true; else redrawScene(); });
  // Once the page has moved, the sky (sun, clouds, headland) and the sun's light dissolve into open water, so cards
  // never slide over a sun or a horizon line (through glass they read as stains and strike-through). The water and
  // its ripples never move. One class flip (app.css 65), no per-frame work.
  addEventListener("scroll", () => root.classList.toggle("scrolled", scrollY > 24), { passive: true });
  document.fonts?.ready.then(redrawScene);
  // Back from iOS Settings with another text size: the words moved, but the page height may not have, so draw again.
  let size = ""; const sizeNow = () => getComputedStyle(root).fontSize; size = sizeNow();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && sizeNow() !== size) { size = sizeNow(); redrawScene(); } });
  // Light/dark switched while the app is open: the remembered sky colours belong to the old mode. Forget them and redraw.
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
    memo.sk = null; [1, 2, 3].forEach((i) => root.style.removeProperty("--sk" + i)); redrawScene(); });
  redrawScene();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
