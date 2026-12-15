"""
Doctor Portal Router — Strictly restricted to Doctor and Admin roles.
Provides doctor dashboard stats, authorized (consent-shared) patient access,
medical record viewing, credential/profile editing, availability slots, and appointments.
"""

from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import (
    get_db,
    UserDB,
    DoctorDB,
    ClinicDB,
    DoctorAvailabilityDB,
    AppointmentDB,
    PatientDB,
    PredictionDB,
    AlertDB,
)
from app.utils.security import require_roles
from app.services.patient_service import (
    can_access_patient,
    get_accessible_patients,
    get_patient_history_bundle,
    serialize_patient,
)
from app.services.audit_service import record_audit

router = APIRouter()


class DoctorProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    specialty: Optional[str] = Field(None, min_length=2, max_length=128)
    qualifications: Optional[str] = Field(None, max_length=255)
    registration_number: Optional[str] = Field(None, max_length=128)
    consultation_fee: Optional[float] = Field(None, ge=0, le=50000)
    bio: Optional[str] = Field(None, max_length=2000)
    clinic_name: Optional[str] = Field(None, max_length=255)
    clinic_address: Optional[str] = Field(None, max_length=500)
    clinic_city: Optional[str] = Field(None, max_length=128)
    clinic_phone: Optional[str] = Field(None, max_length=64)


class AvailabilitySlotCreate(BaseModel):
    slot_date: str = Field(..., min_length=10, max_length=16, description="YYYY-MM-DD")
    start_time: str = Field(..., min_length=4, max_length=16, description="HH:MM")
    end_time: str = Field(..., min_length=4, max_length=16, description="HH:MM")


class DoctorAppointmentStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(confirmed|rejected|completed|cancelled)$")


