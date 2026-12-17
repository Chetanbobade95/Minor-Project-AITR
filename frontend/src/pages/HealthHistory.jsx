import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  History,
  Activity,
  FileText,
  Plus,
  AlertCircle,
  CheckCircle,
  Lock,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'
import LoadingSpinner from '../components/LoadingSpinner'

export default function HealthHistory() {
  const { isAuthenticated, user } = useApp()
  const { t, td, trTerm } = useLanguage()
  const [history, setHistory] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState(null)

  const [recordForm, setRecordForm] = useState({
    height_cm: '',
    weight_kg: '',
    systolic_bp: '',
    diastolic_bp: '',
    glucose: '',
    hba1c: '',
    notes: '',
  })

  const loadHistory = async () => {
    if (!isAuthenticated) return
    setLoading(true)
    setError(null)
    try {
      const data = await api.getHistory()
      setHistory(data)
    } catch (err) {
      setError(err.message || t('history.errLoad'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [isAuthenticated])

  const handleSaveRecord = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSavedMsg(null)
    try {
      await api.addHealthRecord({
        height_cm: recordForm.height_cm ? parseFloat(recordForm.height_cm) : null,
        weight_kg: recordForm.weight_kg ? parseFloat(recordForm.weight_kg) : null,
        systolic_bp: recordForm.systolic_bp ? parseFloat(recordForm.systolic_bp) : null,
        diastolic_bp: recordForm.diastolic_bp ? parseFloat(recordForm.diastolic_bp) : null,
        glucose: recordForm.glucose ? parseFloat(recordForm.glucose) : null,
        hba1c: recordForm.hba1c ? parseFloat(recordForm.hba1c) : null,
        notes: recordForm.notes,
      })
      setRecordForm({ height_cm: '', weight_kg: '', systolic_bp: '', diastolic_bp: '', glucose: '', hba1c: '', notes: '' })
      setSavedMsg(t('history.savedMsg'))
      await loadHistory()
    } catch (err) {
      setError(err.message || t('history.errSave'))
    } finally {
      setSaving(false)
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="medical-card max-w-xl mx-auto text-center py-12 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#EAF4FF] text-[#103B70] flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-[#103B70]">{t('common.signInRequired')}</h1>
        <p className="text-sm text-[#71849A]">
          {t('history.privacyDesc')}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/login" className="btn-primary">{t('common.signIn')}</Link>
          <Link to="/register" className="btn-outline">{t('common.createAccount')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="glass-panel p-5 page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#103B70] flex items-center gap-2">
            <History className="w-6 h-6 text-[#1557A6]" />
            {t('history.title')}
          </h1>
          <p className="text-sm text-[#71849A] mt-0.5">
            {t('history.signedInAs')} <strong className="text-[#18324D]">{user?.full_name}</strong> ({user?.patient_profile?.id || trTerm(user?.role)})
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Add Health Measurement */}
      <div className="medical-card">
        <h2 className="section-title flex items-center gap-2">
          <Plus className="w-5 h-5 text-teal-600" />
          {t('history.addTitle')}
        </h2>
        <p className="section-subtitle mb-4">{t('history.addSubtitle')}</p>

        <form onSubmit={handleSaveRecord} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="medical-label">{t('history.heightCm')}</label>
            <input type="number" step="0.1" value={recordForm.height_cm} onChange={e => setRecordForm(p => ({ ...p, height_cm: e.target.value }))} className="medical-input" placeholder="170" />
          </div>
          <div>
            <label className="medical-label">{t('history.weightKg')}</label>
            <input type="number" step="0.1" value={recordForm.weight_kg} onChange={e => setRecordForm(p => ({ ...p, weight_kg: e.target.value }))} className="medical-input" placeholder="72" />
          </div>
          <div>
            <label className="medical-label">{t('history.systolicBp')}</label>
            <input type="number" value={recordForm.systolic_bp} onChange={e => setRecordForm(p => ({ ...p, systolic_bp: e.target.value }))} className="medical-input" placeholder="122" />
          </div>
          <div>
            <label className="medical-label">{t('history.diastolicBp')}</label>
            <input type="number" value={recordForm.diastolic_bp} onChange={e => setRecordForm(p => ({ ...p, diastolic_bp: e.target.value }))} className="medical-input" placeholder="80" />
          </div>
          <div>
            <label className="medical-label">{t('history.glucoseMg')}</label>
            <input type="number" step="0.1" value={recordForm.glucose} onChange={e => setRecordForm(p => ({ ...p, glucose: e.target.value }))} className="medical-input" placeholder="110" />
          </div>
          <div>
            <label className="medical-label">{t('history.hba1cPct')}</label>
            <input type="number" step="0.1" value={recordForm.hba1c} onChange={e => setRecordForm(p => ({ ...p, hba1c: e.target.value }))} className="medical-input" placeholder="5.8" />
          </div>
          <div className="sm:col-span-3 lg:col-span-5">
            <input type="text" value={recordForm.notes} onChange={e => setRecordForm(p => ({ ...p, notes: e.target.value }))} className="medical-input" placeholder={t('history.notesPlaceholder')} />
          </div>
          <button type="submit" disabled={saving} className="btn-primary justify-center">
            {saving ? t('common.saving') : t('history.saveBtn')}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="medical-card"><LoadingSpinner message={t('history.loadingTimeline')} /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Predictions History */}
          <div className="medical-card">
            <h2 className="section-title flex items-center gap-2 mb-3">
              <Activity className="w-5 h-5 text-teal-600" />
              {t('history.predictionsTitle', { count: history?.predictions?.length || 0 })}
            </h2>
            {!history?.predictions?.length ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                {t('history.noPredictions')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {history.predictions.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-[#EAF4FF]/60 border border-[#1557A6]/12">
                    <div>
                      <p className="text-sm font-semibold text-[#103B70] capitalize">{trTerm(p.prediction_type)} {t('history.assessmentLabel')}</p>
                      <p className="text-xs text-[#71849A]">
                        {td(p.model_name)} · {p.created_at ? new Date(p.created_at).toLocaleString() : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <RiskBadge level={p.risk_level} />
                      <p className="text-xs font-bold text-[#103B70] mt-1">{p.probability}%</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Measurements History */}
          <div className="medical-card">
            <h2 className="section-title flex items-center gap-2 mb-3">
              <FileText className="w-5 h-5 text-[#1e3a5f]" />
              {t('history.recordsTitle', { count: history?.health_records?.length || 0 })}
            </h2>
            {!history?.health_records?.length ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                {t('history.noRecords')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {history.health_records.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl bg-[#EAF4FF]/60 border border-[#1557A6]/12 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-[#103B70] uppercase">{trTerm(r.source)}</span>
                      <span className="text-[#71849A]">{r.recorded_at ? new Date(r.recorded_at).toLocaleString() : ''}</span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-slate-700">
                      {r.glucose != null && (
                        r.glucose >= 1 && r.glucose <= 3 && Number.isInteger(r.glucose)
                          ? <span>{trTerm('Glucose')}: <strong>{{ 1: trTerm('Normal'), 2: trTerm('Above Normal'), 3: trTerm('Well Above Normal') }[r.glucose]}</strong></span>
                          : <span>{trTerm('Glucose')}: <strong>{r.glucose} mg/dL</strong></span>
                      )}
                      {r.hba1c != null && <span>HbA1c: <strong>{r.hba1c}%</strong></span>}
                      {r.systolic_bp != null && <span>BP: <strong>{r.systolic_bp}/{r.diastolic_bp || '—'}</strong></span>}
                      {r.bmi != null && <span>BMI: <strong>{r.bmi}</strong></span>}
                    </div>
                    {r.notes && <p className="text-slate-500 mt-1">{td(r.notes)}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
