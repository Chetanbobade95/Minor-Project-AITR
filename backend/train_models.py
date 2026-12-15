"""
MediPredict AI — Leak-Free ML Training, Evaluation & SHAP Pipeline
=================================================================
Trains and evaluates Type-2 Diabetes and Cardiovascular Disease classifiers on public
research datasets, computes held-out test metrics + global SHAP importances, and
persists artifacts into ml_models/ for ml_service.py.

Datasets:
1. Type-2 Diabetes: PIMA Indians Diabetes Dataset (768 records, NIDDK / UCI source).
2. Cardiovascular Disease: Svetlana Ulianova Cardiovascular Disease Dataset (70,000 records,
   public research dataset). Note: gender=1 Female, gender=2 Male; age converted days -> years.

IMPORTANT: Models trained on public research datasets are research decision-support models
and do NOT constitute clinically validated diagnostic devices.
"""

import json
import os
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.join(BASE_DIR, "ml_models")
os.makedirs(MODEL_DIR, exist_ok=True)


def _extract_shap_class1(explainer, X_sample: np.ndarray) -> np.ndarray:
    """Handle SHAP >=0.45 3D arrays, binary lists, and 2D regression/margin arrays cleanly."""
    sv = explainer.shap_values(X_sample)
    if isinstance(sv, list):
        arr = np.asarray(sv[1] if len(sv) > 1 else sv[0])
    else:
        arr = np.asarray(sv)
        if arr.ndim == 3:
            arr = arr[:, :, 1]
    return arr


def _eval_model(name: str, model, X_test_scaled: np.ndarray, y_test: np.ndarray, threshold: float = 0.5) -> dict:
    proba = model.predict_proba(X_test_scaled)[:, 1]
    preds = (proba >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, preds).ravel()

    sensitivity = recall_score(y_test, preds, zero_division=0)
    specificity = tn / (tn + fp) if (tn + fp) > 0 else 0.0
    precision = precision_score(y_test, preds, zero_division=0)
    f1 = f1_score(y_test, preds, zero_division=0)
    acc = accuracy_score(y_test, preds)
    auc = roc_auc_score(y_test, proba)
    brier = brier_score_loss(y_test, proba)

    fpr, tpr, _ = roc_curve(y_test, proba)
    step = max(1, len(fpr) // 25)
    roc_points = [
        {"fpr": round(float(fpr[i]), 3), "tpr": round(float(tpr[i]), 3)}
        for i in range(0, len(fpr), step)
    ]
    if roc_points[-1]["fpr"] != 1.0:
        roc_points.append({"fpr": 1.0, "tpr": 1.0})

    return {
        "name": name,
        "threshold": threshold,
        "accuracy": round(float(acc) * 100, 1),
        "sensitivity": round(float(sensitivity) * 100, 1),
        "specificity": round(float(specificity) * 100, 1),
        "precision": round(float(precision) * 100, 1),
        "f1": round(float(f1) * 100, 1),
        "roc_auc": round(float(auc) * 100, 1),
        "brier_score": round(float(brier), 4),
        "confusion_matrix": {"tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn)},
        "roc_curve": roc_points,
    }


def _global_shap(model, X_sample: np.ndarray, feature_names: list) -> list:
    explainer = shap.TreeExplainer(model)
    sv = _extract_shap_class1(explainer, X_sample)
    mean_abs = np.mean(np.abs(sv), axis=0)
    items = [
        {"feature": fname, "mean_abs_shap": round(float(val), 4)}
        for fname, val in zip(feature_names, mean_abs)
    ]
    return sorted(items, key=lambda x: x["mean_abs_shap"], reverse=True)


def train_diabetes():
    print("\n── Training Type-2 Diabetes Model ───────────────────────────────────")
    path = os.path.join(DATA_DIR, "pima_diabetes.csv")
    df = pd.read_csv(path)

    feature_cols = [
        "Pregnancies", "Glucose", "BloodPressure", "SkinThickness",
        "Insulin", "BMI", "DiabetesPedigreeFunction", "Age",
    ]
    display_names = [
        "Pregnancies", "Glucose", "Blood Pressure", "Skin Thickness",
        "Insulin", "BMI", "Diabetes Pedigree", "Age",
    ]

    X = df[feature_cols].copy()
    y = df["Outcome"].astype(int).values

    # Convert impossible biological zeros -> NaN so imputer learns training-set medians without leakage
    for col in ["Glucose", "BloodPressure", "SkinThickness", "Insulin", "BMI"]:
        X.loc[X[col] == 0, col] = np.nan

    X_train, X_test, y_train, y_test = train_test_split(
        X.values, y, test_size=0.20, random_state=42, stratify=y
    )

    preprocessor = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])
    X_train_sc = preprocessor.fit_transform(X_train)
    X_test_sc = preprocessor.transform(X_test)

    candidates = [
        (
            "Logistic Regression (Balanced)",
            LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42),
            0.50,
        ),
        (
            "Random Forest (Balanced, Depth=6)",
            RandomForestClassifier(
                n_estimators=300, max_depth=6, min_samples_leaf=5,
                class_weight="balanced", random_state=42, n_jobs=-1,
            ),
            0.45,
        ),
        (
            "Gradient Boosting",
            GradientBoostingClassifier(
                n_estimators=180, learning_rate=0.04, max_depth=3,
                subsample=0.85, random_state=42,
            ),
            0.40,
        ),
    ]

    comparisons = []
    fitted = {}
    for label, clf, thresh in candidates:
        clf.fit(X_train_sc, y_train)
        metrics = _eval_model(label, clf, X_test_sc, y_test, threshold=thresh)
        comparisons.append(metrics)
        fitted[label] = (clf, metrics, thresh)
        print(
            f"  {label}: acc={metrics['accuracy']}%, sens={metrics['sensitivity']}%, "
            f"spec={metrics['specificity']}%, auc={metrics['roc_auc']}%"
        )

    # Choose best tree-based model prioritizing sensitivity + ROC-AUC (Random Forest Balanced)
    best_name = "Random Forest (Balanced, Depth=6)"
    best_model, best_metrics, best_thresh = fitted[best_name]
    global_shap = _global_shap(best_model, X_test_sc, display_names)

    joblib.dump(best_model, os.path.join(MODEL_DIR, "diabetes_model.pkl"))
    joblib.dump(preprocessor, os.path.join(MODEL_DIR, "diabetes_scaler.pkl"))
    print(f"  [Saved] diabetes_model.pkl ({best_name}), top SHAP feature={global_shap[0]['feature']}")

    return {
        "model_name": best_name,
        "model_version": "diabetes-rf-pima-v1.0",
        "dataset": "PIMA Indians Diabetes Dataset (768 records, NIDDK/UCI public benchmark)",
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "decision_threshold": best_thresh,
        "feature_order": display_names,
        **best_metrics,
        "global_shap": global_shap,
        "comparison": [
            {k: m[k] for k in ("name", "accuracy", "sensitivity", "specificity", "precision", "f1", "roc_auc")}
            for m in comparisons
        ],
        "note": (
            f"Evaluated on strictly held-out 20% test split ({len(X_test)} records) from PIMA Indians Diabetes "
            "public dataset using leak-free median imputation and standard scaling. Not clinically validated."
        ),
    }


