import React, { useEffect, useState } from 'react'
import {
  Gauge, Award, Shield, CheckCircle, TrendingUp, AlertTriangle, RefreshCw, AlertCircle,
} from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

function ModelEvalSection({ title, data }) {
  const { t, td } = useLanguage()
  if (!data) return null
  const cm = data.confusion_matrix || {}

  const cards = [
    { label: 'Sensitivity (Recall)', value: data.sensitivity != null ? `${data.sensitivity}%` : '—', highlight: true, icon: Award },
    { label: 'ROC-AUC', value: data.roc_auc != null ? `${data.roc_auc}%` : '—', icon: TrendingUp },
    { label: 'Accuracy', value: data.accuracy != null ? `${data.accuracy}%` : '—', icon: Gauge },
    { label: 'Specificity', value: data.specificity != null ? `${data.specificity}%` : '—', icon: Shield },
    { label: 'Precision', value: data.precision != null ? `${data.precision}%` : '—', icon: CheckCircle },
    { label: 'F1-Score', value: data.f1 != null ? `${data.f1}%` : '—', icon: CheckCircle },
  ]

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1e3a5f]">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {data.model_name} ({data.model_version}) · {data.dataset}
          </p>
        </div>
        <span className="text-xs font-mono bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
          n={data.test_samples ?? '—'} · thr={data.decision_threshold ?? '—'} · Brier={data.brier_score ?? '—'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((c) => (
          <div
            key={c.label}
            className={`rounded-xl border p-3.5 ${
              c.highlight ? 'bg-teal-50/70 border-teal-300' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1">
              <span>{c.label}</span>
              <c.icon className={`w-3.5 h-3.5 ${c.highlight ? 'text-teal-600' : 'text-slate-400'}`} />
            </div>
            <div className={`text-xl font-extrabold ${c.highlight ? 'text-teal-700' : 'text-[#1e3a5f]'}`}>
              {c.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            {t('modelPerf.confusionTitle')}
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-center text-xs">
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
              <div className="text-slate-500">True Positive (TP)</div>
              <div className="text-xl font-bold text-emerald-700">{cm.tp ?? '—'}</div>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
              <div className="text-slate-500">False Positive (FP)</div>
              <div className="text-xl font-bold text-amber-700">{cm.fp ?? '—'}</div>
            </div>
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3">
              <div className="text-slate-500">False Negative (FN)</div>
              <div className="text-xl font-bold text-rose-700">{cm.fn ?? '—'}</div>
            </div>
            <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
              <div className="text-slate-500">True Negative (TN)</div>
              <div className="text-xl font-bold text-blue-700">{cm.tn ?? '—'}</div>
            </div>
          </div>
        </div>

        {data.comparison?.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-4 overflow-x-auto">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              {t('modelPerf.comparisonTitle')}
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 text-left">
                  <th className="py-1.5 pr-2">Model</th>
                  <th className="py-1.5 pr-2">Acc</th>
                  <th className="py-1.5 pr-2">Sens</th>
                  <th className="py-1.5 pr-2">Spec</th>
                  <th className="py-1.5">AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.comparison.map((row) => (
                  <tr key={row.name}>
                    <td className="py-2 pr-2 font-semibold text-slate-800">{row.name}</td>
                    <td className="py-2 pr-2">{row.accuracy}%</td>
                    <td className="py-2 pr-2 font-bold text-teal-700">{row.sensitivity}%</td>
                    <td className="py-2 pr-2">{row.specificity}%</td>
                    <td className="py-2">{row.roc_auc}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data.roc_curve?.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            {t('modelPerf.rocTitle')}
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.roc_curve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 11 }} />
                <YAxis dataKey="tpr" type="number" domain={[0, 1]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="tpr" name={`TPR (AUC ${data.roc_auc}%)`} stroke="#0d9488" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {data.note && (
        <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
          {td(data.note)}
        </p>
      )}
    </section>
  )
}

export default function ModelPerformance() {
  const { t } = useLanguage()
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getModelPerformance()
      setMetrics(res)
    } catch (err) {
      setError(err.message || 'Unable to load model evaluation metrics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 mb-1">
            <Gauge className="w-4 h-4" /> {t('modelPerf.badge')}
          </div>
          <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('modelPerf.title')}</h1>
          <p className="text-xs text-slate-500 mt-1">{t('modelPerf.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <RefreshCw className="w-3.5 h-3.5" /> {t('modelPerf.refreshBtn')}
        </button>
      </div>

      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
        <span>
          <strong>{t('modelPerf.noticeTitle')}</strong> {t('modelPerf.noticeText')}
        </span>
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
          <ModelEvalSection title={t('modelPerf.diabetesTitle')} data={metrics?.diabetes} />
          <ModelEvalSection title={t('modelPerf.cvTitle')} data={metrics?.cardiovascular} />
        </>
      )}
    </div>
  )
}
