"""
Authentication, Patient Self-Registration, Preferences, and Admin User/System Endpoints.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    log_audit,
    require_role,
    verify_password,
)
from app.data_quality import compute_completeness_score, compute_patient_completeness
from app.database import (
    AlertDB,
    AuditLogDB,
    FollowUpDB,
    PatientDB,
    PredictionDB,
    UserDB,
    get_db,
    next_patient_id,
)
from app.schemas import LoginRequest, LoginResponse, PatientRegisterAuthRequest, UserOut
from app.services.ml_service import ml_service

router = APIRouter()


class UserCreateIn(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    full_name: str = Field(..., min_length=2, max_length=120)
    role: str = Field("Doctor")
    password: str = Field(..., min_length=8, max_length=128)


class UserUpdateIn(BaseModel):
    role: Optional[str] = None
    is_active: Optional[bool] = None


class PreferencesUpdateIn(BaseModel):
    preferred_language: str = Field(..., pattern="^(en|hi)$")


def _age_from_dob(dob: Optional[str]) -> Optional[int]:
    if not dob:
        return None
    try:
        birth = datetime.strptime(dob.strip(), "%Y-%m-%d").date()
        today = datetime.now(timezone.utc).date()
        years = today.year - birth.year - ((today.month, today.day) < (birth.month, birth.day))
        return years if 1 <= years <= 120 else None
    except Exception:
        return None


@router.post("/register", response_model=LoginResponse, status_code=status.HTTP_201_CREATED)
def register_patient_account(payload: PatientRegisterAuthRequest, db: Session = Depends(get_db)):
    """Self-service registration for patients creating their personal health portal account."""
    uname = payload.username.strip().lower()
    if db.query(UserDB).filter(UserDB.username == uname).first():
        raise HTTPException(status_code=409, detail="This username is already taken. Please choose another.")

    gender = payload.gender.strip()
    if gender not in ("Male", "Female", "Other"):
        raise HTTPException(status_code=422, detail="Gender must be Male, Female, or Other.")

    age = payload.age if payload.age is not None else _age_from_dob(payload.dob)
    if age is None or not (1 <= age <= 120):
        raise HTTPException(status_code=422, detail="Please enter a valid age (1–120) or date of birth.")

    pid = next_patient_id(db)
    rec_dict = {
        "name": payload.full_name.strip(),
        "age": age,
        "gender": gender,
        "contact": payload.contact.strip() if payload.contact else None,
        "dob": payload.dob.strip() if payload.dob else None,
    }
    comp = compute_completeness_score(rec_dict)

    patient = PatientDB(
        id=pid,
        name=rec_dict["name"],
        age=age,
        gender=gender,
        contact=rec_dict["contact"],
        dob=rec_dict["dob"],
        data_completeness=comp["completeness_score"],
        quality_warnings=json.dumps([]),
        created_by=uname,
    )
    user = UserDB(
        username=uname,
        full_name=rec_dict["name"],
        role="Patient",
        patient_id=pid,
        preferred_language=payload.preferred_language,
        password_hash=hash_password(payload.password),
    )
    db.add(patient)
    db.add(user)
    db.flush()
    log_audit(db, user, "SELF_REGISTER_PATIENT", "patient", pid, "Patient self-registered")
    db.commit()
    db.refresh(user)

    token_info = create_access_token(user)
    return LoginResponse(**token_info, user=UserOut.model_validate(user))


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.username == payload.username.strip().lower()).first()
    if not user:
        user = db.query(UserDB).filter(UserDB.username == payload.username.strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled.",
        )

    token_info = create_access_token(user)
    log_audit(db, user, "LOGIN", "auth", user.username, "User signed in")
    db.commit()
    return LoginResponse(**token_info, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: UserDB = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.patch("/me/preferences", response_model=UserOut)
def update_preferences(
    payload: PreferencesUpdateIn,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.preferred_language = payload.preferred_language
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/logout")
def logout(current_user: UserDB = Depends(get_current_user), db: Session = Depends(get_db)):
    log_audit(db, current_user, "LOGOUT", "auth", current_user.username, "User signed out")
    db.commit()
    return {"status": "logged_out"}


@router.get("/users")
def list_users(
    current_user: UserDB = Depends(require_role("Admin")),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    users = db.query(UserDB).order_by(UserDB.id.asc()).all()
    return [UserOut.model_validate(u) for u in users]


@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateIn,
    current_user: UserDB = Depends(require_role("Admin")),
    db: Session = Depends(get_db),
):
    role = payload.role if payload.role in ("Admin", "Doctor", "Patient") else "Doctor"
    uname = payload.username.strip().lower()
    if db.query(UserDB).filter(UserDB.username == uname).first():
        raise HTTPException(status_code=409, detail=f"Username '{uname}' already exists.")
    user = UserDB(
        username=uname,
        full_name=payload.full_name.strip(),
        role=role,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    log_audit(db, current_user, "CREATE_USER", "user", uname, f"Created {role} account")
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user_role_or_status(
    user_id: int,
    payload: UserUpdateIn,
    current_user: UserDB = Depends(require_role("Admin")),
    db: Session = Depends(get_db),
):
    target = db.query(UserDB).filter(UserDB.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if payload.role is not None:
        if payload.role not in ("Patient", "Doctor", "Admin"):
            raise HTTPException(status_code=422, detail="Role must be Patient, Doctor, or Admin.")
        target.role = payload.role
    if payload.is_active is not None:
        if target.id == current_user.id and not payload.is_active:
            raise HTTPException(status_code=422, detail="Cannot deactivate your own active Admin session.")
        target.is_active = payload.is_active
    log_audit(db, current_user, "UPDATE_USER", "user", target.username, f"role={target.role}, active={target.is_active}")
    db.commit()
    db.refresh(target)
    return UserOut.model_validate(target)


@router.get("/audit-logs")
def get_audit_logs(
    limit: int = 50,
    current_user: UserDB = Depends(require_role("Admin")),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLogDB).order_by(AuditLogDB.created_at.desc()).limit(min(limit, 200)).all()
    return [
        {
            "id": log.id,
            "actor_username": log.actor_username,
            "actor_role": log.actor_role,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "details": log.details,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        }
        for log in logs
    ]


@router.get("/admin/overview")
def get_admin_overview(
    current_user: UserDB = Depends(require_role("Admin")),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    """Aggregate system health, dataset/model versions, user roles, and data quality monitoring."""
    users = db.query(UserDB).all()
    patients = db.query(PatientDB).all()
    preds_count = db.query(PredictionDB).count()
    alerts_unread = db.query(AlertDB).filter(AlertDB.is_read == False).count()  # noqa: E712
    followups_open = db.query(FollowUpDB).filter(FollowUpDB.status != "Completed").count()
    audit_count = db.query(AuditLogDB).count()

    completeness_scores = []
    incomplete_patients = []
    warnings_count = 0
    for p in patients:
        comp = compute_patient_completeness(p)
        score = comp["completeness_score"]
        completeness_scores.append(score)
        if score < 70:
            incomplete_patients.append({
                "id": p.id,
                "name": p.name,
                "completeness": score,
                "missing_count": len(comp["missing_fields"]),
            })
        try:
            if p.quality_warnings and len(json.loads(p.quality_warnings)) > 0:
                warnings_count += 1
        except Exception:
            pass

    return {
        "system": {
            "database_connected": True,
            "database_type": "SQLite" if os.getenv("DATABASE_URL", "sqlite").startswith("sqlite") else "PostgreSQL",
            "demo_mode": os.getenv("DEMO_MODE", "false").lower() == "true",
            "models_loaded": {
                "diabetes": ml_service.diabetes_pipeline is not None,
                "cardiovascular": ml_service.cardio_pipeline is not None,
            },
            "shap_ready": {
                "diabetes": ml_service.shap_explainer_diab is not None,
                "cardiovascular": ml_service.shap_explainer_cv is not None,
            },
            "model_version": (ml_service.evaluation_data or {}).get("model_version"),
        },
        "counts": {
            "users_total": len(users),
            "users_by_role": {
                "Patient": sum(1 for u in users if u.role == "Patient"),
                "Doctor": sum(1 for u in users if u.role == "Doctor"),
                "Admin": sum(1 for u in users if u.role == "Admin"),
            },
            "patients": len(patients),
            "predictions": preds_count,
            "unread_alerts": alerts_unread,
            "open_followups": followups_open,
            "audit_logs": audit_count,
        },
        "data_quality": {
            "average_completeness": round(sum(completeness_scores) / len(completeness_scores), 1) if completeness_scores else 100.0,
            "incomplete_records_count": len(incomplete_patients),
            "records_with_warnings": warnings_count,
            "incomplete_records": incomplete_patients[:10],
        },
    }
