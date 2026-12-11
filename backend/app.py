"""MindCare local API. No database persistence; request bodies are never logged here."""
import json
import os
import random
import re
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from care_finder import build_care_guidance, search_nearby_care
from explainability import (
    THEME_BY_KEY,
    build_personalized_suggestions,
    explain_linear_model,
    extract_student_stressor_themes,
)
from research_metrics import load_research_metrics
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
    re.compile(r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$"),
]
cors_env = os.environ.get("MINDCARE_CORS_ORIGINS", "").strip()
allowed_origins = [o.strip() for o in cors_env.split(",") if o.strip()] if cors_env else default_origins
CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

MODEL_PATH = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "model.joblib"
METRICS_PATH = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "metrics.json"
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
    re.compile(r"\b(?:focus|focusing|concentrate|concentrating|concentration)\b", re.IGNORECASE),
    re.compile(r"\b(?:workload|workloads|studying|studies|exams?|deadlines?|assignments?|burnout|burned out)\b", re.IGNORECASE),
    re.compile(r"\b(?:sleeping\s+less(?:\s+than\s+usual)?|trouble\s+sleeping|sleep|sleeping|sleepless|insomnia)\b", re.IGNORECASE),
    re.compile(r"\b(?:anxious|anxiety|worried|worry|panic)\b", re.IGNORECASE),
    re.compile(r"\b(?:sad|low|hopeless|empty|down)\b", re.IGNORECASE),
    re.compile(r"\b(?:tired|exhausted|fatigue|drained)\b", re.IGNORECASE),
    re.compile(r"\b(?:lonely|alone|disconnected|isolated)\b", re.IGNORECASE),
)

THEME_DEFINITIONS = (
    {
        "key": "overwhelm",
        "title": "Stress & feeling overwhelmed",
        "summary": "Your reflection mentions pressure or feeling overloaded, which often makes everyday tasks feel heavier.",
        "pattern": re.compile(r"\b(?:overwhelm(?:ed|ing)?|stress(?:ed|ful)?|burnout|burned out|anxious|anxiety|worried|worry|panic)\b", re.IGNORECASE),
    },
    {
        "key": "focus_workload",
        "title": "Workload & concentration",
        "summary": "You noted demands like workload or studies alongside trouble focusing—mental fatigue commonly reduces attention span.",
        "pattern": re.compile(r"\b(?:difficult|hard|trouble|struggling)\s+(?:to\s+)?(?:focus|concentrate)\b|\b(?:focus(?:ing)?|concentrat(?:e|ing|ion)|workload|workloads|studying|studies|exams?|deadlines?|assignments?)\b", re.IGNORECASE),
    },
    {
        "key": "sleep_rest",
        "title": "Sleep & recovery",
        "summary": "You mentioned changes in sleep or exhaustion. Reduced sleep directly affects mood regulation, memory, and focus.",
        "pattern": re.compile(r"\b(?:sleeping\s+less(?:\s+than\s+usual)?|trouble\s+sleeping|sleep(?:ing)?|sleepless|insomnia|tired|exhausted|fatigue|drained)\b", re.IGNORECASE),
    },
    {
        "key": "mood_energy",
        "title": "Low mood & emotional weight",
        "summary": "Your words touch on feeling low or emotionally drained, which can make even small routines take extra effort.",
        "pattern": re.compile(r"\b(?:sad|low|hopeless|empty|down)\b", re.IGNORECASE),
    },
    {
        "key": "connection",
        "title": "Connection & support",
        "summary": "You mentioned feeling disconnected or alone. Reaching out to one trusted person can ease that weight.",
        "pattern": re.compile(r"\b(?:lonely|alone|disconnected|isolated)\b", re.IGNORECASE),
    },
)

EDUCATIONAL_CONDITIONS = {
    "burnout": {
        "name": "Chronic Stress & Burnout",
        "overlap": "Ongoing workload or academic pressure, feeling mentally exhausted, and struggling to concentrate.",
        "note": "Common when demands stay high for too long without enough recovery time.",
    },
    "anxiety": {
        "name": "Anxiety-Related Conditions (e.g., Generalized Anxiety)",
        "overlap": "Persistent worry, feeling on edge or overwhelmed, trouble focusing, and difficulty winding down to sleep.",
        "note": "Anxiety often shows up physically through restlessness, tension, and disrupted sleep.",
    },
    "adjustment": {
        "name": "Adjustment Difficulties",
        "overlap": "Heightened stress, poor sleep, or feeling overwhelmed in response to a major workload shift, exam period, or life transition.",
        "note": "Usually tied to an identifiable stressor and improves with support and coping strategies.",
    },
    "sleep": {
        "name": "Sleep Deprivation or Insomnia",
        "overlap": "Sleeping less than usual, non-restorative rest, daytime brain fog, irritability, and low focus.",
        "note": "Poor sleep can both trigger and amplify daytime stress and concentration difficulties.",
    },
    "mood": {
        "name": "Depressive Episodes / Persistent Low Mood",
        "overlap": "Ongoing fatigue, changes in sleep patterns, difficulty concentrating, and feeling low or disconnected.",
        "note": "Clinicians typically look at whether these patterns last two weeks or more across daily life.",
    },
}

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
        for match in pattern.finditer(reflection):
            start, end = match.span()
            overlaps = any(start < old_end and end > old_start for old_start, old_end in used_spans)
            if not overlaps:
                used_spans.append((start, end))
                matches.append(match.group(0).strip())
            if len(matches) >= 8:
                return matches
    return matches


