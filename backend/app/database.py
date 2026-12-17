"""
Database layer — SQLAlchemy ORM with environment-based DATABASE_URL.
Supports SQLite locally and Neon PostgreSQL in production without code changes.
"""

from sqlalchemy import (
    create_engine,
    Column,
    String,
    Integer,
    Float,
    Boolean,
    DateTime,
    Text,
    ForeignKey,
    Index,
    inspect,
    text,
)
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime, timezone
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./medipredict.db").strip()
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

is_sqlite = DATABASE_URL.startswith("sqlite")
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if is_sqlite else {},
    pool_pre_ping=not is_sqlite,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def _utcnow():
    return datetime.now(timezone.utc)


# ── Users & Auth ──────────────────────────────────────────────────────────────

class UserDB(Base):
    __tablename__ = "users"

    id              = Column(Integer, primary_key=True, autoincrement=True)
    email           = Column(String(255), unique=True, nullable=False, index=True)
    full_name       = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role               = Column(String(32), nullable=False, default="patient")  # patient | doctor | admin
    preferred_language = Column(String(8), nullable=False, default="en")
    auth_provider      = Column(String(32), nullable=False, default="local")
    google_sub         = Column(String(255), unique=True, nullable=True, index=True)
    email_verified     = Column(Boolean, default=False, nullable=False)
    is_active          = Column(Boolean, default=True, nullable=False)
    created_at      = Column(DateTime, default=_utcnow, nullable=False)


# ── Patients & Health Records ─────────────────────────────────────────────────

class PatientDB(Base):
    __tablename__ = "patients"

    id                  = Column(String, primary_key=True, index=True)
    user_id             = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, unique=True, index=True)
    name                = Column(String, nullable=False)
    age                 = Column(Integer, nullable=False)
    gender              = Column(String, nullable=False)
    height_cm           = Column(Float, nullable=True)
    weight_kg           = Column(Float, nullable=True)
    bmi                 = Column(Float, nullable=True)
    systolic_bp         = Column(Integer, nullable=True)
    diastolic_bp        = Column(Integer, nullable=True)
    smoking             = Column(String, default="Never")
    alcohol             = Column(String, default="None")
    physical_activity   = Column(String, default="Moderate")
    family_diabetes     = Column(String, default="Unknown")
    family_heart        = Column(String, default="Unknown")
    existing_conditions = Column(Text, default="")
    medications         = Column(Text, default="")
    notes               = Column(Text, default="")
    contact             = Column(String, nullable=True)
    dob                 = Column(String, nullable=True)
    address             = Column(Text, default="")
    profile_completed   = Column(Boolean, default=False, nullable=False)
    registered_at       = Column(DateTime, default=_utcnow)


class HealthRecordDB(Base):
    __tablename__ = "health_records"

    id                = Column(Integer, primary_key=True, autoincrement=True)
    patient_id        = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id           = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    source            = Column(String(32), default="manual", nullable=False)  # manual | ocr_confirmed
    height_cm         = Column(Float, nullable=True)
    weight_kg         = Column(Float, nullable=True)
    bmi               = Column(Float, nullable=True)
    systolic_bp       = Column(Float, nullable=True)
    diastolic_bp      = Column(Float, nullable=True)
    glucose           = Column(Float, nullable=True)
    hba1c             = Column(Float, nullable=True)
    insulin           = Column(Float, nullable=True)
    skin_thickness    = Column(Float, nullable=True)
    cholesterol       = Column(Float, nullable=True)
    pregnancies       = Column(Float, nullable=True)
    dpf               = Column(Float, nullable=True)
    smoking           = Column(Boolean, nullable=True)
    alcohol           = Column(Boolean, nullable=True)
    physical_activity = Column(Boolean, nullable=True)
    notes             = Column(Text, default="")
    recorded_at       = Column(DateTime, default=_utcnow, nullable=False, index=True)


# ── Predictions & Explainable AI ──────────────────────────────────────────────

