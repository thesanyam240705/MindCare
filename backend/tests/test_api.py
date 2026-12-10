import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import app, _build_language_signal


def test_normal_model_label_is_not_described_as_no_stress():
    result = _build_language_signal("normal")
    assert result["signal"]["key"] == "dataset_normal"
    assert '"normal" text category' in result["signal"]["title"]
    assert "not a wellbeing assessment" in result["signal"]["description"]


def test_health_endpoint():
    client = app.test_client()
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.get_json()
    assert body["status"] == "ok"
    assert body["service"] == "mindcare-api"
    assert "model_ready" in body


def test_affirmation_endpoint():
    client = app.test_client()
    res = client.get("/api/affirmation")
    assert res.status_code == 200
    assert isinstance(res.get_json().get("message"), str)


def test_language_signal_requires_text_and_model():
    client = app.test_client()
    missing_text = client.post("/api/language-signal", json={})
    assert missing_text.status_code == 400

    unconfigured = client.post(
    "/api/language-signal",
    json={
        "text": "Feeling stressed today.",
        "consent": True
    }
)
    # Returns 503 unless an evaluated ml/artifacts/model.joblib exists locally.
    assert unconfigured.status_code in (200, 503)
