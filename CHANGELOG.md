# Changelog — MediPredict AI Audit & Redesign

## [3.0.0] — 2026-12-11 — Patient-First Bilingual 3-Portal Redesign

### Added
- **Role-Separated Portals (`Patient`, `Doctor`, `Admin`):**
  - **Patient Portal (`/patient/*`):** `PatientLayout.jsx`, `PatientHome.jsx`, `PatientHealthCheckWizard.jsx` (5-step guided check with plain-language explanations, auto-BMI, transparent `"I don't know"` guidance/optional lab imputation), `PatientFriendlyReport.jsx` (A4 downloadable PDF), `PatientHealthHistory.jsx`, `PatientHealthGuidance.jsx` (8 everyday habit cards), `PatientProfilePage.jsx` (`/api/patients/me`), `PatientHelpPage.jsx`.
  - **Patient Self-Registration (`PatientSelfRegisterPage.jsx`, `POST /api/auth/register`):** Creates linked `PatientDB` (`P###`) + `UserDB` (`Patient` role) atomically with preferred language and immediate authenticated session.
  - **Admin Portal (`/admin/*`):** `AdminLayout.jsx`, `AdminOverviewPage.jsx` (`/api/auth/admin/overview`), `AdminUsersPage.jsx` (`GET/POST/PATCH /api/auth/users`), `AdminDataQualityPage.jsx`, `AdminAuditLogsPage.jsx`, plus Admin-scoped `ModelPerformance.jsx`.
  - **Doctor Portal (`/doctor/*`):** Dedicated clinical routes for Dashboard, Patient Records, Predictions, Explainable AI (SHAP), Clinical Analytics, Reports, Alerts, and Facility Finder.
- **Complete English / Hindi Bilingual Support (`frontend/src/i18n/`):**
  - Added `i18next` + `react-i18next` with `en.json`, `hi.json`, `LanguageSwitcher.jsx`, persisted `preferred_language` via `PATCH /api/auth/me/preferences`, and automated Vitest key-parity check (`src/__tests__/i18n.test.js`).
- **Patient Ownership Enforcement (`backend/app/auth.py`):**
  - Added `assert_patient_access()` across `patients.py`, `predict.py`, `reports.py`, `alerts.py` so `Patient` tokens can only read/update their own records and receive `403` on clinical/admin endpoints (`predict/explain`, `analytics`, `exports`, `model-performance`, `auth/users`, `auth/audit-logs`, `auth/admin/overview`).

### Changed / Improved
- **Landing Page (`LandingPage.jsx`):** Replaced technical clinical landing framing with a welcoming healthcare landing page featuring Start Health Check, Diabetes Check, Heart Check, Find a Doctor, How It Works, FAQ, Privacy Notice, Medical Disclaimer, and EN/हिन्दी toggle.
- **Doctor Finder (`DoctorCard.jsx`, `DoctorRecommendations.jsx`):** Removed unverified `"Book Appointment"` button and hid technical `"Demo Sample"` / synthetic scenario presets from the `Patient` role.
- **Imputation Transparency (`backend/app/schemas.py`, `ml_service.py`):** Made secondary optional Diabetes lab inputs (`blood_pressure`, `skin_thickness`, `insulin`, `diabetes_pedigree_function`, `pregnancies`) accept `null` so `"I don't know"` uses the trained pipeline's median imputer explicitly (`imputed_fields`), while refusing prediction if core required inputs (`glucose`, `bmi`, `age`) are missing.

### Fixed
- **Admin Overview Runtime Error (`AppContext.jsx`):** Exported `checkBackendHealth` from `AppContext.Provider` so `AdminOverviewPage` refreshes live ML status and activity counts cleanly.
- **Landing Page Hindi Header Button (`LandingPage.jsx`):** Localized `"Open Portal"` (`"पोर्टल खोलें"` in Hindi).

## [3.1.0] — 2026-12-11 — Premium Indian Healthcare UI/UX & Localization Upgrade

### Added
- **Indian Healthcare Photography & WebP Asset Library (`frontend/public/images/`):**
  - Added 8 compressed WebP assets across `doctors/`, `patients/`, `healthcare/`, `lifestyle/`, `banners/`, and `illustrations/` (`12 KB – 148 KB`) rendered via reusable `HealthcareImage.jsx`.