class PredictionDB(Base):
    __tablename__ = "predictions"

    id               = Column(Integer, primary_key=True, autoincrement=True)
    patient_id       = Column(String, nullable=False, index=True)
    user_id          = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    health_record_id = Column(Integer, ForeignKey("health_records.id", ondelete="SET NULL"), nullable=True)
    prediction_type  = Column(String, nullable=False)   # 'diabetes' | 'cardiovascular'
    probability      = Column(Float, nullable=False)
    risk_level       = Column(String, nullable=False)   # 'Low' | 'Moderate' | 'High'
    input_data       = Column(Text, nullable=True)      # JSON
    factors          = Column(Text, nullable=True)      # JSON
    model_name       = Column(String, nullable=True)
    model_version    = Column(String(64), nullable=True)
    disclaimer       = Column(Text, nullable=True)
    created_at       = Column(DateTime, default=_utcnow)


class PredictionExplanationDB(Base):
    __tablename__ = "prediction_explanations"

    id              = Column(Integer, primary_key=True, autoincrement=True)
    prediction_id   = Column(Integer, ForeignKey("predictions.id", ondelete="CASCADE"), nullable=False, index=True)
    explainer_type  = Column(String(64), nullable=False)  # shap_tree | shap_linear | rule_fallback
    base_value      = Column(Float, nullable=True)
    shap_values_json= Column(Text, nullable=False)
    summary_text    = Column(Text, nullable=False)
    model_version   = Column(String(64), nullable=True)
    created_at      = Column(DateTime, default=_utcnow, nullable=False)


# ── Future Forecast Scenarios ─────────────────────────────────────────────────

class ForecastScenarioDB(Base):
    __tablename__ = "forecast_scenarios"

    id                 = Column(Integer, primary_key=True, autoincrement=True)
    patient_id         = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id            = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    horizon_months     = Column(Integer, nullable=False)  # 3 | 6 | 12
    scenario_name      = Column(String(128), nullable=False)
    assumptions_json   = Column(Text, nullable=False)
    diabetes_baseline  = Column(Float, nullable=True)
    diabetes_simulated = Column(Float, nullable=True)
    cv_baseline        = Column(Float, nullable=True)
    cv_simulated       = Column(Float, nullable=True)
    is_illustrative    = Column(Boolean, default=True, nullable=False)
    created_at         = Column(DateTime, default=_utcnow, nullable=False)


# ── Medical Reports & OCR Extraction ──────────────────────────────────────────

class MedicalReportDB(Base):
    __tablename__ = "medical_reports"

    id                = Column(Integer, primary_key=True, autoincrement=True)
    patient_id        = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id           = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_path       = Column(String(512), nullable=False)
    mime_type         = Column(String(128), nullable=False)
    file_size_bytes   = Column(Integer, nullable=False)
    raw_text          = Column(Text, nullable=True)
    extraction_status = Column(String(32), default="pending_review", nullable=False)  # pending_review | confirmed | failed
    confirmed_at      = Column(DateTime, nullable=True)
    created_at        = Column(DateTime, default=_utcnow, nullable=False)


class ExtractedMedicalValueDB(Base):
    __tablename__ = "extracted_medical_values"

    id                = Column(Integer, primary_key=True, autoincrement=True)
    report_id         = Column(Integer, ForeignKey("medical_reports.id", ondelete="CASCADE"), nullable=False, index=True)
    parameter_name    = Column(String(128), nullable=False)
    extracted_value   = Column(String(128), nullable=True)
    unit              = Column(String(64), nullable=True)
    confidence        = Column(Float, nullable=True)
    reference_range   = Column(String(128), nullable=True)
    status            = Column(String(32), default="extracted", nullable=False)  # extracted | edited | missing | confirmed
    confirmed_by_user = Column(Boolean, default=False, nullable=False)
    updated_at        = Column(DateTime, default=_utcnow, onupdate=_utcnow, nullable=False)


# ── Clinics, Doctors, Availability & Appointments ─────────────────────────────

class ClinicDB(Base):
    __tablename__ = "clinics"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    name        = Column(String(255), nullable=False)
    address     = Column(Text, nullable=False)
    city        = Column(String(128), nullable=False, index=True)
    pin_code    = Column(String(32), nullable=True)
    lat         = Column(Float, nullable=True)
    lng         = Column(Float, nullable=True)
    phone       = Column(String(64), nullable=True)
    website     = Column(String(255), nullable=True)
    source      = Column(String(64), default="internal_directory", nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)