def _extract_themes(reflection):
    """Group matched reflection phrases into supportive plain-language themes."""
    if not reflection:
        return []
    themes = []
    for item in THEME_DEFINITIONS:
        seen = []
        seen_lower = set()
        for match in item["pattern"].finditer(reflection):
            phrase = match.group(0).strip()
            lowered = phrase.lower()
            if lowered not in seen_lower:
                seen_lower.add(lowered)
                seen.append(phrase)
        if seen:
            themes.append({
                "key": item["key"],
                "title": item["title"],
                "summary": item["summary"],
                "matched_phrases": seen[:4],
            })
    return themes


def _build_suggestions(signal_key, theme_keys):
    """Return practical, theme-aware suggestions paired with MindCare routes."""
    suggestions = []

    if "overwhelm" in theme_keys or signal_key in ("stress_related", "supportive_follow_up"):
        suggestions.append({
            "category": "Right now (2 mins)",
            "title": "Slow your nervous system with paced breathing",
            "description": (
                "Try 4-4-4-4 paced breathing or longer exhales (in for 4 seconds, out for 6) "
                "to settle physical tension before tackling anything else."
            ),
            "route": "/toolkit",
        })

    if "focus_workload" in theme_keys:
        suggestions.append({
            "category": "Workload & focus",
            "title": "Shrink the task list to one 20-minute block",
            "description": (
                "When workload feels heavy, pick just one small study or work deliverable, silence "
                "non-essential notifications for 20 minutes, and give yourself a 5-minute break."
            ),
            "route": "/planner",
        })

    if "sleep_rest" in theme_keys:
        suggestions.append({
            "category": "Sleep & recovery",
            "title": "Protect a 30-minute screen-free wind-down",
            "description": (
                "Sleeping less than usual compounds focus and stress. Aim for a consistent bedtime, "
                "dim screens 30 minutes before bed, and jot down tomorrow's tasks so your mind can rest."
            ),
            "route": "/planner",
        })

    if "mood_energy" in theme_keys:
        suggestions.append({
            "category": "Gentle pacing",
            "title": "Lower the bar to one manageable step today",
            "description": (
                "On low-energy days, prioritize basic nourishment—water, a light meal, or stepping "
                "outside for 5 minutes—without judging yourself for doing less."
            ),
            "route": "/planner",
        })

    if "connection" in theme_keys or signal_key == "supportive_follow_up":
        suggestions.append({
            "category": "Human support",
            "title": "Check in with someone you trust or a counselor",
            "description": (
                "Sharing even a brief message with a friend, family member, mentor, or campus "
                "counseling service can reduce the feeling of carrying everything alone."
            ),
            "route": "/support",
        })

    # Always include grounding/journaling/support fallbacks so every reflection gets 4-5 rich steps.
    fallback_pool = [
        {
            "category": "Grounding",
            "title": "Use the 5-4-3-2-1 sensory reset",
            "description": "Notice five things you see and four you feel to pull attention out of racing thoughts.",
            "route": "/toolkit",
        },
        {
            "category": "Self-reflection",
            "title": "Track patterns in your Mood Journal",
            "description": "Log how sleep, workload, and mood interact over a few days so you can spot what helps.",
            "route": "/journal",
        },
        {
            "category": "Support options",
            "title": "Explore professional & campus support",
            "description": "View trusted helplines (Tele-MANAS 14416) and guidance on talking with a professional.",
            "route": "/support",
        },
    ]

    existing_titles = {item["title"] for item in suggestions}
    for fallback in fallback_pool:
        if len(suggestions) >= 5:
            break
        if fallback["title"] not in existing_titles:
            suggestions.append(fallback)
            existing_titles.add(fallback["title"])

    return suggestions[:5]


