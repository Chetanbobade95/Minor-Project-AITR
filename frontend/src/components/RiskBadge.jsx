import React from 'react'
import { useLanguage } from '../context/LanguageContext'

export default function RiskBadge({ level }) {
  const { trRisk } = useLanguage()
  const cfg = {
    Low: { cls: 'badge-low', dot: 'bg-emerald-500' },
    Moderate: { cls: 'badge-moderate', dot: 'bg-amber-500' },
    High: { cls: 'badge-high', dot: 'bg-red-500' },
  }[level] || { cls: 'badge-low', dot: 'bg-slate-400' }

  return (
    <span className={cfg.cls}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} animate-pulse`} />
      {trRisk(level)}
    </span>
  )
}
