#!/usr/bin/env python3
"""Adds Google Play downloads, Chrome Web Store numbers and the stores' "active devices" to an app's App Store numbers.

Reads the App Store JSON that app-downloads.py made on stdin and prints the same document with more parts, each only
when the app has that store (--package, --chrome-item; Armrest's ids are the defaults):

- stores.googlePlay: first-time installs from Google Play's bulk reports (Cloud Storage bucket pubsite_prod_<id>,
  stats/installs/installs_<package>_YYYYMM_country.csv, UTF-16), same shape as stores.appStore.
- stores.chromeWebStore: the extension's installs (Chrome Web Store API v2 queryMetrics, same shape as stores.appStore)
  and its weekly users: the API's "users-7d" when it can be read, else the rounded "N users" on the public store page.
  Chrome installs are not first-time downloads, so the page never adds them to the App Store and Google Play total.
- activeDevices.googlePlay: the newest "Active Device Installs" value (Google's count of devices with the app
  installed that were online in the 30 days before that date), with its date.
- activeDevices.appStore: the sum of "Unique Devices" in the newest MONTHLY (else WEEKLY) instance of Apple's
  "App Sessions Standard" analytics report: devices that opened the app in that month or week, counted only for
  people who share analytics with app developers. Never scaled up.

Counting rule for Google Play downloads: "Daily User Installs" (a user who installs the app while having it on none
of their other devices, which is what Google calls a user acquisition). Days and countries both come from the
_country.csv files, so they always add up to the total. Upgrades and installs on a user's second device are left out.

Each part fails on its own: if a store can't be read, the last good copy from the cache file is used (it keeps its
own date, so the page shows it as late or hides it), and with no copy the part is left out. The App Store part on
stdin is never changed. Keys come from an env file outside git (--env, default ~/private/armrest-stats/env:
ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH, PLAY_SA_PATH); they are read, never printed. Needs the `cryptography` package
(system python3 on ringbrio-prod-01) only to sign the logins.
"""
import argparse
import base64
import csv
import gzip
import io
import json
import os
import re
import socket
import sys
_gai = socket.getaddrinfo
socket.getaddrinfo = lambda h, p, f=0, *a, **k: _gai(h, p, socket.AF_INET, *a, **k)
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date, timedelta

PACKAGE = "com.aldoleka.armrest"
APPLE_ID = "6827177752"
BUCKET = "pubsite_prod_9194395920376619974"
CHROME_PUBLISHER = "8e687352-9d00-4021-91ff-ca115b935ca6"  # Lekasoft in the Chrome Web Store


def report_file(package, kind):
    return re.compile(r"^stats/installs/installs_" + re.escape(package) + r"_(\d{6})_" + kind + r"\.csv$")
DOWNLOADS_COLUMN = "Daily User Installs"
ACTIVE_COLUMN = "Active Device Installs"
SESSIONS_REPORT = "App Sessions Standard"


def log(*parts):
    print("app-stats-extra:", *parts, file=sys.stderr)


# ---------- pure parts (tested in scripts/app-stats.test.mjs) ----------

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


def play_store(country_files, overview_files, package=PACKAGE):
    """country_files / overview_files: lists of raw CSV bytes. Returns (store or None, active or None)."""
    days, countries = Counter(), Counter()
    seen = set()
    for raw in country_files:
        for row in read_play_csv(raw):
            if (row.get("Package Name") or package) != package:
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


