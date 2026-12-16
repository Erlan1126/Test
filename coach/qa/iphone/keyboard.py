#!/usr/bin/env python3
"""Native keyboard check (1.0.1 audit U8): the real Sately app in the iOS Simulator, the real on-screen keyboard.

The test build has its web view inspectable (webContentsDebuggingEnabled, test copy only), so this script reads
the page through ios_webkit_debug_proxy (where a field or Save is, how much the keyboard left visible) and taps
with real HID touches through idb, the way a finger does. For Weigh in, Enter numbers and Edit plan it opens the
sheet, taps a field so the keyboard comes up, then taps Save where Save is on screen. If the keyboard covered Save,
that tap lands on a key and the sheet stays open: the check fails. It also fails when the keyboard never came up.
Screenshots go to $OUT and a contact sheet is printed as base64 into the log.

Usage: keyboard.py UDID OUTDIR
"""
import base64, json, os, subprocess, sys, time, urllib.request
import websocket  # websocket-client

UDID, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
problems, checked = [], []


def idb(*a, timeout=60):
    r = subprocess.run(["idb", *a, "--udid", UDID], capture_output=True, text=True, timeout=timeout)
    if r.returncode != 0:
        raise RuntimeError(f"idb {' '.join(a)}: {r.stderr.strip()[:300]}")
    return r.stdout


class Page:
    """Runtime.evaluate on the app's web view over the WebKit inspector protocol (target-wrapped on iOS 13+)."""

    def __init__(self):
        url = None
        for _ in range(40):
            try:
                pages = json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5))
                pages = [p for p in pages if p.get("webSocketDebuggerUrl")]
                if pages:
                    print("  inspector pages: " + ", ".join(f"{p.get('title')!r} {p.get('url')}" for p in pages), flush=True)
                    url = pages[0]["webSocketDebuggerUrl"]
                    break
            except Exception:  # noqa: BLE001
                pass
            time.sleep(2)
        if not url:
            raise RuntimeError("the app's web view never showed up in the inspector proxy")
        self.ws = websocket.create_connection(url, timeout=20)
        self.n, self.target = 0, None
        self.ws.settimeout(3)
        try:
            while True:
                m = json.loads(self.ws.recv())
                if m.get("method") == "Target.targetCreated":
                    self.target = m["params"]["targetInfo"]["targetId"]
        except Exception:  # noqa: BLE001
            pass
        self.ws.settimeout(20)

    def js(self, expr):
        self.n += 1
        msg = {"id": self.n, "method": "Runtime.evaluate", "params": {"expression": expr, "returnByValue": True}}
        if self.target:
            self.ws.send(json.dumps({"id": self.n + 100000, "method": "Target.sendMessageToTarget", "params": {"targetId": self.target, "message": json.dumps(msg)}}))
        else:
            self.ws.send(json.dumps(msg))
        end = time.time() + 20
        while time.time() < end:
            m = json.loads(self.ws.recv())
            if m.get("method") == "Target.dispatchMessageFromTarget":
                m = json.loads(m["params"]["message"])
            if m.get("id") == self.n:
                r = m.get("result", {})
                if r.get("wasThrown") or (r.get("result", {}).get("subtype") == "error"):
                    raise RuntimeError(f"page script failed: {json.dumps(r)[:300]}")
                return r.get("result", {}).get("value")
        raise RuntimeError("the page did not answer")


def shot(name):
    p = os.path.join(OUT, f"{name}.png")
    subprocess.run(["xcrun", "simctl", "io", UDID, "screenshot", p], capture_output=True, timeout=60)


# Where an element is on the screen, in points: its box in the layout viewport, minus where the visible part starts.
RECT = """(() => { const el = document.querySelector(%s); if (!el) return null; el.scrollIntoView({block: "nearest"});
  const r = el.getBoundingClientRect(), vv = visualViewport;
  return { x: r.left - vv.offsetLeft + r.width / 2, y: r.top - vv.offsetTop + r.height / 2, top: r.top - vv.offsetTop, bottom: r.bottom - vv.offsetTop, w: r.width, h: r.height }; })()"""
# The app now keeps the web view full height under the keyboard (Capacitor resize "none") and publishes the native
# keyboard height as html --kb-h; the visible height is what the keyboard leaves either way.
VIEW = """(() => ({ vh: Math.min(visualViewport.height, innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--kb-h")) || 0)), inner: innerHeight, sheet: !document.getElementById("sheet").hidden,
  title: (document.querySelector("#sheet h1") || {}).textContent || "", err: (document.querySelector("#sheet [role=alert]") || {}).textContent || "",
  focused: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : "" }))()"""


def tap(page, css, what, tries=10):
    r = None
    for _ in range(tries):
        r = page.js(RECT % json.dumps(css))
        if r and r["w"] > 0:
            break
        time.sleep(0.8)
    if not r or r["w"] <= 0:
        raise RuntimeError(f"{what} ({css}) not on screen")
    print(f"  tap {what} at {r['x']:.0f},{r['y']:.0f}", flush=True)
    idb("ui", "tap", str(round(r["x"])), str(round(r["y"])))
    time.sleep(1.3)
    return r