class DoctorDB(Base):
    __tablename__ = "doctors"

    id                   = Column(Integer, primary_key=True, autoincrement=True)
    user_id              = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    clinic_id            = Column(Integer, ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True, index=True)
    full_name            = Column(String(255), nullable=False)
    specialty            = Column(String(128), nullable=False, index=True)
    qualifications       = Column(String(255), nullable=True)
    registration_number  = Column(String(128), nullable=True)
    credential_verified  = Column(Boolean, default=False, nullable=False)
    consultation_fee     = Column(Float, nullable=True)
    bio                  = Column(Text, default="")
    created_at           = Column(DateTime, default=_utcnow, nullable=False)


class DoctorAvailabilityDB(Base):
    __tablename__ = "doctor_availability"
    __table_args__ = (
        Index("ix_doctor_slot", "doctor_id", "slot_date", "start_time", unique=True),
    )

    id         = Column(Integer, primary_key=True, autoincrement=True)
    doctor_id  = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    slot_date  = Column(String(16), nullable=False, index=True)  # YYYY-MM-DD
    start_time = Column(String(16), nullable=False)              # HH:MM
    end_time   = Column(String(16), nullable=False)              # HH:MM
    is_booked  = Column(Boolean, default=False, nullable=False)


class AppointmentDB(Base):
    __tablename__ = "appointments"

    id                        = Column(Integer, primary_key=True, autoincrement=True)
    booking_ref               = Column(String(64), unique=True, nullable=False, index=True)
    patient_id                = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id                   = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    doctor_id                 = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    availability_id           = Column(Integer, ForeignKey("doctor_availability.id", ondelete="SET NULL"), unique=True, nullable=True)
    appointment_date          = Column(String(16), nullable=False)
    slot_time                 = Column(String(16), nullable=False)
    status                    = Column(String(32), default="booked", nullable=False)  # booked | rescheduled | cancelled | completed
    reason                    = Column(Text, default="")
    share_reports_with_doctor = Column(Boolean, default=False, nullable=False)
    created_at                = Column(DateTime, default=_utcnow, nullable=False)
    updated_at                = Column(DateTime, default=_utcnow, onupdate=_utcnow, nullable=False)


# ── Alerts, Consent & Audit Logs ──────────────────────────────────────────────

class AlertDB(Base):
    __tablename__ = "alerts"

    id           = Column(Integer, primary_key=True, autoincrement=True)
    patient_id   = Column(String, nullable=False)
    patient_name = Column(String, nullable=False)
    category     = Column(String, nullable=False)   # diabetes|cardiovascular|followup|parameters
    alert_type   = Column(String, nullable=False)   # critical|warning|info
    message      = Column(Text, nullable=False)
    is_read      = Column(Boolean, default=False)
    created_at   = Column(DateTime, default=_utcnow)


class ConsentRecordDB(Base):
    __tablename__ = "consent_records"

    id           = Column(Integer, primary_key=True, autoincrement=True)
    user_id      = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_type = Column(String(64), nullable=False)  # data_processing | share_with_doctor | location_search
    granted      = Column(Boolean, nullable=False)
    details      = Column(Text, default="")
    recorded_at  = Column(DateTime, default=_utcnow, nullable=False)


class AuditLogDB(Base):
    __tablename__ = "audit_logs"

    id            = Column(Integer, primary_key=True, autoincrement=True)
    user_id       = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_email   = Column(String(255), nullable=True)
    action        = Column(String(128), nullable=False, index=True)
    resource_type = Column(String(64), nullable=False)
    resource_id   = Column(String(128), nullable=True)
    status_code   = Column(Integer, default=200, nullable=False)
    details       = Column(Text, default="")
    created_at    = Column(DateTime, default=_utcnow, nullable=False, index=True)


