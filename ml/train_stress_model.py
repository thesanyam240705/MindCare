"""Train and evaluate the MindCare research NLP language-signal model.

Supports:
  1. Automatic download via `kagglehub` of
     "priyangshumukherjee/mental-health-text-classification-dataset" (--use-kagglehub)
  2. Local Dreaddit CSVs (columns `text` and `label`)
  3. Local 4-class Kaggle Mental Health CSVs (columns `text`/`statement` and `status`)

Outputs:
  - ml/artifacts/model.joblib  (scikit-learn Pipeline compatible with backend/app.py)
  - ml/artifacts/metrics.json  (evaluation metrics + top TF-IDF terms per class)

Safety notice:
  This model is a research and reflection prototype only. It is NOT a clinical
  diagnostic tool and must NOT be used as a standalone suicide or crisis detector.
"""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

DEFAULT_KAGGLE_DATASET = "priyangshumukherjee/mental-health-text-classification-dataset"
DEFAULT_MODEL_PATH = Path(__file__).resolve().parent / "artifacts" / "model.joblib"
DEFAULT_METRICS_PATH = Path(__file__).resolve().parent / "artifacts" / "metrics.json"

DREADDIT_LABEL_MAP = {
    "0": "non_stress",
    "1": "stress",
    "0.0": "non_stress",
    "1.0": "stress",
    "false": "non_stress",
    "true": "stress",
    "non_stress": "non_stress",
    "stress": "stress",
}

KAGGLE4_LABEL_MAP = {
    "normal": "normal",
    "depression": "depression",
    "anxiety": "anxiety",
    "suicidal": "suicidal",
    "suicidal ideation": "suicidal",
    "suicide": "suicidal",
    "stress": "stress",
}


def download_kagglehub_dataset(dataset_slug: str = DEFAULT_KAGGLE_DATASET) -> tuple[Path, Path | None]:
    """Download dataset via kagglehub and locate train/test CSV files."""
    try:
        import kagglehub  # type: ignore import-not-found
    except ImportError as exc:
        raise ImportError(
            "kagglehub is not installed. Run `pip install kagglehub` or add it to ml/requirements.txt."
        ) from exc

    dataset_dir = Path(kagglehub.dataset_download(dataset_slug))
    print("Path to dataset files:", dataset_dir)

    csv_files = sorted(dataset_dir.rglob("*.csv"))
    if not csv_files:
        raise FileNotFoundError(f"No CSV files found in downloaded directory: {dataset_dir}")

    print("Discovered CSV files:", [p.name for p in csv_files])

    # Prefer the main unbalanced training set over downsampled subsets, and use balanced test set if present.
    test_candidates = [p for p in csv_files if "test" in p.name.lower()]
    train_candidates = [
        p
        for p in csv_files
        if "test" not in p.name.lower() and "feature" not in p.name.lower()
    ]
    if not train_candidates:
        train_candidates = [p for p in csv_files if p not in test_candidates] or csv_files

    # Pick largest non-balanced train CSV if multiple exist, falling back to largest train CSV.
    unbalanced_train = [p for p in train_candidates if "balanced" not in p.name.lower()]
    train_pool = unbalanced_train or train_candidates
    train_csv = max(train_pool, key=lambda p: p.stat().st_size)

    test_csv: Path | None = None
    if test_candidates:
        preferred_test = [p for p in test_candidates if "combined" in p.name.lower()]
        test_csv = preferred_test[0] if preferred_test else test_candidates[0]

    print(f"Selected train CSV: {train_csv.name}")
    if test_csv:
        print(f"Selected test CSV : {test_csv.name}")

    return train_csv, test_csv


def clean_text(value: Any) -> str:
    """Normalize whitespace and strip empty/non-string entries."""
    if not isinstance(value, str):
        return ""
    return re.sub(r"\s+", " ", value).strip()


def detect_columns(
    df: pd.DataFrame,
    dataset: str,
    text_col: str | None,
    label_col: str | None,
) -> tuple[str, str, str]:
    """Resolve dataset preset and text/label column names."""
    cols_lower = {c.lower(): c for c in df.columns}

    resolved_dataset = dataset
    if resolved_dataset == "auto":
        if "status" in cols_lower:
            resolved_dataset = "kaggle4"
        elif "label" in cols_lower:
            resolved_dataset = "dreaddit"
        else:
            raise ValueError(
                f"Could not auto-detect dataset schema from columns: {list(df.columns)}. "
                "Pass --dataset dreaddit|kaggle4 along with --text-col and --label-col."
            )

    if text_col is None:
        for candidate in ("text", "statement", "post", "content"):
            if candidate in cols_lower:
                text_col = cols_lower[candidate]
                break
    if label_col is None:
        preferred = ("status", "label") if resolved_dataset == "kaggle4" else ("label", "status")
        for candidate in preferred:
            if candidate in cols_lower:
                label_col = cols_lower[candidate]
                break

    if not text_col or text_col not in df.columns:
        raise ValueError(f"Text column not found. Available columns: {list(df.columns)}")
    if not label_col or label_col not in df.columns:
        raise ValueError(f"Label column not found. Available columns: {list(df.columns)}")

    return resolved_dataset, text_col, label_col


