"""
Pydantic schemas — request/response models for all API endpoints.
"""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


# ── Auth ──────────────────────────────────────────────────────────────────────


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=64)
    password: str = Field(..., min_length=4, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: str
    patient_id: Optional[str] = None
    preferred_language: str = "en"
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class PatientRegisterAuthRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    age: Optional[int] = Field(None, ge=1, le=120)
    dob: Optional[str] = None
    gender: str = Field(...)
    contact: Optional[str] = None
    preferred_language: str = Field("en", pattern="^(en|hi)$")


class LoginResponse(BaseModel):
    access_token: str
    token_type: str
    expires_in: int
    expires_at: int
    user: UserOut


# ── Patient ───────────────────────────────────────────────────────────────────


class PatientCreate(BaseModel):
    id: Optional[str] = None
    name: str = Field(..., min_length=2, max_length=120)
    age: int = Field(..., ge=1, le=120)
    gender: str = Field(...)
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    weight_kg: Optional[float] = Field(None, ge=1, le=300)
    systolic_bp: Optional[int] = Field(None, ge=60, le=250)
    diastolic_bp: Optional[int] = Field(None, ge=40, le=150)
    smoking: Optional[str] = "Never"
    alcohol: Optional[str] = "None"
    physical_activity: Optional[str] = "Moderate"
    family_diabetes: Optional[str] = "Unknown"
    family_heart: Optional[str] = "Unknown"
    existing_conditions: Optional[str] = ""
    medications: Optional[str] = ""
    notes: Optional[str] = ""
    contact: Optional[str] = None
    dob: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ── Predictions & Explainability ──────────────────────────────────────────────


class DiabetesInput(BaseModel):
    pregnancies: Optional[float] = Field(0, ge=0, le=20)
    glucose: float = Field(..., ge=20, le=500)
    blood_pressure: Optional[float] = Field(None, ge=30, le=200)
    skin_thickness: Optional[float] = Field(None, ge=0, le=100)
    insulin: Optional[float] = Field(None, ge=0, le=900)
    bmi: float = Field(..., ge=10, le=70)
    diabetes_pedigree_function: Optional[float] = Field(None, ge=0, le=2.5)
    age: int = Field(..., ge=1, le=120)
    patient_id: Optional[str] = None


class FactorItem(BaseModel):
    feature: str
    name: str
    value: Any
    contribution: float
    direction: str  # 'positive' | 'negative'
    unit: Optional[str] = ""
    shap_value: Optional[float] = None
    explanation: Optional[str] = None


class DiabetesPredictionOut(BaseModel):
    prediction_id: Optional[int] = None
    patient_id: Optional[str] = None
    probability: float
    level: str
    threshold_pct: float = 50.0
    factors: List[FactorItem]
    model: str
    model_version: str
    is_ml_model: bool = True
    shap_available: bool = False
    shap_baseline: Optional[float] = None
    imputed_fields: List[str] = []
    recommendations: List[str]
    disclaimer: str
    created_at: datetime


class CardiovascularInput(BaseModel):
    age: int = Field(..., ge=1, le=120)
    gender: str = Field("Male")
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    weight_kg: Optional[float] = Field(None, ge=1, le=300)
    systolic_bp: float = Field(..., ge=60, le=250)
    diastolic_bp: float = Field(80, ge=40, le=150)
    cholesterol: int = Field(1, ge=1, le=3)
    glucose: int = Field(1, ge=1, le=3)
    smoking: bool = Field(False)
    alcohol: bool = Field(False)
    active: bool = Field(True)
    heart_rate: Optional[int] = Field(None, ge=30, le=250)
    patient_id: Optional[str] = None


class CardiovascularPredictionOut(BaseModel):
    prediction_id: Optional[int] = None
    patient_id: Optional[str] = None
    probability: float
    level: str
    threshold_pct: float = 50.0
    factors: List[FactorItem]
    model: str
    model_version: str
    is_ml_model: bool = True
    shap_available: bool = False
    shap_baseline: Optional[float] = None
    imputed_fields: List[str] = []
    recommendations: List[str]
    disclaimer: str
    created_at: datetime


# ── Model Performance ─────────────────────────────────────────────────────────


class ModelMetrics(BaseModel):
    available: bool = False
    selected_model: Optional[str] = None
    model_version: Optional[str] = None
    trained_at: Optional[str] = None
    accuracy: Optional[float] = None
    sensitivity: Optional[float] = None
    specificity: Optional[float] = None
    precision: Optional[float] = None
    f1: Optional[float] = None
    roc_auc: Optional[float] = None
    confusion_matrix: Optional[Any] = None
    roc_curve: Optional[List[Dict[str, float]]] = None
    cv_summary: Optional[Dict[str, Any]] = None
    train_metrics: Optional[Dict[str, Any]] = None
    dataset: Optional[Dict[str, Any]] = None
    feature_importance: Optional[List[Dict[str, Any]]] = None
    model_comparison: Optional[List[Dict[str, Any]]] = None
    note: str = "Trained model evaluation not available."


class ModelPerformanceOut(BaseModel):
    diabetes: ModelMetrics
    cardiovascular: ModelMetrics


# ── Alerts & Follow-ups ───────────────────────────────────────────────────────


class AlertOut(BaseModel):
    id: int
    patient_id: str
    patient_name: str
    category: str
    alert_type: str
    message: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FollowUpCreate(BaseModel):
    patient_id: str
    title: str = Field(..., min_length=2, max_length=200)
    due_date: str = Field(..., min_length=4, max_length=32)
    priority: str = Field("Moderate")
    notes: Optional[str] = ""


class FollowUpUpdate(BaseModel):
    status: str
    notes: Optional[str] = None


# ── Personal Health Tracker & In-App Reminders ───────────────────────────────


class HealthMeasurementCreate(BaseModel):
    patient_id: Optional[str] = None
    blood_sugar: Optional[float] = Field(None, ge=20, le=700)
    sugar_context: Optional[str] = Field(None, pattern="^(fasting|random|post_meal)$")
    systolic_bp: Optional[int] = Field(None, ge=60, le=260)
    diastolic_bp: Optional[int] = Field(None, ge=40, le=160)
    weight_kg: Optional[float] = Field(None, ge=10, le=300)
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    measured_at: Optional[datetime] = None
    notes: Optional[str] = Field("", max_length=300)

    @model_validator(mode="after")
    def validate_measurement(self):
        has_any = any(
            v is not None
            for v in (
                self.blood_sugar,
                self.systolic_bp,
                self.diastolic_bp,
                self.weight_kg,
                self.height_cm,
            )
        )
        if not has_any:
            raise ValueError("Enter at least one health measurement (blood sugar, blood pressure, weight, or height).")
        if self.blood_sugar is not None and not self.sugar_context:
            raise ValueError("Please specify blood sugar context: fasting, random, or post_meal.")
        if (self.systolic_bp is None) != (self.diastolic_bp is None):
            raise ValueError("Enter both systolic and diastolic blood pressure values together.")
        if self.systolic_bp is not None and self.diastolic_bp is not None and self.systolic_bp <= self.diastolic_bp:
            raise ValueError("Systolic blood pressure must be higher than diastolic blood pressure.")
        return self


class HealthMeasurementOut(BaseModel):
    id: int
    patient_id: str
    blood_sugar: Optional[float] = None
    sugar_context: Optional[str] = None
    systolic_bp: Optional[int] = None
    diastolic_bp: Optional[int] = None
    weight_kg: Optional[float] = None
    height_cm: Optional[float] = None
    bmi: Optional[float] = None
    notes: Optional[str] = ""
    measured_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HealthReminderCreate(BaseModel):
    patient_id: Optional[str] = None
    title: str = Field(..., min_length=2, max_length=120)
    reminder_type: str = Field(..., pattern="^(checkup|blood_pressure|blood_sugar|follow_up)$")
    due_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    due_time: Optional[str] = Field(None, pattern=r"^(\d{2}:\d{2})?$")
    frequency: str = Field("once", pattern="^(once|daily|weekly|monthly)$")
    notes: Optional[str] = Field("", max_length=300)


class HealthReminderUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=120)
    reminder_type: Optional[str] = Field(None, pattern="^(checkup|blood_pressure|blood_sugar|follow_up)$")
    due_date: Optional[str] = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    due_time: Optional[str] = Field(None, pattern=r"^(\d{2}:\d{2})?$")
    frequency: Optional[str] = Field(None, pattern="^(once|daily|weekly|monthly)$")
    notes: Optional[str] = Field(None, max_length=300)
    is_completed: Optional[bool] = None


class HealthReminderOut(BaseModel):
    id: int
    patient_id: str
    title: str
    reminder_type: str
    due_date: str
    due_time: Optional[str] = None
    frequency: str
    notes: Optional[str] = ""
    is_completed: bool
    completed_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
