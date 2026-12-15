import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldAlert, ArrowLeft } from 'lucide-react'
import { useApp, getHomeRouteForRole } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'

export default function AccessDenied({ requiredRoles = [] }) {
  const navigate = useNavigate()
  const { user } = useApp()
  const { t, trTerm } = useLanguage()
  const home = getHomeRouteForRole(user)

  return (
    <div className="max-w-lg mx-auto mt-12 bg-white rounded-2xl border border-red-200 shadow-medical p-8 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
        <ShieldAlert className="w-6 h-6" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">{t('accessDenied.title')}</h1>
      <p className="text-sm text-slate-600">
        {t('accessDenied.body', { role: trTerm(user?.role || 'guest') })}{' '}
        {requiredRoles.length > 0 && t('accessDenied.requiredRole', { roles: requiredRoles.map((r) => trTerm(r)).join(' / ') })}
      </p>
      <button
        type="button"
        onClick={() => navigate(home, { replace: true })}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#162d4a] text-white text-sm font-semibold"
      >
        <ArrowLeft className="w-4 h-4" /> {t('accessDenied.returnBtn')}
      </button>
    </div>
  )
}
