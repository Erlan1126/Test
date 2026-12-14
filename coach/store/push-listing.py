#!/usr/bin/env python3
"""Codemagic step: fill in Sately's App Store listing through the App Store Connect API, using the
API key from the Codemagic integration (no website sign-in). Safe to run again: it updates what is
there and replaces the screenshots. Each part runs on its own, so one failure doesn't stop the rest.
Things Apple's API can't do (the App Privacy answers) stay for the website."""
import hashlib, json, os, sys, time, uuid
import jwt, requests

HERE = os.path.dirname(os.path.abspath(__file__))
L = json.load(open(os.path.join(HERE, "listing.json")))
BUNDLE = "com.erlenco.sately"
API = "https://api.appstoreconnect.apple.com"
results = []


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


KEY = pem_key(os.environ.get("APP_STORE_CONNECT_PRIVATE_KEY"))
_raw = os.environ.get("APP_STORE_CONNECT_PRIVATE_KEY") or ""
print(f"key: {len(_raw)} chars, header={'BEGIN' in _raw}, newlines={_raw.count(chr(10))}, escaped={chr(92) + 'n' in _raw}", flush=True)


def token():
    key = KEY
    now = int(time.time())
    return jwt.encode({"iss": os.environ["APP_STORE_CONNECT_ISSUER_ID"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                      key, algorithm="ES256", headers={"kid": os.environ["APP_STORE_CONNECT_KEY_IDENTIFIER"], "typ": "JWT"})


S = requests.Session()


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
        except Exception as e:  # keep going; report at the end
            results.append(f"FAIL {name}: {e}")
        return fn
    return wrap


app = call("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")["data"]
app = [a for a in app if a["attributes"]["bundleId"] == BUNDLE][0]
APP = app["id"]
print("App", APP, app["attributes"]["name"])

infos = call("GET", f"/v1/apps/{APP}/appInfos")["data"]
EDITABLE = {"PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "WAITING_FOR_REVIEW", "INVALID_BINARY"}
def info_state(i):
    a = i["attributes"]
    return a.get("appStoreState") or a.get("state")
info = next((i for i in infos if info_state(i) in EDITABLE), infos[0])
INFO = info["id"]
print("App info", INFO, info_state(info))


@step("content rights")
def _():
    call("PATCH", f"/v1/apps/{APP}", {"data": {"type": "apps", "id": APP, "attributes": {"contentRightsDeclaration": "DOES_NOT_USE_THIRD_PARTY_CONTENT"}}})


@step("categories")
def _():
    call("PATCH", f"/v1/appInfos/{INFO}", {"data": {"type": "appInfos", "id": INFO, "relationships": {
        "primaryCategory": {"data": {"type": "appCategories", "id": L["primaryCategory"]}},
        "secondaryCategory": {"data": {"type": "appCategories", "id": L["secondaryCategory"]}}}}})
    return f"{L['primaryCategory']} / {L['secondaryCategory']}"


@step("name, subtitle + privacy policy URL")
def _():
    locs = call("GET", f"/v1/appInfos/{INFO}/appInfoLocalizations")["data"]
    loc = next(l for l in locs if l["attributes"]["locale"] == L["locale"])
    call("PATCH", f"/v1/appInfoLocalizations/{loc['id']}", {"data": {"type": "appInfoLocalizations", "id": loc["id"], "attributes": {
        **({"name": L["name"]} if L.get("name") else {}), "subtitle": L["subtitle"], "privacyPolicyUrl": L["privacyPolicyUrl"]}}})
    return f"{L.get('name') or '(name unchanged)'} / {L['subtitle']}"


FREQ = ["alcoholTobaccoOrDrugUseOrReferences", "contests", "gamblingSimulated", "gunsOrOtherWeapons", "horrorOrFearThemes",
        "matureOrSuggestiveThemes", "profanityOrCrudeHumor", "sexualContentGraphicAndNudity", "sexualContentOrNudity",
        "violenceCartoonOrFantasy", "violenceRealistic", "violenceRealisticProlongedGraphicOrSadistic"]
BOOL_NO = ["gambling", "lootBox", "unrestrictedWebAccess", "messagingAndChat", "userGeneratedContent", "advertising",
           "parentalControls", "ageAssurance"]


@step("age rating questionnaire")
def _():
    ar = call("GET", f"/v1/appInfos/{INFO}/ageRatingDeclaration")["data"]
    have = ar["attributes"]
    attrs = {k: "NONE" for k in FREQ if k in have}
    attrs.update({k: False for k in BOOL_NO if k in have})
    # Honest answers for a GLP-1 food and dose log: health topics yes; medicine is mentioned but never prescribed or dosed.
    if "medicalOrTreatmentInformation" in have:
        attrs["medicalOrTreatmentInformation"] = "INFREQUENT_OR_MILD"
    if "healthOrWellnessTopics" in have:
        attrs["healthOrWellnessTopics"] = True
    # Apple adds new required questions over time (e.g. socialMedia). Answer each one it names:
    # "no" as a boolean, or NONE if it turns out to be a frequency question.
    import re
    for _ in range(8):
        try:
            call("PATCH", f"/v1/ageRatingDeclarations/{ar['id']}", {"data": {"type": "ageRatingDeclarations", "id": ar["id"], "attributes": attrs}})
            return f"{len(attrs)} answers"
        except RuntimeError as e:
            m = re.search(r"attribute '(\w+)'", str(e)) or re.search(r"/data/attributes/(\w+)", str(e))
            if not m:
                raise
            k = m.group(1)
            if k not in attrs:
                attrs[k] = False
            elif attrs[k] is False:
                attrs[k] = "NONE"
            else:
                raise
    raise RuntimeError("too many new questions")


@step("price: free")
def _():
    r = S.get(API + f"/v1/apps/{APP}/appPriceSchedule", headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    if r.ok and r.json().get("data"):
        try:
            manual = call("GET", f"/v1/appPriceSchedules/{r.json()['data']['id']}/manualPrices")["data"]
        except RuntimeError:
            manual = []  # no schedule yet: Apple answers 404 here
        if manual:
            return "already set"
    pts = call("GET", f"/v1/apps/{APP}/appPricePoints?filter[territory]=USA&limit=200")["data"]
    free = next(p for p in pts if float(p["attributes"]["customerPrice"]) == 0)
    call("POST", "/v1/appPriceSchedules", {"data": {"type": "appPriceSchedules", "relationships": {
        "app": {"data": {"type": "apps", "id": APP}},
        "baseTerritory": {"data": {"type": "territories", "id": "USA"}},
        "manualPrices": {"data": [{"type": "appPrices", "id": "${p0}"}]}}},
        "included": [{"type": "appPrices", "id": "${p0}", "attributes": {"startDate": None},
                      "relationships": {"appPricePoint": {"data": {"type": "appPricePoints", "id": free["id"]}}}}]})
    return "set to free"


@step("availability: all countries")
def _():
    r = S.get(API + f"/v1/apps/{APP}/appAvailabilityV2", headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    if r.ok and r.json().get("data"):
        return "already set"
    terr = call("GET", "/v1/territories?limit=200")["data"]
    inc = [{"type": "territoryAvailabilities", "id": f"${{t{i}}}", "attributes": {"available": True},
            "relationships": {"territory": {"data": {"type": "territories", "id": t["id"]}}}} for i, t in enumerate(terr)]
    call("POST", "/v2/appAvailabilities", {"data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": True},
        "relationships": {"app": {"data": {"type": "apps", "id": APP}},
                          "territoryAvailabilities": {"data": [{"type": i["type"], "id": i["id"]} for i in inc]}}}, "included": inc})
    return f"{len(terr)} countries"


vers = call("GET", f"/v1/apps/{APP}/appStoreVersions?filter[platform]=IOS&limit=10")["data"]
ver = next((v for v in vers if (v["attributes"].get("appStoreState") or v["attributes"].get("appVersionState")) in
            EDITABLE | {"PREPARE_FOR_SUBMISSION", "READY_FOR_REVIEW"}), None)
VER = ver and ver["id"]
print("Version", VER and ver["attributes"]["versionString"])


@step("copyright")
def _():
    call("PATCH", f"/v1/appStoreVersions/{VER}", {"data": {"type": "appStoreVersions", "id": VER, "attributes": {"copyright": L["copyright"]}}})


def review_account():
    """Audit #7: a fresh App Review account for each push. The password is made here, sent once to our server
    (which sets Pro, AI consent and 14 days of sample data) and to App Store Connect, and is never printed or saved.
    Our server accepts this run's own short-lived App Store Connect token, which it checks with Apple, so no new secret
    exists. If the setup fails, the old "no demo account" setup is kept."""
    import secrets
    pw = secrets.token_urlsafe(24)
    base = os.environ.get("SATELY_API_ORIGIN", "https://sately.vercel.app").rstrip("/")
    try:
        r = S.post(base + "/api/admin/review-account", json={"password": pw}, headers={"Authorization": f"Bearer {token()}"}, timeout=60)
        if not r.ok:
            raise RuntimeError(f"HTTP {r.status_code}" + (" (Apple refused the token)" if r.status_code == 404 else ""))
        j = r.json()
        return {"demoAccountRequired": True, "demoAccountName": j["email"], "demoAccountPassword": pw}, j
    except Exception as e:
        print(f"  review account not set up ({e}); keeping the no-demo-account notes")
        return {"demoAccountRequired": False}, None


@step("App Review details (contact, demo account, notes)")
def _():
    # Contact comes from the Codemagic group beta_review (secret env), never from git.
    contact = {k: os.environ[e].strip() for k, e in (("contactFirstName", "REVIEW_FIRST_NAME"), ("contactLastName", "REVIEW_LAST_NAME"),
               ("contactPhone", "REVIEW_PHONE"), ("contactEmail", "REVIEW_EMAIL")) if os.environ.get(e, "").strip()}
    demo, info = review_account()
    notes = L["reviewNotes"] if not demo["demoAccountRequired"] else L.get("reviewNotesDemo", L["reviewNotes"])
    attrs = {**demo, "notes": notes, **contact}
    if info:
        print(f"  review account ready: {info.get('meals')} meals and {info.get('logs')} logs, {info.get('from')} to {info.get('to')}")
    r = S.get(API + f"/v1/appStoreVersions/{VER}/appStoreReviewDetail", headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    have = r.ok and r.json().get("data")
    if have:
        call("PATCH", f"/v1/appStoreReviewDetails/{have['id']}", {"data": {"type": "appStoreReviewDetails", "id": have["id"], "attributes": attrs}})
        return "updated" + ("" if contact else " (no contact env; kept what App Store Connect has)")
    if len(contact) < 4:
        raise RuntimeError("no review contact: add the beta_review group to this workflow")
    call("POST", "/v1/appStoreReviewDetails", {"data": {"type": "appStoreReviewDetails", "attributes": attrs,
         "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": VER}}}}})
    return "created"


VLOC = None


@step("description, keywords, promo text, URLs")
def _():
    global VLOC
    locs = call("GET", f"/v1/appStoreVersions/{VER}/appStoreVersionLocalizations")["data"]
    loc = next((l for l in locs if l["attributes"]["locale"] == L["locale"]), None)
    attrs = {k: L[k] for k in ("description", "keywords", "promotionalText", "supportUrl", "marketingUrl")}
    if loc:
        call("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": attrs}})
        VLOC = loc["id"]
    else:
        VLOC = call("POST", "/v1/appStoreVersionLocalizations", {"data": {"type": "appStoreVersionLocalizations",
            "attributes": {"locale": L["locale"], **attrs}, "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": VER}}}}})["data"]["id"]


