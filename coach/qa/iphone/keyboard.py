#!/usr/bin/env python3
"""Native keyboard check (1.0.1 audit U8): the real Goodserving app in the iOS Simulator, the real on-screen keyboard.

The test build has its web view inspectable (webContentsDebuggingEnabled, test copy only), so this script reads
the page through ios_webkit_debug_proxy (where a field or Save is, how much the keyboard left visible) and taps
with real HID touches through idb, the way a finger does. For Weigh in and Edit plan it opens the
sheet, taps a field so the keyboard comes up, then taps Save where Save is on screen. If the keyboard covered Save,
that tap lands on a key and the sheet stays open: the check fails. It also fails when the keyboard never came up.
It then does the same in Coach (the box sits right above the keyboard, typing and Send work, a tap and a drag put the
keyboard away), and walks every tab and the main sheets: each opens, its close button is really reachable, a finger tap
closes it, and dragging the dimmed part does not move the page (promises T1 and T2, Dec 20). Paid builds need this run.
Screenshots go to $OUT and a contact sheet is printed as base64 into the log.

Usage: keyboard.py UDID OUTDIR
"""
import base64, json, os, re, subprocess, sys, time, urllib.request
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
    # A busy Mac can need longer than 1.5 s to save and close the sheet (Dec 25: read as "did not respond", while the
    # picture taken right after it said Saved). One tap only: a tap that did nothing still fails after 10 s.
    end = time.time() + 10
    time.sleep(1)
    after = page.js(VIEW)
    while not saved(after) and time.time() < end:
        time.sleep(0.5)
        after = page.js(VIEW)
    shot(f"{slug}-after-save")
    ok = saved(after)
    if hidden or not ok:
        problems.append(f"{name}: with the keyboard open, Save {'is under the keyboard' if hidden else 'did not respond to the tap'} (visible {v['vh']:.0f} pt, Save {s['top']:.0f}-{s['bottom']:.0f} pt; after the tap: sheet {'open' if after['sheet'] else 'closed'} {after['err']!r})")
        print("  PROBLEM", flush=True)
    else:
        checked.append(name)
        print("  ok: Save was above the keyboard and answered the tap", flush=True)


def wait(page, expr, secs=8):
    end = time.time() + secs
    while time.time() < end:
        if page.js(expr):
            return True
        time.sleep(0.4)
    return False


def centre(page, css):
    """Bring a control to the middle first: "nearest" can leave it under the tab bar, where the tap would hit a tab."""
    page.js("document.querySelector(%s)?.scrollIntoView({block: 'center'})" % json.dumps(css))
    time.sleep(0.6)


def keyboard_up(page):
    for _ in range(12):
        v = page.js(VIEW)
        if v["vh"] < v["inner"] - 120:
            return v
        time.sleep(0.5)
    return None


def keyboard_gone(page):
    for _ in range(12):
        v = page.js(VIEW)
        if v["vh"] >= v["inner"] - 120:
            return True
        time.sleep(0.4)
    return False


# What the page itself receives during a drag: touches, scrolling and focus, with the time since the recorder started.
RECORD = """(() => { if (window.__rec) return; const t0 = performance.now(); window.__rec = []; let moves = 0;
  const add = (e, x) => window.__rec.push([Math.round(performance.now() - t0), e.type, x || "", Math.round(scrollY), Math.round(visualViewport.offsetTop),
    getComputedStyle(document.documentElement).getPropertyValue("--kb-h").trim(), document.activeElement?.id || document.activeElement?.tagName]);
  for (const n of ["touchstart", "touchmove", "touchend", "touchcancel"]) document.addEventListener(n, (e) => { const t = e.changedTouches[0];
    if (n === "touchstart") moves = 0; if (n === "touchmove" && ++moves > 4) return;
    add(e, `${e.target.tagName}.${e.target.className?.baseVal ?? e.target.className} ${Math.round(t.clientX)},${Math.round(t.clientY)}`); }, { capture: true, passive: true });
  for (const n of ["focusin", "focusout"]) document.addEventListener(n, (e) => add(e, e.target.id), true);
  let last = 0; addEventListener("scroll", (e) => { if (performance.now() - last > 80) { last = performance.now(); add(e); } }, true);
})()"""
STILL = """(() => { const c = document.querySelector(".composer").getBoundingClientRect(), b = [...document.querySelectorAll(".chat .bubble")].pop().getBoundingClientRect();
  return [scrollY, visualViewport.offsetTop, visualViewport.height, getComputedStyle(document.documentElement).getPropertyValue("--kb-h"), c.top, b.top].join(); })()"""