def _get_or_create_doctor_record(db: Session, user: UserDB) -> DoctorDB:
    doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
    if doc:
        return doc
    if user.role == "doctor":
        doc = DoctorDB(
            user_id=user.id,
            full_name=user.full_name,
            specialty="General Physician",
            credential_verified=False,
            bio="",
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        return doc
    raise HTTPException(status_code=404, detail="Doctor profile not found.")


def _serialize_doctor(doc: DoctorDB, db: Session) -> dict:
    clinic = db.query(ClinicDB).filter(ClinicDB.id == doc.clinic_id).first() if doc.clinic_id else None
    owner = db.query(UserDB).filter(UserDB.id == doc.user_id).first() if doc.user_id else None
    return {
        "id": doc.id,
        "user_id": doc.user_id,
        "email": owner.email if owner else None,
        "full_name": doc.full_name,
        "specialty": doc.specialty,
        "qualifications": doc.qualifications or "",
        "registration_number": doc.registration_number or "",
        "credential_verified": bool(doc.credential_verified),
        "consultation_fee": doc.consultation_fee,
        "bio": doc.bio or "",
        "clinic": {
            "id": clinic.id,
            "name": clinic.name,
            "address": clinic.address,
            "city": clinic.city,
            "phone": clinic.phone,
            "is_verified": bool(clinic.is_verified),
        }
        if clinic
        else None,
    }


def _serialize_appointment_for_doctor(appt: AppointmentDB, db: Session) -> dict:
    patient = db.query(PatientDB).filter(PatientDB.id == appt.patient_id).first()
    return {
        "id": appt.id,
        "booking_ref": appt.booking_ref,
        "patient_id": appt.patient_id,
        "patient_name": patient.name if patient else appt.patient_id,
        "doctor_id": appt.doctor_id,
        "appointment_date": appt.appointment_date,
        "slot_time": appt.slot_time,
        "status": appt.status,
        "reason": appt.reason or "",
        "share_reports_with_doctor": bool(appt.share_reports_with_doctor),
        "created_at": appt.created_at.isoformat() if appt.created_at else None,
    }


@router.get("/dashboard")
def get_doctor_dashboard(
    current_user: UserDB = Depends(require_roles("doctor", "admin")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)
    shared_patients = get_accessible_patients(db, current_user) if current_user.role == "doctor" else []
    shared_ids = [p["id"] for p in shared_patients]

    appts = (
        db.query(AppointmentDB)
        .filter(AppointmentDB.doctor_id == doc.id)
        .order_by(AppointmentDB.appointment_date.asc(), AppointmentDB.slot_time.asc())
        .all()
    )
    upcoming = [a for a in appts if a.status in ("booked", "confirmed", "rescheduled")]
    completed = [a for a in appts if a.status == "completed"]

    recent_assessments = []
    high_risk_shared = 0
    if shared_ids:
        preds = (
            db.query(PredictionDB)
            .filter(PredictionDB.patient_id.in_(shared_ids))
            .order_by(PredictionDB.created_at.desc())
            .limit(15)
            .all()
        )
        patient_names = {p["id"]: p["name"] for p in shared_patients}
        seen_high = set()
        for pr in preds:
            if pr.risk_level in ("High", "Moderate"):
                seen_high.add(pr.patient_id)
            recent_assessments.append(
                {
                    "id": pr.id,
                    "patient_id": pr.patient_id,
                    "patient_name": patient_names.get(pr.patient_id, pr.patient_id),
                    "prediction_type": pr.prediction_type,
                    "risk_level": pr.risk_level,
                    "probability": pr.probability,
                    "model_source": "fallback" if "fallback" in (pr.model_version or "").lower() else "ml",
                    "created_at": pr.created_at.isoformat() if pr.created_at else None,
                }
            )
        high_risk_shared = len(seen_high)

    slots_open = (
        db.query(DoctorAvailabilityDB)
        .filter(DoctorAvailabilityDB.doctor_id == doc.id, DoctorAvailabilityDB.is_booked == False)  # noqa: E712
        .count()
    )

    return {
        "doctor": _serialize_doctor(doc, db),
        "stats": {
            "authorized_patients": len(shared_patients),
            "upcoming_appointments": len(upcoming),
            "completed_appointments": len(completed),
            "open_slots": slots_open,
            "patients_requiring_followup": high_risk_shared,
        },
        "authorized_patients": shared_patients,
        "upcoming_appointments": [_serialize_appointment_for_doctor(a, db) for a in upcoming[:10]],
        "recent_assessments": recent_assessments,
    }


@router.get("/patients")
def list_authorized_patients(
    current_user: UserDB = Depends(require_roles("doctor", "admin")),
    db: Session = Depends(get_db),
):
    return get_accessible_patients(db, current_user)


@router.get("/patients/{patient_id}")
def get_authorized_patient_detail(
    patient_id: str,
    current_user: UserDB = Depends(require_roles("doctor", "admin")),
    db: Session = Depends(get_db),
):
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")
    if not can_access_patient(db, current_user, patient):
        record_audit(
            db,
            action="doctor_unauthorized_patient_access",
            resource_type="patient",
            resource_id=patient.id,
            user=current_user,
            status_code=403,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Patient has not shared medical records with you via an active appointment.",
        )

    record_audit(
        db,
        action="doctor_patient_record_view",
        resource_type="patient",
        resource_id=patient.id,
        user=current_user,
    )
    bundle = get_patient_history_bundle(db, patient.id)
    bundle["patient"] = serialize_patient(patient, db)
    return bundle


@router.get("/profile")
def get_doctor_profile(
    current_user: UserDB = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)
    return _serialize_doctor(doc, db)


@router.put("/profile")
def update_doctor_profile(
    payload: DoctorProfileUpdate,
    current_user: UserDB = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)

    if payload.full_name is not None:
        doc.full_name = payload.full_name.strip()
        current_user.full_name = doc.full_name
    if payload.specialty is not None:
        doc.specialty = payload.specialty.strip()
    if payload.qualifications is not None:
        doc.qualifications = payload.qualifications.strip()
    if payload.registration_number is not None:
        doc.registration_number = payload.registration_number.strip()
    if payload.consultation_fee is not None:
        doc.consultation_fee = payload.consultation_fee
    if payload.bio is not None:
        doc.bio = payload.bio.strip()

    if any(
        val is not None
        for val in (payload.clinic_name, payload.clinic_address, payload.clinic_city, payload.clinic_phone)
    ):
        clinic = db.query(ClinicDB).filter(ClinicDB.id == doc.clinic_id).first() if doc.clinic_id else None
        if not clinic:
            clinic = ClinicDB(
                name=(payload.clinic_name or f"{doc.full_name} Clinic").strip(),
                address=(payload.clinic_address or "").strip(),
                city=(payload.clinic_city or "").strip(),
                phone=(payload.clinic_phone or "").strip(),
                source="doctor_portal",
                is_verified=False,
            )
            db.add(clinic)
            db.flush()
            doc.clinic_id = clinic.id
        else:
            if payload.clinic_name is not None:
                clinic.name = payload.clinic_name.strip()
            if payload.clinic_address is not None:
                clinic.address = payload.clinic_address.strip()
            if payload.clinic_city is not None:
                clinic.city = payload.clinic_city.strip()
            if payload.clinic_phone is not None:
                clinic.phone = payload.clinic_phone.strip()

    db.commit()
    db.refresh(doc)
    record_audit(
        db,
        action="doctor_profile_updated",
        resource_type="doctor",
        resource_id=str(doc.id),
        user=current_user,
    )
    return _serialize_doctor(doc, db)


@router.get("/availability")
def get_doctor_availability(
    current_user: UserDB = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)
    slots = (
        db.query(DoctorAvailabilityDB)
        .filter(DoctorAvailabilityDB.doctor_id == doc.id)
        .order_by(DoctorAvailabilityDB.slot_date.asc(), DoctorAvailabilityDB.start_time.asc())
        .all()
    )
    return [
        {
            "id": s.id,
            "doctor_id": s.doctor_id,
            "slot_date": s.slot_date,
            "start_time": s.start_time,
            "end_time": s.end_time,
            "is_booked": bool(s.is_booked),
        }
        for s in slots
    ]


@router.post("/availability", status_code=status.HTTP_201_CREATED)
def add_doctor_availability(
    payload: AvailabilitySlotCreate,
    current_user: UserDB = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)
    slot = DoctorAvailabilityDB(
        doctor_id=doc.id,
        slot_date=payload.slot_date.strip(),
        start_time=payload.start_time.strip(),
        end_time=payload.end_time.strip(),
        is_booked=False,
    )
    try:
        db.add(slot)
        db.commit()
        db.refresh(slot)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An availability slot for that date and start time already exists.",
        )

    record_audit(
        db,
        action="doctor_availability_created",
        resource_type="doctor_availability",
        resource_id=str(slot.id),
        user=current_user,
        status_code=201,
    )
    return {
        "id": slot.id,
        "doctor_id": slot.doctor_id,
        "slot_date": slot.slot_date,
        "start_time": slot.start_time,
        "end_time": slot.end_time,
        "is_booked": bool(slot.is_booked),
    }


@router.delete("/availability/{slot_id}")
def delete_doctor_availability(
    slot_id: int,
    current_user: UserDB = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)
    slot = (
        db.query(DoctorAvailabilityDB)
        .filter(DoctorAvailabilityDB.id == slot_id, DoctorAvailabilityDB.doctor_id == doc.id)
        .first()
    )
    if not slot:
        raise HTTPException(status_code=404, detail="Availability slot not found.")
    if slot.is_booked:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a slot that already has an active appointment.",
        )
    db.delete(slot)
    db.commit()
    return {"deleted": True, "slot_id": slot_id}


