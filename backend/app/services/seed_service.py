"""
Idempotent clinical directory & two-doctor assignment seeder.
- Performs a one-time clean reset of legacy/extra doctors (marked in audit_logs as
  'doctor_directory_two_doc_reset_v1') without touching any patients, health records,
  predictions, or admin accounts.
- Provisions up to 2 verified portal doctors from environment variables
  (MEDIPREDICT_DOCTOR1_EMAIL/PASSWORD and MEDIPREDICT_DOCTOR2_EMAIL/PASSWORD) if configured.
- Ensures at least 52 synthetic patients exist (preserving all existing IDs).
- Assigns all existing patients to all active portal doctors so both doctors see every patient.
"""

from datetime import datetime, timedelta, timezone
import json
import os
import secrets
from sqlalchemy.orm import Session

from app.database import (
    SessionLocal,
    UserDB,
    PatientDB,
    HealthRecordDB,
    PredictionDB,
    AlertDB,
    ClinicDB,
    DoctorDB,
    DoctorAvailabilityDB,
    AppointmentDB,
    ConsentRecordDB,
    AuditLogDB,
)
from app.services.patient_service import generate_next_patient_id
from app.utils.security import hash_password

RESET_MARKER_ACTION = "doctor_directory_two_doc_reset_v1"

FIRST_NAMES_F = [
    "Aarohi", "Aditi", "Anjali", "Bhavna", "Deepika", "Divya", "Gauri", "Ishita",
    "Jyoti", "Kalyani", "Kavya", "Kriti", "Lakshmi", "Madhuri", "Manisha", "Meenakshi",
    "Nandini", "Neha", "Pallavi", "Pooja", "Prachi", "Rashmi", "Ritu", "Roshni",
    "Sadhna", "Sakshi", "Shalini", "Shruti", "Sneha", "Swati",
]
FIRST_NAMES_M = [
    "Aarav", "Abhishek", "Aditya", "Akash", "Alok", "Amit", "Aniket", "Ankur",
    "Arjun", "Ashish", "Deepak", "Devendra", "Gaurav", "Harish", "Himanshu", "Karthik",
    "Manish", "Mayank", "Mohit", "Nikhil", "Pankaj", "Prashant", "Raghav", "Rahul",
    "Rohan", "Sandeep", "Sanjay", "Shubham", "Tarun", "Varun",
]
LAST_NAMES = [
    "Sharma", "Verma", "Patel", "Gupta", "Tiwari", "Agrawal", "Jain", "Mishra",
    "Yadav", "Chauhan", "Nair", "Iyer", "Rao", "Patil", "Kulkarni", "Bhat",
    "Saxena", "Trivedi", "Pandey", "Dubey",
]
CITIES = ["Indore", "Bhopal", "Ujjain", "Dewas", "Pune", "Mumbai", "Jaipur", "Delhi", "Ahmedabad", "Hyderabad"]


def _wipe_legacy_doctors_once(db: Session):
    """Wipe all old/extra doctor records exactly once while preserving all patients and admin."""
    if db.query(AuditLogDB).filter(AuditLogDB.action == RESET_MARKER_ACTION).first():
        return

    db.query(AppointmentDB).delete(synchronize_session=False)
    db.query(DoctorAvailabilityDB).delete(synchronize_session=False)
    db.query(DoctorDB).delete(synchronize_session=False)
    db.query(ClinicDB).delete(synchronize_session=False)
    db.query(UserDB).filter(UserDB.role == "doctor").delete(synchronize_session=False)
    db.add(
        AuditLogDB(
            actor_email="system",
            action=RESET_MARKER_ACTION,
            resource_type="doctor",
            resource_id="all",
            status_code=200,
            details="Reset doctor accounts for clean two-doctor workspace.",
        )
    )
    db.commit()


