"""
Personal Health Tracker & In-App Reminders Router.
Enforces strict patient ownership so patients only read/write their own measurements and reminders.
"""

from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import assert_patient_access, get_current_user, log_audit
from app.database import (
    HealthMeasurementDB,
    HealthReminderDB,
    PatientDB,
    UserDB,
    get_db,
)
from app.schemas import (
    HealthMeasurementCreate,
    HealthMeasurementOut,
    HealthReminderCreate,
    HealthReminderOut,
    HealthReminderUpdate,
)

router = APIRouter()


def _resolve_patient_id(current_user: UserDB, requested_pid: Optional[str], db: Session) -> str:
    pid = current_user.patient_id if current_user.role == "Patient" else (requested_pid or current_user.patient_id)
    if current_user.role == "Patient" and requested_pid and requested_pid != current_user.patient_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: patients can only access their own health records.",
        )
    if not pid:
        raise HTTPException(status_code=400, detail="Patient identifier is required.")
    if not db.query(PatientDB).filter(PatientDB.id == pid).first():
        raise HTTPException(status_code=404, detail=f"Patient {pid} not found.")
    return pid


def _compute_bmi(weight_kg: Optional[float], height_cm: Optional[float]) -> Optional[float]:
    if weight_kg is not None and height_cm is not None and height_cm > 0:
        return round(weight_kg / ((height_cm / 100.0) ** 2), 1)
    return None


