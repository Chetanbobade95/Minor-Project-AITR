import React, { useEffect, useState, useCallback } from 'react'
import { Server, Database, BrainCircuit, CheckCircle2, XCircle, RefreshCw, AlertCircle } from 'lucide-react'
import api from '../../services/api'
import { useApp } from '../../context/AppContext'
import LoadingSpinner from '../../components/LoadingSpinner'

export default function AdminSystemHealthPage() {
  const { backendStatus, healthInfo, checkBackendHealth } = useApp()
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadHealth = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [data] = await Promise.all([api.getAdminOverview(), checkBackendHealth()])
      setOverview(data)
    } catch (err) {
      setError(err.message || 'Failed to inspect system health.')
    } finally {
      setLoading(false)
    }
  }, [checkBackendHealth])

  useEffect(() => {
    loadHealth()
  }, [loadHealth])

  if (loading && !overview) {
    return (
      <div className="py-16">
        <LoadingSpinner message="Checking backend services and ML explainers…" />
      </div>
    )
  }

  const sys = overview?.system || {}

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Server size={22} className="text-[#0D9488]" />
            System Health &amp; Service Diagnostics
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Live FastAPI runtime status, SQLite connectivity, serialized ML models, and SHAP explainer status.
          </p>
        </div>
        <button type="button" onClick={loadHealth} className="btn-outline text-xs self-start">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Run Health Check
        </button>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#64748B]">FastAPI Backend</span>
            <Server size={18} className="text-[#0D9488]" />
          </div>
          <div className="flex items-center gap-2">
            {backendStatus === 'connected' ? (
              <CheckCircle2 size={18} className="text-[#16A34A]" />
            ) : (
              <XCircle size={18} className="text-[#DC2626]" />
            )}
            <span className="text-lg font-bold text-[#0F172A] capitalize">{backendStatus}</span>
          </div>
          <p className="text-xs text-[#64748B]">API Version: {healthInfo?.version || '2.0.0'} · Mode: {healthInfo?.mode || 'ml_active'}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#64748B]">Primary Database</span>
            <Database size={18} className="text-[#2563EB]" />
          </div>
          <div className="flex items-center gap-2">
            {sys.database_connected ? (
              <CheckCircle2 size={18} className="text-[#16A34A]" />
            ) : (
              <XCircle size={18} className="text-[#DC2626]" />
            )}
            <span className="text-lg font-bold text-[#0F172A]">{sys.database_type || 'SQLite'}</span>
          </div>
          <p className="text-xs text-[#64748B]">Demo Seed Mode: <strong>{sys.demo_mode ? 'Enabled' : 'Disabled'}</strong></p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#64748B]">ML &amp; SHAP Explainers</span>
            <BrainCircuit size={18} className="text-[#0D9488]" />
          </div>
          <div className="text-xs space-y-1.5 text-[#334155]">
            <p className="flex justify-between"><span>Diabetes Pipeline</span><strong>{sys.models_loaded?.diabetes ? 'Loaded' : 'Missing'}</strong></p>
            <p className="flex justify-between"><span>Cardio Pipeline</span><strong>{sys.models_loaded?.cardiovascular ? 'Loaded' : 'Missing'}</strong></p>
            <p className="flex justify-between"><span>SHAP (Diabetes / CV)</span><strong>{sys.shap_ready?.diabetes ? 'Ready' : 'No'} / {sys.shap_ready?.cardiovascular ? 'Ready' : 'No'}</strong></p>
          </div>
        </div>
      </div>
    </div>
  )
}
