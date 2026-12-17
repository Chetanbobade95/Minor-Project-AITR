import React from 'react'
import { useLanguage } from '../context/LanguageContext'

export default function LoadingSpinner({ message, size = 'lg' }) {
  const { t, isHindi } = useLanguage()
  const displayMsg = message || t('common.loading')
  const sz = size === 'lg' ? 'w-16 h-16' : 'w-10 h-10'
  const inner = size === 'lg' ? 'w-10 h-10' : 'w-6 h-6'

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-12">
      <div className={`relative ${sz}`}>
        <div className={`${sz} rounded-full border-4 border-[#D8EBFF] absolute`} />
        <div className={`${sz} rounded-full border-4 border-transparent border-t-[#1557A6] border-r-[#35B9D8] absolute animate-spin`} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={`${inner} rounded-full bg-[#EAF4FF] flex items-center justify-center`}>
            <div className="w-3 h-3 bg-[#35B9D8] rounded-full animate-pulse" />
          </div>
        </div>
      </div>
      <div className="text-center">
        <p className="text-[#18324D] font-semibold text-sm">{displayMsg}</p>
        <p className="text-[#71849A] text-xs mt-0.5">{isHindi ? 'AI मॉडल प्रोसेस कर रहा है...' : 'AI clinical engine processing...'}</p>
      </div>
    </div>
  )
}
