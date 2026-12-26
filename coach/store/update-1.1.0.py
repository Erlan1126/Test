#!/usr/bin/env python3
"""Codemagic step: get Goodserving 1.1.0 ready in App Store Connect, and send it to App Review.

MODE=check  (default) reads only and prints what is ready and what is missing. Changes nothing.
MODE=fill   writes the 1.1.0 version page (texts, What's New, 6 pictures, review notes, build). Not public.
MODE=submit sends 1.1.0 to App Review. Only with Alejandro's own OK for that step.

Two ways in, because Apple allows one new version at a time:
- 1.0 was REJECTED (Dec 23 2026) and never released: fill turns that same page into 1.1.0, and submit sends the same
  submission again. Nothing in it is ever removed. A first version has no What's New, so that text is left out.
- 1.0 is released: fill makes a new 1.1.0 page.
In any other state (waiting, in review, approved but held) it refuses.
The subscriptions keep everything except the old app name: buyers see "Sately Pro" on Apple's payment sheet until fill
changes the word there too.
On purpose it never touches: prices, countries, subscription lengths or offers, the reviewer's password (Google Play uses the
same one), or a version that is already in review. Approval never publishes by itself: release stays MANUAL.
Not possible through Apple's API: the App Privacy answers."""
import hashlib, json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
VERSION = "1.1.0"
BUILD = os.environ.get("BUILD", "").strip()  # always named: the old builds carry the old name and what Apple rejected
FIRST_FIXED = 2612260423  # the build with health sources; 2612252105 (medicine curve without a source) and older must not reach Apple
SHOTS = os.path.join(HERE, "screenshots-1.1.0")
REVIEW_SHOT = os.path.join(HERE, "paywall-review.png")
RELEASED = {"READY_FOR_SALE", "READY_FOR_DISTRIBUTION"}
EDITABLE = {"PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY"}
TEXTS = ("description", "keywords", "promotionalText", "supportUrl", "marketingUrl", "whatsNew")
# Apple's required age rating answers (all apps, before Jan 12 2027). Sately has none of these.
AGE_NO = ("socialMedia", "sharedLocation", "datingAndRelationships")
AGE_MIN = "EIGHTEEN_PLUS"  # our terms say 18 or older, so Apple wants its rating raised to match (ageRatingOverrideV2)
AGE_OPTIONAL = {"kidsAgeBand", "ageRatingOverride", "ageRatingOverrideV2", "koreaAgeRatingOverride", "developerAgeRatingInfoUrl"}  # empty is fine


OLD_NAME = "Sately"
OLD_PRICES, NEW_PRICES = {"monthly": "9.99", "yearly": "49.99"}, {"monthly": "12.99", "yearly": "79.99"}


def old_named(call, group):
    """Every subscription text on Apple's side that still says the old app name: (path, type, id, new texts)."""
    places = [(f"/v1/subscriptionGroups/{group}/subscriptionGroupLocalizations", "subscriptionGroupLocalizations")]
    places += [(f"/v1/subscriptions/{s['id']}/subscriptionLocalizations", "subscriptionLocalizations")
               for s in call("GET", f"/v1/subscriptionGroups/{group}/subscriptions?limit=50")["data"]]
    out = []
    for path, kind in places:
        for l in call("GET", path)["data"]:
            new = {k: v.replace(OLD_NAME, "Goodserving") for k, v in l["attributes"].items()
                   if k in ("name", "description", "customAppName") and OLD_NAME in (v or "")}
            if new:
                out.append((kind, l["id"], new))
    return out


