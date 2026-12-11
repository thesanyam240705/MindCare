import app as app_module


class FakeModel:
    def __init__(self, label):
        self.label = label

    def predict(self, texts):
        assert len(texts) == 1
        return [self.label]


def client():
    app_module.app.config.update(TESTING=True)
    return app_module.app.test_client()


def test_language_signal_requires_consent():
    response = client().post(
        "/api/language-signal",
        json={"text": "I feel overwhelmed", "consent": False},
    )
    assert response.status_code == 400
    assert "Consent" in response.get_json()["error"]


def test_language_signal_returns_non_diagnostic_stress_result(monkeypatch):
    monkeypatch.setattr(app_module, "_load_research_model", lambda: FakeModel("stress"))
    response = client().post(
        "/api/language-signal",
        json={
            "text": (
                "Lately I have felt overwhelmed by my workload and found it difficult to concentrate. "
                "I have been sleeping less than usual, so I'm trying to manage my stress and focus on my studies."
            ),
            "consent": True,
        },
    )
    payload = response.get_json()
    assert response.status_code == 200
    assert payload["signal"]["key"] == "stress_related"
    assert "diagnosis" in payload["disclaimer"]
    assert "overwhelmed" in payload["language_cues"]
    assert response.headers["Cache-Control"] == "no-store, private"

    theme_keys = {theme["key"] for theme in payload["themes"]}
    assert {"overwhelm", "focus_workload", "sleep_rest"} <= theme_keys
    assert len(payload["suggestions"]) >= 4
    assert any(item["route"] == "/planner" for item in payload["suggestions"])
    assert "not a diagnosis" in payload["educational_context"]["heading"].lower()
    assert len(payload["educational_context"]["associated_conditions"]) >= 3
    assert payload["educational_context"]["when_to_seek_help"]


def test_sensitive_training_label_is_not_returned_as_diagnosis(monkeypatch):
    monkeypatch.setattr(app_module, "_load_research_model", lambda: FakeModel("suicidal"))
    response = client().post(
        "/api/language-signal",
        json={"text": "A sample reflection", "consent": True},
    )
    payload = response.get_json()
    assert response.status_code == 200
    assert payload["signal"]["key"] == "supportive_follow_up"
    assert "suicidal" not in str(payload["signal"]).lower()
    assert "suicidal" not in str(payload["educational_context"]).lower()
    assert "confidence" not in payload
    assert "probabilities" not in payload


def test_missing_model_returns_not_ready(monkeypatch):
    monkeypatch.setattr(app_module, "_load_research_model", lambda: None)
    response = client().post(
        "/api/language-signal",
        json={"text": "I feel overwhelmed", "consent": True},
    )
    assert response.status_code == 503
    assert response.get_json()["code"] == "model_not_ready"


def test_payload_above_text_limit_is_rejected():
    response = client().post(
        "/api/language-signal",
        json={"text": "x" * (16 * 1024 + 1), "consent": True},
    )
    assert response.status_code == 413
