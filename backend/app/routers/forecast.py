"""
Future Health Scenarios — What-If Simulator Router:
Uses the actual trained Type-2 Diabetes and Cardiovascular ML models to compute
hypothetical scenario estimates and stores illustrative scenarios in ForecastScenarioDB.
"""

import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import ForecastScenarioDB, PatientDB, PredictionDB, UserDB, get_db
from app.schemas import CardiovascularInput, DiabetesInput
from app.services.audit_service import record_audit
from app.services.ml_service import ml_service
from app.services.patient_service import can_access_patient, get_patient_by_user
from app.utils.security import get_current_user

router = APIRouter()


class WhatIfSimulationPayload(BaseModel):
    patient_id: Optional[str] = None
    horizon_months: int = Field(6, ge=3, le=12)
    scenario_name: str = Field("Custom Health Scenario", max_length=128)
    save_scenario: bool = False

    # Baseline values (if omitted, loaded from patient's latest saved assessment / profile)
    age: Optional[int] = None
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    baseline_bmi: Optional[float] = None
    baseline_glucose: Optional[float] = None
    baseline_systolic_bp: Optional[float] = None
    baseline_diastolic_bp: Optional[float] = None
    baseline_cholesterol_tier: int = Field(1, ge=1, le=3)
    baseline_smoking: bool = False
    baseline_active: bool = True

    # Hypothetical What-If changes
    sim_bmi: Optional[float] = Field(None, ge=12, le=70)
    sim_glucose: Optional[float] = Field(None, ge=40, le=500)
    sim_systolic_bp: Optional[float] = Field(None, ge=70, le=240)
    sim_diastolic_bp: Optional[float] = Field(None, ge=40, le=150)
    sim_cholesterol_tier: Optional[int] = Field(None, ge=1, le=3)
    sim_smoking: Optional[bool] = None
    sim_active: Optional[bool] = None