def old_review_info(call, listing):
    """Plans whose reviewer note or picture on Apple's side is not ours: (subscription id, name, note)."""
    pic = hashlib.md5(open(REVIEW_SHOT, "rb").read()).hexdigest()
    out = []
    for x in call("GET", f"/v1/subscriptionGroups/{listing['subscriptionGroupId']}/subscriptions?limit=50")["data"]:
        a = x["attributes"]
        if x["id"] == listing["subscriptionId"]:
            name, note = "Pro Monthly", listing["subscriptionReviewNote"]
        elif a.get("productId") == listing["yearly"]["productId"]:
            name, note = "Pro Yearly", listing["yearly"]["reviewNote"]
        else:
            continue
        shot = (call("GET", f"/v1/subscriptions/{x['id']}/appStoreReviewScreenshot", ok=(200, 404)).get("data") or {}).get("attributes") or {}
        done = (shot.get("assetDeliveryState") or {}).get("state") == "COMPLETE" and shot.get("sourceFileChecksum") == pic
        if (a.get("reviewNote") or "").strip() != note.strip() or not done:
            out.append((x["id"], name, note))
    return out


def with_prices(call, listing):
    """The listing with the notes that match Apple's US prices today, and what is wrong with those prices (or None).

    The notes say the new prices start at release. If they are changed before the review, those words are not true any more."""
    today, now = time.strftime("%Y-%m-%d"), {}
    for x in call("GET", f"/v1/subscriptionGroups/{listing['subscriptionGroupId']}/subscriptions?limit=50")["data"]:
        name = "monthly" if x["id"] == listing["subscriptionId"] else "yearly" if x["attributes"].get("productId") == listing["yearly"]["productId"] else None
        if name:
            r = call("GET", f"/v1/subscriptions/{x['id']}/prices?filter[territory]=USA&include=subscriptionPricePoint&limit=50")
            points = {i["id"]: i["attributes"]["customerPrice"] for i in r.get("included", []) if i["type"] == "subscriptionPricePoints"}
            live = [y for y in r["data"] if (y["attributes"].get("startDate") or "") <= today and y["attributes"].get("planType") in (None, "UPFRONT")]
            if live:
                y = max(live, key=lambda y: y["attributes"].get("startDate") or "")
                now[name] = f"{float(points[y['relationships']['subscriptionPricePoint']['data']['id']]):.2f}"
    print("US prices on Apple's side today:", now)
    if now == OLD_PRICES:
        return listing, None
    if now != NEW_PRICES:
        return listing, f"US prices are {now}: the notes fit only {OLD_PRICES} or {NEW_PRICES}"

    def swap(v):
        if isinstance(v, dict):
            return {k: swap(x) for k, x in v.items()}
        for old, new in listing["whenNewPricesAreLive"] if isinstance(v, str) else ():
            v = v.replace(old, new)
        return v
    return {k: v if k == "whenNewPricesAreLive" else swap(v) for k, v in listing.items()}, None


def wrong_trial(call, listing):
    """What is wrong with the free week on Apple's side in the US, or None. The app shows it only when Apple has it, and the store
    text, the notes and the website promise it, so a missing or ending one would go out unseen (iPhone visit, Dec 25). Only reads."""
    today = time.strftime("%Y-%m-%d")
    lasting = lambda o: (o.get("offerMode") == "FREE_TRIAL" and o.get("duration") == listing["yearly"]["trial"] and o.get("numberOfPeriods") == 1
                         and (o.get("startDate") or "") <= today and not o.get("endDate"))
    seen = set()
    try:
        for x in call("GET", f"/v1/subscriptionGroups/{listing['subscriptionGroupId']}/subscriptions?limit=50")["data"]:
            yearly = x["attributes"].get("productId") == listing["yearly"]["productId"]
            if not yearly and x["id"] != listing["subscriptionId"]:
                continue
            seen.add(yearly)
            offers = [o["attributes"] for o in call("GET", f"/v1/subscriptions/{x['id']}/introductoryOffers?filter[territory]=USA&limit=50")["data"]]
            free = [o for o in offers if o.get("offerMode") == "FREE_TRIAL" and (o.get("endDate") or "9999") >= today]
            print(f"US free trial on Apple's side, {'yearly' if yearly else 'monthly'}:", free or "none")
            if not yearly and free:
                return "the monthly plan has a free trial at Apple, and our texts say it has none"
            if yearly:
                if not any(lasting(o) for o in free):
                    return "the yearly plan has no lasting 1-week free trial at Apple in the US, and our texts promise it"
                trial_countries(call, x["id"], lasting)
    except SystemExit:
        raise
    except Exception as e:
        return f"the free trial at Apple could not be read ({type(e).__name__})"
    return None if seen == {True, False} else "the free trial at Apple could not be read (a plan is not in the list)"


