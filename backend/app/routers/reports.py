"""
Reports Router — Dynamic clinical reports and downloadable A4 PDF generation
from live database records and saved ML predictions.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from fpdf import FPDF, XPos, YPos
from sqlalchemy.orm import Session

from app.auth import assert_patient_access, get_current_user, log_audit
from app.data_quality import compute_patient_completeness
from app.database import AlertDB, FollowUpDB, HealthMeasurementDB, PatientDB, PredictionDB, UserDB, get_db

router = APIRouter()


def _safe_ascii(text: Any) -> str:
    """Sanitize characters unsupported by core Helvetica PDF fonts."""
    s = str(text if text is not None else "Not Available")
    return (
        s.replace("—", "-")
        .replace("–", "-")
        .replace("μ", "u")
        .replace("²", "2")
        .replace("≥", ">=")
        .replace("≤", "<=")
        .encode("latin-1", "replace")
        .decode("latin-1")
    )


def _fmt_prediction(p: PredictionDB | None) -> Dict[str, Any] | None:
    if not p:
        return None
    return {
        "prediction_id": p.id,
        "patient_id": p.patient_id,
        "probability": p.probability,
        "level": p.risk_level,
        "input_data": json.loads(p.input_data) if p.input_data else {},
        "factors": json.loads(p.factors) if p.factors else [],
        "recommendations": json.loads(p.recommendations) if p.recommendations else [],
        "model": p.model_name or "MediPredict ML Pipeline",
        "model_version": p.model_version or "N/A",
        "shap_available": bool(p.shap_available),
        "shap_baseline": p.shap_baseline,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def build_report_payload(patient: PatientDB, db: Session) -> Dict[str, Any]:
    preds = (
        db.query(PredictionDB)
        .filter(PredictionDB.patient_id == patient.id)
        .order_by(PredictionDB.created_at.desc(), PredictionDB.id.desc())
        .all()
    )
    diab = next((p for p in preds if p.prediction_type == "diabetes"), None)
    cv = next((p for p in preds if p.prediction_type == "cardiovascular"), None)

    alerts = (
        db.query(AlertDB)
        .filter(AlertDB.patient_id == patient.id)
        .order_by(AlertDB.created_at.desc())
        .all()
    )
    follow_ups = (
        db.query(FollowUpDB)
        .filter(FollowUpDB.patient_id == patient.id)
        .order_by(FollowUpDB.created_at.desc())
        .all()
    )
    measurements = (
        db.query(HealthMeasurementDB)
        .filter(HealthMeasurementDB.patient_id == patient.id)
        .order_by(HealthMeasurementDB.measured_at.desc(), HealthMeasurementDB.id.desc())
        .limit(10)
        .all()
    )

    levels = [x.risk_level for x in (diab, cv) if x]
    if not levels:
        overall = "Not Assessed"
    elif "High" in levels:
        overall = "High"
    elif "Moderate" in levels:
        overall = "Moderate"
    else:
        overall = "Low"

    recs: List[str] = []
    for pred in (diab, cv):
        if pred and pred.recommendations:
            try:
                for r in json.loads(pred.recommendations):
                    if r not in recs:
                        recs.append(r)
            except Exception:
                pass
    if not recs:
        recs.append("No saved risk predictions yet. Complete Diabetes or Cardiovascular assessment to generate model-backed recommendations.")

    comp = compute_patient_completeness(patient)

    return {
        "report_id": f"RPT-{datetime.now(timezone.utc).year}-{patient.id}",
        "patient": {
            "id": patient.id,
            "name": patient.name,
            "age": patient.age,
            "gender": patient.gender,
            "height_cm": patient.height_cm,
            "weight_kg": patient.weight_kg,
            "bmi": patient.bmi,
            "systolic_bp": patient.systolic_bp,
            "diastolic_bp": patient.diastolic_bp,
            "smoking": patient.smoking,
            "alcohol": patient.alcohol,
            "physical_activity": patient.physical_activity,
            "family_diabetes": patient.family_diabetes,
            "family_heart": patient.family_heart,
            "existing_conditions": patient.existing_conditions,
            "medications": patient.medications,
            "notes": patient.notes,
            "contact": patient.contact,
            "dob": patient.dob,
            "data_completeness": comp["completeness_score"],
            "registered_at": patient.registered_at.isoformat() if patient.registered_at else None,
        },
        "diabetes": _fmt_prediction(diab),
        "cardiovascular": _fmt_prediction(cv),
        "prediction_history": [
            {
                "id": p.id,
                "prediction_type": p.prediction_type,
                "probability": p.probability,
                "risk_level": p.risk_level,
                "model_name": p.model_name,
                "model_version": p.model_version,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in preds
        ],
        "alerts": [
            {
                "id": a.id,
                "category": a.category,
                "type": a.alert_type,
                "message": a.message,
                "read": bool(a.is_read),
                "time": a.created_at.strftime("%Y-%m-%d %H:%M") if a.created_at else "",
            }
            for a in alerts
        ],
        "follow_ups": [
            {
                "id": fu.id,
                "title": fu.title,
                "due_date": fu.due_date,
                "priority": fu.priority,
                "status": fu.status,
            }
            for fu in follow_ups
        ],
        "recent_measurements": [
            {
                "id": m.id,
                "blood_sugar": m.blood_sugar,
                "sugar_context": m.sugar_context,
                "systolic_bp": m.systolic_bp,
                "diastolic_bp": m.diastolic_bp,
                "weight_kg": m.weight_kg,
                "height_cm": m.height_cm,
                "bmi": m.bmi,
                "measured_at": m.measured_at.isoformat() if m.measured_at else None,
            }
            for m in measurements
        ],
        "overall_risk": overall,
        "recommendations": recs,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "clinician": "MediPredict AI Decision Support",
        "disclaimer": (
            "MediPredict AI is an educational clinical decision-support prototype and is NOT a "
            "replacement for professional medical diagnosis or treatment. All screening scores "
            "must be reviewed by a qualified healthcare professional."
        ),
    }


@router.get("/{patient_id}")
def get_patient_report(
    patient_id: str,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assert_patient_access(current_user, patient_id)
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {patient_id} not found")
    report = build_report_payload(patient, db)
    log_audit(db, current_user, "VIEW_REPORT", "report", patient_id, "Viewed dynamic clinical report")
    db.commit()
    return report


@router.get("/{patient_id}/pdf")
def download_patient_report_pdf(
    patient_id: str,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assert_patient_access(current_user, patient_id)
    patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {patient_id} not found")

    rpt = build_report_payload(patient, db)
    p = rpt["patient"]

    pdf = FPDF(format="A4")
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Header bar
    pdf.set_fill_color(30, 58, 95)
    pdf.rect(0, 0, 210, 28, "F")
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 16)
    pdf.set_xy(12, 7)
    pdf.cell(0, 7, "MediPredict AI - Clinical Decision Support Report", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_x(12)
    pdf.cell(0, 5, _safe_ascii(f"Report ID: {rpt['report_id']}   |   Generated: {rpt['generated_at'][:19]} UTC   |   Prepared by: {current_user.full_name}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_xy(pdf.l_margin, 34)
    pdf.set_text_color(30, 41, 59)

    def _section_title(title: str):
        pdf.ln(3)
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 11)
        pdf.set_text_color(30, 58, 95)
        pdf.cell(0, 7, _safe_ascii(title), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_draw_color(203, 213, 225)
        pdf.line(10, pdf.get_y(), 200, pdf.get_y())
        pdf.ln(2)
        pdf.set_text_color(30, 41, 59)
        pdf.set_font("Helvetica", "", 9.5)

    _section_title("1. Patient Demographics & Recorded Parameters")
    bp_text = (
        f"{p['systolic_bp']}/{p['diastolic_bp']} mmHg"
        if p["systolic_bp"] and p["diastolic_bp"]
        else "Not Available"
    )
    rows = [
        ("Patient ID", p["id"], "Full Name", p["name"]),
        ("Age / Gender", f"{p['age']} yrs / {p['gender']}", "DOB", p["dob"] or "Not Available"),
        ("Height / Weight", f"{p['height_cm'] or 'N/A'} cm / {p['weight_kg'] or 'N/A'} kg", "BMI", f"{p['bmi']} kg/m2" if p["bmi"] else "Not Available"),
        ("Blood Pressure", bp_text, "Smoking / Alcohol", f"{p['smoking']} / {p['alcohol']}"),
        ("Physical Activity", p["physical_activity"] or "Not Available", "Completeness", f"{p['data_completeness']}%"),
        ("Family Diabetes", p["family_diabetes"] or "Unknown", "Family Heart", p["family_heart"] or "Unknown"),
    ]
    for l1, v1, l2, v2 in rows:
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(35, 6, _safe_ascii(l1 + ":"), border=0)
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(60, 6, _safe_ascii(v1), border=0)
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(35, 6, _safe_ascii(l2 + ":"), border=0)
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(60, 6, _safe_ascii(v2), border=0, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(0, 5.5, _safe_ascii(f"Existing Conditions: {p['existing_conditions'] or 'None recorded'}"))
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(0, 5.5, _safe_ascii(f"Medications: {p['medications'] or 'None recorded'}"))

    def _render_prediction(title: str, pred: Dict[str, Any] | None):
        _section_title(title)
        if not pred:
            pdf.cell(0, 6, "Not Available (No prediction recorded for this patient yet.)", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            return
        pdf.set_font("Helvetica", "B", 9.5)
        pdf.cell(0, 6, _safe_ascii(f"Risk Level: {pred['level']} ({pred['probability']}%)  |  Model: {pred['model']} v{pred['model_version']}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(0, 5.5, _safe_ascii(f"Assessed At: {pred['created_at']}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        if pred["factors"]:
            pdf.set_font("Helvetica", "B", 9)
            pdf.cell(0, 6, "Top Contributing Factors (SHAP Attribution):", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            pdf.set_font("Helvetica", "", 8.5)
            for f in pred["factors"][:5]:
                sv = f.get("shap_value")
                sv_str = f" | SHAP: {sv:+.3f}" if sv is not None else ""
                pdf.set_x(pdf.l_margin)
                pdf.multi_cell(0, 5, _safe_ascii(f" - {f['name']}: {f['value']} {f.get('unit', '')}{sv_str}"))

    _render_prediction("2. Type-2 Diabetes Risk Assessment", rpt["diabetes"])
    _render_prediction("3. Cardiovascular Risk Assessment", rpt["cardiovascular"])

    _section_title("4. Active Alerts & Recommendations")
    pdf.cell(0, 6, _safe_ascii(f"Overall Screening Risk: {rpt['overall_risk']}   |   Recorded Alerts: {len(rpt['alerts'])}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    for idx, rec in enumerate(rpt["recommendations"], start=1):
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(0, 5, _safe_ascii(f"{idx}. {rec}"))

    pdf.ln(4)
    pdf.set_x(pdf.l_margin)
    pdf.set_fill_color(254, 243, 199)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.multi_cell(0, 4.8, _safe_ascii(f"DISCLAIMER: {rpt['disclaimer']}"), border=1, fill=True)

    pdf_bytes = bytes(pdf.output())
    log_audit(db, current_user, "DOWNLOAD_REPORT_PDF", "report", patient_id, "Exported clinical PDF")
    db.commit()

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{rpt["report_id"]}.pdf"'},
    )
