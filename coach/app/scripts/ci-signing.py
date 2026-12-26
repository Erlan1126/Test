#!/usr/bin/env python3
"""Codemagic step: make sure the App ID has the capabilities the app's entitlements ask for
(HealthKit), then make a fresh App Store profile that includes them, signed by the distribution
certificate already in this build machine's keychain. Uses the App Store Connect API key from the
Codemagic integration, so nobody has to sign in to the developer website."""
import glob, json, os, plistlib, re, shutil, subprocess, sys, time

BUNDLE = "com.erlenco.sately"
CAPS = ["HealthKit"]  # Sign in with Apple needs a setting the CLI cannot send: see siwa-capability.py
# Xcode 16 moved the profiles, and app-store-connect saves to the new folder. Look in both.
PROFILES = [os.path.expanduser(p) for p in ("~/Library/Developer/Xcode/UserData/Provisioning Profiles", "~/Library/MobileDevice/Provisioning Profiles")]


def profile_files():
    return [f for d in PROFILES for f in glob.glob(os.path.join(glob.escape(d), "*.mobileprovision"))]


def read_profile(path):
    """The plist inside the signed file."""
    raw = open(path, "rb").read()
    start, end = raw.find(b"<?xml"), raw.find(b"</plist>")
    return plistlib.loads(raw[start:end + 8]) if start >= 0 and end > start else {}


def run(*args):
    out = subprocess.run(list(args), capture_output=True, text=True)
    if out.returncode:
        sys.stderr.write(out.stdout + out.stderr)
        raise SystemExit(f"failed: {' '.join(args[:3])}")
    return out.stdout


def asc(*args):
    return json.loads(run("app-store-connect", *args, "--json"))


# The age request (SatelyAge.swift) is only compiled by Swift 6.3 or later. Stop now, not after a build without it.
swift = re.search(r"Swift version (\d+)\.(\d+)", run("xcrun", "swift", "--version"))
if not swift or (int(swift[1]), int(swift[2])) < (6, 3):
    raise SystemExit("This Xcode is too old for the age request (SatelyAge.swift needs Swift 6.3).")

for k in ("APP_STORE_CONNECT_ISSUER_ID", "APP_STORE_CONNECT_KEY_IDENTIFIER", "APP_STORE_CONNECT_PRIVATE_KEY"):
    if not os.environ.get(k):
        raise SystemExit(f"{k} is not set: the App Store Connect integration did not provide API credentials.")

ids = [b for b in asc("bundle-ids", "list", "--bundle-id-identifier", BUNDLE, "--strict-match-identifier") if b["attributes"]["identifier"] == BUNDLE]
if not ids:
    raise SystemExit(f"No App ID {BUNDLE}")
bid = ids[0]["id"]
run("app-store-connect", "bundle-ids", "enable-capabilities", bid, "--capability", *CAPS)
print(f"App ID {BUNDLE}: {', '.join(CAPS)} on")

# Sign in with Apple, with its required "primary App ID" setting, using the CLI install's own Python.
cli = shutil.which("app-store-connect")
if not cli:
    raise SystemExit("app-store-connect is not installed")
# The CLI's own Python (it has PyJWT): next to the real script, or its #! line. Pick one that imports jwt.
real = os.path.realpath(cli)
shebang = open(real, errors="ignore").readline()[2:].strip().split(" ")[0]
cands = [os.path.join(os.path.dirname(real), n) for n in ("python3", "python")] + [shebang, sys.executable]
py = next((c for c in cands if c and os.path.exists(c) and subprocess.run([c, "-c", "import jwt"], capture_output=True).returncode == 0), None)
if not py:
    raise SystemExit(f"No Python with PyJWT found for Sign in with Apple (tried {cands})")
print(run(py, os.path.join(os.path.dirname(os.path.abspath(__file__)), "siwa-capability.py"), bid).strip())

# The distribution certificate whose private key is in the keychain (installed by ios_signing).
local = {c["serial"] for c in json.loads(run("keychain", "list-certificates"))}
certs = asc("certificates", "list", "--type", "DISTRIBUTION", "IOS_DISTRIBUTION")
match = [c["id"] for c in certs if int(c["attributes"]["serialNumber"], 16) in local]
if not match:
    raise SystemExit("No App Store distribution certificate in the keychain matches one in the developer account.")

# Replace the installed profiles for this app with a new one that carries the capabilities.
for f in profile_files():
    if BUNDLE in open(f, "rb").read().decode("latin-1"):
        os.remove(f)  # also removes old widget profiles: their bundle id starts with BUNDLE
name = f"Sately App Store {time.strftime('%Y%m%d%H%M')}"
run("app-store-connect", "profiles", "create", bid, "--type", "IOS_APP_STORE", "--certificate-ids", match[0], "--name", name, "--save")
print(f"New profile '{name}' installed")
# The profile must allow the age request, or signing fails much later in the build.
mine = [p for p in map(read_profile, profile_files()) if p.get("Name") == name]
if not mine:
    raise SystemExit(f"The new profile '{name}' was not found in {' or '.join(PROFILES)}: the tool saves it somewhere else now.")
allowed = mine[0].get("Entitlements", {})
if allowed.get("com.apple.developer.declared-age-range") in (None, False):
    raise SystemExit(f"The new profile does not allow Declared Age Range: turn it on for the App ID on the developer website. It allows: {', '.join(sorted(allowed))}")
print("The new profile allows Declared Age Range")

# Home Screen widget extension (spec 08): its own App ID and App Store profile. It shares Today's
# numbers with the app through a keychain access group, which needs no extra capability.
WIDGET = BUNDLE + ".widget"
wids = [b for b in asc("bundle-ids", "list", "--bundle-id-identifier", WIDGET, "--strict-match-identifier") if b["attributes"]["identifier"] == WIDGET]
if wids:
    wid = wids[0]["id"]
else:
    wid = json.loads(run("app-store-connect", "bundle-ids", "create", WIDGET, "--name", "Sately Widget", "--platform", "IOS", "--json"))["id"]
    print(f"App ID {WIDGET} registered")
wname = f"Sately Widget App Store {time.strftime('%Y%m%d%H%M')}"
run("app-store-connect", "profiles", "create", wid, "--type", "IOS_APP_STORE", "--certificate-ids", match[0], "--name", wname, "--save")
print(f"New profile '{wname}' installed")

# The App Store id, so "Rate Sately" in the app can open the write-a-review page. Never fails the build.
try:
    out = subprocess.run(["app-store-connect", "apps", "list", "--bundle-id-identifier", BUNDLE, "--strict-match-identifier", "--json"], capture_output=True, text=True)
    apps = [a for a in json.loads(out.stdout or "[]") if a["attributes"]["bundleId"] == BUNDLE]
    if apps:
        with open("ios/App/App/public/config.js", "a") as f:
            f.write(f'window.APP_CONFIG.appId = "{apps[0]["id"]}";\n')
        print(f"App Store id {apps[0]['id']} written to config.js")
except Exception as e:  # noqa: BLE001
    print(f"App Store id lookup skipped: {e}")
