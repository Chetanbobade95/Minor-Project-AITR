import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Heart, Brain, FileText, ArrowRight, Clock } from 'lucide-react'
import api from '../../services/api'
import RiskBadge from '../../components/RiskBadge'
import { formatDateTimeIST } from '../../utils/indianLocalization'

export default function DoctorPredictionsHub() {
  const [recent, setRecent] = useState([])

  useEffect(() => {
    api.getPredictionHistory({ limit: 8 }).then((rows) => {
      setRecent(Array.isArray(rows) ? rows : [])
    }).catch(() => {})
  }, [])

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Clinical Disease Risk Predictions</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Select a trained Scikit-Learn screening model or review recent clinical predictions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Link
          to="/doctor/predictions/diabetes"
          className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#0D9488] p-6 shadow-card transition-all flex flex-col justify-between gap-4 group"
        >
          <div className="space-y-2.5">
            <div className="w-12 h-12 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center">
              <Activity size={24} />
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F172A] group-hover:text-[#0F766E]">
              Type-2 Diabetes Risk Prediction
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Evaluates fasting plasma glucose, BMI, diastolic blood pressure, insulin, family pedigree, and age with live SHAP contributions.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488]">
            Open Diabetes Tool <ArrowRight size={15} />
          </span>
        </Link>

        <Link
          to="/doctor/predictions/cardiovascular"
          className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#0D9488] p-6 shadow-card transition-all flex flex-col justify-between gap-4 group"
        >
          <div className="space-y-2.5">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Heart size={24} />
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F172A] group-hover:text-[#0F766E]">
              Cardiovascular Disease Risk Prediction
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Evaluates systolic/diastolic blood pressure, cholesterol tier, glucose tier, BMI, age, and lifestyle indicators with SHAP explainability.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488]">
            Open Cardiovascular Tool <ArrowRight size={15} />
          </span>
        </Link>
      </div>

      <div className="medical-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title flex items-center gap-2">
            <Clock size={18} className="text-[#0D9488]" />
            Recent Saved Predictions
          </h2>
          <div className="flex gap-3 text-xs font-semibold">
            <Link to="/doctor/explainable-ai" className="text-[#0D9488] hover:underline flex items-center gap-1">
              <Brain size={14} /> Explainable AI
            </Link>
            <Link to="/doctor/reports" className="text-[#2563EB] hover:underline flex items-center gap-1">
              <FileText size={14} /> Reports
            </Link>
          </div>
        </div>

        {recent.length === 0 ? (
          <p className="text-sm text-[#64748B]">No predictions saved yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recent.map((pr) => (
              <div key={pr.id} className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3 text-xs">
                <div>
                  <Link
                    to={pr.patient_id ? `/doctor/patients/${encodeURIComponent(pr.patient_id)}` : '/doctor/patients'}
                    className="font-mono font-bold text-[#0D9488] hover:underline"
                  >
                    {pr.patient_id || 'Ad-hoc'}
                  </Link>
                  <span className="ml-2 font-semibold capitalize text-[#0F172A]">{pr.prediction_type}</span>
                  <p className="text-[#64748B] mt-0.5">{formatDateTimeIST(pr.created_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#0F172A]">{pr.probability}%</span>
                  <RiskBadge level={pr.risk_level} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