def upload(create_path, rel_name, rel_type, rel_id, res_type, path):
    data = open(path, "rb").read()
    res = call("POST", create_path, {"data": {"type": res_type, "attributes": {"fileName": os.path.basename(path), "fileSize": len(data)},
        "relationships": {rel_name: {"data": {"type": rel_type, "id": rel_id}}}}})["data"]
    for op in res["attributes"]["uploadOperations"]:
        part = data[op["offset"]:op["offset"] + op["length"]]
        r = requests.request(op["method"], op["url"], data=part, headers={h["name"]: h["value"] for h in op["requestHeaders"]}, timeout=120)
        r.raise_for_status()
    call("PATCH", f"{create_path}/{res['id']}", {"data": {"type": res_type, "id": res["id"], "attributes": {
        "uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
    return res["id"]


# Apple takes a subscription review screenshot only at an iPhone screenshot size. QA renders the paywall
# tall (paywall-review.png, 1320x3720) so all of it shows; paywall-review-fit.png is that picture fitted
# into 1320x2868 (6.9"). A 1320x3720 upload is accepted, then fails processing with IMAGE_INCORRECT_DIMENSIONS
# and leaves the subscription MISSING_METADATA (Dec 14 2026), so the step now waits for Apple's verdict.
REVIEW_SHOT = os.path.join(HERE, "paywall-review-fit.png")


def wait_review_shot(sub_id):
    for _ in range(18):
        time.sleep(5)
        d = call("GET", f"/v1/subscriptions/{sub_id}/appStoreReviewScreenshot")["data"]
        st = (d["attributes"].get("assetDeliveryState") or {})
        if st.get("state") == "COMPLETE":
            return "processed"
        if st.get("state") == "FAILED":
            raise RuntimeError(f"Apple rejected the review screenshot: {st.get('errors')}")
    raise RuntimeError("review screenshot still processing after 90 s")


@step("iPhone 6.9\" screenshots")
def _():
    if not VLOC:
        raise RuntimeError("no version localization")
    sets = call("GET", f"/v1/appStoreVersionLocalizations/{VLOC}/appScreenshotSets")["data"]
    s = next((x for x in sets if x["attributes"]["screenshotDisplayType"] == "APP_IPHONE_67"), None)
    if s:
        for old in call("GET", f"/v1/appScreenshotSets/{s['id']}/appScreenshots")["data"]:
            call("DELETE", f"/v1/appScreenshots/{old['id']}")
        sid = s["id"]
    else:
        sid = call("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": "APP_IPHONE_67"},
            "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": VLOC}}}}})["data"]["id"]
    shots = sorted(f for f in os.listdir(os.path.join(HERE, "screenshots")) if f.endswith(".png"))
    for f in shots:
        upload("/v1/appScreenshots", "appScreenshotSet", "appScreenshotSets", sid, "appScreenshots", os.path.join(HERE, "screenshots", f))
    time.sleep(10)
    states = [x["attributes"].get("assetDeliveryState", {}).get("state") for x in call("GET", f"/v1/appScreenshotSets/{sid}/appScreenshots")["data"]]
    return f"{len(shots)} uploaded, states {states}"


