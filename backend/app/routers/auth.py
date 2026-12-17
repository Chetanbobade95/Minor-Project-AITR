"""
Authentication, Profile, Consent & Audit Log Router.
Guarantees One User = One Permanent Patient ID.
"""

import os
import secrets
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import (
    get_db,
    UserDB,
    PatientDB,
    DoctorDB,
    ConsentRecordDB,
    AuditLogDB,
)
from app.utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    verify_google_id_token,
)
from app.services.audit_service import record_audit
from app.services.patient_service import (
    generate_next_patient_id,
    get_patient_by_user,
    is_profile_complete,
    serialize_patient,
)

router = APIRouter()


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=255)
    role: str = Field("patient", pattern="^(patient|doctor)$")
    age: Optional[int] = Field(None, ge=1, le=120)
    gender: Optional[str] = "Other"
    dob: Optional[str] = None
    contact: Optional[str] = None
    address: Optional[str] = ""
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    weight_kg: Optional[float] = Field(None, ge=1, le=300)
    specialty: Optional[str] = "General Physician"
    qualifications: Optional[str] = None
    registration_number: Optional[str] = None
    preferred_language: str = Field("en", pattern="^(en|hi)$")
    consent_data_processing: bool = True


class LoginRequest(BaseModel):
    email: str
    password: str
    expected_role: Optional[str] = Field(None, pattern="^(patient|doctor)$")


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    age: Optional[int] = Field(None, ge=1, le=120)
    gender: Optional[str] = None
    dob: Optional[str] = None
    contact: Optional[str] = None
    address: Optional[str] = None
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    weight_kg: Optional[float] = Field(None, ge=1, le=300)
    systolic_bp: Optional[int] = Field(None, ge=60, le=250)
    diastolic_bp: Optional[int] = Field(None, ge=40, le=150)
    smoking: Optional[str] = None
    alcohol: Optional[str] = None
    physical_activity: Optional[str] = None
    family_diabetes: Optional[str] = None
    family_heart: Optional[str] = None
    existing_conditions: Optional[str] = None
    medications: Optional[str] = None
    notes: Optional[str] = None
    preferred_language: Optional[str] = Field(None, pattern="^(en|hi)$")
    consent_data_processing: Optional[bool] = None


class LanguagePreferenceRequest(BaseModel):
    preferred_language: str = Field(..., pattern="^(en|hi)$")


class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=20)
    role: str = Field("patient", pattern="^(patient|doctor)$")
    age: Optional[int] = Field(None, ge=1, le=120)
    gender: Optional[str] = None
    preferred_language: str = Field("en", pattern="^(en|hi)$")
    consent_data_processing: bool = True


def _user_payload(db: Session, user: UserDB) -> dict:
    patient = get_patient_by_user(db, user.id) if user.role == "patient" else None
    doctor = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first() if user.role == "doctor" else None
    latest_consent = (
        db.query(ConsentRecordDB)
        .filter(
            ConsentRecordDB.user_id == user.id,
            ConsentRecordDB.consent_type == "data_processing",
        )
        .order_by(ConsentRecordDB.recorded_at.desc())
        .first()
    )
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "preferred_language": user.preferred_language or "en",
        "auth_provider": getattr(user, "auth_provider", "local") or "local",
        "email_verified": bool(getattr(user, "email_verified", False)),
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "consent_granted": bool(latest_consent.granted) if latest_consent else False,
        "patient_profile": serialize_patient(patient, db) if patient else None,
        "doctor_profile": {
            "id": doctor.id,
            "full_name": doctor.full_name,
            "specialty": doctor.specialty,
            "qualifications": doctor.qualifications,
            "registration_number": doctor.registration_number,
            "credential_verified": doctor.credential_verified,
            "consultation_fee": doctor.consultation_fee,
            "bio": doctor.bio,
        }
        if doctor
        else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)):
    if any(ch.isdigit() for ch in payload.full_name):
        raise HTTPException(status_code=422, detail="Full name cannot contain digits.")
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=422, detail="Please provide a valid email address.")
    if not payload.consent_data_processing:
        raise HTTPException(
            status_code=400,
            detail="Explicit data processing consent is required to create an account.",
        )

    existing = db.query(UserDB).filter(UserDB.email == email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = UserDB(
        email=email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role=payload.role,
        preferred_language=payload.preferred_language or "en",
    )
    db.add(user)
    db.flush()

    if payload.role == "patient":
        pid = generate_next_patient_id(db)
        bmi = None
        if payload.height_cm and payload.weight_kg and payload.height_cm > 0:
            bmi = round(payload.weight_kg / ((payload.height_cm / 100.0) ** 2), 1)
        patient = PatientDB(
            id=pid,
            user_id=user.id,
            name=user.full_name,
            age=payload.age or 30,
            gender=payload.gender or "Other",
            dob=payload.dob,
            contact=payload.contact,
            address=payload.address or "",
            height_cm=payload.height_cm,
            weight_kg=payload.weight_kg,
            bmi=bmi,
        )
        patient.profile_completed = is_profile_complete(patient)
        db.add(patient)
    elif payload.role == "doctor":
        doc = DoctorDB(
            user_id=user.id,
            full_name=user.full_name,
            specialty=payload.specialty or "General Physician",
            qualifications=payload.qualifications,
            registration_number=payload.registration_number,
            credential_verified=True,
        )
        db.add(doc)
        db.flush()

    db.add(
        ConsentRecordDB(
            user_id=user.id,
            consent_type="data_processing",
            granted=True,
            details="User granted consent during registration.",
        )
    )
    db.commit()
    db.refresh(user)

    if user.role == "doctor":
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
        if doc:
            from app.services.seed_service import assign_all_patients_to_doctor
            assign_all_patients_to_doctor(db, doc)

    record_audit(db, action="user_register", resource_type="user", resource_id=str(user.id), user=user, status_code=201)
    token = create_access_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _user_payload(db, user),
    }


