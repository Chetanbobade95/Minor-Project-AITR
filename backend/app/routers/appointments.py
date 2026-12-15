"""
Appointments & Portal Doctor Directory Router:
- Lists registered doctors with credential verification status and open slots.
- Supports atomic slot booking (prevents double-booking -> 409 Conflict), cancellation,
  and rescheduling with role-based ownership checks and report-sharing consent tracking.
"""

from datetime import datetime, timezone
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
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
    ConsentRecordDB,
)
from app.utils.security import get_current_user, require_roles
from app.services.patient_service import get_patient_by_user
from app.services.audit_service import record_audit

router = APIRouter()


class AppointmentCreate(BaseModel):
    doctor_id: int
    availability_id: int
    patient_id: Optional[str] = None
    reason: Optional[str] = Field("", max_length=1000)
    share_reports_with_doctor: bool = False


class AppointmentReschedule(BaseModel):
    new_availability_id: int


def _generate_booking_ref() -> str:
    year = datetime.now(timezone.utc).year
    token = uuid.uuid4().hex[:6].upper()
    return f"APT-{year}-{token}"


def _serialize_appointment(appt: AppointmentDB, db: Session) -> dict:
    doc = db.query(DoctorDB).filter(DoctorDB.id == appt.doctor_id).first()
    patient = db.query(PatientDB).filter(PatientDB.id == appt.patient_id).first()
    clinic = db.query(ClinicDB).filter(ClinicDB.id == doc.clinic_id).first() if doc and doc.clinic_id else None
    return {
        "id": appt.id,
        "booking_ref": appt.booking_ref,
        "patient_id": appt.patient_id,
        "patient_name": patient.name if patient else appt.patient_id,
        "doctor_id": appt.doctor_id,
        "doctor_name": doc.full_name if doc else f"Doctor #{appt.doctor_id}",
        "doctor_specialty": doc.specialty if doc else "",
        "doctor_verified": bool(doc.credential_verified) if doc else False,
        "clinic_name": clinic.name if clinic else None,
        "clinic_address": clinic.address if clinic else None,
        "availability_id": appt.availability_id,
        "appointment_date": appt.appointment_date,
        "slot_time": appt.slot_time,
        "status": appt.status,
        "reason": appt.reason or "",
        "share_reports_with_doctor": bool(appt.share_reports_with_doctor),
        "created_at": appt.created_at.isoformat() if appt.created_at else None,
    }