@router.get("/appointments")
def get_doctor_appointments(
    current_user: UserDB = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)
    appts = (
        db.query(AppointmentDB)
        .filter(AppointmentDB.doctor_id == doc.id)
        .order_by(AppointmentDB.appointment_date.desc(), AppointmentDB.slot_time.desc())
        .all()
    )
    return [_serialize_appointment_for_doctor(a, db) for a in appts]


@router.patch("/appointments/{appointment_id}/status")
def update_doctor_appointment_status(
    appointment_id: int,
    payload: DoctorAppointmentStatusUpdate,
    current_user: UserDB = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_or_create_doctor_record(db, current_user)
    appt = (
        db.query(AppointmentDB)
        .filter(AppointmentDB.id == appointment_id, AppointmentDB.doctor_id == doc.id)
        .first()
    )
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")

    if payload.status in ("cancelled", "rejected") and appt.availability_id:
        slot = db.query(DoctorAvailabilityDB).filter(DoctorAvailabilityDB.id == appt.availability_id).first()
        if slot:
            slot.is_booked = False
        appt.availability_id = None

    appt.status = payload.status
    appt.updated_at = datetime.now(timezone.utc)
    patient = db.query(PatientDB).filter(PatientDB.id == appt.patient_id).first()
    doc_label = doc.full_name.strip() if doc.full_name.strip().lower().startswith("dr.") else f"Dr. {doc.full_name.strip()}"
    status_msg = {
        "confirmed": f"{doc_label} accepted your appointment ({appt.booking_ref}) on {appt.appointment_date} at {appt.slot_time}.",
        "rejected": f"{doc_label} declined appointment {appt.booking_ref}. Please select another available slot.",
        "completed": f"Appointment {appt.booking_ref} with {doc_label} was marked completed.",
        "cancelled": f"Appointment {appt.booking_ref} with {doc_label} was cancelled.",
    }.get(payload.status)
    if status_msg:
        display_name = f"{patient.name} ({appt.patient_id})" if patient and patient.name else f"Patient ({appt.patient_id})"
        db.add(
            AlertDB(
                patient_id=appt.patient_id,
                patient_name=display_name,
                category="followup",
                alert_type="info" if payload.status in ("confirmed", "completed") else "warning",
                message=status_msg,
            )
        )
    db.commit()
    db.refresh(appt)

    record_audit(
        db,
        action=f"doctor_appointment_{payload.status}",
        resource_type="appointment",
        resource_id=appt.booking_ref,
        user=current_user,
    )
    return _serialize_appointment_for_doctor(appt, db)
