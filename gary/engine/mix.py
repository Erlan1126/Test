"""Mix voice + light synthesized SFX onto the rendered video; make cover jpg.
usage: python3 mix.py <ep> <video.mp4> <out_dir> "<cover line 1>" "<cover line 2>" <cover_time_s>"""
import sys, json, os, wave, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont
ep, video, out, c1, c2, ct = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5], float(sys.argv[6])
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'episodes'); os.makedirs(out, exist_ok=True)
tm = json.load(open(f'{D}/timing_{ep}.json')); sr = 48000
w = wave.open(f'{D}/voice_{ep}.wav'); voice = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
n = len(voice); fx = np.zeros(n, np.float32); rng = np.random.default_rng(7)
def tone(f0, f1, d, decay):
    t = np.arange(int(sr * d)) / sr; f = np.linspace(f0, f1, len(t)); return np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * decay)
SFX = {
 'pop': tone(320, 900, .09, 40) * .9,
 'whoosh': (lambda x: x / np.abs(x).max())(np.convolve(rng.standard_normal(int(sr * .28)), np.ones(60) / 60, 'same')) * np.sin(np.linspace(0, np.pi, int(sr * .28))) * .7,
 'ding': (tone(1320, 1320, .7, 6) + .5 * tone(1980, 1980, .7, 9)) * .5,
 'sparkle': sum(np.pad(tone(2400 + 300 * k, 2600 + 300 * k, .12, 30), (int(sr * .07 * k), 0)) [:int(sr * .5)] if len(np.pad(tone(2400, 2600, .12, 30), (int(sr * .07 * k), 0))) >= int(sr * .5) else np.pad(np.pad(tone(2400 + 300 * k, 2600 + 300 * k, .12, 30), (int(sr * .07 * k), 0)), (0, int(sr * .5)))[:int(sr * .5)] for k in range(4)) * .35,
}
def put(name, t, gain):
    s = SFX[name] * gain; i = int(t * sr); e = min(n, i + len(s)); fx[i:e] += s[:e - i]
prev = None
for k, L in enumerate(tm['lines']):
    if L['beat'] != prev and k: put('whoosh', max(0, L['start'] - .18), .22)
    elif k: put('pop', L['start'], .16)
    if L['beat'] == 'n1' and L['beat'] != prev: put('ding', L['start'] + .05, .18)
    prev = L['beat']
put('sparkle', tm['lines'][-1]['start'] + .1, .3)
mix = np.clip(voice * 1.0 + fx, -1, 1)
peak = np.abs(mix).max(); mix = mix / peak * 0.89
wv = wave.open(f'/tmp/{ep}_mix.wav', 'w'); wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(sr); wv.writeframes((mix * 32767).astype(np.int16).tobytes()); wv.close()
master = f'{out}/{ep}_master.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', video, '-i', f'/tmp/{ep}_mix.wav', '-map', '0:v', '-map', '1:a', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-shortest', '-movflags', '+faststart', master], check=True)
# cover: frame at ct with a two-line headline (white / yellow), readable in a 3:4 grid crop
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(ct), '-i', video, '-frames:v', '1', f'/tmp/{ep}_cf.png'], check=True)
im = Image.open(f'/tmp/{ep}_cf.png').convert('RGB'); d = ImageDraw.Draw(im)
d.rectangle([0, 0, 1080, 560], fill=(42, 40, 51))
F = '/usr/share/fonts/opentype/inter/InterDisplay-Black.otf'
for txt, y, col in [(c1, 300, (255, 255, 255)), (c2, 440, (255, 210, 63))]:
    size = 150
    while True:
        f = ImageFont.truetype(F, size); wdt = d.textlength(txt, font=f)
        if wdt <= 980 or size < 60: break
        size -= 6
    d.text((540, y), txt, font=f, fill=col, anchor='mm', stroke_width=10, stroke_fill=(20, 18, 26))
im.save(f'{out}/{ep}_cover.jpg', quality=92); im.save(f'{out}/{ep}_cover.png')
print(master, os.path.getsize(master) // 1024, 'KB')
