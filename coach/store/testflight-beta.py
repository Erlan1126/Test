#!/usr/bin/env python3
"""Codemagic step: open Sately's public TestFlight beta through the App Store Connect API.

Makes (or updates) the external group "Sately beta" with a public link capped at 50 testers, fills
in the beta description and review details, puts the newest processed build in the group, submits
it for Beta App Review and prints the public link. Safe to run again: each part checks what is there.
Contact details for Apple are copied from the App Store review details already in App Store Connect,
so no personal details live in this repository."""
import os, sys, time
import jwt, requests

BUNDLE = "com.erlenco.sately"
API = "https://api.appstoreconnect.apple.com"
GROUP = "Sately beta"
LIMIT = int(os.environ.get("SATELY_BETA_LIMIT", "50"))
LOCALE = "en-US"
DESCRIPTION = (
    "Sately is a calm meal coach for people on GLP-1 medicines (Zepbound, Mounjaro, Wegovy, Ozempic and the pills). "
    "It helps you eat enough protein to protect muscle: photograph or type a meal for an AI estimate, use one-tap easy "
    "protein, and track your dose week, water, weight, strength and side effects. Sately is not medical advice and "
    "never suggests doses; follow your doctor's plan."
)
WHAT_TO_TEST = (
    "Thanks for testing! Please use Sately for a few days the way you normally eat. Try: sign up, log a meal by photo "
    "or by typing, add easy protein, log water and your shot, set your dose schedule, and open Progress. Anything "
    "broken, confusing or slow: tap Send feedback in the You tab (you can attach a screenshot). A 5-question survey "
    "appears on day 3."
)
REVIEW_NOTES = (
    "Sign up in the app with any email; no demo account is needed. AI meal checks use Anthropic with the user's consent "
    "(asked before the first check). Purchases use the App Store sandbox for testers. Sately gives no medical or dosing advice."
)
results = []


def pem_key(raw):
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


KEY = pem_key(os.environ.get("APP_STORE_CONNECT_PRIVATE_KEY"))
S = requests.Session()


