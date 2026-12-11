import React, { useState } from 'react'
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Activity,
  Heart,
  Brain,
  FileText,
  BarChart3,
  Bell,
  Menu,
  X,
  ChevronRight,
  Stethoscope,
  LogOut,
  RefreshCw,
  ArrowRightLeft,
  UserCheck,
  Layers,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import LanguageSwitcher from './LanguageSwitcher'
import Breadcrumbs from './Breadcrumbs'

export default function Layout() {
  const { t } = useTranslation()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const {
    unreadAlertCount,
    backendStatus,
    healthInfo,
    user,
    logout,
    refreshBackendData,
  } = useApp()
  const navigate = useNavigate()
  const location = useLocation()

  const navItems = [
    { path: '/doctor/dashboard', icon: LayoutDashboard, label: t('doctorNav.dashboard'), end: true },
    { path: '/doctor/patients', icon: Users, label: t('doctorNav.patients'), matchPatientDetail: true },
    { path: '/doctor/patients/register', icon: UserPlus, label: t('doctorNav.register'), end: true },
    { path: '/doctor/predictions', icon: Layers, label: 'Predictions Hub', end: true },
    { path: '/doctor/predictions/diabetes', icon: Activity, label: t('doctorNav.diabetes') },
    { path: '/doctor/predictions/cardiovascular', icon: Heart, label: t('doctorNav.cardio') },
    { path: '/doctor/explainable-ai', icon: Brain, label: t('doctorNav.explain') },
    { path: '/doctor/analytics', icon: BarChart3, label: t('doctorNav.analytics') },
    { path: '/doctor/reports', icon: FileText, label: t('doctorNav.reports') },
    { path: '/doctor/alerts', icon: Bell, label: t('doctorNav.alerts') },
    { path: '/doctor/profile', icon: UserCheck, label: 'My Profile' },
  ]

  const currentPage =
    navItems.find((n) => location.pathname === n.path)?.label ||
    (location.pathname.startsWith('/doctor/patients/') ? 'Patient Record' : t('auth.doctorRole'))

  const handleLogout = async () => {
    setMobileMenuOpen(false)
    await logout()
    navigate('/login')
  }

  const isNavItemActive = (item, routerIsActive) => {
    if (item.matchPatientDetail) {
      return (
        location.pathname === '/doctor/patients' ||
        (location.pathname.startsWith('/doctor/patients/') && location.pathname !== '/doctor/patients/register')
      )
    }
    return routerIsActive
  }

  const sidebarContent = (isMobile = false) => (
    <>
      <div className="flex items-center justify-between px-4 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-[#0D9488] rounded-xl flex items-center justify-center flex-shrink-0">
            <Stethoscope size={18} className="text-white" />
          </div>
          {(sidebarOpen || isMobile) && (
            <div>
              <p className="font-display font-bold text-sm leading-tight text-white">{t('brand')}</p>
              <p className="text-teal-300 text-xs font-medium">{t('auth.doctorRole')}</p>
            </div>
          )}
        </div>
        {isMobile && (
          <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-lg text-white/70" aria-label="Close navigation menu">
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 px-2 py-4 space-y-0.5" aria-label="Doctor Navigation">
        {navItems.map((item) => {
          const { path, icon: Icon, label, end } = item
          return (
            <NavLink
              key={path}
              to={path}
              end={Boolean(end || item.matchPatientDetail)}
              onClick={() => isMobile && setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `nav-item ${isNavItemActive(item, isActive) ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`
              }
            >
              <div className="relative flex-shrink-0">
                <Icon size={18} aria-hidden="true" />
                {path === '/doctor/alerts' && unreadAlertCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 rounded-full text-[9px] flex items-center justify-center font-bold">
                    {unreadAlertCount}
                  </span>
                )}
              </div>
              {(sidebarOpen || isMobile) && <span className="text-sm truncate">{label}</span>}
            </NavLink>
          )
        })}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-1">
        {user?.role === 'Admin' && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false)
              navigate('/admin/dashboard')
            }}
            className="nav-item text-teal-300 hover:bg-white/10 w-full"
          >
            <ArrowRightLeft size={16} />
            {(sidebarOpen || isMobile) && <span className="text-sm">{t('auth.adminRole')}</span>}
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="nav-item text-white/75 hover:text-white hover:bg-white/10 w-full"
        >
          <LogOut size={16} />
          {(sidebarOpen || isMobile) && <span className="text-sm">{t('common.logout')}</span>}
        </button>
      </div>
    </>
  )

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      <aside className={`hidden md:flex ${sidebarOpen ? 'w-64' : 'w-16'} flex-shrink-0 gradient-navy text-white flex-col transition-all duration-200 sidebar-scroll print:hidden`}>
        {sidebarContent(false)}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] gradient-navy text-white flex flex-col sidebar-scroll z-10">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-3 flex items-center justify-between flex-shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="md:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600" aria-label="Open navigation menu">
              <Menu size={18} />
            </button>
            <button type="button" onClick={() => setSidebarOpen(!sidebarOpen)} className="hidden md:inline-flex p-2 rounded-lg hover:bg-slate-100 text-slate-600" aria-label="Toggle sidebar">
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <ChevronRight size={14} className="hidden sm:inline" />
              <span className="font-semibold text-[#0F172A]">{currentPage}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {backendStatus === 'offline' ? (
              <button type="button" onClick={refreshBackendData} className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-xs text-red-700">
                <RefreshCw size={11} /> Offline
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-[#16A34A]">
                {healthInfo?.mode === 'ml_active' ? 'ML Active' : 'Connected'}
              </span>
            )}
            <LanguageSwitcher />
            <div className="hidden sm:block text-right pl-2 border-l border-[#E2E8F0]">
              <p className="text-xs font-semibold text-[#0F172A]">{user?.full_name || user?.username}</p>
              <p className="text-[11px] text-[#64748B]">{user?.role}</p>
            </div>
          </div>
        </header>

        <main id="main-scroll-container" className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="max-w-7xl mx-auto p-4 sm:p-6 print:p-0">
            <Breadcrumbs portalRoot="/doctor/dashboard" portalLabel={t('auth.doctorRole')} />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
