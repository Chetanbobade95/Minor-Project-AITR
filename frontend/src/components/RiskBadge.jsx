import React from 'react'
import { useLanguage } from '../context/LanguageContext'

export default function RiskBadge({ level }) {
  const { trRisk } = useLanguage()
  const cfg = {
    Low: { cls: 'badge-low', dot: 'bg-[#22A77A]' },
    Moderate: { cls: 'badge-moderate', dot: 'bg-[#F0A83C]' },
    High: { cls: 'badge-high', dot: 'bg-[#E65353]' },
  }[level] || { cls: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EAF4FF] text-[#71849A] border border-[#D8EBFF]', dot: 'bg-[#71849A]' }

  return (
    <span className={cfg.cls}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} animate-pulse`} />
      {trRisk(level)}
    </span>
  )
}
