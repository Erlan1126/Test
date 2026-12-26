"""Runs store/update-1.1.0.py against a pretend App Store Connect (no network, no key)."""
import contextlib, io, hashlib, importlib.util, json, os, sys
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../store")
sp = importlib.util.spec_from_file_location("u", os.path.join(S, "update-1.1.0.py")); u = importlib.util.module_from_spec(sp); sp.loader.exec_module(u); u.BUILD = "2612990000"
L = json.load(open(os.path.join(S, "listing-1.1.0.json")))


def item(kind, state, vid): return {"id": "i-" + vid, "attributes": {"state": state}, "relationships": {kind: {"data": {"id": vid}}, "x": {"links": {}}}}


PLANS = [("subscriptionGroupVersion", "vg"), ("subscriptionVersion", "v6845858798"), ("subscriptionVersion", "vy")]
APP_ITEM = item("appStoreVersion", "REJECTED", "v0")


WEEK = {"offerMode": "FREE_TRIAL", "duration": "ONE_WEEK", "numberOfPeriods": 1, "startDate": None, "endDate": None}


class Fake:
    def __init__(s, first="READY_FOR_DISTRIBUTION", second=None, demo=True, build="VALID"):
        s.v = [{"id": "v0", "attributes": {"versionString": "1.0", "appVersionState": first, "releaseType": "AFTER_APPROVAL"}}]
        s.demo, s.build, s.writes, s.loc, s.shots, s.attached, s.notes = demo, build, [], {"locale": "en-US"}, [], None, "old"
        s.age = {"socialMedia": None, "sharedLocation": None, "gambling": False, "kidsAgeBand": None, "ageRatingOverrideV2": "NONE"}
        s.info = {"6845858798": {"productId": "m", "reviewNote": "old"}, "y": {"productId": "sately_pro_yearly", "reviewNote": "old"}}; s.pics, s.refuse = {}, False
        s.il, s.prices, s.plan_state = {"locale": "en-US", "name": "Sately: GLP-1 AI Meal Coach"}, {"6845858798": "9.99", "y": "49.99"}, "READY_FOR_REVIEW"
        s.trial = {"6845858798": [], "y": [dict(WEEK)]}
        s.items = [item(k, "READY_FOR_REVIEW", v) for k, v in PLANS]
        s.subs = {"g": {"name": "Sately Pro", "customAppName": None}, "6845858798": {"name": "Pro Monthly", "description": "All AI features in Sately."}, "y": {"name": "Sately Pro (yearly)", "description": "All AI features."}}
        if second: s.v.append({"id": "v1", "attributes": {"versionString": "1.1.0", "appVersionState": second, "releaseType": "MANUAL"}})

    def __call__(s, m, path, body=None, ok=None):
        p = path.split("?")[0]; at = body and isinstance(body["data"], dict) and body["data"].get("attributes")
        if m != "GET": s.writes.append((m, p, at))
        d = lambda x: {"data": x}
        if s.refuse is True and m != "GET" and "ubscription" in p and "eview" not in p.split("/")[2]: raise RuntimeError("409: can't be edited in its current state")
        if m == "DELETE" and p.startswith("/v1/appScreenshots/"): s.shots = [x for x in s.shots if x["id"] != p[len("/v1/appScreenshots/"):]]; return {}
        if p == "/v1/subscriptionGroups/22690455/subscriptions": return d([{"id": k, "attributes": dict(v)} for k, v in s.info.items()])
        if p == "/v1/subscriptionGroups/22690455/subscriptionGroupLocalizations": return d([{"id": "g", "attributes": s.subs["g"]}])
        if p.endswith("/versions"): k = p.split("/")[3]; return d([{"id": "v" + ("g" if k == "22690455" else k), "attributes": {"state": s.plan_state}}])
        if p.endswith("/prices"):
            assert "filter[territory]=USA" in path; k = p.split("/")[3]
            row = lambda pid, start: {"attributes": {"startDate": start, "planType": "UPFRONT"}, "relationships": {"subscriptionPricePoint": {"data": {"id": pid}}}}
            return {"data": [row("now", None), row("later", "2099-01-01")], "included": [{"type": "subscriptionPricePoints", "id": i, "attributes": {"customerPrice": v}} for i, v in (("now", s.prices[k]), ("later", "1.0"))]}
        if p.endswith("/introductoryOffers"):
            assert m == "GET", "the script never changes an offer"
            if s.refuse == "trial": raise RuntimeError("403")
            if "include=territory" in path: return d([{"id": "o", "attributes": dict(WEEK), "relationships": {"territory": {"data": {"id": t}}}} for t in ("USA", "CAN")])
            assert "filter[territory]=USA" in path; return d([{"id": "o", "attributes": o} for o in s.trial[p.split("/")[3]]])
        if p.endswith("/subscriptionAvailability"): return d({"id": "av"})
        if p == "/v1/subscriptionAvailabilities/av/availableTerritories": return d([{"id": t} for t in ("USA", "CAN", "MEX")])
        if p.endswith("/appStoreReviewScreenshot"): return d(s.pics.get(p.split("/")[3]))
        if p.startswith("/v1/subscriptions/") and m == "PATCH": s.info[p.split("/")[3]].update(at); return d({})
        if p.startswith("/v1/subscriptions/"): k = p.split("/")[3]; return d([{"id": k, "attributes": s.subs[k]}])
        if p.startswith(("/v1/subscriptionLocalizations/", "/v1/subscriptionGroupLocalizations/")): s.subs[p.split("/")[3]].update(at); return d({})
        if p == "/v1/apps": return d([{"id": "a", "attributes": {"bundleId": "b"}}])
        if p == "/v1/apps/a/appStoreVersions": return d(list(s.v))
        if p == "/v1/builds": return d([{"id": "bld", "attributes": {"processingState": s.build}}])
        if p == "/v1/appStoreVersions":
            s.v.append({"id": "v1", "attributes": {"versionString": "1.1.0", "appVersionState": "PREPARE_FOR_SUBMISSION", "releaseType": at["releaseType"]}}); return d(s.v[-1])
        if p == "/v1/appStoreVersions/v0" and m == "PATCH":
            s.v[0]["attributes"].update({k: at[k] for k in ("versionString", "releaseType") if k in at})
            return d(s.v[0])
        if p.endswith("/appStoreVersionLocalizations"): return d([{"id": "l", "attributes": s.loc}])
        if p == "/v1/appStoreVersionLocalizations/l" and "whatsNew" in at and len(s.v) == 1: raise AssertionError("Apple refuses What's New on a first version")
        if p == "/v1/appStoreVersionLocalizations/l": s.loc.update(at); return d({})
        if p.endswith("/appInfos"): return d([{"id": "i", "attributes": {"state": "PREPARE_FOR_SUBMISSION"}}])
        if p.endswith("/appInfoLocalizations"): return d([{"id": "il", "attributes": s.il}])
        if p == "/v1/appInfoLocalizations/il": s.il.update(at); return d({})
        if p.endswith("/relationships/build"): s.attached = body["data"]["id"]; return {}
        if p.endswith(("v1/build", "v0/build")): return d(s.attached and {"id": s.attached})
        if p.endswith("/ageRatingDeclaration"): return d({"id": "ar", "attributes": dict(s.age)})
        if p == "/v1/ageRatingDeclarations/ar": s.age.update(at); return d({})
        if p.endswith("/appScreenshotSets"): return d([{"id": "s", "attributes": {"screenshotDisplayType": "APP_IPHONE_67"}}])
        if p.endswith("/appScreenshots") and m == "GET": return d(s.shots)
        if p.startswith("/v1/appStoreReviewDetails/"): s.notes = at["notes"]
        if "eviewDetail" in p:
            return d({"id": "r", "attributes": {"demoAccountRequired": s.demo, "demoAccountName": "n", "demoAccountPassword": "p" if s.demo else None, "notes": s.notes}})
        if p == "/v1/reviewSubmissions" and m == "GET": return d([{"id": "old"}] if s.items and "UNRESOLVED_ISSUES" in path else [])
        if p == "/v1/reviewSubmissions": return d({"id": "rs"})
        if p.endswith("/items"): assert "include=" in path; return d(s.items)
        if p == "/v1/reviewSubmissionItems": s.items.append(item("appStoreVersion", "READY_FOR_REVIEW", body["data"]["relationships"]["appStoreVersion"]["data"]["id"])); return d({})
        return d({})

    def put(s, call, sid, path):
        s.shots.append({"id": path, "attributes": {"assetDeliveryState": {"state": "COMPLETE"}, "sourceFileChecksum": hashlib.md5(open(path, "rb").read()).hexdigest()}})


    def put_review(s, call, sub, path):
        if s.refuse == "picture": raise RuntimeError("upload failed")
        s.pics[sub] = {"id": "p", "attributes": {"assetDeliveryState": {"state": "COMPLETE"}, "sourceFileChecksum": hashlib.md5(open(path, "rb").read()).hexdigest()}}


