"""Extra checks for SpamShield: unsupported-script detection and link inspection.
No model, no data, no network needed."""
import re

# ---------- 1) Script detection ----------
_ARABIC = re.compile(r"[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]")
_DEVANAGARI = re.compile(r"[\u0900-\u097F]")
_LATIN = re.compile(r"[A-Za-z]")


def detect_script(text: str):
    """Model sirf English + Roman Urdu (Latin script) janta hai."""
    ar = len(_ARABIC.findall(text))
    dv = len(_DEVANAGARI.findall(text))
    la = len(_LATIN.findall(text))
    other = ar + dv
    if other == 0 or other / (other + la) < 0.3:
        return {"unsupported": False, "script": None}
    return {"unsupported": True, "script": "Urdu/Arabic script" if ar >= dv else "Hindi (Devanagari) script"}


# ---------- 2) Link checker ----------
_SHORTENERS = {"bit.ly", "t.co", "is.gd", "rb.gy", "cutt.ly", "ow.ly", "goo.gl", "tinyurl.com",
               "shorturl.at", "tiny.cc", "buff.ly", "t.ly", "s.id", "lnkd.in"}
_RISKY_TLDS = {"xyz", "top", "click", "icu", "site", "online", "live", "buzz", "cfd", "sbs", "shop",
               "vip", "work", "link", "tk", "ml", "ga", "cf", "gq", "fun", "win", "bid", "rest", "monster", "club"}
# Official domains (apni zaroorat ke mutabiq check/izafa karo)
_BRANDS = {
    "jazzcash": {"jazzcash.com.pk"}, "jazz": {"jazz.com.pk", "jazzcash.com.pk"},
    "easypaisa": {"easypaisa.com.pk"}, "telenor": {"telenor.com.pk"},
    "ufone": {"ufone.com"}, "zong": {"zong.com.pk"}, "ptcl": {"ptcl.com.pk"},
    "nadra": {"nadra.gov.pk"}, "fbr": {"fbr.gov.pk"},
    "ubl": {"ubl.com.pk"}, "hbl": {"hbl.com"}, "mcb": {"mcb.com.pk"},
    "meezan": {"meezanbank.com"}, "alfalah": {"bankalfalah.com"},
    "sadapay": {"sadapay.pk"}, "nayapay": {"nayapay.com"},
}
_SLD = {"com", "gov", "org", "net", "edu", "co", "ac"}
_TLDS = ("com|net|org|info|biz|pk|xyz|top|click|icu|site|online|live|buzz|cfd|sbs|shop|vip|work|"
         "link|app|page|io|cc|tk|ml|ga|cf|gq|fun|win|bid|rest|monster|club|store|tech")
_SHORT_ALT = "|".join(re.escape(s) for s in sorted(_SHORTENERS, key=len, reverse=True))
_URL_RE = re.compile(
    r"(?:https?://|www\.)[^\s<>\"']+"
    r"|\b(?:%s)(?:/[^\s<>\"']*)?"
    r"|\b(?:[a-z0-9-]+\.)+(?:%s)\b(?:/[^\s<>\"']*)?" % (_SHORT_ALT, _TLDS),
    re.I,
)


def _host(url: str):
    u = re.sub(r"^[a-z]+://", "", url, flags=re.I)
    u = re.split(r"[/?#]", u, 1)[0]
    at = "@" in u
    u = u.split("@")[-1].split(":")[0].lower().strip(".")
    return u, at


def _registered(host: str):
    p = host.split(".")
    if len(p) >= 3 and p[-2] in _SLD and len(p[-1]) == 2:
        return ".".join(p[-3:])
    return ".".join(p[-2:])


def _brand_hit(host: str):
    tokens = [t for t in re.split(r"[^a-z0-9]+", host) if t]
    reg = _registered(host)
    for brand, official in _BRANDS.items():
        hit = any(t == brand or (len(brand) >= 5 and t.startswith(brand)) for t in tokens)
        if hit and reg not in official:
            return brand
    return None


def analyze_links(text: str):
    seen, items = set(), []
    for m in _URL_RE.finditer(text):
        url = m.group(0).rstrip(".,;:!?)\"'")
        host, at = _host(url)
        if not host or "." not in host or host in seen:
            continue
        seen.add(host)
        reasons, level = [], "none"
        reg = _registered(host)
        if reg in _SHORTENERS or host in _SHORTENERS:
            reasons.append("URL shortener hides the real destination"); level = "medium"
        brand = _brand_hit(host)
        if brand:
            reasons.append(f"Mentions '{brand}' but is not an official {brand} domain"); level = "high"
        if re.fullmatch(r"\d{1,3}(\.\d{1,3}){3}", host):
            reasons.append("Uses a raw IP address"); level = "high"
        if host.split(".")[-1] in _RISKY_TLDS:
            reasons.append(f"Risky domain ending .{host.split('.')[-1]}")
            level = "high" if level == "high" else "medium"
        if "xn--" in host:
            reasons.append("Disguised (punycode) domain"); level = "high"
        if at:
            reasons.append("Contains '@' to hide the real host"); level = "high"
        if host.count("-") >= 3:
            reasons.append("Unusually many hyphens"); level = "medium" if level == "none" else level
        items.append({"url": url[:80], "host": host, "level": level, "reasons": reasons})
    risk = "high" if any(i["level"] == "high" for i in items) else \
           "medium" if any(i["level"] == "medium" for i in items) else "none"
    return {"count": len(items), "risk": risk, "items": [i for i in items if i["reasons"]][:5]}
