"""Read-only Research Lab metrics and model-architecture inspector.

Reads actual saved experimental metrics from ml/artifacts/metrics.json and
live pipeline metadata from ml/artifacts/model.joblib without ever fabricating
scores or exposing personal user reflections.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def inspect_model_architecture(model: Any) -> dict[str, Any] | None:
    """Inspect a loaded scikit-learn Pipeline or estimator for Research Lab display."""
    if model is None:
        return None

    info: dict[str, Any] = {
        "pipeline_type": type(model).__name__,
        "steps": [],
        "vectorizers": [],
        "classifier": None,
    }

    if not hasattr(model, "named_steps"):
        return info

    for step_name, step_obj in model.named_steps.items():
        info["steps"].append({"name": step_name, "type": type(step_obj).__name__})

    features = model.named_steps.get("features") or model.named_steps.get("tfidf")
    if features is not None:
        if hasattr(features, "transformer_list"):
            for branch_name, transformer in features.transformer_list:
                vocab = getattr(transformer, "vocabulary_", {}) or {}
                ngram_range = getattr(transformer, "ngram_range", None)
                info["vectorizers"].append({
                    "name": branch_name,
                    "type": type(transformer).__name__,
                    "analyzer": getattr(transformer, "analyzer", "word"),
                    "ngram_range": list(ngram_range) if ngram_range else None,
                    "max_features": getattr(transformer, "max_features", None),
                    "min_df": getattr(transformer, "min_df", None),
                    "sublinear_tf": getattr(transformer, "sublinear_tf", None),
                    "stop_words": getattr(transformer, "stop_words", None),
                    "fitted_vocabulary_size": len(vocab),
                })
        else:
            vocab = getattr(features, "vocabulary_", {}) or {}
            ngram_range = getattr(features, "ngram_range", None)
            info["vectorizers"].append({
                "name": "features",
                "type": type(features).__name__,
                "analyzer": getattr(features, "analyzer", "word"),
                "ngram_range": list(ngram_range) if ngram_range else None,
                "max_features": getattr(features, "max_features", None),
                "min_df": getattr(features, "min_df", None),
                "sublinear_tf": getattr(features, "sublinear_tf", None),
                "stop_words": getattr(features, "stop_words", None),
                "fitted_vocabulary_size": len(vocab),
            })

    clf = model.named_steps.get("clf")
    if clf is not None:
        coef = getattr(clf, "coef_", None)
        intercept = getattr(clf, "intercept_", None)
        classes = [str(c) for c in getattr(clf, "classes_", [])]
        info["classifier"] = {
            "type": type(clf).__name__,
            "C": getattr(clf, "C", None),
            "class_weight": getattr(clf, "class_weight", None),
            "classes": classes,
            "total_features": int(coef.shape[1]) if coef is not None and len(coef.shape) == 2 else None,
            "intercept": round(float(intercept[0]), 4) if intercept is not None and len(intercept) else None,
            "supports_probabilities": bool(hasattr(clf, "predict_proba")),
            "supports_decision_function": bool(hasattr(clf, "decision_function")),
        }

    return info


def load_research_metrics(metrics_path: Path, model: Any = None) -> dict[str, Any]:
    """Load and structure saved evaluation artifacts for GET /api/research-metrics."""
    if not metrics_path.exists():
        raise FileNotFoundError(f"Metrics artifact not found at {metrics_path.name}.")

    raw = json.loads(metrics_path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError("Metrics artifact must contain a JSON object.")

    required_keys = ("accuracy", "macro_f1", "weighted_f1", "confusion_matrix", "classification_report")
    missing = [key for key in required_keys if key not in raw]
    if missing:
        raise ValueError(f"Metrics artifact is missing required fields: {', '.join(missing)}")

    train_csv_name = Path(str(raw["train_csv"])).name if raw.get("train_csv") else None
    test_csv_name = Path(str(raw["test_csv"])).name if raw.get("test_csv") else None

    cm = raw.get("confusion_matrix", {"labels": [], "matrix": []})
    cm_labels = cm.get("labels", [])
    cm_matrix = cm.get("matrix", [])
    error_note = "Model errors occur in both directions; review the confusion matrix above before interpreting outputs."
    if len(cm_labels) == 2 and len(cm_matrix) == 2 and all(len(row) == 2 for row in cm_matrix):
        neg_total = cm_matrix[0][0] + cm_matrix[0][1]
        pos_total = cm_matrix[1][0] + cm_matrix[1][1]
        error_note = (
            f"Error rates: held-out evaluation misclassified {cm_matrix[1][0]} of {pos_total} "
            f"{cm_labels[1]}-labeled samples and {cm_matrix[0][1]} of {neg_total} "
            f"{cm_labels[0]}-labeled samples."
        )

    return {
        "metrics_ready": True,
        "model_ready": model is not None,
        "artifact_source": "ml/artifacts/metrics.json",
        "experiment": {
            "research_focus": "Explainable and Personalized Stress Analysis for University Students using NLP and Machine Learning",
            "trained_at_utc": raw.get("trained_at_utc"),
            "dataset_preset": raw.get("dataset_preset"),
            "dataset_citation": "Dreaddit corpus (Turcan & McKeown, 2019) via Kaggle mirror (ruchi798/stress-analysis-in-social-media)",
            "split_mode": raw.get("split_mode"),
            "train_file": train_csv_name,
            "test_file": test_csv_name,
            "train_samples": raw.get("train_samples"),
            "test_samples": raw.get("test_samples"),
            "classes": raw.get("classes", []),
            "class_distribution_train": raw.get("class_distribution_train", {}),
            "class_distribution_test": raw.get("class_distribution_test", {}),
        },
        "performance": {
            "accuracy": raw.get("accuracy"),
            "macro_f1": raw.get("macro_f1"),
            "weighted_f1": raw.get("weighted_f1"),
            "classification_report": raw.get("classification_report", {}),
        },
        "confusion_matrix": cm,
        "top_terms_per_class": raw.get("top_terms_per_class", {}),
        "model_architecture": inspect_model_architecture(model),
        "limitations": [
            "Domain shift: trained on public Reddit social-media segments (Dreaddit), not validated university student clinical notes.",
            "Lexical surface patterns: TF-IDF + LinearSVC captures n-gram correlations without deep discourse understanding or sarcasm resolution.",
            "No calibrated probabilities: LinearSVC outputs margin distances from the separating hyperplane, not clinical probability estimates.",
            error_note,
            "Non-diagnostic boundary: never use model output as medical screening, diagnosis, or standalone crisis detection.",
        ],
        "disclaimer": raw.get(
            "disclaimer",
            "Research and reflection signal only. Not a clinical diagnosis or standalone suicide/crisis detector.",
        ),
    }
