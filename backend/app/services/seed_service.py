"""
Idempotent clinical directory & cohort seeder.
Safely ensures at least 12 verified doctors (with clinics & slots) and 52 synthetic
patients (with health records, predictions, and alerts) exist in the database
without modifying, overwriting, or deleting any existing records.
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
)
from app.services.patient_service import generate_next_patient_id
from app.utils.security import hash_password

SEEDED_DOCTORS = [
    ("Dr. Ananya Deshmukh", "ananya.deshmukh@medipredict.clinic", "Cardiologist", "MD, DM (Cardiology)", "MPMC-44102", 800.0, "Apollo MedHeart Clinic", "AB Road, Vijay Nagar", "Indore", "452010", 22.7533, 75.8937, "+91-731-4011201"),
    ("Dr. Rajeshwar Kulkarni", "rajeshwar.kulkarni@medipredict.clinic", "Diabetologist", "MD, Fellowship Diabetology", "MPMC-38914", 650.0, "Central Endocrine & Sugar Care", "MG Road, New Palasia", "Indore", "452001", 22.7244, 75.8839, "+91-731-4022302"),
    ("Dr. Meera Iyer", "meera.iyer@medipredict.clinic", "Endocrinologist", "MD, DM (Endocrinology)", "MCI-51209", 900.0, "Sahyadri Metabolic Centre", "Bhanwarkuan Main Road", "Indore", "452014", 22.6922, 75.8676, "+91-731-4033403"),
    ("Dr. Siddharth Malhotra", "siddharth.malhotra@medipredict.clinic", "Cardiologist", "MBBS, MD, FACC", "DMC-60118", 950.0, "Metro Heart & Vascular Clinic", "Arera Colony, E-4", "Bhopal", "462016", 23.2156, 77.4304, "+91-755-4044504"),
    ("Dr. Kavita Joshi", "kavita.joshi@medipredict.clinic", "General Physician", "MBBS, MD (Internal Medicine)", "MPMC-29415", 500.0, "Narmada Primary Care Clinic", "Geeta Bhawan Square", "Indore", "452001", 22.7177, 75.8898, "+91-731-4055605"),
    ("Dr. Arvind Narayanan", "arvind.narayanan@medipredict.clinic", "Cardiologist", "MD, DM (Cardiology)", "MMC-74521", 1100.0, "Bandra Cardiac Specialty", "Linking Road, Bandra West", "Mumbai", "400050", 19.0607, 72.8362, "+91-22-4066706"),
    ("Dr. Priya Venkataraman", "priya.venkat@medipredict.clinic", "Endocrinologist", "MD, DM (Endocrinology)", "KMC-81240", 850.0, "Indiranagar Endocrine Hub", "100 Feet Road, Indiranagar", "Bengaluru", "560038", 12.9784, 77.6408, "+91-80-4077807"),
    ("Dr.Harshvardhan Rathore", "harsh.rathore@medipredict.clinic", "Diabetologist", "MBBS, Dip. Diabetology", "RMC-33910", 600.0, "Pink City Diabetes Clinic", "MI Road, C-Scheme", "Jaipur", "302001", 26.9124, 75.7873, "+91-141-4088908"),
    ("Dr. Nidhi Chaturvedi", "nidhi.chaturvedi@medipredict.clinic", "General Physician", "MBBS, DNB (Family Medicine)", "DMC-68302", 550.0, "South Delhi Preventive Care", "Green Park Extension", "New Delhi", "110016", 28.5597, 77.2068, "+91-11-4099009"),
    ("Dr. Vivek Deshpande", "vivek.deshpande@medipredict.clinic", "Cardiologist", "MD, DM (Cardiology)", "MMC-59044", 850.0, "Deccan Heart Institute", "FC Road, Shivajinagar", "Pune", "411004", 18.5289, 73.8414, "+91-20-4100110"),
    ("Dr. Sunita Reddy", "sunita.reddy@medipredict.clinic", "Diabetologist", "MD (Medicine), PGDD", "TSMC-48219", 700.0, "Jubilee Metabolic Wellness", "Road No. 36, Jubilee Hills", "Hyderabad", "500033", 17.4326, 78.4071, "+91-40-4111211"),
    ("Dr. Kunal Shah", "kunal.shah@medipredict.clinic", "Endocrinologist", "MD, DM (Endocrinology)", "GMC-52781", 750.0, "Sabarmati Hormone & Sugar Care", "CG Road, Navrangpura", "Ahmedabad", "380009", 23.0300, 72.5590, "+91-79-4122312"),
]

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


def _format_doctor_name(raw: str) -> str:
    return raw.replace("Dr.", "Dr. ").replace("Dr.  ", "Dr. ").strip()


def _seed_doctors(db: Session, target_min: int = 12) -> list[DoctorDB]:
    current_count = db.query(DoctorDB).count()
    existing_docs = db.query(DoctorDB).all()
    if current_count >= target_min:
        return existing_docs

    shared_pw_hash = hash_password(secrets.token_urlsafe(24))
    today = datetime.now(timezone.utc).date()

    for idx, row in enumerate(SEEDED_DOCTORS):
        if db.query(DoctorDB).count() >= target_min:
            break
        raw_name, email, specialty, qual, reg_no, fee, clinic_name, addr, city, pin, lat, lng, phone = row
        full_name = _format_doctor_name(raw_name)
        if db.query(UserDB).filter(UserDB.email == email).first():
            continue

        clinic = db.query(ClinicDB).filter(ClinicDB.name == clinic_name, ClinicDB.city == city).first()
        if not clinic:
            clinic = ClinicDB(
                name=clinic_name,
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

        user = UserDB(
            email=email,
            full_name=full_name,
            hashed_password=shared_pw_hash,
            role="doctor",
            preferred_language="en",
            auth_provider="local",
            email_verified=True,
            is_active=True,
        )
        db.add(user)
        db.flush()

        doc = DoctorDB(
            user_id=user.id,
            clinic_id=clinic.id,
            full_name=full_name,
            specialty=specialty,
            qualifications=qual,
            registration_number=reg_no,
            credential_verified=True,
            consultation_fee=fee,
            bio=f"Senior {specialty} ({qual}) practicing at {clinic_name}, {city}.",
        )
        db.add(doc)
        db.flush()

        # Add 4 open availability slots across next 4 days
        slot_hours = [("10:00", "10:30"), ("11:00", "11:30"), ("16:00", "16:30"), ("17:30", "18:00")]
        for day_offset, (st, et) in enumerate(slot_hours, start=1):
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
        existing_docs.append(doc)

    db.commit()
    return db.query(DoctorDB).all()


def _seed_patients(db: Session, doctors: list[DoctorDB], target_min: int = 52):
    current_count = db.query(PatientDB).count()
    if current_count >= target_min:
        return

    needed = target_min - current_count
    shared_pw_hash = hash_password(secrets.token_urlsafe(24))
    seeded_doctors = [
        d for d in doctors
        if d.user_id and db.query(UserDB).filter(UserDB.id == d.user_id, UserDB.email.like("%@medipredict.clinic")).first()
    ]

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

        # Link synthetic patient records ONLY to seeded doctors via appointments (preserves user privacy/isolation)
        if seeded_doctors and i < 24:
            target_doc = seeded_doctors[i % len(seeded_doctors)]
            appt_date = (datetime.now(timezone.utc).date() + timedelta(days=1 + (i % 6))).strftime("%Y-%m-%d")
            db.add(
                AppointmentDB(
                    booking_ref=f"APT-SEED-{pid}-{i:02d}",
                    patient_id=pid,
                    user_id=user.id,
                    doctor_id=target_doc.id,
                    availability_id=None,
                    appointment_date=appt_date,
                    slot_time=f"{10 + (i % 6):02d}:00",
                    status="confirmed" if i % 2 == 0 else "booked",
                    reason="Preventive cardiometabolic follow-up",
                    share_reports_with_doctor=True,
                )
            )

    db.commit()


def ensure_clinical_directory_seeded():
    """Run idempotent doctor (>=12) and patient (>=52) seeding on startup."""
    if os.getenv("MEDIPREDICT_DISABLE_DIRECTORY_SEED", "").strip().lower() in ("1", "true", "yes"):
        return
    db = SessionLocal()
    try:
        doctors = _seed_doctors(db, target_min=12)
        _seed_patients(db, doctors, target_min=52)
        print(
            f"[DB] Clinical directory verified: "
            f"{db.query(DoctorDB).count()} doctors, {db.query(PatientDB).count()} patients."
        )
    except Exception as exc:
        db.rollback()
        print(f"[DB] Clinical directory seed skipped: {exc}")
    finally:
        db.close()
