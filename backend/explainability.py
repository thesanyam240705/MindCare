"""Explainable linear-model attribution and rule-based student stressor themes.

This module enforces strict methodological transparency:
1. Model attributions are computed directly from the serialized scikit-learn
   pipeline's TF-IDF feature values and LinearSVC coefficients.
2. Stressor theme extraction is explicitly rule-based (regex phrase matching)
   and is returned separately from ML attributions.
3. No clinical diagnoses, probabilities (when unsupported), or fabricated weights
   are ever produced.
"""

from __future__ import annotations

import re
from typing import Any

import numpy as np

SENSITIVE_LABELS = {
    "anxiety",
    "depression",
    "suicidal",
    "suicide",
    "suicidal ideation",
    "self_harm",
    "self-harm",
}

STUDENT_STRESSOR_THEMES: tuple[dict[str, Any], ...] = (
    {
        "key": "academic_workload",
        "title": "Academic workload",
        "care_concern_key": "focus_workload",
        "description": "Heavy coursework, assignments, deadlines, or study demands you mentioned or selected.",
        "pattern": re.compile(
            r"\b(?:workloads?|assignments?|projects?|coursework|syllabus|classes|lectures?|labs?|"
            r"submissions?|deadlines?|overdue|studying|studies|homework|semester)\b",
            re.IGNORECASE,
        ),
    },
    {
        "key": "exam_pressure",
        "title": "Examination pressure",
        "care_concern_key": "focus_workload",
        "description": "Tests, exams, grades, or assessment timelines weighing on your routine.",
        "pattern": re.compile(
            r"\b(?:exams?|examinations?|tests?|midterms?|finals?|quiz(?:zes)?|viva|grades?|cgpa|gpa|"
            r"marks|results?|backlogs?|revision)\b",
            re.IGNORECASE,
        ),
    },
    {
        "key": "career_uncertainty",
        "title": "Career uncertainty",
        "care_concern_key": "overwhelm",
        "description": "Questions or pressure around internships, placements, interviews, or future plans.",
        "pattern": re.compile(
            r"\b(?:careers?|placements?|internships?|jobs?|interviews?|resumes?|cv|future|"
            r"unemployed|offers?|rejections?|graduat(?:e|ing|ion))\b",
            re.IGNORECASE,
        ),
    },
    {
        "key": "sleep_difficulties",
        "title": "Sleep difficulties",
        "care_concern_key": "sleep_rest",
        "description": "Shortened sleep, late nights, exhaustion, or non-restorative rest.",
        "pattern": re.compile(
            r"\b(?:sleeping\s+less(?:\s+than\s+usual)?|trouble\s+sleeping|hard\s+to\s+sleep|"
            r"sleep(?:ing)?|sleepless|insomnia|tired|exhausted|fatigue|drained|all[- ]nighter|restless)\b",
            re.IGNORECASE,
        ),
    },
    {
        "key": "concentration_difficulties",
        "title": "Concentration difficulties",
        "care_concern_key": "focus_workload",
        "description": "Difficulty staying focused, mental fatigue, or struggling to start tasks.",
        "pattern": re.compile(
            r"\b(?:difficult|hard|trouble|struggling)\s+(?:to\s+)?(?:focus|concentrate)\b|"
            r"\b(?:focus(?:ing)?|concentrat(?:e|ing|ion)|distract(?:ed|ion)|brain\s+fog|"
            r"attention|procrastinat(?:e|ing|ion)|unproductive)\b",
            re.IGNORECASE,
        ),
    },
    {
        "key": "social_pressure",
        "title": "Social pressure",
        "care_concern_key": "connection",
        "description": "Feeling disconnected, lonely, or navigating peer, family, or social expectations.",
        "pattern": re.compile(
            r"\b(?:lonely|alone|disconnected|isolated|peer\s+pressure|friends?|family\s+pressure|"
            r"expectations?|compar(?:e|ing|ison)|left\s+out|roommates?|relationships?)\b",
            re.IGNORECASE,
        ),
    },
    {
        "key": "personal_concerns",
        "title": "Personal concerns",
        "care_concern_key": "mood_energy",
        "description": "General overwhelm, worry, low mood, financial strain, or personal matters.",
        "pattern": re.compile(
            r"\b(?:overwhelm(?:ed|ing)?|stress(?:ed|ful)?|anxious|anxiety|worried|worry|panic|"
            r"sad|low|hopeless|empty|down|financial|money|homesick|personal)\b",
            re.IGNORECASE,
        ),
    },
)

