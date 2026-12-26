#!/usr/bin/env bash
# Before a paid build: the pages the app opens (config.js `site`) must be live and carry the app's name. A renamed app
# whose privacy or support page doesn't open would be rejected, and would leave people with dead links.
set -euo pipefail
cd "$(dirname "$0")/../www"
SITE=$(sed -nE 's/^ *site: "([^"]+)".*/\1/p' config.js); BRAND=$(sed -nE 's/^ *brand: "([^"]+)".*/\1/p' config.js)
[ -n "$SITE" ] && [ -n "$BRAND" ] || { echo "No site or brand in config.js"; exit 1; }
for p in privacy terms support; do
  html=$(curl -fsSL -m 30 "$SITE/$p") || { echo "STOP: $SITE/$p does not open."; exit 1; }
  grep -q "$BRAND" <<<"$html" || { echo "STOP: $SITE/$p does not say $BRAND yet."; exit 1; }
  echo "ok $SITE/$p"
done
