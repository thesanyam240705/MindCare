# MindCare Language-Signal Model Card

**Document version:** 1.3  
**Model version:** v0.4  
**Last updated:** 11 December 2026

## 1. Model Details

| Field | Value |
| :--- | :--- |
| **Model Name** | MindCare Language-Signal Classifier |
| **Repository** | `thesanyam240705/MindCare` |
| **Maintainer** | Sanyam Gupta / `@thesanyam240705` |
| **Model Version & Date** | `v0.4 — 2026-12-10` |
| **Architecture** | Word and character TF-IDF features (`FeatureUnion`) + `LinearSVC` (`class_weight="balanced"`) |
| **Training Script** | `ml/train_stress_model.py` |
| **Artifact Path** | `ml/artifacts/model.joblib` (intended for use by `POST /api/language-signal` in `backend/app.py`) |
| **Metrics Artifact** | `ml/artifacts/metrics.json` |

### Model configuration

The training script's default configuration for this run used:

- Word TF-IDF with lowercase normalization, `ngram_range=(1, 2)`, up to 50,000 features, `sublinear_tf=True`, and `min_df=2`; English stop words are retained so negations are not removed.
- Character-boundary TF-IDF with `analyzer="char_wb"`, `ngram_range=(3, 5)`, up to 30,000 features, `sublinear_tf=True`, and `min_df=2`.
- `LinearSVC(C=1.0, class_weight="balanced", random_state=42)`.

## 2. Intended Use & Safety Boundaries

### Intended use

- Academic prototype and opt-in self-reflection aid inside the MindCare web app.
- Predicts the dataset's binary `stress` / `non_stress` text labels; it is not a measure of an individual's mental-health status.
- May be presented alongside supportive features such as the Calm Toolkit, Self-Care Planner, and crisis-support information.

### Out-of-scope uses — do not use for

- **Medical diagnosis or clinical assessment.** Predictions must not be presented as a diagnosis, medical assessment, or equivalent to validated clinical instruments such as PHQ-9 or GAD-7.
- **Suicide or crisis detection.** The model has no suicide or crisis label and must not be used to determine whether a person is safe, rule out risk, or make automated clinical decisions.
- **Surveillance, employment screening, eligibility decisions, or non-consensual profiling.** Users must explicitly opt in before their text is submitted for analysis.
- **Automated treatment or triage decisions.** The model is not designed or validated for these purposes.

### Crisis and escalation resources (India)

- **Tele-MANAS:** `14416` or `1-800-891-4416`
- **Emergency services:** `112`

These resources should be displayed as supportive options when appropriate. Model output must never be the only trigger for displaying or withholding crisis resources.

## 3. Training & Evaluation Data

### Selected dataset