def normalize_labels(series: pd.Series, dataset: str) -> pd.Series:
    """Standardize labels to lowercase strings compatible with backend/app.py."""
    raw = series.astype(str).str.strip().str.lower()
    if dataset == "dreaddit":
        return raw.map(DREADDIT_LABEL_MAP).fillna(raw)
    if dataset == "kaggle4":
        return raw.map(KAGGLE4_LABEL_MAP).fillna(raw)
    return raw


def load_dataframe(
    csv_path: Path,
    dataset: str,
    text_col: str | None,
    label_col: str | None,
    min_chars: int = 10,
) -> tuple[pd.DataFrame, str]:
    """Load, clean, deduplicate, and standardize a CSV dataset."""
    if not csv_path.exists():
        raise FileNotFoundError(f"Dataset file not found: {csv_path}")

    df = pd.read_csv(csv_path)
    resolved_dataset, t_col, l_col = detect_columns(df, dataset, text_col, label_col)

    cleaned = pd.DataFrame(
        {
            "text": df[t_col].map(clean_text),
            "label": normalize_labels(df[l_col], resolved_dataset),
        }
    )
    cleaned = cleaned[cleaned["text"].str.len() >= min_chars]
    cleaned = cleaned[cleaned["label"].notna() & (cleaned["label"] != "") & (cleaned["label"] != "nan")]
    cleaned = cleaned.drop_duplicates(subset=["text"]).reset_index(drop=True)

    if cleaned.empty:
        raise ValueError(f"No valid rows remained after cleaning {csv_path}.")
    if cleaned["label"].nunique() < 2:
        raise ValueError(f"Need at least 2 distinct classes; found: {cleaned['label'].unique().tolist()}")

    return cleaned, resolved_dataset


def build_pipeline(max_features: int, ngram_max: int, c_value: float) -> Pipeline:
    """Create a word/character TF-IDF + balanced LinearSVC pipeline."""
    return Pipeline(
        steps=[
            (
                "features",
                FeatureUnion(
                    transformer_list=[
                        (
                            "word",
                            TfidfVectorizer(
                                lowercase=True,
                                stop_words=None,
                                ngram_range=(1, ngram_max),
                                max_features=max_features,
                                sublinear_tf=True,
                                min_df=2,
                            ),
                        ),
                        (
                            "char",
                            TfidfVectorizer(
                                analyzer="char_wb",
                                ngram_range=(3, 5),
                                max_features=30000,
                                sublinear_tf=True,
                                min_df=2,
                            ),
                        ),
                    ]
                ),
            ),
            (
                "clf",
                LinearSVC(
                    C=c_value,
                    class_weight="balanced",
                    random_state=42,
                ),
            ),
        ]
    )


