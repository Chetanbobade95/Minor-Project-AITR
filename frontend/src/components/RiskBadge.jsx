import React from 'react'

export default function RiskBadge({ level }) {
  const cfg = {
    Low: { cls: 'badge-low', dot: 'bg-emerald-500', text: 'Low Risk' },
    Moderate: { cls: 'badge-moderate', dot: 'bg-amber-500', text: 'Moderate Risk' },
    High: { cls: 'badge-high', dot: 'bg-red-500', text: 'High Risk' },
    'Not Assessed': {
      cls: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200',
      dot: 'bg-slate-400',
      text: 'Not Assessed',
    },
    Pending: {
      cls: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200',
      dot: 'bg-slate-400',
      text: 'Not Assessed',
    },
  }[level] || {
    cls: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200',
    dot: 'bg-slate-400',
    text: level || 'Unknown',
  }

  return (
    <span className={cfg.cls}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.text}
    </span>
  )
}
