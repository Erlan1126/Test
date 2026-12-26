#!/usr/bin/env python3
"""Codemagic step: make Sately's creator gift codes through the App Store Connect API.
One offer code on the yearly plan, "Creator year": one free year, replaces the 1-week trial,
for new and lapsed subscribers. Then one batch of 500 one-time codes (Apple's minimum; about 6 months).
Apple only makes codes once the app and the yearly plan are approved (409 OFFER_CODE_APP_STATE_INVALID before).
Safe to run again: it reuses the offer and the batch and just prints the codes.
The codes go to the build artifact offer-codes.txt, never the log."""
import csv, io, json, os, sys, time, datetime
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
# Reuse the key handling and API helpers from push-listing.py without running its steps.
src = open(os.path.join(HERE, "push-listing.py")).read().split("\napp = call(")[0]
ns = {"__file__": os.path.join(HERE, "push-listing.py")}
exec(compile(src, "push-listing-helpers", "exec"), ns)
call, S, API, token, L, BUNDLE = ns["call"], ns["S"], ns["API"], ns["token"], ns["L"], ns["BUNDLE"]

OFFER_NAME = "Creator year"
COUNT = int(os.environ.get("OFFER_CODE_COUNT", "500"))  # Apple: one-time batches are 500 to 25,000; we hand out 50, the rest just expire
EXPIRES = (datetime.date.today() + datetime.timedelta(days=175)).isoformat()


def get_all(path):
    out, url = [], path
    while url:
        r = call("GET", url)
        out += r.get("data", [])
        url = r.get("links", {}).get("next")
    return out


def raw_get(path):
    r = S.get(API + path, headers={"Authorization": f"Bearer {token()}"}, timeout=60)
    if not r.ok:
        raise RuntimeError(f"GET {path} -> {r.status_code}: {r.text[:500]}")
    return r


Y = L["yearly"]
subs = get_all(f"/v1/subscriptionGroups/{L['subscriptionGroupId']}/subscriptions?limit=50")
ysub = next(x for x in subs if x["attributes"]["productId"] == Y["productId"])
YID = ysub["id"]
print("yearly plan", YID, ysub["attributes"].get("state"), flush=True)

offers = get_all(f"/v1/subscriptions/{YID}/offerCodes?limit=50")
offer = next((o for o in offers if o["attributes"].get("name") == OFFER_NAME), None)
if offer:
    print("offer code already there", offer["id"], flush=True)
else:
    avail = call("GET", f"/v1/subscriptions/{YID}/subscriptionAvailability")["data"]
    terr = [t["id"] for t in get_all(f"/v1/subscriptionAvailabilities/{avail['id']}/availableTerritories?limit=200")] or ["USA"]
    included = [{"type": "subscriptionOfferCodePrices", "id": f"${{p{i}}}",
                 "relationships": {"territory": {"data": {"type": "territories", "id": t}}}} for i, t in enumerate(terr)]
    body = {"data": {"type": "subscriptionOfferCodes", "attributes": {
        "name": OFFER_NAME, "customerEligibilities": ["NEW", "EXPIRED"], "offerEligibility": "REPLACE_INTRO_OFFERS",
        "duration": "ONE_YEAR", "offerMode": "FREE_TRIAL", "numberOfPeriods": 1},
        "relationships": {"subscription": {"data": {"type": "subscriptions", "id": YID}},
                          "prices": {"data": [{"type": i["type"], "id": i["id"]} for i in included]}}},
        "included": included}
    offer = call("POST", "/v1/subscriptionOfferCodes", body)["data"]
    print(f"offer code created {offer['id']} ({len(terr)} countries)", flush=True)

batches = get_all(f"/v1/subscriptionOfferCodes/{offer['id']}/oneTimeUseCodes?limit=50")
batch = next((b for b in batches if b["attributes"].get("active", True)), None)
if batch:
    print("code batch already there", batch["id"], batch["attributes"].get("numberOfCodes"), flush=True)
else:
    batch = call("POST", "/v1/subscriptionOfferCodeOneTimeUseCodes", {"data": {"type": "subscriptionOfferCodeOneTimeUseCodes",
        "attributes": {"numberOfCodes": COUNT, "expirationDate": EXPIRES},
        "relationships": {"offerCode": {"data": {"type": "subscriptionOfferCodes", "id": offer["id"]}}}}})["data"]
    print(f"code batch created {batch['id']}: {COUNT} codes, expire {EXPIRES}", flush=True)

codes = []
for _ in range(40):  # Apple makes the codes in the background; wait up to ~10 min
    r = raw_get(f"/v1/subscriptionOfferCodeOneTimeUseCodes/{batch['id']}/values")
    text = r.text.strip()
    rows = [row for row in csv.reader(io.StringIO(text)) if row]
    codes = [c.strip() for row in rows for c in row if c.strip() and c.strip().isalnum() and len(c.strip()) >= 8 and c.strip().upper() == c.strip()]
    if codes:
        break
    print("codes not ready yet; waiting", flush=True)
    time.sleep(15)
if not codes:
    sys.exit("codes still not ready after 10 min; run again later")
# Each code is a free year: keep them out of the log. They go to a build artifact only.
out = os.path.join(HERE, "offer-codes.txt")
open(out, "w").write("\n".join(codes) + "\n")
print(f"{len(codes)} codes written to the build artifact offer-codes.txt, expire {batch['attributes'].get('expirationDate') or EXPIRES}")