def google_token(sa_path, scope="https://www.googleapis.com/auth/devstorage.read_only"):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    with open(sa_path) as f:
        sa = json.load(f)
    now = int(time.time())
    head = b64(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
    claim = b64(json.dumps({"iss": sa["client_email"], "scope": scope,
                            "aud": sa["token_uri"], "iat": now, "exp": now + 1800}).encode())
    key = serialization.load_pem_private_key(sa["private_key"].encode(), None)
    signed = head + b"." + claim + b"." + b64(key.sign(head + b"." + claim, padding.PKCS1v15(), hashes.SHA256()))
    body = urllib.parse.urlencode({"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": signed.decode()})
    return json.loads(http(sa["token_uri"], data=body.encode()))["access_token"]


def fetch_play(env, package=PACKAGE):
    auth = {"Authorization": "Bearer " + google_token(env["PLAY_SA_PATH"])}
    base = "https://storage.googleapis.com/storage/v1/b/%s/o" % BUCKET
    names, page = [], None
    while True:
        q = {"prefix": "stats/installs/installs_%s_" % package, "maxResults": "1000"}
        if page:
            q["pageToken"] = page
        listing = json.loads(http(base + "?" + urllib.parse.urlencode(q), auth))
        names += [o["name"] for o in listing.get("items", [])]
        page = listing.get("nextPageToken")
        if not page:
            break
    get = lambda n: http(base + "/" + urllib.parse.quote(n, safe="") + "?alt=media", auth, timeout=60)
    country = [get(n) for n in sorted(names) if report_file(package, "country").match(n)]
    overview = [get(n) for n in sorted(names) if report_file(package, "overview").match(n)]
    if not country:
        raise RuntimeError("no country reports for %s in the bucket yet" % package)
    return play_store(country, overview, package)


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


# ---------- Chrome Web Store ----------

def chrome_page_users(html_text):
    """The public store page's "N users" (Google rounds it, e.g. "1,000+"). Returns (count, rounded) or None."""
    m = re.search(r"<span[^>]*>\s*(\d[\d,.]*)(\+?)\s*</span>\s*<span[^>]*>\s*users?\s*</span>", html_text)
    if not m:
        return None
    return int(re.sub(r"[,.]", "", m.group(1))), bool(m.group(2))


def metric_date(row):
    d = row.get("date") or {}
    try:
        return date(int(d["year"]), int(d["month"]), int(d["day"])).isoformat()
    except (KeyError, TypeError, ValueError):
        return None


def metric_value(row, name):
    for v in row.get("metricValues") or []:
        if v.get("metric") == name:
            return number(v.get("value"))
    return None


def chrome_store(day_rows, country_rows):
    """queryMetrics rows -> (installs in the usual store shape or None, newest users-7d or None)."""
    days, users = Counter(), None
    for row in day_rows:
        d = metric_date(row)
        if not d:
            continue
        days.setdefault(d, 0)
        n = metric_value(row, "installs")
        if n is not None:
            days[d] += n
        u = metric_value(row, "users-7d")
        if u is not None and (users is None or d >= users["date"]):
            users = {"count": u, "date": d}
    if not days:
        return None, users
    countries = Counter()
    for row in country_rows:
        code = ((row.get("dimensionValues") or [""])[0] or "").strip().upper()
        countries[code if re.fullmatch(r"[A-Z]{2}", code) and code != "ZZ" else "ZZ"] += metric_value(row, "installs") or 0
    total = sum(days.values())
    # The page refuses countries that don't add up to the total; whatever Google left without a country is "Unknown".
    if sum(countries.values()) > total:
        countries = Counter()
    if total - sum(countries.values()):
        countries["ZZ"] += total - sum(countries.values())
    through = max(days)
    end = date.fromisoformat(through)
    window = [(end - timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
    return {
        "firstDay": min((d for d, n in days.items() if n), default=None),
        "dataThrough": through,
        "total": total,
        "last30": sum(days.get(d, 0) for d in window),
        "days": [{"date": d, "count": days.get(d, 0)} for d in window],
        "countries": [{"code": c, "count": n} for c, n in sorted(countries.items(), key=lambda kv: (-kv[1], kv[0])) if n > 0],
    }, users


def google_oauth_token(client_path, token_path):
    with open(client_path) as f:
        cdata = json.load(f)
    cfg = cdata.get("installed") or cdata.get("web") or cdata
    with open(token_path) as f:
        tdata = json.load(f)
    body = urllib.parse.urlencode({
        "client_id": cfg["client_id"],
        "client_secret": cfg["client_secret"],
        "refresh_token": tdata["refresh_token"],
        "grant_type": "refresh_token",
    }).encode()
    return json.loads(http(cfg.get("token_uri", "https://oauth2.googleapis.com/token"), data=body))["access_token"]


def fetch_chrome_api(env, item, publisher=CHROME_PUBLISHER, first="2026-12-01"):
    base_dir = os.path.dirname(env["PLAY_SA_PATH"])
    cpath = env.get("CWS_OAUTH_CLIENT_PATH") or os.path.join(base_dir, "cws-oauth-client.json")
    tpath = env.get("CWS_OAUTH_TOKEN_PATH") or os.path.join(base_dir, "cws-oauth-token.json")
    if os.path.isfile(cpath) and os.path.isfile(tpath):
        tok = google_oauth_token(cpath, tpath)
    else:
        tok = google_token(env["PLAY_SA_PATH"], "https://www.googleapis.com/auth/chromewebstore.readonly")
    auth = {"Authorization": "Bearer " + tok}
    a, b = date.fromisoformat(first), date.today()
    base = [("timeSpec.firstDate.year", a.year), ("timeSpec.firstDate.month", a.month), ("timeSpec.firstDate.day", a.day),
            ("timeSpec.lastDate.year", b.year), ("timeSpec.lastDate.month", b.month), ("timeSpec.lastDate.day", b.day),
            ("pageSize", 1000)]
    url = "https://chromewebstore.googleapis.com/v2/publishers/%s/items/%s:queryMetrics?" % (publisher, item)

    def rows(metrics, dimension=None):
        out, page = [], None
        while True:
            q = base + [("metrics", m) for m in metrics]
            if dimension:
                q.append(("dimensions", dimension))
            if page:
                q.append(("pageToken", page))
            got = json.loads(http(url + urllib.parse.urlencode(q), auth))
            out += got.get("metricRows") or []
            page = got.get("nextPageToken")
            if not page or len(out) > 20000:
                return out

    # Count only real Chrome Web Store clicks ("from_webstore"); unfiltered "installs" includes "other" CRX scraper bots.
    webstore_rows = [
        r for r in rows(["installs"], "install-type")
        if (r.get("dimensionValues") or [""])[0] == "from_webstore"
    ]
    return chrome_store(webstore_rows + rows(["users-7d"]), [])


def fetch_chrome_page(item, tries=3):
    """The public page, over IPv4 (this server's IPv6 hangs to some Google hosts). Google sometimes serves a variant
    without the users line, so it is read up to three times."""
    import subprocess
    url = "https://chromewebstore.google.com/detail/%s?hl=en" % item
    for attempt in range(tries):
        page = subprocess.run(["curl", "-4", "-sL", "--max-time", "25", "-H", "Accept-Language: en",
                               "-A", "aldoleka.com app stats (once a day; hello@aldoleka.com)", url],
                              capture_output=True, timeout=40).stdout.decode("utf-8", "replace")
        found = chrome_page_users(page)
        if found:
            return {"count": found[0], "date": date.today().isoformat(), "rounded": found[1], "source": "page"}
        time.sleep(3)
    raise RuntimeError("no 'users' count on the store page")


def fetch_chrome(env, item, cached):
    """Installs and weekly users from the API; when the API can't be read, the page's users and the cached installs."""
    installs = (cached or {}).get("installs")
    try:
        installs, users = fetch_chrome_api(env, item)
        log("chrome web store api:", installs and installs["total"], "installs through", installs and installs["dataThrough"],
            "| weekly users", users and users["count"])
        if installs or users:
            return {"installs": installs, "users": dict(users, rounded=False, source="api") if users else (cached or {}).get("users")}
    except Exception as e:  # noqa: BLE001
        log("chrome web store api not read (%s: %s); reading the store page" % (type(e).__name__, str(e)[:160]))
    users = fetch_chrome_page(item)
    log("chrome web store page: users", users["count"], "+" if users["rounded"] else "")
    return {"installs": installs, "users": users}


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
    p.add_argument("--cache-name", default="extra", help="cache file name, one per app")
    p.add_argument("--apple-id", default=APPLE_ID)
    p.add_argument("--package", default=PACKAGE, help="Google Play package; empty = no Android app")
    p.add_argument("--chrome-item", default="", help="Chrome Web Store item id; empty = no extension")
    a = p.parse_args()
    doc = json.load(sys.stdin)
    os.makedirs(a.cache, mode=0o700, exist_ok=True)
    cache_file = os.path.join(a.cache, a.cache_name + ".json")
    try:
        with open(cache_file) as f:
            cache = json.load(f)
    except (OSError, ValueError):
        cache = {}
    env = read_env(a.env)

    if a.package:
        try:
            store, active = fetch_play(env, a.package)
            cache["googlePlay"], cache["googlePlayActive"] = store, active
            log("google play:", store and store["total"], "downloads through", store and store["dataThrough"],
                "| active devices", active and active["count"], active and active["date"])
        except Exception as e:  # noqa: BLE001 - one store's trouble must not stop the other
            log("google play not read (%s: %s); using the last good copy if any" % (type(e).__name__, str(e)[:200]))
    if a.chrome_item:
        try:
            cache["chrome"] = fetch_chrome(env, a.chrome_item, cache.get("chrome"))
        except Exception as e:  # noqa: BLE001
            log("chrome web store not read (%s: %s); using the last good copy if any" % (type(e).__name__, str(e)[:200]))
    try:
        cache["appStoreActive"] = fetch_apple(env, a.apple_id)
        log("app store active devices:", cache["appStoreActive"])
    except Exception as e:  # noqa: BLE001
        log("app store active devices not read (%s: %s); using the last good copy if any" % (type(e).__name__, str(e)[:200]))

    tmp = cache_file + ".tmp"
    with open(tmp, "w") as f:
        json.dump(cache, f)
    os.replace(tmp, cache_file)

    if a.package and cache.get("googlePlay"):
        doc["stores"]["googlePlay"] = cache["googlePlay"]
    chrome = cache.get("chrome") if a.chrome_item else None
    if chrome and (chrome.get("installs") or chrome.get("users")):
        doc["stores"]["chromeWebStore"] = {"installs": chrome.get("installs"), "users": chrome.get("users")}
    active = {k: v for k, v in (("appStore", cache.get("appStoreActive")),
                                ("googlePlay", cache.get("googlePlayActive") if a.package else None)) if v}
    if active:
        doc["activeDevices"] = active
    json.dump(doc, sys.stdout, separators=(",", ":"))
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
