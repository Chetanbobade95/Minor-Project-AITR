import React, { useState, useEffect } from 'react'
import {
  BarChart3,
  TrendingUp,
  Users,
  Activity,
  Heart,
  PieChart,
  Filter,
  Calendar,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart as RechartsPie,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  ScatterChart,
  Scatter,
  ZAxis,
} from 'recharts'
import api from '../services/api'
import DemoBanner from '../components/DemoBanner'
import { useLanguage } from '../context/LanguageContext'

// ─── Colour Palette ──────────────────────────────────────────────────────────
const COLORS = {
  navy:    '#103B70',
  teal:    '#35B9D8',
  blue:    '#1557A6',
  red:     '#E65353',
  amber:   '#F0A83C',
  emerald: '#22A77A',
  slate:   '#71849A',
}

// ─── Static Data ─────────────────────────────────────────────────────────────
const screeningTrends = [
  { week: 'W1 Oct', totalScreened: 310, diabetesHighRisk: 65,  cvHighRisk: 52  },
  { week: 'W2 Oct', totalScreened: 390, diabetesHighRisk: 82,  cvHighRisk: 70  },
  { week: 'W3 Oct', totalScreened: 445, diabetesHighRisk: 101, cvHighRisk: 85  },
  { week: 'W4 Oct', totalScreened: 520, diabetesHighRisk: 118, cvHighRisk: 96  },
  { week: 'W1 Nov', totalScreened: 612, diabetesHighRisk: 140, cvHighRisk: 118 },
]

const diabetesDistribution = [
  { name: 'Low Risk',      value: 1420, color: COLORS.emerald },
  { name: 'Moderate Risk', value: 793,  color: COLORS.amber   },
  { name: 'High Risk',     value: 634,  color: COLORS.red      },
]

const cvDistribution = [
  { name: 'Low Risk',      value: 1580, color: COLORS.emerald },
  { name: 'Moderate Risk', value: 746,  color: COLORS.amber   },
  { name: 'High Risk',     value: 521,  color: COLORS.red      },
]

const ageWiseData = [
  { ageGroup: '20-30', diabetes: 8,  cardiovascular: 5  },
  { ageGroup: '30-40', diabetes: 14, cardiovascular: 10 },
  { ageGroup: '40-50', diabetes: 22, cardiovascular: 17 },
  { ageGroup: '50-60', diabetes: 34, cardiovascular: 28 },
  { ageGroup: '60-70', diabetes: 42, cardiovascular: 38 },
  { ageGroup: '70+',   diabetes: 51, cardiovascular: 46 },
]

const genderDiabetesData = [
  { gender: 'Male',   lowRisk: 48, moderateRisk: 30, highRisk: 22 },
  { gender: 'Female', lowRisk: 54, moderateRisk: 28, highRisk: 18 },
  { gender: 'Other',  lowRisk: 60, moderateRisk: 25, highRisk: 15 },
]

const genderCVData = [
  { gender: 'Male',   lowRisk: 42, moderateRisk: 32, highRisk: 26 },
  { gender: 'Female', lowRisk: 58, moderateRisk: 27, highRisk: 15 },
  { gender: 'Other',  lowRisk: 62, moderateRisk: 23, highRisk: 15 },
]

const comorbidityData = [
  { factor: 'Hypertension',       diabetes: 68, cardiovascular: 78 },
  { factor: 'High Cholesterol',   diabetes: 55, cardiovascular: 72 },
  { factor: 'Obesity',            diabetes: 72, cardiovascular: 58 },
  { factor: 'Smoking',            diabetes: 38, cardiovascular: 65 },
  { factor: 'Physical Inactivity',diabetes: 61, cardiovascular: 54 },
  { factor: 'Family History',     diabetes: 74, cardiovascular: 62 },
]

