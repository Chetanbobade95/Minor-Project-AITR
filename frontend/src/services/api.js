/**
 * MediPredict AI - Centralized API Service (v1)
 * Attaches JWT bearer token automatically when signed in.
 */
import axios from 'axios'
import { getApiBaseUrl, getHealthUrl, isApiConfigured } from '../utils/apiConfig.js'

export const TOKEN_STORAGE_KEY = 'medipredict_token'

const BASE_URL = getApiBaseUrl()
const MISSING_PROD_API_MSG =
  'Backend API URL (VITE_API_URL) is not configured for this production build. Set VITE_API_URL in Vercel and redeploy.'

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 90000,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  if (!isApiConfigured() || !BASE_URL) {
    return Promise.reject(new Error(MISSING_PROD_API_MSG))
  }
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch {
    // Ignore storage unavailability
  }
  return config
})

apiClient.interceptors.response.use(
  res => res,
  err => {
    const status = err.response?.status
    const isTimeoutOrNet = !err.response || err.code === 'ECONNABORTED'
    const rawMsg = err.response?.data?.detail || err.message || 'Network error'
    const msg = isTimeoutOrNet
      ? 'Server is waking up or temporarily unreachable. Please wait a moment and try again.'
      : rawMsg
    const wrapped = new Error(msg)
    wrapped.status = status
    wrapped.isNetworkError = isTimeoutOrNet
    return Promise.reject(wrapped)
  }
)

