import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Activity, Heart, History, ArrowRight, ShieldCheck } from 'lucide-react'

export default function PatientHealthCheckHub() {
  const { t } = useTranslation()

  return (
    <div className="space-y-6 pb-8">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">{t('wizard.title')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('wizard.step1Title')}</p>
        </div>
        <Link
          to="/patient/history"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 text-sm font-semibold text-[#0F172A] self-start sm:self-auto"
        >
          <History size={16} className="text-[#0D9488]" />
          {t('patientNav.history')}
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Link
          to="/patient/health-check/diabetes"
          className="bg-white rounded-2xl border-2 border-[#E2E8F0] hover:border-[#0D9488] p-6 sm:p-7 transition-all flex flex-col justify-between gap-5 group shadow-card"
        >
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-xl bg-[#F0FDFA] border border-teal-200 flex items-center justify-center text-[#0D9488]">
              <Activity size={24} />
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F172A] group-hover:text-[#0F766E]">
              {t('wizard.diabetesOption')}
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              {t('wizard.diabetesOptionDesc')}
            </p>
          </div>
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D9488]">
            {t('landing.startCheck')}
            <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
          </span>
        </Link>

        <Link
          to="/patient/health-check/heart"
          className="bg-white rounded-2xl border-2 border-[#E2E8F0] hover:border-[#0D9488] p-6 sm:p-7 transition-all flex flex-col justify-between gap-5 group shadow-card"
        >
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
              <Heart size={24} />
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F172A] group-hover:text-[#0F766E]">
              {t('wizard.heartOption')}
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              {t('wizard.heartOptionDesc')}
            </p>
          </div>
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D9488]">
            {t('landing.startCheck')}
            <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
          </span>
        </Link>
      </div>

      <div className="bg-[#EFF6FF] border border-blue-200 rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-sm text-[#334155]">
        <ShieldCheck size={18} className="text-[#2563EB] flex-shrink-0 mt-0.5" />
        <span>{t('common.disclaimerBody')}</span>
      </div>
    </div>
  )
}
