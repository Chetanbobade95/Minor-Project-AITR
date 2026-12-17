import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { User, Mail, Lock, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react'
import { useApp, getHomeRouteForRole } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import LanguageSwitcher from '../components/LanguageSwitcher'
import BrandLogo from '../components/BrandLogo'
import GoogleAuthButton from '../components/GoogleAuthButton'

export default function RegisterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialRole = searchParams.get('role') === 'doctor' ? 'doctor' : 'patient'
  const { register, googleLogin, isAuthenticated, user } = useApp()
  const { lang, t, trTerm, isHindi } = useLanguage()

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getHomeRouteForRole(user), { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: initialRole,
    age: '',
    gender: '',
    specialty: 'General Physician',
    qualifications: '',
    registration_number: '',
    consent_data_processing: false,
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [touched, setTouched] = useState({})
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

  const validateField = (name, value, role = form.role) => {
    const val = typeof value === 'string' ? value.trim() : value
    if (name === 'full_name') {
      if (!val) return 'Required'
      if (/\d/.test(val) || !/^[\p{L}\s.'-]{2,}$/u.test(val)) return 'Invalid name'
      return ''
    }
    if (name === 'email') {
      if (!val || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Invalid email'
      return ''
    }
    if (name === 'password') {
      if (!value || value.length < 6) return 'Min 6 characters'
      return ''
    }
    if (name === 'age' && role === 'patient') {
      const n = Number(val)
      if (!val || Number.isNaN(n) || n < 1 || n > 120) return 'Invalid age'
      return ''
    }
    if (name === 'gender' && role === 'patient') {
      if (!val) return 'Required'
      return ''
    }
    if (name === 'consent_data_processing') {
      if (!value) return 'Required'
      return ''
    }
    return ''
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    const nextVal = type === 'checkbox' ? checked : value
    setForm((prev) => ({ ...prev, [name]: nextVal }))

    // Immediately highlight digits/invalid chars on Full Name, or clear error once valid
    if (name === 'full_name') {
      const hasInvalid = /\d/.test(value) || (touched.full_name && Boolean(validateField(name, value)))
      setFieldErrors((prev) => ({ ...prev, full_name: hasInvalid ? 'Invalid name' : '' }))
    } else if (touched[name] || fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: validateField(name, nextVal) }))
    }
  }

  const handleBlur = (e) => {
    const { name, value, type, checked } = e.target
    const nextVal = type === 'checkbox' ? checked : value
    setTouched((prev) => ({ ...prev, [name]: true }))
    setFieldErrors((prev) => ({ ...prev, [name]: validateField(name, nextVal) }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    const keysToCheck = ['full_name', 'email', 'password', 'consent_data_processing']
    if (form.role === 'patient') {
      keysToCheck.push('age', 'gender')
    }
    const nextErrors = {}
    const nextTouched = { ...touched }
    keysToCheck.forEach((k) => {
      nextTouched[k] = true
      const msg = validateField(k, form[k], form.role)
      if (msg) nextErrors[k] = msg
    })
    setTouched(nextTouched)
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }
    setLoading(true)
    try {
      const createdUser = await register({
        ...form,
        preferred_language: lang,
        age: form.role === 'patient' && form.age ? parseInt(form.age, 10) : null,
        gender: form.role === 'patient' ? form.gender : null,
      })
      navigate(getHomeRouteForRole(createdUser), { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleCredential = useCallback(async (credential) => {
    setError(null)
    setLoading(true)
    try {
      const createdUser = await googleLogin({
        credential,
        role: form.role,
        preferred_language: lang,
        age: form.role === 'patient' && form.age ? parseInt(form.age, 10) : null,
        gender: form.role === 'patient' && form.gender ? form.gender : null,
        consent_data_processing: true,
      })
      navigate(getHomeRouteForRole(createdUser), { replace: true })
    } catch (err) {
      setError(err.message || 'Google sign up failed.')
    } finally {
      setLoading(false)
    }
  }, [googleLogin, form.role, form.age, form.gender, lang, navigate])

  const errRing = 'border-red-500 bg-red-50/40 text-red-900 focus:border-red-500 focus:ring-red-200'

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-teal-50/40 flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-medical border border-slate-100 overflow-hidden">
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
          <h1 className="text-xl font-bold">{t('auth.createAccountTitle')}</h1>
          <p className="text-xs text-slate-300 mt-1">{t('auth.createAccountSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Account Role */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'patient', label: t('auth.patientAccount') },
              { id: 'doctor', label: t('auth.doctorAccount') },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setForm((p) => ({ ...p, role: r.id }))
                  setFieldErrors((prev) => ({ ...prev, age: '', gender: '' }))
                }}
                className={`py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  form.role === r.id
                    ? 'bg-[#1e3a5f] text-white border-[#1e3a5f] shadow-sm'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div>
            <label className="medical-label">{t('auth.fullName')} *</label>
            <div className="relative">
              <User className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${fieldErrors.full_name ? 'text-red-500' : 'text-slate-400'}`} />
              <input
                type="text"
                name="full_name"
                value={form.full_name}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={t('auth.fullName')}
                aria-invalid={Boolean(fieldErrors.full_name)}
                title={fieldErrors.full_name || undefined}
                className={`medical-input pl-9 ${fieldErrors.full_name ? errRing : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="medical-label">{t('auth.emailAddress')} *</label>
            <div className="relative">
              <Mail className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${fieldErrors.email ? 'text-red-500' : 'text-slate-400'}`} />
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                title={fieldErrors.email || undefined}
                className={`medical-input pl-9 ${fieldErrors.email ? errRing : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="medical-label">{t('auth.password')} *</label>
            <div className="relative">
              <Lock className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${fieldErrors.password ? 'text-red-500' : 'text-slate-400'}`} />
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={t('auth.passwordPlaceholder')}
                aria-invalid={Boolean(fieldErrors.password)}
                title={fieldErrors.password || undefined}
                className={`medical-input pl-9 ${fieldErrors.password ? errRing : ''}`}
              />
            </div>
          </div>

          {form.role === 'patient' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="medical-label">{t('auth.age')} *</label>
                <input
                  type="number"
                  name="age"
                  min={1}
                  max={120}
                  value={form.age}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder={isHindi ? 'उम्र दर्ज करें' : 'Enter age'}
                  aria-invalid={Boolean(fieldErrors.age)}
                  title={fieldErrors.age || undefined}
                  className={`medical-input ${fieldErrors.age ? errRing : ''}`}
                />
              </div>
              <div>
                <label className="medical-label">{t('auth.gender')} *</label>
                <select
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={Boolean(fieldErrors.gender)}
                  title={fieldErrors.gender || undefined}
                  className={`medical-select ${fieldErrors.gender ? errRing : ''}`}
                >
                  <option value="">{isHindi ? 'लिंग चुनें' : 'Select Gender'}</option>
                  <option value="Female">{trTerm('Female')}</option>
                  <option value="Male">{trTerm('Male')}</option>
                  <option value="Other">{trTerm('Other')}</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="medical-label">{t('auth.specialty')}</label>
                <select name="specialty" value={form.specialty} onChange={handleChange} className="medical-select">
                  <option value="General Physician">{trTerm('General Physician')}</option>
                  <option value="Diabetologist">{trTerm('Diabetologist')}</option>
                  <option value="Endocrinologist">{trTerm('Endocrinologist')}</option>
                  <option value="Cardiologist">{trTerm('Cardiologist')}</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="medical-label">{t('auth.qualifications')}</label>
                  <input
                    type="text"
                    name="qualifications"
                    value={form.qualifications}
                    onChange={handleChange}
                    placeholder="MBBS, MD"
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('auth.regNumber')}</label>
                  <input
                    type="text"
                    name="registration_number"
                    value={form.registration_number}
                    onChange={handleChange}
                    placeholder="NMC / State ID"
                    className="medical-input"
                  />
                </div>
              </div>
            </div>
          )}

          <label
            className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs text-slate-600 ${
              fieldErrors.consent_data_processing ? 'bg-red-50/50 border-red-500 text-red-900' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <input
              type="checkbox"
              name="consent_data_processing"
              checked={form.consent_data_processing}
              onChange={handleChange}
              className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
            />
            <span>{t('auth.consentSignup')}</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow transition-colors disabled:opacity-60"
          >
            {loading ? t('auth.creatingAccount') : t('auth.createAccountTitle')}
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
            mode="signup"
            role={form.role}
            disabled={loading}
            onCredential={handleGoogleCredential}
            onError={(msg) => setError(msg)}
          />

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link to="/login" className="text-teal-600 font-semibold hover:underline">
                {t('common.signIn')}
              </Link>
            </span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
              JWT
            </span>
          </div>
        </form>
      </div>
    </div>
  )
}
