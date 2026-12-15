import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Heart,
  Brain,
  FileScan,
  ArrowRight,
  Menu,
  X,
  Shield,
  Zap,
  Clock,
  CheckCircle,
  Users,
  TrendingUp,
  FileText,
  Lock,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useApp } from "../context/AppContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import BrandLogo from "../components/BrandLogo";

function NavBar({ onGetStarted, onSignIn }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { label: t("landing.featuresNav"), href: "#features" },
    { label: t("landing.howItWorksNav"), href: "#how-it-works" },
    { label: t("landing.aboutNav"), href: "#about" },
  ];

  const scrollTo = (href) => {
    setMenuOpen(false);
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "bg-white shadow-lg" : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <BrandLogo className="w-10 h-10" />
            <span className={`font-bold text-lg tracking-tight ${scrolled ? "text-[#1e3a5f]" : "text-white"}`}>
              MediPredict <span className="text-teal-500">AI</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <button
                key={link.href}
                onClick={() => scrollTo(link.href)}
                className={`text-sm font-medium transition-colors hover:text-teal-500 bg-transparent border-none cursor-pointer ${
                  scrolled ? "text-gray-700" : "text-white/90"
                }`}
              >
                {link.label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher dark={!scrolled} />
            <button
              onClick={onSignIn}
              className={`text-sm font-medium px-4 py-2 rounded-lg transition-colors ${
                scrolled ? "text-gray-700 hover:text-teal-600" : "text-white/90 hover:text-white"
              }`}
            >
              {t("common.signIn")}
            </button>
            <button
              onClick={onGetStarted}
              className="text-sm font-semibold px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg transition-colors shadow-sm"
            >
              {t("landing.getStarted")}
            </button>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <LanguageSwitcher dark={!scrolled} />
            <button
              className={`p-2 rounded-lg ${scrolled ? "text-gray-700" : "text-white"}`}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden bg-white shadow-xl border-t border-gray-100">
          <div className="px-4 py-4 flex flex-col gap-3">
            {navLinks.map((link) => (
              <button
                key={link.href}
                onClick={() => scrollTo(link.href)}
                className="text-left text-sm font-medium text-gray-700 hover:text-teal-600 py-2 border-none bg-transparent cursor-pointer"
              >
                {link.label}
              </button>
            ))}
            <hr className="border-gray-100" />
            <button
              onClick={onSignIn}
              className="text-sm font-medium text-gray-700 hover:text-teal-600 py-2 text-left border-none bg-transparent cursor-pointer"
            >
              {t("common.signIn")}
            </button>
            <button
              onClick={onGetStarted}
              className="text-sm font-semibold px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg transition-colors"
            >
              {t("landing.getStarted")}
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useApp();
  const { t, isHindi } = useLanguage();

  const handleGetStarted = () => navigate("/register");
  const handleSignIn = () => navigate("/login");
  const handleFeatureClick = (route) => {
    if (isAuthenticated) {
      navigate(route);
    } else {
      navigate("/login", { state: { from: route } });
    }
  };
  const handleExploreFeatures = () => {
    const el = document.querySelector("#features");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const features = [
    {
      icon: Activity,
      title: t("landing.featDiabetesTitle"),
      description: t("landing.featDiabetesDesc"),
      iconBg: "bg-blue-100",
      iconColor: "text-blue-600",
      route: "/app/predict/diabetes",
    },
    {
      icon: Heart,
      title: t("landing.featCvTitle"),
      description: t("landing.featCvDesc"),
      iconBg: "bg-red-100",
      iconColor: "text-red-500",
      route: "/app/predict/cardiovascular",
    },
    {
      icon: Brain,
      title: t("landing.featExplainTitle"),
      description: t("landing.featExplainDesc"),
      iconBg: "bg-purple-100",
      iconColor: "text-purple-600",
      route: "/app/explainable-ai",
    },
    {
      icon: FileScan,
      title: t("landing.featScannerTitle"),
      description: t("landing.featScannerDesc"),
      iconBg: "bg-teal-100",
      iconColor: "text-teal-600",
      route: "/app/reports/scanner",
    },
  ];

  const steps = [
    { step: "01", title: t("landing.step1Title"), description: t("landing.step1Desc"), icon: Users },
    { step: "02", title: t("landing.step2Title"), description: t("landing.step2Desc"), icon: FileText },
    { step: "03", title: t("landing.step3Title"), description: t("landing.step3Desc"), icon: TrendingUp },
    { step: "04", title: t("landing.step4Title"), description: t("landing.step4Desc"), icon: CheckCircle },
  ];

  return (
    <div className="min-h-screen antialiased">
      <NavBar onGetStarted={handleGetStarted} onSignIn={handleSignIn} />

      {/* Hero */}
      <section
        className="relative min-h-screen flex flex-col justify-center overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1e3a5f 0%, #0f2544 50%, #0a1628 100%)" }}
      >
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-teal-500/40 bg-teal-900/30 mb-8">
              <div className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
              <span className="text-teal-400 text-xs font-semibold uppercase tracking-widest">
                {t("landing.heroBadge")}
              </span>
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold text-white leading-tight mb-6">
              <span className="block">{t("landing.heroTitle1")}</span>
              <span
                className="block"
                style={{
                  background: "linear-gradient(90deg, #0d9488, #3b82f6)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                {t("landing.heroTitle2")}
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-white/75 leading-relaxed mb-10 max-w-2xl mx-auto">
              {t("landing.heroSubtitle")}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-14">
              <button
                onClick={handleGetStarted}
                className="flex items-center gap-2 px-8 py-3.5 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-xl transition-all shadow-lg"
              >
                {t("landing.getStarted")}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={handleExploreFeatures}
                className="flex items-center gap-2 px-8 py-3.5 border border-white/30 hover:border-white/60 text-white font-semibold rounded-xl transition-all hover:bg-white/10"
              >
                {t("landing.exploreFeatures")}
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-4 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15">
                <Zap className="w-3.5 h-3.5 text-teal-400" />
                {isHindi ? "प्रशिक्षित ML मॉडल (SHAP)" : "Trained ML + SHAP"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15">
                <Clock className="w-3.5 h-3.5 text-teal-400" />
                {isHindi ? "द्विभाषी: English और हिंदी" : "Bilingual: English & हिंदी"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15">
                <Shield className="w-3.5 h-3.5 text-teal-400" />
                {isHindi ? "RBAC सुरक्षित रिकॉर्ड" : "RBAC Protected Records"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-100 mb-4">
              <span className="text-teal-600 text-xs font-semibold uppercase tracking-wider">
                {t("landing.capabilitiesBadge")}
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#1e3a5f] mb-4">
              {t("landing.capabilitiesTitle")}
            </h2>
            <p className="text-gray-500 max-w-2xl mx-auto text-base">
              {t("landing.capabilitiesSubtitle")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map(({ icon: Icon, title, description, iconBg, iconColor, route }) => (
              <button
                key={title}
                type="button"
                onClick={() => handleFeatureClick(route)}
                className="text-left bg-white border border-gray-100 hover:border-teal-300 rounded-2xl p-6 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className={`w-12 h-12 ${iconBg} rounded-xl flex items-center justify-center mb-5`}>
                    <Icon className={`w-6 h-6 ${iconColor}`} />
                  </div>
                  <h3 className="font-bold text-[#1e3a5f] text-base mb-2.5 group-hover:text-teal-700 transition-colors">{title}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed">{description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-teal-600">
                  <span>{isHindi ? "खोलें" : "Open"}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#1e3a5f] mb-3">{t("landing.howTitle")}</h2>
            <p className="text-gray-500 max-w-xl mx-auto text-base">{t("landing.howSubtitle")}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map(({ step, title, description, icon: Icon }) => (
              <div key={step} className="bg-white rounded-2xl border border-slate-200 p-6 text-center shadow-sm">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
                  style={{ background: "linear-gradient(135deg, #0d9488, #3b82f6)" }}
                >
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div className="text-xs font-mono font-bold text-teal-600 mb-1">{step}</div>
                <h3 className="font-bold text-[#1e3a5f] text-base mb-2">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About & Footer */}
      <section id="about" className="py-16 bg-white border-t border-slate-100">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1e3a5f]">{t("landing.aboutTitle")}</h2>
          <p className="text-gray-600 text-sm sm:text-base leading-relaxed">{t("landing.aboutDesc")}</p>
          <div className="pt-2">
            <button
              onClick={handleGetStarted}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#1e3a5f] hover:bg-[#162d4a] text-white font-semibold rounded-xl text-sm shadow"
            >
              {t("landing.getStarted")} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="py-8 bg-[#0a1628] text-white/60 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="w-7 h-7" />
            <Lock className="w-3.5 h-3.5 text-teal-400" />
            <span>© {new Date().getFullYear()} MediPredict AI</span>
          </div>
          <p className="text-center md:text-right max-w-2xl text-white/50">{t("landing.disclaimerFooter")}</p>
        </div>
      </footer>
    </div>
  );
}
