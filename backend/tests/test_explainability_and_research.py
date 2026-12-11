import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as app_module
from explainability import explain_linear_model, extract_student_stressor_themes


@pytest.fixture
def client():
    app_module.app.config.update(TESTING=True)
    return app_module.app.test_client()


def test_real_model_loads_as_tfidf_feature_union_and_linear_svc():
    model = app_module._load_research_model()
    assert model is not None
    assert "features" in model.named_steps
    assert "clf" in model.named_steps
    clf = model.named_steps["clf"]
    assert list(clf.classes_) == ["non_stress", "stress"]
    assert not hasattr(clf, "predict_proba")


def test_explain_linear_model_matches_decision_score_and_orientation():
    model = app_module._load_research_model()
    assert model is not None

    text = (
        "I have three assignment deadlines and final exams next week, "
        "I am sleeping less than usual, and I am struggling to concentrate."
    )
    explanation = explain_linear_model(model, text)
    assert explanation["supported"] is True
    assert explanation["classifier"] == "LinearSVC"
    assert explanation["supports_probabilities"] is False
    assert explanation["class_orientation"]["positive_class"] == "stress"
    assert explanation["class_orientation"]["negative_class"] == "non_stress"

    # Additive decomposition: word_subtotal + char_subtotal + intercept == decision_score
    reconstructed = (
        explanation["word_subtotal"]
        + explanation["char_subtotal"]
        + explanation["intercept"]
    )
    assert abs(reconstructed - explanation["decision_score"]) < 0.005

    for item in explanation["positive_word_contributions"]:
        assert item["contribution"] > 0
        assert item["direction"] == "stress"
    for item in explanation["negative_word_contributions"]:
        assert item["contribution"] < 0
        assert item["direction"] == "non_stress"


def test_explain_linear_model_handles_non_linear_mock_safely():
    class OpaqueModel:
        def predict(self, texts):
            return ["stress"]

    explanation = explain_linear_model(OpaqueModel(), "Sample text")
    assert explanation["supported"] is False
    assert explanation["supports_probabilities"] is False
    assert explanation["positive_word_contributions"] == []


def test_language_signal_endpoint_valid_stress_and_non_stress_predictions(client):
    stress_res = client.post(
        "/api/language-signal",
        json={
            "text": (
                "I feel completely overwhelmed by exam deadlines and assignments, "
                "I am exhausted and cannot sleep properly at all."
            ),
            "consent": True,
        },
    )
    assert stress_res.status_code == 200
    stress_body = stress_res.get_json()
    assert stress_body["model_ready"] is True
    assert stress_body["model_explanation"]["supported"] is True
    assert stress_body["model_explanation"]["supports_probabilities"] is False
    assert stress_body["model_explanation"]["predicted_class"] in ("stress", "non_stress")
    assert stress_body["analysis_separation"]["ml_source"]
    assert stress_body["analysis_separation"]["rule_source"]

    calm_res = client.post(
        "/api/language-signal",
        json={
            "text": (
                "Met my classmate after lecture for tea, walked home in nice weather, "
                "and read a chapter of a novel before dinner."
            ),
            "consent": True,
        },
    )
    assert calm_res.status_code == 200
    calm_body = calm_res.get_json()
    assert calm_body["model_explanation"]["predicted_class"] in ("stress", "non_stress")
    assert calm_body["model_explanation"]["decision_score"] < stress_body["model_explanation"]["decision_score"]


def test_language_signal_rejects_empty_and_invalid_inputs(client):
    empty_res = client.post("/api/language-signal", json={"text": "   ", "consent": True})
    assert empty_res.status_code == 400
    assert "non-empty" in empty_res.get_json()["error"]

    non_string_res = client.post("/api/language-signal", json={"text": 12345, "consent": True})
    assert non_string_res.status_code == 400

    bad_json_res = client.post("/api/language-signal", data="not json", content_type="text/plain")
    assert bad_json_res.status_code == 415


def test_stressor_themes_extraction_and_confirmation_endpoint(client):
    text = (
        "My assignment deadlines and final exams are piling up, I am worried about "
        "internship placements, sleeping less, struggling to concentrate, feeling lonely, and anxious."
    )
    extracted = extract_student_stressor_themes(text)
    detected_keys = {item["key"] for item in extracted if item["detected"]}
    assert detected_keys == {
        "academic_workload",
        "exam_pressure",
        "career_uncertainty",
        "sleep_difficulties",
        "concentration_difficulties",
        "social_pressure",
        "personal_concerns",
    }
    assert all(item["source"] == "rule_based" for item in extracted)

    res = client.post(
        "/api/stressor-suggestions",
        json={"confirmed_themes": ["exam_pressure", "career_uncertainty", "unknown_ignored"]},
    )
    assert res.status_code == 200
    assert res.headers["Cache-Control"] == "no-store, private"
    body = res.get_json()
    assert body["confirmed_themes"] == ["exam_pressure", "career_uncertainty"]
    assert "focus_workload" in body["care_concerns"]
    assert "overwhelm" in body["care_concerns"]
    assert len(body["suggestions"]) >= 3

    bad_res = client.post("/api/stressor-suggestions", json={"confirmed_themes": "exam_pressure"})
    assert bad_res.status_code == 400


def test_research_metrics_endpoint_returns_saved_metrics_and_architecture(client):
    res = client.get("/api/research-metrics")
    assert res.status_code == 200
    body = res.get_json()

    saved = json.loads(app_module.METRICS_PATH.read_text(encoding="utf-8"))
    assert body["metrics_ready"] is True
    assert body["model_ready"] is True
    assert body["performance"]["accuracy"] == saved["accuracy"]
    assert body["performance"]["macro_f1"] == saved["macro_f1"]
    assert body["performance"]["weighted_f1"] == saved["weighted_f1"]
    assert body["confusion_matrix"] == saved["confusion_matrix"]
    assert body["top_terms_per_class"] == saved["top_terms_per_class"]
    assert body["experiment"]["train_file"] == "dreaddit-train.csv"
    assert body["model_architecture"]["classifier"]["type"] == "LinearSVC"
    assert body["model_architecture"]["classifier"]["supports_probabilities"] is False


def test_research_metrics_handles_missing_and_corrupt_artifact(client, monkeypatch, tmp_path):
    missing_path = tmp_path / "does_not_exist.json"
    monkeypatch.setattr(app_module, "METRICS_PATH", missing_path)
    missing_res = client.get("/api/research-metrics")
    assert missing_res.status_code == 503
    assert missing_res.get_json()["code"] == "metrics_not_ready"

    corrupt_path = tmp_path / "corrupt.json"
    corrupt_path.write_text("{invalid json", encoding="utf-8")
    monkeypatch.setattr(app_module, "METRICS_PATH", corrupt_path)
    corrupt_res = client.get("/api/research-metrics")
    assert corrupt_res.status_code == 500
    assert corrupt_res.get_json()["code"] == "metrics_invalid"
