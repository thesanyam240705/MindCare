# MindCare Language-Signal Model Card

**Document version:** 1.0  
**Model version:** v0.1  
**Last updated:** 8 December 2026

## 1. Model Details

| Field | Value |
| :--- | :--- |
| **Model Name** | MindCare Language-Signal Classifier |
| **Repository** | `thesanyam240705/MindCare` |
| **Maintainer** | Sanyam Gupta / `@thesanyam240705` |
| **Model Version & Date** | `v0.1 — 2026-12-08` |
| **Architecture** | `TfidfVectorizer` (unigrams and bigrams, English stop words, sublinear TF) + `LogisticRegression` (`class_weight="balanced"`) |
| **Training Script** | `ml/train_stress_model.py` |
| **Artifact Path** | `ml/artifacts/model.joblib` (intended for use by `POST /api/language-signal` in `backend/app.py`) |
| **Metrics Artifact** | `ml/artifacts/metrics.json` |

### Model configuration

The training script's default configuration for this run used:

- TF-IDF lowercase normalization, English stop-word removal, and `ngram_range=(1, 2)`.
- A maximum vocabulary size of 20,000 features, `sublinear_tf=True`, and `min_df=2`.
- Logistic Regression with `C=1.0`, `max_iter=1000`, `class_weight="balanced"`, and `random_state=42`.

## 2. Intended Use & Safety Boundaries

### Intended use

- Academic prototype and opt-in self-reflection aid inside the MindCare web and mobile apps.
- Produces a **non-diagnostic language signal** from submitted text to support reflection and surface appropriate wellness resources.
- May be presented alongside supportive features such as the Calm Toolkit, Self-Care Planner, and crisis-support information.

### Out-of-scope uses — do not use for