def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["APP_STORE_CONNECT_ISSUER_ID"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": os.environ["APP_STORE_CONNECT_KEY_IDENTIFIER"], "typ": "JWT"})


def call(method, path, body=None, ok=(200, 201, 204)):
    S.headers["Authorization"] = f"Bearer {token()}"
    r = S.request(method, path if path.startswith("http") else API + path, json=body, timeout=60)
    if r.status_code not in ok:
        raise RuntimeError(f"{method} {path} -> {r.status_code}: {r.text[:800]}")
    return r.json() if r.content else {}


def step(name):
    def wrap(fn):
        try:
            out = fn()
            results.append(f"OK   {name}{': ' + out if out else ''}")
        except Exception as e:
            results.append(f"FAIL {name}: {e}")
        return fn
    return wrap


APP = [a for a in call("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")["data"] if a["attributes"]["bundleId"] == BUNDLE][0]["id"]
print("App", APP, flush=True)


def review_contact():
    """Contact details from the App Store review details of the newest App Store version."""
    vers = call("GET", f"/v1/apps/{APP}/appStoreVersions?limit=5")["data"]
    for v in vers:
        try:
            d = call("GET", f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail").get("data")
        except RuntimeError:
            continue
        if d and d["attributes"].get("contactEmail"):
            return d["attributes"]
    return {}


CONTACT = review_contact()
# Contact given to the build (Codemagic env vars) wins over what App Store Connect already has.
for k, env in (("contactFirstName", "REVIEW_FIRST_NAME"), ("contactLastName", "REVIEW_LAST_NAME"), ("contactPhone", "REVIEW_PHONE"), ("contactEmail", "REVIEW_EMAIL")):
    if os.environ.get(env, "").strip():
        CONTACT[k] = os.environ[env].strip()


@step("beta app description and feedback email")
def _():
    locs = call("GET", f"/v1/apps/{APP}/betaAppLocalizations")["data"]
    loc = next((l for l in locs if l["attributes"]["locale"] == LOCALE), None)
    attrs = {"description": DESCRIPTION, "privacyPolicyUrl": "https://sately.vercel.app/privacy", "marketingUrl": "https://sately.vercel.app"}
    if CONTACT.get("contactEmail"):
        attrs["feedbackEmail"] = CONTACT["contactEmail"]
    if loc:
        call("PATCH", f"/v1/betaAppLocalizations/{loc['id']}", {"data": {"type": "betaAppLocalizations", "id": loc["id"], "attributes": attrs}})
        return "updated"
    call("POST", "/v1/betaAppLocalizations", {"data": {"type": "betaAppLocalizations", "attributes": {"locale": LOCALE, **attrs},
         "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}})
    return "created"


@step("beta review details")
def _():
    d = call("GET", f"/v1/apps/{APP}/betaAppReviewDetail")["data"]
    attrs = {"demoAccountRequired": False, "notes": REVIEW_NOTES}
    for k in ("contactFirstName", "contactLastName", "contactPhone", "contactEmail"):
        if CONTACT.get(k):
            attrs[k] = CONTACT[k]
    if not CONTACT.get("contactEmail"):
        raise RuntimeError("no App Store review contact found to copy; fill Beta App Review contact in App Store Connect once")
    call("PATCH", f"/v1/betaAppReviewDetails/{d['id']}", {"data": {"type": "betaAppReviewDetails", "id": d["id"], "attributes": attrs}})


GROUP_ID = None


@step(f"external group '{GROUP}' with a public link (limit {LIMIT})")
def _():
    global GROUP_ID
    groups = call("GET", f"/v1/apps/{APP}/betaGroups?limit=50")["data"]
    g = next((x for x in groups if x["attributes"]["name"] == GROUP), None)
    attrs = {"publicLinkEnabled": True, "publicLinkLimitEnabled": True, "publicLinkLimit": LIMIT, "feedbackEnabled": True}
    if g:
        GROUP_ID = g["id"]
        call("PATCH", f"/v1/betaGroups/{GROUP_ID}", {"data": {"type": "betaGroups", "id": GROUP_ID, "attributes": attrs}})
        return "updated"
    g = call("POST", "/v1/betaGroups", {"data": {"type": "betaGroups", "attributes": {"name": GROUP, **attrs},
             "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}})["data"]
    GROUP_ID = g["id"]
    return "created"


def newest_build():
    """Waits (up to 30 min) for the newest uploaded build to finish processing."""
    for _ in range(60):
        b = call("GET", f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=1")["data"][0]
        st = b["attributes"]["processingState"]
        if st == "VALID":
            return b
        if st in ("FAILED", "INVALID"):
            raise RuntimeError(f"build {b['attributes']['version']} is {st}")
        print(f"build {b['attributes']['version']} is {st}; waiting", flush=True)
        time.sleep(30)
    raise RuntimeError("build still processing after 30 min")


BUILD = None


@step("newest processed build")
def _():
    global BUILD
    BUILD = newest_build()
    if BUILD["attributes"].get("usesNonExemptEncryption") is None:
        # Sately uses only standard HTTPS, which is exempt.
        call("PATCH", f"/v1/builds/{BUILD['id']}", {"data": {"type": "builds", "id": BUILD["id"], "attributes": {"usesNonExemptEncryption": False}}})
    return BUILD["attributes"]["version"]


@step("what to test")
def _():
    if not BUILD:
        raise RuntimeError("no build")
    locs = call("GET", f"/v1/builds/{BUILD['id']}/betaBuildLocalizations")["data"]
    loc = next((l for l in locs if l["attributes"]["locale"] == LOCALE), None)
    if loc:
        call("PATCH", f"/v1/betaBuildLocalizations/{loc['id']}", {"data": {"type": "betaBuildLocalizations", "id": loc["id"], "attributes": {"whatsNew": WHAT_TO_TEST}}})
    else:
        call("POST", "/v1/betaBuildLocalizations", {"data": {"type": "betaBuildLocalizations", "attributes": {"locale": LOCALE, "whatsNew": WHAT_TO_TEST},
             "relationships": {"build": {"data": {"type": "builds", "id": BUILD["id"]}}}}})


@step("build added to the group")
def _():
    if not (BUILD and GROUP_ID):
        raise RuntimeError("no build or group")
    call("POST", f"/v1/betaGroups/{GROUP_ID}/relationships/builds", {"data": [{"type": "builds", "id": BUILD["id"]}]})


@step("submitted for Beta App Review")
def _():
    if not BUILD:
        raise RuntimeError("no build")
    st = call("GET", f"/v1/builds/{BUILD['id']}/buildBetaDetail")["data"]["attributes"].get("externalBuildState")
    if st in ("WAITING_FOR_BETA_REVIEW", "IN_BETA_REVIEW", "BETA_APPROVED", "IN_BETA_TESTING"):
        return f"already {st}"
    call("POST", "/v1/betaAppReviewSubmissions", {"data": {"type": "betaAppReviewSubmissions",
         "relationships": {"build": {"data": {"type": "builds", "id": BUILD["id"]}}}}})
    return "waiting for Apple (usually under 48 hours for the first build)"


link = ""
if GROUP_ID:
    try:
        link = call("GET", f"/v1/betaGroups/{GROUP_ID}")["data"]["attributes"].get("publicLink") or ""
    except RuntimeError as e:
        results.append(f"FAIL public link: {e}")

print("\n".join(results))
print(f"PUBLIC TESTFLIGHT LINK: {link or '(appears once the group exists)'}")
sys.exit(1 if any(r.startswith("FAIL") for r in results) else 0)
