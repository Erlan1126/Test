# How the sound is made
- `music.py` writes the tune and plays it with two free (MIT) instrument sets, FluidR3 (piano only) and MuseScore General, using fluidsynth.
- `sfx.py` makes every other sound. The recordings it starts from are listed in `echo/snd/LICENCES.txt`.
- Both expect a work folder at `/home/user/snd` and write wav files to `w/ship`; those are saved as 24 kHz mp3 in `echo/snd/`.
- The game never runs these scripts. A new sound file must also be added to `echo/audio.js` (SND_FILES) and `sw.js`.
