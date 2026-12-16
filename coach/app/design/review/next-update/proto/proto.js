// PREVIEW ONLY (Dec 16): DOM mocks for the next-update screenshots. Loaded by render.js after Today has drawn.
window.__proto = function (o) {
  const root = document.documentElement;
  if (o.art === "mix") { root.classList.add("art-mix", "art-coast", "art-clouds"); } else if (o.art) root.classList.add("art-" + o.art);
  const A = (k) => o.art === k || (o.art === "mix" && (k === "clouds" || k === "coast"));
  if (o.font) root.classList.add("font-" + o.font);
  if (o.ink) root.classList.add("ink-d");
  const sky = document.querySelector(".sky");
  const fade = (id, cls) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="${cls}"/><stop offset="1" class="${cls}" style="stop-opacity:0"/></linearGradient>`;
  const svg = (inner) => `<svg class="art" viewBox="0 0 400 118" preserveAspectRatio="none" aria-hidden="true"><defs>${fade("fh1", "s-h1")}${fade("fh2", "s-h2")}${fade("fsea", "s-sea")}</defs>${inner}</svg>`;
  if (sky && o.art === "hills") sky.insertAdjacentHTML("beforeend", svg(
    `<path fill="url(#fh1)" d="M0 66 C50 58 96 52 150 56 C210 60 250 44 300 42 C340 40 370 48 400 52 V118 H0Z"/>
     <path fill="url(#fh2)" d="M0 84 C70 74 140 76 210 82 C270 87 330 74 400 78 V118 H0Z"/>`));
  if (sky && A("clouds")) sky.insertAdjacentHTML(o.art === "mix" ? "afterbegin" : "beforeend", svg(
    `<g class="cl"><ellipse cx="64" cy="40" rx="46" ry="11"/><ellipse cx="92" cy="33" rx="28" ry="12"/><ellipse cx="48" cy="34" rx="20" ry="9"/></g>
     <g class="cl"><ellipse cx="236" cy="62" rx="58" ry="10"/><ellipse cx="262" cy="54" rx="30" ry="12"/><ellipse cx="214" cy="56" rx="22" ry="9"/></g>
     <g class="cl"><ellipse cx="352" cy="24" rx="34" ry="7"/><ellipse cx="368" cy="19" rx="18" ry="8"/></g>
`));
  if (sky && A("coast")) {
    sky.insertAdjacentHTML("beforeend", svg(
      `<path class="hd" d="M0 66 C28 56 60 50 94 57 C122 63 150 71 196 74 L0 74 Z"/>
       <rect class="sea-r" fill="url(#fsea)" x="0" y="74" width="400" height="44"/>`));
    sky.insertAdjacentHTML("beforeend", `<div class="glint" aria-hidden="true"></div>`);
  }
  // Card looks (his note Dec 16 02:26 UTC: the ring card feels plain)
  if (o.full) root.classList.add("bg-full");
  if (o.card === "glass" || o.card === "both") root.classList.add("card-glass");
  if (o.card === "sun" || o.card === "both") {
    root.classList.add("card-sun"); if (o.segments === false) root.classList.add("ring-plain");
    const svgEl = document.querySelector(".ring svg");
    if (svgEl) {
      const meals = o.segments === false ? [52] : [24, 28], goal = 110, gap = o.segments === false ? 0 : 4.2; let at = 0;
      const segs = meals.map((g) => { const len = (g / goal) * 100 - gap; const c = `<circle class="seg-val" cx="92" cy="92" r="80" pathLength="100" stroke="url(#sunring)" stroke-dasharray="${len.toFixed(2)} ${(100 - len).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`; at += (g / goal) * 100; return c; }).join("");
      svgEl.querySelector(".val").style.display = "none";
      svgEl.insertAdjacentHTML("afterbegin", `<defs><linearGradient id="sunring" gradientUnits="userSpaceOnUse" x1="92" y1="12" x2="92" y2="172"><stop offset="0" class="sr1"/><stop offset="1" class="sr2"/></linearGradient></defs>`);
      svgEl.insertAdjacentHTML("beforeend", segs);
      if (o.segments !== false) document.querySelector(".ring").insertAdjacentHTML("beforeend", `<div class="ring-legend"><span><i></i>Breakfast 24 g</span><span><i></i>Lunch 28 g</span></div>`);
    }
  }
  if (!o.today) return;
  const t = o.today;
  setTimeout(() => o.sea && window.__sea(), 0);
  root.classList.add("proto-today");
  const $ = (s) => document.querySelector(s);
  const ring = $(".hero-ring"), checkin = $(".checkin");
  // 4. Mood check leaves the ring card and says what it changes
  if (checkin) checkin.remove();
  const feel = t.feel || "";
  const what = feel === "queasy" ? `<div class="what"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/></svg>
      <div><b style="font-size:inherit;margin:0">Gentle day on. Today Sately:</b><ul><li>puts cool, easy foods first</li><li>moves fluids to the top</li><li>suggests small 15–20 g bites</li></ul></div></div>` : "";
  const segs = ["Fine", "Queasy", "Rough"].map((x) => `<button aria-pressed="${x.toLowerCase() === feel}">${x}</button>`).join("");
  const moodCard = `<section class="proto-check"><b>How is your appetite today?</b><p class="sub">Sately adjusts today's foods and goals to it.</p><div class="seg">${segs}</div>${what}</section>`;
  // the "Gentle day" pill means nothing on its own: drop it
  document.querySelectorAll(".sky .pill").forEach((p) => p.remove());
  if (t.day1) {
    // 3. Calmer day 1: ring, one clear Log a meal, Get set up, appetite; everything else lower
    ring.insertAdjacentHTML("afterend", `<button class="big proto-cta"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Log a meal</button>`);
    const cta = $(".proto-cta"), setup = $("#checklist"), meet = $(".meet");
    if (setup) cta.after(setup);
    (setup || cta).insertAdjacentHTML("afterend", moodCard);
    if (meet) $(".proto-check").after(meet);
    for (const s of [".card.note", ".card.shotplan", "#meals", ".sec-head", ".quota", ".card.focus", ".card.easy.usual"]) document.querySelectorAll(s).forEach((e) => e.remove());
  } else {
    ring.insertAdjacentHTML("afterend", moodCard);
  }
  // 5. Plain-words explanation lower down
  const anchor = $(".duo") || $(".card.easy");
  if (t.explain && anchor) anchor.insertAdjacentHTML("beforebegin", `<section class="proto-card"><span class="eyebrow">Why today looks like this</span>
    <h3>52 g of 110 g. A good pace for 1 PM.</h3>
    <p>Most people on these medicines eat less, so enough protein helps keep muscle while the weight comes off.</p>
    <div class="why"><i>1</i><span>Aim for about 30 g a meal<small>Your body uses it best spread out, not all at dinner.</small></span>
    <i>2</i><span>Fluids before fiber today<small>Day 4 of your shot week is when you've felt off before.</small></span>
    <i>3</i><span>Strength twice a week<small>You did 2 of 2. It helps you keep muscle while the weight comes off.</small></span></div></section>`);
  // 6. Apple Health activity
  if (t.activity && anchor) anchor.insertAdjacentHTML("beforebegin", `<section class="proto-card proto-act"><span class="eyebrow">Activity</span>
    <h3>A steady day</h3><p>A 10-minute walk after meals is an easy way to add steps.</p>
    <div class="nums"><div><b>6,240</b><small>steps, about 2.8 mi</small></div><div><b>32 min</b><small>outdoor walk</small></div></div>
    <div class="bars">${[30, 52, 41, 66, 48, 72, 58].map((h, i) => `<span class="${i === 6 ? "on" : ""}" style="height:${h}%"></span>`).join("")}</div>
    <p class="src"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/></svg>From Apple Health. Sately only reads steps and workouts.</p></section>`);
};

