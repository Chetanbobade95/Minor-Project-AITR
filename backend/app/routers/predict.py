"""
Prediction & Explainable AI Router:
- Single Diabetes & Cardiovascular ML predictions with SHAP persistence.
- Unified Dual Health Assessment (separate calibrated ML outputs + shared modifiable factors).
- RBAC-protected Explainable AI endpoint serving local SHAP + global SHAP + plain-language explanations.
"""

from datetime import datetime, timezone
import json
from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import (
    AlertDB,
    HealthRecordDB,
    PatientDB,
    PredictionDB,
    PredictionExplanationDB,
    UserDB,
    get_db,
)
from app.schemas import CardiovascularInput, DiabetesInput
from app.services.audit_service import record_audit
from app.services.ml_service import ml_service
from app.services.patient_service import can_access_patient
from app.utils.security import get_current_user, get_optional_user

router = APIRouter()

CLINICAL_DISCLAIMER = (
    "Screening support output only. Not a confirmed clinical diagnosis. "
    "Consult a qualified physician for medical evaluation."
)


class DiabetesRequestPayload(BaseModel):
    pregnancies: float = 0
    glucose: float
    blood_pressure: Optional[float] = None
    bloodPressure: Optional[float] = None
    skin_thickness: Optional[float] = None
    skinThickness: Optional[float] = None
    insulin: float = 80
    bmi: float
    diabetes_pedigree_function: Optional[float] = None
    diabetesPedigreeFunction: Optional[float] = None
    diabetesPedigree: Optional[float] = None
    age: int
    patient_id: Optional[str] = None


class CardiovascularRequestPayload(BaseModel):
    age: int
    gender: str = "Male"
    height: Optional[float] = 170
    height_cm: Optional[float] = None
    weight: Optional[float] = 75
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


class DualAssessmentPayload(BaseModel):
    patient_id: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    bmi: Optional[float] = None
    systolic_bp: Optional[float] = None
    diastolic_bp: Optional[float] = None
    fasting_glucose_mg_dl: float
    hba1c: Optional[float] = None
    insulin: float = 85.0
    skin_thickness: float = 22.0
    pregnancies: float = 0.0
    diabetes_pedigree_function: float = 0.45
    cholesterol_tier: int = 1  # 1=Normal, 2=Above Normal, 3=Well Above Normal
    glucose_tier: Optional[int] = None  # auto-mapped from fasting_glucose_mg_dl if omitted
    smoking: Union[bool, str, int] = False
    alcohol: Union[bool, str, int] = False
    active: Union[bool, str, int] = True


def _to_bool(val) -> bool:
    if isinstance(val, bool):
        return val
    if isinstance(val, str):
        return val.lower() in ("true", "1", "yes")
    return bool(val)


def _resolve_target_patient_id(db: Session, requested_pid: Optional[str], user: Optional[UserDB]) -> str:
    if requested_pid:
        patient = db.query(PatientDB).filter(PatientDB.id == requested_pid).first()
        if patient and user is not None and not can_access_patient(db, user, patient):
            raise HTTPException(status_code=403, detail="Not authorized to record predictions for this patient.")
        return requested_pid
    if user is not None:
        own = db.query(PatientDB).filter(PatientDB.user_id == user.id).first()
        if own:
            return own.id
    return "ADHOC"


def _persist_explanation(db: Session, pred_row: PredictionDB, result) -> None:
    if pred_row.patient_id == "ADHOC":
        return
    shap_payload = {
        "base_value": result.base_value,
        "shap_available": result.shap_available,
        "factors": [f.model_dump() for f in result.factors],
        "modifiable_factors": result.modifiable_factors,
        "discussion_points": result.discussion_points,
    }
    db.add(
        PredictionExplanationDB(
            prediction_id=pred_row.id,
            explainer_type="shap_tree" if result.shap_available else "weights_fallback",
            base_value=result.base_value,
            shap_values_json=json.dumps(shap_payload),
            summary_text=result.plain_summary or "",
            model_version=result.model_version,
        )
    )


