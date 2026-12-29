import pytest
from fastapi.testclient import TestClient

from app import app  # root wali app.py, jo Vercel chalata hai

client = TestClient(app)


def test_health():
    assert client.get("/health").json() == {"status": "ok"}


def test_home_page():
    r = client.get("/")
    assert r.status_code == 200 and "SpamShield" in r.text


@pytest.mark.parametrize("text,label", [
    ("WINNER!! You have won a free prize. Call 0900 now to claim your cash reward!", "spam"),
    ("Hey, are we still meeting at the library after class tomorrow?", "ham"),
])
def test_predict(text, label):
    r = client.post("/predict", json={"text": text})
    assert r.status_code == 200
    assert r.json()["label"] == label


def test_empty_text_rejected():
    assert client.post("/predict", json={"text": "   "}).status_code == 400


def test_batch():
    r = client.post("/predict-batch", json={"texts": ["free prize now", "see you in class"]})
    assert r.status_code == 200 and r.json()["count"] == 2
