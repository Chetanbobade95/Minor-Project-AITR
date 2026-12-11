"""
Analytics & Model Performance Router — 100% database-driven analytics
and real held-out model evaluation metrics from backend/ml_models/model_evaluation.json.
"""

from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth import require_role
from app.database import AlertDB, FollowUpDB, PatientDB, PredictionDB, UserDB, get_db
from app.schemas import ModelMetrics, ModelPerformanceOut
from app.services.ml_service import ml_service

router = APIRouter()


def _parse_cutoff(date_range: str) -> Optional[datetime]:
    now = datetime.now(timezone.utc)
    if date_range == "7d":
        return now - timedelta(days=7)
    if date_range == "30d":
        return now - timedelta(days=30)
    if date_range == "90d":
        return now - timedelta(days=90)
    return None


def _as_aware_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


@router.get("/analytics")
def get_analytics(
    date_range: str = Query("all", pattern="^(7d|30d|90d|all)$"),
    disease: str = Query("all", pattern="^(all|diabetes|cardiovascular)$"),
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    cutoff = _parse_cutoff(date_range)

    all_patients = db.query(PatientDB).order_by(PatientDB.registered_at.desc()).all()
    patients = [
        p for p in all_patients
        if not cutoff or (_as_aware_utc(p.registered_at) and _as_aware_utc(p.registered_at) >= cutoff)
    ]

    preds_q = db.query(PredictionDB).order_by(PredictionDB.created_at.asc())
    all_preds = preds_q.all()
    preds = [
        pr for pr in all_preds
        if (not cutoff or (_as_aware_utc(pr.created_at) and _as_aware_utc(pr.created_at) >= cutoff))
        and (disease == "all" or pr.prediction_type == disease)
    ]

    diab_preds = [p for p in preds if p.prediction_type == "diabetes"]
    cv_preds = [p for p in preds if p.prediction_type == "cardiovascular"]

    unread_alerts = db.query(AlertDB).filter(AlertDB.is_read == False).count()  # noqa: E712
    pending_followups = db.query(FollowUpDB).filter(FollowUpDB.status != "Completed").count()

    # Latest prediction per patient for risk distribution
    latest_diab = {}
    latest_cv = {}
    for pr in all_preds:
        if not pr.patient_id:
            continue
        if pr.prediction_type == "diabetes":
            latest_diab[pr.patient_id] = pr
        elif pr.prediction_type == "cardiovascular":
            latest_cv[pr.patient_id] = pr

    diab_counts = {"Low": 0, "Moderate": 0, "High": 0}
    for pr in diab_preds:
        if pr.risk_level in diab_counts:
            diab_counts[pr.risk_level] += 1

    cv_counts = {"Low": 0, "Moderate": 0, "High": 0}
    for pr in cv_preds:
        if pr.risk_level in cv_counts:
            cv_counts[pr.risk_level] += 1

    high_risk_patient_ids = {
        pid for pid, pr in latest_diab.items() if pr.risk_level == "High"
    } | {
        pid for pid, pr in latest_cv.items() if pr.risk_level == "High"
    }

    # Prediction trends by date
    trend_map = defaultdict(lambda: {"date": "", "screened": 0, "diabetesHigh": 0, "cvHigh": 0})
    for pr in preds:
        dkey = pr.created_at.strftime("%Y-%m-%d") if pr.created_at else "Unknown"
        trend_map[dkey]["date"] = dkey
        trend_map[dkey]["screened"] += 1
        if pr.prediction_type == "diabetes" and pr.risk_level == "High":
            trend_map[dkey]["diabetesHigh"] += 1
        if pr.prediction_type == "cardiovascular" and pr.risk_level == "High":
            trend_map[dkey]["cvHigh"] += 1
    prediction_trends = sorted(trend_map.values(), key=lambda x: x["date"])

    # Age distribution from real registered patients
    age_buckets = [
        ("1-29", 1, 29),
        ("30-39", 30, 39),
        ("40-49", 40, 49),
        ("50-59", 50, 59),
        ("60-69", 60, 69),
        ("70+", 70, 150),
    ]
    age_distribution = []
    for label, lo, hi in age_buckets:
        grp = [p for p in patients if lo <= p.age <= hi]
        d_high = sum(1 for p in grp if p.id in latest_diab and latest_diab[p.id].risk_level == "High")
        c_high = sum(1 for p in grp if p.id in latest_cv and latest_cv[p.id].risk_level == "High")
        age_distribution.append({
            "ageGroup": label,
            "patients": len(grp),
            "diabetesHigh": d_high,
            "cvHigh": c_high,
        })

    # BMI distribution from real patients
    bmi_cats = {"Underweight": 0, "Normal": 0, "Overweight": 0, "Obese": 0, "Unknown": 0}
    for p in patients:
        if p.bmi is None:
            bmi_cats["Unknown"] += 1
        elif p.bmi < 18.5:
            bmi_cats["Underweight"] += 1
        elif p.bmi < 25:
            bmi_cats["Normal"] += 1
        elif p.bmi < 30:
            bmi_cats["Overweight"] += 1
        else:
            bmi_cats["Obese"] += 1
    bmi_distribution = [{"category": k, "count": v} for k, v in bmi_cats.items() if v > 0 or k != "Unknown"]

    # Gender distribution
    gender_stats = []
    for g in ("Male", "Female", "Other"):
        grp = [p for p in patients if p.gender == g]
        if not grp:
            continue
        d_high = sum(1 for p in grp if p.id in latest_diab and latest_diab[p.id].risk_level == "High")
        c_high = sum(1 for p in grp if p.id in latest_cv and latest_cv[p.id].risk_level == "High")
        gender_stats.append({
            "gender": g,
            "patients": len(grp),
            "diabetesHigh": d_high,
            "cvHigh": c_high,
        })

    # Clinical parameter distribution (Systolic BP from patients + Glucose from diabetes predictions)
    bp_values = [p.systolic_bp for p in patients if p.systolic_bp is not None]
    gluc_values = []
    for pr in diab_preds:
        try:
            inp = json.loads(pr.input_data or "{}")
            if inp.get("glucose") is not None:
                gluc_values.append(float(inp["glucose"]))
        except Exception:
            pass

    avg_age = round(sum(p.age for p in patients) / len(patients), 1) if patients else None
    avg_bmi = round(sum(p.bmi for p in patients if p.bmi) / len([p for p in patients if p.bmi]), 1) if any(p.bmi for p in patients) else None

    recent_predictions = [
        {
            "id": pr.id,
            "patient_id": pr.patient_id or "ADHOC",
            "prediction_type": pr.prediction_type,
            "probability": pr.probability,
            "risk_level": pr.risk_level,
            "model_name": pr.model_name,
            "created_at": pr.created_at.isoformat() if pr.created_at else None,
        }
        for pr in sorted(preds, key=lambda x: x.id, reverse=True)[:8]
    ]

    return {
        "filters": {"date_range": date_range, "disease": disease},
        "totalPatients": len(patients),
        "totalPatientsAllTime": len(all_patients),
        "totalPredictions": len(preds),
        "diabetesPredictions": len(diab_preds),
        "cvPredictions": len(cv_preds),
        "diabetesHighRisk": diab_counts["High"],
        "cvHighRisk": cv_counts["High"],
        "highRiskPatientsCount": len(high_risk_patient_ids),
        "requireAttention": unread_alerts,
        "pendingFollowUps": pending_followups,
        "averageAge": avg_age,
        "averageBmi": avg_bmi,
        "clinicalSummary": {
            "avgSystolicBp": round(sum(bp_values) / len(bp_values), 1) if bp_values else None,
            "bpCount": len(bp_values),
            "avgGlucose": round(sum(gluc_values) / len(gluc_values), 1) if gluc_values else None,
            "glucoseCount": len(gluc_values),
        },
        "riskDistribution": [
            {"name": "Low Risk", "diabetes": diab_counts["Low"], "cardiovascular": cv_counts["Low"]},
            {"name": "Moderate Risk", "diabetes": diab_counts["Moderate"], "cardiovascular": cv_counts["Moderate"]},
            {"name": "High Risk", "diabetes": diab_counts["High"], "cardiovascular": cv_counts["High"]},
        ],
        "predictionTrends": prediction_trends,
        "ageDistribution": age_distribution,
        "bmiDistribution": bmi_distribution,
        "genderDistribution": gender_stats,
        "recentPredictions": recent_predictions,
    }


def _build_metrics_model(block: dict, label: str) -> ModelMetrics:
    if not block or "test_metrics" not in block:
        return ModelMetrics(
            available=False,
            note=f"No evaluated {label} model artifact found. Run 'python train_models.py' in backend/ to train and evaluate.",
        )
    tm = block["test_metrics"]
    return ModelMetrics(
        available=True,
        selected_model=block.get("selected_model"),
        model_version=block.get("model_version"),
        trained_at=block.get("trained_at"),
        accuracy=tm.get("accuracy"),
        sensitivity=tm.get("sensitivity"),
        specificity=tm.get("specificity"),
        precision=tm.get("precision"),
        f1=tm.get("f1"),
        roc_auc=tm.get("roc_auc"),
        confusion_matrix=tm.get("confusion_matrix"),
        roc_curve=block.get("roc_curve"),
        cv_summary=block.get("cv_summary"),
        train_metrics=block.get("train_metrics"),
        dataset=block.get("dataset"),
        feature_importance=block.get("feature_importance"),
        model_comparison=block.get("model_comparison"),
        note=f"Evaluated on held-out 20% stratified test split ({block.get('dataset', {}).get('test_rows', 0)} records).",
    )


@router.get("/model-performance", response_model=ModelPerformanceOut)
def get_model_performance(current_user: UserDB = Depends(require_role("Admin"))):  # noqa: ARG001
    eval_data = ml_service.evaluation_data or {}
    return ModelPerformanceOut(
        diabetes=_build_metrics_model(eval_data.get("diabetes"), "Diabetes"),
        cardiovascular=_build_metrics_model(eval_data.get("cardiovascular"), "Cardiovascular"),
    )
