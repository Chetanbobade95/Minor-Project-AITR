import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Layers, Activity, Heart, CheckCircle2, AlertCircle, Brain, MapPin, ShieldCheck, ArrowRight,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'

export default function UnifiedAssessment() {
  const { user, updateRiskAssessment, setDoctorSearchIntent } = useApp()
  const { t, td, trTerm } = useLanguage()
  const profile = user?.patient_profile

  const [form, setForm] = useState({
    fasting_glucose_mg_dl: '118',
    hba1c: '6.1',
    systolic_bp: '132',
    diastolic_bp: '84',
    height_cm: '168',
    weight_kg: '72',
    cholesterol_tier: '2',
    smoking: 'false',
    alcohol: 'false',
    active: 'true',
    pregnancies: '0',
    insulin: '90',
    skin_thickness: '22',
    diabetes_pedigree_function: '0.45',
  })
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (profile) {
      setForm((prev) => ({
        ...prev,
        height_cm: profile.height_cm ? String(profile.height_cm) : prev.height_cm,
        weight_kg: profile.weight_kg ? String(profile.weight_kg) : prev.weight_kg,
        systolic_bp: profile.systolic_bp ? String(profile.systolic_bp) : prev.systolic_bp,
        diastolic_bp: profile.diastolic_bp ? String(profile.diastolic_bp) : prev.diastolic_bp,
        smoking: profile.smoking === 'Current' ? 'true' : 'false',
        active: profile.physical_activity === 'Active' || profile.physical_activity === 'Moderate' ? 'true' : 'false',
      }))
    }
  }, [profile])

  const h = parseFloat(form.height_cm) || 0
  const w = parseFloat(form.weight_kg) || 0
  const computedBmi = h > 0 && w > 0 ? (w / ((h / 100) ** 2)).toFixed(1) : profile?.bmi || '25.5'

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await api.predictDual({
        patient_id: profile?.id,
        height_cm: parseFloat(form.height_cm) || undefined,
        weight_kg: parseFloat(form.weight_kg) || undefined,
        bmi: parseFloat(computedBmi) || undefined,
        systolic_bp: parseFloat(form.systolic_bp),
        diastolic_bp: parseFloat(form.diastolic_bp),
        fasting_glucose_mg_dl: parseFloat(form.fasting_glucose_mg_dl),
        hba1c: form.hba1c ? parseFloat(form.hba1c) : undefined,
        cholesterol_tier: parseInt(form.cholesterol_tier, 10),
        smoking: form.smoking === 'true',
        alcohol: form.alcohol === 'true',
        active: form.active === 'true',
        pregnancies: parseFloat(form.pregnancies) || 0,
        insulin: parseFloat(form.insulin) || 85,
        skin_thickness: parseFloat(form.skin_thickness) || 22,
        diabetes_pedigree_function: parseFloat(form.diabetes_pedigree_function) || 0.45,
      })
      setResult(res)
      if (res.diabetes) {
        updateRiskAssessment('diabetes', {
          level: res.diabetes.level,
          probability: res.diabetes.probability,
          timestamp: res.assessed_at,
        })
      }
      if (res.cardiovascular) {
        updateRiskAssessment('cardiovascular', {
          level: res.cardiovascular.level,
          probability: res.cardiovascular.probability,
          timestamp: res.assessed_at,
        })
      }
    } catch (err) {
      setError(err.message || 'Dual assessment failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white/85 backdrop-blur-xl rounded-3xl border border-white p-6 shadow-glass flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1557A6] mb-1">
            <Layers className="w-4 h-4 text-[#35B9D8]" /> {t('unified.badge')}
          </div>
          <h1 className="text-2xl font-bold text-[#103B70]">{t('unified.title')}</h1>
          <p className="text-xs text-[#71849A] mt-1">
            {t('unified.subtitle', {
              name: profile?.name || user?.full_name || trTerm('patient'),
              age: profile?.age || '—',
              gender: trTerm(profile?.gender || '—'),
              id: profile?.id || '—',
            })}
          </p>
        </div>
        <Link to="/app/reports/scanner" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold hover:bg-teal-100 flex-shrink-0">
          {t('unified.scanInstead')} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white/85 backdrop-blur-xl rounded-3xl border border-white p-6 shadow-glass space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="medical-label">{t('unified.fastingGlucose')}</label>
            <input type="number" name="fasting_glucose_mg_dl" value={form.fasting_glucose_mg_dl} onChange={handleChange} min="40" max="500" required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('unified.hba1c')}</label>
            <input type="number" step="0.1" name="hba1c" value={form.hba1c} onChange={handleChange} min="3" max="18" className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('unified.systolicBp')}</label>
            <input type="number" name="systolic_bp" value={form.systolic_bp} onChange={handleChange} min="70" max="240" required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('unified.diastolicBp')}</label>
            <input type="number" name="diastolic_bp" value={form.diastolic_bp} onChange={handleChange} min="40" max="140" required className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('cardio.height')}</label>
            <input type="number" step="0.1" name="height_cm" value={form.height_cm} onChange={handleChange} className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('cardio.weight')} · BMI {computedBmi}</label>
            <input type="number" step="0.1" name="weight_kg" value={form.weight_kg} onChange={handleChange} className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('unified.cholesterolTier')}</label>
            <select name="cholesterol_tier" value={form.cholesterol_tier} onChange={handleChange} className="medical-input">
              <option value="1">{t('cardio.chol1')} (&lt; 200 mg/dL)</option>
              <option value="2">{t('cardio.chol2')} (200-239 mg/dL)</option>
              <option value="3">{t('cardio.chol3')} (&ge; 240 mg/dL)</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('cardio.active')}</label>
            <select name="active" value={form.active} onChange={handleChange} className="medical-input">
              <option value="true">{trTerm('Active')}</option>
              <option value="false">{trTerm('Sedentary')}</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('cardio.smoking')}</label>
            <select name="smoking" value={form.smoking} onChange={handleChange} className="medical-input">
              <option value="false">{trTerm('No')}</option>
              <option value="true">{trTerm('Yes')}</option>
            </select>
          </div>
          <div>
            <label className="medical-label">{t('diabetes.insulin')}</label>
            <input type="number" name="insulin" value={form.insulin} onChange={handleChange} className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('diabetes.skinThickness')}</label>
            <input type="number" name="skin_thickness" value={form.skin_thickness} onChange={handleChange} className="medical-input" />
          </div>
          <div>
            <label className="medical-label">{t('diabetes.dpf')}</label>
            <input type="number" step="0.01" name="diabetes_pedigree_function" value={form.diabetes_pedigree_function} onChange={handleChange} className="medical-input" />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-teal-600 flex-shrink-0" />
            {t('unified.savedNote', { id: profile?.id || '—' })}
          </div>
          <button type="submit" disabled={loading} className="btn-primary px-6 py-2.5 text-sm disabled:opacity-60">
            {loading ? t('unified.runningBtn') : t('unified.runBtn')}
          </button>
        </div>
      </form>

      {result && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Diabetes Card */}
            <div className="bg-white/85 backdrop-blur-xl rounded-3xl border border-white p-6 shadow-glass space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#1557A6]" />
                  <h2 className="text-base font-bold text-[#103B70]">{t('unified.diabetesCard')}</h2>
                </div>
                <RiskBadge level={result.diabetes?.level} />
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-[#103B70]">{result.diabetes?.probability}%</span>
                <span className="text-xs text-[#71849A]">{td(result.diabetes?.model)}</span>
              </div>
              <p className="text-xs text-[#18324D] leading-relaxed">{td(result.diabetes?.plain_summary)}</p>
              <div className="space-y-1.5">
                {(result.diabetes?.factors || []).slice(0, 4).map((f, i) => (
                  <div key={i} className="flex items-center justify-between text-xs bg-[#EAF4FF]/70 border border-[#D8EBFF] px-3 py-1.5 rounded-xl">
                    <span className="font-medium text-[#18324D]">{trTerm(f.name)} ({trTerm(String(f.value))}{f.unit ? ` ${f.unit}` : ''})</span>
                    <span className={f.direction === 'positive' ? 'text-[#E65353] font-semibold' : 'text-[#22A77A] font-semibold'}>
                      {f.shap_value != null ? `SHAP ${f.shap_value > 0 ? '+' : ''}${f.shap_value}` : f.contribution}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* CV Card */}
            <div className="bg-white/85 backdrop-blur-xl rounded-3xl border border-white p-6 shadow-glass space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#E65353]" />
                  <h2 className="text-base font-bold text-[#103B70]">{t('unified.cvCard')}</h2>
                </div>
                <RiskBadge level={result.cardiovascular?.level} />
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-[#103B70]">{result.cardiovascular?.probability}%</span>
                <span className="text-xs text-[#71849A]">{td(result.cardiovascular?.model)}</span>
              </div>
              <p className="text-xs text-[#18324D] leading-relaxed">{td(result.cardiovascular?.plain_summary)}</p>
              <div className="space-y-1.5">
                {(result.cardiovascular?.factors || []).slice(0, 4).map((f, i) => (
                  <div key={i} className="flex items-center justify-between text-xs bg-[#EAF4FF]/70 border border-[#D8EBFF] px-3 py-1.5 rounded-xl">
                    <span className="font-medium text-[#18324D]">{trTerm(f.name)} ({trTerm(String(f.value))}{f.unit ? ` ${f.unit}` : ''})</span>
                    <span className={f.direction === 'positive' ? 'text-[#E65353] font-semibold' : 'text-[#22A77A] font-semibold'}>
                      {f.shap_value != null ? `SHAP ${f.shap_value > 0 ? '+' : ''}${f.shap_value}` : f.contribution}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white/85 backdrop-blur-xl rounded-3xl border border-white p-6 shadow-glass space-y-4">
            <h3 className="text-sm font-bold text-[#103B70]">{t('unified.combinedOverview')}</h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {(result.shared_risk_factors || []).map((s, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
                  <span>{td(s)}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-600 mb-1.5">{t('unified.nextSteps')}</div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                {(result.recommended_next_steps || []).map((r, idx) => <li key={idx}>{td(r)}</li>)}
              </ul>
            </div>
            <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <strong>{t('unified.methodology')}</strong> {td(result.methodology_note)}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/app/explainable-ai" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">
                <Brain className="w-4 h-4" /> {t('unified.exploreShap')}
              </Link>
              <Link
                to="/app/doctors"
                onClick={() => setDoctorSearchIntent({
                  diabetesRisk: result.diabetes?.level,
                  cvRisk: result.cardiovascular?.level,
                  selectedSpecialty: 'All Recommended',
                })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#1e3a5f]"
              >
                <MapPin className="w-4 h-4 text-teal-600" /> {t('unified.findSpecialists')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
