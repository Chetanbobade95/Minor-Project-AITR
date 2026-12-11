"""
Prediction Router — Real ML predictions, SHAP explanations, prediction history,
and deduplicated clinical + abnormal-parameter alert generation.
"""

from __future__ import annotations

import json
from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import assert_patient_access, get_current_user, log_audit, require_role
from app.data_quality import validate_cardio_inputs, validate_diabetes_inputs
from app.database import AlertDB, PatientDB, PredictionDB, UserDB, get_db
from app.schemas import CardiovascularInput, DiabetesInput
from app.services.ml_service import ModelUnavailableError, ml_service

router = APIRouter()


class DiabetesRequestPayload(BaseModel):
    pregnancies: Optional[float] = 0
    glucose: float
    blood_pressure: Optional[float] = None
    bloodPressure: Optional[float] = None
    skin_thickness: Optional[float] = None
    skinThickness: Optional[float] = None
    insulin: Optional[float] = None
    bmi: float
    diabetes_pedigree_function: Optional[float] = None
    diabetesPedigreeFunction: Optional[float] = None
    diabetesPedigree: Optional[float] = None
    age: int
    patient_id: Optional[str] = None


class CardiovascularRequestPayload(BaseModel):
    age: int
    gender: str = "Male"
    height: Optional[float] = None
    height_cm: Optional[float] = None
    weight: Optional[float] = None
    weight_kg: Optional[float] = None
    systolicBP: Optional[float] = None
    systolic_bp: Optional[float] = None
    diastolicBP: Optional[float] = None
    diastolic_bp: Optional[float] = None
    cholesterol: int = 1
    glucose: int = 1
    smoking: Union[bool, str, int] = False
    alcohol: Union[bool, str, int] = False
    active: Union[bool, str, int] = True
    heartRate: Optional[int] = None
    heart_rate: Optional[int] = None
    patient_id: Optional[str] = None


def _to_bool(val) -> bool:
    if isinstance(val, bool):
        return val
    if isinstance(val, str):
        return val.lower() in ("true", "1", "yes")
    return bool(val)


def _upsert_alert(
    db: Session,
    patient: PatientDB,
    category: str,
    alert_type: str,
    message: str,
    alert_key: str,
    prediction_id: Optional[int] = None,
):
    """Create alert only if an identical unread alert does not already exist."""
    existing = (
        db.query(AlertDB)
        .filter(AlertDB.patient_id == patient.id, AlertDB.alert_key == alert_key, AlertDB.is_read == False)  # noqa: E712
        .first()
    )
    if existing:
        existing.message = message
        existing.source_prediction_id = prediction_id
        return
    db.add(
        AlertDB(
            patient_id=patient.id,
            patient_name=f"{patient.name} ({patient.id})",
            category=category,
            alert_type=alert_type,
            message=message,
            alert_key=alert_key,
            source_prediction_id=prediction_id,
        )
    )


