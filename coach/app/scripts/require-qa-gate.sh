#!/bin/bash
# Codemagic: refuse to build Sately for TestFlight unless the QA release gate passed on this exact
# commit (GitHub Actions workflow "Sately release gate"). The repo is public, so no token is needed.
# Waits up to 40 minutes if the gate is still running. Override only with Alejandro's OK by setting
# QA_GATE_OVERRIDE=yes on the Codemagic build.
set -euo pipefail
SHA="${CM_COMMIT:-$(git rev-parse HEAD)}"
REPO="Erlan1126/Test"
if [ "${QA_GATE_OVERRIDE:-}" = "yes" ]; then echo "QA gate OVERRIDDEN for $SHA (needs Alejandro's OK)."; exit 0; fi
for i in $(seq 1 80); do
  JSON=$(curl -fsSL -H "Accept: application/vnd.github+json" "https://api.github.com/repos/$REPO/commits/$SHA/check-runs?check_name=Sately%20release%20gate&per_page=20" || echo '{}')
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
  echo "QA gate for ${SHA:0:7}: $STATUS / $CONCLUSION"
  if [ "$STATUS" = "completed" ]; then
    if [ "$CONCLUSION" = "success" ]; then echo "QA gate passed: $URL"; exit 0; fi
    echo "QA gate did not pass ($CONCLUSION). This build is blocked from TestFlight. Report: $URL"; exit 1
  fi
  sleep 30
done
echo "QA gate never finished for $SHA. Blocked."; exit 1
