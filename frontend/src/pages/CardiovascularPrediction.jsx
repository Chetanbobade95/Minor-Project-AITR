import React, { useState, useRef, useEffect } from 'react'
import {
  Heart,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  Cigarette,
  Wine,
  Dumbbell,
  Activity,
  Info,
  Zap,
  RotateCcw,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  RadialBarChart,
  RadialBar,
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
  age: '',
  gender: 'Male',
  height: '',
  weight: '',
  systolicBP: '',
  diastolicBP: '',
  cholesterol: '1',
  glucose: '1',
  smoking: 'false',
  alcohol: 'false',
  active: 'true',
  heartRate: '',
}

const RISK_CONFIG = {
  Low:      { color: '#16a34a', bg: 'bg-green-50',  border: 'border-green-200',  text: 'text-green-800'  },
  Moderate: { color: '#d97706', bg: 'bg-amber-50',  border: 'border-amber-200',  text: 'text-amber-800'  },
  High:     { color: '#dc2626', bg: 'bg-red-50',    border: 'border-red-200',    text: 'text-red-800'    },
}

const RECOMMENDATIONS = {
  High: [
    { icon: <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />, text: 'Cardiology referral within 1 week' },
    { icon: <Heart        className="w-4 h-4 text-red-600 flex-shrink-0" />, text: '12-lead ECG recommended immediately' },
    { icon: <Activity     className="w-4 h-4 text-red-600 flex-shrink-0" />, text: 'Lipid-lowering therapy evaluation' },
    { icon: <TrendingDown className="w-4 h-4 text-red-600 flex-shrink-0" />, text: 'Strict BP monitoring (daily)' },
  ],
  Moderate: [
    { icon: <Info         className="w-4 h-4 text-amber-600 flex-shrink-0" />, text: 'Lifestyle modifications recommended' },
    { icon: <Activity     className="w-4 h-4 text-amber-600 flex-shrink-0" />, text: 'Lipid panel reassessment in 3 months' },
    { icon: <TrendingDown className="w-4 h-4 text-amber-600 flex-shrink-0" />, text: 'BP monitoring monthly' },
    { icon: <Dumbbell     className="w-4 h-4 text-amber-600 flex-shrink-0" />, text: 'Exercise prescription (150 min/week)' },
  ],
  Low: [
    { icon: <CheckCircle  className="w-4 h-4 text-green-600 flex-shrink-0" />, text: 'Annual cardiovascular screening' },
    { icon: <Heart        className="w-4 h-4 text-green-600 flex-shrink-0" />, text: 'Maintain healthy lifestyle habits' },
    { icon: <Activity     className="w-4 h-4 text-green-600 flex-shrink-0" />, text: 'BP check every 2 years' },
  ],
}

const PIE_COLORS = ['#dc2626', '#f97316', '#d97706', '#16a34a', '#0891b2']

// ─── Helpers ──────────────────────────────────────────────────────────────────

function calcBMI(weight, height) {
  const w = parseFloat(weight)
  const h = parseFloat(height)
  if (!w || !h || h <= 0) return null
  return w / ((h / 100) ** 2)
}

function bmiCategory(bmi) {
  if (bmi === null) return null
  if (bmi < 18.5) return { label: 'Underweight', cls: 'bg-blue-100 text-blue-700' }
  if (bmi < 25)   return { label: 'Normal',      cls: 'bg-green-100 text-green-700' }
  if (bmi < 30)   return { label: 'Overweight',  cls: 'bg-amber-100 text-amber-700' }
  return               { label: 'Obese',         cls: 'bg-red-100 text-red-700' }
}

function bpStatus(sbp) {
  const s = parseFloat(sbp)
  if (!s) return null
  if (s < 120) return { label: 'Normal',    cls: 'bg-green-100 text-green-700' }
  if (s < 130) return { label: 'Elevated',  cls: 'bg-amber-100 text-amber-700' }
  return             { label: 'High',       cls: 'bg-red-100 text-red-700' }
}

function cholLabel(val) {
  return { '1': 'Normal', '2': 'Above Normal', '3': 'Well Above Normal' }[val] || 'Normal'
}

function cholStatusCls(val) {
  return { '1': 'bg-green-100 text-green-700', '2': 'bg-amber-100 text-amber-700', '3': 'bg-red-100 text-red-700' }[val] || 'bg-green-100 text-green-700'
}

