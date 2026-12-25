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


# Same key handling as coach/store/push-listing.py: the integration's key is not always a clean PEM.
def pem_key(raw):
    """The integration's key can arrive as a file path, with escaped or flattened newlines, or as
    bare base64. Rebuild a clean PKCS#8 PEM in every case (never prints the key itself)."""
    import base64, re
    raw = (raw or "").strip()
    if raw.startswith("@file:"):
        raw = raw[6:]
    if len(raw) < 400 and os.path.isfile(os.path.expanduser(raw)):
        raw = open(os.path.expanduser(raw)).read().strip()
    raw = raw.replace("\\n", "\n").strip().strip('"').strip("'")
    if "BEGIN" not in raw:
        try:
            dec = base64.b64decode(raw, validate=False).decode("utf-8", "ignore")
            if "BEGIN" in dec:
                raw = dec
        except Exception:
            pass
    body = re.sub(r"-----(BEGIN|END)[^-]*-----", "", raw)
    body = re.sub(r"[^A-Za-z0-9+/=]", "", body)
    return "-----BEGIN PRIVATE KEY-----\n" + "\n".join(body[i:i + 64] for i in range(0, len(body), 64)) + "\n-----END PRIVATE KEY-----\n"


def token():
    now = int(time.time())
    return jwt.encode(
        {"iss": os.environ["APP_STORE_CONNECT_ISSUER_ID"], "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"},
        pem_key(os.environ.get("APP_STORE_CONNECT_PRIVATE_KEY")),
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
have = [c["attributes"]["capabilityType"] for c in call("GET", f"/bundleIds/{bid}/bundleIdCapabilities").get("data", [])]


def turn_on(kind, label, settings=None):
    if kind in have:
        print(f"{label} already on")
        return
    attributes = {"capabilityType": kind, **({"settings": settings} if settings else {})}
    call("POST", "/bundleIdCapabilities", {"data": {
        "type": "bundleIdCapabilities", "attributes": attributes,
        "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}}},
    }})
    print(f"{label} on")


turn_on("APPLE_ID_AUTH", "Sign in with Apple", [{"key": "APPLE_ID_AUTH_APP_CONSENT", "options": [{"key": "PRIMARY_APP_CONSENT"}]}])
# Not in Apple's API page (Dec 24 2026); the name is the one fastlane uses. If Apple refuses it, the build stops here,
# in its first minute, and the capability is turned on by hand on the developer website.
turn_on("DECLARED_AGE_RANGE", "Declared Age Range")
