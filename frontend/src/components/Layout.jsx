import React, { useState } from 'react'
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom'
import {
  LayoutDashboard, Users, Activity, Heart, FileText,
  BarChart3, Gauge, Bell, Menu, X, ChevronRight,
  LogOut, MapPin, History, UserCog, LogIn, CalendarClock,
  ShieldCheck, UserCheck, ClipboardList, Brain, FileScan, Sliders, Layers,
} from 'lucide-react'
import BrandLogo from './BrandLogo'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import LanguageSwitcher from './LanguageSwitcher'
import VoiceAssistant from './VoiceAssistant'

const PATIENT_NAV = [
  { path: '/app/dashboard', icon: LayoutDashboard, labelKey: 'nav.dashboard' },
  { path: '/app/profile', icon: UserCheck, labelKey: 'nav.myProfile' },
  { path: '/app/assess/unified', icon: Layers, labelKey: 'nav.unifiedAssessment' },
  { path: '/app/predict/diabetes', icon: Activity, labelKey: 'nav.diabetesPrediction' },
  { path: '/app/predict/cardiovascular', icon: Heart, labelKey: 'nav.cardiovascularRisk' },
  { path: '/app/reports/scanner', icon: FileScan, labelKey: 'nav.reportScanner' },
  { path: '/app/history', icon: History, labelKey: 'nav.healthHistory' },
  { path: '/app/reports', icon: FileText, labelKey: 'nav.myReports' },
  { path: '/app/doctors', icon: MapPin, labelKey: 'nav.findDoctors' },
  { path: '/app/appointments', icon: CalendarClock, labelKey: 'nav.bookAppointments' },
  { path: '/app/alerts', icon: Bell, labelKey: 'nav.notifications' },
  { path: '/app/explainable-ai', icon: Brain, labelKey: 'nav.explainableAi' },
  { path: '/app/forecast', icon: Sliders, labelKey: 'nav.whatIfSimulator' },
]

const DOCTOR_NAV = [
  { path: '/app/doctor/dashboard', icon: LayoutDashboard, labelKey: 'nav.doctorDashboard' },
  { path: '/app/doctor/patients', icon: Users, labelKey: 'nav.myPatients' },
  { path: '/app/doctor/records', icon: ClipboardList, labelKey: 'nav.patientRecords' },
  { path: '/app/explainable-ai', icon: Brain, labelKey: 'nav.reviewExplainable' },
  { path: '/app/reports', icon: FileText, labelKey: 'nav.clinicalReports' },
  { path: '/app/doctor/appointments', icon: CalendarClock, labelKey: 'nav.appointments' },
  { path: '/app/doctor/followups', icon: Activity, labelKey: 'nav.patientFollowups' },
  { path: '/app/alerts', icon: Bell, labelKey: 'nav.notifications' },
  { path: '/app/doctor/profile', icon: UserCog, labelKey: 'nav.doctorProfile' },
]

const ADMIN_NAV = [
  { path: '/app/admin/dashboard', icon: ShieldCheck, labelKey: 'nav.adminDashboard' },
  { path: '/app/dashboard', icon: LayoutDashboard, labelKey: 'nav.clinicalOverview' },
  { path: '/app/patients/register', icon: Users, labelKey: 'nav.patientManagement' },
  { path: '/app/analytics', icon: BarChart3, labelKey: 'nav.clinicalAnalytics' },
  { path: '/app/model-performance', icon: Gauge, labelKey: 'nav.modelPerformance' },
  { path: '/app/alerts', icon: Bell, labelKey: 'nav.alertsMonitoring' },
  { path: '/app/settings', icon: UserCog, labelKey: 'nav.systemSettings' },
]

