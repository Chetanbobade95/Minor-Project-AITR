import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Apple,
  Footprints,
  Moon,
  Stethoscope,
  Activity,
  HeartPulse,
  ShieldAlert,
  ArrowRight,
  Droplets,
  Heart,
  ExternalLink,
  CalendarCheck,
} from 'lucide-react'
import HealthcareImage from '../../components/HealthcareImage'

const CARD_ICONS = {
  diabetes: { icon: Activity, bg: 'bg-[#F0FDFA]', color: 'text-[#0D9488]' },
  heart: { icon: Heart, bg: 'bg-rose-50', color: 'text-[#DC2626]' },
  bp: { icon: HeartPulse, bg: 'bg-[#EFF6FF]', color: 'text-[#2563EB]' },
  sugar: { icon: Droplets, bg: 'bg-amber-50', color: 'text-[#D97706]' },
  food: { icon: Apple, bg: 'bg-emerald-50', color: 'text-[#16A34A]' },
  activity: { icon: Footprints, bg: 'bg-[#F0FDFA]', color: 'text-[#0D9488]' },
  sleep_stress: { icon: Moon, bg: 'bg-indigo-50', color: 'text-indigo-700' },
  checkups: { icon: Stethoscope, bg: 'bg-slate-100', color: 'text-[#0F172A]' },
}

export default function PatientHealthGuidance() {
  const { t } = useTranslation()
  const [categoryFilter, setCategoryFilter] = useState('all')
  const cards = t('guidance.cards', { returnObjects: true })
  const list = Array.isArray(cards) ? cards : []
  const filtered =
    categoryFilter === 'all' ? list : list.filter((c) => c.category === categoryFilter)

  const visualGuides = [
    {
      src: '/images/lifestyle/indian-balanced-thali.webp',
      caption: t('guidance.mealCaption'),
    },
    {
      src: '/images/lifestyle/morning-park-walk.webp',
      caption: t('guidance.walkCaption'),
    },
    {
      src: '/images/healthcare/vitals-monitoring.webp',
      caption: t('guidance.vitalsCaption'),
    },
  ]

  return (
    <div className="space-y-6 pb-8">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">{t('guidance.title')}</h1>
            <p className="text-sm sm:text-base text-[#64748B] mt-1.5 max-w-3xl leading-relaxed">
              {t('guidance.subtitle')}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F0FDFA] border border-teal-200 text-xs font-semibold text-[#0F766E]">
            <CalendarCheck size={14} />
            {t('guidance.lastReviewed')}
          </span>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          {[
            { id: 'all', label: t('guidance.filterAll') },
            { id: 'conditions', label: t('guidance.filterConditions') },
            { id: 'lifestyle', label: t('guidance.filterLifestyle') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                categoryFilter === tab.id
                  ? 'bg-[#0D9488] text-white'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:bg-[#F0FDFA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Culturally Relevant Indian Lifestyle Visual Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {visualGuides.map((vg) => (
          <figure key={vg.src} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
            <HealthcareImage src={vg.src} alt={vg.caption} className="aspect-[4/3] w-full" />
            <figcaption className="p-4 text-xs sm:text-sm text-[#475569] leading-relaxed flex-1">
              {vg.caption}
            </figcaption>
          </figure>
        ))}
      </div>

      {/* 8 Evidence-Based Health Library Cards with Official Citations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((card) => {
          const meta = CARD_ICONS[card.key] || CARD_ICONS.checkups
          const Icon = meta.icon
          return (
            <article
              key={card.key}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 flex items-start gap-4 h-full"
            >
              <div
                className={`w-12 h-12 rounded-xl ${meta.bg} flex items-center justify-center flex-shrink-0`}
                aria-hidden="true"
              >
                <Icon size={24} className={meta.color} />
              </div>
              <div className="space-y-2 flex-1 min-w-0">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">{card.title}</h2>
                <p className="text-sm text-[#64748B] leading-relaxed">{card.text}</p>
                {card.sourceUrl && (
                  <a
                    href={card.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] hover:underline pt-1"
                  >
                    <span>{t('guidance.sourceLabel')}: {card.sourceOrg}</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {/* Educational vs Medical Advice Boundary */}
      <div className="bg-[#EFF6FF] border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldAlert size={20} className="text-[#2563EB] flex-shrink-0 mt-0.5" />
          <div className="text-sm text-[#334155] leading-relaxed">
            <p className="font-semibold text-[#0F172A]">{t('common.disclaimerTitle')}</p>
            <p className="mt-0.5">{t('common.disclaimerBody')}</p>
          </div>
        </div>
        <Link
          to="/patient/health-tracker"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold flex-shrink-0 transition-colors"
        >
          {t('patientNav.tracker')}
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )
}
