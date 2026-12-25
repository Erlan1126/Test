"""Runs store/update-1.1.0.py against a pretend App Store Connect (no network, no key)."""
import hashlib, importlib.util, json, os, sys
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../store")
sp = importlib.util.spec_from_file_location("u", os.path.join(S, "update-1.1.0.py")); u = importlib.util.module_from_spec(sp); sp.loader.exec_module(u); u.BUILD = "2612990000"
L = json.load(open(os.path.join(S, "listing-1.1.0.json")))


class Fake:
    def __init__(s, first="READY_FOR_DISTRIBUTION", second=None, demo=True, build="VALID"):
        s.v = [{"id": "v0", "attributes": {"versionString": "1.0", "appVersionState": first}}]
        s.items, s.vid = [], "v1"
        s.demo, s.build, s.writes, s.loc, s.shots, s.attached, s.notes = demo, build, [], {"locale": "en-US"}, [], None, "old"
        s.age = {"socialMedia": None, "sharedLocation": None, "gambling": False, "kidsAgeBand": None}
        s.info = {"6845858798": {"productId": "m", "reviewNote": "old"}, "y": {"productId": "sately_pro_yearly", "reviewNote": "old"}}; s.pics, s.refuse = {}, False
        s.subs = {"g": {"name": "Sately Pro", "customAppName": None}, "6845858798": {"name": "Pro Monthly", "description": "All AI features in Sately."}, "y": {"name": "Sately Pro (yearly)", "description": "All AI features."}}
        if second: s.v.append({"id": "v1", "attributes": {"versionString": "1.1.0", "appVersionState": second}})

    def __call__(s, m, path, body=None, ok=None):
        p = path.split("?")[0]; at = body and isinstance(body["data"], dict) and body["data"].get("attributes")
        if m != "GET": s.writes.append((m, p, at))
        d = lambda x: {"data": x}
        if s.refuse is True and m != "GET" and "ubscription" in p and "eview" not in p.split("/")[2]: raise RuntimeError("409: can't be edited in its current state")
        if m == "DELETE" and p.startswith("/v1/appScreenshots/"): s.shots = [x for x in s.shots if x["id"] != p[len("/v1/appScreenshots/"):]]; return {}
        if p == "/v1/subscriptionGroups/22690455/subscriptions": return d([{"id": k, "attributes": dict(v)} for k, v in s.info.items()])
        if p == "/v1/subscriptionGroups/22690455/subscriptionGroupLocalizations": return d([{"id": "g", "attributes": s.subs["g"]}])
        if p.endswith("/appStoreReviewScreenshot"): return d(s.pics.get(p.split("/")[3]))
        if p.startswith("/v1/subscriptions/") and m == "PATCH": s.info[p.split("/")[3]].update(at); return d({})
        if p.startswith("/v1/subscriptions/"): k = p.split("/")[3]; return d([{"id": k, "attributes": s.subs[k]}])
        if p.startswith(("/v1/subscriptionLocalizations/", "/v1/subscriptionGroupLocalizations/")): s.subs[p.split("/")[3]].update(at); return d({})
        if p == "/v1/apps": return d([{"id": "a", "attributes": {"bundleId": "b"}}])
        if p == "/v1/apps/a/appStoreVersions": return d(list(s.v))
        if p == "/v1/builds": return d([{"id": "bld", "attributes": {"processingState": s.build}}])
        if p == "/v1/appStoreVersions":
            s.v.append({"id": "v1", "attributes": {"versionString": "1.1.0", "appVersionState": "PREPARE_FOR_SUBMISSION"}}); return d(s.v[-1])
        if p == "/v1/appStoreVersions/v0" and m == "PATCH":
            if "versionString" in at: s.v[0]["attributes"]["versionString"] = at["versionString"]
            return d(s.v[0])
        if p.endswith("/appStoreVersionLocalizations"): return d([{"id": "l", "attributes": s.loc}])
        if p == "/v1/appStoreVersionLocalizations/l" and "whatsNew" in at and len(s.v) == 1: raise AssertionError("Apple refuses What's New on a first version")
        if p == "/v1/appStoreVersionLocalizations/l": s.loc.update(at); return d({})
        if p.endswith("/appInfos"): return d([{"id": "i", "attributes": {"state": "PREPARE_FOR_SUBMISSION"}}])
        if p.endswith("/appInfoLocalizations"): return d([{"id": "il", "attributes": {"locale": "en-US"}}])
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
        if p.endswith("/items"): return d(s.items)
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
for old in ("2612230116", "2612140204", "2612240908", ""):
    u.BUILD = old; f = Fake(first="REJECTED"); r = go(f, "fill"); assert "build" in r and not f.writes, r
u.BUILD = "2612990000"
# 1.0 was rejected and never released (Dec 23 2026): the same page and the same submission are used again.
f = Fake(first="REJECTED"); f.items = [{"id": "app", "attributes": {"state": "REJECTED"}}, {"id": "pro", "attributes": {"state": "READY_FOR_REVIEW"}}]
go(f, "check"); assert not f.writes
r = go(f, "submit"); assert "NOT SENT" in r or "STOPPED" in r or isinstance(r, list); assert not sent(f), r
m = go(f, "fill"); assert m == [], m
assert len(f.v) == 1 and f.v[0]["attributes"]["versionString"] == "1.1.0" and not any(p == "/v1/appStoreVersions" for _, p, _ in f.writes) and not sent(f)
assert go(f, "fill") == []  # running it twice is safe
r = go(f, "submit", asks=False); assert "NOT SENT" in r and not sent(f), r  # the reviewer must meet the AI question
assert go(f, "submit") == [] and sent(f)
w = [(m, p, a) for m, p, a in f.writes if "eviewSubmission" in p]
assert w == [("PATCH", "/v1/reviewSubmissionItems/app", {"resolved": True}), ("PATCH", "/v1/reviewSubmissions/old", {"submitted": True})], w
assert not any(m == "DELETE" and "eviewSubmission" in p for m, p, _ in f.writes)
# The reviewer reads the current notes and sees the current Pro page beside both plans.
assert f.info["6845858798"]["reviewNote"] == L["subscriptionReviewNote"] and f.info["y"]["reviewNote"] == L["yearly"]["reviewNote"] and len(f.pics) == 2
# Apple can refuse changes to a plan that is "Ready for Review": the rest is still filled in, and nothing can be sent.
f = Fake(first="REJECTED"); f.refuse = True; m = go(f, "fill")
assert len(f.shots) == 6 and f.notes == L["reviewNotesDemo"] and f.attached and not f.pics, m
assert sum("old name" in x for x in m) == 3 and sum("reviewer note" in x for x in m) == 2 and len(m) == 5, m
assert "NOT SENT" in go(f, "submit") and not sent(f)
f = Fake(first="REJECTED"); f.refuse = "picture"; f.subs = {k: {"name": "x"} for k in f.subs}; m = go(f, "fill"); assert sum("picture" in x for x in m) == 2, m
print("ok")
