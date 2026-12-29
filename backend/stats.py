"""Sirf ginti: message ka text save NAHI hota, sirf spam/ham label aur waqt."""
import os, json, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

from fastapi import APIRouter, HTTPException

URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
KEY = os.getenv("SUPABASE_KEY", "").strip()
router = APIRouter()


def _call(path, data=None, headers=None, method=None):
    req = urllib.request.Request(URL + "/rest/v1/" + path, data=data, method=method,
                                 headers={"apikey": KEY, **(headers or {})})
    return urllib.request.urlopen(req, timeout=3)


def record(labels):
    """Fail ho jaye to bhi message check chalta rahe."""
    if not (URL and KEY and labels):
        return
    try:
        _call("checks", json.dumps([{"label": x} for x in labels]).encode("utf-8"),
              {"Content-Type": "application/json", "Prefer": "return=minimal"}).close()
    except Exception as e:
        print("Stats error:", e)


def _count(path):
    with _call(path, headers={"Prefer": "count=exact"}, method="HEAD") as r:
        return int(r.headers["Content-Range"].split("/")[-1])


@router.get("/stats")
def stats():
    if not (URL and KEY):
        raise HTTPException(status_code=503, detail="Database set nahi hai")
    try:
        total = _count("checks?select=id")
        spam = _count("checks?select=id&label=eq.spam")
        fixes = _count("feedback?select=id")
    except Exception as e:
        print("Stats error:", e)
        raise HTTPException(status_code=502, detail="Stats nahi mile")
    return {"total": total, "spam": spam, "ham": total - spam, "feedback": fixes}


@router.get("/stats/week")
def week():
    if not (URL and KEY):
        raise HTTPException(status_code=503, detail="Database set nahi hai")
    pk = timezone(timedelta(hours=5))
    today = datetime.now(pk).replace(hour=0, minute=0, second=0, microsecond=0)

    def day(n):
        a = today - timedelta(days=n)
        f = "checks?select=id&created_at=gte.%s&created_at=lt.%s&label=eq." % (
            quote(a.isoformat()), quote((a + timedelta(days=1)).isoformat()))
        return {"day": a.strftime("%d %b"), "spam": _count(f + "spam"), "ham": _count(f + "ham")}

    try:
        with ThreadPoolExecutor(7) as pool:
            return list(pool.map(day, range(6, -1, -1)))
    except Exception as e:
        print("Stats error:", e)
        raise HTTPException(status_code=502, detail="Stats nahi mile")