THEME_BY_KEY = {item["key"]: item for item in STUDENT_STRESSOR_THEMES}


def _safe_display_label(raw_label: str) -> str:
    normalized = str(raw_label).strip().lower().replace("-", "_")
    if normalized in SENSITIVE_LABELS:
        return "supportive_follow_up"
    return str(raw_label).strip()


def _extract_feature_parts(pipeline: Any, text: str) -> tuple[Any, Any, list[tuple[str, str]], Any]:
    """Locate vectorizer, classifier, and feature-name metadata on a Pipeline."""
    if not hasattr(pipeline, "named_steps"):
        raise TypeError("Model does not expose pipeline named_steps.")

    steps = pipeline.named_steps
    clf = steps.get("clf")
    features = steps.get("features") or steps.get("tfidf") or steps.get("vectorizer")
    if clf is None or features is None:
        raise TypeError("Pipeline must contain vectorizer and classifier steps.")

    if not hasattr(clf, "coef_") or not hasattr(clf, "classes_"):
        raise TypeError("Classifier does not expose linear feature coefficients.")

    matrix = features.transform([text])

    # Build (source_kind, clean_term) lookup aligned with matrix columns.
    feature_meta: list[tuple[str, str]] = []
    if hasattr(features, "transformer_list"):
        for name, transformer in features.transformer_list:
            kind = "char" if "char" in name.lower() else "word"
            names = transformer.get_feature_names_out()
            for term in names:
                feature_meta.append((kind, str(term)))
    elif hasattr(features, "get_feature_names_out"):
        for raw_name in features.get_feature_names_out():
            text_name = str(raw_name)
            if "__" in text_name:
                prefix, term = text_name.split("__", 1)
                kind = "char" if "char" in prefix.lower() else "word"
            else:
                kind = "word"
                term = text_name
            feature_meta.append((kind, term))
    else:
        raise TypeError("Vectorizer does not expose get_feature_names_out().")

    if len(feature_meta) != matrix.shape[1]:
        raise ValueError("Feature name count does not match transformed vector width.")

    return matrix, clf, feature_meta, features


