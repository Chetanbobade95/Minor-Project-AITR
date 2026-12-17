import React, { useEffect, useState } from 'react'
import { Users, FileText, ShieldCheck, AlertCircle, Activity } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'

export default function DoctorPatients() {
  const { t, trTerm } = useLanguage()
  const [patients, setPatients] = useState([])
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    api.getDoctorPatients()
      .then((res) => {
        if (!active) return
        const list = Array.isArray(res) ? res : []
        setPatients(list)
        if (list.length > 0) {
          handleSelect(list[0].id)
        }
      })
      .catch((err) => active && setError(err.message || 'Unable to load authorized patients.'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const handleSelect = async (patientId) => {
    setSelected(patientId)
    setDetailLoading(true)
    setError(null)
    try {
      const res = await api.getDoctorPatientDetail(patientId)
      setDetail(res)
    } catch (err) {
      setError(err.message || 'Access denied or failed to load patient records.')
      setDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#103B70]">{t('doctorPortal.patientsHeader')}</h1>
          <p className="text-xs text-[#71849A] mt-1">{t('doctorPortal.patientsSubtitle')}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF4FF] border border-[#35B9D8]/30 text-xs font-semibold text-[#103B70]">
          <ShieldCheck className="w-4 h-4 text-[#1557A6]" /> {t('doctorPortal.consentGated')}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
      ) : patients.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-800">{t('doctorPortal.noSharedPatients')}</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">{t('doctorPortal.noSharedPatientsDesc')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
              {t('doctorPortal.authPatients')} ({patients.length})
            </h2>
            {patients.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelect(p.id)}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  selected === p.id
                    ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{p.name}</span>
                  <span className={`text-[11px] font-mono ${selected === p.id ? 'text-teal-300' : 'text-slate-400'}`}>
                    {p.id}
                  </span>
                </div>
                <div className={`text-xs mt-1 ${selected === p.id ? 'text-slate-200' : 'text-slate-500'}`}>
                  {p.age} {t('common.years')} · {trTerm(p.gender)} · BMI {p.bmi || '—'}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 glass-panel p-6 space-y-5">
            {detailLoading ? (
              <div className="py-12 text-center text-xs text-[#71849A]">{t('common.loading')}</div>
            ) : !detail ? (
              <div className="py-12 text-center text-xs text-[#71849A]">{t('reports.selectTitle')}</div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1557A6]/10">
                  <div>
                    <h2 className="text-lg font-bold text-[#103B70]">{detail.patient?.name}</h2>
                    <p className="text-xs text-[#71849A]">
                      ID: <span className="font-mono font-semibold text-[#1557A6]">{detail.patient?.id}</span> ·{' '}
                      {detail.patient?.age} {t('common.years')} · {trTerm(detail.patient?.gender)} · BP{' '}
                      {detail.patient?.systolic_bp}/{detail.patient?.diastolic_bp} mmHg
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <RiskBadge level={detail.patient?.diabetesRisk} />
                    <RiskBadge level={detail.patient?.cvRisk} />
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#71849A] mb-2 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#1557A6]" /> {t('history.predictionsTitle', { count: detail.predictions?.length || 0 })}
                  </h3>
                  {detail.predictions?.length ? (
                    <div className="space-y-2">
                      {detail.predictions.map((pr) => (
                        <div key={pr.id} className="rounded-xl bg-[#EAF4FF]/60 border border-[#1557A6]/12 p-3 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-semibold capitalize text-[#18324D]">{pr.prediction_type}</span>
                            <div className="text-[11px] text-[#71849A]">
                              {pr.created_at?.slice(0, 10)} · {pr.model_name || pr.model_source}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <RiskBadge level={pr.risk_level} />
                            <span className="font-bold text-[#103B70]">{pr.probability}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#71849A]">{t('history.noPredictions')}</p>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#71849A] mb-2 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#35B9D8]" /> {t('history.recordsTitle', { count: detail.health_records?.length || 0 })}
                  </h3>
                  {detail.health_records?.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-[#1557A6]/10 text-[#71849A] text-left">
                            <th className="py-1.5 pr-2">{t('appointments.date')}</th>
                            <th className="py-1.5 pr-2">BP</th>
                            <th className="py-1.5 pr-2">{trTerm('Glucose')}</th>
                            <th className="py-1.5 pr-2">BMI</th>
                            <th className="py-1.5">{trTerm('Cholesterol')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1557A6]/10">
                          {detail.health_records.map((hr) => (
                            <tr key={hr.id}>
                              <td className="py-2 pr-2 text-[#71849A]">{hr.recorded_at?.slice(0, 10)}</td>
                              <td className="py-2 pr-2">{hr.systolic_bp ? `${hr.systolic_bp}/${hr.diastolic_bp}` : '—'}</td>
                              <td className="py-2 pr-2">{hr.glucose ?? '—'}</td>
                              <td className="py-2 pr-2">{hr.bmi ?? '—'}</td>
                              <td className="py-2">{hr.cholesterol ?? '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-[#71849A]">{t('history.noRecords')}</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