// Build a 7×4 heatmap grid (days × weeks)
const DAYS   = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const WEEKS  = ['W1 Oct', 'W2 Oct', 'W3 Oct', 'W4 Oct']
const heatmapData = WEEKS.map((week, wi) =>
  DAYS.map((day, di) => {
    const base = [310, 390, 445, 520][wi]
    const seed = (wi * 7 + di * 3 + di + wi) % 7
    return {
      week,
      day,
      value: Math.max(10, Math.round((base / 7) * (0.6 + (seed / 7) * 0.9))),
    }
  })
)

const DATE_RANGES = ['Last 7 Days', 'Last 30 Days', 'Last 3 Months', 'All Time']

const TOTAL_PIE = (data) => data.reduce((s, d) => s + d.value, 0)

// ─── Custom Tooltip ───────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white/95 backdrop-blur-md border border-[#D8EBFF] rounded-2xl p-3 shadow-glass text-sm">
      {label && <p className="text-[#103B70] font-semibold mb-1">{label}</p>}
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color || entry.fill }} className="font-medium">
          {entry.name}: <span className="text-[#18324D] font-bold">{entry.value}</span>
        </p>
      ))}
    </div>
  )
}

// ─── Pie Custom Label ─────────────────────────────────────────────────────────
const renderPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
  const RADIAN = Math.PI / 180
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5
  const x = cx + radius * Math.cos(-midAngle * RADIAN)
  const y = cy + radius * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={600}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  )
}

// ─── Heatmap Cell colour ──────────────────────────────────────────────────────
function heatColor(value, max) {
  const ratio = value / max
  if (ratio < 0.2)  return '#dbeafe'   // lightest blue
  if (ratio < 0.4)  return '#93c5fd'
  if (ratio < 0.6)  return '#3b82f6'
  if (ratio < 0.8)  return '#1d4ed8'
  return '#1e3a5f'                      // dark navy
}

