/**
 * MediPredict AI — Centralized API Service
 * Connects to the live FastAPI backend at /api (local Vite proxy) or VITE_API_URL in production.
 * Never swallows errors or returns fabricated fallback data.
 */
import axios from 'axios'
import { getApiBaseUrl, getHealthUrl, isApiConfigured } from '../utils/apiConfig.js'

const BASE_URL = getApiBaseUrl()
export const TOKEN_STORAGE_KEY = 'medipredict_access_token'
export const USER_STORAGE_KEY = 'medipredict_user'

const MISSING_PROD_API_MSG =
  'Backend API URL (VITE_API_URL) is not configured for this production build. Set VITE_API_URL in Vercel and redeploy.'

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  if (!isApiConfigured() || !BASE_URL) {
    const err = new Error(MISSING_PROD_API_MSG)
    err.status = 500
    return Promise.reject(err)
  }
  const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_STORAGE_KEY) : null
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      const isLoginReq = (err.config?.url || '').includes('/auth/login')
      if (!isLoginReq) {
        window.dispatchEvent(new CustomEvent('medipredict:unauthorized'))
      }
    }
    const detail = err.response?.data?.detail
    const msg =
      (Array.isArray(detail) ? detail.map((d) => d.msg || JSON.stringify(d)).join('; ') : detail) ||
      err.message ||
      'Network error'
    const wrapped = new Error(msg)
    wrapped.status = err.response?.status
    return Promise.reject(wrapped)
  }
)

function triggerBlobDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.URL.revokeObjectURL(url)
}