@router.get("/doctors")
def list_portal_doctors(
    specialty: Optional[str] = Query(None),
    verified_only: bool = Query(False),
    db: Session = Depends(get_db),
):
    query = db.query(DoctorDB)
    if specialty:
        query = query.filter(DoctorDB.specialty.ilike(f"%{specialty.strip()}%"))
    if verified_only:
        query = query.filter(DoctorDB.credential_verified == True)  # noqa: E712

    doctors = query.order_by(DoctorDB.credential_verified.desc(), DoctorDB.full_name.asc()).all()
    results = []
    for doc in doctors:
        clinic = db.query(ClinicDB).filter(ClinicDB.id == doc.clinic_id).first() if doc.clinic_id else None
        open_slots = (
            db.query(DoctorAvailabilityDB)
            .filter(DoctorAvailabilityDB.doctor_id == doc.id, DoctorAvailabilityDB.is_booked == False)  # noqa: E712
            .count()
        )
        results.append(
            {
                "id": doc.id,
                "full_name": doc.full_name,
                "specialty": doc.specialty,
                "qualifications": doc.qualifications or "",
                "registration_number": doc.registration_number or "",
                "credential_verified": bool(doc.credential_verified),
                "consultation_fee": doc.consultation_fee,
                "bio": doc.bio or "",
                "open_slots_count": open_slots,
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
        )
    return results


@router.get("/doctors/{doctor_id}/slots")
def get_doctor_slots(
    doctor_id: int,
    only_available: bool = Query(True),
    db: Session = Depends(get_db),
):
    doc = db.query(DoctorDB).filter(DoctorDB.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")

    query = db.query(DoctorAvailabilityDB).filter(DoctorAvailabilityDB.doctor_id == doctor_id)
    if only_available:
        query = query.filter(DoctorAvailabilityDB.is_booked == False)  # noqa: E712

    slots = query.order_by(DoctorAvailabilityDB.slot_date.asc(), DoctorAvailabilityDB.start_time.asc()).all()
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


@router.get("")
def list_my_appointments(
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "admin":
        appts = db.query(AppointmentDB).order_by(AppointmentDB.appointment_date.desc(), AppointmentDB.slot_time.desc()).all()
    elif current_user.role == "doctor":
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == current_user.id).first()
        if not doc:
            return []
        appts = (
            db.query(AppointmentDB)
            .filter(AppointmentDB.doctor_id == doc.id)
            .order_by(AppointmentDB.appointment_date.desc(), AppointmentDB.slot_time.desc())
            .all()
        )
    else:
        own = get_patient_by_user(db, current_user.id)
        if not own:
            return []
        appts = (
            db.query(AppointmentDB)
            .filter(AppointmentDB.patient_id == own.id)
            .order_by(AppointmentDB.appointment_date.desc(), AppointmentDB.slot_time.desc())
            .all()
        )
    return [_serialize_appointment(a, db) for a in appts]


@router.post("", status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: AppointmentCreate,
    current_user: UserDB = Depends(require_roles("patient", "admin")),
    db: Session = Depends(get_db),
):
    if current_user.role == "patient":
        patient = get_patient_by_user(db, current_user.id)
        if not patient:
            raise HTTPException(status_code=404, detail="Patient profile not found for this account.")
    else:
        if not payload.patient_id:
            raise HTTPException(status_code=400, detail="Admin must specify patient_id when booking an appointment.")
        patient = db.query(PatientDB).filter(PatientDB.id == payload.patient_id).first()
        if not patient:
            raise HTTPException(status_code=404, detail="Target patient not found.")

    doc = db.query(DoctorDB).filter(DoctorDB.id == payload.doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")

    slot = (
        db.query(DoctorAvailabilityDB)
        .filter(
            DoctorAvailabilityDB.id == payload.availability_id,
            DoctorAvailabilityDB.doctor_id == payload.doctor_id,
        )
        .first()
    )
    if not slot:
        raise HTTPException(status_code=404, detail="Appointment slot not found for this doctor.")

    # Atomic claim to prevent double-booking
    claimed = (
        db.query(DoctorAvailabilityDB)
        .filter(
            DoctorAvailabilityDB.id == slot.id,
            DoctorAvailabilityDB.is_booked == False,  # noqa: E712
        )
        .update({"is_booked": True}, synchronize_session=False)
    )
    if claimed == 0:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This time slot is already booked. Please choose another available slot.",
        )

    appt = AppointmentDB(
        booking_ref=_generate_booking_ref(),
        patient_id=patient.id,
        user_id=current_user.id,
        doctor_id=doc.id,
        availability_id=slot.id,
        appointment_date=slot.slot_date,
        slot_time=f"{slot.start_time}-{slot.end_time}",
        status="booked",
        reason=(payload.reason or "").strip(),
        share_reports_with_doctor=bool(payload.share_reports_with_doctor),
    )

    try:
        db.add(appt)
        if payload.share_reports_with_doctor:
            db.add(
                ConsentRecordDB(
                    user_id=current_user.id,
                    consent_type="share_with_doctor",
                    granted=True,
                    details=f"Patient {patient.id} consented to share records with Doctor #{doc.id} for {appt.booking_ref}",
                )
            )
        db.commit()
        db.refresh(appt)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This time slot is already booked.",
        )

    record_audit(
        db,
        action="appointment_booked",
        resource_type="appointment",
        resource_id=appt.booking_ref,
        user=current_user,
        status_code=201,
        details=f"patient={patient.id}, doctor={doc.id}, share={appt.share_reports_with_doctor}",
    )
    return _serialize_appointment(appt, db)


def _authorize_appointment_mutation(db: Session, user: UserDB, appt: AppointmentDB):
    if user.role == "admin":
        return
    if user.role == "patient":
        own = get_patient_by_user(db, user.id)
        if own and appt.patient_id == own.id:
            return
    if user.role == "doctor":
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
        if doc and appt.doctor_id == doc.id:
            return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this appointment.")


@router.patch("/{appointment_id}/cancel")
def cancel_appointment(
    appointment_id: int,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appt = db.query(AppointmentDB).filter(AppointmentDB.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")

    _authorize_appointment_mutation(db, current_user, appt)

    if appt.status == "cancelled":
        return _serialize_appointment(appt, db)

    if appt.availability_id:
        old_slot = db.query(DoctorAvailabilityDB).filter(DoctorAvailabilityDB.id == appt.availability_id).first()
        if old_slot:
            old_slot.is_booked = False
        appt.availability_id = None

    appt.status = "cancelled"
    appt.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(appt)

    record_audit(
        db,
        action="appointment_cancelled",
        resource_type="appointment",
        resource_id=appt.booking_ref,
        user=current_user,
    )
    return _serialize_appointment(appt, db)


@router.patch("/{appointment_id}/reschedule")
def reschedule_appointment(
    appointment_id: int,
    payload: AppointmentReschedule,
    current_user: UserDB = Depends(require_roles("patient", "admin")),
    db: Session = Depends(get_db),
):
    appt = db.query(AppointmentDB).filter(AppointmentDB.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")

    _authorize_appointment_mutation(db, current_user, appt)

    new_slot = (
        db.query(DoctorAvailabilityDB)
        .filter(
            DoctorAvailabilityDB.id == payload.new_availability_id,
            DoctorAvailabilityDB.doctor_id == appt.doctor_id,
        )
        .first()
    )
    if not new_slot:
        raise HTTPException(status_code=404, detail="Target slot not found for this doctor.")

    claimed = (
        db.query(DoctorAvailabilityDB)
        .filter(
            DoctorAvailabilityDB.id == new_slot.id,
            DoctorAvailabilityDB.is_booked == False,  # noqa: E712
        )
        .update({"is_booked": True}, synchronize_session=False)
    )
    if claimed == 0:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Selected new slot is already booked.")

    if appt.availability_id:
        old_slot = db.query(DoctorAvailabilityDB).filter(DoctorAvailabilityDB.id == appt.availability_id).first()
        if old_slot:
            old_slot.is_booked = False

    appt.availability_id = new_slot.id
    appt.appointment_date = new_slot.slot_date
    appt.slot_time = f"{new_slot.start_time}-{new_slot.end_time}"
    appt.status = "rescheduled"
    appt.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(appt)

    record_audit(
        db,
        action="appointment_rescheduled",
        resource_type="appointment",
        resource_id=appt.booking_ref,
        user=current_user,
    )
    return _serialize_appointment(appt, db)