def trial_countries(call, sub, lasting):
    """Prints how many of the countries the yearly plan is sold in have the same free week. Information only: it never stops anything."""
    try:
        rows = call("GET", f"/v1/subscriptions/{sub}/introductoryOffers?limit=200&include=territory")["data"]
        have = {o["relationships"]["territory"]["data"]["id"] for o in rows if lasting(o["attributes"]) and (o["relationships"].get("territory") or {}).get("data")}
        av = call("GET", f"/v1/subscriptions/{sub}/subscriptionAvailability")["data"]["id"]
        sold = {t["id"] for t in call("GET", f"/v1/subscriptionAvailabilities/{av}/availableTerritories?limit=200")["data"]}
        print(f"The same free week in the {len(sold - {'USA'})} other countries it is sold in: {len(have & sold - {'USA'})}. Without it:", ", ".join(sorted(sold - have)) or "none")
    except Exception as e:
        print(f"The free week in other countries could not be read ({type(e).__name__})")


def plans_to_send(call, listing):
    """The group and the two plans that Apple has not approved yet: {name: ids of its open versions}."""
    group, out = listing["subscriptionGroupId"], {}
    places = {"the subscription group": f"/v1/subscriptionGroups/{group}/versions?limit=50"}
    for x in call("GET", f"/v1/subscriptionGroups/{group}/subscriptions?limit=50")["data"]:
        if x["id"] == listing["subscriptionId"]:
            places["Pro Monthly"] = f"/v1/subscriptions/{x['id']}/versions?limit=50"
        elif x["attributes"].get("productId") == listing["yearly"]["productId"]:
            places["Pro Yearly"] = f"/v1/subscriptions/{x['id']}/versions?limit=50"
    for name in ("the subscription group", "Pro Monthly", "Pro Yearly"):
        vs = call("GET", places[name])["data"] if name in places else []
        still = {v["id"] for v in vs if v["attributes"]["state"] not in ("APPROVED", "REPLACED_WITH_NEW_VERSION")}
        if still or not vs:
            out[name] = still
    return out


def sent_ids(call, rs):
    """Ids of the app version, plans and group inside one review submission, and its items."""
    items = call("GET", f"/v1/reviewSubmissions/{rs['id']}/items?include=appStoreVersion,subscriptionVersion,subscriptionGroupVersion&limit=50")["data"]
    items = [i for i in items if i.get("attributes", {}).get("state") != "REMOVED"]
    return {(v.get("data") or {}).get("id") for i in items for v in i.get("relationships", {}).values()} - {None}, items


def state_of(v):
    a = v["attributes"]
    return a.get("appVersionState") or a.get("appStoreState")


