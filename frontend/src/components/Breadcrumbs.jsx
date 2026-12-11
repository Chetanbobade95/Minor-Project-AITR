import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Home } from 'lucide-react'

/**
 * Renders accessible breadcrumb trail reflecting the current URL path.
 */
export default function Breadcrumbs({ portalRoot, portalLabel }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()

  const segmentLabels = {
    patient: t('auth.patientRole'),
    doctor: t('auth.doctorRole'),
    admin: t('auth.adminRole'),
    dashboard: pathname.startsWith('/patient')
      ? t('patientNav.home')
      : pathname.startsWith('/admin')
        ? t('adminNav.overview')
        : t('doctorNav.dashboard'),
    'health-check': t('patientNav.healthCheck'),
    'health-tracker': t('patientNav.tracker'),
    diabetes: t('wizard.diabetesOption'),
    heart: t('wizard.heartOption'),
    results: t('wizard.resultTitle'),
    reports: pathname.startsWith('/patient') ? t('patientNav.reports') : t('doctorNav.reports'),
    history: t('patientNav.history'),
    'health-guidance': t('patientNav.guidance'),
    profile: pathname.startsWith('/patient') ? t('patientNav.profile') : 'My Profile',
    support: t('patientNav.help'),
    patients: t('doctorNav.patients'),
    register: t('doctorNav.register'),
    predictions: 'Predictions',
    predict: 'Predictions',
    cardiovascular: t('doctorNav.cardio'),
    analytics: t('doctorNav.analytics'),
    'explainable-ai': t('doctorNav.explain'),
    alerts: t('doctorNav.alerts'),
    users: t('adminNav.users'),
    datasets: 'Datasets',
    models: 'ML Models',
    'model-performance': t('adminNav.models'),
    'data-quality': t('adminNav.dataQuality'),
    'system-health': 'System Health',
    'audit-logs': t('adminNav.auditLogs'),
    settings: 'Settings',
  }

  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) return null

  const crumbs = parts.map((seg, idx) => {
    const href = `/${parts.slice(0, idx + 1).join('/')}`
    const isPortalRootSeg = idx === 0
    const label = isPortalRootSeg
      ? portalLabel || segmentLabels[seg] || seg
      : segmentLabels[seg] || seg.toUpperCase()
    const target = isPortalRootSeg ? portalRoot : href
    return { seg, href: target, label, isLast: idx === parts.length - 1 }
  })

  return (
    <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-[#64748B] mb-4 print:hidden">
      <Link
        to={portalRoot}
        className="inline-flex items-center gap-1 hover:text-[#0D9488] transition-colors font-medium"
      >
        <Home size={13} aria-hidden="true" />
      </Link>
      {crumbs.map((c) => (
        <React.Fragment key={`${c.href}-${c.seg}`}>
          <ChevronRight size={13} className="text-slate-400 flex-shrink-0" aria-hidden="true" />
          {c.isLast ? (
            <span aria-current="page" className="font-semibold text-[#0F172A] truncate max-w-[200px]">
              {c.label}
            </span>
          ) : (
            <Link
              to={c.href}
              className="hover:text-[#0D9488] transition-colors font-medium truncate max-w-[160px]"
            >
              {c.label}
            </Link>
          )}
        </React.Fragment>
      ))}
    </nav>
  )
}