def extract_top_terms(pipeline: Pipeline, top_k: int = 10) -> dict[str, list[dict[str, Any]]]:
    """Extract highest-weight word n-grams per class, excluding character features."""
    feature_union: FeatureUnion = pipeline.named_steps["features"]
    word_vectorizer: TfidfVectorizer = dict(feature_union.transformer_list)["word"]
    feature_names = word_vectorizer.get_feature_names_out()
    clf: LinearSVC = pipeline.named_steps["clf"]
    classes = list(clf.classes_)
    word_weights = clf.coef_[:, :len(feature_names)]

    top_terms: dict[str, list[dict[str, Any]]] = {}
    if word_weights.shape[0] == 1 and len(classes) == 2:
        weights = word_weights[0]
        pos_idx = np.argsort(weights)[-top_k:][::-1]
        neg_idx = np.argsort(weights)[:top_k]
        top_terms[str(classes[1])] = [
            {"term": str(feature_names[i]), "weight": round(float(weights[i]), 4)}
            for i in pos_idx
        ]
        top_terms[str(classes[0])] = [
            {"term": str(feature_names[i]), "weight": round(float(-weights[i]), 4)}
            for i in neg_idx
        ]
    else:
        for class_idx, label in enumerate(classes):
            weights = word_weights[class_idx]
            idx = np.argsort(weights)[-top_k:][::-1]
            top_terms[str(label)] = [
                {"term": str(feature_names[i]), "weight": round(float(weights[i]), 4)}
                for i in idx
            ]
    return top_terms


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train the MindCare word/character TF-IDF + LinearSVC language-signal model."
    )
    parser.add_argument(
        "--use-kagglehub",
        action="store_true",
        help=f"Download {DEFAULT_KAGGLE_DATASET} via kagglehub automatically.",
    )
    parser.add_argument(
        "--kaggle-dataset",
        type=str,
        default=DEFAULT_KAGGLE_DATASET,
        help=f"KaggleHub dataset slug when --use-kagglehub is set (default: {DEFAULT_KAGGLE_DATASET}).",
    )
    parser.add_argument(
        "--train-csv",
        type=Path,
        default=None,
        help="Path to a local training CSV (required unless --use-kagglehub is set).",
    )
    parser.add_argument(
        "--test-csv",
        type=Path,
        default=None,
        help="Optional held-out test CSV. If omitted, an 80/20 stratified split is used.",
    )
    parser.add_argument(
        "--dataset",
        choices=("auto", "dreaddit", "kaggle4"),
        default="auto",
        help="Dataset preset for column and label normalization (default: auto).",
    )
    parser.add_argument("--text-col", type=str, default=None, help="Override text column name.")
    parser.add_argument("--label-col", type=str, default=None, help="Override label column name.")
    parser.add_argument(
        "--test-size",
        type=float,
        default=0.2,
        help="Validation split ratio when --test-csv is not provided (default: 0.2).",
    )
    parser.add_argument(
        "--max-features",
        type=int,
        default=50000,
        help="Maximum word TF-IDF vocabulary size (default: 50000).",
    )
    parser.add_argument(
        "--ngram-max",
        type=int,
        default=2,
        help="Maximum n-gram size for TF-IDF (default: 2).",
    )
    parser.add_argument(
        "--c-value",
        type=float,
        default=1.0,
        help="C parameter for LinearSVC (default: 1.0).",
    )
    parser.add_argument(
        "--output-model",
        type=Path,
        default=DEFAULT_MODEL_PATH,
        help=f"Output path for model.joblib (default: {DEFAULT_MODEL_PATH}).",
    )
    parser.add_argument(
        "--output-metrics",
        type=Path,
        default=DEFAULT_METRICS_PATH,
        help=f"Output path for metrics.json (default: {DEFAULT_METRICS_PATH}).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    train_csv = args.train_csv
    test_csv = args.test_csv

    if args.use_kagglehub or train_csv is None:
        if not args.use_kagglehub and train_csv is None:
            print("No --train-csv provided; downloading dataset via kagglehub...")
        dl_train_csv, dl_test_csv = download_kagglehub_dataset(args.kaggle_dataset)
        train_csv = train_csv or dl_train_csv
        test_csv = test_csv or dl_test_csv

    train_df, resolved_dataset = load_dataframe(
        train_csv, args.dataset, args.text_col, args.label_col
    )

    if test_csv is not None:
        test_df, _ = load_dataframe(
            test_csv, resolved_dataset, args.text_col, args.label_col
        )
        x_train, y_train = train_df["text"], train_df["label"]
        x_test, y_test = test_df["text"], test_df["label"]
        split_mode = "explicit_test_csv"
    else:
        x_train, x_test, y_train, y_test = train_test_split(
            train_df["text"],
            train_df["label"],
            test_size=args.test_size,
            random_state=42,
            stratify=train_df["label"],
        )
        split_mode = f"stratified_{int((1 - args.test_size) * 100)}_{int(args.test_size * 100)}"

    pipeline = build_pipeline(
        max_features=args.max_features,
        ngram_max=args.ngram_max,
        c_value=args.c_value,
    )
    pipeline.fit(x_train, y_train)

    y_pred = pipeline.predict(x_test)
    labels = sorted(list(set(y_train.tolist()) | set(y_test.tolist())))

    report_dict = classification_report(
        y_test, y_pred, labels=labels, output_dict=True, zero_division=0
    )
    report_text = classification_report(
        y_test, y_pred, labels=labels, digits=4, zero_division=0
    )
    cm = confusion_matrix(y_test, y_pred, labels=labels).tolist()

    metrics_payload: dict[str, Any] = {
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_preset": resolved_dataset,
        "train_csv": str(train_csv),
        "test_csv": str(test_csv) if test_csv else None,
        "split_mode": split_mode,
        "train_samples": int(len(x_train)),
        "test_samples": int(len(x_test)),
        "classes": labels,
        "class_distribution_train": {
            str(k): int(v) for k, v in y_train.value_counts().items()
        },
        "class_distribution_test": {
            str(k): int(v) for k, v in y_test.value_counts().items()
        },
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "macro_f1": round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
        "weighted_f1": round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
        "classification_report": report_dict,
        "confusion_matrix": {"labels": labels, "matrix": cm},
        "top_terms_per_class": extract_top_terms(pipeline, top_k=10),
        "disclaimer": (
            "Research and reflection signal only. Not a clinical diagnosis "
            "or standalone suicide/crisis detector."
        ),
    }

    args.output_model.parent.mkdir(parents=True, exist_ok=True)
    args.output_metrics.parent.mkdir(parents=True, exist_ok=True)

    joblib.dump(pipeline, args.output_model)
    args.output_metrics.write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")

    print(f"\nDataset preset : {resolved_dataset} ({split_mode})")
    print(f"Train / Test   : {len(x_train)} / {len(x_test)} samples")
    print(f"Accuracy       : {metrics_payload['accuracy']:.4f}")
    print(f"Macro F1       : {metrics_payload['macro_f1']:.4f}")
    print(f"Weighted F1    : {metrics_payload['weighted_f1']:.4f}\n")
    print(report_text)
    print(f"Saved model   -> {args.output_model}")
    print(f"Saved metrics -> {args.output_metrics}")


if __name__ == "__main__":
    main()