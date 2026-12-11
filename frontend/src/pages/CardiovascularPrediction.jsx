import React, { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Heart,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  Info,
  Zap,
  RotateCcw,
  FileText,
  Brain,
  Clock,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts'
import api from '../services/api'
import { formatDateTimeIST } from '../utils/indianLocalization'
import { calculateBmi } from '../utils/bmi'
import { useApp } from '../context/AppContext'
import DemoBanner from '../components/DemoBanner'
import LoadingSpinner from '../components/LoadingSpinner'
import RiskBadge from '../components/RiskBadge'

const SAMPLE_VALUES = {
  age: '58',
  gender: 'Male',
  height: '172',
  weight: '92',
  systolicBP: '162',
  diastolicBP: '96',
  cholesterol: '3',
  glucose: '2',
  smoking: 'true',
  alcohol: 'false',
  active: 'false',
  heartRate: '84',
}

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
  Low: { color: '#16a34a', bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800' },
  Moderate: { color: '#d97706', bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800' },
  High: { color: '#dc2626', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800' },
}

function RiskGauge({ probability, riskLevel }) {
  const pct = Math.round(probability)
  const cfg = RISK_CONFIG[riskLevel] || RISK_CONFIG.Low
  const radius = 70
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (pct / 100) * circumference

  return (
    <div className="relative w-48 h-48 mx-auto">
      <svg width="192" height="192" className="absolute inset-0 -rotate-90">
        <circle cx="96" cy="96" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
        <circle
          cx="96"
          cy="96"
          r={radius}
          fill="none"
          stroke={cfg.color}
          strokeWidth="18"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-black" style={{ color: cfg.color }}>{pct}%</span>
        <span className="text-xs text-slate-500 mt-0.5">model score</span>
      </div>
    </div>
  )
}

function FactorsChart({ factors }) {
  if (!factors?.length) return null
  const chartData = factors.slice(0, 10).map((f) => ({
    name: f.name,
    shap: f.shap_value != null ? f.shap_value : (f.direction === 'positive' ? f.contribution : -f.contribution),
    rawValue: f.value,
    unit: f.unit,
  }))
  const maxAbs = Math.max(0.1, ...chartData.map((d) => Math.abs(d.shap)))

  return (
    <ResponsiveContainer width="100%" height={Math.max(220, chartData.length * 32)}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, left: 10, bottom: 4 }}>
        <XAxis type="number" domain={[-maxAbs * 1.15, maxAbs * 1.15]} tickFormatter={(v) => v.toFixed(2)} tick={{ fontSize: 11 }} />
        <YAxis type="category" dataKey="name" width={145} tick={{ fontSize: 11 }} />
        <ReferenceLine x={0} stroke="#64748b" />
        <Tooltip
          formatter={(val, _, item) => [`${val >= 0 ? '+' : ''}${Number(val).toFixed(4)} (${item.payload.rawValue} ${item.payload.unit || ''})`, 'SHAP']}
        />
        <Bar dataKey="shap" radius={[0, 4, 4, 0]}>
          {chartData.map((entry, idx) => (
            <Cell key={idx} fill={entry.shap >= 0 ? '#ef4444' : '#0d9488'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function CardiovascularPrediction() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { patients, updateRiskAssessment, refreshCoreData } = useApp()

  const [selectedPatientId, setSelectedPatientId] = useState(searchParams.get('patientId') || '')
  const [form, setForm] = useState(INITIAL_FORM)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState(null)
  const resultsRef = useRef(null)

  const bmi = calculateBmi(form.weight, form.height)

  useEffect(() => {
    if (!selectedPatientId) {
      setHistory([])
      return
    }
    const p = patients.find((x) => x.id === selectedPatientId)
    if (p) {
      setForm((prev) => ({
        ...prev,
        age: p.age ? String(p.age) : prev.age,
        gender: p.gender === 'Female' ? 'Female' : 'Male',
        height: p.height_cm ? String(p.height_cm) : prev.height,
        weight: p.weight_kg ? String(p.weight_kg) : prev.weight,
        systolicBP: p.systolic_bp ? String(p.systolic_bp) : prev.systolicBP,
        diastolicBP: p.diastolic_bp ? String(p.diastolic_bp) : prev.diastolicBP,
        smoking: p.smoking === 'Current' ? 'true' : 'false',
        alcohol: p.alcohol === 'Regular' ? 'true' : 'false',
        active: p.physical_activity === 'Sedentary' ? 'false' : 'true',
      }))
    }
    api.getPredictionHistory({ patient_id: selectedPatientId, prediction_type: 'cardiovascular', limit: 5 })
      .then(setHistory)
      .catch(() => {})
  }, [selectedPatientId, patients])

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setError(null)
  }

  const handlePredict = async (e) => {
    e.preventDefault()
    if (!form.age || !form.systolicBP || !form.diastolicBP) {
      setError('Age, Systolic BP, and Diastolic BP are required.')
      return
    }
    if (parseFloat(form.diastolicBP) >= parseFloat(form.systolicBP)) {
      setError('Diastolic BP must be lower than Systolic BP.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const payload = {
        patient_id: selectedPatientId || null,
        age: parseInt(form.age, 10),
        gender: form.gender,
        height_cm: form.height ? parseFloat(form.height) : null,
        weight_kg: form.weight ? parseFloat(form.weight) : null,
        systolic_bp: parseFloat(form.systolicBP),
        diastolic_bp: parseFloat(form.diastolicBP),
        cholesterol: parseInt(form.cholesterol, 10),
        glucose: parseInt(form.glucose, 10),
        smoking: form.smoking === 'true',
        alcohol: form.alcohol === 'true',
        active: form.active === 'true',
        heart_rate: form.heartRate ? parseInt(form.heartRate, 10) : null,
      }
      const data = await api.predictCardiovascular(payload)
      setResult(data)
      updateRiskAssessment('cardiovascular', {
        level: data.level,
        probability: Math.round(data.probability),
        timestamp: data.created_at,
      })
      await refreshCoreData()
      if (selectedPatientId) {
        api.getPredictionHistory({ patient_id: selectedPatientId, prediction_type: 'cardiovascular', limit: 5 })
          .then(setHistory)
          .catch(() => {})
      }
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
    } catch (err) {
      setError(err.message || 'Prediction failed.')
    } finally {
      setLoading(false)
    }
  }

  const cfg = result ? RISK_CONFIG[result.level] || RISK_CONFIG.Low : null

  return (
    <div className="space-y-6 pb-10">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <Heart className="w-6 h-6 text-red-500" />
            Cardiovascular Risk Screening
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Trained Gradient Boosting pipeline (68,610 cleaned examination records) with real SHAP explanations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(SAMPLE_VALUES)
            setResult(null)
            setError(null)
          }}
          className="btn-outline text-xs self-start"
        >
          <Zap className="w-4 h-4 text-red-500" />
          Fill Sample Input
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="medical-card p-0 overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-[#1e3a5f] to-rose-700 text-white">
            <h2 className="text-base font-bold">Cardiovascular Parameters</h2>
            <p className="text-xs text-rose-100 mt-0.5">Select a registered patient to link and persist this assessment</p>
          </div>

          <form onSubmit={handlePredict} className="p-6 space-y-4">
            <div>
              <label className="medical-label">Patient Record (Recommended)</label>
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="medical-select"
              >
                <option value="">Ad-hoc Assessment (not linked to patient)</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id}) · {p.age}y {p.gender}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="medical-label">Age (years) *</label>
                <input type="number" name="age" value={form.age} onChange={handleChange} min={1} max={120} placeholder="1 – 120" className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Gender *</label>
                <select name="gender" value={form.gender} onChange={handleChange} className="medical-select">
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div>
                <label className="medical-label">Height (cm)</label>
                <input type="number" step="0.1" name="height" value={form.height} onChange={handleChange} min={50} max={250} placeholder="50 – 250" className="medical-input" />
              </div>
              <div>
                <label className="medical-label">Weight (kg)</label>
                <input type="number" step="0.1" name="weight" value={form.weight} onChange={handleChange} min={1} max={300} placeholder="1 – 300" className="medical-input" />
              </div>
            </div>

            {bmi != null && (
              <div className="text-xs text-slate-600 flex items-center gap-2">
                <Info size={13} className="text-teal-600" />
                Calculated BMI: <strong className="text-[#1e3a5f]">{bmi.toFixed(1)} kg/m²</strong>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="medical-label">Systolic BP (mmHg) *</label>
                <input type="number" name="systolicBP" value={form.systolicBP} onChange={handleChange} min={60} max={250} placeholder="60 – 250" className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Diastolic BP (mmHg) *</label>
                <input type="number" name="diastolicBP" value={form.diastolicBP} onChange={handleChange} min={40} max={150} placeholder="40 – 150" className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Cholesterol Tier</label>
                <select name="cholesterol" value={form.cholesterol} onChange={handleChange} className="medical-select">
                  <option value="1">1 — Normal</option>
                  <option value="2">2 — Above Normal</option>
                  <option value="3">3 — Well Above Normal</option>
                </select>
              </div>
              <div>
                <label className="medical-label">Glucose Tier</label>
                <select name="glucose" value={form.glucose} onChange={handleChange} className="medical-select">
                  <option value="1">1 — Normal</option>
                  <option value="2">2 — Above Normal</option>
                  <option value="3">3 — Well Above Normal</option>
                </select>
              </div>
              <div>
                <label className="medical-label">Smoking</label>
                <select name="smoking" value={form.smoking} onChange={handleChange} className="medical-select">
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </div>
              <div>
                <label className="medical-label">Alcohol</label>
                <select name="alcohol" value={form.alcohol} onChange={handleChange} className="medical-select">
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </div>
              <div>
                <label className="medical-label">Physical Activity</label>
                <select name="active" value={form.active} onChange={handleChange} className="medical-select">
                  <option value="true">Yes — Active</option>
                  <option value="false">No — Inactive</option>
                </select>
              </div>
              <div>
                <label className="medical-label">Heart Rate (bpm, optional)</label>
                <input type="number" name="heartRate" value={form.heartRate} onChange={handleChange} min={30} max={250} className="medical-input" />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-3">
              <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center py-3 text-sm font-semibold bg-rose-600 hover:bg-rose-700">
                {loading ? 'Running ML Pipeline…' : 'Run Cardiovascular Prediction'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm(INITIAL_FORM)
                  setResult(null)
                  setError(null)
                }}
                className="btn-outline px-4"
                title="Reset form"
              >
                <RotateCcw size={15} />
              </button>
            </div>
          </form>
        </div>

        {/* Results */}
        <div ref={resultsRef} className="space-y-5">
          {!loading && !result && (
            <div className="medical-card text-center py-16">
              <Heart className="w-12 h-12 text-rose-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#1e3a5f]">Ready for Cardiac Screening</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1">
                Enter patient vitals and lifestyle factors to compute a Gradient Boosting risk score with SHAP feature contributions.
              </p>
            </div>
          )}

          {loading && (
            <div className="medical-card">
              <LoadingSpinner message="Computing Cardiovascular ML score and SHAP values…" />
            </div>
          )}

          {result && !loading && cfg && (
            <>
              <div className={`bg-white rounded-2xl shadow-card border ${cfg.border} overflow-hidden`}>
                <div className={`px-6 py-4 ${cfg.bg} border-b ${cfg.border} flex items-center justify-between`}>
                  <div>
                    <h2 className="text-base font-bold text-slate-800">Cardiovascular Screening Result</h2>
                    <p className="text-xs text-slate-500">
                      {result.model} · v{result.model_version} · {formatDateTimeIST(result.created_at)}
                    </p>
                  </div>
                  <RiskBadge level={result.level} />
                </div>
                <div className="p-6 space-y-4">
                  <RiskGauge probability={result.probability} riskLevel={result.level} />
                  <p className="text-xs text-slate-500 text-center">
                    Risk Bands: Low (&lt;35%) · Moderate (35–64.9%) · High (≥65%) · Threshold: {result.threshold_pct}%
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    {result.disclaimer}
                  </div>
                </div>
              </div>

              {result.factors?.length > 0 && (
                <div className="medical-card">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-1.5">
                      <TrendingUp size={16} className="text-rose-500" />
                      SHAP Feature Contributions
                    </h3>
                    {result.shap_baseline != null && (
                      <span className="text-xs text-slate-500">Baseline: {result.shap_baseline}%</span>
                    )}
                  </div>
                  <FactorsChart factors={result.factors} />
                </div>
              )}

              <div className="medical-card">
                <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-1.5 mb-3">
                  <CheckCircle size={16} className="text-teal-600" />
                  Educational Recommendations
                </h3>
                <ul className="space-y-2 text-xs text-slate-700">
                  {result.recommendations?.map((rec, i) => (
                    <li key={i} className={`p-2.5 rounded-lg ${cfg.bg} border ${cfg.border}`}>
                      {rec}
                    </li>
                  ))}
                </ul>
              </div>

              {selectedPatientId && (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/reports?patientId=${encodeURIComponent(selectedPatientId)}`)}
                    className="btn-primary flex-1 justify-center text-xs"
                  >
                    <FileText size={14} /> View Patient Report
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/explainable-ai?patientId=${encodeURIComponent(selectedPatientId)}&tab=cardiovascular`)}
                    className="btn-outline flex-1 justify-center text-xs"
                  >
                    <Brain size={14} /> Open Full Explainability
                  </button>
                </div>
              )}
            </>
          )}

          {history.length > 0 && (
            <div className="medical-card">
              <h3 className="text-sm font-bold text-[#1e3a5f] mb-3 flex items-center gap-1.5">
                <Clock size={15} className="text-slate-500" /> Previous Cardiovascular Predictions ({selectedPatientId})
              </h3>
              <div className="space-y-2">
                {history.map((h) => (
                  <div key={h.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 text-xs">
                    <span className="text-slate-500">{formatDateTimeIST(h.created_at)}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">{h.probability}%</span>
                      <RiskBadge level={h.risk_level} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
