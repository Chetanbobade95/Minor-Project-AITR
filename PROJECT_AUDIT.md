# MediPredict AI — Complete Project Audit

**Audit Date:** 2026-12-10  
**Workspace:** `c:\Users\cheta\Downloads\finmedi`  
**Backup Checkpoint:** Created structured pre-audit backup at `scratch/finmedi_backup` (65 files including `medipredict.db`).

---

## 1. Existing Project Architecture

MediPredict AI is structured as a decoupled full-stack web application:

- **Frontend (`frontend/`):** React 18 + Vite 5 + Tailwind CSS 3 + Recharts + Leaflet + Axios + Lucide React.
  - Entry & Routing: `src/main.jsx`, `src/App.jsx` (`LandingPage` at `/`, authenticated/clinical shell `Layout` under `/app/*`).
  - Global State: `src/context/AppContext.jsx` (manages `patients`, `alerts`, `riskAssessments`, `doctorSearchIntent`, `patientLocation`, `backendConnected`).
  - API Layer: `src/services/api.js`, `src/utils/apiConfig.js`, `src/services/doctorService.js`.
  - Pages (11): `LandingPage`, `Dashboard`, `PatientRegistration`, `DiabetesPrediction`, `CardiovascularPrediction`, `DoctorRecommendations`, `ExplainableAI`, `PatientReport`, `ClinicalAnalytics`, `ModelPerformance`, `AlertMonitoring`.
- **Backend (`backend/`):** FastAPI + Uvicorn + SQLAlchemy 1.4 + Pydantic 2 + Scikit-Learn + `httpx`.
  - Entry: `backend/main.py` (mounts CORS, 6 routers, `/health`, `/`).
  - Database: `backend/app/database.py` (SQLite `medipredict.db` with `PatientDB`, `PredictionDB`, `AlertDB`).
  - Routers: `patients.py`, `predict.py`, `analytics.py`, `reports.py`, `alerts.py`, `doctors.py`.
  - ML Engine: `backend/app/services/ml_service.py` (loads `.pkl` files from `backend/ml_models/` or falls back to rule-based scoring).
- **Deployment & Startup:** `render.yaml`, `backend/Procfile`, `backend/runtime.txt`, `frontend/vercel.json`, `frontend/vite.config.js`, `backend/start_backend.bat`, `frontend/start.bat`, `frontend/start.ps1`.

---

## 2. Identified Problems, Root Causes & Broken Features

### A. Machine Learning & Explainable AI (Critical)
1. **No Trained ML Models or Datasets Present:**
   - **Symptom:** `backend/ml_models/` and `backend/data/` contain only `.gitkeep`. `/health` reports `"mode": "demo_fallback"`.
   - **Root Cause:** No training script (`train_models.py` referenced in `ml_service.py` docstring does not exist), no dataset ingestion, and no evaluation artifact exists.
2. **Misleading Rule-Based Fallback with Deterministic Jitter:**
   - **Symptom:** `ml_service.py` uses hard-coded `if/elif` rules plus `jitter = (data.glucose % 7) - 3` and `(data.systolic_bp % 5) - 2`, while presenting static weights as factor contributions.
   - **Root Cause:** Placeholder logic shipped without trained models or clear separation between ML inference and educational fallback.
3. **Hardcoded Model Names & SHAP Feature Alignment Bugs in `ml_service.py`:**
   - `_predict_diabetes_ml` hardcodes `"Random Forest + XGBoost Ensemble (trained)"` and `_predict_cv_ml` hardcodes `"Logistic Regression + Gradient Boosting (trained)"` regardless of actual serialized model.
   - `_cv_factors` indexes `shap_values[i]` across an 8-item display tuple against an 11-feature model vector in a completely different order (`age, gender_num, height_cm, weight_kg, systolic_bp, diastolic_bp, cholesterol, glucose, smoking, alcohol, active`) — misaligned SHAP attribution!
   - `_cv_factors` sets `direction = "positive" if weight > 0.05 else "negative"`, ignoring the actual sign of `shap_val`.
   - `_diabetes_factors` uses `(shap_val or weights[i]) > 0`, which falls back to `weights[i]` whenever `shap_val == 0.0`.
   - `_predict_cv_ml` maps `gender_num = 1 if data.gender == "Male" else 2`, whereas the standard Kaggle Cardiovascular Disease dataset encodes `1 = Female, 2 = Male`.
   - `shap` was not listed in `backend/requirements.txt`.
