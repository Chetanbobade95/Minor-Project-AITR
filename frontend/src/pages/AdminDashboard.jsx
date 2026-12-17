import React, { useEffect, useState } from 'react'
import {
  ShieldCheck, Users, Stethoscope, Activity, Bell,
  CheckCircle2, XCircle, RefreshCw, AlertCircle,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

export default function AdminDashboard() {
  const { t, trTerm } = useLanguage()
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [doctors, setDoctors] = useState([])
  const [tab, setTab] = useState('doctors')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadAll = async () => {
    setLoading(true)
    setError(null)
    try {
      const [ov, usr, doc] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminUsers(),
        api.getAdminDoctors(),
      ])
      setOverview(ov)
      setUsers(Array.isArray(usr) ? usr : [])
      setDoctors(Array.isArray(doc) ? doc : [])
    } catch (err) {
      setError(err.message || 'Failed to load admin overview.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const handleVerifyDoctor = async (docId, nextState) => {
    try {
      await api.verifyDoctor(docId, nextState)
      setDoctors((prev) => prev.map((d) => (d.id === docId ? { ...d, credential_verified: nextState } : d)))
    } catch (err) {
      setError(err.message || 'Verification update failed.')
    }
  }

  const handleToggleUserStatus = async (userId, nextState) => {
    try {
      await api.updateUserStatus(userId, nextState)
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, is_active: nextState } : u)))
    } catch (err) {
      setError(err.message || 'User status update failed.')
    }
  }

  const stats = overview?.stats || {}

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-[#0f1f38] to-[#1e3a5f] rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-300 mb-1">
            <ShieldCheck className="w-4 h-4" /> {t('admin.badge')}
          </div>
          <h1 className="text-2xl font-bold">{t('admin.title')}</h1>
          <p className="text-xs text-slate-300 mt-1">{t('admin.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
        >
          <RefreshCw className="w-4 h-4" /> {t('common.refresh')}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {[
          { label: t('admin.totalAccounts'), value: stats.total_users ?? 0, icon: Users },
          { label: t('admin.regPatients'), value: stats.total_patients ?? 0, icon: Users },
          { label: t('admin.verifiedDocs'), value: `${stats.verified_doctors ?? 0}/${stats.total_doctors ?? 0}`, icon: Stethoscope },
          { label: t('admin.predsRun'), value: stats.total_predictions ?? 0, icon: Activity },
          { label: t('admin.unreadAlerts'), value: stats.unread_alerts ?? 0, icon: Bell },
        ].map((card, idx) => (
          <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span>{card.label}</span>
              <card.icon className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-2xl font-bold text-[#1e3a5f]">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap gap-2 p-4 border-b border-slate-100">
          {[
            { id: 'doctors', label: t('admin.tabVerify', { count: doctors.length }) },
            { id: 'users', label: t('admin.tabUsers', { count: users.length }) },
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === tb.id ? 'bg-[#1e3a5f] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">{t('common.loading')}</div>
        ) : tab === 'doctors' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-left">
                <tr>
                  <th className="px-4 py-3">{trTerm('doctor')}</th>
                  <th className="px-4 py-3">{t('auth.specialty')}</th>
                  <th className="px-4 py-3">{t('auth.regNumber')}</th>
                  <th className="px-4 py-3">{t('common.verified')}</th>
                  <th className="px-4 py-3">—</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctors.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{d.full_name}</div>
                      <div className="text-slate-400">{d.email || '—'}</div>
                    </td>
                    <td className="px-4 py-3">{trTerm(d.specialty)}</td>
                    <td className="px-4 py-3 font-mono">{d.registration_number || '—'}</td>
                    <td className="px-4 py-3">
                      {d.credential_verified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {t('common.verified')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">
                          {t('common.pendingReview')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleVerifyDoctor(d.id, !d.credential_verified)}
                        className={`px-3 py-1.5 rounded-lg font-semibold ${
                          d.credential_verified ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-teal-600 text-white hover:bg-teal-700'
                        }`}
                      >
                        {d.credential_verified ? t('admin.revokeBtn') : t('admin.verifyBtn')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-left">
                <tr>
                  <th className="px-4 py-3">{t('profile.fullName')}</th>
                  <th className="px-4 py-3">—</th>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">—</th>
                  <th className="px-4 py-3">—</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{u.full_name}</div>
                      <div className="text-slate-400">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{trTerm(u.role)}</td>
                    <td className="px-4 py-3 font-mono">{u.patient_id || (u.doctor_id ? `DR-${u.doctor_id}` : '—')}</td>
                    <td className="px-4 py-3">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {t('admin.active')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> {t('admin.disabled')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u.id, !u.is_active)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                        >
                          {u.is_active ? t('admin.deactivateBtn') : t('admin.activateBtn')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
