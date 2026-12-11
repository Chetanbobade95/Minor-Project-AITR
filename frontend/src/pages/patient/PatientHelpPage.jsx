import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { HelpCircle, PhoneCall, ShieldCheck, ArrowRight } from 'lucide-react'
import HealthcareImage from '../../components/HealthcareImage'

export default function PatientHelpPage() {
  const { t } = useTranslation()
  const items = t('help.items', { returnObjects: true })
  const list = Array.isArray(items) ? items : []

  return (
    <div className="max-w-4xl space-y-6 pb-8">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#F0FDFA] flex items-center justify-center flex-shrink-0">
            <HelpCircle size={22} className="text-[#0D9488]" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">{t('help.title')}</h1>
            <p className="text-sm text-[#64748B] mt-1">{t('help.subtitle')}</p>
          </div>
        </div>
        <HealthcareImage
          src="/images/illustrations/preventive-care-badges.webp"
          alt={t('help.title')}
          className="w-28 aspect-[4/3] rounded-xl border border-[#E2E8F0] flex-shrink-0 hidden sm:block"
        />
      </div>

      {/* Emergency Guidance */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3.5">
        <PhoneCall size={22} className="text-[#D97706] flex-shrink-0 mt-0.5" />
        <div className="text-sm text-amber-950 leading-relaxed">
          <p className="font-bold">{t('common.emergencyNotice')}</p>
        </div>
      </div>

      {/* Simple Q&A Cards */}
      <div className="space-y-4">
        {list.map((qa, idx) => (
          <div key={idx} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">{qa.q}</h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-2 leading-relaxed">{qa.a}</p>
          </div>
        ))}
      </div>

      {/* Privacy & Disclaimer */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#0F172A] font-bold">
          <ShieldCheck size={18} className="text-[#0D9488]" />
          <span>{t('landing.privacyTitle')}</span>
        </div>
        <p className="text-sm text-[#64748B] leading-relaxed">{t('landing.privacyBody')}</p>
        <p className="text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0]">{t('common.disclaimerBody')}</p>
        <div className="pt-2 flex flex-wrap gap-3">
          <Link
            to="/patient/health-check"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors"
          >
            {t('landing.startCheck')}
            <ArrowRight size={15} />
          </Link>
          <Link
            to="/patient/reports"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold transition-colors"
          >
            {t('patientNav.reports')}
          </Link>
        </div>
      </div>
    </div>
  )
}
