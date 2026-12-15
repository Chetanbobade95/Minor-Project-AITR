import React, { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts'
import {
  Users, Activity, Heart, AlertTriangle,
  UserPlus, FileText, TrendingUp, RefreshCw,
  ArrowRight, ChevronUp,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import DemoBanner from '../components/DemoBanner'
import RiskBadge from '../components/RiskBadge'
import PatientDashboard from './PatientDashboard'
import api from '../services/api'

// ─── Custom Tooltip ───────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-xs">
      <p className="font-semibold text-slate-700 mb-1.5">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2 py-0.5">
          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: p.color }} />
          <span className="text-slate-600">{p.name}:</span>
          <span className="font-semibold text-slate-800">{p.value}</span>
        </div>
      ))}
    </div>
  )
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
const StatCard = ({ label, value, icon: Icon, iconBg, iconColor, trend, loading }) => (
  <div className="stat-card animate-fade-in">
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
          <p className="text-2xl font-bold text-[#1e3a5f] leading-none">
            {value?.toLocaleString() ?? '—'}
          </p>
          <p className="text-xs font-medium text-slate-500 mt-1">{label}</p>
          {trend && (
            <div className="flex items-center gap-1 mt-1.5">
              <ChevronUp size={12} className="text-emerald-500" />
              <span className="text-xs text-emerald-600 font-medium">{trend}</span>
            </div>
          )}
        </>
      )}
    </div>
  </div>
)

// ─── Section Header ───────────────────────────────────────────────────────────
const SectionHeader = ({ title, subtitle }) => (
  <div className="mb-4">
    <h2 className="section-title">{title}</h2>
    {subtitle && <p className="section-subtitle">{subtitle}</p>}
  </div>
)

