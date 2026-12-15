import React, { useState, useRef, useEffect } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  Info,
  Zap,
  ChevronRight,
  RotateCcw,
  Download,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  Legend,
  Cell,
} from 'recharts'
import api from '../services/api'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import DemoBanner from '../components/DemoBanner'
import LoadingSpinner from '../components/LoadingSpinner'
import RiskBadge from '../components/RiskBadge'
import ElevatedRiskDoctorAlert from '../components/ElevatedRiskDoctorAlert'

// ─── Constants ────────────────────────────────────────────────────────────────

const INITIAL_FORM = {
  pregnancies: '',
  glucose: '',
  bloodPressure: '',
  skinThickness: '',
  insulin: '',
  bmi: '',
  diabetesPedigree: '',
  age: '',
}

const REFERENCE_ROWS = [
  { parameter: 'Glucose (fasting)', low: '< 100 mg/dL', borderline: '100–125 mg/dL', high: '≥ 126 mg/dL' },
  { parameter: 'Blood Pressure (diastolic)', low: '< 80 mmHg', borderline: '80–89 mmHg', high: '≥ 90 mmHg' },
  { parameter: 'BMI', low: '18.5–24.9', borderline: '25–29.9', high: '≥ 30' },
  { parameter: 'Insulin', low: '< 25 μU/mL', borderline: '25–166 μU/mL', high: '> 166 μU/mL' },
]

