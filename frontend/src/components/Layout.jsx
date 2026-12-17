import React, { useEffect, useState } from 'react'
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom'
import {
  LayoutDashboard, Users, Activity, Heart, FileText,
  BarChart3, Gauge, Bell, Menu, X, ChevronRight,
  LogOut, MapPin, History, UserCog, LogIn, CalendarClock,
  ShieldCheck, UserCheck, ClipboardList, Brain, FileScan, Sliders, Layers, RefreshCw,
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
  // Desktop sidebar rail state; mobile drawer is always closed by default
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const { unreadAlertCount, user, isAuthenticated, logout, sessionReconnecting, backendConnected, retrySession } = useApp()
  const { t, trTerm, isHindi } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  // Auto-close mobile drawer on any route transition
  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname])

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!mobileNavOpen) return undefined
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [mobileNavOpen])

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

  const showLabels = desktopSidebarOpen || mobileNavOpen

  return (
    <div className="flex h-[100dvh] w-full bg-slate-50 overflow-hidden">
      {/* Mobile Backdrop Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] lg:hidden transition-opacity"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Responsive Sidebar: Off-canvas drawer on < lg, persistent collapsible rail on >= lg */}
      <aside
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col gradient-navy text-white shadow-2xl lg:shadow-none transition-[transform,width] duration-300 ease-in-out sidebar-scroll lg:static lg:inset-auto lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        } ${desktopSidebarOpen ? 'lg:w-64' : 'lg:w-16'}`}
      >
        {/* Logo + Mobile Close Button */}
        <div className={`flex items-center justify-between gap-2 py-4 sm:py-5 border-b border-white/10 flex-shrink-0 ${showLabels ? 'px-4' : 'px-2 justify-center'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo className={showLabels ? 'w-9 h-9 sm:w-10 sm:h-10 aspect-square flex-shrink-0' : 'w-9 h-9 aspect-square flex-shrink-0'} />
            {showLabels && (
              <p className="font-bold text-base leading-tight tracking-tight text-white truncate">
                {t('common.brand')} <span className="text-teal-400">{t('common.brandAi')}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors flex-shrink-0"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Independent Scrollable Nav */}
        <nav className="flex-1 min-h-0 px-2 py-3 space-y-0.5 overflow-y-auto overscroll-contain">
          {navItems.map(({ path, icon: Icon, labelKey }) => {
            const label = t(labelKey)
            return (
              <NavLink
                key={path}
                to={path}
                end
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`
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
                {showLabels && <span className="text-sm leading-snug truncate">{label}</span>}
              </NavLink>
            )
          })}
        </nav>

        {/* Pinned Accessible Footer */}
        <div className="border-t border-white/10 p-3 space-y-1 flex-shrink-0 bg-[#0f1f38]/60">
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false)
                logout()
                navigate('/login')
              }}
              className="nav-item text-white/80 hover:text-white hover:bg-white/10 w-full"
            >
              <LogOut size={16} />
              {showLabels && <span className="text-sm">{t('common.signOut')}</span>}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false)
              navigate('/')
            }}
            className="nav-item text-white/70 hover:text-white hover:bg-white/10 w-full"
          >
            <ChevronRight size={16} />
            {showLabels && <span className="text-sm">{t('common.exitHome')}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Column (never compressed by mobile drawer) */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-100 px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Mobile Hamburger Menu Button */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 transition-colors flex-shrink-0"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
            >
              <Menu size={20} />
            </button>
            {/* Desktop Sidebar Collapse Button */}
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((v) => !v)}
              className="hidden lg:inline-flex p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors flex-shrink-0"
              aria-label="Toggle sidebar"
              aria-expanded={desktopSidebarOpen}
            >
              {desktopSidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-slate-500 min-w-0 truncate">
              <span className={currentPage ? 'hidden sm:inline whitespace-nowrap' : 'font-semibold text-slate-800 truncate'}>
                MediPredict AI
              </span>
              {currentPage && (
                <>
                  <ChevronRight size={14} className="hidden sm:inline flex-shrink-0" />
                  <span className="font-semibold text-slate-800 truncate">{currentPage}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
            <LanguageSwitcher />
            <NavLink
              to="/app/alerts"
              className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors flex-shrink-0"
              aria-label={t('nav.notifications')}
            >
              <Bell size={18} />
              {unreadAlertCount > 0 && (
                <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-red-500 rounded-full text-[8px] flex items-center justify-center text-white font-bold">
                  {unreadAlertCount}
                </span>
              )}
            </NavLink>
            {isAuthenticated ? (
              <Link to={profilePath} className="flex items-center gap-2 pl-1.5 sm:pl-2.5 border-l border-slate-200 hover:opacity-80 flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-teal-500 rounded-full flex items-center justify-center flex-shrink-0">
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
              <div className="flex items-center gap-2 pl-1.5 sm:pl-2.5 border-l border-slate-200">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1e3a5f] hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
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

        {/* Non-blocking Session Reconnect Strip */}
        {(sessionReconnecting || !backendConnected) && isAuthenticated && (
          <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-6 py-2 flex items-center justify-between gap-2 text-xs text-amber-800 flex-shrink-0">
            <span className="truncate">
              {isHindi
                ? 'सर्वर से पुनः कनेक्ट हो रहा है — आपका लॉगिन सेशन सुरक्षित है।'
                : 'Reconnecting to clinical server — your login session is safely preserved.'}
            </span>
            <button
              type="button"
              onClick={retrySession}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold flex-shrink-0"
            >
              <RefreshCw size={12} /> {t('common.refresh')}
            </button>
          </div>
        )}

        {/* Scrollable Page Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin scroll-pb-24">
          <div className="max-w-7xl mx-auto p-3 sm:p-6 pb-24">
            <Outlet />
          </div>
        </main>

        <VoiceAssistant />
      </div>
    </div>
  )
}
