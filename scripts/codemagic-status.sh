#!/usr/bin/env bash
# Tells GitHub how the Codemagic iPhone build of a commit went, as a commit status named
# "Codemagic iPhone build" (a dot or tick next to the commit on GitHub).
#
#   bash scripts/codemagic-status.sh pending|success|failure
#
# Needs GITHUB_STATUS_TOKEN (a fine-grained GitHub token with "Commit statuses: write" on this
# repository, kept as a secure variable in a Codemagic group; see launch/CODEMAGIC_STATUS.md).
# Without it, or if anything goes wrong, it quietly does nothing: it never fails the build.
# Uses only curl and api.github.com.
set +e +x

STATE="${1:-}"
REPO="erlan1126/test"
CONTEXT="Codemagic iPhone build"

[ -n "${GITHUB_STATUS_TOKEN:-}" ] || exit 0
case "$STATE" in pending|success|failure) ;; *) exit 0 ;; esac
# The commit being built: a full or short git hash only.
SHA="${CM_COMMIT:-}"
[[ "$SHA" =~ ^[0-9a-fA-F]{7,64}$ ]] || exit 0
command -v curl >/dev/null 2>&1 || exit 0

# Where the build's page is (Codemagic's own variable; else made from the build's ids).
LINK="${CM_BUILD_URL:-}"
if [ -z "$LINK" ] && [ -n "${CM_PROJECT_ID:-}" ] && [ -n "${CM_BUILD_ID:-}" ]; then
  LINK="https://codemagic.io/app/${CM_PROJECT_ID}/build/${CM_BUILD_ID}"
fi
# (Only plain URL characters, so it can't break the message below.)
[[ "$LINK" =~ ^https://[A-Za-z0-9./_?=\&%:-]+$ ]] || LINK=""

case "$STATE" in
  pending) DESC="Building the iPhone app on Codemagic" ;;
  success) DESC="iPhone app built; uploading to TestFlight" ;;
  failure) DESC="iPhone build failed: open Details for the log" ;;
esac

BODY="{\"state\":\"$STATE\",\"context\":\"$CONTEXT\",\"description\":\"$DESC\""
[ -n "$LINK" ] && BODY="$BODY,\"target_url\":\"$LINK\""
BODY="$BODY}"

CODE=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 -X POST \
  -H "Authorization: Bearer ${GITHUB_STATUS_TOKEN}" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/repos/${REPO}/statuses/${SHA}" \
  -d "$BODY" 2>/dev/null)
if [ "$CODE" = "201" ]; then
  echo "GitHub commit status: $STATE"
else
  echo "GitHub commit status not set (HTTP ${CODE:-none}); the build goes on."
fi
exit 0