def explain_linear_model(model: Any, text: str, top_k: int = 8) -> dict[str, Any]:
    """Compute exact TF-IDF * LinearSVC coefficient feature attributions for a text."""
    try:
        matrix, clf, feature_meta, _features = _extract_feature_parts(model, text)
    except Exception as exc:
        return {
            "supported": False,
            "method": "none",
            "reason": str(exc),
            "supports_probabilities": False,
            "positive_word_contributions": [],
            "negative_word_contributions": [],
            "char_contributions": {"feature_count": 0, "subtotal": 0.0, "top_positive": [], "top_negative": []},
            "summary": "Model-level coefficient attribution is unavailable for this model object.",
        }

    classes = [str(c) for c in clf.classes_]
    raw_pred = str(model.predict([text])[0])
    coef = np.asarray(clf.coef_, dtype=float)
    intercept_arr = np.asarray(getattr(clf, "intercept_", [0.0]), dtype=float)

    if coef.shape[0] == 1 and len(classes) == 2:
        # In scikit-learn binary LinearSVC: classes_[1] is positive, classes_[0] is negative.
        positive_class = _safe_display_label(classes[1])
        negative_class = _safe_display_label(classes[0])
        weights = coef[0]
        intercept = float(intercept_arr[0]) if len(intercept_arr) else 0.0
        if hasattr(clf, "decision_function"):
            decision_score = float(clf.decision_function(matrix)[0])
        else:
            decision_score = float(matrix.dot(weights)[0] + intercept)
    else:
        pred_idx = classes.index(raw_pred) if raw_pred in classes else 0
        positive_class = _safe_display_label(classes[pred_idx])
        negative_class = "other_classes"
        weights = coef[pred_idx]
        intercept = float(intercept_arr[pred_idx]) if pred_idx < len(intercept_arr) else 0.0
        if hasattr(clf, "decision_function"):
            scores = clf.decision_function(matrix)[0]
            decision_score = float(scores[pred_idx]) if np.ndim(scores) > 0 else float(scores)
        else:
            decision_score = float(matrix.dot(weights)[0] + intercept)

    nonzero_cols = matrix.nonzero()[1]
    word_items: list[dict[str, Any]] = []
    char_items: list[dict[str, Any]] = []
    word_subtotal = 0.0
    char_subtotal = 0.0

    for idx in nonzero_cols:
        tfidf_val = float(matrix[0, idx])
        weight_val = float(weights[idx])
        contribution = tfidf_val * weight_val
        kind, term = feature_meta[idx]
        entry = {
            "term": term,
            "tfidf": round(tfidf_val, 4),
            "weight": round(weight_val, 4),
            "contribution": round(contribution, 4),
            "direction": positive_class if contribution >= 0 else negative_class,
        }
        if kind == "char":
            char_subtotal += contribution
            char_items.append(entry)
        else:
            word_subtotal += contribution
            word_items.append(entry)

    positive_words = sorted(
        (item for item in word_items if item["contribution"] > 0),
        key=lambda item: item["contribution"],
        reverse=True,
    )[:top_k]

    negative_words = sorted(
        (item for item in word_items if item["contribution"] < 0),
        key=lambda item: item["contribution"],
    )[:top_k]

    positive_chars = sorted(
        (item for item in char_items if item["contribution"] > 0),
        key=lambda item: item["contribution"],
        reverse=True,
    )[:5]

    negative_chars = sorted(
        (item for item in char_items if item["contribution"] < 0),
        key=lambda item: item["contribution"],
    )[:5]

    predicted_display = _safe_display_label(raw_pred)
    supports_probabilities = bool(hasattr(clf, "predict_proba"))

    summary_parts = [
        f'The {type(clf).__name__} classifier predicted dataset class "{predicted_display}" '
        f"with a raw margin decision score of {decision_score:+.4f} "
        f"(>= 0 predicts {positive_class}; < 0 predicts {negative_class})."
    ]
    if positive_words:
        top_pos = ", ".join(f'"{item["term"]}" ({item["contribution"]:+.3f})' for item in positive_words[:3])
        summary_parts.append(f"Top word features pushing toward {positive_class}: {top_pos}.")
    if negative_words:
        top_neg = ", ".join(f'"{item["term"]}" ({item["contribution"]:+.3f})' for item in negative_words[:3])
        summary_parts.append(f"Top word features pushing toward {negative_class}: {top_neg}.")
    if not word_items:
        summary_parts.append(
            "No exact word n-grams from this text matched the fitted word vocabulary, so the score "
            "came from subword character n-grams and the learned bias term."
        )
    summary_parts.append(
        "Each contribution is exact TF-IDF value × LinearSVC coefficient. These reflect statistical "
        "patterns in the Dreaddit training corpus, not a clinical assessment of your mental state."
    )

    return {
        "supported": True,
        "method": "linear_tfidf_coefficients",
        "classifier": type(clf).__name__,
        "predicted_class": predicted_display,
        "supports_probabilities": supports_probabilities,
        "probability_note": (
            "LinearSVC does not output calibrated probabilities. Only the exact margin decision "
            "score and additive feature contributions are shown."
            if not supports_probabilities
            else ""
        ),
        "decision_score": round(decision_score, 4),
        "intercept": round(intercept, 4),
        "word_subtotal": round(word_subtotal, 4),
        "char_subtotal": round(char_subtotal, 4),
        "class_orientation": {
            "positive_class": positive_class,
            "negative_class": negative_class,
            "rule": f"decision_score >= 0 predicts '{positive_class}'; < 0 predicts '{negative_class}'",
        },
        "active_word_features": len(word_items),
        "active_char_features": len(char_items),
        "positive_word_contributions": positive_words,
        "negative_word_contributions": negative_words,
        "char_contributions": {
            "feature_count": len(char_items),
            "subtotal": round(char_subtotal, 4),
            "top_positive": positive_chars,
            "top_negative": negative_chars,
        },
        "summary": " ".join(summary_parts),
    }


def extract_student_stressor_themes(reflection: str) -> list[dict[str, Any]]:
    """Extract rule-based student stressor themes, returning all 7 options with match status."""
    text = reflection or ""
    themes: list[dict[str, Any]] = []

    for item in STUDENT_STRESSOR_THEMES:
        matched: list[str] = []
        seen_lower: set[str] = set()
        for match in item["pattern"].finditer(text):
            phrase = match.group(0).strip()
            lowered = phrase.lower()
            if lowered not in seen_lower:
                seen_lower.add(lowered)
                matched.append(phrase)

        themes.append({
            "key": item["key"],
            "title": item["title"],
            "description": item["description"],
            "care_concern_key": item["care_concern_key"],
            "source": "rule_based",
            "detected": bool(matched),
            "matched_phrases": matched[:4],
        })

    return themes