export const realApi = {
  async checkHealth() {
    const healthUrl = getHealthUrl()
    if (!healthUrl) {
      throw new Error(MISSING_PROD_API_MSG)
    }
    try {
      const res = await axios.get(healthUrl, { timeout: 90000 })
      return res.data
    } catch (err) {
      if (!err.response) {
        await new Promise((r) => setTimeout(r, 2000))
        const retry = await axios.get(healthUrl, { timeout: 90000 })
        return retry.data
      }
      throw err
    }
  },

  // ── Auth & Profile ──
  async registerUser(data) {
    const res = await apiClient.post('/auth/register', data)
    return res.data
  },
  async loginUser(data) {
    const res = await apiClient.post('/auth/login', data)
    return res.data
  },
  async getMe() {
    const res = await apiClient.get('/auth/me')
    return res.data
  },
  async refreshSession() {
    const res = await apiClient.post('/auth/refresh')
    return res.data
  },
  async getGoogleAuthConfig() {
    const res = await apiClient.get('/auth/google/config')
    return res.data
  },
  async googleSignIn(data) {
    const res = await apiClient.post('/auth/google', data)
    return res.data
  },
  async updateMe(data) {
    const res = await apiClient.put('/auth/me', data)
    return res.data
  },
  async updateLanguage(preferredLanguage) {
    const res = await apiClient.patch('/auth/language', {
      preferred_language: preferredLanguage,
    })
    return res.data
  },

  // ── Patients & History ──
  async registerPatient(data) {
    const res = await apiClient.post('/patients', data)
    return res.data
  },
  async getPatients() {
    const res = await apiClient.get('/patients')
    return res.data
  },
  async getHistory(patientId = null) {
    const res = await apiClient.get('/history', {
      params: patientId ? { patient_id: patientId } : undefined,
    })
    return res.data
  },
  async addHealthRecord(data) {
    const res = await apiClient.post('/history/records', data)
    return res.data
  },

  // ── Predictions & Analytics ──
  async predictDiabetes(data) {
    const res = await apiClient.post('/predict/diabetes', data)
    return res.data
  },
  async predictCardiovascular(data) {
    const res = await apiClient.post('/predict/cardiovascular', data)
    return res.data
  },
  async getAnalytics() {
    const res = await apiClient.get('/analytics')
    return res.data
  },
  async getModelPerformance() {
    const res = await apiClient.get('/model-performance')
    return res.data
  },
  async getReport(id) {
    const res = await apiClient.get(`/reports/${id}`)
    return res.data
  },
  async getAlerts() {
    const res = await apiClient.get('/alerts')
    return res.data
  },
  async markAlertRead(id) {
    const res = await apiClient.patch(`/alerts/${id}/read`)
    return res.data
  },
  // Patient 1:1 Profile
  async getMyPatientProfile() {
    const res = await apiClient.get('/patients/me')
    return res.data
  },
  async updateMyPatientProfile(data) {
    const res = await apiClient.put('/patients/me', data)
    return res.data
  },
  // Doctor Portal
  async getDoctorDashboard() {
    const res = await apiClient.get('/doctor/dashboard')
    return res.data
  },
  async getDoctorPatients() {
    const res = await apiClient.get('/doctor/patients')
    return res.data
  },
  async getDoctorPatientDetail(patientId) {
    const res = await apiClient.get(`/doctor/patients/${patientId}`)
    return res.data
  },
  async getDoctorProfile() {
    const res = await apiClient.get('/doctor/profile')
    return res.data
  },
  async updateDoctorProfile(data) {
    const res = await apiClient.put('/doctor/profile', data)
    return res.data
  },
  async getDoctorAvailability() {
    const res = await apiClient.get('/doctor/availability')
    return res.data
  },
  async createDoctorSlot(data) {
    const res = await apiClient.post('/doctor/availability', data)
    return res.data
  },
  async deleteDoctorSlot(slotId) {
    const res = await apiClient.delete(`/doctor/availability/${slotId}`)
    return res.data
  },
  async getDoctorAppointments() {
    const res = await apiClient.get('/doctor/appointments')
    return res.data
  },
  async updateDoctorAppointmentStatus(id, status) {
    const res = await apiClient.patch(`/doctor/appointments/${id}/status`, { status })
    return res.data
  },
  // Appointments & Portal Doctors
  async getPortalDoctors(params = {}) {
    const res = await apiClient.get('/appointments/doctors', { params })
    return res.data
  },
  async getPortalDoctorSlots(doctorId) {
    const res = await apiClient.get(`/appointments/doctors/${doctorId}/slots`)
    return res.data
  },
  async getAppointments() {
    const res = await apiClient.get('/appointments')
    return res.data
  },
  async bookAppointment(data) {
    const res = await apiClient.post('/appointments', data)
    return res.data
  },
  async cancelAppointment(id) {
    const res = await apiClient.patch(`/appointments/${id}/cancel`)
    return res.data
  },
  async rescheduleAppointment(id, newAvailabilityId) {
    const res = await apiClient.patch(`/appointments/${id}/reschedule`, {
      new_availability_id: newAvailabilityId,
    })
    return res.data
  },
  // Admin Portal
  async getAdminOverview() {
    const res = await apiClient.get('/admin/overview')
    return res.data
  },
  async getAdminUsers() {
    const res = await apiClient.get('/admin/users')
    return res.data
  },
  async getAdminDoctors() {
    const res = await apiClient.get('/admin/doctors')
    return res.data
  },
  async verifyDoctor(doctorId, credentialVerified) {
    const res = await apiClient.patch(`/admin/doctors/${doctorId}/verify`, {
      credential_verified: credentialVerified,
    })
    return res.data
  },
  async updateUserStatus(userId, isActive) {
    const res = await apiClient.patch(`/admin/users/${userId}/status`, {
      is_active: isActive,
    })
    return res.data
  },
  // Unified Dual Assessment & Explainable AI (SHAP)
  async predictDual(data) {
    const res = await apiClient.post('/predict/dual', data)
    return res.data
  },
  async getExplainableInsights(patientId = null) {
    const res = await apiClient.get('/predict/explainable', {
      params: patientId ? { patient_id: patientId } : {},
    })
    return res.data
  },
  // Smart Medical Report Scanner (OCR)
  async uploadMedicalReport(file, consentGranted = true, patientId = null) {
    const form = new FormData()
    form.append('file', file)
    form.append('consent_granted', String(consentGranted))
    if (patientId) form.append('patient_id', patientId)
    const res = await apiClient.post('/reports-scanner/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
    return res.data
  },
  async listMedicalReports(patientId = null) {
    const res = await apiClient.get('/reports-scanner', {
      params: patientId ? { patient_id: patientId } : {},
    })
    return res.data
  },
  async getMedicalReportDetail(reportId) {
    const res = await apiClient.get(`/reports-scanner/${reportId}`)
    return res.data
  },
  async confirmMedicalReport(reportId, items) {
    const res = await apiClient.put(`/reports-scanner/${reportId}/confirm`, { items })
    return res.data
  },
  // What-If Future Scenario Simulator
  async simulateWhatIf(data) {
    const res = await apiClient.post('/forecast/simulate', data)
    return res.data
  },
  async getForecastHistory(patientId = null) {
    const res = await apiClient.get('/forecast/history', {
      params: patientId ? { patient_id: patientId } : {},
    })
    return res.data
  },
  // PDF Download
  async downloadReportPdf(patientId) {
    const res = await apiClient.get(`/reports/${patientId}/pdf`, {
      responseType: 'blob',
    })
    return res.data
  },
}

const DEMO_MODE = false

export const api = realApi
export { DEMO_MODE, apiClient }
export default api
