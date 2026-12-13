#!/usr/bin/env python3
"""Turn on Sign in with Apple for the App ID, as the app's own primary App ID.

`app-store-connect bundle-ids enable-capabilities` sends no settings, and Apple refuses Sign in with
Apple without one ("Please select at least one configuration", 409). This sends the one setting it
needs: APPLE_ID_AUTH_APP_CONSENT = PRIMARY_APP_CONSENT. Skips if it is already on.

Runs with the Python of the codemagic-cli-tools install (it has PyJWT and cryptography), using the
same App Store Connect API key env vars as the CLI. Usage: siwa-capability.py <bundle id resource id>"""
import json, os, sys, time, urllib.error, urllib.request

import jwt  # PyJWT, a codemagic-cli-tools dependency

API = "https://api.appstoreconnect.apple.com/v1"


def token():
    now = int(time.time())
    return jwt.encode(
        {"iss": os.environ["APP_STORE_CONNECT_ISSUER_ID"], "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"},
        os.environ["APP_STORE_CONNECT_PRIVATE_KEY"].replace("\\n", "\n"),
        algorithm="ES256",
        headers={"kid": os.environ["APP_STORE_CONNECT_KEY_IDENTIFIER"], "typ": "JWT"},
    )


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": f"Bearer {token()}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} returned {e.code}: {e.read().decode()[:600]}")


bid = sys.argv[1]
have = [c["attributes"]["capabilityType"] for c in call("GET", f"/bundleIds/{bid}/bundleIdCapabilities?limit=200").get("data", [])]
if "APPLE_ID_AUTH" in have:
    print("Sign in with Apple already on")
    sys.exit(0)
call("POST", "/bundleIdCapabilities", {"data": {
    "type": "bundleIdCapabilities",
    "attributes": {"capabilityType": "APPLE_ID_AUTH", "settings": [
        {"key": "APPLE_ID_AUTH_APP_CONSENT", "options": [{"key": "PRIMARY_APP_CONSENT"}]}]},
    "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}}},
}})
print("Sign in with Apple on (primary App ID)")