# ── Helpers ───────────────────────────────────────────────────────────────────

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _safe_schema_migrations():
    """
    Safely add any missing columns/indexes on pre-existing SQLite or PostgreSQL (Neon)
    databases without dropping, truncating, or altering existing patient/user records.
    """
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    additive_pg = {
        "users": [
            ("email", "VARCHAR(255)"),
            ("hashed_password", "VARCHAR(255)"),
            ("preferred_language", "VARCHAR(8) DEFAULT 'en' NOT NULL"),
            ("auth_provider", "VARCHAR(32) DEFAULT 'local' NOT NULL"),
            ("google_sub", "VARCHAR(255)"),
            ("email_verified", "BOOLEAN DEFAULT FALSE NOT NULL"),
            ("is_active", "BOOLEAN DEFAULT TRUE NOT NULL"),
            ("created_at", "TIMESTAMP WITH TIME ZONE"),
        ],
        "patients": [
            ("user_id", "INTEGER"),
            ("height_cm", "DOUBLE PRECISION"),
            ("weight_kg", "DOUBLE PRECISION"),
            ("bmi", "DOUBLE PRECISION"),
            ("systolic_bp", "INTEGER"),
            ("diastolic_bp", "INTEGER"),
            ("smoking", "VARCHAR DEFAULT 'Never'"),
            ("alcohol", "VARCHAR DEFAULT 'None'"),
            ("physical_activity", "VARCHAR DEFAULT 'Moderate'"),
            ("family_diabetes", "VARCHAR DEFAULT 'Unknown'"),
            ("family_heart", "VARCHAR DEFAULT 'Unknown'"),
            ("existing_conditions", "TEXT DEFAULT ''"),
            ("medications", "TEXT DEFAULT ''"),
            ("notes", "TEXT DEFAULT ''"),
            ("contact", "VARCHAR"),
            ("dob", "VARCHAR"),
            ("address", "TEXT DEFAULT ''"),
            ("profile_completed", "BOOLEAN DEFAULT FALSE NOT NULL"),
            ("registered_at", "TIMESTAMP WITH TIME ZONE"),
        ],
        "predictions": [
            ("user_id", "INTEGER"),
            ("health_record_id", "INTEGER"),
            ("input_data", "TEXT"),
            ("factors", "TEXT"),
            ("model_name", "VARCHAR"),
            ("model_version", "VARCHAR(64)"),
            ("disclaimer", "TEXT"),
            ("created_at", "TIMESTAMP WITH TIME ZONE"),
        ],
        "audit_logs": [
            ("user_id", "INTEGER"),
            ("actor_email", "VARCHAR(255)"),
            ("resource_id", "VARCHAR(128)"),
            ("status_code", "INTEGER DEFAULT 200 NOT NULL"),
            ("details", "TEXT DEFAULT ''"),
            ("created_at", "TIMESTAMP WITH TIME ZONE"),
        ],
    }

    additive_sqlite = {
        "users": [
            ("email", "VARCHAR"),
            ("hashed_password", "VARCHAR"),
            ("preferred_language", "VARCHAR DEFAULT 'en' NOT NULL"),
            ("auth_provider", "VARCHAR DEFAULT 'local' NOT NULL"),
            ("google_sub", "VARCHAR"),
            ("email_verified", "BOOLEAN DEFAULT 0 NOT NULL"),
            ("is_active", "BOOLEAN DEFAULT 1 NOT NULL"),
            ("created_at", "DATETIME"),
        ],
        "patients": [
            ("user_id", "INTEGER"),
            ("height_cm", "FLOAT"),
            ("weight_kg", "FLOAT"),
            ("bmi", "FLOAT"),
            ("systolic_bp", "INTEGER"),
            ("diastolic_bp", "INTEGER"),
            ("smoking", "VARCHAR DEFAULT 'Never'"),
            ("alcohol", "VARCHAR DEFAULT 'None'"),
            ("physical_activity", "VARCHAR DEFAULT 'Moderate'"),
            ("family_diabetes", "VARCHAR DEFAULT 'Unknown'"),
            ("family_heart", "VARCHAR DEFAULT 'Unknown'"),
            ("existing_conditions", "TEXT DEFAULT ''"),
            ("medications", "TEXT DEFAULT ''"),
            ("notes", "TEXT DEFAULT ''"),
            ("contact", "VARCHAR"),
            ("dob", "VARCHAR"),
            ("address", "TEXT DEFAULT ''"),
            ("profile_completed", "BOOLEAN DEFAULT 0 NOT NULL"),
            ("registered_at", "DATETIME"),
        ],
        "predictions": [
            ("user_id", "INTEGER"),
            ("health_record_id", "INTEGER"),
            ("input_data", "TEXT"),
            ("factors", "TEXT"),
            ("model_name", "VARCHAR"),
            ("model_version", "VARCHAR"),
            ("disclaimer", "TEXT"),
            ("created_at", "DATETIME"),
        ],
        "audit_logs": [
            ("user_id", "INTEGER"),
            ("actor_email", "VARCHAR"),
            ("resource_id", "VARCHAR"),
            ("status_code", "INTEGER DEFAULT 200 NOT NULL"),
            ("details", "TEXT DEFAULT ''"),
            ("created_at", "DATETIME"),
        ],
    }

    target_cols = additive_sqlite if is_sqlite else additive_pg

    with engine.begin() as conn:
        for table_name, cols in target_cols.items():
            if table_name not in existing_tables:
                continue
            current = {c["name"] for c in inspector.get_columns(table_name)}
            for col_name, col_type in cols:
                if col_name not in current:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}"))

        if "users" in existing_tables:
            user_cols = {c["name"] for c in inspector.get_columns("users")}
            if "username" in user_cols:
                conn.execute(text("UPDATE users SET email = COALESCE(email, username) WHERE email IS NULL"))
                if not is_sqlite:
                    conn.execute(text("ALTER TABLE users ALTER COLUMN username DROP NOT NULL"))
            if "password_hash" in user_cols:
                conn.execute(text("UPDATE users SET hashed_password = COALESCE(hashed_password, password_hash) WHERE hashed_password IS NULL"))
                if not is_sqlite:
                    conn.execute(text("ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL"))
            if "patient_id" in user_cols and "patients" in existing_tables:
                if is_sqlite:
                    conn.execute(text(
                        "UPDATE patients SET user_id = (SELECT u.id FROM users u WHERE u.patient_id = patients.id LIMIT 1) "
                        "WHERE user_id IS NULL AND EXISTS (SELECT 1 FROM users u WHERE u.patient_id = patients.id)"
                    ))
                else:
                    conn.execute(text(
                        "UPDATE patients SET user_id = u.id FROM users u "
                        "WHERE u.patient_id = patients.id AND patients.user_id IS NULL"
                    ))
            conn.execute(text("UPDATE users SET role = LOWER(role) WHERE role IN ('Patient', 'Doctor', 'Admin')"))
            if not is_sqlite:
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON users(email)"))
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users(google_sub)"))
            else:
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users(google_sub)"))

        if "audit_logs" in existing_tables and not is_sqlite:
            audit_cols = {c["name"] for c in inspector.get_columns("audit_logs")}
            if "actor_username" in audit_cols:
                conn.execute(text("ALTER TABLE audit_logs ALTER COLUMN actor_username DROP NOT NULL"))
            if "actor_role" in audit_cols:
                conn.execute(text("ALTER TABLE audit_logs ALTER COLUMN actor_role DROP NOT NULL"))


