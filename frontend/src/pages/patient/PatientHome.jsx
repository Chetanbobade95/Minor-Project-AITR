import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  HeartPulse,
  FileText,
  History,
  BookOpen,
  Activity,
  Heart,
  Bell,
  ArrowRight,
  AlertCircle,
  ClipboardPlus,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { formatDateIN } from '../../utils/indianLocalization'
import HealthcareImage from '../../components/HealthcareImage'

function PatientRiskPill({ level, t }) {
  if (!level || level === 'Not Assessed' || level === 'Pending') {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-[#475569] border border-[#E2E8F0] whitespace-nowrap">
        {t('patientHome.notCheckedYet')}
      </span>
    )
  }
  const map = {
    Low: { cls: 'bg-emerald-50 text-[#16A34A] border-emerald-200', label: t('wizard.riskLow') },
    Moderate: { cls: 'bg-amber-50 text-[#D97706] border-amber-200', label: t('wizard.riskModerate') },
    High: { cls: 'bg-red-50 text-[#DC2626] border-red-200', label: t('wizard.riskHigh') },
  }
  const cfg = map[level] || map.Low
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  )
}

export default function PatientHome() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, myProfile, alerts, markAlertRead, patientPreferences } = useApp()
  const [recentHistory, setRecentHistory] = useState([])
  const [measurements, setMeasurements] = useState([])
  const [reminders, setReminders] = useState([])

  useEffect(() => {
    api.getPredictionHistory({ limit: 5 }).then(setRecentHistory).catch(() => {})
    api.getMeasurements({ limit: 20 }).then((d) => setMeasurements(Array.isArray(d) ? d : [])).catch(() => {})
    api.getReminders({ include_completed: false }).then((d) => setReminders(Array.isArray(d) ? d : [])).catch(() => {})
  }, [])

  const latestDiab = recentHistory.find((r) => r.prediction_type === 'diabetes')
  const latestCv = recentHistory.find((r) => r.prediction_type === 'cardiovascular')
  const latestSugar = measurements.find((m) => m.blood_sugar != null)
  const latestBp = measurements.find((m) => m.systolic_bp != null && m.diastolic_bp != null)
  const latestWeight = measurements.find((m) => m.weight_kg != null || m.bmi != null)

  const displayBp = latestBp
    ? `${latestBp.systolic_bp}/${latestBp.diastolic_bp} mmHg`
    : myProfile?.systolic_bp
      ? `${myProfile.systolic_bp}/${myProfile.diastolic_bp || '-'} mmHg`
      : null
  const displayWeight = latestWeight?.weight_kg ?? myProfile?.weight_kg ?? null
  const displayBmi = latestWeight?.bmi ?? myProfile?.bmi ?? null

  const unreadAlerts = alerts.filter((a) => !a.read)
  const defaultCheckPath =
    patientPreferences?.defaultCheck === 'cardiovascular'
      ? '/patient/health-check/heart'
      : '/patient/health-check/diabetes'
  const showReminders = patientPreferences?.showReminders !== false

  return (
    <div className="space-y-6 pb-8">
      {/* Welcoming Patient Banner */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-card">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {t('patientHome.welcome', { name: myProfile?.name || user?.full_name || user?.username })}
            </h1>
            <p className="text-sm sm:text-base text-[#64748B] max-w-xl leading-relaxed">
              {t('patientHome.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate(defaultCheckPath)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-base shadow-sm transition-colors"
            >
              <HeartPulse size={20} />
              {t('patientHome.quickCheckBtn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/patient/health-tracker')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-semibold text-sm transition-colors"
            >
              <ClipboardPlus size={18} className="text-[#0D9488]" />
              {t('patientNav.tracker')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#E2E8F0]">
          <HealthcareImage
            src="/images/banners/clinic-welcome-banner.webp"
            alt={t('brand')}
            lazy={false}
            className="h-44 sm:h-52 lg:h-full w-full"
          />
        </div>
      </section>

      {/* Latest Recorded Measurements Snapshot (real DB values or honest empty state) */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-[#0F172A] text-base">
            {t('tracker.title')} — Latest Readings
          </h2>
          <button
            type="button"
            onClick={() => navigate('/patient/health-tracker')}
            className="text-xs font-semibold text-[#0D9488] hover:underline inline-flex items-center gap-1"
          >
            {t('tracker.addBtn')} <ArrowRight size={13} />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-xs text-[#64748B]">{t('tracker.sugarLabel')}</p>
            <p className="font-bold text-[#0F172A] mt-1">
              {latestSugar
                ? `${latestSugar.blood_sugar} mg/dL (${latestSugar.sugar_context?.replace('_', '-')})`
                : t('common.notAvailable')}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {latestSugar ? formatDateIN(latestSugar.measured_at) : t('patientHome.notCheckedYet')}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-xs text-[#64748B]">Blood Pressure (mmHg)</p>
            <p className="font-bold text-[#0F172A] mt-1">{displayBp || t('common.notAvailable')}</p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {latestBp ? formatDateIN(latestBp.measured_at) : displayBp ? 'From profile' : t('patientHome.notCheckedYet')}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-xs text-[#64748B]">{t('tracker.weightShort')} &amp; BMI</p>
            <p className="font-bold text-[#0F172A] mt-1">
              {displayWeight != null ? `${displayWeight} kg${displayBmi != null ? ` · BMI ${displayBmi}` : ''}` : t('common.notAvailable')}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {latestWeight ? formatDateIN(latestWeight.measured_at) : displayWeight != null ? 'From profile' : t('patientHome.notCheckedYet')}
            </p>
          </div>
        </div>
      </section>

      {/* Latest Personal Assessment Results */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] flex items-center justify-center flex-shrink-0">
              <Activity size={20} className="text-[#0D9488]" />
            </div>
            <h2 className="font-display font-bold text-[#0F172A] text-base">{t('patientHome.latestDiabetes')}</h2>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <PatientRiskPill level={latestDiab?.risk_level || myProfile?.diabetesRisk} t={t} />
            <p className="text-xs text-[#64748B]">
              {latestDiab
                ? t('patientHome.lastCheckedOn', { date: formatDateIN(latestDiab.created_at) })
                : t('patientHome.notCheckedYet')}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center flex-shrink-0">
              <Heart size={20} className="text-rose-600" />
            </div>
            <h2 className="font-display font-bold text-[#0F172A] text-base">{t('patientHome.latestHeart')}</h2>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <PatientRiskPill level={latestCv?.risk_level || myProfile?.cvRisk} t={t} />
            <p className="text-xs text-[#64748B]">
              {latestCv
                ? t('patientHome.lastCheckedOn', { date: formatDateIN(latestCv.created_at) })
                : t('patientHome.notCheckedYet')}
            </p>
          </div>
        </div>
      </section>

      {/* Main Action Cards */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#0F172A]">{t('patientHome.actionsTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { path: '/patient/health-check/diabetes', icon: Activity, title: t('landing.diabetesCardTitle'), desc: t('landing.diabetesCardDesc') },
            { path: '/patient/health-check/heart', icon: Heart, title: t('landing.heartCardTitle'), desc: t('landing.heartCardDesc') },
            { path: '/patient/health-tracker', icon: ClipboardPlus, title: t('tracker.title'), desc: t('tracker.subtitle') },
            { path: '/patient/reports', icon: FileText, title: t('patientHome.cardReportTitle'), desc: t('patientHome.cardReportDesc') },
            { path: '/patient/history', icon: History, title: t('patientNav.history'), desc: t('history.subtitle') },
            { path: '/patient/health-guidance', icon: BookOpen, title: t('guidance.title'), desc: t('patientHome.cardGuidanceDesc') },
          ].map(({ path, icon: Icon, title, desc }) => (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path)}
              className="h-full text-left bg-white hover:bg-[#F0FDFA]/50 rounded-2xl border border-[#E2E8F0] hover:border-[#0D9488] p-5 transition-colors flex items-start gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center flex-shrink-0">
                <Icon size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-[#0F172A] text-sm sm:text-base flex items-center justify-between gap-2">
                  <span>{title}</span>
                  <ArrowRight size={15} className="text-[#0D9488] flex-shrink-0" />
                </p>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1 leading-relaxed">{desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Own In-App Reminders & Clinician Alerts */}
      {showReminders && (
        <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-[#0F172A] text-base flex items-center gap-2">
              <Bell size={18} className="text-[#0D9488]" />
              {t('patientHome.notificationsTitle')}
            </h2>
            <button
              type="button"
              onClick={() => navigate('/patient/health-tracker?tab=reminders')}
              className="text-xs font-semibold text-[#0D9488] hover:underline"
            >
              {t('tracker.addReminderBtn')} →
            </button>
          </div>
          {unreadAlerts.length === 0 && reminders.length === 0 ? (
            <p className="text-sm text-[#64748B]">{t('patientHome.noNotifications')}</p>
          ) : (
            <div className="space-y-2">
              {reminders.slice(0, 4).map((r) => (
                <div key={`rem-${r.id}`} className="p-3.5 rounded-xl bg-[#F0FDFA] border border-teal-200 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <span className="font-semibold text-[#0F172A]">{r.title}</span>
                    <span className="text-xs text-[#64748B] ml-2">
                      ({formatDateIN(r.due_date)} {r.due_time || ''})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/patient/health-tracker?tab=reminders')}
                    className="px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-xs font-semibold text-[#0F766E] flex-shrink-0"
                  >
                    Manage
                  </button>
                </div>
              ))}
              {unreadAlerts.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#0F172A]">{a.message}</span>
                  <button
                    type="button"
                    onClick={() => markAlertRead(a.id).catch(() => {})}
                    className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-semibold text-[#0F172A] flex-shrink-0 hover:bg-slate-50"
                  >
                    OK
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Medical Notice */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5">
        <AlertCircle size={18} className="text-[#D97706] flex-shrink-0 mt-0.5" />
        <div>
          <strong>{t('common.disclaimerTitle')}:</strong> {t('common.disclaimerBody')}
        </div>
      </div>
    </div>
  )
}