const RISK_CONFIG = {
  Low: { color: '#16a34a', bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-800', bar: '#16a34a' },
  Moderate: { color: '#d97706', bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', bar: '#d97706' },
  High: { color: '#dc2626', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800', bar: '#dc2626' },
}

const RECOMMENDATIONS = {
  High: [
    { icon: <AlertTriangle className="w-4 h-4 text-red-600" />, text: 'Immediate HbA1c test recommended' },
    { icon: <ChevronRight className="w-4 h-4 text-red-600" />, text: 'Consult endocrinologist within 2 weeks' },
    { icon: <ChevronRight className="w-4 h-4 text-red-600" />, text: 'Review diet and physical activity plan' },
    { icon: <ChevronRight className="w-4 h-4 text-red-600" />, text: 'Consider fasting glucose test' },
  ],
  Moderate: [
    { icon: <Info className="w-4 h-4 text-amber-600" />, text: 'Schedule follow-up glucose test in 3 months' },
    { icon: <ChevronRight className="w-4 h-4 text-amber-600" />, text: 'Lifestyle intervention recommended' },
    { icon: <ChevronRight className="w-4 h-4 text-amber-600" />, text: 'Monitor weight and BMI regularly' },
  ],
  Low: [
    { icon: <CheckCircle className="w-4 h-4 text-green-600" />, text: 'Annual screening recommended' },
    { icon: <ChevronRight className="w-4 h-4 text-green-600" />, text: 'Maintain healthy lifestyle habits' },
    { icon: <ChevronRight className="w-4 h-4 text-green-600" />, text: 'Return if symptoms develop' },
  ],
}

// ─── Helper: resolve risk level from probability (0-100) ───────────────────────

function resolveRiskLevel(pct) {
  if (pct >= 65) return 'High'
  if (pct >= 35) return 'Moderate'
  return 'Low'
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function FormField({ label, name, value, onChange, min, max, step = 1, hint, unit }) {
  const showUnit = unit && !String(label || '').includes('(')
  return (
    <div className="space-y-1">
      <label className="medical-label flex items-center gap-1">
        {label}
        {showUnit && <span className="text-xs text-slate-400 font-normal">({unit})</span>}
      </label>
      <input
        type="number"
        name={name}
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        step={step}
        placeholder={`${min} – ${max}`}
        className="medical-input"
      />
      {hint && (
        <p className="text-xs text-slate-500 flex items-start gap-1">
          <Info className="w-3 h-3 mt-0.5 flex-shrink-0 text-teal-500" />
          {hint}
        </p>
      )}
    </div>
  )
}

function ReferenceTable({ open, onToggle }) {
  const { t, trTerm } = useLanguage()
  return (
    <div className="mt-4 rounded-lg border border-slate-200 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-slate-50 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Info className="w-4 h-4 text-teal-500" />
          {t('common.referenceValues')}
        </span>
        <ChevronRight
          className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
        />
      </button>
      {open && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="text-left px-3 py-2 font-semibold text-slate-600">{t('scanner.colParam')}</th>
                <th className="text-left px-3 py-2 font-semibold text-green-700">{t('common.normal')}</th>
                <th className="text-left px-3 py-2 font-semibold text-amber-700">{t('common.borderline')}</th>
                <th className="text-left px-3 py-2 font-semibold text-red-700">{t('common.highRisk')}</th>
              </tr>
            </thead>
            <tbody>
              {REFERENCE_ROWS.map((row) => (
                <tr key={row.parameter} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-700 font-medium">{trTerm(row.parameter)}</td>
                  <td className="px-3 py-2 text-green-700">{row.low}</td>
                  <td className="px-3 py-2 text-amber-700">{row.borderline}</td>
                  <td className="px-3 py-2 text-red-700">{row.high}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// Radial gauge showing risk percentage (expects normalized 0-100 pct)
function RiskGauge({ probability, riskLevel }) {
  const { t } = useLanguage()
  const pct = probability > 1 ? Math.round(probability) : Math.round(probability * 100)
  const cfg = RISK_CONFIG[riskLevel]

  const data = [
    { name: 'Risk', value: pct, fill: cfg.color },
    { name: 'Remaining', value: 100 - pct, fill: '#e2e8f0' },
  ]

  return (
    <div className="relative flex flex-col items-center">
      <div className="relative w-44 h-44">
        <RadialBarChart
          width={176}
          height={176}
          cx={88}
          cy={88}
          innerRadius={60}
          outerRadius={82}
          startAngle={90}
          endAngle={-270}
          data={data}
          barSize={18}
        >
          <RadialBar dataKey="value" cornerRadius={9} isAnimationActive />
        </RadialBarChart>
        {/* Centre label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-4xl font-black" style={{ color: cfg.color }}>
            {pct}%
          </span>
          <span className="text-xs text-slate-500 mt-0.5">{t('common.riskScore')}</span>
        </div>
      </div>
    </div>
  )
}

// Horizontal bar chart for contributing factors
function FactorsChart({ factors }) {
  const { t, trTerm } = useLanguage()
  if (!factors || factors.length === 0) return null

  const totalContrib = factors.reduce((s, f) => s + Math.abs(f.contribution || 0), 0) || 1
  const chartData = factors.map((f) => ({
    name: trTerm(f.name),
    contribution: Math.round((Math.abs(f.contribution) / totalContrib) * 1000) / 1000,
    positive: f.contribution > 0,
    rawValue: f.value,
  }))

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const d = chartData.find((c) => c.name === payload[0]?.payload?.name)
      return (
        <div className="bg-white border border-slate-200 shadow-lg rounded-lg p-3 text-xs">
          <p className="font-semibold text-slate-800 mb-1">{payload[0]?.payload?.name}</p>
          <p className="text-slate-600">
            {t('common.contribution')}: <span className="font-bold">{(payload[0]?.value * 100).toFixed(1)}%</span>
          </p>
          {d?.rawValue !== undefined && (
            <p className="text-slate-600">
              {t('common.value')}: <span className="font-bold">{d.rawValue}</span>
            </p>
          )}
          <p className={d?.positive ? 'text-red-600 font-medium mt-1' : 'text-green-600 font-medium mt-1'}>
            {d?.positive ? `▲ ${t('common.increasesRisk')}` : `▼ ${t('common.decreasesRisk')}`}
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(180, chartData.length * 36)}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
        <XAxis type="number" domain={[0, 1]} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} tick={{ fontSize: 11 }} />
        <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
        <Tooltip content={<CustomTooltip />} />
        <Bar dataKey="contribution" radius={[0, 4, 4, 0]}>
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.positive ? '#ef4444' : '#16a34a'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function Recommendations({ riskLevel }) {
  const { td } = useLanguage()
  const items = RECOMMENDATIONS[riskLevel] || RECOMMENDATIONS.Low
  const cfg = RISK_CONFIG[riskLevel]
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className={`flex items-start gap-2 rounded-lg px-3 py-2 ${cfg.bg} ${cfg.border} border`}>
          <span className="mt-0.5 flex-shrink-0">{item.icon}</span>
          <span className={`text-sm ${cfg.text}`}>{td(item.text)}</span>
        </li>
      ))}
    </ul>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function DiabetesPrediction() {
  const { updateRiskAssessment, user } = useApp()
  const { t, td, trRisk, isHindi } = useLanguage()
  const profile = user?.patient_profile
  const [form, setForm] = useState(INITIAL_FORM)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [refOpen, setRefOpen] = useState(false)
  const resultsRef = useRef(null)
  const prefilledRef = useRef(false)

  useEffect(() => {
    if (profile && !prefilledRef.current) {
      prefilledRef.current = true
      setForm((prev) => ({
        ...prev,
        age: profile.age ? String(profile.age) : prev.age,
        bmi: profile.bmi ? String(profile.bmi) : prev.bmi,
        bloodPressure: profile.diastolic_bp ? String(profile.diastolic_bp) : prev.bloodPressure,
      }))
    }
  }, [profile])

  // ── Form helpers ──────────────────────────────────────────────────────────

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleReset = () => {
    setForm(INITIAL_FORM)
    setResult(null)
    setError(null)
  }

  // ── Prediction ────────────────────────────────────────────────────────────

  const handlePredict = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const payload = {
        patient_id: profile?.id || undefined,
        pregnancies: parseFloat(form.pregnancies) || 0,
        glucose: parseFloat(form.glucose),
        blood_pressure: parseFloat(form.bloodPressure),
        skin_thickness: parseFloat(form.skinThickness) || 0,
        insulin: parseFloat(form.insulin) || 0,
        bmi: parseFloat(form.bmi),
        diabetes_pedigree_function: parseFloat(form.diabetesPedigree) || 0,
        diabetesPedigreeFunction: parseFloat(form.diabetesPedigree) || 0,
        age: parseInt(form.age),
      }

      const data = await api.predictDiabetes(payload)
      setResult(data)

      const rawP = data?.probability ?? data?.risk_probability ?? 0
      const pctP = rawP > 1 ? Math.round(rawP) : Math.round(rawP * 100)
      const resolvedLvl = data?.level || data?.risk_level || resolveRiskLevel(pctP)
      updateRiskAssessment('diabetes', {
        level: resolvedLvl,
        probability: pctP,
        timestamp: new Date().toISOString(),
      })

      // Scroll results into view on mobile
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    } catch (err) {
      setError(err?.message || 'Prediction failed. Please check inputs and try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Derived values from result ────────────────────────────────────────────

  const rawProb = result?.probability ?? result?.risk_probability ?? null
  const probability =
    rawProb !== null
      ? (rawProb > 1 ? Math.round(rawProb) : Math.round(rawProb * 100))
      : null
  const riskLevel =
    result?.level ||
    result?.risk_level ||
    (probability !== null ? resolveRiskLevel(probability) : null)
  const factors = result?.factors || result?.contributing_factors || result?.feature_importance || []
  const cfg = riskLevel ? RISK_CONFIG[riskLevel] : null

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-teal-50/30 pb-12">
      <DemoBanner />

      {/* ── Page Header ───────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-navy-900 flex items-center gap-2">
              <Activity className="w-7 h-7 text-teal-500" />
              {t('diabetes.title')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t('diabetes.subtitle')}
            </p>
          </div>
        </div>
      </div>

      {/* ── 2-Column Layout ───────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

          {/* ════════════════════════════════════════════════════════════════
              LEFT COLUMN – INPUT FORM
          ════════════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-navy-900 to-teal-700 text-white">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Activity className="w-5 h-5 text-teal-300" />
                {isHindi ? 'मरीज स्वास्थ्य पैरामीटर' : 'Patient Health Parameters'}
              </h2>
              <p className="text-xs text-teal-100 mt-0.5">
                {profile?.id ? `${t('diabetes.patientLinked')}: ${profile.id}` : (isHindi ? 'सटीक आकलन के लिए सभी प्रासंगिक मान भरें' : 'Fill in all relevant fields for accurate assessment')}
              </p>
            </div>

            <form onSubmit={handlePredict} className="p-6 space-y-5">
              {/* Row: Pregnancies + Glucose */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label={t('diabetes.pregnancies')}
                  name="pregnancies"
                  value={form.pregnancies}
                  onChange={handleChange}
                  min={0}
                  max={20}
                  hint={isHindi ? 'यदि लागू न हो तो 0 दर्ज करें' : 'Enter 0 if not applicable'}
                />
                <FormField
                  label={t('diabetes.glucose')}
                  name="glucose"
                  value={form.glucose}
                  onChange={handleChange}
                  min={50}
                  max={500}
                  unit="mg/dL"
                  hint={isHindi ? 'सामान्य <100 · प्रीडायबिटीज 100–125 · मधुमेह ≥126' : 'Normal <100 · Prediabetes 100–125 · Diabetes >126'}
                />
              </div>

              {/* Row: Blood Pressure + Skin Thickness */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label={t('diabetes.bloodPressure')}
                  name="bloodPressure"
                  value={form.bloodPressure}
                  onChange={handleChange}
                  min={40}
                  max={120}
                  unit="mmHg"
                />
                <FormField
                  label={t('diabetes.skinThickness')}
                  name="skinThickness"
                  value={form.skinThickness}
                  onChange={handleChange}
                  min={0}
                  max={100}
                  unit="mm"
                />
              </div>

              {/* Row: Insulin + BMI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label={t('diabetes.insulin')}
                  name="insulin"
                  value={form.insulin}
                  onChange={handleChange}
                  min={0}
                  max={900}
                  unit="μU/mL"
                />
                <FormField
                  label={t('diabetes.bmi')}
                  name="bmi"
                  value={form.bmi}
                  onChange={handleChange}
                  min={10}
                  max={70}
                  step={0.01}
                  unit="kg/m²"
                />
              </div>

              {/* Row: Pedigree + Age */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label={t('diabetes.dpf')}
                  name="diabetesPedigree"
                  value={form.diabetesPedigree}
                  onChange={handleChange}
                  min={0}
                  max={2.5}
                  step={0.001}
                  hint={isHindi ? 'पारिवारिक इतिहास स्कोर (0.000 – 2.500)' : 'Family history score (0.000 – 2.500)'}
                />
                <FormField
                  label={t('diabetes.age')}
                  name="age"
                  value={form.age}
                  onChange={handleChange}
                  min={1}
                  max={120}
                  unit={t('common.years')}
                />
              </div>

              {/* Reference Values collapsible */}
              <ReferenceTable open={refOpen} onToggle={() => setRefOpen((o) => !o)} />

              {/* Error banner */}
              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  {td(error)}
                </div>
              )}

              {/* Predict Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-base shadow-md transition-all duration-200 hover:shadow-lg"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    {t('diabetes.predicting')}
                  </>
                ) : (
                  <>
                    {t('diabetes.predictBtn')}
                  </>
                )}
              </button>
            </form>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              RIGHT COLUMN – RESULTS PANEL
          ════════════════════════════════════════════════════════════════ */}
          <div ref={resultsRef} className="space-y-5">

            {/* ── PLACEHOLDER ──────────────────────────────────────────── */}
            {!loading && !result && (
              <div className="bg-white rounded-2xl shadow-md border border-slate-100 flex flex-col items-center justify-center py-20 px-8 text-center">
                <div className="relative mb-6">
                  <div className="w-24 h-24 rounded-full bg-teal-50 flex items-center justify-center">
                    <Activity className="w-12 h-12 text-teal-300" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-navy-100 flex items-center justify-center border-2 border-white">
                    <Zap className="w-4 h-4 text-teal-500" />
                  </div>
                </div>
                <h3 className="text-lg font-bold text-slate-700 mb-2">{isHindi ? 'AI जोखिम आकलन' : 'AI Risk Assessment'}</h3>
                <p className="text-sm text-slate-400 max-w-xs leading-relaxed">
                  {isHindi
                    ? 'मरीज के स्वास्थ्य माप दर्ज करें और AI जोखिम आकलन व क्लिनिकल सलाह देखने के लिए बटन दबाएं।'
                    : <>Enter patient parameters and click <span className="font-semibold text-teal-600">{t('diabetes.predictBtn')}</span> to see the AI-powered risk assessment and clinical recommendations.</>}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3 text-xs text-slate-400">
                  {['Glucose', 'BMI', 'Age', 'Insulin', 'Blood Pressure'].map((tag) => (
                    <span key={tag} className="px-2.5 py-1 rounded-full bg-slate-100">
                      {td(tag)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* ── LOADING ───────────────────────────────────────────────── */}
            {loading && (
              <div className="bg-white rounded-2xl shadow-md border border-slate-100 flex flex-col items-center justify-center py-20">
                <LoadingSpinner />
                <p className="mt-4 text-sm font-medium text-slate-500">{t('diabetes.predicting')}</p>
                <p className="text-xs text-slate-400 mt-1">{isHindi ? 'स्वास्थ्य पैरामीटर का विश्लेषण किया जा रहा है' : 'Processing health parameters'}</p>
              </div>
            )}

            {/* ── RESULTS ───────────────────────────────────────────────── */}
            {result && !loading && cfg && (
              <>
                {/* 1. Risk Header Card */}
                <div className={`bg-white rounded-2xl shadow-md border ${cfg.border} overflow-hidden`}>
                  <div className={`px-6 py-4 ${cfg.bg} border-b ${cfg.border}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-slate-800">{t('diabetes.resultTitle')}</h2>
                        <p className="text-xs text-slate-500 mt-0.5">{td(result?.model || 'Rule-Based Scoring Engine (Demo)')}</p>
                      </div>
                      <RiskBadge level={riskLevel} />
                    </div>
                  </div>

                  <div className="px-6 py-6 flex flex-col items-center gap-4">
                    <RiskGauge probability={probability} riskLevel={riskLevel} />

                    <div className="text-center">
                      <p className="text-sm text-slate-500">{t('diabetes.riskProb')}</p>
                      <p className="text-5xl font-black mt-1" style={{ color: cfg.color }}>
                        {probability}%
                      </p>
                    </div>

                    {/* Confidence band */}
                    <div className="w-full mt-2">
                      <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>{t('common.lowRisk')}</span>
                        <span>{t('common.highRisk')}</span>
                      </div>
                      <div className="relative h-3 w-full bg-gradient-to-r from-green-200 via-amber-200 to-red-300 rounded-full overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 w-3 h-3 rounded-full bg-white border-2 shadow"
                          style={{
                            left: `calc(${probability}% - 6px)`,
                            borderColor: cfg.color,
                          }}
                        />
                      </div>
                    </div>

                    {/* Risk description */}
                    <div className={`w-full rounded-xl ${cfg.bg} border ${cfg.border} px-4 py-3 flex items-start gap-2`}>
                      {riskLevel === 'High' && <AlertTriangle className={`w-5 h-5 ${cfg.text} flex-shrink-0 mt-0.5`} />}
                      {riskLevel === 'Moderate' && <Info className={`w-5 h-5 ${cfg.text} flex-shrink-0 mt-0.5`} />}
                      {riskLevel === 'Low' && <CheckCircle className={`w-5 h-5 ${cfg.text} flex-shrink-0 mt-0.5`} />}
                      <p className={`text-sm ${cfg.text}`}>
                        {riskLevel === 'High' && (isHindi
                          ? 'मरीज में मधुमेह के उच्च जोखिम संकेत दिख रहे हैं। शीघ्र डॉक्टर व लैब जांच (HbA1c) कराना सलाह दी जाती है।'
                          : 'Patient shows high risk indicators for diabetes. Immediate clinical evaluation is strongly advised.')}
                        {riskLevel === 'Moderate' && (isHindi
                          ? 'मरीज में मध्यम मधुमेह जोखिम है। जीवनशैली सुधार और नियमित निगरानी की सलाह दी जाती है।'
                          : 'Patient shows moderate risk. Lifestyle modifications and monitoring are recommended.')}
                        {riskLevel === 'Low' && (isHindi
                          ? 'मरीज में कम मधुमेह जोखिम संकेत हैं। स्वस्थ आदतें और नियमित जांच जारी रखें।'
                          : 'Patient shows low risk indicators. Continue healthy habits and routine screenings.')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Automatic Elevated Risk Doctor Recommendation Alert */}
                <ElevatedRiskDoctorAlert
                  condition="diabetes"
                  riskLevel={riskLevel}
                  probability={probability}
                />

                {/* 2. Contributing Factors */}
                {factors.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100">
                      <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-teal-500" />
                        {t('diabetes.topFactors')}
                      </h3>
                      <div className="flex items-center gap-4 mt-1.5 text-xs">
                        <span className="flex items-center gap-1 text-red-600">
                          <span className="inline-block w-3 h-3 rounded bg-red-500" /> {t('common.increasesRisk')}
                        </span>
                        <span className="flex items-center gap-1 text-green-600">
                          <span className="inline-block w-3 h-3 rounded bg-green-600" /> {t('common.decreasesRisk')}
                        </span>
                      </div>
                    </div>
                    <div className="px-4 py-4">
                      <FactorsChart factors={factors} />
                    </div>
                  </div>
                )}

                {/* 3. Clinical Recommendations */}
                <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-teal-500" />
                      {t('diabetes.recsTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isHindi ? `${trRisk(riskLevel)} श्रेणी के आधार पर सुझाव` : `Based on ${riskLevel.toLowerCase()} risk classification`}
                    </p>
                  </div>
                  <div className="px-6 py-4">
                    <Recommendations riskLevel={riskLevel} />
                  </div>
                </div>

                {/* 4. Action Buttons */}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm shadow transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    {t('reports.print')}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {t('diabetes.reset')}
                  </button>
                </div>
              </>
            )}
          </div>
          {/* end right column */}
        </div>
      </div>
    </div>
  )
}
