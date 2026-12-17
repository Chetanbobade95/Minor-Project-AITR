import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User,
  Hash,
  Calendar,
  Weight,
  Ruler,
  Heart,
  Cigarette,
  Users,
  FileText,
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Save,
  X,
  Activity,
  Info,
  ClipboardList,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import DemoBanner from '../components/DemoBanner'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function calcBMI(heightCm, weightKg) {
  const h = parseFloat(heightCm)
  const w = parseFloat(weightKg)
  if (!h || !w || h <= 0 || w <= 0) return null
  return (w / ((h / 100) ** 2)).toFixed(1)
}

function bmiCategory(bmi) {
  const b = parseFloat(bmi)
  if (isNaN(b)) return null
  if (b < 18.5) return { label: 'Underweight', color: 'text-blue-700 bg-blue-100 border-blue-200' }
  if (b < 25)   return { label: 'Normal',      color: 'text-emerald-700 bg-emerald-100 border-emerald-200' }
  if (b < 30)   return { label: 'Overweight',  color: 'text-amber-700 bg-amber-100 border-amber-200' }
  return               { label: 'Obese',        color: 'text-red-700 bg-red-100 border-red-200' }
}

function generatePatientId(patients) {
  const nums = patients
    .map(p => parseInt((p.id || '').replace(/\D/g, ''), 10))
    .filter(n => !isNaN(n))
  const next = nums.length ? Math.max(...nums) + 1 : 1
  return `P${String(next).padStart(3, '0')}`
}

const CONDITIONS = [
  'Hypertension',
  'High Cholesterol',
  'Thyroid Disorder',
  'Kidney Disease',
]

const REQUIRED_FIELDS = ['patientId', 'name', 'age', 'gender', 'height', 'weight']

// ─── Section Header ───────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, subtitle, color = 'text-[#103B70]' }) {
  return (
    <div className="flex items-center gap-3 mb-5 pb-3 border-b border-[#1557A6]/10">
      <div className="w-9 h-9 rounded-xl bg-[#EAF4FF] border border-[#35B9D8]/25 flex items-center justify-center flex-shrink-0">
        <Icon size={18} className={color} />
      </div>
      <div>
        <h3 className={`text-sm font-bold uppercase tracking-wider ${color}`}>{title}</h3>
        {subtitle && <p className="text-xs text-[#71849A] mt-0.5">{subtitle}</p>}
      </div>
    </div>
  )
}

// ─── Field Wrapper ─────────────────────────────────────────────────────────────

