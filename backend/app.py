"""MindCare local API. No database persistence; request bodies are never logged here."""
import os
import random
import re
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from screening import score_check_in

app = Flask(__name__)
# A little headroom above 16 KB text to account for the JSON wrapper.
app.config["MAX_CONTENT_LENGTH"] = 20 * 1024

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
MAX_TEXT_BYTES = 16 * 1024

STRESS_LABELS = {"stress"}
LOW_SIGNAL_LABELS = {"non_stress", "non-stress", "no_stress"}
DISTRESS_LABELS = {
    "anxiety", "depression", "suicidal", "suicide", "suicidal ideation",
    "self_harm", "self-harm",
}

CUE_PATTERNS = (
    re.compile(r"\boverwhelm(?:ed|ing)?\b", re.IGNORECASE),
    re.compile(r"\b(?:stress|stressed|stressful)\b", re.IGNORECASE),
    re.compile(r"\b(?:difficult|hard|trouble|struggling)\s+(?:to\s+)?(?:focus|concentrate)\b", re.IGNORECASE),
    re.compile(r"\b(?:focus|focusing|concentrate|concentrating)\b", re.IGNORECASE),
    re.compile(r"\b(?:anxious|anxiety|worried|worry)\b", re.IGNORECASE),
    re.compile(r"\b(?:sad|low|hopeless|empty)\b", re.IGNORECASE),
    re.compile(r"\b(?:tired|exhausted|fatigue|sleep)\b", re.IGNORECASE),
    re.compile(r"\b(?:lonely|alone|disconnected)\b", re.IGNORECASE),
)

DISCLAIMER = (
    "This is a language-pattern signal from an academic research model. It is not a "
    "medical diagnosis, psychological assessment, or crisis detector. Model errors "
    "are possible, and a non-stress result does not rule out distress."
)


def _load_research_model():
    """Lazily load the trained research model when the artifact is present."""
    global _cached_model
    if _cached_model is not None:
        return _cached_model
    if not MODEL_PATH.exists():
        return None
    try:
        import joblib
        _cached_model = joblib.load(MODEL_PATH)
        return _cached_model
    except Exception:
        # Do not log user-submitted text or internals from the model loader.
        return None


def _extract_language_cues(reflection):
    """Return literal phrases from the submitted text, not inferred symptoms."""
    matches = []
    used_spans = []
    for pattern in CUE_PATTERNS:
        match = pattern.search(reflection)
        if match:
            start, end = match.span()
            overlaps = any(start < old_end and end > old_start for old_start, old_end in used_spans)
            if not overlaps:
                used_spans.append((start, end))
                matches.append(match.group(0).strip())
        if len(matches) >= 5:
            break
    return matches


