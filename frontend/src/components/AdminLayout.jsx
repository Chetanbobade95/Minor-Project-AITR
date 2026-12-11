import React, { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  Gauge,
  Users,
  ShieldCheck,
  ScrollText,
  LogOut,
  Menu,
  X,
  Stethoscope,
  ArrowRightLeft,
  Database,
  Server,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import LanguageSwitcher from './LanguageSwitcher'
import Breadcrumbs from './Breadcrumbs'

export default function AdminLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, logout } = useApp()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems = [
    { path: '/admin/dashboard', icon: LayoutDashboard, label: t('adminNav.overview'), end: true },
    { path: '/admin/users', icon: Users, label: t('adminNav.users') },
    { path: '/admin/datasets', icon: Database, label: 'Datasets' },
    { path: '/admin/model-performance', icon: Gauge, label: t('adminNav.models') },
    { path: '/admin/data-quality', icon: ShieldCheck, label: t('adminNav.dataQuality') },
    { path: '/admin/system-health', icon: Server, label: 'System Health' },
    { path: '/admin/audit-logs', icon: ScrollText, label: t('adminNav.auditLogs') },
  ]

  const handleLogout = async () => {
    setMobileOpen(false)
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row">
      <aside className="hidden md:flex md:sticky md:top-0 md:h-screen overflow-y-auto w-64 flex-shrink-0 gradient-navy text-white flex-col">
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0D9488] flex items-center justify-center">
            <Stethoscope size={18} className="text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-sm text-white">{t('brand')}</p>
            <p className="text-xs text-teal-300">{t('auth.adminRole')}</p>
          </div>
        </div>

        <nav className="flex-1 px-2.5 py-4 space-y-1" aria-label="Admin Navigation">
          {navItems.map(({ path, icon: Icon, label, end }) => (
            <NavLink
              key={path}
              to={path}
              end={Boolean(end)}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`
              }
            >
              <Icon size={18} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={() => navigate('/doctor/dashboard')}
            className="nav-item w-full text-teal-300 hover:bg-white/10"
          >
            <ArrowRightLeft size={16} />
            <span>{t('auth.doctorRole')}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="nav-item w-full text-white/75 hover:bg-white/10 hover:text-white"
          >
            <LogOut size={16} />
            <span>{t('common.logout')}</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 gradient-navy text-white flex flex-col z-10 p-3 space-y-1 overflow-y-auto">
            <div className="flex items-center justify-between py-2 px-1">
              <span className="font-display font-bold text-white">{t('auth.adminRole')}</span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close Admin menu"><X size={18} /></button>
            </div>
            {navItems.map(({ path, icon: Icon, label, end }) => (
              <NavLink
                key={path}
                to={path}
                end={Boolean(end)}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                navigate('/doctor/dashboard')
              }}
              className="nav-item text-teal-300 hover:bg-white/10 mt-2"
            >
              <ArrowRightLeft size={16} /> <span>{t('auth.doctorRole')}</span>
            </button>
            <button type="button" onClick={handleLogout} className="nav-item text-white/80 mt-auto">
              <LogOut size={16} /> <span>{t('common.logout')}</span>
            </button>
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="md:hidden p-2 rounded-lg border border-[#E2E8F0]" aria-label="Open Admin menu">
              <Menu size={18} />
            </button>
            <span className="font-semibold text-sm text-[#0F172A]">
              {user?.full_name || user?.username} · {user?.role}
            </span>
          </div>
          <LanguageSwitcher />
        </header>
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
          <Breadcrumbs portalRoot="/admin/dashboard" portalLabel={t('auth.adminRole')} />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
