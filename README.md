# MediPredict AI — Bilingual Patient-First Healthcare & Clinical Decision Support Platform

MediPredict AI is a full-stack Machine Learning Healthcare Platform featuring **three role-based portals** (**Patient**, **Doctor**, and **Admin**), complete **English + Hindi** bilingual support (`i18next`), real **Scikit-Learn Gradient Boosting** disease screening pipelines with **SHAP** explainability, live SQLite persistence, and A4 PDF reports.

> **Clinical Disclaimer:** MediPredict AI is an educational health-awareness and clinical decision-support prototype using synthetic demonstration records. It does **not** provide medical diagnoses, prescriptions, or clinical certification.

---

## Role-Based Architecture

1. **Patient Portal (`/patient/*`):**
   - Clean, jargon-free interface (`Home`, `Health Check`, `Health Tracker`, `My Health Reports`, `Health History`, `Health Library`, `My Profile`, `Help & Support`).
   - 5-step guided **Health Check** wizard with plain-language explanations, automatic BMI calculation (`utils/bmi.js`), and transparent **"I don't know"** guidance for unmeasured lab readings.
   - **Personal Health Tracker (`/patient/health-tracker`):** Log Blood Sugar (explicitly separated by `Fasting`, `Random`, `Post-Meal`), Blood Pressure, Weight, Height, BMI (with South Asian/ICMR & WHO context and 1-click save), and **In-App Health Reminders**.
   - **Health Awareness Library (`/patient/health-guidance`):** Bilingual English + Hindi educational cards covering Diabetes, Heart Health, BP, Blood Sugar, Indian diet habits, activity/yoga, sleep/stress, and preventive checkups citing WHO, ICMR-NIN, and India MoHFW.
   - Strict ownership isolation (`patient` can access only their own profile, measurements, reminders, predictions, alerts, and A4 PDF reports); technical ML charts (SHAP, confusion matrix, ROC, training metrics) are hidden from Patients.
2. **Doctor Portal (`/doctor/*`):**
   - Full clinical workspace: `Doctor Dashboard`, `Patient Records` (with patient-logged Health Tracker readings & prediction history), `Register Patient`, `Diabetes Prediction`, `Cardiovascular Risk`, `Explainable AI (SHAP)`, `Clinical Analytics`, `Clinical Reports`, `Alerts & Follow-ups`, and `My Profile`.
3. **Admin Portal (`/admin/*`):**
   - Lightweight governance & Data Science workspace: `System Overview`, `Users & Roles`, `Datasets`, `Model Performance` (held-out ROC-AUC, confusion matrix, algorithm comparison), `Data Quality Monitor`, `System Health`, and `Audit Logs`.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS 3, `i18next` + `react-i18next`, Recharts, Axios, Lucide React (with route-level `React.lazy` code splitting)
- **Backend:** FastAPI, Uvicorn, SQLAlchemy 1.4 (SQLite), Pydantic 2, `fpdf2`, `httpx`
- **Machine Learning:** Scikit-Learn, Pandas, NumPy, Joblib, SHAP (`0.45+`)
- **Testing & Quality:** `pytest`, `vitest`, ESLint (`--max-warnings 0`), Live Chrome E2E Verification

---

## Project Structure

