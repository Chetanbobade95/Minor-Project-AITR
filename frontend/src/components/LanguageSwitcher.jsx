import React from 'react'
import { Languages } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'

export default function LanguageSwitcher({ dark = false }) {
  const { lang, setLanguage } = useLanguage()

  return (
    <div
      className={`inline-flex items-center rounded-xl border p-0.5 text-xs font-semibold ${
        dark
          ? 'bg-white/10 border-white/20 text-white'
          : 'bg-slate-100 border-slate-200 text-slate-700'
      }`}
      role="group"
      aria-label="Language Switcher"
    >
      <span className={`px-2 hidden md:inline-flex items-center ${dark ? 'text-teal-300' : 'text-teal-700'}`}>
        <Languages className="w-3.5 h-3.5" />
      </span>
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={`px-2.5 py-1 rounded-lg transition-all ${
          lang === 'en'
            ? dark
              ? 'bg-teal-500 text-slate-950 shadow-sm'
              : 'bg-[#1e3a5f] text-white shadow-sm'
            : dark
              ? 'text-white/80 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('hi')}
        className={`px-2.5 py-1 rounded-lg transition-all ${
          lang === 'hi'
            ? dark
              ? 'bg-teal-500 text-slate-950 shadow-sm'
              : 'bg-[#1e3a5f] text-white shadow-sm'
            : dark
              ? 'text-white/80 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        हिंदी
      </button>
    </div>
  )
}
