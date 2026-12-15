import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine, CartesianGrid,
} from 'recharts'
import { Brain, AlertCircle, Info, Stethoscope, ArrowRight } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'

function ExplainCard({ data, title, globalList, isDoctorOrAdmin = false }) {
  const { t, td, trTerm, isHindi } = useLanguage()

  if (!data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3">
        <h2 className="text-base font-bold text-[#1e3a5f]">{title}</h2>
        <p className="text-xs text-slate-500">
          {isDoctorOrAdmin
            ? (isHindi
                ? 'इस अनुभाग को देखने के लिए पहले सहमति-साझा मरीज चुनें या मरीज द्वारा रिपोर्ट साझा करने की प्रतीक्षा करें।'
                : 'No assessment is available yet for this selection, or no consent-shared patient is selected.')
            : t('explainable.noAssessment')}
        </p>
        {isDoctorOrAdmin ? (
          <Link to="/app/doctor/patients" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1e3a5f] text-white text-xs font-semibold">
            {t('nav.myPatients')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        ) : (
          <Link to="/app/assess/unified" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold">
            {t('explainable.runAssessment')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    )
  }

  const chartData = (data.factors || []).map((f) => ({
    name: trTerm(f.name),
    shap: f.shap_value != null ? f.shap_value : (f.direction === 'positive' ? f.contribution : -f.contribution),
  }))

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1e3a5f]">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {td(data.model_name)} ({data.model_version}) · {data.assessed_at?.slice(0, 16).replace('T', ' ')} UTC
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <RiskBadge level={data.risk_level} />
          <span className="text-xl font-extrabold text-[#1e3a5f]">{data.probability}%</span>
        </div>
      </div>

      {/* Plain-Language 5-Point Explanation */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs text-slate-700">
        <div className="font-bold text-[#1e3a5f] flex items-center gap-1.5">
          <Info className="w-4 h-4 text-teal-600" /> {t('explainable.summaryHeader')}
        </div>
        <p className="leading-relaxed">
          <strong>{t('explainable.point12')}</strong> {td(data.summary_text) || '—'}
        </p>
        <p className="leading-relaxed">
          <strong>{t('explainable.point3')}</strong> {t('explainable.point3Desc')}
        </p>
        <div>
          <strong>{t('explainable.point4')}</strong>{' '}
          {(data.modifiable_factors || []).map((m, i) => (
            <span key={i} className="inline-block mr-1.5 mt-1 px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 font-semibold">
              {trTerm(m)}
            </span>
          ))}
        </div>
        <div>
          <strong>{t('explainable.point5')}</strong>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">
            {(data.discussion_points || []).map((d, i) => <li key={i}>{td(d)}</li>)}
          </ul>
        </div>
      </div>

      {/* Local SHAP Chart */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('explainable.localChartTitle')}
          </h3>
          <span className="text-[11px] text-slate-400">{t('explainable.localChartLegend')}</span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
              <ReferenceLine x={0} stroke="#64748b" />
              <Tooltip formatter={(val) => [`${val > 0 ? '+' : ''}${Number(val).toFixed(4)}`, 'SHAP']} />
              <Bar dataKey="shap" radius={[4, 4, 4, 4]}>
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.shap >= 0 ? '#e11d48' : '#0d9488'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Global Importance */}
      {globalList?.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            {t('explainable.globalChartTitle')}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {globalList.slice(0, 8).map((g, i) => (
              <div key={i} className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                <div className="font-semibold text-slate-700 truncate">{trTerm(g.feature)}</div>
                <div className="text-teal-700 font-mono text-[11px] mt-0.5">{g.mean_abs_shap}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function ExplainableAI() {
  const { user, patients } = useApp()
  const { t, td, isHindi } = useLanguage()
  const isDoctorOrAdmin = user?.role === 'doctor' || user?.role === 'admin'

  const [selectedPid, setSelectedPid] = useState(user?.patient_profile?.id || patients?.[0]?.id || null)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!selectedPid && patients.length > 0) {
      setSelectedPid(patients[0].id)
    }
  }, [patients, selectedPid])

  useEffect(() => {
    if (isDoctorOrAdmin && !selectedPid) {
      setData(null)
      setError(null)
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    api.getExplainableInsights(selectedPid)
      .then((res) => active && setData(res))
      .catch((err) => active && setError(err.message || 'Unable to load SHAP insights.'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [selectedPid, isDoctorOrAdmin])

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 mb-1">
            <Brain className="w-4 h-4" /> {t('explainable.badge')}
          </div>
          <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('explainable.title')}</h1>
          <p className="text-xs text-slate-500 mt-1">{t('explainable.subtitle')}</p>
        </div>

        {isDoctorOrAdmin && patients.length > 0 && (
          <div className="min-w-[220px]">
            <label className="medical-label">{t('explainable.authorizedPatient')}</label>
            <select
              value={selectedPid || ''}
              onChange={(e) => setSelectedPid(e.target.value)}
              className="medical-input"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.id})</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : (
        <>
          <div className="space-y-6">
            <ExplainCard
              title={t('explainable.diabetesSection')}
              data={data?.diabetes}
              globalList={data?.global_importance?.diabetes}
              isDoctorOrAdmin={isDoctorOrAdmin}
            />
            <ExplainCard
              title={t('explainable.cvSection')}
              data={data?.cardiovascular}
              globalList={data?.global_importance?.cardiovascular}
              isDoctorOrAdmin={isDoctorOrAdmin}
            />
          </div>

          <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
            <Stethoscope className="w-4 h-4 text-[#1e3a5f] flex-shrink-0 mt-0.5" />
            <span>
              <strong>{t('explainable.causationTitle')}</strong> {td(data?.disclaimer || '')}
            </span>
          </div>
        </>
      )}
    </div>
  )
}
