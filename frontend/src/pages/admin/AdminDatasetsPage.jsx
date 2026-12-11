import React, { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Database, RefreshCw, AlertCircle, Gauge } from 'lucide-react'
import api from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'

function DatasetCard({ title, block }) {
  if (!block || !block.dataset) {
    return (
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <h2 className="font-display text-lg font-bold text-[#0F172A]">{title}</h2>
        <p className="text-sm text-[#64748B] mt-2">Dataset evaluation metadata is not available.</p>
      </div>
    )
  }

  const d = block.dataset
  return (
    <section className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">{title}</h2>
          <p className="text-xs text-[#64748B]">{d.name}</p>
        </div>
        <Link
          to="/admin/model-performance"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] hover:underline"
        >
          <Gauge size={14} /> View Model Evaluation →
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-[#64748B]">Raw Rows</p>
          <p className="text-lg font-bold text-[#0F172A] mt-0.5">{d.raw_rows?.toLocaleString()}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-[#64748B]">Clean Rows</p>
          <p className="text-lg font-bold text-[#0D9488] mt-0.5">{d.clean_rows?.toLocaleString()}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-[#64748B]">80% Train / 20% Test</p>
          <p className="text-sm font-bold text-[#0F172A] mt-1">
            {d.train_rows?.toLocaleString()} / {d.test_rows?.toLocaleString()}
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-[#64748B]">Positive Class Rate</p>
          <p className="text-lg font-bold text-[#2563EB] mt-0.5">{d.positive_rate_pct}%</p>
        </div>
      </div>

      <div className="text-xs text-[#334155] space-y-1.5 bg-[#EFF6FF] border border-blue-200 rounded-xl p-4">
        <p><strong>Prediction Target:</strong> {d.target_definition}</p>
        <p>
          <strong>Data Cleaning:</strong> {d.duplicates_removed} duplicates removed · {d.outliers_removed} physiological outliers removed
        </p>
        <p className="text-[#64748B]">{d.license_and_notes}</p>
      </div>
    </section>
  )
}

export default function AdminDatasetsPage() {
  const [perf, setPerf] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getModelPerformance()
      setPerf(data)
    } catch (err) {
      setError(err.message || 'Failed to load dataset metadata.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Database size={22} className="text-[#0D9488]" />
            Training Datasets &amp; Cohort Definitions
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Documented public cohorts, cleaning rules, train-test splits, and limitations from <code className="bg-slate-100 px-1 rounded">train_models.py</code>.
          </p>
        </div>
        <button type="button" onClick={load} className="btn-outline text-xs self-start">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {loading && !perf ? (
        <div className="py-16">
          <LoadingSpinner message="Loading dataset documentation…" />
        </div>
      ) : (
        <div className="space-y-6">
          <DatasetCard title="1. Pima Indians Diabetes Dataset" block={perf?.diabetes} />
          <DatasetCard title="2. Cardiovascular Disease Dataset" block={perf?.cardiovascular} />
        </div>
      )}
    </div>
  )
}
