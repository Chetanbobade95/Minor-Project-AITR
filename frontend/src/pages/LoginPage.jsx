import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Stethoscope, User, Mail, Lock, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react'
import { useApp, getHomeRouteForRole } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import LanguageSwitcher from '../components/LanguageSwitcher'
import BrandLogo from '../components/BrandLogo'
import GoogleAuthButton from '../components/GoogleAuthButton'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const redirectFrom = location.state?.from
  const { login, googleLogin, isAuthenticated, user } = useApp()
  const { t, isHindi } = useLanguage()

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getHomeRouteForRole(user), { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  const [loginRole, setLoginRole] = useState('patient')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [slowWakeNotice, setSlowWakeNotice] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!loading) {
      setSlowWakeNotice(false)
      return undefined
    }
    const timer = setTimeout(() => setSlowWakeNotice(true), 3000)
    return () => clearTimeout(timer)
  }, [loading])

  const handleRoleSwitch = (roleId) => {
    setLoginRole(roleId)
    setError(null)
    setFieldErrors({})
  }

  const validateEmail = (val) => {
    const trimmed = val.trim()
    return !trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    const nextErrors = {}
    if (validateEmail(email)) nextErrors.email = true
    if (!password) nextErrors.password = true
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }
    setLoading(true)
    try {
      const loggedUser = await login({
        email: email.trim(),
        password,
        expected_role: loginRole,
      })
      const canRedirectToTarget =
        typeof redirectFrom === 'string' &&
        redirectFrom.startsWith('/app/') &&
        (loggedUser?.role !== 'doctor' ||
          ['/app/explainable-ai', '/app/reports', '/app/alerts'].includes(redirectFrom) ||
          redirectFrom.startsWith('/app/doctor/'))
      navigate(canRedirectToTarget ? redirectFrom : getHomeRouteForRole(loggedUser), { replace: true })
    } catch (err) {
      setError(err.message || 'Sign in failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleCredential = useCallback(async (credential) => {
    setError(null)
    setLoading(true)
    try {
      const loggedUser = await googleLogin({
        credential,
        role: loginRole,
        consent_data_processing: true,
      })
      const canRedirectToTarget =
        typeof redirectFrom === 'string' &&
        redirectFrom.startsWith('/app/') &&
        (loggedUser?.role !== 'doctor' ||
          ['/app/explainable-ai', '/app/reports', '/app/alerts'].includes(redirectFrom) ||
          redirectFrom.startsWith('/app/doctor/'))
      navigate(canRedirectToTarget ? redirectFrom : getHomeRouteForRole(loggedUser), { replace: true })
    } catch (err) {
      setError(err.message || 'Google sign in failed.')
    } finally {
      setLoading(false)
    }
  }, [googleLogin, loginRole, navigate, redirectFrom])

  const errRing = 'border-red-500 bg-red-50/40 text-red-900 focus:border-red-500 focus:ring-red-200'

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-teal-50/40 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-medical border border-slate-100 overflow-hidden">
        <div className="px-6 py-6 bg-gradient-to-r from-[#0f1f38] to-[#1e3a5f] text-white">
          <div className="flex items-center justify-between gap-2 mb-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <BrandLogo className="w-10 h-10" />
              <span className="font-bold text-lg">
                {t('common.brand')} <span className="text-teal-400">{t('common.brandAi')}</span>
              </span>
            </Link>
            <LanguageSwitcher dark />
          </div>
          <h1 className="text-xl font-bold">{t('auth.welcomeBack')}</h1>
          <p className="text-xs text-slate-300 mt-1">
            {loginRole === 'doctor' ? t('auth.doctorSubtitle') : t('auth.patientSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 2 Login Options: Patient Login & Doctor Login */}
          <div>
            <label className="medical-label mb-1.5 block">{t('auth.selectLoginType')}</label>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'patient', label: t('auth.patientLogin'), icon: User },
                { id: 'doctor', label: t('auth.doctorLogin'), icon: Stethoscope },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleRoleSwitch(id)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all ${
                    loginRole === id
                      ? 'bg-[#1e3a5f] text-white border-[#1e3a5f] shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="medical-label">{t('auth.emailAddress')}</label>
            <div className="relative">
              <Mail className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${fieldErrors.email ? 'text-red-500' : 'text-slate-400'}`} />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  const v = e.target.value
                  setEmail(v)
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: validateEmail(v) }))
                }}
                onBlur={() => setFieldErrors((p) => ({ ...p, email: validateEmail(email) }))}
                placeholder={loginRole === 'doctor' ? 'doctor@clinic.com' : 'you@example.com'}
                aria-invalid={Boolean(fieldErrors.email)}
                className={`medical-input pl-9 ${fieldErrors.email ? errRing : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="medical-label">{t('auth.password')}</label>
            <div className="relative">
              <Lock className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${fieldErrors.password ? 'text-red-500' : 'text-slate-400'}`} />
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  const v = e.target.value
                  setPassword(v)
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: !v }))
                }}
                onBlur={() => setFieldErrors((p) => ({ ...p, password: !password }))}
                placeholder={t('auth.passwordPlaceholder')}
                aria-invalid={Boolean(fieldErrors.password)}
                className={`medical-input pl-9 ${fieldErrors.password ? errRing : ''}`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow transition-colors disabled:opacity-60"
          >
            {loading
              ? t('auth.signingIn')
              : loginRole === 'doctor'
                ? t('auth.signInDoctor')
                : t('auth.signInPatient')}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>

          {slowWakeNotice && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
              {isHindi
                ? 'क्लिनिकल सर्वर शुरू हो रहा है (निष्क्रियता के बाद पहली बार ~45–60 सेकंड लग सकते हैं)...'
                : 'Waking up clinical server (first request after idle can take ~45–60s)...'}
            </div>
          )}

          <GoogleAuthButton
            mode="signin"
            role={loginRole}
            disabled={loading}
            onCredential={handleGoogleCredential}
            onError={(msg) => setError(msg)}
          />

          <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3 flex items-start gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
            <span>{t('auth.jwtNotice')}</span>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs gap-2">
            <span className="text-slate-500">
              {t('auth.newToApp')}{' '}
              <Link to={`/register?role=${loginRole}`} className="text-teal-600 font-semibold hover:underline">
                {t('common.createAccount')}
              </Link>
            </span>
            <Link to="/" className="text-slate-400 hover:text-slate-600 whitespace-nowrap">
              {t('common.exitHome')}
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
