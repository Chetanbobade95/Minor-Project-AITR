"""
Data Quality & Clinical Input Validation Module.
Checks missing values, out-of-range measurements, unit inconsistencies,
physiological contradictions, duplicate records, and transparent completeness scoring.
"""

from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session


COMPLETENESS_FIELDS: List[Tuple[str, str, int]] = [
    ("name", "Full Name", 10),
    ("age", "Age", 10),
    ("gender", "Gender", 10),
    ("height_cm", "Height (cm)", 10),
    ("weight_kg", "Weight (kg)", 10),
    ("systolic_bp", "Systolic BP (mmHg)", 10),
    ("diastolic_bp", "Diastolic BP (mmHg)", 10),
    ("smoking", "Smoking Status", 5),
    ("alcohol", "Alcohol Consumption", 5),
    ("physical_activity", "Physical Activity", 5),
    ("family_diabetes", "Family History (Diabetes)", 5),
    ("family_heart", "Family History (Heart Disease)", 5),
    ("contact", "Contact Number", 3),
    ("dob", "Date of Birth", 2),
]


def _is_filled(val: Any) -> bool:
    if val is None:
        return False
    if isinstance(val, str):
        s = val.strip()
        return s != "" and s.lower() != "unknown"
    return True


def compute_completeness_score(record: Dict[str, Any]) -> Dict[str, Any]:
    """
    Transparent weighted completeness score (0-100%).
    Strictly measures record completeness — never a clinical risk score.
    """
    total_weight = sum(w for _, _, w in COMPLETENESS_FIELDS)
    earned_weight = 0
    missing_fields: List[str] = []

    for key, label, weight in COMPLETENESS_FIELDS:
        if _is_filled(record.get(key)):
            earned_weight += weight
        else:
            missing_fields.append(label)

    score = round((earned_weight / total_weight) * 100, 1)
    return {
        "completeness_score": score,
        "completed_count": len(COMPLETENESS_FIELDS) - len(missing_fields),
        "total_fields": len(COMPLETENESS_FIELDS),
        "missing_fields": missing_fields,
    }


def compute_patient_completeness(patient_obj: Any) -> Dict[str, Any]:
    """Compute completeness directly from an ORM PatientDB row without building duplicate dicts."""
    return compute_completeness_score({key: getattr(patient_obj, key, None) for key, _, _ in COMPLETENESS_FIELDS})


def validate_patient_measurements(record: Dict[str, Any]) -> Dict[str, Any]:
    """
    Validate clinical measurements, physiological constraints, and unit consistency.
    Returns {"errors": [...], "warnings": [...], "completeness": {...}}.
    """
    errors: List[str] = []
    warnings: List[str] = []

    name = (record.get("name") or "").strip()
    if len(name) < 2:
        errors.append("Patient full name must be at least 2 characters.")

    age = record.get("age")
    if age is None or not (1 <= int(age) <= 120):
        errors.append("Age must be between 1 and 120 years.")

    gender = (record.get("gender") or "").strip()
    if gender not in ("Male", "Female", "Other"):
        errors.append("Gender must be Male, Female, or Other.")

    h = record.get("height_cm")
    if h is not None:
        h = float(h)
        if 0 < h < 3.0:
            errors.append(
                f"Height ({h}) appears to be in meters; please enter height in centimeters (50–250 cm)."
            )
        elif not (50 <= h <= 250):
            errors.append("Height must be between 50 and 250 cm.")

    w = record.get("weight_kg")
    if w is not None:
        w = float(w)
        if not (1 <= w <= 300):
            errors.append("Weight must be between 1 and 300 kg.")

    sbp = record.get("systolic_bp")
    dbp = record.get("diastolic_bp")
    if sbp is not None and not (60 <= int(sbp) <= 250):
        errors.append("Systolic blood pressure must be between 60 and 250 mmHg.")
    if dbp is not None and not (40 <= int(dbp) <= 150):
        errors.append("Diastolic blood pressure must be between 40 and 150 mmHg.")
    if sbp is not None and dbp is not None and int(dbp) >= int(sbp):
        errors.append(
            f"Diastolic BP ({dbp} mmHg) must be lower than Systolic BP ({sbp} mmHg)."
        )

    # Non-blocking clinical/quality warnings
    if h and w and h > 0:
        bmi = w / ((h / 100.0) ** 2)
        if bmi < 12 or bmi > 65:
            warnings.append(f"Calculated BMI ({bmi:.1f} kg/m²) is extreme; verify height and weight units.")
    if sbp is not None and int(sbp) >= 180:
        warnings.append(f"Severely elevated Systolic BP ({sbp} mmHg) recorded.")
    if dbp is not None and int(dbp) >= 120:
        warnings.append(f"Severely elevated Diastolic BP ({dbp} mmHg) recorded.")

    completeness = compute_completeness_score(record)
    if completeness["completeness_score"] < 70:
        warnings.append(
            f"Record completeness is {completeness['completeness_score']}%. Missing: {', '.join(completeness['missing_fields'][:4])}."
        )

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        **completeness,
    }


