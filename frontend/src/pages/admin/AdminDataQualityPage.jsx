import React, { useEffect, useState, useCallback } from 'react'
import { ShieldCheck, RefreshCw, AlertTriangle, CheckCircle2, AlertCircle } from 'lucide-react'
import api from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'

export default function AdminDataQualityPage() {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getAdminOverview()
      setOverview(data)
    } catch (err) {
      setError(err.message || 'Failed to load data quality report.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading && !overview) {
    return (
      <div className="py-16">
        <LoadingSpinner message="Analyzing patient dataset quality…" />
      </div>
    )
  }

  const dq = overview?.data_quality || {}
  const incomplete = dq.incomplete_records || []

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <ShieldCheck size={22} className="text-teal-600" />
            Data Quality Monitor
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tracks patient profile completeness, missing measurement fields, and plausibility warnings (separate from disease risk).
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Recompute
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Average Completeness</p>
          <p className="text-3xl font-bold text-[#1e3a5f] mt-2">{dq.average_completeness ?? 100}%</p>
          <p className="text-xs text-slate-500 mt-1">Across {overview?.counts?.patients ?? 0} stored patient profiles</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Incomplete Profiles (&lt; 70%)</p>
          <p className="text-3xl font-bold text-amber-700 mt-2">{dq.incomplete_records_count ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Missing baseline vitals or contact details</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Records with Quality Warnings</p>
          <p className="text-3xl font-bold text-[#1e3a5f] mt-2">{dq.records_with_warnings ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Flagged during input range validation</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-[#1e3a5f]">Records Needing Baseline Completion</h2>
        </div>

        {incomplete.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600 flex flex-col items-center gap-2">
            <CheckCircle2 size={28} className="text-emerald-600" />
            <p className="font-semibold text-[#1e3a5f]">All stored patient profiles meet the 70% completeness threshold.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Patient ID</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Completeness Score</th>
                  <th className="px-5 py-3">Missing Fields</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {incomplete.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono font-semibold text-[#1e3a5f]">{rec.id}</td>
                    <td className="px-5 py-3 text-slate-700">{rec.name}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${rec.completeness}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-amber-700">{rec.completeness}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                        <AlertTriangle size={13} className="text-amber-600" />
                        {rec.missing_count} fields missing
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