@router.post("/simulate")
def run_what_if_simulation(
    payload: WhatIfSimulationPayload,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.patient_id:
        patient = db.query(PatientDB).filter(PatientDB.id == payload.patient_id).first()
    else:
        patient = get_patient_by_user(db, current_user.id)

    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found.")
    if not can_access_patient(db, current_user, patient):
        raise HTTPException(status_code=403, detail="Access denied to simulate scenarios for this patient.")

    latest_diab = (
        db.query(PredictionDB)
        .filter(PredictionDB.patient_id == patient.id, PredictionDB.prediction_type == "diabetes")
        .order_by(PredictionDB.created_at.desc())
        .first()
    )
    latest_cv = (
        db.query(PredictionDB)
        .filter(PredictionDB.patient_id == patient.id, PredictionDB.prediction_type == "cardiovascular")
        .order_by(PredictionDB.created_at.desc())
        .first()
    )
    diab_json = json.loads(latest_diab.input_data) if latest_diab and latest_diab.input_data else {}
    cv_json = json.loads(latest_cv.input_data) if latest_cv and latest_cv.input_data else {}

    age = payload.age or diab_json.get("age") or cv_json.get("age") or patient.age or 40
    gender = payload.gender or cv_json.get("gender") or patient.gender or "Female"
    h = payload.height_cm or cv_json.get("height_cm") or patient.height_cm or 168.0
    base_bmi = payload.baseline_bmi or diab_json.get("bmi") or patient.bmi or 26.5
    base_w = payload.weight_kg or cv_json.get("weight_kg") or patient.weight_kg or round(base_bmi * ((h / 100.0) ** 2), 1)
    base_gluc = payload.baseline_glucose or diab_json.get("glucose") or 115.0
    base_sbp = payload.baseline_systolic_bp or cv_json.get("systolic_bp") or (float(patient.systolic_bp) if patient.systolic_bp else 128.0)
    base_dbp = payload.baseline_diastolic_bp or diab_json.get("blood_pressure") or cv_json.get("diastolic_bp") or (float(patient.diastolic_bp) if patient.diastolic_bp else 82.0)
    base_chol = payload.baseline_cholesterol_tier or cv_json.get("cholesterol") or 1
    base_smoke = payload.baseline_smoking if payload.baseline_smoking is not None else bool(cv_json.get("smoking", False))
    base_active = payload.baseline_active if payload.baseline_active is not None else bool(cv_json.get("active", True))

    sim_bmi = payload.sim_bmi if payload.sim_bmi is not None else base_bmi
    sim_w = round(sim_bmi * ((h / 100.0) ** 2), 1)
    sim_gluc = payload.sim_glucose if payload.sim_glucose is not None else base_gluc
    sim_sbp = payload.sim_systolic_bp if payload.sim_systolic_bp is not None else base_sbp
    sim_dbp = payload.sim_diastolic_bp if payload.sim_diastolic_bp is not None else base_dbp
    sim_chol = payload.sim_cholesterol_tier if payload.sim_cholesterol_tier is not None else base_chol
    sim_smoke = payload.sim_smoking if payload.sim_smoking is not None else base_smoke
    sim_active = payload.sim_active if payload.sim_active is not None else base_active

    d_base = DiabetesInput(
        pregnancies=diab_json.get("pregnancies", 0),
        glucose=base_gluc,
        blood_pressure=base_dbp,
        skin_thickness=diab_json.get("skin_thickness", 20),
        insulin=diab_json.get("insulin", 85),
        bmi=base_bmi,
        diabetes_pedigree_function=diab_json.get("diabetes_pedigree_function", 0.45),
        age=age,
        patient_id=patient.id,
    )
    d_sim = DiabetesInput(
        pregnancies=d_base.pregnancies,
        glucose=sim_gluc,
        blood_pressure=sim_dbp,
        skin_thickness=d_base.skin_thickness,
        insulin=d_base.insulin,
        bmi=sim_bmi,
        diabetes_pedigree_function=d_base.diabetes_pedigree_function,
        age=age,
        patient_id=patient.id,
    )

    c_gluc_base = 3 if base_gluc >= 126 else (2 if base_gluc >= 100 else 1)
    c_gluc_sim = 3 if sim_gluc >= 126 else (2 if sim_gluc >= 100 else 1)

    c_base = CardiovascularInput(
        age=age,
        gender=gender,
        height_cm=h,
        weight_kg=base_w,
        systolic_bp=base_sbp,
        diastolic_bp=base_dbp,
        cholesterol=base_chol,
        glucose=c_gluc_base,
        smoking=base_smoke,
        alcohol=bool(cv_json.get("alcohol", False)),
        active=base_active,
        patient_id=patient.id,
    )
    c_sim = CardiovascularInput(
        age=age,
        gender=gender,
        height_cm=h,
        weight_kg=sim_w,
        systolic_bp=sim_sbp,
        diastolic_bp=sim_dbp,
        cholesterol=sim_chol,
        glucose=c_gluc_sim,
        smoking=sim_smoke,
        alcohol=c_base.alcohol,
        active=sim_active,
        patient_id=patient.id,
    )

    sim_out = ml_service.simulate_what_if(
        diabetes_base=d_base,
        diabetes_sim=d_sim,
        cv_base=c_base,
        cv_sim=c_sim,
        horizon_months=payload.horizon_months,
    )
    sim_out["patient_id"] = patient.id
    sim_out["scenario_name"] = payload.scenario_name
    sim_out["baseline_inputs"] = {
        "bmi": base_bmi,
        "glucose": base_gluc,
        "systolic_bp": base_sbp,
        "diastolic_bp": base_dbp,
        "cholesterol_tier": base_chol,
        "smoking": base_smoke,
        "active": base_active,
    }
    sim_out["simulated_inputs"] = {
        "bmi": sim_bmi,
        "glucose": sim_gluc,
        "systolic_bp": sim_sbp,
        "diastolic_bp": sim_dbp,
        "cholesterol_tier": sim_chol,
        "smoking": sim_smoke,
        "active": sim_active,
    }

    if payload.save_scenario:
        row = ForecastScenarioDB(
            patient_id=patient.id,
            user_id=current_user.id,
            horizon_months=payload.horizon_months,
            scenario_name=payload.scenario_name,
            assumptions_json=json.dumps({
                "baseline": sim_out["baseline_inputs"],
                "simulated": sim_out["simulated_inputs"],
            }),
            diabetes_baseline=sim_out["diabetes"]["baseline_probability"],
            diabetes_simulated=sim_out["diabetes"]["simulated_probability"],
            cv_baseline=sim_out["cardiovascular"]["baseline_probability"],
            cv_simulated=sim_out["cardiovascular"]["simulated_probability"],
            is_illustrative=True,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
        sim_out["saved_scenario_id"] = row.id

    record_audit(db, action="what_if_simulated", resource_type="forecast", resource_id=patient.id, user=current_user)
    return sim_out


@router.get("/history")
def list_saved_scenarios(
    patient_id: Optional[str] = Query(None),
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
        raise HTTPException(status_code=403, detail="Access denied.")

    rows = (
        db.query(ForecastScenarioDB)
        .filter(ForecastScenarioDB.patient_id == patient.id)
        .order_by(ForecastScenarioDB.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": r.id,
            "scenario_name": r.scenario_name,
            "horizon_months": r.horizon_months,
            "diabetes_baseline": r.diabetes_baseline,
            "diabetes_simulated": r.diabetes_simulated,
            "cv_baseline": r.cv_baseline,
            "cv_simulated": r.cv_simulated,
            "assumptions": json.loads(r.assumptions_json) if r.assumptions_json else {},
            "is_illustrative": bool(r.is_illustrative),
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]
