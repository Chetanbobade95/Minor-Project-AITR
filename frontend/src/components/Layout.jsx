import React, { useEffect, useState } from 'react'
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom'
import {
  LayoutDashboard, Users, Activity, Heart, FileText,
  BarChart3, Gauge, Bell, Menu, X, ChevronDown,
  LogOut, MapPin, History, UserCog, LogIn, CalendarClock,
  ShieldCheck, UserCheck, ClipboardList, Brain, FileScan, Sliders, Layers, Sparkles, Home, RefreshCw,
} from 'lucide-react'
import BrandLogo from './BrandLogo'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import LanguageSwitcher from './LanguageSwitcher'
import VoiceAssistant from './VoiceAssistant'

const PATIENT_DRAWER_NAV = [
  { path: '/app/dashboard', icon: LayoutDashboard, labelKey: 'nav.dashboard' },
  { path: '/app/assess/unified', icon: Layers, labelKey: 'nav.healthAnalysis' },
  { path: '/app/predict/diabetes', icon: Activity, labelKey: 'nav.diabetesPrediction' },
  { path: '/app/predict/cardiovascular', icon: Heart, labelKey: 'nav.cardiovascularRisk' },
  { path: '/app/explainable-ai', icon: Brain, labelKey: 'nav.explainableAi' },
  { path: '/app/forecast', icon: Sliders, labelKey: 'nav.whatIfSimulator' },
  { path: '/app/history', icon: History, labelKey: 'nav.healthHistory' },
  { path: '/app/reports', icon: FileText, labelKey: 'nav.myReports' },
  { path: '/app/reports/scanner', icon: FileScan, labelKey: 'nav.reportScanner' },
  { path: '/app/doctors', icon: MapPin, labelKey: 'nav.findDoctors' },
  { path: '/app/appointments', icon: CalendarClock, labelKey: 'nav.bookAppointments' },
  { path: '/app/alerts', icon: Bell, labelKey: 'nav.notifications' },
  { path: '/app/profile', icon: UserCheck, labelKey: 'nav.myProfile' },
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

function getDrawerNavForRole(role) {
  if (role === 'doctor') return DOCTOR_NAV
  if (role === 'admin') return ADMIN_NAV
  return PATIENT_DRAWER_NAV
}

export default function Layout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [analysisMenuOpen, setAnalysisMenuOpen] = useState(false)
  const { unreadAlertCount, user, isAuthenticated, logout, assistantOpen, setAssistantOpen, sessionReconnecting, backendConnected, retrySession } = useApp()
  const { t, trTerm, isHindi } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setDrawerOpen(false)
    setAnalysisMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!drawerOpen) return undefined
    const handleKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [drawerOpen])

  const role = user?.role || 'patient'
  const drawerItems = getDrawerNavForRole(role)
  const profilePath = role === 'doctor' ? '/app/doctor/profile' : '/app/profile'

  const initials = user?.full_name
    ? user.full_name.split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase()
    : 'MP'

  const isAnalysisRoute = [
    '/app/assess/unified',
    '/app/predict/diabetes',
    '/app/predict/cardiovascular',
    '/app/explainable-ai',
    '/app/forecast',
  ].some((p) => location.pathname.startsWith(p))

  const isReportsRoute = ['/app/reports', '/app/reports/scanner'].some((p) =>
    location.pathname.startsWith(p)
  )

  const isDoctorFinderRoute = ['/app/doctors', '/app/appointments'].some((p) =>
    location.pathname.startsWith(p)
  )

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      {/* Premium Glass Top Navigation Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-white shadow-[0_6px_24px_rgba(16,59,112,0.06)]">
        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Hamburger + Brand */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="lg:hidden p-1.5 sm:p-2 rounded-xl text-[#103B70] hover:bg-[#EAF4FF] transition-colors flex-shrink-0"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
            >
              {drawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <Link to={role === 'doctor' ? '/app/doctor/dashboard' : role === 'admin' ? '/app/admin/dashboard' : '/app/dashboard'} className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <BrandLogo className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex-shrink-0" />
              <div className="leading-tight min-w-0">
                <span className="font-bold text-sm sm:text-base text-[#103B70] tracking-tight block truncate">
                  {t('common.brand')} <span className="text-[#35B9D8]">{t('common.brandAi')}</span>
                </span>
                <span className="hidden sm:block text-[10px] font-medium text-[#71849A] tracking-wider uppercase">
                  Clinical Intelligence
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Top Navigation */}
          {role === 'patient' ? (
            <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-[#EAF4FF]/70 border border-[#D8EBFF] rounded-full px-1.5 py-1">
              <NavLink
                to="/app/dashboard"
                className={({ isActive }) =>
                  `px-2.5 xl:px-3.5 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive ? 'bg-[#1557A6] text-white shadow-sm' : 'text-[#18324D] hover:bg-white/80 hover:text-[#1557A6]'
                  }`
                }
              >
                {t('nav.dashboard')}
              </NavLink>

              {/* Health Analysis Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setAnalysisMenuOpen(true)}
                onMouseLeave={() => setAnalysisMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setAnalysisMenuOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 xl:px-3.5 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold transition-all whitespace-nowrap ${
                    isAnalysisRoute
                      ? 'bg-[#1557A6] text-white shadow-sm'
                      : 'text-[#18324D] hover:bg-white/80 hover:text-[#1557A6]'
                  }`}
                >
                  <span>{t('nav.healthAnalysis')}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {analysisMenuOpen && (
                  <div className="absolute left-0 top-full pt-2 w-60 z-50">
                    <div className="bg-white/95 backdrop-blur-xl rounded-2xl border border-[#D8EBFF] shadow-medical p-2 space-y-0.5">
                      {[
                        { path: '/app/assess/unified', icon: Layers, key: 'nav.unifiedAssessment' },
                        { path: '/app/predict/diabetes', icon: Activity, key: 'nav.diabetesPrediction' },
                        { path: '/app/predict/cardiovascular', icon: Heart, key: 'nav.cardiovascularRisk' },
                        { path: '/app/explainable-ai', icon: Brain, key: 'nav.explainableAi' },
                        { path: '/app/forecast', icon: Sliders, key: 'nav.whatIfSimulator' },
                      ].map(({ path, icon: Icon, key }) => (
                        <NavLink
                          key={path}
                          to={path}
                          onClick={() => setAnalysisMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                              isActive ? 'bg-[#1557A6] text-white' : 'text-[#18324D] hover:bg-[#EAF4FF] hover:text-[#1557A6]'
                            }`
                          }
                        >
                          <Icon className="w-4 h-4 flex-shrink-0" />
                          <span>{t(key)}</span>
                        </NavLink>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <NavLink
                to="/app/history"
                className={({ isActive }) =>
                  `px-2.5 xl:px-3.5 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive ? 'bg-[#1557A6] text-white shadow-sm' : 'text-[#18324D] hover:bg-white/80 hover:text-[#1557A6]'
                  }`
                }
              >
                {t('nav.healthHistory')}
              </NavLink>

              <NavLink
                to="/app/reports"
                className={() =>
                  `px-2.5 xl:px-3.5 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold transition-all whitespace-nowrap ${
                    isReportsRoute ? 'bg-[#1557A6] text-white shadow-sm' : 'text-[#18324D] hover:bg-white/80 hover:text-[#1557A6]'
                  }`
                }
              >
                {t('nav.myReports')}
              </NavLink>

              <NavLink
                to="/app/doctors"
                className={() =>
                  `px-2.5 xl:px-3.5 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold transition-all whitespace-nowrap ${
                    isDoctorFinderRoute ? 'bg-[#1557A6] text-white shadow-sm' : 'text-[#18324D] hover:bg-white/80 hover:text-[#1557A6]'
                  }`
                }
              >
                {t('nav.findDoctors')}
              </NavLink>

              <button
                type="button"
                onClick={() => setAssistantOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold transition-all whitespace-nowrap ${
                  assistantOpen
                    ? 'bg-gradient-to-r from-[#1557A6] to-[#35B9D8] text-white shadow-sm'
                    : 'text-[#1557A6] bg-white/85 hover:bg-white border border-[#D8EBFF]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('nav.aiAssistant')}</span>
              </button>
            </nav>
          ) : (
            <nav className="hidden lg:flex items-center gap-1 bg-[#EAF4FF]/70 border border-[#D8EBFF] rounded-full px-1.5 py-1 overflow-x-auto">
              {drawerItems.slice(0, 6).map(({ path, labelKey }) => (
                <NavLink
                  key={path}
                  to={path}
                  className={({ isActive }) =>
                    `px-2.5 xl:px-3.5 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold transition-all whitespace-nowrap ${
                      isActive ? 'bg-[#1557A6] text-white shadow-sm' : 'text-[#18324D] hover:bg-white/80 hover:text-[#1557A6]'
                    }`
                  }
                >
                  {t(labelKey)}
                </NavLink>
              ))}
            </nav>
          )}

          {/* Right: Language Switcher + Notifications + Patient/Doctor Profile + Sign Out */}
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <LanguageSwitcher />

            <NavLink
              to="/app/alerts"
              title={t('nav.notifications')}
              className={({ isActive }) =>
                `relative p-1.5 sm:p-2 rounded-full border transition-colors ${
                  isActive
                    ? 'bg-[#1557A6] text-white border-[#1557A6]'
                    : 'bg-white/80 border-[#D8EBFF] text-[#103B70] hover:bg-[#EAF4FF]'
                }`
              }
            >
              <Bell size={16} />
              {unreadAlertCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#E65353] rounded-full text-[9px] flex items-center justify-center text-white font-bold shadow">
                  {unreadAlertCount}
                </span>
              )}
            </NavLink>

            {isAuthenticated ? (
              <div className="flex items-center gap-1 pl-1 sm:pl-1.5 border-l border-[#D8EBFF]">
                <Link
                  to={profilePath}
                  title={role === 'patient' ? t('nav.myProfile') : t('nav.doctorProfile')}
                  className="flex items-center gap-1.5 sm:gap-2 px-1 sm:px-2 py-0.5 sm:py-1 rounded-full hover:bg-[#EAF4FF] transition-colors"
                >
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-gradient-to-br from-[#103B70] via-[#1557A6] to-[#35B9D8] rounded-full flex items-center justify-center shadow-sm">
                    <span className="text-white text-[11px] sm:text-xs font-bold">{initials}</span>
                  </div>
                  <div className="hidden md:block text-left leading-tight">
                    <p className="text-xs font-semibold text-[#18324D] max-w-[110px] truncate">{user.full_name}</p>
                    <p className="text-[10px] text-[#71849A]">
                      {trTerm(user.role)}{user.patient_profile?.id ? ` · ${user.patient_profile.id}` : ''}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout()
                    navigate('/login')
                  }}
                  title={t('common.signOut')}
                  className="hidden sm:inline-flex p-2 rounded-full text-[#71849A] hover:text-[#E65353] hover:bg-[#E65353]/10 transition-colors"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 pl-2 border-l border-[#D8EBFF]">
                <Link to="/login" className="btn-primary py-1.5 px-3.5 text-xs">
                  <LogIn size={13} />
                  {t('common.signIn')}
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Sub-navigation bar for secondary clinical modules on desktop (Patient role) */}
        {role === 'patient' && (
          <div className="hidden lg:block border-t border-[#EAF4FF] bg-white/55">
            <div className="max-w-[1440px] mx-auto px-6 py-1.5 flex items-center justify-between gap-4 text-[11px]">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
                {[
                  { path: '/app/predict/diabetes', label: t('nav.diabetesPrediction'), icon: Activity },
                  { path: '/app/predict/cardiovascular', label: t('nav.cardiovascularRisk'), icon: Heart },
                  { path: '/app/explainable-ai', label: t('nav.explainableAi'), icon: Brain },
                  { path: '/app/forecast', label: t('nav.whatIfSimulator'), icon: Sliders },
                  { path: '/app/reports/scanner', label: t('nav.reportScanner'), icon: FileScan },
                  { path: '/app/appointments', label: t('nav.bookAppointments'), icon: CalendarClock },
                ].map(({ path, label, icon: Icon }) => (
                  <NavLink
                    key={path}
                    to={path}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#D8EBFF] text-[#103B70] font-semibold'
                          : 'text-[#71849A] hover:text-[#1557A6] hover:bg-[#EAF4FF]'
                      }`
                    }
                  >
                    <Icon className="w-3 h-3" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-1 text-[#71849A] hover:text-[#1557A6] font-medium whitespace-nowrap"
              >
                <Home className="w-3 h-3" />
                <span>{t('common.exitHome')}</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Mobile / Tablet Slide-over Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#103B70]/40 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside aria-label="Mobile Navigation" className="relative w-72 max-w-[85vw] bg-white/95 backdrop-blur-xl h-full shadow-2xl border-r border-[#D8EBFF] flex flex-col z-10 animate-slide-in">
            <div className="px-5 py-4 border-b border-[#EAF4FF] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo className="w-9 h-9" />
                <span className="font-bold text-base text-[#103B70]">
                  {t('common.brand')} <span className="text-[#35B9D8]">{t('common.brandAi')}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-[#71849A] hover:bg-[#EAF4FF]"
              >
                <X size={18} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {drawerItems.map(({ path, icon: Icon, labelKey }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `nav-item ${isActive ? 'nav-item-active' : 'nav-item-inactive'}`
                  }
                >
                  <Icon size={17} className="flex-shrink-0" />
                  <span className="text-sm">{t(labelKey)}</span>
                </NavLink>
              ))}

              {role === 'patient' && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false)
                    setAssistantOpen(true)
                  }}
                  className="nav-item text-[#1557A6] bg-[#EAF4FF] hover:bg-[#D8EBFF] w-full"
                >
                  <Sparkles size={17} />
                  <span className="text-sm font-semibold">{t('nav.aiAssistant')}</span>
                </button>
              )}
            </nav>

            <div className="p-3 border-t border-[#EAF4FF] space-y-1">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false)
                    logout()
                    navigate('/login')
                  }}
                  className="nav-item text-[#E65353] hover:bg-[#E65353]/10 w-full"
                >
                  <LogOut size={17} />
                  <span className="text-sm">{t('common.signOut')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false)
                  navigate('/')
                }}
                className="nav-item text-[#71849A] hover:bg-[#EAF4FF] w-full"
              >
                <Home size={17} />
                <span className="text-sm">{t('common.exitHome')}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {(sessionReconnecting || !backendConnected) && isAuthenticated && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-6 py-2 flex items-center justify-between gap-2 text-xs text-amber-800">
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

      {/* Main Content Canvas */}
      <main className="flex-1 w-full min-w-0">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 sm:py-7 pb-24">
          <Outlet />
        </div>
      </main>

      <VoiceAssistant />
    </div>
  )
}
