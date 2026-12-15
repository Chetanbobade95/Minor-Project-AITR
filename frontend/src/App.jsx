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

function ProtectedRoute({ children }) {
  const { isAuthenticated, authLoading } = useApp()
  const location = useLocation()
  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Verifying session...</div>
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  return children
}

function RoleRoute({ allowedRoles, children }) {
  const { isAuthenticated, authLoading, user } = useApp()
  if (authLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">Checking permissions...</div>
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
  const { user, isAuthenticated, authLoading } = useApp()
  if (authLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading workspace...</div>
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
