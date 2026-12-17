import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { User, CheckCircle, AlertCircle, Lock } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'

export default function ProfileSettings() {
  const { user, isAuthenticated, updateProfile, updateMyPatientProfile, logout } = useApp()
  const { lang, setLanguage, t, trTerm } = useLanguage()
  const profile = user?.patient_profile

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    age: profile?.age ?? '',
    gender: profile?.gender || 'Other',
    dob: profile?.dob || '',
    address: profile?.address || '',
    height_cm: profile?.height_cm ?? '',
    weight_kg: profile?.weight_kg ?? '',
    contact: profile?.contact || '',
    smoking: profile?.smoking || 'Never',
    physical_activity: profile?.physical_activity || 'Moderate',
    family_diabetes: profile?.family_diabetes || 'No',
    family_heart: profile?.family_heart || 'No',
    existing_conditions: profile?.existing_conditions || '',
    medications: profile?.medications || '',
    consent_data_processing: user?.consent_granted ?? true,
  })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (user) {
      const p = user.patient_profile
      setForm({
        full_name: user.full_name || '',
        age: p?.age ?? '',
        gender: p?.gender || 'Other',
        dob: p?.dob || '',
        address: p?.address || '',
        height_cm: p?.height_cm ?? '',
        weight_kg: p?.weight_kg ?? '',
        contact: p?.contact || '',
        smoking: p?.smoking || 'Never',
        physical_activity: p?.physical_activity || 'Moderate',
        family_diabetes: p?.family_diabetes || 'No',
        family_heart: p?.family_heart || 'No',
        existing_conditions: p?.existing_conditions || '',
        medications: p?.medications || '',
        consent_data_processing: user.consent_granted ?? true,
      })
    }
  }, [user])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMsg(null)
    setError(null)
    try {
      await updateProfile({
        full_name: form.full_name,
        age: form.age ? parseInt(form.age, 10) : null,
        gender: form.gender,
        height_cm: form.height_cm ? parseFloat(form.height_cm) : null,
        weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
        contact: form.contact,
        smoking: form.smoking,
        physical_activity: form.physical_activity,
        preferred_language: lang,
        consent_data_processing: form.consent_data_processing,
      })
      if (user?.role === 'patient') {
        await updateMyPatientProfile({
          name: form.full_name,
          age: form.age ? parseInt(form.age, 10) : 30,
          gender: form.gender,
          dob: form.dob,
          address: form.address,
          contact: form.contact,
          height_cm: form.height_cm ? parseFloat(form.height_cm) : null,
          weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
          smoking: form.smoking,
          physical_activity: form.physical_activity,
          family_diabetes: form.family_diabetes,
          family_heart: form.family_heart,
          existing_conditions: form.existing_conditions,
          medications: form.medications,
        })
      }
      setMsg(t('profile.savedMsg'))
    } catch (err) {
      setError(err.message || 'Update failed.')
    } finally {
      setSaving(false)
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="medical-card max-w-xl mx-auto text-center py-12 space-y-4">
        <Lock className="w-10 h-10 text-slate-400 mx-auto" />
        <h1 className="text-xl font-bold text-[#1e3a5f]">{t('profile.subtitleSignIn')}</h1>
        <p className="text-sm text-slate-500">{t('profile.subtitleGuest')}</p>
        <div className="flex justify-center gap-3">
          <Link to="/login" className="btn-teal">{t('common.signIn')}</Link>
          <Link to="/register" className="btn-outline">{t('common.register')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <div className="glass-panel p-5 page-header flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#103B70] flex items-center gap-2">
            <User className="w-6 h-6 text-[#1557A6]" />
            {t('profile.title')}
          </h1>
          <p className="text-sm text-[#71849A] mt-0.5">
            {user?.email} · {trTerm(user?.role)}
            {profile?.id && (
              <>
                {' '}· {t('patientDash.permanentId')}: <span className="font-mono font-bold text-[#103B70]">{profile.id}</span>
              </>
            )}
          </p>
        </div>
        <button type="button" onClick={logout} className="btn-outline text-red-600 border-red-200 hover:bg-red-50">
          {t('common.signOut')}
        </button>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle className="w-4 h-4" />
          <span>{msg}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="medical-card space-y-4">
        <h2 className="section-title">{t('profile.formTitle')}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="medical-label">{t('profile.fullName')}</label>
            <input type="text" value={form.full_name} onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))} className="medical-input" required />
          </div>
          <div>
            <label className="medical-label">{t('profile.languagePref')}</label>
            <select value={lang} onChange={(e) => setLanguage(e.target.value)} className="medical-select">
              <option value="en">English (EN)</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>
        </div>

        {user?.role === 'patient' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="medical-label">{t('profile.age')}</label>
                <input type="number" value={form.age} onChange={(e) => setForm((p) => ({ ...p, age: e.target.value }))} className="medical-input" />
              </div>
              <div>
                <label className="medical-label">{t('profile.gender')}</label>
                <select value={form.gender} onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))} className="medical-select">
                  <option value="Female">{trTerm('Female')}</option>
                  <option value="Male">{trTerm('Male')}</option>
                  <option value="Other">{trTerm('Other')}</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="medical-label">{t('profile.dob')}</label>
                <input type="date" value={form.dob} onChange={(e) => setForm((p) => ({ ...p, dob: e.target.value }))} className="medical-input" />
              </div>
              <div>
                <label className="medical-label">{t('profile.phone')}</label>
                <input type="text" value={form.contact} onChange={(e) => setForm((p) => ({ ...p, contact: e.target.value }))} className="medical-input" />
              </div>
            </div>
            <div>
              <label className="medical-label">{t('profile.address')}</label>
              <input type="text" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} className="medical-input" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="medical-label">{t('profile.height')}</label>
                <input type="number" step="0.1" value={form.height_cm} onChange={(e) => setForm((p) => ({ ...p, height_cm: e.target.value }))} className="medical-input" />
              </div>
              <div>
                <label className="medical-label">{t('profile.weight')}</label>
                <input type="number" step="0.1" value={form.weight_kg} onChange={(e) => setForm((p) => ({ ...p, weight_kg: e.target.value }))} className="medical-input" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="medical-label">{t('profile.famDiabetes')}</label>
                <select value={form.family_diabetes} onChange={(e) => setForm((p) => ({ ...p, family_diabetes: e.target.value }))} className="medical-select">
                  <option value="No">{trTerm('No')}</option>
                  <option value="Yes">{trTerm('Yes')}</option>
                </select>
              </div>
              <div>
                <label className="medical-label">{t('profile.famHeart')}</label>
                <select value={form.family_heart} onChange={(e) => setForm((p) => ({ ...p, family_heart: e.target.value }))} className="medical-select">
                  <option value="No">{trTerm('No')}</option>
                  <option value="Yes">{trTerm('Yes')}</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="medical-label">{t('profile.existingConds')}</label>
                <input type="text" value={form.existing_conditions} onChange={(e) => setForm((p) => ({ ...p, existing_conditions: e.target.value }))} className="medical-input" />
              </div>
              <div>
                <label className="medical-label">{t('profile.medications')}</label>
                <input type="text" value={form.medications} onChange={(e) => setForm((p) => ({ ...p, medications: e.target.value }))} className="medical-input" />
              </div>
            </div>
          </>
        )}

        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#EAF4FF]/70 border border-[#35B9D8]/25 cursor-pointer text-xs text-[#18324D]">
          <input
            type="checkbox"
            checked={form.consent_data_processing}
            onChange={(e) => setForm((p) => ({ ...p, consent_data_processing: e.target.checked }))}
            className="mt-0.5 rounded text-[#1557A6]"
          />
          <span>
            <strong>{t('profile.consentStrong')}</strong> {t('profile.consentDesc')}
          </span>
        </label>

        <button type="submit" disabled={saving} className="btn-primary w-full justify-center">
          {saving ? t('common.saving') : t('profile.saveBtn')}
        </button>

        {msg && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-700">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{msg}</span>
          </div>
        )}
      </form>
    </div>
  )
}