@step("subscription group name")
def _():
    g = L["subscriptionGroupId"]
    locs = call("GET", f"/v1/subscriptionGroups/{g}/subscriptionGroupLocalizations")["data"]
    if any(l["attributes"]["locale"] == L["locale"] for l in locs):
        return "already set"
    call("POST", "/v1/subscriptionGroupLocalizations", {"data": {"type": "subscriptionGroupLocalizations",
        "attributes": {"locale": L["locale"], "name": L["subscriptionGroupName"]},
        "relationships": {"subscriptionGroup": {"data": {"type": "subscriptionGroups", "id": g}}}}})


@step("subscription review note")
def _():
    s = L["subscriptionId"]
    call("PATCH", f"/v1/subscriptions/{s}", {"data": {"type": "subscriptions", "id": s, "attributes": {"reviewNote": L["subscriptionReviewNote"]}}})


@step("subscription review screenshot")
def _():
    s = L["subscriptionId"]
    r = S.get(API + f"/v1/subscriptions/{s}/appStoreReviewScreenshot", headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    if r.ok and r.json().get("data"):
        call("DELETE", f"/v1/subscriptionAppStoreReviewScreenshots/{r.json()['data']['id']}")
    upload("/v1/subscriptionAppStoreReviewScreenshots", "subscription", "subscriptions", s, "subscriptionAppStoreReviewScreenshots",
           REVIEW_SHOT)
    return wait_review_shot(s)


# ---------- yearly plan (he approved $49.99/yr on Dec 11 2026) ----------
Y = L.get("yearly")
YID = None
MONTHLY = L["subscriptionId"]


def get_all(path):
    out, url = [], path
    while url:
        r = call("GET", url)
        out += r.get("data", [])
        url = r.get("links", {}).get("next")
    return out


@step("yearly plan: create")
def _():
    global YID
    if not Y:
        return "not configured"
    subs = get_all(f"/v1/subscriptionGroups/{L['subscriptionGroupId']}/subscriptions?limit=50")
    hit = next((x for x in subs if x["attributes"]["productId"] == Y["productId"]), None)
    if hit:
        YID = hit["id"]
        return f"already there ({YID}, {hit['attributes'].get('state')})"
    YID = call("POST", "/v1/subscriptions", {"data": {"type": "subscriptions", "attributes": {
        "name": Y["refName"], "productId": Y["productId"], "subscriptionPeriod": Y["period"], "familySharable": False, "reviewNote": Y["reviewNote"]},
        "relationships": {"group": {"data": {"type": "subscriptionGroups", "id": L["subscriptionGroupId"]}}}}})["data"]["id"]
    return f"created {YID}"


@step("yearly plan: name and description")
def _():
    if not YID:
        raise RuntimeError("no yearly subscription")
    locs = call("GET", f"/v1/subscriptions/{YID}/subscriptionLocalizations")["data"]
    attrs = {"name": Y["name"], "description": Y["description"]}
    loc = next((l for l in locs if l["attributes"]["locale"] == L["locale"]), None)
    if loc:
        call("PATCH", f"/v1/subscriptionLocalizations/{loc['id']}", {"data": {"type": "subscriptionLocalizations", "id": loc["id"], "attributes": attrs}})
        return "updated"
    call("POST", "/v1/subscriptionLocalizations", {"data": {"type": "subscriptionLocalizations", "attributes": {"locale": L["locale"], **attrs},
        "relationships": {"subscription": {"data": {"type": "subscriptions", "id": YID}}}}})


TERR = []


@step("yearly plan: availability (same countries as monthly)")
def _():
    global TERR
    if not YID:
        raise RuntimeError("no yearly subscription")
    m = call("GET", f"/v1/subscriptions/{MONTHLY}/subscriptionAvailability")["data"]
    TERR = [t["id"] for t in get_all(f"/v1/subscriptionAvailabilities/{m['id']}/availableTerritories?limit=200")]
    r = S.get(API + f"/v1/subscriptions/{YID}/subscriptionAvailability", headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    if r.ok and r.json().get("data"):
        return f"already set ({len(TERR)} countries on monthly)"
    call("POST", "/v1/subscriptionAvailabilities", {"data": {"type": "subscriptionAvailabilities", "attributes": {"availableInNewTerritories": True},
        "relationships": {"subscription": {"data": {"type": "subscriptions", "id": YID}},
                          "availableTerritories": {"data": [{"type": "territories", "id": t} for t in TERR]}}}})
    return f"{len(TERR)} countries"


@step("yearly plan: price $49.99 (USA) with Apple's equal prices elsewhere")
def _():
    if not YID:
        raise RuntimeError("no yearly subscription")
    have = call("GET", f"/v1/subscriptions/{YID}/prices?limit=200&include=territory")
    done = {p["relationships"]["territory"]["data"]["id"] for p in have.get("data", []) if p.get("relationships", {}).get("territory", {}).get("data")}
    pts = get_all(f"/v1/subscriptions/{YID}/pricePoints?filter[territory]=USA&limit=200")
    usa = next((p for p in pts if p["attributes"]["customerPrice"] in (Y["price"], Y["price"] + "0")), None)
    if not usa:
        raise RuntimeError(f"no {Y['price']} price point in USA")
    eq = get_all(f"/v1/subscriptionPricePoints/{usa['id']}/equalizations?limit=200&include=territory")
    plan = [("USA", usa["id"])] + [(e["relationships"]["territory"]["data"]["id"], e["id"]) for e in eq if e.get("relationships", {}).get("territory", {}).get("data")]
    want = set(TERR) or {t for t, _ in plan}
    n = errs = 0
    for terr, pp in plan:
        if terr in done or terr not in want:
            continue
        try:
            call("POST", "/v1/subscriptionPrices", {"data": {"type": "subscriptionPrices", "attributes": {"preserveCurrentPrice": False},
                "relationships": {"subscription": {"data": {"type": "subscriptions", "id": YID}},
                                  "subscriptionPricePoint": {"data": {"type": "subscriptionPricePoints", "id": pp}},
                                  "territory": {"data": {"type": "territories", "id": terr}}}}})
            n += 1
        except Exception as e:
            errs += 1
            if errs <= 3:
                print("price", terr, e)
    if errs and not n and not done:
        raise RuntimeError(f"{errs} price errors")
    return f"{n} new prices, {len(done)} already set, {errs} errors"


@step("yearly plan: 1-week free trial for new subscribers")
def _():
    if not YID:
        raise RuntimeError("no yearly subscription")
    have = call("GET", f"/v1/subscriptions/{YID}/introductoryOffers?limit=200&include=territory")
    done = {o["relationships"]["territory"]["data"]["id"] for o in have.get("data", []) if o.get("relationships", {}).get("territory", {}).get("data")}
    n = errs = 0
    for terr in (TERR or ["USA"]):
        if terr in done:
            continue
        try:
            call("POST", "/v1/subscriptionIntroductoryOffers", {"data": {"type": "subscriptionIntroductoryOffers", "attributes": {
                "duration": Y["trial"], "offerMode": "FREE_TRIAL", "numberOfPeriods": 1},
                "relationships": {"subscription": {"data": {"type": "subscriptions", "id": YID}}, "territory": {"data": {"type": "territories", "id": terr}}}}})
            n += 1
        except Exception as e:
            errs += 1
            if errs <= 3:
                print("trial", terr, e)
    if errs and not n and not done:
        raise RuntimeError(f"{errs} trial errors")
    return f"{n} new, {len(done)} already set, {errs} errors"


@step("yearly plan: review note and screenshot")
def _():
    if not YID:
        raise RuntimeError("no yearly subscription")
    call("PATCH", f"/v1/subscriptions/{YID}", {"data": {"type": "subscriptions", "id": YID, "attributes": {"reviewNote": Y["reviewNote"]}}})
    r = S.get(API + f"/v1/subscriptions/{YID}/appStoreReviewScreenshot", headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    if r.ok and r.json().get("data"):
        call("DELETE", f"/v1/subscriptionAppStoreReviewScreenshots/{r.json()['data']['id']}")  # replaced with the current paywall
    upload("/v1/subscriptionAppStoreReviewScreenshots", "subscription", "subscriptions", YID, "subscriptionAppStoreReviewScreenshots",
           REVIEW_SHOT)
    return wait_review_shot(YID)


@step("monthly plan: no free trial (the trial is on yearly only, his Pro plan Dec 13 2026)")
def _():
    offers = [o for o in get_all(f"/v1/subscriptions/{MONTHLY}/introductoryOffers?limit=200")
              if o["attributes"].get("offerMode") == "FREE_TRIAL"]
    for o in offers:
        call("DELETE", f"/v1/subscriptionIntroductoryOffers/{o['id']}")
    return f"{len(offers)} removed" if offers else "none to remove"


print("\n===== App Store listing =====")
print("\n".join(results))
print("Not possible through Apple's API: the App Privacy answers (website only).")
sys.exit(1 if any(r.startswith("FAIL") for r in results) else 0)
