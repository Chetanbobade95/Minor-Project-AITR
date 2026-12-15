import React, { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell, AlertTriangle, AlertOctagon, Info, CheckCircle,
  Heart, Activity, Clock, User, Filter, RefreshCw,
  Eye, EyeOff, Trash2, ChevronRight, X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import RiskBadge from '../components/RiskBadge'
import DemoBanner from '../components/DemoBanner'

/* ─── helpers ──────────────────────────────────────────────────── */

function timeAgo(dateStr, t) {
  const then = new Date(dateStr.replace(' ', 'T'))
  const diffMs = Date.now() - then.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return t('alerts.justNow')
  if (diffMin < 60) return t('alerts.minsAgo', { n: diffMin })
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return t('alerts.hrsAgo', { n: diffHr })
  const diffDay = Math.floor(diffHr / 24)
  return t('alerts.daysAgo', { n: diffDay })
}

const CATEGORY_LABEL = {
  diabetes: 'Diabetes',
  cardiovascular: 'Cardiovascular',
  followup: 'Follow-up',
  parameters: 'Parameters',
}

const TYPE_STYLES = {
  critical: {
    border: 'border-red-500',
    bg: 'bg-red-50',
    icon: <AlertOctagon size={20} className="text-red-600 flex-shrink-0" />,
    badge: 'bg-red-100 text-red-700 border border-red-200',
    dot: 'bg-red-500',
  },
  warning: {
    border: 'border-amber-500',
    bg: 'bg-amber-50',
    icon: <AlertTriangle size={20} className="text-amber-600 flex-shrink-0" />,
    badge: 'bg-amber-100 text-amber-700 border border-amber-200',
    dot: 'bg-amber-500',
  },
  info: {
    border: 'border-blue-500',
    bg: 'bg-blue-50',
    icon: <Info size={20} className="text-blue-600 flex-shrink-0" />,
    badge: 'bg-blue-100 text-blue-700 border border-blue-200',
    dot: 'bg-blue-500',
  },
}

const PARAM_STYLES = {
  critical: { card: 'bg-red-50 border border-red-200',   iconBox: 'bg-red-100 text-red-600',   text: 'text-red-800',   count: 'text-red-700', btn: 'bg-red-600 hover:bg-red-700 text-white' },
  warning:  { card: 'bg-amber-50 border border-amber-200', iconBox: 'bg-amber-100 text-amber-600', text: 'text-amber-800', count: 'text-amber-700', btn: 'bg-amber-500 hover:bg-amber-600 text-white' },
  info:     { card: 'bg-blue-50 border border-blue-200',  iconBox: 'bg-blue-100 text-blue-600',  text: 'text-blue-800',  count: 'text-blue-700',  btn: 'bg-blue-600 hover:bg-blue-700 text-white' },
}

const CLINICIAN_NOTIF_SETTINGS = [
  { id: 'email_critical',  label: 'Email Alerts for Critical Cases',   desc: 'Receive emails immediately when a critical alert fires', enabled: true  },
  { id: 'sms_highrisk',    label: 'SMS for High-Risk Predictions',     desc: 'Text message alerts when a patient is classified High Risk', enabled: true  },
  { id: 'daily_summary',   label: 'Daily Summary Report',              desc: 'Consolidated daily digest of all alerts and activity', enabled: false },
  { id: 'weekly_digest',   label: 'Weekly Analytics Digest',           desc: 'Weekly trends and population-level risk summary', enabled: false },
]

const PATIENT_NOTIF_SETTINGS = [
  { id: 'email_critical',  label: 'Email Alerts for Elevated Risk Results', desc: 'Receive an email when a new screening indicates Moderate or High risk', enabled: true  },
  { id: 'sms_highrisk',    label: 'SMS for High-Risk Screening Alerts',     desc: 'Text notification when prompt physician follow-up is recommended', enabled: true  },
  { id: 'daily_summary',   label: 'Appointment & Follow-up Reminders',      desc: 'Reminders for upcoming specialist visits and lab re-testing', enabled: true },
  { id: 'weekly_digest',   label: 'Weekly Personal Health Digest',          desc: 'Summary of your recorded measurements and risk trends', enabled: false },
]

/* ─── Toggle switch ─────────────────────────────────────────────── */

function Toggle({ enabled, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 ${enabled ? 'bg-blue-600' : 'bg-slate-300'}`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${enabled ? 'translate-x-6' : 'translate-x-1'}`}
      />
    </button>
  )
}

