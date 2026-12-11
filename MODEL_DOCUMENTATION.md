# MediPredict AI — Machine Learning Model Documentation

**Pipeline Version:** `2.0.0`  
**Training Script:** `backend/train_models.py`  
**Shared Feature Definitions:** `backend/app/services/ml_features.py`  
**Inference & SHAP Service:** `backend/app/services/ml_service.py`  
**Saved Artifacts:** `backend/ml_models/` (`diabetes_pipeline.joblib`, `cardio_pipeline.joblib`, `shap_background.joblib`, `model_evaluation.json`)

---

## 1. Ethical & Clinical Scope

MediPredict AI is an **educational clinical decision-support prototype**.  
- Model output probabilities represent statistical pattern similarity to positive cases in the respective public training datasets — **not** validated longitudinal future-disease incidence or clinical diagnosis.
- Risk category thresholds (`Low < 35%`, `Moderate 35%–64.9%`, `High >= 65%`) partition predicted probability around the classifier's `0.50` decision boundary for educational screening escalation.
- SHAP values quantify feature contributions to the model's mathematical output relative to the training cohort baseline; they describe **model associations**, not biological causation.

---

## 2. Type-2 Diabetes Classification Model

### Dataset & Cleaning
- **Dataset:** Pima Indians Diabetes Database (NIDDK / UCI benchmark; mirror `jbrownlee/Datasets` stored in `backend/data/pima_diabetes.csv`).
- **Cohort & Limitations:** `768` records restricted to adult females of Pima Indian heritage aged 21+. Predictions on males or other populations carry domain-shift limitations.
- **Target Definition:** Binary cross-sectional diabetes indicator (`Outcome = 1`, `34.9%` positive rate).
- **Cleaning & Leakage Prevention:**
  - Duplicates removed: `0`.
  - Physiological zeros (`Glucose`: 5, `BloodPressure`: 35, `SkinThickness`: 227, `Insulin`: 374, `BMI`: 11) converted to `NaN` prior to splitting.
  - Stratified 80/20 split (`614` train / `154` held-out test, `random_state=42`).
  - `SimpleImputer(strategy="median")` fit inside `sklearn.pipeline.Pipeline` strictly per CV fold / training split.

### Features (8)
`pregnancies`, `glucose` (mg/dL), `blood_pressure` (diastolic mmHg), `skin_thickness` (mm), `insulin` (μU/mL), `bmi` (kg/m²), `diabetes_pedigree_function`, `age` (years).

### 5-Fold Stratified CV & Held-Out Test Comparison
| Algorithm | 5-Fold CV ROC-AUC | Test Accuracy | Test Sensitivity | Test Specificity | Test Precision | Test F1 | Test ROC-AUC |
|---|---:|---:|---:|---:|---:|---:|---:|
| Logistic Regression | 0.8450 ± 0.0130 | 70.78% | 66.67% | 73.00% | 57.14% | 61.54% | 0.8104 |
| Decision Tree | 0.8025 ± 0.0246 | 68.18% | 85.19% | 59.00% | 52.87% | 65.25% | 0.7773 |
| Random Forest | 0.8424 ± 0.0157 | 74.03% | 51.85% | 86.00% | 66.67% | 58.33% | 0.8157 |
| **Gradient Boosting (Selected)** | **0.8324 ± 0.0185** | **75.32%** | **57.41%** | **85.00%** | **67.39%** | **62.00%** | **0.8233** |

- **Best Hyperparameters:** `learning_rate=0.03`, `max_depth=3`, `n_estimators=180`, `subsample=0.85`.
- **Train vs. Test Transparency:** Training Accuracy `89.25%`, ROC-AUC `0.9598` vs. Held-Out Test Accuracy `75.32%`, ROC-AUC `0.8233` (expected gap on a 768-row dataset).
- **Held-Out Confusion Matrix:** `TN=85`, `FP=15`, `FN=23`, `TP=31`.
- **Top Global Feature Importances:** `glucose` (42.9%), `bmi` (19.8%), `age` (11.4%), `diabetes_pedigree_function` (9.5%), `insulin` (7.4%).

