#!/bin/bash
# Native launch check: builds the real Goodserving app for the iOS Simulator, cold-launches it in dark and light mode,
# records the screen and fails if a grey or white (or, in light mode, dark) frame flashes between the launch
# screen and the first-launch reveal. Also records the second launch and a Reduce Motion first launch.
# Contact sheets land in $OUT for a person to look at. Runs on a GitHub macOS runner (job "Goodserving native launch").
set -euo pipefail
APP_DIR="${APP_DIR:-$GITHUB_WORKSPACE/coach/app}"
OUT="${OUT:-$GITHUB_WORKSPACE/native-launch}"
BUNDLE=com.erlenco.sately
mkdir -p "$OUT"

# Newest Xcode on the runner builds the app (Capacitor 8); its newest iOS runtime runs it.
DEFAULT_XC=$(xcode-select -p)
XC=$(ls -d /Applications/Xcode_26*.app 2>/dev/null | sort -V | tail -1 || true)
[ -n "$XC" ] && sudo xcode-select -s "$XC/Contents/Developer"
xcodebuild -version

cd "$APP_DIR"
npm ci --no-audit --no-fund
npx cap sync ios
set -o pipefail
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$RUNNER_TEMP/dd" CODE_SIGNING_ALLOWED=NO build \
  2>&1 | tee "$OUT/xcodebuild.log" | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | head -60
APP="$RUNNER_TEMP/dd/Build/Products/Release-iphonesimulator/App.app"
[ -d "$APP" ] || { echo "App.app not built"; exit 1; }

# Run it with the same Xcode that built it and its newest iOS runtime (the only setup that recorded cleanly;
# Xcode 16.4 + iOS 18.5 hung after the first recording started, Dec 13).
SDK=$(xcrun --sdk iphonesimulator --show-sdk-version)
RT=$(xcrun simctl list runtimes -j | SDK="$SDK" python3 -c "import json,sys,os; r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='iOS' and x['isAvailable']]; m=[x for x in r if x['version'].startswith(os.environ['SDK'])]; r.sort(key=lambda x:[int(p) for p in x['version'].split('.')]); print((m or r)[-1]['identifier'])")
DT=$(xcrun simctl list devicetypes -j | python3 -c "import json,sys; d=[x['identifier'] for x in json.load(sys.stdin)['devicetypes'] if 'iPhone-16e' in x['identifier'] or 'iPhone-17-Pro' in x['identifier']]; print(sorted(d)[0])")
echo "runtime $RT device $DT"
# simctl can hang on a cold runner (lesson L19): every simctl step gets a time limit, boots one clean retry.
tl() { # seconds cmd...: hard time limit; kills the whole process group, because SIGALRM did not stop simctl
  local t=$1; shift
  local was=$-; set +e; ( "$@" ) & local p=$!
  ( sleep "$t"; echo "time limit ${t}s: $*" >&2; pkill -9 -f "simctl" 2>/dev/null; kill -9 $p 2>/dev/null ) >/dev/null 2>&1 & local w=$!
  wait $p; local rc=$?; kill $w 2>/dev/null; [[ $was == *e* ]] && set -e; return $rc
}
echo "creating simulator"; UDID=$(tl 180 xcrun simctl create sately-launch "$DT" "$RT"); echo "created $UDID"
boot() {
  for try in 1 2; do
    echo "booting (try $try)"; tl 240 xcrun simctl boot "$UDID" 2>/dev/null || true
    if tl 240 xcrun simctl bootstatus "$UDID" -b >/dev/null; then sleep 5; return 0; fi
    echo "simulator boot hung (try $try); restarting CoreSimulator"
    xcrun simctl shutdown all || true; killall -9 com.apple.CoreSimulator.CoreSimulatorService 2>/dev/null || true; sleep 5
  done
  return 1
}
boot

record() { # name seconds
  local f="$OUT/$1.mp4"
  xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$f" & local pid=$!
  sleep 1.5
  tl 180 xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null || echo "launch hit its time limit"
  sleep "$2"
  kill -INT $pid 2>/dev/null || true
  for _ in $(seq 1 90); do kill -0 $pid 2>/dev/null || break; sleep 1; done
  kill -9 $pid 2>/dev/null || true
  xcrun simctl terminate "$UDID" "$BUNDLE" || true
  sleep 1
}
fresh() { xcrun simctl uninstall "$UDID" "$BUNDLE" 2>/dev/null || true; xcrun simctl install "$UDID" "$APP"; }

# Changing the appearance restarts SpringBoard: give it time, or the next launch hangs.
look() { xcrun simctl ui "$UDID" appearance "$1"; sleep 12; }
look dark
fresh; record dark-first 10
# A lost first recording is nearly always the simulator (launch hit its time limit, 0 frames), not the app:
# reboot the simulator and try the first launch once more before the frame check calls it missing.
if [ ! -s "$OUT/dark-first.mp4" ]; then
  echo "dark-first not recorded; rebooting the simulator and retrying once"
  set +e; tl 120 xcrun simctl shutdown "$UDID"; boot; look dark; fresh; record dark-first 10; set -e
fi
record dark-second 8
# The rest is extra evidence: a simulator hiccup there is logged, not fatal (dark-first is the must-have).
set +e
look light
fresh; record light-first 10 || echo "light-first not recorded"
look dark
xcrun simctl spawn "$UDID" defaults write com.apple.Accessibility ReduceMotionEnabled -bool true
tl 120 xcrun simctl shutdown "$UDID"; boot && { fresh; record dark-reduce-motion 8 || echo "reduce-motion not recorded"; }
set -e
for f in "$OUT"/*.mp4; do [ -s "$f" ] || rm -f "$f"; done
python3 "$GITHUB_WORKSPACE/coach/qa/iphone/launch-frames.py" "$OUT"
