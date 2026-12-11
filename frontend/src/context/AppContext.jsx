import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import i18n, { LANG_STORAGE_KEY } from '../i18n'
import api, { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../services/api'

export function roleHomePath(role) {
  if (role === 'Patient') return '/patient/dashboard'
  if (role === 'Admin') return '/admin/dashboard'
  return '/doctor/dashboard'
}

const AppContext = createContext(null)

const DEFAULT_PATIENT_PREFS = {
  textSize: 'standard', // 'standard' | 'large' | 'xlarge'
  showReminders: true,
  defaultCheck: 'diabetes', // 'diabetes' | 'cardiovascular'
}

const getPrefsKey = (username) => `medipredict_prefs_${username || 'guest'}`

const loadPrefsForUser = (username) => {
  try {
    const raw = localStorage.getItem(getPrefsKey(username))
    if (!raw) return { ...DEFAULT_PATIENT_PREFS }
    return { ...DEFAULT_PATIENT_PREFS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_PATIENT_PREFS }
  }
}

export const AppProvider = ({ children }) => {
  const [backendStatus, setBackendStatus] = useState('checking') // 'checking' | 'connected' | 'offline'
  const [healthInfo, setHealthInfo] = useState(null)
  const [backendError, setBackendError] = useState(null)

  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })
  const [authChecking, setAuthChecking] = useState(true)

  const [patients, setPatients] = useState([])
  const [myProfile, setMyProfile] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [dataLoading, setDataLoading] = useState(false)
  const [dataError, setDataError] = useState(null)

  const [lastPrediction, setLastPrediction] = useState(null)
  const [riskAssessments, setRiskAssessments] = useState({
    diabetes: null,
    cardiovascular: null,
  })
  const [patientPreferences, setPatientPreferences] = useState(() =>
    loadPrefsForUser(user?.username)
  )

  useEffect(() => {
    setPatientPreferences(loadPrefsForUser(user?.username))
  }, [user?.username])

  const updatePatientPreferences = useCallback(
    (partial) => {
      setPatientPreferences((prev) => {
        const next = { ...prev, ...partial }
        try {
          localStorage.setItem(getPrefsKey(user?.username), JSON.stringify(next))
        } catch {
          // ignore storage quota errors
        }
        return next
      })
    },
    [user?.username]
  )

  const syncLanguage = useCallback((lang) => {
    if (lang === 'en' || lang === 'hi') {
      i18n.changeLanguage(lang)
      localStorage.setItem(LANG_STORAGE_KEY, lang)
    }
  }, [])

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
    setUser(null)
    setPatients([])
    setMyProfile(null)
    setAlerts([])
  }, [])

  const checkBackendHealth = useCallback(async () => {
    setBackendStatus('checking')
    setBackendError(null)
    try {
      const info = await api.checkHealth()
      setHealthInfo(info)
      setBackendStatus('connected')
      return info
    } catch (err) {
      setHealthInfo(null)
      setBackendStatus('offline')
      setBackendError(err.message || 'Unable to reach backend server')
      return null
    }
  }, [])

  const refreshCoreData = useCallback(async (roleOverride) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (!token) return
    const storedUser = (() => {
      try {
        return JSON.parse(localStorage.getItem(USER_STORAGE_KEY) || 'null')
      } catch {
        return null
      }
    })()
    const activeRole = roleOverride || storedUser?.role
    setDataLoading(true)
    setDataError(null)
    try {
      if (activeRole === 'Patient') {
        const [profile, ownAlerts] = await Promise.all([
          api.getMyProfile(),
          api.getAlerts(),
        ])
        setMyProfile(profile)
        setPatients(profile ? [profile] : [])
        setAlerts(Array.isArray(ownAlerts) ? ownAlerts : [])
      } else {
        const [patientsRes, remoteAlerts] = await Promise.all([
          api.getPatients({ page: 1, page_size: 200 }),
          api.getAlerts(),
        ])
        setPatients(Array.isArray(patientsRes?.items) ? patientsRes.items : [])
        setAlerts(Array.isArray(remoteAlerts) ? remoteAlerts : [])
      }
    } catch (err) {
      setDataError(err.message || 'Failed to synchronize clinical records')
    } finally {
      setDataLoading(false)
    }
  }, [])

  const refreshBackendData = useCallback(async () => {
    const info = await checkBackendHealth()
    if (info && localStorage.getItem(TOKEN_STORAGE_KEY)) {
      await refreshCoreData()
    }
  }, [checkBackendHealth, refreshCoreData])

  useEffect(() => {
    const init = async () => {
      await checkBackendHealth()
      const token = localStorage.getItem(TOKEN_STORAGE_KEY)
      if (token) {
        try {
          const me = await api.getMe()
          setUser(me)
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(me))
          if (me.preferred_language) syncLanguage(me.preferred_language)
          await refreshCoreData(me.role)
        } catch {
          clearSession()
        }
      }
      setAuthChecking(false)
    }
    init()
  }, [checkBackendHealth, refreshCoreData, clearSession, syncLanguage])

  useEffect(() => {
    const onUnauthorized = () => clearSession()
    window.addEventListener('medipredict:unauthorized', onUnauthorized)
    return () => window.removeEventListener('medipredict:unauthorized', onUnauthorized)
  }, [clearSession])

  const login = useCallback(async (username, password) => {
    const res = await api.login(username, password)
    localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user))
    setUser(res.user)
    setBackendStatus('connected')
    if (res.user?.preferred_language) syncLanguage(res.user.preferred_language)
    await refreshCoreData(res.user?.role)
    return res.user
  }, [refreshCoreData, syncLanguage])

  const registerPatientSelf = useCallback(async (payload) => {
    const res = await api.registerPatientAccount(payload)
    localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user))
    setUser(res.user)
    setBackendStatus('connected')
    if (res.user?.preferred_language) syncLanguage(res.user.preferred_language)
    await refreshCoreData(res.user?.role)
    return res.user
  }, [refreshCoreData, syncLanguage])

  const updateOwnProfile = useCallback(async (payload) => {
    const updated = await api.updateMyProfile(payload)
    setMyProfile(updated)
    setPatients([updated])
    setUser((prev) => {
      if (!prev) return prev
      const next = {
        ...prev,
        full_name: updated.name,
        preferred_language: updated.preferred_language || prev.preferred_language,
      }
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next))
      return next
    })
    if (updated.preferred_language) syncLanguage(updated.preferred_language)
    return updated
  }, [syncLanguage])

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        await api.logout()
      }
    } catch {
      // Proceed with local sign-out even if server is unreachable
    } finally {
      clearSession()
    }
  }, [clearSession])

  const addPatient = useCallback(async (patientPayload) => {
    const saved = await api.registerPatient(patientPayload)
    setPatients((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)])
    return saved
  }, [])

  const editPatient = useCallback(async (id, patientPayload) => {
    const updated = await api.updatePatient(id, patientPayload)
    setPatients((prev) => prev.map((p) => (p.id === id ? updated : p)))
    return updated
  }, [])

  const removePatient = useCallback(async (id) => {
    await api.deletePatient(id)
    setPatients((prev) => prev.filter((p) => p.id !== id))
    setAlerts((prev) => prev.filter((a) => a.patient_id !== id))
  }, [])

  const markAlertRead = useCallback(async (id) => {
    const previous = alerts
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)))
    try {
      const updated = await api.markAlertRead(id)
      setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)))
    } catch (err) {
      setAlerts(previous)
      throw err
    }
  }, [alerts])

  const markAllAlertsRead = useCallback(async () => {
    const previous = alerts
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))
    try {
      await api.markAllAlertsRead()
    } catch (err) {
      setAlerts(previous)
      throw err
    }
  }, [alerts])

  const updateRiskAssessment = useCallback((type, assessment) => {
    setRiskAssessments((prev) => ({
      ...prev,
      [type]: assessment,
    }))
    setLastPrediction({ type, ...assessment })
  }, [])

  const unreadAlertCount = alerts.filter((a) => !a.read).length

  return (
    <AppContext.Provider
      value={{
        backendStatus,
        backendConnected: backendStatus === 'connected',
        backendError,
        healthInfo,
        user,
        isAuthenticated: Boolean(user),
        authChecking,
        login,
        registerPatientSelf,
        logout,
        myProfile,
        updateOwnProfile,
        patients,
        setPatients,
        addPatient,
        editPatient,
        removePatient,
        alerts,
        markAlertRead,
        markAllAlertsRead,
        unreadAlertCount,
        dataLoading,
        dataError,
        lastPrediction,
        setLastPrediction,
        riskAssessments,
        updateRiskAssessment,
        patientPreferences,
        updatePatientPreferences,
        refreshBackendData,
        refreshCoreData,
        checkBackendHealth,
        demoMode: backendStatus === 'offline',
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
