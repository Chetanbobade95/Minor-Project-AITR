"""
Alerts & Follow-up Monitoring Router — Live clinical alerts, abnormal parameter scans,
read-status persistence, and follow-up tracking backed by SQLite.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import assert_patient_access, get_current_user, log_audit, require_role
from app.database import AlertDB, FollowUpDB, PatientDB, PredictionDB, UserDB, get_db
from app.schemas import FollowUpCreate, FollowUpUpdate

router = APIRouter()


def _serialize_alert(a: AlertDB) -> dict:
    return {
        "id": str(a.id),
        "patient_id": a.patient_id,
        "patient": a.patient_name,
        "category": a.category,
        "type": a.alert_type,
        "message": a.message,
        "read": bool(a.is_read),
        "time": a.created_at.strftime("%Y-%m-%d %H:%M") if a.created_at else "",
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


def _serialize_followup(f: FollowUpDB) -> dict:
    return {
        "id": f.id,
        "patient_id": f.patient_id,
        "patient_name": f.patient_name,
        "title": f.title,
        "due_date": f.due_date,
        "priority": f.priority,
        "status": f.status,
        "notes": f.notes,
        "created_by": f.created_by,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


@router.get("")
def list_alerts(
    patient_id: Optional[str] = Query(None),
    alert_type: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    unread_only: bool = Query(False),
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(AlertDB).order_by(AlertDB.created_at.desc(), AlertDB.id.desc())
    if current_user.role == "Patient":
        if patient_id and patient_id != current_user.patient_id:
            assert_patient_access(current_user, patient_id)
        q = q.filter(AlertDB.patient_id == current_user.patient_id)
    elif patient_id:
        q = q.filter(AlertDB.patient_id == patient_id)
    if alert_type and alert_type != "all":
        q = q.filter(AlertDB.alert_type == alert_type)
    if category and category != "all":
        q = q.filter(AlertDB.category == category)
    if unread_only:
        q = q.filter(AlertDB.is_read == False)  # noqa: E712
    return [_serialize_alert(a) for a in q.all()]


@router.patch("/read-all")
def mark_all_alerts_read(
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    q = db.query(AlertDB).filter(AlertDB.is_read == False)  # noqa: E712
    if current_user.role == "Patient":
        q = q.filter(AlertDB.patient_id == current_user.patient_id)
    q.update({AlertDB.is_read: True, AlertDB.resolved_at: now})
    log_audit(db, current_user, "MARK_ALL_ALERTS_READ", "alert", None, "Marked all unread alerts read")
    db.commit()
    return {"status": "ok"}


@router.patch("/{alert_id}/read")
def mark_alert_read(
    alert_id: int,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = db.query(AlertDB).filter(AlertDB.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    assert_patient_access(current_user, alert.patient_id)
    alert.is_read = True
    alert.resolved_at = datetime.now(timezone.utc)
    log_audit(db, current_user, "MARK_ALERT_READ", "alert", str(alert_id), f"patient={alert.patient_id}")
    db.commit()
    db.refresh(alert)
    return _serialize_alert(alert)


@router.get("/critical-parameters")
def get_critical_parameters(
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    """Compute real counts and patient lists for abnormal vital/lab thresholds."""
    patients = db.query(PatientDB).all()
    preds = db.query(PredictionDB).order_by(PredictionDB.created_at.desc()).all()
    followups = db.query(FollowUpDB).filter(FollowUpDB.status != "Completed").all()

    latest_diab = {}
    for pr in preds:
        if pr.patient_id and pr.prediction_type == "diabetes" and pr.patient_id not in latest_diab:
            latest_diab[pr.patient_id] = pr

    high_glucose = []
    for p in patients:
        pr = latest_diab.get(p.id)
        if not pr:
            continue
        try:
            inp = json.loads(pr.input_data or "{}")
            g = float(inp.get("glucose", 0))
            if g > 180:
                high_glucose.append({"id": p.id, "name": p.name, "value": f"{g} mg/dL"})
        except Exception:
            pass

    high_bp = [
        {"id": p.id, "name": p.name, "value": f"{p.systolic_bp}/{p.diastolic_bp or '-'} mmHg"}
        for p in patients
        if (p.systolic_bp and p.systolic_bp >= 160) or (p.diastolic_bp and p.diastolic_bp >= 100)
    ]

    high_bmi = [
        {"id": p.id, "name": p.name, "value": f"{p.bmi} kg/m²"}
        for p in patients
        if p.bmi is not None and p.bmi >= 35
    ]

    pending_fu = [
        {"id": fu.patient_id, "name": fu.patient_name, "value": f"{fu.title} (Due {fu.due_date})"}
        for fu in followups
    ]

    return {
        "metrics": [
            {
                "key": "high_glucose",
                "label": "Latest Glucose > 180 mg/dL",
                "type": "critical",
                "count": len(high_glucose),
                "patients": high_glucose,
            },
            {
                "key": "high_bp",
                "label": "Recorded BP >= 160/100 mmHg",
                "type": "critical",
                "count": len(high_bp),
                "patients": high_bp,
            },
            {
                "key": "high_bmi",
                "label": "Recorded BMI >= 35 kg/m²",
                "type": "warning",
                "count": len(high_bmi),
                "patients": high_bmi,
            },
            {
                "key": "pending_followups",
                "label": "Open Follow-up Reminders",
                "type": "info",
                "count": len(pending_fu),
                "patients": pending_fu,
            },
        ]
    }


@router.get("/follow-ups")
def list_followups(
    patient_id: Optional[str] = Query(None),
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(FollowUpDB).order_by(FollowUpDB.created_at.desc())
    if current_user.role == "Patient":
        q = q.filter(FollowUpDB.patient_id == current_user.patient_id)
    elif patient_id:
        q = q.filter(FollowUpDB.patient_id == patient_id)
    return [_serialize_followup(f) for f in q.all()]


@router.post("/follow-ups", status_code=status.HTTP_201_CREATED)
def create_followup(
    payload: FollowUpCreate,
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),
    db: Session = Depends(get_db),
):
    patient = db.query(PatientDB).filter(PatientDB.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {payload.patient_id} not found")

    fu = FollowUpDB(
        patient_id=patient.id,
        patient_name=patient.name,
        title=payload.title.strip(),
        due_date=payload.due_date.strip(),
        priority=payload.priority if payload.priority in ("Urgent", "High", "Moderate", "Routine") else "Moderate",
        status="Scheduled",
        notes=(payload.notes or "").strip(),
        created_by=current_user.username,
    )
    db.add(fu)
    log_audit(db, current_user, "CREATE_FOLLOWUP", "follow_up", patient.id, payload.title)
    db.commit()
    db.refresh(fu)
    return _serialize_followup(fu)


@router.patch("/follow-ups/{followup_id}")
def update_followup(
    followup_id: int,
    payload: FollowUpUpdate,
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),
    db: Session = Depends(get_db),
):
    fu = db.query(FollowUpDB).filter(FollowUpDB.id == followup_id).first()
    if not fu:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    if payload.status not in ("Pending", "Scheduled", "Completed"):
        raise HTTPException(status_code=422, detail="Invalid follow-up status")
    fu.status = payload.status
    if payload.notes is not None:
        fu.notes = payload.notes.strip()
    log_audit(db, current_user, "UPDATE_FOLLOWUP", "follow_up", str(followup_id), f"status={payload.status}")
    db.commit()
    db.refresh(fu)
    return _serialize_followup(fu)
