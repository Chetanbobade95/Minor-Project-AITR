import React, { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  FileText,
  Download,
  Printer,
  User,
  Activity,
  Heart,
  AlertTriangle,
  Stethoscope,
  Shield,
  ChevronRight,
  Clock,
} from 'lucide-react'
import RiskBadge from '../components/RiskBadge'
import DemoBanner from '../components/DemoBanner'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import { formatDateTimeIST } from '../utils/indianLocalization'

function PredictionSection({ title, icon: Icon, pred, accentClass, patientId, type }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
        <Icon size={18} className={accentClass} />
        <h3 className="text-sm font-bold uppercase tracking-wide text-[#1e3a5f]">{title}</h3>
      </div>

      {!pred ? (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Not Available — No {type} prediction has been saved for this patient yet.</span>
          <Link to={`/doctor/predictions/${type}?patientId=${encodeURIComponent(patientId)}`} className="text-teal-700 font-semibold hover:underline">
            Run Assessment →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Model Output Probability</p>
              <p className="text-3xl font-black text-[#1e3a5f]">{pred.probability}%</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Risk Category</p>
              <RiskBadge level={pred.level} />
            </div>
            <div className="text-xs text-slate-500">
              <p><strong>Model:</strong> {pred.model}</p>
              <p><strong>Version:</strong> {pred.model_version}</p>
              <p><strong>Assessed:</strong> {formatDateTimeIST(pred.created_at, 'Not Available')}</p>
            </div>
          </div>

          {pred.factors?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-1.5">
                Top Contributing Factors ({pred.shap_available ? 'SHAP Values' : 'Attribution'})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {pred.factors.slice(0, 6).map((f) => (
                  <div key={f.feature || f.name} className="p-2.5 rounded-lg border border-slate-200 text-xs flex justify-between items-center">
                    <span className="font-medium text-slate-700">
                      {f.name}: <strong>{f.value} {f.unit || ''}</strong>
                    </span>
                    {f.shap_value != null && (
                      <span className={`font-mono font-semibold ${f.shap_value >= 0 ? 'text-red-600' : 'text-teal-700'}`}>
                        {f.shap_value >= 0 ? '+' : ''}{f.shap_value}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default function PatientReport() {
  const { patients } = useApp()
  const [searchParams] = useSearchParams()

  const [selectedId, setSelectedId] = useState(searchParams.get('patientId') || '')
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const paramId = searchParams.get('patientId')
    if (paramId) {
      setSelectedId(paramId)
    } else if (!selectedId && patients.length > 0) {
      setSelectedId(patients[0].id)
    }
  }, [searchParams, patients, selectedId])

  const loadReport = useCallback(async () => {
    if (!selectedId) {
      setReport(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await api.getReport(selectedId)
      setReport(data)
    } catch (err) {
      setError(err.message || 'Failed to generate patient report.')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }, [selectedId])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const handleDownloadPdf = async () => {
    if (!selectedId || !report) return
    setDownloading(true)
    setError(null)
    try {
      await api.downloadReportPdf(selectedId, `${report.report_id}.pdf`)
    } catch (err) {
      setError(err.message || 'Failed to download PDF.')
    } finally {
      setDownloading(false)
    }
  }

  const p = report?.patient

  return (
    <div className="flex flex-col lg:flex-row gap-6 pb-10 print:block">
      {/* Left Patient Picker */}
      <aside className="w-full lg:w-72 flex-shrink-0 bg-white rounded-2xl border border-slate-200 overflow-hidden self-start print:hidden">
        <div className="px-4 py-3.5 bg-[#1e3a5f] text-white">
          <h2 className="text-sm font-bold flex items-center gap-2"><User size={15} /> Select Patient</h2>
          <p className="text-xs text-slate-300">{patients.length} registered records</p>
        </div>
        <div className="max-h-96 lg:max-h-[70vh] overflow-y-auto divide-y divide-slate-100">
          {patients.length === 0 ? (
            <p className="p-4 text-xs text-slate-400">No patients registered.</p>
          ) : (
            patients.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => setSelectedId(pt.id)}
                className={`w-full text-left px-4 py-3 transition-colors hover:bg-slate-50 ${
                  selectedId === pt.id ? 'bg-teal-50 border-l-4 border-teal-600' : 'border-l-4 border-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{pt.name}</p>
                    <p className="text-xs text-slate-400">{pt.id} · {pt.age}y · {pt.gender}</p>
                  </div>
                  <ChevronRight size={14} className="text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Report */}
      <div className="flex-1 space-y-5">
        <div className="print:hidden"><DemoBanner /></div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2 print:hidden">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {!selectedId && (
          <div className="medical-card text-center py-16">
            <FileText size={36} className="text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-600">Select a patient to view their dynamic clinical report.</p>
          </div>
        )}

        {loading && (
          <div className="medical-card py-16 text-center text-sm text-slate-500">
            Generating live clinical report from database…
          </div>
        )}

        {report && !loading && p && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div>
                <h1 className="text-xl font-bold text-[#1e3a5f]">Dynamic Clinical Report</h1>
                <p className="text-xs text-slate-500">{p.name} · {report.report_id}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleDownloadPdf} disabled={downloading} className="btn-primary text-xs">
                  <Download size={14} /> {downloading ? 'Generating PDF…' : 'Download PDF'}
                </button>
                <button type="button" onClick={() => window.print()} className="btn-outline text-xs">
                  <Printer size={14} /> Print A4
                </button>
              </div>
            </div>

            {/* A4 Report Sheet */}
            <div className="bg-white rounded-2xl shadow-card border border-slate-200 overflow-hidden print:shadow-none print:border-none">
              <div className="bg-[#1e3a5f] text-white px-7 py-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center">
                    <Stethoscope size={20} className="text-teal-300" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold">MediPredict AI — Clinical Summary Report</h2>
                    <p className="text-xs text-slate-300">Decision Support Output · Synthetic/Educational Record</p>
                  </div>
                </div>
                <div className="text-xs text-right text-slate-200 space-y-0.5">
                  <p><strong>Report ID:</strong> {report.report_id}</p>
                  <p><strong>Generated:</strong> {formatDateTimeIST(report.generated_at)}</p>
                </div>
              </div>

              <div className="p-7 space-y-6">
                {/* Patient Demographics */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                    <User size={18} className="text-[#1e3a5f]" />
                    <h3 className="text-sm font-bold uppercase tracking-wide text-[#1e3a5f]">Patient Demographics &amp; Vitals</h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    {[
                      ['Patient ID', p.id],
                      ['Full Name', p.name],
                      ['Age / Gender', `${p.age} yrs / ${p.gender}`],
                      ['Height / Weight', p.height_cm && p.weight_kg ? `${p.height_cm} cm / ${p.weight_kg} kg` : 'Not Available'],
                      ['BMI', p.bmi != null ? `${p.bmi} kg/m²` : 'Not Available'],
                      ['Blood Pressure', p.systolic_bp ? `${p.systolic_bp}/${p.diastolic_bp || '-'} mmHg` : 'Not Available'],
                      ['Smoking / Alcohol', `${p.smoking || 'Not Available'} / ${p.alcohol || 'Not Available'}`],
                      ['Physical Activity', p.physical_activity || 'Not Available'],
                      ['Record Completeness', `${p.data_completeness ?? 0}%`],
                    ].map(([label, val]) => (
                      <div key={label} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                        <p className="text-slate-400 uppercase text-[10px] font-semibold">{label}</p>
                        <p className="font-semibold text-slate-800 mt-0.5">{val}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <PredictionSection
                  title="Type-2 Diabetes Risk Assessment"
                  icon={Activity}
                  pred={report.diabetes}
                  accentClass="text-teal-600"
                  patientId={p.id}
                  type="diabetes"
                />

                <PredictionSection
                  title="Cardiovascular Risk Assessment"
                  icon={Heart}
                  pred={report.cardiovascular}
                  accentClass="text-red-500"
                  patientId={p.id}
                  type="cardiovascular"
                />

                {/* Overall Risk & Recommendations */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                    <Shield size={18} className="text-[#1e3a5f]" />
                    <h3 className="text-sm font-bold uppercase tracking-wide text-[#1e3a5f]">Overall Summary &amp; Recommendations</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 font-semibold">Overall Risk Status:</span>
                    <RiskBadge level={report.overall_risk} />
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
                    {report.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </section>

                {/* Prediction History */}
                {report.prediction_history?.length > 0 && (
                  <section className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                      <Clock size={13} /> Saved Prediction History ({report.prediction_history.length})
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2 text-left">Type</th>
                            <th className="px-3 py-2 text-left">Score</th>
                            <th className="px-3 py-2 text-left">Risk</th>
                            <th className="px-3 py-2 text-left">Model</th>
                            <th className="px-3 py-2 text-left">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.prediction_history.map((h) => (
                            <tr key={h.id}>
                              <td className="px-3 py-2 capitalize font-medium">{h.prediction_type}</td>
                              <td className="px-3 py-2 font-bold">{h.probability}%</td>
                              <td className="px-3 py-2"><RiskBadge level={h.risk_level} /></td>
                              <td className="px-3 py-2 text-slate-500">{h.model_name}</td>
                              <td className="px-3 py-2 text-slate-500">{formatDateTimeIST(h.created_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {/* Disclaimer */}
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <strong>Clinical Disclaimer:</strong> {report.disclaimer}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
