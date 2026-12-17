import React from 'react'
import { Languages } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'

export default function LanguageSwitcher({ dark = false }) {
  const { lang, setLanguage } = useLanguage()

  return (
    <div
      className={`inline-flex items-center rounded-full border p-0.5 text-xs font-semibold backdrop-blur-md transition-colors ${
        dark
          ? 'bg-white/15 border-white/25 text-white'
          : 'bg-[#EAF4FF]/90 border-[#D8EBFF] text-[#18324D]'
      }`}
      role="group"
      aria-label="Language Switcher"
    >
      <span className={`px-2 hidden md:inline-flex items-center ${dark ? 'text-[#35B9D8]' : 'text-[#1557A6]'}`}>
        <Languages className="w-3.5 h-3.5" />
      </span>
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs transition-all ${
          lang === 'en'
            ? dark
              ? 'bg-[#35B9D8] text-[#103B70] shadow-sm'
              : 'bg-[#1557A6] text-white shadow-sm'
            : dark
              ? 'text-white/80 hover:text-white'
              : 'text-[#71849A] hover:text-[#103B70]'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('hi')}
        className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs transition-all ${
          lang === 'hi'
            ? dark
              ? 'bg-[#35B9D8] text-[#103B70] shadow-sm'
              : 'bg-[#1557A6] text-white shadow-sm'
            : dark
              ? 'text-white/80 hover:text-white'
              : 'text-[#71849A] hover:text-[#103B70]'
        }`}
      >
        हिंदी
      </button>
    </div>
  )
}
