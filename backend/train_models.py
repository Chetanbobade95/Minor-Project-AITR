"""
Reproducible Machine Learning Training, Cross-Validation, Tuning, and Evaluation Pipeline
for MediPredict AI.

Usage:
    python train_models.py

Outputs in backend/ml_models/:
    - diabetes_pipeline.joblib
    - cardio_pipeline.joblib
    - shap_background.joblib
    - model_evaluation.json
"""

from __future__ import annotations

import json
import os
import sys
import warnings
from datetime import datetime, timezone

warnings.filterwarnings("ignore", category=FutureWarning)
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

# Ensure backend/ is importable
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from app.services.ml_features import (  # noqa: E402
    CARDIO_DISPLAY_META,
    CARDIO_FEATURE_NAMES,
    DIABETES_DISPLAY_META,
    DIABETES_FEATURE_NAMES,
    DIABETES_ZERO_AS_MISSING,
    build_cardio_dataframe,
    build_diabetes_dataframe,
)

DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.join(BASE_DIR, "ml_models")
RANDOM_STATE = 42
MODEL_VERSION = "2.0.0"


def _sample_roc_curve(y_true: np.ndarray, y_prob: np.ndarray, max_points: int = 50) -> List[Dict[str, float]]:
    fpr, tpr, _ = roc_curve(y_true, y_prob)
    if len(fpr) > max_points:
        idx = np.linspace(0, len(fpr) - 1, max_points, dtype=int)
        fpr = fpr[idx]
        tpr = tpr[idx]
    return [{"fpr": round(float(f), 4), "tpr": round(float(t), 4)} for f, t in zip(fpr, tpr)]


def _compute_metrics(y_true: np.ndarray, y_pred: np.ndarray, y_prob: np.ndarray) -> Dict[str, Any]:
    cm = confusion_matrix(y_true, y_pred)
    tn, fp, fn, tp = [int(x) for x in cm.ravel()]
    specificity = tn / (tn + fp) if (tn + fp) > 0 else 0.0
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "sensitivity": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "specificity": round(float(specificity), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp, "matrix": [[tn, fp], [fn, tp]]},
    }


def _extract_feature_importance(
    best_pipeline: Pipeline,
    feature_names: List[str],
    display_meta: Dict[str, Dict[str, str]],
) -> List[Dict[str, Any]]:
    clf = best_pipeline.named_steps["clf"]
    if hasattr(clf, "feature_importances_"):
        raw = np.asarray(clf.feature_importances_, dtype=float)
    elif hasattr(clf, "coef_"):
        raw = np.abs(np.asarray(clf.coef_[0], dtype=float))
    else:
        raw = np.ones(len(feature_names), dtype=float)

    total = float(raw.sum()) or 1.0
    norm = raw / total
    items = []
    for fname, val in zip(feature_names, norm):
        items.append({
            "feature": fname,
            "label": display_meta.get(fname, {}).get("label", fname),
            "importance": round(float(val), 4),
        })
    items.sort(key=lambda x: x["importance"], reverse=True)
    return items


def _candidate_specs(is_large: bool = False) -> List[Tuple[str, Any, Dict[str, Any], bool]]:
    """Return (display_name, estimator, param_grid, needs_scaling)."""
    return [
        (
            "Logistic Regression",
            LogisticRegression(max_iter=1500, random_state=RANDOM_STATE),
            {
                "clf__C": [0.1, 1.0, 5.0] if is_large else [0.05, 0.1, 0.5, 1.0, 5.0],
                "clf__class_weight": [None, "balanced"],
            },
            True,
        ),
        (
            "Decision Tree",
            DecisionTreeClassifier(random_state=RANDOM_STATE),
            {
                "clf__max_depth": [4, 6, 8] if is_large else [3, 5, 7, 10],
                "clf__min_samples_leaf": [10, 25] if is_large else [5, 10, 20],
                "clf__class_weight": [None, "balanced"],
            },
            False,
        ),
        (
            "Random Forest",
            RandomForestClassifier(random_state=RANDOM_STATE, n_jobs=-1),
            {
                "clf__n_estimators": [120] if is_large else [120, 220],
                "clf__max_depth": [8, 12] if is_large else [5, 8, 12],
                "clf__min_samples_leaf": [5, 15] if is_large else [3, 8],
                "clf__class_weight": [None, "balanced"],
            },
            False,
        ),
        (
            "Gradient Boosting",
            GradientBoostingClassifier(random_state=RANDOM_STATE),
            {
                "clf__n_estimators": [120] if is_large else [100, 180],
                "clf__learning_rate": [0.05, 0.1] if is_large else [0.03, 0.08],
                "clf__max_depth": [3, 4],
                "clf__subsample": [0.85],
            },
            False,
        ),
    ]


