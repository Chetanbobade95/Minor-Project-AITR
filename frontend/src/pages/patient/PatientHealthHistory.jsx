import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { History, Download, Calendar, AlertCircle } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { formatDateIN, formatDateTimeIST } from '../../utils/indianLocalization'

export default function PatientHealthHistory() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, myProfile } = useApp()

  const [typeFilter, setTypeFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getPredictionHistory({
        prediction_type: typeFilter !== 'all' ? typeFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        limit: 100,
      })
      setItems(Array.isArray(res) ? res : [])
    } catch (err) {
      setError(err.message || 'Could not load health history.')
    } finally {
      setLoading(false)
    }
  }, [typeFilter, dateFrom, dateTo])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  // Keep trend strictly within one selected model type to avoid comparing incompatible models
  const trendData =
    typeFilter === 'all'
      ? []
      : [...items]
          .reverse()
          .map((item) => ({
            date: formatDateIN(item.created_at),
            score: item.probability,
          }))

  const handleDownloadPdf = async () => {
    const pid = user?.patient_id || myProfile?.id
    if (!pid) return
    try {
      await api.downloadReportPdf(pid, `Health-Report-${pid}.pdf`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <History className="w-6 h-6 text-teal-600" />
            {t('history.title')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{t('history.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold self-start"
        >
          <Download size={16} />
          {t('common.downloadPdf')}
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="medical-label">{t('history.filterType')}</label>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="medical-select">
            <option value="all">{t('history.allTypes')}</option>
            <option value="diabetes">{t('history.diabetes')}</option>
            <option value="cardiovascular">{t('history.cardiovascular')}</option>
          </select>
        </div>
        <div>
          <label className="medical-label">From</label>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="medical-input" />
        </div>
        <div>
          <label className="medical-label">To</label>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="medical-input" />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Trend Chart (shown only when a single check type is selected so incompatible models aren't mixed) */}
      {trendData.length > 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <h2 className="font-bold text-[#1e3a5f] text-base">{t('history.trendTitle')}</h2>
          <p className="text-xs text-slate-500">{t('history.trendNote')}</p>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trendData} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="score" stroke="#0d9488" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Records List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          {t('common.loading')}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">{t('history.empty')}</p>
          <button
            type="button"
            onClick={() => navigate('/patient/health-check')}
            className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold"
          >
            {t('patientHome.quickCheckBtn')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const label = item.prediction_type === 'diabetes' ? t('history.diabetes') : t('history.cardiovascular')
            const riskLabel =
              item.risk_level === 'High'
                ? t('wizard.riskHigh')
                : item.risk_level === 'Moderate'
                  ? t('wizard.riskModerate')
                  : t('wizard.riskLow')
            return (
              <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-bold text-[#1e3a5f] text-base">{label}</p>
                  <p className="text-xs text-[#64748B] flex items-center gap-1">
                    <Calendar size={12} /> {formatDateTimeIST(item.created_at)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {item.prediction_type === 'diabetes'
                      ? `Glucose: ${item.input_data?.glucose ?? '—'} mg/dL · BMI: ${item.input_data?.bmi ?? '—'}`
                      : `BP: ${item.input_data?.systolic_bp ?? '—'}/${item.input_data?.diastolic_bp ?? '—'} mmHg`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-bold text-[#1e3a5f] bg-slate-100 px-3 py-1 rounded-full">
                    {item.probability}% · {riskLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/patient/health-check/results/${item.id}`)}
                    className="px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                  >
                    {t('wizard.resultTitle')}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/patient/reports/${item.id}`)}
                    className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
                  >
                    {t('history.downloadReport')}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