# Puts the last answer's top 60 px from the top of the screen, as after an answer, and returns how far the page is scrolled.
LAST_BUBBLE_UP = """(() => { scrollBy(0, [...document.querySelectorAll(".chat .bubble")].pop().getBoundingClientRect().top - 60); return scrollY; })()"""


def settle(page):
    """Wait until the chat, the message box and the keyboard have stood still for about 1.5 s. Returns the seconds it took."""
    t0, last, same = time.time(), None, 0
    while time.time() - t0 < 10:
        now = page.js(STILL)
        same = same + 1 if now == last else 0
        last = now
        if same >= 5:
            break
        time.sleep(0.3)
    return time.time() - t0


def chat_point(page):
    r = page.js("(() => { const b = [...document.querySelectorAll('.chat .bubble')].map((e) => e.getBoundingClientRect()).filter((r) => r.bottom > 90).pop(); return b && { x: b.left + b.width / 2, y: Math.max(b.top, 90) + 8 }; })()")
    return round(r["x"]), round(min(r["y"], page.js(VIEW)["vh"] - 120))


def box_up(page, how):
    tap(page, "#cmsg", "message box")
    if keyboard_up(page):
        return True
    shot(f"coach-4-no-keyboard-{how}")
    f = page.js(VIEW)
    problems.append(f"Coach: the keyboard did not come back before the {how} (visible {f['vh']:.0f} of {f['inner']:.0f} pt, focus {f['focused']})")
    return False


def drags(page, rounds=4):
    """A drag on the chat puts the keyboard away (his Dec 19 note), every time, as soon as the keyboard is up and also
    once everything stands still. On Dec 24 the record of a failing run showed why it came and went: once a drag scrolls
    the page, iOS can stop sending touchmove after about 20 pt, and the app waited for 24. So the drags here must scroll
    the chat: each one starts with the last answer near the top of the screen."""
    page.js(RECORD)
    for n in range(1, rounds + 1):
        for kind in ("early", "settled"):
            if page.js(VIEW)["vh"] >= page.js(VIEW)["inner"] - 120 and not box_up(page, f"{kind} drag {n}"):
                return
            top = page.js(LAST_BUBBLE_UP)
            if top < 70:
                problems.append(f"Coach: the chat was too short to scroll under the finger ({top:.0f} px), so the {kind} drag {n} was not checked")
                return
            waited = settle(page) if kind == "settled" else 0
            x, y = chat_point(page)
            page.js("window.__rec.length = 0")
            idb("ui", "swipe", "--duration", "0.4", str(x), str(y), str(x), str(y + 70))
            gone = keyboard_gone(page)
            f = page.js(VIEW)
            print(f"  {kind} drag {n} from {x},{y} (waited {waited:.1f} s): keyboard {'away' if gone else 'STILL UP'}, focus {f['focused']}\n    page got: {json.dumps(page.js('window.__rec'))}", flush=True)
            if gone:
                time.sleep(1)
                continue
            shot(f"coach-4-stuck-{kind}-{n}")
            problems.append(f"Coach: a drag on the chat did not put the keyboard away ({kind} drag, round {n})")