def run(call, listing, mode, bundle, put, sleep=time.sleep, ask_again=None, put_review=None):
    """Returns the list of things still missing. `call` is the signed App Store Connect client."""
    assert mode in ("check", "fill", "submit"), f"unknown MODE {mode}"
    app = next(a for a in call("GET", f"/v1/apps?filter[bundleId]={bundle}")["data"] if a["attributes"]["bundleId"] == bundle)
    APP = app["id"]
    vers = call("GET", f"/v1/apps/{APP}/appStoreVersions?filter[platform]=IOS&limit=10")["data"]
    print("MODE:", mode, "| versions:", [(v["attributes"]["versionString"], state_of(v)) for v in vers])
    first = next((v for v in vers if v["attributes"]["versionString"] == "1.0"), None)
    ver = next((v for v in vers if v["attributes"]["versionString"] == VERSION), None)
    missing = []
    # The rejected 1.0 page becomes 1.1.0. After fill it is the only version, named 1.1.0.
    redo = first if first and not ver and state_of(first) == "REJECTED" else None
    never_out = not any(state_of(v) in RELEASED or state_of(v) == "REPLACED_WITH_NEW_VERSION" for v in vers)
    texts = tuple(k for k in TEXTS if not (never_out and k == "whatsNew"))
    if redo:
        print("The rejected 1.0 page will be used for", VERSION)
    elif not first and ver:
        pass  # already turned into 1.1.0
    elif not first or state_of(first) not in RELEASED:
        missing.append(f"version 1.0 is not released yet ({first and state_of(first)})")
    if ver and state_of(ver) not in EDITABLE:
        missing.append(f"version {VERSION} can't be edited ({state_of(ver)})")
    if mode != "check" and missing:
        sys.exit("STOPPED, nothing changed: " + "; ".join(missing))

    if mode != "check" and (not BUILD.isdigit() or int(BUILD) < FIRST_FIXED):
        sys.exit(f"STOPPED, nothing changed: build '{BUILD}' has not got the fixes Apple asked for; set BUILD to the new one")
    builds = call("GET", f"/v1/builds?filter[app]={APP}&filter[preReleaseVersion.version]={VERSION}&filter[version]={BUILD}&limit=5")["data"]
    build = next((b for b in builds if b["attributes"]["processingState"] == "VALID" and not b["attributes"].get("expired")), None)
    if not build:
        missing.append(f"build {BUILD} is not ready to use")
        if mode != "check":
            sys.exit(f"STOPPED, nothing changed: build {BUILD} is not ready to use")

    listing, wrong_price = with_prices(call, listing)
    if wrong_price:
        missing.append(wrong_price)
        if mode != "check":
            sys.exit("STOPPED, nothing changed: " + wrong_price)
    no_trial = wrong_trial(call, listing)
    if no_trial:
        missing.append(no_trial)
        if mode != "check":
            sys.exit("STOPPED, nothing changed: " + no_trial)

    if mode == "fill" and redo:
        ver = call("PATCH", f"/v1/appStoreVersions/{redo['id']}", {"data": {"type": "appStoreVersions", "id": redo["id"],
              "attributes": {"versionString": VERSION, "releaseType": "MANUAL"}}})["data"]
        print("OK   the rejected page is now", VERSION)
    if mode == "fill" and not ver:
        ver = call("POST", "/v1/appStoreVersions", {"data": {"type": "appStoreVersions",
              "attributes": {"platform": "IOS", "versionString": VERSION, "releaseType": "MANUAL", "copyright": listing["copyright"]},
              "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}})["data"]
        print("OK   version page created")
    if not ver:
        missing.append(f"version {VERSION} page (made by MODE=fill)")
        return missing
    VER = ver["id"]
    loc = next((l for l in call("GET", f"/v1/appStoreVersions/{VER}/appStoreVersionLocalizations")["data"]
                if l["attributes"]["locale"] == listing["locale"]), None)
    infos = call("GET", f"/v1/apps/{APP}/appInfos")["data"]
    info = next((i for i in infos if (i["attributes"].get("state") or i["attributes"].get("appStoreState")) in EDITABLE), None)

    if mode == "fill":
        if not loc or not info:
            sys.exit("STOPPED: Apple made no editable page for " + VERSION)
        call("PATCH", f"/v1/appStoreVersions/{VER}", {"data": {"type": "appStoreVersions", "id": VER,
             "attributes": {"releaseType": "MANUAL", "copyright": listing["copyright"]}}})
        call("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"],
             "attributes": {k: listing[k] for k in texts}}})
        il = next(l for l in call("GET", f"/v1/appInfos/{info['id']}/appInfoLocalizations")["data"] if l["attributes"]["locale"] == listing["locale"])
        call("PATCH", f"/v1/appInfoLocalizations/{il['id']}", {"data": {"type": "appInfoLocalizations", "id": il["id"],
             "attributes": {k: listing[k] for k in ("name", "subtitle", "privacyPolicyUrl")}}})
        print("OK   texts and What's New")
        for kind, i, new in old_named(call, listing["subscriptionGroupId"]):
            # Apple may refuse text changes while a plan is "Ready for Review". Then nothing else stops, and the
            # check below keeps it on the missing list, so it can't be sent by mistake.
            try:
                call("PATCH", f"/v1/{kind}/{i}", {"data": {"type": kind, "id": i, "attributes": new}})
                print("OK   subscription text:", new)
            except Exception as e:
                print("REFUSED by Apple, subscription text:", new, "|", str(e)[:300])
        for i, name, note in old_review_info(call, listing):
            # The picture only follows a note Apple accepted: the old one is deleted first, and must not be lost.
            try:
                if put_review:
                    call("PATCH", f"/v1/subscriptions/{i}", {"data": {"type": "subscriptions", "id": i, "attributes": {"reviewNote": note}}})
                    put_review(call, i, REVIEW_SHOT)
                    print("OK   reviewer note and picture:", name)
            except Exception as e:
                print("REFUSED by Apple, reviewer note or picture:", name, "|", str(e)[:300])
        call("PATCH", f"/v1/appStoreVersions/{VER}/relationships/build", {"data": {"type": "builds", "id": build["id"]}})
        print("OK   build", BUILD)
        ar = call("GET", f"/v1/appInfos/{info['id']}/ageRatingDeclaration")["data"]
        ans = {k: False for k in AGE_NO if k in ar["attributes"] and ar["attributes"][k] is None}
        if ar["attributes"].get("ageRatingOverrideV2") != AGE_MIN:
            ans["ageRatingOverrideV2"] = AGE_MIN
        if ans:
            call("PATCH", f"/v1/ageRatingDeclarations/{ar['id']}", {"data": {"type": "ageRatingDeclarations", "id": ar["id"], "attributes": ans}})
        print("OK   age rating:", f"set {ans}" if ans else "nothing new to answer")
        sets = call("GET", f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets")["data"]
        s = next((x for x in sets if x["attributes"]["screenshotDisplayType"] == "APP_IPHONE_67"), None)
        if s:
            for old in call("GET", f"/v1/appScreenshotSets/{s['id']}/appScreenshots")["data"]:
                call("DELETE", f"/v1/appScreenshots/{old['id']}")
        else:
            s = call("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": "APP_IPHONE_67"},
                 "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"]}}}}})["data"]
        for f in sorted(x for x in os.listdir(SHOTS) if x.endswith(".png")):
            put(call, s["id"], os.path.join(SHOTS, f))
        sleep(20)
        print("OK   pictures sent")
        loc = next(l for l in call("GET", f"/v1/appStoreVersions/{VER}/appStoreVersionLocalizations")["data"] if l["attributes"]["locale"] == listing["locale"])

    # Review sign-in: the account from 1.0 stays, with its password. Only the notes change.
    det = call("GET", f"/v1/appStoreVersions/{VER}/appStoreReviewDetail", ok=(200, 404)).get("data")
    if mode == "fill" and det:
        det = call("PATCH", f"/v1/appStoreReviewDetails/{det['id']}", {"data": {"type": "appStoreReviewDetails", "id": det["id"],
                   "attributes": {"notes": listing["reviewNotesDemo"]}}})["data"]
        print("OK   review notes")

    # What is really on the page now.
    la = loc["attributes"] if loc else {}
    missing += [f"text: {k}" for k in texts if (la.get(k) or "").strip() != listing[k].strip()]
    a = det["attributes"] if det else {}
    if not (a.get("demoAccountRequired") and a.get("demoAccountName") and a.get("demoAccountPassword")):
        missing.append("reviewer sign-in: did not carry over from 1.0; it needs the account and password on the page")
    if a.get("notes") != listing["reviewNotesDemo"]:
        missing.append("review notes")
    got = call("GET", f"/v1/appStoreVersions/{VER}/build", ok=(200, 404)).get("data")
    if not got or not build or got["id"] != build["id"]:
        missing.append(f"build {BUILD} on the page")
    sets = call("GET", f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets")["data"] if loc else []
    s = next((x for x in sets if x["attributes"]["screenshotDisplayType"] == "APP_IPHONE_67"), None)
    shots = call("GET", f"/v1/appScreenshotSets/{s['id']}/appScreenshots")["data"] if s else []
    want = sorted(hashlib.md5(open(os.path.join(SHOTS, f), "rb").read()).hexdigest() for f in os.listdir(SHOTS) if f.endswith(".png"))
    ok = sorted(x["attributes"].get("sourceFileChecksum") or "" for x in shots
                if (x["attributes"].get("assetDeliveryState") or {}).get("state") == "COMPLETE")
    if ok != want:
        missing.append(f"pictures: {len(ok)} finished on the page, {len(want)} wanted")
    if info:
        il = next((l for l in call("GET", f"/v1/appInfos/{info['id']}/appInfoLocalizations")["data"] if l["attributes"]["locale"] == listing["locale"]), None)
        ia = il["attributes"] if il else {}
        missing += [f"app {k}: Apple has '{ia.get(k)}'" for k in ("name", "subtitle", "privacyPolicyUrl") if ia.get(k) != listing[k]]
        age = call("GET", f"/v1/appInfos/{info['id']}/ageRatingDeclaration")["data"]["attributes"]
        blank = [k for k, v in age.items() if v is None and k not in AGE_OPTIONAL]
        if blank:
            missing.append(f"age rating answers: {blank}")
        if age.get("ageRatingOverrideV2") != AGE_MIN:
            missing.append(f"age rating: not raised to 18+ (Apple has {age.get('ageRatingOverrideV2')})")
    else:
        missing.append("app information page that can be edited (name and age rating not checked)")
    now = next((v for v in call("GET", f"/v1/apps/{APP}/appStoreVersions?filter[platform]=IOS&limit=10")["data"] if v["id"] == VER), ver)
    if now["attributes"].get("releaseType") != "MANUAL":
        missing.append(f"manual release: Apple has {now['attributes'].get('releaseType')}, so an approval could publish by itself")

    missing += [f"old name in a subscription text: {new}" for _, _, new in old_named(call, listing["subscriptionGroupId"])]
    missing += [f"old reviewer note or picture on {name}" for _, name, _ in old_review_info(call, listing)]

    # Apple wants a first subscription and its group in the same submission as the app version. Its API guide says to do
    # that on the website, so this never adds a plan: it refuses until the group and both plans are in the submission.
    plans = plans_to_send(call, listing)
    subs = call("GET", f"/v1/reviewSubmissions?filter[app]={APP}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW,UNRESOLVED_ISSUES")["data"] or []
    lacks = lambda ids: [n for n, versions in plans.items() if not versions & ids]
    rs = min(subs, key=lambda x: len(lacks(sent_ids(call, x)[0])), default=None)
    out = lacks(sent_ids(call, rs)[0] if rs else set())
    if out:
        missing.append(f"in the review submission: {', '.join(out)}. Add on the website: version page > In-App Purchases and Subscriptions, then Add for Review")

    if mode == "submit":
        if missing:
            sys.exit("NOT SENT, still missing: " + "; ".join(missing))
        # The reviewer must meet the AI question themselves: clears that account's saved answer, keeps its password.
        if not ask_again or not ask_again():
            sys.exit("NOT SENT: the reviewer account's AI answer could not be cleared (is the new server live?)")
        print("OK   reviewer account will be asked about AI")
        rs = rs or call("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"},
                        "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}})["data"]
        ids, items = sent_ids(call, rs)
        for it in items:  # sent again after a rejection: say it is fixed, never remove anything
            if it.get("attributes", {}).get("state") == "REJECTED":
                call("PATCH", f"/v1/reviewSubmissionItems/{it['id']}", {"data": {"type": "reviewSubmissionItems", "id": it["id"], "attributes": {"resolved": True}}})
        if VER not in ids:
            call("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {
                 "reviewSubmission": {"data": {"type": "reviewSubmissions", "id": rs["id"]}},
                 "appStoreVersion": {"data": {"type": "appStoreVersions", "id": VER}}}}})
        ids, _ = sent_ids(call, rs)  # read again: the last look before it goes
        if VER not in ids or lacks(ids):
            sys.exit("NOT SENT: Apple's submission does not hold the app version" + "".join(" and " + n for n in lacks(ids)))
        call("PATCH", f"/v1/reviewSubmissions/{rs['id']}", {"data": {"type": "reviewSubmissions", "id": rs["id"], "attributes": {"submitted": True}}})
        print("SENT to App Review:", VERSION, "build", BUILD)
    return missing