def _build_educational_context(signal_key, theme_keys):
    """Return strictly non-diagnostic educational context on overlapping conditions."""
    ordered_keys = []
    if "focus_workload" in theme_keys or "overwhelm" in theme_keys or signal_key in ("stress_related", "supportive_follow_up"):
        ordered_keys.extend(["burnout", "anxiety", "adjustment"])
    if "sleep_rest" in theme_keys:
        ordered_keys.append("sleep")
    if "mood_energy" in theme_keys or signal_key == "supportive_follow_up":
        ordered_keys.append("mood")

    for fallback_key in ("burnout", "anxiety", "sleep", "mood"):
        if fallback_key not in ordered_keys:
            ordered_keys.append(fallback_key)

    selected_conditions = [EDUCATIONAL_CONDITIONS[key] for key in ordered_keys[:4]]

    if signal_key in ("stress_related", "supportive_follow_up"):
        intro = (
            "Experiences like feeling overwhelmed, sleeping less, and struggling to concentrate are "
            "very common during demanding study or work periods and do not automatically mean you have "
            "a mental illness. However, if these patterns persist, clinicians sometimes evaluate for "
            "conditions that share similar symptoms:"
        )
    else:
        intro = (
            "MindCare's text model only looks at surface word patterns and cannot tell whether someone "
            "is experiencing a mental-health condition. For general awareness, ongoing changes in sleep, "
            "focus, worry, or mood can overlap with several treatable conditions:"
        )

    return {
        "heading": "Understanding related experiences (Educational info — not a diagnosis)",
        "intro": intro,
        "associated_conditions": selected_conditions,
        "when_to_seek_help": [
            "These feelings last for more than two weeks without easing up.",
            "Sleep disruption or poor concentration starts interfering with classes, work, or daily care.",
            "You notice persistent hopelessness, panic, or feeling unable to cope.",
        ],
    }


SIGNAL_PROFILES = {
    "stress_related": {
        "key": "stress_related",
        "title": "Stress-related language signal",
        "description": (
            "Your reflection includes themes commonly seen when someone is carrying heavy pressure—such "
            "as feeling stretched thin, mentally fatigued, or finding it hard to switch off. "
            "In plain terms, the model flagged stress-like wording in the text; it is a reflection aid, "
            "not a medical judgment about you."
        ),
        "model_note": (
            "Powered by an offline TF-IDF + LinearSVC classifier trained on public Reddit stress/non-stress "
            "posts (Dreaddit corpus). It compares word and character patterns, not your full life context."
        ),
    },
    "dataset_normal": {
        "key": "dataset_normal",
        "title": 'Matched the dataset\'s "normal" text category',
        "description": (
            'The model assigned this reflection to the "normal" category in its research dataset. '
            "That describes a surface text pattern, not a wellbeing assessment. Model errors are possible, "
            "and this result does not rule out distress."
        ),
        "model_note": (
            "Trained on public social-media text. Short, calm, or matter-of-fact writing can be labelled "
            '"normal" even when someone is genuinely struggling.'
        ),
    },
    "no_clear_stress_signal": {
        "key": "no_clear_stress_signal",
        "title": "No clear stress-related pattern detected",
        "description": (
            "The model did not pick up a strong stress-related pattern in how this reflection is worded. "
            "Because language models can miss subtle feelings or calm phrasing, this never means you "
            "should dismiss what you are going through."
        ),
        "model_note": (
            "Powered by an offline TF-IDF + LinearSVC classifier trained on public Reddit posts. "
            "Always trust your lived experience over a text score."
        ),
    },
    "supportive_follow_up": {
        "key": "supportive_follow_up",
        "title": "Language patterns that may warrant additional support",
        "description": (
            "The model associated this text with a broad distress-related category in its training data. "
            "While automated text models make mistakes and cannot assess your wellbeing, it may help to "
            "check in with someone you trust or a qualified professional."
        ),
        "model_note": (
            "MindCare intentionally hides raw research class names and does not use this model as a "
            "diagnosis or crisis detector."
        ),
    },
    "general_reflection": {
        "key": "general_reflection",
        "title": "Your reflection has been analysed",
        "description": (
            "The research model returned a category that MindCare does not translate into a specific "
            "wellbeing signal. No conclusion about your wellbeing should be drawn from it."
        ),
        "model_note": "Research prototype output for self-reflection only.",
    },
}


def _build_language_signal(raw_label, reflection=""):
    """Convert training labels into broad, empathetic, non-diagnostic feedback."""
    label = str(raw_label).strip().lower().replace("-", "_")

    if label in STRESS_LABELS:
        profile_key = "stress_related"
    elif label == "normal":
        profile_key = "dataset_normal"
    elif label in LOW_SIGNAL_LABELS:
        profile_key = "no_clear_stress_signal"
    elif label in DISTRESS_LABELS:
        # Do not expose dataset labels such as depression, anxiety, or suicidal as diagnoses.
        profile_key = "supportive_follow_up"
    else:
        profile_key = "general_reflection"

    signal = dict(SIGNAL_PROFILES[profile_key])
    themes = _extract_themes(reflection)
    theme_keys = {item["key"] for item in themes}

    return {
        "signal": signal,
        "themes": themes,
        "suggestions": _build_suggestions(profile_key, theme_keys),
        "educational_context": _build_educational_context(profile_key, theme_keys),
        "disclaimer": DISCLAIMER,
    }


