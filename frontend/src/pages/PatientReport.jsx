import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText, Download, Printer, User, Activity, Heart,
  AlertTriangle, CheckCircle, Clock, ChevronRight,
  Shield, Lock
} from 'lucide-react'
import RiskBadge from '../components/RiskBadge'
import DemoBanner from '../components/DemoBanner'
import LoadingSpinner from '../components/LoadingSpinner'
import BrandLogo from '../components/BrandLogo'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

function SectionHeader({ icon: Icon, title, color = 'text-[#1e3a5f]' }) {
  return (
    <div className="flex items-center gap-2 pb-2 mb-4 border-b border-slate-200">
      <Icon size={17} className={color} />
      <h3 className={`text-sm font-bold uppercase tracking-wider ${color}`}>{title}</h3>
    </div>
  )
}

function AssessmentBlock({ title, icon, color, assessment, emptyRoute, emptyLabel }) {
  const { t, td, trTerm } = useLanguage()
  return (
    <section>
      <SectionHeader icon={icon} title={title} color={color} />
      {!assessment ? (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-slate-600">{t('reports.noRecordedFor', { title: title.toLowerCase() })}</p>
          <Link to={emptyRoute} className="btn-outline whitespace-nowrap">{emptyLabel}</Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-6 flex-wrap">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{t('reports.screeningLevel')}</p>
              <RiskBadge level={assessment.level} />
            </div>
            <div className="h-10 w-px bg-slate-200" />
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{t('reports.scoreLabel')}</p>
              <span className={`text-3xl font-black ${
                assessment.probability >= 65 ? 'text-red-600' :
                assessment.probability >= 35 ? 'text-amber-600' : 'text-emerald-600'
              }`}>{assessment.probability}%</span>
            </div>
            <div className="flex-1 min-w-[160px]">
              <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    assessment.probability >= 65 ? 'bg-red-500' :
                    assessment.probability >= 35 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(Math.max(assessment.probability, 0), 100)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">{td(assessment.model)}</p>
            </div>
          </div>

          {assessment.factors?.length > 0 && (() => {
            const totalContrib = assessment.factors.reduce((s, x) => s + Math.abs(x.contribution || 0), 0) || 1
            return (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">{t('reports.topFactors')}</p>
              <ul className="space-y-1.5">
                {assessment.factors.slice(0, 5).map((f, i) => (
                  <li key={i} className="flex items-center justify-between text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                    <span className="flex items-center gap-2">
                      <ChevronRight size={14} className="text-teal-600" />
                      <span className="font-medium">{trTerm(f.name)}</span>
                      <span className="text-xs text-slate-500">({f.value}{f.unit ? ` ${f.unit}` : ''})</span>
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {t('reports.weight')}: {((Math.abs(f.contribution) / totalContrib) * 100).toFixed(0)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            )
          })()}
        </div>
      )}
    </section>
  )
}

export default function PatientReport() {
  const { patients, isAuthenticated, user } = useApp()
  const { t, td, trTerm } = useLanguage()
  const [selectedId, setSelectedId] = useState(null)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!selectedId && patients.length > 0) {
      setSelectedId(patients[0].id)
    }
  }, [patients, selectedId])

  useEffect(() => {
    if (!selectedId || !isAuthenticated) {
      setReport(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    api.getReport(selectedId)
      .then((data) => {
        if (!cancelled) setReport(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load clinical report.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [selectedId, isAuthenticated])

  if (!isAuthenticated) {
    return (
      <div className="medical-card max-w-xl mx-auto text-center py-12 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 text-[#1e3a5f] flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-[#1e3a5f]">{t('reports.signInTitle')}</h1>
        <p className="text-sm text-slate-500">
          {t('reports.signInDesc')}
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/login" className="btn-teal">{t('common.signIn')}</Link>
          <Link to="/register" className="btn-outline">{t('common.createAccount')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col lg:flex-row min-h-[75vh] bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 print:bg-white print:block">
      {/* Left Patient List Panel */}
      <aside className="w-full lg:w-72 flex-shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col print:hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-[#0f1f38] to-[#1e3a5f]">
          <h2 className="text-white font-bold text-sm uppercase tracking-widest flex items-center gap-2">
            <User size={15} /> {t('reports.sidebarTitle')}
          </h2>
          <p className="text-slate-300 text-xs mt-0.5">{t('reports.recordsFor', { count: patients.length, role: trTerm(user?.role) })}</p>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-64 lg:max-h-none">
          {patients.length === 0 ? (
            <p className="text-xs text-slate-400 p-5 text-center">{t('reports.noPatients')}</p>
          ) : (
            patients.map(p => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left px-4 py-3.5 transition-all hover:bg-blue-50 ${
                  selectedId === p.id ? 'bg-blue-50 border-l-4 border-[#1e3a5f]' : 'border-l-4 border-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-400">{p.id} · {p.age} {t('common.years')} · {trTerm(p.gender)}</p>
                  </div>
                  <ChevronRight size={14} className="text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Report Area */}
      <div className="flex-1 p-6 overflow-y-auto print:p-0">
        <DemoBanner />

        {loading && (
          <div className="medical-card"><LoadingSpinner message={t('reports.loadingReport')} /></div>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
            <AlertTriangle size={16} />
            <span>{td(error)}</span>
          </div>
        )}

        {!loading && !error && !report && (
          <div className="medical-card text-center py-16">
            <FileText size={36} className="text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-700">{t('reports.selectTitle')}</h3>
            <p className="text-sm text-slate-400 mt-1">{t('reports.selectDesc')}</p>
          </div>
        )}

        {!loading && report && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3 print:hidden">
              <div>
                <h2 className="text-lg font-bold text-[#1e3a5f]">{t('reports.title')}</h2>
                <p className="text-xs text-slate-500">{report.patient.name} · {report.report_id}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    try {
                      const blob = await api.downloadReportPdf(report.patient.id)
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = `MediPredict_${report.report_id}.pdf`
                      a.click()
                      URL.revokeObjectURL(url)
                    } catch {
                      window.print()
                    }
                  }}
                  className="btn-primary text-xs py-2 px-4"
                >
                  <Download size={14} /> {t('reports.downloadPdf')}
                </button>
                <button onClick={() => window.print()} className="btn-outline text-xs">
                  <Printer size={14} /> {t('reports.print')}
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-card border border-slate-200 overflow-hidden">
              <div className="px-6 py-5 bg-gradient-to-r from-[#0f1f38] to-[#1e3a5f] text-white flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <BrandLogo className="w-11 h-11" />
                  <div>
                    <p className="font-bold text-base">{t('reports.summaryBanner')}</p>
                    <p className="text-xs text-slate-300">{report.report_id}</p>
                  </div>
                </div>
                <div className="text-xs text-slate-300 flex items-center gap-1.5">
                  <Clock size={12} />
                  {new Date(report.generated_at).toLocaleString()}
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Patient Details */}
                <section>
                  <SectionHeader icon={User} title={t('reports.patientDetails')} />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-100 text-sm">
                    <div><p className="text-xs text-slate-400">{t('reports.patientId')}</p><p className="font-semibold">{report.patient.id}</p></div>
                    <div><p className="text-xs text-slate-400">{t('reports.name')}</p><p className="font-semibold">{report.patient.name}</p></div>
                    <div><p className="text-xs text-slate-400">{t('reports.ageGender')}</p><p className="font-semibold">{report.patient.age} / {trTerm(report.patient.gender)}</p></div>
                    <div><p className="text-xs text-slate-400">{t('reports.bmi')}</p><p className="font-semibold">{report.patient.bmi ?? '—'}</p></div>
                  </div>
                </section>

                <AssessmentBlock
                  title={t('reports.diabTitle')}
                  icon={Activity}
                  color="text-teal-700"
                  assessment={report.diabetes}
                  emptyRoute="/app/predict/diabetes"
                  emptyLabel={t('reports.runDiab')}
                />

                <AssessmentBlock
                  title={t('reports.cvTitle')}
                  icon={Heart}
                  color="text-rose-700"
                  assessment={report.cardiovascular}
                  emptyRoute="/app/predict/cardiovascular"
                  emptyLabel={t('reports.runCv')}
                />

                <section>
                  <SectionHeader icon={Shield} title={t('reports.recsTitle')} color="text-teal-700" />
                  <ul className="space-y-2">
                    {(report.recommendations || []).map((rec, i) => (
                      <li key={i} className="flex items-start gap-2.5 p-3 rounded-xl bg-teal-50 border border-teal-100 text-sm text-slate-700">
                        <CheckCircle size={16} className="text-teal-600 flex-shrink-0 mt-0.5" />
                        <span>{td(rec)}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800 flex items-start gap-2.5">
                  <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <p>{td(report.disclaimer)}</p>
                </section>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
