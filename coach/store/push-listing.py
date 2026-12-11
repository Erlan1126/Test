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


def token():
    key = os.environ["APP_STORE_CONNECT_PRIVATE_KEY"]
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


@step("subtitle + privacy policy URL")
def _():
    locs = call("GET", f"/v1/appInfos/{INFO}/appInfoLocalizations")["data"]
    loc = next(l for l in locs if l["attributes"]["locale"] == L["locale"])
    call("PATCH", f"/v1/appInfoLocalizations/{loc['id']}", {"data": {"type": "appInfoLocalizations", "id": loc["id"], "attributes": {
        "subtitle": L["subtitle"], "privacyPolicyUrl": L["privacyPolicyUrl"]}}})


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
    call("PATCH", f"/v1/ageRatingDeclarations/{ar['id']}", {"data": {"type": "ageRatingDeclarations", "id": ar["id"], "attributes": attrs}})
    return f"{len(attrs)} answers"


@step("price: free")
def _():
    r = S.get(API + f"/v1/apps/{APP}/appPriceSchedule", headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    if r.ok and r.json().get("data"):
        manual = call("GET", f"/v1/appPriceSchedules/{r.json()['data']['id']}/manualPrices")["data"]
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
           os.path.join(HERE, "paywall-review.png"))


print("\n===== App Store listing =====")
print("\n".join(results))
print("Not possible through Apple's API: the App Privacy answers (website only).")
sys.exit(1 if any(r.startswith("FAIL") for r in results) else 0)