// ═════════════════════════════════════════════════════════════════════════════
export default function ClinicalAnalytics() {
  const { t, trTerm, isHindi } = useLanguage()
  const [dateRange, setDateRange]     = useState('All Time')
  const [analyticsData, setAnalytics] = useState(null)
  const [loading, setLoading]         = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.getAnalytics?.()
        setAnalytics(data)
      } catch {
        // Demo mode — static data drives the charts
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [dateRange])

  const heatMax = Math.max(...heatmapData.flat().map((c) => c.value))

  return (
    <div className="space-y-6 pb-8 animate-fade-in">
      <div className="space-y-6">

        {/* ── PAGE HEADER ───────────────────────────────────────────────── */}
        <div className="glass-panel p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#103B70] flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-[#EAF4FF] text-[#1557A6] flex items-center justify-center border border-[#D8EBFF]">
                <BarChart3 className="w-5 h-5" />
              </span>
              {t('analytics.title')}
            </h1>
            <p className="mt-1 text-[#71849A] text-sm">
              {t('analytics.subtitle')}
            </p>
          </div>

          {/* Date Range Filter */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#EAF4FF]/80 border border-[#D8EBFF] rounded-full p-1">
            <Calendar className="w-4 h-4 text-[#1557A6] ml-2.5" />
            {DATE_RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setDateRange(r)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  dateRange === r
                    ? 'bg-[#1557A6] text-white shadow-sm'
                    : 'text-[#71849A] hover:text-[#103B70] hover:bg-white/80'
                }`}
              >
                {trTerm(r)}
              </button>
            ))}
          </div>
        </div>

        {/* ── DEMO BANNER ───────────────────────────────────────────────── */}
        <DemoBanner />

        {/* ── KPI STRIP ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: <Users className="w-5 h-5" />,
              label: isHindi ? 'कुल जांच की गई' : 'Total Screened',
              value: '2,847',
              sub: isHindi ? '+12.4% इस अवधि में' : '+12.4% this period',
              iconCls: 'text-[#1557A6] bg-[#EAF4FF]',
              valCls: 'text-[#103B70]',
            },
            {
              icon: <Activity className="w-5 h-5" />,
              label: isHindi ? 'मधुमेह प्रसार' : 'Diabetes Prevalence',
              value: '22.3%',
              sub: isHindi ? 'उच्च जोखिम अनुपात' : 'High-risk ratio',
              iconCls: 'text-[#E65353] bg-[#E65353]/10',
              valCls: 'text-[#E65353]',
            },
            {
              icon: <Heart className="w-5 h-5" />,
              label: isHindi ? 'हृदय रोग दर' : 'CV Risk Rate',
              value: '18.3%',
              sub: isHindi ? 'उच्च जोखिम अनुपात' : 'High-risk ratio',
              iconCls: 'text-[#F0A83C] bg-[#F0A83C]/10',
              valCls: 'text-[#b57310]',
            },
            {
              icon: <TrendingUp className="w-5 h-5" />,
              label: isHindi ? 'औसत मरीज आयु' : 'Avg Patient Age',
              value: `51.4 ${t('common.years')}`,
              sub: isHindi ? 'सभी जांचों का औसत' : 'Across all screenings',
              iconCls: 'text-[#22A77A] bg-[#22A77A]/10',
              valCls: 'text-[#22A77A]',
            },
          ].map(({ icon, label, value, sub, iconCls, valCls }) => (
            <div key={label} className="glass-panel p-5 hover:shadow-hover">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#71849A]">{label}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconCls}`}>{icon}</div>
              </div>
              <p className={`text-3xl font-bold ${valCls}`}>{value}</p>
              <p className="text-xs text-[#71849A] mt-1">{sub}</p>
            </div>
          ))}
        </div>

        {/* ── SCREENING TRENDS AREA CHART ───────────────────────────────── */}
        <div className="glass-panel p-6">
          <h2 className="text-lg font-semibold text-[#103B70] mb-1">
            {isHindi ? 'साप्ताहिक स्क्रीनिंग संख्या व जोखिम रुझान' : 'Weekly Screening Volume & Risk Trends'}
          </h2>
          <p className="text-xs text-[#71849A] mb-5">{isHindi ? 'सप्ताह के अनुसार कुल जांचे गए मरीज और उच्च जोखिम मामले' : 'Total patients screened and high-risk flag distribution by week'}</p>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={screeningTrends} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={COLORS.blue} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={COLORS.blue} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gDiabetes" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={COLORS.red} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={COLORS.red} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gCV" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={COLORS.amber} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={COLORS.amber} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#D8EBFF" />
              <XAxis dataKey="week" tick={{ fill: '#71849A', fontSize: 12 }} axisLine={{ stroke: '#D8EBFF' }} />
              <YAxis tick={{ fill: '#71849A', fontSize: 12 }} axisLine={{ stroke: '#D8EBFF' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ paddingTop: 12, fontSize: 12, color: '#18324D' }} />
              <Area type="monotone" dataKey="totalScreened" name={isHindi ? 'कुल जांच' : 'Total Screened'} stroke={COLORS.blue} strokeWidth={2.5} fill="url(#gTotal)" />
              <Area type="monotone" dataKey="diabetesHighRisk" name={t('analytics.diabetesHigh')} stroke={COLORS.red} strokeWidth={2.5} fill="url(#gDiabetes)" />
              <Area type="monotone" dataKey="cvHighRisk" name={t('analytics.cvHigh')} stroke={COLORS.amber} strokeWidth={2.5} fill="url(#gCV)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* ── PIE CHARTS ROW ────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { title: isHindi ? 'मधुमेह जोखिम वितरण' : 'Diabetes Risk Distribution', data: diabetesDistribution },
            { title: isHindi ? 'हृदय रोग जोखिम वितरण' : 'Cardiovascular Risk Distribution', data: cvDistribution },
          ].map(({ title, data }) => {
            const total = TOTAL_PIE(data)
            return (
              <div key={title} className="glass-panel p-6">
                <h2 className="text-lg font-semibold text-[#103B70] mb-1">{title}</h2>
                <p className="text-xs text-[#71849A] mb-4">n = {total.toLocaleString()} {isHindi ? 'मरीज' : 'patients'}</p>
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <ResponsiveContainer width="100%" height={220}>
                    <RechartsPie>
                      <Pie data={data} cx="50%" cy="50%" outerRadius={90} dataKey="value" labelLine={false} label={renderPieLabel}>
                        {data.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} formatter={(v) => [v.toLocaleString(), '']} />
                    </RechartsPie>
                  </ResponsiveContainer>

                  {/* Legend */}
                  <div className="flex flex-col gap-3 min-w-[160px]">
                    {data.map((d) => (
                      <div key={d.name} className="flex items-center gap-3">
                        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: d.color }} />
                        <div>
                          <p className="text-sm font-medium text-[#18324D]">{trTerm(d.name)}</p>
                          <p className="text-xs text-[#71849A]">
                            {d.value.toLocaleString()} &nbsp;
                            <span className="font-semibold">({((d.value / total) * 100).toFixed(1)}%)</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* ── AGE-WISE GROUPED BAR CHART ────────────────────────────────── */}
        <div className="glass-panel p-6">
          <h2 className="text-lg font-semibold text-[#103B70] mb-1">{t('analytics.ageAnalysis')}</h2>
          <p className="text-xs text-[#71849A] mb-5">{isHindi ? 'आयु समूह के अनुसार मधुमेह व हृदय रोग उच्च जोखिम (%)' : 'High-risk percentage (%) by age group for Diabetes and Cardiovascular conditions'}</p>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={ageWiseData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#D8EBFF" />
              <XAxis dataKey="ageGroup" tick={{ fill: '#71849A', fontSize: 12 }} axisLine={{ stroke: '#D8EBFF' }} />
              <YAxis tickFormatter={(v) => `${v}%`} tick={{ fill: '#71849A', fontSize: 12 }} axisLine={{ stroke: '#D8EBFF' }} />
              <Tooltip content={<CustomTooltip />} formatter={(v) => [`${v}%`]} />
              <Legend wrapperStyle={{ paddingTop: 12, fontSize: 12, color: '#18324D' }} />
              <Bar dataKey="diabetes" name={`${trTerm('Diabetes')} %`} fill={COLORS.blue} radius={[6, 6, 0, 0]} />
              <Bar dataKey="cardiovascular" name={`${trTerm('Cardiovascular')} %`} fill={COLORS.red} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* ── GENDER ANALYSIS ROW ───────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { title: isHindi ? 'लिंग के अनुसार मधुमेह जोखिम' : 'Gender-wise Diabetes Risk', data: genderDiabetesData },
            { title: isHindi ? 'लिंग के अनुसार हृदय रोग जोखिम' : 'Gender-wise CV Risk', data: genderCVData },
          ].map(({ title, data }) => (
            <div key={title} className="glass-panel p-6">
              <h2 className="text-lg font-semibold text-[#103B70] mb-1">{title}</h2>
              <p className="text-xs text-[#71849A] mb-4">{isHindi ? 'लिंग के अनुसार जोखिम विभाजन (%)' : 'Risk breakdown by gender (%)'}</p>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={data} margin={{ top: 5, right: 15, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D8EBFF" />
                  <XAxis dataKey="gender" tick={{ fill: '#71849A', fontSize: 12 }} axisLine={{ stroke: '#D8EBFF' }} />
                  <YAxis tickFormatter={(v) => `${v}%`} tick={{ fill: '#71849A', fontSize: 12 }} axisLine={{ stroke: '#D8EBFF' }} />
                  <Tooltip content={<CustomTooltip />} formatter={(v) => [`${v}%`]} />
                  <Legend wrapperStyle={{ paddingTop: 10, fontSize: 11, color: '#18324D' }} />
                  <Bar dataKey="lowRisk" name={t('common.lowRisk')} stackId="a" fill={COLORS.emerald} />
                  <Bar dataKey="moderateRisk" name={isHindi ? 'मध्यम जोखिम' : 'Moderate Risk'} stackId="a" fill={COLORS.amber} />
                  <Bar dataKey="highRisk" name={t('common.highRisk')} stackId="a" fill={COLORS.red} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ))}
        </div>

        {/* ── COMORBIDITY RADAR CHART ───────────────────────────────────── */}
        <div className="glass-panel p-6">
          <h2 className="text-lg font-semibold text-[#103B70] mb-1">{isHindi ? 'सह-रुग्णता विश्लेषण (Comorbidity Analysis)' : 'Comorbidity Analysis'}</h2>
          <p className="text-xs text-[#71849A] mb-5">
            {isHindi ? 'मधुमेह बनाम हृदय रोग के उच्च-जोखिम मरीजों में सह-मौजूदा कारकों का प्रतिशत (%)' : 'Prevalence of co-occurring risk factors among Diabetes vs. Cardiovascular high-risk patients (%)'}
          </p>
          <ResponsiveContainer width="100%" height={340}>
            <RadarChart data={comorbidityData} outerRadius="75%">
              <PolarGrid stroke="#D8EBFF" />
              <PolarAngleAxis dataKey="factor" tick={{ fill: '#18324D', fontSize: 11 }} />
              <Radar name={isHindi ? 'मधुमेह मरीज' : 'Diabetes Patients'} dataKey="diabetes" stroke={COLORS.blue} fill={COLORS.blue} fillOpacity={0.25} strokeWidth={2} />
              <Radar name={isHindi ? 'हृदय रोग मरीज' : 'CV Patients'} dataKey="cardiovascular" stroke={COLORS.red} fill={COLORS.red} fillOpacity={0.2} strokeWidth={2} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#18324D' }} />
              <Tooltip content={<CustomTooltip />} formatter={(v) => [`${v}%`]} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* ── SCREENING HEATMAP ─────────────────────────────────────────── */}
        <div className="glass-panel p-6">
          <h2 className="text-lg font-semibold text-[#103B70] mb-1">{isHindi ? 'स्क्रीनिंग गतिविधि हीटमैप' : 'Screening Activity Heatmap'}</h2>
          <p className="text-xs text-[#71849A] mb-6">{isHindi ? 'दैनिक स्क्रीनिंग संख्या — गहरा रंग = अधिक जांच' : 'Daily screening volume across October — darker = more screenings'}</p>

          <div className="overflow-x-auto">
            <div className="grid gap-2 w-fit mx-auto" style={{ gridTemplateColumns: `80px repeat(${DAYS.length}, 1fr)` }}>
              <div />
              {DAYS.map((d) => (
                <div key={d} className="text-center text-xs font-semibold text-[#71849A]">
                  {trTerm(d)}
                </div>
              ))}

              {heatmapData.map((weekRow, wi) => (
                <React.Fragment key={wi}>
                  <div className="flex items-center text-xs text-[#71849A] font-medium pr-2">
                    {weekRow[0].week}
                  </div>

                  {weekRow.map((cell, di) => (
                    <div
                      key={di}
                      title={`${cell.week} ${cell.day}: ${cell.value}`}
                      style={{ background: heatColor(cell.value, heatMax) }}
                      className="relative h-12 rounded-xl cursor-pointer transition-transform hover:scale-105 flex items-center justify-center group"
                    >
                      <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-[#103B70] text-white text-[10px] font-semibold px-2 py-1 rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                        {cell.value}
                      </span>
                      <span className="text-[11px] font-bold" style={{ color: cell.value / heatMax > 0.5 ? '#fff' : '#103B70' }}>
                        {cell.value}
                      </span>
                    </div>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 mt-6 justify-end">
            <span className="text-xs text-[#71849A]">{isHindi ? 'कम' : 'Fewer'}</span>
            {['#EAF4FF', '#D8EBFF', '#35B9D8', '#1557A6', '#103B70'].map((c) => (
              <div key={c} className="w-6 h-4 rounded" style={{ background: c }} />
            ))}
            <span className="text-xs text-[#71849A]">{isHindi ? 'अधिक' : 'More'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
