import sys
import urllib.error
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as app_module
import care_finder


def test_care_guidance_matches_sleep_and_workload_concerns():
    client = app_module.app.test_client()
    res = client.post(
        "/api/care-guidance",
        json={"concerns": ["sleep_rest", "focus_workload"]},
    )
    assert res.status_code == 200
    body = res.get_json()
    role_keys = [role["key"] for role in body["recommended_roles"]]
    assert "clinical_psychologist" in role_keys
    assert "physician_sleep" in role_keys
    assert len(body["visit_questions"]) >= 2
    assert any("14416" in item["action_label"] for item in body["public_pathways"])


def test_nearby_care_requires_location_or_query():
    client = app_module.app.test_client()
    res = client.post("/api/nearby-care", json={"concerns": ["overwhelm"]})
    assert res.status_code == 400
    assert "error" in res.get_json()


def test_nearby_care_returns_sorted_specialists_and_no_store_header(monkeypatch):
    def fake_fetch_json(url, data=None, timeout=7):
        if "nominatim" in url:
            return [{"lat": "12.9716", "lon": "77.5946", "display_name": "Bengaluru, Karnataka, India"}]
        return {
            "elements": [
                {
                    "type": "node",
                    "id": 1,
                    "lat": 12.9816,
                    "lon": 77.6046,
                    "tags": {"name": "City General Hospital", "amenity": "hospital"},
                },
                {
                    "type": "node",
                    "id": 2,
                    "lat": 12.9750,
                    "lon": 77.5980,
                    "tags": {
                        "name": "MindSpace Psychiatry Clinic",
                        "healthcare": "psychiatrist",
                        "addr:city": "Bengaluru",
                        "phone": "+91 80 1234 5678",
                    },
                },
            ]
        }

    monkeypatch.setattr(care_finder, "_fetch_json", fake_fetch_json)
    client = app_module.app.test_client()
    res = client.post(
        "/api/nearby-care",
        json={"query": "Bengaluru", "concerns": ["mood_energy", "sleep_rest"]},
    )
    assert res.status_code == 200
    assert res.headers["Cache-Control"] == "no-store, private"

    body = res.get_json()
    assert body["directory_status"] == "ok"
    assert body["places"][0]["name"] == "MindSpace Psychiatry Clinic"
    assert body["places"][0]["is_mental_health_specific"] is True
    assert body["places"][0]["phone"] == "+91 80 1234 5678"
    assert len(body["external_search_links"]) >= 3


def test_nearby_care_gracefully_handles_network_failure(monkeypatch):
    def fail_fetch(_url, data=None, timeout=7):
        raise urllib.error.URLError("offline")

    monkeypatch.setattr(care_finder, "_fetch_json", fail_fetch)
    client = app_module.app.test_client()
    res = client.post(
        "/api/nearby-care",
        json={"query": "Delhi", "concerns": ["anxiety"]},
    )
    assert res.status_code == 200
    body = res.get_json()
    assert body["directory_status"] == "geocode_unavailable"
    assert body["places"] == []
    assert len(body["external_search_links"]) >= 3
    assert len(body["recommended_roles"]) >= 1
