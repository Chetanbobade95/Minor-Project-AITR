import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Stethoscope, Users, CalendarClock, CheckCircle2, AlertTriangle, Clock,
  ArrowRight, ShieldCheck, RefreshCw, AlertCircle,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'

export default function DoctorDashboard() {
  const { t, trTerm } = useLanguage()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getDoctorDashboard()
      setData(res)
    } catch (err) {
      setError(err.message || 'Unable to load doctor dashboard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleStatusChange = async (apptId, status) => {
    try {
      await api.updateDoctorAppointmentStatus(apptId, status)
      await load()
    } catch (err) {
      setError(err.message || 'Could not update appointment status.')
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
  }

  const doc = data?.doctor || {}
  const stats = data?.stats || {}
  const upcoming = data?.upcoming_appointments || []
  const recentAssessments = data?.recent_assessments || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0f1f38] via-[#173052] to-[#1e3a5f] rounded-2xl p-6 text-white shadow-medical flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-300 mb-1">
            <Stethoscope className="w-4 h-4" /> {t('doctorPortal.workspaceBadge')}
          </div>
          <h1 className="text-2xl font-bold">
            {doc.full_name
              ? (/^dr\.?\s/i.test(doc.full_name.trim()) ? doc.full_name.trim() : `Dr. ${doc.full_name.trim()}`)
              : `Dr. ${trTerm('doctor')}`}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {trTerm(doc.specialty || 'General Physician')} {doc.qualifications ? `· ${doc.qualifications}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {doc.credential_verified ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" /> {t('doctorPortal.verifiedBadge')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold">
              <Clock className="w-4 h-4" /> {t('doctorPortal.pendingBadge')}
            </span>
          )}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {t('common.refresh')}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t('doctorPortal.authPatients')}</span>
            <Users className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-[#1e3a5f]">{stats.authorized_patients ?? 0}</div>
          <div className="text-[11px] text-slate-400 mt-1">{t('doctorPortal.sharedConsentNote')}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t('doctorPortal.upcomingAppts')}</span>
            <CalendarClock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-[#1e3a5f]">{stats.upcoming_appointments ?? 0}</div>
          <Link to="/app/doctor/appointments" className="text-[11px] font-semibold text-blue-600 hover:underline mt-1 inline-block">
            {t('doctorPortal.manageSlots')}
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t('doctorPortal.followupNeeded')}</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-[#1e3a5f]">{stats.patients_requiring_followup ?? 0}</div>
          <div className="text-[11px] text-slate-400 mt-1">{t('doctorPortal.followupNote')}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t('doctorPortal.openSlots')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-[#1e3a5f]">{stats.open_slots ?? 0}</div>
          <Link to="/app/doctor/profile" className="text-[11px] font-semibold text-teal-600 hover:underline mt-1 inline-block">
            {t('doctorPortal.updateProfile')}
          </Link>
        </div>
      </div>

      {/* Appointments + Recent Assessments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('doctorPortal.upcomingAppts')}</h2>
            <Link to="/app/doctor/appointments" className="text-xs font-semibold text-teal-600 hover:underline inline-flex items-center gap-1">
              {t('doctorPortal.manageSlots')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t('appointments.noApptsDoctor')}</p>
          ) : (
            <div className="space-y-3">
              {upcoming.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      {a.patient_name} <span className="font-mono text-slate-400">({a.patient_id})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {a.appointment_date} · {a.slot_time} · {a.booking_ref}
                    </div>
                    {a.reason && <div className="text-[11px] text-slate-600 mt-1">{a.reason}</div>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                    {a.status === 'booked' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(a.id, 'confirmed')}
                          className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold"
                        >
                          {t('appointments.acceptReq')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(a.id, 'rejected')}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold"
                        >
                          {t('appointments.rejectReq')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStatusChange(a.id, 'completed')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                    >
                      {t('appointments.markComplete')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(a.id, 'cancelled')}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('doctorPortal.recentAssessments')}</h2>
            <Link to="/app/doctor/patients" className="text-xs font-semibold text-teal-600 hover:underline inline-flex items-center gap-1">
              {t('nav.myPatients')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentAssessments.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t('doctorPortal.noAssessments')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase text-left">
                    <th className="py-2 pr-2">{trTerm('patient')}</th>
                    <th className="py-2 pr-2">{t('nav.clinicalReports')}</th>
                    <th className="py-2 pr-2">{t('reports.screeningLevel')}</th>
                    <th className="py-2">{t('reports.scoreLabel')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentAssessments.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-2 font-semibold text-slate-800">{r.patient_name}</td>
                      <td className="py-2 pr-2 capitalize text-slate-600">{r.prediction_type}</td>
                      <td className="py-2 pr-2"><RiskBadge level={r.risk_level} /></td>
                      <td className="py-2 font-semibold">{r.probability}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
