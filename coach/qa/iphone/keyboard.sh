#!/bin/bash
# Native keyboard check (1.0.1 audit U8): builds the real app for the iOS Simulator, pointed at the gate's local
# server (never production), signs a throwaway account in, and runs keyboard.py with idb.
# Runs on a GitHub macOS runner (workflow "Goodserving keyboard check") after the stand-ins and server are up.
set -euo pipefail
APP_DIR="$GITHUB_WORKSPACE/coach/app"
OUT="${OUT:-$GITHUB_WORKSPACE/keyboard}"
BUNDLE=com.erlenco.sately
API=http://127.0.0.1:3100/api
mkdir -p "$OUT"
XC=$(ls -d /Applications/Xcode_26*.app 2>/dev/null | sort -V | tail -1 || true)
[ -n "$XC" ] && sudo xcode-select -s "$XC/Contents/Developer"
xcodebuild -version

# The build talks to the local QA server only (a test copy; config.js in the repo is untouched).
cd "$APP_DIR"
sed -i '' "s#api: \"https://sately.vercel.app/api\"#api: \"$API\"#" www/config.js
grep -q "$API" www/config.js || { echo "could not point the build at the local server"; exit 1; }
# Test copy only: an inspectable web view so keyboard.py can read where Save is (the repo's config is untouched).
python3 - <<'CFG'
import json
p = "capacitor.config.json"; c = json.load(open(p)); c.setdefault("ios", {})["webContentsDebuggingEnabled"] = True
json.dump(c, open(p, "w"), indent=2)
CFG
npm ci --no-audit --no-fund
npx cap sync ios
# The widget reads the app's numbers from a shared keychain, which needs the app's own rights: signed for this Mac only.
SIGN=(CODE_SIGNING_ALLOWED=NO)
[ "${CHECK:-}" = "store-rules" ] && SIGN=(CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM= PROVISIONING_PROFILE_SPECIFIER=)
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$RUNNER_TEMP/dd" "${SIGN[@]}" build \
  2>&1 | tee "$OUT/xcodebuild.log" | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | head -40
git checkout www/config.js capacitor.config.json
APP="$RUNNER_TEMP/dd/Build/Products/Release-iphonesimulator/App.app"
[ -d "$APP" ] || { echo "App.app not built"; exit 1; }

SDK=$(xcrun --sdk iphonesimulator --show-sdk-version)
RT=$(xcrun simctl list runtimes -j | SDK="$SDK" python3 -c "import json,sys,os; r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='iOS' and x['isAvailable']]; m=[x for x in r if x['version'].startswith(os.environ['SDK'])]; r.sort(key=lambda x:[int(p) for p in x['version'].split('.')]); print((m or r)[-1]['identifier'])")
# The smallest screen is where the keyboard leaves the least room.
DT=$(xcrun simctl list devicetypes -j | python3 -c "import json,sys; d=[x['identifier'] for x in json.load(sys.stdin)['devicetypes']]; s=[x for x in d if 'iPhone-SE' in x] or [x for x in d if 'iPhone-16e' in x] or [x for x in d if 'iPhone' in x]; print(sorted(s)[-1])")
echo "runtime $RT device $DT"
UDID=$(xcrun simctl create sately-keyboard "$DT" "$RT")
# The on-screen keyboard, not the Mac's: no hardware keyboard for this phone.
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false || true
python3 - "$UDID" <<'PY'
import plistlib, os, sys
p = os.path.expanduser("~/Library/Preferences/com.apple.iphonesimulator.plist")
d = plistlib.load(open(p, "rb")) if os.path.exists(p) else {}
d.setdefault("DevicePreferences", {}).setdefault(sys.argv[1], {})["ConnectHardwareKeyboard"] = False
plistlib.dump(d, open(p, "wb"))
PY
perl -e 'alarm 300; exec @ARGV' xcrun simctl boot "$UDID"
perl -e 'alarm 300; exec @ARGV' xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" "$APP"
if [ "${CHECK:-}" = "store-rules" ]; then
  codesign -d --entitlements - "$APP" 2>&1 | tail -20 || true
  # A photo saved by an older version, photos to choose from, and photo access refused.
  PH="$(xcrun simctl get_app_container "$UDID" "$BUNDLE" data)/Documents/photos"; mkdir -p "$PH"
  python3 -c "from PIL import Image; Image.new('RGB', (900, 1200), (214, 120, 60)).save('$RUNNER_TEMP/qa.jpg')"
  cp "$RUNNER_TEMP/qa.jpg" "$PH/before-the-update.jpg"
  xcrun simctl addmedia "$UDID" "$RUNNER_TEMP/qa.jpg"
  xcrun simctl privacy "$UDID" revoke photos "$BUNDLE"
fi

# A throwaway account on the local server, signed in by writing the app's saved token (Capacitor Preferences).
J=$(curl -sf -X POST "$API/auth/signup" -H 'content-type: application/json' -d "{\"email\":\"kb-$(date +%s)@example.com\",\"password\":\"correct horse 42\",\"name\":\"Maria\"}")
TOKEN=$(echo "$J" | python3 -c "import json,sys; print(json.load(sys.stdin)['token'])")
UIDV=$(echo "$J" | python3 -c "import json,sys; print(json.load(sys.stdin)['userId'])")
curl -sf -X PUT "$API/me" -H 'content-type: application/json' -H "authorization: Bearer $TOKEN" -d '{"name":"Maria","medication":"Zepbound","proteinGoal":110,"fiberGoal":25,"waterGoal":64,"goalWeight":170}' >/dev/null
curl -sf -X POST "http://127.0.0.1:4010/__rc/subscribe" -d "{\"id\":\"$UIDV\"}" >/dev/null || true
curl -sf -X POST "$API/logs" -H 'content-type: application/json' -H "authorization: Bearer $TOKEN" -d "{\"day\":\"$(date +%F)\",\"kind\":\"weight\",\"amount\":212}" >/dev/null
xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null; sleep 6; xcrun simctl terminate "$UDID" "$BUNDLE" || true
xcrun simctl spawn "$UDID" defaults write "$BUNDLE" CapacitorStorage.token -string "$TOKEN"
xcrun simctl spawn "$UDID" defaults write "$BUNDLE" CapacitorStorage.uid -string "$UIDV"
xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null
sleep 10
xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null || true  # brings it to the front again if anything covered it
idb connect "$UDID" >/dev/null 2>&1 || true
# The Simulator's web inspector socket -> http://127.0.0.1:9222 (ios_webkit_debug_proxy).
SOCK=$(lsof -aUc launchd_sim 2>/dev/null | grep -o '/private/tmp/com.apple.launchd[^ ]*/com.apple.webinspectord_sim.socket' | head -1 || true)
echo "web inspector socket: ${SOCK:-not found}"
[ -n "$SOCK" ] || { echo "no web inspector socket for the simulator"; exit 1; }
nohup ios_webkit_debug_proxy -s "unix:$SOCK" -F > "$OUT/iwdp.log" 2>&1 &
sleep 4
curl -s http://127.0.0.1:9221/json || true; echo
python3 "$GITHUB_WORKSPACE/coach/qa/iphone/keyboard.py" "$UDID" "$OUT"
