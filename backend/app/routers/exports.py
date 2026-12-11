"""
Authorized CSV Data Export Router.
"""

import csv
import io

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.auth import log_audit, require_role
from app.database import PatientDB, PredictionDB, UserDB, get_db

router = APIRouter()


@router.get("/patients.csv")
def export_patients_csv(
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),
    db: Session = Depends(get_db),
):
    patients = db.query(PatientDB).order_by(PatientDB.registered_at.desc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "id", "name", "age", "gender", "height_cm", "weight_kg", "bmi",
        "systolic_bp", "diastolic_bp", "smoking", "alcohol", "physical_activity",
        "family_diabetes", "family_heart", "data_completeness", "registered_at",
    ])
    for p in patients:
        writer.writerow([
            p.id, p.name, p.age, p.gender, p.height_cm, p.weight_kg, p.bmi,
            p.systolic_bp, p.diastolic_bp, p.smoking, p.alcohol, p.physical_activity,
            p.family_diabetes, p.family_heart, p.data_completeness,
            p.registered_at.isoformat() if p.registered_at else "",
        ])

    log_audit(db, current_user, "EXPORT_PATIENTS_CSV", "export", None, f"rows={len(patients)}")
    db.commit()

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="medipredict_patients.csv"'},
    )


@router.get("/predictions.csv")
def export_predictions_csv(
    current_user: UserDB = Depends(require_role("Doctor", "Admin")),
    db: Session = Depends(get_db),
):
    preds = db.query(PredictionDB).order_by(PredictionDB.created_at.desc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "id", "patient_id", "prediction_type", "probability", "risk_level",
        "model_name", "model_version", "shap_available", "created_by", "created_at",
    ])
    for pr in preds:
        writer.writerow([
            pr.id, pr.patient_id or "ADHOC", pr.prediction_type, pr.probability, pr.risk_level,
            pr.model_name, pr.model_version, pr.shap_available, pr.created_by,
            pr.created_at.isoformat() if pr.created_at else "",
        ])

    log_audit(db, current_user, "EXPORT_PREDICTIONS_CSV", "export", None, f"rows={len(preds)}")
    db.commit()

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="medipredict_predictions.csv"'},
    )
