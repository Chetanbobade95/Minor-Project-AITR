"""
Patient business logic service:
- Guarantees 1 authenticated User = 1 permanent Patient ID (one-to-one).
- Computes profile completeness and missing personal fields.
- Enforces RBAC access control across Patient, Doctor, and Admin roles.
"""

from datetime import datetime, timezone
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.database import (
    PatientDB,
    PredictionDB,
    HealthRecordDB,
    MedicalReportDB,
    AppointmentDB,
    DoctorDB,
    UserDB,
)


def compute_missing_fields(p: PatientDB) -> List[str]:
    missing = []
    if not p.name or not str(p.name).strip():
        missing.append("Full Name")
    if not p.age or p.age < 1:
        missing.append("Age")
    if not p.gender or p.gender == "Other":
        missing.append("Gender")
    if not p.dob or not str(p.dob).strip():
        missing.append("Date of Birth")
    if not p.contact or not str(p.contact).strip():
        missing.append("Phone Number")
    if not p.address or not str(p.address).strip():
        missing.append("Address")
    if not p.height_cm or p.height_cm <= 0:
        missing.append("Height")
    if not p.weight_kg or p.weight_kg <= 0:
        missing.append("Weight")
    return missing


def is_profile_complete(p: PatientDB) -> bool:
    required = [
        bool(p.name and str(p.name).strip()),
        bool(p.age and p.age > 0),
        bool(p.gender and str(p.gender).strip()),
        bool(p.dob and str(p.dob).strip()),
        bool(p.contact and str(p.contact).strip()),
        bool(p.address and str(p.address).strip()),
        bool(p.height_cm and p.height_cm > 0),
        bool(p.weight_kg and p.weight_kg > 0),
    ]
    return all(required)


def generate_next_patient_id(db: Session) -> str:
    rows = db.query(PatientDB.id).all()
    max_num = 0
    for (pid,) in rows:
        digits = "".join(ch for ch in (pid or "") if ch.isdigit())
        if digits:
            max_num = max(max_num, int(digits))
    candidate = f"P{max_num + 1:03d}"
    while db.query(PatientDB).filter(PatientDB.id == candidate).first():
        max_num += 1
        candidate = f"P{max_num + 1:03d}"
    return candidate


def get_patient_by_user(db: Session, user_id: int) -> Optional[PatientDB]:
    return db.query(PatientDB).filter(PatientDB.user_id == user_id).first()


def serialize_patient(p: PatientDB, db: Session) -> dict:
    latest_diab = (
        db.query(PredictionDB)
        .filter(PredictionDB.patient_id == p.id, PredictionDB.prediction_type == "diabetes")
        .order_by(PredictionDB.created_at.desc())
        .first()
    )
    latest_cv = (
        db.query(PredictionDB)
        .filter(PredictionDB.patient_id == p.id, PredictionDB.prediction_type == "cardiovascular")
        .order_by(PredictionDB.created_at.desc())
        .first()
    )

    owner = db.query(UserDB).filter(UserDB.id == p.user_id).first() if p.user_id else None
    missing = compute_missing_fields(p)
    completed = bool(p.profile_completed) or is_profile_complete(p)

    return {
        "id": p.id,
        "user_id": p.user_id,
        "email": owner.email if owner else None,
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
        "address": p.address or "",
        "profile_completed": completed,
        "missing_fields": missing,
        "diabetesRisk": latest_diab.risk_level if latest_diab else "Not Assessed",
        "diabetesProbability": latest_diab.probability if latest_diab else None,
        "cvRisk": latest_cv.risk_level if latest_cv else "Not Assessed",
        "cvProbability": latest_cv.probability if latest_cv else None,
        "date": p.registered_at.strftime("%Y-%m-%d") if p.registered_at else datetime.now(timezone.utc).strftime("%Y-%m-%d"),
    }


def can_access_patient(db: Session, user: Optional[UserDB], patient: PatientDB) -> bool:
    if user is None:
        return False
    if user.role == "admin":
        return True
    if user.role == "patient":
        return patient.user_id == user.id
    if user.role == "doctor":
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
        if not doc:
            return False
        shared_appt = (
            db.query(AppointmentDB)
            .filter(
                AppointmentDB.doctor_id == doc.id,
                AppointmentDB.patient_id == patient.id,
                AppointmentDB.share_reports_with_doctor == True,  # noqa: E712
                AppointmentDB.status != "cancelled",
            )
            .first()
        )
        return shared_appt is not None
    return False


def get_accessible_patients(db: Session, user: Optional[UserDB]) -> List[dict]:
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required to view patient records.",
        )

    if user.role == "admin":
        rows = db.query(PatientDB).order_by(PatientDB.registered_at.desc()).all()
    elif user.role == "patient":
        rows = (
            db.query(PatientDB)
            .filter(PatientDB.user_id == user.id)
            .order_by(PatientDB.registered_at.desc())
            .all()
        )
    elif user.role == "doctor":
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
        if not doc:
            return []
        shared_ids = [
            row[0]
            for row in db.query(AppointmentDB.patient_id)
            .filter(
                AppointmentDB.doctor_id == doc.id,
                AppointmentDB.share_reports_with_doctor == True,  # noqa: E712
                AppointmentDB.status != "cancelled",
            )
            .distinct()
            .all()
        ]
        if not shared_ids:
            return []
        rows = (
            db.query(PatientDB)
            .filter(PatientDB.id.in_(shared_ids))
            .order_by(PatientDB.registered_at.desc())
            .all()
        )
    else:
        rows = []

    return [serialize_patient(p, db) for p in rows]


def get_patient_history_bundle(db: Session, patient_id: str) -> dict:
    records = (
        db.query(HealthRecordDB)
        .filter(HealthRecordDB.patient_id == patient_id)
        .order_by(HealthRecordDB.recorded_at.desc())
        .all()
    )
    predictions = (
        db.query(PredictionDB)
        .filter(PredictionDB.patient_id == patient_id)
        .order_by(PredictionDB.created_at.desc())
        .all()
    )
    reports = (
        db.query(MedicalReportDB)
        .filter(MedicalReportDB.patient_id == patient_id)
        .order_by(MedicalReportDB.created_at.desc())
        .all()
    )

    return {
        "patient_id": patient_id,
        "health_records": [
            {
                "id": r.id,
                "source": r.source,
                "height_cm": r.height_cm,
                "weight_kg": r.weight_kg,
                "bmi": r.bmi,
                "systolic_bp": r.systolic_bp,
                "diastolic_bp": r.diastolic_bp,
                "glucose": r.glucose,
                "hba1c": r.hba1c,
                "insulin": r.insulin,
                "cholesterol": r.cholesterol,
                "smoking": r.smoking,
                "physical_activity": r.physical_activity,
                "notes": r.notes,
                "recorded_at": r.recorded_at.isoformat() if r.recorded_at else None,
            }
            for r in records
        ],
        "predictions": [
            {
                "id": p.id,
                "patient_id": p.patient_id,
                "prediction_type": p.prediction_type,
                "probability": p.probability,
                "risk_level": p.risk_level,
                "model_name": p.model_name,
                "model_version": p.model_version,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in predictions
        ],
        "reports": [
            {
                "id": rep.id,
                "original_filename": rep.original_filename,
                "extraction_status": rep.extraction_status,
                "created_at": rep.created_at.isoformat() if rep.created_at else None,
            }
            for rep in reports
        ],
    }