def init_db():
    Base.metadata.create_all(bind=engine)
    _safe_schema_migrations()
    print(f"[DB] Tables created / safely verified ({'SQLite' if is_sqlite else 'PostgreSQL'}).")


def seed_demo_data():
    """Insert initial showcase patients and alerts only if the DB is empty."""
    db = SessionLocal()
    try:
        if db.query(PatientDB).count() == 0:
            demo_patients = [
                PatientDB(id="P001", name="Riya Sharma",    age=54, gender="Female", height_cm=158, weight_kg=73.4, bmi=29.4, systolic_bp=138, diastolic_bp=88, smoking="Never",  family_diabetes="Yes", family_heart="No"),
                PatientDB(id="P002", name="Arjun Mehta",    age=62, gender="Male",   height_cm=172, weight_kg=92.3, bmi=31.2, systolic_bp=152, diastolic_bp=94, smoking="Former", family_diabetes="No",  family_heart="Yes"),
                PatientDB(id="P003", name="Priya Patel",    age=45, gender="Female", height_cm=162, weight_kg=60.7, bmi=23.1, systolic_bp=118, diastolic_bp=76, smoking="Never",  family_diabetes="No",  family_heart="No"),
                PatientDB(id="P004", name="Vikram Singh",   age=58, gender="Male",   height_cm=170, weight_kg=97.6, bmi=33.8, systolic_bp=172, diastolic_bp=102,smoking="Current",family_diabetes="Yes", family_heart="Yes"),
                PatientDB(id="P005", name="Anjali Nair",    age=39, gender="Female", height_cm=165, weight_kg=61.3, bmi=22.5, systolic_bp=112, diastolic_bp=72, smoking="Never",  family_diabetes="No",  family_heart="No"),
                PatientDB(id="P006", name="Rahul Verma",    age=67, gender="Male",   height_cm=168, weight_kg=99.1, bmi=35.1, systolic_bp=185, diastolic_bp=108,smoking="Current",family_diabetes="Yes", family_heart="Yes"),
                PatientDB(id="P007", name="Meena Krishnan", age=51, gender="Female", height_cm=160, weight_kg=71.5, bmi=27.9, systolic_bp=132, diastolic_bp=84, smoking="Never",  family_diabetes="Yes", family_heart="No"),
                PatientDB(id="P008", name="Suresh Kumar",   age=73, gender="Male",   height_cm=165, weight_kg=83.4, bmi=30.6, systolic_bp=162, diastolic_bp=98, smoking="Former", family_diabetes="Yes", family_heart="Yes"),
            ]
            db.add_all(demo_patients)

            demo_alerts = [
                AlertDB(patient_id="P006", patient_name="Rahul Verma (P006)",    category="diabetes",       alert_type="critical", message="Glucose level critically high: 285 mg/dL. Immediate assessment required."),
                AlertDB(patient_id="P004", patient_name="Vikram Singh (P004)",   category="cardiovascular", alert_type="critical", message="Systolic BP: 185 mmHg. Cardiovascular risk: 92%. Urgent follow-up needed."),
                AlertDB(patient_id="P001", patient_name="Riya Sharma (P001)",    category="diabetes",       alert_type="warning",  message="Diabetes risk elevated at 78%. Schedule nutritional counselling."),
                AlertDB(patient_id="P002", patient_name="Arjun Mehta (P002)",    category="followup",       alert_type="warning",  message="Lipid panel overdue by 14 days. CV risk moderate-high.", is_read=True),
                AlertDB(patient_id="P007", patient_name="Meena Krishnan (P007)", category="cardiovascular", alert_type="info",     message="Moderate cardiovascular risk detected. Lifestyle intervention recommended.", is_read=True),
            ]
            db.add_all(demo_alerts)
            db.commit()
            print("[DB] Demo data seeded.")
    except Exception as e:
        db.rollback()
        print(f"[DB] Seed skipped: {e}")
    finally:
        db.close()