def train_and_evaluate_dataset(
    task_name: str,
    X: pd.DataFrame,
    y: np.ndarray,
    feature_names: List[str],
    display_meta: Dict[str, Dict[str, str]],
    dataset_meta: Dict[str, Any],
) -> Tuple[Pipeline, np.ndarray, Dict[str, Any]]:
    print(f"\n=== Training {task_name} ({len(X)} clean rows, {len(feature_names)} features) ===")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=RANDOM_STATE
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)

    comparison: List[Dict[str, Any]] = []
    best_entry = None

    for model_name, estimator, param_grid, needs_scaling in _candidate_specs(is_large=len(X) > 10000):
        steps: List[Tuple[str, Any]] = [("imputer", SimpleImputer(strategy="median"))]
        if needs_scaling:
            steps.append(("scaler", StandardScaler()))
        steps.append(("clf", estimator))
        pipe = Pipeline(steps)

        grid = GridSearchCV(
            estimator=pipe,
            param_grid=param_grid,
            scoring="roc_auc",
            cv=cv,
            n_jobs=-1,
            refit=True,
        )
        grid.fit(X_train, y_train)
        best_pipe: Pipeline = grid.best_estimator_

        # Held-out test evaluation (strictly unseen during CV/tuning)
        test_prob = best_pipe.predict_proba(X_test)[:, 1]
        test_pred = (test_prob >= 0.50).astype(int)
        test_metrics = _compute_metrics(y_test, test_pred, test_prob)

        # Training-set evaluation (reported separately for transparency / overfitting check)
        train_prob = best_pipe.predict_proba(X_train)[:, 1]
        train_pred = (train_prob >= 0.50).astype(int)
        train_metrics = _compute_metrics(y_train, train_pred, train_prob)

        # CV mean/std on training folds from refit best params
        best_idx = grid.best_index_
        cv_auc_mean = round(float(grid.cv_results_["mean_test_score"][best_idx]), 4)
        cv_auc_std = round(float(grid.cv_results_["std_test_score"][best_idx]), 4)

        entry = {
            "model_name": model_name,
            "best_params": {k.replace("clf__", ""): v for k, v in grid.best_params_.items()},
            "cv_roc_auc_mean": cv_auc_mean,
            "cv_roc_auc_std": cv_auc_std,
            "train_metrics": {
                "accuracy": train_metrics["accuracy"],
                "roc_auc": train_metrics["roc_auc"],
                "f1": train_metrics["f1"],
                "recall": train_metrics["recall"],
            },
            "test_metrics": test_metrics,
            "roc_curve": _sample_roc_curve(y_test, test_prob),
            "_pipeline": best_pipe,
        }
        comparison.append(entry)
        print(
            f"  [{model_name}] CV AUC={cv_auc_mean:.4f}±{cv_auc_std:.4f} | "
            f"Test AUC={test_metrics['roc_auc']:.4f} Acc={test_metrics['accuracy']:.4f} "
            f"Recall={test_metrics['recall']:.4f} Spec={test_metrics['specificity']:.4f} F1={test_metrics['f1']:.4f}"
        )

    # Select best model objectively by held-out ROC-AUC, then CV ROC-AUC, then Recall
    comparison_sorted = sorted(
        comparison,
        key=lambda e: (e["test_metrics"]["roc_auc"], e["cv_roc_auc_mean"], e["test_metrics"]["recall"]),
        reverse=True,
    )
    best_entry = comparison_sorted[0]
    best_pipe = best_entry["_pipeline"]
    print(f"  -> Selected Best Model: {best_entry['model_name']} (Test ROC-AUC={best_entry['test_metrics']['roc_auc']:.4f})")

    # Build transformed training background sample (max 150 rows) for SHAP
    X_bg_raw = X_train.sample(n=min(150, len(X_train)), random_state=RANDOM_STATE)
    X_bg_transformed = best_pipe[:-1].transform(X_bg_raw)

    # Strip internal _pipeline before serializing JSON
    clean_comparison = [{k: v for k, v in e.items() if k != "_pipeline"} for e in comparison]

    summary = {
        "selected_model": best_entry["model_name"],
        "model_version": MODEL_VERSION,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "selection_criterion": "Highest held-out test ROC-AUC after 5-fold Stratified CV GridSearchCV",
        "classification_threshold": 0.50,
        "best_params": best_entry["best_params"],
        "dataset": {
            **dataset_meta,
            "clean_rows": int(len(X)),
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
            "positive_rate_pct": round(float(y.mean() * 100), 2),
            "feature_count": len(feature_names),
            "features": feature_names,
        },
        "cv_summary": {
            "folds": 5,
            "strategy": "StratifiedKFold",
            "roc_auc_mean": best_entry["cv_roc_auc_mean"],
            "roc_auc_std": best_entry["cv_roc_auc_std"],
        },
        "train_metrics": best_entry["train_metrics"],
        "test_metrics": best_entry["test_metrics"],
        "roc_curve": best_entry["roc_curve"],
        "feature_importance": _extract_feature_importance(best_pipe, feature_names, display_meta),
        "model_comparison": [
            {
                "model_name": c["model_name"],
                "is_selected": c["model_name"] == best_entry["model_name"],
                "cv_roc_auc_mean": c["cv_roc_auc_mean"],
                "cv_roc_auc_std": c["cv_roc_auc_std"],
                "accuracy": c["test_metrics"]["accuracy"],
                "precision": c["test_metrics"]["precision"],
                "recall": c["test_metrics"]["recall"],
                "sensitivity": c["test_metrics"]["sensitivity"],
                "specificity": c["test_metrics"]["specificity"],
                "f1": c["test_metrics"]["f1"],
                "roc_auc": c["test_metrics"]["roc_auc"],
            }
            for c in clean_comparison
        ],
    }
    return best_pipe, X_bg_transformed, summary