4. **Completely Hardcoded Explainable AI Page (`ExplainableAI.jsx`):**
   - **Root Cause:** Never connected to `AppContext` or backend APIs. Uses hardcoded `DEMO_PATIENTS`, `DIABETES_SHAP`, `CV_SHAP`, `DIABETES_FEATURE_IMPORTANCE`, and `CV_FEATURE_IMPORTANCE` with static plain-language paragraphs (e.g., always claims `Glucose: 185 mg/dL` regardless of patient).
5. **Disconnected Model Performance Page (`ModelPerformance.jsx`):**
   - **Root Cause:** Never calls `api.getModelPerformance()`. Always renders `— (Demo)` placeholders and hardcoded `Ensemble (RF + XGB)` subtitle even if real evaluation metrics exist.

### B. Frontend–Backend Integration & State Management (Critical)
1. **False Positive Connection Status (`AppContext.jsx`):**
   - **Symptom:** `useState(true)` initializes `backendConnected` as `true` before `/health` finishes checking.
   - **Root Cause:** Optimistic initial boolean instead of `'checking'` / `null` state.
2. **Silent Failure & Fake Success in `AppContext.jsx` / `PatientRegistration.jsx`:**
   - **Symptom:** `addPatient()` catches API errors and still adds the patient to local React state and returns it without throwing; `PatientRegistration.jsx` unconditionally shows "Patient Registered!" even when the backend fails (e.g., HTTP 409 duplicate ID, 422 validation error, or network offline).
   - **Root Cause:** `try/catch` swallows errors instead of surfacing backend failure to the UI.
3. **Silent Mock Fallbacks on Analytics & Alerts:**
   - `ClinicalAnalytics.jsx` calls `api.getAnalytics?.()`, ignores the response (`analyticsData` is never rendered!), and renders hardcoded `screeningTrends`, `diabetesDistribution`, `cvDistribution`, `ageWiseData`, `genderDiabetesData`, `genderCVData`, `comorbidityData`, and `heatmapData`. `dateRange` filter triggers a re-fetch that does nothing!
   - `AppContext.jsx` initializes `patients` with `FALLBACK_PATIENTS` even in live mode, and `markAlertRead` swallows backend errors without restoring previous state.