@router.get("/measurements", response_model=List[HealthMeasurementOut])
def list_measurements(
    patient_id: Optional[str] = None,
    date_from: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    date_to: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    q = db.query(HealthMeasurementDB)
    if current_user.role == "Patient":
        if not current_user.patient_id:
            return []
        if patient_id and patient_id != current_user.patient_id:
            raise HTTPException(status_code=403, detail="Access denied: patients can only view their own measurements.")
        q = q.filter(HealthMeasurementDB.patient_id == current_user.patient_id)
    elif patient_id:
        q = q.filter(HealthMeasurementDB.patient_id == patient_id)

    if date_from:
        start_dt = datetime.fromisoformat(f"{date_from}T00:00:00+00:00")
        q = q.filter(HealthMeasurementDB.measured_at >= start_dt)
    if date_to:
        end_dt = datetime.fromisoformat(f"{date_to}T23:59:59+00:00")
        q = q.filter(HealthMeasurementDB.measured_at <= end_dt)

    return q.order_by(HealthMeasurementDB.measured_at.desc(), HealthMeasurementDB.id.desc()).limit(limit).all()


@router.post("/measurements", response_model=HealthMeasurementOut, status_code=201)
def create_measurement(
    payload: HealthMeasurementCreate,
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    pid = _resolve_patient_id(current_user, payload.patient_id, db)
    bmi = _compute_bmi(payload.weight_kg, payload.height_cm)
    measured_at = payload.measured_at or datetime.now(timezone.utc)
    if measured_at.tzinfo is None:
        measured_at = measured_at.replace(tzinfo=timezone.utc)

    row = HealthMeasurementDB(
        patient_id=pid,
        blood_sugar=payload.blood_sugar,
        sugar_context=payload.sugar_context if payload.blood_sugar is not None else None,
        systolic_bp=payload.systolic_bp,
        diastolic_bp=payload.diastolic_bp,
        weight_kg=payload.weight_kg,
        height_cm=payload.height_cm,
        bmi=bmi,
        notes=(payload.notes or "").strip(),
        measured_at=measured_at,
        created_by=current_user.username,
    )
    db.add(row)
    db.flush()
    log_audit(db, current_user, "CREATE_MEASUREMENT", "health_measurement", str(row.id), f"patient={pid}")
    db.commit()
    db.refresh(row)
    return row


@router.put("/measurements/{measurement_id}", response_model=HealthMeasurementOut)
def update_measurement(
    measurement_id: int,
    payload: HealthMeasurementCreate,
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    row = db.query(HealthMeasurementDB).filter(HealthMeasurementDB.id == measurement_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Measurement record not found.")
    assert_patient_access(current_user, row.patient_id)

    row.blood_sugar = payload.blood_sugar
    row.sugar_context = payload.sugar_context if payload.blood_sugar is not None else None
    row.systolic_bp = payload.systolic_bp
    row.diastolic_bp = payload.diastolic_bp
    row.weight_kg = payload.weight_kg
    row.height_cm = payload.height_cm
    row.bmi = _compute_bmi(payload.weight_kg, payload.height_cm)
    row.notes = (payload.notes or "").strip()
    if payload.measured_at is not None:
        dt = payload.measured_at
        row.measured_at = dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)

    log_audit(db, current_user, "UPDATE_MEASUREMENT", "health_measurement", str(row.id), f"patient={row.patient_id}")
    db.commit()
    db.refresh(row)
    return row


@router.delete("/measurements/{measurement_id}")
def delete_measurement(
    measurement_id: int,
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    row = db.query(HealthMeasurementDB).filter(HealthMeasurementDB.id == measurement_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Measurement record not found.")
    assert_patient_access(current_user, row.patient_id)

    pid = row.patient_id
    db.delete(row)
    log_audit(db, current_user, "DELETE_MEASUREMENT", "health_measurement", str(measurement_id), f"patient={pid}")
    db.commit()
    return {"message": "Measurement deleted."}


@router.get("/reminders", response_model=List[HealthReminderOut])
def list_reminders(
    patient_id: Optional[str] = None,
    include_completed: bool = True,
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    q = db.query(HealthReminderDB)
    if current_user.role == "Patient":
        if not current_user.patient_id:
            return []
        if patient_id and patient_id != current_user.patient_id:
            raise HTTPException(status_code=403, detail="Access denied: patients can only view their own reminders.")
        q = q.filter(HealthReminderDB.patient_id == current_user.patient_id)
    elif patient_id:
        q = q.filter(HealthReminderDB.patient_id == patient_id)

    if not include_completed:
        q = q.filter(HealthReminderDB.is_completed == False)  # noqa: E712

    return q.order_by(HealthReminderDB.is_completed.asc(), HealthReminderDB.due_date.asc(), HealthReminderDB.id.desc()).all()


@router.post("/reminders", response_model=HealthReminderOut, status_code=201)
def create_reminder(
    payload: HealthReminderCreate,
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    pid = _resolve_patient_id(current_user, payload.patient_id, db)
    row = HealthReminderDB(
        patient_id=pid,
        title=payload.title.strip(),
        reminder_type=payload.reminder_type,
        due_date=payload.due_date,
        due_time=(payload.due_time or None),
        frequency=payload.frequency,
        notes=(payload.notes or "").strip(),
        is_completed=False,
        created_by=current_user.username,
    )
    db.add(row)
    db.flush()
    log_audit(db, current_user, "CREATE_REMINDER", "health_reminder", str(row.id), f"patient={pid}")
    db.commit()
    db.refresh(row)
    return row


@router.put("/reminders/{reminder_id}", response_model=HealthReminderOut)
def update_reminder(
    reminder_id: int,
    payload: HealthReminderUpdate,
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    row = db.query(HealthReminderDB).filter(HealthReminderDB.id == reminder_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    assert_patient_access(current_user, row.patient_id)

    if payload.title is not None:
        row.title = payload.title.strip()
    if payload.reminder_type is not None:
        row.reminder_type = payload.reminder_type
    if payload.due_date is not None:
        row.due_date = payload.due_date
    if payload.due_time is not None:
        row.due_time = payload.due_time or None
    if payload.frequency is not None:
        row.frequency = payload.frequency
    if payload.notes is not None:
        row.notes = payload.notes.strip()
    if payload.is_completed is not None:
        row.is_completed = payload.is_completed
        row.completed_at = datetime.now(timezone.utc) if payload.is_completed else None

    log_audit(db, current_user, "UPDATE_REMINDER", "health_reminder", str(row.id), f"completed={row.is_completed}")
    db.commit()
    db.refresh(row)
    return row


@router.delete("/reminders/{reminder_id}")
def delete_reminder(
    reminder_id: int,
    db: Session = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    row = db.query(HealthReminderDB).filter(HealthReminderDB.id == reminder_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    assert_patient_access(current_user, row.patient_id)

    pid = row.patient_id
    db.delete(row)
    log_audit(db, current_user, "DELETE_REMINDER", "health_reminder", str(reminder_id), f"patient={pid}")
    db.commit()
    return {"message": "Reminder deleted."}
