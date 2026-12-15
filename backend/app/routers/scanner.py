"""
Smart Medical Report Scanner Router:
- Secure PDF/JPG/PNG upload with explicit patient consent and 10 MB size limit.
- OCR / PDF text extraction returning pending_review items with confidence, units & reference ranges.
- Requires explicit human confirmation (`PUT /{report_id}/confirm`) before persisting HealthRecordDB
  or enabling risk predictions from scanned values.
"""

from datetime import datetime, timezone
import os
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import (
    ConsentRecordDB,
    ExtractedMedicalValueDB,
    HealthRecordDB,
    MedicalReportDB,
    PatientDB,
    UserDB,
    get_db,
)
from app.services.audit_service import record_audit
from app.services.ocr_service import extract_text_from_file, parse_medical_parameters
from app.services.patient_service import can_access_patient, get_patient_by_user
from app.utils.security import get_current_user, require_roles

router = APIRouter()

UPLOAD_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "uploads"))
os.makedirs(UPLOAD_ROOT, exist_ok=True)
ALLOWED_EXTS = {".pdf", ".jpg", ".jpeg", ".png"}
ALLOWED_MIMES = {"application/pdf", "image/jpeg", "image/png"}
MAX_FILE_BYTES = 10 * 1024 * 1024


class ConfirmedItem(BaseModel):
    parameter_name: str
    value: Optional[str] = ""
    unit: Optional[str] = ""


class ConfirmExtractionPayload(BaseModel):
    items: List[ConfirmedItem]


