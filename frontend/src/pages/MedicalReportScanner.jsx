import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileScan, Upload, CheckCircle2, AlertCircle, FileText, ArrowRight, ShieldCheck, RefreshCw,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

export default function MedicalReportScanner() {
  const navigate = useNavigate()
  const { t, trTerm, trStatus } = useLanguage()

  const [file, setFile] = useState(null)
  const [consent, setConsent] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [activeReport, setActiveReport] = useState(null)
  const [editedItems, setEditedItems] = useState([])
  const [history, setHistory] = useState([])
  const [error, setError] = useState(null)
  const [message, setMessage] = useState(null)

  const loadHistory = async () => {
    try {
      const list = await api.listMedicalReports()
      setHistory(Array.isArray(list) ? list : [])
    } catch {
      setHistory([])
    }
  }

  useEffect(() => {
    loadHistory()
  }, [])

  const selectReport = async (repId) => {
    setError(null)
    try {
      const detail = await api.getMedicalReportDetail(repId)
      setActiveReport(detail)
      setEditedItems(
        (detail.values || []).map((v) => ({
          parameter_name: v.parameter_name,
          value: v.extracted_value || '',
          unit: v.unit || '',
          confidence: v.confidence,
          reference_range: v.reference_range || '',
          status: v.status,
          confirmed_by_user: v.confirmed_by_user,
        }))
      )
    } catch (err) {
      setError(err.message || 'Could not load report details.')
    }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) {
      setError(t('scanner.errSelectFile'))
      return
    }
    if (!consent) {
      setError(t('scanner.errConsent'))
      return
    }
    setUploading(true)
    setError(null)
    setMessage(null)
    try {
      const uploaded = await api.uploadMedicalReport(file, consent)
      setActiveReport(uploaded)
      setEditedItems(
        (uploaded.values || []).map((v) => ({
          parameter_name: v.parameter_name,
          value: v.extracted_value || '',
          unit: v.unit || '',
          confidence: v.confidence,
          reference_range: v.reference_range || '',
          status: v.status,
          confirmed_by_user: v.confirmed_by_user,
        }))
      )
      setMessage(t('scanner.msgExtracted'))
      setFile(null)
      await loadHistory()
    } catch (err) {
      setError(err.message || 'Upload and extraction failed.')
    } finally {
      setUploading(false)
    }
  }

  const handleValueChange = (idx, val) => {
    setEditedItems((prev) => prev.map((item, i) => (i === idx ? { ...item, value: val } : item)))
  }

  const handleConfirm = async () => {
    if (!activeReport) return
    setConfirming(true)
    setError(null)
    setMessage(null)
    try {
      const res = await api.confirmMedicalReport(
        activeReport.id,
        editedItems.map((it) => ({
          parameter_name: it.parameter_name,
          value: it.value,
          unit: it.unit,
        }))
      )
      setActiveReport(res)
      setEditedItems(
        (res.values || []).map((v) => ({
          parameter_name: v.parameter_name,
          value: v.extracted_value || '',
          unit: v.unit || '',
          confidence: v.confidence,
          reference_range: v.reference_range || '',
          status: v.status,
          confirmed_by_user: v.confirmed_by_user,
        }))
      )
      setMessage(t('scanner.msgConfirmed'))
      await loadHistory()
    } catch (err) {
      setError(err.message || 'Could not confirm extracted parameters.')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 mb-1">
          <FileScan className="w-4 h-4" /> {t('scanner.badge')}
        </div>
        <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('scanner.title')}</h1>
        <p className="text-xs text-slate-500 mt-1">{t('scanner.subtitle')}</p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          <form onSubmit={handleUpload} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('scanner.uploadTitle')}</h2>
            <label className="block border-2 border-dashed border-slate-200 hover:border-teal-500 rounded-xl p-5 text-center cursor-pointer transition-colors bg-slate-50/50">
              <Upload className="w-7 h-7 text-teal-600 mx-auto mb-2" />
              <span className="text-xs font-semibold text-slate-700 block">
                {file ? file.name : t('scanner.chooseFile')}
              </span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded text-teal-600"
              />
              <span>{t('scanner.consentLabel')}</span>
            </label>

            <button
              type="submit"
              disabled={uploading || !file}
              className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {uploading ? t('scanner.scanning') : t('scanner.scanBtn')}
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1e3a5f]">{t('scanner.historyTitle', { count: history.length })}</h2>
              <button type="button" onClick={loadHistory} className="text-slate-400 hover:text-slate-600">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">{t('scanner.noHistory')}</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {history.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => selectReport(rep.id)}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-colors ${
                      activeReport?.id === rep.id ? 'border-teal-600 bg-teal-50/70' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 truncate flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
                        {rep.original_filename}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex-shrink-0 ${
                        rep.extraction_status === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {rep.extraction_status === 'confirmed' ? t('common.confirmed') : t('common.pendingReview')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{rep.created_at?.slice(0, 10)}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          {!activeReport ? (
            <div className="py-16 text-center space-y-2">
              <FileScan className="w-10 h-10 text-slate-300 mx-auto" />
              <h2 className="text-base font-bold text-slate-700">{t('scanner.noSelectedTitle')}</h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto">{t('scanner.noSelectedDesc')}</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#1e3a5f]">{activeReport.original_filename}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {trStatus(activeReport.extraction_status)}
                    {activeReport.engine ? ` · ${activeReport.engine}` : ''}
                    {activeReport.report_date_detected ? ` · ${activeReport.report_date_detected}` : ''}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full">
                  <ShieldCheck className="w-4 h-4" /> {t('scanner.humanConfirmBadge')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase text-left">
                      <th className="py-2 pr-3">{t('scanner.colParam')}</th>
                      <th className="py-2 pr-3">{t('scanner.colValue')}</th>
                      <th className="py-2 pr-3">{t('scanner.colUnit')}</th>
                      <th className="py-2 pr-3">{t('scanner.colRef')}</th>
                      <th className="py-2">{t('scanner.colConf')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {editedItems.map((item, idx) => (
                      <tr key={item.parameter_name}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-800">{trTerm(item.parameter_name)}</td>
                        <td className="py-2.5 pr-3">
                          <input
                            type="text"
                            value={item.value}
                            onChange={(e) => handleValueChange(idx, e.target.value)}
                            placeholder={t('scanner.notDetected')}
                            className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-teal-500 outline-none"
                          />
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{item.unit || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{item.reference_range || '—'}</td>
                        <td className="py-2.5">
                          {item.value ? (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">
                              {item.confidence ? `${Math.round(item.confidence * 100)}%` : trStatus('edited')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">{t('common.missing')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={confirming}
                  className="px-5 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#162d4a] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {confirming ? t('scanner.confirmingBtn') : t('scanner.confirmBtn')}
                </button>

                {activeReport.extraction_status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => navigate('/app/assess/unified')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                  >
                    {t('scanner.runWithConfirmed')} <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
