import React, { useState, useEffect, useCallback } from 'react'
import {
  BarChart3,
  Users,
  Activity,
  Heart,
  TrendingUp,
  Download,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart as RechartsPie,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import api from '../services/api'
import DemoBanner from '../components/DemoBanner'

const COLORS = {
  navy: '#1e3a5f',
  teal: '#0d9488',
  blue: '#2563eb',
  red: '#dc2626',
  amber: '#d97706',
  emerald: '#059669',
}

const EmptyPanel = ({ text }) => (
  <div className="h-56 flex items-center justify-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 px-4 text-center">
    {text}
  </div>
)

export default function ClinicalAnalytics() {
  const [dateRange, setDateRange] = useState('all')
  const [disease, setDisease] = useState('all')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadAnalytics = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getAnalytics({ date_range: dateRange, disease })
      setData(res)
    } catch (err) {
      setError(err.message || 'Failed to load analytics.')
    } finally {
      setLoading(false)
    }
  }, [dateRange, disease])

  useEffect(() => {
    loadAnalytics()
  }, [loadAnalytics])

  const diabPie = [
    { name: 'Low Risk', value: data?.riskDistribution?.[0]?.diabetes || 0, color: COLORS.emerald },
    { name: 'Moderate Risk', value: data?.riskDistribution?.[1]?.diabetes || 0, color: COLORS.amber },
    { name: 'High Risk', value: data?.riskDistribution?.[2]?.diabetes || 0, color: COLORS.red },
  ]
  const cvPie = [
    { name: 'Low Risk', value: data?.riskDistribution?.[0]?.cardiovascular || 0, color: COLORS.emerald },
    { name: 'Moderate Risk', value: data?.riskDistribution?.[1]?.cardiovascular || 0, color: COLORS.amber },
    { name: 'High Risk', value: data?.riskDistribution?.[2]?.cardiovascular || 0, color: COLORS.red },
  ]
  const totalDiab = diabPie.reduce((s, d) => s + d.value, 0)
  const totalCv = cvPie.reduce((s, d) => s + d.value, 0)

  return (
    <div className="space-y-6 pb-10">
      <DemoBanner />

      <div className="page-header flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-teal-600" />
            Clinical Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Live SQLite population metrics, risk stratification, age/BMI profiles, and clinical parameter summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label="Date range filter"
            className="medical-select w-auto text-xs"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>

          <select
            value={disease}
            onChange={(e) => setDisease(e.target.value)}
            aria-label="Disease filter"
            className="medical-select w-auto text-xs"
          >
            <option value="all">All Diseases</option>
            <option value="diabetes">Diabetes Only</option>
            <option value="cardiovascular">Cardiovascular Only</option>
          </select>

          <button type="button" onClick={loadAnalytics} className="btn-outline text-xs">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => api.exportPredictionsCsv().catch((e) => setError(e.message))}
            className="btn-primary text-xs"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Users, label: 'Patients (Filtered)', value: data?.totalPatients ?? '—', sub: `All-time: ${data?.totalPatientsAllTime ?? 0}` },
          { icon: Activity, label: 'Total Predictions', value: data?.totalPredictions ?? '—', sub: `Avg Glucose: ${data?.clinicalSummary?.avgGlucose ?? 'N/A'} mg/dL` },
          { icon: Heart, label: 'High-Risk Patients', value: data?.highRiskPatientsCount ?? '—', sub: `Avg Sys BP: ${data?.clinicalSummary?.avgSystolicBp ?? 'N/A'} mmHg` },
          { icon: TrendingUp, label: 'Avg Patient Age / BMI', value: data?.averageAge ? `${data.averageAge}y` : '—', sub: `Avg BMI: ${data?.averageBmi ?? 'N/A'} kg/m²` },
        ].map(({ icon: Icon, label, value, sub }) => (
          <div key={label} className="medical-card p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              <Icon size={15} className="text-teal-600" />
              {label}
            </div>
            <p className="text-2xl font-extrabold text-[#1e3a5f]">{value}</p>
            <p className="text-xs text-slate-400 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Trends */}
      <div className="medical-card">
        <h2 className="section-title">Disease Prediction Trends</h2>
        <p className="section-subtitle mb-4">Saved predictions over time grouped by date</p>
        {loading ? (
          <div className="h-64 bg-slate-50 rounded-xl animate-pulse" />
        ) : !data?.predictionTrends?.length ? (
          <EmptyPanel text="No prediction trend data available for the selected filter." />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data.predictionTrends} margin={{ top: 10, right: 20, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="screened" name="Total Predictions" stroke={COLORS.blue} fill="#dbeafe" strokeWidth={2} />
              <Area type="monotone" dataKey="diabetesHigh" name="Diabetes High Risk" stroke={COLORS.red} fill="#fee2e2" strokeWidth={2} />
              <Area type="monotone" dataKey="cvHigh" name="CV High Risk" stroke={COLORS.amber} fill="#fef3c7" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Risk Pie Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[
          { title: 'Diabetes Risk Distribution', pie: diabPie, total: totalDiab },
          { title: 'Cardiovascular Risk Distribution', pie: cvPie, total: totalCv },
        ].map(({ title, pie, total }) => (
          <div key={title} className="medical-card">
            <h2 className="section-title">{title}</h2>
            <p className="section-subtitle mb-4">n = {total} predictions</p>
            {total === 0 ? (
              <EmptyPanel text="No predictions recorded for this disease yet." />
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <ResponsiveContainer width="100%" height={220}>
                  <RechartsPie>
                    <Pie data={pie} cx="50%" cy="50%" outerRadius={85} dataKey="value">
                      {pie.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </RechartsPie>
                </ResponsiveContainer>
                <div className="space-y-2.5 min-w-[160px]">
                  {pie.map((d) => (
                    <div key={d.name} className="flex items-center gap-2.5 text-xs">
                      <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: d.color }} />
                      <span className="font-medium text-slate-700">{d.name}:</span>
                      <span className="font-bold text-slate-900">
                        {d.value} ({total ? ((d.value / total) * 100).toFixed(0) : 0}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Age & Gender Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="medical-card">
          <h2 className="section-title">Patient Age Distribution</h2>
          <p className="section-subtitle mb-4">Registered patients and high-risk flags per age bracket</p>
          {!data?.totalPatients ? (
            <EmptyPanel text="No patients in selected range." />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data.ageDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="ageGroup" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="patients" name="Patients" fill={COLORS.navy} radius={[4, 4, 0, 0]} />
                <Bar dataKey="diabetesHigh" name="Diabetes High" fill={COLORS.red} radius={[4, 4, 0, 0]} />
                <Bar dataKey="cvHigh" name="CV High" fill={COLORS.amber} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="medical-card">
          <h2 className="section-title">Gender Cohort Summary</h2>
          <p className="section-subtitle mb-4">Patient counts and high-risk predictions by gender</p>
          {!data?.genderDistribution?.length ? (
            <EmptyPanel text="No gender breakdown available." />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data.genderDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="gender" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="patients" name="Patients" fill={COLORS.teal} radius={[4, 4, 0, 0]} />
                <Bar dataKey="diabetesHigh" name="Diabetes High" fill={COLORS.red} radius={[4, 4, 0, 0]} />
                <Bar dataKey="cvHigh" name="CV High" fill={COLORS.blue} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  )
}
