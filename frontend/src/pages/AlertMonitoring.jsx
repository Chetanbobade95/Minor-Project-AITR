import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  AlertTriangle,
  AlertOctagon,
  Info,
  CheckCircle,
  Clock,
  User,
  Filter,
  RefreshCw,
  EyeOff,
  ChevronRight,
  CalendarPlus,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'
import DemoBanner from '../components/DemoBanner'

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
  },
  warning: {
    border: 'border-amber-500',
    bg: 'bg-amber-50',
    icon: <AlertTriangle size={20} className="text-amber-600 flex-shrink-0" />,
    badge: 'bg-amber-100 text-amber-700 border border-amber-200',
  },
  info: {
    border: 'border-blue-500',
    bg: 'bg-blue-50',
    icon: <Info size={20} className="text-blue-600 flex-shrink-0" />,
    badge: 'bg-blue-100 text-blue-700 border border-blue-200',
  },
}

export default function AlertMonitoring() {
  const navigate = useNavigate()
  const { alerts, markAlertRead, markAllAlertsRead, patients, unreadAlertCount, refreshCoreData } = useApp()

  const [typeFilter, setTypeFilter] = useState('all')
  const [catFilter, setCatFilter] = useState('all')
  const [patientFilter, setPatientFilter] = useState('')
  const [criticalParams, setCriticalParams] = useState([])
  const [expandedParam, setExpandedParam] = useState(null)
  const [followUps, setFollowUps] = useState([])
  const [loadingExtras, setLoadingExtras] = useState(false)
  const [actionError, setActionError] = useState(null)

  // Schedule follow-up modal
  const [followUpTarget, setFollowUpTarget] = useState(null)
  const [fuTitle, setFuTitle] = useState('')
  const [fuDate, setFuDate] = useState('')
  const [fuPriority, setFuPriority] = useState('High')
  const [fuNotes, setFuNotes] = useState('')
  const [fuSaving, setFuSaving] = useState(false)

  const loadMonitoringData = useCallback(async () => {
    setLoadingExtras(true)
    try {
      const [cp, fus] = await Promise.all([
        api.getCriticalParameters(),
        api.getFollowUps(),
      ])
      setCriticalParams(cp?.metrics || [])
      setFollowUps(Array.isArray(fus) ? fus : [])
    } catch (err) {
      setActionError(err.message || 'Failed to load monitoring data.')
    } finally {
      setLoadingExtras(false)
    }
  }, [])

  useEffect(() => {
    loadMonitoringData()
  }, [loadMonitoringData])

  const handleRefreshAll = async () => {
    setActionError(null)
    await Promise.all([refreshCoreData(), loadMonitoringData()])
  }

  const handleMarkRead = async (id) => {
    setActionError(null)
    try {
      await markAlertRead(id)
    } catch (err) {
      setActionError(`Failed to update alert status: ${err.message}. State restored.`)
    }
  }

  const handleMarkAll = async () => {
    setActionError(null)
    try {
      await markAllAlertsRead()
    } catch (err) {
      setActionError(`Failed to mark all alerts read: ${err.message}. State restored.`)
    }
  }

  const handleCreateFollowUp = async (e) => {
    e.preventDefault()
    if (!followUpTarget || !fuTitle.trim() || !fuDate) return
    setFuSaving(true)
    setActionError(null)
    try {
      await api.createFollowUp({
        patient_id: followUpTarget.id,
        title: fuTitle.trim(),
        due_date: fuDate,
        priority: fuPriority,
        notes: fuNotes.trim(),
      })
      setFollowUpTarget(null)
      setFuTitle('')
      setFuNotes('')
      await loadMonitoringData()
    } catch (err) {
      setActionError(err.message || 'Failed to schedule follow-up.')
    } finally {
      setFuSaving(false)
    }
  }

  const handleCompleteFollowUp = async (id) => {
    try {
      await api.updateFollowUp(id, { status: 'Completed' })
      await loadMonitoringData()
    } catch (err) {
      setActionError(err.message)
    }
  }

  const visibleAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false
      if (catFilter !== 'all' && a.category !== catFilter) return false
      if (patientFilter && a.patient_id !== patientFilter) return false
      return true
    })
  }, [alerts, typeFilter, catFilter, patientFilter])

  const highRiskPatients = useMemo(
    () => patients.filter((p) => p.diabetesRisk === 'High' || p.cvRisk === 'High'),
    [patients]
  )

  return (
    <div className="space-y-6 pb-10">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <Bell className="w-6 h-6 text-red-600" />
            Clinical Alerts &amp; Follow-up Monitoring
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Decision-support alerts from saved predictions and abnormal parameters (not an emergency monitoring device).
          </p>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={handleRefreshAll} className="btn-outline text-xs">
            <RefreshCw size={14} className={loadingExtras ? 'animate-spin' : ''} /> Refresh
          </button>
          <button type="button" onClick={handleMarkAll} disabled={unreadAlertCount === 0} className="btn-primary text-xs disabled:opacity-50">
            <CheckCircle size={14} /> Mark All Read ({unreadAlertCount})
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle size={16} />
          <span>{actionError}</span>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Critical Alerts', value: alerts.filter((a) => a.type === 'critical').length, cls: 'bg-red-600 text-white' },
          { label: 'Warning Alerts', value: alerts.filter((a) => a.type === 'warning').length, cls: 'bg-amber-500 text-white' },
          { label: 'Unread Alerts', value: unreadAlertCount, cls: 'bg-[#1e3a5f] text-white' },
          { label: 'Open Follow-ups', value: followUps.filter((f) => f.status !== 'Completed').length, cls: 'bg-teal-600 text-white' },
        ].map(({ label, value, cls }) => (
          <div key={label} className={`${cls} rounded-xl p-4 shadow-sm`}>
            <p className="text-xs opacity-85">{label}</p>
            <p className="text-3xl font-bold mt-1">{value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="medical-card p-4 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1 text-xs font-semibold text-slate-500 uppercase">
          <Filter size={12} /> Filters:
        </span>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="medical-select w-auto text-xs">
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </select>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="medical-select w-auto text-xs">
          <option value="all">All Categories</option>
          <option value="diabetes">Diabetes</option>
          <option value="cardiovascular">Cardiovascular</option>
          <option value="parameters">Parameters</option>
          <option value="followup">Follow-up</option>
        </select>
        <select value={patientFilter} onChange={(e) => setPatientFilter(e.target.value)} className="medical-select w-auto text-xs">
          <option value="">All Patients</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.id})</option>
          ))}
        </select>
        <span className="text-xs text-slate-400 ml-auto">Showing {visibleAlerts.length} alert(s)</span>
      </div>

      {/* Alerts List */}
      <div className="space-y-3">
        {visibleAlerts.length === 0 ? (
          <div className="medical-card text-center py-12 text-slate-500 text-sm">
            No alerts match the current filters.
          </div>
        ) : (
          visibleAlerts.map((alert) => {
            const styles = TYPE_STYLES[alert.type] || TYPE_STYLES.info
            return (
              <div
                key={alert.id}
                className={`flex flex-col sm:flex-row gap-4 rounded-xl border-l-4 ${styles.border} ${
                  alert.read ? 'bg-slate-50 opacity-75' : styles.bg
                } p-4 border border-slate-200`}
              >
                <div className="pt-0.5">{styles.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${styles.badge}`}>
                      {CATEGORY_LABEL[alert.category] || alert.category}
                    </span>
                    {alert.read && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-200 text-slate-600">Read</span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-800">{alert.patient}</p>
                  <p className="text-sm text-slate-600 mt-0.5">{alert.message}</p>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                    <Clock size={11} /> {alert.time}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/patients/${encodeURIComponent(alert.patient_id)}`)}
                    className="btn-outline text-xs py-1.5 px-3"
                  >
                    <ChevronRight size={13} /> View Patient
                  </button>
                  {!alert.read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(alert.id)}
                      className="btn-outline text-xs py-1.5 px-3"
                    >
                      <EyeOff size={13} /> Mark Read
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Live Critical Parameters Monitor */}
      <section className="space-y-3">
        <h2 className="section-title">Abnormal Parameter Threshold Monitor (Live DB)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {criticalParams.map((cp) => (
            <div key={cp.key} className="medical-card p-4 space-y-2">
              <p className="text-2xl font-extrabold text-[#1e3a5f]">{cp.count}</p>
              <p className="text-xs font-medium text-slate-600">{cp.label}</p>
              <button
                type="button"
                onClick={() => setExpandedParam(expandedParam === cp.key ? null : cp.key)}
                className="text-xs font-semibold text-teal-600 hover:underline"
              >
                {expandedParam === cp.key ? 'Hide Patients' : 'View Patients'}
              </button>
              {expandedParam === cp.key && (
                <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                  {cp.patients.length === 0 ? (
                    <p className="text-slate-400">None currently recorded.</p>
                  ) : (
                    cp.patients.map((pt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => navigate(`/doctor/reports?patientId=${encodeURIComponent(pt.id)}`)}
                        className="block w-full text-left p-1.5 rounded hover:bg-slate-50 text-slate-700"
                      >
                        <strong>{pt.name}</strong> ({pt.id}) · {pt.value}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* High-Risk Watchlist & Follow-up Scheduling */}
      <section className="medical-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title flex items-center gap-2">
            <User size={18} className="text-red-600" /> High-Risk Patient Watchlist
          </h2>
          <span className="text-xs text-slate-400">{highRiskPatients.length} patient(s)</span>
        </div>

        {highRiskPatients.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No patients currently flagged High Risk.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <th className="px-4 py-2.5 text-left">Patient</th>
                  <th className="px-4 py-2.5 text-left">Diabetes Risk</th>
                  <th className="px-4 py-2.5 text-left">CV Risk</th>
                  <th className="px-4 py-2.5 text-left">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {highRiskPatients.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {p.name} <span className="text-xs text-slate-400">({p.id})</span>
                    </td>
                    <td className="px-4 py-3"><RiskBadge level={p.diabetesRisk} /></td>
                    <td className="px-4 py-3"><RiskBadge level={p.cvRisk} /></td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setFollowUpTarget(p)
                          setFuTitle(`Clinical follow-up for ${p.name}`)
                          setFuDate(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0])
                        }}
                        className="btn-outline text-xs py-1.5 px-3"
                      >
                        <CalendarPlus size={13} /> Schedule Follow-up
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Follow-up Reminders Table */}
      <section className="medical-card">
        <h2 className="section-title mb-3">Scheduled Follow-up Reminders</h2>
        {followUps.length === 0 ? (
          <p className="text-xs text-slate-400">No follow-up reminders scheduled yet.</p>
        ) : (
          <div className="space-y-2">
            {followUps.map((f) => (
              <div key={f.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-800">{f.title}</p>
                  <p className="text-slate-500">{f.patient_name} ({f.patient_id}) · Due: {f.due_date} · Priority: {f.priority}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full font-semibold ${
                    f.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {f.status}
                  </span>
                  {f.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => handleCompleteFollowUp(f.id)}
                      className="btn-outline text-xs py-1 px-2.5"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Follow-up Modal */}
      {followUpTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateFollowUp} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#1e3a5f]">Schedule Follow-up ({followUpTarget.id})</h3>
              <button type="button" onClick={() => setFollowUpTarget(null)}><X size={18} /></button>
            </div>
            <div>
              <label className="medical-label">Follow-up Title</label>
              <input type="text" value={fuTitle} onChange={(e) => setFuTitle(e.target.value)} className="medical-input" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="medical-label">Due Date</label>
                <input type="date" value={fuDate} onChange={(e) => setFuDate(e.target.value)} className="medical-input" required />
              </div>
              <div>
                <label className="medical-label">Priority</label>
                <select value={fuPriority} onChange={(e) => setFuPriority(e.target.value)} className="medical-select">
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Routine">Routine</option>
                </select>
              </div>
            </div>
            <div>
              <label className="medical-label">Notes</label>
              <textarea value={fuNotes} onChange={(e) => setFuNotes(e.target.value)} rows={2} className="medical-input" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFollowUpTarget(null)} className="btn-outline text-xs">Cancel</button>
              <button type="submit" disabled={fuSaving} className="btn-teal text-xs">
                {fuSaving ? 'Saving…' : 'Save Reminder'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