def validate_diabetes_inputs(
    glucose: float,
    blood_pressure: Optional[float],
    bmi: float,
    age: int,
) -> List[str]:
    errors: List[str] = []
    if 0 < glucose < 20:
        errors.append(
            f"Glucose ({glucose}) looks like mmol/L; please enter fasting/plasma glucose in mg/dL (20–500)."
        )
    elif not (20 <= glucose <= 500):
        errors.append("Glucose must be between 20 and 500 mg/dL.")
    if blood_pressure is not None and not (30 <= blood_pressure <= 200):
        errors.append("Diastolic blood pressure must be between 30 and 200 mmHg.")
    if not (10 <= bmi <= 70):
        errors.append("BMI must be between 10 and 70 kg/m².")
    if not (1 <= age <= 120):
        errors.append("Age must be between 1 and 120 years.")
    return errors


def validate_cardio_inputs(
    age: int,
    systolic_bp: float,
    diastolic_bp: float,
    height_cm: Optional[float],
    weight_kg: Optional[float],
) -> List[str]:
    errors: List[str] = []
    if not (1 <= age <= 120):
        errors.append("Age must be between 1 and 120 years.")
    if not (60 <= systolic_bp <= 250):
        errors.append("Systolic BP must be between 60 and 250 mmHg.")
    if not (40 <= diastolic_bp <= 150):
        errors.append("Diastolic BP must be between 40 and 150 mmHg.")
    if diastolic_bp >= systolic_bp:
        errors.append(f"Diastolic BP ({diastolic_bp}) must be lower than Systolic BP ({systolic_bp}).")
    if height_cm is not None:
        if 0 < height_cm < 3.0:
            errors.append("Height appears to be in meters; please enter centimeters (50–250 cm).")
        elif not (50 <= height_cm <= 250):
            errors.append("Height must be between 50 and 250 cm.")
    if weight_kg is not None and not (1 <= weight_kg <= 300):
        errors.append("Weight must be between 1 and 300 kg.")
    return errors


def find_duplicate_patient(
    db: Session,
    PatientDB: Any,
    name: str,
    age: int,
    contact: Optional[str] = None,
    dob: Optional[str] = None,
    exclude_id: Optional[str] = None,
) -> Optional[Any]:
    """Detect probable duplicate patient by normalized name + (age or dob or contact)."""
    norm_name = " ".join(name.strip().lower().split())
    candidates = db.query(PatientDB).all()
    for p in candidates:
        if exclude_id and p.id == exclude_id:
            continue
        p_name = " ".join((p.name or "").strip().lower().split())
        if p_name != norm_name:
            continue
        same_age = p.age == age
        same_dob = bool(dob and p.dob and dob.strip() == p.dob.strip())
        same_contact = bool(contact and p.contact and contact.strip() == p.contact.strip())
        if same_age or same_dob or same_contact:
            return p
    return None
