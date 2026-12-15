import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  UserCheck, CheckCircle2, AlertCircle, ShieldCheck, ArrowRight, BadgeInfo,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'

export default function PatientOnboarding() {
  const navigate = useNavigate()
  const { user, updateMyPatientProfile } = useApp()
  const { t, trTerm } = useLanguage()
  const profile = user?.patient_profile

  const [form, setForm] = useState({
    name: '',
    age: '',
    gender: 'Female',
    dob: '',
    contact: '',
    address: '',
    height_cm: '',
    weight_kg: '',
    smoking: 'Never',
    alcohol: 'None',
    physical_activity: 'Moderate',
    family_diabetes: 'No',
    family_heart: 'No',
    existing_conditions: '',
    medications: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name || user?.full_name || '',
        age: profile.age ? String(profile.age) : '',
        gender: profile.gender || 'Female',
        dob: profile.dob || '',
        contact: profile.contact || '',
        address: profile.address || '',
        height_cm: profile.height_cm ? String(profile.height_cm) : '',
        weight_kg: profile.weight_kg ? String(profile.weight_kg) : '',
        smoking: profile.smoking || 'Never',
        alcohol: profile.alcohol || 'None',
        physical_activity: profile.physical_activity || 'Moderate',
        family_diabetes: profile.family_diabetes || 'No',
        family_heart: profile.family_heart || 'No',
        existing_conditions: profile.existing_conditions || '',
        medications: profile.medications || '',
      })
    }
  }, [profile, user])

  if (profile?.profile_completed) {
    return (
      <div className="max-w-2xl mx-auto mt-8 bg-white rounded-2xl border border-slate-200 shadow-medical p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-[#1e3a5f]">{t('onboarding.alreadyTitle')}</h1>
        <p className="text-sm text-slate-600">{t('onboarding.alreadyDesc', { id: profile.id })}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/app/dashboard')}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            {t('onboarding.goDashboard')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/profile')}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold"
          >
            {t('onboarding.editProfile')}
          </button>
        </div>
      </div>
    )
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!form.dob || !form.contact.trim() || !form.address.trim() || !form.height_cm || !form.weight_kg) {
      setError(t('onboarding.errRequired'))
      return
    }
    setSaving(true)
    try {
      await updateMyPatientProfile({
        name: form.name.trim(),
        age: parseInt(form.age, 10) || 30,
        gender: form.gender,
        dob: form.dob,
        contact: form.contact.trim(),
        address: form.address.trim(),
        height_cm: parseFloat(form.height_cm),
        weight_kg: parseFloat(form.weight_kg),
        smoking: form.smoking,
        alcohol: form.alcohol,
        physical_activity: form.physical_activity,
        family_diabetes: form.family_diabetes,
        family_heart: form.family_heart,
        existing_conditions: form.existing_conditions.trim(),
        medications: form.medications.trim(),
      })
      navigate('/app/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Could not save personal profile.')
    } finally {
      setSaving(false)
    }
  }

  const missing = (profile?.missing_fields || []).map((f) => trTerm(f))

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-gradient-to-r from-[#0f1f38] to-[#1e3a5f] rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-300 mb-1">
            <UserCheck className="w-4 h-4" /> {t('onboarding.badge')}
          </div>
          <h1 className="text-2xl font-bold">{t('onboarding.title')}</h1>
          <p className="text-xs text-slate-300 mt-1">{t('onboarding.subtitle')}</p>
        </div>
        <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-2.5 text-left sm:text-right flex-shrink-0">
          <div className="text-[11px] uppercase tracking-wider text-teal-200">{t('onboarding.permanentId')}</div>
          <div className="text-lg font-mono font-bold text-white">{profile?.id || '—'}</div>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-800">
          <BadgeInfo className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <strong>{t('onboarding.missingFields')}</strong> {missing.join(', ')}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-medical p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="medical-label">{t('profile.fullName')}</label>
            <input name="name" value={form.name} onChange={handleChange} required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('auth.emailAddress')}</label>
            <input value={user?.email || ''} disabled className="medical-input bg-slate-50 text-slate-500" />
          </div>
          <div>
            <label className="medical-label">{t('profile.age')}</label>
            <input name="age" type="number" min="1" max="120" value={form.age} onChange={handleChange} required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('profile.gender')}</label>
            <select name="gender" value={form.gender} onChange={handleChange} className="medical-input">
              <option value="Female">{trTerm('Female')}</option>
              <option value="Male">{trTerm('Male')}</option>
              <option value="Other">{trTerm('Other')}</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('onboarding.dob')}</label>
            <input name="dob" type="date" value={form.dob} onChange={handleChange} required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('onboarding.phone')}</label>
            <input name="contact" type="tel" value={form.contact} onChange={handleChange} placeholder="+91 98765 43210" required className="medical-input" />
          </div>
        </div>

        <div>
          <label className="medical-label">{t('onboarding.address')}</label>
          <input name="address" value={form.address} onChange={handleChange} placeholder={t('profile.address')} required className="medical-input" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="medical-label">{t('onboarding.height')}</label>
            <input name="height_cm" type="number" min="50" max="250" step="0.1" value={form.height_cm} onChange={handleChange} placeholder="168" required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('onboarding.weight')}</label>
            <input name="weight_kg" type="number" min="15" max="300" step="0.1" value={form.weight_kg} onChange={handleChange} placeholder="68" required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('onboarding.smoking')}</label>
            <select name="smoking" value={form.smoking} onChange={handleChange} className="medical-input">
              <option value="Never">{trTerm('Never')}</option>
              <option value="Former">{trTerm('Former')}</option>
              <option value="Current">{trTerm('Current')}</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('onboarding.activity')}</label>
            <select name="physical_activity" value={form.physical_activity} onChange={handleChange} className="medical-input">
              <option value="Active">{trTerm('Active')}</option>
              <option value="Moderate">{trTerm('Moderate')}</option>
              <option value="Sedentary">{trTerm('Sedentary')}</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('onboarding.famDiabetes')}</label>
            <select name="family_diabetes" value={form.family_diabetes} onChange={handleChange} className="medical-input">
              <option value="No">{trTerm('No')}</option>
              <option value="Yes">{trTerm('Yes')}</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('onboarding.famHeart')}</label>
            <select name="family_heart" value={form.family_heart} onChange={handleChange} className="medical-input">
              <option value="No">{trTerm('No')}</option>
              <option value="Yes">{trTerm('Yes')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="medical-label">{t('onboarding.existingConds')}</label>
            <input name="existing_conditions" value={form.existing_conditions} onChange={handleChange} className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('onboarding.medications')}</label>
            <input name="medications" value={form.medications} onChange={handleChange} className="medical-input" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            {t('onboarding.savedNotice', { id: profile?.id || '—' })}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow disabled:opacity-60"
          >
            {saving ? t('onboarding.savingBtn') : t('onboarding.submitBtn')}
            {!saving && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </form>
    </div>
  )
}