@router.post("/login")
def login_user(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(UserDB).filter(UserDB.email == email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        record_audit(db, action="user_login_failed", resource_type="user", resource_id=email, status_code=401)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")
    if payload.expected_role and user.role != "admin" and user.role != payload.expected_role:
        actual_label = "Doctor" if user.role == "doctor" else "Patient"
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This account is registered as a {actual_label}. Please select {actual_label} Login.",
        )

    # Ensure every patient account has exactly one permanent PatientDB profile (backfill if missing)
    if user.role == "patient" and not get_patient_by_user(db, user.id):
        pid = generate_next_patient_id(db)
        db.add(PatientDB(id=pid, user_id=user.id, name=user.full_name, age=30, gender="Other", profile_completed=False))
        db.commit()

    record_audit(db, action="user_login", resource_type="user", resource_id=str(user.id), user=user, status_code=200)
    token = create_access_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _user_payload(db, user),
    }


@router.get("/me")
def get_me(current_user: UserDB = Depends(get_current_user), db: Session = Depends(get_db)):
    return _user_payload(db, current_user)


@router.post("/refresh")
def refresh_session(current_user: UserDB = Depends(get_current_user), db: Session = Depends(get_db)):
    token = create_access_token(current_user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _user_payload(db, current_user),
    }


@router.get("/google/config")
def get_google_oauth_config():
    client_id = (os.getenv("GOOGLE_CLIENT_ID") or "").strip()
    return {
        "enabled": bool(client_id),
        "client_id": client_id or None,
    }


@router.post("/google")
def google_sign_in(payload: GoogleAuthRequest, db: Session = Depends(get_db)):
    claims = verify_google_id_token(payload.credential)
    google_sub = str(claims["sub"])
    email = str(claims["email"]).strip().lower()
    display_name = (claims.get("name") or email.split("@")[0]).strip()
    # Strip any accidental digits only for fallback default? Keep verified Google display name cleanly.

    is_new_user = False
    user = db.query(UserDB).filter(UserDB.google_sub == google_sub).first()
    if not user:
        user = db.query(UserDB).filter(UserDB.email == email).first()
        if user:
            # Verified account linking (verify_google_id_token enforces email_verified == True)
            if user.google_sub and user.google_sub != google_sub:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="This email is already linked to a different Google account.",
                )
            user.google_sub = google_sub
            user.email_verified = True
            if not user.auth_provider:
                user.auth_provider = "google"
        else:
            if not payload.consent_data_processing:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Explicit data processing consent is required to create an account.",
                )
            is_new_user = True
            user = UserDB(
                email=email,
                full_name=display_name,
                hashed_password=hash_password(secrets.token_urlsafe(32)),
                role=payload.role,
                preferred_language=payload.preferred_language or "en",
                auth_provider="google",
                google_sub=google_sub,
                email_verified=True,
                is_active=True,
            )
            db.add(user)
            db.flush()

            if payload.role == "patient":
                pid = generate_next_patient_id(db)
                patient = PatientDB(
                    id=pid,
                    user_id=user.id,
                    name=user.full_name,
                    age=payload.age or 30,
                    gender=payload.gender or "Other",
                    profile_completed=False,
                )
                db.add(patient)
            elif payload.role == "doctor":
                db.add(
                    DoctorDB(
                        user_id=user.id,
                        full_name=user.full_name,
                        specialty="General Physician",
                        credential_verified=False,
                    )
                )
            db.add(
                ConsentRecordDB(
                    user_id=user.id,
                    consent_type="data_processing",
                    granted=True,
                    details="User granted consent via Google Sign-In.",
                )
            )

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")

    if not is_new_user and user.role == "patient" and not get_patient_by_user(db, user.id):
        pid = generate_next_patient_id(db)
        db.add(PatientDB(id=pid, user_id=user.id, name=user.full_name, age=30, gender="Other", profile_completed=False))

    db.commit()
    db.refresh(user)
    if user.role == "doctor":
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
        if doc:
            from app.services.seed_service import assign_all_patients_to_doctor
            assign_all_patients_to_doctor(db, doc)
    record_audit(
        db,
        action="user_google_register" if is_new_user else "user_google_login",
        resource_type="user",
        resource_id=str(user.id),
        user=user,
        status_code=200,
    )
    token = create_access_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "is_new_user": is_new_user,
        "user": _user_payload(db, user),
    }