def _save_diabetes_prediction(
    db: Session,
    model_input: DiabetesInput,
    target_pid: str,
    current_user: Optional[UserDB],
    hba1c: Optional[float] = None,
):
    result = ml_service.predict_diabetes(model_input)
    health_rec_id = None
    if target_pid != "ADHOC":
        rec = HealthRecordDB(
            patient_id=target_pid,
            user_id=current_user.id if current_user else None,
            source="manual",
            bmi=model_input.bmi,
            diastolic_bp=model_input.blood_pressure,
            glucose=model_input.glucose,
            hba1c=hba1c,
            insulin=model_input.insulin,
            skin_thickness=model_input.skin_thickness,
            pregnancies=model_input.pregnancies,
            dpf=model_input.diabetes_pedigree_function,
        )
        db.add(rec)
        db.flush()
        health_rec_id = rec.id

    pred_row = PredictionDB(
        patient_id=target_pid,
        user_id=current_user.id if current_user else None,
        health_record_id=health_rec_id,
        prediction_type="diabetes",
        probability=result.probability,
        risk_level=result.level,
        input_data=model_input.model_dump_json(),
        factors=json.dumps([f.model_dump() for f in result.factors]),
        model_name=result.model,
        model_version=result.model_version or "diabetes-rf-pima-v1.0",
        disclaimer=CLINICAL_DISCLAIMER,
    )
    db.add(pred_row)
    db.flush()
    _persist_explanation(db, pred_row, result)

    if result.level in ("High", "Moderate") and target_pid != "ADHOC":
        patient = db.query(PatientDB).filter(PatientDB.id == target_pid).first()
        display_name = f"{patient.name} ({target_pid})" if patient and patient.name else f"Patient ({target_pid})"
        db.add(
            AlertDB(
                patient_id=target_pid,
                patient_name=display_name,
                category="diabetes",
                alert_type="critical" if result.level == "High" else "warning",
                message=f"Diabetes risk {result.level} ({result.probability}%). Glucose: {model_input.glucose} mg/dL.",
            )
        )

    db.commit()
    db.refresh(pred_row)
    result.prediction_id = pred_row.id
    record_audit(db, action="predict_diabetes", resource_type="prediction", resource_id=str(pred_row.id), user=current_user)
    return result


def _save_cv_prediction(
    db: Session,
    model_input: CardiovascularInput,
    target_pid: str,
    current_user: Optional[UserDB],
):
    result = ml_service.predict_cardiovascular(model_input)
    health_rec_id = None
    if target_pid != "ADHOC":
        h = model_input.height_cm
        w = model_input.weight_kg
        bmi_val = round(w / ((h / 100.0) ** 2), 1) if (h and w and h > 0) else None
        rec = HealthRecordDB(
            patient_id=target_pid,
            user_id=current_user.id if current_user else None,
            source="manual",
            height_cm=h,
            weight_kg=w,
            bmi=bmi_val,
            systolic_bp=model_input.systolic_bp,
            diastolic_bp=model_input.diastolic_bp,
            cholesterol=float(model_input.cholesterol),
            glucose=None,
            smoking=model_input.smoking,
            alcohol=model_input.alcohol,
            physical_activity=model_input.active,
            notes=f"Cardiovascular screening (Cholesterol tier {model_input.cholesterol}, Glucose tier {model_input.glucose})",
        )
        db.add(rec)
        db.flush()
        health_rec_id = rec.id

    pred_row = PredictionDB(
        patient_id=target_pid,
        user_id=current_user.id if current_user else None,
        health_record_id=health_rec_id,
        prediction_type="cardiovascular",
        probability=result.probability,
        risk_level=result.level,
        input_data=model_input.model_dump_json(),
        factors=json.dumps([f.model_dump() for f in result.factors]),
        model_name=result.model,
        model_version=result.model_version or "cv-gb-cardio-v1.0",
        disclaimer=CLINICAL_DISCLAIMER,
    )
    db.add(pred_row)
    db.flush()
    _persist_explanation(db, pred_row, result)

    if result.level in ("High", "Moderate") and target_pid != "ADHOC":
        patient = db.query(PatientDB).filter(PatientDB.id == target_pid).first()
        display_name = f"{patient.name} ({target_pid})" if patient and patient.name else f"Patient ({target_pid})"
        db.add(
            AlertDB(
                patient_id=target_pid,
                patient_name=display_name,
                category="cardiovascular",
                alert_type="critical" if result.level == "High" else "warning",
                message=f"Cardiovascular risk {result.level} ({result.probability}%). Systolic BP: {model_input.systolic_bp} mmHg.",
            )
        )

    db.commit()
    db.refresh(pred_row)
    result.prediction_id = pred_row.id
    record_audit(db, action="predict_cardiovascular", resource_type="prediction", resource_id=str(pred_row.id), user=current_user)
    return result