def prepare_pima_data() -> Tuple[pd.DataFrame, np.ndarray, Dict[str, Any]]:
    path = os.path.join(DATA_DIR, "pima_diabetes.csv")
    if not os.path.exists(path):
        raise FileNotFoundError(f"Missing dataset: {path}")

    raw = pd.read_csv(path)
    raw_rows = len(raw)
    dup_count = int(raw.duplicated().sum())
    df = raw.drop_duplicates().copy()

    rename_map = {
        "Pregnancies": "pregnancies",
        "Glucose": "glucose",
        "BloodPressure": "blood_pressure",
        "SkinThickness": "skin_thickness",
        "Insulin": "insulin",
        "BMI": "bmi",
        "DiabetesPedigreeFunction": "diabetes_pedigree_function",
        "Age": "age",
    }
    df = df.rename(columns=rename_map)
    X = build_diabetes_dataframe(df[DIABETES_FEATURE_NAMES].to_dict(orient="records"))
    zero_missing = {c: int(X[c].isna().sum()) for c in DIABETES_ZERO_AS_MISSING}
    y = df["Outcome"].astype(int).to_numpy()

    meta = {
        "name": "Pima Indians Diabetes Database (NIDDK / UCI)",
        "source": "Public benchmark dataset (jbrownlee/Datasets mirror of NIDDK Pima Indians Diabetes)",
        "license_and_notes": "Publicly available research benchmark; cohort restricted to adult females of Pima Indian heritage aged >=21.",
        "target_definition": "Cross-sectional binary diabetes indicator (Outcome=1: tested positive for diabetes within 5 years / baseline criteria).",
        "raw_rows": raw_rows,
        "duplicates_removed": dup_count,
        "outliers_removed": 0,
        "missing_values_imputed_via_pipeline": zero_missing,
    }
    return X, y, meta


