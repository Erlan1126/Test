#!/usr/bin/env python3
"""Codemagic step: send Sately 1.0 to App Review through the App Store Connect API.

Runs only with Alejandro's go (a card in the project). SUBMIT=1 really submits; anything else is a dry
run that changes nothing and prints what it would do. Steps:
  1. find version 1.0 (must be editable) and the build to ship (the newest processed build, or BUILD=<number>);
  2. check the release can't go live on approval by itself (MANUAL or SCHEDULED; AFTER_APPROVAL is switched to MANUAL);
  3. attach the build, add both subscriptions to the submission, then submit the version.
Never prints keys, the review account password or offer codes."""
import os, sys, time
from datetime import datetime, timezone
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
REAL = os.environ.get("SUBMIT") == "1"
WANT_BUILD = os.environ.get("BUILD", "").strip()
NOT_BEFORE = os.environ.get("BUILD_NOT_BEFORE", "2026-12-14T01:50:00+00:00")  # 6.11 trigger d862929 went up at 01:55 UTC

# Reuse the signed API client from push-listing.py without running its listing steps.
src = open(os.path.join(HERE, "push-listing.py")).read()
head = src.split("app = call(\"GET\"")[0]
ns = {"__file__": os.path.join(HERE, "push-listing.py")}
exec(compile(head, "push-listing-head", "exec"), ns)
call = ns["call"]
BUNDLE = ns["BUNDLE"]

print("MODE:", "SUBMIT (real)" if REAL else "dry run (changes nothing)")
app = [a for a in call("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")["data"] if a["attributes"]["bundleId"] == BUNDLE][0]
APP = app["id"]
print("App", APP, app["attributes"]["name"])

vers = call("GET", f"/v1/apps/{APP}/appStoreVersions?filter[platform]=IOS&limit=10")["data"]
ver = next((v for v in vers if v["attributes"]["versionString"] == "1.0"), None)
if not ver:
    sys.exit("No App Store version 1.0 found")
va = ver["attributes"]
state = va.get("appVersionState") or va.get("appStoreState")
print(f"Version 1.0 {ver['id']}: state {state}, release {va.get('releaseType')} earliest {va.get('earliestReleaseDate')}")
if state not in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY", "READY_FOR_REVIEW"):
    sys.exit(f"Version 1.0 is {state}: nothing to submit (already in review or later)")

builds = call("GET", f"/v1/builds?filter[app]={APP}&filter[preReleaseVersion.version]=1.0&sort=-uploadedDate&limit=20")["data"]
def fmt(b):
    a = b["attributes"]
    return f"{a['version']} uploaded {a['uploadedDate']} {a['processingState']} expired={a.get('expired')}"
print("Newest builds:\n  " + "\n  ".join(fmt(b) for b in builds[:5]))
if WANT_BUILD:
    build = next((b for b in builds if b["attributes"]["version"] == WANT_BUILD), None)
else:
    build = next((b for b in builds if b["attributes"]["processingState"] == "VALID" and not b["attributes"].get("expired")), None)
if not build or build["attributes"]["processingState"] != "VALID":
    sys.exit("No valid build to ship")
if datetime.fromisoformat(build["attributes"]["uploadedDate"]) < datetime.fromisoformat(NOT_BEFORE):  # Apple gives local offsets (-08:00)
    sys.exit(f"Newest valid build {fmt(build)} is older than the 6.11 upload ({NOT_BEFORE}): stopping")
print("Build to ship:", fmt(build))

# Never let approval publish the app by itself: the launch is Jan 12.
if va.get("releaseType") == "AFTER_APPROVAL":
    print("Release type AFTER_APPROVAL -> will switch to MANUAL (nothing goes live without a release click)")
    if REAL:
        call("PATCH", f"/v1/appStoreVersions/{ver['id']}", {"data": {"type": "appStoreVersions", "id": ver["id"], "attributes": {"releaseType": "MANUAL"}}})