// ---- Second batch (Dec 16, his approved 14-item list): dose, level curve, meal idea, Pro after first meal, shorter setup ----
window.__proto2 = function (o) {
  const $ = (q) => document.querySelector(q);
  const chk = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
  const x = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  // 9. Dose amount + history in Log shot
  if (o.shot) {
    const panel = $("#sheet .panel");
    const dose = panel.querySelector("#dose"), help = panel.querySelector("#dosehelp"), lab = panel.querySelector('label[for="dose"]');
    const doses = ["2.5", "5", "7.5", "10", "12.5", "15"];
    lab.outerHTML = `<div class="proto-dose-h"><label>Dose</label><span class="small muted">Same as last time</span></div>`;
    dose.outerHTML = `<div class="proto-doses" role="radiogroup" aria-label="Dose">${doses.map((d) => `<button type="button" role="radio" aria-checked="${d === "5"}">${d}<small>mg</small></button>`).join("")}</div>`;
    help.outerHTML = `<p class="small muted">Pick the dose your prescriber gave you. Sately never works out doses.</p>
      <section class="proto-hist"><b>Your doses</b>
        <ol><li><i></i><span><strong>2.5 mg</strong>Nov 27 · 1 shot</span></li>
        <li class="on"><i></i><span><strong>5 mg</strong>Since Dec 4 · 2 shots</span></li></ol>
        <p class="small muted">Step-ups also show in your doctor summary.</p></section>`;
  }
  // 10. Medicine-level curve on Today
  if (o.curve) {
    const shots = [[-17, 2.5], [-10, 5], [-3, 5]], ke = Math.LN2 / 5, ka = 1.6;
    const lv = (t) => shots.reduce((a, [d, m]) => { const u = t - d; return u < 0 ? a : a + m * (Math.exp(-ke * u) - Math.exp(-ka * u)); }, 0);
    const pts = []; for (let t = -21; t <= 7; t += 0.25) pts.push([t, lv(t)]);
    const max = Math.max(...pts.map((p) => p[1])) * 1.08, W = 320, H = 96;
    const X = (t) => 6 + ((t + 21) / 28) * (W - 12), Y = (v) => 6 + (1 - v / max) * (H - 24);
    const path = (a, b) => pts.filter((p) => p[0] >= a && p[0] <= b).map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(" ");
    const card = `<section class="proto-card proto-level"><span class="eyebrow">Your medicine level</span>
      <h3>Day 4 after your 5 mg shot</h3>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated medicine level, last 3 weeks and the week ahead">
        <path class="area" d="${path(-21, 0)} L${X(0)} ${H - 18} L${X(-21)} ${H - 18} Z"/>
        <path class="line" d="${path(-21, 0)}"/><path class="line" d="${path(0, 7)}" stroke-dasharray="3 5" opacity=".5"/>
        ${shots.map(([d]) => `<circle cx="${X(d)}" cy="${H - 10}" r="3" style="fill:var(--ink-2)"/>`).join("")}
        <circle cx="${X(4)}" cy="${H - 10}" r="3" style="fill:none;stroke:var(--ink-2);stroke-width:1.5"/>
        <line class="goal-line" x1="${X(0)}" x2="${X(0)}" y1="4" y2="${H - 16}"/><text x="${X(0)}" y="${H - 1}" text-anchor="middle" class="lbl">Today</text></svg>
      <div class="nums"><div><b>Fri</b><small>next shot</small></div><div><b>2.5 → 5 mg</b><small>your step-up, Dec 4</small></div></div>
      <p class="src">An estimate from your logged shots and Mounjaro's published half-life (about 5 days). Not a blood test.</p></section>`;
    const dose = [...document.querySelectorAll(".card")].find((c) => c.querySelector(".week"));
    (dose || $(".hero-ring")).insertAdjacentHTML("afterend", card);
  }
  // 11. A meal idea for this appetite and this day of the shot week
  if (o.idea) {
    const card = `<section class="proto-card proto-idea"><span class="eyebrow">A meal for today</span>
      <h3>Cottage cheese with peaches</h3>
      <p>Cool and soft, for day 4 of your shot week, when you've felt off before.</p>
      <div class="nums"><div><b>24 g</b><small>protein</small></div><div><b>210</b><small>calories</small></div></div>
      <div class="acts"><button class="small primary">Log it</button><button class="small">Another idea</button></div>
      <p class="src">Picked from your appetite check and your shot week. Skips foods you said no to.</p></section>`;
    const after = $(".proto-check") || $(".hero-ring");
    after.insertAdjacentHTML("afterend", card);
  }
  // 13. Shorter setup: "where did you hear" leaves setup...
  if (o.setupShort) {
    $("fieldset.source")?.remove();
  }
  // ...and comes back once, as one optional tap on Today after the first win
  if (o.source) {
    const opts = ["TikTok", "Instagram", "Facebook", "YouTube", "A creator", "App Store", "A friend", "Other"];
    ($(".proto-check") || $(".hero-ring")).insertAdjacentHTML("afterend", `<section class="proto-card proto-src"><button class="round proto-x" aria-label="Dismiss">${x}</button>
      <span class="eyebrow">One quick question</span><h3>Where did you hear about Sately?</h3>
      <div class="chips">${opts.map((t) => `<button type="button" class="chip">${t}</button>`).join("")}</div>
      <p class="src">Optional. It helps us find people like you.</p></section>`);
  }
  // 12. Pro after the first logged meal, with a preview of your own week
  if (o.pro) {
    const panel = $("#sheet .panel");
    const days = [["F", "Shot", "shot"], ["S", "Gentle", "g"], ["S", "Gentle", "g"], ["M", "Note", "n"], ["T", "", ""], ["W", "", ""], ["T", "", ""]];
    panel.innerHTML = `<div class="grab"></div><div class="sheet-bar"><button type="button" class="round" data-close aria-label="Close">${x}</button></div>
      <p class="proto-win">${chk}First meal logged · 32 g protein</p>
      <h1>Your week with Pro</h1>
      <section class="proto-week"><div class="strip">${days.map(([l, t, c]) => `<div class="${c}"><span>${l}</span><i>${t}</i></div>`).join("")}</div>
        <ul><li><b>Fri, shot day</b>A protein-first breakfast before your shot</li>
        <li><b>Sat and Sun</b>Gentle days: cool, easy foods in 15–20 g bites</li>
        <li><b>Mon</b>Your first Monday note from your AI coach</li></ul></section>
      <ul class="pro-list">${["Your full Monday note from your AI coach", "A plan for the days after each shot", "Photo estimates every day, with portion ranges", "Up to 20 AI coach chats a day"].map((t) => `<li>${chk}<span>${t}</span></li>`).join("")}</ul>
      <div class="plans" role="radiogroup"><button class="plan-opt on" role="radio" aria-checked="true">${chk}<b>Yearly</b><span>$49.99<i> / year</i></span><small>$4.17 a month</small><em>Save 58%</em></button>
        <button class="plan-opt" role="radio" aria-checked="false"><b>Monthly</b><span>$9.99<i> / month</i></span><small>Billed monthly</small></button></div>
      <p class="pro-free">${chk}Tracking, export and safety stay free.</p>
      <div class="pw-cta"><button class="big">Start 7 days free</button><p class="pw-renew">Then $49.99 a year. Renews automatically.</p></div>
      <button class="ghost">Continue free</button>`;
  }
};

