# Spec 12: Golden hour icon and the Today sky band

Dec 13 2026. Owner: Design. Builds on specs 09 to 11. CSS is in `www/app.css` section 20; the mark is
`#i-mark` in `www/icons.svg` (already inlined into `index.html`).

Why: Alejandro didn't like the green ring on near-black ("user friendly and welcoming", lesson L20) and
asked for "something unique next to the Today area", a welcome back "with some sort of design around it
or under it" (lesson L21). He first picked "Morning S", then rejected it on the live profiles as blurry and not premium (L22). After more rounds of pictures he picked **"Golden hour"** (polished): a porcelain bowl in front of the sun rising over the horizon, in a plum-to-peach sunrise sky ("like a sunrise view changing colors").

Research basis: Apple HIG App icons (one focal point, simple shape, must work in dark, tinted and clear
appearances; light, dark and tinted 1024 px variants in the asset catalog). Personal greetings and
time-of-day context are what Oura and Apple Fitness use on their home screens, kept to one line of
real data, never a slogan.

## 1. The mark (done by Design, nothing for Coding to draw)

- Sunrise sky #2E2350 > #6B3F6E > #D9776F > #F9B47E down to the horizon at y 536 (of 1024), a warm
  horizon halo and line, the sun (r146, radial #FFF1C9 > #F58A45) rising behind a porcelain bowl with a
  rim, a soft shadow and a faint reflection on a plum-black ground (#231A2E > #120D19).
- Dark appearance: the same scene, a little deeper. Tinted: grey sky, white bowl, grey sun on black.
- App icon: `AppIcon-1024.png`, `AppIcon-1024-dark.png`, `AppIcon-1024-tinted.png`. Sources:
  `design/app-icon*.svg`. Every PNG is rendered natively from the SVG with resvg (L22).
- In the web layer use an svg with `<use href="#i-mark"/>`. The symbol has fixed colours (gradient ids
  prefixed `mk-`), the same in light and dark.

## 2. Coding: welcome screen mark

Replace the inline `MARK` constant in `app.js` (the near-black ring) with:

```js
const MARK = `<svg class="mark" role="img" aria-label="Sately"><use href="#i-mark"/></svg>`;
```

`.mark` keeps its existing size. No other welcome changes.

## 3. Coding: the Today sky band

Wrap the existing Today header in a `section.sky`. Markup, in this order:

```html
<section class="sky" data-tod="dawn|day|evening|night|past" style="--sun-x:NN;--sun-y:NN">
  <div class="sun" aria-hidden="true"></div>
  <div class="daybar">
    <div>
      <span class="date">SUNDAY, DEC 13 [Gentle day pill]</span>
      <div class="titlerow"><svg class="brandmark" aria-hidden="true"><use href="#i-mark"/></svg><h1>Today</h1></div>
    </div>
    <div class="nav">[prev] [next]</div>
  </div>
  <p class="greet">Good morning, Maria</p>        <!-- today only -->
  <p class="line">Day 4 of your shot week · <b>96 of 110 g</b> protein yesterday</p>  <!-- today only, optional -->
</section>
```

The band is full-bleed (CSS pulls it out to the screen edges and under the status bar) and fades into
the page, so nothing else on Today moves except that the focus card starts about 90 pt lower.

### Time of day (`data-tod`) from the device clock

| Hours | data-tod | Greeting |
|---|---|---|
| 5:00 to 10:59 | dawn | Good morning, {first name} |
| 11:00 to 16:59 | day | Good afternoon, {first name} |
| 17:00 to 20:59 | evening | Good evening, {first name} |
| 21:00 to 4:59 | night | Good evening, {first name} |

- **Welcome back:** if the app was last opened 20 or more hours ago, the greeting is
  `Welcome back, {first name}` instead (time-of-day colours stay). Store `lastOpen` in prefs/localStorage
  and update it after rendering Today.
- First name = first word of the profile name, trimmed, max 20 characters. No name: drop the comma part
  ("Good morning").
- Past days (`state.day` isn't today): `data-tod="past"`, no greeting, no line. The band goes flat and
  the brand mark stays.

### Sun position

`--sun-x` (0 to 100, percent across) and `--sun-y` (px from the top of the band, 0 to 70) follow the hour
so the sun rises left, peaks at noon top right of the title, and sets right:

```js
const h = now.getHours() + now.getMinutes() / 60;
const t = Math.min(1, Math.max(0, (h - 5) / 16));     // 5:00 -> 0, 21:00 -> 1
const sunX = Math.round(12 + 76 * t);                  // 12..88
const sunY = Math.round(64 - 58 * Math.sin(Math.PI * t)); // low at the ends, high mid-day
```

At night (`data-tod="night"`) use a fixed moon spot: `--sun-x:80; --sun-y:28` (CSS draws it pale).

### The line (one, never two)

Pick the first that applies:

1. Injection user, shot week known: `Day {n} of your shot week` + ` · ` + yesterday's protein if logged:
   `<b>{p} of {goal} g</b> protein yesterday`.
2. Pill user: `Day {n} on {medicine short name}` + yesterday's protein as above.
3. Only yesterday's protein: `Yesterday <b>{p} of {goal} g</b> protein`.
4. Nothing logged yet (first days): `Your first week. One good meal at a time.`
5. Gentle day on: `Gentle day. Small, cool, high-protein bites.` replaces 1 to 3.

No weight numbers here ever (privacy, and lesson from the share card). No emoji. Numbers in `<b>`.

### Motion and accessibility

- `.greet` gets class `in` on first render of the day only (a 240 ms fade); none under Reduce Motion
  (CSS handles it). The sun never animates.
- The sun is `aria-hidden`. Greeting and line are plain text, read in order after the date and title.
- Big type (`html[data-big-type]`) is handled in CSS; nothing for Coding.
- Contrast: greeting is `--ink`, line `--ink-2` on band colours that are all within 6% of `--bg`, so
  both pass 4.5:1 (checked light and dark).

## 4. Design review checks for the candidate

At 375x667, 393x852, 440x956, light and dark, for each of dawn/day/evening/night and a past day:
no horizontal overflow, greeting on one line at SE for an 8-letter name, line at most 2 lines, focus card
fully visible above the fold on SE, sun never behind the greeting text at full strength, welcome back
shows after a 20 h gap (fake `lastOpen`), no page errors.