- **Indian Localization Utilities (`frontend/src/utils/indianLocalization.js`, `src/__tests__/localization.test.js`):**
  - Standardized `DD/MM/YYYY` dates, `Asia/Kolkata` (`IST`) timestamps, 6-digit Indian PIN code validation (`^[1-9][0-9]{5}$`), `+91 XXXXX XXXXX` phone formatting, and Indian States/UTs support in `LocationSelector.jsx`.
- **Landing Page & Guidance Redesign (`LandingPage.jsx`, `PatientHealthGuidance.jsx`, `en.json`, `hi.json`):**
  - Upgraded Hero section (`Understand Your Health. Take Informed Steps.`), 6 balanced Healthcare Services cards, 4-step How It Works row, Indian clinic/family/vitals visual showcase, 3-column Footer, and culturally tailored Indian nutrition/walking/yoga guidance.
- **Typography & Design System (`index.html`, `tailwind.config.js`, `index.css`):**
  - Added `Plus Jakarta Sans`, `Inter`, and `Noto Sans Devanagari`, cohesive `#0D9488`/`#0F766E`/`#2563EB`/`#0F172A`/`#F8FAFC` healthcare tokens, and subtle borders.

### Fixed
- **Desktop Sidebar Accessibility (`PatientLayout.jsx`, `AdminLayout.jsx`):** Added sticky viewport height so `Logout` stays reachable within `800px` screens.
- **Patient Home Mobile & Desktop Card Wrapping (`PatientHome.jsx`):** Stacked summary card titles above status pills to prevent title squeezing and ensured welcome banner image renders visibly on both mobile and desktop.
- **Doctor Dashboard Table Overflow (`Dashboard.jsx`):** Compacted `Recent Registered Patients` columns so the table fits cleanly inside its container at `1280x800` without horizontal clipping.

---

## [2.0.0] — 2026-12-10 — Clinical Audit, Real ML & Security Upgrade

### Added
- **Reproducible ML Pipelines (`backend/train_models.py`, `backend/app/services/ml_features.py`):**
  - Downloaded and cleaned Pima Indians Diabetes (`768` rows) and Kaggle Cardiovascular Disease (`70,000` raw -> `68,610` clean rows).
  - Evaluated Logistic Regression, Decision Tree, Random Forest, and Gradient Boosting with 5-fold Stratified CV + GridSearchCV and held-out 20% test evaluation.
  - Serialized best pipelines, SHAP background samples, and `model_evaluation.json` into `backend/ml_models/`.
- **Authentication, RBAC & Audit Logging (`backend/app/auth.py`, `backend/app/routers/auth.py`, `frontend/src/pages/LoginPage.jsx`):**
  - `scrypt` password hashing, HMAC-SHA256 bearer tokens with expiration, role-based access control, protected React routes, and `audit_logs` tracking.
- **Data Quality Validation (`backend/app/data_quality.py`):**
  - Unit checks (meters vs cm, mmol/L vs mg/dL), physiological constraints (`diastolic < systolic`), duplicate patient detection, and weighted completeness score (`0–100%`).
- **PDF Reports & CSV Exports (`backend/app/routers/reports.py`, `backend/app/routers/exports.py`):**
  - Server-side A4 PDF report download (`/api/reports/{id}/pdf` via `fpdf2`) and authorized CSV exports (`/api/exports/patients.csv`, `/api/exports/predictions.csv`).

### Fixed
- **ML & SHAP Bugs:** Fixed inverted Kaggle gender encoding (`1=Female, 2=Male`), eliminated hardcoded model names and misaligned SHAP index mapping, and removed fake rule-based scoring + deterministic jitter (`% 7 - 3`).
- **Frontend-Backend Integration (`AppContext.jsx`, `api.js`):** Fixed initial `backendConnected` state (`'checking'`), stopped swallowing registration/alert errors, and removed `FALLBACK_PATIENTS` from live state.
- **Interactive Map & Navigation:** Fixed Leaflet map initialization (`InteractiveDoctorMap.jsx`), fixed `LoginPage` render-time `navigate()`, wired authenticated `apiClient` in `doctorService.js`, and added portable Windows scripts.
