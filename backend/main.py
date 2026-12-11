"""
MediPredict AI — FastAPI Backend Entry Point
"""

from contextlib import asynccontextmanager
import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

load_dotenv()

from app.auth import ensure_configured_users  # noqa: E402
from app.database import SessionLocal, init_db, seed_demo_data  # noqa: E402
from app.routers import alerts, analytics, auth, exports, health_tracker, patients, predict, reports  # noqa: E402
from app.services.ml_service import ml_service  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ARG001
    """Startup: safely migrate DB, optionally seed demo data, and ensure configured accounts (never retrains ML)."""
    init_db()
    seed_demo_data(force=False)
    db = SessionLocal()
    try:
        ensure_configured_users(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="MediPredict AI Backend",
    description=(
        "Educational Machine Learning Clinical Decision Support System for Type-2 Diabetes "
        "and Cardiovascular Disease risk screening with SHAP explainability."
    ),
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
)
origins = [o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip()]
origin_regex = os.getenv("CORS_ORIGIN_REGEX", "").strip() or None
if os.getenv("DATABASE_URL", "").strip().startswith("postgres") and not os.getenv("CORS_ORIGINS", "").strip():
    print("[CORS] WARNING: CORS_ORIGINS is not set; defaulting to localhost dev origins.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
    expose_headers=["Content-Disposition"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(patients.router, prefix="/api/patients", tags=["Patients"])
app.include_router(predict.router, prefix="/api/predict", tags=["Prediction"])
app.include_router(analytics.router, prefix="/api", tags=["Analytics"])
app.include_router(reports.router, prefix="/api/reports", tags=["Reports"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["Alerts"])
app.include_router(exports.router, prefix="/api/exports", tags=["Data Exports"])
app.include_router(health_tracker.router, prefix="/api/health-tracker", tags=["Personal Health Tracker"])


@app.get("/health", tags=["Health"])
def health_check():
    diab_loaded = ml_service.diabetes_pipeline is not None
    cv_loaded = ml_service.cardio_pipeline is not None
    all_loaded = diab_loaded and cv_loaded
    return {
        "status": "healthy",
        "service": "MediPredict AI Backend",
        "version": "2.0.0",
        "models_loaded": {
            "diabetes": diab_loaded,
            "cardiovascular": cv_loaded,
        },
        "shap_ready": {
            "diabetes": ml_service.shap_explainer_diab is not None,
            "cardiovascular": ml_service.shap_explainer_cv is not None,
        },
        "model_version": (ml_service.evaluation_data or {}).get("model_version"),
        "mode": "ml_active" if all_loaded else ("partial_ml" if (diab_loaded or cv_loaded) else "model_unavailable"),
        "demo_mode": os.getenv("DEMO_MODE", "false").lower() == "true",
    }


@app.get("/", tags=["Root"])
def root():
    return {
        "message": "MediPredict AI Backend is running.",
        "version": "2.0.0",
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "0.0.0.0"),
        port=int(os.getenv("PORT", 8000)),
        reload=os.getenv("DEBUG", "true").lower() == "true",
    )
