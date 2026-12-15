"""
Patients Router — One-to-One permanent Patient ID enforcement and RBAC access control.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db, PatientDB, UserDB
from app.utils.security import get_current_user, require_roles
from app.services.patient_service import (
    serialize_patient,
    can_access_patient,
    get_accessible_patients,
    get_patient_by_user,
    generate_next_patient_id,
    is_profile_complete,
)
from app.services.audit_service import record_audit

router = APIRouter()


class PatientRegisterIn(BaseModel):
    id: Optional[str] = None
    patientId: Optional[str] = None
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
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
    existing_conditions: Optional[str] = None
    medications: Optional[str] = None
    notes: Optional[str] = None
    contact: Optional[str] = None
    dob: Optional[str] = None
    address: Optional[str] = None


def _apply_patient_updates(patient: PatientDB, payload: PatientRegisterIn) -> None:
    if payload.name:
        patient.name = payload.name.strip()
    if payload.age is not None:
        patient.age = payload.age
    if payload.gender:
        patient.gender = payload.gender
    h = payload.height_cm if payload.height_cm is not None else payload.height
    w = payload.weight_kg if payload.weight_kg is not None else payload.weight
    if h is not None:
        patient.height_cm = h
    if w is not None:
        patient.weight_kg = w
    if payload.bmi is not None:
        patient.bmi = payload.bmi
    elif patient.height_cm and patient.weight_kg and patient.height_cm > 0:
        patient.bmi = round(patient.weight_kg / ((patient.height_cm / 100.0) ** 2), 1)
    sbp = payload.systolic_bp if payload.systolic_bp is not None else payload.bpSystolic
    dbp = payload.diastolic_bp if payload.diastolic_bp is not None else payload.bpDiastolic
    if sbp is not None:
        patient.systolic_bp = sbp
    if dbp is not None:
        patient.diastolic_bp = dbp
    if payload.smoking or payload.smokingStatus:
        patient.smoking = payload.smoking or payload.smokingStatus
    if payload.alcohol or payload.alcoholConsumption:
        patient.alcohol = payload.alcohol or payload.alcoholConsumption
    if payload.physical_activity or payload.physicalActivity:
        patient.physical_activity = payload.physical_activity or payload.physicalActivity
    if payload.family_diabetes or payload.familyDiabetes:
        patient.family_diabetes = payload.family_diabetes or payload.familyDiabetes
    if payload.family_heart or payload.familyHeartDisease:
        patient.family_heart = payload.family_heart or payload.familyHeartDisease
    if payload.conditions is not None:
        patient.existing_conditions = ", ".join(payload.conditions)
    elif payload.existing_conditions is not None:
        patient.existing_conditions = payload.existing_conditions
    if payload.medications is not None:
        patient.medications = payload.medications
    if payload.notes is not None:
        patient.notes = payload.notes
    if payload.contact is not None:
        patient.contact = payload.contact
    if payload.dob is not None:
        patient.dob = payload.dob
    if payload.address is not None:
        patient.address = payload.address
    patient.profile_completed = is_profile_complete(patient)


@router.get("")
def list_patients(
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_accessible_patients(db, current_user)


@router.get("/me")
def get_my_patient_profile(
    current_user: UserDB = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    patient = get_patient_by_user(db, current_user.id)
    if not patient:
        patient = PatientDB(
            id=generate_next_patient_id(db),
            user_id=current_user.id,
            name=current_user.full_name,
            age=30,
            gender="Other",
            profile_completed=False,
        )
        db.add(patient)
        db.commit()
        db.refresh(patient)
    return serialize_patient(patient, db)


@router.put("/me")
def update_my_patient_profile(
    payload: PatientRegisterIn,
    current_user: UserDB = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    patient = get_patient_by_user(db, current_user.id)
    if not patient:
        patient = PatientDB(
            id=generate_next_patient_id(db),
            user_id=current_user.id,
            name=payload.name or current_user.full_name,
            age=payload.age or 30,
            gender=payload.gender or "Other",
        )
        db.add(patient)

    _apply_patient_updates(patient, payload)
    if payload.name:
        current_user.full_name = payload.name.strip()

    db.commit()
    db.refresh(patient)
    record_audit(db, action="patient_profile_updated", resource_type="patient", resource_id=patient.id, user=current_user)
    return serialize_patient(patient, db)


@router.get("/{patient_id}")
def get_patient(
    patient_id: str,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {patient_id} not found")
    if not can_access_patient(db, current_user, patient):
        record_audit(
            db,
            action="patient_access_denied",
            resource_type="patient",
            resource_id=patient_id,
            user=current_user,
            status_code=403,
        )
        raise HTTPException(status_code=403, detail="Access denied to this patient record.")
    record_audit(db, action="patient_view", resource_type="patient", resource_id=patient_id, user=current_user)
    return serialize_patient(patient, db)


@router.post("", status_code=status.HTTP_201_CREATED)
def register_patient(
    payload: PatientRegisterIn,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Enforce 1 User = 1 Permanent Patient ID:
    # If an authenticated patient already has a profile, never create a duplicate row or new ID.
    if current_user.role == "patient":
        existing_own = get_patient_by_user(db, current_user.id)
        if existing_own:
            _apply_patient_updates(existing_own, payload)
            db.commit()
            db.refresh(existing_own)
            record_audit(
                db,
                action="duplicate_patient_registration_prevented",
                resource_type="patient",
                resource_id=existing_own.id,
                user=current_user,
                status_code=200,
                details="Returned existing permanent patient profile instead of creating duplicate.",
            )
            data = serialize_patient(existing_own, db)
            data["duplicate_prevented"] = True
            return data

        pid = generate_next_patient_id(db)
        patient = PatientDB(
            id=pid,
            user_id=current_user.id,
            name=(payload.name or current_user.full_name).strip(),
            age=payload.age or 30,
            gender=payload.gender or "Other",
        )
        _apply_patient_updates(patient, payload)
        db.add(patient)
        db.commit()
        db.refresh(patient)
        record_audit(db, action="patient_registered", resource_type="patient", resource_id=patient.id, user=current_user, status_code=201)
        return serialize_patient(patient, db)

    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctors cannot create patient self-registration records.",
        )

    # Admin-only managed patient creation
    pid = payload.id or payload.patientId or generate_next_patient_id(db)
    if db.query(PatientDB).filter(PatientDB.id == pid).first():
        raise HTTPException(status_code=409, detail=f"Patient ID {pid} already exists")
    if not payload.name or not payload.age or not payload.gender:
        raise HTTPException(status_code=422, detail="name, age, and gender are required.")

    patient = PatientDB(
        id=pid,
        user_id=None,
        name=payload.name.strip(),
        age=payload.age,
        gender=payload.gender,
    )
    _apply_patient_updates(patient, payload)
    db.add(patient)
    db.commit()
    db.refresh(patient)
    record_audit(db, action="admin_patient_registered", resource_type="patient", resource_id=patient.id, user=current_user, status_code=201)
    return serialize_patient(patient, db)
