# Gary cloud engine (no Mac needed)

Built Dec 14 2026 after Gary went dark for 3 days because the only engine lived on the Mac.
Everything here runs in a cloud session: voice from the ElevenLabs connector, render with the
pre-installed Chromium (Playwright), mix with ffmpeg, publish through vidIQ.

## One episode, end to end
1. Script: format in the `gary-episode` skill (hook, #3, #2, #1, "Follow.", self-own). 65-80 words.
2. Voice: ElevenLabs connector `creative_generate_speech`, voice `IRHApOXLvnW57QJPQH2P`
   ("Adam - American, Dark and Tough"), model `eleven_v4`, 1 take. Download the mp3 to
   `episodes/raw_<ep>.mp3` and save its word timings (from `creative_get_flow_run_status`) as
   `episodes/words_<ep>.json` (`[[word,start,end],...]`).
3. `episodes/<ep>.json`: caption lines `[beat, wordCount, keyword]` (beats: hook, n3, n2, n1, follow, self).
4. `python3 build_voice.py <ep>` -> `voice_<ep>.wav` + `timing_<ep>.json` (pauses tightened, lands 25-35 s).
5. `python3 amp.py <ep>` -> beak envelope.
6. `episodes/ep_<ep>.js`: one shot per beat (line index), drawn with `lib.js` (gary, human, props,
   backgrounds). Reveals land on words with `TM.w(line, k)`. Frame 0 must show the offense.
7. Test frames: `node render.js <ep> --frames 0,5,12,... /tmp/t` and look at them at phone size.
8. Full render: `node render.js <ep> /tmp/<ep>_video.mp4 3` (~30 s).
9. `python3 mix.py <ep> /tmp/<ep>_video.mp4 /tmp/out "LINE 1" "LINE 2" 1.6` -> master mp4
   (voice + light SFX, -14 LUFS) and cover jpg.
10. Publish: `vidiq_video_upload` (localFile) -> `vidiq_social_post_draft_create` for Gary's YouTube
    (platformAccountId UCdBau8NOpURBGW7eeTNruuQ once connected), publishAt 7 PM / 9 PM ET, public.
