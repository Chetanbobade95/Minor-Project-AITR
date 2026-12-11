"""
Patients Router — Full CRUD, search, pagination, duplicate detection,
data quality validation, and patient prediction/alert history.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import assert_patient_access, get_current_user, log_audit, require_role
from app.data_quality import (
    compute_patient_completeness,
    find_duplicate_patient,
    validate_patient_measurements,
)
from app.database import AlertDB, FollowUpDB, PatientDB, PredictionDB, UserDB, get_db, next_patient_id

router = APIRouter()


class PatientWriteIn(BaseModel):
    id: Optional[str] = None
    patientId: Optional[str] = None
    name: str
    age: int
    gender: str
    height: Optional[float] = None
    height_cm: Optional[float] = None
    weight: Optional[float] = None
    weight_kg: Optional[float] = None
    bmi: Optional[float] = None
    bpSystolic: Optional[int] = None
    systolic_bp: Optional[int] = None
    bpDiastolic: Optional[int] = None
    diastolic_bp: Optional[int] = None
    smokingStatus: Optional[str] = None
    smoking: Optional[str] = None
    alcoholConsumption: Optional[str] = None
    alcohol: Optional[str] = None
    physicalActivity: Optional[str] = None
    physical_activity: Optional[str] = None
    familyDiabetes: Optional[str] = None
    family_diabetes: Optional[str] = None
    familyHeartDisease: Optional[str] = None
    family_heart: Optional[str] = None
    conditions: Optional[List[str]] = None
    existing_conditions: Optional[str] = ""
    medications: Optional[str] = ""
    notes: Optional[str] = ""
    contact: Optional[str] = None
    dob: Optional[str] = None
    allow_duplicate: bool = False


def _normalize_payload(payload: PatientWriteIn) -> dict:
    h = payload.height_cm if payload.height_cm is not None else payload.height
    w = payload.weight_kg if payload.weight_kg is not None else payload.weight
    sbp = payload.systolic_bp if payload.systolic_bp is not None else payload.bpSystolic
    dbp = payload.diastolic_bp if payload.diastolic_bp is not None else payload.bpDiastolic
    bmi = round(w / ((h / 100.0) ** 2), 1) if (h and w and h > 0) else payload.bmi

    conditions_str = payload.existing_conditions or ""
    if payload.conditions is not None:
        conditions_str = ", ".join(payload.conditions)

    return {
        "name": (payload.name or "").strip(),
        "age": payload.age,
        "gender": (payload.gender or "").strip(),
        "height_cm": h,
        "weight_kg": w,
        "bmi": bmi,
        "systolic_bp": sbp,
        "diastolic_bp": dbp,
        "smoking": payload.smoking or payload.smokingStatus or "Never",
        "alcohol": payload.alcohol or payload.alcoholConsumption or "None",
        "physical_activity": payload.physical_activity or payload.physicalActivity or "Moderate",
        "family_diabetes": payload.family_diabetes or payload.familyDiabetes or "Unknown",
        "family_heart": payload.family_heart or payload.familyHeartDisease or "Unknown",
        "existing_conditions": conditions_str,
        "medications": (payload.medications or "").strip(),
        "notes": (payload.notes or "").strip(),
        "contact": payload.contact.strip() if payload.contact else None,
        "dob": payload.dob.strip() if payload.dob else None,
    }


def _serialize_patient(p: PatientDB, db: Session, pred_map: Optional[dict] = None) -> dict:
    if pred_map is not None:
        latest_diab = pred_map.get((p.id, "diabetes"))
        latest_cv = pred_map.get((p.id, "cardiovascular"))
    else:
        latest_diab = (
            db.query(PredictionDB)
            .filter(PredictionDB.patient_id == p.id, PredictionDB.prediction_type == "diabetes")
            .order_by(PredictionDB.created_at.desc(), PredictionDB.id.desc())
            .first()
        )
        latest_cv = (
            db.query(PredictionDB)
            .filter(PredictionDB.patient_id == p.id, PredictionDB.prediction_type == "cardiovascular")
            .order_by(PredictionDB.created_at.desc(), PredictionDB.id.desc())
            .first()
        )

    comp = compute_patient_completeness(p)
    warnings = []
    if p.quality_warnings:
        try:
            warnings = json.loads(p.quality_warnings)
        except Exception:
            warnings = []

    return {
        "id": p.id,
        "name": p.name,
        "age": p.age,
        "gender": p.gender,
        "height_cm": p.height_cm,
        "weight_kg": p.weight_kg,
        "bmi": p.bmi,
        "systolic_bp": p.systolic_bp,
        "diastolic_bp": p.diastolic_bp,
        "smoking": p.smoking,
        "alcohol": p.alcohol,
        "physical_activity": p.physical_activity,
        "family_diabetes": p.family_diabetes,
        "family_heart": p.family_heart,
        "existing_conditions": p.existing_conditions,
        "medications": p.medications,
        "notes": p.notes,
        "contact": p.contact,
        "dob": p.dob,
        "data_completeness": comp["completeness_score"],
        "missing_fields": comp["missing_fields"],
        "quality_warnings": warnings,
        "diabetesRisk": latest_diab.risk_level if latest_diab else "Not Assessed",
        "diabetesProbability": latest_diab.probability if latest_diab else None,
        "cvRisk": latest_cv.risk_level if latest_cv else "Not Assessed",
        "cvProbability": latest_cv.probability if latest_cv else None,
        "date": p.registered_at.strftime("%Y-%m-%d") if p.registered_at else None,
        "registered_at": p.registered_at.isoformat() if p.registered_at else None,
        "updated_at": p.updated_at.isoformat() if p.updated_at else None,
    }


class PatientSelfProfileUpdate(BaseModel):
    name: str
    age: Optional[int] = None
    dob: Optional[str] = None
    gender: str
    contact: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    systolic_bp: Optional[int] = None
    diastolic_bp: Optional[int] = None
    smoking: Optional[str] = None
    alcohol: Optional[str] = None
    physical_activity: Optional[str] = None
    family_diabetes: Optional[str] = None
    family_heart: Optional[str] = None
    preferred_language: Optional[str] = None


@router.get("/me")
def get_my_patient_profile(
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.patient_id:
        raise HTTPException(status_code=404, detail="No patient profile is linked to this account.")
    patient = db.query(PatientDB).filter(PatientDB.id == current_user.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Linked patient profile not found.")
    data = _serialize_patient(patient, db)
    data["preferred_language"] = current_user.preferred_language
    return data


@router.put("/me")
def update_my_patient_profile(
    payload: PatientSelfProfileUpdate,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.patient_id:
        raise HTTPException(status_code=404, detail="No patient profile is linked to this account.")
    patient = db.query(PatientDB).filter(PatientDB.id == current_user.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Linked patient profile not found.")

    age_val = payload.age if payload.age is not None else patient.age
    bmi = (
        round(payload.weight_kg / ((payload.height_cm / 100.0) ** 2), 1)
        if payload.height_cm and payload.weight_kg and payload.height_cm > 0
        else patient.bmi
    )
    norm = {
        "name": payload.name.strip(),
        "age": age_val,
        "gender": payload.gender.strip(),
        "height_cm": payload.height_cm if payload.height_cm is not None else patient.height_cm,
        "weight_kg": payload.weight_kg if payload.weight_kg is not None else patient.weight_kg,
        "bmi": bmi,
        "systolic_bp": payload.systolic_bp if payload.systolic_bp is not None else patient.systolic_bp,
        "diastolic_bp": payload.diastolic_bp if payload.diastolic_bp is not None else patient.diastolic_bp,
        "smoking": payload.smoking or patient.smoking or "Never",
        "alcohol": payload.alcohol or patient.alcohol or "None",
        "physical_activity": payload.physical_activity or patient.physical_activity or "Moderate",
        "family_diabetes": payload.family_diabetes or patient.family_diabetes or "Unknown",
        "family_heart": payload.family_heart or patient.family_heart or "Unknown",
        "contact": payload.contact.strip() if payload.contact is not None else patient.contact,
        "dob": payload.dob.strip() if payload.dob is not None else patient.dob,
    }
    dq = validate_patient_measurements(norm)
    if not dq["valid"]:
        raise HTTPException(status_code=422, detail="; ".join(dq["errors"]))

    for k, v in norm.items():
        setattr(patient, k, v)
    patient.data_completeness = dq["completeness_score"]
    patient.quality_warnings = json.dumps(dq["warnings"])
    patient.updated_at = datetime.now(timezone.utc)

    current_user.full_name = norm["name"]
    if payload.preferred_language in ("en", "hi"):
        current_user.preferred_language = payload.preferred_language

    log_audit(db, current_user, "UPDATE_OWN_PROFILE", "patient", patient.id, "Patient updated own profile")
    db.commit()
    db.refresh(patient)
    out = _serialize_patient(patient, db)
    out["preferred_language"] = current_user.preferred_language
    return out


@router.post("/validate")
def validate_patient_quality(
    payload: PatientWriteIn,
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    norm = _normalize_payload(payload)
    dq = validate_patient_measurements(norm)
    dup = find_duplicate_patient(
        db, PatientDB, norm["name"], norm["age"], norm["contact"], norm["dob"], exclude_id=payload.id or payload.patientId
    )
    if dup:
        dq["warnings"].append(f"Possible duplicate record found: {dup.name} ({dup.id}).")
    dq["duplicate_candidate"] = {"id": dup.id, "name": dup.name} if dup else None
    return dq


@router.get("")
def list_patients(
    search: Optional[str] = Query(None),
    risk: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "Patient":
        if not current_user.patient_id:
            return {"items": [], "total": 0, "page": 1, "page_size": page_size, "total_pages": 1}
        own = db.query(PatientDB).filter(PatientDB.id == current_user.patient_id).first()
        items = [_serialize_patient(own, db)] if own else []
        return {"items": items, "total": len(items), "page": 1, "page_size": page_size, "total_pages": 1}

    q = db.query(PatientDB).order_by(PatientDB.registered_at.desc(), PatientDB.id.desc())
    all_patients = q.all()

    # Batch load latest prediction per (patient_id, prediction_type) to avoid 2N queries
    pred_map = {}
    for pr in db.query(PredictionDB).order_by(PredictionDB.created_at.desc(), PredictionDB.id.desc()).all():
        key = (pr.patient_id, pr.prediction_type)
        if key not in pred_map:
            pred_map[key] = pr

    serialized = []
    for p in all_patients:
        item = _serialize_patient(p, db, pred_map=pred_map)
        if search and search.strip():
            s = search.strip().lower()
            if s not in (item["name"] or "").lower() and s not in (item["id"] or "").lower():
                continue
        if risk and risk != "All":
            if item["diabetesRisk"] != risk and item["cvRisk"] != risk:
                continue
        if date_from and item["date"] and item["date"] < date_from:
            continue
        if date_to and item["date"] and item["date"] > date_to:
            continue
        serialized.append(item)

    total = len(serialized)
    start = (page - 1) * page_size
    end = start + page_size
    return {
        "items": serialized[start:end],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/{patient_id}")
def get_patient(
    patient_id: str,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assert_patient_access(current_user, patient_id)
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {patient_id} not found")

    data = _serialize_patient(patient, db)

    preds = (
        db.query(PredictionDB)
        .filter(PredictionDB.patient_id == patient_id)
        .order_by(PredictionDB.created_at.desc(), PredictionDB.id.desc())
        .all()
    )
    alerts = (
        db.query(AlertDB)
        .filter(AlertDB.patient_id == patient_id)
        .order_by(AlertDB.created_at.desc(), AlertDB.id.desc())
        .all()
    )
    follow_ups = (
        db.query(FollowUpDB)
        .filter(FollowUpDB.patient_id == patient_id)
        .order_by(FollowUpDB.created_at.desc())
        .all()
    )

    data["predictions"] = [
        {
            "id": pr.id,
            "prediction_type": pr.prediction_type,
            "probability": pr.probability,
            "risk_level": pr.risk_level,
            "input_data": json.loads(pr.input_data) if pr.input_data else {},
            "factors": json.loads(pr.factors) if pr.factors else [],
            "recommendations": json.loads(pr.recommendations) if pr.recommendations else [],
            "model_name": pr.model_name,
            "model_version": pr.model_version,
            "shap_available": bool(pr.shap_available),
            "shap_baseline": pr.shap_baseline,
            "created_at": pr.created_at.isoformat() if pr.created_at else None,
        }
        for pr in preds
    ]
    data["alerts"] = [
        {
            "id": a.id,
            "category": a.category,
            "type": a.alert_type,
            "message": a.message,
            "read": bool(a.is_read),
            "time": a.created_at.strftime("%Y-%m-%d %H:%M") if a.created_at else "",
        }
        for a in alerts
    ]
    data["follow_ups"] = [
        {
            "id": fu.id,
            "title": fu.title,
            "due_date": fu.due_date,
            "priority": fu.priority,
            "status": fu.status,
            "notes": fu.notes,
        }
        for fu in follow_ups
    ]
    return data


@router.post("", status_code=status.HTTP_201_CREATED)
def register_patient(
    payload: PatientWriteIn,
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),
    db: Session = Depends(get_db),
):
    pid = (payload.id or payload.patientId or "").strip()
    if not pid:
        pid = next_patient_id(db)

    if db.query(PatientDB).filter(PatientDB.id == pid).first():
        raise HTTPException(status_code=409, detail=f"Patient ID {pid} already exists")

    norm = _normalize_payload(payload)
    dq = validate_patient_measurements(norm)
    if not dq["valid"]:
        raise HTTPException(status_code=422, detail="; ".join(dq["errors"]))

    if not payload.allow_duplicate:
        dup = find_duplicate_patient(db, PatientDB, norm["name"], norm["age"], norm["contact"], norm["dob"])
        if dup:
            raise HTTPException(
                status_code=409,
                detail=f"Probable duplicate patient detected: {dup.name} ({dup.id}). Confirm override to register anyway.",
            )

    patient = PatientDB(
        id=pid,
        **norm,
        data_completeness=dq["completeness_score"],
        quality_warnings=json.dumps(dq["warnings"]),
        created_by=current_user.username,
    )
    db.add(patient)
    log_audit(db, current_user, "CREATE_PATIENT", "patient", pid, f"Registered patient {pid}")
    db.commit()
    db.refresh(patient)
    return _serialize_patient(patient, db)


@router.put("/{patient_id}")
def update_patient(
    patient_id: str,
    payload: PatientWriteIn,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assert_patient_access(current_user, patient_id)
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {patient_id} not found")

    norm = _normalize_payload(payload)
    dq = validate_patient_measurements(norm)
    if not dq["valid"]:
        raise HTTPException(status_code=422, detail="; ".join(dq["errors"]))

    for k, v in norm.items():
        setattr(patient, k, v)
    patient.data_completeness = dq["completeness_score"]
    patient.quality_warnings = json.dumps(dq["warnings"])
    patient.updated_at = datetime.now(timezone.utc)

    log_audit(db, current_user, "UPDATE_PATIENT", "patient", patient_id, f"Updated patient {patient_id}")
    db.commit()
    db.refresh(patient)
    return _serialize_patient(patient, db)


@router.delete("/{patient_id}")
def delete_patient(
    patient_id: str,
    current_user: UserDB = Depends(require_role("Admin")),
    db: Session = Depends(get_db),
):
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {patient_id} not found")

    # Explicit cleanup for legacy SQLite tables created before FK cascade
    db.query(FollowUpDB).filter(FollowUpDB.patient_id == patient_id).delete()
    db.query(AlertDB).filter(AlertDB.patient_id == patient_id).delete()
    db.query(PredictionDB).filter(PredictionDB.patient_id == patient_id).delete()
    db.delete(patient)
    log_audit(db, current_user, "DELETE_PATIENT", "patient", patient_id, f"Deleted patient {patient_id}")
    db.commit()
    return {"status": "deleted", "patient_id": patient_id}