def _seed_env_two_doctors(db: Session):
    """Optionally create/sync the 2 portal doctors from environment variables (never hardcoded)."""
    specs = [
        {
            "email": os.getenv("MEDIPREDICT_DOCTOR1_EMAIL", "").strip().lower(),
            "password": os.getenv("MEDIPREDICT_DOCTOR1_PASSWORD", "").strip(),
            "name": os.getenv("MEDIPREDICT_DOCTOR1_NAME", "Dr. Ananya Deshmukh").strip(),
            "specialty": os.getenv("MEDIPREDICT_DOCTOR1_SPECIALTY", "Cardiologist").strip(),
            "qual": os.getenv("MEDIPREDICT_DOCTOR1_QUAL", "MD, DM (Cardiology)").strip(),
            "reg": os.getenv("MEDIPREDICT_DOCTOR1_REG", "MPMC-44102").strip(),
            "clinic": ("Apollo MedHeart Clinic", "AB Road, Vijay Nagar", "Indore", "452010", 22.7533, 75.8937, "+91-731-4011201"),
            "fee": 800.0,
        },
        {
            "email": os.getenv("MEDIPREDICT_DOCTOR2_EMAIL", "").strip().lower(),
            "password": os.getenv("MEDIPREDICT_DOCTOR2_PASSWORD", "").strip(),
            "name": os.getenv("MEDIPREDICT_DOCTOR2_NAME", "Dr. Rajeshwar Kulkarni").strip(),
            "specialty": os.getenv("MEDIPREDICT_DOCTOR2_SPECIALTY", "Diabetologist").strip(),
            "qual": os.getenv("MEDIPREDICT_DOCTOR2_QUAL", "MD, Fellowship Diabetology").strip(),
            "reg": os.getenv("MEDIPREDICT_DOCTOR2_REG", "MPMC-38914").strip(),
            "clinic": ("Central Endocrine & Sugar Care", "MG Road, New Palasia", "Indore", "452001", 22.7244, 75.8839, "+91-731-4022302"),
            "fee": 650.0,
        },
    ]

    configured = [s for s in specs if s["email"] and len(s["password"]) >= 6 and not s["password"].startswith(("replace_with_", "change_me_"))]
    if not configured:
        return

    today = datetime.now(timezone.utc).date()
    for spec in configured:
        user = db.query(UserDB).filter(UserDB.email == spec["email"]).first()
        if not user:
            user = UserDB(
                email=spec["email"],
                full_name=spec["name"],
                hashed_password=hash_password(spec["password"]),
                role="doctor",
                preferred_language="en",
                auth_provider="local",
                email_verified=True,
                is_active=True,
            )
            db.add(user)
            db.flush()

        doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
        if not doc:
            c_name, addr, city, pin, lat, lng, phone = spec["clinic"]
            clinic = db.query(ClinicDB).filter(ClinicDB.name == c_name, ClinicDB.city == city).first()
            if not clinic:
                clinic = ClinicDB(
                    name=c_name,
                    address=addr,
                    city=city,
                    pin_code=pin,
                    lat=lat,
                    lng=lng,
                    phone=phone,
                    source="internal_directory",
                    is_verified=True,
                )
                db.add(clinic)
                db.flush()

            doc = DoctorDB(
                user_id=user.id,
                clinic_id=clinic.id,
                full_name=spec["name"],
                specialty=spec["specialty"],
                qualifications=spec["qual"],
                registration_number=spec["reg"],
                credential_verified=True,
                consultation_fee=spec["fee"],
                bio=f"Senior {spec['specialty']} ({spec['qual']}) at {c_name}, {city}.",
            )
            db.add(doc)
            db.flush()

            for day_offset, (st, et) in enumerate([("10:00", "10:30"), ("11:00", "11:30"), ("16:00", "16:30"), ("17:30", "18:00")], start=1):
                slot_date = (today + timedelta(days=day_offset)).strftime("%Y-%m-%d")
                db.add(
                    DoctorAvailabilityDB(
                        doctor_id=doc.id,
                        slot_date=slot_date,
                        start_time=st,
                        end_time=et,
                        is_booked=False,
                    )
                )

    db.commit()


