import React, { useState, useEffect } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Home,
  HeartPulse,
  ClipboardPlus,
  FileText,
  History,
  BookOpen,
  User,
  HelpCircle,
  LogOut,
  Menu,
  X,
  Stethoscope,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import LanguageSwitcher from './LanguageSwitcher'
import Breadcrumbs from './Breadcrumbs'

export default function PatientLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, logout, patientPreferences } = useApp()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const size = patientPreferences?.textSize
    document.documentElement.style.fontSize =
      size === 'xlarge' ? '18.5px' : size === 'large' ? '17.25px' : '16px'
    return () => {
      document.documentElement.style.fontSize = ''
    }
  }, [patientPreferences?.textSize])

  const navItems = [
    { path: '/patient/dashboard', icon: Home, label: t('patientNav.home'), end: true },
    { path: '/patient/health-check', icon: HeartPulse, label: t('patientNav.healthCheck') },
    { path: '/patient/health-tracker', icon: ClipboardPlus, label: t('patientNav.tracker') },
    { path: '/patient/reports', icon: FileText, label: t('patientNav.reports') },
    { path: '/patient/history', icon: History, label: t('patientNav.history') },
    { path: '/patient/health-guidance', icon: BookOpen, label: t('patientNav.guidance') },
    { path: '/patient/profile', icon: User, label: t('patientNav.profile') },
    { path: '/patient/support', icon: HelpCircle, label: t('patientNav.help') },
  ]

  const handleLogout = async () => {
    setMobileOpen(false)
    await logout()
    navigate('/login')
  }

  const sidebarLinks = (isMobile = false) => (
    <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Patient Navigation">
      {navItems.map(({ path, icon: Icon, label, end }) => (
        <NavLink
          key={path}
          to={path}
          end={Boolean(end)}
          onClick={() => isMobile && setMobileOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors ${
              isActive
                ? 'bg-[#0D9488] text-white shadow-sm'
                : 'text-slate-700 hover:bg-[#F0FDFA] hover:text-[#0F766E]'
            }`
          }
        >
          <Icon size={19} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row">
      {/* Desktop Sidebar — sticky viewport height so Logout stays reachable */}
      <aside className="hidden md:flex md:sticky md:top-0 md:h-screen w-64 flex-shrink-0 bg-white border-r border-[#E2E8F0] flex-col overflow-y-auto print:hidden">
        <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0D9488] flex items-center justify-center">
            <Stethoscope size={20} className="text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-[#0F172A] text-base leading-tight">{t('brand')}</p>
            <p className="text-xs text-[#0F766E] font-medium">{t('auth.patientRole')}</p>
          </div>
        </div>

        {sidebarLinks(false)}

        <div className="p-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3.5 py-3 rounded-xl text-sm font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"
          >
            <LogOut size={18} />
            <span>{t('common.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[82vw] bg-white flex flex-col z-10 shadow-xl overflow-y-auto">
            <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between">
              <span className="font-display font-bold text-[#0F172A]">{t('brand')}</span>
              <button type="button" onClick={() => setMobileOpen(false)} className="p-2 rounded-lg text-slate-600" aria-label="Close menu">
                <X size={20} />
              </button>
            </div>
            {sidebarLinks(true)}
            <div className="p-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-3 w-full px-3.5 py-3 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                <LogOut size={18} />
                <span>{t('common.logout')}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 h-16 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-xl border border-[#E2E8F0] text-slate-700"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <span className="font-semibold text-sm sm:text-base text-[#0F172A] truncate">
              {user?.full_name || user?.username}
            </span>
          </div>
          <LanguageSwitcher />
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 print:p-0">
          <Breadcrumbs portalRoot="/patient/dashboard" portalLabel={t('auth.patientRole')} />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