@app.after_request
def prevent_language_signal_response_caching(response):
    if request.path in ("/api/language-signal", "/api/nearby-care", "/api/stressor-suggestions"):
        response.headers["Cache-Control"] = "no-store, private"
        response.headers["Pragma"] = "no-cache"
    return response


@app.get("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "mindcare-api",
        "model_ready": MODEL_PATH.exists(),
        "metrics_ready": METRICS_PATH.exists(),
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
        result = _build_language_signal(prediction, reflection)
        model_explanation = explain_linear_model(model, reflection)
        stressor_themes = extract_student_stressor_themes(reflection)
    except Exception:
        # Avoid returning the raw class or logging any submitted reflection text.
        return jsonify({"error": "The language analysis could not be completed."}), 500

    result.update({
        "model_ready": True,
        "reflection": reflection,
        "language_cues": _extract_language_cues(reflection),
        "model_explanation": model_explanation,
        "stressor_themes": stressor_themes,
        "analysis_separation": {
            "ml_source": "Trained TF-IDF + LinearSVC classifier (dataset label & coefficient attributions)",
            "rule_source": "Deterministic regex keyword/phrase matcher for student stressor themes",
        },
    })
    return jsonify(result), 200


@app.post("/api/stressor-suggestions")
def stressor_suggestions():
    """Return non-clinical wellness suggestions tailored to user-confirmed stressor themes."""
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 415
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    confirmed = payload.get("confirmed_themes")
    if not isinstance(confirmed, list) or not all(isinstance(item, str) for item in confirmed):
        return jsonify({"error": "confirmed_themes must be a list of theme keys"}), 400

    valid_keys = []
    seen = set()
    for key in confirmed:
        if key in THEME_BY_KEY and key not in seen:
            seen.add(key)
            valid_keys.append(key)

    signal_key = payload.get("signal_key")
    if signal_key is not None and not isinstance(signal_key, str):
        signal_key = None

    care_concerns = []
    for key in valid_keys:
        concern = THEME_BY_KEY[key]["care_concern_key"]
        if concern not in care_concerns:
            care_concerns.append(concern)

    return jsonify({
        "confirmed_themes": valid_keys,
        "care_concerns": care_concerns,
        "suggestions": build_personalized_suggestions(valid_keys, signal_key=signal_key),
        "source": "rule_based_user_confirmed",
        "notice": (
            "Suggestions correspond to the themes you confirmed. They are self-reflection steps "
            "and do not imply causation or clinical diagnosis."
        ),
    }), 200


@app.get("/api/research-metrics")
def research_metrics():
    """Expose saved ML evaluation metrics and live pipeline metadata for Research Lab."""
    model = _load_research_model()
    try:
        payload = load_research_metrics(METRICS_PATH, model=model)
    except FileNotFoundError:
        return jsonify({
            "code": "metrics_not_ready",
            "error": "Saved evaluation metrics (ml/artifacts/metrics.json) were not found.",
            "metrics_ready": False,
            "model_ready": model is not None,
        }), 503
    except (ValueError, json.JSONDecodeError):
        return jsonify({
            "code": "metrics_invalid",
            "error": "Saved evaluation metrics could not be parsed.",
            "metrics_ready": False,
            "model_ready": model is not None,
        }), 500
    return jsonify(payload), 200


@app.post("/api/care-guidance")
def care_guidance():
    """Return specialist matching and visit-prep questions for selected concerns."""
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 415
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400
    concerns = payload.get("concerns")
    if concerns is not None and not isinstance(concerns, list):
        return jsonify({"error": "concerns must be a list of strings"}), 400
    return jsonify(build_care_guidance(concerns)), 200


@app.post("/api/nearby-care")
def nearby_care():
    """Look up nearby psychiatric/counseling clinics without storing location."""
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 415
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    concerns = payload.get("concerns")
    if concerns is not None and not isinstance(concerns, list):
        return jsonify({"error": "concerns must be a list of strings"}), 400

    try:
        radius_m = int(payload.get("radius_m", 10000))
        result = search_nearby_care(
            query=payload.get("query"),
            lat=payload.get("lat"),
            lon=payload.get("lon"),
            care_type=payload.get("care_type", "all"),
            concerns=concerns,
            radius_m=radius_m,
        )
    except (TypeError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400

    return jsonify(result), 200


@app.errorhandler(413)
def payload_too_large(_error):
    return jsonify({"error": "Request body is too large"}), 413


if __name__ == "__main__":
    host = os.environ.get("MINDCARE_HOST", "0.0.0.0")
    port = int(os.environ.get("MINDCARE_PORT", "5001"))
    app.run(host=host, port=port, debug=True)
