import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity, HeartPulse, FileText, MapPin, CalendarClock, Brain, FileScan, Sliders, Layers,
  AlertCircle, ShieldCheck, ArrowRight, History, User, CheckCircle2,
} from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'

export default function PatientDashboard() {
  const { user, patients, unreadAlertCount } = useApp()
  const { t, trTerm } = useLanguage()
  const profile = user?.patient_profile || patients?.[0] || null

  const [history, setHistory] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [histRes, apptRes, repRes] = await Promise.all([
          api.getHistory().catch(() => null),
          api.getAppointments().catch(() => []),
          api.listMedicalReports().catch(() => []),
        ])
        if (!active) return
        setHistory(histRes)
        setAppointments(Array.isArray(apptRes) ? apptRes : [])
        setReports(Array.isArray(repRes) ? repRes : [])
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [profile?.id])

  const predictions = history?.predictions || []
  const missingFields = (profile?.missing_fields || []).map((f) => trTerm(f))
  const upcomingAppts = appointments.filter((a) => ['booked', 'confirmed', 'rescheduled'].includes(a.status))

  const trendData = [...predictions]
    .reverse()
    .map((p, idx) => ({
      step: p.created_at ? p.created_at.slice(5, 10) : `#${idx + 1}`,
      diabetes: p.prediction_type === 'diabetes' ? p.probability : null,
      cardiovascular: p.prediction_type === 'cardiovascular' ? p.probability : null,
    }))

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0f1f38] via-[#173052] to-[#1e3a5f] rounded-2xl p-6 text-white shadow-medical">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-300 mb-1">
              <ShieldCheck className="w-4 h-4" /> {t('patientDash.portalBadge')}
            </div>
            <h1 className="text-2xl font-bold">
              {t('patientDash.welcome', { name: profile?.name || user?.full_name || trTerm('patient') })}
            </h1>
            <p className="text-xs text-slate-300 mt-1">{t('patientDash.subtitle')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-teal-200">{t('patientDash.permanentId')}</div>
              <div className="text-lg font-mono font-bold text-white">{profile?.id || '—'}</div>
            </div>
            <Link
              to="/app/assess/unified"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-xs transition-colors"
            >
              <Layers className="w-4 h-4" /> {t('patientDash.unifiedBtn')}
            </Link>
            <Link
              to="/app/profile"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors"
            >
              <User className="w-4 h-4" /> {t('patientDash.profileBtn')}
            </Link>
          </div>
        </div>
      </div>

      {/* Incomplete Profile Prompt */}
      {profile && !profile.profile_completed && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">{t('patientDash.incompleteTitle')}</p>
              <p className="text-xs text-amber-800 mt-0.5">
                {t('patientDash.incompleteDesc', { fields: missingFields.join(', ') || '—' })}
              </p>
            </div>
          </div>
          <Link
            to="/app/onboarding"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex-shrink-0"
          >
            {t('patientDash.completeNow')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Personal Risk & Health Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">{t('patientDash.latestDiabetes')}</span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RiskBadge level={profile?.diabetesRisk || 'Not Assessed'} />
            {profile?.diabetesProbability != null && (
              <span className="text-sm font-bold text-[#1e3a5f]">{profile.diabetesProbability}%</span>
            )}
          </div>
          <Link to="/app/predict/diabetes" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline">
            {t('patientDash.runDiabetes')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">{t('patientDash.latestCv')}</span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <HeartPulse className="w-5 h-5" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RiskBadge level={profile?.cvRisk || 'Not Assessed'} />
            {profile?.cvProbability != null && (
              <span className="text-sm font-bold text-[#1e3a5f]">{profile.cvProbability}%</span>
            )}
          </div>
          <Link to="/app/predict/cardiovascular" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline">
            {t('patientDash.runCv')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">{t('patientDash.savedAssessments')}</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#1e3a5f]">{predictions.length}</div>
          <div className="text-xs text-slate-500 mt-1">{t('patientDash.uploadedReports', { count: reports.length })}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">{t('patientDash.upcomingAppts')}</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#1e3a5f]">{upcomingAppts.length}</div>
          <Link to="/app/appointments" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">
            {t('patientDash.manageAppts')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Health Trends + Saved Baseline Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('patientDash.savedBaseline')}</h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
              <CheckCircle2 className="w-3 h-3" /> {t('patientDash.permanentBadge')}
            </span>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-xs">
            <div>
              <dt className="text-slate-400">{t('patientDash.ageGender')}</dt>
              <dd className="font-semibold text-slate-800">{profile?.age || '—'} {t('common.years')} · {trTerm(profile?.gender || '—')}</dd>
            </div>
            <div>
              <dt className="text-slate-400">BMI</dt>
              <dd className="font-semibold text-slate-800">{profile?.bmi ? `${profile.bmi} kg/m²` : t('common.notSet')}</dd>
            </div>
            <div>
              <dt className="text-slate-400">{t('patientDash.bpLabel')}</dt>
              <dd className="font-semibold text-slate-800">
                {profile?.systolic_bp ? `${profile.systolic_bp}/${profile.diastolic_bp} mmHg` : t('common.notSet')}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">{t('patientDash.phoneLabel')}</dt>
              <dd className="font-semibold text-slate-800">{profile?.contact || t('common.notSet')}</dd>
            </div>
          </dl>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">{t('patientDash.alertsLabel')} <strong>{unreadAlertCount} {t('patientDash.unread')}</strong></span>
            <Link to="/app/alerts" className="font-semibold text-teal-600 hover:underline">{t('patientDash.viewAlerts')}</Link>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('patientDash.trendsTitle')}</h2>
            <Link to="/app/history" className="text-xs font-semibold text-teal-600 hover:underline">{t('patientDash.fullHistory')}</Link>
          </div>
          {loading ? (
            <div className="text-xs text-slate-500 py-8 text-center">{t('patientDash.loadingTrends')}</div>
          ) : trendData.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <p className="text-sm text-slate-600 font-medium">{t('patientDash.noTrendsTitle', { id: profile?.id || '—' })}</p>
              <p className="text-xs text-slate-400">{t('patientDash.noTrendsDesc')}</p>
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="step" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line connectNulls type="monotone" dataKey="diabetes" name="Diabetes %" stroke="#0d9488" strokeWidth={2.5} />
                  <Line connectNulls type="monotone" dataKey="cardiovascular" name="Cardiovascular %" stroke="#e11d48" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Quick Platform Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-slate-100">
            <Link to="/app/assess/unified" className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
              <Layers className="w-4 h-4 text-[#1e3a5f] flex-shrink-0" /> <span>{t('patientDash.qaDual')}</span>
            </Link>
            <Link to="/app/explainable-ai" className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
              <Brain className="w-4 h-4 text-teal-600 flex-shrink-0" /> <span>{t('patientDash.qaExplain')}</span>
            </Link>
            <Link to="/app/reports/scanner" className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
              <FileScan className="w-4 h-4 text-blue-600 flex-shrink-0" /> <span>{t('patientDash.qaScan')}</span>
            </Link>
            <Link to="/app/forecast" className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
              <Sliders className="w-4 h-4 text-emerald-600 flex-shrink-0" /> <span>{t('patientDash.qaWhatIf')}</span>
            </Link>
            <Link to="/app/reports" className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
              <FileText className="w-4 h-4 text-indigo-600 flex-shrink-0" /> <span>{t('patientDash.qaReports')}</span>
            </Link>
            <Link to="/app/doctors" className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
              <MapPin className="w-4 h-4 text-rose-600 flex-shrink-0" /> <span>{t('patientDash.qaDoctors')}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
