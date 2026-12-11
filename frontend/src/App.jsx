import React, { Suspense, lazy } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AppProvider, useApp, roleHomePath } from './context/AppContext'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import PatientSelfRegisterPage from './pages/PatientSelfRegisterPage'
import UnauthorizedPage from './pages/UnauthorizedPage'
import NotFoundPage from './pages/NotFoundPage'

import Layout from './components/Layout'
import PatientLayout from './components/PatientLayout'
import AdminLayout from './components/AdminLayout'
import LoadingSpinner from './components/LoadingSpinner'
import ScrollToTop from './components/ScrollToTop'

import PatientHome from './pages/patient/PatientHome'
import PatientHealthCheckHub from './pages/patient/PatientHealthCheckHub'

// Route-level code splitting for heavy charts, wizards, and Admin/Doctor views
const PatientHealthCheckWizard = lazy(() => import('./pages/patient/PatientHealthCheckWizard'))
const PatientHealthTracker = lazy(() => import('./pages/patient/PatientHealthTracker'))
const PatientCheckResultPage = lazy(() => import('./pages/patient/PatientCheckResultPage'))
const PatientFriendlyReport = lazy(() => import('./pages/patient/PatientFriendlyReport'))
const PatientHealthHistory = lazy(() => import('./pages/patient/PatientHealthHistory'))
const PatientHealthGuidance = lazy(() => import('./pages/patient/PatientHealthGuidance'))
const PatientProfilePage = lazy(() => import('./pages/patient/PatientProfilePage'))
const PatientHelpPage = lazy(() => import('./pages/patient/PatientHelpPage'))

const Dashboard = lazy(() => import('./pages/Dashboard'))
const PatientsDirectory = lazy(() => import('./pages/PatientsDirectory'))
const PatientRegistration = lazy(() => import('./pages/PatientRegistration'))
const DoctorPatientDetailPage = lazy(() => import('./pages/doctor/DoctorPatientDetailPage'))
const DoctorPredictionsHub = lazy(() => import('./pages/doctor/DoctorPredictionsHub'))
const DoctorProfilePage = lazy(() => import('./pages/doctor/DoctorProfilePage'))
const DiabetesPrediction = lazy(() => import('./pages/DiabetesPrediction'))
const CardiovascularPrediction = lazy(() => import('./pages/CardiovascularPrediction'))
const ExplainableAI = lazy(() => import('./pages/ExplainableAI'))
const PatientReport = lazy(() => import('./pages/PatientReport'))
const ClinicalAnalytics = lazy(() => import('./pages/ClinicalAnalytics'))
const AlertMonitoring = lazy(() => import('./pages/AlertMonitoring'))

const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'))
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'))
const AdminDatasetsPage = lazy(() => import('./pages/admin/AdminDatasetsPage'))
const ModelPerformance = lazy(() => import('./pages/ModelPerformance'))
const AdminDataQualityPage = lazy(() => import('./pages/admin/AdminDataQualityPage'))
const AdminSystemHealthPage = lazy(() => import('./pages/admin/AdminSystemHealthPage'))
const AdminAuditLogsPage = lazy(() => import('./pages/admin/AdminAuditLogsPage'))

function PageFallback() {
  return (
    <div className="py-16 flex items-center justify-center">
      <LoadingSpinner message="Loading…" />
    </div>
  )
}

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, authChecking, user } = useApp()
  const location = useLocation()

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <LoadingSpinner message="Verifying session…" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <UnauthorizedPage />
  }

  return children
}

function LegacyAppRedirect() {
  const { isAuthenticated, authChecking, user } = useApp()
  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <LoadingSpinner message="Verifying session…" />
      </div>
    )
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <Navigate to={roleHomePath(user?.role)} replace />
}

function App() {
  return (
    <AppProvider>
      <Router>
        <ScrollToTop />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<PatientSelfRegisterPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Patient Portal */}
            <Route
              path="/patient"
              element={
                <ProtectedRoute allowedRoles={['Patient']}>
                  <PatientLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/patient/dashboard" replace />} />
              <Route path="dashboard" element={<PatientHome />} />
              <Route path="home" element={<Navigate to="/patient/dashboard" replace />} />
              <Route path="health-check" element={<PatientHealthCheckHub />} />
              <Route path="health-check/diabetes" element={<PatientHealthCheckWizard fixedType="diabetes" />} />
              <Route path="health-check/heart" element={<PatientHealthCheckWizard fixedType="cardiovascular" />} />
              <Route path="health-check/results/:id" element={<PatientCheckResultPage />} />
              <Route path="health-tracker" element={<PatientHealthTracker />} />
              <Route path="reports" element={<PatientFriendlyReport />} />
              <Route path="reports/:id" element={<PatientFriendlyReport />} />
              <Route path="history" element={<PatientHealthHistory />} />
              <Route path="health-guidance" element={<PatientHealthGuidance />} />
              <Route path="guidance" element={<Navigate to="/patient/health-guidance" replace />} />
              <Route path="profile" element={<PatientProfilePage />} />
              <Route path="support" element={<PatientHelpPage />} />
              <Route path="help" element={<Navigate to="/patient/support" replace />} />
            </Route>

            {/* Doctor Portal */}
            <Route
              path="/doctor"
              element={
                <ProtectedRoute allowedRoles={['Doctor', 'Admin']}>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/doctor/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="patients" element={<PatientsDirectory />} />
              <Route path="patients/register" element={<PatientRegistration />} />
              <Route path="patients/:id" element={<DoctorPatientDetailPage />} />
              <Route path="predictions" element={<DoctorPredictionsHub />} />
              <Route path="predictions/diabetes" element={<DiabetesPrediction />} />
              <Route path="predictions/cardiovascular" element={<CardiovascularPrediction />} />
              <Route path="predict/diabetes" element={<Navigate to="/doctor/predictions/diabetes" replace />} />
              <Route path="predict/cardiovascular" element={<Navigate to="/doctor/predictions/cardiovascular" replace />} />
              <Route path="analytics" element={<ClinicalAnalytics />} />
              <Route path="explainable-ai" element={<ExplainableAI />} />
              <Route path="alerts" element={<AlertMonitoring />} />
              <Route path="reports" element={<PatientReport />} />
              <Route path="profile" element={<DoctorProfilePage />} />
            </Route>

            {/* Admin Portal */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminOverviewPage />} />
              <Route path="overview" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="datasets" element={<AdminDatasetsPage />} />
              <Route path="models" element={<Navigate to="/admin/model-performance" replace />} />
              <Route path="model-performance" element={<ModelPerformance />} />
              <Route path="data-quality" element={<AdminDataQualityPage />} />
              <Route path="system-health" element={<AdminSystemHealthPage />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
              <Route path="settings" element={<Navigate to="/admin/dashboard" replace />} />
            </Route>

            {/* Legacy /app fallback & 404 */}
            <Route path="/app/*" element={<LegacyAppRedirect />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </Router>
    </AppProvider>
  )
}

export default App
