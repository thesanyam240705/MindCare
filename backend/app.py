"""MindCare local API. No database persistence; request bodies are never logged here."""
import os
import random
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from screening import score_check_in

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024  # reject unexpectedly large JSON bodies

default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:19006",
]
cors_env = os.environ.get("MINDCARE_CORS_ORIGINS", "").strip()
allowed_origins = [o.strip() for o in cors_env.split(",") if o.strip()] if cors_env else default_origins
CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

MODEL_PATH = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "model.joblib"
_cached_model = None


def _load_research_model():
    """Lazily load trained multi-class or stress model artifact if present."""
    global _cached_model
    if _cached_model is not None:
        return _cached_model
    if not MODEL_PATH.exists():
        return None
    try:
        import joblib  # optional runtime dependency when ML artifact is present

        _cached_model = joblib.load(MODEL_PATH)
        return _cached_model
    except Exception:
        return None


@app.get("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "mindcare-api",
        "model_ready": MODEL_PATH.exists(),
    })


@app.post("/api/check-in")
def check_in():
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 415
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400
    try:
        result = score_check_in(payload.get("answers"))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    # Deliberately stateless: no database write, no text journal, no account required.
    return jsonify(result)


@app.get("/api/affirmation")
def affirmation():
    messages = [
        "I can take this one gentle step at a time.",
        "My feelings are valid, and I do not need to solve everything today.",
        "I am allowed to rest, reflect, and begin again.",
        "Small progress still counts, and I can choose one kind action for myself.",
        "I deserve care, patience, and the space to breathe.",
    ]
    return jsonify({"message": random.choice(messages)})


@app.post("/api/language-signal")
def language_signal():
    """Run locally trained research NLP classifier when available; never guesses without a model."""
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 415
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    text = str(payload.get("text", "")).strip()
    if not text:
        return jsonify({"error": "text must be a non-empty string"}), 400

    model = _load_research_model()
    if model is None:
        return jsonify({
            "error": "language_signal_not_configured",
            "model_ready": False,
            "message": "The research NLP model has not been trained and evaluated yet.",
            "notice": "Do not use a text classifier to diagnose a person or assess immediate danger.",
        }), 503

    prediction = str(model.predict([text])[0])
    probabilities = {}
    confidence = None
    if hasattr(model, "predict_proba") and hasattr(model, "classes_"):
        probs = model.predict_proba([text])[0]
        probabilities = {
            str(label): round(float(prob), 4)
            for label, prob in zip(model.classes_, probs)
        }
        confidence = round(float(max(probs)), 4)

    safety_flag = prediction.lower() in {"suicidal", "suicide", "self_harm", "self-harm"}
    return jsonify({
        "model_ready": True,
        "top_indicator": prediction,
        "confidence": confidence,
        "probabilities": probabilities,
        "safety_flag": safety_flag,
        "notice": (
            "Research NLP indicator from public dataset patterns only. "
            "It is not a clinical diagnosis or crisis assessment."
        ),
    })


@app.errorhandler(413)
def payload_too_large(_error):
    return jsonify({"error": "Request body is too large"}), 413


if __name__ == "__main__":
    host = os.environ.get("MINDCARE_HOST", "0.0.0.0")
    port = int(os.environ.get("MINDCARE_PORT", "5000"))
    app.run(host=host, port=port, debug=True)