| Field | Value |
| :--- | :--- |
| **Selected dataset** | Dreaddit stress-analysis Reddit segments (Kaggle mirror) |
| **Source** | [Kaggle: `ruchi798/stress-analysis-in-social-media`](https://www.kaggle.com/datasets/ruchi798/stress-analysis-in-social-media); based on Turcan & McKeown (2019) |
| **Dataset terms** | Kaggle lists "Other (specified in description)" and the description says research/educational use; review upstream provenance and Reddit terms before reuse or redistribution |
| **Training CSV** | `dreaddit-train.csv` |
| **Test CSV** | `dreaddit-test.csv` |
| **Dataset preset** | `dreaddit` |
| **Classes** | `non_stress`, `stress` |
| **Split method** | Supplied, separate train/test CSVs (`explicit_test_csv`) |

The training CSV contained 2,819 usable samples after cleaning. The held-out test CSV contained 715 usable samples. A check of the raw CSVs found no shared `post_id` values between the supplied train and test splits.

### Class distribution

| Class | Training samples | Test samples |
| :--- | ---: | ---: |
| Non-stress | 1,337 | 346 |
| Stress | 1,482 | 369 |
| **Total** | **2,819** | **715** |

### Preprocessing

The training script applies the following preprocessing:

1. Accepts text values and normalizes whitespace.
2. Removes empty text and text shorter than 10 characters.
3. Standardizes labels to lowercase strings using the selected dataset's label mapping.
4. Removes exact duplicate text rows within each CSV being loaded.
5. Uses the cleaned training and held-out test CSVs as separate inputs.

**Evaluation caveat:** The raw split has no shared post IDs, but exact or near-duplicate text overlap was not independently audited. This score should not be treated as a definitive estimate of generalization.

### Other supported dataset option

The training script also supports four-class CSVs with `text`/`statement` and `status` columns. That four-class dataset was used for earlier experiments, not for the v0.4 artifact reported here.

## 4. Quantitative Evaluation

The following results are taken from `ml/artifacts/metrics.json`, generated on **10 December 2026**.

### Overall performance

| Metric | Score |
| :--- | ---: |
| **Accuracy** | **0.7357 (73.57%)** |
| **Macro F1** | **0.7349 (73.49%)** |
| **Weighted F1** | **0.7354 (73.54%)** |
| **Training samples** | **2,819** |
| **Test samples** | **715** |

The model correctly classified 526 of the 715 test samples. Candidate comparisons used a stratified validation split from training data; the displayed result is from the supplied held-out test CSV. These results are substantially lower than the earlier four-class experiment and should not be compared as if they were the same task.

### Per-class performance

| Class | Precision | Recall | F1-score | Support |
| :--- | ---: | ---: | ---: | ---: |
| Non-stress | 0.7372 | 0.7052 | 0.7208 | 346 |
| Stress | 0.7344 | 0.7642 | 0.7490 | 369 |

The model misses 87 of 369 stress-labeled test examples and labels 102 of 346 non-stress examples as stress. These figures describe this dataset only, not real-world or clinical performance.

### Confusion matrix

Rows are actual labels and columns are predicted labels. Label order: `non_stress`, `stress`.

| Actual \\ Predicted | Non-stress | Stress |
| :--- | ---: | ---: |
| **Non-stress** | 244 | 102 |
| **Stress** | 87 | 282 |

This confusion matrix reflects dataset labels only. A `non_stress` prediction must never be used to dismiss someone's distress.

### Top influential terms — explainability check

The following are examples of top weighted word features reported by the fitted LinearSVC model. Character features are also used by the classifier. These are model features, not clinical indicators or proof of a person's mental state.

- **Stress:** `me`, `my`, `what to`, `am`, `from him`
- **Non-stress:** `met`, `for the`, `her`, `she was`, `we`

Some influential terms are context-dependent social-media phrases. They should not be interpreted as clinical indicators.

## 5. Limitations, Bias & Robustness Risks

- **Domain shift:** The source corpus is based on public social-media text. This may differ substantially from short, private journal reflections entered into MindCare.
- **Language and cultural coverage:** The training data is predominantly English-language social-media text. Indian English idioms, Hinglish, regional languages, and culturally specific expressions may have higher error rates; these have not been separately evaluated.
- **False positives and false negatives:** Short statements, sarcasm, metaphors, negation, quotations, or discussion of another person's experience may be misclassified. A `normal` prediction must never be used to dismiss distress.
- **Lexical shortcuts:** TF-IDF represents surface-level word and n-gram patterns. Logistic Regression does not understand the user's broader context, intent, circumstances, or emotional state.
- **Class-specific performance:** Stress recall was 0.7642 and non-stress recall was 0.7052 on this test set. New text may behave differently.
- **Observed domain mismatch:** The sample reflection about feeling overwhelmed and difficulty concentrating was classified as stress by this model. That is a dataset-label prediction, not a valid assessment of a person.
- **Test-set representativeness:** The supplied test set contains 346 non-stress and 369 stress samples; this distribution may not reflect real use.
- **Potential text overlap:** No shared post IDs were observed across the supplied split, but exact/near-duplicate text overlap has not been independently ruled out.
- **No clinical validation:** No clinical study, clinician review, or validation against a validated mental-health instrument is reported for this model.

## 6. Privacy, Consent & Data Handling

The intended MindCare design is:

- **Stateless inference:** The language-signal endpoint should process submitted text in memory, enforce a 16 KB request-payload limit, and avoid storing submitted text or predictions in a database or application logs.
- **Consent and user control:** The frontend should show a clear, non-diagnostic notice and require an explicit opt-in before sending text to the API.
- **Data minimization:** Do not collect or retain more text or metadata than is necessary to provide the requested inference.
- **Future storage:** Any future storage of reflections or predictions requires a separate privacy review and clear user controls, including consent, access/export, and deletion processes where applicable.

**Implementation note:** These are privacy requirements for the application, not guarantees provided by the model artifact itself. Verify the actual Flask routes, middleware, hosting logs, analytics, and error reporting configuration before claiming that submitted text is never logged or stored. This section is not a legal opinion or certification of compliance with India's DPDP framework.

## 7. Reproducibility

Run commands from the repository root.

### Install dependencies

```bash
pip install -r ml/requirements.txt
```

### Reproduce the stress/non-stress run using KaggleHub

```bash
python ml/train_stress_model.py --use-kagglehub --kaggle-dataset ruchi798/stress-analysis-in-social-media --dataset dreaddit
```

The script discovers CSV files in the downloaded dataset directory and selects a training CSV and, when available, a test CSV. Check the printed filenames to confirm that the intended files were selected.

### Reproduce using local CSV files

```bash
python ml/train_stress_model.py \
  --dataset dreaddit \
  --train-csv ml/data/dreaddit-train.csv \
  --test-csv ml/data/dreaddit-test.csv
```

### Verify generated artifacts

```bash
Test-Path ml/artifacts/model.joblib
Test-Path ml/artifacts/metrics.json
```

Both commands should return `True` after a successful training run.

### Run backend tests

```bash
pytest -q backend/tests
```

## 8. Version & Evaluation Record

| Field | Value |
| :--- | :--- |
| **Model version** | `v0.4` |
| **Training timestamp (UTC)** | `2026-12-10T22:18:29.902455+00:00` |
| **Dataset preset** | `dreaddit` |
| **Split mode** | `explicit_test_csv` |
| **Accuracy** | `0.7357` |
| **Macro F1** | `0.7349` |
| **Weighted F1** | `0.7354` |
| **Model artifact** | `ml/artifacts/model.joblib` |
| **Metrics artifact** | `ml/artifacts/metrics.json` |

---

**Important:** MindCare's Language-Signal Classifier is an academic research and self-reflection prototype. It is not a medical device, clinical diagnostic system, or standalone suicide/crisis detector. Model outputs are uncertain text-pattern predictions and must always be accompanied by appropriate safety messaging and access to human support.