def go(f, mode, asks=True):
    try: return u.run(f, L, mode, "b", f.put, sleep=lambda n: None, ask_again=lambda: asks, put_review=f.put_review)
    except SystemExit as e: return str(e.code)


sent = lambda f: any((a or {}).get("submitted") for _, _, a in f.writes)
f = Fake(); m = go(f, "check"); assert not f.writes and any("page" in x for x in m), m
for st in ("WAITING_FOR_REVIEW", "PENDING_DEVELOPER_RELEASE", "IN_REVIEW"):
    for mode in ("fill", "submit"):
        f = Fake(first=st); r = go(f, mode); assert "not released" in r and not f.writes, (st, mode, r)
f = Fake(second="IN_REVIEW"); assert "can't be edited" in go(f, "fill") and not f.writes
f = Fake(build="PROCESSING"); assert "not ready" in go(f, "fill") and not f.writes
f = Fake(); m = go(f, "fill"); assert m == [], m
assert not sent(f) and len(f.shots) == 6 and f.age["sharedLocation"] is False
new = next(a for me, p, a in f.writes if p == "/v1/appStoreVersions"); assert new["releaseType"] == "MANUAL"
for me, p, a in f.writes:
    assert f.il["name"] == L["name"] and f.il["privacyPolicyUrl"] == L["privacyPolicyUrl"]
    assert not any(w in p.lower() for w in ("price", "offer", "availab", "review-account")), p
    if "ubscription" in p: assert me == "PATCH" and ("Localizations/" in p and set(a) <= {"name", "description"} or set(a) == {"reviewNote"}), (me, p, a)
    assert not any("password" in k.lower() for k in (a or {})), p
