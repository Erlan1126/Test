#!/usr/bin/env python3
"""Codemagic step: make sure the App ID has the capabilities the app's entitlements ask for
(HealthKit), then make a fresh App Store profile that includes them, signed by the distribution
certificate already in this build machine's keychain. Uses the App Store Connect API key from the
Codemagic integration, so nobody has to sign in to the developer website."""
import glob, json, os, subprocess, sys, time

BUNDLE = "com.erlenco.sately"
CAPS = ["HealthKit", "Sign In with Apple"]
PROFILES = os.path.expanduser("~/Library/MobileDevice/Provisioning Profiles")


def run(*args):
    out = subprocess.run(list(args), capture_output=True, text=True)
    if out.returncode:
        sys.stderr.write(out.stdout + out.stderr)
        raise SystemExit(f"failed: {' '.join(args[:3])}")
    return out.stdout


def asc(*args):
    return json.loads(run("app-store-connect", *args, "--json"))


for k in ("APP_STORE_CONNECT_ISSUER_ID", "APP_STORE_CONNECT_KEY_IDENTIFIER", "APP_STORE_CONNECT_PRIVATE_KEY"):
    if not os.environ.get(k):
        raise SystemExit(f"{k} is not set: the App Store Connect integration did not provide API credentials.")

ids = [b for b in asc("bundle-ids", "list", "--bundle-id-identifier", BUNDLE, "--strict-match-identifier") if b["attributes"]["identifier"] == BUNDLE]
if not ids:
    raise SystemExit(f"No App ID {BUNDLE}")
bid = ids[0]["id"]
run("app-store-connect", "bundle-ids", "enable-capabilities", bid, "--capability", *CAPS)
print(f"App ID {BUNDLE}: {', '.join(CAPS)} on")

# The distribution certificate whose private key is in the keychain (installed by ios_signing).
local = {c["serial"] for c in json.loads(run("keychain", "list-certificates"))}
certs = asc("certificates", "list", "--type", "DISTRIBUTION", "IOS_DISTRIBUTION")
match = [c["id"] for c in certs if int(c["attributes"]["serialNumber"], 16) in local]
if not match:
    raise SystemExit("No App Store distribution certificate in the keychain matches one in the developer account.")

# Replace the installed profiles for this app with a new one that carries the capabilities.
for f in glob.glob(os.path.join(PROFILES, "*.mobileprovision")):
    if BUNDLE in open(f, "rb").read().decode("latin-1"):
        os.remove(f)  # also removes old widget profiles: their bundle id starts with BUNDLE
name = f"Sately App Store {time.strftime('%Y%m%d%H%M')}"
run("app-store-connect", "profiles", "create", bid, "--type", "IOS_APP_STORE", "--certificate-ids", match[0], "--name", name, "--save")
print(f"New profile '{name}' installed")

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
