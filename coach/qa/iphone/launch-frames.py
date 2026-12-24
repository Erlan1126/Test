"""Reads the launch recordings from native-launch.sh and fails on a background flash.

For each recording: frames at 60 fps are reduced to a 9 x 20 grey grid. The band at 12-22 % of the
screen height (above the logo, below the status bar) is the background. Once the launch screen is up
(band matches the launch screen: dark mean < 60, splash #12100E is about 17; light mean > 200,
#F7F4EF is about 244), no later frame within 8 s (CI simulators are slow to show the web view) may
flash the other mode's colour: dark must stay < 120, light must stay > 140.
The limits are wider after the launch screen because the launch reveal (Design 51) opens a circle
of sky and Welcome sits on the scene, so the band is sky by design: measured 57-65 in dark and
184-194 in light (run 49949506133). A white or grey flash in dark reads 200+, a dark flash in light
reads under 70, so both are still caught.
Writes a contact sheet per recording (3 fps, first 10 s) for a person to look at.
"""
import json, os, subprocess, sys

OUT = sys.argv[1]
W, H = 9, 20
res, fails = {}, []
for name in sorted(f[:-4] for f in os.listdir(OUT) if f.endswith(".mp4")):
    mp4 = os.path.join(OUT, name + ".mp4")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp4, "-vf", f"fps=60,scale={W}:{H}:flags=area",
                          "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    n = len(raw) // (W * H)
    if n < 30:
        print(f"{name}: unreadable or too short ({n} frames), skipped"); continue
    band = []
    for i in range(n):
        fr = raw[i * W * H:(i + 1) * W * H]
        rows = [fr[r * W + 1:(r + 1) * W - 1] for r in range(int(H * .12), int(H * .22) + 1)]
        px = [p for row in rows for p in row]
        band.append(sum(px) / len(px))
    dark = not name.startswith("light")
    ok_bg = (lambda v: v < 60) if dark else (lambda v: v > 200)
    no_flash = (lambda v: v < 120) if dark else (lambda v: v > 140)
    start = next((i for i in range(n) if ok_bg(band[i]) and all(ok_bg(b) for b in band[i:i + 6])), None)
    bad = []
    if start is None:
        bad.append("launch screen background never appeared")
    else:
        for i in range(start, min(n, start + 480)):
            if not no_flash(band[i]):
                bad.append(f"frame {i} ({(i - start) / 60:.2f}s after launch screen) band={band[i]:.0f}")
    res[name] = {"frames": n, "launchFrame": start, "bandMin": round(min(band)), "bandMax": round(max(band[start:] if start is not None else band)), "bad": bad[:10]}
    if bad:
        fails.append(name)
    s = (start or 0) / 60
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(0, s - .2):.2f}", "-i", mp4, "-t", "10",
                    "-vf", "fps=3,scale=150:-1,tile=10x3:padding=4:color=gray", "-frames:v", "1",
                    os.path.join(OUT, name + "-sheet.png")], check=True)
    # Also print a small JPEG of the sheet into the log (between markers), so a reviewer who can read the
    # job log but not download artifacts can still look at the frames.
    jpg = os.path.join(OUT, name + "-sheet.jpg")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(OUT, name + "-sheet.png"), "-q:v", "6", jpg], check=True)
    import base64
    b = base64.b64encode(open(jpg, "rb").read()).decode()
    print(f"==SHEET {name} BEGIN==")
    for k in range(0, len(b), 4000):
        print(b[k:k + 4000])
    print(f"==SHEET {name} END==")

print(json.dumps(res, indent=1))
json.dump(res, open(os.path.join(OUT, "result.json"), "w"), indent=1)
if not res:
    print("no launch was recorded at all"); sys.exit(1)
if "dark-first" not in res:
    # Lost to the simulator even after the retry: a warning, not an app failure. Any recorded launch that
    # flashes still fails below, and the web gate's reveal tests still block the build.
    print("::warning title=Goodserving native launch::dark-first launch was not recorded (simulator), checked",
          ", ".join(sorted(res)), "instead")
if fails:
    print("FLASH in:", ", ".join(fails)); sys.exit(1)
print("No background flash in", len(res), "launches")
