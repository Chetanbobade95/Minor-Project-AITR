"""
=============================================================================
MediPredict AI — FastAPI Backend (Versioned /api/v1 + /api compatible)
=============================================================================
"""

from contextlib import asynccontextmanager
import logging
import os
import threading

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn

from app.database import init_db, seed_admin_from_env
from app.routers import auth, patients, predict, analytics, reports, alerts, doctors, history, doctor_portal, appointments, admin, scanner, forecast

load_dotenv()

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("medipredict.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: initialise DB tables and warm SHAP explainers in background."""
    init_db()
    seed_admin_from_env()
    from app.services.seed_service import ensure_clinical_directory_seeded
    ensure_clinical_directory_seeded()
    from app.services.ml_service import ml_service
    threading.Thread(target=ml_service.warm_shap, daemon=True).start()
    logger.info("MediPredict AI Backend started.")
    yield


app = FastAPI(
    title="MediPredict AI Backend",
    description=(
        "Clinical Decision Support System for Type-2 Diabetes and Cardiovascular Disease "
        "risk screening, explainability, report scanning, and specialist matching."
    ),
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── Centralized Error Handling ────────────────────────────────────────────────
@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "status_code": exc.status_code, "path": request.url.path},
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Validation failed for the provided payload.",
            "errors": [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()],
            "path": request.url.path,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred.", "path": request.url.path},
    )


# ── CORS ─────────────────────────────────────────────────────────────────────
raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
origins = [o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip()]
origin_regex = os.getenv("CORS_ORIGIN_REGEX", "").strip() or None

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
    expose_headers=["Content-Disposition"],
)

# ── Versioned Routers (/api/v1) + Legacy (/api) Compatibility ─────────────────
for prefix in ("/api/v1", "/api"):
    app.include_router(auth.router,      prefix=f"{prefix}/auth",     tags=["Authentication"])
    app.include_router(patients.router,  prefix=f"{prefix}/patients", tags=["Patients"])
    app.include_router(history.router,   prefix=f"{prefix}/history",  tags=["Patient History"])
    app.include_router(predict.router,   prefix=f"{prefix}/predict",  tags=["Prediction"])
    app.include_router(analytics.router, prefix=prefix,               tags=["Analytics"])
    app.include_router(reports.router,   prefix=f"{prefix}/reports",  tags=["Reports"])
    app.include_router(alerts.router,        prefix=f"{prefix}/alerts",       tags=["Alerts"])
    app.include_router(doctors.router,       prefix=f"{prefix}/doctors",      tags=["Doctor Recommendations"])
    app.include_router(doctor_portal.router, prefix=f"{prefix}/doctor",       tags=["Doctor Portal"])
    app.include_router(appointments.router,  prefix=f"{prefix}/appointments",    tags=["Appointments"])
    app.include_router(admin.router,         prefix=f"{prefix}/admin",           tags=["Admin Portal"])
    app.include_router(scanner.router,       prefix=f"{prefix}/reports-scanner", tags=["Medical Report Scanner"])
    app.include_router(forecast.router,      prefix=f"{prefix}/forecast",        tags=["What-If Simulator"])


@app.get("/health", tags=["Health"])
def health_check():
    from app.database import is_sqlite
    from app.services.ml_service import ml_service
    return {
        "status": "healthy",
        "service": "MediPredict AI Backend",
        "version": "2.0.0",
        "database": "sqlite" if is_sqlite else "postgresql",
        "models_loaded": {
            "diabetes": ml_service.diabetes_model is not None,
            "cardiovascular": ml_service.cv_model is not None,
        },
        "shap_ready": {
            "diabetes": ml_service.shap_explainer_diab is not None,
            "cardiovascular": ml_service.shap_explainer_cv is not None,
        },
        "mode": "demo_fallback" if not ml_service.diabetes_model else "ml_active",
    }


@app.get("/", tags=["Root"])
def root():
    return {
        "message": "MediPredict AI Backend is running.",
        "api_version": "v1",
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
