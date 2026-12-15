import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import en from '../i18n/en'
import hi from '../i18n/hi'
import {
  translateDynamicText,
  translateRiskLevel,
  translateStatus,
  translateTerm,
} from '../i18n/dynamicTranslator'
import { useApp } from './AppContext'
import api from '../services/api'

export const LANG_STORAGE_KEY = 'medipredict_lang'

const DICTS = { en, hi }
const LanguageContext = createContext(null)

function getNested(obj, path) {
  if (!obj) return undefined
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj)
}

function interpolate(str, vars) {
  if (!vars || typeof str !== 'string') return str
  return str.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''))
}

export function LanguageProvider({ children }) {
  const { user, isAuthenticated } = useApp()
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY)
      return saved === 'hi' ? 'hi' : 'en'
    } catch {
      return 'en'
    }
  })

  // Apply <html lang> and Devanagari typography class immediately
  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang)
    } catch {
      // ignore storage failure
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang
      document.documentElement.classList.toggle('lang-hi', lang === 'hi')
    }
  }, [lang])

  // Restore saved preference from authenticated user account upon login / reload
  useEffect(() => {
    if (isAuthenticated && user?.preferred_language && (user.preferred_language === 'en' || user.preferred_language === 'hi')) {
      setLangState(user.preferred_language)
    }
  }, [isAuthenticated, user?.id, user?.preferred_language])

  const setLanguage = useCallback(async (nextLang) => {
    const clean = nextLang === 'hi' ? 'hi' : 'en'
    setLangState(clean)
    try {
      localStorage.setItem(LANG_STORAGE_KEY, clean)
    } catch {
      // ignore
    }
    if (isAuthenticated) {
      if (user) user.preferred_language = clean
      try {
        await api.updateLanguage(clean)
      } catch {
        // Ignore network error; local preference already updated
      }
    }
  }, [isAuthenticated, user])

  const toggleLanguage = useCallback(() => {
    setLanguage(lang === 'en' ? 'hi' : 'en')
  }, [lang, setLanguage])

  const t = useCallback((key, vars = null) => {
    const dict = DICTS[lang] || en
    const raw = getNested(dict, key) ?? getNested(en, key) ?? key
    return interpolate(raw, vars)
  }, [lang])

  const td = useCallback((text) => translateDynamicText(text, lang), [lang])
  const trRisk = useCallback((lvl) => translateRiskLevel(lvl, lang), [lang])
  const trStatus = useCallback((st) => translateStatus(st, lang), [lang])
  const trTerm = useCallback((term) => translateTerm(term, lang), [lang])

  return (
    <LanguageContext.Provider value={{
      lang,
      isHindi: lang === 'hi',
      setLanguage,
      toggleLanguage,
      t,
      td,
      trRisk,
      trStatus,
      trTerm,
    }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider')
  return ctx
}

export const useTranslation = useLanguage
