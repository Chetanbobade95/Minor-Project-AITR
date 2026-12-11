import React, { useState } from 'react'
import { useNavigate, Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Stethoscope, AlertCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import LanguageSwitcher from '../components/LanguageSwitcher'

export default function PatientSelfRegisterPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { registerPatientSelf, isAuthenticated, user } = useApp()

  const [form, setForm] = useState({
    full_name: '',
    username: '',
    password: '',
    age: '',
    dob: '',
    gender: '',
    contact: '',
    preferred_language: i18n.language === 'hi' ? 'hi' : 'en',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'Patient' ? '/patient/dashboard' : '/'} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (
      form.full_name.trim().length < 2 ||
      form.username.trim().length < 3 ||
      form.password.length < 6 ||
      !form.gender ||
      (!form.age && !form.dob)
    ) {
      setError(t('auth.invalidRegister'))
      return
    }
    setSubmitting(true)
    try {
      await registerPatientSelf({
        full_name: form.full_name.trim(),
        username: form.username.trim().toLowerCase(),
        password: form.password,
        age: form.age ? parseInt(form.age, 10) : null,
        dob: form.dob || null,
        gender: form.gender,
        contact: form.contact.trim() || null,
        preferred_language: form.preferred_language,
      })
      const requested = location.state?.from?.pathname
      const safeRedirect =
        requested && requested.startsWith('/patient/') && !requested.includes('doctor')
          ? requested
          : '/patient/dashboard'
      navigate(safeRedirect, { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 flex flex-col justify-center">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="flex items-center justify-between mb-5">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#1e3a5f]">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-teal-600 flex items-center justify-center">
            <Stethoscope className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('auth.registerTitle')}</h1>
            <p className="text-sm text-slate-500">{t('auth.registerSubtitle')}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>{t('common.disclaimerTitle')}:</strong> {t('auth.syntheticNotice')}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reg-name" className="medical-label">{t('auth.fullName')} *</label>
              <input
                id="reg-name"
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="medical-input text-base"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-age" className="medical-label">{t('auth.age')}</label>
                <input
                  id="reg-age"
                  type="number"
                  min={1}
                  max={120}
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  className="medical-input text-base"
                />
              </div>
              <div>
                <label htmlFor="reg-dob" className="medical-label">{t('auth.dob')}</label>
                <input
                  id="reg-dob"
                  type="date"
                  value={form.dob}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  className="medical-input text-base"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-gender" className="medical-label">{t('auth.gender')} *</label>
                <select
                  id="reg-gender"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="medical-select text-base"
                  required
                >
                  <option value="">—</option>
                  <option value="Female">{t('common.female')}</option>
                  <option value="Male">{t('common.male')}</option>
                  <option value="Other">{t('common.other')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="reg-lang" className="medical-label">{t('auth.preferredLanguage')}</label>
                <select
                  id="reg-lang"
                  value={form.preferred_language}
                  onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                  className="medical-select text-base"
                >
                  <option value="en">{t('lang.english')}</option>
                  <option value="hi">{t('lang.hindi')}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="reg-contact" className="medical-label">{t('auth.contact')}</label>
              <input
                id="reg-contact"
                type="text"
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
                className="medical-input text-base"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-username" className="medical-label">{t('auth.username')} *</label>
                <input
                  id="reg-username"
                  type="text"
                  autoComplete="username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="medical-input text-base"
                  required
                />
              </div>
              <div>
                <label htmlFor="reg-password" className="medical-label">{t('auth.password')} *</label>
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="medical-input text-base"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-start gap-2">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-base disabled:opacity-60 transition-colors"
            >
              {submitting ? t('common.loading') : t('auth.createAccountBtn')}
            </button>
          </form>

          <p className="text-center text-sm text-slate-600 mt-4">
            {t('auth.alreadyRegistered')}{' '}
            <Link to="/login" className="font-semibold text-teal-700 hover:underline">
              {t('common.signIn')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
