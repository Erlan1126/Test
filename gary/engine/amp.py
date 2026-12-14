"""Per-frame mouth envelope (0..1) from a voice wav. usage: python3 amp.py <ep> [fps=30]"""
import sys, json, wave, numpy as np, os
ep = sys.argv[1]; fps = int(sys.argv[2]) if len(sys.argv) > 2 else 30; D = os.path.join(os.path.dirname(__file__), 'episodes')
w = wave.open(f'{D}/voice_{ep}.wav'); sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
hop = sr // fps; n = len(a) // hop
rms = np.array([np.sqrt(np.mean(a[i*hop:(i+1)*hop] ** 2)) for i in range(n)])
env = np.clip(rms / (np.percentile(rms, 95) + 1e-6), 0, 1)
env = np.where(env < 0.12, 0, env)
json.dump([round(float(x), 3) for x in env], open(f'{D}/amp_{ep}.json', 'w'))
print(ep, n, 'frames')