@router.post("/diabetes")
def predict_diabetes(
    payload: DiabetesRequestPayload,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    effective_pid = payload.patient_id
    if current_user.role == "Patient":
        if payload.patient_id and payload.patient_id != current_user.patient_id:
            raise HTTPException(status_code=403, detail="Patients can only run assessments for themselves.")
        effective_pid = current_user.patient_id

    patient = None
    if effective_pid:
        patient = db.query(PatientDB).filter(PatientDB.id == effective_pid).first()
        if not patient:
            raise HTTPException(status_code=404, detail=f"Patient {effective_pid} not found")

    dpf = (
        payload.diabetes_pedigree_function
        if payload.diabetes_pedigree_function is not None
        else (
            payload.diabetesPedigreeFunction
            if payload.diabetesPedigreeFunction is not None
            else payload.diabetesPedigree
        )
    )
    bp = payload.blood_pressure if payload.blood_pressure is not None else payload.bloodPressure
    skin = payload.skin_thickness if payload.skin_thickness is not None else payload.skinThickness

    dq_errors = validate_diabetes_inputs(payload.glucose, bp, payload.bmi, payload.age)
    if dq_errors:
        raise HTTPException(status_code=422, detail="; ".join(dq_errors))

    model_input = DiabetesInput(
        pregnancies=payload.pregnancies,
        glucose=payload.glucose,
        blood_pressure=bp,
        skin_thickness=skin,
        insulin=payload.insulin,
        bmi=payload.bmi,
        diabetes_pedigree_function=dpf,
        age=payload.age,
        patient_id=effective_pid,
    )

    try:
        result = ml_service.predict_diabetes(model_input)
    except ModelUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    pred_row = PredictionDB(
        patient_id=effective_pid,
        prediction_type="diabetes",
        probability=result.probability,
        risk_level=result.level,
        input_data=model_input.model_dump_json(),
        factors=json.dumps([f.model_dump() for f in result.factors]),
        recommendations=json.dumps(result.recommendations),
        model_name=result.model,
        model_version=result.model_version,
        shap_available=result.shap_available,
        shap_baseline=result.shap_baseline,
        created_by=current_user.username,
    )
    db.add(pred_row)
    db.flush()
    result.prediction_id = pred_row.id

    if patient:
        if result.level in ("High", "Moderate"):
            atype = "critical" if result.level == "High" else "warning"
            _upsert_alert(
                db,
                patient,
                category="diabetes",
                alert_type=atype,
                message=f"Diabetes screening {result.level} risk ({result.probability}%). Plasma glucose: {payload.glucose} mg/dL.",
                alert_key=f"diabetes_risk_{result.level.lower()}",
                prediction_id=pred_row.id,
            )
        if payload.glucose >= 180:
            _upsert_alert(
                db,
                patient,
                category="parameters",
                alert_type="critical",
                message=f"Elevated glucose recorded ({payload.glucose} mg/dL >= 180 mg/dL). Confirm with laboratory HbA1c/fasting glucose.",
                alert_key="param_high_glucose",
                prediction_id=pred_row.id,
            )
        if payload.bmi >= 35:
            _upsert_alert(
                db,
                patient,
                category="parameters",
                alert_type="warning",
                message=f"Elevated BMI recorded ({payload.bmi} kg/m² >= 35). Lifestyle and metabolic follow-up advised.",
                alert_key="param_high_bmi",
                prediction_id=pred_row.id,
            )

    log_audit(db, current_user, "PREDICT_DIABETES", "prediction", str(pred_row.id), f"patient={effective_pid or 'ADHOC'}")
    db.commit()
    return result


@router.post("/cardiovascular")
def predict_cardiovascular(
    payload: CardiovascularRequestPayload,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    effective_pid = payload.patient_id
    if current_user.role == "Patient":
        if payload.patient_id and payload.patient_id != current_user.patient_id:
            raise HTTPException(status_code=403, detail="Patients can only run assessments for themselves.")
        effective_pid = current_user.patient_id

    patient = None
    if effective_pid:
        patient = db.query(PatientDB).filter(PatientDB.id == effective_pid).first()
        if not patient:
            raise HTTPException(status_code=404, detail=f"Patient {effective_pid} not found")

    h = payload.height_cm if payload.height_cm is not None else payload.height
    w = payload.weight_kg if payload.weight_kg is not None else payload.weight
    sbp = payload.systolic_bp if payload.systolic_bp is not None else payload.systolicBP
    dbp = payload.diastolic_bp if payload.diastolic_bp is not None else payload.diastolicBP
    hr = payload.heart_rate if payload.heart_rate is not None else payload.heartRate

    if sbp is None or dbp is None:
        raise HTTPException(status_code=422, detail="Systolic and Diastolic blood pressure measurements are required.")

    dq_errors = validate_cardio_inputs(payload.age, sbp, dbp, h, w)
    if dq_errors:
        raise HTTPException(status_code=422, detail="; ".join(dq_errors))

    model_input = CardiovascularInput(
        age=payload.age,
        gender=payload.gender,
        height_cm=h,
        weight_kg=w,
        systolic_bp=sbp,
        diastolic_bp=dbp,
        cholesterol=payload.cholesterol,
        glucose=payload.glucose,
        smoking=_to_bool(payload.smoking),
        alcohol=_to_bool(payload.alcohol),
        active=_to_bool(payload.active),
        heart_rate=hr,
        patient_id=effective_pid,
    )

    try:
        result = ml_service.predict_cardiovascular(model_input)
    except ModelUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    pred_row = PredictionDB(
        patient_id=effective_pid,
        prediction_type="cardiovascular",
        probability=result.probability,
        risk_level=result.level,
        input_data=model_input.model_dump_json(),
        factors=json.dumps([f.model_dump() for f in result.factors]),
        recommendations=json.dumps(result.recommendations),
        model_name=result.model,
        model_version=result.model_version,
        shap_available=result.shap_available,
        shap_baseline=result.shap_baseline,
        created_by=current_user.username,
    )
    db.add(pred_row)
    db.flush()
    result.prediction_id = pred_row.id

    if patient:
        if result.level in ("High", "Moderate"):
            atype = "critical" if result.level == "High" else "warning"
            _upsert_alert(
                db,
                patient,
                category="cardiovascular",
                alert_type=atype,
                message=f"Cardiovascular screening {result.level} risk ({result.probability}%). Blood pressure: {int(sbp)}/{int(dbp)} mmHg.",
                alert_key=f"cv_risk_{result.level.lower()}",
                prediction_id=pred_row.id,
            )
        if sbp >= 160 or dbp >= 100:
            _upsert_alert(
                db,
                patient,
                category="parameters",
                alert_type="critical",
                message=f"Markedly elevated blood pressure recorded ({int(sbp)}/{int(dbp)} mmHg). Clinical BP recheck advised.",
                alert_key="param_high_bp",
                prediction_id=pred_row.id,
            )

    log_audit(db, current_user, "PREDICT_CARDIOVASCULAR", "prediction", str(pred_row.id), f"patient={effective_pid or 'ADHOC'}")
    db.commit()
    return result


@router.get("/history")
def prediction_history(
    patient_id: Optional[str] = Query(None),
    prediction_type: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(PredictionDB).order_by(PredictionDB.created_at.desc(), PredictionDB.id.desc())
    if current_user.role == "Patient":
        if patient_id and patient_id != current_user.patient_id:
            assert_patient_access(current_user, patient_id)
        q = q.filter(PredictionDB.patient_id == current_user.patient_id)
    elif patient_id:
        q = q.filter(PredictionDB.patient_id == patient_id)
    if prediction_type:
        q = q.filter(PredictionDB.prediction_type == prediction_type)
    rows = q.limit(limit).all()
    out = []
    for r in rows:
        d_str = r.created_at.strftime("%Y-%m-%d") if r.created_at else None
        if date_from and d_str and d_str < date_from:
            continue
        if date_to and d_str and d_str > date_to:
            continue
        out.append({
            "id": r.id,
            "patient_id": r.patient_id,
            "prediction_type": r.prediction_type,
            "probability": r.probability,
            "risk_level": r.risk_level,
            "input_data": json.loads(r.input_data) if r.input_data else {},
            "factors": json.loads(r.factors) if r.factors else [],
            "recommendations": json.loads(r.recommendations) if r.recommendations else [],
            "model_name": r.model_name,
            "model_version": r.model_version,
            "shap_available": bool(r.shap_available),
            "shap_baseline": r.shap_baseline,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        })
    return out


@router.get("/explain/{patient_id}")
def get_patient_explainability(
    patient_id: str,
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    """Return latest stored SHAP explanations and global feature importances for a patient."""
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {patient_id} not found")

    def _latest(ptype: str):
        row = (
            db.query(PredictionDB)
            .filter(PredictionDB.patient_id == patient_id, PredictionDB.prediction_type == ptype)
            .order_by(PredictionDB.created_at.desc(), PredictionDB.id.desc())
            .first()
        )
        info = ml_service.get_model_info("diabetes" if ptype == "diabetes" else "cardiovascular")
        if not row:
            return {
                "available": False,
                "reason": f"No saved {ptype} prediction found for {patient.name} ({patient.id}). Run a prediction first.",
                "global_feature_importance": info.get("feature_importance", []),
                "model_name": info.get("model_name"),
                "model_version": info.get("model_version"),
            }
        return {
            "available": bool(row.shap_available),
            "prediction_id": row.id,
            "probability": row.probability,
            "risk_level": row.risk_level,
            "model_name": row.model_name,
            "model_version": row.model_version,
            "shap_baseline": row.shap_baseline,
            "factors": json.loads(row.factors) if row.factors else [],
            "global_feature_importance": info.get("feature_importance", []),
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "association_notice": "SHAP values quantify feature contributions to this model's output, not medical causation.",
        }

    return {
        "patient": {
            "id": patient.id,
            "name": patient.name,
            "age": patient.age,
            "gender": patient.gender,
            "bmi": patient.bmi,
        },
        "diabetes": _latest("diabetes"),
        "cardiovascular": _latest("cardiovascular"),
    }
