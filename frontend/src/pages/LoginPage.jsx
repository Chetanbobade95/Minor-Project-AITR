import React, { useState } from 'react'
import { useNavigate, useLocation, Link, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Stethoscope,
  Lock,
  User,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react'
import { useApp, roleHomePath } from '../context/AppContext'
import LanguageSwitcher from '../components/LanguageSwitcher'

export default function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { login, backendStatus, backendError, checkBackendHealth, isAuthenticated, user } = useApp()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (isAuthenticated && user) {
    return <Navigate to={roleHomePath(user.role)} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError(t('auth.requiredCreds'))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const signedIn = await login(username.trim(), password)
      const requested = location.state?.from?.pathname
      const defaultDest = roleHomePath(signedIn.role)
      if (requested && signedIn.role === 'Patient' && requested.startsWith('/patient')) {
        navigate(requested, { replace: true })
      } else if (requested && signedIn.role === 'Doctor' && requested.startsWith('/doctor')) {
        navigate(requested, { replace: true })
      } else if (requested && signedIn.role === 'Admin' && requested.startsWith('/admin')) {
        navigate(requested, { replace: true })
      } else {
        navigate(defaultDest, { replace: true })
      }
    } catch (err) {
      setError(err.message || 'Sign in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const errorNotice = error

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#1e3a5f]">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-xl bg-teal-600 flex items-center justify-center shadow-sm">
            <Stethoscope className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('auth.loginTitle')}</h1>
            <p className="text-sm text-slate-500">{t('auth.loginSubtitle')}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 shadow-sm rounded-2xl border border-slate-200 space-y-5">
          {/* Status */}
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  backendStatus === 'connected'
                    ? 'bg-emerald-500'
                    : backendStatus === 'checking'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-red-500'
                }`}
              />
              <span className="font-medium text-slate-700">
                {backendStatus === 'connected' && t('auth.backendConnected')}
                {backendStatus === 'checking' && t('auth.backendChecking')}
                {backendStatus === 'offline' && t('auth.backendOffline')}
              </span>
            </div>
            {backendStatus === 'offline' && (
              <button type="button" onClick={checkBackendHealth} className="inline-flex items-center gap-1 text-teal-700 font-semibold">
                <RefreshCw size={12} /> {t('common.retry')}
              </button>
            )}
          </div>

          {backendStatus === 'offline' && backendError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
              <span>{backendError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="medical-label">{t('auth.username')}</label>
              <div className="relative">
                <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="medical-input pl-9 text-base"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="medical-label">{t('auth.password')}</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="medical-input pl-9 text-base"
                  required
                />
              </div>
            </div>

            {errorNotice && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-start gap-2">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                <span>{errorNotice}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || backendStatus === 'offline'}
              className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-base disabled:opacity-60 transition-colors"
            >
              {submitting ? t('common.loading') : t('auth.signInBtn')}
            </button>
          </form>

          <div className="text-center text-sm text-slate-600 pt-1">
            {t('auth.noAccount')}{' '}
            <Link to="/register" state={location.state} className="font-semibold text-teal-700 hover:underline">
              {t('auth.createPatientAccount')}
            </Link>
          </div>

          {/* Educational Prototype & Privileged Access Notice (No hardcoded credentials) */}
          <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 text-xs space-y-1.5 text-slate-700">
            <div className="flex items-center gap-1.5 font-semibold text-[#1e3a5f]">
              <ShieldCheck size={14} className="text-teal-600" />
              {t('auth.demoNoticeTitle')}
            </div>
            <p className="leading-relaxed">{t('auth.demoNoticeBody')}</p>
            <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              {t('auth.syntheticNotice')}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