---

## 3. Cardiovascular Disease Classification Model

### Dataset & Cleaning
- **Dataset:** Cardiovascular Disease Dataset (`cardio_train.csv`, 70,000 examination records; stored in `backend/data/cardio_train.csv`).
- **Cohort & Notes:** Adults aged ~30–65 years (`49.48%` positive rate after cleaning). Gender encoding verified via mean height (`1 = Female` at `161.4 cm`, `2 = Male` at `169.9 cm`).
- **Target Definition:** Binary presence/absence of cardiovascular disease at medical examination (`cardio = 1`).
- **Cleaning & Feature Engineering:**
  - Dropped `id` column and removed `24` exact duplicate rows.
  - Converted `age` from days to years (`age / 365.25`).
  - Removed `1,366` physiologically impossible / corrupted records (`ap_hi < 60` or `> 250`, `ap_lo < 40` or `> 150`, `ap_lo >= ap_hi`, `height < 100` or `> 230`, `weight < 30` or `> 250`).
  - Clean rows: `68,610` -> Stratified 80/20 split (`54,888` train / `13,722` held-out test).
  - Engineered features computed identically in `ml_features.py`: `bmi` and `pulse_pressure` (`systolic_bp - diastolic_bp`).

### Features (13)
`age` (years), `gender_code` (1=Female, 2=Male), `height_cm`, `weight_kg`, `bmi`, `systolic_bp`, `diastolic_bp`, `pulse_pressure`, `cholesterol` (1–3), `glucose` (1–3), `smoking` (0/1), `alcohol` (0/1), `active` (0/1).

### 5-Fold Stratified CV & Held-Out Test Comparison
| Algorithm | 5-Fold CV ROC-AUC | Test Accuracy | Test Sensitivity | Test Specificity | Test Precision | Test F1 | Test ROC-AUC |
|---|---:|---:|---:|---:|---:|---:|---:|
| Logistic Regression | 0.7904 ± 0.0042 | 72.88% | 66.30% | 79.32% | 75.84% | 70.75% | 0.7948 |
| Decision Tree | 0.7920 ± 0.0041 | 73.04% | 68.68% | 77.30% | 74.76% | 71.60% | 0.7956 |
| Random Forest | 0.7998 ± 0.0031 | 73.66% | 68.49% | 78.71% | 75.91% | 72.01% | 0.8023 |
| **Gradient Boosting (Selected)** | **0.8008 ± 0.0034** | **73.81%** | **68.70%** | **78.81%** | **76.05%** | **72.19%** | **0.8042** |

- **Best Hyperparameters:** `learning_rate=0.05`, `max_depth=4`, `n_estimators=120`, `subsample=0.85`.
- **Train vs. Test Transparency:** Training Accuracy `73.82%`, ROC-AUC `0.8083` vs. Held-Out Test Accuracy `73.81%`, ROC-AUC `0.8042` (minimal overfitting).
- **Held-Out Confusion Matrix:** `TN=5,464`, `FP=1,469`, `FN=2,125`, `TP=4,664`.
- **Top Global Feature Importances:** `systolic_bp` (72.2%), `age` (12.8%), `cholesterol` (7.6%), `bmi` (2.2%), `weight_kg` (1.2%).

---

## 4. Explainability (SHAP)

- Per-prediction attributions are computed at inference time using `shap.TreeExplainer` (or `shap.LinearExplainer` if a linear model is selected) on the pipeline's preprocessed feature matrix.
- Cohort baseline probabilities (`28.4%` for Diabetes, `49.8%` for Cardiovascular) are derived from `explainer.expected_value` transformed from log-odds space via the logistic sigmoid function.
- Every prediction stores its exact `shap_baseline`, `shap_available` flag, and ordered feature SHAP values in SQLite (`predictions` table) for inspection in `/app/explainable-ai` and `/app/reports`.