@router.post("/diabetes")
def predict_diabetes(
    payload: DiabetesRequestPayload,
    current_user: Optional[UserDB] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    dpf = (
        payload.diabetes_pedigree_function
        if payload.diabetes_pedigree_function is not None
        else (
            payload.diabetesPedigreeFunction
            if payload.diabetesPedigreeFunction is not None
            else (payload.diabetesPedigree if payload.diabetesPedigree is not None else 0.5)
        )
    )
    bp = payload.blood_pressure if payload.blood_pressure is not None else (payload.bloodPressure or 70)
    skin = payload.skin_thickness if payload.skin_thickness is not None else (payload.skinThickness or 20)
    target_pid = _resolve_target_patient_id(db, payload.patient_id, current_user)

    model_input = DiabetesInput(
        pregnancies=payload.pregnancies,
        glucose=payload.glucose,
        blood_pressure=bp,
        skin_thickness=skin,
        insulin=payload.insulin,
        bmi=payload.bmi,
        diabetes_pedigree_function=dpf,
        age=payload.age,
        patient_id=target_pid,
    )
    return _save_diabetes_prediction(db, model_input, target_pid, current_user)


@router.post("/cardiovascular")
def predict_cardiovascular(
    payload: CardiovascularRequestPayload,
    current_user: Optional[UserDB] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    h = payload.height_cm if payload.height_cm is not None else payload.height
    w = payload.weight_kg if payload.weight_kg is not None else payload.weight
    sbp = payload.systolic_bp if payload.systolic_bp is not None else (payload.systolicBP or 120)
    dbp = payload.diastolic_bp if payload.diastolic_bp is not None else (payload.diastolicBP or 80)
    hr = payload.heart_rate if payload.heart_rate is not None else payload.heartRate
    target_pid = _resolve_target_patient_id(db, payload.patient_id, current_user)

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
        patient_id=target_pid,
    )
    return _save_cv_prediction(db, model_input, target_pid, current_user)


@router.post("/dual")
def predict_dual_assessment(
    payload: DualAssessmentPayload,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Unified Dual Health Assessment:
    Auto-loads baseline personal attributes from PatientDB, runs the Diabetes and
    Cardiovascular ML models independently, and summarizes shared modifiable factors
    without combining the two probabilities into an unvalidated single diagnosis.
    """
    target_pid = _resolve_target_patient_id(db, payload.patient_id, current_user)
    patient = db.query(PatientDB).filter(PatientDB.id == target_pid).first() if target_pid != "ADHOC" else None

    age = payload.age or (patient.age if patient and patient.age else 35)
    gender = payload.gender or (patient.gender if patient and patient.gender in ("Male", "Female") else "Female")
    h = payload.height_cm or (patient.height_cm if patient and patient.height_cm else 168.0)
    w = payload.weight_kg or (patient.weight_kg if patient and patient.weight_kg else 70.0)
    bmi = payload.bmi or (patient.bmi if patient and patient.bmi else round(w / ((h / 100.0) ** 2), 1))
    sbp = payload.systolic_bp or (float(patient.systolic_bp) if patient and patient.systolic_bp else 124.0)
    dbp = payload.diastolic_bp or (float(patient.diastolic_bp) if patient and patient.diastolic_bp else 80.0)

    gluc_tier = payload.glucose_tier
    if gluc_tier is None:
        if payload.fasting_glucose_mg_dl >= 126:
            gluc_tier = 3
        elif payload.fasting_glucose_mg_dl >= 100:
            gluc_tier = 2
        else:
            gluc_tier = 1

    diab_in = DiabetesInput(
        pregnancies=payload.pregnancies,
        glucose=payload.fasting_glucose_mg_dl,
        blood_pressure=dbp,
        skin_thickness=payload.skin_thickness,
        insulin=payload.insulin,
        bmi=bmi,
        diabetes_pedigree_function=payload.diabetes_pedigree_function,
        age=age,
        patient_id=target_pid,
    )
    cv_in = CardiovascularInput(
        age=age,
        gender=gender,
        height_cm=h,
        weight_kg=w,
        systolic_bp=sbp,
        diastolic_bp=dbp,
        cholesterol=payload.cholesterol_tier,
        glucose=gluc_tier,
        smoking=_to_bool(payload.smoking),
        alcohol=_to_bool(payload.alcohol),
        active=_to_bool(payload.active),
        patient_id=target_pid,
    )

    diab_out = _save_diabetes_prediction(db, diab_in, target_pid, current_user, hba1c=payload.hba1c)
    cv_out = _save_cv_prediction(db, cv_in, target_pid, current_user)

    shared_factors = []
    if bmi >= 25:
        shared_factors.append(f"Elevated BMI ({bmi} kg/m2) relates to both metabolic and cardiovascular screening tiers.")
    if payload.fasting_glucose_mg_dl >= 100:
        shared_factors.append(f"Elevated Blood Glucose ({payload.fasting_glucose_mg_dl} mg/dL) influences both screening assessments.")
    if sbp >= 130 or dbp >= 85:
        shared_factors.append(f"Elevated Blood Pressure ({int(sbp)}/{int(dbp)} mmHg) contributes to cardiovascular strain and metabolic follow-up.")
    if not _to_bool(payload.active):
        shared_factors.append("Low physical activity is an actionable shared lifestyle factor for both conditions.")
    if not shared_factors:
        shared_factors.append("Both metabolic and cardiovascular inputs appear within baseline reference thresholds.")

    next_steps = []
    if diab_out.level in ("High", "Moderate") and cv_out.level in ("High", "Moderate"):
        next_steps.append("Coordinated medical review recommended: consult a Cardiologist and Endocrinologist/Diabetologist (or General Physician).")
    elif diab_out.level in ("High", "Moderate"):
        next_steps.append("Consult an Endocrinologist, Diabetologist, or General Physician with confirmatory fasting glucose/HbA1c.")
    elif cv_out.level in ("High", "Moderate"):
        next_steps.append("Consult a Cardiologist or General Physician with resting blood pressure log and lipid panel.")
    else:
        next_steps.append("Continue annual preventive health screening and balanced lifestyle habits.")

    return {
        "patient_id": target_pid,
        "assessed_at": datetime.now(timezone.utc).isoformat(),
        "diabetes": diab_out.model_dump(),
        "cardiovascular": cv_out.model_dump(),
        "shared_risk_factors": shared_factors,
        "recommended_next_steps": next_steps,
        "methodology_note": (
            "Type-2 Diabetes and Cardiovascular Disease risks are evaluated by two independent trained ML models. "
            "Statistical correlation does not prove causation, and probabilities are NOT combined into an invented single score."
        ),
    }


@router.get("/explainable")
def get_explainable_insights(
    patient_id: Optional[str] = Query(None),
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns individual SHAP explanations + plain-language breakdown for the latest
    Diabetes & Cardiovascular assessments alongside global model SHAP importances.
    """
    if patient_id:
        patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    else:
        patient = db.query(PatientDB).filter(PatientDB.user_id == current_user.id).first()

    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found.")
    if not can_access_patient(db, current_user, patient):
        raise HTTPException(status_code=403, detail="Access denied to this patient's explanations.")

    def _latest_exp(pred_type: str):
        pred = (
            db.query(PredictionDB)
            .filter(PredictionDB.patient_id == patient.id, PredictionDB.prediction_type == pred_type)
            .order_by(PredictionDB.created_at.desc())
            .first()
        )
        if not pred:
            return None
        exp = (
            db.query(PredictionExplanationDB)
            .filter(PredictionExplanationDB.prediction_id == pred.id)
            .first()
        )
        parsed = json.loads(exp.shap_values_json) if exp and exp.shap_values_json else {}
        factors = parsed.get("factors") or (json.loads(pred.factors) if pred.factors else [])
        return {
            "prediction_id": pred.id,
            "prediction_type": pred_type,
            "probability": pred.probability,
            "risk_level": pred.risk_level,
            "model_name": pred.model_name,
            "model_version": pred.model_version,
            "model_source": "fallback" if "fallback" in (pred.model_version or "").lower() or "demo" in (pred.model_name or "").lower() else "ml",
            "assessed_at": pred.created_at.isoformat() if pred.created_at else None,
            "shap_available": parsed.get("shap_available", False),
            "base_value": parsed.get("base_value"),
            "factors": factors,
            "summary_text": exp.summary_text if exp else "",
            "modifiable_factors": parsed.get("modifiable_factors", []),
            "discussion_points": parsed.get("discussion_points", []),
        }

    metrics = ml_service.get_metrics() or {}
    return {
        "patient_id": patient.id,
        "patient_name": patient.name,
        "diabetes": _latest_exp("diabetes"),
        "cardiovascular": _latest_exp("cardiovascular"),
        "global_importance": {
            "diabetes": (metrics.get("diabetes") or {}).get("global_shap", []),
            "cardiovascular": (metrics.get("cardiovascular") or {}).get("global_shap", []),
        },
        "disclaimer": (
            "SHAP (SHapley Additive exPlanations) reflects feature importance inside the ML model — "
            "it demonstrates statistical model attribution, not biological causation."
        ),
    }