@router.patch("/language")
def update_language_preference(
    payload: LanguagePreferenceRequest,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.preferred_language = payload.preferred_language
    db.commit()
    db.refresh(current_user)
    return {"preferred_language": current_user.preferred_language}


@router.put("/me")
def update_me(
    payload: ProfileUpdateRequest,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name:
        current_user.full_name = payload.full_name.strip()
    if payload.preferred_language in ("en", "hi"):
        current_user.preferred_language = payload.preferred_language

    if current_user.role == "patient":
        patient = get_patient_by_user(db, current_user.id)
        if not patient:
            patient = PatientDB(
                id=generate_next_patient_id(db),
                user_id=current_user.id,
                name=current_user.full_name,
                age=payload.age or 30,
                gender=payload.gender or "Other",
            )
            db.add(patient)

        if payload.full_name:
            patient.name = payload.full_name.strip()
        if payload.age is not None:
            patient.age = payload.age
        if payload.gender is not None:
            patient.gender = payload.gender
        if payload.dob is not None:
            patient.dob = payload.dob
        if payload.contact is not None:
            patient.contact = payload.contact
        if payload.address is not None:
            patient.address = payload.address
        if payload.height_cm is not None:
            patient.height_cm = payload.height_cm
        if payload.weight_kg is not None:
            patient.weight_kg = payload.weight_kg
        if patient.height_cm and patient.weight_kg and patient.height_cm > 0:
            patient.bmi = round(patient.weight_kg / ((patient.height_cm / 100.0) ** 2), 1)
        if payload.systolic_bp is not None:
            patient.systolic_bp = payload.systolic_bp
        if payload.diastolic_bp is not None:
            patient.diastolic_bp = payload.diastolic_bp
        if payload.smoking is not None:
            patient.smoking = payload.smoking
        if payload.alcohol is not None:
            patient.alcohol = payload.alcohol
        if payload.physical_activity is not None:
            patient.physical_activity = payload.physical_activity
        if payload.family_diabetes is not None:
            patient.family_diabetes = payload.family_diabetes
        if payload.family_heart is not None:
            patient.family_heart = payload.family_heart
        if payload.existing_conditions is not None:
            patient.existing_conditions = payload.existing_conditions
        if payload.medications is not None:
            patient.medications = payload.medications
        if payload.notes is not None:
            patient.notes = payload.notes

        patient.profile_completed = is_profile_complete(patient)

    if payload.consent_data_processing is not None:
        db.add(
            ConsentRecordDB(
                user_id=current_user.id,
                consent_type="data_processing",
                granted=payload.consent_data_processing,
                details="Updated in profile settings.",
            )
        )

    db.commit()
    db.refresh(current_user)
    record_audit(db, action="profile_update", resource_type="user", resource_id=str(current_user.id), user=current_user)
    return _user_payload(db, current_user)


@router.get("/audit-logs")
def get_audit_logs(current_user: UserDB = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(AuditLogDB)
    if current_user.role != "admin":
        query = query.filter(AuditLogDB.user_id == current_user.id)
    logs = query.order_by(AuditLogDB.created_at.desc()).limit(50).all()
    return [
        {
            "id": l.id,
            "action": l.action,
            "resource_type": l.resource_type,
            "resource_id": l.resource_id,
            "status_code": l.status_code,
            "details": l.details,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]
