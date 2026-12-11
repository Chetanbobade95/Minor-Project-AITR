import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Activity,
  Heart,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  AlertCircle,
  BookOpen,
  Download,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import useUnsavedChanges from '../../hooks/useUnsavedChanges'
import { calculateBmi } from '../../utils/bmi'

function InfoTooltip({ text }) {
  return (
    <span className="inline-flex items-start gap-1.5 text-xs text-slate-600 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 mt-1.5">
      <HelpCircle size={14} className="text-teal-600 flex-shrink-0 mt-0.5" />
      <span>{text}</span>
    </span>
  )
}

export default function PatientHealthCheckWizard({ fixedType = null }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { myProfile, user, refreshCoreData, updateRiskAssessment } = useApp()

  const initialType =
    fixedType || (searchParams.get('type') === 'cardiovascular' ? 'cardiovascular' : 'diabetes')
  const [step, setStep] = useState(fixedType ? 2 : 1)
  const [checkType, setCheckType] = useState(initialType)

  useEffect(() => {
    if (fixedType) {
      setCheckType(fixedType)
      setStep(2)
      setError(null)
    }
  }, [fixedType])

  const [basic, setBasic] = useState({
    age: '',
    gender: 'Female',
    heightCm: '',
    weightKg: '',
  })

  const [diabInputs, setDiabInputs] = useState({
    glucoseKnown: true,
    glucose: '',
    bpKnown: true,
    bloodPressure: '',
    insulinKnown: false,
    insulin: '',
    skinKnown: false,
    skinThickness: '',
    pedigreeLevel: 'none', // 'none' | 'one' | 'strong'
    pregnancies: '0',
  })

  const [heartInputs, setHeartInputs] = useState({
    bpKnown: true,
    systolicBP: '',
    diastolicBP: '',
    cholesterol: '1',
    glucose: '1',
    smoking: 'false',
    alcohol: 'false',
    active: 'true',
  })

  const [submitting, setSubmitting] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  useUnsavedChanges(
    !submitting &&
      step < 5 &&
      Boolean(diabInputs.glucose || heartInputs.systolicBP || heartInputs.diastolicBP)
  )

  useEffect(() => {
    if (myProfile) {
      setBasic((prev) => ({
        age: prev.age || (myProfile.age ? String(myProfile.age) : ''),
        gender: prev.gender || myProfile.gender || 'Female',
        heightCm: prev.heightCm || (myProfile.height_cm ? String(myProfile.height_cm) : ''),
        weightKg: prev.weightKg || (myProfile.weight_kg ? String(myProfile.weight_kg) : ''),
      }))
    }
  }, [myProfile])

  const hNum = parseFloat(basic.heightCm)
  const wNum = parseFloat(basic.weightKg)
  const bmi = calculateBmi(wNum, hNum)

  const stepLabels = t('wizard.steps', { returnObjects: true })

  const validateStep = (currentStep) => {
    setError(null)
    if (currentStep === 2) {
      const age = parseInt(basic.age, 10)
      if (!age || age < 1 || age > 120) {
        setError('Please enter a valid age between 1 and 120 years.')
        return false
      }
      if (!hNum || hNum < 50 || hNum > 250) {
        setError('Please enter your height in centimeters (50–250 cm).')
        return false
      }
      if (!wNum || wNum < 1 || wNum > 300) {
        setError('Please enter your weight in kilograms (1–300 kg).')
        return false
      }
    }
    if (currentStep === 3) {
      if (checkType === 'diabetes') {
        if (!diabInputs.glucoseKnown || !diabInputs.glucose) {
          setError(t('wizard.insufficientDiabetes'))
          return false
        }
        const g = parseFloat(diabInputs.glucose)
        if (isNaN(g) || g < 20 || g > 500) {
          setError('Blood sugar (glucose) must be between 20 and 500 mg/dL.')
          return false
        }
        if (diabInputs.bpKnown && diabInputs.bloodPressure) {
          const bp = parseFloat(diabInputs.bloodPressure)
          if (isNaN(bp) || bp < 30 || bp > 200) {
            setError('Lower blood pressure (diastolic) must be between 30 and 200 mmHg.')
            return false
          }
        }
      } else {
        if (!heartInputs.bpKnown || !heartInputs.systolicBP || !heartInputs.diastolicBP) {
          setError(t('wizard.insufficientHeart'))
          return false
        }
        const sbp = parseFloat(heartInputs.systolicBP)
        const dbp = parseFloat(heartInputs.diastolicBP)
        if (isNaN(sbp) || sbp < 60 || sbp > 250 || isNaN(dbp) || dbp < 40 || dbp > 150) {
          setError('Please enter valid Blood Pressure numbers (Upper 60–250, Lower 40–150 mmHg).')
          return false
        }
        if (dbp >= sbp) {
          setError('Lower Blood Pressure (Diastolic) must be smaller than Upper Blood Pressure (Systolic).')
          return false
        }
      }
    }
    return true
  }

  const handleNext = () => {
    if (validateStep(step)) setStep((s) => Math.min(4, s + 1))
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setError(null)
    try {
      let data
      if (checkType === 'diabetes') {
        const pedigreeVal =
          diabInputs.pedigreeLevel === 'strong'
            ? 0.9
            : diabInputs.pedigreeLevel === 'one'
              ? 0.55
              : 0.2
        data = await api.predictDiabetes({
          patient_id: user?.patient_id || undefined,
          age: parseInt(basic.age, 10),
          bmi,
          glucose: parseFloat(diabInputs.glucose),
          blood_pressure: diabInputs.bpKnown && diabInputs.bloodPressure ? parseFloat(diabInputs.bloodPressure) : null,
          insulin: diabInputs.insulinKnown && diabInputs.insulin ? parseFloat(diabInputs.insulin) : null,
          skin_thickness: diabInputs.skinKnown && diabInputs.skinThickness ? parseFloat(diabInputs.skinThickness) : null,
          diabetes_pedigree_function: pedigreeVal,
          pregnancies: parseFloat(diabInputs.pregnancies) || 0,
        })
        updateRiskAssessment('diabetes', {
          level: data.level,
          probability: Math.round(data.probability),
          timestamp: data.created_at,
        })
      } else {
        data = await api.predictCardiovascular({
          patient_id: user?.patient_id || undefined,
          age: parseInt(basic.age, 10),
          gender: basic.gender === 'Male' ? 'Male' : 'Female',
          height_cm: hNum,
          weight_kg: wNum,
          systolic_bp: parseFloat(heartInputs.systolicBP),
          diastolic_bp: parseFloat(heartInputs.diastolicBP),
          cholesterol: parseInt(heartInputs.cholesterol, 10),
          glucose: parseInt(heartInputs.glucose, 10),
          smoking: heartInputs.smoking === 'true',
          alcohol: heartInputs.alcohol === 'true',
          active: heartInputs.active === 'true',
        })
        updateRiskAssessment('cardiovascular', {
          level: data.level,
          probability: Math.round(data.probability),
          timestamp: data.created_at,
        })
      }
      setResult(data)
      await refreshCoreData('Patient')
      navigate(`/patient/health-check/results/${data.prediction_id || 'latest'}`, {
        state: { resultData: data, checkType },
      })
    } catch (err) {
      setError(err.message || 'Could not complete your health check.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDownloadReport = async () => {
    const pid = user?.patient_id || myProfile?.id
    if (!pid) return
    setDownloadingPdf(true)
    try {
      await api.downloadReportPdf(pid, `Health-Report-${pid}.pdf`)
    } catch (err) {
      setError(err.message)
    } finally {
      setDownloadingPdf(false)
    }
  }

  const riskBadgeStyle = (level) => {
    if (level === 'High') {
      return {
        box: 'bg-sky-50 border-sky-300 text-[#1e3a5f]',
        label: t('wizard.riskHigh'),
      }
    }
    if (level === 'Moderate') {
      return {
        box: 'bg-amber-50 border-amber-300 text-amber-900',
        label: t('wizard.riskModerate'),
      }
    }
    return {
      box: 'bg-emerald-50 border-emerald-300 text-emerald-900',
      label: t('wizard.riskLow'),
    }
  }

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('wizard.title')}</h1>
        <p className="text-sm text-slate-600 mt-1">{t('wizard.subtitle')}</p>
      </div>

      {/* Stepper */}
      <nav aria-label="Assessment Progress" className="bg-white rounded-2xl border border-slate-200 p-4">
        <ol className="grid grid-cols-5 gap-2">
          {Array.isArray(stepLabels) &&
            stepLabels.map((lbl, idx) => {
              const num = idx + 1
              const active = step === num
              const done = step > num
              return (
                <li key={lbl} className="flex flex-col items-center text-center gap-1">
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600'
                        : done
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {done ? '✓' : num}
                  </span>
                  <span className={`text-[11px] font-medium hidden sm:block ${active ? 'text-[#1e3a5f] font-bold' : 'text-slate-500'}`}>
                    {lbl}
                  </span>
                </li>
              )
            })}
        </ol>
      </nav>

      {/* Step Content */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        {/* STEP 1: Select Health Check */}
        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-[#1e3a5f]">{t('wizard.step1Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setCheckType('diabetes')}
                className={`p-5 rounded-2xl border-2 text-left transition-all ${
                  checkType === 'diabetes'
                    ? 'border-teal-600 bg-teal-50/60'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Activity className="w-7 h-7 text-teal-600 mb-3" />
                <p className="font-bold text-base text-[#1e3a5f]">{t('wizard.diabetesOption')}</p>
                <p className="text-sm text-slate-600 mt-1">{t('wizard.diabetesOptionDesc')}</p>
              </button>

              <button
                type="button"
                onClick={() => setCheckType('cardiovascular')}
                className={`p-5 rounded-2xl border-2 text-left transition-all ${
                  checkType === 'cardiovascular'
                    ? 'border-teal-600 bg-teal-50/60'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Heart className="w-7 h-7 text-rose-500 mb-3" />
                <p className="font-bold text-base text-[#1e3a5f]">{t('wizard.heartOption')}</p>
                <p className="text-sm text-slate-600 mt-1">{t('wizard.heartOptionDesc')}</p>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Basic Information */}
        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-[#1e3a5f]">{t('wizard.step2Title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wiz-age" className="medical-label">{t('auth.age')} *</label>
                <input
                  id="wiz-age"
                  type="number"
                  min={1}
                  max={120}
                  value={basic.age}
                  onChange={(e) => setBasic({ ...basic, age: e.target.value })}
                  className="medical-input text-base"
                />
              </div>

              <div>
                <label htmlFor="wiz-gender" className="medical-label">{t('auth.gender')} *</label>
                <select
                  id="wiz-gender"
                  value={basic.gender}
                  onChange={(e) => setBasic({ ...basic, gender: e.target.value })}
                  className="medical-select text-base"
                >
                  <option value="Female">{t('common.female')}</option>
                  <option value="Male">{t('common.male')}</option>
                  <option value="Other">{t('common.other')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="wiz-height" className="medical-label">{t('wizard.heightLabel')} *</label>
                <input
                  id="wiz-height"
                  type="number"
                  step="0.1"
                  value={basic.heightCm}
                  onChange={(e) => setBasic({ ...basic, heightCm: e.target.value })}
                  placeholder={t('wizard.heightExample')}
                  className="medical-input text-base"
                />
              </div>

              <div>
                <label htmlFor="wiz-weight" className="medical-label">{t('wizard.weightLabel')} *</label>
                <input
                  id="wiz-weight"
                  type="number"
                  step="0.1"
                  value={basic.weightKg}
                  onChange={(e) => setBasic({ ...basic, weightKg: e.target.value })}
                  placeholder={t('wizard.weightExample')}
                  className="medical-input text-base"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#1e3a5f]">{t('wizard.bmiLabel')}</span>
                <span className="text-lg font-extrabold text-teal-700">{bmi != null ? `${bmi} kg/m²` : '—'}</span>
              </div>
              <p className="text-xs text-slate-600">{t('wizard.bmiExplain')}</p>
            </div>
          </div>
        )}

        {/* STEP 3: Measurements with "I don't know" */}
        {step === 3 && checkType === 'diabetes' && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-[#1e3a5f]">{t('wizard.step3Title')}</h2>

            {/* Glucose (Required) */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="wiz-glucose" className="font-bold text-sm text-[#1e3a5f]">
                  {t('wizard.glucoseLabel')} *
                </label>
                <button
                  type="button"
                  onClick={() => setDiabInputs({ ...diabInputs, glucoseKnown: !diabInputs.glucoseKnown })}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    !diabInputs.glucoseKnown ? 'bg-amber-100 border-amber-300 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {t('wizard.dontKnow')}
                </button>
              </div>
              {diabInputs.glucoseKnown ? (
                <input
                  id="wiz-glucose"
                  type="number"
                  step="0.1"
                  value={diabInputs.glucose}
                  onChange={(e) => setDiabInputs({ ...diabInputs, glucose: e.target.value })}
                  placeholder={t('wizard.glucoseExample')}
                  className="medical-input text-base"
                />
              ) : (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <p><strong>{t('wizard.howToGet')}</strong> {t('wizard.howToGetGlucose')}</p>
                </div>
              )}
              <InfoTooltip text={t('wizard.glucoseExplain')} />
            </div>

            {/* Diastolic BP (Optional) */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="wiz-dbp" className="font-bold text-sm text-[#1e3a5f]">
                  {t('wizard.bpDiaLabel')}
                </label>
                <button
                  type="button"
                  onClick={() => setDiabInputs({ ...diabInputs, bpKnown: !diabInputs.bpKnown })}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    !diabInputs.bpKnown ? 'bg-teal-100 border-teal-300 text-teal-900' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {diabInputs.bpKnown ? t('wizard.dontKnow') : `✓ ${t('wizard.dontKnow')}`}
                </button>
              </div>
              {diabInputs.bpKnown ? (
                <input
                  id="wiz-dbp"
                  type="number"
                  value={diabInputs.bloodPressure}
                  onChange={(e) => setDiabInputs({ ...diabInputs, bloodPressure: e.target.value })}
                  placeholder="70 – 90 mmHg"
                  className="medical-input text-base"
                />
              ) : (
                <InfoTooltip text={`${t('wizard.howToGet')} ${t('wizard.howToGetBP')}`} />
              )}
              <InfoTooltip text={t('wizard.bpDiaOptionalExplain')} />
            </div>

            {/* Optional Lab: Insulin & Skin Thickness */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="wiz-insulin" className="font-bold text-xs text-[#1e3a5f]">{t('wizard.insulinLabel')}</label>
                  <button
                    type="button"
                    onClick={() => setDiabInputs({ ...diabInputs, insulinKnown: !diabInputs.insulinKnown })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                      !diabInputs.insulinKnown ? 'bg-teal-100 border-teal-300 text-teal-900' : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    {!diabInputs.insulinKnown ? `✓ ${t('wizard.dontKnow')}` : t('wizard.dontKnow')}
                  </button>
                </div>
                {diabInputs.insulinKnown ? (
                  <input
                    id="wiz-insulin"
                    type="number"
                    value={diabInputs.insulin}
                    onChange={(e) => setDiabInputs({ ...diabInputs, insulin: e.target.value })}
                    placeholder="e.g. 95"
                    className="medical-input"
                  />
                ) : (
                  <p className="text-xs text-slate-500">{t('wizard.howToGetLab')}</p>
                )}
              </div>

              <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="wiz-skin" className="font-bold text-xs text-[#1e3a5f]">{t('wizard.skinLabel')}</label>
                  <button
                    type="button"
                    onClick={() => setDiabInputs({ ...diabInputs, skinKnown: !diabInputs.skinKnown })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                      !diabInputs.skinKnown ? 'bg-teal-100 border-teal-300 text-teal-900' : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    {!diabInputs.skinKnown ? `✓ ${t('wizard.dontKnow')}` : t('wizard.dontKnow')}
                  </button>
                </div>
                {diabInputs.skinKnown ? (
                  <input
                    id="wiz-skin"
                    type="number"
                    value={diabInputs.skinThickness}
                    onChange={(e) => setDiabInputs({ ...diabInputs, skinThickness: e.target.value })}
                    placeholder="e.g. 25"
                    className="medical-input"
                  />
                ) : (
                  <p className="text-xs text-slate-500">{t('wizard.howToGetLab')}</p>
                )}
              </div>
            </div>

            {/* Family History & Pregnancies */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wiz-pedigree" className="medical-label">{t('wizard.pedigreeLabel')}</label>
                <select
                  id="wiz-pedigree"
                  value={diabInputs.pedigreeLevel}
                  onChange={(e) => setDiabInputs({ ...diabInputs, pedigreeLevel: e.target.value })}
                  className="medical-select"
                >
                  <option value="none">{t('wizard.pedigreeNone')}</option>
                  <option value="one">{t('wizard.pedigreeOne')}</option>
                  <option value="strong">{t('wizard.pedigreeStrong')}</option>
                </select>
                <InfoTooltip text={t('wizard.pedigreeExplain')} />
              </div>

              {basic.gender === 'Female' && (
                <div>
                  <label htmlFor="wiz-preg" className="medical-label">{t('wizard.pregnanciesLabel')}</label>
                  <input
                    id="wiz-preg"
                    type="number"
                    min={0}
                    max={20}
                    value={diabInputs.pregnancies}
                    onChange={(e) => setDiabInputs({ ...diabInputs, pregnancies: e.target.value })}
                    className="medical-input"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && checkType === 'cardiovascular' && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-[#1e3a5f]">{t('wizard.step3Title')}</h2>

            {/* Blood Pressure (Required) */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#1e3a5f]">{t('wizard.bpSysLabel')} / {t('wizard.bpDiaLabel')} *</span>
                <button
                  type="button"
                  onClick={() => setHeartInputs({ ...heartInputs, bpKnown: !heartInputs.bpKnown })}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    !heartInputs.bpKnown ? 'bg-amber-100 border-amber-300 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {t('wizard.dontKnow')}
                </button>
              </div>
              {heartInputs.bpKnown ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="number"
                    value={heartInputs.systolicBP}
                    onChange={(e) => setHeartInputs({ ...heartInputs, systolicBP: e.target.value })}
                    placeholder="Upper (e.g. 120)"
                    aria-label={t('wizard.bpSysLabel')}
                    className="medical-input text-base"
                  />
                  <input
                    type="number"
                    value={heartInputs.diastolicBP}
                    onChange={(e) => setHeartInputs({ ...heartInputs, diastolicBP: e.target.value })}
                    placeholder="Lower (e.g. 80)"
                    aria-label={t('wizard.bpDiaLabel')}
                    className="medical-input text-base"
                  />
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>{t('wizard.howToGet')}</strong> {t('wizard.howToGetBP')}
                </div>
              )}
              <InfoTooltip text={t('wizard.bpExplain')} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wiz-chol" className="medical-label">{t('wizard.cholLabel')}</label>
                <select
                  id="wiz-chol"
                  value={heartInputs.cholesterol}
                  onChange={(e) => setHeartInputs({ ...heartInputs, cholesterol: e.target.value })}
                  className="medical-select"
                >
                  <option value="1">{t('wizard.chol1')}</option>
                  <option value="2">{t('wizard.chol2')}</option>
                  <option value="3">{t('wizard.chol3')}</option>
                </select>
                <InfoTooltip text={t('wizard.cholExplain')} />
              </div>

              <div>
                <label htmlFor="wiz-gluc-tier" className="medical-label">{t('wizard.glucTierLabel')}</label>
                <select
                  id="wiz-gluc-tier"
                  value={heartInputs.glucose}
                  onChange={(e) => setHeartInputs({ ...heartInputs, glucose: e.target.value })}
                  className="medical-select"
                >
                  <option value="1">{t('wizard.glucTier1')}</option>
                  <option value="2">{t('wizard.glucTier2')}</option>
                  <option value="3">{t('wizard.glucTier3')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="wiz-smoke" className="medical-label">{t('wizard.smokingLabel')}</label>
                <select id="wiz-smoke" value={heartInputs.smoking} onChange={(e) => setHeartInputs({ ...heartInputs, smoking: e.target.value })} className="medical-select">
                  <option value="false">{t('wizard.no')}</option>
                  <option value="true">{t('wizard.yes')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="wiz-alc" className="medical-label">{t('wizard.alcoholLabel')}</label>
                <select id="wiz-alc" value={heartInputs.alcohol} onChange={(e) => setHeartInputs({ ...heartInputs, alcohol: e.target.value })} className="medical-select">
                  <option value="false">{t('wizard.no')}</option>
                  <option value="true">{t('wizard.yes')}</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="wiz-act" className="medical-label">{t('wizard.activeLabel')}</label>
                <select id="wiz-act" value={heartInputs.active} onChange={(e) => setHeartInputs({ ...heartInputs, active: e.target.value })} className="medical-select">
                  <option value="true">{t('wizard.yes')}</option>
                  <option value="false">{t('wizard.no')}</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Review */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#1e3a5f]">{t('wizard.step4Title')}</h2>
              <p className="text-sm text-slate-600">{t('wizard.step4Subtitle')}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Check</p>
                <p className="font-bold text-[#1e3a5f]">{checkType === 'diabetes' ? t('wizard.diabetesOption') : t('wizard.heartOption')}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{t('auth.age')} / {t('auth.gender')}</p>
                <p className="font-bold text-[#1e3a5f]">{basic.age} {t('common.years')} · {basic.gender}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{t('wizard.bmiLabel')}</p>
                <p className="font-bold text-[#1e3a5f]">{bmi} kg/m²</p>
              </div>
              {checkType === 'diabetes' ? (
                <>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">{t('wizard.glucoseLabel')}</p>
                    <p className="font-bold text-[#1e3a5f]">{diabInputs.glucose} mg/dL</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">{t('wizard.bpDiaLabel')}</p>
                    <p className="font-bold text-[#1e3a5f]">{diabInputs.bpKnown && diabInputs.bloodPressure ? `${diabInputs.bloodPressure} mmHg` : t('wizard.dontKnow')}</p>
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Blood Pressure</p>
                  <p className="font-bold text-[#1e3a5f]">{heartInputs.systolicBP}/{heartInputs.diastolicBP} mmHg</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 5: Patient-Friendly Results */}
        {step === 5 && result && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-[#1e3a5f]">{t('wizard.resultTitle')}</h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                <CheckCircle2 size={14} /> {t('wizard.savedNotice')}
              </span>
            </div>

            {(() => {
              const style = riskBadgeStyle(result.level)
              return (
                <div className={`p-5 rounded-2xl border-2 ${style.box} space-y-2`}>
                  <p className="text-lg font-extrabold">{style.label}</p>
                  <p className="text-sm">{t('wizard.probabilityNote', { pct: result.probability })}</p>
                </div>
              )
            })()}

            {result.imputed_fields?.length > 0 && (
              <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-xs sm:text-sm text-slate-700">
                {t('wizard.imputedNotice', { fields: result.imputed_fields.join(', ') })}
              </div>
            )}

            {/* Top Influences (Everyday Language, NO raw SHAP numbers) */}
            {result.factors?.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="font-bold text-base text-[#1e3a5f]">{t('wizard.factorsTitle')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {result.factors.slice(0, 4).map((f) => (
                    <div key={f.feature} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                      <p className="font-bold text-[#1e3a5f]">{f.name}: {f.value} {f.unit || ''}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {f.direction === 'positive' ? t('wizard.pushedHigher') : t('wizard.pushedLower')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Next Steps */}
            <div className="space-y-2.5">
              <h3 className="font-bold text-base text-[#1e3a5f]">{t('wizard.nextStepsTitle')}</h3>
              <ul className="space-y-2">
                {result.recommendations?.map((rec, i) => (
                  <li key={i} className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-sm text-slate-800">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>

            {/* Emergency & Disclaimer */}
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 space-y-2">
              <p><strong>{t('common.disclaimerTitle')}:</strong> {t('common.disclaimerBody')}</p>
              <p className="flex items-start gap-1.5 font-medium">
                <ShieldAlert size={16} className="text-amber-700 flex-shrink-0 mt-0.5" />
                <span>{t('common.emergencyNotice')}</span>
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/patient/health-guidance')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm"
              >
                <BookOpen size={16} /> {t('patientNav.guidance')}
              </button>
              <button
                type="button"
                onClick={handleDownloadReport}
                disabled={downloadingPdf}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1e3a5f] hover:bg-[#152949] text-white font-semibold text-sm"
              >
                <Download size={16} /> {downloadingPdf ? t('common.loading') : t('wizard.downloadReport')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setResult(null)
                  setStep(1)
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm"
              >
                <RotateCcw size={16} /> {t('wizard.startAnother')}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle size={17} className="flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Footer Controls */}
        {step < 5 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={!fixedType && step === 1}
              onClick={() => {
                setError(null)
                if (fixedType && step <= 2) {
                  navigate('/patient/health-check')
                  return
                }
                setStep((s) => Math.max(fixedType ? 2 : 1, s - 1))
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm disabled:opacity-40"
            >
              <ArrowLeft size={16} /> {t('common.previous')}
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm"
              >
                {t('common.next')} <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm disabled:opacity-60"
              >
                {submitting ? t('common.loading') : t('wizard.generateResult')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
