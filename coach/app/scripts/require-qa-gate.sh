#!/bin/bash
# Codemagic: refuse to build Sately for TestFlight unless the QA release gate passed on this exact
# commit (GitHub Actions workflow "Sately release gate"). The repo is public, so no token is needed.
# Waits up to 40 minutes if the gate is still running. Override only with Alejandro's OK by setting
# QA_GATE_OVERRIDE=yes on the Codemagic build.
set -euo pipefail
SHA="${CM_COMMIT:-$(git rev-parse HEAD)}"
REPO="Erlan1126/Test"
# Which check must have passed. Default: the release gate. The Android lanes call this a second time with
# "Sately Android emulator check" so a Play build also needs the debug app to start on a real Android system.
CHECK="${1:-Sately release gate}"
# Optional: give up after this many tries (30 s each) when the check does not exist on the commit at all. Only for a
# check that shows up as soon as it starts; the release gate appears late, after the jobs it waits for.
MISSING_MAX="${2:-80}"
CHECK_Q=$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1]))' "$CHECK")
if [ "${QA_GATE_OVERRIDE:-}" = "yes" ]; then echo "QA gate OVERRIDDEN for $SHA (needs Alejandro's OK)."; exit 0; fi
for i in $(seq 1 80); do
  JSON=$(curl -fsSL -H "Accept: application/vnd.github+json" "https://api.github.com/repos/$REPO/commits/$SHA/check-runs?check_name=${CHECK_Q}&per_page=20" || echo '{}')
  # One commit can have several gate runs (push, pull request, re-runs). Runs that never ran the gate
  # (cancelled, waiting for approval, skipped) don't count. Wait while any real run is still going;
  # then the latest finished one decides.
  read -r STATUS CONCLUSION URL < <(python3 -c 'import json,sys
d=json.loads(sys.argv[1] or "{}")
skip={"cancelled","action_required","skipped","stale","neutral"}
r=[x for x in d.get("check_runs",[]) if (x.get("conclusion") or "") not in skip]
r.sort(key=lambda x: x.get("started_at") or "", reverse=True)
going=[x for x in r if x["status"]!="completed"]
x=(going or r or [None])[0]
print(x["status"], x.get("conclusion") or "none", x["html_url"]) if x else print("missing none none")' "$JSON")
  echo "$CHECK for ${SHA:0:7}: $STATUS / $CONCLUSION"
  if [ "$STATUS" = "completed" ]; then
    if [ "$CONCLUSION" = "success" ]; then echo "$CHECK passed: $URL"; exit 0; fi
    echo "$CHECK did not pass ($CONCLUSION). This build is blocked. Report: $URL"; exit 1
  fi
  # Paid minutes: a check nobody started on this commit will not appear by waiting.
  if [ "$STATUS" = "missing" ] && [ "$i" -ge "$MISSING_MAX" ]; then echo "$CHECK was never started on ${SHA:0:7}. Blocked: run it on this commit, then build again."; exit 1; fi
  sleep 30
done
echo "$CHECK never finished (or never ran) for $SHA. Blocked."; exit 1