function Field({ label, error, children, hint }) {
  return (
    <div>
      <label className="medical-label">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
      {error && (
        <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
          <AlertCircle size={11} />
          {error}
        </p>
      )}
    </div>
  )
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function PatientRegistration() {
  const navigate = useNavigate()
  const { patients, addPatient, demoMode, isAuthenticated } = useApp()
  const { t, td, trTerm, isHindi } = useLanguage()
  const [submitError, setSubmitError] = useState(null)

  // ── Form state ────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    patientId: '',
    name: '',
    age: '',
    gender: '',
    dob: '',
    contact: '',
    height: '',
    weight: '',
    bpSystolic: '',
    bpDiastolic: '',
    smokingStatus: 'Never',
    alcoholConsumption: 'None',
    physicalActivity: 'Moderate',
    familyDiabetes: 'Unknown',
    familyHeartDisease: 'Unknown',
    conditions: [],
    medications: '',
    notes: '',
  })

  const [errors, setErrors] = useState({})
  const [bmi, setBmi] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  // ── Auto-generate ID on mount ─────────────────────────────────────────────
  useEffect(() => {
    setForm(prev => ({ ...prev, patientId: generatePatientId(patients) }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auto-calculate BMI ────────────────────────────────────────────────────
  useEffect(() => {
    setBmi(calcBMI(form.height, form.weight))
  }, [form.height, form.weight])

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleChange = useCallback((e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    setErrors(prev => ({ ...prev, [name]: undefined }))
  }, [])

  const handleConditionToggle = useCallback((condition) => {
    setForm(prev => ({
      ...prev,
      conditions: prev.conditions.includes(condition)
        ? prev.conditions.filter(c => c !== condition)
        : [...prev.conditions, condition],
    }))
  }, [])

  const validate = () => {
    const newErrors = {}
    REQUIRED_FIELDS.forEach(field => {
      if (!form[field] || String(form[field]).trim() === '') {
        const labels = {
          patientId: t('reports.patientId'),
          name: t('profile.fullName'),
          age: t('profile.age'),
          gender: t('profile.gender'),
          height: t('history.heightCm'),
          weight: t('history.weightKg'),
        }
        newErrors[field] = isHindi ? `${labels[field]} आवश्यक है` : `${labels[field]} is required`
      }
    })
    if (form.age && (parseInt(form.age) < 1 || parseInt(form.age) > 120)) {
      newErrors.age = isHindi ? 'आयु 1 से 120 वर्ष के बीच होनी चाहिए' : 'Age must be between 1 and 120'
    }
    return newErrors
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      // Scroll to first error
      const firstField = document.querySelector('.border-red-400')
      firstField?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setSubmitting(true)
    setSubmitError(null)

    const newPatient = {
      id: form.patientId,
      name: form.name,
      age: parseInt(form.age),
      gender: form.gender,
      dob: form.dob,
      contact: form.contact,
      height: parseFloat(form.height),
      weight: parseFloat(form.weight),
      bmi: bmi ? parseFloat(bmi) : null,
      bpSystolic: form.bpSystolic ? parseInt(form.bpSystolic) : null,
      bpDiastolic: form.bpDiastolic ? parseInt(form.bpDiastolic) : null,
      smokingStatus: form.smokingStatus,
      alcoholConsumption: form.alcoholConsumption,
      physicalActivity: form.physicalActivity,
      familyDiabetes: form.familyDiabetes,
      familyHeartDisease: form.familyHeartDisease,
      conditions: form.conditions,
      medications: form.medications,
      notes: form.notes,
      diabetesRisk: 'Pending',
      cvRisk: 'Pending',
      date: new Date().toISOString().split('T')[0],
    }

    try {
      await addPatient(newPatient)
      setSubmitting(false)
      setSuccess(true)

      setTimeout(() => {
        navigate('/app/dashboard')
      }, 2800)
    } catch (err) {
      setSubmitting(false)
      setSubmitError(err.message || 'Unable to register patient. Please sign in first.')
    }
  }

  const handleReset = () => {
    setForm({
      patientId: generatePatientId(patients),
      name: '',
      age: '',
      gender: '',
      dob: '',
      contact: '',
      height: '',
      weight: '',
      bpSystolic: '',
      bpDiastolic: '',
      smokingStatus: 'Never',
      alcoholConsumption: 'None',
      physicalActivity: 'Moderate',
      familyDiabetes: 'Unknown',
      familyHeartDisease: 'Unknown',
      conditions: [],
      medications: '',
      notes: '',
    })
    setErrors({})
    setBmi(null)
  }

  // ── Input class helper ────────────────────────────────────────────────────
  const inputClass = (field) =>
    `medical-input${errors[field] ? ' border-red-400 focus:ring-red-400' : ''}`

  const bmiBadge = bmi ? bmiCategory(bmi) : null

  // ── Success banner ────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="medical-card max-w-md w-full text-center animate-slide-up">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={36} className="text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">{isHindi ? 'मरीज पंजीकरण पूर्ण!' : 'Patient Registered!'}</h2>
          <p className="text-sm text-slate-500 mb-4">
            <span className="font-semibold text-[#1e3a5f]">{form.name}</span> ({form.patientId}){' '}
            {isHindi ? 'सिस्टम में सफलतापूर्वक जुड़ गया है।' : 'has been successfully added to the system.'}
          </p>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
            <Activity size={12} className="animate-pulse text-teal-500" />
            {isHindi ? 'डैशबोर्ड पर जा रहे हैं...' : 'Redirecting to dashboard…'}
          </div>
        </div>
      </div>
    )
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-6xl mx-auto px-4 py-6 animate-fade-in">
      {/* Page Header */}
      <div className="glass-panel p-5 page-header">
        <div className="flex items-center gap-2 text-xs text-[#71849A] mb-2">
          <span>{t('nav.dashboard')}</span>
          <ChevronRight size={12} />
          <span className="text-[#103B70] font-semibold">{isHindi ? 'मरीज पंजीकरण' : 'Patient Registration'}</span>
        </div>
        <h1 className="section-title text-2xl">{isHindi ? 'नया मरीज पंजीकरण' : 'New Patient Registration'}</h1>
        <p className="section-subtitle">
          {isHindi ? 'स्वास्थ्य जोखिम आकलन और निगरानी शुरू करने के लिए नया मरीज पंजीकृत करें।' : 'Register a new patient to begin health risk assessment and monitoring.'}
        </p>
      </div>

      {demoMode && (
        <DemoBanner message={isHindi ? 'पंजीकृत मरीज केवल डेमो सत्र मेमोरी में सहेजे जाते हैं।' : 'Registered patients are stored in demo session memory and will reset on page refresh.'} />
      )}

      {!isAuthenticated && (
        <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800 flex items-center justify-between gap-3">
          <span>{isHindi ? 'सुरक्षित डेटाबेस में मरीज रिकॉर्ड सहेजने के लिए साइन इन आवश्यक है।' : 'Authentication is required to save patient records to the protected database.'}</span>
          <button type="button" onClick={() => navigate('/login')} className="px-3 py-1 rounded-lg bg-[#1e3a5f] text-white font-semibold">
            {t('common.signIn')}
          </button>
        </div>
      )}

      {submitError && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle size={16} />
          <span>{td(submitError)}</span>
        </div>
      )}

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Left: Form ─────────────────────────────────────────────────── */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-2 space-y-6"
        >
          {/* ── SECTION 1: Personal Information ─────────────────────────── */}
          <div className="medical-card">
            <SectionHeader
              icon={User}
              title={isHindi ? 'व्यक्तिगत जानकारी' : 'Personal Information'}
              subtitle={isHindi ? 'मरीज की मूल जनसांख्यिकीय जानकारी' : 'Basic demographic details of the patient'}
              color="text-[#103B70]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Patient ID */}
              <Field label={`${t('reports.patientId')} *`} error={errors.patientId}>
                <div className="relative">
                  <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="patientId"
                    value={form.patientId}
                    onChange={handleChange}
                    className={`${inputClass('patientId')} pl-8`}
                    placeholder="e.g. P009"
                    required
                  />
                </div>
              </Field>

              {/* Full Name */}
              <Field label={`${t('profile.fullName')} *`} error={errors.name}>
                <div className="relative">
                  <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    className={`${inputClass('name')} pl-8`}
                    placeholder={isHindi ? 'मरीज का पूरा नाम' : 'Patient full name'}
                    required
                  />
                </div>
              </Field>

              {/* Age */}
              <Field label={`${t('profile.age')} *`} error={errors.age}>
                <input
                  type="number"
                  name="age"
                  value={form.age}
                  onChange={handleChange}
                  min={1}
                  max={120}
                  className={inputClass('age')}
                  placeholder={t('common.years')}
                  required
                />
              </Field>

              {/* Gender */}
              <Field label={`${t('profile.gender')} *`} error={errors.gender}>
                <select
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  className={`medical-select${errors.gender ? ' border-red-400 focus:ring-red-400' : ''}`}
                  required
                >
                  <option value="">{isHindi ? 'लिंग चुनें' : 'Select gender'}</option>
                  <option value="Male">{t('common.male')}</option>
                  <option value="Female">{t('common.female')}</option>
                  <option value="Other">{isHindi ? 'अन्य' : 'Other'}</option>
                </select>
              </Field>

              {/* Date of Birth */}
              <Field label={t('profile.dob')}>
                <div className="relative">
                  <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    name="dob"
                    value={form.dob}
                    onChange={handleChange}
                    className="medical-input pl-8"
                  />
                </div>
              </Field>

              {/* Contact */}
              <Field label={t('profile.phone')}>
                <input
                  type="tel"
                  name="contact"
                  value={form.contact}
                  onChange={handleChange}
                  className="medical-input"
                  placeholder="+91 98765 43210"
                />
              </Field>
            </div>
          </div>

          {/* ── SECTION 2: Physical Measurements ────────────────────────── */}
          <div className="medical-card">
            <SectionHeader
              icon={Ruler}
              title={isHindi ? 'शारीरिक माप' : 'Physical Measurements'}
              subtitle={isHindi ? 'ऊँचाई, वज़न और रक्तचाप माप' : 'Anthropometric and vital measurements'}
              color="text-teal-700"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Height */}
              <Field label={`${t('history.heightCm')} *`} error={errors.height}>
                <div className="relative">
                  <Ruler size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    name="height"
                    value={form.height}
                    onChange={handleChange}
                    className={`${inputClass('height')} pl-8`}
                    placeholder="e.g. 170"
                    min={50}
                    max={300}
                    required
                  />
                </div>
              </Field>

              {/* Weight */}
              <Field label={`${t('history.weightKg')} *`} error={errors.weight}>
                <div className="relative">
                  <Weight size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    name="weight"
                    value={form.weight}
                    onChange={handleChange}
                    className={`${inputClass('weight')} pl-8`}
                    placeholder="e.g. 68"
                    min={1}
                    max={500}
                    required
                  />
                </div>
              </Field>

              {/* BMI (auto-calculated) */}
              <Field label={isHindi ? 'BMI (स्वतः गणना)' : 'BMI (Auto-calculated)'} hint={isHindi ? 'ऊँचाई और वज़न से स्वतः गणना' : 'Calculated from height and weight'}>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={bmi ?? '—'}
                    readOnly
                    className="medical-input bg-slate-50 text-slate-500 cursor-not-allowed w-28"
                  />
                  {bmiBadge && (
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${bmiBadge.color}`}
                    >
                      {trTerm(bmiBadge.label)}
                    </span>
                  )}
                </div>
              </Field>

              {/* Blood Pressure */}
              <Field label={isHindi ? 'रक्तचाप (mmHg)' : 'Blood Pressure (mmHg)'}>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      name="bpSystolic"
                      value={form.bpSystolic}
                      onChange={handleChange}
                      className="medical-input"
                      placeholder={isHindi ? 'सिस्टोलिक' : 'Systolic'}
                      min={60}
                      max={300}
                    />
                  </div>
                  <span className="text-slate-400 font-bold">/</span>
                  <div className="relative flex-1">
                    <input
                      type="number"
                      name="bpDiastolic"
                      value={form.bpDiastolic}
                      onChange={handleChange}
                      className="medical-input"
                      placeholder={isHindi ? 'डायस्टोलिक' : 'Diastolic'}
                      min={30}
                      max={200}
                    />
                  </div>
                </div>
              </Field>
            </div>
          </div>

          {/* ── SECTION 3: Medical History ───────────────────────────────── */}
          <div className="medical-card">
            <SectionHeader
              icon={Heart}
              title={isHindi ? 'चिकित्सा इतिहास' : 'Medical History'}
              subtitle={isHindi ? 'जीवनशैली, पारिवारिक इतिहास और मौजूदा बीमारियाँ' : 'Lifestyle factors, family history, and existing conditions'}
              color="text-rose-600"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              {/* Smoking */}
              <Field label={t('cardio.smoking')}>
                <div className="relative">
                  <Cigarette size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    name="smokingStatus"
                    value={form.smokingStatus}
                    onChange={handleChange}
                    className="medical-select pl-8"
                  >
                    <option value="Never">{isHindi ? 'कभी नहीं' : 'Never'}</option>
                    <option value="Former">{isHindi ? 'पूर्व में' : 'Former'}</option>
                    <option value="Current">{isHindi ? 'वर्तमान में' : 'Current'}</option>
                  </select>
                </div>
              </Field>

              {/* Alcohol */}
              <Field label={t('cardio.alcohol')}>
                <select
                  name="alcoholConsumption"
                  value={form.alcoholConsumption}
                  onChange={handleChange}
                  className="medical-select"
                >
                  <option value="None">{isHindi ? 'बिल्कुल नहीं' : 'None'}</option>
                  <option value="Occasional">{isHindi ? 'कभी-कभार' : 'Occasional'}</option>
                  <option value="Regular">{isHindi ? 'नियमित' : 'Regular'}</option>
                </select>
              </Field>

              {/* Physical Activity */}
              <Field label={t('cardio.active')}>
                <select
                  name="physicalActivity"
                  value={form.physicalActivity}
                  onChange={handleChange}
                  className="medical-select"
                >
                  <option value="Sedentary">{isHindi ? 'कम सक्रिय' : 'Sedentary'}</option>
                  <option value="Moderate">{isHindi ? 'मध्यम सक्रिय' : 'Moderate'}</option>
                  <option value="Active">{isHindi ? 'अत्यधिक सक्रिय' : 'Active'}</option>
                </select>
              </Field>

              {/* Family: Diabetes */}
              <Field label={t('profile.famDiabetes')}>
                <div className="relative">
                  <Users size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    name="familyDiabetes"
                    value={form.familyDiabetes}
                    onChange={handleChange}
                    className="medical-select pl-8"
                  >
                    <option value="Unknown">{isHindi ? 'अज्ञात' : 'Unknown'}</option>
                    <option value="Yes">{t('common.yes')}</option>
                    <option value="No">{t('common.no')}</option>
                  </select>
                </div>
              </Field>

              {/* Family: Heart Disease */}
              <Field label={t('profile.famHeart')}>
                <div className="relative">
                  <Heart size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    name="familyHeartDisease"
                    value={form.familyHeartDisease}
                    onChange={handleChange}
                    className="medical-select pl-8"
                  >
                    <option value="Unknown">{isHindi ? 'अज्ञात' : 'Unknown'}</option>
                    <option value="Yes">{t('common.yes')}</option>
                    <option value="No">{t('common.no')}</option>
                  </select>
                </div>
              </Field>
            </div>

            {/* Existing Conditions */}
            <div className="mb-5">
              <label className="medical-label mb-3 block">{t('profile.existingConds')}</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {CONDITIONS.map(condition => {
                  const checked = form.conditions.includes(condition)
                  return (
                    <button
                      key={condition}
                      type="button"
                      onClick={() => handleConditionToggle(condition)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all duration-150 cursor-pointer text-left ${
                        checked
                          ? 'bg-[#1e3a5f] text-white border-[#1e3a5f] shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded flex-shrink-0 flex items-center justify-center border ${
                          checked
                            ? 'bg-white border-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && (
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                            <path
                              d="M2 5l2.5 2.5L8 3"
                              stroke="#1e3a5f"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </div>
                      {trTerm(condition)}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Medications */}
            <div className="mb-4">
              <Field label={t('profile.medications')}>
                <div className="relative">
                  <FileText
                    size={14}
                    className="absolute left-3 top-3 text-slate-400"
                  />
                  <textarea
                    name="medications"
                    value={form.medications}
                    onChange={handleChange}
                    rows={3}
                    className="medical-input pl-8 resize-none"
                    placeholder={isHindi ? 'वर्तमान दवाइयों व खुराक का विवरण लिखें...' : 'List current medications, dosages…'}
                  />
                </div>
              </Field>
            </div>

            {/* Notes */}
            <Field label={isHindi ? 'नोट्स / अतिरिक्त जानकारी' : 'Notes / Additional Information'}>
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows={3}
                className="medical-input resize-none"
                placeholder={isHindi ? 'कोई अतिरिक्त क्लिनिकल नोट्स या विवरण...' : 'Any additional clinical notes or observations…'}
              />
            </Field>
          </div>

          {/* ── Action Buttons ────────────────────────────────────────────── */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary flex-1 justify-center py-3 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Activity size={16} className="animate-spin" />
                  {isHindi ? 'पंजीकरण हो रहा है...' : 'Registering…'}
                </>
              ) : (
                <>
                  <Save size={16} />
                  {isHindi ? 'सहेजें व मरीज पंजीकृत करें' : 'Save & Register Patient'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="btn-outline sm:w-auto justify-center py-3 px-5 text-sm"
            >
              <X size={15} />
              {isHindi ? 'फ़ॉर्म रीसेट करें' : 'Reset Form'}
            </button>
          </div>
        </form>

        {/* ── Right: Info Panel ───────────────────────────────────────────── */}
        <aside className="space-y-4">
          {/* Registration Info Card */}
          <div className="medical-card">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <ClipboardList size={16} className="text-blue-700" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">{isHindi ? 'पंजीकरण के बारे में' : 'About Registration'}</h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed mb-4">
              {isHindi
                ? 'मरीज पंजीकृत करने से MediPredict AI में उनकी प्रोफ़ाइल बन जाती है, जिसके बाद मधुमेह और हृदय रोग जोखिम आकलन चलाया जा सकता है।'
                : <>Registering a patient creates their medical profile in MediPredict AI. Once registered, you can run diabetes and cardiovascular risk assessments from the <span className="font-semibold text-[#1e3a5f]">Risk Assessment</span> page.</>}
            </p>
            <div className="space-y-2.5">
              {[
                { icon: Hash,     text: isHindi ? 'मरीज ID स्वतः बनती है और संपादन योग्य है' : 'Patient ID is auto-generated but editable' },
                { icon: Activity, text: isHindi ? 'ऊँचाई व वज़न से BMI की स्वतः गणना होती है' : 'BMI is calculated automatically from height & weight' },
                { icon: Heart,    text: isHindi ? 'चिकित्सा इतिहास जोखिम आकलन में मदद करता है' : 'Medical history improves prediction accuracy' },
                { icon: Users,    text: isHindi ? 'पारिवारिक इतिहास प्रमुख जोखिम कारक है' : 'Family history is a key diabetes/CV risk factor' },
              ].map(({ icon: Icon, text }, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs text-slate-500">
                  <Icon size={13} className="text-teal-600 mt-0.5 flex-shrink-0" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* BMI Reference Card */}
          <div className="medical-card">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-teal-100 flex items-center justify-center">
                <Info size={16} className="text-teal-700" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">{isHindi ? 'BMI संदर्भ तालिका' : 'BMI Reference'}</h3>
            </div>
            <div className="space-y-1.5">
              {[
                { label: 'Underweight', range: '< 18.5', color: 'text-blue-700 bg-blue-50 border-blue-200' },
                { label: 'Normal',      range: '18.5 – 24.9', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                { label: 'Overweight',  range: '25 – 29.9', color: 'text-amber-700 bg-amber-50 border-amber-200' },
                { label: 'Obese',       range: '≥ 30', color: 'text-red-700 bg-red-50 border-red-200' },
              ].map(({ label, range, color }) => (
                <div key={label} className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${color}`}>
                    {trTerm(label)}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">{range}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Required Fields */}
          <div className="medical-card bg-amber-50 border-amber-200">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle size={15} className="text-amber-600" />
              <h3 className="text-xs font-bold text-amber-800 uppercase tracking-wide">{isHindi ? 'आवश्यक फ़ील्ड' : 'Required Fields'}</h3>
            </div>
            <p className="text-xs text-amber-700 leading-relaxed">
              {isHindi
                ? <><strong>*</strong> से चिह्नित फ़ील्ड अनिवार्य हैं। सहेजने से पहले मरीज ID, नाम, आयु, लिंग, ऊँचाई और वज़न भरना आवश्यक है।</>
                : <>Fields marked with <strong>*</strong> are mandatory. Patient ID, Full Name, Age, Gender, Height, and Weight must be filled before saving.</>}
            </p>
          </div>

          {/* Quick Stats */}
          {bmi && (
            <div className="medical-card animate-slide-up">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">{isHindi ? 'लाइव पूर्वदृश्य' : 'Live Preview'}</h3>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{t('reports.patientId')}</span>
                  <span className="font-semibold text-[#1e3a5f]">{form.patientId || '—'}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{t('reports.name')}</span>
                  <span className="font-semibold text-slate-700 truncate max-w-[120px]">{form.name || '—'}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{t('reports.ageGender')}</span>
                  <span className="font-semibold text-slate-700">
                    {form.age || '—'}{form.gender ? ` / ${trTerm(form.gender)}` : ''}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{t('reports.bmi')}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-700">{bmi}</span>
                    {bmiBadge && (
                      <span className={`text-xs px-1.5 py-0.5 rounded-full border font-semibold ${bmiBadge.color}`}>
                        {trTerm(bmiBadge.label)}
                      </span>
                    )}
                  </div>
                </div>
                {form.conditions.length > 0 && (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">{t('profile.existingConds')}</span>
                    <span className="font-semibold text-slate-700">{form.conditions.length} {isHindi ? 'चयनित' : 'selected'}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
