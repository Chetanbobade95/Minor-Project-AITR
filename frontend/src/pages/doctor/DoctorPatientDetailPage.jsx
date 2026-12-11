import React, { useEffect, useState, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  User,
  Activity,
  Heart,
  FileText,
  Brain,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react'
import api from '../../services/api'
import RiskBadge from '../../components/RiskBadge'
import LoadingSpinner from '../../components/LoadingSpinner'
import { formatDateIN, formatDateTimeIST, formatIndianPhone } from '../../utils/indianLocalization'

export default function DoctorPatientDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [patient, setPatient] = useState(null)
  const [measurements, setMeasurements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadDetail = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [data, mList] = await Promise.all([
        api.getPatient(id),
        api.getMeasurements({ patient_id: id, limit: 8 }).catch(() => []),
      ])
      setPatient(data)
      setMeasurements(Array.isArray(mList) ? mList : [])
    } catch (err) {
      setError(err.message || `Could not load patient ${id}.`)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadDetail()
  }, [loadDetail])

  if (loading) {
    return (
      <div className="py-16">
        <LoadingSpinner message={`Loading clinical record ${id}…`} />
      </div>
    )
  }

  if (error || !patient) {
    return (
      <div className="medical-card text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-[#DC2626] mx-auto" />
        <p className="text-sm font-medium text-[#0F172A]">{error || 'Patient not found.'}</p>
        <div className="flex justify-center gap-3">
          <button type="button" onClick={() => navigate('/doctor/patients')} className="btn-outline">
            <ArrowLeft size={15} /> Back to Patients
          </button>
          <button type="button" onClick={loadDetail} className="btn-primary">
            <RefreshCw size={15} /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            to="/doctor/patients"
            className="mt-1 p-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#0F172A]"
            aria-label="Back to Patient Directory"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-[#0F172A]">{patient.name}</h1>
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#F0FDFA] text-[#0D9488] border border-teal-200">
                {patient.id}
              </span>
            </div>
            <p className="text-sm text-[#64748B] mt-1">
              {patient.age} yrs · {patient.gender} · Registered {formatDateIN(patient.created_at || patient.date, patient.date || '—')} · Data Completeness:{' '}
              <strong className="text-[#0D9488]">{patient.data_completeness ?? 0}%</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to={`/doctor/predictions/diabetes?patientId=${encodeURIComponent(patient.id)}`} className="btn-primary text-xs px-4 py-2.5">
            <Activity size={14} /> Run Diabetes Check
          </Link>
          <Link to={`/doctor/predictions/cardiovascular?patientId=${encodeURIComponent(patient.id)}`} className="btn-outline text-xs px-4 py-2.5">
            <Heart size={14} className="text-rose-600" /> Run CV Check
          </Link>
          <Link to={`/doctor/reports?patientId=${encodeURIComponent(patient.id)}`} className="btn-outline text-xs px-4 py-2.5">
            <FileText size={14} /> Clinical Report
          </Link>
        </div>
      </div>

      {/* Clinical Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-1">
          <p className="text-xs text-[#64748B] flex items-center gap-1.5"><User size={13} /> Demographics &amp; Contact</p>
          <p className="font-semibold text-sm text-[#0F172A]">{patient.contact ? formatIndianPhone(patient.contact) : 'Not recorded'}</p>
          <p className="text-xs text-[#64748B]">Lifestyle: {patient.lifestyle || '—'}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-1">
          <p className="text-xs text-[#64748B]">Anthropometrics</p>
          <p className="font-semibold text-sm text-[#0F172A]">
            {patient.height_cm ?? 'N/A'} cm / {patient.weight_kg ?? 'N/A'} kg
          </p>
          <p className="text-xs text-[#64748B]">BMI: <strong>{patient.bmi ?? 'Not Available'}</strong></p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-1">
          <p className="text-xs text-[#64748B]">Blood Pressure &amp; Risk</p>
          <p className="font-semibold text-sm text-[#0F172A]">
            {patient.systolic_bp ? `${patient.systolic_bp}/${patient.diastolic_bp || '-'} mmHg` : 'Not Available'}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <RiskBadge level={patient.diabetesRisk} />
            <RiskBadge level={patient.cvRisk} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
          <p className="text-xs text-[#64748B]">Explainability</p>
          <Link
            to={`/doctor/explainable-ai?patientId=${encodeURIComponent(patient.id)}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] hover:underline"
          >
            <Brain size={14} /> Open SHAP Contributions →
          </Link>
        </div>
      </div>

      {patient.missing_fields?.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <strong>Missing Intake Fields:</strong> {patient.missing_fields.join(', ')}
        </div>
      )}

      {/* Prediction History */}
      <div className="medical-card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Prediction History ({patient.predictions?.length || 0})</h2>
          <Link to={`/doctor/reports?patientId=${encodeURIComponent(patient.id)}`} className="text-xs font-semibold text-[#0D9488] hover:underline">
            Download / Print Report →
          </Link>
        </div>

        {patient.predictions?.length ? (
          <div className="space-y-2.5">
            {patient.predictions.map((pr) => (
              <div key={pr.id} className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-bold capitalize text-[#0F172A]">{pr.prediction_type} Screening</span>
                  <span className="text-xs text-[#64748B] ml-2">{pr.model_name}</span>
                  <p className="text-xs text-[#64748B] mt-0.5">{formatDateTimeIST(pr.created_at)}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-[#0F172A]">{pr.probability}%</span>
                  <RiskBadge level={pr.risk_level} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#64748B]">No predictions saved for this patient yet.</p>
        )}
      </div>

      {/* Patient Self-Logged Measurements */}
      <div className="medical-card space-y-4">
        <h2 className="section-title">Logged Health Measurements ({measurements.length})</h2>
        {measurements.length ? (
          <div className="space-y-2 text-xs">
            {measurements.map((m) => (
              <div key={m.id} className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {m.blood_sugar != null && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 font-semibold text-amber-900">
                      Sugar: {m.blood_sugar} mg/dL ({m.sugar_context})
                    </span>
                  )}
                  {m.systolic_bp != null && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-blue-200 font-semibold text-[#1e3a5f]">
                      BP: {m.systolic_bp}/{m.diastolic_bp} mmHg
                    </span>
                  )}
                  {m.weight_kg != null && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#F0FDFA] border border-teal-200 font-semibold text-[#0F766E]">
                      Weight: {m.weight_kg} kg{m.bmi != null ? ` · BMI ${m.bmi}` : ''}
                    </span>
                  )}
                </div>
                <span className="text-[#64748B]">{formatDateTimeIST(m.measured_at)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#64748B]">No longitudinal tracker readings recorded yet.</p>
        )}
      </div>
    </div>
  )
}
