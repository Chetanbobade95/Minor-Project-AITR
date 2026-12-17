import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AppProvider, useApp, getHomeRouteForRole } from './context/AppContext'
import { LanguageProvider } from './context/LanguageContext'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import Dashboard from './pages/Dashboard'
import PatientRegistration from './pages/PatientRegistration'
import PatientOnboarding from './pages/PatientOnboarding'
import DiabetesPrediction from './pages/DiabetesPrediction'
import CardiovascularPrediction from './pages/CardiovascularPrediction'
import UnifiedAssessment from './pages/UnifiedAssessment'
import ExplainableAI from './pages/ExplainableAI'
import MedicalReportScanner from './pages/MedicalReportScanner'
import WhatIfSimulator from './pages/WhatIfSimulator'
import PatientReport from './pages/PatientReport'
import ClinicalAnalytics from './pages/ClinicalAnalytics'
import ModelPerformance from './pages/ModelPerformance'
import AlertMonitoring from './pages/AlertMonitoring'
import DoctorRecommendations from './pages/DoctorRecommendations'
import HealthHistory from './pages/HealthHistory'
import ProfileSettings from './pages/ProfileSettings'
import DoctorDashboard from './pages/DoctorDashboard'
import DoctorPatients from './pages/DoctorPatients'
import DoctorProfileSettings from './pages/DoctorProfileSettings'
import AppointmentsPage from './pages/AppointmentsPage'
import AdminDashboard from './pages/AdminDashboard'
import AccessDenied from './pages/AccessDenied'
import Layout from './components/Layout'

function SessionPendingCard({ reconnecting, onRetry, onLogout }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-3">
        <div className="w-9 h-9 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-semibold text-slate-800">
          {reconnecting ? 'Reconnecting to your secure session...' : 'Verifying session...'}
        </p>
        <p className="text-xs text-slate-500">
          {reconnecting
            ? 'The server may be waking from idle. Your session is safely preserved.'
            : 'Please wait a moment while we restore your clinical workspace.'}
        </p>
        {reconnecting && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 rounded-xl bg-[#1e3a5f] text-white text-xs font-semibold hover:bg-[#162d4a]"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, authLoading, token, sessionReconnecting, retrySession, logout } = useApp()
  const location = useLocation()
  if (authLoading || (Boolean(token) && sessionReconnecting && !isAuthenticated)) {
    return <SessionPendingCard reconnecting={sessionReconnecting} onRetry={retrySession} onLogout={logout} />
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  return children
}

function RoleRoute({ allowedRoles, children }) {
  const { isAuthenticated, authLoading, user, token, sessionReconnecting, retrySession, logout } = useApp()
  if (authLoading || (Boolean(token) && sessionReconnecting && !isAuthenticated)) {
    return <SessionPendingCard reconnecting={sessionReconnecting} onRetry={retrySession} onLogout={logout} />
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  if (!allowedRoles.includes(user?.role)) {
    return <AccessDenied requiredRoles={allowedRoles} />
  }
  return children
}

function RoleHomeRedirect() {
  const { user, isAuthenticated, authLoading, token, sessionReconnecting, retrySession, logout } = useApp()
  if (authLoading || (Boolean(token) && sessionReconnecting && !isAuthenticated)) {
    return <SessionPendingCard reconnecting={sessionReconnecting} onRetry={retrySession} onLogout={logout} />
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return <Navigate to={getHomeRouteForRole(user)} replace />
}

function App() {
  return (
    <AppProvider>
      <LanguageProvider>
        <Router>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<RoleHomeRedirect />} />

            {/* Patient & Admin routes */}
            <Route path="onboarding" element={<RoleRoute allowedRoles={['patient']}><PatientOnboarding /></RoleRoute>} />
            <Route path="dashboard" element={<RoleRoute allowedRoles={['patient', 'admin']}><Dashboard /></RoleRoute>} />
            <Route path="predict/diabetes" element={<RoleRoute allowedRoles={['patient', 'admin']}><DiabetesPrediction /></RoleRoute>} />
            <Route path="predict/cardiovascular" element={<RoleRoute allowedRoles={['patient', 'admin']}><CardiovascularPrediction /></RoleRoute>} />
            <Route path="assess/unified" element={<RoleRoute allowedRoles={['patient', 'admin']}><UnifiedAssessment /></RoleRoute>} />
            <Route path="predict/unified" element={<Navigate to="/app/assess/unified" replace />} />
            <Route path="explainable-ai" element={<RoleRoute allowedRoles={['patient', 'doctor', 'admin']}><ExplainableAI /></RoleRoute>} />
            <Route path="reports/scanner" element={<RoleRoute allowedRoles={['patient', 'admin']}><MedicalReportScanner /></RoleRoute>} />
            <Route path="forecast" element={<RoleRoute allowedRoles={['patient', 'admin']}><WhatIfSimulator /></RoleRoute>} />
            <Route path="doctors" element={<RoleRoute allowedRoles={['patient', 'admin']}><DoctorRecommendations /></RoleRoute>} />
            <Route path="appointments" element={<RoleRoute allowedRoles={['patient', 'admin']}><AppointmentsPage /></RoleRoute>} />

            {/* Shared role-filtered clinical routes */}
            <Route path="history" element={<RoleRoute allowedRoles={['patient', 'admin']}><HealthHistory /></RoleRoute>} />
            <Route path="reports" element={<RoleRoute allowedRoles={['patient', 'doctor', 'admin']}><PatientReport /></RoleRoute>} />
            <Route path="alerts" element={<RoleRoute allowedRoles={['patient', 'doctor', 'admin']}><AlertMonitoring /></RoleRoute>} />
            <Route path="profile" element={<RoleRoute allowedRoles={['patient', 'admin']}><ProfileSettings /></RoleRoute>} />
            <Route path="settings" element={<RoleRoute allowedRoles={['patient', 'admin']}><ProfileSettings /></RoleRoute>} />

            {/* Doctor portal routes */}
            <Route path="doctor/dashboard" element={<RoleRoute allowedRoles={['doctor', 'admin']}><DoctorDashboard /></RoleRoute>} />
            <Route path="doctor/patients" element={<RoleRoute allowedRoles={['doctor', 'admin']}><DoctorPatients /></RoleRoute>} />
            <Route path="doctor/records" element={<RoleRoute allowedRoles={['doctor', 'admin']}><DoctorPatients /></RoleRoute>} />
            <Route path="doctor/appointments" element={<RoleRoute allowedRoles={['doctor', 'admin']}><AppointmentsPage /></RoleRoute>} />
            <Route path="doctor/followups" element={<RoleRoute allowedRoles={['doctor', 'admin']}><AlertMonitoring /></RoleRoute>} />
            <Route path="doctor/profile" element={<RoleRoute allowedRoles={['doctor']}><DoctorProfileSettings /></RoleRoute>} />

            {/* Admin-only routes */}
            <Route path="admin/dashboard" element={<RoleRoute allowedRoles={['admin']}><AdminDashboard /></RoleRoute>} />
            <Route path="patients/register" element={<RoleRoute allowedRoles={['admin']}><PatientRegistration /></RoleRoute>} />
            <Route path="analytics" element={<RoleRoute allowedRoles={['admin']}><ClinicalAnalytics /></RoleRoute>} />
            <Route path="model-performance" element={<RoleRoute allowedRoles={['admin']}><ModelPerformance /></RoleRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
      </LanguageProvider>
    </AppProvider>
  )
}

export default App
