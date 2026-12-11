import React, { useState, useEffect, useCallback } from 'react'
import {
  Gauge,
  AlertTriangle,
  CheckCircle,
  Info,
  Award,
  Target,
  BarChart2,
  RefreshCw,
} from 'lucide-react'
import { formatDateTimeIST } from '../utils/indianLocalization'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import api from '../services/api'
import DemoBanner from '../components/DemoBanner'

const pct = (v) => (v != null ? `${(v * 100).toFixed(1)}%` : 'Unavailable')
const dec = (v) => (v != null ? Number(v).toFixed(3) : 'Unavailable')

function ConfusionMatrixCard({ cm }) {
  if (!cm) {
    return (
      <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
        Confusion matrix unavailable.
      </div>
    )
  }
  const cells = [
    { label: 'TN', title: 'True Negative', val: cm.tn, cls: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
    { label: 'FP', title: 'False Positive', val: cm.fp, cls: 'bg-amber-50 border-amber-200 text-amber-800' },
    { label: 'FN', title: 'False Negative', val: cm.fn, cls: 'bg-red-50 border-red-200 text-red-800' },
    { label: 'TP', title: 'True Positive', val: cm.tp, cls: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
  ]
  return (
    <div className="rounded-xl border border-slate-200 p-4 bg-white">
      <h4 className="text-sm font-bold text-[#1e3a5f] mb-1 flex items-center gap-1.5">
        <BarChart2 size={15} className="text-teal-600" />
        Held-Out Test Confusion Matrix
      </h4>
      <p className="text-xs text-slate-500 mb-3">Classification threshold = 0.50 on unseen 20% test split</p>
      <div className="grid grid-cols-2 gap-2.5">
        {cells.map((c) => (
          <div key={c.label} className={`p-3 rounded-xl border text-center ${c.cls}`}>
            <p className="text-2xl font-extrabold">{c.val}</p>
            <p className="text-xs font-bold">{c.label}</p>
            <p className="text-[11px] opacity-80">{c.title}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function RocCurveCard({ data, auc, title }) {
  if (!data?.length) return null
  const baseline = [
    { fpr: 0, tpr: 0 },
    { fpr: 1, tpr: 1 },
  ]
  return (
    <div className="rounded-xl border border-slate-200 p-4 bg-white">
      <h4 className="text-sm font-bold text-[#1e3a5f] mb-1">
        {title} ROC Curve (AUC = {dec(auc)})
      </h4>
      <p className="text-xs text-slate-500 mb-3">Held-out test set True Positive Rate vs False Positive Rate</p>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 5, right: 16, left: -10, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis
            dataKey="fpr"
            type="number"
            domain={[0, 1]}
            tick={{ fontSize: 11, fill: '#64748b' }}
            label={{ value: 'False Positive Rate', position: 'insideBottom', offset: -10, fontSize: 11, fill: '#64748b' }}
          />
          <YAxis
            dataKey="tpr"
            type="number"
            domain={[0, 1]}
            tick={{ fontSize: 11, fill: '#64748b' }}
          />
          <Tooltip formatter={(v) => Number(v).toFixed(3)} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line type="monotone" dataKey="tpr" name={`Model ROC (AUC ${dec(auc)})`} stroke="#0d9488" strokeWidth={2.5} dot={false} />
          <Line data={baseline} type="linear" dataKey="tpr" name="Random Baseline (0.50)" stroke="#94a3b8" strokeDasharray="5 5" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function DiseaseEvaluationBlock({ title, block }) {
  if (!block || !block.available) {
    return (
      <section className="medical-card space-y-2 border-amber-200 bg-amber-50/40">
        <h2 className="text-lg font-bold text-[#1e3a5f]">{title}</h2>
        <div className="flex items-start gap-2 text-xs text-amber-800">
          <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
          <span>{block?.note || 'Trained model evaluation is currently unavailable.'}</span>
        </div>
      </section>
    )
  }

  const metricCards = [
    { label: 'Held-Out Accuracy', value: pct(block.accuracy), icon: Target },
    { label: 'Sensitivity / Recall', value: pct(block.sensitivity), icon: Award, highlight: true },
    { label: 'Specificity', value: pct(block.specificity), icon: CheckCircle },
    { label: 'Precision', value: pct(block.precision), icon: CheckCircle },
    { label: 'F1-Score', value: pct(block.f1), icon: Gauge },
    { label: 'ROC-AUC', value: dec(block.roc_auc), icon: BarChart2 },
  ]

  return (
    <section className="medical-card space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-bold text-[#1e3a5f]">{title}</h2>
          <p className="text-xs text-slate-500">
            Selected Model: <strong className="text-teal-700">{block.selected_model}</strong> · Version {block.model_version} · Trained{' '}
            {formatDateTimeIST(block.trained_at, 'N/A')}
          </p>
        </div>
        {block.cv_summary && (
          <span className="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-semibold text-[#1e3a5f] self-start">
            {block.cv_summary.folds}-Fold CV AUC: {dec(block.cv_summary.roc_auc_mean)} ± {dec(block.cv_summary.roc_auc_std)}
          </span>
        )}
      </div>

      {/* Held-Out Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {metricCards.map(({ label, value, icon: Icon, highlight }) => (
          <div
            key={label}
            className={`p-4 rounded-xl border ${
              highlight ? 'bg-teal-50 border-teal-200' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
              <Icon size={13} className={highlight ? 'text-teal-600' : 'text-slate-400'} />
              <span>{label}</span>
            </div>
            <p className={`text-xl font-extrabold ${highlight ? 'text-teal-700' : 'text-[#1e3a5f]'}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Train vs Test Transparency */}
      {block.train_metrics && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap gap-6">
          <span><strong>Training Set ({block.dataset?.train_rows} rows):</strong> Acc {pct(block.train_metrics.accuracy)} · AUC {dec(block.train_metrics.roc_auc)} · Recall {pct(block.train_metrics.recall)}</span>
          <span><strong>Held-Out Test Set ({block.dataset?.test_rows} rows):</strong> Acc {pct(block.accuracy)} · AUC {dec(block.roc_auc)} · Recall {pct(block.sensitivity)}</span>
        </div>
      )}

      {/* Confusion Matrix + ROC */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ConfusionMatrixCard cm={block.confusion_matrix} />
        <RocCurveCard data={block.roc_curve} auc={block.roc_auc} title={title} />
      </div>

      {/* Algorithm Comparison Table */}
      {block.model_comparison?.length > 0 && (
        <div>
          <h4 className="text-sm font-bold text-[#1e3a5f] mb-2">Algorithm Comparison (Held-Out Test &amp; 5-Fold CV)</h4>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2.5 text-left">Algorithm</th>
                  <th className="px-3 py-2.5 text-center">CV AUC</th>
                  <th className="px-3 py-2.5 text-center">Test Accuracy</th>
                  <th className="px-3 py-2.5 text-center">Sensitivity</th>
                  <th className="px-3 py-2.5 text-center">Specificity</th>
                  <th className="px-3 py-2.5 text-center">Precision</th>
                  <th className="px-3 py-2.5 text-center">F1</th>
                  <th className="px-3 py-2.5 text-center">Test AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {block.model_comparison.map((row) => (
                  <tr key={row.model_name} className={row.is_selected ? 'bg-teal-50/60 font-semibold' : ''}>
                    <td className="px-3 py-2.5 text-slate-800">
                      {row.model_name}
                      {row.is_selected && (
                        <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] bg-teal-600 text-white">Selected</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center">{dec(row.cv_roc_auc_mean)} ± {dec(row.cv_roc_auc_std)}</td>
                    <td className="px-3 py-2.5 text-center">{pct(row.accuracy)}</td>
                    <td className="px-3 py-2.5 text-center">{pct(row.sensitivity)}</td>
                    <td className="px-3 py-2.5 text-center">{pct(row.specificity)}</td>
                    <td className="px-3 py-2.5 text-center">{pct(row.precision)}</td>
                    <td className="px-3 py-2.5 text-center">{pct(row.f1)}</td>
                    <td className="px-3 py-2.5 text-center font-bold text-[#1e3a5f]">{dec(row.roc_auc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dataset Metadata */}
      {block.dataset && (
        <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 text-xs text-slate-700 space-y-1">
          <p><strong>Dataset:</strong> {block.dataset.name}</p>
          <p><strong>Target:</strong> {block.dataset.target_definition}</p>
          <p>
            <strong>Cleaning &amp; Split:</strong> {block.dataset.raw_rows} raw rows → {block.dataset.clean_rows} clean rows
            ({block.dataset.duplicates_removed} duplicates removed, {block.dataset.outliers_removed} physiological outliers removed) ·
            80% train ({block.dataset.train_rows}) / 20% test ({block.dataset.test_rows}) · Positive class {block.dataset.positive_rate_pct}%
          </p>
          <p className="text-slate-500">{block.dataset.license_and_notes}</p>
        </div>
      )}
    </section>
  )
}

export default function ModelPerformance() {
  const [perf, setPerf] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadPerf = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getModelPerformance()
      setPerf(data)
    } catch (err) {
      setError(err.message || 'Failed to load model evaluation results.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPerf()
  }, [loadPerf])

  return (
    <div className="space-y-6 pb-10">
      <DemoBanner />

      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <Gauge className="w-6 h-6 text-teal-600" />
            Model Performance &amp; Validation
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Genuine held-out test metrics, cross-validation scores, confusion matrices, and ROC curves from <code className="bg-slate-100 px-1 rounded">train_models.py</code>.
          </p>
        </div>
        <button type="button" onClick={loadPerf} disabled={loading} className="btn-outline text-xs self-start">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-start gap-2">
        <Info size={16} className="text-[#1e3a5f] flex-shrink-0 mt-0.5" />
        <span>
          Metrics are loaded directly from <code className="bg-white px-1 rounded">backend/ml_models/model_evaluation.json</code> and reflect real evaluation on unseen 20% stratified test sets. Training metrics are shown separately to avoid hiding generalization gaps.
        </span>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="medical-card py-16 text-center text-sm text-slate-500">
          Loading model evaluation artifacts…
        </div>
      ) : (
        <>
          <DiseaseEvaluationBlock title="Type-2 Diabetes Classification Model" block={perf?.diabetes} />
          <DiseaseEvaluationBlock title="Cardiovascular Disease Classification Model" block={perf?.cardiovascular} />
        </>
      )}
    </div>
  )
}
