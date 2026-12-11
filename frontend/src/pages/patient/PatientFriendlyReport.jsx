import React, { useEffect, useState, useCallback } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { FileText, Download, Printer, AlertCircle, Stethoscope } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { formatDateTimeIST } from '../../utils/indianLocalization'

export default function PatientFriendlyReport() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id: reportParamId } = useParams()
  const { user, myProfile } = useApp()

  const patientId = user?.patient_id || myProfile?.id
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState(null)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const loadReport = useCallback(async () => {
    if (!patientId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await api.getReport(patientId)
      setReport(data)
    } catch (err) {
      setError(err.message || 'Could not load your health report.')
    } finally {
      setLoading(false)
    }
  }, [patientId])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const handleDownloadPdf = async () => {
    if (!patientId || !report) return
    setDownloading(true)
    try {
      await api.downloadReportPdf(patientId, `${report.report_id}.pdf`)
    } catch (err) {
      setError(err.message)
    } finally {
      setDownloading(false)
    }
  }

  const p = report?.patient

  const riskLabel = (level) => {
    if (level === 'High') return t('wizard.riskHigh')
    if (level === 'Moderate') return t('wizard.riskModerate')
    if (level === 'Low') return t('wizard.riskLow')
    return t('patientHome.notCheckedYet')
  }

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <FileText className="w-6 h-6 text-[#0D9488]" />
            {t('patientNav.reports')}
          </h1>
          <p className="text-sm text-[#64748B]">
            {report?.report_id || ''}
            {reportParamId ? ` · Assessment #${reportParamId}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {reportParamId && (
            <Link
              to={`/patient/health-check/results/${reportParamId}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold"
            >
              {t('wizard.resultTitle')}
            </Link>
          )}
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading || !report}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            <Download size={16} />
            {downloading ? t('common.loading') : t('common.downloadPdf')}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!report}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold"
          >
            <Printer size={16} />
            {t('common.printReport')}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2 print:hidden">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          {t('common.loading')}
        </div>
      ) : !report || !p ? (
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
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print:border-none">
          <div className="bg-[#0F172A] text-white px-7 py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Stethoscope size={24} className="text-[#0D9488]" />
              <div>
                <h2 className="font-display font-bold text-lg text-white">{t('brand')} — Personal Health Report</h2>
                <p className="text-xs text-slate-300">{report.report_id}</p>
              </div>
            </div>
            <p className="text-xs text-slate-200">{formatDateTimeIST(report.generated_at)}</p>
          </div>

          <div className="p-7 space-y-6">
            {/* Patient Information */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#1e3a5f] border-b border-slate-200 pb-1.5">
                Patient Information &amp; Recorded Measurements
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                {[
                  ['Health ID', p.id],
                  ['Name', p.name],
                  ['Age / Gender', `${p.age} ${t('common.years')} · ${p.gender}`],
                  ['Height / Weight', p.height_cm && p.weight_kg ? `${p.height_cm} cm / ${p.weight_kg} kg` : t('common.notAvailable')],
                  ['Body Mass Index (BMI)', p.bmi != null ? `${p.bmi} kg/m²` : t('common.notAvailable')],
                  ['Blood Pressure', p.systolic_bp ? `${p.systolic_bp}/${p.diastolic_bp || '-'} mmHg` : t('common.notAvailable')],
                ].map(([label, val]) => (
                  <div key={label} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="font-semibold text-[#1e3a5f] mt-0.5">{val}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Assessments */}
            {[
              { title: t('patientHome.latestDiabetes'), data: report.diabetes },
              { title: t('patientHome.latestHeart'), data: report.cardiovascular },
            ].map(({ title, data }) => (
              <section key={title} className="space-y-2.5">
                <h3 className="text-sm font-bold uppercase tracking-wide text-[#1e3a5f] border-b border-slate-200 pb-1.5">
                  {title}
                </h3>
                {!data ? (
                  <p className="text-sm text-slate-500">{t('patientHome.notCheckedYet')}</p>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A] text-base">{riskLabel(data.level)} ({data.probability}%)</span>
                      <span className="text-xs text-[#64748B]">
                        {data.model} (v{data.model_version}) · {formatDateTimeIST(data.created_at)}
                      </span>
                    </div>
                    {data.factors?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-600 mb-1">{t('wizard.factorsTitle')}:</p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                          {data.factors.slice(0, 4).map((f) => (
                            <li key={f.feature || f.name} className="bg-white p-2 rounded-lg border border-slate-200">
                              <strong>{f.name}:</strong> {f.value} {f.unit || ''} ({f.direction === 'positive' ? t('wizard.pushedHigher') : t('wizard.pushedLower')})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </section>
            ))}

            {/* Historical Assessments & Recorded Tracker Vitals (with Date Filter) */}
            {(report.prediction_history?.length > 0 || report.recent_measurements?.length > 0) && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-[#1e3a5f]">
                    {t('history.title')} &amp; {t('tracker.title')}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs print:hidden">
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="border border-slate-200 rounded-lg px-2 py-1"
                      aria-label={t('tracker.fromDate')}
                    />
                    <span>–</span>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="border border-slate-200 rounded-lg px-2 py-1"
                      aria-label={t('tracker.toDate')}
                    />
                  </div>
                </div>
                {report.prediction_history?.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    {report.prediction_history
                      .filter((h) => {
                        const iso = (h.created_at || '').slice(0, 10)
                        if (dateFrom && iso < dateFrom) return false
                        if (dateTo && iso > dateTo) return false
                        return true
                      })
                      .slice(0, 6)
                      .map((h) => (
                        <div key={h.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between gap-2">
                          <span className="capitalize font-semibold text-[#0F172A]">
                            {h.prediction_type} ({h.model_name || 'ML'})
                          </span>
                          <span className="text-[#475569]">
                            {riskLabel(h.risk_level)} ({h.probability}%) · {formatDateTimeIST(h.created_at)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
                {report.recent_measurements?.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    {report.recent_measurements
                      .filter((m) => {
                        const iso = (m.measured_at || '').slice(0, 10)
                        if (dateFrom && iso < dateFrom) return false
                        if (dateTo && iso > dateTo) return false
                        return true
                      })
                      .slice(0, 5)
                      .map((m) => (
                        <div key={m.id} className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex flex-wrap justify-between gap-2">
                          <span className="text-[#0F172A]">
                            {m.blood_sugar != null ? `${t('tracker.sugarShort')}: ${m.blood_sugar} mg/dL (${m.sugar_context}) · ` : ''}
                            {m.systolic_bp != null ? `BP: ${m.systolic_bp}/${m.diastolic_bp} mmHg · ` : ''}
                            {m.weight_kg != null ? `${m.weight_kg} kg` : ''}
                          </span>
                          <span className="text-[#64748B]">{formatDateTimeIST(m.measured_at)}</span>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            )}

            {/* Suggested Next Steps */}
            <section className="space-y-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#1e3a5f] border-b border-slate-200 pb-1.5">
                {t('wizard.nextStepsTitle')}
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                {report.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </section>

            {/* Disclaimer */}
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>{t('common.disclaimerTitle')}:</strong> {t('common.disclaimerBody')}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