def main():
    import requests
    # The signed client from push-listing.py, without running any of its listing steps.
    src = open(os.path.join(HERE, "push-listing.py")).read()
    ns = {"__file__": os.path.join(HERE, "push-listing.py")}
    exec(compile(src.split('app = call("GET"')[0], "push-listing-head", "exec"), ns)

    def put(call, sid, path):
        data = open(path, "rb").read()
        res = call("POST", "/v1/appScreenshots", {"data": {"type": "appScreenshots", "attributes": {"fileName": os.path.basename(path), "fileSize": len(data)},
              "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": sid}}}}})["data"]
        for op in res["attributes"]["uploadOperations"]:
            r = requests.request(op["method"], op["url"], data=data[op["offset"]:op["offset"] + op["length"]],
                                 headers={h["name"]: h["value"] for h in op["requestHeaders"]}, timeout=120)
            r.raise_for_status()
        call("PATCH", f"/v1/appScreenshots/{res['id']}", {"data": {"type": "appScreenshots", "id": res["id"],
             "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})

    def put_review(call, sub, path):
        old = call("GET", f"/v1/subscriptions/{sub}/appStoreReviewScreenshot", ok=(200, 404)).get("data")
        if old:
            call("DELETE", f"/v1/subscriptionAppStoreReviewScreenshots/{old['id']}")
        data = open(path, "rb").read()
        res = call("POST", "/v1/subscriptionAppStoreReviewScreenshots", {"data": {"type": "subscriptionAppStoreReviewScreenshots",
              "attributes": {"fileName": os.path.basename(path), "fileSize": len(data)},
              "relationships": {"subscription": {"data": {"type": "subscriptions", "id": sub}}}}})["data"]
        for op in res["attributes"]["uploadOperations"]:
            r = requests.request(op["method"], op["url"], data=data[op["offset"]:op["offset"] + op["length"]],
                                 headers={h["name"]: h["value"] for h in op["requestHeaders"]}, timeout=120)
            r.raise_for_status()
        call("PATCH", f"/v1/subscriptionAppStoreReviewScreenshots/{res['id']}", {"data": {"type": "subscriptionAppStoreReviewScreenshots", "id": res["id"],
             "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})

    def ask_again():
        base = os.environ.get("SATELY_API_ORIGIN", "https://sately.vercel.app").rstrip("/")
        r = ns["S"].post(base + "/api/admin/review-account", json={"ask_ai_again": True}, headers={"Authorization": f"Bearer {ns['token']()}"}, timeout=60)
        return r.ok and r.json().get("askAiAgain") is True  # an older server says OK but clears nothing

    listing = json.load(open(os.path.join(HERE, "listing-1.1.0.json")))
    missing = run(ns["call"], listing, os.environ.get("MODE", "check").strip() or "check", ns["BUNDLE"], put, ask_again=ask_again, put_review=put_review)
    print("\n===== Goodserving 1.1.0 =====\n" + ("\n".join("MISSING  " + m for m in missing) or "Everything Apple's API can show is ready."))
    print("By hand on the website: App Privacy (the full list is in the send card file) and the country list.")


if __name__ == "__main__":
    main()
