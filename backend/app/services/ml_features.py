"""
Shared feature schema, units, cleaning rules, and feature builders
used identically by both training (train_models.py) and inference (ml_service.py).
"""

import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional

DIABETES_FEATURE_NAMES: List[str] = [
    "pregnancies",
    "glucose",
    "blood_pressure",
    "skin_thickness",
    "insulin",
    "bmi",
    "diabetes_pedigree_function",
    "age",
]

DIABETES_DISPLAY_META: Dict[str, Dict[str, str]] = {
    "pregnancies": {"label": "Pregnancies", "unit": ""},
    "glucose": {"label": "Glucose", "unit": "mg/dL"},
    "blood_pressure": {"label": "Blood Pressure (Diastolic)", "unit": "mmHg"},
    "skin_thickness": {"label": "Skin Thickness", "unit": "mm"},
    "insulin": {"label": "Insulin", "unit": "μU/mL"},
    "bmi": {"label": "BMI", "unit": "kg/m²"},
    "diabetes_pedigree_function": {"label": "Diabetes Pedigree Function", "unit": ""},
    "age": {"label": "Age", "unit": "years"},
}

# Columns in Pima Indians Diabetes where 0 encodes missing clinical measurement
DIABETES_ZERO_AS_MISSING = ["glucose", "blood_pressure", "skin_thickness", "insulin", "bmi"]

CARDIO_FEATURE_NAMES: List[str] = [
    "age",
    "gender_code",
    "height_cm",
    "weight_kg",
    "bmi",
    "systolic_bp",
    "diastolic_bp",
    "pulse_pressure",
    "cholesterol",
    "glucose",
    "smoking",
    "alcohol",
    "active",
]

CARDIO_DISPLAY_META: Dict[str, Dict[str, str]] = {
    "age": {"label": "Age", "unit": "years"},
    "gender_code": {"label": "Gender", "unit": ""},
    "height_cm": {"label": "Height", "unit": "cm"},
    "weight_kg": {"label": "Weight", "unit": "kg"},
    "bmi": {"label": "BMI", "unit": "kg/m²"},
    "systolic_bp": {"label": "Systolic BP", "unit": "mmHg"},
    "diastolic_bp": {"label": "Diastolic BP", "unit": "mmHg"},
    "pulse_pressure": {"label": "Pulse Pressure", "unit": "mmHg"},
    "cholesterol": {"label": "Cholesterol Level", "unit": ""},
    "glucose": {"label": "Glucose Level", "unit": ""},
    "smoking": {"label": "Smoking Status", "unit": ""},
    "alcohol": {"label": "Alcohol Consumption", "unit": ""},
    "active": {"label": "Physical Activity", "unit": ""},
}


def build_diabetes_dataframe(records: List[Dict[str, Any]]) -> pd.DataFrame:
    """Build a DataFrame with exact column order and zero-to-NaN missing handling."""
    df = pd.DataFrame(records)[DIABETES_FEATURE_NAMES].astype(float)
    for col in DIABETES_ZERO_AS_MISSING:
        df[col] = df[col].replace(0.0, np.nan)
    return df


def encode_gender_code(gender: Optional[str]) -> float:
    """
    Match Kaggle Cardiovascular Disease dataset encoding verified via height EDA:
    1 = Female (mean height 161.4 cm), 2 = Male (mean height 169.9 cm).
    """
    g = (gender or "").strip().lower()
    if g in ("male", "m", "2"):
        return 2.0
    if g in ("female", "f", "1"):
        return 1.0
    return np.nan


def build_cardio_dataframe(records: List[Dict[str, Any]]) -> pd.DataFrame:
    """Build a DataFrame for cardiovascular model with identical engineered features."""
    rows = []
    for r in records:
        h = r.get("height_cm")
        w = r.get("weight_kg")
        h_val = float(h) if h is not None and float(h) > 0 else np.nan
        w_val = float(w) if w is not None and float(w) > 0 else np.nan
        bmi = (
            round(w_val / ((h_val / 100.0) ** 2), 2)
            if not np.isnan(h_val) and not np.isnan(w_val)
            else np.nan
        )
        sbp = float(r["systolic_bp"])
        dbp = float(r["diastolic_bp"])
        pp = sbp - dbp
        rows.append({
            "age": float(r["age"]),
            "gender_code": float(r.get("gender_code") if r.get("gender_code") is not None else encode_gender_code(r.get("gender"))),
            "height_cm": h_val,
            "weight_kg": w_val,
            "bmi": bmi,
            "systolic_bp": sbp,
            "diastolic_bp": dbp,
            "pulse_pressure": pp,
            "cholesterol": float(r["cholesterol"]),
            "glucose": float(r["glucose"]),
            "smoking": float(int(bool(r["smoking"]))),
            "alcohol": float(int(bool(r["alcohol"]))),
            "active": float(int(bool(r["active"]))),
        })
    return pd.DataFrame(rows)[CARDIO_FEATURE_NAMES]