def build_personalized_suggestions(
    confirmed_theme_keys: list[str],
    signal_key: str | None = None,
) -> list[dict[str, str]]:
    """Generate practical, non-clinical next steps tailored to user-confirmed stressor themes."""
    valid_keys = [key for key in confirmed_theme_keys if key in THEME_BY_KEY]
    key_set = set(valid_keys)
    suggestions: list[dict[str, str]] = []

    if "academic_workload" in key_set:
        suggestions.append({
            "theme_key": "academic_workload",
            "category": "Academic workload",
            "title": "Break one assignment into a 20-minute starter block",
            "description": (
                "Pick the smallest deliverable or outline step, set a 20-minute timer, and defer "
                "lower-priority tasks until that block finishes."
            ),
            "route": "/planner",
        })

    if "exam_pressure" in key_set:
        suggestions.append({
            "theme_key": "exam_pressure",
            "category": "Examination pressure",
            "title": "Use a timed calm reset before your next revision block",
            "description": (
                "Before opening notes, spend 2 minutes on paced breathing to settle physical tension, "
                "then write down only the next two topics to review."
            ),
            "route": "/toolkit",
        })

    if "career_uncertainty" in key_set:
        suggestions.append({
            "theme_key": "career_uncertainty",
            "category": "Career uncertainty",
            "title": "Separate today's next step from long-term outcomes",
            "description": (
                "Uncertainty about placements or future plans often feels lighter when narrowed to one "
                "concrete step—such as refining one resume section or asking a mentor for feedback."
            ),
            "route": "/planner",
        })

    if "sleep_difficulties" in key_set:
        suggestions.append({
            "theme_key": "sleep_difficulties",
            "category": "Sleep difficulties",
            "title": "Protect a 30-minute screen-free wind-down",
            "description": (
                "Parking tomorrow's to-dos on paper and dimming screens 30 minutes before bed can help "
                "your mind step down after late study hours."
            ),
            "route": "/planner",
        })

    if "concentration_difficulties" in key_set:
        suggestions.append({
            "theme_key": "concentration_difficulties",
            "category": "Concentration difficulties",
            "title": "Reset attention with a 5-4-3-2-1 sensory pause",
            "description": (
                "When mental fatigue scatters focus, step away from your screen for 3 minutes, hydrate, "
                "and use a sensory grounding exercise before restarting."
            ),
            "route": "/toolkit",
        })

    if "social_pressure" in key_set:
        suggestions.append({
            "theme_key": "social_pressure",
            "category": "Social pressure",
            "title": "Check in with one trusted person or campus support",
            "description": (
                "Reaching out to a supportive friend, family member, or campus counselor can reduce the "
                "weight of comparison or feeling isolated."
            ),
            "route": "/support",
        })

    if "personal_concerns" in key_set or signal_key == "supportive_follow_up":
        suggestions.append({
            "theme_key": "personal_concerns",
            "category": "Personal support",
            "title": "Reflect gently or explore confidential support options",
            "description": (
                "Track what feels heaviest in your Mood Journal or browse free, confidential "
                "counseling options like Tele-MANAS (14416) if weight persists."
            ),
            "route": "/support",
        })

    fallback_pool = [
        {
            "theme_key": "general",
            "category": "Self-reflection",
            "title": "Log patterns in your Mood Journal",
            "description": "Track sleep, workload, and mood across a few days to notice what supports your energy.",
            "route": "/journal",
        },
        {
            "theme_key": "general",
            "category": "Calm reset",
            "title": "Try guided paced breathing",
            "description": "Use the 4-4-4-4 breathing circle in the Calm Toolkit for two minutes.",
            "route": "/toolkit",
        },
        {
            "theme_key": "general",
            "category": "Support options",
            "title": "Explore professional & student care pathways",
            "description": "Review non-judgmental campus, Tele-MANAS (14416), and specialist resources.",
            "route": "/support",
        },
    ]

    seen_titles = {item["title"] for item in suggestions}
    for fallback in fallback_pool:
        if len(suggestions) >= 5:
            break
        if fallback["title"] not in seen_titles:
            suggestions.append(fallback)
            seen_titles.add(fallback["title"])

    return suggestions[:5]