// Framingham-style risk label
function framinghamLabel(pct) {
  if (pct < 10) return 'Low 10-year CV risk'
  if (pct < 20) return 'Intermediate 10-year CV risk'
  return 'High 10-year CV risk'
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function FieldLabel({ label, unit, optional }) {
  const { t } = useLanguage()
  const showUnit = unit && !String(label || '').includes('(')
  return (
    <label className="medical-label flex items-center gap-1">
      {label}
      {showUnit && <span className="text-xs text-slate-400 font-normal">({unit})</span>}
      {optional && <span className="text-xs text-slate-400 font-normal normal-case">({t('common.optional')})</span>}
    </label>
  )
}

function RiskGauge({ probability, riskLevel }) {
  const { t } = useLanguage()
  const pct  = typeof probability === 'number' && probability > 1 ? Math.round(probability) : Math.round(probability * 100)
  const cfg  = RISK_CONFIG[riskLevel] || RISK_CONFIG.Low

  const radius = 70
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (pct / 100) * circumference

  return (
    <div className="relative flex flex-col items-center">
      <div className="relative w-48 h-48">
        <svg width="192" height="192" className="absolute inset-0 -rotate-90">
          <circle cx="96" cy="96" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
          <circle
            cx="96" cy="96" r={radius}
            fill="none"
            stroke={cfg.color}
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 1s ease-in-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-black" style={{ color: cfg.color }}>{pct}%</span>
          <span className="text-xs text-slate-500 mt-0.5">{t('common.riskScore')}</span>
        </div>
      </div>
    </div>
  )
}

function FactorsChart({ factors }) {
  const { t, trTerm } = useLanguage()
  if (!factors || factors.length === 0) return null
  const totalContrib = factors.reduce((s, f) => s + Math.abs(f.contribution || 0), 0) || 1
  const chartData = factors.map(f => ({
    name:         trTerm(f.name),
    contribution: Math.round((Math.abs(f.contribution) / totalContrib) * 1000) / 1000,
    positive:     f.direction === 'positive',
    rawValue:     f.value,
  }))

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const d = chartData.find(c => c.name === payload[0]?.payload?.name)
      return (
        <div className="bg-white border border-slate-200 shadow-lg rounded-lg p-3 text-xs">
          <p className="font-semibold text-slate-800 mb-1">{payload[0]?.payload?.name}</p>
          <p className="text-slate-600">
            {t('common.contribution')}: <span className="font-bold">{(payload[0]?.value * 100).toFixed(1)}%</span>
          </p>
          {d?.rawValue !== undefined && (
            <p className="text-slate-600">{t('common.value')}: <span className="font-bold">{d.rawValue}</span></p>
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
    <ResponsiveContainer width="100%" height={Math.max(180, chartData.length * 40)}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
        <XAxis type="number" domain={[0, 1]} tickFormatter={v => `${(v * 100).toFixed(0)}%`} tick={{ fontSize: 11 }} />
        <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
        <Tooltip content={<CustomTooltip />} />
        <Bar dataKey="contribution" radius={[0, 4, 4, 0]}>
          {chartData.map((entry, idx) => (
            <Cell key={`cell-${idx}`} fill={entry.positive ? '#ef4444' : '#16a34a'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function RiskPieChart({ factors }) {
  const { t, trTerm } = useLanguage()
  if (!factors || factors.length === 0) return null
  const totalContrib = factors.reduce((s, f) => s + Math.abs(f.contribution || 0), 0) || 1
  const data = factors.map(f => ({
    name:  trTerm(f.name),
    value: Math.round((Math.abs(f.contribution) / totalContrib) * 100),
  }))
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-slate-200 shadow rounded-lg p-2 text-xs">
          <p className="font-semibold">{payload[0].name}</p>
          <p className="text-slate-600">{t('reports.weight')}: <span className="font-bold">{payload[0].value}%</span></p>
        </div>
      )
    }
    return null
  }
  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
          {data.map((_, idx) => (
            <Cell key={`pie-cell-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  )
}

function VitalsBadge({ label, value, cls }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="text-xs text-slate-500 font-medium">{label}</span>
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}`}>
        {value}
      </span>
    </div>
  )
}

function Recommendations({ riskLevel }) {
  const { td } = useLanguage()
  const items = RECOMMENDATIONS[riskLevel] || RECOMMENDATIONS.Low
  const cfg   = RISK_CONFIG[riskLevel]
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className={`flex items-start gap-2 rounded-lg px-3 py-2.5 ${cfg.bg} ${cfg.border} border`}>
          <span className="mt-0.5">{item.icon}</span>
          <span className={`text-sm ${cfg.text}`}>{td(item.text)}</span>
        </li>
      ))}
    </ul>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function CardiovascularPrediction() {
  const { updateRiskAssessment, user } = useApp()
  const { t, td, trTerm, trRisk, isHindi } = useLanguage()
  const profile = user?.patient_profile
  const [form,    setForm]    = useState(INITIAL_FORM)
  const [loading, setLoading] = useState(false)
  const [result,  setResult]  = useState(null)
  const [error,   setError]   = useState(null)
  const resultsRef = useRef(null)
  const prefilledRef = useRef(false)

  useEffect(() => {
    if (profile && !prefilledRef.current) {
      prefilledRef.current = true
      setForm((prev) => ({
        ...prev,
        age: profile.age ? String(profile.age) : prev.age,
        gender: profile.gender === 'Male' || profile.gender === 'Female' ? profile.gender : prev.gender,
        height: profile.height_cm ? String(profile.height_cm) : prev.height,
        weight: profile.weight_kg ? String(profile.weight_kg) : prev.weight,
        systolicBP: profile.systolic_bp ? String(profile.systolic_bp) : prev.systolicBP,
        diastolicBP: profile.diastolic_bp ? String(profile.diastolic_bp) : prev.diastolicBP,
        smoking: profile.smoking === 'Current' ? 'true' : profile.smoking ? 'false' : prev.smoking,
        alcohol: profile.alcohol && profile.alcohol !== 'None' ? 'true' : profile.alcohol ? 'false' : prev.alcohol,
        active: profile.physical_activity === 'Active' || profile.physical_activity === 'Moderate' ? 'true' : prev.active,
      }))
    }
  }, [profile])

  // ── Derived BMI ───────────────────────────────────────────────────────────
  const bmi    = calcBMI(form.weight, form.height)
  const bmiCat = bmiCategory(bmi)

  // ── Form helpers ──────────────────────────────────────────────────────────
  const handleChange = e => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleReset = () => {
    setForm(INITIAL_FORM)
    setResult(null)
    setError(null)
  }

  // ── Prediction ────────────────────────────────────────────────────────────
  const handlePredict = async e => {
    e.preventDefault()
    if (!form.age || !form.systolicBP || !form.diastolicBP) {
      setError('Please fill in Age, Systolic BP, and Diastolic BP at minimum.')
      return
    }
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const payload = {
        patient_id:   profile?.id || undefined,
        age:          parseInt(form.age),
        gender:       form.gender,
        height:       parseFloat(form.height)  || undefined,
        weight:       parseFloat(form.weight)  || undefined,
        systolicBP:   parseFloat(form.systolicBP),
        diastolicBP:  parseFloat(form.diastolicBP),
        cholesterol:  parseInt(form.cholesterol),
        glucose:      parseInt(form.glucose),
        smoking:      form.smoking  === 'true',
        alcohol:      form.alcohol  === 'true',
        active:       form.active   === 'true',
        heartRate:    parseFloat(form.heartRate) || undefined,
      }
      const data = await api.predictCardiovascular(payload)
      setResult(data)

      const rawP = data?.probability ?? data?.risk_probability ?? 0
      const pctP = rawP > 1 ? Math.round(rawP) : Math.round(rawP * 100)
      const resolvedLvl =
        data?.level ||
        data?.risk_level ||
        (pctP >= 65 ? 'High' : pctP >= 35 ? 'Moderate' : 'Low')
      updateRiskAssessment('cardiovascular', {
        level: resolvedLvl,
        probability: pctP,
        timestamp: new Date().toISOString(),
      })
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
  const rawProb   = result?.probability ?? result?.risk_probability ?? null
  // api returns integer 0-100 OR float 0-1; normalise to 0-100
  const pctValue  = rawProb !== null
    ? (rawProb > 1 ? Math.round(rawProb) : Math.round(rawProb * 100))
    : null
  const riskLevel = result?.level || result?.risk_level
    || (pctValue !== null ? (pctValue >= 65 ? 'High' : pctValue >= 35 ? 'Moderate' : 'Low') : null)
  const factors   = result?.factors || result?.contributing_factors || result?.feature_importance || []
  const cfg       = riskLevel ? RISK_CONFIG[riskLevel] : null

  // Vitals derived from form
  const bpSt      = bpStatus(form.systolicBP)

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-rose-50/30 pb-12">
      <DemoBanner message="Data shown is simulated for demonstration. Connect a live backend for real cardiovascular predictions." />

      {/* ── Page Header ─────────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2">
              <Heart className="w-7 h-7 text-red-500" />
              {t('cardio.title')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t('cardio.subtitle')}
            </p>
          </div>
        </div>
      </div>

      {/* ── 2-Column Layout ──────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

          {/* ══════════════════════════════════════════════════════════════════
              LEFT COLUMN – INPUT FORM
          ══════════════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
            {/* Card header */}
            <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-rose-700 to-red-500 text-white">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Heart className="w-5 h-5 text-red-200" />
                {isHindi ? 'हृदय रोग जोखिम पैरामीटर' : 'Cardiovascular Risk Parameters'}
              </h2>
              <p className="text-xs text-red-100 mt-0.5">
                {profile?.id ? `${t('diabetes.patientLinked')}: ${profile.id}` : (isHindi ? 'सटीक हृदय जोखिम आकलन के लिए सभी प्रासंगिक मान भरें' : 'Fill in all relevant fields for an accurate cardiac risk assessment')}
              </p>
            </div>

            <form onSubmit={handlePredict} className="p-6 space-y-5">

              {/* Row: Age + Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.age')} unit={t('common.years')} />
                  <input
                    type="number" name="age" value={form.age} onChange={handleChange}
                    min={1} max={120} placeholder="1 – 120" required
                    className="medical-input focus:ring-red-500"
                  />
                </div>
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.gender')} />
                  <select name="gender" value={form.gender} onChange={handleChange} className="medical-select focus:ring-red-500">
                    <option value="Male">{t('common.male')}</option>
                    <option value="Female">{t('common.female')}</option>
                  </select>
                </div>
              </div>

              {/* Row: Height + Weight + auto BMI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.height')} unit="cm" />
                  <input
                    type="number" name="height" value={form.height} onChange={handleChange}
                    min={100} max={250} placeholder="100 – 250"
                    className="medical-input focus:ring-red-500"
                  />
                </div>
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.weight')} unit="kg" />
                  <input
                    type="number" name="weight" value={form.weight} onChange={handleChange}
                    min={30} max={300} placeholder="30 – 300"
                    className="medical-input focus:ring-red-500"
                  />
                </div>
              </div>

              {/* BMI badge */}
              {bmi !== null && bmiCat && (
                <div className="flex items-center gap-2 -mt-2">
                  <Info className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <span className="text-xs text-slate-500">
                    {isHindi ? 'गणना किया गया BMI:' : 'Calculated BMI:'}
                  </span>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${bmiCat.cls}`}>
                    {bmi.toFixed(1)} kg/m² — {trTerm(bmiCat.label)}
                  </span>
                </div>
              )}

              {/* Systolic BP */}
              <div className="space-y-1">
                <FieldLabel label={t('cardio.systolic')} unit="mmHg" />
                <input
                  type="number" name="systolicBP" value={form.systolicBP} onChange={handleChange}
                  min={70} max={250} placeholder="70 – 250" required
                  className="medical-input focus:ring-red-500"
                />
                <p className="text-xs text-slate-500 flex items-start gap-1">
                  <Info className="w-3 h-3 mt-0.5 flex-shrink-0 text-rose-400" />
                  {isHindi ? 'सामान्य <120 · बढ़ा हुआ 120–129 · उच्च ≥130 mmHg' : 'Normal <120 · Elevated 120–129 · High ≥130 mmHg'}
                </p>
              </div>

              {/* Diastolic BP */}
              <div className="space-y-1">
                <FieldLabel label={t('cardio.diastolic')} unit="mmHg" />
                <input
                  type="number" name="diastolicBP" value={form.diastolicBP} onChange={handleChange}
                  min={40} max={150} placeholder="40 – 150" required
                  className="medical-input focus:ring-red-500"
                />
              </div>

              {/* Row: Cholesterol + Glucose */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.cholesterol')} />
                  <select name="cholesterol" value={form.cholesterol} onChange={handleChange} className="medical-select focus:ring-red-500">
                    <option value="1">1 — {t('cardio.chol1')}</option>
                    <option value="2">2 — {t('cardio.chol2')}</option>
                    <option value="3">3 — {t('cardio.chol3')}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.glucose')} />
                  <select name="glucose" value={form.glucose} onChange={handleChange} className="medical-select focus:ring-red-500">
                    <option value="1">1 — {t('cardio.chol1')}</option>
                    <option value="2">2 — {t('cardio.chol2')}</option>
                    <option value="3">3 — {t('cardio.chol3')}</option>
                  </select>
                </div>
              </div>

              {/* Row: Smoking + Alcohol */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.smoking')} />
                  <select name="smoking" value={form.smoking} onChange={handleChange} className="medical-select focus:ring-red-500">
                    <option value="false">{t('common.no')}</option>
                    <option value="true">{t('common.yes')}</option>
                  </select>
                  {form.smoking === 'true' && (
                    <p className="text-xs text-red-600 flex items-center gap-1">
                      <Cigarette className="w-3 h-3" /> {isHindi ? 'धूम्रपान हृदय जोखिम को काफी बढ़ाता है' : 'Smoking significantly increases CV risk'}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.alcohol')} />
                  <select name="alcohol" value={form.alcohol} onChange={handleChange} className="medical-select focus:ring-red-500">
                    <option value="false">{t('common.no')}</option>
                    <option value="true">{t('common.yes')}</option>
                  </select>
                  {form.alcohol === 'true' && (
                    <p className="text-xs text-amber-600 flex items-center gap-1">
                      <Wine className="w-3 h-3" /> {isHindi ? 'शराब का सेवन रक्तचाप को प्रभावित कर सकता है' : 'Moderate drinking may affect BP'}
                    </p>
                  )}
                </div>
              </div>

              {/* Row: Physical Activity + Heart Rate */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.active')} />
                  <select name="active" value={form.active} onChange={handleChange} className="medical-select focus:ring-red-500">
                    <option value="true">{t('common.yes')} — {isHindi ? 'सक्रिय' : 'Active'}</option>
                    <option value="false">{t('common.no')} — {isHindi ? 'निष्क्रिय' : 'Inactive'}</option>
                  </select>
                  {form.active === 'true' && (
                    <p className="text-xs text-green-600 flex items-center gap-1">
                      <Dumbbell className="w-3 h-3" /> {isHindi ? 'नियमित व्यायाम हृदय जोखिम कम करता है' : 'Regular activity reduces CV risk'}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <FieldLabel label={t('cardio.heartRate')} unit="bpm" optional />
                  <input
                    type="number" name="heartRate" value={form.heartRate} onChange={handleChange}
                    min={30} max={220} placeholder="30 – 220"
                    className="medical-input focus:ring-red-500"
                  />
                </div>
              </div>

              {/* Error banner */}
              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  {td(error)}
                </div>
              )}

              {/* Action row */}
              <div className="flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-700 hover:to-red-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-base shadow-md transition-all duration-200 hover:shadow-lg"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      {t('cardio.predicting')}
                    </>
                  ) : (
                    <>
                      {t('cardio.predictBtn')}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  title={t('diabetes.reset')}
                  className="flex items-center justify-center px-4 py-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          {/* ══════════════════════════════════════════════════════════════════
              RIGHT COLUMN – RESULTS PANEL
          ══════════════════════════════════════════════════════════════════ */}
          <div ref={resultsRef} className="space-y-5">

            {/* ── PLACEHOLDER ─────────────────────────────────────────── */}
            {!loading && !result && (
              <div className="bg-white rounded-2xl shadow-md border border-slate-100 flex flex-col items-center justify-center py-20 px-8 text-center">
                <div className="relative mb-6">
                  <div className="w-24 h-24 rounded-full bg-rose-50 flex items-center justify-center">
                    <Heart className="w-12 h-12 text-rose-300" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-red-100 flex items-center justify-center border-2 border-white">
                    <Zap className="w-4 h-4 text-red-500" />
                  </div>
                </div>
                <h3 className="text-lg font-bold text-slate-700 mb-2">{isHindi ? 'AI हृदय जोखिम आकलन' : 'AI Cardiac Risk Assessment'}</h3>
                <p className="text-sm text-slate-400 max-w-xs leading-relaxed">
                  {isHindi
                    ? 'मरीज के स्वास्थ्य माप दर्ज करें और हृदय रोग जोखिम आकलन देखने के लिए बटन दबाएं।'
                    : <>Enter patient parameters and click <span className="font-semibold text-rose-600">{t('cardio.predictBtn')}</span> to see the AI-powered risk assessment and clinical recommendations.</>}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs text-slate-400">
                  {['Blood Pressure', 'Cholesterol', 'Age', 'BMI', 'Smoking', 'Glucose'].map(tag => (
                    <span key={tag} className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-400 border border-rose-100">{td(tag)}</span>
                  ))}
                </div>
              </div>
            )}

            {/* ── LOADING ──────────────────────────────────────────────── */}
            {loading && (
              <div className="bg-white rounded-2xl shadow-md border border-slate-100 flex flex-col items-center justify-center py-20">
                <LoadingSpinner />
                <p className="mt-4 text-sm font-medium text-slate-500">{t('cardio.predicting')}</p>
                <p className="text-xs text-slate-400 mt-1">{isHindi ? 'हृदय संबंधी पैरामीटर का विश्लेषण हो रहा है' : 'Processing cardiovascular parameters'}</p>
              </div>
            )}

            {/* ── RESULTS ──────────────────────────────────────────────── */}
            {result && !loading && cfg && (
              <div className="animate-fade-in space-y-5">

                {/* 1. Risk Score Card */}
                <div className={`bg-white rounded-2xl shadow-md border ${cfg.border} overflow-hidden`}>
                  <div className={`px-6 py-4 ${cfg.bg} border-b ${cfg.border}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-slate-800">{t('cardio.resultTitle')}</h2>
                        <p className="text-xs text-slate-500 mt-0.5">{td(result?.model || 'Rule-Based Scoring Engine (Demo)')}</p>
                      </div>
                      <RiskBadge level={riskLevel} />
                    </div>
                  </div>

                  <div className="px-6 py-6 flex flex-col items-center gap-5">
                    {/* Circular gauge */}
                    <RiskGauge probability={pctValue} riskLevel={riskLevel} />

                    {/* Large probability */}
                    <div className="text-center">
                      <p className="text-sm text-slate-500">{isHindi ? 'अनुमानित हृदय रोग जोखिम स्कोर' : '10-Year Cardiovascular Risk Probability'}</p>
                      <p className="text-5xl font-black mt-1" style={{ color: cfg.color }}>{pctValue}%</p>
                      <p className="text-xs text-slate-400 mt-1 font-medium">{td(framinghamLabel(pctValue))}</p>
                    </div>

                    {/* Confidence band */}
                    <div className="w-full">
                      <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>{t('common.lowRisk')}</span>
                        <span>{t('common.highRisk')}</span>
                      </div>
                      <div className="relative h-3 w-full bg-gradient-to-r from-green-200 via-amber-200 to-red-300 rounded-full overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 w-3 h-3 rounded-full bg-white border-2 shadow"
                          style={{ left: `calc(${pctValue}% - 6px)`, borderColor: cfg.color }}
                        />
                      </div>
                    </div>

                    {/* Risk description */}
                    <div className={`w-full rounded-xl ${cfg.bg} border ${cfg.border} px-4 py-3 flex items-start gap-2`}>
                      {riskLevel === 'High'     && <AlertTriangle className={`w-5 h-5 ${cfg.text} flex-shrink-0 mt-0.5`} />}
                      {riskLevel === 'Moderate' && <Info          className={`w-5 h-5 ${cfg.text} flex-shrink-0 mt-0.5`} />}
                      {riskLevel === 'Low'      && <CheckCircle   className={`w-5 h-5 ${cfg.text} flex-shrink-0 mt-0.5`} />}
                      <p className={`text-sm ${cfg.text}`}>
                        {riskLevel === 'High'     && (isHindi ? 'मरीज में हृदय रोग का उच्च जोखिम दिखाई दे रहा है। शीघ्र हृदय रोग विशेषज्ञ (Cardiologist) से परामर्श लें।' : 'Patient shows high cardiovascular risk. Urgent cardiology referral and further workup is strongly advised.')}
                        {riskLevel === 'Moderate' && (isHindi ? 'मरीज में मध्यम हृदय जोखिम है। जीवनशैली में बदलाव और नियमित निगरानी की सलाह दी जाती है।' : 'Patient shows moderate cardiovascular risk. Lifestyle modifications and regular monitoring are recommended.')}
                        {riskLevel === 'Low'      && (isHindi ? 'मरीज में कम हृदय जोखिम संकेत हैं। स्वस्थ आदतें और नियमित जांच जारी रखें।' : 'Patient shows low cardiovascular risk. Continue healthy habits and routine annual screenings.')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Automatic Elevated Risk Doctor Recommendation Alert */}
                <ElevatedRiskDoctorAlert
                  condition="cardiovascular"
                  riskLevel={riskLevel}
                  probability={pctValue}
                />

                {/* 2. Risk Factor Breakdown Chart */}
                {factors.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100">
                      <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-rose-500" />
                        {t('cardio.topFactors')}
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

                {/* 3. Vitals Summary */}
                <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <Activity className="w-5 h-5 text-rose-500" />
                      {isHindi ? 'स्वास्थ्य माप सारांश' : 'Vitals Summary'}
                    </h3>
                  </div>
                  <div className="px-6 py-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {bpSt && (
                      <VitalsBadge label={isHindi ? 'रक्तचाप (BP)' : 'Blood Pressure'} value={trTerm(bpSt.label)} cls={bpSt.cls} />
                    )}
                    <VitalsBadge
                      label={isHindi ? 'कोलेस्ट्रॉल' : 'Cholesterol'}
                      value={trTerm(cholLabel(form.cholesterol))}
                      cls={cholStatusCls(form.cholesterol)}
                    />
                    {bmi !== null && bmiCat && (
                      <VitalsBadge label={isHindi ? 'BMI श्रेणी' : 'BMI Category'} value={`${bmi.toFixed(1)} — ${trTerm(bmiCat.label)}`} cls={bmiCat.cls} />
                    )}
                    <VitalsBadge
                      label={t('cardio.smoking')}
                      value={form.smoking === 'true' ? (isHindi ? 'धूम्रपान करने वाले' : 'Smoker') : (isHindi ? 'धूम्रपान नहीं' : 'Non-Smoker')}
                      cls={form.smoking === 'true' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}
                    />
                    <VitalsBadge
                      label={t('cardio.active')}
                      value={form.active === 'true' ? (isHindi ? 'सक्रिय' : 'Active') : (isHindi ? 'निष्क्रिय' : 'Inactive')}
                      cls={form.active === 'true' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}
                    />
                    {form.alcohol === 'true' && (
                      <VitalsBadge label={t('cardio.alcohol')} value={t('common.yes')} cls="bg-amber-100 text-amber-700" />
                    )}
                  </div>
                </div>

                {/* 4. Clinical Recommendations */}
                <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-rose-500" />
                      {t('cardio.recsTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isHindi ? `${trRisk(riskLevel)} श्रेणी के आधार पर सुझाव` : `Based on ${riskLevel?.toLowerCase()} risk classification`}
                    </p>
                  </div>
                  <div className="px-6 py-4">
                    <Recommendations riskLevel={riskLevel} />
                  </div>
                </div>

                {/* 5. Risk Visualization (donut) */}
                {factors.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100">
                      <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <Heart className="w-5 h-5 text-rose-500" />
                        {isHindi ? 'जोखिम कारकों का योगदान' : 'Risk Factor Contribution'}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {isHindi ? 'कुल जोखिम स्कोर में प्रत्येक कारक का सापेक्ष भार' : 'Relative weight of each factor in the overall risk score'}
                      </p>
                    </div>
                    <div className="px-4 py-4">
                      <RiskPieChart factors={factors} />
                    </div>
                  </div>
                )}

                {/* Reset button */}
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  {isHindi ? 'नया आकलन शुरू करें' : 'New Assessment'}
                </button>
              </div>
            )}
          </div>
          {/* end right column */}
        </div>
      </div>
    </div>
  )
}
