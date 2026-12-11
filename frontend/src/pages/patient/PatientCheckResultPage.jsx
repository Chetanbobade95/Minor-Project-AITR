import React, { useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  BookOpen,
  Download,
  RotateCcw,
  ShieldAlert,
  FileText,
  History,
  AlertCircle,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { formatDateTimeIST } from '../../utils/indianLocalization'
import LoadingSpinner from '../../components/LoadingSpinner'

export default function PatientCheckResultPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { user, myProfile } = useApp()

  const initialState = location.state?.resultData || null
  const [result, setResult] = useState(initialState)
  const [loading, setLoading] = useState(!initialState)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (initialState && String(initialState.prediction_id || initialState.id) === String(id)) {
      setResult(initialState)
      setLoading(false)
      return
    }
    let mounted = true
    setLoading(true)
    setError(null)
    api
      .getPredictionHistory({ limit: 100 })
      .then((list) => {
        if (!mounted) return
        const found = Array.isArray(list)
          ? list.find((item) => String(item.id) === String(id))
          : null
        if (!found) {
          setError('Assessment result not found in your health history.')
        } else {
          setResult({
            prediction_id: found.id,
            prediction_type: found.prediction_type,
            level: found.risk_level,
            probability: found.probability,
            factors: found.factors || [],
            recommendations: found.recommendations || [],
            imputed_fields: [],
            created_at: found.created_at,
          })
        }
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Unable to load assessment result.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [id, initialState])

  const handleDownloadReport = async () => {
    const pid = user?.patient_id || myProfile?.id
    if (!pid) return
    setDownloadingPdf(true)
    try {
      await api.downloadReportPdf(pid, `Health-Report-${pid}.pdf`)
    } catch (err) {
      setError(err.message || 'Could not download report PDF.')
    } finally {
      setDownloadingPdf(false)
    }
  }

  if (loading) {
    return (
      <div className="py-12">
        <LoadingSpinner message={t('common.loading')} />
      </div>
    )
  }

  if (error || !result) {
    return (
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-[#DC2626] mx-auto" />
        <p className="text-sm text-[#0F172A] font-medium">{error || 'Result not found.'}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/patient/history" className="btn-outline text-sm">
            <History size={15} /> {t('patientNav.history')}
          </Link>
          <Link to="/patient/health-check" className="btn-primary text-sm">
            {t('wizard.startAnother')}
          </Link>
        </div>
      </div>
    )
  }

  const styleMap = {
    High: { box: 'bg-red-50 border-red-200 text-[#DC2626]', label: t('wizard.riskHigh') },
    Moderate: { box: 'bg-amber-50 border-amber-200 text-[#D97706]', label: t('wizard.riskModerate') },
    Low: { box: 'bg-emerald-50 border-emerald-200 text-[#16A34A]', label: t('wizard.riskLow') },
  }
  const style = styleMap[result.level] || styleMap.Low

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">{t('wizard.resultTitle')}</h1>
          {result.created_at && (
            <p className="text-xs text-[#64748B] mt-1">{formatDateTimeIST(result.created_at)}</p>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
          <CheckCircle2 size={14} /> {t('wizard.savedNotice')}
        </span>
      </div>

      <div className={`p-5 rounded-2xl border-2 ${style.box} space-y-2`}>
        <p className="text-lg font-extrabold">{style.label}</p>
        <p className="text-sm text-[#0F172A]">{t('wizard.probabilityNote', { pct: result.probability })}</p>
      </div>

      {result.imputed_fields?.length > 0 && (
        <div className="p-4 rounded-xl bg-[#EFF6FF] border border-blue-200 text-xs sm:text-sm text-[#334155]">
          {t('wizard.imputedNotice', { fields: result.imputed_fields.join(', ') })}
        </div>
      )}

      {result.factors?.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="font-display font-bold text-base text-[#0F172A]">{t('wizard.factorsTitle')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {result.factors.slice(0, 4).map((f) => (
              <div key={f.feature || f.name} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm">
                <p className="font-bold text-[#0F172A]">{f.name}: {f.value} {f.unit || ''}</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {f.direction === 'positive' ? t('wizard.pushedHigher') : t('wizard.pushedLower')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.recommendations?.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="font-display font-bold text-base text-[#0F172A]">{t('wizard.nextStepsTitle')}</h2>
          <ul className="space-y-2">
            {result.recommendations.map((rec, i) => (
              <li key={i} className="p-3.5 rounded-xl bg-[#F0FDFA] border border-teal-200 text-sm text-[#0F172A]">
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950 space-y-2">
        <p><strong>{t('common.disclaimerTitle')}:</strong> {t('common.disclaimerBody')}</p>
        <p className="font-medium text-[#0F172A]">{t('wizard.consultDoctorAdvice')}</p>
        <p className="flex items-start gap-1.5 font-medium">
          <ShieldAlert size={16} className="text-[#D97706] flex-shrink-0 mt-0.5" />
          <span>{t('common.emergencyNotice')}</span>
        </p>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={handleDownloadReport}
          disabled={downloadingPdf}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-sm transition-colors"
        >
          <Download size={16} /> {downloadingPdf ? t('common.loading') : t('wizard.downloadReport')}
        </button>
        <Link
          to={`/patient/reports/${result.prediction_id || id}`}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold text-sm transition-colors"
        >
          <FileText size={16} /> {t('patientNav.reports')}
        </Link>
        <button
          type="button"
          onClick={() => navigate('/patient/health-guidance')}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A] font-semibold text-sm transition-colors"
        >
          <BookOpen size={16} /> {t('patientNav.guidance')}
        </button>
        <Link
          to="/patient/health-check"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#475569] font-semibold text-sm transition-colors"
        >
          <RotateCcw size={16} /> {t('wizard.startAnother')}
        </Link>
      </div>
    </div>
  )
}
