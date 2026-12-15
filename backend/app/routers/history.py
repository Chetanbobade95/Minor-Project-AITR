"""
Patient Health History Router — authenticated patient-level access to health measurements,
predictions, and medical reports.
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db, PatientDB, HealthRecordDB, UserDB
from app.utils.security import get_current_user
from app.services.patient_service import can_access_patient, get_patient_history_bundle
from app.services.audit_service import record_audit

router = APIRouter()


class HealthRecordCreate(BaseModel):
    patient_id: Optional[str] = None
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    weight_kg: Optional[float] = Field(None, ge=1, le=300)
    systolic_bp: Optional[float] = Field(None, ge=60, le=250)
    diastolic_bp: Optional[float] = Field(None, ge=40, le=150)
    glucose: Optional[float] = Field(None, ge=20, le=600)
    hba1c: Optional[float] = Field(None, ge=3.0, le=20.0)
    insulin: Optional[float] = Field(None, ge=0, le=900)
    cholesterol: Optional[float] = Field(None, ge=1, le=600)
    smoking: Optional[bool] = None
    alcohol: Optional[bool] = None
    physical_activity: Optional[bool] = None
    notes: Optional[str] = ""


@router.get("")
def get_my_history(
    patient_id: Optional[str] = None,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if patient_id:
        patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    else:
        patient = db.query(PatientDB).filter(PatientDB.user_id == current_user.id).first()

    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found.")
    if not can_access_patient(db, current_user, patient):
        record_audit(db, action="history_access_denied", resource_type="patient", resource_id=patient.id, user=current_user, status_code=403)
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this patient's history.")

    record_audit(db, action="history_view", resource_type="patient", resource_id=patient.id, user=current_user)
    return get_patient_history_bundle(db, patient.id)


@router.post("/records", status_code=status.HTTP_201_CREATED)
def add_health_record(
    payload: HealthRecordCreate,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.patient_id:
        patient = db.query(PatientDB).filter(PatientDB.id == payload.patient_id).first()
    else:
        patient = db.query(PatientDB).filter(PatientDB.user_id == current_user.id).first()

    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found.")
    if current_user.role == "patient" and patient.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot write records for another patient.")

    bmi = None
    h = payload.height_cm or patient.height_cm
    w = payload.weight_kg or patient.weight_kg
    if h and w and h > 0:
        bmi = round(w / ((h / 100.0) ** 2), 1)

    rec = HealthRecordDB(
        patient_id=patient.id,
        user_id=current_user.id,
        source="manual",
        height_cm=h,
        weight_kg=w,
        bmi=bmi,
        systolic_bp=payload.systolic_bp,
        diastolic_bp=payload.diastolic_bp,
        glucose=payload.glucose,
        hba1c=payload.hba1c,
        insulin=payload.insulin,
        cholesterol=payload.cholesterol,
        smoking=payload.smoking,
        alcohol=payload.alcohol,
        physical_activity=payload.physical_activity,
        notes=payload.notes or "",
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    record_audit(db, action="health_record_created", resource_type="health_record", resource_id=str(rec.id), user=current_user, status_code=201)
    return {
        "id": rec.id,
        "patient_id": rec.patient_id,
        "bmi": rec.bmi,
        "recorded_at": rec.recorded_at.isoformat() if rec.recorded_at else None,
    }
