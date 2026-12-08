# Lumen Rush identity brief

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

## What shipped in this pass

- The light front (warm behind, cold ahead, and a seam) in `echo/swing2d.js`
- The route of light (a constellation of grabbed anchors) in `echo/swing2d.js` and `echo/swing.js`
- People waving in windows as their building wakes, in `echo/swing2d.js`
- Grab melody per district, and the city answering with chord tones, in `echo/audio.js` and `echo/swing.js`
- Tests for the route and the grab melody in `tests/run.js`

## Next, in order of impact

1. **A quieter HUD while swinging.** Fade everything except hearts and progress while you hold, and bring it back on release.
2. **Replace the stick figure's cyan with a warm "carried light."** The figure would get warmer the more you light, so it no longer matches the genre's default neon.
3. **Rework the music bed.** Replace the four-on-the-floor kick and claps with a soft heartbeat pulse and pads, so the grab melody leads. Keep the full beat for bosses and Overdrive.
4. **End-of-stage "constellation card."** Share your route of light as the image, because every run's shape is unique.
5. **Store page.** Lead the screenshots with the warm and cold split frame.