export const api = {
  async checkHealth() {
    const healthUrl = getHealthUrl()
    if (!healthUrl) {
      throw new Error(MISSING_PROD_API_MSG)
    }
    const res = await axios.get(healthUrl, { timeout: 25000 })
    return res.data
  },

  // Auth & Admin
  async registerPatientAccount(data) {
    const res = await apiClient.post('/auth/register', data)
    return res.data
  },
  async login(username, password) {
    const res = await apiClient.post('/auth/login', { username, password })
    return res.data
  },
  async getMe() {
    const res = await apiClient.get('/auth/me')
    return res.data
  },
  async updateLanguagePreference(preferred_language) {
    const res = await apiClient.patch('/auth/me/preferences', { preferred_language })
    return res.data
  },
  async logout() {
    const res = await apiClient.post('/auth/logout')
    return res.data
  },
  async getUsers() {
    const res = await apiClient.get('/auth/users')
    return res.data
  },
  async createUser(data) {
    const res = await apiClient.post('/auth/users', data)
    return res.data
  },
  async updateUser(id, data) {
    const res = await apiClient.patch(`/auth/users/${id}`, data)
    return res.data
  },
  async getAdminOverview() {
    const res = await apiClient.get('/auth/admin/overview')
    return res.data
  },
  async getAuditLogs(limit = 50) {
    const res = await apiClient.get('/auth/audit-logs', { params: { limit } })
    return res.data
  },

  // Patients
  async getMyProfile() {
    const res = await apiClient.get('/patients/me')
    return res.data
  },
  async updateMyProfile(data) {
    const res = await apiClient.put('/patients/me', data)
    return res.data
  },
  async getPatients(params = {}) {
    const res = await apiClient.get('/patients', { params })
    return res.data
  },
  async getPatient(id) {
    const res = await apiClient.get(`/patients/${encodeURIComponent(id)}`)
    return res.data
  },
  async validatePatient(data) {
    const res = await apiClient.post('/patients/validate', data)
    return res.data
  },
  async registerPatient(data) {
    const res = await apiClient.post('/patients', data)
    return res.data
  },
  async updatePatient(id, data) {
    const res = await apiClient.put(`/patients/${encodeURIComponent(id)}`, data)
    return res.data
  },
  async deletePatient(id) {
    const res = await apiClient.delete(`/patients/${encodeURIComponent(id)}`)
    return res.data
  },

  // Predictions & Explainability
  async predictDiabetes(data) {
    const res = await apiClient.post('/predict/diabetes', data)
    return res.data
  },
  async predictCardiovascular(data) {
    const res = await apiClient.post('/predict/cardiovascular', data)
    return res.data
  },
  async getPredictionHistory(params = {}) {
    const res = await apiClient.get('/predict/history', { params })
    return res.data
  },
  async getExplainability(patientId) {
    const res = await apiClient.get(`/predict/explain/${encodeURIComponent(patientId)}`)
    return res.data
  },

  // Analytics & Model Performance
  async getAnalytics(params = {}) {
    const res = await apiClient.get('/analytics', { params })
    return res.data
  },
  async getModelPerformance() {
    const res = await apiClient.get('/model-performance')
    return res.data
  },

  // Reports & PDF
  async getReport(id) {
    const res = await apiClient.get(`/reports/${encodeURIComponent(id)}`)
    return res.data
  },
  async downloadReportPdf(id, filename) {
    const res = await apiClient.get(`/reports/${encodeURIComponent(id)}/pdf`, {
      responseType: 'blob',
    })
    triggerBlobDownload(new Blob([res.data], { type: 'application/pdf' }), filename || `Report-${id}.pdf`)
  },

  // Alerts & Follow-ups
  async getAlerts(params = {}) {
    const res = await apiClient.get('/alerts', { params })
    return res.data
  },
  async markAlertRead(id) {
    const res = await apiClient.patch(`/alerts/${id}/read`)
    return res.data
  },
  async markAllAlertsRead() {
    const res = await apiClient.patch('/alerts/read-all')
    return res.data
  },
  async getCriticalParameters() {
    const res = await apiClient.get('/alerts/critical-parameters')
    return res.data
  },
  async getFollowUps(patientId) {
    const res = await apiClient.get('/alerts/follow-ups', {
      params: patientId ? { patient_id: patientId } : {},
    })
    return res.data
  },
  async createFollowUp(data) {
    const res = await apiClient.post('/alerts/follow-ups', data)
    return res.data
  },
  async updateFollowUp(id, data) {
    const res = await apiClient.patch(`/alerts/follow-ups/${id}`, data)
    return res.data
  },

  // Personal Health Tracker & In-App Reminders
  async getMeasurements(params = {}) {
    const res = await apiClient.get('/health-tracker/measurements', { params })
    return res.data
  },
  async createMeasurement(data) {
    const res = await apiClient.post('/health-tracker/measurements', data)
    return res.data
  },
  async updateMeasurement(id, data) {
    const res = await apiClient.put(`/health-tracker/measurements/${id}`, data)
    return res.data
  },
  async deleteMeasurement(id) {
    const res = await apiClient.delete(`/health-tracker/measurements/${id}`)
    return res.data
  },
  async getReminders(params = {}) {
    const res = await apiClient.get('/health-tracker/reminders', { params })
    return res.data
  },
  async createReminder(data) {
    const res = await apiClient.post('/health-tracker/reminders', data)
    return res.data
  },
  async updateReminder(id, data) {
    const res = await apiClient.put(`/health-tracker/reminders/${id}`, data)
    return res.data
  },
  async deleteReminder(id) {
    const res = await apiClient.delete(`/health-tracker/reminders/${id}`)
    return res.data
  },

  // Exports
  async exportPatientsCsv() {
    const res = await apiClient.get('/exports/patients.csv', { responseType: 'blob' })
    triggerBlobDownload(new Blob([res.data], { type: 'text/csv' }), 'medipredict_patients.csv')
  },
  async exportPredictionsCsv() {
    const res = await apiClient.get('/exports/predictions.csv', { responseType: 'blob' })
    triggerBlobDownload(new Blob([res.data], { type: 'text/csv' }), 'medipredict_predictions.csv')
  },
}

export { apiClient }
export default api
