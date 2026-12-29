"""Google Safe Browsing se link check. Sirf links Google ko jate hain, poora message nahi."""
import os, json, urllib.request
from urllib.parse import urlparse
from checks import _URL_RE

KEY = os.getenv("SAFE_BROWSING_KEY", "").strip()
REASON = "Google ki khatarnaak links wali list mein hai"


def _full(u):
    u = u.rstrip(".,;:!?)")
    return u if "://" in u else "http://" + u


def enrich(pairs):
    """pairs = [(text, links)]. Khatarnaak link mile to links mein risk high kar deta hai."""
    if not KEY:
        return
    found = [({_full(m.group(0)) for m in _URL_RE.finditer(t)}, l) for t, l in pairs]
    urls = sorted(set().union(*[u for u, _ in found]))[:500] if found else []
    if not urls:
        return
    body = {"client": {"clientId": "spamshield", "clientVersion": "1.0"},
            "threatInfo": {"threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
                           "platformTypes": ["ANY_PLATFORM"], "threatEntryTypes": ["URL"],
                           "threatEntries": [{"url": u} for u in urls]}}
    try:
        req = urllib.request.Request("https://safebrowsing.googleapis.com/v4/threatMatches:find?key=" + KEY,
                                     json.dumps(body).encode(), {"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=3) as r:
            bad = {m["threat"]["url"] for m in json.load(r).get("matches", [])}
    except Exception as e:
        print("Safe Browsing error:", type(e).__name__)
        return
    for mine, links in found:
        for u in mine & bad:
            host = urlparse(u).hostname or u
            item = next((i for i in links["items"] if i["host"] == host), None)
            if not item:
                item = {"url": u[:80], "host": host, "level": "high", "reasons": []}
                links["items"].insert(0, item)
            item["level"] = "high"
            item["reasons"].insert(0, REASON)
            links["risk"] = "high"