def _build_language_signal(raw_label):
    """Convert training labels into broad user-facing language, not diagnoses."""
    label = str(raw_label).strip().lower().replace("-", "_")

    if label in STRESS_LABELS:
        signal = {
            "key": "stress_related",
            "title": "Stress-related language signal",
            "description": (
                "The model found language patterns similar to examples labelled as stress "
                "in its research training data. This describes the text pattern, not your mental-health status."
            ),
        }
        suggestions = [
            {"title": "Try a breathing exercise", "description": "Take a comfortable pause with a short breathing activity.", "route": "/toolkit"},
            {"title": "Write in your Mood Journal", "description": "Reflect on what has been taking up your energy recently.", "route": "/journal"},
        ]
    elif label == "normal":
        signal = {
            "key": "dataset_normal",
            "title": 'Matched the dataset\'s "normal" text category',
            "description": (
                "The model assigned this reflection to the \"normal\" category in its research dataset. "
                "That is a text label, not a wellbeing assessment. Model errors are possible, and this result "
                "does not rule out distress."
            ),
        }
        suggestions = [
            {"title": "Continue your personal reflection", "description": "Use the Mood Journal to note anything you would like to remember.", "route": "/journal"},
            {"title": "Explore the Calm Toolkit", "description": "Choose a breathing or grounding activity at your own pace.", "route": "/toolkit"},
        ]
    elif label in LOW_SIGNAL_LABELS:
        signal = {
            "key": "no_clear_stress_signal",
            "title": "No clear stress-related pattern detected",
            "description": (
                "The model did not identify a strong stress-related pattern in this text. "
                "This does not mean that everything is fine or that you are not experiencing distress."
            ),
        }
        suggestions = [
            {"title": "Continue your personal reflection", "description": "Use the Mood Journal to note anything you would like to remember.", "route": "/journal"},
            {"title": "Explore the Calm Toolkit", "description": "Choose a breathing or grounding activity at your own pace.", "route": "/toolkit"},
        ]
    elif label in DISTRESS_LABELS:
        # Do not expose dataset labels such as depression, anxiety, or suicidal as diagnoses.
        signal = {
            "key": "supportive_follow_up",
            "title": "Language patterns that may warrant additional support",
            "description": (
                "The model associated this text with a broad distress-related category in its "
                "training data. This can be wrong and cannot determine what you are experiencing. "
                "Consider speaking with someone you trust or a qualified professional."
            ),
        }
        suggestions = [
            {"title": "Find human support", "description": "Explore ways to connect with a trusted person or a qualified professional.", "route": "/support"},
            {"title": "Write down what would help", "description": "Use the Mood Journal to organise your thoughts, only if that feels useful.", "route": "/journal"},
        ]
    else:
        signal = {
            "key": "general_reflection",
            "title": "Your reflection has been analysed",
            "description": (
                "The research model returned a category that MindCare does not translate into a "
                "specific wellbeing signal. No conclusion about your wellbeing should be drawn from it."
            ),
        }
        suggestions = [
            {"title": "Explore the Calm Toolkit", "description": "Choose a gentle activity if you would find one useful.", "route": "/toolkit"},
            {"title": "Find support resources", "description": "See options for reaching out to a trusted person or professional.", "route": "/support"},
        ]

    return {"signal": signal, "suggestions": suggestions, "disclaimer": DISCLAIMER}


@app.after_request
def prevent_language_signal_response_caching(response):
    if request.path == "/api/language-signal":
        response.headers["Cache-Control"] = "no-store, private"
        response.headers["Pragma"] = "no-cache"
    return response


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
    """Run the offline classifier after explicit consent; never guess without a model."""
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 415

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    if payload.get("consent") is not True:
        return jsonify({"error": "Consent is required before language analysis."}), 400

    text = payload.get("text")
    if not isinstance(text, str) or not text.strip():
        return jsonify({"error": "text must be a non-empty string"}), 400

    reflection = text.strip()
    if len(reflection.encode("utf-8")) > MAX_TEXT_BYTES:
        return jsonify({"error": "The reflection must be no larger than 16 KB."}), 413

    model = _load_research_model()
    if model is None:
        return jsonify({
            "code": "model_not_ready",
            "error": "The research NLP model has not been trained and installed yet.",
            "model_ready": False,
        }), 503

    try:
        prediction = str(model.predict([reflection])[0])
        result = _build_language_signal(prediction)
    except Exception:
        # Avoid returning the raw class or logging any submitted reflection text.
        return jsonify({"error": "The language analysis could not be completed."}), 500

    result.update({
        "model_ready": True,
        "reflection": reflection,
        "language_cues": _extract_language_cues(reflection),
    })
    return jsonify(result), 200


@app.errorhandler(413)
def payload_too_large(_error):
    return jsonify({"error": "Request body is too large"}), 413


if __name__ == "__main__":
    host = os.environ.get("MINDCARE_HOST", "0.0.0.0")
    port = int(os.environ.get("MINDCARE_PORT", "5001"))
    app.run(host=host, port=port, debug=True)
