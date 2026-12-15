import React from 'react'
import { Info } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'

export default function DemoBanner({ message, forceShow = false }) {
  const { demoMode } = useApp()
  const { t, td } = useLanguage()

  if (!demoMode && !forceShow) {
    return null
  }

  return (
    <div className="demo-banner mb-4">
      <Info size={14} className="text-amber-600 flex-shrink-0" />
      <span>{message ? td(message) : t('common.demoWarning')}</span>
    </div>
  )
}
