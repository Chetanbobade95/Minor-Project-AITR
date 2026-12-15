"""
Pydantic schemas — request/response models for all API endpoints.
"""

from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List, Any
from datetime import datetime


# ── Patient ───────────────────────────────────────────────────────────────────

class PatientCreate(BaseModel):
    id: str                             = Field(..., example="P009")
    name: str                           = Field(..., example="Amit Sharma")
    age: int                            = Field(..., ge=1, le=120)
    gender: str                         = Field(..., example="Male")
    height_cm: Optional[float]          = Field(None, ge=50, le=250)
    weight_kg: Optional[float]          = Field(None, ge=1, le=300)
    systolic_bp: Optional[int]          = Field(None, ge=60, le=250)
    diastolic_bp: Optional[int]         = Field(None, ge=40, le=150)
    smoking: Optional[str]              = "Never"
    alcohol: Optional[str]              = "None"
    physical_activity: Optional[str]    = "Moderate"
    family_diabetes: Optional[str]      = "Unknown"
    family_heart: Optional[str]         = "Unknown"
    existing_conditions: Optional[str]  = ""
    medications: Optional[str]          = ""
    notes: Optional[str]                = ""
    contact: Optional[str]              = None
    dob: Optional[str]                  = None

    class Config:
        from_attributes = True


class PatientOut(PatientCreate):
    bmi: Optional[float]        = None
    registered_at: Optional[datetime] = None


# ── Diabetes Prediction ───────────────────────────────────────────────────────

class DiabetesInput(BaseModel):
    pregnancies: float              = Field(0,   ge=0, le=20,   example=2)
    glucose: float                  = Field(..., ge=0, le=500,  example=148, description="Plasma glucose concentration (mg/dL)")
    blood_pressure: float           = Field(70,  ge=0, le=200,  example=72,  description="Diastolic blood pressure (mmHg)")
    skin_thickness: float           = Field(20,  ge=0, le=100,  example=35)
    insulin: float                  = Field(80,  ge=0, le=900,  example=0)
    bmi: float                      = Field(..., ge=0, le=70,   example=33.6)
    diabetes_pedigree_function: float = Field(0.5, ge=0, le=2.5, example=0.627)
    age: int                        = Field(..., ge=1, le=120,  example=50)
    patient_id: Optional[str]       = None


class FactorItem(BaseModel):
    name: str
    value: Any
    contribution: float
    direction: str          # 'positive' | 'negative'
    unit: Optional[str] = ""
    shap_value: Optional[float] = None


class DiabetesPredictionOut(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    prediction_id: Optional[int]      = None
    patient_id: Optional[str]
    probability: float                  = Field(..., description="Risk probability 0–100")
    level: str                          = Field(..., description="Low | Moderate | High")
    factors: List[FactorItem]
    model: str
    model_version: Optional[str]        = "diabetes-rf-pima-v1.0"
    model_source: str                   = "ml"
    shap_available: bool                = False
    base_value: Optional[float]         = None
    plain_summary: Optional[str]        = None
    modifiable_factors: List[str]       = []
    discussion_points: List[str]        = []
    recommendations: List[str]
    disclaimer: Optional[str]           = None
    created_at: datetime


# ── Cardiovascular Prediction ─────────────────────────────────────────────────

class CardiovascularInput(BaseModel):
    age: int                        = Field(..., ge=1, le=120,  example=55)
    gender: str                     = Field("Male", example="Male")
    height_cm: Optional[float]      = Field(170,  ge=50, le=250, example=170)
    weight_kg: Optional[float]      = Field(80,   ge=1,  le=300, example=80)
    systolic_bp: float              = Field(..., ge=60, le=250,  example=140)
    diastolic_bp: float             = Field(80,  ge=40, le=150,  example=90)
    cholesterol: int                = Field(1,   ge=1,  le=3,    example=2, description="1=Normal,2=Above Normal,3=Well Above Normal")
    glucose: int                    = Field(1,   ge=1,  le=3,    example=1, description="1=Normal,2=Above Normal,3=Well Above Normal")
    smoking: bool                   = Field(False, example=False)
    alcohol: bool                   = Field(False, example=False)
    active: bool                    = Field(True,  example=True)
    heart_rate: Optional[int]       = Field(None, ge=30, le=250)
    patient_id: Optional[str]       = None


class CardiovascularPredictionOut(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    prediction_id: Optional[int]      = None
    patient_id: Optional[str]
    probability: float
    level: str
    factors: List[FactorItem]
    model: str
    model_version: Optional[str]        = "cv-gb-cardio-v1.0"
    model_source: str                   = "ml"
    shap_available: bool                = False
    base_value: Optional[float]         = None
    plain_summary: Optional[str]        = None
    modifiable_factors: List[str]       = []
    discussion_points: List[str]        = []
    recommendations: List[str]
    framingham_equivalent: Optional[str] = None
    disclaimer: Optional[str]           = None
    created_at: datetime


# ── Analytics ─────────────────────────────────────────────────────────────────

class WeeklyTrend(BaseModel):
    week: str
    screened: int
    diabetesHigh: int
    cvHigh: int


class AgeRisk(BaseModel):
    age: str
    diabetes: float
    cardiovascular: float


class GenderRisk(BaseModel):
    gender: str
    diabetes: float
    cardiovascular: float


class RiskDistribution(BaseModel):
    name: str
    diabetes: int
    cardiovascular: int


class AnalyticsOut(BaseModel):
    totalPatients: int
    diabetesHighRisk: int
    cvHighRisk: int
    requireAttention: int
    weeklyTrend: List[WeeklyTrend]
    ageRisk: List[AgeRisk]
    genderRisk: List[GenderRisk]
    riskDistribution: List[RiskDistribution]


# ── Model Performance ─────────────────────────────────────────────────────────

class ModelMetrics(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    model_name: Optional[str]           = None
    model_version: Optional[str]        = None
    dataset: Optional[str]              = None
    train_samples: Optional[int]        = None
    test_samples: Optional[int]         = None
    decision_threshold: Optional[float] = None
    accuracy: Optional[float]           = Field(None, description="None until real model evaluation connected")
    sensitivity: Optional[float]        = None
    specificity: Optional[float]        = None
    precision: Optional[float]          = None
    f1: Optional[float]                 = None
    roc_auc: Optional[float]            = None
    brier_score: Optional[float]        = None
    confusion_matrix: Optional[Any]     = None
    roc_curve: Optional[List[Any]]      = None
    global_shap: Optional[List[Any]]    = None
    comparison: Optional[List[Any]]     = None
    note: str                           = "No evaluated model loaded."


class ModelPerformanceOut(BaseModel):
    diabetes: ModelMetrics
    cardiovascular: ModelMetrics


# ── Reports ───────────────────────────────────────────────────────────────────

class ReportOut(BaseModel):
    report_id: str
    patient: PatientOut
    diabetes: Optional[DiabetesPredictionOut]
    cardiovascular: Optional[CardiovascularPredictionOut]
    overall_risk: str
    recommendations: List[str]
    generated_at: datetime
    clinician: str = "AI-Assisted Screening System"
    disclaimer: str = (
        "This report is generated by an AI-based decision support system and is "
        "intended to assist clinical judgment, not replace it. All predictions should "
        "be validated by a qualified healthcare professional."
    )


# ── Alerts ────────────────────────────────────────────────────────────────────

class AlertOut(BaseModel):
    id: int
    patient_id: str
    patient_name: str
    category: str
    alert_type: str
    message: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True