4. **Prediction Pages Lack Patient Binding & History:**
   - `DiabetesPrediction.jsx` and `CardiovascularPrediction.jsx` never pass `patient_id` to `/api/predict/*` (so predictions are saved as `"ADHOC"` and never linked to registered patients, never update patient risk badges, and never appear in patient reports!).
   - `DiabetesPrediction.jsx` does not offer height/weight auto-BMI helper or clear validation before submit, and its `"Save to Report"` button simply calls `window.print()`.
   - `DiabetesPrediction.jsx` uses undefined Tailwind class `navy-900` / `navy-800` / `navy-100` (in `tailwind.config.js`, the color key is `navy`, so `text-navy-900` works, `bg-navy-900` works, wait—`navy-100` exists, let's check consistency with `#1e3a5f` across pages).

### C. Backend Routers & Database Issues (High)
1. **Fake Baseline Numbers in `backend/app/routers/analytics.py`:**
   - `totalPatients = 2847 + ...`, `diabetesHighRisk = 634 + ...`, `cvHighRisk = 521 + ...`, `requireAttention = 189 + ...`, hardcoded October/November `weeklyTrend`, hardcoded `ageRisk`, `genderRisk`, and `riskDistribution` (`1420 + diab_low`, etc.). None of these reflect real database records!
2. **Hardcoded Default Risks in `backend/app/routers/patients.py`:**
   - `default_risks` hardcodes `"P001": ("High", "Moderate")`, etc., even when `predictions` table has 0 rows (`PREDS: 0` verified in `medipredict.db`).
   - Missing `PUT`/`PATCH /{patient_id}` (edit), `DELETE /{patient_id}` (delete), search, pagination, duplicate detection, and prediction/alert history endpoints.
   - `pid` generation `f"P{count + 1:03d}"` collides if any record was deleted or custom IDs exist.
3. **Hardcoded Patient Reports (`PatientReport.jsx` & `backend/app/routers/reports.py`):**
   - `PatientReport.jsx` ignores backend `/api/reports/{id}` completely! It uses a 400-line hardcoded `PATIENT_CLINICAL_DATA` dictionary (`P001`–`P008`), so any newly registered patient `P009+` shows "No Patient Selected" / blank state!
   - `PatientReport.jsx` has a non-functional `Email Report` button (only shows a demo toast) and `Download PDF` just calls `window.print()`.
   - `backend/app/routers/reports.py` omits `height_cm`, `weight_kg`, `smoking`, `alcohol`, `physical_activity`, `family_diabetes`, `family_heart`, `existing_conditions`, `medications`, `notes`, `recommendations`, prediction history, and patient alerts.
4. **Alert Monitoring Issues (`AlertMonitoring.jsx` & `alerts.py`):**
   - `CRITICAL_PARAMS` in `AlertMonitoring.jsx` has hardcoded counts (`3`, `5`, `8`, `12`, `7`) and non-functional `"View Patients"` buttons.
   - `"View Patient"` button on each alert card has no `onClick` handler!
   - `"Schedule Follow-up"` button in High-Risk Patient Watchlist has no `onClick` handler!
   - `"Refresh Alerts"` button only increments `refreshKey` without calling `refreshBackendData()`.
   - `Notification Settings` toggles only live in ephemeral React state.
   - `backend/app/routers/predict.py` sets `patient_name = f"Patient ({payload.patient_id})"` instead of looking up the actual patient name, and creates duplicate alerts on repeated predictions.
5. **Database Architecture (`backend/app/database.py`):**
   - Lacks foreign keys / cascade relationships, lacks `users` (authentication), `audit_logs`, and `follow_ups` tables, and runs `seed_demo_data()` automatically on startup regardless of `DEMO_MODE`!
   - Existing `medipredict.db` contains 8 seeded patients and 5 alerts with 0 predictions; migrations must preserve existing data safely.

### D. Security, Auth, Data Quality & Validation (High)
1. **No Authentication or Authorization:**
   - Anyone can access all patient endpoints, reports, alerts, and predictions without logging in.
   - Landing page `"Sign In"` button is non-functional.
2. **Unvalidated / Weak Input Constraints:**
   - `PatientRegisterIn` lacks numeric range validation (`age`, `height`, `weight`, `systolic_bp`, `diastolic_bp`), lacks diastolic < systolic validation, and lacks data quality/completeness checking.
3. **Doctor Recommendations (`DoctorRecommendations.jsx` & `doctors.py`):**
   - `providerMode` initializes from `backendConnected` on first render (before async check finishes).
   - Overpass / Nominatim queries work well for facility search, but error handling, city/PIN input validation, and clear messaging when facilities (rather than individual doctors) are returned from OpenStreetMap can be tightened. Also `vite.config.js` proxies `/api` to `localhost:8000` which works in dev, while `doctorService.js` needs to ensure `backend_google` mode does not silently pass off demo data without clear user feedback or retry, and respects `DEMO_MODE` separation.

### E. Non-Functional Buttons, Unused Code & Windows Setup
1. **Non-Functional Buttons Across Pages:**
   - `LandingPage.jsx`: `"Sign In"`, `"Request a Demo"`, `"→ Learn more"`, and all `FOOTER_LINKS` buttons have no handlers. Also claims `"HIPAA Ready"`, `"HIPAA Compliant Infrastructure"`, `"85%+ classification accuracy"`, `"95.2% Sensitivity"`, `"2,847+ Patients Screened"` — fabricated marketing claims!
   - `AlertMonitoring.jsx`: `"View Patient"`, `"Schedule Follow-up"`, `"View Patients"` buttons do nothing.
   - `PatientReport.jsx`: `"Email Report"` does nothing in live mode; `"Download PDF"` only triggers print dialog.
   - `Dashboard.jsx`: `trend="+12 this week"` is hardcoded on all 4 KPI cards! `"Report"` and `"Predict"` row buttons go to generic `/app/reports` and `/app/predict/diabetes` without pre-selecting that patient! `"View All Patients"` links to `/app/analytics` instead of a patient directory.
2. **Unused Imports / Variables & Styling Inconsistencies:**
   - `App.jsx`: unused `useState` import.
   - `Layout.jsx`: unused `Settings` import.
   - `ModelPerformance.jsx`: unused `useState`, `useEffect`, `RadarChart`, `Radar`, `PolarGrid`, `PolarAngleAxis`, `BarChart`, `Bar`, `Cell` imports; dark theme (`bg-slate-950`) clashes with light clinical theme (`bg-slate-50`) of `Dashboard`, `PatientRegistration`, `DiabetesPrediction`, `CardiovascularPrediction`, `PatientReport`, `AlertMonitoring`, `DoctorRecommendations`.
   - `ExplainableAI.jsx` and `ClinicalAnalytics.jsx`: also use mismatched dark `bg-gray-950`/`bg-slate-950` themes instead of the primary light clinical dashboard palette.
   - `CardiovascularPrediction.jsx`: unused `RadialBarChart`, `RadialBar` imports; unused `data` variable in `RiskGauge`.
   - `ClinicalAnalytics.jsx`: unused `Filter`, `LineChart`, `Line`, `ScatterChart`, `Scatter`, `ZAxis`, `analyticsData`, `loading` variables.
   - `PatientRegistration.jsx`: unused `useapp` / `X`? (`X` is used).
   - `backend/start_backend.bat`, `frontend/start.bat`, `frontend/start.ps1`: hardcode `C:\Users\VICTUS\Downloads\...` paths from a different machine!

---

## 3. Files Requiring Modification / Creation

### Files to Create
- `backend/train_models.py` — Reproducible EDA, data cleaning, training, CV, hyperparameter tuning, evaluation, and serialization pipeline for Diabetes & Cardiovascular models.
- `backend/app/auth.py` — Secure password hashing (`scrypt`), HMAC-SHA256 signed JWT-compatible session tokens, role-based dependencies (`Admin`, `Doctor`), and audit logging helper.
- `backend/app/data_quality.py` — Clinical data validation, outlier/unit/range checks, duplicate detection, and transparent completeness scoring.
- `backend/app/routers/auth.py` — Login, current-user (`/me`), logout, and user management endpoints.
- `backend/app/routers/exports.py` — Authorized CSV export for patients & predictions.
- `backend/tests/test_api.py` — Comprehensive `pytest` suite covering auth, patients CRUD, data quality, ML predictions, explainability, model performance, reports, PDF export, alerts, and doctor proxy.
- `frontend/src/pages/LoginPage.jsx` — Clean clinical login page with role/demo credential guidance (for college demo).
- `frontend/src/pages/PatientsDirectory.jsx` (or integrated into Patient Management) — Search, pagination, view details, edit, delete with confirmation, completeness indicator, prediction/alert history.
- `frontend/src/__tests__/` — Vitest unit/component tests for API config, utils, and key flows.
- Root startup script `start_app.ps1` / `start_app.bat` and documentation files: `PROJECT_AUDIT.md`, `MODEL_DOCUMENTATION.md`, `TEST_REPORT.md`, `CHANGELOG.md`, updated `README.md`.

### Files to Modify
- **Backend:** `requirements.txt`, `.env.example`, `main.py`, `start_backend.bat`, `app/database.py`, `app/schemas.py`, `app/services/ml_service.py`, `app/routers/patients.py`, `app/routers/predict.py`, `app/routers/analytics.py`, `app/routers/reports.py`, `app/routers/alerts.py`, `app/routers/doctors.py`.
- **Frontend:** `package.json`, `.env.example`, `start.bat`, `start.ps1`, `src/App.jsx`, `src/context/AppContext.jsx`, `src/services/api.js`, `src/services/doctorService.js`, `src/components/Layout.jsx`, `src/components/DemoBanner.jsx`, `src/components/RiskBadge.jsx`, `src/pages/LandingPage.jsx`, `src/pages/Dashboard.jsx`, `src/pages/PatientRegistration.jsx`, `src/pages/DiabetesPrediction.jsx`, `src/pages/CardiovascularPrediction.jsx`, `src/pages/ExplainableAI.jsx`, `src/pages/ModelPerformance.jsx`, `src/pages/ClinicalAnalytics.jsx`, `src/pages/DoctorRecommendations.jsx`, `src/pages/AlertMonitoring.jsx`, `src/pages/PatientReport.jsx`.

---

## 4. Phased Implementation Plan

1. **Phase 1 (Current):** Project audit (`PROJECT_AUDIT.md`) & pre-audit backup (`scratch/finmedi_backup`).
2. **Phase 2 & 3 (Backend Core + ML Pipelines):**
   - Download & inspect Pima Diabetes and Cardiovascular Disease datasets into `backend/data/`.
   - Build `backend/train_models.py`, run real EDA/cleaning/CV/tuning/evaluation across Logistic Regression, Decision Tree, Random Forest, and Gradient Boosting; save best pipelines + held-out evaluation JSON + SHAP background/explainers into `backend/ml_models/`.
   - Upgrade `ml_service.py` to load trained pipelines, compute real SHAP values with exact feature alignment, and expose `explain` & `model-performance` data cleanly.
3. **Phase 4 & 5 (Database, Auth, Data Quality & All Backend Routers):**
   - Safe SQLite migration in `database.py` (preserving existing 8 patients & 5 alerts), foreign keys, indexes, `users`, `follow_ups`, `audit_logs`, opt-in `DEMO_MODE` seeding.
   - Implement `auth.py`, `data_quality.py`, patient CRUD + duplicate check + pagination, prediction persistence + alerts + follow-ups, genuine DB-driven `analytics.py`, dynamic `reports.py` + `fpdf2` PDF download endpoint, CSV export, and `doctors.py` verification.
4. **Phase 6 (Frontend Integration, Auth, All 11 Pages & UI/UX Polish):**
   - Fix `AppContext.jsx` (`backendConnected` starts as `'checking'`, real error propagation, auth session, retry).
   - Add Login route + protected routes, patient search/edit/delete/history management, patient selector & auto-BMI on prediction pages, real SHAP on `ExplainableAI.jsx`, real held-out metrics/ROC/CM on `ModelPerformance.jsx`, real DB analytics with working filters on `ClinicalAnalytics.jsx` & `Dashboard.jsx`, dynamic `PatientReport.jsx` with real PDF download & print, working `AlertMonitoring.jsx` actions & follow-ups, unified light clinical healthcare theme across all pages, remove dead buttons/unused code.
5. **Phase 7 & 8 (Testing, Windows Scripts & Final Docs):**
   - Run `pytest` backend suite, `vitest` frontend tests, `eslint`, `vite build`, live server end-to-end checks (and browser verification if available).
   - Update Windows scripts (`start_backend.bat`, `start.bat`, `start.ps1`, root `start_app.ps1`) and write `MODEL_DOCUMENTATION.md`, `TEST_REPORT.md`, `CHANGELOG.md`, `README.md`.
