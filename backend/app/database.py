"""
Database layer — SQLAlchemy with SQLite (or PostgreSQL via DATABASE_URL).
Includes safe additive migrations that preserve existing patient records,
foreign-key relationships, indexes, and opt-in DEMO_MODE seeding.
"""

from datetime import datetime, timezone
import os
import re
from dotenv import load_dotenv
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    create_engine,
    event,
    text,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

load_dotenv()

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "medipredict.db").replace("\\", "/")
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DEFAULT_DB_PATH}").strip()
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

is_sqlite = DATABASE_URL.startswith("sqlite")
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if is_sqlite else {},
    pool_pre_ping=not is_sqlite,
    **({} if is_sqlite else {"pool_recycle": 300}),
)

if is_sqlite:
    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_connection, connection_record):  # noqa: ARG001
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ── ORM Models ────────────────────────────────────────────────────────────────


class UserDB(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(64), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    role = Column(String(20), nullable=False, default="Patient")  # Patient | Doctor | Admin
    patient_id = Column(String, nullable=True, index=True)
    preferred_language = Column(String(10), nullable=False, default="en")
    password_hash = Column(String(256), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class PatientDB(Base):
    __tablename__ = "patients"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    age = Column(Integer, nullable=False)
    gender = Column(String, nullable=False)
    height_cm = Column(Float, nullable=True)
    weight_kg = Column(Float, nullable=True)
    bmi = Column(Float, nullable=True)
    systolic_bp = Column(Integer, nullable=True)
    diastolic_bp = Column(Integer, nullable=True)
    smoking = Column(String, default="Never")
    alcohol = Column(String, default="None")
    physical_activity = Column(String, default="Moderate")
    family_diabetes = Column(String, default="Unknown")
    family_heart = Column(String, default="Unknown")
    existing_conditions = Column(Text, default="")
    medications = Column(Text, default="")
    notes = Column(Text, default="")
    contact = Column(String, nullable=True)
    dob = Column(String, nullable=True)
    data_completeness = Column(Float, nullable=True)
    quality_warnings = Column(Text, nullable=True)
    created_by = Column(String, nullable=True)
    registered_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    predictions = relationship("PredictionDB", back_populates="patient", cascade="all, delete-orphan")
    alerts = relationship("AlertDB", back_populates="patient", cascade="all, delete-orphan")
    follow_ups = relationship("FollowUpDB", back_populates="patient", cascade="all, delete-orphan")
    health_measurements = relationship("HealthMeasurementDB", back_populates="patient", cascade="all, delete-orphan")
    health_reminders = relationship("HealthReminderDB", back_populates="patient", cascade="all, delete-orphan")


class PredictionDB(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=True, index=True)
    prediction_type = Column(String, nullable=False, index=True)  # 'diabetes' | 'cardiovascular'
    probability = Column(Float, nullable=False)
    risk_level = Column(String, nullable=False)  # 'Low' | 'Moderate' | 'High'
    input_data = Column(Text, nullable=True)
    factors = Column(Text, nullable=True)
    recommendations = Column(Text, nullable=True)
    model_name = Column(String, nullable=True)
    model_version = Column(String, nullable=True)
    shap_available = Column(Boolean, default=False)
    shap_baseline = Column(Float, nullable=True)
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    patient = relationship("PatientDB", back_populates="predictions")


class AlertDB(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_name = Column(String, nullable=False)
    category = Column(String, nullable=False, index=True)  # diabetes|cardiovascular|followup|parameters
    alert_type = Column(String, nullable=False, index=True)  # critical|warning|info
    message = Column(Text, nullable=False)
    alert_key = Column(String, nullable=True, index=True)
    source_prediction_id = Column(Integer, nullable=True)
    is_read = Column(Boolean, default=False, index=True)
    resolved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    patient = relationship("PatientDB", back_populates="alerts")


class FollowUpDB(Base):
    __tablename__ = "follow_ups"

    id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_name = Column(String, nullable=False)
    title = Column(String, nullable=False)
    due_date = Column(String, nullable=False)
    priority = Column(String, default="Moderate")  # Urgent|High|Moderate|Routine
    status = Column(String, default="Pending")  # Pending|Scheduled|Completed
    notes = Column(Text, default="")
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("PatientDB", back_populates="follow_ups")


class AuditLogDB(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    actor_username = Column(String, nullable=False, index=True)
    actor_role = Column(String, nullable=False)
    action = Column(String, nullable=False, index=True)
    resource_type = Column(String, nullable=False)
    resource_id = Column(String, nullable=True)
    details = Column(Text, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)


class HealthMeasurementDB(Base):
    __tablename__ = "health_measurements"

    id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    blood_sugar = Column(Float, nullable=True)  # mg/dL
    sugar_context = Column(String, nullable=True)  # 'fasting' | 'random' | 'post_meal'
    systolic_bp = Column(Integer, nullable=True)  # mmHg
    diastolic_bp = Column(Integer, nullable=True)  # mmHg
    weight_kg = Column(Float, nullable=True)
    height_cm = Column(Float, nullable=True)
    bmi = Column(Float, nullable=True)
    notes = Column(Text, default="")
    measured_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("PatientDB", back_populates="health_measurements")


class HealthReminderDB(Base):
    __tablename__ = "health_reminders"

    id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    reminder_type = Column(String, nullable=False, index=True)  # 'checkup' | 'blood_pressure' | 'blood_sugar' | 'follow_up'
    due_date = Column(String, nullable=False)
    due_time = Column(String, nullable=True)
    frequency = Column(String, default="once")  # 'once' | 'daily' | 'weekly' | 'monthly'
    notes = Column(Text, default="")
    is_completed = Column(Boolean, default=False, index=True)
    completed_at = Column(DateTime, nullable=True)
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("PatientDB", back_populates="health_reminders")


Index("ix_predictions_patient_type_created", PredictionDB.patient_id, PredictionDB.prediction_type, PredictionDB.created_at)


# ── Helpers & Safe Migrations ─────────────────────────────────────────────────


def next_patient_id(db) -> str:
    """Return the next sequential P### identifier safely."""
    ids = [r[0] for r in db.query(PatientDB.id).all()]
    max_num = 0
    for pid in ids:
        m = re.search(r"(\d+)$", pid or "")
        if m:
            max_num = max(max_num, int(m.group(1)))
    candidate = f"P{max_num + 1:03d}"
    while db.query(PatientDB).filter(PatientDB.id == candidate).first():
        max_num += 1
        candidate = f"P{max_num + 1:03d}"
    return candidate


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _safe_sqlite_migrations():
    """Add new columns to existing tables without dropping or altering existing rows."""
    if not is_sqlite:
        return

    additive_columns = {
        "users": [
            ("patient_id", "VARCHAR"),
            ("preferred_language", "VARCHAR DEFAULT 'en'"),
        ],
        "patients": [
            ("data_completeness", "FLOAT"),
            ("quality_warnings", "TEXT"),
            ("created_by", "VARCHAR"),
            ("updated_at", "DATETIME"),
        ],
        "predictions": [
            ("recommendations", "TEXT"),
            ("model_version", "VARCHAR"),
            ("shap_available", "BOOLEAN DEFAULT 0"),
            ("shap_baseline", "FLOAT"),
            ("created_by", "VARCHAR"),
        ],
        "alerts": [
            ("alert_key", "VARCHAR"),
            ("source_prediction_id", "INTEGER"),
            ("resolved_at", "DATETIME"),
        ],
    }

    with engine.begin() as conn:
        for table_name, cols in additive_columns.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
            }
            for col_name, col_type in cols:
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}"))

        # Safely relax legacy NOT NULL constraint on predictions.patient_id for ad-hoc checks
        pred_cols = conn.execute(text("PRAGMA table_info(predictions)")).fetchall()
        patient_col = next((c for c in pred_cols if c[1] == "patient_id"), None)
        if patient_col and patient_col[3] == 1:
            col_names = (
                "id, patient_id, prediction_type, probability, risk_level, "
                "input_data, factors, recommendations, model_name, model_version, "
                "shap_available, shap_baseline, created_by, created_at"
            )
            conn.execute(text("""
                CREATE TABLE predictions_migrated (
                    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                    patient_id VARCHAR,
                    prediction_type VARCHAR NOT NULL,
                    probability FLOAT NOT NULL,
                    risk_level VARCHAR NOT NULL,
                    input_data TEXT,
                    factors TEXT,
                    recommendations TEXT,
                    model_name VARCHAR,
                    model_version VARCHAR,
                    shap_available BOOLEAN DEFAULT 0,
                    shap_baseline FLOAT,
                    created_by VARCHAR,
                    created_at DATETIME,
                    FOREIGN KEY(patient_id) REFERENCES patients (id) ON DELETE CASCADE
                )
            """))
            conn.execute(text(f"INSERT INTO predictions_migrated ({col_names}) SELECT {col_names} FROM predictions"))
            conn.execute(text("DROP TABLE predictions"))
            conn.execute(text("ALTER TABLE predictions_migrated RENAME TO predictions"))

        # Add safe indexes if missing
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_alerts_patient_id ON alerts(patient_id)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_alerts_alert_key ON alerts(alert_key)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_predictions_patient_id ON predictions(patient_id)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_predictions_prediction_type ON predictions(prediction_type)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_predictions_created_at ON predictions(created_at)"))


def _safe_postgres_migrations():
    """Ensure additive columns exist on pre-existing PostgreSQL databases without data loss."""
    if is_sqlite:
        return

    pg_columns = {
        "users": [
            ("patient_id", "VARCHAR"),
            ("preferred_language", "VARCHAR DEFAULT 'en'"),
        ],
        "patients": [
            ("data_completeness", "DOUBLE PRECISION"),
            ("quality_warnings", "TEXT"),
            ("created_by", "VARCHAR"),
            ("updated_at", "TIMESTAMP WITH TIME ZONE"),
        ],
        "predictions": [
            ("recommendations", "TEXT"),
            ("model_version", "VARCHAR"),
            ("shap_available", "BOOLEAN DEFAULT FALSE"),
            ("shap_baseline", "DOUBLE PRECISION"),
            ("created_by", "VARCHAR"),
        ],
        "alerts": [
            ("alert_key", "VARCHAR"),
            ("source_prediction_id", "INTEGER"),
            ("resolved_at", "TIMESTAMP WITH TIME ZONE"),
        ],
    }

    with engine.begin() as conn:
        for table_name, cols in pg_columns.items():
            for col_name, col_type in cols:
                conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN IF NOT EXISTS {col_name} {col_type}"))
        conn.execute(text("ALTER TABLE predictions ALTER COLUMN patient_id DROP NOT NULL"))


def init_db():
    Base.metadata.create_all(bind=engine)
    _safe_sqlite_migrations()
    _safe_postgres_migrations()
    print(f"[DB] Tables created / safely migrated ({'SQLite' if is_sqlite else 'PostgreSQL'}).")


def seed_demo_data(force: bool = False):
    """
    Opt-in demonstration data seeding.
    Disabled in live mode unless DEMO_MODE=true or explicitly invoked via force=True.
    Never overwrites existing patient records.
    """
    if not force and os.getenv("DEMO_MODE", "false").lower() != "true":
        return

    db = SessionLocal()
    try:
        if db.query(PatientDB).count() > 0:
            return

        demo_patients = [
            PatientDB(id="P001", name="Riya Sharma", age=54, gender="Female", height_cm=158, weight_kg=73.4, bmi=29.4, systolic_bp=138, diastolic_bp=88, smoking="Never", family_diabetes="Yes", family_heart="No"),
            PatientDB(id="P002", name="Arjun Mehta", age=62, gender="Male", height_cm=172, weight_kg=92.3, bmi=31.2, systolic_bp=152, diastolic_bp=94, smoking="Former", family_diabetes="No", family_heart="Yes"),
            PatientDB(id="P003", name="Priya Patel", age=45, gender="Female", height_cm=162, weight_kg=60.7, bmi=23.1, systolic_bp=118, diastolic_bp=76, smoking="Never", family_diabetes="No", family_heart="No"),
            PatientDB(id="P004", name="Vikram Singh", age=58, gender="Male", height_cm=170, weight_kg=97.6, bmi=33.8, systolic_bp=172, diastolic_bp=102, smoking="Current", family_diabetes="Yes", family_heart="Yes"),
            PatientDB(id="P005", name="Anjali Nair", age=39, gender="Female", height_cm=165, weight_kg=61.3, bmi=22.5, systolic_bp=112, diastolic_bp=72, smoking="Never", family_diabetes="No", family_heart="No"),
            PatientDB(id="P006", name="Rahul Verma", age=67, gender="Male", height_cm=168, weight_kg=99.1, bmi=35.1, systolic_bp=185, diastolic_bp=108, smoking="Current", family_diabetes="Yes", family_heart="Yes"),
            PatientDB(id="P007", name="Meena Krishnan", age=51, gender="Female", height_cm=160, weight_kg=71.5, bmi=27.9, systolic_bp=132, diastolic_bp=84, smoking="Never", family_diabetes="Yes", family_heart="No"),
            PatientDB(id="P008", name="Suresh Kumar", age=73, gender="Male", height_cm=165, weight_kg=83.4, bmi=30.6, systolic_bp=162, diastolic_bp=98, smoking="Former", family_diabetes="Yes", family_heart="Yes"),
        ]
        db.add_all(demo_patients)
        db.commit()
        print("[DB] Opt-in demo patients seeded.")
    except Exception as e:
        db.rollback()
        print(f"[DB] Demo seed skipped: {e}")
    finally:
        db.close()
