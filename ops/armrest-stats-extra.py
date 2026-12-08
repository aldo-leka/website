#!/usr/bin/env python3
"""Adds Google Play downloads and both stores' "active devices" to Armrest's App Store numbers.

Reads the App Store JSON that armrest-downloads.py made on stdin and prints the same document with two more parts:

- stores.googlePlay: first-time installs from Google Play's bulk reports (Cloud Storage bucket pubsite_prod_<id>,
  stats/installs/installs_<package>_YYYYMM_country.csv, UTF-16), same shape as stores.appStore.
- activeDevices.googlePlay: the newest "Active Device Installs" value (Google's count of devices with the app
  installed that were online in the 30 days before that date), with its date.
- activeDevices.appStore: the sum of "Unique Devices" in the newest MONTHLY (else WEEKLY) instance of Apple's
  "App Sessions Standard" analytics report: devices that opened Armrest in that month or week, counted only for
  people who share analytics with app developers. Never scaled up.

Counting rule for Google Play downloads: "Daily User Installs" (a user who installs the app while having it on none
of their other devices, which is what Google calls a user acquisition). Days and countries both come from the
_country.csv files, so they always add up to the total. Upgrades and installs on a user's second device are left out.

Each part fails on its own: if Google or Apple can't be read, the last good copy from the cache folder is used (it
keeps its own date, so the page shows it as late or hides it), and with no copy the part is left out. The App Store
part on stdin is never changed. Keys come from an env file outside git (--env, default
~/private/armrest-stats/env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH, PLAY_SA_PATH); they are read, never printed.
Needs the `cryptography` package (system python3 on ringbrio-prod-01) only to sign the two logins.
"""
import argparse
import base64
import csv
import gzip
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date, timedelta

PACKAGE = "com.aldoleka.armrest"
APPLE_ID = "6827177752"
BUCKET = "pubsite_prod_9194395920376619974"
COUNTRY_FILE = re.compile(r"^stats/installs/installs_" + re.escape(PACKAGE) + r"_(\d{6})_country\.csv$")
OVERVIEW_FILE = re.compile(r"^stats/installs/installs_" + re.escape(PACKAGE) + r"_(\d{6})_overview\.csv$")
DOWNLOADS_COLUMN = "Daily User Installs"
ACTIVE_COLUMN = "Active Device Installs"
SESSIONS_REPORT = "App Sessions Standard"


def log(*parts):
    print("armrest-stats-extra:", *parts, file=sys.stderr)


# ---------- pure parts (tested in scripts/armrest-stats.test.mjs) ----------

def number(value):
    try:
        return max(int(float(str(value).replace(",", "").strip() or 0)), 0)
    except ValueError:
        return 0


def read_play_csv(raw):
    """Google's bulk reports are UTF-16 with a BOM; older ones were UTF-8. Returns a list of dict rows."""
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        text = raw.decode("utf-16")
    else:
        text = raw.decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(text)))


