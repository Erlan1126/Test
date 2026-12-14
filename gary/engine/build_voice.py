"""Tighten an ElevenLabs take into the Gary pacing and write timing JSON.
usage: python3 build_voice.py <ep>   (reads episodes/<ep>.json, words_<ep>.json, raw_<ep>.mp3)
Each caption line is cut from the raw take (with small pads) and joined with short fixed gaps,
so the episode lands at 25-35 s. Word times are remapped onto the new audio."""
import json, subprocess, sys, os
ep = sys.argv[1]; D = os.path.join(os.path.dirname(__file__), 'episodes')
spec = json.load(open(f'{D}/{ep}.json')); words = json.load(open(f'{D}/words_{ep}.json'))
assert sum(l[1] for l in spec['lines']) == len(words), 'line word counts must match the take'
PRE, POST, GAP, BEAT_GAP = 0.05, 0.10, 0.12, 0.28
i = 0; segs = []; out_lines = []; t = 0.0; prev_beat = None
MAXIN = 0.14  # longest pause kept inside a line
for beat, n, key in spec['lines']:
    ws = words[i:i+n]; i += n
    # split the line into chunks wherever the speaker paused longer than MAXIN
    chunks = [[ws[0]]]
    for w in ws[1:]:
        (chunks[-1].append(w) if w[1] - chunks[-1][-1][2] <= MAXIN else chunks.append([w]))
    if segs: t += BEAT_GAP if beat != prev_beat else GAP
    lw = []
    for ci, ch in enumerate(chunks):
        a = max(0.0, ch[0][1] - (PRE if ci == 0 else 0.02)); b = ch[-1][2] + (POST if ci == len(chunks) - 1 else 0.03)
        if segs: a = max(a, segs[-1][1])
        if ci: t += MAXIN - 0.05
        off = t - a
        lw += [[w, round(s0 + off, 3), round(e0 + off, 3)] for w, s0, e0 in ch]
        segs.append((a, b, t)); t += b - a
    out_lines.append({'beat': beat, 'key': key, 'start': lw[0][1], 'end': lw[-1][2], 'words': lw})
    prev_beat = beat
total = t + 0.15
TEMPO = min(1.15, max(1.0, total / 34.8))  # land at or under ~34.8 s (format: 25-35 s)
# build with ffmpeg: each clip delayed to its new start, then mixed
inp = f'{D}/raw_{ep}.mp3'; filt = []
for k, (a, b, s) in enumerate(segs):
    filt.append(f"[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={b-a-0.02:.3f}:d=0.02,adelay={int(s*1000)}|{int(s*1000)}[s{k}]")
filt.append(''.join(f'[s{k}]' for k in range(len(segs))) + f"amix=inputs={len(segs)}:normalize=0,apad,atrim=0:{total:.3f},atempo={TEMPO:.4f}[out]")
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', inp, '-filter_complex', ';'.join(filt), '-map', '[out]', '-ar', '48000', '-ac', '1', f'{D}/voice_{ep}.wav'], check=True)
for L in out_lines:
    L['start'] = round(L['start'] / TEMPO, 3); L['end'] = round(L['end'] / TEMPO, 3)
    L['words'] = [[w, round(a / TEMPO, 3), round(b / TEMPO, 3)] for w, a, b in L['words']]
total = total / TEMPO
json.dump({'id': ep, 'tempo': round(TEMPO, 3), 'title': spec['title'], 'duration': round(total, 3), 'lines': out_lines}, open(f'{D}/timing_{ep}.json', 'w'), indent=0)
print(ep, 'duration', round(total, 2), 's')
