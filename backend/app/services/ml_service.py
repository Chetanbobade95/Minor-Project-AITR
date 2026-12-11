"""
ML Service — Loads trained Scikit-Learn pipelines and evaluation artifacts
from backend/ml_models/, computes real SHAP feature attributions, and enforces
honest model availability reporting.
"""

from __future__ import annotations

import json
import math
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

from app.schemas import (
    CardiovascularInput,
    CardiovascularPredictionOut,
    DiabetesInput,
    DiabetesPredictionOut,
    FactorItem,
)
from app.services.ml_features import (
    CARDIO_DISPLAY_META,
    CARDIO_FEATURE_NAMES,
    DIABETES_DISPLAY_META,
    DIABETES_FEATURE_NAMES,
    build_cardio_dataframe,
    build_diabetes_dataframe,
    encode_gender_code,
)

MODEL_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "ml_models"))

CLINICAL_DISCLAIMER = (
    "Educational Clinical Decision Support Prototype: This probability reflects statistical "
    "association with positive cases in the public training cohort and is NOT a medical "
    "diagnosis or validated long-term prognosis. Consult a qualified clinician."
)


class ModelUnavailableError(RuntimeError):
    """Raised when a trained ML pipeline is missing and educational fallback is not enabled."""


class MLService:
    def __init__(self):
        self.diabetes_pipeline = None
        self.cardio_pipeline = None
        self.shap_background: Dict[str, Any] = {}
        self.evaluation_data: Dict[str, Any] = {}
        self.shap_explainer_diab = None
        self.shap_explainer_cv = None
        self.load_models()

    def load_models(self):
        """Load persisted joblib pipelines, SHAP background, and evaluation metadata."""
        self.diabetes_pipeline = None
        self.cardio_pipeline = None
        self.shap_background = {}
        self.evaluation_data = {}
        self.shap_explainer_diab = None
        self.shap_explainer_cv = None

        diab_path = os.path.join(MODEL_DIR, "diabetes_pipeline.joblib")
        cv_path = os.path.join(MODEL_DIR, "cardio_pipeline.joblib")
        bg_path = os.path.join(MODEL_DIR, "shap_background.joblib")
        eval_path = os.path.join(MODEL_DIR, "model_evaluation.json")

        if os.path.exists(diab_path):
            self.diabetes_pipeline = joblib.load(diab_path)
            print("[ML] Loaded diabetes_pipeline.joblib")
        else:
            print("[ML] diabetes_pipeline.joblib not found.")

        if os.path.exists(cv_path):
            self.cardio_pipeline = joblib.load(cv_path)
            print("[ML] Loaded cardio_pipeline.joblib")
        else:
            print("[ML] cardio_pipeline.joblib not found.")

        if os.path.exists(bg_path):
            self.shap_background = joblib.load(bg_path)

        if os.path.exists(eval_path):
            with open(eval_path, "r", encoding="utf-8") as f:
                self.evaluation_data = json.load(f)

        self._init_shap_explainers()

    def _init_shap_explainers(self):
        try:
            import shap
        except Exception as exc:
            print(f"[ML] SHAP package unavailable: {exc}")
            return

        if self.diabetes_pipeline is not None:
            self.shap_explainer_diab = self._build_explainer(
                shap, self.diabetes_pipeline, self.shap_background.get("diabetes")
            )
        if self.cardio_pipeline is not None:
            self.shap_explainer_cv = self._build_explainer(
                shap, self.cardio_pipeline, self.shap_background.get("cardiovascular")
            )

    @staticmethod
    def _build_explainer(shap_mod: Any, pipe: Any, background: Optional[np.ndarray]):
        try:
            clf = pipe.named_steps["clf"]
            cls_name = clf.__class__.__name__
            if "LogisticRegression" in cls_name and background is not None:
                return shap_mod.LinearExplainer(clf, background)
            return shap_mod.TreeExplainer(clf)
        except Exception as exc:
            print(f"[ML] Failed to initialize SHAP explainer: {exc}")
            return None

    @staticmethod
    def _compute_shap_vector(explainer: Any, pipe: Any, X_df: pd.DataFrame) -> Tuple[Optional[np.ndarray], Optional[float]]:
        if explainer is None or pipe is None:
            return None, None
        try:
            X_trans = pipe[:-1].transform(X_df)
            sv = explainer.shap_values(X_trans)
            # Normalize output across TreeExplainer (binary/list/3D) and LinearExplainer (2D)
            if isinstance(sv, list):
                vec = np.asarray(sv[1][0], dtype=float)
            else:
                arr = np.asarray(sv, dtype=float)
                if arr.ndim == 3:
                    vec = arr[0, :, 1]
                elif arr.ndim == 2:
                    vec = arr[0]
                else:
                    vec = arr.ravel()

            ev = getattr(explainer, "expected_value", None)
            baseline_prob = None
            if ev is not None:
                ev_arr = np.asarray(ev, dtype=float).ravel()
                raw_ev = float(ev_arr[1] if len(ev_arr) > 1 else ev_arr[0])
                clf_name = pipe.named_steps["clf"].__class__.__name__
                # GradientBoosting and LogisticRegression SHAP values are in log-odds space
                if "GradientBoosting" in clf_name or "LogisticRegression" in clf_name:
                    baseline_prob = round(100.0 / (1.0 + math.exp(-raw_ev)), 1)
                else:
                    baseline_prob = round(raw_ev * 100.0, 1)
            return vec, baseline_prob
        except Exception as exc:
            print(f"[ML] SHAP computation error: {exc}")
            return None, None

    def get_model_info(self, disease: str) -> Dict[str, Any]:
        block = self.evaluation_data.get(disease, {})
        return {
            "model_name": block.get("selected_model", "Trained Pipeline"),
            "model_version": block.get("model_version", self.evaluation_data.get("model_version", "2.0.0")),
            "trained_at": block.get("trained_at"),
            "feature_importance": block.get("feature_importance", []),
            "dataset": block.get("dataset", {}),
        }

    # ── Diabetes Prediction ───────────────────────────────────────────────────

    def predict_diabetes(self, data: DiabetesInput) -> DiabetesPredictionOut:
        if self.diabetes_pipeline is None:
            raise ModelUnavailableError(
                "Trained Diabetes ML pipeline is not available. Run 'python train_models.py' in backend/."
            )

        imputed_fields: List[str] = []
        if data.blood_pressure is None:
            imputed_fields.append("Blood Pressure (Diastolic)")
        if data.skin_thickness is None:
            imputed_fields.append("Skin Thickness")
        if data.insulin is None:
            imputed_fields.append("Insulin")
        if data.diabetes_pedigree_function is None:
            imputed_fields.append("Diabetes Pedigree Function")

        X_df = build_diabetes_dataframe([{
            "pregnancies": data.pregnancies if data.pregnancies is not None else 0.0,
            "glucose": data.glucose,
            "blood_pressure": data.blood_pressure if data.blood_pressure is not None else 0.0,
            "skin_thickness": data.skin_thickness if data.skin_thickness is not None else 0.0,
            "insulin": data.insulin if data.insulin is not None else 0.0,
            "bmi": data.bmi,
            "diabetes_pedigree_function": data.diabetes_pedigree_function if data.diabetes_pedigree_function is not None else 0.3725,
            "age": data.age,
        }])

        proba = float(self.diabetes_pipeline.predict_proba(X_df)[0][1]) * 100.0
        shap_vec, baseline_prob = self._compute_shap_vector(
            self.shap_explainer_diab, self.diabetes_pipeline, X_df
        )
        info = self.get_model_info("diabetes")
        factors = self._build_factors(
            feature_names=DIABETES_FEATURE_NAMES,
            raw_values={
                "pregnancies": data.pregnancies if data.pregnancies is not None else 0,
                "glucose": data.glucose,
                "blood_pressure": data.blood_pressure if data.blood_pressure is not None else "Not provided (cohort median)",
                "skin_thickness": data.skin_thickness if data.skin_thickness is not None else "Not provided (cohort median)",
                "insulin": data.insulin if data.insulin is not None else "Not provided (cohort median)",
                "bmi": round(data.bmi, 1),
                "diabetes_pedigree_function": data.diabetes_pedigree_function if data.diabetes_pedigree_function is not None else "Not provided (cohort median)",
                "age": data.age,
            },
            meta=DIABETES_DISPLAY_META,
            shap_vec=shap_vec,
        )
        level = self._risk_level(proba)

        return DiabetesPredictionOut(
            patient_id=data.patient_id,
            probability=round(proba, 1),
            level=level,
            threshold_pct=50.0,
            factors=factors,
            model=f"{info['model_name']} (Pima Dataset)",
            model_version=info["model_version"],
            is_ml_model=True,
            shap_available=shap_vec is not None,
            shap_baseline=baseline_prob,
            imputed_fields=imputed_fields,
            recommendations=self._diabetes_recs(level),
            disclaimer=CLINICAL_DISCLAIMER,
            created_at=datetime.now(timezone.utc),
        )

    # ── Cardiovascular Prediction ─────────────────────────────────────────────

    def predict_cardiovascular(self, data: CardiovascularInput) -> CardiovascularPredictionOut:
        if self.cardio_pipeline is None:
            raise ModelUnavailableError(
                "Trained Cardiovascular ML pipeline is not available. Run 'python train_models.py' in backend/."
            )

        record = {
            "age": data.age,
            "gender": data.gender,
            "gender_code": encode_gender_code(data.gender),
            "height_cm": data.height_cm,
            "weight_kg": data.weight_kg,
            "systolic_bp": data.systolic_bp,
            "diastolic_bp": data.diastolic_bp,
            "cholesterol": data.cholesterol,
            "glucose": data.glucose,
            "smoking": data.smoking,
            "alcohol": data.alcohol,
            "active": data.active,
        }
        X_df = build_cardio_dataframe([record])
        proba = float(self.cardio_pipeline.predict_proba(X_df)[0][1]) * 100.0

        shap_vec, baseline_prob = self._compute_shap_vector(
            self.shap_explainer_cv, self.cardio_pipeline, X_df
        )
        info = self.get_model_info("cardiovascular")

        bmi_val = float(X_df["bmi"].iloc[0])
        pp_val = float(X_df["pulse_pressure"].iloc[0])
        chol_map = {1: "Normal", 2: "Above Normal", 3: "Well Above Normal"}
        gluc_map = {1: "Normal", 2: "Above Normal", 3: "Well Above Normal"}

        raw_display = {
            "age": data.age,
            "gender_code": data.gender,
            "height_cm": data.height_cm if data.height_cm is not None else "Imputed (median)",
            "weight_kg": data.weight_kg if data.weight_kg is not None else "Imputed (median)",
            "bmi": round(bmi_val, 1) if not np.isnan(bmi_val) else "Imputed (median)",
            "systolic_bp": data.systolic_bp,
            "diastolic_bp": data.diastolic_bp,
            "pulse_pressure": round(pp_val, 1),
            "cholesterol": chol_map.get(data.cholesterol, str(data.cholesterol)),
            "glucose": gluc_map.get(data.glucose, str(data.glucose)),
            "smoking": "Yes" if data.smoking else "No",
            "alcohol": "Yes" if data.alcohol else "No",
            "active": "Active" if data.active else "Inactive",
        }

        factors = self._build_factors(
            feature_names=CARDIO_FEATURE_NAMES,
            raw_values=raw_display,
            meta=CARDIO_DISPLAY_META,
            shap_vec=shap_vec,
        )
        level = self._risk_level(proba)

        return CardiovascularPredictionOut(
            patient_id=data.patient_id,
            probability=round(proba, 1),
            level=level,
            threshold_pct=50.0,
            factors=factors,
            model=f"{info['model_name']} (Cardiovascular Dataset)",
            model_version=info["model_version"],
            is_ml_model=True,
            shap_available=shap_vec is not None,
            shap_baseline=baseline_prob,
            recommendations=self._cv_recs(level),
            disclaimer=CLINICAL_DISCLAIMER,
            created_at=datetime.now(timezone.utc),
        )

    @staticmethod
    def _build_factors(
        feature_names: List[str],
        raw_values: Dict[str, Any],
        meta: Dict[str, Dict[str, str]],
        shap_vec: Optional[np.ndarray],
    ) -> List[FactorItem]:
        if shap_vec is None or len(shap_vec) != len(feature_names):
            return []

        abs_sum = float(np.sum(np.abs(shap_vec))) or 1.0
        factors: List[FactorItem] = []
        for idx, fname in enumerate(feature_names):
            sv = float(shap_vec[idx])
            rel_contrib = abs(sv) / abs_sum
            direction = "positive" if sv >= 0 else "negative"
            label = meta.get(fname, {}).get("label", fname)
            unit = meta.get(fname, {}).get("unit", "")
            val = raw_values.get(fname)
            unit_suffix = f" {unit}" if unit and isinstance(val, (int, float)) else ""
            effect_phrase = "pushed the model score higher" if sv >= 0 else "pulled the model score lower"
            explanation = (
                f"{label} ({val}{unit_suffix}) {effect_phrase} "
                f"(SHAP {sv:+.3f}, {rel_contrib * 100:.1f}% of local attribution)."
            )
            factors.append(
                FactorItem(
                    feature=fname,
                    name=label,
                    value=val,
                    contribution=round(rel_contrib, 4),
                    direction=direction,
                    unit=unit,
                    shap_value=round(sv, 4),
                    explanation=explanation,
                )
            )
        factors.sort(key=lambda f: abs(f.shap_value or 0.0), reverse=True)
        return factors

    @staticmethod
    def _diabetes_recs(level: str) -> List[str]:
        if level == "High":
            return [
                "Schedule confirmatory laboratory testing (HbA1c and fasting plasma glucose) with a physician.",
                "Discuss specialist evaluation (Endocrinology / Diabetology) for comprehensive metabolic review.",
                "Review nutrition and physical activity habits with a qualified healthcare professional.",
                "Monitor blood glucose and weight trends as advised by your clinician.",
            ]
        if level == "Moderate":
            return [
                "Consider routine fasting glucose or HbA1c screening at your next primary care visit.",
                "Focus on balanced nutrition, fiber intake, and regular moderate physical activity.",
                "Track weight, BMI, and blood pressure periodically.",
            ]
        return [
            "Maintain balanced nutrition and regular physical activity.",
            "Continue routine preventive check-ups as recommended for your age group.",
        ]

    @staticmethod
    def _cv_recs(level: str) -> List[str]:
        if level == "High":
            return [
                "Consult a physician or cardiologist promptly for formal cardiovascular evaluation.",
                "Discuss blood pressure, fasting lipid profile, and ECG testing with your doctor.",
                "Address modifiable risk factors such as smoking cessation, sodium intake, and physical activity under medical guidance.",
                "If experiencing chest pain, shortness of breath, or dizziness, seek urgent medical care.",
            ]
        if level == "Moderate":
            return [
                "Schedule a preventive check-up for blood pressure and lipid panel monitoring.",
                "Adopt heart-healthy lifestyle habits (regular aerobic activity, balanced diet, avoiding tobacco).",
                "Re-evaluate blood pressure and metabolic markers periodically with a clinician.",
            ]
        return [
            "Continue heart-healthy lifestyle habits and routine blood pressure checks.",
            "Maintain regular physical activity and balanced nutrition.",
        ]

    @staticmethod
    def _risk_level(proba: float) -> str:
        # Documented clinical screening bands around the 50% classifier decision boundary
        if proba >= 65.0:
            return "High"
        if proba >= 35.0:
            return "Moderate"
        return "Low"


ml_service = MLService()
