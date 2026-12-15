"""
Alerts Router — Role-filtered notifications & clinical alerts backed by SQLite/PostgreSQL.
Patients only see their own alerts; Doctors only see alerts of explicitly shared patients.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db, AlertDB, PatientDB, DoctorDB, AppointmentDB, UserDB
from app.utils.security import get_current_user

router = APIRouter()


def _serialize_alert(a: AlertDB, patient_names: dict = None) -> dict:
    resolved_name = (patient_names or {}).get(a.patient_id)
    display_patient = f"{resolved_name} ({a.patient_id})" if resolved_name else a.patient_name
    return {
        "id": str(a.id),
        "patient_id": a.patient_id,
        "patient": display_patient,
        "category": a.category,
        "type": a.alert_type,
        "message": a.message,
        "read": bool(a.is_read),
        "time": a.created_at.strftime("%Y-%m-%d %H:%M") if a.created_at else "",
    }


def _allowed_patient_ids_for_alerts(db: Session, user: UserDB):
    if user.role == "admin":
        return None  # All allowed
    if user.role == "patient":
        p = db.query(PatientDB).filter(PatientDB.user_id == user.id).first()
        return [p.id] if p else []
    if user.role == "doctor":
        doc = db.query(DoctorDB).filter(DoctorDB.user_id == user.id).first()
        if not doc:
            return []
        rows = (
            db.query(AppointmentDB.patient_id)
            .filter(
                AppointmentDB.doctor_id == doc.id,
                AppointmentDB.share_reports_with_doctor == True,  # noqa: E712
                AppointmentDB.status != "cancelled",
            )
            .distinct()
            .all()
        )
        return [r[0] for r in rows]
    return []


@router.get("")
def list_alerts(
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    allowed_ids = _allowed_patient_ids_for_alerts(db, current_user)
    query = db.query(AlertDB)
    if allowed_ids is not None:
        if not allowed_ids:
            return []
        query = query.filter(AlertDB.patient_id.in_(allowed_ids))
    alerts = query.order_by(AlertDB.created_at.desc(), AlertDB.id.desc()).all()
    pids = {a.patient_id for a in alerts if a.patient_id}
    patient_names = {}
    if pids:
        for pid, pname in db.query(PatientDB.id, PatientDB.name).filter(PatientDB.id.in_(pids)).all():
            if pname:
                patient_names[pid] = pname
    return [_serialize_alert(a, patient_names) for a in alerts]


@router.patch("/{alert_id}/read")
def mark_alert_read(
    alert_id: int,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = db.query(AlertDB).filter(AlertDB.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    allowed_ids = _allowed_patient_ids_for_alerts(db, current_user)
    if allowed_ids is not None and alert.patient_id not in allowed_ids:
        raise HTTPException(status_code=403, detail="Access denied to this alert.")

    alert.is_read = True
    db.commit()
    db.refresh(alert)
    patient = db.query(PatientDB).filter(PatientDB.id == alert.patient_id).first()
    patient_names = {patient.id: patient.name} if patient and patient.name else {}
    return _serialize_alert(alert, patient_names)


@router.patch("/read-all")
def mark_all_alerts_read(
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    allowed_ids = _allowed_patient_ids_for_alerts(db, current_user)
    query = db.query(AlertDB)
    if allowed_ids is not None:
        if not allowed_ids:
            return {"status": "ok"}
        query = query.filter(AlertDB.patient_id.in_(allowed_ids))
    query.update({AlertDB.is_read: True}, synchronize_session=False)
    db.commit()
    return {"status": "ok"}