// Full-length art (his ask Dec 16 02:28 UTC): the coast keeps going down the page: calm water, light ripples,
// the sun or moon reflected, and a shoreline at the very bottom. Scrolls with the page (no fixed layer, no blur under it).
window.__sea = function () {
  const sky = document.querySelector(".sky"), sun = document.querySelector(".sky .sun");
  if (!sky) return;
  document.documentElement.classList.add("sea-on");
  document.getElementById("proto-sea")?.remove();
  const artEl = [...sky.querySelectorAll("svg.art")].pop(), arr = artEl ? artEl.getBoundingClientRect() : null;
  const top = document.documentElement.classList.contains("art-mix") && arr ? arr.top + scrollY + 74 * (arr.height / 118) : sky.getBoundingClientRect().bottom + scrollY - 2;
  const H = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - top;
  const W = innerWidth, sx = sun ? sun.getBoundingClientRect().left + sun.offsetWidth / 2 : W * 0.6;
  let seed = 7; const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  // Ripples: short, slightly wavy strokes that fade out at both ends (no hard ends, no long straight lines).
  const lines = []; for (let i = 0; i < Math.round(H / 26); i++) {
    const y = 14 + r() * (H - 220), w = 14 + r() * 46 * (0.6 + y / H), x = r() * (W - w), a = 0.4 + r() * 0.6, op = (0.12 + r() * 0.18) * (1 - (y / H) * 0.5);
    lines.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(w / 2).toFixed(0)} ${(-a).toFixed(1)} ${w.toFixed(0)} 0" stroke="url(#rip)" stroke-width="${(1 + (y / H)).toFixed(1)}" stroke-linecap="round" fill="none" opacity="${op.toFixed(2)}"/>`);
  }
  lines.unshift(`<defs><linearGradient id="rip" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="rp0"/><stop offset=".5" class="rp1"/><stop offset="1" class="rp0"/></linearGradient></defs>`);
  // Reflection (redone after his note): one soft column of light under the sun or moon (radial gradient, no hard edges),
  // plus a few uneven, slightly wavy shimmer lines that fade at both ends. Drawn in two pieces that meet exactly at the
  // edge of the sky art, so the column is continuous: the part in the coast band, and the part on the page below.
  const night = sky.dataset.tod === "night";
  const art = [...sky.querySelectorAll("svg.art")].pop(), ar = art.getBoundingClientRect();
  const hz = ar.top + scrollY + 74 * (ar.height / 118); // horizon on the page
  const RX = night ? 13 : 24, RY = night ? 300 : 420, kx = 400 / ar.width;
  // Only 3 faint highlights, staggered left and right, with different lengths and gaps: the soft glow carries the reflection.
  const sh = [[16 + r() * 8, -1], [46 + r() * 14, 1], [96 + r() * 24, -0.6]].map(([d, side], i) => {
    const w = [16, 11, 20][i] * (0.8 + r() * 0.4);
    return { d, x0: sx + side * (3 + r() * 5) - w / 2, w, amp: 0.4 + r() * 0.4, sw: 1.1 + r() * 0.5, op: (night ? 0.22 : 0.3) * (1 - i * 0.22) };
  });
  // The column widens toward the viewer, like a real glitter path, and is blurred once (static picture, no animation).
  const topW = RX * 1.3, botW = RX * 4.2, L = RY;
  const y0 = hz - top;
  const col = `<path d="M${sx - topW / 2} ${y0} L${sx + topW / 2} ${y0} L${sx + botW / 2} ${y0 + L} L${sx - botW / 2} ${y0 + L} Z" fill="url(#rcol)" filter="url(#rblur)"/>`;
  const shim = sh.map((h) => { const y = y0 + h.d, x = h.x0, x2 = h.x0 + h.w, m = (x + x2) / 2;
    return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} C${((x + m) / 2).toFixed(1)} ${(y - h.amp).toFixed(1)} ${((m + x2) / 2).toFixed(1)} ${(y + h.amp).toFixed(1)} ${x2.toFixed(1)} ${y.toFixed(1)}" stroke="url(#rsh)" stroke-width="${h.sw.toFixed(1)}" stroke-linecap="round" fill="none" opacity="${h.op.toFixed(2)}" filter="url(#rsoft)"/>`; }).join("");
  const rdefs = `<defs><linearGradient id="rcol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="rc0"/><stop offset=".35" class="rc1"/><stop offset="1" class="rc2"/></linearGradient>
    <linearGradient id="rsh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="rs0"/><stop offset=".5" class="rs1"/><stop offset="1" class="rs0"/></linearGradient>
    <filter id="rblur" x="-1" y="-.1" width="3" height="1.2"><feGaussianBlur stdDeviation="${night ? 9 : 13}"/></filter>
    <filter id="rsoft" x="-.2" y="-4" width="1.4" height="9"><feGaussianBlur stdDeviation=".6"/></filter></defs>`;
  const svx = sx * kx; sky.querySelectorAll("svg.art g.cl").forEach((g) => { const b = g.getBBox(), c = b.x + b.width / 2;
    const gap = b.width / 2 + 36; if (Math.abs(c - svx) < gap) {
      let t = c < svx ? svx - gap : svx + gap; if (t + b.width / 2 > 400 || t - b.width / 2 < 0) t = c < svx ? svx + gap : svx - gap;
      if (t + b.width / 2 <= 400 && t - b.width / 2 >= 0) g.setAttribute("transform", `translate(${(t - c).toFixed(0)} 0)`); else g.remove(); } });
  sky.querySelector(".glint")?.remove();
  if (sun) { const sb = sun.getBoundingClientRect().bottom + scrollY - hz; sun.style.clipPath = sb > 0 ? `inset(-300px -300px ${sb.toFixed(0)}px -300px)` : ""; }
  const spk = Array.from({ length: 9 }, (_, i) => { const d = 10 + i * 22 + r() * 10, x = sx + (r() - 0.5) * (RX * 1.3 + d * 0.5), s = 2.2 + r() * 1.6;
    return `<path class="spk" style="--d:${(i * 0.11).toFixed(2)}s" transform="translate(${x.toFixed(1)} ${(y0 + d).toFixed(1)})" d="M0 ${-s * 2} L${s * 0.4} ${-s * 0.4} L${s * 2} 0 L${s * 0.4} ${s * 0.4} L0 ${s * 2} L${-s * 0.4} ${s * 0.4} L${-s * 2} 0 L${-s * 0.4} ${-s * 0.4}Z"/>`; }).join("");
  const refl = [`<g class="refl${night ? " moon" : ""}">${rdefs}${col}${shim}<g class="sparkle">${spk}</g></g>`];
  const shore = `<path class="sand" d="M0 ${H - 120} C${W * 0.25} ${H - 150} ${W * 0.55} ${H - 96} ${W} ${H - 132} V${H} H0Z"/>
    <path class="foam" d="M0 ${H - 120} C${W * 0.25} ${H - 150} ${W * 0.55} ${H - 96} ${W} ${H - 132}" fill="none"/>
    <path class="foam f2" d="M0 ${H - 106} C${W * 0.3} ${H - 128} ${W * 0.6} ${H - 86} ${W} ${H - 116}" fill="none"/>`;
  document.body.insertAdjacentHTML("afterbegin", `<div id="proto-sea" aria-hidden="true" style="top:${top}px;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${lines.join("")}${refl.join("")}${shore}</svg></div>`);
};

// ---- Other tabs (his question Dec 16 03:07 UTC): the same scene, but a short calm band; Today keeps the full scene. ----
// o = { tab: "coach"|"progress"|"you"|"sheet", sk: [sk1, sk2, sk3], tod }
window.__tab = function (o) {
  const root = document.documentElement, W = innerWidth;
  root.classList.add("art-mix", "font-b", "ink-d", "card-glass", "sea-on", "tab-art", "tab-" + o.tab);
  if (o.sk) o.sk.forEach((v, i) => root.style.setProperty("--sk" + (i + 1), v));
  document.getElementById("proto-band")?.remove();
  const screen = document.getElementById("screen") || document.querySelector("main");
  const R = (el) => el.getBoundingClientRect();
  let hz, sun = null, Hb;
  if (o.tab === "welcome") {
    const mk = document.querySelector(".brand-lockup svg"); const b = mk ? R(mk) : { bottom: 140, left: 20, width: 48 };
    hz = b.bottom + scrollY + 14; sun = { x: b.left + b.width / 2, r: 0 };
  } else if (o.tab === "coach") {
    const pr = document.querySelector(".coach-top .presence"); const b = pr ? R(pr) : { bottom: 140, left: W / 2 - 36, width: 72 };
    hz = b.bottom + scrollY + 10; sun = { x: b.left + b.width / 2, r: 0 };
  } else {
    const h = screen.querySelector("h1"); const hb = h ? R(h) : { bottom: 170 };
    hz = hb.bottom + scrollY + 16; sun = { x: W * 0.8, y: hz - 58, r: 15 };
  }
  Hb = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, innerHeight);
  const sug = document.querySelector(".suggest"), msgs = [...document.querySelectorAll(".chat > *")], last = msgs[msgs.length - 1];
  const textEnd = o.tab !== "coach" ? hz : sug && R(sug).height ? R(sug).top + scrollY - 8 : last ? R(last).bottom + scrollY + 8 : hz;
  // ripples never run under a card: through translucent glass they read as strike-through dashes on the text
  const boxes = [...document.querySelectorAll("#screen .card, #screen section, #screen .pro-strip, .suggest button, .bubble, .composer, #screen > button, #screen > p, #screen > h1, #screen > div, #screen > svg, #screen > img, .legal, .coach-top")]
    .map((e) => { const b = R(e); return { top: b.top + scrollY, bottom: b.bottom + scrollY, left: b.left, right: b.right }; });
  let seed = 11; const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const night = o.tod === "night";
  const cloud = (cx, cy, s) => `<g class="cl"><ellipse cx="${cx}" cy="${cy}" rx="${40 * s}" ry="${9 * s}"/><ellipse cx="${cx + 22 * s}" cy="${cy - 6 * s}" rx="${24 * s}" ry="${10 * s}"/><ellipse cx="${cx - 16 * s}" cy="${cy - 5 * s}" rx="${17 * s}" ry="${8 * s}"/></g>`;
  // clouds sit in the open sky, never across the sun or the orb
  const avoid = (cx, w) => Math.abs(cx - sun.x) < w + 40;
  const cls = [[W * 0.16, hz - 70, 0.9], [W * 0.52, hz - 34, 0.75], [W * 0.9, hz - 96, 0.55]].filter(([cx, , s]) => !avoid(cx, 40 * s) && hz - 96 > 70);
  const head = hz < 170 ? "" : `<path class="hd" d="M0 ${hz - 22} C${W * 0.07} ${hz - 31} ${W * 0.15} ${hz - 35} ${W * 0.24} ${hz - 29} C${W * 0.31} ${hz - 24} ${W * 0.38} ${hz - 6} ${W * 0.5} ${hz} L0 ${hz} Z"/>`;
  const sunEl = sun.r ? (night ? `<circle class="mo" cx="${sun.x}" cy="${sun.y}" r="${sun.r - 2}"/>` : `<circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}" fill="url(#bsun)"/><circle cx="${sun.x}" cy="${sun.y}" r="${sun.r * 2.6}" fill="url(#bhalo)"/>`) : "";
  const RX = o.tab === "coach" ? 16 : o.tab === "welcome" ? 10 : 14, L = o.tab === "coach" ? 70 : o.tab === "welcome" ? 26 : 300;
  const col = `<path d="M${sun.x - RX * 0.7} ${hz} L${sun.x + RX * 0.7} ${hz} L${sun.x + RX * 2} ${hz + L} L${sun.x - RX * 2} ${hz + L} Z" fill="url(#bcol)" filter="url(#bblur)"/>`;
  const rip = []; for (let i = 0; i < Math.round((Hb - textEnd) / 30); i++) { /* ripples only below any text that sits on the water, never behind words */ const y = textEnd + 16 + r() * (Hb - textEnd - 200), w = 14 + r() * 40, x = r() * (W - w); if (Math.abs(x + w / 2 - sun.x) < 50 || boxes.some((b) => y > b.top - 24 && y < b.bottom + 24 && x + w > b.left - 24 && x < b.right + 24)) continue;
    rip.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(w / 2).toFixed(0)} -0.6 ${w.toFixed(0)} 0" stroke="url(#brip)" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="${(0.12 + r() * 0.12).toFixed(2)}"/>`); }
  const svg = `<svg width="${W}" height="${Hb}" viewBox="0 0 ${W} ${Hb}"><defs>
    <linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="b-s1"/><stop offset=".55" class="b-s2"/><stop offset="1" class="b-s3"/></linearGradient>
    <linearGradient id="bsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="b-e0"/><stop offset=".45" class="b-e1"/><stop offset="1" class="b-e2"/></linearGradient>
    <radialGradient id="bsun"><stop offset="0" stop-color="#FFF1CF"/><stop offset=".7" stop-color="#FFD48A"/><stop offset="1" stop-color="#F6B35C"/></radialGradient>
    <radialGradient id="bhalo"><stop offset="0" stop-color="#FFE6B8" stop-opacity=".45"/><stop offset="1" stop-color="#FFE6B8" stop-opacity="0"/></radialGradient>
    <linearGradient id="bcol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#EEF2FA" : "#FFE6B8"}" stop-opacity="${o.tab === "coach" ? .45 : .6}"/><stop offset=".45" stop-color="${night ? "#E6ECF7" : "#FFE2B0"}" stop-opacity=".18"/><stop offset="1" stop-color="${night ? "#E6ECF7" : "#FFE2B0"}" stop-opacity="0"/></linearGradient>
    <linearGradient id="brip" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="rp0"/><stop offset=".5" class="rp1"/><stop offset="1" class="rp0"/></linearGradient>
    <filter id="bblur" x="-2" y="-.2" width="5" height="1.4"><feGaussianBlur stdDeviation="9"/></filter></defs>
    <rect width="${W}" height="${hz}" fill="url(#bsky)"/>${cls.map((c) => cloud(...c)).join("")}${sunEl}${head}
    <rect y="${hz}" width="${W}" height="${Hb - hz}" fill="url(#bsea)"/>${rip.join("")}<g class="refl">${col}</g>
    <path class="sand" d="M0 ${Hb - 120} C${W * 0.25} ${Hb - 150} ${W * 0.55} ${Hb - 96} ${W} ${Hb - 132} V${Hb} H0Z"/>
    <path class="foam" d="M0 ${Hb - 120} C${W * 0.25} ${Hb - 150} ${W * 0.55} ${Hb - 96} ${W} ${Hb - 132}" fill="none"/>
    <path class="foam f2" d="M0 ${Hb - 106} C${W * 0.3} ${Hb - 128} ${W * 0.6} ${Hb - 86} ${W} ${Hb - 116}" fill="none"/></svg>`;
  document.body.insertAdjacentHTML("afterbegin", `<div id="proto-band" aria-hidden="true" style="height:${Hb}px">${svg}</div>`);
};

// ---- Food results with more explanation (his ask Dec 16 03:54 UTC). Mock markup on the real result sheet. ----
window.__food = function (kind) {
  const panel = document.querySelector("#sheet .panel"); if (!panel) return;
  const I = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const info = I('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'), syr = I('<path d="M18 2l4 4M15 5l4 4M11 9l4 4M3 21l3-3M14 6L6 14v4h4l8-8"/>'), plus = I('<path d="M12 5v14M5 12h14"/>'), chk = I('<path d="M5 12l5 5L20 7"/>'), chev = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 6l6 6-6 6"/></svg>';
  const ring = (from, to, goal) => { const a = (from / goal) * 100, b = ((to - from) / goal) * 100;
    return `<svg class="mini-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="tr"/><circle cx="32" cy="32" r="26" pathLength="100" class="was" stroke-dasharray="${a} ${100 - a}" transform="rotate(-90 32 32)"/>
      <circle cx="32" cy="32" r="26" pathLength="100" class="add" stroke-dasharray="${Math.max(0, b - 2)} ${100 - b + 2}" stroke-dashoffset="${-(a + 1)}" transform="rotate(-90 32 32)"/></svg>`; };
  if (kind === "barcode") {
    panel.innerHTML = `<div class="grab"></div><span class="eyebrow fr-eye">From the package label · not AI</span><h1>Fage Greek Yogurt, Plain Nonfat</h1>
      <div class="seg fr-seg" role="radiogroup"><button aria-pressed="true">Per serving · 170 g</button><button aria-pressed="false">Whole tub · 500 g</button></div>
      <div class="row center serving"><button class="icon" aria-label="Less">–</button><div><b class="big-num">1</b><div class="muted small">serving</div></div><button class="icon" aria-label="More">+</button></div>
      <div class="card"><div class="stats"><div><b>17.5 g</b><span>Protein</span></div><div><b>0 g</b><span>Fiber</span></div><div><b>92</b><span>Calories</span></div></div>
        <div class="fr-score"><div class="fr-score-h"><span>Protein for the calories</span><b>19 g per 100 cal</b></div><div class="fr-meter"><i style="width:95%"></i></div><div class="fr-scale"><span>Low</span><span>Good</span><span>Top pick</span></div></div>
        <dl class="label-rows"><div><dt>Fat</dt><dd>0.3 g</dd></div><div><dt>Carbs</dt><dd>6.1 g</dd></div><div><dt>Sugar</dt><dd>5.4 g</dd></div><div><dt>Sodium</dt><dd>61 mg</dd></div></dl></div>
      <div class="card fr-today"><span class="eyebrow">What this does for today</span><div class="fr-today-r">${ring(52, 69.5, 110)}<p><b>52 → 70 of 110 g</b>A cool, easy snack that covers about a sixth of your day.</p></div></div>
      <p class="hint fr-ok">${chk}<span><b>Light and cool.</b> Low fat and little sugar usually sit easy on a GLP-1 stomach.</span></p>
      <p class="hint">${plus}<span><b>Make it a meal:</b> add berries and a spoon of chia for about 5 g of fiber.</span></p>
      <p class="hint fr-swap">${info}<span><b>Swap ideas show up here</b> when a food is low on protein, like a granola bar: “try a protein bar with 12 g or more.”</span></p>
      <div class="actions"><button class="big">Log it</button></div><p class="small muted center">From the package label, via Open Food Facts. Check the label if it looks off.</p><button data-close>Cancel</button>`;
  } else {
    const photo = kind === "photo";
    const thumb = photo ? `<div class="fr-photo"><svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" rx="10" fill="#D9CBB8"/><ellipse cx="60" cy="42" rx="44" ry="30" fill="#F4EFE7"/><ellipse cx="60" cy="42" rx="36" ry="24" fill="#fff"/><path d="M36 38c8-8 22-8 26 0-6 8-20 8-26 0z" fill="#EE9A72"/><ellipse cx="74" cy="34" rx="13" ry="8" fill="#F3EEE2"/><circle cx="72" cy="52" r="6" fill="#5E8A4E"/><circle cx="80" cy="50" r="5" fill="#6E9A5C"/><circle cx="66" cy="55" r="4.5" fill="#55804A"/></svg><span>3 foods found in your photo</span></div>` : "";
    const row = (n, por, g) => `<button class="fr-item"><span><b>${n}</b><small>${por}</small></span><span class="g">${g}</span>${chev}</button>`;
    panel.innerHTML = `<div class="grab"></div><span class="eyebrow fr-eye">AI estimate · ${photo ? "from your photo" : "from your words"}</span><h1>Grilled salmon with rice and broccoli</h1><p class="small muted">Saved to today.</p>
      ${thumb}
      <div class="card fr-items"><div class="fr-items-h"><span>What Sately counted</span><small>Tap a food to change its size</small></div>
        ${row("Salmon", "about the size of your palm", "14–17 g")}${row("Rice", "about 1 cup", "4 g")}${row("Broccoli", "about 1 cup", "2–3 g")}</div>
      <div class="card"><div class="stats"><div><b>19–23 g</b><span>Protein</span></div><div><b>4 g</b><span>Fiber</span></div><div><b>~380</b><span>Calories</span></div></div>
        <p class="fr-sure"><b>How sure:</b> fairly sure. The salmon portion is the main guess, so check its size.</p></div>
      <div class="card fr-today"><span class="eyebrow">What this does for today</span><div class="fr-today-r">${ring(52, 73, 110)}<p><b>52 → 73 of 110 g</b>About 37 g to go. One more meal like this, or a snack, gets you there.</p></div></div>
      <p class="hint">${syr}<span><b>Day 2 after your shot.</b> A smaller plate is fine today. Eat slowly and stop at comfortable.</span></p>
      <p class="hint">${plus}<span><b>Easy way to add protein:</b> a side of Greek yogurt adds about 15 g.</span></p>
      <p class="gentle ok">${chk}Usually gentle on a GLP-1 stomach</p>
      <div class="actions"><button class="big">Done</button><button class="ghost">Pin to usuals</button></div>
      <p class="center"><button class="link">Numbers look off? Edit</button></p><p class="legal center">AI estimates can be off. Not medical advice.</p>`;
  }
};

// ---- Scope-freeze additions (his OK Dec 16 04:03 UTC): report a problem, doctor summary, reminders after a dose step-up ----
window.__more = function (kind) {
  const panel = document.querySelector("#sheet .panel"); if (!panel) return;
  const I = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const sw = (on) => `<span class="mk-sw${on ? " on" : ""}" role="switch" aria-checked="${on}"><i></i></span>`;
  if (kind === "report") {
    panel.innerHTML = `<div class="grab"></div><h1>Report a problem</h1><p class="lede">Tell us what went wrong. A person reads every report.</p>
      <div class="chips mk-chips"><button class="chip" aria-pressed="true">Something broke</button><button class="chip">Numbers look wrong</button><button class="chip">An idea</button></div>
      <label for="mk-note">What happened?</label><textarea id="mk-note" rows="3">The ring didn't update after I logged lunch.</textarea>
      <div class="card mk-shot"><div class="mk-thumb"><i></i><b></b><span></span><span></span></div><div class="mk-shot-t"><b>Include a screenshot</b><small>Of the screen you were on. Meal photos are blurred out.</small></div>${sw(true)}</div>
      <p class="mk-priv">${I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')}<span>Sends your note, the app version, your iPhone model and the screenshot if it's on. No health data and no meal history.</span></p>
      <div class="actions"><button class="big">Send report</button></div><button data-close>Cancel</button>`;
  } else if (kind === "doctor") {
    panel.classList.add("tall");
    const pts = [208, 207.2, 206.5, 205.1, 204.4, 203.6, 202.9, 202];
    const path = pts.map((v, i) => `${i ? "L" : "M"}${(i * 44).toFixed(0)} ${((208.6 - v) * 9).toFixed(0)}`).join(" ");
    panel.innerHTML = `<div class="grab"></div><h1>Summary for your doctor</h1><p class="lede">Nov 16 – Dec 14 · Maria · Mounjaro, weekly</p>
      <div class="card mk-sec"><span class="eyebrow">Dose</span>
        <ol class="mk-dose"><li><i></i><b>2.5 mg</b><small>Nov 16 – Dec 13 · 4 shots, none missed</small></li><li class="on"><i></i><b>5 mg</b><small>From Dec 14 · step-up</small></li></ol>
        <p class="mk-note">Sites rotated: belly, thigh, arm.</p></div>
      <div class="card mk-sec"><span class="eyebrow">Side effects</span>
        <div class="mk-se"><span>Nausea</span><b>5 days</b><small>Mostly days 2–3 after a shot</small></div>
        <div class="mk-se"><span>Constipation</span><b>2 days</b><small>Week 3</small></div>
        <div class="mk-se"><span>Low appetite</span><b>6 days</b><small>Eased in week 4</small></div></div>
      <div class="card mk-sec"><span class="eyebrow">Weight</span><div class="mk-w"><b>208 → 202 lb</b><small>−6 lb in 4 weeks · about 1.5 lb a week</small></div>
        <svg viewBox="0 0 308 70" class="mk-chart" aria-hidden="true"><path d="${path}" fill="none" stroke="#B4521F" stroke-width="2.5" stroke-linecap="round"/></svg></div>
      <div class="card mk-sec"><span class="eyebrow">Eating</span><div class="stats"><div><b>104 g</b><span>Protein a day</span></div><div><b>21 of 28</b><span>Goal days</span></div><div><b>58 oz</b><span>Fluids a day</span></div></div></div>
      <div class="actions mk-two"><button class="big">${I('<path d="M12 3v12M7 8l5-5 5 5M5 15v4h14v-4"/>')}Share PDF</button><button class="ghost">${I('<path d="M7 8V3h10v5M7 17H5v-6h14v6h-2M7 14h10v7H7z"/>')}Print</button></div>
      <p class="legal center">Made by Sately from what you logged. Not a medical record.</p><button data-close>Close</button>`;
  } else if (kind === "remind") {
    panel.innerHTML = `<div class="grab"></div><span class="eyebrow fr-eye">New dose · 5 mg</span><h1>Your reminders follow your new dose</h1>
      <p class="lede">Same shot day. Sately moved the gentle-food nudges to match how step-up weeks often feel.</p>
      <div class="card mk-list">
        <div class="mk-r"><div><b>Shot day</b><small>Sundays, 9 AM</small></div><span class="val">Edit</span></div>
        <div class="mk-r"><div><b>Night before</b><small>“Shot tomorrow. Pick a site.”</small></div>${sw(true)}</div>
        <div class="mk-r"><div><b>Days 2 and 3 after</b><small>A gentle-food and fluids nudge at noon</small></div>${sw(true)}</div>
        <div class="mk-r"><div><b>In 4 weeks</b><small>“Talk to your doctor before any next step-up.”</small></div>${sw(true)}</div></div>
      <p class="mk-priv">${I('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>')}<span>Sately never changes or suggests a dose. It only follows the one you log.</span></p>
      <div class="actions"><button class="big">Save reminders</button></div><button data-close>Not now</button>`;
  }
};
