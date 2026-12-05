# Launch trailers (Remotion)

Six 30-second trailers: each game in **9:16** (1080×1920, TikTok / Reels / Shorts / App Store-style)
and **16:9** (1920×1080, YouTube / press / website).

Each one: title card with the game's logo and subtitle → the store preview footage (with a blurred
fill and caption beats) → end card "Coming 2027 · Big Bruce Studios · bigbrucestudios.com".
Music is synthesized by `tools/music.py` (no samples, nothing to license).

```bash
cd store/trailers
npm i
./prepare.sh          # footage, logos, fonts, music → public/
npx remotion studio   # preview and tweak
./render.sh           # → out/*.mp4 (CHROME=/path/to/chromium if needed)
```

- Captions and timing per game: `src/games.ts`. Buildaroo's footage has its own captions, so its
  9:16 cut adds none (`ownCaptions`); the 16:9 cut repeats them large beside the phone.
- When a store preview is re-recorded, re-run `prepare.sh` and check the caption times still match.
- Update "Coming 2027" to a date or "Out now" on the end card (`Card` in `src/Trailer.tsx`) at launch.