/* ─── Main component ────────────────────────────────────────────── */

export default function AlertMonitoring() {
  const navigate = useNavigate()
  const { alerts, refreshAlerts, markAlertRead, patients, unreadAlertCount, user } = useApp()
  const { t, td, trTerm, isHindi } = useLanguage()
  const isPatient = user?.role === 'patient'

  useEffect(() => {
    refreshAlerts?.()
  }, [refreshAlerts])

  const catLabels = {
    diabetes: trTerm('Diabetes'),
    cardiovascular: trTerm('Cardiovascular'),
    followup: isHindi ? 'फॉलो-अप' : 'Follow-up',
    parameters: isHindi ? 'पैरामीटर' : 'Parameters',
  }

  /* filter state */
  const [typeFilter, setTypeFilter]     = useState('all')
  const [catFilter, setCatFilter]       = useState('all')
  const [dismissed, setDismissed]       = useState([])
  const [refreshing, setRefreshing]     = useState(false)
  const [notifSettings, setNotifSettings] = useState(
    () => (isPatient ? PATIENT_NOTIF_SETTINGS : CLINICIAN_NOTIF_SETTINGS)
  )

  useEffect(() => {
    setNotifSettings(isPatient ? PATIENT_NOTIF_SETTINGS : CLINICIAN_NOTIF_SETTINGS)
  }, [isPatient])

  const criticalParams = useMemo(() => [
    {
      icon: <Activity size={18} />,
      count: patients.filter(p => p.diabetesRisk === 'High').length,
      label: 'Authorized patients with High Diabetes Risk',
      type: 'critical',
    },
    {
      icon: <Heart size={18} />,
      count: patients.filter(p => p.cvRisk === 'High').length,
      label: 'Authorized patients with High Cardiovascular Risk',
      type: 'critical',
    },
    {
      icon: <Heart size={18} />,
      count: patients.filter(p => (p.systolic_bp || 0) >= 160 || (p.diastolic_bp || 0) >= 100).length,
      label: 'Patients with BP ≥ 160/100 mmHg',
      type: 'critical',
    },
    {
      icon: <User size={18} />,
      count: patients.filter(p => (p.bmi || 0) >= 35).length,
      label: 'Patients with BMI ≥ 35',
      type: 'warning',
    },
    {
      icon: <Info size={18} />,
      count: alerts.filter(a => !a.read).length,
      label: 'Unread clinical notifications requiring review',
      type: 'info',
    },
  ], [patients, alerts])

  /* derived counts */
  const criticalCount  = alerts.filter(a => a.type === 'critical').length
  const warningCount   = alerts.filter(a => a.type === 'warning').length
  const followupCount  = alerts.filter(a => a.category === 'followup').length

  /* filtered alerts */
  const visibleAlerts = useMemo(() => {
    return alerts.filter(a => {
      if (dismissed.includes(a.id)) return false
      if (typeFilter !== 'all' && a.type !== typeFilter) return false
      if (catFilter  !== 'all' && a.category !== catFilter) return false
      return true
    })
  }, [alerts, typeFilter, catFilter, dismissed])

  /* high-risk watchlist */
  const highRiskPatients = useMemo(() =>
    patients.filter(p => p.diabetesRisk === 'High' || p.cvRisk === 'High'),
    [patients]
  )

  /* handlers */
  const handleMarkAllRead = () => {
    alerts.filter(a => !a.read).forEach(a => markAlertRead(a.id))
  }

  const handleDismiss = (id) => setDismissed(prev => [...prev, id])

  const toggleNotif = (id) => {
    setNotifSettings(prev =>
      prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s)
    )
  }

  /* ─── Render ──────────────────────────────────────────────────── */
  return (
    <div className="space-y-6">

      {/* ── Page Header ──────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="relative">
            <div className="p-2 bg-red-100 rounded-xl">
              <Bell size={24} className="text-red-600" />
            </div>
            {unreadAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white leading-none">
                {unreadAlertCount}
              </span>
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              {isPatient ? t('alerts.patientTitle') : t('alerts.clinicianTitle')}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {isPatient ? t('alerts.patientSubtitle') : t('alerts.clinicianSubtitle')}
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={async () => {
              setRefreshing(true)
              await refreshAlerts?.()
              setRefreshing(false)
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> {t('alerts.refreshAlerts')}
          </button>
          <button
            onClick={handleMarkAllRead}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <CheckCircle size={14} /> {t('alerts.markAllRead')}
          </button>
        </div>
      </div>

      {/* ── Demo Banner ──────────────────────────────────────────── */}
      <DemoBanner message={t('alerts.demoBannerMsg')} />

      {/* ── Summary Strip ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: t('alerts.criticalAlerts'), value: criticalCount,    bg: 'bg-red-600',   icon: <AlertOctagon size={20} className="text-red-200" /> },
          { label: t('alerts.warningAlerts'),  value: warningCount,     bg: 'bg-amber-500', icon: <AlertTriangle size={20} className="text-amber-100" /> },
          { label: t('alerts.followupReq'),    value: followupCount,    bg: 'bg-blue-500',  icon: <Clock size={20} className="text-blue-100" /> },
          { label: t('alerts.totalUnread'),    value: unreadAlertCount, bg: 'bg-slate-800', icon: <Bell size={20} className="text-slate-300" /> },
        ].map(({ label, value, bg, icon }) => (
          <div key={label} className={`${bg} rounded-xl p-4 text-white flex items-center justify-between shadow-sm`}>
            <div>
              <p className="text-xs font-medium opacity-80">{label}</p>
              <p className="text-3xl font-bold mt-1">{value}</p>
            </div>
            {icon}
          </div>
        ))}
      </div>

      {/* ── Filter Bar ───────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold text-slate-500 uppercase tracking-wide mr-1">
            <Filter size={12} /> {t('alerts.typeLabel')}
          </span>
          {['all', 'critical', 'warning', 'info'].map(typeKey => (
            <button
              key={typeKey}
              onClick={() => setTypeFilter(typeKey)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all
                ${typeFilter === typeKey
                  ? typeKey === 'critical' ? 'bg-red-600 border-red-600 text-white'
                    : typeKey === 'warning'  ? 'bg-amber-500 border-amber-500 text-white'
                    : typeKey === 'info'     ? 'bg-blue-500 border-blue-500 text-white'
                    : 'bg-slate-800 border-slate-800 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'}`}
            >
              {t(`alerts.${typeKey}`)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide mr-1">{t('alerts.catLabel')}</span>
          {[
            { key: 'all', label: t('alerts.all') },
            { key: 'diabetes', label: catLabels.diabetes },
            { key: 'cardiovascular', label: catLabels.cardiovascular },
            { key: 'followup', label: catLabels.followup },
            { key: 'parameters', label: catLabels.parameters },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setCatFilter(key)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all
                ${catFilter === key
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-400">
          {t('alerts.showingCount', { count: visibleAlerts.length })}
        </p>
      </div>

      {/* ── Alerts List ──────────────────────────────────────────── */}
      <div className="space-y-3">
        {visibleAlerts.length === 0 ? (
          <div className="text-center py-14 bg-white rounded-xl border border-slate-200">
            <CheckCircle size={40} className="mx-auto text-emerald-400 mb-3" />
            <p className="font-semibold text-slate-700">{t('alerts.noMatchTitle')}</p>
            <p className="text-sm text-slate-400 mt-1">{t('alerts.noMatchDesc')}</p>
          </div>
        ) : (
          visibleAlerts.map(alert => {
            const styles = TYPE_STYLES[alert.type] || TYPE_STYLES.info
            return (
              <div
                key={alert.id}
                className={`flex gap-4 rounded-xl border-l-4 ${styles.border} ${alert.read ? 'bg-slate-50 opacity-70' : styles.bg} p-4 transition-all duration-200 hover:shadow-sm`}
              >
                {/* left icon */}
                <div className="pt-0.5">{styles.icon}</div>

                {/* body */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    {/* category badge */}
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${styles.badge}`}>
                      {catLabels[alert.category] || alert.category}
                    </span>
                    {alert.read && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                        {t('alerts.readBadge')}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-slate-800">{alert.patient}</p>
                  <p className="text-sm text-slate-600 mt-0.5 leading-snug">{td(alert.message)}</p>

                  <div className="flex items-center gap-1 mt-1.5 text-xs text-slate-400">
                    <Clock size={11} />
                    <span>{timeAgo(alert.time, t)}</span>
                    <span className="mx-1 text-slate-300">·</span>
                    <span>{alert.time}</span>
                  </div>
                </div>

                {/* actions */}
                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => navigate(isPatient ? '/app/reports' : '/app/doctor/patients')}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <ChevronRight size={12} /> {isPatient ? t('nav.myReports') : t('alerts.viewPatient')}
                  </button>

                  {!alert.read && (
                    <button
                      onClick={() => markAlertRead(alert.id)}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                      title={t('alerts.markRead')}
                    >
                      <EyeOff size={12} /> {t('alerts.markRead')}
                    </button>
                  )}

                  <button
                    onClick={() => handleDismiss(alert.id)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-white border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
                    title={t('alerts.dismiss')}
                  >
                    <X size={12} /> {t('alerts.dismiss')}
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* ── High-Risk Patient Watchlist (Clinicians / Admins only) ─── */}
      {!isPatient && (
      <section>
        <div className="flex items-center gap-2 mb-3">
          <div className="p-1.5 bg-red-100 rounded-lg">
            <User size={16} className="text-red-600" />
          </div>
          <h2 className="text-base font-bold text-slate-800">{t('alerts.watchlistTitle')}</h2>
          <span className="ml-auto text-xs text-slate-400 font-medium">{t('alerts.patientsCount', { count: highRiskPatients.length })}</span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide">{t('alerts.patientCol')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide">{t('alerts.ageCol')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide">{t('alerts.diabCol')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide">{t('alerts.cvCol')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide">{t('alerts.lastScreenedCol')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide">{t('alerts.actionCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {highRiskPatients.map((p, i) => (
                  <tr key={p.id} className={`hover:bg-slate-50 transition-colors ${i % 2 === 0 ? '' : 'bg-slate-50/50'}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">
                          {p.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{p.name}</p>
                          <p className="text-xs text-slate-400">{p.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.age} {t('common.years')}</td>
                    <td className="px-4 py-3"><RiskBadge level={p.diabetesRisk} /></td>
                    <td className="px-4 py-3"><RiskBadge level={p.cvRisk} /></td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{p.date}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => navigate('/app/doctor/appointments')}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium hover:bg-blue-100 transition-colors whitespace-nowrap"
                      >
                        <Clock size={12} /> {t('alerts.schedFollowup')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {highRiskPatients.length === 0 && (
            <div className="text-center py-10 text-slate-400 text-sm">
              {t('alerts.noHighRisk')}
            </div>
          )}
        </div>
      </section>
      )}

      {/* ── Critical Parameters Monitor (Clinicians / Admins only) ───── */}
      {!isPatient && (
      <section>
        <div className="flex items-center gap-2 mb-3">
          <div className="p-1.5 bg-orange-100 rounded-lg">
            <Activity size={16} className="text-orange-600" />
          </div>
          <h2 className="text-base font-bold text-slate-800">{t('alerts.critMonitorTitle')}</h2>
          <span className="ml-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
            {t('alerts.liveBadge')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {criticalParams.map((param, i) => {
            const s = PARAM_STYLES[param.type]
            return (
              <div key={i} className={`${s.card} rounded-xl p-4 flex items-start gap-3`}>
                <div className={`${s.iconBox} p-2 rounded-lg flex-shrink-0`}>
                  {param.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-2xl font-bold ${s.count}`}>{param.count}</p>
                  <p className={`text-xs font-medium ${s.text} mt-0.5 leading-snug`}>{td(param.label)}</p>
                  <button
                    onClick={() => navigate(user?.role === 'admin' ? '/app/patients/register' : '/app/doctor/patients')}
                    className={`mt-3 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium ${s.btn} transition-colors`}
                  >
                    <Eye size={11} /> {t('alerts.viewPatients')}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>
      )}

      {/* ── Notification Settings ─────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <div className="p-1.5 bg-indigo-100 rounded-lg">
            <Bell size={16} className="text-indigo-600" />
          </div>
          <h2 className="text-base font-bold text-slate-800">{t('alerts.notifSettingsTitle')}</h2>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {notifSettings.map(setting => (
            <div key={setting.id} className="flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition-colors">
              <div className="flex-1 min-w-0 mr-4">
                <p className="text-sm font-semibold text-slate-800">{td(setting.label)}</p>
                <p className="text-xs text-slate-400 mt-0.5">{td(setting.desc)}</p>
              </div>
              <Toggle enabled={setting.enabled} onChange={() => toggleNotif(setting.id)} />
            </div>
          ))}
        </div>
      </section>

    </div>
  )
}
