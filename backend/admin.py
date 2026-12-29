"""Feedback review: sirf sahi ADMIN_PASSWORD walon ke liye."""
import os, json, time, hmac, urllib.request
from fastapi import APIRouter, Header, HTTPException, Response
from stats import URL, KEY

PASSWORD = os.getenv("ADMIN_PASSWORD", "")
router = APIRouter()


@router.get("/admin/feedback")
def admin_feedback(response: Response, x_admin_password: str = Header("")):
    if len(PASSWORD) < 12 or not (URL and KEY):
        raise HTTPException(503, "Admin set nahi hai (password kam az kam 12 huroof)")
    if not hmac.compare_digest(x_admin_password.encode(), PASSWORD.encode()):
        time.sleep(2)
        raise HTTPException(401, "Password ghalat hai")
    req = urllib.request.Request(
        URL + "/rest/v1/feedback?select=created_at,text,predicted,correct&order=created_at.desc&limit=1000",
        headers={"apikey": KEY})
    response.headers["Cache-Control"] = "no-store"
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.load(r)