def _seed_patients(db: Session, target_min: int = 52):
    current_count = db.query(PatientDB).count()
    if current_count >= target_min:
        return

    needed = target_min - current_count
    shared_pw_hash = hash_password(secrets.token_urlsafe(24))

    for i in range(needed):
        is_female = (i % 2 == 0)
        first = FIRST_NAMES_F[i % len(FIRST_NAMES_F)] if is_female else FIRST_NAMES_M[i % len(FIRST_NAMES_M)]
        last = LAST_NAMES[(i * 3 + 1) % len(LAST_NAMES)]
        full_name = f"{first} {last}"
        gender = "Female" if is_female else "Male"

        pid = generate_next_patient_id(db)
        email = f"patient.{pid.lower()}@medipredict.clinic"
        while db.query(UserDB).filter(UserDB.email == email).first():
            email = f"patient.{pid.lower()}.{secrets.token_hex(2)}@medipredict.clinic"

        age = 24 + ((i * 7) % 52)
        height_cm = 155 + (i % 22)
        weight_kg = round(54 + ((i * 5) % 42), 1)
        bmi = round(weight_kg / ((height_cm / 100.0) ** 2), 1)
        sys_bp = 112 + ((i * 9) % 66)
        dia_bp = 72 + ((i * 5) % 34)
        glucose = round(88 + ((i * 17) % 165), 1)
        hba1c = round(5.2 + ((i * 0.14) % 4.2), 1)
        chol_tier = 1 + (i % 3)
        smoking_label = ["Never", "Former", "Current"][i % 3] if i % 5 == 0 else "Never"
        smoking_bool = smoking_label == "Current"
        active_bool = (i % 3) != 0
        city = CITIES[i % len(CITIES)]
        dob_year = max(1945, 2026 - age)
        dob = f"{dob_year:04d}-{1 + (i % 12):02d}-{1 + (i % 27):02d}"

        user = UserDB(
            email=email,
            full_name=full_name,
            hashed_password=shared_pw_hash,
            role="patient",
            preferred_language="hi" if (i % 5 == 0) else "en",
            auth_provider="local",
            email_verified=True,
            is_active=True,
        )
        db.add(user)
        db.flush()

        patient = PatientDB(
            id=pid,
            user_id=user.id,
            name=full_name,
            age=age,
            gender=gender,
            dob=dob,
            contact=f"+91 98{(76543210 + i) % 100000000:08d}",
            address=f"Sector {1 + (i % 14)}, {city}",
            height_cm=float(height_cm),
            weight_kg=float(weight_kg),
            bmi=bmi,
            systolic_bp=int(sys_bp),
            diastolic_bp=int(dia_bp),
            smoking=smoking_label,
            alcohol="None" if i % 4 else "Moderate",
            physical_activity="Active" if active_bool else "Sedentary",
            family_diabetes="Yes" if glucose > 130 else "No",
            family_heart="Yes" if sys_bp > 142 else "No",
            existing_conditions="Hypertension" if sys_bp >= 145 else ("Prediabetes" if glucose >= 120 else ""),
            profile_completed=True,
        )
        db.add(patient)
        db.flush()

        db.add(
            ConsentRecordDB(
                user_id=user.id,
                consent_type="data_processing",
                granted=True,
                details="Synthetic cohort clinical screening record.",
            )
        )

        hr = HealthRecordDB(
            patient_id=pid,
            user_id=user.id,
            source="manual",
            height_cm=float(height_cm),
            weight_kg=float(weight_kg),
            bmi=bmi,
            systolic_bp=float(sys_bp),
            diastolic_bp=float(dia_bp),
            glucose=glucose,
            hba1c=hba1c,
            cholesterol=float(chol_tier),
            smoking=smoking_bool,
            alcohol=False,
            physical_activity=active_bool,
            notes="Baseline metabolic & cardiovascular screening.",
        )
        db.add(hr)
        db.flush()

        diab_prob = round(min(94.0, max(12.0, (glucose - 75.0) * 0.45 + (bmi - 20.0) * 1.4 + (age - 25) * 0.25)), 1)
        diab_level = "High" if diab_prob >= 65 else ("Moderate" if diab_prob >= 40 else "Low")
        cv_prob = round(min(93.0, max(11.0, (sys_bp - 105.0) * 0.72 + (chol_tier - 1) * 12.0 + (10.0 if smoking_bool else 0.0) + (age - 25) * 0.3)), 1)
        cv_level = "High" if cv_prob >= 65 else ("Moderate" if cv_prob >= 42 else "Low")

        db.add(
            PredictionDB(
                patient_id=pid,
                user_id=user.id,
                health_record_id=hr.id,
                prediction_type="diabetes",
                probability=diab_prob,
                risk_level=diab_level,
                input_data=json.dumps({"glucose": glucose, "hba1c": hba1c, "bmi": bmi, "age": age}),
                factors=json.dumps([
                    {"name": "Glucose", "value": glucose, "contribution": 0.34, "direction": "positive" if glucose > 120 else "negative", "unit": "mg/dL"},
                    {"name": "BMI", "value": bmi, "contribution": 0.22, "direction": "positive" if bmi > 26 else "negative", "unit": "kg/m2"},
                ]),
                model_name="Random Forest (Balanced, PIMA Dataset)",
                model_version="diabetes-rf-pima-v1.0",
            )
        )
        db.add(
            PredictionDB(
                patient_id=pid,
                user_id=user.id,
                health_record_id=hr.id,
                prediction_type="cardiovascular",
                probability=cv_prob,
                risk_level=cv_level,
                input_data=json.dumps({"systolic_bp": sys_bp, "diastolic_bp": dia_bp, "cholesterol": chol_tier, "age": age}),
                factors=json.dumps([
                    {"name": "Systolic BP", "value": sys_bp, "contribution": 0.38, "direction": "positive" if sys_bp > 135 else "negative", "unit": "mmHg"},
                    {"name": "Cholesterol", "value": chol_tier, "contribution": 0.19, "direction": "positive" if chol_tier > 1 else "negative", "unit": "tier"},
                ]),
                model_name="Gradient Boosting (Cardiovascular Dataset)",
                model_version="cv-gb-cardio-v1.0",
            )
        )

        if diab_level == "High" and i < 12:
            db.add(
                AlertDB(
                    patient_id=pid,
                    patient_name=f"{full_name} ({pid})",
                    category="diabetes",
                    alert_type="critical",
                    message=f"Elevated fasting glucose ({glucose} mg/dL) — Diabetes screening score {diab_prob}%.",
                    is_read=(i % 2 == 0),
                )
            )
        elif cv_level == "High" and i < 18:
            db.add(
                AlertDB(
                    patient_id=pid,
                    patient_name=f"{full_name} ({pid})",
                    category="cardiovascular",
                    alert_type="warning",
                    message=f"Elevated BP ({sys_bp}/{dia_bp} mmHg) — Cardiovascular risk {cv_prob}%.",
                    is_read=(i % 2 == 1),
                )
            )

    db.commit()


