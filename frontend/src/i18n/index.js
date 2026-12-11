import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import hi from './hi.json'

export const LANG_STORAGE_KEY = 'medipredict_preferred_language'

const savedLang =
  typeof window !== 'undefined'
    ? localStorage.getItem(LANG_STORAGE_KEY) || 'en'
    : 'en'

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
  },
  lng: savedLang === 'hi' ? 'hi' : 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
