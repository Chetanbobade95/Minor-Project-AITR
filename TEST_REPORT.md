# MediPredict AI — Test Report

**Test Date:** 2026-12-11  
**Environment:** Windows 11, Python 3.14.6 (`.venv`), Node.js / Vite 5.4.21, FastAPI + SQLite (`medipredict.db`), Live Chrome Browser E2E Verification.

---

## 1. Automated Backend Tests (`pytest`)

Command: `backend\.venv\Scripts\python.exe -m pytest -v` (run in `backend/` with isolated test database)

| Test Case | Scope Verified | Status |
|---|---|---|
| `test_health_and_models_loaded` | `/health` status, both ML pipelines loaded, SHAP explainers ready, `mode == "ml_active"` | PASSED |
| `test_auth_required_and_rbac` | 401 enforcement on protected endpoints, invalid login rejection, Doctor token `/me`, 403 RBAC on Admin-only endpoints | PASSED |
| `test_patient_self_registration_and_ownership_isolation` | Patient `/api/auth/register` (`201`), own `/api/patients/me` read/update, optional `"I don't know"` Diabetes imputation transparency, `403` isolation on other patient records/SHAP/analytics/admin endpoints | PASSED |
| `test_patient_crud_validation_and_duplicate_detection` | Unit/range validation (422), patient registration (201), duplicate detection (409), `PUT` edit, search pagination, Doctor 403 vs Admin 200 delete | PASSED |
| `test_predictions_shap_alerts_reports_pdf_and_exports` | Diabetes & CV ML predictions + real SHAP values, `/api/predict/explain/{id}`, alert deduplication, mark read, follow-ups, analytics, `/api/model-performance`, dynamic report JSON + `%PDF`, CSV export | PASSED |
| `test_missing_model_handling` | Verifies HTTP `503` honest unavailable error when `.joblib` pipeline is missing | PASSED |
| `test_adhoc_predictions_allowed_without_patient_id` | Verifies unlinked `"Ad-hoc Assessment"` Diabetes & CV predictions (`patient_id: null`) return `HTTP 200` and persist cleanly | PASSED |
| `test_health_tracker_measurements_reminders_and_ownership` | Verifies `/api/health-tracker/measurements` & `/reminders` validation (`sugar_context` required for sugar, `systolic > diastolic`), BMI calculation, report integration, CRUD persistence, and `403` cross-patient isolation | PASSED |

**Result:** `8 passed, 0 failed` (`7.48s`).

---

## 2. Automated Frontend Tests, Lint & Build

Commands run in `frontend/` after final edits:
- **Vitest (`npm run test`):** `3 test files passed, 8 tests passed` (`utils.test.js` 3 passed covering `apiConfig` + shared `calculateBmi`/`classifyBmi`; `localization.test.js` 3 passed; `i18n.test.js` 2 passed verifying 100% EN/HI key parity).
- **ESLint (`npm run lint`):** `eslint . --ext js,jsx --report-unused-disable-directives --max-warnings 0` exited `0` (`0` errors, `0` warnings).
- **Production Build (`npm run build`):** `vite build` transformed `2,204` modules in `4.71s`, zero chunk-size warnings (`index-*.js`: `443.49 KB`, `PatientHealthTracker`: `26.79 KB`, CSS: `46.92 KB`).

---

## 3. Safe SQLite Database Migration Check

Verified on `backend/medipredict.db`:
- Pre-existing records (`P001`–`P009`) were preserved during:
  1. Legacy `predictions.patient_id` nullable rebuild (`PRAGMA table_info(predictions)` -> `notnull = 0`, 5 existing rows intact).
  2. Non-destructive creation of `health_measurements` and `health_reminders` tables.

---

## 4. End-to-End Browser Verification (Live Chrome Session on `http://localhost:3000`)

1. **Public Homepage (`/` at `1280x800` and `390x844`):**
   - Verified `"Your Health Comes First."`, `"Patient Login"`, and `"Doctor Login"` (replaced `"Get Started"`); zero `"Find a Doctor"` references; zero horizontal overflow on desktop & mobile in both English and हिन्दी.
2. **Complete Patient Journey (`e2epatient1` / `Aarti Deshmukh`, `P010`):**
   - Self-registration (`/register` -> `POST /api/auth/register` `201`) -> landed on `/patient/dashboard` showing empty measurement states cleanly.
   - Completed Diabetes Health Check (`/patient/health-check/diabetes` -> `POST /api/predict/diabetes` `200`, `Lower Risk Pattern (7.5%)`).
   - Viewed `/patient/reports` (`GET /api/reports/P010` `200`), tested From/To date filters, and verified PDF download (`GET /api/reports/P010/pdf` `200`).
   - Checked `/patient/history` (`GET /api/predict/history` `200`).
   - Tested **Personal Health Tracker (`/patient/health-tracker`)**: logged `Blood Sugar 104 mg/dL (Fasting)`, `BP 122/78 mmHg`, `64 kg / 160 cm` (`POST /measurements` `201`); calculated & saved BMI `25 kg/m²` via shared BMI Calculator tab (`POST /measurements` `201`); created an in-app reminder (`POST /reminders` `201`), marked Done (`PUT /reminders/1` `200`), and confirmed persistence across reload.
   - Tested **Health Library (`/patient/health-guidance`)**: verified all 8 cards, category filter pills, `Medical Reference Reviewed: 11/12/2026 (IST)`, WHO/ICMR-NIN/MoHFW links, and हिन्दी translation.
   - Returned to `/patient/dashboard` and verified Personal Health Summary displayed `104 mg/dL (fasting)`, `122/78 mmHg`, `64 kg · BMI 25`, and `Lower Risk Pattern`. Logged out cleanly.
3. **Doctor & Admin Verification:**
   - **Doctor (`doctor`):** Verified `/doctor/dashboard`, `/doctor/patients/P010` (`Logged Health Measurements (2)`), `/doctor/patients/P001`, `/doctor/explainable-ai`, and `/doctor/alerts` (`HTTP 200`).
   - **Admin (`admin`):** Verified `/admin/dashboard` (6 consolidated cards), `/admin/models` cleanly redirects to `/admin/model-performance`, and `/admin/model-performance` loads genuine held-out metrics (`Diabetes ROC-AUC 0.823`, `Cardiovascular ROC-AUC 0.804`). Logged out cleanly to `/`.

### Summary
- **Browser Console Errors Observed:** `0`
- **Failed / Unexpected 4xx/5xx API Calls During Verified Flows:** `0`
