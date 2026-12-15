"""
Admin Portal Router — Strictly restricted to Admin role.
Manages system overview, user account status, doctor credential verification, and audit logs.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import (
    get_db,
    UserDB,
    PatientDB,
    DoctorDB,
    ClinicDB,
    PredictionDB,
    AppointmentDB,
    AlertDB,
    AuditLogDB,
)
from app.utils.security import require_roles
from app.services.audit_service import record_audit

router = APIRouter(dependencies=[Depends(require_roles("admin"))])


class DoctorVerifyUpdate(BaseModel):
    credential_verified: bool


class UserStatusUpdate(BaseModel):
    is_active: bool


@router.get("/overview")
def get_admin_overview(
    current_user: UserDB = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    recent_logs = (
        db.query(AuditLogDB).order_by(AuditLogDB.created_at.desc()).limit(25).all()
    )
    return {
        "stats": {
            "total_users": db.query(UserDB).count(),
            "total_patients": db.query(PatientDB).count(),
            "total_doctors": db.query(DoctorDB).count(),
            "verified_doctors": db.query(DoctorDB).filter(DoctorDB.credential_verified == True).count(),  # noqa: E712
            "total_predictions": db.query(PredictionDB).count(),
            "total_appointments": db.query(AppointmentDB).count(),
            "unread_alerts": db.query(AlertDB).filter(AlertDB.is_read == False).count(),  # noqa: E712
        },
        "recent_audit_logs": [
            {
                "id": log.id,
                "user_id": log.user_id,
                "actor_email": log.actor_email,
                "action": log.action,
                "resource_type": log.resource_type,
                "resource_id": log.resource_id,
                "status_code": log.status_code,
                "details": log.details,
                "created_at": log.created_at.isoformat() if log.created_at else None,
            }
            for log in recent_logs
        ],
    }


@router.get("/users")
def list_users(
    current_user: UserDB = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(UserDB).order_by(UserDB.created_at.desc()).all()
    results = []
    for u in users:
        pat = db.query(PatientDB).filter(PatientDB.user_id == u.id).first() if u.role == "patient" else None
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == u.id).first() if u.role == "doctor" else None
        results.append(
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "is_active": bool(u.is_active),
                "patient_id": pat.id if pat else None,
                "profile_completed": bool(pat.profile_completed) if pat else None,
                "doctor_id": doc.id if doc else None,
                "credential_verified": bool(doc.credential_verified) if doc else None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
        )
    return results


@router.get("/doctors")
def list_all_doctors_for_admin(
    current_user: UserDB = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    doctors = db.query(DoctorDB).order_by(DoctorDB.created_at.desc()).all()
    results = []
    for doc in doctors:
        clinic = db.query(ClinicDB).filter(ClinicDB.id == doc.clinic_id).first() if doc.clinic_id else None
        owner = db.query(UserDB).filter(UserDB.id == doc.user_id).first() if doc.user_id else None
        results.append(
            {
                "id": doc.id,
                "user_id": doc.user_id,
                "email": owner.email if owner else None,
                "full_name": doc.full_name,
                "specialty": doc.specialty,
                "qualifications": doc.qualifications or "",
                "registration_number": doc.registration_number or "",
                "credential_verified": bool(doc.credential_verified),
                "consultation_fee": doc.consultation_fee,
                "clinic_name": clinic.name if clinic else None,
                "clinic_city": clinic.city if clinic else None,
                "created_at": doc.created_at.isoformat() if doc.created_at else None,
            }
        )
    return results


@router.patch("/doctors/{doctor_id}/verify")
def verify_doctor_credentials(
    doctor_id: int,
    payload: DoctorVerifyUpdate,
    current_user: UserDB = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    doc = db.query(DoctorDB).filter(DoctorDB.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    doc.credential_verified = bool(payload.credential_verified)
    db.commit()
    db.refresh(doc)

    record_audit(
        db,
        action="admin_doctor_verification_updated",
        resource_type="doctor",
        resource_id=str(doc.id),
        user=current_user,
        details=f"credential_verified={doc.credential_verified}",
    )
    return {
        "id": doc.id,
        "full_name": doc.full_name,
        "credential_verified": bool(doc.credential_verified),
    }


@router.patch("/users/{user_id}/status")
def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    current_user: UserDB = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if user_id == current_user.id and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin cannot deactivate their own active account.",
        )
    user = db.query(UserDB).filter(UserDB.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.is_active = bool(payload.is_active)
    db.commit()
    db.refresh(user)

    record_audit(
        db,
        action="admin_user_status_updated",
        resource_type="user",
        resource_id=str(user.id),
        user=current_user,
        details=f"is_active={user.is_active}",
    )
    return {"id": user.id, "email": user.email, "is_active": bool(user.is_active)}