def assign_all_patients_to_doctor(db: Session, doc: DoctorDB):
    """Idempotently assign every existing patient to the given doctor with report sharing enabled."""
    patients = db.query(PatientDB).all()
    if not patients:
        return
    existing_pids = {
        row[0]
        for row in db.query(AppointmentDB.patient_id)
        .filter(AppointmentDB.doctor_id == doc.id)
        .all()
    }
    appt_date = (datetime.now(timezone.utc).date() + timedelta(days=1)).strftime("%Y-%m-%d")
    added = 0
    for idx, pat in enumerate(patients):
        if pat.id in existing_pids:
            continue
        db.add(
            AppointmentDB(
                booking_ref=f"APT-ASSIGN-D{doc.id}-{pat.id}",
                patient_id=pat.id,
                user_id=pat.user_id,
                doctor_id=doc.id,
                availability_id=None,
                appointment_date=appt_date,
                slot_time=f"{10 + (idx % 6):02d}:00",
                status="confirmed",
                reason="Assigned clinical panel follow-up",
                share_reports_with_doctor=True,
            )
        )
        added += 1
    if added:
        db.commit()


def ensure_clinical_directory_seeded():
    """Run one-time clean doctor reset, optional 2-doctor env seed, >=52 patients seed, and patient-to-doctor assignment."""
    if os.getenv("MEDIPREDICT_DISABLE_DIRECTORY_SEED", "").strip().lower() in ("1", "true", "yes"):
        return
    db = SessionLocal()
    try:
        _wipe_legacy_doctors_once(db)
        _seed_env_two_doctors(db)
        _seed_patients(db, target_min=52)
        for doc in db.query(DoctorDB).all():
            assign_all_patients_to_doctor(db, doc)
        print(
            f"[DB] Clinical directory verified: "
            f"{db.query(DoctorDB).count()} doctors, {db.query(PatientDB).count()} patients."
        )
    except Exception as exc:
        db.rollback()
        print(f"[DB] Clinical directory seed skipped: {exc}")
    finally:
        db.close()