def coach(page):
    """Coach with the real keyboard. It could not be put away at all once (L64), and the box has jumped before."""
    print("Coach", flush=True)
    before = len(problems)
    tap(page, '#tabs [data-tab="coach"]', "Coach tab")
    tap(page, "#cmsg", "message box")
    v = keyboard_up(page)
    shot("coach-1-keyboard")
    if not v:
        problems.append("Coach: the on-screen keyboard did not come up, so it was not checked")
        return
    time.sleep(0.6)
    b = page.js("(() => { const r = document.querySelector('.composer').getBoundingClientRect(), vv = visualViewport; return { top: r.top - vv.offsetTop, bottom: r.bottom - vv.offsetTop }; })()")
    gap = v["vh"] - b["bottom"]
    print(f"  keyboard up: visible {v['vh']:.0f} of {v['inner']:.0f} pt; box {b['top']:.0f}-{b['bottom']:.0f} pt, {gap:.0f} pt above the keyboard", flush=True)
    if gap < -1 or b["top"] < 0:
        problems.append(f"Coach: the message box is under the keyboard ({gap:.0f} pt)")
    elif gap > 30:
        problems.append(f"Coach: the message box floats {gap:.0f} pt above the keyboard (8 expected)")
    # Typed on the on-screen keys, as a finger does. "idb ui text" sends hardware keys, and iOS then stops showing the
    # on-screen keyboard, so everything after it would be checked without one. Key places: iPhone SE, 375 x 667 pt.
    for x, y in ((231, 533), (283, 457)):  # H, I
        idb("ui", "tap", str(x), str(y))
        time.sleep(0.4)
    if not wait(page, "/^hi/i.test(document.querySelector('#cmsg').value)"):
        typed = page.js("document.querySelector('#cmsg').value")
        problems.append(f"Coach: typed text did not reach the box ({typed!r})")
        return
    tap(page, "#csend", "Send")
    # The first message asks for the AI permission.
    if wait(page, "(() => { const b = [...document.querySelectorAll('#sheet:not([hidden]) button')].find((x) => /allow ai/i.test(x.textContent)); if (b) b.id = 'qa-allow'; return !!b; })()", 4):
        shot("coach-2-permission")
        tap(page, "#qa-allow", "Allow AI")
    if not wait(page, "!!document.querySelector('.chat .bubble.ai') && !document.querySelector('.chat .typing')", 30):
        shot("coach-3-no-answer")
        problems.append("Coach: no answer appeared after Send")
        return
    time.sleep(1)
    shot("coach-3-answer")
    if box_up(page, "tap"):
        x, y = chat_point(page)
        idb("ui", "tap", str(x), str(y))
        if keyboard_gone(page):
            print("  ok: a tap on the chat put the keyboard away", flush=True)
        else:
            shot("coach-4-stuck-tap")
            problems.append("Coach: a tap on the chat did not put the keyboard away")
    drags(page)
    if len(problems) == before:
        checked.append("Coach")


CLOSE = "#sheet .sheet-bar [data-close], #sheet .panel > [data-close]"


def sheet(page, name, *steps):
    before = len(problems)
    for css in steps:
        if css != "#fab-log":
            centre(page, css)
        tap(page, css, f"{name}: {css}")
    if not wait(page, '!document.getElementById("sheet").hidden && !!document.querySelector("#sheet h1")'):
        problems.append(f"{name}: the sheet did not open")
        shot(f"sheet-{name.lower().replace(' ', '-')}")
        return
    time.sleep(0.8)
    shot(f"sheet-{name.lower().replace(' ', '-')}")
    g = page.js("(() => { const p = document.querySelector('#sheet .panel').getBoundingClientRect(); return { top: p.top, y: scrollY, w: innerWidth, room: document.documentElement.scrollHeight - innerHeight - scrollY }; })()")
    if g["top"] > 60 and g["room"] > 60:  # some of the page shows behind, and it could scroll
        a, b = round(g["top"] - 8), 24
        idb("ui", "swipe", "--duration", "0.4", str(round(g["w"] / 2)), str(a), str(round(g["w"] / 2)), str(b))
        time.sleep(0.8)
        if abs(page.js("scrollY") - g["y"]) > 1:
            problems.append(f"{name}: dragging the dimmed part moved the page behind the sheet")
        else:
            print("  ok: the page behind stays still", flush=True)
    r = page.js(RECT % json.dumps(CLOSE))
    reach = page.js("(() => { const e = document.querySelector(%s); if (!e) return false; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); })()" % json.dumps(CLOSE))
    if not r or not reach:
        problems.append(f"{name}: the close button is missing or covered")
        page.js('document.querySelector("#sheet [data-close]")?.click()')
        time.sleep(1)
        return
    tap(page, CLOSE, f"{name}: close")
    if not wait(page, 'document.getElementById("sheet").hidden', 4):
        problems.append(f"{name}: a tap on the close button did not close it")
        page.js('document.querySelector("#sheet [data-close]")?.click()')
        time.sleep(1)
    if len(problems) == before:
        checked.append(name)


def tabs_and_sheets(page):
    for tab, name, sheets in (
        ("progress", "Progress", [("Progress weigh in", "#screen #weigh")]),
        ("settings", "You", [("Plan", "#screen #plan"), ("Account", "#screen #acct"), ("Help", "#screen #help")]),
        ("coach", "Coach tab", []),
        ("today", "Today", [("Log shot", "#screen #shot"), ("Today weigh in", "#screen #weigh"), ("Log a meal", "#fab-log"), ("Search foods", "#fab-log", "#sheet #find")]),
    ):
        print(name, flush=True)
        tap(page, f'#tabs [data-tab="{tab}"]', f"{name} tab")
        if not wait(page, f"""document.querySelector('#tabs [data-tab="{tab}"]').hasAttribute("aria-current") && document.querySelector("#screen").innerText.trim().length > 20"""):
            problems.append(f"{name}: a tap on the tab did not open it")
            shot(f"tab-{tab}")
            continue
        time.sleep(1)
        shot(f"tab-{tab}")
        checked.append(name)
        for s in sheets:
            sheet(page, *s)


