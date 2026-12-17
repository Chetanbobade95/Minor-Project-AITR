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
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [sessionReconnecting, setSessionReconnecting] = useState(false)
  const skipNextEffectRefreshRef = useRef(false)
  const refreshInFlightRef = useRef(false)
  const lastTokenRefreshRef = useRef(Date.now())

  const saveSession = useCallback((newToken, userObj) => {
    try {
      if (newToken) localStorage.setItem(TOKEN_STORAGE_KEY, newToken)
      else localStorage.removeItem(TOKEN_STORAGE_KEY)
    } catch {
      // ignore storage errors
    }
    setToken(newToken)
    if (userObj !== undefined) {
      setUser(userObj || null)
    }
    if (!newToken) {
      setSessionReconnecting(false)
    }
  }, [])

  const logout = useCallback(() => {
    saveSession(null, null)
    setPatients([])
    setAlerts([])
    setLastPrediction(null)
    setRiskAssessments({ diabetes: null, cardiovascular: null })
    setDoctorSearchIntent(null)
    setSessionReconnecting(false)
  }, [saveSession])

  const refreshBackendData = useCallback(async (activeToken = token) => {
    if (refreshInFlightRef.current) return
    refreshInFlightRef.current = true
    try {
      if (activeToken) {
        let lastErr = null
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const me = await api.getMe()
            setBackendConnected(true)
            setSessionReconnecting(false)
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
            lastErr = null
            break
          } catch (err) {
            lastErr = err
            if (err?.status === 401 || err?.status === 403) {
              break
            }
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 1500))
            }
          }
        }

        if (lastErr) {
          if (lastErr?.status === 401 || lastErr?.status === 403) {
            // Token expired, revoked, or invalid
            saveSession(null, null)
            setPatients([])
            setAlerts([])
          } else {
            // Preserve valid token on transient mobile network/cold-start failure
            setBackendConnected(false)
            setSessionReconnecting(true)
          }
        }
      } else {
        await api.checkHealth()
        setBackendConnected(true)
        setSessionReconnecting(false)
        setUser(null)
        setPatients([])
        setAlerts([])
      }
    } catch {
      setBackendConnected(false)
    } finally {
      refreshInFlightRef.current = false
      setAuthLoading(false)
    }
  }, [token, saveSession])

  const silentTokenRefresh = useCallback(async () => {
    if (!token) return
    const elapsedMs = Date.now() - lastTokenRefreshRef.current
    if (elapsedMs < 15 * 60 * 1000) return
    try {
      const refreshed = await api.refreshSession()
      if (refreshed?.access_token) {
        lastTokenRefreshRef.current = Date.now()
        skipNextEffectRefreshRef.current = true
        saveSession(refreshed.access_token, refreshed.user)
        setBackendConnected(true)
        setSessionReconnecting(false)
      }
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        saveSession(null, null)
        setPatients([])
        setAlerts([])
      }
    }
  }, [token, saveSession])

  useEffect(() => {
    if (skipNextEffectRefreshRef.current) {
      skipNextEffectRefreshRef.current = false
      return
    }
    refreshBackendData()
  }, [refreshBackendData])

  // Auto-recover session when mobile browser returns from background or regains network
  useEffect(() => {
    if (!token) return undefined

    const handleOnline = () => {
      refreshBackendData(token)
      silentTokenRefresh()
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (sessionReconnecting || !user) {
          refreshBackendData(token)
        } else {
          silentTokenRefresh()
        }
      }
    }
    const intervalId = setInterval(() => {
      silentTokenRefresh()
    }, 60 * 60 * 1000)

    window.addEventListener('online', handleOnline)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      clearInterval(intervalId)
      window.removeEventListener('online', handleOnline)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [token, user, sessionReconnecting, refreshBackendData, silentTokenRefresh])

  const retrySession = useCallback(async () => {
    if (!token) return
    setAuthLoading(true)
    await refreshBackendData(token)
  }, [token, refreshBackendData])

  const login = useCallback(async ({ email, password, expected_role }) => {
    const res = await api.loginUser({ email, password, ...(expected_role ? { expected_role } : {}) })
    lastTokenRefreshRef.current = Date.now()
    skipNextEffectRefreshRef.current = true
    saveSession(res.access_token, res.user)
    await refreshBackendData(res.access_token)
    return res.user
  }, [saveSession, refreshBackendData])

  const googleLogin = useCallback(async (payload) => {
    const res = await api.googleSignIn(payload)
    lastTokenRefreshRef.current = Date.now()
    skipNextEffectRefreshRef.current = true
    saveSession(res.access_token, res.user)
    await refreshBackendData(res.access_token)
    return res.user
  }, [saveSession, refreshBackendData])

  const register = useCallback(async (payload) => {
    const res = await api.registerUser(payload)
    lastTokenRefreshRef.current = Date.now()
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
      sessionReconnecting,
      retrySession,
      isAuthenticated: Boolean(token && user),
      login,
      googleLogin,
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
      assistantOpen,
      setAssistantOpen,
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
