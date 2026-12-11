import React, { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Brain,
  Info,
  Activity,
  Heart,
  BarChart2,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react'
import { formatDateTimeIST } from '../utils/indianLocalization'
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
import { useApp } from '../context/AppContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'
import DemoBanner from '../components/DemoBanner'

export default function ExplainableAI() {
  const { patients } = useApp()
  const [searchParams] = useSearchParams()

  const [selectedPatientId, setSelectedPatientId] = useState(
    searchParams.get('patientId') || ''
  )
  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') === 'cardiovascular' ? 'cardiovascular' : 'diabetes'
  )
  const [explainData, setExplainData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id)
    }
  }, [patients, selectedPatientId])

  const loadExplainability = useCallback(async () => {
    if (!selectedPatientId) return
    setLoading(true)
    setError(null)
    try {
      const res = await api.getExplainability(selectedPatientId)
      setExplainData(res)
    } catch (err) {
      setError(err.message || 'Failed to load SHAP explanation.')
      setExplainData(null)
    } finally {
      setLoading(false)
    }
  }, [selectedPatientId])

  useEffect(() => {
    loadExplainability()
  }, [loadExplainability])

  const block = explainData?.[activeTab]
  const factors = block?.factors || []
  const globalImportance = block?.global_feature_importance || []
  const shapChartData = factors.map((f) => ({
    feature: f.name,
    shap: f.shap_value ?? 0,
    raw: f.value,
    unit: f.unit || '',
  }))
  const maxAbs = Math.max(0.1, ...shapChartData.map((d) => Math.abs(d.shap)))

  return (
    <div className="space-y-6 pb-10">
      <DemoBanner />

      {/* Header */}
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <Brain className="w-6 h-6 text-teal-600" />
            Explainable AI (Real SHAP Attribution)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect model-computed per-patient SHAP feature contributions and global feature importances.
          </p>
        </div>

        <button
          type="button"
          onClick={loadExplainability}
          disabled={loading || !selectedPatientId}
          className="btn-outline text-xs self-start"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Association vs Causation Notice */}
      <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-slate-700 flex items-start gap-2.5">
        <Info size={16} className="text-[#1e3a5f] flex-shrink-0 mt-0.5" />
        <span>
          <strong>Model Association vs. Medical Causation:</strong> SHAP values measure how each input feature shifted this statistical model&apos;s output relative to its training cohort baseline. They do not prove biological causation and must be interpreted by a clinician.
        </span>
      </div>

      {/* Patient Selector */}
      <div className="medical-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="w-full sm:w-80">
            <label className="medical-label">Select Registered Patient</label>
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="medical-select"
            >
              {patients.length === 0 && <option value="">No patients available</option>}
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.id}) · {p.age}y {p.gender}
                </option>
              ))}
            </select>
          </div>

          {explainData?.patient && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400">Age / Gender: </span>
                <strong className="text-slate-800">{explainData.patient.age}y · {explainData.patient.gender}</strong>
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400">BMI: </span>
                <strong className="text-slate-800">{explainData.patient.bmi ?? 'Not Available'}</strong>
              </div>
            </div>
          )}
        </div>

        {/* Disease Tabs */}
        <div className="flex border-b border-slate-200 gap-2 pt-2">
          {[
            { key: 'diabetes', label: 'Diabetes SHAP Explanation', Icon: Activity },
            { key: 'cardiovascular', label: 'Cardiovascular SHAP Explanation', Icon: Heart },
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === key
                  ? 'border-teal-600 text-[#1e3a5f]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="medical-card py-16 text-center text-sm text-slate-500">
          Loading SHAP explanations…
        </div>
      ) : block && !block.available ? (
        <div className="medical-card text-center py-12 space-y-3">
          <AlertTriangle size={32} className="text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1e3a5f]">SHAP Explanation Not Available Yet</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {block.reason}
          </p>
          <Link
            to={`/doctor/predictions/${activeTab}?patientId=${encodeURIComponent(selectedPatientId)}`}
            className="btn-teal inline-flex text-xs"
          >
            Run {activeTab === 'diabetes' ? 'Diabetes' : 'Cardiovascular'} Prediction <ArrowRight size={14} />
          </Link>
        </div>
      ) : block?.available ? (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="medical-card p-4">
              <p className="text-xs text-slate-400">Model Output</p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-2xl font-bold text-[#1e3a5f]">{block.probability}%</span>
                <RiskBadge level={block.risk_level} />
              </div>
            </div>
            <div className="medical-card p-4">
              <p className="text-xs text-slate-400">Cohort Baseline</p>
              <p className="text-2xl font-bold text-slate-700 mt-1">
                {block.shap_baseline != null ? `${block.shap_baseline}%` : '—'}
              </p>
            </div>
            <div className="medical-card p-4">
              <p className="text-xs text-slate-400">Model</p>
              <p className="text-sm font-semibold text-[#1e3a5f] mt-1">{block.model_name}</p>
              <p className="text-[11px] text-slate-400">Version {block.model_version}</p>
            </div>
            <div className="medical-card p-4">
              <p className="text-xs text-slate-400">Assessed At</p>
              <p className="text-sm font-semibold text-slate-700 mt-1">
                {formatDateTimeIST(block.created_at)}
              </p>
            </div>
          </div>

          {/* SHAP Bar Chart */}
          <div className="medical-card">
            <h2 className="section-title">Per-Patient SHAP Feature Contributions</h2>
            <p className="section-subtitle mb-4">
              Positive values (red) pushed the predicted score higher; negative values (teal) pulled it lower.
            </p>
            <ResponsiveContainer width="100%" height={Math.max(240, shapChartData.length * 34)}>
              <BarChart data={shapChartData} layout="vertical" margin={{ top: 4, right: 28, left: 10, bottom: 4 }}>
                <XAxis type="number" domain={[-maxAbs * 1.15, maxAbs * 1.15]} tickFormatter={(v) => v.toFixed(2)} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="feature" width={155} tick={{ fontSize: 11 }} />
                <ReferenceLine x={0} stroke="#64748b" />
                <Tooltip
                  formatter={(val, _, item) => [
                    `${val >= 0 ? '+' : ''}${Number(val).toFixed(4)} (${item.payload.raw} ${item.payload.unit})`,
                    'SHAP Value',
                  ]}
                />
                <Bar dataKey="shap" radius={[0, 4, 4, 0]}>
                  {shapChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.shap >= 0 ? '#ef4444' : '#0d9488'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Plain-Language Factual Breakdown */}
          <div className="medical-card">
            <h2 className="section-title mb-3">Plain-Language Contribution Summary</h2>
            <div className="space-y-2.5">
              {factors.slice(0, 6).map((f) => (
                <div
                  key={f.feature}
                  className={`p-3 rounded-xl border text-xs ${
                    f.direction === 'positive'
                      ? 'bg-red-50/60 border-red-200 text-slate-800'
                      : 'bg-teal-50/60 border-teal-200 text-slate-800'
                  }`}
                >
                  {f.explanation}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Global Feature Importance from Trained Model */}
      {globalImportance.length > 0 && (
        <div className="medical-card">
          <h2 className="section-title flex items-center gap-2 mb-3">
            <BarChart2 size={18} className="text-teal-600" />
            Global Model Feature Importance
          </h2>
          <p className="section-subtitle mb-4">
            Overall split importance across the trained {activeTab} model (not patient-specific).
          </p>
          <div className="space-y-2.5">
            {globalImportance.map((item, idx) => (
              <div key={item.feature} className="flex items-center gap-3 text-xs">
                <span className="w-5 text-right font-bold text-[#1e3a5f]">{idx + 1}</span>
                <span className="w-44 text-slate-700 font-medium truncate">{item.label}</span>
                <div className="flex-1 bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-2.5 rounded-full bg-[#1e3a5f]"
                    style={{ width: `${Math.min(100, item.importance * 100 * 2.5)}%` }}
                  />
                </div>
                <span className="w-12 text-right font-mono text-slate-600">
                  {(item.importance * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