def phone_features(page):
    """Every phone feature the app calls must exist in the real app, not only in the browser tests' fake phone (L93: the
    Home Screen widget got no numbers for twelve days, because its bridge was hooked to a screen that never starts)."""
    print("Phone features", flush=True)
    www = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../app/www/app.js")
    names = sorted(set(re.findall(r'plugin\("([A-Za-z]+)"\)', open(www, encoding="utf8").read())) - {"App"})  # App: Android's Back button only
    if len(names) < 10 or "SatelyWidget" not in names:
        problems.append(f"Phone features: the list read from app.js looks wrong ({names})")
    missing = [n for n in names if page.js(f"Capacitor.isPluginAvailable({json.dumps(n)})") is not True]
    print(f"  {len(names)} features the app calls: {', '.join(names)}; missing: {missing or 'none'}", flush=True)
    if missing:
        problems.append(f"Phone features: the app calls {', '.join(missing)}, but the real iPhone app doesn't have it")
    page.js('window.__qaWidget = ""; (async () => (Capacitor.registerPlugin ? Capacitor.registerPlugin("SatelyWidget") : Capacitor.Plugins.SatelyWidget).update({ snapshot: "{}" }))().then(() => { window.__qaWidget = "saved"; }, (e) => { window.__qaWidget = "refused: " + (e.message || e); }); 1')
    said = ""
    for _ in range(20):
        said = page.js("window.__qaWidget")
        if said:
            break
        time.sleep(0.5)
    print(f"  widget numbers: {said or 'no answer'}", flush=True)
    # This test build is not signed, so the shared keychain may refuse to save. That part is on the iPhone list. No answer or "not implemented" is a fault.
    if said != "saved" and "Could not save for the widget" not in (said or ""):
        problems.append(f"Widget: the app can't hand its numbers to the Home Screen widget ({said or 'no answer'})")
    checked.append("Phone features")


try:
    page = Page()
    for _ in range(20):
        if page.js('!!document.querySelector("#tabs") && !document.querySelector("#tabs").hidden && !!document.querySelector("#screen #weigh")'):
            break
        time.sleep(1)
    shot("today")
    if os.environ.get("CHECK") == "store-rules":
        import store_rules
        phone_features(page)
        store_rules.run(page, sys.modules["__main__"])
    else:
        phone_features(page)
        # Weigh in comes filled in with the last weight: Save closes the sheet.
        check(page, "Weigh in", lambda: tap(page, "#screen #weigh", "Weigh in"), "#sheet #lb", "#sheet #save", lambda a: not a["sheet"])
        # "Enter numbers" was removed with his Dec 17 amounts-only rule (L59): nobody types nutrition numbers any more.
        # Edit plan (tall form, the field low in the sheet): Save in the bar closes it.
        check(page, "Edit plan", lambda: (tap(page, '#tabs [data-tab="settings"]', "You tab"), tap(page, "#screen #plan", "Edit plan")),
              "#sheet #proteinGoal", "#sheet .sheet-bar .ok, #sheet button[type=submit]", lambda a: not a["sheet"])
        coach(page)
        page.js("document.activeElement?.blur()")  # if Coach stopped early, its keyboard must not hide the tabs
        time.sleep(1.5)
        tabs_and_sheets(page)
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
        cols, h = 6, max(i.height for i in ims)
        grid = Image.new("RGB", (cols * (w + 8), ((len(ims) - 1) // cols + 1) * (h + 8)), "white")
        for k, i in enumerate(ims):
            grid.paste(i, (k % cols * (w + 8), k // cols * (h + 8)))
        sp = os.path.join(OUT, "keyboard-sheet.jpg")
        grid.save(sp, quality=70)
        print("==SHEET keyboard BEGIN==\n" + base64.b64encode(open(sp, "rb").read()).decode() + "\n==SHEET keyboard END==")
        print("pictures: " + ", ".join(pics))
except Exception as e:  # noqa: BLE001
    print(f"contact sheet skipped: {e}")

print(f"\nkeyboard check: checked {checked}")
if problems:
    print("FAILED:\n- " + "\n- ".join(problems))
    sys.exit(1)
print("passed: photos and widget work in the real app" if os.environ.get("CHECK") == "store-rules" else "passed: Save stays above the keyboard, Coach works with the real keyboard, every tab and sheet opens and closes by touch")