# Buyers must not see the old name on Apple's payment sheet.
assert f.subs == {"g": {"name": "Goodserving Pro", "customAppName": None}, "6845858798": {"name": "Pro Monthly", "description": "All AI features in Goodserving."}, "y": {"name": "Goodserving Pro (yearly)", "description": "All AI features."}}, f.subs
assert go(f, "submit") == [] and sent(f)
f.subs["g"]["name"] = "Sately Pro"; assert "old name" in go(f, "submit")
f = Fake(demo=False); m = go(f, "fill"); assert any("sign-in" in x for x in m), m
r = go(f, "submit"); assert "NOT SENT" in r and not sent(f)
f = Fake(second="PREPARE_FOR_SUBMISSION"); r = go(f, "submit"); assert "NOT SENT" in r and not f.writes
# The build from before the fixes (old name, no sources) can't be sent, and neither can an empty build number.
for old in ("2612230116", "2612140204", "2612240908", "2612250013", ""):
    u.BUILD = old; f = Fake(first="REJECTED"); r = go(f, "fill"); assert "build" in r and not f.writes, r
u.BUILD = "2612990000"
# 1.0 was rejected and never released (Dec 23 2026): the same page and the same submission are used again.
f = Fake(first="REJECTED"); f.items = [APP_ITEM] + f.items
go(f, "check"); assert not f.writes
r = go(f, "submit"); assert "NOT SENT" in r or "STOPPED" in r or isinstance(r, list); assert not sent(f), r
m = go(f, "fill"); assert m == [], m
assert len(f.v) == 1 and f.v[0]["attributes"]["versionString"] == "1.1.0" and not any(p == "/v1/appStoreVersions" for _, p, _ in f.writes) and not sent(f)
assert go(f, "fill") == []  # running it twice is safe
r = go(f, "submit", asks=False); assert "NOT SENT" in r and not sent(f), r  # the reviewer must meet the AI question
assert go(f, "submit") == [] and sent(f)
w = [(m, p, a) for m, p, a in f.writes if "eviewSubmission" in p]
assert w == [("PATCH", "/v1/reviewSubmissionItems/i-v0", {"resolved": True}), ("PATCH", "/v1/reviewSubmissions/old", {"submitted": True})], w
assert not any(m == "DELETE" and "eviewSubmission" in p for m, p, _ in f.writes)
# The reviewer reads the current notes and sees the current Pro page beside both plans.
assert f.info["6845858798"]["reviewNote"] == L["subscriptionReviewNote"] and f.info["y"]["reviewNote"] == L["yearly"]["reviewNote"] and len(f.pics) == 2
# Apple can refuse changes to a plan that is "Ready for Review": the rest is still filled in, and nothing can be sent.
f = Fake(first="REJECTED"); f.refuse = True; m = go(f, "fill")
assert len(f.shots) == 6 and f.notes == L["reviewNotesDemo"] and f.attached and not f.pics, m
assert sum("old name" in x for x in m) == 3 and sum("reviewer note" in x for x in m) == 2 and len(m) == 5, m
assert "NOT SENT" in go(f, "submit") and not sent(f)
f = Fake(first="REJECTED"); f.refuse = "picture"; f.subs = {k: {"name": "x"} for k in f.subs}; m = go(f, "fill"); assert sum("picture" in x for x in m) == 2, m
# The old app name on Apple's side is never missed.
f = Fake(first="REJECTED"); f.items.append(APP_ITEM); assert go(f, "fill") == []; f.il["name"] = "Sately: GLP-1 AI Meal Coach"
assert "app name" in go(f, "submit") and not sent(f)
# A first subscription goes in the same submission as the app: with the group or a plan left out, or a new empty
# submission (after cancelling the rejected one), nothing is sent and nothing on Apple's side is changed.
for gone in ("vg", "v6845858798", "vy", "all", "removed"):
    f = Fake(first="REJECTED"); f.items.append(APP_ITEM); assert go(f, "fill") == []; f.writes = []
    if gone == "removed": f.items[0] = item("subscriptionGroupVersion", "REMOVED", "vg")
    else: f.items = [] if gone == "all" else [i for i in f.items if i["id"] != "i-" + gone]
    r = go(f, "submit"); assert "NOT SENT" in r and "in the review submission" in r and not f.writes, (gone, r)
    assert any("Add on the website" in x for x in go(f, "check"))
