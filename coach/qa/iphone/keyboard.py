#!/usr/bin/env python3
"""Native keyboard check (1.0.1 audit U8): the real Sately app in the iOS Simulator, the real on-screen keyboard.

For Weigh in, Enter numbers and Edit plan it taps a field with a real (HID) finger tap so the keyboard comes up,
types a value, and then taps Save where Save is on screen. If the keyboard covered Save, that tap lands on a key
and the sheet stays open: the check fails. It also fails when the keyboard never came up, so it never passes
without having tested anything. Driven with idb (fb-idb); screenshots go to $OUT and are printed as base64
contact sheets into the log (artifacts can't be downloaded from the QA container).

Usage: keyboard.py UDID OUTDIR
"""
import base64, json, os, re, subprocess, sys, time

UDID, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
problems, checked = [], []


def idb(*a, timeout=60):
    r = subprocess.run(["idb", *a, "--udid", UDID], capture_output=True, text=True, timeout=timeout)
    if r.returncode != 0:
        raise RuntimeError(f"idb {' '.join(a)}: {r.stderr.strip()[:300]}")
    return r.stdout


def ax():
    """Every accessibility element on screen (the web view's content included), with its frame in points."""
    for i in range(12):  # the accessibility service can take a while to see the app after launch
        try:
            out = idb("ui", "describe-all", "--json")
            break
        except RuntimeError as e:
            if i == 11 or "frontmost" not in str(e):
                raise
            time.sleep(2)
    try:
        items = json.loads(out)
    except json.JSONDecodeError:
        items = [json.loads(l) for l in out.splitlines() if l.strip().startswith("{")]
    res = []
    for e in items:
        f = e.get("frame") or {}
        res.append({"label": (e.get("AXLabel") or "").strip(), "value": str(e.get("AXValue") or ""), "type": e.get("type") or e.get("role") or "",
                    "x": f.get("x", 0), "y": f.get("y", 0), "w": f.get("width", 0), "h": f.get("height", 0)})
    return res


def find(rx, kinds=None, last=False):
    els = [e for e in ax() if re.search(rx, e["label"], re.I) and e["w"] > 0 and e["h"] > 0 and (not kinds or re.search(kinds, e["type"], re.I))]
    if not els:
        return None
    els.sort(key=lambda e: e["y"])
    return els[-1] if last else els[0]


def tap(e, what):
    x, y = e["x"] + e["w"] / 2, e["y"] + e["h"] / 2
    print(f"  tap {what} at {x:.0f},{y:.0f} ({e['label'][:30]!r} {e['type']})", flush=True)
    idb("ui", "tap", str(round(x)), str(round(y)))
    time.sleep(1.2)


def need(rx, what, kinds=None, last=False, tries=8):
    for _ in range(tries):
        e = find(rx, kinds, last)
        if e:
            return e
        time.sleep(1)
    dump = [f"{e['type']}:{e['label'][:40]}@{e['y']:.0f}" for e in ax()][:60]
    raise RuntimeError(f"{what} not found on screen. On screen: {dump}")


def keyboard_top():
    """Top of the on-screen keyboard: the highest key (digits, Delete, return, space) on screen, or None."""
    keys = [e for e in ax() if re.fullmatch(r"[0-9]|delete|return|space|done|next|shift|more|emoji|dictate|next keyboard|\.|,", e["label"], re.I) and e["h"] > 20]
    return min(e["y"] for e in keys) if len(keys) >= 3 else None


def shot(name):
    p = os.path.join(OUT, f"{name}.png")
    subprocess.run(["xcrun", "simctl", "io", UDID, "screenshot", p], capture_output=True, timeout=60)
    return p


def sheet_open(title_rx):
    return find(title_rx, "heading|text|statictext") is not None


def check(name, open_sheet, title_rx, fields, save_rx, done_rx=None):
    """fields: [(label regex, text to type)]; the last field is the one the keyboard is checked against."""
    print(f"{name}", flush=True)
    open_sheet()
    need(title_rx, f"{name} sheet", "heading|text|statictext")
    for rx, text in fields:
        f = need(rx, f"{name} field {rx}", "textfield|text field|field|search", last=True)
        tap(f, f"field {rx}")
        if text is not None:
            idb("ui", "text", text)
            time.sleep(0.5)
    kb = None
    for _ in range(6):
        kb = keyboard_top()
        if kb:
            break
        time.sleep(0.5)
    shot(f"keyboard-{name.lower().replace(' ', '-')}")
    if not kb:
        problems.append(f"{name}: the on-screen keyboard did not come up, so it could not be checked")
        print("  keyboard did not come up", flush=True)
        return
    save = need(save_rx, f"{name} Save", "button")
    print(f"  keyboard top {kb:.0f} pt; Save at {save['y']:.0f}-{save['y'] + save['h']:.0f} pt", flush=True)
    covered = save["y"] + save["h"] / 2 > kb
    tap(save, "Save")
    time.sleep(1.0)
    # Saved = the sheet closed, or (for an empty form) its own error line answered the tap.
    still = sheet_open(title_rx) and not (done_rx and find(done_rx))
    shot(f"after-save-{name.lower().replace(' ', '-')}")
    if covered or still:
        problems.append(f"{name}: with the keyboard open, Save {'is under the keyboard' if covered else 'did not save'} (keyboard top {kb:.0f} pt, Save {save['y']:.0f}-{save['y'] + save['h']:.0f} pt{', sheet still open after the tap' if still else ''})")
        print("  PROBLEM", flush=True)
    else:
        checked.append(name)
        print("  ok: Save was above the keyboard and saved", flush=True)


def go_tab(rx):
    tap(need(rx, f"tab {rx}", "button|tab"), f"tab {rx}")


try:
    need(r"^today$|weigh in|log a meal", "Today", tries=25)
    # No typing: idb types through a hardware keyboard, which would hide the on-screen one. Weigh in and Edit plan
    # come filled in; the empty Enter numbers form answers Save with its error line.
    check("Weigh in", lambda: tap(need(r"^weigh in$|^weigh in\b", "Weigh in button", "button"), "Weigh in"),
          r"^weigh in", [(r"weight", None)], r"^save$")
    check("Enter numbers", lambda: (tap(need(r"log a meal|log meal", "Log meal", "button"), "Log meal"), tap(need(r"enter numbers", "Enter numbers", "button"), "Enter numbers")),
          r"^enter numbers$", [(r"protein", None)], r"^save$", done_rx=r"give it a name")
    check("Edit plan", lambda: (go_tab(r"^you$"), tap(need(r"edit plan", "Edit plan", "button"), "Edit plan")),
          r"^your plan$", [(r"protein", None)], r"^save$")
except Exception as e:  # noqa: BLE001
    problems.append(f"could not finish: {e}")
    shot("error")

# Contact sheet into the log (base64), like the launch check.
try:
    from PIL import Image
    pics = sorted(p for p in os.listdir(OUT) if p.endswith(".png"))
    if pics:
        ims = [Image.open(os.path.join(OUT, p)).convert("RGB") for p in pics]
        w = 260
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