def play_store(country_files, overview_files):
    """country_files / overview_files: lists of raw CSV bytes. Returns (store or None, active or None)."""
    days, countries = Counter(), Counter()
    seen = set()
    for raw in country_files:
        for row in read_play_csv(raw):
            if (row.get("Package Name") or PACKAGE) != PACKAGE:
                continue
            d = (row.get("Date") or "").strip()
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d):
                continue
            if DOWNLOADS_COLUMN not in row:
                raise ValueError("no '%s' column in Google's country report" % DOWNLOADS_COLUMN)
            seen.add(d)
            n = number(row.get(DOWNLOADS_COLUMN))
            code = (row.get("Country") or "").strip().upper()
            days[d] += n
            countries[code if re.fullmatch(r"[A-Z]{2}", code) and code != "ZZ" else "ZZ"] += n
    active = None
    for raw in overview_files:
        for row in read_play_csv(raw):
            d = (row.get("Date") or "").strip()
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) and row.get(ACTIVE_COLUMN, "").strip() != "":
                if active is None or d >= active["date"]:
                    active = {"count": number(row.get(ACTIVE_COLUMN)), "date": d}
    if not seen:
        return None, active
    through = max(seen)
    end = date.fromisoformat(through)
    window = [(end - timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
    store = {
        "firstDay": min((d for d, n in days.items() if n), default=None),
        "dataThrough": through,
        "total": sum(days.values()),
        "last30": sum(days.get(d, 0) for d in window),
        "days": [{"date": d, "count": days.get(d, 0)} for d in window],
        "countries": [{"code": c, "count": n} for c, n in sorted(countries.items(), key=lambda kv: (-kv[1], kv[0])) if n > 0],
    }
    return store, active


def apple_active(tsv_text, granularity, app_id=APPLE_ID):
    """Sum of 'Unique Devices' for the app in one App Sessions Standard instance (all its segments joined)."""
    total, first = 0, None
    for row in csv.DictReader(io.StringIO(tsv_text), delimiter="\t"):
        if (row.get("App Apple Identifier") or "").strip() != app_id:
            continue
        d = (row.get("Date") or "").strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) and (first is None or d < first):
            first = d
        total += number(row.get("Unique Devices"))
    if first is None:
        return None
    start = date.fromisoformat(first)
    if granularity == "MONTHLY":
        start = start.replace(day=1)
        end = (start.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
        period = "month"
    else:
        end, period = start + timedelta(days=6), "week"
    return {"count": total, "period": period, "start": start.isoformat(), "end": end.isoformat()}


# ---------- network parts ----------

def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=")


def http(url, headers=None, data=None, timeout=30):
    req = urllib.request.Request(url, data=data, headers=headers or {})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def google_token(sa_path):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    with open(sa_path) as f:
        sa = json.load(f)
    now = int(time.time())
    head = b64(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
    claim = b64(json.dumps({"iss": sa["client_email"], "scope": "https://www.googleapis.com/auth/devstorage.read_only",
                            "aud": sa["token_uri"], "iat": now, "exp": now + 1800}).encode())
    key = serialization.load_pem_private_key(sa["private_key"].encode(), None)
    signed = head + b"." + claim + b"." + b64(key.sign(head + b"." + claim, padding.PKCS1v15(), hashes.SHA256()))
    body = urllib.parse.urlencode({"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": signed.decode()})
    return json.loads(http(sa["token_uri"], data=body.encode()))["access_token"]


def fetch_play(env):
    auth = {"Authorization": "Bearer " + google_token(env["PLAY_SA_PATH"])}
    base = "https://storage.googleapis.com/storage/v1/b/%s/o" % BUCKET
    names, page = [], None
    while True:
        q = {"prefix": "stats/installs/installs_%s_" % PACKAGE, "maxResults": "1000"}
        if page:
            q["pageToken"] = page
        listing = json.loads(http(base + "?" + urllib.parse.urlencode(q), auth))
        names += [o["name"] for o in listing.get("items", [])]
        page = listing.get("nextPageToken")
        if not page:
            break
    get = lambda n: http(base + "/" + urllib.parse.quote(n, safe="") + "?alt=media", auth, timeout=60)
    country = [get(n) for n in sorted(names) if COUNTRY_FILE.match(n)]
    overview = [get(n) for n in sorted(names) if OVERVIEW_FILE.match(n)]
    if not country:
        raise RuntimeError("no country reports for %s in the bucket yet" % PACKAGE)
    return play_store(country, overview)


def apple_token(env):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
    with open(env["ASC_KEY_PATH"], "rb") as f:
        key = serialization.load_pem_private_key(f.read(), None)
    now = int(time.time())
    head = b64(json.dumps({"alg": "ES256", "kid": env["ASC_KEY_ID"], "typ": "JWT"}).encode())
    claim = b64(json.dumps({"iss": env["ASC_ISSUER_ID"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"}).encode())
    r, s = decode_dss_signature(key.sign(head + b"." + claim, ec.ECDSA(hashes.SHA256())))
    return (head + b"." + claim + b"." + b64(r.to_bytes(32, "big") + s.to_bytes(32, "big"))).decode()


def fetch_apple(env, app_id=APPLE_ID):
    auth = {"Authorization": "Bearer " + apple_token(env)}
    api = lambda p: json.loads(http(p if p.startswith("http") else "https://api.appstoreconnect.apple.com" + p, auth))
    requests = [r for r in api("/v1/apps/%s/analyticsReportRequests" % app_id)["data"] if r["attributes"]["accessType"] == "ONGOING"]
    if not requests:
        raise RuntimeError("no ONGOING analytics report request for app %s" % app_id)
    reports = api("/v1/analyticsReportRequests/%s/reports?limit=200" % requests[0]["id"])["data"]
    report = next((r for r in reports if r["attributes"]["name"] == SESSIONS_REPORT), None)
    if not report:
        raise RuntimeError("Apple has not listed '%s' yet" % SESSIONS_REPORT)
    for granularity in ("MONTHLY", "WEEKLY"):
        inst = api("/v1/analyticsReports/%s/instances?filter[granularity]=%s&limit=200" % (report["id"], granularity))["data"]
        if not inst:
            continue
        newest = max(inst, key=lambda i: i["attributes"]["processingDate"])
        # A monthly figure older than ~2 months is stale; the weekly one is fresher then.
        if granularity == "MONTHLY" and (date.today() - date.fromisoformat(newest["attributes"]["processingDate"])).days > 40:
            continue
        text = ""
        for seg in api("/v1/analyticsReportInstances/%s/segments" % newest["id"])["data"]:
            raw = http(seg["attributes"]["url"], timeout=60)
            text_part = gzip.decompress(raw).decode("utf-8-sig") if raw[:2] == b"\x1f\x8b" else raw.decode("utf-8-sig")
            text += text_part if not text else text_part.split("\n", 1)[-1]
        result = apple_active(text, granularity, app_id)
        if result:
            return result
    raise RuntimeError("Apple's first '%s' instance is not there yet" % SESSIONS_REPORT)


def read_env(path):
    env = {}
    with open(path) as f:
        for line in f:
            m = re.match(r"^([A-Z_]+)=(.*)$", line.strip())
            if m:
                env[m.group(1)] = m.group(2).strip().strip("'\"")
    return env


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--env", default=os.path.expanduser("~/private/armrest-stats/env"))
    p.add_argument("--cache", default=os.path.expanduser("~/.local/share/armrest-stats/cache"))
    a = p.parse_args()
    doc = json.load(sys.stdin)
    os.makedirs(a.cache, mode=0o700, exist_ok=True)
    cache_file = os.path.join(a.cache, "extra.json")
    try:
        with open(cache_file) as f:
            cache = json.load(f)
    except (OSError, ValueError):
        cache = {}
    env = read_env(a.env)

    try:
        store, active = fetch_play(env)
        cache["googlePlay"], cache["googlePlayActive"] = store, active
        log("google play:", store and store["total"], "downloads through", store and store["dataThrough"],
            "| active devices", active and active["count"], active and active["date"])
    except Exception as e:  # noqa: BLE001 - one store's trouble must not stop the other
        log("google play not read (%s: %s); using the last good copy if any" % (type(e).__name__, str(e)[:200]))
    try:
        cache["appStoreActive"] = fetch_apple(env)
        log("app store active devices:", cache["appStoreActive"])
    except Exception as e:  # noqa: BLE001
        log("app store active devices not read (%s: %s); using the last good copy if any" % (type(e).__name__, str(e)[:200]))

    tmp = cache_file + ".tmp"
    with open(tmp, "w") as f:
        json.dump(cache, f)
    os.replace(tmp, cache_file)

    if cache.get("googlePlay"):
        doc["stores"]["googlePlay"] = cache["googlePlay"]
    active = {k: v for k, v in (("appStore", cache.get("appStoreActive")), ("googlePlay", cache.get("googlePlayActive"))) if v}
    if active:
        doc["activeDevices"] = active
    json.dump(doc, sys.stdout, separators=(",", ":"))
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
