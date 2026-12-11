import React, { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  Info,
  Zap,
  ChevronRight,
  RotateCcw,
  FileText,
  Brain,
  Clock,
} from 'lucide-react'
import { formatDateTimeIST } from '../utils/indianLocalization'
import { calculateBmi } from '../utils/bmi'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  Cell,
  ReferenceLine,
} from 'recharts'
import api from '../services/api'
import { useApp } from '../context/AppContext'
import DemoBanner from '../components/DemoBanner'
import LoadingSpinner from '../components/LoadingSpinner'
import RiskBadge from '../components/RiskBadge'

const SAMPLE_INPUT = {
  pregnancies: '2',
  glucose: '148',
  bloodPressure: '72',
  skinThickness: '35',
  insulin: '95',
  heightCm: '162',
  weightKg: '88',
  bmi: '33.5',
  diabetesPedigree: '0.627',
  age: '50',
}

const INITIAL_FORM = {
  pregnancies: '0',
  glucose: '',
  bloodPressure: '',
  skinThickness: '20',
  insulin: '80',
  heightCm: '',
  weightKg: '',
  bmi: '',
  diabetesPedigree: '0.5',
  age: '',
}

const RISK_CONFIG = {
  Low: { color: '#16a34a', bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800' },
  Moderate: { color: '#d97706', bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800' },
  High: { color: '#dc2626', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800' },
}

const REFERENCE_ROWS = [
  { parameter: 'Glucose (fasting)', low: '< 100 mg/dL', borderline: '100–125 mg/dL', high: '≥ 126 mg/dL' },
  { parameter: 'Blood Pressure (diastolic)', low: '< 80 mmHg', borderline: '80–89 mmHg', high: '≥ 90 mmHg' },
  { parameter: 'BMI', low: '18.5–24.9', borderline: '25–29.9', high: '≥ 30' },
  { parameter: 'Insulin', low: '< 25 μU/mL', borderline: '25–166 μU/mL', high: '> 166 μU/mL' },
]

function RiskGauge({ probability, riskLevel }) {
  const pct = Math.round(probability)
  const cfg = RISK_CONFIG[riskLevel] || RISK_CONFIG.Low
  const data = [
    { name: 'Risk', value: pct, fill: cfg.color },
    { name: 'Remaining', value: Math.max(0, 100 - pct), fill: '#e2e8f0' },
  ]
  return (
    <div className="relative w-44 h-44 mx-auto">
      <RadialBarChart width={176} height={176} cx={88} cy={88} innerRadius={60} outerRadius={82} startAngle={90} endAngle={-270} data={data} barSize={18}>
        <RadialBar dataKey="value" cornerRadius={9} />
      </RadialBarChart>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-4xl font-black" style={{ color: cfg.color }}>{pct}%</span>
        <span className="text-xs text-slate-500 mt-0.5">model score</span>
      </div>
    </div>
  )
}

function FactorsChart({ factors }) {
  if (!factors?.length) return null
  const chartData = factors.map((f) => ({
    name: f.name,
    shap: f.shap_value != null ? f.shap_value : (f.direction === 'positive' ? f.contribution : -f.contribution),
    rawValue: f.value,
    unit: f.unit,
  }))
  const maxAbs = Math.max(0.1, ...chartData.map((d) => Math.abs(d.shap)))

  return (
    <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 34)}>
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

export default function DiabetesPrediction() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { patients, updateRiskAssessment, refreshCoreData } = useApp()

  const [selectedPatientId, setSelectedPatientId] = useState(searchParams.get('patientId') || '')
  const [form, setForm] = useState(INITIAL_FORM)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState(null)
  const [refOpen, setRefOpen] = useState(false)
  const resultsRef = useRef(null)

  // Prefill from selected patient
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
        heightCm: p.height_cm ? String(p.height_cm) : '',
        weightKg: p.weight_kg ? String(p.weight_kg) : '',
        bmi: p.bmi ? String(p.bmi) : prev.bmi,
        bloodPressure: p.diastolic_bp ? String(p.diastolic_bp) : prev.bloodPressure,
      }))
    }
    api.getPredictionHistory({ patient_id: selectedPatientId, prediction_type: 'diabetes', limit: 5 })
      .then(setHistory)
      .catch(() => {})
  }, [selectedPatientId, patients])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => {
      const next = { ...prev, [name]: value }
      if (name === 'heightCm' || name === 'weightKg') {
        const calc = calculateBmi(
          name === 'weightKg' ? value : prev.weightKg,
          name === 'heightCm' ? value : prev.heightCm
        )
        if (calc != null) next.bmi = calc.toFixed(1)
      }
      return next
    })
    setError(null)
  }

  const handlePredict = async (e) => {
    e.preventDefault()
    if (!form.glucose || !form.bmi || !form.age || !form.bloodPressure) {
      setError('Please enter Glucose, Diastolic Blood Pressure, BMI, and Age.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const payload = {
        patient_id: selectedPatientId || null,
        pregnancies: parseFloat(form.pregnancies) || 0,
        glucose: parseFloat(form.glucose),
        blood_pressure: parseFloat(form.bloodPressure),
        skin_thickness: parseFloat(form.skinThickness) || 0,
        insulin: parseFloat(form.insulin) || 0,
        bmi: parseFloat(form.bmi),
        diabetes_pedigree_function: parseFloat(form.diabetesPedigree) || 0.5,
        age: parseInt(form.age, 10),
      }
      const data = await api.predictDiabetes(payload)
      setResult(data)
      updateRiskAssessment('diabetes', {
        level: data.level,
        probability: Math.round(data.probability),
        timestamp: data.created_at,
      })
      await refreshCoreData()
      if (selectedPatientId) {
        api.getPredictionHistory({ patient_id: selectedPatientId, prediction_type: 'diabetes', limit: 5 })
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
            <Activity className="w-6 h-6 text-teal-600" />
            Type-2 Diabetes Risk Screening
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Trained Gradient Boosting pipeline (Pima Indians Diabetes cohort) with real SHAP explanations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(SAMPLE_INPUT)
            setResult(null)
            setError(null)
          }}
          className="btn-outline text-xs self-start"
        >
          <Zap className="w-4 h-4 text-teal-600" />
          Fill Sample Input
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Form */}
        <div className="medical-card p-0 overflow-hidden">
          <div className="px-6 py-4 bg-[#1e3a5f] text-white">
            <h2 className="text-base font-bold">Clinical Parameters</h2>
            <p className="text-xs text-slate-300 mt-0.5">Select a registered patient to link and persist this assessment</p>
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
                <label className="medical-label">Glucose (mg/dL) *</label>
                <input type="number" step="0.1" name="glucose" value={form.glucose} onChange={handleChange} min={20} max={500} placeholder="e.g. 148" className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Diastolic BP (mmHg) *</label>
                <input type="number" name="bloodPressure" value={form.bloodPressure} onChange={handleChange} min={30} max={200} placeholder="e.g. 72" className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Height (cm) — BMI helper</label>
                <input type="number" step="0.1" name="heightCm" value={form.heightCm} onChange={handleChange} min={50} max={250} placeholder="Optional auto-BMI" className="medical-input" />
              </div>
              <div>
                <label className="medical-label">Weight (kg) — BMI helper</label>
                <input type="number" step="0.1" name="weightKg" value={form.weightKg} onChange={handleChange} min={1} max={300} placeholder="Optional auto-BMI" className="medical-input" />
              </div>
              <div>
                <label className="medical-label">BMI (kg/m²) *</label>
                <input type="number" step="0.1" name="bmi" value={form.bmi} onChange={handleChange} min={10} max={70} placeholder="e.g. 33.5" className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Age (years) *</label>
                <input type="number" name="age" value={form.age} onChange={handleChange} min={1} max={120} placeholder="e.g. 50" className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Pregnancies</label>
                <input type="number" name="pregnancies" value={form.pregnancies} onChange={handleChange} min={0} max={20} className="medical-input" />
              </div>
              <div>
                <label className="medical-label">Insulin (μU/mL)</label>
                <input type="number" step="0.1" name="insulin" value={form.insulin} onChange={handleChange} min={0} max={900} className="medical-input" />
              </div>
              <div>
                <label className="medical-label">Skin Thickness (mm)</label>
                <input type="number" step="0.1" name="skinThickness" value={form.skinThickness} onChange={handleChange} min={0} max={100} className="medical-input" />
              </div>
              <div>
                <label className="medical-label">Diabetes Pedigree (0–2.5)</label>
                <input type="number" step="0.001" name="diabetesPedigree" value={form.diabetesPedigree} onChange={handleChange} min={0} max={2.5} className="medical-input" />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={() => setRefOpen((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-2 bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <span className="flex items-center gap-1.5"><Info size={14} className="text-teal-600" /> Clinical Reference Ranges</span>
                <ChevronRight size={14} className={`transition-transform ${refOpen ? 'rotate-90' : ''}`} />
              </button>
              {refOpen && (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600">
                      <th className="px-3 py-1.5 text-left">Parameter</th>
                      <th className="px-3 py-1.5 text-left">Normal</th>
                      <th className="px-3 py-1.5 text-left">Borderline</th>
                      <th className="px-3 py-1.5 text-left">High</th>
                    </tr>
                  </thead>
                  <tbody>
                    {REFERENCE_ROWS.map((r) => (
                      <tr key={r.parameter} className="border-t border-slate-100">
                        <td className="px-3 py-1.5 font-medium">{r.parameter}</td>
                        <td className="px-3 py-1.5 text-emerald-700">{r.low}</td>
                        <td className="px-3 py-1.5 text-amber-700">{r.borderline}</td>
                        <td className="px-3 py-1.5 text-red-700">{r.high}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-3">
              <button type="submit" disabled={loading} className="btn-teal flex-1 justify-center py-3 text-sm font-semibold">
                {loading ? 'Running ML Pipeline…' : 'Run Diabetes Prediction'}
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
              <Activity className="w-12 h-12 text-teal-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#1e3a5f]">Ready for ML Screening</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1">
                Enter patient measurements and run the trained Gradient Boosting classifier to view probability, SHAP attributions, and recommendations.
              </p>
            </div>
          )}

          {loading && (
            <div className="medical-card">
              <LoadingSpinner message="Computing ML prediction and SHAP values…" />
            </div>
          )}

          {result && !loading && cfg && (
            <>
              <div className={`bg-white rounded-2xl shadow-card border ${cfg.border} overflow-hidden`}>
                <div className={`px-6 py-4 ${cfg.bg} border-b ${cfg.border} flex items-center justify-between`}>
                  <div>
                    <h2 className="text-base font-bold text-slate-800">Screening Result</h2>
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
                      <TrendingUp size={16} className="text-teal-600" />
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
                    onClick={() => navigate(`/doctor/explainable-ai?patientId=${encodeURIComponent(selectedPatientId)}&tab=diabetes`)}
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
                <Clock size={15} className="text-slate-500" /> Previous Diabetes Predictions ({selectedPatientId})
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