def seed_admin_from_env():
    """
    Optionally bootstrap an admin user from environment variables
    (MEDIPREDICT_ADMIN_EMAIL + MEDIPREDICT_ADMIN_PASSWORD, or legacy SEED_ADMIN_USERNAME + SEED_ADMIN_PASSWORD).
    Never uses hardcoded default credentials or unresolved placeholder strings.
    """
    import os
    from app.utils.security import hash_password

    email = (os.getenv("MEDIPREDICT_ADMIN_EMAIL") or os.getenv("SEED_ADMIN_USERNAME") or "").strip().lower()
    password = (os.getenv("MEDIPREDICT_ADMIN_PASSWORD") or os.getenv("SEED_ADMIN_PASSWORD") or "").strip()
    if not email or len(password) < 8 or password.startswith(("replace_with_", "change_me_")):
        return

    db = SessionLocal()
    try:
        existing = db.query(UserDB).filter(UserDB.email == email).first()
        if existing:
            return
        admin_user = UserDB(
            email=email,
            hashed_password=hash_password(password),
            full_name=os.getenv("MEDIPREDICT_ADMIN_NAME", "MediPredict Administrator").strip(),
            role="admin",
            is_active=True,
        )
        db.add(admin_user)
        db.commit()
        print(f"[DB] Environment-configured admin ready: {email}")
    except Exception as e:
        db.rollback()
        print(f"[DB] Admin seed skipped: {e}")
    finally:
        db.close()