def prepare_cardio_data() -> Tuple[pd.DataFrame, np.ndarray, Dict[str, Any]]:
    path = os.path.join(DATA_DIR, "cardio_train.csv")
    if not os.path.exists(path):
        raise FileNotFoundError(f"Missing dataset: {path}")

    raw = pd.read_csv(path, sep=";")
    raw_rows = len(raw)
    df = raw.drop(columns=["id"]).copy()
    dup_count = int(df.duplicated().sum())
    df = df.drop_duplicates().copy()

    # Convert age from days to years
    df["age_years"] = (df["age"] / 365.25).round(1)

    # Remove physiologically impossible / corrupted vital records
    valid_mask = (
        (df["ap_hi"] >= 60) & (df["ap_hi"] <= 250)
        & (df["ap_lo"] >= 40) & (df["ap_lo"] <= 150)
        & (df["ap_hi"] > df["ap_lo"])
        & (df["height"] >= 100) & (df["height"] <= 230)
        & (df["weight"] >= 30) & (df["weight"] <= 250)
    )
    outliers_removed = int((~valid_mask).sum())
    df = df[valid_mask].copy()

    records = [
        {
            "age": row["age_years"],
            "gender_code": row["gender"],  # 1=Female, 2=Male
            "height_cm": row["height"],
            "weight_kg": row["weight"],
            "systolic_bp": row["ap_hi"],
            "diastolic_bp": row["ap_lo"],
            "cholesterol": row["cholesterol"],
            "glucose": row["gluc"],
            "smoking": row["smoke"],
            "alcohol": row["alco"],
            "active": row["active"],
        }
        for _, row in df.iterrows()
    ]
    X = build_cardio_dataframe(records)
    y = df["cardio"].astype(int).to_numpy()

    meta = {
        "name": "Cardiovascular Disease Dataset (Svetlana Ulianova / Kaggle)",
        "source": "Public cardiovascular examination dataset (70,000 records, 11 clinical/lifestyle attributes)",
        "license_and_notes": "Publicly available medical examination dataset (ages ~30–65). Gender coding: 1=Female, 2=Male (verified via height distribution).",
        "target_definition": "Presence or absence of cardiovascular disease at medical examination (cardio=1).",
        "raw_rows": raw_rows,
        "duplicates_removed": dup_count,
        "outliers_removed": outliers_removed,
        "missing_values_imputed_via_pipeline": {},
    }
    return X, y, meta


def main():
    os.makedirs(MODEL_DIR, exist_ok=True)

    X_diab, y_diab, diab_meta = prepare_pima_data()
    diab_pipe, diab_bg, diab_eval = train_and_evaluate_dataset(
        "Type-2 Diabetes Classification",
        X_diab,
        y_diab,
        DIABETES_FEATURE_NAMES,
        DIABETES_DISPLAY_META,
        diab_meta,
    )

    X_cv, y_cv, cv_meta = prepare_cardio_data()
    cv_pipe, cv_bg, cv_eval = train_and_evaluate_dataset(
        "Cardiovascular Disease Classification",
        X_cv,
        y_cv,
        CARDIO_FEATURE_NAMES,
        CARDIO_DISPLAY_META,
        cv_meta,
    )

    joblib.dump(diab_pipe, os.path.join(MODEL_DIR, "diabetes_pipeline.joblib"))
    joblib.dump(cv_pipe, os.path.join(MODEL_DIR, "cardio_pipeline.joblib"))
    joblib.dump(
        {
            "diabetes": diab_bg,
            "cardiovascular": cv_bg,
            "diabetes_features": DIABETES_FEATURE_NAMES,
            "cardio_features": CARDIO_FEATURE_NAMES,
        },
        os.path.join(MODEL_DIR, "shap_background.joblib"),
    )

    eval_payload = {
        "model_version": MODEL_VERSION,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "diabetes": diab_eval,
        "cardiovascular": cv_eval,
    }
    with open(os.path.join(MODEL_DIR, "model_evaluation.json"), "w", encoding="utf-8") as f:
        json.dump(eval_payload, f, indent=2)

    print("\nSaved trained pipelines and evaluation report to:", MODEL_DIR)


if __name__ == "__main__":
    main()
