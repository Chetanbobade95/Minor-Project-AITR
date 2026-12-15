import React, { useEffect, useState } from 'react'
import { Stethoscope, Save, CheckCircle2, AlertCircle, ShieldCheck, Clock } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

export default function DoctorProfileSettings() {
  const { t, trTerm } = useLanguage()
  const [form, setForm] = useState({
    full_name: '',
    specialty: 'General Physician',
    qualifications: '',
    registration_number: '',
    consultation_fee: '',
    bio: '',
    clinic_name: '',
    clinic_address: '',
    clinic_city: '',
    clinic_phone: '',
  })
  const [verified, setVerified] = useState(false)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.getDoctorProfile()
      .then((doc) => {
        setVerified(Boolean(doc.credential_verified))
        setEmail(doc.email || '')
        setForm({
          full_name: doc.full_name || '',
          specialty: doc.specialty || 'General Physician',
          qualifications: doc.qualifications || '',
          registration_number: doc.registration_number || '',
          consultation_fee: doc.consultation_fee != null ? String(doc.consultation_fee) : '',
          bio: doc.bio || '',
          clinic_name: doc.clinic?.name || '',
          clinic_address: doc.clinic?.address || '',
          clinic_city: doc.clinic?.city || '',
          clinic_phone: doc.clinic?.phone || '',
        })
      })
      .catch((err) => setError(err.message || 'Unable to load doctor profile.'))
      .finally(() => setLoading(false))
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      await api.updateDoctorProfile({
        ...form,
        consultation_fee: form.consultation_fee ? parseFloat(form.consultation_fee) : null,
      })
      setMessage(t('doctorPortal.savedDoctorMsg'))
    } catch (err) {
      setError(err.message || 'Failed to save doctor profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-teal-600" /> {t('doctorPortal.profileTitle')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t('doctorPortal.profileSubtitle')}</p>
        </div>
        {verified ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" /> {t('doctorPortal.verifiedBadge')}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-800 text-xs font-semibold">
            <Clock className="w-4 h-4" /> {t('common.pendingVerification')}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4" /> {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="medical-label">{t('profile.fullName')}</label>
            <input name="full_name" value={form.full_name} onChange={handleChange} required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('auth.emailAddress')}</label>
            <input value={email} disabled className="medical-input bg-slate-50 text-slate-500" />
          </div>
          <div>
            <label className="medical-label">{t('auth.specialty')}</label>
            <select name="specialty" value={form.specialty} onChange={handleChange} className="medical-input">
              <option value="General Physician">{trTerm('General Physician')}</option>
              <option value="Endocrinologist">{trTerm('Endocrinologist')}</option>
              <option value="Diabetologist">{trTerm('Diabetologist')}</option>
              <option value="Cardiologist">{trTerm('Cardiologist')}</option>
              <option value="Internal Medicine">{trTerm('Internal Medicine')}</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('auth.qualifications')}</label>
            <input name="qualifications" value={form.qualifications} onChange={handleChange} placeholder="MBBS, MD" className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('auth.regNumber')}</label>
            <input name="registration_number" value={form.registration_number} onChange={handleChange} className="medical-input" />
          </div>
          <div>
            <label className="medical-label">Fee (INR)</label>
            <input name="consultation_fee" type="number" min="0" value={form.consultation_fee} onChange={handleChange} placeholder="500" className="medical-input" />
          </div>
        </div>

        <div>
          <label className="medical-label">Bio</label>
          <textarea name="bio" rows={3} value={form.bio} onChange={handleChange} className="medical-input" />
        </div>

        <div className="pt-3 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="medical-label">Clinic Name</label>
              <input name="clinic_name" value={form.clinic_name} onChange={handleChange} className="medical-input" />
            </div>
            <div>
              <label className="medical-label">City</label>
              <input name="clinic_city" value={form.clinic_city} onChange={handleChange} className="medical-input" />
            </div>
            <div>
              <label className="medical-label">{t('profile.address')}</label>
              <input name="clinic_address" value={form.clinic_address} onChange={handleChange} className="medical-input" />
            </div>
            <div>
              <label className="medical-label">{t('profile.phone')}</label>
              <input name="clinic_phone" value={form.clinic_phone} onChange={handleChange} className="medical-input" />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#162d4a] text-white text-sm font-semibold disabled:opacity-60"
          >
            <Save className="w-4 h-4" /> {saving ? t('common.saving') : t('doctorPortal.saveDoctorProfile')}
          </button>
        </div>
      </form>
    </div>
  )
}