// ─── Chart skeleton ───────────────────────────────────────────────────────────
const ChartSkeleton = () => (
  <div className="flex flex-col gap-3 p-2 animate-pulse">
    <div className="h-4 w-40 bg-slate-100 rounded" />
    <div className="h-52 bg-slate-50 rounded-xl" />
  </div>
)

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const navigate = useNavigate()
  const { patients, user } = useApp()
  const { t, td, trTerm, isHindi, lang } = useLanguage()

  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const todayStr = new Date().toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })

  const fetchAnalytics = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true)
      else setLoading(true)
      setError(null)
      const data = await api.getAnalytics()
      setAnalytics(data)
    } catch (err) {
      setError(err.message || 'Failed to load analytics data.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (user?.role === 'patient') {
      setLoading(false)
      return
    }
    fetchAnalytics()
  }, [user?.role])

  if (user?.role === 'patient') {
    return <PatientDashboard />
  }

  const recentPatients = patients.slice(0, 6)

  // ─── render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 px-4 md:px-6 py-6 animate-fade-in">

      {/* Demo Banner */}
      <DemoBanner />

      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <span className="w-1 h-7 bg-teal-500 rounded-full" />
            {isHindi ? 'क्लिनिकल डैशबोर्ड' : 'Clinical Dashboard'}
          </h1>
          <p className="text-sm text-slate-500 mt-1 ml-3">{todayStr}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="btn-outline"
            title={t('common.refresh')}
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? (isHindi ? 'रीफ़्रेश हो रहा है...' : 'Refreshing…') : t('common.refresh')}
          </button>
          <button
            onClick={() => navigate('/app/patients/register')}
            className="btn-primary"
          >
            <UserPlus size={16} />
            {isHindi ? 'नया मरीज' : 'New Patient'}
          </button>
        </div>
      </div>

      {/* ── Error banner ─────────────────────────────────────────────────────── */}
      {error && (
        <div className="mb-5 flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertTriangle size={18} className="flex-shrink-0" />
          <span><strong>{isHindi ? 'त्रुटि:' : 'Error:'}</strong> {td(error)}</span>
          <button
            onClick={() => fetchAnalytics()}
            className="ml-auto text-xs underline hover:no-underline"
          >
            {isHindi ? 'पुनः प्रयास करें' : 'Retry'}
          </button>
        </div>
      )}

      {/* ── Stat Cards ───────────────────────────────────────────────────────── */}
      <section className="mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label={t('analytics.totalPatients')}
            value={analytics?.totalPatients}
            icon={Users}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
            trend={isHindi ? 'सक्रिय रिकॉर्ड' : 'Active cohort'}
            loading={loading}
          />
          <StatCard
            label={t('analytics.diabetesHigh')}
            value={analytics?.diabetesHighRisk}
            icon={Activity}
            iconBg="bg-red-50"
            iconColor="text-red-500"
            trend={isHindi ? 'मधुमेह उच्च जोखिम' : 'Diabetes alerts'}
            loading={loading}
          />
          <StatCard
            label={t('analytics.cvHigh')}
            value={analytics?.cvHighRisk}
            icon={Heart}
            iconBg="bg-red-50"
            iconColor="text-red-500"
            trend={isHindi ? 'हृदय रोग उच्च जोखिम' : 'CV alerts'}
            loading={loading}
          />
          <StatCard
            label={t('analytics.unreadAlerts')}
            value={analytics?.requireAttention}
            icon={AlertTriangle}
            iconBg="bg-orange-50"
            iconColor="text-orange-500"
            trend={isHindi ? 'तत्काल समीक्षा' : 'Follow-up needed'}
            loading={loading}
          />
        </div>
      </section>

      {/* ── Charts Row 1 ─────────────────────────────────────────────────────── */}
      <section className="mb-8">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

          {/* Weekly Screening Trends */}
          <div className="medical-card">
            <SectionHeader
              title={isHindi ? 'साप्ताहिक स्क्रीनिंग रुझान' : 'Weekly Screening Trends'}
              subtitle={isHindi ? 'सप्ताह के अनुसार मरीज जांच व जोखिम मामले' : 'Patient screenings and risk detections by week'}
            />
            {loading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={analytics?.weeklyTrend ?? []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradScreened" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradDiabetes" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradCV" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                  <Area type="monotone" dataKey="screened"     name={isHindi ? 'कुल जांच' : 'Screened'}        stroke="#3b82f6" strokeWidth={2} fill="url(#gradScreened)" dot={false} activeDot={{ r: 4 }} />
                  <Area type="monotone" dataKey="diabetesHigh" name={isHindi ? 'मधुमेह उच्च' : 'Diabetes High'} stroke="#ef4444" strokeWidth={2} fill="url(#gradDiabetes)" dot={false} activeDot={{ r: 4 }} />
                  <Area type="monotone" dataKey="cvHigh"       name={isHindi ? 'हृदय उच्च' : 'CV High'}         stroke="#f97316" strokeWidth={2} fill="url(#gradCV)"       dot={false} activeDot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Risk Distribution */}
          <div className="medical-card">
            <SectionHeader
              title={t('analytics.riskDist')}
              subtitle={isHindi ? 'प्रत्येक बीमारी के जोखिम स्तर के अनुसार मरीज संख्या' : 'Patient count by risk level for each condition'}
            />
            {loading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={analytics?.riskDistribution ?? []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                  <Bar dataKey="diabetes"       name={trTerm('Diabetes')}       fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="cardiovascular" name={trTerm('Cardiovascular')} fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* ── Charts Row 2 ─────────────────────────────────────────────────────── */}
      <section className="mb-8">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

          {/* Age-wise Risk Analysis */}
          <div className="medical-card">
            <SectionHeader
              title={t('analytics.ageAnalysis')}
              subtitle={isHindi ? 'आयु समूह के अनुसार जोखिम प्रतिशत' : 'Risk percentage by age group'}
            />
            {loading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={analytics?.ageRisk ?? []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="age" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                  <Line type="monotone" dataKey="diabetes"       name={`${trTerm('Diabetes')} %`}       stroke="#ef4444" strokeWidth={2.5} dot={{ r: 4, fill: '#ef4444' }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="cardiovascular" name={`${trTerm('Cardiovascular')} %`} stroke="#f97316" strokeWidth={2.5} dot={{ r: 4, fill: '#f97316' }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Gender Risk Distribution */}
          <div className="medical-card">
            <SectionHeader
              title={t('analytics.genderAnalysis')}
              subtitle={isHindi ? 'लिंग के अनुसार तुलनात्मक जोखिम दर' : 'Comparative risk rates by gender'}
            />
            {loading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={analytics?.genderRisk ?? []}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} unit="%" domain={[0, 80]} />
                  <YAxis dataKey="gender" type="category" tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} axisLine={false} tickLine={false} width={55} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                  <Bar dataKey="diabetes"       name={`${trTerm('Diabetes')} %`}       fill="#3b82f6" radius={[0, 4, 4, 0]} maxBarSize={28} />
                  <Bar dataKey="cardiovascular" name={`${trTerm('Cardiovascular')} %`} fill="#0d9488" radius={[0, 4, 4, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* ── Recent Patient Assessments ───────────────────────────────────────── */}
      <section>
        <div className="medical-card">
          <div className="flex items-center justify-between mb-5">
            <SectionHeader
              title={isHindi ? 'हाल के मरीज आकलन' : 'Recent Patient Assessments'}
              subtitle={isHindi ? `नवीनतम ${recentPatients.length} जांच दिखाई जा रही हैं` : `Showing ${recentPatients.length} most recent screenings`}
            />
            <Link
              to="/app/patients/register"
              className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-teal-600 hover:text-teal-700 transition-colors"
            >
              <TrendingUp size={15} />
              {isHindi ? 'नया आकलन' : 'New Assessment'}
            </Link>
          </div>

          <div className="overflow-x-auto scrollbar-thin rounded-xl border border-slate-100">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {[
                    t('reports.patientId'),
                    t('reports.name'),
                    t('alerts.ageCol'),
                    t('cardio.gender'),
                    t('alerts.diabCol'),
                    t('alerts.cvCol'),
                    t('appointments.date'),
                    t('alerts.actionCol'),
                  ].map(h => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {recentPatients.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                      {isAuthenticated ? (
                        isHindi ? 'इस खाते से जुड़े कोई मरीज आकलन अभी नहीं हैं।' : 'No patient assessments linked to this account yet.'
                      ) : (
                        <span>
                          {isHindi ? 'मरीज रिकॉर्ड सुरक्षित हैं। अपने आकलन देखने के लिए ' : 'Patient records are protected. '}
                          <Link to="/login" className="text-teal-600 font-semibold hover:underline">{t('common.signIn')}</Link>
                          {isHindi ? ' या ' : ' or '}
                          <Link to="/register" className="text-teal-600 font-semibold hover:underline">{t('common.createAccount')}</Link>
                          {isHindi ? ' चुनें।' : ' to view your personal assessments.'}
                        </span>
                      )}
                    </td>
                  </tr>
                ) : (
                recentPatients.map((p, idx) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/70 transition-colors group"
                    style={{ animationDelay: `${idx * 60}ms` }}
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#1e3a5f] whitespace-nowrap">
                      {p.id}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800 whitespace-nowrap">
                      {p.name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                      {p.age}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                        p.gender === 'Male'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-pink-50 text-pink-700'
                      }`}>
                        {trTerm(p.gender)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <RiskBadge level={p.diabetesRisk} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <RiskBadge level={p.cvRisk} />
                    </td>
                    <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                      {new Date(p.date).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
                        day: '2-digit', month: 'short', year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Link
                          to="/app/reports"
                          title={isHindi ? 'रिपोर्ट देखें' : 'View Report'}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 transition-all"
                        >
                          <FileText size={13} />
                          {isHindi ? 'रिपोर्ट' : 'Report'}
                        </Link>
                        <Link
                          to="/app/predict/diabetes"
                          title={isHindi ? 'आकलन चलाएं' : 'Run Prediction'}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white bg-[#1e3a5f] hover:bg-teal-600 transition-all"
                        >
                          <Activity size={13} />
                          {isHindi ? 'आकलन' : 'Predict'}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-400">
              {patients.length > 6
                ? (isHindi ? `${patients.length - 6} और मरीज दिखाए नहीं गए` : `${patients.length - 6} more patients not shown`)
                : (isHindi ? `सभी ${patients.length} मरीज दिखाए गए हैं` : `All ${patients.length} patients shown`)}
            </p>
            <Link
              to="/app/analytics"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:text-teal-700 transition-colors group"
            >
              {isHindi ? 'सभी मरीज देखें' : 'View All Patients'}
              <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
