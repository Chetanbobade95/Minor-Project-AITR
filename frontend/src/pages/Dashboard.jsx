import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { formatDateIN, formatDateTimeIST } from '../utils/indianLocalization'
import {
  Users,
  Activity,
  Heart,
  AlertTriangle,
  UserPlus,
  FileText,
  RefreshCw,
  ArrowRight,
  Clock,
  BarChart3,
  Brain,
  Bell,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import DemoBanner from '../components/DemoBanner'
import RiskBadge from '../components/RiskBadge'
import api from '../services/api'

const StatCard = ({ label, value, sub, icon: Icon, iconBg, iconColor, loading }) => (
  <div className="stat-card">
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBg}`}>
      <Icon size={22} className={iconColor} />
    </div>
    <div className="flex-1 min-w-0">
      {loading ? (
        <div className="space-y-2">
          <div className="h-7 w-20 bg-slate-100 rounded animate-pulse" />
          <div className="h-3 w-28 bg-slate-100 rounded animate-pulse" />
        </div>
      ) : (
        <>
          <p className="text-2xl font-bold text-[#0F172A] leading-none">
            {value != null ? value.toLocaleString() : '—'}
          </p>
          <p className="text-xs font-medium text-[#475569] mt-1">{label}</p>
          {sub && <p className="text-[11px] text-[#64748B] mt-1">{sub}</p>}
        </>
      )}
    </div>
  </div>
)

export default function Dashboard() {
  const navigate = useNavigate()
  const { patients, alerts, refreshCoreData } = useApp()

  const [analytics, setAnalytics] = useState(null)
  const [dateRange, setDateRange] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const fetchAnalytics = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true)
      else setLoading(true)
      setError(null)
      const [data] = await Promise.all([
        api.getAnalytics({ date_range: dateRange }),
        isRefresh ? refreshCoreData() : Promise.resolve(),
      ])
      setAnalytics(data)
    } catch (err) {
      setError(err.message || 'Failed to load dashboard overview.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [dateRange, refreshCoreData])

  useEffect(() => {
    fetchAnalytics(false)
  }, [fetchAnalytics])

  const recentPatients = patients.slice(0, 5)
  const recentPredictions = (analytics?.recentPredictions || []).slice(0, 4)
  const unreadAlerts = alerts.filter((a) => !a.read).slice(0, 3)

  return (
    <div className="space-y-6 pb-8">
      <DemoBanner />

      {/* Header */}
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <span className="w-1 h-7 bg-[#0D9488] rounded-full" />
            Clinical Dashboard
          </h1>
          <p className="text-sm text-[#64748B] mt-1 ml-3">{todayStr}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label="Filter dashboard date range"
            className="medical-select w-auto py-2 text-xs font-medium"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>

          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="btn-outline"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/doctor/patients/register')}
            className="btn-primary"
          >
            <UserPlus size={16} />
            New Patient
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertTriangle size={18} className="flex-shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchAnalytics(false)}
            className="ml-auto text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Strip — Overview Summary Metrics Only */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Registered Patients"
          value={analytics?.totalPatients}
          sub={analytics?.averageAge ? `Avg age: ${analytics.averageAge} yrs` : 'Database records'}
          icon={Users}
          iconBg="bg-blue-50"
          iconColor="text-[#2563EB]"
          loading={loading}
        />
        <StatCard
          label="Total Disease Predictions"
          value={analytics?.totalPredictions}
          sub={`${analytics?.diabetesPredictions ?? 0} Diabetes · ${analytics?.cvPredictions ?? 0} CV`}
          icon={Activity}
          iconBg="bg-[#F0FDFA]"
          iconColor="text-[#0D9488]"
          loading={loading}
        />
        <StatCard
          label="High-Risk Patients"
          value={analytics?.highRiskPatientsCount}
          sub={`${analytics?.diabetesHighRisk ?? 0} Diabetes · ${analytics?.cvHighRisk ?? 0} CV High`}
          icon={Heart}
          iconBg="bg-red-50"
          iconColor="text-[#DC2626]"
          loading={loading}
        />
        <StatCard
          label="Active Unread Alerts"
          value={analytics?.requireAttention}
          sub={`${analytics?.pendingFollowUps ?? 0} open follow-ups`}
          icon={AlertTriangle}
          iconBg="bg-amber-50"
          iconColor="text-[#D97706]"
          loading={loading}
        />
      </section>

      {/* Quick Navigation Shortcuts to Dedicated Pages */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { to: '/doctor/predictions/diabetes', icon: Activity, title: 'Diabetes Prediction', desc: 'Open screening form' },
          { to: '/doctor/predictions/cardiovascular', icon: Heart, title: 'Cardiovascular Prediction', desc: 'Open heart risk tool' },
          { to: '/doctor/analytics', icon: BarChart3, title: 'Clinical Analytics', desc: 'Trends, BMI & cohort charts' },
          { to: '/doctor/explainable-ai', icon: Brain, title: 'Explainable AI (SHAP)', desc: 'Inspect patient drivers' },
        ].map(({ to, icon: Icon, title, desc }) => (
          <Link
            key={to}
            to={to}
            className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#0D9488] p-4 flex items-center justify-between gap-3 transition-colors group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center flex-shrink-0">
                <Icon size={18} />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#0F172A] truncate group-hover:text-[#0F766E]">{title}</p>
                <p className="text-xs text-[#64748B] truncate">{desc}</p>
              </div>
            </div>
            <ArrowRight size={15} className="text-[#0D9488] flex-shrink-0" />
          </Link>
        ))}
      </section>

      {/* Recent Patient Registrations Preview */}
      <section className="medical-card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="section-title">Recent Registered Patients</h2>
            <p className="section-subtitle">Showing {recentPatients.length} of {patients.length} patient records</p>
          </div>
          <Link
            to="/doctor/patients"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-[#0F766E]"
          >
            View All Patients
            <ArrowRight size={15} />
          </Link>
        </div>

        {recentPatients.length === 0 ? (
          <p className="text-sm text-[#64748B] py-4">No patients registered yet.</p>
        ) : (
          <div className="overflow-x-auto scrollbar-thin rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  {['Patient', 'Age / Sex', 'Diabetes Risk', 'CV Risk', 'Registered', 'Actions'].map((h) => (
                    <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-[#64748B] uppercase tracking-wider whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {recentPatients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-3 py-2.5">
                      <Link to={`/doctor/patients/${encodeURIComponent(p.id)}`} className="font-semibold text-[#0F172A] hover:text-[#0D9488] leading-tight block">
                        {p.name}
                      </Link>
                      <p className="font-mono text-[11px] text-[#0D9488]">{p.id}</p>
                    </td>
                    <td className="px-3 py-2.5 text-[#475569] whitespace-nowrap text-xs">
                      {p.age}y · {p.gender}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap"><RiskBadge level={p.diabetesRisk} /></td>
                    <td className="px-3 py-2.5 whitespace-nowrap"><RiskBadge level={p.cvRisk} /></td>
                    <td className="px-3 py-2.5 text-[#64748B] text-xs whitespace-nowrap">{formatDateIN(p.created_at || p.date, p.date || '—')}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/doctor/reports?patientId=${encodeURIComponent(p.id)}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-[#0F172A] bg-slate-100 hover:bg-blue-50 hover:text-[#2563EB]"
                        >
                          <FileText size={12} /> Report
                        </Link>
                        <Link
                          to={`/doctor/predictions/diabetes?patientId=${encodeURIComponent(p.id)}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-white bg-[#0D9488] hover:bg-[#0F766E]"
                        >
                          <Activity size={12} /> Predict
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Predictions + Important Alerts Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="medical-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">Recent ML Predictions</h2>
              <p className="section-subtitle">Latest model screenings</p>
            </div>
            <Link to="/doctor/predictions" className="text-xs font-semibold text-[#0D9488] hover:underline flex items-center gap-1">
              Open Predictions <ArrowRight size={13} />
            </Link>
          </div>
          {recentPredictions.length === 0 ? (
            <p className="text-sm text-[#64748B]">No predictions executed yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recentPredictions.map((pr) => (
                <div key={pr.id} className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Link to={`/doctor/patients/${encodeURIComponent(pr.patient_id)}`} className="font-mono text-xs font-bold text-[#0D9488] hover:underline">
                      {pr.patient_id}
                    </Link>
                    <RiskBadge level={pr.risk_level} />
                  </div>
                  <p className="text-xs font-semibold text-[#0F172A] capitalize">
                    {pr.prediction_type} · {pr.probability}%
                  </p>
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <Clock size={11} />
                    {formatDateTimeIST(pr.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="medical-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title flex items-center gap-2">
                <Bell size={18} className="text-[#D97706]" />
                Priority Clinical Alerts
              </h2>
              <p className="section-subtitle">Unread clinical follow-ups</p>
            </div>
            <Link to="/doctor/alerts" className="text-xs font-semibold text-[#0D9488] hover:underline flex items-center gap-1">
              View All Alerts <ArrowRight size={13} />
            </Link>
          </div>
          {unreadAlerts.length === 0 ? (
            <p className="text-sm text-[#64748B]">No unread alerts right now.</p>
          ) : (
            <div className="space-y-2.5">
              {unreadAlerts.map((a) => (
                <Link
                  key={a.id}
                  to={`/doctor/patients/${encodeURIComponent(a.patient_id)}`}
                  className="block p-3 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-50 text-xs text-[#0F172A] space-y-0.5"
                >
                  <p className="font-bold text-[#D97706]">{a.patient_name || a.patient_id}</p>
                  <p className="text-[#334155] line-clamp-2">{a.message}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
