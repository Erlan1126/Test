#!/usr/bin/env bash
# Every paid Codemagic build says what it cost (promise T5).
#   build-cost.sh start          first step of a workflow: remembers the time
#   build-cost.sh end <$/min>    last step (publishing scripts run after a failed build too): prints one line
# The line is an ESTIMATE: minutes since the first step x Codemagic's list price, before any free minutes.
# Machine start-up before the first step is not counted; the invoice has the final number.
# Rates, codemagic.io/pricing on Dec 23 2026: mac_mini_m2 0.095, linux_x2 0.045. Copy the line into
# coach/app/RELEASES.md under the build (qa/store/build-cost.test.mjs checks it is there).
set -u
MARK="${BUILD_COST_MARK:-/tmp/sately-build-start}"
case "${1:-}" in
  start) date +%s > "$MARK"; echo "Cost clock started" ;;
  end)
    RATE="${2:?rate per minute}"
    [ -s "$MARK" ] || { echo "Cost: unknown (the first step never ran), ${3:-build}"; exit 0; }
    awk -v s="$(cat "$MARK")" -v e="$(date +%s)" -v r="$RATE" -v w="${3:-build}" -v d="$(date -u +%F)" -v c="${CM_COMMIT:-local}" \
      'BEGIN { m = (e - s) / 60; printf "Cost: about $%.2f (%.1f min x $%s, list price), %s, %s, %s\n", m * r, m, r, w, substr(c, 1, 8), d }' ;;
  *) echo "usage: build-cost.sh start | end <rate> [name]"; exit 2 ;;
esac