subs = []
for g in call("GET", f"/v1/apps/{APP}/subscriptionGroups")["data"]:
    subs += call("GET", f"/v1/subscriptionGroups/{g['id']}/subscriptions?limit=50")["data"]
def get(path):
    try:
        return call("GET", path)
    except Exception as e:
        return {"error": str(e)[:300]}

for g in call("GET", f"/v1/apps/{APP}/subscriptionGroups")["data"]:
    gl = get(f"/v1/subscriptionGroups/{g['id']}/subscriptionGroupLocalizations").get("data", [])
    print(f"Group {g['attributes'].get('referenceName')}: localizations {[(l['attributes']['locale'], l['attributes'].get('name'), l['attributes'].get('state')) for l in gl]}")
for s in subs:
    a = s["attributes"]
    print(f"Subscription {a['productId']}: {a['state']} (period {a.get('subscriptionPeriod')}, review note {'set' if a.get('reviewNote') else 'MISSING'})")
    if a["state"] != "MISSING_METADATA":
        continue
    locs = get(f"/v1/subscriptions/{s['id']}/subscriptionLocalizations").get("data", [])
    print("   localizations:", [(l["attributes"]["locale"], l["attributes"].get("name"), len(l["attributes"].get("description") or ""), l["attributes"].get("state")) for l in locs])
    shot = get(f"/v1/subscriptions/{s['id']}/appStoreReviewScreenshot")
    sd = (shot.get("data") or {}).get("attributes", {}) if isinstance(shot.get("data"), dict) else {}
    print("   review screenshot:", shot.get("error") or (sd.get("fileName"), (sd.get("assetDeliveryState") or {}).get("state"), (sd.get("assetDeliveryState") or {}).get("errors")))
    prices = get(f"/v1/subscriptions/{s['id']}/prices?limit=200")
    print("   prices:", prices.get("error") or len(prices.get("data", [])), "(first page)")
    av = get(f"/v1/subscriptions/{s['id']}/subscriptionAvailability")
    print("   availability:", av.get("error") or (av.get("data") or {}).get("attributes"))

if not REAL:
    print("\nDRY RUN OK: would attach the build above, submit the subscriptions that are READY_TO_SUBMIT, and send version 1.0 to App Review.")
    sys.exit(0)

call("PATCH", f"/v1/appStoreVersions/{ver['id']}/relationships/build", {"data": {"type": "builds", "id": build["id"]}})
print("OK attached build", build["attributes"]["version"])

for s in subs:
    if s["attributes"]["state"] == "READY_TO_SUBMIT":
        try:
            call("POST", "/v1/subscriptionSubmissions", {"data": {"type": "subscriptionSubmissions",
                 "relationships": {"subscription": {"data": {"type": "subscriptions", "id": s["id"]}}}}})
            print("OK subscription added to the review:", s["attributes"]["productId"])
        except Exception as e:  # Apple may instead take it with the version; report and continue
            print("NOTE subscription", s["attributes"]["productId"], "->", e)

open_subs = call("GET", f"/v1/reviewSubmissions?filter[app]={APP}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW")["data"]
if open_subs:
    rs = open_subs[0]
    print("Reusing open review submission", rs["id"])
else:
    rs = call("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"},
              "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}})["data"]
    print("Created review submission", rs["id"])
items = call("GET", f"/v1/reviewSubmissions/{rs['id']}/items")["data"]
if not items:
    call("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {
        "reviewSubmission": {"data": {"type": "reviewSubmissions", "id": rs["id"]}},
        "appStoreVersion": {"data": {"type": "appStoreVersions", "id": ver["id"]}}}}})
    print("OK version 1.0 added to the submission")
call("PATCH", f"/v1/reviewSubmissions/{rs['id']}", {"data": {"type": "reviewSubmissions", "id": rs["id"], "attributes": {"submitted": True}}})
time.sleep(5)
rs2 = call("GET", f"/v1/reviewSubmissions/{rs['id']}")["data"]
print("SUBMITTED: review submission", rs["id"], "state", rs2["attributes"].get("state"))
