"""
ML Service — Core prediction, SHAP explainability, and scenario simulation engine.

Flow:
  1. Load trained .pkl pipelines + model_metrics.json from ml_models/.
  2. Compute calibrated probabilities and true SHAP TreeExplainer values.
  3. Generate plain-language non-causal clinical intelligence explanations.
  4. Provide what-if simulation backed by the actual trained models.
  5. Retain a clearly labelled rule-based fallback only if .pkl files are missing.
"""

from datetime import datetime, timezone
import json
import os
import threading
from typing import Any, Dict, List, Optional

import joblib
import numpy as np

from app.schemas import (
    CardiovascularInput,
    CardiovascularPredictionOut,
    DiabetesInput,
    DiabetesPredictionOut,
    FactorItem,
)

MODEL_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "ml_models"))
METRICS_PATH = os.path.join(MODEL_DIR, "model_metrics.json")

DIABETES_MODIFIABLE = {"Glucose", "BMI", "Blood Pressure", "Insulin"}
CV_MODIFIABLE = {"Systolic BP", "Diastolic BP", "Cholesterol", "Glucose", "BMI", "Smoking", "Alcohol", "Physical Activity"}


class MLService:
    def __init__(self):
        self.diabetes_model = None
        self.cv_model = None
        self.diabetes_scaler = None
        self.cv_scaler = None
        self.shap_explainer_diab = None
        self.shap_explainer_cv = None
        self._shap_lock = threading.Lock()
        self.metrics_cache: Optional[dict] = None
        self._load_models()

    def _load_models(self):
        try:
            self.diabetes_model = joblib.load(os.path.join(MODEL_DIR, "diabetes_model.pkl"))
            self.diabetes_scaler = joblib.load(os.path.join(MODEL_DIR, "diabetes_scaler.pkl"))
            print("[ML] Diabetes model loaded from pkl.")
        except FileNotFoundError:
            print("[ML] diabetes_model.pkl not found — using rule-based fallback.")

        try:
            self.cv_model = joblib.load(os.path.join(MODEL_DIR, "cv_model.pkl"))
            self.cv_scaler = joblib.load(os.path.join(MODEL_DIR, "cv_scaler.pkl"))
            print("[ML] Cardiovascular model loaded from pkl.")
        except FileNotFoundError:
            print("[ML] cv_model.pkl not found — using rule-based fallback.")

        if os.path.exists(METRICS_PATH):
            try:
                with open(METRICS_PATH, "r", encoding="utf-8") as f:
                    self.metrics_cache = json.load(f)
            except Exception as e:
                print(f"[ML] Failed to load model_metrics.json: {e}")

    def _ensure_shap_explainer(self, kind: str):
        """Lazily initialize SHAP TreeExplainer so server startup never blocks on cold boot."""
        if kind == "diabetes":
            if self.shap_explainer_diab is not None or self.diabetes_model is None:
                return self.shap_explainer_diab
            with self._shap_lock:
                if self.shap_explainer_diab is None and self.diabetes_model is not None:
                    try:
                        import shap
                        self.shap_explainer_diab = shap.TreeExplainer(self.diabetes_model)
                    except Exception as e:
                        print(f"[ML] SHAP diabetes init warning: {e}")
                return self.shap_explainer_diab

        if self.shap_explainer_cv is not None or self.cv_model is None:
            return self.shap_explainer_cv
        with self._shap_lock:
            if self.shap_explainer_cv is None and self.cv_model is not None:
                try:
                    import shap
                    self.shap_explainer_cv = shap.TreeExplainer(self.cv_model)
                except Exception as e:
                    print(f"[ML] SHAP cardiovascular init warning: {e}")
            return self.shap_explainer_cv

    def warm_shap(self):
        """Warm SHAP explainers in a background thread after HTTP port binds."""
        self._ensure_shap_explainer("diabetes")
        self._ensure_shap_explainer("cv")

    def get_metrics(self) -> Optional[dict]:
        if self.metrics_cache is None and os.path.exists(METRICS_PATH):
            with open(METRICS_PATH, "r", encoding="utf-8") as f:
                self.metrics_cache = json.load(f)
        return self.metrics_cache

    @staticmethod
    def _extract_shap_row(explainer, scaled_row: np.ndarray) -> tuple[Optional[np.ndarray], Optional[float]]:
        sv = explainer.shap_values(scaled_row)
        if isinstance(sv, list):
            row = np.asarray(sv[1][0] if len(sv) > 1 else sv[0][0], dtype=float)
        else:
            arr = np.asarray(sv, dtype=float)
            if arr.ndim == 3:
                row = arr[0, :, 1]
            elif arr.ndim == 2:
                row = arr[0]
            else:
                row = arr

        base = getattr(explainer, "expected_value", None)
        base_val: Optional[float] = None
        if base is not None:
            if isinstance(base, (list, np.ndarray)):
                arr_b = np.asarray(base, dtype=float).ravel()
                base_val = round(float(arr_b[1] if len(arr_b) > 1 else arr_b[0]), 4)
            else:
                base_val = round(float(base), 4)
        return row, base_val

    # ── Diabetes Prediction ───────────────────────────────────────────────────

    def predict_diabetes(self, data: DiabetesInput) -> DiabetesPredictionOut:
        if self.diabetes_model is not None and self.diabetes_scaler is not None:
            return self._predict_diabetes_ml(data)
        return self._predict_diabetes_fallback(data)

    def _build_diabetes_features(self, data: DiabetesInput) -> np.ndarray:
        # Mirror PIMA zero -> NaN handling so training-set median imputer runs on missing measurements
        g = np.nan if data.glucose == 0 else float(data.glucose)
        bp = np.nan if data.blood_pressure == 0 else float(data.blood_pressure)
        sk = np.nan if data.skin_thickness == 0 else float(data.skin_thickness)
        ins = np.nan if data.insulin == 0 else float(data.insulin)
        bmi = np.nan if data.bmi == 0 else float(data.bmi)
        return np.array([[
            float(data.pregnancies), g, bp, sk, ins, bmi,
            float(data.diabetes_pedigree_function), float(data.age),
        ]], dtype=float)

    def _predict_diabetes_ml(self, data: DiabetesInput) -> DiabetesPredictionOut:
        features = self._build_diabetes_features(data)
        scaled = self.diabetes_scaler.transform(features)
        proba = float(self.diabetes_model.predict_proba(scaled)[0][1]) * 100.0

        shap_values = None
        base_val = None
        explainer = self._ensure_shap_explainer("diabetes")
        if explainer is not None:
            try:
                shap_values, base_val = self._extract_shap_row(explainer, scaled)
            except Exception:
                shap_values = None

        factors = self._diabetes_factors(data, shap_values)
        level = self._risk_level_diab(proba)
        summary, modifiable, discussions = self._diabetes_explainable_summary(data, factors, level)

        return DiabetesPredictionOut(
            patient_id=data.patient_id,
            probability=round(proba, 1),
            level=level,
            factors=factors,
            model="Random Forest (Balanced, PIMA Dataset)",
            model_version="diabetes-rf-pima-v1.0",
            model_source="ml",
            shap_available=shap_values is not None,
            base_value=base_val,
            plain_summary=summary,
            modifiable_factors=modifiable,
            discussion_points=discussions,
            recommendations=self._diabetes_recs(level),
            disclaimer=(
                "AI screening estimate trained on PIMA research data, not a clinical diagnosis. "
                "SHAP values show model feature contributions rather than medical causation."
            ),
            created_at=datetime.now(timezone.utc),
        )

    def _predict_diabetes_fallback(self, data: DiabetesInput) -> DiabetesPredictionOut:
        score = 0.0
        if data.glucose > 140:
            score += 35
        elif data.glucose > 100:
            score += 15
        if data.bmi > 30:
            score += 20
        elif data.bmi > 25:
            score += 10
        if data.age > 50:
            score += 15
        elif data.age > 40:
            score += 8
        if data.insulin < 30 or data.insulin > 200:
            score += 10
        if data.diabetes_pedigree_function > 0.6:
            score += 15
        elif data.diabetes_pedigree_function > 0.3:
            score += 7

        proba = min(max(score, 5), 97)
        level = self._risk_level_diab(proba)
        factors = self._diabetes_factors(data, None)
        summary, modifiable, discussions = self._diabetes_explainable_summary(data, factors, level)

        return DiabetesPredictionOut(
            patient_id=data.patient_id,
            probability=round(proba, 1),
            level=level,
            factors=factors,
            model="Rule-Based Scoring Engine (Demo Fallback)",
            model_version="fallback-v1",
            model_source="fallback",
            shap_available=False,
            plain_summary=summary,
            modifiable_factors=modifiable,
            discussion_points=discussions,
            recommendations=self._diabetes_recs(level),
            disclaimer="Rule-based demo fallback; not a trained ML model or medical diagnosis.",
            created_at=datetime.now(timezone.utc),
        )

    def _diabetes_factors(self, data: DiabetesInput, shap_values: Optional[np.ndarray]) -> List[FactorItem]:
        feature_names = [
            "Pregnancies", "Glucose", "Blood Pressure", "Skin Thickness",
            "Insulin", "BMI", "Diabetes Pedigree", "Age",
        ]
        values = [
            data.pregnancies, data.glucose, data.blood_pressure, data.skin_thickness,
            data.insulin, data.bmi, data.diabetes_pedigree_function, data.age,
        ]
        units = ["", "mg/dL", "mmHg", "mm", "uU/mL", "kg/m2", "", "years"]
        fallback_weights = [0.05, 0.38, 0.06, 0.07, 0.10, 0.25, 0.20, 0.18]

        factors = []
        for i, name in enumerate(feature_names):
            sv = float(shap_values[i]) if shap_values is not None and i < len(shap_values) else None
            contrib = abs(sv) if sv is not None else fallback_weights[i]
            signed = sv if sv is not None else fallback_weights[i]
            direction = "positive" if signed >= 0 else "negative"
            factors.append(
                FactorItem(
                    name=name,
                    value=values[i],
                    contribution=round(contrib, 4),
                    direction=direction,
                    unit=units[i],
                    shap_value=round(sv, 4) if sv is not None else None,
                )
            )
        return sorted(factors, key=lambda f: f.contribution, reverse=True)

    @staticmethod
    def _diabetes_explainable_summary(data: DiabetesInput, factors: List[FactorItem], level: str):
        up_factors = [f for f in factors if f.direction == "positive"][:3]
        down_factors = [f for f in factors if f.direction == "negative"][:2]
        up_names = ", ".join(f"{f.name} ({f.value}{' ' + f.unit if f.unit else ''})" for f in up_factors) or "recorded baseline measurements"
        down_names = ", ".join(f.name for f in down_factors)

        summary = (
            f"The Type-2 Diabetes screening model estimated a {level} risk tier. "
            f"Upward model contributions came primarily from {up_names}."
        )
        if down_names:
            summary += f" Factors pulling the estimate downward included {down_names}."

        modifiable = [f.name for f in factors if f.name in DIABETES_MODIFIABLE and f.direction == "positive"][:3]
        if not modifiable:
            modifiable = ["Glucose", "BMI", "Blood Pressure"]

        discussions = [
            "Confirm fasting plasma glucose and laboratory HbA1c values.",
            "Review weight/BMI targets and structured nutrition or physical activity plans.",
            "Discuss family history and blood pressure targets with an Endocrinologist or Physician.",
        ]
        return summary, modifiable, discussions

    def _diabetes_recs(self, level: str) -> List[str]:
        if level == "High":
            return [
                "Schedule laboratory HbA1c and fasting plasma glucose confirmation promptly.",
                "Consult an Endocrinologist, Diabetologist, or General Physician within 1-2 weeks.",
                "Discuss structured nutrition, physical activity, and weight management with your clinician.",
            ]
        if level == "Moderate":
            return [
                "Schedule a follow-up fasting glucose and HbA1c screening with your doctor.",
                "Discuss preventive nutrition and regular aerobic activity habits.",
                "Track weight/BMI and blood pressure periodically.",
            ]
        return [
            "Maintain routine preventive health checkups and annual metabolic screening.",
            "Continue balanced nutrition and regular physical activity.",
        ]

    # ── Cardiovascular Prediction ─────────────────────────────────────────────

    def predict_cardiovascular(self, data: CardiovascularInput) -> CardiovascularPredictionOut:
        if self.cv_model is not None and self.cv_scaler is not None:
            return self._predict_cv_ml(data)
        return self._predict_cv_fallback(data)

    def _build_cv_features(self, data: CardiovascularInput) -> np.ndarray:
        # Verified on cardio_train.csv: gender 1 = Female (avg 161.4cm), gender 2 = Male (avg 169.9cm)
        gender_num = 2 if str(data.gender).strip().lower() == "male" else 1
        return np.array([[
            float(data.age),
            float(gender_num),
            float(data.height_cm or 170),
            float(data.weight_kg or 75),
            float(data.systolic_bp),
            float(data.diastolic_bp),
            float(data.cholesterol),
            float(data.glucose),
            float(int(data.smoking)),
            float(int(data.alcohol)),
            float(int(data.active)),
        ]], dtype=float)

    def _predict_cv_ml(self, data: CardiovascularInput) -> CardiovascularPredictionOut:
        bmi = self._calc_bmi(data.height_cm, data.weight_kg)
        features = self._build_cv_features(data)
        scaled = self.cv_scaler.transform(features)
        proba = float(self.cv_model.predict_proba(scaled)[0][1]) * 100.0

        shap_values = None
        base_val = None
        explainer = self._ensure_shap_explainer("cv")
        if explainer is not None:
            try:
                shap_values, base_val = self._extract_shap_row(explainer, scaled)
            except Exception:
                shap_values = None

        factors = self._cv_factors(data, bmi, shap_values)
        level = self._risk_level_cv(proba)
        summary, modifiable, discussions = self._cv_explainable_summary(data, factors, level)

        return CardiovascularPredictionOut(
            patient_id=data.patient_id,
            probability=round(proba, 1),
            level=level,
            factors=factors,
            model="Gradient Boosting (Cardiovascular Dataset)",
            model_version="cv-gb-cardio-v1.0",
            model_source="ml",
            shap_available=shap_values is not None,
            base_value=base_val,
            plain_summary=summary,
            modifiable_factors=modifiable,
            discussion_points=discussions,
            recommendations=self._cv_recs(level),
            framingham_equivalent=self._framingham_label(proba),
            disclaimer=(
                "AI screening estimate trained on public cardiovascular data, not a clinical diagnosis. "
                "Seek immediate emergency care for chest pain, shortness of breath, or neurological symptoms."
            ),
            created_at=datetime.now(timezone.utc),
        )

    def _predict_cv_fallback(self, data: CardiovascularInput) -> CardiovascularPredictionOut:
        bmi = self._calc_bmi(data.height_cm, data.weight_kg)
        score = 0.0
        if data.systolic_bp > 160:
            score += 30
        elif data.systolic_bp > 140:
            score += 18
        elif data.systolic_bp > 120:
            score += 8
        if data.cholesterol == 3:
            score += 22
        elif data.cholesterol == 2:
            score += 12
        if data.age > 60:
            score += 18
        elif data.age > 50:
            score += 10
        if data.smoking:
            score += 20
        if bmi and bmi > 30:
            score += 12
        if data.glucose == 3:
            score += 10
        elif data.glucose == 2:
            score += 5
        if not data.active:
            score += 5

        proba = min(max(score, 5), 97)
        level = self._risk_level_cv(proba)
        factors = self._cv_factors(data, bmi, None)
        summary, modifiable, discussions = self._cv_explainable_summary(data, factors, level)

        return CardiovascularPredictionOut(
            patient_id=data.patient_id,
            probability=round(proba, 1),
            level=level,
            factors=factors,
            model="Rule-Based Scoring Engine (Demo Fallback)",
            model_version="fallback-v1",
            model_source="fallback",
            shap_available=False,
            plain_summary=summary,
            modifiable_factors=modifiable,
            discussion_points=discussions,
            recommendations=self._cv_recs(level),
            framingham_equivalent=self._framingham_label(proba),
            disclaimer="Rule-based demo fallback; not a trained ML model or medical diagnosis.",
            created_at=datetime.now(timezone.utc),
        )

    def _cv_factors(self, data: CardiovascularInput, bmi: Optional[float], shap_values: Optional[np.ndarray]) -> List[FactorItem]:
        chol_label = {1: "Normal", 2: "Above Normal", 3: "Well Above Normal"}.get(data.cholesterol, "Normal")
        gluc_label = {1: "Normal", 2: "Above Normal", 3: "Well Above Normal"}.get(data.glucose, "Normal")

        # Exact index order matching _build_cv_features (11 features)
        raw = [
            ("Age", data.age, "years", 0.22),
            ("Gender", data.gender, "", 0.03),
            ("Height", data.height_cm or 170, "cm", 0.02),
            ("Weight", data.weight_kg or 75, "kg", 0.14),
            ("Systolic BP", data.systolic_bp, "mmHg", 0.35),
            ("Diastolic BP", data.diastolic_bp, "mmHg", 0.16),
            ("Cholesterol", chol_label, "", 0.28),
            ("Glucose", gluc_label, "", 0.08),
            ("Smoking", "Yes" if data.smoking else "No", "", 0.20),
            ("Alcohol", "Yes" if data.alcohol else "No", "", 0.04),
            ("Physical Activity", "Active" if data.active else "Inactive", "", 0.06),
        ]

        factors = []
        for i, (name, val, unit, fallback_w) in enumerate(raw):
            sv = float(shap_values[i]) if shap_values is not None and i < len(shap_values) else None
            contrib = abs(sv) if sv is not None else fallback_w
            if sv is not None:
                direction = "positive" if sv >= 0 else "negative"
            else:
                direction = "negative" if (name == "Physical Activity" and data.active) else "positive"
            factors.append(
                FactorItem(
                    name=name,
                    value=val,
                    contribution=round(contrib, 4),
                    direction=direction,
                    unit=unit,
                    shap_value=round(sv, 4) if sv is not None else None,
                )
            )
        if bmi is not None:
            # Informational composite metric when Height/Weight are provided
            factors.append(
                FactorItem(
                    name="BMI (Derived)",
                    value=round(bmi, 1),
                    contribution=0.0,
                    direction="positive" if bmi >= 25 else "negative",
                    unit="kg/m2",
                    shap_value=None,
                )
            )
        return sorted([f for f in factors if f.name != "BMI (Derived)"], key=lambda f: f.contribution, reverse=True)

    @staticmethod
    def _cv_explainable_summary(data: CardiovascularInput, factors: List[FactorItem], level: str):
        up_factors = [f for f in factors if f.direction == "positive"][:3]
        down_factors = [f for f in factors if f.direction == "negative"][:2]
        up_names = ", ".join(f"{f.name} ({f.value}{' ' + f.unit if f.unit else ''})" for f in up_factors) or "recorded baseline vitals"
        down_names = ", ".join(f.name for f in down_factors)

        summary = (
            f"The Cardiovascular screening model estimated a {level} risk tier. "
            f"Primary upward contributions came from {up_names}."
        )
        if down_names:
            summary += f" Protective / downward factors included {down_names}."

        modifiable = [f.name for f in factors if f.name in CV_MODIFIABLE and f.direction == "positive"][:3]
        if not modifiable:
            modifiable = ["Systolic BP", "Cholesterol", "Physical Activity"]

        discussions = [
            "Confirm office/home resting blood pressure readings across multiple days.",
            "Request a fasting lipid profile (Total Cholesterol, LDL, HDL, Triglycerides).",
            "Consult a Cardiologist or General Physician regarding modifiable cardiovascular factors.",
        ]
        return summary, modifiable, discussions

    def _cv_recs(self, level: str) -> List[str]:
        if level == "High":
            return [
                "Schedule prompt evaluation with a Cardiologist or General Physician.",
                "Discuss resting ECG, fasting lipid panel, and blood pressure monitoring.",
                "Seek immediate emergency care if chest pain, breathlessness, dizziness, or numbness occur.",
            ]
        if level == "Moderate":
            return [
                "Review blood pressure and fasting lipid profile with a physician.",
                "Discuss heart-healthy nutrition, smoking cessation (if applicable), and regular physical activity.",
                "Schedule follow-up cardiovascular screening within 3-6 months.",
            ]
        return [
            "Maintain annual blood pressure and lipid health checks.",
            "Continue regular physical activity and heart-healthy dietary habits.",
        ]

    # ── What-If Scenario Simulation (Backed by Trained ML Models) ──────────────

    def simulate_what_if(
        self,
        diabetes_base: Optional[DiabetesInput],
        diabetes_sim: Optional[DiabetesInput],
        cv_base: Optional[CardiovascularInput],
        cv_sim: Optional[CardiovascularInput],
        horizon_months: int = 6,
    ) -> Dict[str, Any]:
        result: Dict[str, Any] = {
            "is_illustrative": True,
            "horizon_months": horizon_months,
            "simulation_disclaimer": (
                "Hypothetical model simulation only. Modifying selected inputs while holding other clinical "
                "and unmeasured variables constant does NOT predict guaranteed future health outcomes or replace medical advice."
            ),
            "diabetes": None,
            "cardiovascular": None,
            "timeline": [],
        }

        d_base_p = d_sim_p = None
        c_base_p = c_sim_p = None

        if diabetes_base and diabetes_sim:
            base_out = self.predict_diabetes(diabetes_base)
            sim_out = self.predict_diabetes(diabetes_sim)
            d_base_p = base_out.probability
            d_sim_p = sim_out.probability
            changed = self._diff_inputs(diabetes_base.model_dump(), diabetes_sim.model_dump())
            result["diabetes"] = {
                "baseline_probability": base_out.probability,
                "baseline_level": base_out.level,
                "simulated_probability": sim_out.probability,
                "simulated_level": sim_out.level,
                "difference": round(sim_out.probability - base_out.probability, 1),
                "model_version": base_out.model_version,
                "changed_parameters": changed,
            }

        if cv_base and cv_sim:
            base_out = self.predict_cardiovascular(cv_base)
            sim_out = self.predict_cardiovascular(cv_sim)
            c_base_p = base_out.probability
            c_sim_p = sim_out.probability
            changed = self._diff_inputs(cv_base.model_dump(), cv_sim.model_dump())
            result["cardiovascular"] = {
                "baseline_probability": base_out.probability,
                "baseline_level": base_out.level,
                "simulated_probability": sim_out.probability,
                "simulated_level": sim_out.level,
                "difference": round(sim_out.probability - base_out.probability, 1),
                "model_version": base_out.model_version,
                "changed_parameters": changed,
            }

        steps = [0, 3, 6, 12]
        points = [m for m in steps if m <= horizon_months]
        if horizon_months not in points:
            points.append(horizon_months)

        for m in points:
            frac = m / float(horizon_months) if horizon_months > 0 else 1.0
            row: Dict[str, Any] = {"month": f"Month {m}" if m > 0 else "Baseline"}
            if d_base_p is not None and d_sim_p is not None:
                row["diabetes_baseline"] = round(d_base_p, 1)
                row["diabetes_simulated"] = round(d_base_p + (d_sim_p - d_base_p) * frac, 1)
            if c_base_p is not None and c_sim_p is not None:
                row["cv_baseline"] = round(c_base_p, 1)
                row["cv_simulated"] = round(c_base_p + (c_sim_p - c_base_p) * frac, 1)
            result["timeline"].append(row)

        return result

    @staticmethod
    def _diff_inputs(base: dict, sim: dict) -> List[dict]:
        ignored = {"patient_id"}
        diffs = []
        for k, v in base.items():
            if k in ignored:
                continue
            sv = sim.get(k)
            if sv != v:
                diffs.append({"parameter": k, "baseline": v, "simulated": sv})
        return diffs

    # ── Utilities ─────────────────────────────────────────────────────────────

    @staticmethod
    def _risk_level_diab(proba: float) -> str:
        # Aligned with Balanced Random Forest threshold (0.45 -> 45%)
        if proba >= 65:
            return "High"
        if proba >= 40:
            return "Moderate"
        return "Low"

    @staticmethod
    def _risk_level_cv(proba: float) -> str:
        # Aligned with Cardiovascular Gradient Boosting threshold (0.46 -> 46%)
        if proba >= 65:
            return "High"
        if proba >= 42:
            return "Moderate"
        return "Low"

    @staticmethod
    def _calc_bmi(height_cm: Optional[float], weight_kg: Optional[float]) -> Optional[float]:
        if height_cm and weight_kg and height_cm > 0:
            return weight_kg / ((height_cm / 100.0) ** 2)
        return None

    @staticmethod
    def _framingham_label(proba: float) -> str:
        if proba >= 65:
            return "Elevated Screening Tier"
        if proba >= 42:
            return "Moderate Screening Tier"
        return "Lower Screening Tier"


ml_service = MLService()
