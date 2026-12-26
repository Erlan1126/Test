# Lumen Rush identity brief

> **Dec 24 2026: the game is now called Rooftop Lantern** (picked by Alejandro). "Lumen Rush" stays only where a change would lose progress or break a link: the app id `com.bigbrucestudios.lumenrush`, the save keys, the keychain entry, crash-report tags, file and workflow names.

December 8 2026. This is the start of the identity pass (planned for Jan 4 to Mar 28), begun early.

## What the build felt like

I played the current build (stage 1 and Night shift) at phone size. The systems are deep: 60 stages,
six districts, ghosts, bosses and a story. But a single frame looked like many neon runners: a cyan
stick figure, gold orbs, blue rings, yellow-dot windows, a four-on-the-floor electronic beat, and a
HUD with nine readouts. The best idea in the game, **you bring the light back to a dark city and the
people in it**, was in the text but hard to see or hear while playing.

## What the research says

- **Juice works in moderation, and clutter hurts.** In Kao's large study of an action RPG, medium
  and high juice beat both none and extreme juice on player experience, motivation, play time and
  performance. The same review warns that heavy effects make it harder to learn what matters,
  unless the effects *are* the mechanic. So the new effects carry meaning (where you've been, who you
  woke), not just extra sparkle. ([Review of juice research, arXiv 2011.09201](https://arxiv.org/pdf/2011.09201))
- **Let colour, light and the world carry progress, not UI.** *Journey* shows progress through
  colour, light and a scarf that grows, with almost no instruction. It points the way through the
  environment itself. ([Game Developer: Journey's rare and magical success](https://www.gamedeveloper.com/audio/in-depth-i-journey-i-s-rare-and-magical-success))
- **Premium mobile is growing, but small.** Premium releases rose 77% in 2025 (about 750 games).
  F2P still took 96% of downloads. Balatro made $21.3M on mobile, and Slay the Spire $13.7M.
  ([Pocket Tactics, AppMagic data](https://www.pockettactics.com/premium-mobile-games-increase))
  Store featuring is "mandatory" for indie premium launches, and short, snappy sessions and a fair
  price do best. ([mobilegamer.biz](https://mobilegamer.biz/how-to-launch-a-premium-game-on-mobile/))
  For a $4.99 game, the *screenshot and the first minute* have to sell the game on their own.
- **The first day decides most players.** Top-quartile mobile games keep about 27% of players on
  day 1. The median is far lower, and D7 is only about 3.4 to 3.9%. Arcade games lead on D1 but fall off later.
  ([GameAnalytics 2025 benchmarks](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks))

## The identity

**Core hook: "The city wakes where you've been."** Every frame splits in two. Behind you the city
is warm, amber and inhabited. Ahead of you it waits in cold blue shadow. You are the seam between
them. No other swinger is about *restoring* a place, and this frame shows that in one image.

**Visual identity: cold ahead, warm behind, and a route of light.**
- The light front: an amber wash behind the figure, a cold blue shadow ahead, and a soft warm seam that pulses with the beat.
- Your route is a constellation. Every anchor you grab stays joined to the last by a line of light, so each run draws its own shape across the sky. At the finish, the whole route hangs over the city you lit.
- People live there. When a building wakes, someone comes to a lit window and waves at you.

**Audio identity: your swing is the melody.**
- Every grab plays the next note of the district's own eight-note phrase, in the chord the music is on and close to the beat. A clean run of grabs plays the tune, and a sloppy one stumbles. An instant click keeps the feel immediate.
- The city answers. Each building that wakes rings a low, warm chord tone, so the harmony fills out as you light more of the city.

**Game feel and juice rules.**
1. Every effect has to mean something: where you've been, who you woke, or what you'll grab. Effects that are just sparkle get cut.
2. Feedback is immediate and the reward is musical: the click comes at once and the bell lands on the beat.
3. Make it calmer, not louder. The next step is a quieter HUD.

**The first 60 seconds (target).**
1. 0 to 10 s: the opening shows the city glowing, the Hush putting it out, and one light left: you.
2. 10 to 20 s: the first grab plays the first note, the first building wakes, and someone waves.
3. 20 to 45 s: grabs start to make a phrase, and the route of light shows the shape you're drawing.
4. 45 to 60 s: Mara's window lights. The camera holds on her waving, under the constellation of your route.

### House rule: nothing religious

Alejandro, Dec 24 2026: the game is for everybody, so nothing in it may read as religious, in any faith.
Check every new window, building, name, line and sound for: pointed or church-like arches, steeples, spires,
onion or temple roofs, domes, anything that makes a cross (aerials, window bars, masts), swinging bells,
choirs, candles held like a vigil, head coverings, robes, halos and holiday costumes. The words are checked by
`nothingReligiousInTheWords` in `tests/run.js`; the pictures are checked by eye.

## What shipped in this pass

- The light front (warm behind, cold ahead, and a seam) in `echo/swing2d.js`
- The route of light (a constellation of grabbed anchors) in `echo/swing2d.js` and `echo/swing.js`
- People waving in windows as their building wakes, in `echo/swing2d.js`
- Grab melody per district, and the city answering with chord tones, in `echo/audio.js` and `echo/swing.js`
- Tests for the route and the grab melody in `tests/run.js`

## Part 2 (shipped)

More research behind these:
- **HUD:** players rated readouts placed in the game world as the most immersive, and HUD bars and numbers as distracting. 70% preferred the in-world display. ([Peacocke et al., GEM 2015](https://www.csit.carleton.ca/~rteather/pdfs/GEM2015_HUDs.pdf))
- **Music:** adaptive scores bring layers in and out with play, and some games fire music straight from player input, quantized to the beat (*Ape Out*, *Killer Instinct*). ([Splice: the history of adaptive music](https://splice.com/blog/adaptive-music-video-games/))
- **Sharing:** Wordle's spoiler-free coloured grid helped it grow from about 90 players to over 2 million in roughly two months. Each post was unique, gave nothing away and sparked conversation. ([Smithsonian](https://www.smithsonianmag.com/smart-news/heres-why-the-word-game-wordle-went-viral-180979439/))

What changed:
1. **Quiet HUD.** After 1.5 s of steady swinging, the score, lights and Flow fade back. Hearts, progress and Pause stay. A hit, a pause, a lesson or a stall brings everything back at once. The code is in `runHud` in `echo/run.js`, with CSS in `echo.html`.
2. **Carried light.** The figure starts in your look's colour and warms toward amber as you go: with stage progress in stages, or with buildings woken in Night shift. The code is in `echo/swing2d.js`.
3. **Calm music bed.** Most of the time you hear a soft heartbeat, a warm pad and a slow bass, so the grab melody leads. The full groove comes in when you earn it: Perfect chains, combos, Overdrive and bosses. The code is in `beatTick` in `echo/audio.js`.
4. **Constellation card.** Share now sends the shape your run drew: every anchor you grabbed, joined by light over a warm skyline. Like Wordle's grid, it is unique to the run and gives nothing away about the course. The code is `constellationCard` in `echo/stages.js`.

## Part 3 (shipped)

- **Night shift shares the constellation card too.** It shows your score and distance, with "Can you light more of the city?" (`shareRun` in `echo/progress.js`).
- **District tunes grow.** With no homes relit, a district's grab phrase is 4 notes. Each home you relight there opens more of it, up to all 8 at ten homes, and a finished district adds a harmony to every grab (`grabPhraseLen` in `echo/audio.js`, `districtHomes` in `echo/stages.js`).
- **Store screenshots.** There are four 1290×2796 images (iPhone 6.7"), in the project files under `lumen-rush/store/`. In order: the warm/cold split, the tether and the notes, someone waiting at the end, and the constellation card.

## Next, in order of impact

1. **A first-minute playtest with 5 real people.** Watch whether they notice the melody and the waving people without being told. Note when they first smile and when they first look confused.
2. **A 15-second store preview video** from the same four moments.
3. **Android sizes** of the store screenshots, made with the same template.
