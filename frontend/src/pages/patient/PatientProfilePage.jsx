import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { User, CheckCircle2, AlertCircle, Save, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import LoadingSpinner from '../../components/LoadingSpinner'
import useUnsavedChanges from '../../hooks/useUnsavedChanges'
import { calculateBmi } from '../../utils/bmi'

export default function PatientProfilePage() {
  const { t, i18n } = useTranslation()
  const {
    myProfile,
    updateOwnProfile,
    refreshCoreData,
    patientPreferences,
    updatePatientPreferences,
  } = useApp()

  const [form, setForm] = useState({
    name: '',
    age: '',
    dob: '',
    gender: 'Male',
    contact: '',
    height_cm: '',
    weight_kg: '',
    lifestyle: 'Sedentary',
    preferred_language: i18n.language === 'hi' ? 'hi' : 'en',
  })
  const [prefsForm, setPrefsForm] = useState({
    textSize: patientPreferences?.textSize || 'standard',
    showReminders: patientPreferences?.showReminders !== false,
    defaultCheck: patientPreferences?.defaultCheck || 'diabetes',
  })

  useEffect(() => {
    setPrefsForm({
      textSize: patientPreferences?.textSize || 'standard',
      showReminders: patientPreferences?.showReminders !== false,
      defaultCheck: patientPreferences?.defaultCheck || 'diabetes',
    })
  }, [patientPreferences])

  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null) // { type: 'success' | 'error', text: string }

  useEffect(() => {
    if (!myProfile) {
      refreshCoreData('Patient').catch(() => {})
    }
  }, [myProfile, refreshCoreData])

  useEffect(() => {
    if (myProfile) {
      setForm({
        name: myProfile.name || '',
        age: myProfile.age != null ? String(myProfile.age) : '',
        dob: myProfile.dob || '',
        gender: myProfile.gender || 'Male',
        contact: myProfile.contact || '',
        height_cm: myProfile.height_cm != null ? String(myProfile.height_cm) : '',
        weight_kg: myProfile.weight_kg != null ? String(myProfile.weight_kg) : '',
        lifestyle: myProfile.lifestyle || 'Sedentary',
        preferred_language: myProfile.preferred_language || (i18n.language === 'hi' ? 'hi' : 'en'),
      })
    }
  }, [myProfile, i18n.language])

  const isDirty = Boolean(
    myProfile &&
      !saving &&
      (form.name !== (myProfile.name || '') ||
        form.age !== (myProfile.age != null ? String(myProfile.age) : '') ||
        form.contact !== (myProfile.contact || '') ||
        form.weight_kg !== (myProfile.weight_kg != null ? String(myProfile.weight_kg) : '') ||
        prefsForm.textSize !== (patientPreferences?.textSize || 'standard') ||
        prefsForm.showReminders !== (patientPreferences?.showReminders !== false) ||
        prefsForm.defaultCheck !== (patientPreferences?.defaultCheck || 'diabetes'))
  )
  useUnsavedChanges(isDirty)

  const computedBmi = (() => {
    const calc = calculateBmi(form.weight_kg, form.height_cm)
    if (calc != null) return calc.toFixed(1)
    return myProfile?.bmi != null ? String(myProfile.bmi) : '—'
  })()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setStatus(null)

    if (!form.name.trim()) {
      setStatus({ type: 'error', text: t('auth.invalidRegister') })
      return
    }

    const ageNum = form.age ? parseInt(form.age, 10) : undefined
    if (ageNum !== undefined && (Number.isNaN(ageNum) || ageNum < 1 || ageNum > 120)) {
      setStatus({ type: 'error', text: t('auth.invalidRegister') })
      return
    }

    setSaving(true)
    try {
      await updateOwnProfile({
        name: form.name.trim(),
        age: ageNum,
        dob: form.dob || null,
        gender: form.gender,
        contact: form.contact.trim() || null,
        height_cm: form.height_cm ? parseFloat(form.height_cm) : undefined,
        weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : undefined,
        lifestyle: form.lifestyle,
        preferred_language: form.preferred_language,
      })
      updatePatientPreferences({
        textSize: prefsForm.textSize,
        showReminders: prefsForm.showReminders,
        defaultCheck: prefsForm.defaultCheck,
      })
      setStatus({ type: 'success', text: t('profile.saved') })
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Could not save your profile.' })
    } finally {
      setSaving(false)
    }
  }

  if (!myProfile) {
    return (
      <div className="py-12">
        <LoadingSpinner message={t('common.loading')} />
      </div>
    )
  }

  return (
    <div className="max-w-3xl space-y-6 pb-8">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center">
            <User size={24} className="text-teal-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('profile.title')}</h1>
            <p className="text-sm text-slate-600">{t('profile.subtitle')}</p>
          </div>
        </div>
        <div className="px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm">
          <span className="text-slate-500">{t('profile.patientId')}: </span>
          <span className="font-mono font-bold text-[#1e3a5f]">{myProfile.id}</span>
        </div>
      </div>

      {status && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2.5 border ${
            status.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {status.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{status.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="profile-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('auth.fullName')}
            </label>
            <input
              id="profile-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>

          <div>
            <label htmlFor="profile-age" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('auth.age')}
            </label>
            <input
              id="profile-age"
              type="number"
              min="1"
              max="120"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label htmlFor="profile-dob" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('auth.dob')}
            </label>
            <input
              id="profile-dob"
              type="date"
              value={form.dob}
              onChange={(e) => setForm({ ...form, dob: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label htmlFor="profile-gender" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('auth.gender')}
            </label>
            <select
              id="profile-gender"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="Male">{t('common.male')}</option>
              <option value="Female">{t('common.female')}</option>
              <option value="Other">{t('common.other')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="profile-contact" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('auth.contact')}
            </label>
            <input
              id="profile-contact"
              type="text"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label htmlFor="profile-height" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('wizard.heightLabel')}
            </label>
            <input
              id="profile-height"
              type="number"
              min="80"
              max="250"
              step="0.1"
              value={form.height_cm}
              onChange={(e) => setForm({ ...form, height_cm: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label htmlFor="profile-weight" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('wizard.weightLabel')}
            </label>
            <input
              id="profile-weight"
              type="number"
              min="20"
              max="250"
              step="0.1"
              value={form.weight_kg}
              onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label htmlFor="profile-lang" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t('auth.preferredLanguage')}
            </label>
            <select
              id="profile-lang"
              value={form.preferred_language}
              onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="en">{t('lang.english')}</option>
              <option value="hi">{t('lang.hindi')}</option>
            </select>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">{t('wizard.bmiLabel')}</span>
            <span className="text-base font-bold text-[#1e3a5f]">{computedBmi} kg/m²</span>
          </div>
        </div>

        {/* Dedicated Patient Preferences Section */}
        <div className="pt-5 border-t border-slate-200 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F172A] flex items-center gap-2">
            <SlidersHorizontal size={18} className="text-[#0D9488]" />
            {t('profile.preferencesTitle')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-text-size" className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t('profile.textSizeLabel')}
              </label>
              <select
                id="pref-text-size"
                value={prefsForm.textSize}
                onChange={(e) => setPrefsForm({ ...prefsForm, textSize: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="standard">{t('profile.textSizeStandard')}</option>
                <option value="large">{t('profile.textSizeLarge')}</option>
                <option value="xlarge">{t('profile.textSizeXLarge')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="pref-default-check" className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t('profile.defaultCheckLabel')}
              </label>
              <select
                id="pref-default-check"
                value={prefsForm.defaultCheck}
                onChange={(e) => setPrefsForm({ ...prefsForm, defaultCheck: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="diabetes">{t('profile.checkDiabetes')}</option>
                <option value="cardiovascular">{t('profile.checkHeart')}</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={prefsForm.showReminders}
              onChange={(e) => setPrefsForm({ ...prefsForm, showReminders: e.target.checked })}
              className="w-4 h-4 accent-[#0D9488] rounded"
            />
            <span className="text-sm font-medium text-[#0F172A]">{t('profile.notificationsLabel')}</span>
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white font-semibold text-sm shadow-sm"
          >
            <Save size={16} />
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
