"""Runs store/update-1.1.0.py against a pretend App Store Connect (no network, no key)."""
import hashlib, importlib.util, json, os, sys
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../store")
sp = importlib.util.spec_from_file_location("u", os.path.join(S, "update-1.1.0.py")); u = importlib.util.module_from_spec(sp); sp.loader.exec_module(u)
L = json.load(open(os.path.join(S, "listing-1.1.0.json")))


class Fake:
    def __init__(s, first="READY_FOR_DISTRIBUTION", second=None, demo=True, build="VALID"):
        s.v = [{"id": "v0", "attributes": {"versionString": "1.0", "appVersionState": first}}]
        s.demo, s.build, s.writes, s.loc, s.shots, s.attached, s.notes = demo, build, [], {"locale": "en-US"}, [], None, "old"
        s.age = {"socialMedia": None, "sharedLocation": None, "gambling": False, "kidsAgeBand": None}
        if second: s.v.append({"id": "v1", "attributes": {"versionString": "1.1.0", "appVersionState": second}})

    def __call__(s, m, path, body=None, ok=None):
        p = path.split("?")[0]; at = body and isinstance(body["data"], dict) and body["data"].get("attributes")
        if m != "GET": s.writes.append((m, p, at))
        d = lambda x: {"data": x}
        if p == "/v1/apps": return d([{"id": "a", "attributes": {"bundleId": "b"}}])
        if p == "/v1/apps/a/appStoreVersions": return d(list(s.v))
        if p == "/v1/builds": return d([{"id": "bld", "attributes": {"processingState": s.build}}])
        if p == "/v1/appStoreVersions":
            s.v.append({"id": "v1", "attributes": {"versionString": "1.1.0", "appVersionState": "PREPARE_FOR_SUBMISSION"}}); return d(s.v[-1])
        if p.endswith("/appStoreVersionLocalizations"): return d([{"id": "l", "attributes": s.loc}])
        if p == "/v1/appStoreVersionLocalizations/l": s.loc.update(at); return d({})
        if p.endswith("/appInfos"): return d([{"id": "i", "attributes": {"state": "PREPARE_FOR_SUBMISSION"}}])
        if p.endswith("/appInfoLocalizations"): return d([{"id": "il", "attributes": {"locale": "en-US"}}])
        if p.endswith("/relationships/build"): s.attached = body["data"]["id"]; return {}
        if p.endswith("v1/build"): return d(s.attached and {"id": s.attached})
        if p.endswith("/ageRatingDeclaration"): return d({"id": "ar", "attributes": dict(s.age)})
        if p == "/v1/ageRatingDeclarations/ar": s.age.update(at); return d({})
        if p.endswith("/appScreenshotSets"): return d([{"id": "s", "attributes": {"screenshotDisplayType": "APP_IPHONE_67"}}])
        if p.endswith("/appScreenshots") and m == "GET": return d(s.shots)
        if p.startswith("/v1/appStoreReviewDetails/"): s.notes = at["notes"]
        if "eviewDetail" in p:
            return d({"id": "r", "attributes": {"demoAccountRequired": s.demo, "demoAccountName": "n", "demoAccountPassword": "p" if s.demo else None, "notes": s.notes}})
        if p == "/v1/reviewSubmissions" and m == "GET": return d([])
        if p == "/v1/reviewSubmissions": return d({"id": "rs"})
        if p.endswith("/items"): return d([])
        return d({})

    def put(s, call, sid, path):
        s.shots.append({"id": path, "attributes": {"assetDeliveryState": {"state": "COMPLETE"}, "sourceFileChecksum": hashlib.md5(open(path, "rb").read()).hexdigest()}})


def go(f, mode):
    try: return u.run(f, L, mode, "b", f.put, sleep=lambda n: None)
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
    assert not any(w in p.lower() for w in ("price", "subscription", "availab", "review-account")), p
    assert not any("password" in k.lower() for k in (a or {})), p
assert go(f, "submit") == [] and sent(f)
f = Fake(demo=False); m = go(f, "fill"); assert any("sign-in" in x for x in m), m
r = go(f, "submit"); assert "NOT SENT" in r and not sent(f)
f = Fake(second="PREPARE_FOR_SUBMISSION"); r = go(f, "submit"); assert "NOT SENT" in r and not f.writes
print("ok")