# Plans added again on the website, app version not yet: the script adds only the version, then sends all four.
f = Fake(first="REJECTED"); assert go(f, "fill") == []; f.writes = []; assert go(f, "submit") == [] and sent(f)
assert [p for _, p, _ in f.writes] == ["/v1/reviewSubmissionItems", "/v1/reviewSubmissions/old"] and len(f.items) == 4, f.writes
# Once Apple has approved the plans, an update goes alone.
f = Fake(); f.plan_state, f.items = "APPROVED", []; assert go(f, "fill") == [] and go(f, "submit") == [] and sent(f)
# The notes follow Apple's real US prices, and a mix of old and new prices stops everything.
f = Fake(first="REJECTED"); f.items.append(APP_ITEM); assert go(f, "fill") == []
assert "$9.99 before that" in f.info["6845858798"]["reviewNote"] and "Our US prices change to" in f.notes
f.prices = {"6845858798": "12.99", "y": "79.99"}; assert "NOT SENT" in go(f, "submit") and not sent(f)  # the old notes would be wrong
assert go(f, "fill") == []
for n in (f.notes, f.info["6845858798"]["reviewNote"], f.info["y"]["reviewNote"]):
    assert "9.99 before that" not in n and "change to" not in n and "earlier prices" not in n and ("$12.99" in n or "$79.99" in n), n
assert len(f.notes) <= 4000 and go(f, "submit") == [] and sent(f)
f = Fake(first="REJECTED"); f.prices["y"] = "79.99"; r = go(f, "fill"); assert "US prices are" in r and not f.writes, r
# The free week our texts promise must really be at Apple, on the yearly plan only and with no end date (iPhone visit, Dec 25: no free week was shown).
for bad in ([], [WEEK | {"endDate": "2020-01-01"}], [WEEK | {"endDate": "2099-01-01"}], [WEEK | {"startDate": "2099-01-01"}], [WEEK | {"duration": "THREE_DAYS"}], [WEEK | {"offerMode": "PAY_AS_YOU_GO"}]):
    f = Fake(first="REJECTED"); f.items.append(APP_ITEM); assert go(f, "fill") == []; f.writes = []; f.trial["y"] = bad
    assert any("free trial" in x for x in go(f, "check")) and "free trial" in go(f, "submit") and "free trial" in go(f, "fill") and not f.writes and not sent(f), bad
f = Fake(first="REJECTED"); f.trial["6845858798"] = [WEEK]; assert "monthly plan has a free trial" in go(f, "fill") and not f.writes
f = Fake(first="REJECTED"); f.trial["y"] = [WEEK | {"startDate": "2026-12-14"}]; assert go(f, "fill") == []
f = Fake(first="REJECTED"); f.items.append(APP_ITEM); assert go(f, "fill") == []; f.writes, f.refuse = [], "trial"  # Apple doesn't let us read it: never sent
assert any("could not be read" in x for x in go(f, "check")) and "could not be read" in go(f, "submit") and "could not be read" in go(f, "fill") and not f.writes and not sent(f)
out = io.StringIO()
with contextlib.redirect_stdout(out): go(Fake(first="REJECTED"), "check")
assert "in the 2 other countries it is sold in: 1. Without it: MEX" in out.getvalue() and "monthly: none" in out.getvalue(), out.getvalue()
# Our terms say 18 or older, so Apple's rating must say 18+: fill sets it, and nothing is sent without it.
f = Fake(first="REJECTED"); f.items.append(APP_ITEM); assert go(f, "fill") == [] and f.age["ageRatingOverrideV2"] == "EIGHTEEN_PLUS"
for low in ("NONE", "SIXTEEN_PLUS", None):
    f.age["ageRatingOverrideV2"] = low; assert any("18+" in x for x in go(f, "check")); assert "18+" in go(f, "submit") and not sent(f), low
# An approval must never publish by itself (never public under a personal name): nothing is sent unless release is manual.
f = Fake(first="REJECTED"); f.items.append(APP_ITEM); assert go(f, "fill") == []; f.v[0]["attributes"]["releaseType"] = "AFTER_APPROVAL"
assert any("manual" in x for x in go(f, "check")); assert "manual" in go(f, "submit") and not sent(f)
print("ok")
