import React from 'react'
import { useTranslation } from 'react-i18next'
import { Globe } from 'lucide-react'
import { LANG_STORAGE_KEY } from '../i18n'
import api, { TOKEN_STORAGE_KEY } from '../services/api'

export default function LanguageSwitcher({ className = '' }) {
  const { i18n, t } = useTranslation()
  const current = i18n.language === 'hi' ? 'hi' : 'en'

  const setLanguage = async (lang) => {
    i18n.changeLanguage(lang)
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang)
      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        await api.updateLanguagePreference(lang)
      }
    } catch {
      // Preference remains saved locally even if offline
    }
  }

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 ${className}`}
      role="group"
      aria-label={t('lang.switchLabel')}
    >
      <Globe size={14} className="text-teal-600 ml-1.5 mr-0.5 hidden sm:inline" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
          current === 'en' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('hi')}
        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
          current === 'hi' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        हिन्दी
      </button>
    </div>
  )
}