def check(page, name, open_sheet, field_css, save_css, saved):
    print(name, flush=True)
    page.js('(() => { const s = document.getElementById("sheet"); if (!s.hidden) s.querySelector("[data-close]")?.click(); })()')
    time.sleep(0.8)
    open_sheet()
    v = page.js(VIEW)
    if not v["sheet"]:
        raise RuntimeError(f"{name}: the sheet did not open")
    tap(page, field_css, f"{name} field")
    for _ in range(8):
        v = page.js(VIEW)
        if v["vh"] < v["inner"] - 120:
            break
        time.sleep(0.5)
    slug = name.lower().replace(" ", "-")
    shot(f"{slug}-keyboard")
    if v["vh"] >= v["inner"] - 120:
        problems.append(f"{name}: the on-screen keyboard did not come up (visible {v['vh']:.0f} of {v['inner']:.0f} pt, focus {v['focused']}), so it was not checked")
        print("  keyboard did not come up", flush=True)
        return
    s = page.js(RECT % json.dumps(save_css))
    if not s:
        problems.append(f"{name}: Save ({save_css}) not found with the keyboard open")
        return
    hidden = s["bottom"] > v["vh"] + 1 or s["top"] < 0
    print(f"  keyboard up: visible {v['vh']:.0f} of {v['inner']:.0f} pt; Save {s['top']:.0f}-{s['bottom']:.0f} pt -> {'HIDDEN' if hidden else 'visible'}", flush=True)
    idb("ui", "tap", str(round(s["x"])), str(round(min(s["y"], v["vh"] - 2))))
    time.sleep(1.5)
    after = page.js(VIEW)
    shot(f"{slug}-after-save")
    ok = saved(after)
    if hidden or not ok:
        problems.append(f"{name}: with the keyboard open, Save {'is under the keyboard' if hidden else 'did not respond to the tap'} (visible {v['vh']:.0f} pt, Save {s['top']:.0f}-{s['bottom']:.0f} pt; after the tap: sheet {'open' if after['sheet'] else 'closed'} {after['err']!r})")
        print("  PROBLEM", flush=True)
    else:
        checked.append(name)
        print("  ok: Save was above the keyboard and answered the tap", flush=True)


try:
    page = Page()
    for _ in range(20):
        if page.js('!!document.querySelector("#tabs") && !document.querySelector("#tabs").hidden && !!document.querySelector("#screen #weigh")'):
            break
        time.sleep(1)
    shot("today")
    # Weigh in comes filled in with the last weight: Save closes the sheet.
    check(page, "Weigh in", lambda: tap(page, "#screen #weigh", "Weigh in"), "#sheet #lb", "#sheet #save", lambda a: not a["sheet"])
    # Enter numbers, empty: Save answers with its own error line ("Give it a name...").
    check(page, "Enter numbers", lambda: (tap(page, "#fab-log", "Log meal"), tap(page, "#sheet #num", "Enter numbers")),
          "#sheet #np", "#sheet #nf button.big", lambda a: a["sheet"] and "name" in a["err"].lower())
    # Edit plan (tall form, the field low in the sheet): Save in the bar closes it.
    check(page, "Edit plan", lambda: (tap(page, '#tabs [data-tab="settings"]', "You tab"), tap(page, "#screen #plan", "Edit plan")),
          "#sheet #proteinGoal", "#sheet .sheet-bar .ok, #sheet button[type=submit]", lambda a: not a["sheet"])
except Exception as e:  # noqa: BLE001
    problems.append(f"could not finish: {e}")
    shot("error")

try:
    from PIL import Image
    pics = sorted(p for p in os.listdir(OUT) if p.endswith(".png"))
    if pics:
        ims = [Image.open(os.path.join(OUT, p)).convert("RGB") for p in pics]
        w = 240
        ims = [i.resize((w, round(i.height * w / i.width))) for i in ims]
        sheet = Image.new("RGB", (w * len(ims) + 8 * (len(ims) - 1), max(i.height for i in ims)), "white")
        for k, i in enumerate(ims):
            sheet.paste(i, (k * (w + 8), 0))
        sp = os.path.join(OUT, "keyboard-sheet.jpg")
        sheet.save(sp, quality=70)
        print("==SHEET keyboard BEGIN==\n" + base64.b64encode(open(sp, "rb").read()).decode() + "\n==SHEET keyboard END==")
        print("pictures: " + ", ".join(pics))
except Exception as e:  # noqa: BLE001
    print(f"contact sheet skipped: {e}")

print(f"\nkeyboard check: checked {checked}")
if problems:
    print("FAILED:\n- " + "\n- ".join(problems))
    sys.exit(1)
print("keyboard check passed: Save stays above the keyboard on Weigh in, Enter numbers and Edit plan")
