"""
Analytics & Model Performance Router — restricted to Admin and Doctor roles.
Serves real DB statistics and verified held-out ML evaluation metrics from model_metrics.json.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db, PatientDB, PredictionDB, AlertDB, UserDB
from app.schemas import ModelMetrics, ModelPerformanceOut
from app.services.ml_service import ml_service
from app.utils.security import require_roles

router = APIRouter()


@router.get("/analytics")
def get_analytics(
    current_user: UserDB = Depends(require_roles("admin", "doctor")),
    db: Session = Depends(get_db),
):
    patients = db.query(PatientDB).all()
    total_db_patients = len(patients)
    patient_map = {p.id: p for p in patients}

    diab_preds = db.query(PredictionDB).filter(PredictionDB.prediction_type == "diabetes").all()
    cv_preds = db.query(PredictionDB).filter(PredictionDB.prediction_type == "cardiovascular").all()
    unread_alerts = db.query(AlertDB).filter(AlertDB.is_read == False).count()  # noqa: E712

    diab_high = sum(1 for p in diab_preds if p.risk_level == "High")
    diab_mod = sum(1 for p in diab_preds if p.risk_level == "Moderate")
    diab_low = sum(1 for p in diab_preds if p.risk_level == "Low")

    cv_high = sum(1 for p in cv_preds if p.risk_level == "High")
    cv_mod = sum(1 for p in cv_preds if p.risk_level == "Moderate")
    cv_low = sum(1 for p in cv_preds if p.risk_level == "Low")

    # Real age-bucket average probability from DB predictions (no hardcoded demographics)
    buckets = [(20, 34, "20-34"), (35, 49, "35-49"), (50, 64, "50-64"), (65, 130, "65+")]
    age_risk = []
    for lo, hi, label in buckets:
        d_vals = [
            pr.probability for pr in diab_preds
            if (pr.patient_id in patient_map) and (lo <= (patient_map[pr.patient_id].age or 0) <= hi)
        ]
        c_vals = [
            pr.probability for pr in cv_preds
            if (pr.patient_id in patient_map) and (lo <= (patient_map[pr.patient_id].age or 0) <= hi)
        ]
        age_risk.append({
            "age": label,
            "diabetes": round(sum(d_vals) / len(d_vals), 1) if d_vals else 0.0,
            "cardiovascular": round(sum(c_vals) / len(c_vals), 1) if c_vals else 0.0,
        })

    gender_risk = []
    for g in ("Male", "Female"):
        d_vals = [
            pr.probability for pr in diab_preds
            if (pr.patient_id in patient_map) and ((patient_map[pr.patient_id].gender or "").lower() == g.lower())
        ]
        c_vals = [
            pr.probability for pr in cv_preds
            if (pr.patient_id in patient_map) and ((patient_map[pr.patient_id].gender or "").lower() == g.lower())
        ]
        gender_risk.append({
            "gender": g,
            "diabetes": round(sum(d_vals) / len(d_vals), 1) if d_vals else 0.0,
            "cardiovascular": round(sum(c_vals) / len(c_vals), 1) if c_vals else 0.0,
        })

    return {
        "totalPatients": total_db_patients,
        "diabetesHighRisk": diab_high,
        "cvHighRisk": cv_high,
        "requireAttention": unread_alerts,
        "dbSummary": {
            "registeredPatients": total_db_patients,
            "diabetesPredictions": len(diab_preds),
            "cvPredictions": len(cv_preds),
            "unreadAlerts": unread_alerts,
        },
        "weeklyTrend": [
            {"week": "Current Cohort", "screened": total_db_patients, "diabetesHigh": diab_high, "cvHigh": cv_high},
        ],
        "ageRisk": age_risk,
        "genderRisk": gender_risk,
        "riskDistribution": [
            {"name": "Low Risk", "diabetes": diab_low, "cardiovascular": cv_low},
            {"name": "Moderate Risk", "diabetes": diab_mod, "cardiovascular": cv_mod},
            {"name": "High Risk", "diabetes": diab_high, "cardiovascular": cv_high},
        ],
    }


@router.get("/model-performance", response_model=ModelPerformanceOut)
def get_model_performance(
    current_user: UserDB = Depends(require_roles("admin", "doctor")),
):
    metrics = ml_service.get_metrics()
    if not metrics:
        return ModelPerformanceOut(
            diabetes=ModelMetrics(note="No evaluated Diabetes ML checkpoint loaded yet."),
            cardiovascular=ModelMetrics(note="No evaluated Cardiovascular ML checkpoint loaded yet."),
        )

    def _to_model_metrics(d: dict) -> ModelMetrics:
        return ModelMetrics(
            model_name=d.get("model_name"),
            model_version=d.get("model_version"),
            dataset=d.get("dataset"),
            train_samples=d.get("train_samples"),
            test_samples=d.get("test_samples"),
            decision_threshold=d.get("decision_threshold"),
            accuracy=d.get("accuracy"),
            sensitivity=d.get("sensitivity"),
            specificity=d.get("specificity"),
            precision=d.get("precision"),
            f1=d.get("f1"),
            roc_auc=d.get("roc_auc"),
            brier_score=d.get("brier_score"),
            confusion_matrix=d.get("confusion_matrix"),
            roc_curve=d.get("roc_curve"),
            global_shap=d.get("global_shap"),
            comparison=d.get("comparison"),
            note=d.get("note", ""),
        )

    return ModelPerformanceOut(
        diabetes=_to_model_metrics(metrics["diabetes"]),
        cardiovascular=_to_model_metrics(metrics["cardiovascular"]),
    )