```text
finmedi/
├── backend/
│   ├── app/
│   │   ├── auth.py              # scrypt hashing, HMAC-SHA256 tokens, RBAC, patient ownership checks, audit logs
│   │   ├── data_quality.py      # Range/unit validation, duplicate check, patient completeness scoring
│   │   ├── database.py          # SQLAlchemy ORM (including health_measurements & health_reminders) + safe migrations
│   │   ├── schemas.py           # Pydantic v2 schemas (self-registration, optional unknown Diabetes inputs, tracker, reports)
│   │   ├── routers/             # auth, patients, predict, health_tracker, analytics, reports, alerts, exports
│   │   └── services/            # ml_features.py (shared), ml_service.py (pipelines + SHAP)
│   ├── data/                    # Public datasets (pima_diabetes.csv, cardio_train.csv)
│   ├── ml_models/               # Trained .joblib pipelines, shap_background.joblib, model_evaluation.json
│   ├── tests/test_api.py        # pytest integration & unit test suite
│   ├── train_models.py          # Reproducible EDA, CV, tuning & evaluation pipeline
│   ├── main.py                  # FastAPI entry point
│   └── start_backend.bat        # Windows backend startup script
├── frontend/
│   ├── src/
│   │   ├── i18n/                # index.js, en.json, hi.json (English & Hindi translations)
│   │   ├── context/AppContext.jsx # Auth state, roleHomePath helper, global backend status
│   │   ├── services/api.js      # Axios client & domain API modules
│   │   ├── hooks/               # useUnsavedChanges.js
│   │   ├── utils/               # apiConfig.js, bmi.js (shared), indianLocalization.js
│   │   ├── components/          # PatientLayout, Layout (Doctor), AdminLayout, Breadcrumbs,
│   │   │                        # HealthcareImage, LanguageSwitcher, RiskBadge, LoadingSpinner, ...
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx, LoginPage.jsx, PatientSelfRegisterPage.jsx, UnauthorizedPage.jsx, NotFoundPage.jsx
│   │   │   ├── patient/         # PatientHome, PatientHealthCheckHub, PatientHealthCheckWizard,
│   │   │   │                    # PatientHealthTracker, PatientCheckResultPage, PatientFriendlyReport,
│   │   │   │                    # PatientHealthHistory, PatientHealthGuidance, PatientProfilePage, PatientHelpPage
│   │   │   ├── doctor/          # DoctorPatientDetailPage, DoctorPredictionsHub, DoctorProfilePage
│   │   │   ├── admin/           # AdminOverviewPage, AdminUsersPage, AdminDatasetsPage,
│   │   │   │                    # AdminDataQualityPage, AdminSystemHealthPage, AdminAuditLogsPage
│   │   │   └── ...              # Shared clinical pages (Dashboard, PatientsDirectory, PatientRegistration,
│   │   │                        # DiabetesPrediction, CardiovascularPrediction, ExplainableAI, ClinicalAnalytics,
│   │   │                        # ModelPerformance, AlertMonitoring, PatientReport)
│   │   └── __tests__/           # Vitest unit tests (utils.test.js, i18n.test.js, localization.test.js)
│   ├── start.bat / start.ps1    # Windows frontend startup scripts
│   └── vite.config.js           # Proxies /api & /health to localhost:8000
├── start_app.ps1                # Root Windows full-stack launcher
├── DEPLOYMENT_GUIDE.md          # GitHub, Vercel, Render & Neon PostgreSQL deployment guide
├── FEATURE_COMPARISON.md
├── CODE_OPTIMIZATION_REPORT.md
├── PROJECT_AUDIT.md
├── MODEL_DOCUMENTATION.md
├── ROUTING_IMPROVEMENTS.md
├── UI_UX_IMPROVEMENTS.md
├── TEST_REPORT.md
└── CHANGELOG.md
```

---

## Quick Start (Windows)

### 1. Backend Setup & Model Training
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
# Review backend\.env for SEED_PATIENT_*, SEED_DOCTOR_*, and SEED_ADMIN_* demo credentials
.\.venv\Scripts\python.exe train_models.py
.\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
```

### 2. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```

### 3. Convenient Launchers
- **Both servers at once:** Run `.\start_app.ps1` from the repository root.
- **Individual scripts:** `backend\start_backend.bat`, `frontend\start.bat`, or `frontend\start.ps1`.
- **URLs:**
  - Frontend App: http://localhost:3000/
  - Backend API Docs: http://localhost:8000/docs
  - Health Check: http://localhost:8000/health

---

## Testing Commands

```powershell
# Backend integration tests
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend unit tests, lint, and production build
cd ..\frontend
npm run test
npm run lint
npm run build
```

---

## Environment Variables & Security Notes

- **Backend (`backend/.env`):**
  - `DATABASE_URL` (defaults to SQLite `medipredict.db`)
  - `AUTH_SECRET_KEY`, `AUTH_TOKEN_TTL_SECONDS`
  - `SEED_PATIENT_USERNAME` / `SEED_PATIENT_PASSWORD`, `SEED_DOCTOR_USERNAME` / `SEED_DOCTOR_PASSWORD`, `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD`
  - `DEMO_MODE=false` (set to `true` only if you want an empty DB seeded with synthetic demo patients)
- **Frontend (`frontend/.env.local`):**
  - `VITE_API_URL` (leave empty locally to use Vite's `/api` proxy; set to your Render backend URL in production on Vercel).

---

## Deployment Configuration

- **Full Cloud Guide:** See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for step-by-step GitHub, Vercel, Render, and Neon PostgreSQL setup.
- **Backend (Render):** Configured in `render.yaml` (`rootDir: backend`, `PYTHON_VERSION: 3.12.8`, `buildCommand: pip install -r requirements.txt`, `startCommand: uvicorn main:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /health`).
- **Frontend (Vercel):** Set Root Directory to `frontend` (`frontend/vercel.json` handles SPA rewrites) and configure `VITE_API_URL` to the deployed backend URL.
