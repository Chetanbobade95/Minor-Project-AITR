import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Stethoscope,
  Activity,
  Heart,
  FileText,
  History,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Menu,
  X,
  HelpCircle,
  Lock,
  AlertCircle,
  ClipboardList,
  UserCheck,
} from 'lucide-react'
import { useApp, roleHomePath } from '../context/AppContext'
import LanguageSwitcher from '../components/LanguageSwitcher'
import HealthcareImage from '../components/HealthcareImage'

export default function LandingPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)

  const handlePatientAction = (patientTargetPath) => {
    setMenuOpen(false)
    if (isAuthenticated) {
      if (user?.role === 'Patient') {
        navigate(patientTargetPath)
      } else {
        navigate(roleHomePath(user?.role))
      }
    } else {
      navigate('/login', { state: { from: { pathname: patientTargetPath } } })
    }
  }

  const handleStartCheck = (checkType = null) => {
    const dest = checkType
      ? `/patient/health-check/${checkType === 'cardiovascular' ? 'heart' : 'diabetes'}`
      : '/patient/health-check'
    setMenuOpen(false)
    if (isAuthenticated) {
      if (user?.role === 'Patient') {
        navigate(dest)
      } else {
        navigate(roleHomePath(user?.role))
      }
    } else {
      navigate('/register', { state: { from: { pathname: dest } } })
    }
  }

  const scrollTo = (id) => {
    setMenuOpen(false)
    if (id === '#top') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const services = [
    {
      id: 'diabetes',
      icon: Activity,
      accent: 'bg-[#F0FDFA] text-[#0D9488] border-teal-200',
      title: t('landing.diabetesCardTitle'),
      desc: t('landing.diabetesCardDesc'),
      actionLabel: t('landing.startCheck'),
      onClick: () => handlePatientAction('/patient/health-check/diabetes'),
    },
    {
      id: 'heart',
      icon: Heart,
      accent: 'bg-rose-50 text-rose-600 border-rose-200',
      title: t('landing.heartCardTitle'),
      desc: t('landing.heartCardDesc'),
      actionLabel: t('landing.startCheck'),
      onClick: () => handlePatientAction('/patient/health-check/heart'),
    },
    {
      id: 'reports',
      icon: FileText,
      accent: 'bg-[#EFF6FF] text-[#2563EB] border-blue-200',
      title: t('landing.reportsCardTitle'),
      desc: t('landing.reportsCardDesc'),
      actionLabel: t('patientHome.cardReportTitle'),
      onClick: () => handlePatientAction('/patient/reports'),
    },
    {
      id: 'history',
      icon: History,
      accent: 'bg-amber-50 text-[#D97706] border-amber-200',
      title: t('landing.historyCardTitle'),
      desc: t('landing.historyCardDesc'),
      actionLabel: t('patientNav.history'),
      onClick: () => handlePatientAction('/patient/history'),
    },
    {
      id: 'guidance',
      icon: BookOpen,
      accent: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
      title: t('landing.guidanceCardTitle'),
      desc: t('landing.guidanceCardDesc'),
      actionLabel: t('patientNav.guidance'),
      onClick: () => handlePatientAction('/patient/health-guidance'),
    },
  ]

  const steps = [
    { icon: ClipboardList, title: t('landing.how1Title'), desc: t('landing.how1Desc') },
    { icon: Activity, title: t('landing.how2Title'), desc: t('landing.how2Desc') },
    { icon: FileText, title: t('landing.how3Title'), desc: t('landing.how3Desc') },
    { icon: UserCheck, title: t('landing.how4Title'), desc: t('landing.how4Desc') },
  ]

  return (
    <div id="top" className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* 1. Patient-First Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => scrollTo('#top')}
            className="flex items-center gap-2.5 text-left flex-shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-[#0D9488] flex items-center justify-center">
              <Stethoscope className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <span className="font-display font-bold text-lg text-[#0F172A] leading-none block">
                {t('brand')}
              </span>
              <span className="text-[11px] text-[#64748B] hidden sm:block mt-0.5">
                {t('tagline')}
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#475569]" aria-label="Primary Navigation">
            <button type="button" onClick={() => scrollTo('#top')} className="hover:text-[#0D9488] transition-colors whitespace-nowrap">
              {t('patientNav.home')}
            </button>
            <button type="button" onClick={() => scrollTo('#services')} className="hover:text-[#0D9488] transition-colors whitespace-nowrap">
              {t('patientNav.healthCheck')}
            </button>
            <button type="button" onClick={() => scrollTo('#guidance-preview')} className="hover:text-[#0D9488] transition-colors whitespace-nowrap">
              {t('patientNav.guidance')}
            </button>
            <button type="button" onClick={() => scrollTo('#faq')} className="hover:text-[#0D9488] transition-colors whitespace-nowrap">
              FAQ
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 flex-shrink-0">
            <LanguageSwitcher />
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate(roleHomePath(user?.role))}
                className="px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold whitespace-nowrap transition-colors"
              >
                {t('common.openPortal')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login', { state: { from: { pathname: '/patient/dashboard' } } })}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold whitespace-nowrap transition-colors"
                >
                  {t('common.signIn')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login', { state: { from: { pathname: '/doctor/dashboard' } } })}
                  className="px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold whitespace-nowrap transition-colors"
                >
                  {t('common.doctorLogin')}
                </button>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="p-2 rounded-xl border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F1F5F9]"
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="md:hidden bg-white border-t border-[#E2E8F0] px-4 py-4 space-y-2">
            <button type="button" onClick={() => scrollTo('#top')} className="block w-full text-left py-2 text-sm font-medium text-[#0F172A]">
              {t('patientNav.home')}
            </button>
            <button type="button" onClick={() => scrollTo('#services')} className="block w-full text-left py-2 text-sm font-medium text-[#0F172A]">
              {t('patientNav.healthCheck')}
            </button>
            <button type="button" onClick={() => scrollTo('#guidance-preview')} className="block w-full text-left py-2 text-sm font-medium text-[#0F172A]">
              {t('patientNav.guidance')}
            </button>
            <button type="button" onClick={() => scrollTo('#faq')} className="block w-full text-left py-2 text-sm font-medium text-[#0F172A]">
              FAQ
            </button>

            <div className="pt-2 flex gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    navigate(roleHomePath(user?.role))
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-semibold"
                >
                  {t('common.openPortal')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/login', { state: { from: { pathname: '/patient/dashboard' } } })
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#0F172A]"
                  >
                    {t('common.signIn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/login', { state: { from: { pathname: '/doctor/dashboard' } } })
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-semibold"
                  >
                    {t('common.doctorLogin')}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* 2. Patient-Focused Hero Section */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F0FDFA] border border-teal-200 text-[#0F766E] text-xs font-semibold">
              <ShieldCheck size={14} className="text-[#0D9488]" />
              {t('landing.badge')}
            </span>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-[#0F172A] leading-tight">
              {t('landing.heroTitle')}
            </h1>

            <p className="text-base sm:text-lg text-[#64748B] leading-relaxed max-w-xl">
              {t('landing.heroSubtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleStartCheck()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-base shadow-sm transition-colors"
              >
                {t('landing.startCheck')}
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollTo('#services')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-semibold text-base transition-colors"
              >
                {t('landing.exploreServices')}
              </button>
            </div>

            {!isAuthenticated && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-sm text-[#64748B]">
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="font-semibold text-[#0D9488] hover:underline"
                >
                  {t('landing.patientRegister')} →
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigate('/login', { state: { from: { pathname: '/patient/dashboard' } } })}
                  className="font-semibold text-[#0F172A] hover:text-[#0D9488]"
                >
                  {t('common.signIn')}
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <HealthcareImage
              src="/images/doctors/hero-consultation.webp"
              alt={t('landing.heroImageAlt')}
              lazy={false}
              className="aspect-[16/10] w-full rounded-2xl border border-[#E2E8F0] shadow-medical"
            />
          </div>
        </div>
      </section>

      {/* 3. Health Assessment Services ("How Can We Help You Today?") */}
      <section id="services" className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {t('landing.servicesTitle')}
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] mt-2 leading-relaxed">
            {t('landing.servicesSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((svc) => {
            const Icon = svc.icon
            return (
              <button
                key={svc.id}
                type="button"
                onClick={svc.onClick}
                className="h-full text-left bg-white hover:border-[#0D9488] rounded-2xl border border-[#E2E8F0] p-6 shadow-card hover:shadow-hover transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-3">
                  <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${svc.accent}`}>
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#0F172A] group-hover:text-[#0F766E] transition-colors">
                    {svc.title}
                  </h3>
                  <p className="text-sm text-[#64748B] leading-relaxed">{svc.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488]">
                  {svc.actionLabel}
                  <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* 4. How It Works (4 Simple Steps) */}
      <section id="how" className="bg-white border-y border-[#E2E8F0] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {t('landing.howTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-2">
              {t('landing.howSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((step) => {
              const Icon = step.icon
              return (
                <div
                  key={step.title}
                  className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-6 flex flex-col gap-3"
                >
                  <div className="w-11 h-11 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0D9488]">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <h3 className="font-display font-bold text-base text-[#0F172A]">{step.title}</h3>
                  <p className="text-sm text-[#64748B] leading-relaxed">{step.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 5. Benefits for Patients */}
      <section id="about" className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">{t('landing.benefitsTitle')}</h2>
            <ul className="space-y-3.5">
              {[
                t('landing.benefit1'),
                t('landing.benefit2'),
                t('landing.benefit3'),
                t('landing.benefit4'),
              ].map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-sm sm:text-base text-[#334155]">
                  <CheckCircle2 size={18} className="text-[#0D9488] flex-shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            {!isAuthenticated && (
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors"
                >
                  {t('landing.patientRegister')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="px-5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold transition-colors"
                >
                  {t('common.signIn')}
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <HealthcareImage
              src="/images/patients/senior-family-care.webp"
              alt={t('landing.familyAlt')}
              className="aspect-[4/3] rounded-2xl border border-[#E2E8F0]"
            />
            <HealthcareImage
              src="/images/doctors/indian-care-team.webp"
              alt={t('landing.careTeamAlt')}
              className="aspect-[4/3] rounded-2xl border border-[#E2E8F0]"
            />
          </div>
        </div>
      </section>

      {/* 6. Health Awareness and Guidance */}
      <section id="guidance-preview" className="bg-white border-y border-[#E2E8F0] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                {t('landing.guidancePreviewTitle')}
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] mt-2 leading-relaxed">
                {t('landing.guidancePreviewSubtitle')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handlePatientAction('/patient/health-guidance')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold self-start sm:self-auto transition-colors"
            >
              {t('patientNav.guidance')}
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <figure className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
              <HealthcareImage
                src="/images/lifestyle/indian-balanced-thali.webp"
                alt={t('guidance.mealCaption')}
                className="aspect-[4/3] w-full"
              />
              <figcaption className="p-4 text-xs sm:text-sm text-[#475569] leading-relaxed">
                {t('guidance.mealCaption')}
              </figcaption>
            </figure>

            <figure className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
              <HealthcareImage
                src="/images/lifestyle/morning-park-walk.webp"
                alt={t('guidance.walkCaption')}
                className="aspect-[4/3] w-full"
              />
              <figcaption className="p-4 text-xs sm:text-sm text-[#475569] leading-relaxed">
                {t('guidance.walkCaption')}
              </figcaption>
            </figure>

            <figure className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
              <HealthcareImage
                src="/images/healthcare/vitals-monitoring.webp"
                alt={t('landing.vitalsAlt')}
                className="aspect-[4/3] w-full"
              />
              <figcaption className="p-4 text-xs sm:text-sm text-[#475569] leading-relaxed">
                {t('guidance.vitalsCaption')}
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 7. Frequently Asked Questions */}
      <section id="faq" className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-14 sm:py-16 space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#0F172A] text-center mb-6 flex items-center justify-center gap-2">
          <HelpCircle size={22} className="text-[#0D9488]" />
          {t('landing.faqTitle')}
        </h2>
        {[
          { q: t('landing.faq1Q'), a: t('landing.faq1A') },
          { q: t('landing.faq2Q'), a: t('landing.faq2A') },
          { q: t('landing.faq3Q'), a: t('landing.faq3A') },
        ].map((item) => (
          <div key={item.q} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6">
            <h3 className="font-display font-bold text-[#0F172A] text-base mb-1.5">{item.q}</h3>
            <p className="text-sm text-[#64748B] leading-relaxed">{item.a}</p>
          </div>
        ))}
      </section>

      {/* 8. Privacy Information & Medical Disclaimer */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-14">
        <div className="rounded-2xl bg-[#F0FDFA] border border-teal-200 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-[#0F172A]">
            <Lock size={18} className="text-[#0D9488]" />
            <h2 className="font-display font-bold text-lg">{t('landing.privacyTitle')}</h2>
          </div>
          <p className="text-sm sm:text-base text-[#334155] leading-relaxed">{t('landing.privacyBody')}</p>
          <div className="pt-3 border-t border-teal-200 flex items-start gap-2.5 text-xs sm:text-sm text-[#475569]">
            <AlertCircle size={16} className="text-[#D97706] flex-shrink-0 mt-0.5" />
            <span>{t('common.disclaimerBody')}</span>
          </div>
        </div>
      </section>

      {/* 9. Professional Footer */}
      <footer className="bg-[#0F172A] text-slate-300 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0D9488] flex items-center justify-center">
                <Stethoscope size={18} className="text-white" />
              </div>
              <span className="font-display font-bold text-white text-lg">{t('brand')}</span>
            </div>
            <p className="text-xs text-slate-400">{t('landing.footerProjectNote')}</p>
            <div className="pt-1">
              <LanguageSwitcher />
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <p className="font-semibold text-white">{t('landing.footerLinksTitle')}</p>
            <ul className="space-y-1.5 text-slate-400 text-xs">
              <li><button type="button" onClick={() => scrollTo('#top')} className="hover:text-white">{t('patientNav.home')}</button></li>
              <li><button type="button" onClick={() => handlePatientAction('/patient/health-check/diabetes')} className="hover:text-white">{t('landing.diabetesCardTitle')}</button></li>
              <li><button type="button" onClick={() => handlePatientAction('/patient/health-check/heart')} className="hover:text-white">{t('landing.heartCardTitle')}</button></li>
              <li><button type="button" onClick={() => handlePatientAction('/patient/reports')} className="hover:text-white">{t('landing.reportsCardTitle')}</button></li>
              <li><button type="button" onClick={() => handlePatientAction('/patient/health-guidance')} className="hover:text-white">{t('landing.guidanceCardTitle')}</button></li>
              <li className="pt-2 border-t border-slate-800">
                <button type="button" onClick={() => navigate('/login')} className="text-teal-400 hover:text-teal-300">
                  {t('landing.footerStaffAccess')}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2 text-xs text-slate-400 leading-relaxed">
            <p className="font-semibold text-white text-sm">{t('landing.footerPrivacyTitle')}</p>
            <p>{t('landing.privacyBody')}</p>
            <p className="pt-1 text-slate-500">{t('common.disclaimerBody')}</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
