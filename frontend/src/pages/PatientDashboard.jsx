import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity, HeartPulse, FileText, MapPin, CalendarClock, Brain, FileScan, Sliders, Layers,
  AlertCircle, ShieldCheck, ArrowRight, History, User, CheckCircle2, Droplets, Gauge, Scale,
  Heart, Sparkles, TrendingUp, Calendar,
} from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'
import DigitalHealthTwin from '../components/DigitalHealthTwin'

function riskColor(level) {
  if (/high/i.test(level || '')) return '#E65353'
  if (/mod/i.test(level || '')) return '#F0A83C'
  if (/low/i.test(level || '')) return '#22A77A'
  return '#35B9D8'
}

export default function PatientDashboard() {
  const { user, patients, unreadAlertCount, setAssistantOpen } = useApp()
  const { t, td, trTerm, trRisk, isHindi, lang } = useLanguage()
  const profile = user?.patient_profile || patients?.[0] || null
  const L = (en, hi) => (isHindi ? hi : en)

  const [history, setHistory] = useState(null)
  const [explainable, setExplainable] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [histRes, apptRes, repRes, expRes] = await Promise.all([
          api.getHistory().catch(() => null),
          api.getAppointments().catch(() => []),
          api.listMedicalReports().catch(() => []),
          profile?.id ? api.getExplainableInsights(profile.id).catch(() => null) : Promise.resolve(null),
        ])
        if (!active) return
        setHistory(histRes)
        setAppointments(Array.isArray(apptRes) ? apptRes : [])
        setReports(Array.isArray(repRes) ? repRes : [])
        setExplainable(expRes)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [profile?.id])

  const predictions = history?.predictions || []
  const records = [...(history?.health_records || [])].sort((a, b) =>
    String(b.recorded_at || '').localeCompare(String(a.recorded_at || ''))
  )

  const latestVal = (field) => records.find((r) => r[field] != null)?.[field] ?? profile?.[field] ?? null

  const glucoseVal = latestVal('glucose')
  const hba1cVal = latestVal('hba1c')
  const sbpVal = latestVal('systolic_bp')
  const dbpVal = latestVal('diastolic_bp')
  const bmiVal = latestVal('bmi')
  const cholTier = latestVal('cholesterol')

  const latestAssessmentAt = predictions[0]?.created_at || profile?.date || null
  const formattedAssessmentDate = latestAssessmentAt
    ? new Date(latestAssessmentAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
      })
    : L('No assessment yet', 'अभी कोई आकलन नहीं')

  const diabLevel = profile?.diabetesRisk || explainable?.diabetes?.risk_level || null
  const diabProb = profile?.diabetesProbability ?? explainable?.diabetes?.probability ?? null
  const cvLevel = profile?.cvRisk || explainable?.cardiovascular?.risk_level || null
  const cvProb = profile?.cvProbability ?? explainable?.cardiovascular?.probability ?? null

  const overallSummary = (() => {
    if (!diabLevel && !cvLevel) {
      return L(
        'No screening assessment has been run yet under your profile. Run a Clinical Checkup or scan a lab report to generate personalized AI insights.',
        'आपकी प्रोफ़ाइल के तहत अभी कोई स्क्रीनिंग आकलन नहीं हुआ है। व्यक्तिगत AI अंतर्दृष्टि पाने के लिए क्लिनिकल जांच चलाएं या लैब रिपोर्ट स्कैन करें।'
      )
    }
    if (/high/i.test(diabLevel || '') || /high/i.test(cvLevel || '')) {
      return L(
        'At least one screening indicator shows elevated risk. Review Explainable AI factors and consider consulting a qualified specialist.',
        'कम से कम एक स्क्रीनिंग संकेतक में उच्च जोखिम दिखा है। AI स्पष्टीकरण देखें और योग्य विशेषज्ञ से परामर्श लेने पर विचार करें।'
      )
    }
    if (/mod/i.test(diabLevel || '') || /mod/i.test(cvLevel || '')) {
      return L(
        'Moderate cardiometabolic screening indicators detected. Preventive lifestyle optimization and routine monitoring are advised.',
        'मध्यम कार्डियोमेटाबोलिक जोखिम संकेत मिले हैं। निवारक जीवनशैली सुधार और नियमित निगरानी की सलाह दी जाती है।'
      )
    }
    return L(
      'Latest Type-2 Diabetes and Cardiovascular screenings are within Low risk tiers. Continue regular preventive health tracking.',
      'नवीनतम टाइप-2 मधुमेह और हृदय रोग स्क्रीनिंग कम जोखिम श्रेणी में हैं। नियमित स्वास्थ्य निगरानी जारी रखें।'
    )
  })()

  const metricCards = [
    {
      label: L('Blood Glucose', 'रक्त शर्करा (Glucose)'),
      value: glucoseVal != null ? `${glucoseVal}` : '—',
      unit: glucoseVal != null ? 'mg/dL' : '',
      status: glucoseVal == null ? 'neutral' : Number(glucoseVal) >= 126 ? 'high' : Number(glucoseVal) >= 100 ? 'moderate' : 'low',
      icon: Droplets,
    },
    {
      label: L('Blood Pressure', 'रक्तचाप (BP)'),
      value: sbpVal != null ? `${sbpVal}/${dbpVal ?? '—'}` : '—',
      unit: sbpVal != null ? 'mmHg' : '',
      status: sbpVal == null ? 'neutral' : Number(sbpVal) >= 140 ? 'high' : Number(sbpVal) >= 125 ? 'moderate' : 'low',
      icon: HeartPulse,
    },
    {
      label: 'BMI',
      value: bmiVal != null ? `${bmiVal}` : '—',
      unit: bmiVal != null ? 'kg/m²' : '',
      status: bmiVal == null ? 'neutral' : Number(bmiVal) >= 30 ? 'high' : Number(bmiVal) >= 25 ? 'moderate' : 'low',
      icon: Scale,
    },
    {
      label: L('Cholesterol', 'कोलेस्ट्रॉल स्तर'),
      value: cholTier != null ? ([null, L('Normal', 'सामान्य'), L('Above Normal', 'सामान्य से अधिक'), L('Elevated', 'अधिक')][cholTier] || String(cholTier)) : '—',
      unit: cholTier != null ? L(`Tier ${cholTier}`, `स्तर ${cholTier}`) : '',
      status: cholTier == null ? 'neutral' : Number(cholTier) >= 3 ? 'high' : Number(cholTier) === 2 ? 'moderate' : 'low',
      icon: Gauge,
    },
    {
      label: 'HbA1c',
      value: hba1cVal != null ? `${hba1cVal}` : '—',
      unit: hba1cVal != null ? '%' : '',
      status: hba1cVal == null ? 'neutral' : Number(hba1cVal) >= 6.5 ? 'high' : Number(hba1cVal) >= 5.7 ? 'moderate' : 'low',
      icon: Activity,
    },
  ]

  const missingFields = (profile?.missing_fields || []).map((f) => trTerm(f))
  const upcomingAppts = appointments.filter((a) => ['booked', 'confirmed', 'rescheduled'].includes(a.status))

  const trendData = [...predictions]
    .reverse()
    .map((p, idx) => ({
      step: p.created_at ? p.created_at.slice(5, 10) : `#${idx + 1}`,
      diabetes: p.prediction_type === 'diabetes' ? p.probability : null,
      cardiovascular: p.prediction_type === 'cardiovascular' ? p.probability : null,
    }))

  const riskCards = [
    {
      key: 'diabetes',
      title: L('Type-2 Diabetes Risk', 'टाइप-2 मधुमेह जोखिम'),
      level: diabLevel,
      pct: diabProb,
      icon: Activity,
      detailPath: '/app/predict/diabetes',
      factors: (explainable?.diabetes?.factors || []).slice(0, 4),
      summary: explainable?.diabetes?.summary_text || null,
      recs: explainable?.diabetes?.discussion_points || [
        L('Monitor fasting blood glucose and HbA1c with your physician.', 'फास्टिंग ग्लूकोज और HbA1c की नियमित जांच कराएं।'),
        L('Target balanced fiber-rich meals and regular physical activity.', 'संतुलित आहार और नियमित व्यायाम अपनाएं।'),
      ],
      indicators: [
        { k: L('Glucose', 'ग्लूकोज'), v: glucoseVal != null ? `${glucoseVal} mg/dL` : '—' },
        { k: 'HbA1c', v: hba1cVal != null ? `${hba1cVal}%` : '—' },
        { k: 'BMI', v: bmiVal != null ? `${bmiVal} kg/m²` : '—' },
      ],
    },
    {
      key: 'cardiovascular',
      title: L('Cardiovascular Disease Risk', 'हृदय रोग जोखिम'),
      level: cvLevel,
      pct: cvProb,
      icon: Heart,
      detailPath: '/app/predict/cardiovascular',
      factors: (explainable?.cardiovascular?.factors || []).slice(0, 4),
      summary: explainable?.cardiovascular?.summary_text || null,
      recs: explainable?.cardiovascular?.discussion_points || [
        L('Track systolic/diastolic blood pressure and lipid panel trends.', 'सिस्टोलिक/डायस्टोलिक रक्तचाप और लिपिड जांच पर नज़र रखें।'),
        L('Discuss personalized aerobic exercise and sodium intake with your doctor.', 'व्यायाम व आहार के लिए अपने डॉक्टर से सलाह लें।'),
      ],
      indicators: [
        { k: L('Blood Pressure', 'रक्तचाप'), v: sbpVal != null ? `${sbpVal}/${dbpVal ?? '—'} mmHg` : '—' },
        { k: L('Cholesterol', 'कोलेस्ट्रॉल'), v: cholTier != null ? L(`Tier ${cholTier}`, `स्तर ${cholTier}`) : '—' },
        { k: L('Activity', 'सक्रियता'), v: profile?.physical_activity ? trTerm(profile.physical_activity) : '—' },
      ],
    },
  ]

  const statusDot = {
    low: 'bg-[#22A77A]',
    moderate: 'bg-[#F0A83C]',
    high: 'bg-[#E65353]',
    neutral: 'bg-[#35B9D8]',
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* A. PATIENT OVERVIEW HERO BANNER */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#103B70] via-[#1557A6] to-[#1D6FC9] p-6 sm:p-7 text-white shadow-medical border border-white/25">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#35B9D8]/25 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[11px] font-semibold uppercase tracking-wider text-[#D8EBFF]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#35B9D8]" />
              {t('dashRedesign.patientOverview')} · {t('patientDash.permanentBadge')}
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {profile?.name || user?.full_name || trTerm('patient')}
              </h1>
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[#D8EBFF]">
                ID: {profile?.id || '—'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#D8EBFF]">
              <span>{profile?.age ? `${profile.age} ${t('common.years')}` : L('Age not set', 'आयु दर्ज नहीं')}</span>
              <span className="opacity-50">•</span>
              <span>{profile?.gender ? trTerm(profile.gender) : L('Gender not set', 'लिंग दर्ज नहीं')}</span>
              <span className="opacity-50">•</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#35B9D8]" />
                {t('dashRedesign.assessmentDate')}: <strong className="text-white">{formattedAssessmentDate}</strong>
              </span>
            </div>

            <div className="pt-1">
              <p className="text-xs sm:text-sm text-white/90 leading-relaxed bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-2.5">
                <strong className="text-[#35B9D8] mr-1.5">{t('dashRedesign.overallSummary')}:</strong>
                {overallSummary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 flex-shrink-0">
            <Link
              to="/app/assess/unified"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#35B9D8] hover:bg-[#5bc9e3] text-[#103B70] font-bold text-xs shadow-sm transition-all"
            >
              <Layers className="w-4 h-4" />
              {t('patientDash.unifiedBtn')}
            </Link>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/20 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#35B9D8]" />
                {t('nav.aiAssistant')}
              </button>
              <Link
                to="/app/profile"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/20 transition-colors"
              >
                <User className="w-3.5 h-3.5" />
                {t('patientDash.profileBtn')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Incomplete Profile Alert */}
      {profile && !profile.profile_completed && (
        <div className="rounded-3xl bg-[#F0A83C]/15 border border-[#F0A83C]/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 backdrop-blur-md">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#b57310] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#18324D]">{t('patientDash.incompleteTitle')}</p>
              <p className="text-xs text-[#71849A] mt-0.5">
                {t('patientDash.incompleteDesc', { fields: missingFields.join(', ') || '—' })}
              </p>
            </div>
          </div>
          <Link
            to="/app/onboarding"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F0A83C] hover:brightness-95 text-white text-xs font-semibold flex-shrink-0 shadow-sm"
          >
            {t('patientDash.completeNow')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* B. KEY HEALTH METRICS CARDS */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#103B70]">{t('dashRedesign.healthMetrics')}</h2>
          <Link to="/app/history" className="text-xs font-semibold text-[#1557A6] hover:underline flex items-center gap-1">
            {L('Update Vitals', 'माप अपडेट करें')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {metricCards.map((m) => {
            const Icon = m.icon
            return (
              <div key={m.label} className="glass-panel p-4 flex flex-col justify-between gap-3 hover:shadow-hover">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#71849A]">{m.label}</span>
                  <div className="w-8 h-8 rounded-xl bg-[#EAF4FF] text-[#1557A6] flex items-center justify-center flex-shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-2xl font-bold text-[#103B70]">{m.value}</span>
                    {m.unit && <span className="text-[11px] font-medium text-[#71849A] ml-1">{m.unit}</span>}
                  </div>
                  <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${statusDot[m.status]}`} />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* C. AI RISK ANALYSIS + 3D AI DIGITAL HEALTH TWIN */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Two Risk Cards + WHY THIS RISK? */}
        <div className="lg:col-span-6 space-y-5 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#103B70]">{t('dashRedesign.aiRiskAnalysis')}</h2>
            <span className="text-[11px] font-medium text-[#71849A]">
              {L('Screening support · Not a diagnosis', 'स्क्रीनिंग सहायता · अंतिम निदान नहीं')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {riskCards.map((card) => {
              const Icon = card.icon
              const strokeColor = riskColor(card.level)
              const pctVal = card.pct != null ? Math.min(Math.max(Number(card.pct), 0), 100) : null

              return (
                <div key={card.key} className="glass-panel p-5 flex flex-col justify-between gap-4 hover:shadow-hover">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#103B70] flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-[#EAF4FF] text-[#1557A6] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span>{card.title}</span>
                    </h3>
                  </div>

                  {/* Conic Progress Ring + Risk Badge */}
                  <div className="flex items-center gap-4">
                    <div
                      className="w-20 h-20 rounded-full p-2 flex-shrink-0 shadow-inner"
                      style={{
                        background: `conic-gradient(${strokeColor} ${pctVal ?? 0}%, #D8EBFF 0)`,
                      }}
                    >
                      <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center">
                        <span className="text-lg font-extrabold text-[#103B70]">
                          {pctVal != null ? `${pctVal}%` : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <p className="text-[11px] font-medium text-[#71849A]">
                        {L('Classification', 'जोखिम वर्ग')}
                      </p>
                      <RiskBadge level={card.level || 'Not Assessed'} />
                    </div>
                  </div>

                  {/* Key Factors Mini-List */}
                  <div className="space-y-1.5 pt-2 border-t border-[#EAF4FF]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#71849A]">
                      {L('Contributing Factors', 'प्रमुख योगदान कारक')}
                    </p>
                    {card.factors.length === 0 ? (
                      <p className="text-xs text-[#71849A]">{L('Run screening to view model factors.', 'मॉडल कारक देखने के लिए जांच चलाएं।')}</p>
                    ) : (
                      <ul className="space-y-1 text-xs">
                        {card.factors.slice(0, 3).map((f) => {
                          const up = f.shap_value != null ? f.shap_value > 0 : f.direction === 'positive'
                          return (
                            <li key={f.name} className="flex items-center justify-between gap-2 text-[#18324D]">
                              <span className="truncate font-medium">{trTerm(f.name)}</span>
                              <span className={`text-[11px] font-semibold flex-shrink-0 ${up ? 'text-[#E65353]' : 'text-[#22A77A]'}`}>
                                {up ? L('↑ Higher', '↑ अधिक') : L('↓ Lower', '↓ कम')}
                              </span>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>

                  <Link to={card.detailPath} className="btn-primary w-full text-xs py-2.5">
                    <span>{t('dashRedesign.viewDetailed')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )
            })}
          </div>

          {/* D. WHY THIS RISK? Explainable AI Summary */}
          <div className="glass-panel p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#103B70] flex items-center gap-2">
                  <Brain className="w-4 h-4 text-[#35B9D8]" />
                  {t('dashRedesign.whyThisRisk')}
                </h2>
                <p className="text-xs text-[#71849A] mt-0.5">{t('dashRedesign.whySubtitle')}</p>
              </div>
              <Link to="/app/explainable-ai" className="text-xs font-semibold text-[#1557A6] hover:underline flex items-center gap-1">
                {L('Full SHAP Breakdown', 'पूर्ण SHAP विवरण')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {!explainable?.diabetes && !explainable?.cardiovascular ? (
              <div className="rounded-2xl bg-[#EAF4FF]/70 border border-[#D8EBFF] p-4 text-xs text-[#71849A]">
                {L(
                  'Complete a Diabetes or Cardiovascular screening to inspect SHAP-backed explanations of which health parameters drove your estimate.',
                  'यह जानने के लिए कि किन स्वास्थ्य मापों ने आपके परिणाम को प्रभावित किया, मधुमेह या हृदय रोग स्क्रीनिंग पूरी करें।'
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {['diabetes', 'cardiovascular'].map((k) => {
                  const exp = explainable?.[k]
                  if (!exp) return null
                  return (
                    <div key={k} className="rounded-2xl bg-[#EAF4FF]/70 border border-[#D8EBFF] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#103B70]">
                          {k === 'diabetes' ? L('Diabetes Explanation', 'मधुमेह स्पष्टीकरण') : L('Cardiovascular Explanation', 'हृदय रोग स्पष्टीकरण')}
                        </span>
                        <RiskBadge level={exp.risk_level} />
                      </div>
                      <p className="text-xs text-[#18324D] leading-relaxed">{td(exp.summary_text)}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: 3D AI DIGITAL HEALTH TWIN */}
        <div className="lg:col-span-6 flex min-w-0">
          <div className="w-full min-w-0">
            <DigitalHealthTwin
              profile={profile}
              metrics={{
                glucose: glucoseVal,
                hba1c: hba1cVal,
                systolic_bp: sbpVal,
                diastolic_bp: dbpVal,
                bmi: bmiVal,
                cholesterol: cholTier,
              }}
              diabetesRisk={diabLevel}
              diabetesProbability={diabProb}
              cvRisk={cvLevel}
              cvProbability={cvProb}
            />
          </div>
        </div>
      </section>

      {/* E. HEALTH RISK PROFILE (Diabetes & Cardiovascular Cards + Preventive Recommendations) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#103B70]">{t('dashRedesign.healthRiskProfile')}</h2>
          <Link to="/app/forecast" className="text-xs font-semibold text-[#1557A6] hover:underline flex items-center gap-1">
            {t('dashRedesign.openSimulator')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {riskCards.map((card) => {
            const Icon = card.icon
            return (
              <div key={card.key} className="glass-panel p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAF4FF]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#1557A6] to-[#35B9D8] text-white flex items-center justify-center shadow-sm">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#103B70]">
                        {card.key === 'diabetes' ? t('dashRedesign.diabetesProfileTitle') : t('dashRedesign.cardioProfileTitle')}
                      </h3>
                    </div>
                  </div>
                  <RiskBadge level={card.level || 'Not Assessed'} />
                </div>

                {/* Disease-Specific Indicators */}
                <div className="grid grid-cols-3 gap-2.5">
                  {card.indicators.map((ind) => (
                    <div key={ind.k} className="rounded-2xl bg-[#EAF4FF]/70 border border-[#D8EBFF] px-3 py-2.5">
                      <p className="text-[11px] text-[#71849A]">{ind.k}</p>
                      <p className="text-xs sm:text-sm font-bold text-[#103B70] mt-0.5 truncate">{ind.v}</p>
                    </div>
                  ))}
                </div>

                {/* Personalized Preventive Recommendations */}
                <div>
                  <p className="text-xs font-bold text-[#103B70] mb-2">{t('dashRedesign.preventiveRecs')}</p>
                  <ul className="space-y-1.5">
                    {card.recs.slice(0, 3).map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#18324D] bg-white/75 rounded-xl px-3 py-2 border border-[#EAF4FF]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22A77A] flex-shrink-0 mt-0.5" />
                        <span>{td(rec)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* F. TRENDS, FORECAST LAUNCHER & QUICK ACCESS */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Future Risk Forecast & Activity Summary */}
        <div className="glass-panel p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF4FF] text-[#1557A6] text-[11px] font-bold">
              <TrendingUp className="w-3.5 h-3.5 text-[#35B9D8]" />
              {t('dashRedesign.futureForecastCard')}
            </div>
            <p className="text-xs text-[#71849A] leading-relaxed">{t('dashRedesign.futureForecastDesc')}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#EAF4FF]/75 border border-[#D8EBFF] p-3">
                <p className="text-[11px] text-[#71849A]">{t('patientDash.savedAssessments')}</p>
                <p className="text-xl font-bold text-[#103B70] mt-0.5">{predictions.length}</p>
                <p className="text-[11px] text-[#71849A]">{t('patientDash.uploadedReports', { count: reports.length })}</p>
              </div>
              <div className="rounded-2xl bg-[#EAF4FF]/75 border border-[#D8EBFF] p-3">
                <p className="text-[11px] text-[#71849A]">{t('patientDash.upcomingAppts')}</p>
                <p className="text-xl font-bold text-[#103B70] mt-0.5">{upcomingAppts.length}</p>
                <Link to="/app/appointments" className="text-[11px] font-semibold text-[#1557A6] hover:underline">
                  {t('patientDash.manageAppts')}
                </Link>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Link to="/app/forecast" className="btn-cyan w-full text-xs py-2.5">
              <Sliders className="w-4 h-4" />
              {t('dashRedesign.openSimulator')}
            </Link>
            <div className="flex items-center justify-between text-xs pt-1 text-[#71849A]">
              <span>{t('patientDash.alertsLabel')} <strong className="text-[#103B70]">{unreadAlertCount}</strong></span>
              <Link to="/app/alerts" className="font-semibold text-[#1557A6] hover:underline">{t('patientDash.viewAlerts')}</Link>
            </div>
          </div>
        </div>

        {/* Trend Chart + Quick Platform Modules */}
        <div className="lg:col-span-2 glass-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#103B70] flex items-center gap-2">
              <History className="w-4 h-4 text-[#1557A6]" />
              {t('patientDash.trendsTitle')}
            </h2>
            <Link to="/app/history" className="text-xs font-semibold text-[#1557A6] hover:underline">{t('patientDash.fullHistory')}</Link>
          </div>

          {loading ? (
            <div className="text-xs text-[#71849A] py-8 text-center">{t('patientDash.loadingTrends')}</div>
          ) : trendData.length === 0 ? (
            <div className="rounded-2xl bg-[#EAF4FF]/60 border border-[#D8EBFF] text-center py-8 px-4 space-y-1.5">
              <p className="text-sm text-[#103B70] font-semibold">{t('patientDash.noTrendsTitle', { id: profile?.id || '—' })}</p>
              <p className="text-xs text-[#71849A]">{t('patientDash.noTrendsDesc')}</p>
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D8EBFF" />
                  <XAxis dataKey="step" tick={{ fontSize: 11, fill: '#71849A' }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#71849A' }} />
                  <Tooltip />
                  <Line connectNulls type="monotone" dataKey="diabetes" name="Diabetes %" stroke="#1557A6" strokeWidth={2.5} dot={{ r: 3.5 }} />
                  <Line connectNulls type="monotone" dataKey="cardiovascular" name="Cardiovascular %" stroke="#E65353" strokeWidth={2.5} dot={{ r: 3.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-[#EAF4FF]">
            <Link to="/app/assess/unified" className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#EAF4FF]/70 hover:bg-[#D8EBFF] text-xs font-semibold text-[#103B70] transition-colors">
              <Layers className="w-4 h-4 text-[#1557A6] flex-shrink-0" /> <span>{t('patientDash.qaDual')}</span>
            </Link>
            <Link to="/app/explainable-ai" className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#EAF4FF]/70 hover:bg-[#D8EBFF] text-xs font-semibold text-[#103B70] transition-colors">
              <Brain className="w-4 h-4 text-[#35B9D8] flex-shrink-0" /> <span>{t('patientDash.qaExplain')}</span>
            </Link>
            <Link to="/app/reports/scanner" className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#EAF4FF]/70 hover:bg-[#D8EBFF] text-xs font-semibold text-[#103B70] transition-colors">
              <FileScan className="w-4 h-4 text-[#1557A6] flex-shrink-0" /> <span>{t('patientDash.qaScan')}</span>
            </Link>
            <Link to="/app/forecast" className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#EAF4FF]/70 hover:bg-[#D8EBFF] text-xs font-semibold text-[#103B70] transition-colors">
              <Sliders className="w-4 h-4 text-[#22A77A] flex-shrink-0" /> <span>{t('patientDash.qaWhatIf')}</span>
            </Link>
            <Link to="/app/reports" className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#EAF4FF]/70 hover:bg-[#D8EBFF] text-xs font-semibold text-[#103B70] transition-colors">
              <FileText className="w-4 h-4 text-[#103B70] flex-shrink-0" /> <span>{t('patientDash.qaReports')}</span>
            </Link>
            <Link to="/app/doctors" className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#EAF4FF]/70 hover:bg-[#D8EBFF] text-xs font-semibold text-[#103B70] transition-colors">
              <MapPin className="w-4 h-4 text-[#E65353] flex-shrink-0" /> <span>{t('patientDash.qaDoctors')}</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