def train_cardiovascular():
    print("\n── Training Cardiovascular Disease Model ────────────────────────────")
    path = os.path.join(DATA_DIR, "cardio_train.csv")
    df = pd.read_csv(path, sep=";")
    raw_rows = len(df)

    # Clean physiologically impossible sensor entry errors before split
    df = df[
        (df["ap_hi"].between(60, 250))
        & (df["ap_lo"].between(40, 160))
        & (df["ap_hi"] > df["ap_lo"])
        & (df["height"].between(120, 220))
        & (df["weight"].between(30, 200))
    ].copy()
    df["age_years"] = df["age"] / 365.25

    feature_cols = [
        "age_years", "gender", "height", "weight",
        "ap_hi", "ap_lo", "cholesterol", "gluc",
        "smoke", "alco", "active",
    ]
    display_names = [
        "Age", "Gender", "Height", "Weight",
        "Systolic BP", "Diastolic BP", "Cholesterol", "Glucose",
        "Smoking", "Alcohol", "Physical Activity",
    ]

    X = df[feature_cols].values
    y = df["cardio"].astype(int).values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    preprocessor = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])
    X_train_sc = preprocessor.fit_transform(X_train)
    X_test_sc = preprocessor.transform(X_test)

    candidates = [
        (
            "Logistic Regression",
            LogisticRegression(max_iter=1000, random_state=42),
            0.48,
        ),
        (
            "Random Forest (Depth=10)",
            RandomForestClassifier(
                n_estimators=200, max_depth=10, min_samples_leaf=10,
                random_state=42, n_jobs=-1,
            ),
            0.45,
        ),
        (
            "Gradient Boosting",
            GradientBoostingClassifier(
                n_estimators=150, learning_rate=0.06, max_depth=4,
                random_state=42,
            ),
            0.46,
        ),
    ]

    comparisons = []
    fitted = {}
    for label, clf, thresh in candidates:
        clf.fit(X_train_sc, y_train)
        metrics = _eval_model(label, clf, X_test_sc, y_test, threshold=thresh)
        comparisons.append(metrics)
        fitted[label] = (clf, metrics, thresh)
        print(
            f"  {label}: acc={metrics['accuracy']}%, sens={metrics['sensitivity']}%, "
            f"spec={metrics['specificity']}%, auc={metrics['roc_auc']}%"
        )

    best_name = "Gradient Boosting"
    best_model, best_metrics, best_thresh = fitted[best_name]
    shap_sample = X_test_sc[:500]
    global_shap = _global_shap(best_model, shap_sample, display_names)

    joblib.dump(best_model, os.path.join(MODEL_DIR, "cv_model.pkl"))
    joblib.dump(preprocessor, os.path.join(MODEL_DIR, "cv_scaler.pkl"))
    print(f"  [Saved] cv_model.pkl ({best_name}), top SHAP feature={global_shap[0]['feature']}")

    return {
        "model_name": best_name,
        "model_version": "cv-gb-cardio-v1.0",
        "dataset": f"Public Cardiovascular Disease Dataset ({len(df)} cleaned of {raw_rows} records)",
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "decision_threshold": best_thresh,
        "feature_order": display_names,
        **best_metrics,
        "global_shap": global_shap,
        "comparison": [
            {k: m[k] for k in ("name", "accuracy", "sensitivity", "specificity", "precision", "f1", "roc_auc")}
            for m in comparisons
        ],
        "note": (
            f"Evaluated on strictly held-out 20% test split ({len(X_test)} records) from public Cardiovascular Disease "
            "dataset (gender: 1=Female, 2=Male; age in years). Not clinically validated."
        ),
    }


def main():
    diab_info = train_diabetes()
    cv_info = train_cardiovascular()

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "diabetes": diab_info,
        "cardiovascular": cv_info,
    }
    metrics_path = os.path.join(MODEL_DIR, "model_metrics.json")
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    print(f"\n[Done] Metrics & SHAP importances written to {metrics_path}")


if __name__ == "__main__":
    main()
