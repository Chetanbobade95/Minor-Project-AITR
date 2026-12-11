import React, { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Server,
  Database,
  Users,
  ShieldCheck,
  ScrollText,
  RefreshCw,
  AlertCircle,
  Gauge,
  ArrowRight,
} from 'lucide-react'
import api from '../../services/api'
import { useApp } from '../../context/AppContext'
import LoadingSpinner from '../../components/LoadingSpinner'

export default function AdminOverviewPage() {
  const { backendStatus, checkBackendHealth } = useApp()
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadOverview = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [data] = await Promise.all([api.getAdminOverview(), checkBackendHealth()])
      setOverview(data)
    } catch (err) {
      setError(err.message || 'Failed to load Admin Dashboard summary.')
    } finally {
      setLoading(false)
    }
  }, [checkBackendHealth])

  useEffect(() => {
    loadOverview()
  }, [loadOverview])

  if (loading && !overview) {
    return (
      <div className="py-16">
        <LoadingSpinner message="Loading Admin Dashboard…" />
      </div>
    )
  }

  const sys = overview?.system || {}
  const counts = overview?.counts || {}
  const dq = overview?.data_quality || {}

  const quickModules = [
    { to: '/admin/users', icon: Users, title: 'Users & Roles', desc: `${counts.users_total ?? 0} accounts configured` },
    { to: '/admin/datasets', icon: Database, title: 'Training Datasets', desc: 'Cohort metadata & splits' },
    { to: '/admin/model-performance', icon: Gauge, title: 'Model Performance', desc: `Bundle v${sys.model_version || '2.0.0'} · ROC-AUC & matrices` },
    { to: '/admin/data-quality', icon: ShieldCheck, title: 'Data Quality Monitor', desc: `${dq.average_completeness ?? 100}% average completeness` },
    { to: '/admin/system-health', icon: Server, title: 'System Health', desc: `Backend: ${backendStatus}` },
    { to: '/admin/audit-logs', icon: ScrollText, title: 'Audit Logs', desc: `${counts.audit_logs ?? 0} logged security events` },
  ]

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Admin Dashboard</h1>
          <p className="text-sm text-[#64748B] mt-1">
            High-level platform summary with direct shortcuts to each governance page.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-sm font-semibold text-[#0F172A] self-start sm:self-auto"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh Summary
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Concise KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <p className="text-xs font-semibold uppercase text-[#64748B]">Total Accounts</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-2">{counts.users_total ?? 0}</p>
          <p className="text-xs text-[#64748B] mt-1">
            {counts.users_by_role?.Patient ?? 0} Patient · {(counts.users_by_role?.Doctor ?? 0) + (counts.users_by_role?.Admin ?? 0)} Staff
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <p className="text-xs font-semibold uppercase text-[#64748B]">Patient Records</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-2">{counts.patients ?? 0}</p>
          <p className="text-xs text-[#64748B] mt-1">{counts.predictions ?? 0} saved ML predictions</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <p className="text-xs font-semibold uppercase text-[#64748B]">Data Completeness</p>
          <p className="text-2xl font-bold text-[#0D9488] mt-2">{dq.average_completeness ?? 100}%</p>
          <p className="text-xs text-[#64748B] mt-1">{dq.incomplete_records_count ?? 0} profiles below 70%</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <p className="text-xs font-semibold uppercase text-[#64748B]">System &amp; ML Status</p>
          <p className="text-lg font-bold text-[#16A34A] mt-2 capitalize">
            {backendStatus} · {sys.models_loaded?.diabetes && sys.models_loaded?.cardiovascular ? 'ML Ready' : 'Check ML'}
          </p>
          <p className="text-xs text-[#64748B] mt-1">Bundle v{sys.model_version || '2.0.0'}</p>
        </div>
      </div>

      {/* Dedicated Admin Modules Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {quickModules.map(({ to, icon: Icon, title, desc }) => (
          <Link
            key={to}
            to={to}
            className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#0D9488] p-5 flex flex-col justify-between gap-4 transition-colors group"
          >
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center">
                <Icon size={19} />
              </div>
              <h2 className="font-display font-bold text-sm text-[#0F172A] group-hover:text-[#0F766E]">{title}</h2>
              <p className="text-xs text-[#64748B]">{desc}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488]">
              Open Page <ArrowRight size={13} />
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
