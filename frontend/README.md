# MediPredict AI — Frontend

> Machine Learning-Based Clinical Decision Support System (CDSS)

## 🏥 Overview
MediPredict AI is a professional healthcare SaaS web application for predicting the risk of Type-2 Diabetes and Cardiovascular Disease from structured patient health records.

**Tech Stack:** React 18 + Vite + Tailwind CSS + Recharts + Lucide React + Axios

---

## 🚀 Getting Started

### Prerequisites
- Node.js ≥ 18.x
- npm ≥ 9.x

### Installation
```bash
cd medipredict-ai
npm install
npm run dev
```
App runs at **http://localhost:3000**

---

## 📁 Project Structure

```
src/
├── App.jsx                     # Root router
├── main.jsx                    # Entry point
├── index.css                   # Tailwind + global styles
├── context/
│   └── AppContext.jsx           # Global state (patients, alerts, demo mode)
├── services/
│   └── api.js                  # Centralized API (mock + real backend)
├── components/
│   ├── Layout.jsx              # App shell with sidebar nav
│   ├── DemoBanner.jsx          # Demo mode indicator
│   ├── RiskBadge.jsx           # Risk level badge (Low/Moderate/High)
│   └── LoadingSpinner.jsx      # AI analysis loading state
└── pages/
    ├── LandingPage.jsx         # Public landing/marketing page
    ├── Dashboard.jsx           # Clinical dashboard with charts
    ├── PatientRegistration.jsx # Patient intake form
    ├── DiabetesPrediction.jsx  # Diabetes risk prediction module
    ├── CardiovascularPrediction.jsx # CV risk prediction module
    ├── ExplainableAI.jsx       # SHAP-style AI explanations
    ├── PatientReport.jsx       # Downloadable clinical report
    ├── ClinicalAnalytics.jsx   # Population analytics + charts
    ├── ModelPerformance.jsx    # ML model metrics + confusion matrix
    └── AlertMonitoring.jsx     # Clinical alert system
```

---

## 🔌 Backend Integration

The app runs in **Demo Mode** by default using realistic simulated data.

### To connect a real backend:
1. Open `src/services/api.js`
2. Set `const DEMO_MODE = false`
3. Configure `VITE_API_URL` in `.env`:
   ```
   VITE_API_URL=http://localhost:8000
   ```

### Expected Backend Endpoints:
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/patients` | Register new patient |
| GET | `/patients` | List all patients |
| POST | `/predict/diabetes` | Diabetes risk prediction |
| POST | `/predict/cardiovascular` | CV risk prediction |
| GET | `/analytics` | Analytics data |
| GET | `/model-performance` | ML metrics (real SHAP values) |
| GET | `/reports/{id}` | Patient report |

---

## ⚠️ Demo Mode

When `DEMO_MODE = true`:
- All predictions use a client-side scoring algorithm
- Charts display realistic sample data
- SHAP explanations are simulated
- Model performance metrics show "—" placeholders (**never fabricated**)
- A yellow "Demo Mode" banner is shown throughout the app

---

## 📊 Features

| Page | Description |
|------|-------------|
| Landing Page | Marketing page with hero, features, CTA |
| Dashboard | KPIs, risk charts, recent patients |
| Patient Registration | Intake form with validation + BMI calc |
| Diabetes Prediction | 8-parameter AI prediction + explanations |
| Cardiovascular Risk | 12-parameter CV risk assessment |
| Explainable AI | SHAP feature importance visualizations |
| Patient Report | Printable/downloadable clinical report |
| Clinical Analytics | Population-level charts and trends |
| Model Performance | Accuracy, sensitivity, confusion matrix |
| Alert Monitoring | High-risk patient alerts + watchlist |

---

## 🎨 Design System

- **Primary:** Navy Blue `#1e3a5f`
- **Secondary:** Teal `#0d9488`
- **Accent:** Blue `#3b82f6`
- **Risk Colors:** Emerald (Low), Amber (Moderate), Red (High)
- **Typography:** Inter (Google Fonts)
- **Components:** Rounded cards, smooth animations, responsive grid

---

## 📋 Notes

- Model performance metrics are intentionally left as placeholders — connect real evaluation results.
- Sensitivity is prioritized over Specificity to minimize false-negative clinical diagnoses.
- This frontend is designed to integrate with a FastAPI or Flask ML backend.
