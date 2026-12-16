import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import api, { TOKEN_STORAGE_KEY } from '../services/api'

const AppContext = createContext(null)

export function getHomeRouteForRole(userObj) {
  if (!userObj) return '/login'
  if (userObj.role === 'admin') return '/app/admin/dashboard'
  if (userObj.role === 'doctor') return '/app/doctor/dashboard'
  if (userObj.role === 'patient' && userObj.patient_profile && !userObj.patient_profile.profile_completed) {
    return '/app/onboarding'
  }
  return '/app/dashboard'
}

export const AppProvider = ({ children }) => {
  const [backendConnected, setBackendConnected] = useState(true)
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY) || null
    } catch {
      return null
    }
  })
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(Boolean(token))
  const [patients, setPatients] = useState([])
  const [lastPrediction, setLastPrediction] = useState(null)
  const [riskAssessments, setRiskAssessments] = useState({
    diabetes: null,
    cardiovascular: null,
  })
  const [doctorSearchIntent, setDoctorSearchIntent] = useState(null)
  const [patientLocation, setPatientLocation] = useState(null)
  const [alerts, setAlerts] = useState([])
  const skipNextEffectRefreshRef = useRef(false)

  const saveSession = useCallback((newToken, userObj) => {
    try {
      if (newToken) localStorage.setItem(TOKEN_STORAGE_KEY, newToken)
      else localStorage.removeItem(TOKEN_STORAGE_KEY)
    } catch {
      // ignore storage errors
    }
    setToken(newToken)
    setUser(userObj || null)
  }, [])

  const logout = useCallback(() => {
    saveSession(null, null)
    setPatients([])
    setAlerts([])
    setLastPrediction(null)
    setRiskAssessments({ diabetes: null, cardiovascular: null })
    setDoctorSearchIntent(null)
  }, [saveSession])

  const refreshBackendData = useCallback(async (activeToken = token) => {
    try {
      if (activeToken) {
        try {
          const me = await api.getMe()
          setBackendConnected(true)
          const alertsPromise = api.getAlerts().catch(() => [])

          let remotePatients = []
          if (me.role === 'patient') {
            const profile = await api.getMyPatientProfile().catch(() => me.patient_profile || null)
            if (profile) {
              remotePatients = [profile]
              me.patient_profile = profile
            }
          } else if (me.role === 'doctor') {
            remotePatients = await api.getDoctorPatients().catch(() => [])
          } else {
            remotePatients = await api.getPatients().catch(() => [])
          }

          const remoteAlerts = await alertsPromise
          setUser(me)
          setPatients(Array.isArray(remotePatients) ? remotePatients : [])
          setAlerts(Array.isArray(remoteAlerts) ? remoteAlerts : [])
        } catch (err) {
          if (err?.status === 401 || err?.status === 403) {
            // Token expired or invalid
            saveSession(null, null)
            setPatients([])
            setAlerts([])
          } else {
            // Preserve token on transient network/cold-start failure
            setBackendConnected(false)
          }
        }
      } else {
        await api.checkHealth()
        setBackendConnected(true)
        setUser(null)
        setPatients([])
        setAlerts([])
      }
    } catch {
      setBackendConnected(false)
    } finally {
      setAuthLoading(false)
    }
  }, [token, saveSession])

  useEffect(() => {
    if (skipNextEffectRefreshRef.current) {
      skipNextEffectRefreshRef.current = false
      return
    }
    refreshBackendData()
  }, [refreshBackendData])

  const login = useCallback(async ({ email, password, expected_role }) => {
    const res = await api.loginUser({ email, password, ...(expected_role ? { expected_role } : {}) })
    skipNextEffectRefreshRef.current = true
    saveSession(res.access_token, res.user)
    await refreshBackendData(res.access_token)
    return res.user
  }, [saveSession, refreshBackendData])

  const register = useCallback(async (payload) => {
    const res = await api.registerUser(payload)
    skipNextEffectRefreshRef.current = true
    saveSession(res.access_token, res.user)
    await refreshBackendData(res.access_token)
    return res.user
  }, [saveSession, refreshBackendData])

  const updateProfile = useCallback(async (payload) => {
    const updated = await api.updateMe(payload)
    setUser(updated)
    if (updated?.patient_profile) {
      setPatients([updated.patient_profile])
    }
    return updated
  }, [])

  const updateMyPatientProfile = useCallback(async (payload) => {
    const updatedProfile = await api.updateMyPatientProfile(payload)
    setPatients([updatedProfile])
    setUser((prev) =>
      prev
        ? {
            ...prev,
            full_name: updatedProfile.name || prev.full_name,
            patient_profile: updatedProfile,
          }
        : prev
    )
    return updatedProfile
  }, [])

  const addPatient = useCallback(async (patient) => {
    const saved = await api.registerPatient(patient)
    setPatients(prev => [saved, ...prev])
    return saved
  }, [])

  const refreshAlerts = useCallback(async () => {
    if (!token) return
    try {
      const remoteAlerts = await api.getAlerts()
      if (Array.isArray(remoteAlerts)) {
        setAlerts(remoteAlerts)
      }
    } catch {
      // Ignore if backend unreachable
    }
  }, [token])

  const markAlertRead = useCallback(async (id) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, read: true } : a))
    try {
      await api.markAlertRead(id)
    } catch {
      // Ignore if backend unreachable
    }
  }, [])

  const updateRiskAssessment = useCallback((type, assessment) => {
    setRiskAssessments(prev => ({
      ...prev,
      [type]: assessment,
    }))
    setLastPrediction({ type, ...assessment })
    refreshAlerts()
  }, [refreshAlerts])

  const unreadAlertCount = alerts.filter(a => !a.read).length

  return (
    <AppContext.Provider value={{
      user,
      token,
      authLoading,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      logout,
      updateProfile,
      updateMyPatientProfile,
      patients,
      setPatients,
      addPatient,
      alerts,
      refreshAlerts,
      markAlertRead,
      unreadAlertCount,
      lastPrediction,
      setLastPrediction,
      riskAssessments,
      updateRiskAssessment,
      doctorSearchIntent,
      setDoctorSearchIntent,
      patientLocation,
      setPatientLocation,
      backendConnected,
      refreshBackendData,
      demoMode: !backendConnected,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
