"""The real app in the iOS Simulator, for the two phone parts no browser test can see (Dec 24, L93):
1. "Choose from photos" with photo access refused: Apple's picker opens with no question, one tapped photo is saved, and
   the progress photo folder is left out of iCloud Backup, also for a photo that was there before the update.
2. The Home Screen widget shows the same protein left as Today, and follows when a food is logged.
Runs from keyboard.sh with CHECK=store-rules (signed for this Mac only, so the shared keychain works)."""
import json, os, re, subprocess, time

BUNDLE = "com.erlenco.sately"


def run(page, k):
    def tree():
        try:
            return [e for e in json.loads(k.idb("ui", "describe-all")) if e.get("AXLabel")]
        except Exception as e:  # noqa: BLE001
            print(f"  (screen not readable: {e})", flush=True)
            return []

    def seen(what):
        print(f"  on screen, {what}: " + " | ".join(f"{e.get('type')}:{e['AXLabel'][:60]}" for e in tree()[:60]), flush=True)

    def find(pattern, kind=None, secs=12):
        end = time.time() + secs
        while time.time() < end:
            for e in tree():
                if re.search(pattern, e["AXLabel"], re.I) and (not kind or re.search(kind, e.get("type") or "", re.I)):
                    return e
            time.sleep(0.8)
        return None

    def press(e, *extra):
        f = e["frame"]
        k.idb("ui", "tap", *extra, str(round(f["x"] + f["width"] / 2)), str(round(f["y"] + f["height"] / 2)))
        time.sleep(1.5)

    def sim(*a):
        return subprocess.run(["xcrun", "simctl", *a], capture_output=True, text=True, timeout=90)

    def folder():
        return os.path.join(sim("get_app_container", k.UDID, BUNDLE, "data").stdout.strip(), "Documents", "photos")

    print("Photos", flush=True)
    before = len(k.problems)
    old = set(os.listdir(folder()))
    if "before-the-update.jpg" not in old:
        k.problems.append("Photos: the photo from before the update is gone")
    flag = subprocess.run(["xattr", folder()], capture_output=True, text=True).stdout
    print(f"  folder marks: {flag.split()}", flush=True)
    if "com_apple_backup_excludeItem" not in flag:
        k.problems.append("Photos: the progress photo folder is still copied to iCloud Backup")
    k.tap(page, '#tabs [data-tab="progress"]', "Progress tab")
    k.centre(page, "#addph")
    k.tap(page, "#addph", "Add a photo")
    k.tap(page, "#sheet #lib", "Choose from photos")
    time.sleep(5)
    k.shot("rules-1-picker")
    seen("after Choose from photos")
    if find(r"would like (full )?access|allow full access|limit access", secs=1):
        k.problems.append("Photos: iOS asked for access to the library")
    # Apple's picker can say "Loading..." for a while on a busy Mac, and a tap on that does nothing (Dec 25).
    for _ in range(40):
        if not find(r"^loading|^in progress", secs=0.1):
            break
        time.sleep(1.5)
    time.sleep(2)
    # The picker runs outside the app, so its photos may not be readable from here: then tap where the first one sits.
    new = set()
    for n in range(1, 5):
        first = find(r"^photo[, ]|^image", secs=2)
        if first:
            press(first)
        else:
            k.idb("ui", "tap", "60", "330")
        for _ in range(12):
            new = set(os.listdir(folder())) - old
            if new:
                break
            time.sleep(1)
        print(f"  tapped the first photo ({n}): {'saved' if new else 'nothing saved yet'}", flush=True)
        if new:
            break
    k.shot("rules-2-photo-saved")
    print(f"  new files: {sorted(new)}", flush=True)
    if not new:
        seen("no photo saved")
        k.problems.append("Photos: the chosen photo was not saved")
        k.idb("ui", "tap", "38", "78")  # close the picker, so the widget is still checked
        time.sleep(2)
    elif not k.wait(page, "[...document.querySelectorAll('[data-ph] img')].some((i) => i.naturalWidth > 0)"):
        k.problems.append("Photos: the saved photo does not show on Progress")
    if len(k.problems) == before:
        k.checked.append("Photos")

    print("Backup", flush=True)
    before = len(k.problems)
    data = sim("get_app_container", k.UDID, BUNDLE, "data").stdout.strip()
    private = os.path.join(data, "Library", "Application Support", "private")
    files = sorted(os.listdir(private)) if os.path.isdir(private) else []
    flag = subprocess.run(["xattr", private], capture_output=True, text=True).stdout
    print(f"  private files: {files}; marks: {flag.split()}", flush=True)
    if not any(f.startswith("days_") for f in files):
        k.problems.append("Backup: the saved days are not in the private folder")
    if "com_apple_backup_excludeItem" not in flag:
        k.problems.append("Backup: the private folder is still copied to iCloud Backup")
    page.js("Capacitor.registerPlugin('Preferences').keys().then((r) => { window.__qaKeys = r.keys.filter((x) => /^(outbox|shots|me|day|days|note|chat|hist):/.test(x)).join(' ') || 'none'; }); 1")
    k.wait(page, "!!window.__qaKeys")
    left_behind = page.js("window.__qaKeys")
    print(f"  still in the backed up part: {left_behind}", flush=True)
    if left_behind != "none":
        k.problems.append(f"Backup: still in the backed up part: {left_behind}")
    if len(k.problems) == before:
        k.checked.append("Backup")

    print("Widget", flush=True)
    before = len(k.problems)
    left = lambda: page.js("(() => { const m = /(\\d+)\\s*g\\s+(?:to go|left)/i.exec(document.querySelector('#screen').innerText); return m && +m[1]; })()")
    k.tap(page, '#tabs [data-tab="today"]', "Today tab")
    time.sleep(2)
    page.js('window.__qaWidget = ""; (async () => (Capacitor.registerPlugin ? Capacitor.registerPlugin("SatelyWidget") : Capacitor.Plugins.SatelyWidget).update({ snapshot: "{}" }))().then(() => { window.__qaWidget = "saved"; }, (e) => { window.__qaWidget = "refused: " + (e.message || e); }); 1')
    k.wait(page, "!!window.__qaWidget")
    print(f"  shared storage: {page.js('window.__qaWidget')}", flush=True)
    k.centre(page, "#screen [data-easy]")
    k.tap(page, "#screen [data-easy]", "a quick food")
    # It asks for the amount first, so the number on Today only changes after Log.
    k.tap(page, "#sheet #qlog", "Log")
    time.sleep(4)
    want = left()
    print(f"  Today says {want} g; text: {page.js('document.querySelector(chr).innerText.slice(0, 200)'.replace('chr', repr('#screen')))!r}", flush=True)
    k.shot("rules-3-today")
    k.idb("ui", "button", "HOME")
    time.sleep(2)
    seen("Home Screen")
    # HOME lands on the page with the app on it, which has room below its icons. (A swipe left went on to the App Library.)
    if not find(r"^goodserving", secs=3):
        k.idb("ui", "button", "HOME")
        time.sleep(2)
    # Apple's own shortcut (iOS 18 and later): hold the app's icon and pick a widget size. It needs no widget gallery,
    # which stayed blank on GitHub's iPhone for over a minute (Dec 25).
    SIZE = r"(small|medium).*widget|widget.*(small|medium)|^(system )?(small|medium)$"
    WORDS = r"grams? of protein to go|grams to go|protein goal reached|open goodserving to start"
    e = find(r"^goodserving", secs=4)
    if e:
        f = e["frame"]
        x, y = str(round(f["x"] + f["width"] / 2)), str(round(f["y"] + f["height"] / 3))
        # Held too long, the iPhone goes past the menu into moving icons (1.2 s did, Dec 25). So start short.
        for hold in ("0.55", "0.7", "0.85"):
            k.idb("ui", "tap", "--duration", hold, x, y)
            time.sleep(2)
            k.shot("rules-4-icon-menu")
            seen(f"holding the icon for {hold} s")
            if find(r"edit home screen|remove app|share app|" + SIZE, secs=2):
                break
            k.idb("ui", "button", "HOME")
            time.sleep(2)
        e = find(SIZE, secs=4)
        if e:
            press(e)
            time.sleep(4)
            k.shot("rules-5-widget-placed")
            k.idb("ui", "button", "HOME")  # the icons still move: a widget can't be read until that stops
            time.sleep(2)
        else:
            print("  no widget size in the icon's menu", flush=True)
            k.idb("ui", "tap", "187", "560")  # close the menu
            time.sleep(1.5)
    if not find(WORDS, secs=6):
        for _ in range(3):
            k.idb("ui", "tap", "--duration", "2.5", "187", "470")
            time.sleep(2)
            if find(r"^edit$|^done$", secs=3):
                break
        k.shot("rules-4-edit-home")
        seen("editing the Home Screen")
        for go in range(3):
            for step, pattern in (("Edit", r"^edit$"), ("Add Widget", r"^add widget")):
                e = find(pattern, secs=6)
                if e:
                    press(e)
                else:
                    print(f"  no '{step}' button", flush=True)
            # The list of apps comes from the phone and can take a while: wait for it before searching.
            e = find(r"^goodserving", kind="cell|button|statictext", secs=45)
            if not e:  # the search box has no name here, so tap where it is: middle, top of the sheet
                k.idb("ui", "tap", "187", "116")
                time.sleep(1.5)
                k.idb("ui", "text", "Goodserving")
                e = find(r"^goodserving", kind="cell|button|statictext", secs=30)
            k.shot("rules-5-gallery")
            seen(f"widget gallery, try {go + 1}")
            if e:
                break
            k.idb("ui", "swipe", "187", "80", "187", "640", "--duration", "0.3")  # still blank: close it and open it again
            time.sleep(3)
        if e:
            press(e)
        time.sleep(3)
        k.shot("rules-6-widget-choice")
        seen("widget choice")
        e = find(r"add widget", secs=6)
        if e:
            press(e)
        time.sleep(2)
        e = find(r"^done$", secs=4)
        if e:
            press(e)
    said = None
    for _ in range(15):
        e = find(WORDS, secs=2)
        said = e and e["AXLabel"]
        if said and str(want) in said:
            break
    k.shot("rules-7-widget")
    seen("Home Screen with the widget")
    print(f"  widget says {said!r}, Today said {want} g", flush=True)
    if not said or want is None or str(want) not in said:
        k.problems.append(f"Widget: it says {said!r}, Today says {want} g")
    # This person never logged a shot, so nothing here may say one is due (it said "Shot today", Dec 25).
    dose = find(r"shot today|next shot", secs=3)
    if dose:
        k.problems.append(f"Widget: says {dose['AXLabel']!r} to someone who never logged a shot")
    if len(k.problems) == before:
        k.checked.append("Widget")