function getNavForRole(role) {
  if (role === 'doctor') return DOCTOR_NAV
  if (role === 'admin') return ADMIN_NAV
  return PATIENT_NAV
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { unreadAlertCount, user, isAuthenticated, logout } = useApp()
  const { t, trTerm, isHindi } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  const navItems = getNavForRole(user?.role)
  const extraPageTitles = {
    '/app/onboarding': isHindi ? 'प्रोफ़ाइल पूर्ण करें' : 'Complete Profile',
    '/app/profile': t('nav.myProfile'),
    '/app/settings': t('nav.settings'),
    '/app/doctor/profile': t('nav.doctorProfile'),
  }
  const currentItem = navItems.find((n) => n.path === location.pathname)
  const currentPage = currentItem ? t(currentItem.labelKey) : (extraPageTitles[location.pathname] || null)
  const profilePath = user?.role === 'doctor' ? '/app/doctor/profile' : '/app/profile'

  const initials = user?.full_name
    ? user.full_name.split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase()
    : 'MP'

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-16'} flex-shrink-0 gradient-navy text-white flex flex-col transition-all duration-300 ease-in-out sidebar-scroll`}>
        {/* Logo */}
        <div className={`flex items-center gap-3 py-5 border-b border-white/10 ${sidebarOpen ? 'px-4' : 'px-2 justify-center'}`}>
          <BrandLogo className={sidebarOpen ? 'w-10 h-10 aspect-square' : 'w-9 h-9 aspect-square'} />
          {sidebarOpen && (
            <div>
              <p className="font-bold text-base leading-tight tracking-tight text-white">
                {t('common.brand')} <span className="text-teal-400">{t('common.brandAi')}</span>
              </p>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map(({ path, icon: Icon, labelKey }) => {
            const label = t(labelKey)
            return (
              <NavLink
                key={path}
                to={path}
                end
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}`
                }
              >
                <div className="relative flex-shrink-0">
                  <Icon size={18} />
                  {path === '/app/alerts' && unreadAlertCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 rounded-full text-[9px] flex items-center justify-center font-bold">
                      {unreadAlertCount}
                    </span>
                  )}
                </div>
                {sidebarOpen && <span className="text-sm leading-snug">{label}</span>}
              </NavLink>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-white/10 p-3 space-y-1">
          {isAuthenticated && (
            <button
              onClick={() => {
                logout()
                navigate('/login')
              }}
              className="nav-item text-white/70 hover:text-white hover:bg-white/10 w-full"
            >
              <LogOut size={16} />
              {sidebarOpen && <span className="text-sm">{t('common.signOut')}</span>}
            </button>
          )}
          <button
            onClick={() => navigate('/')}
            className="nav-item text-white/60 hover:text-white hover:bg-white/10 w-full"
          >
            <ChevronRight size={16} />
            {sidebarOpen && <span className="text-sm">{t('common.exitHome')}</span>}
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors flex-shrink-0"
              aria-label="Toggle sidebar"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className={currentPage ? 'hidden sm:inline' : 'font-semibold text-slate-800'}>MediPredict AI</span>
              {currentPage && (
                <>
                  <ChevronRight size={14} className="hidden sm:inline flex-shrink-0" />
                  <span className="font-semibold text-slate-800 truncate">{currentPage}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
            <LanguageSwitcher />
            <NavLink to="/app/alerts" className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors">
              <Bell size={18} />
              {unreadAlertCount > 0 && (
                <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-red-500 rounded-full text-[8px] flex items-center justify-center text-white font-bold">
                  {unreadAlertCount}
                </span>
              )}
            </NavLink>
            {isAuthenticated ? (
              <Link to={profilePath} className="flex items-center gap-2 pl-2.5 border-l border-slate-200 hover:opacity-80">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-teal-500 rounded-full flex items-center justify-center">
                  <span className="text-white text-xs font-bold">{initials}</span>
                </div>
                <div className="hidden md:block">
                  <p className="text-xs font-semibold text-slate-700">{user.full_name}</p>
                  <p className="text-xs text-slate-400">
                    {trTerm(user.role)}{user.patient_profile?.id ? ` · ${user.patient_profile.id}` : ''}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="flex items-center gap-2 pl-2.5 border-l border-slate-200">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e3a5f] hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                >
                  <LogIn size={13} />
                  {t('common.signIn')}
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                >
                  {t('common.register')}
                </Link>
              </div>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="max-w-7xl mx-auto p-4 sm:p-6 pb-24">
            <Outlet />
          </div>
        </main>
        <VoiceAssistant />
      </div>
    </div>
  )
}