- **Medical diagnosis or clinical assessment.** Predictions must not be presented as a diagnosis, medical assessment, or equivalent to validated clinical instruments such as PHQ-9 or GAD-7.
- **Standalone suicide or crisis detection.** The `suicidal` class is a text category learned from the training dataset. The model must not be used to determine whether a person is safe, to rule out risk, or to make automated clinical decisions. Any high-risk language handling in `backend/app.py` should only surface supportive safety resources and human-help prompts.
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
| **Selected dataset** | Mental Health Text Classification (4-Class Kaggle dataset) |
| **Source** | [Kaggle: `priyangshumukherjee/mental-health-text-classification-dataset`](https://www.kaggle.com/datasets/priyangshumukherjee/mental-health-text-classification-dataset) |
| **Training CSV** | `mental_heath_unbanlanced.csv` |
| **Test CSV** | `mental_health_combined_test.csv` |
| **Dataset preset** | `kaggle4` |
| **Classes** | `anxiety`, `depression`, `normal`, `suicidal` |
| **Split method** | Explicit held-out test CSV (`explicit_test_csv`); no random split was performed by this run |

The training CSV contained 48,942 usable samples after the training script's cleaning steps. The held-out test CSV contained 992 usable samples, with 248 samples in each class.

### Class distribution

| Class | Training samples | Test samples |
| :--- | ---: | ---: |
| Anxiety | 5,326 | 248 |
| Depression | 14,263 | 248 |
| Normal | 18,151 | 248 |
| Suicidal | 11,202 | 248 |
| **Total** | **48,942** | **992** |

### Preprocessing

The training script applies the following preprocessing:

1. Accepts text values and normalizes whitespace.
2. Removes empty text and text shorter than 10 characters.
3. Standardizes labels to lowercase strings using the selected dataset's label mapping.
4. Removes exact duplicate text rows within each CSV being loaded.
5. Uses the cleaned training and held-out test CSVs as separate inputs.

**Evaluation caveat:** The script deduplicates rows within each CSV. The reported run does not establish whether identical or near-identical text appears across the training and test CSVs. Cross-file overlap should be checked before treating this score as a definitive estimate of generalization.

### Other supported dataset option

The training script also supports Dreaddit CSVs with `text` and `label` columns and the labels `non_stress` and `stress`. **Dreaddit was not used for the v0.1 results reported in this model card.**

## 4. Quantitative Evaluation

The following results are taken from `ml/artifacts/metrics.json`, generated on **8 December 2026**.

### Overall performance

| Metric | Score |
| :--- | ---: |
| **Accuracy** | **0.7581 (75.81%)** |
| **Macro F1** | **0.7564 (75.64%)** |
| **Weighted F1** | **0.7564 (75.64%)** |
| **Training samples** | **48,942** |
| **Test samples** | **992** |

The model correctly classified 752 of the 992 test samples. The test set is balanced, with 248 samples per class; consequently, macro and weighted F1 are equal to the reported precision shown to four decimal places.

### Per-class performance

| Class | Precision | Recall | F1-score | Support |
| :--- | ---: | ---: | ---: | ---: |
| Anxiety | 0.8120 | 0.7661 | 0.7884 | 248 |
| Depression | 0.6652 | 0.6089 | 0.6358 | 248 |
| Normal | 0.8062 | 0.8387 | 0.8221 | 248 |
| Suicidal | 0.7436 | 0.8185 | 0.7793 | 248 |

The depression class had the lowest F1-score in this evaluation. This indicates a weaker result for that class on this particular test set and is an area for further investigation. These figures are dataset metrics, not clinical sensitivity or diagnostic performance.

### Confusion matrix

Rows are actual labels and columns are predicted labels. Label order: `anxiety`, `depression`, `normal`, `suicidal`.

| Actual \\ Predicted | Anxiety | Depression | Normal | Suicidal |
| :--- | ---: | ---: | ---: | ---: |
| **Anxiety** | 190 | 31 | 14 | 13 |
| **Depression** | 23 | 151 | 23 | 51 |
| **Normal** | 15 | 19 | 208 | 6 |
| **Suicidal** | 6 | 26 | 13 | 203 |

In this test set, 13 of the 248 samples labelled `suicidal` were predicted as `normal`. This is a concrete example of why a `normal` output must never be used to dismiss distress or to assure a user that they are safe.

### Top influential terms — explainability check

The following are the top weighted terms reported by the fitted Logistic Regression model. They are model features, not clinical indicators or proof of a person's mental state.

- **Anxiety:** `anxiety`, `anxious`, `restless`, `nervous`, `worried`
- **Depression:** `depression`, `depressed`, `wa`, `doe`, `life`
- **Normal:** `wa`, `url`, `ptsd`, `ðÿ`, `don`
- **Suicidal:** `suicide`, `suicidal`, `kill`, `https`, `die`

Some influential terms appear to be text-cleaning or encoding artefacts (for example, `wa`, `doe`, `url`, `https`, and `ðÿ`). These should be reviewed in a future preprocessing experiment. The current model's results should not be interpreted as evidence that these words have any clinical meaning.

## 5. Limitations, Bias & Robustness Risks

- **Domain shift:** The source corpus is based on public social-media text. This may differ substantially from short, private journal reflections entered into MindCare.
- **Language and cultural coverage:** The training data is predominantly English-language social-media text. Indian English idioms, Hinglish, regional languages, and culturally specific expressions may have higher error rates; these have not been separately evaluated.
- **False positives and false negatives:** Short statements, sarcasm, metaphors, negation, quotations, or discussion of another person's experience may be misclassified. A `normal` prediction must never be used to dismiss distress.
- **Lexical shortcuts:** TF-IDF represents surface-level word and n-gram patterns. Logistic Regression does not understand the user's broader context, intent, circumstances, or emotional state.
- **Class-specific performance:** Depression had the lowest F1-score (0.6358) in this evaluation. Performance may differ on new or real-world text.
- **Test-set representativeness:** The test set has exactly 248 examples per class. Its balance is useful for comparing class performance but may not reflect the prevalence of language categories in real use.
- **Potential train/test overlap:** Cross-file duplicate and near-duplicate checks were not reported for this run and remain a validation task.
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

### Reproduce the Kaggle 4-class run using KaggleHub

```bash
python ml/train_stress_model.py --use-kagglehub --dataset kaggle4
```

The script discovers CSV files in the downloaded dataset directory and selects a training CSV and, when available, a test CSV. Check the printed filenames to confirm that the intended files were selected.

### Reproduce using local CSV files

```bash
python ml/train_stress_model.py \
  --dataset kaggle4 \
  --train-csv ml/data/mental_heath_unbanlanced.csv \
  --test-csv ml/data/mental_health_combined_test.csv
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
| **Model version** | `v0.1` |
| **Training timestamp (UTC)** | `2026-12-08T09:02:07.320988+00:00` |
| **Dataset preset** | `kaggle4` |
| **Split mode** | `explicit_test_csv` |
| **Accuracy** | `0.7581` |
| **Macro F1** | `0.7564` |
| **Weighted F1** | `0.7564` |
| **Model artifact** | `ml/artifacts/model.joblib` |
| **Metrics artifact** | `ml/artifacts/metrics.json` |

---

**Important:** MindCare's Language-Signal Classifier is an academic research and self-reflection prototype. It is not a medical device, clinical diagnostic system, or standalone suicide/crisis detector. Model outputs are uncertain text-pattern predictions and must always be accompanied by appropriate safety messaging and access to human support.