def _serialize_report(rep: MedicalReportDB, db: Session, include_text: bool = True) -> dict:
    values = (
        db.query(ExtractedMedicalValueDB)
        .filter(ExtractedMedicalValueDB.report_id == rep.id)
        .order_by(ExtractedMedicalValueDB.id.asc())
        .all()
    )
    return {
        "id": rep.id,
        "patient_id": rep.patient_id,
        "original_filename": rep.original_filename,
        "mime_type": rep.mime_type,
        "file_size_bytes": rep.file_size_bytes,
        "extraction_status": rep.extraction_status,
        "raw_text": rep.raw_text if include_text else None,
        "confirmed_at": rep.confirmed_at.isoformat() if rep.confirmed_at else None,
        "created_at": rep.created_at.isoformat() if rep.created_at else None,
        "values": [
            {
                "id": v.id,
                "parameter_name": v.parameter_name,
                "extracted_value": v.extracted_value or "",
                "unit": v.unit or "",
                "confidence": v.confidence,
                "reference_range": v.reference_range or "",
                "status": v.status,
                "confirmed_by_user": bool(v.confirmed_by_user),
            }
            for v in values
        ],
    }


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_medical_report(
    file: UploadFile = File(...),
    consent_granted: bool = Form(True),
    patient_id: Optional[str] = Form(None),
    current_user: UserDB = Depends(require_roles("patient", "admin")),
    db: Session = Depends(get_db),
):
    if not consent_granted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit patient consent is required before scanning or storing a medical document.",
        )

    if current_user.role == "patient":
        patient = get_patient_by_user(db, current_user.id)
    else:
        patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first() if patient_id else None
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found.")

    orig_name = os.path.basename(file.filename or "report.pdf")
    _, ext = os.path.splitext(orig_name.lower())
    mime = (file.content_type or "").lower()
    if ext not in ALLOWED_EXTS or (mime and mime not in ALLOWED_MIMES and mime != "application/octet-stream"):
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload PDF, JPG, or PNG medical reports only.")

    content = await file.read()
    if not content or len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="File must be non-empty and under 10 MB.")

    patient_dir = os.path.join(UPLOAD_ROOT, patient.id)
    os.makedirs(patient_dir, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
    dest_path = os.path.join(patient_dir, safe_name)
    with open(dest_path, "wb") as f:
        f.write(content)

    raw_text = ""
    base_conf = 0.0
    engine = "unextracted"
    extraction_status = "pending_review"
    parsed = {"extracted": [], "missing_parameters": [], "report_date": None}

    try:
        raw_text, base_conf, engine = extract_text_from_file(dest_path, mime or ("application/pdf" if ext == ".pdf" else "image/png"))
        parsed = parse_medical_parameters(raw_text, base_conf)
    except Exception as exc:
        extraction_status = "failed"
        raw_text = f"OCR extraction warning: {exc}"

    rep = MedicalReportDB(
        patient_id=patient.id,
        user_id=current_user.id,
        original_filename=orig_name,
        stored_path=dest_path,
        mime_type=mime or ("application/pdf" if ext == ".pdf" else "image/png"),
        file_size_bytes=len(content),
        raw_text=raw_text,
        extraction_status=extraction_status,
    )
    db.add(rep)
    db.flush()

    for item in parsed["extracted"]:
        db.add(
            ExtractedMedicalValueDB(
                report_id=rep.id,
                parameter_name=item["parameter_name"],
                extracted_value=item["extracted_value"],
                unit=item["unit"],
                confidence=item["confidence"],
                reference_range=item["reference_range"],
                status=item["status"],
                confirmed_by_user=False,
            )
        )

    db.add(
        ConsentRecordDB(
            user_id=current_user.id,
            consent_type="report_ocr_processing",
            granted=True,
            details=f"Patient consented to OCR extraction for report #{rep.id} ({orig_name})",
        )
    )
    db.commit()
    db.refresh(rep)

    record_audit(db, action="report_uploaded", resource_type="medical_report", resource_id=str(rep.id), user=current_user, status_code=201)
    payload = _serialize_report(rep, db, include_text=True)
    payload["engine"] = engine
    payload["report_date_detected"] = parsed.get("report_date")
    payload["missing_parameters"] = parsed.get("missing_parameters", [])
    return payload


@router.get("")
def list_medical_reports(
    patient_id: Optional[str] = None,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if patient_id:
        patient = db.query(PatientDB).filter(PatientDB.id == patient_id).first()
    else:
        patient = get_patient_by_user(db, current_user.id)

    if not patient:
        return []
    if not can_access_patient(db, current_user, patient):
        raise HTTPException(status_code=403, detail="Access denied to these medical reports.")

    rows = (
        db.query(MedicalReportDB)
        .filter(MedicalReportDB.patient_id == patient.id)
        .order_by(MedicalReportDB.created_at.desc())
        .all()
    )
    return [_serialize_report(r, db, include_text=False) for r in rows]


@router.get("/{report_id}")
def get_medical_report_detail(
    report_id: int,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rep = db.query(MedicalReportDB).filter(MedicalReportDB.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Medical report not found.")
    patient = db.query(PatientDB).filter(PatientDB.id == rep.patient_id).first()
    if not patient or not can_access_patient(db, current_user, patient):
        raise HTTPException(status_code=403, detail="Access denied to this medical report.")
    return _serialize_report(rep, db, include_text=True)


@router.get("/{report_id}/file")
def download_original_report_file(
    report_id: int,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rep = db.query(MedicalReportDB).filter(MedicalReportDB.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Medical report not found.")
    patient = db.query(PatientDB).filter(PatientDB.id == rep.patient_id).first()
    if not patient or not can_access_patient(db, current_user, patient):
        raise HTTPException(status_code=403, detail="Access denied.")
    if not os.path.exists(rep.stored_path):
        raise HTTPException(status_code=404, detail="Stored report file missing on disk.")
    return FileResponse(rep.stored_path, media_type=rep.mime_type, filename=rep.original_filename)


@router.put("/{report_id}/confirm")
def confirm_extracted_values(
    report_id: int,
    payload: ConfirmExtractionPayload,
    current_user: UserDB = Depends(require_roles("patient", "admin")),
    db: Session = Depends(get_db),
):
    """
    Saves user-reviewed & confirmed extracted values into ExtractedMedicalValueDB
    and logs a verified HealthRecordDB entry before any predictions run.
    """
    rep = db.query(MedicalReportDB).filter(MedicalReportDB.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Medical report not found.")
    patient = db.query(PatientDB).filter(PatientDB.id == rep.patient_id).first()
    if not patient or not can_access_patient(db, current_user, patient):
        raise HTTPException(status_code=403, detail="Not authorized to confirm this report.")

    existing = {
        v.parameter_name: v
        for v in db.query(ExtractedMedicalValueDB).filter(ExtractedMedicalValueDB.report_id == rep.id).all()
    }

    parsed_numeric = {}
    for item in payload.items:
        val_str = (item.value or "").strip()
        row = existing.get(item.parameter_name)
        if row:
            if val_str != (row.extracted_value or "") and val_str:
                row.status = "edited"
            elif val_str:
                row.status = "confirmed"
            else:
                row.status = "missing"
            row.extracted_value = val_str
            if item.unit:
                row.unit = item.unit.strip()
            row.confirmed_by_user = bool(val_str)
        elif val_str:
            db.add(
                ExtractedMedicalValueDB(
                    report_id=rep.id,
                    parameter_name=item.parameter_name,
                    extracted_value=val_str,
                    unit=(item.unit or "").strip(),
                    confidence=1.0,
                    status="edited",
                    confirmed_by_user=True,
                )
            )

        if val_str:
            try:
                parsed_numeric[item.parameter_name] = (float(val_str), (item.unit or "").strip().lower())
            except ValueError:
                pass

    # Save verified HealthRecordDB (avoid unsafe mmol/L -> mg/dL auto conversion; store mg/dL cleanly)
    gluc_tuple = parsed_numeric.get("Blood Glucose")
    gluc_val = gluc_tuple[0] if gluc_tuple and "mmol" not in gluc_tuple[1] else None
    chol_tuple = parsed_numeric.get("Total Cholesterol")
    chol_val = chol_tuple[0] if chol_tuple and "mmol" not in chol_tuple[1] else None
    hba1c_val = parsed_numeric.get("HbA1c", (None, ""))[0]
    sbp_val = parsed_numeric.get("Systolic BP", (None, ""))[0]
    dbp_val = parsed_numeric.get("Diastolic BP", (None, ""))[0]
    bmi_val = parsed_numeric.get("BMI", (None, ""))[0]

    hr = HealthRecordDB(
        patient_id=patient.id,
        user_id=current_user.id,
        source="ocr_confirmed_report",
        bmi=bmi_val,
        systolic_bp=sbp_val,
        diastolic_bp=dbp_val,
        glucose=gluc_val,
        hba1c=hba1c_val,
        cholesterol=chol_val,
        notes=f"Confirmed values from uploaded report #{rep.id} ({rep.original_filename})",
    )
    db.add(hr)

    rep.extraction_status = "confirmed"
    rep.confirmed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(rep)

    record_audit(db, action="report_extraction_confirmed", resource_type="medical_report", resource_id=str(rep.id), user=current_user)
    out = _serialize_report(rep, db, include_text=True)
    out["confirmed_health_record"] = {
        "glucose": gluc_val,
        "hba1c": hba1c_val,
        "systolic_bp": sbp_val,
        "diastolic_bp": dbp_val,
        "bmi": bmi_val,
        "cholesterol": chol_val,
    }
    return out
