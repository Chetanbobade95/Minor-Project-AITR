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
  Info,
  ClipboardList,
  ShieldAlert,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import DemoBanner from '../components/DemoBanner'
import api from '../services/api'
import { calculateBmi, classifyBmi } from '../utils/bmi'

function calcBMI(heightCm, weightKg) {
  const b = calculateBmi(weightKg, heightCm)
  return b != null ? b.toFixed(1) : null
}

function bmiCategory(bmi) {
  const info = classifyBmi(bmi)
  return info ? { label: info.labelEn, color: info.badgeCls } : null
}

function generatePatientId(patients) {
  const nums = patients
    .map((p) => parseInt((p.id || '').replace(/\D/g, ''), 10))
    .filter((n) => !isNaN(n))
  const next = nums.length ? Math.max(...nums) + 1 : 1
  return `P${String(next).padStart(3, '0')}`
}

const CONDITIONS = ['Hypertension', 'High Cholesterol', 'Thyroid Disorder', 'Kidney Disease']

function SectionHeader({ icon: Icon, title, subtitle, color = 'text-[#1e3a5f]' }) {
  return (
    <div className="flex items-center gap-3 mb-5 pb-3 border-b border-slate-100">
      <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
        <Icon size={18} className={color} />
      </div>
      <div>
        <h3 className={`text-sm font-bold uppercase tracking-wider ${color}`}>{title}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  )
}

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

export default function PatientRegistration() {
  const navigate = useNavigate()
  const { patients, addPatient } = useApp()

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
  const [submitError, setSubmitError] = useState(null)
  const [allowDuplicate, setAllowDuplicate] = useState(false)
  const [qualityPreview, setQualityPreview] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [savedPatient, setSavedPatient] = useState(null)

  const bmi = calcBMI(form.height, form.weight)

  useEffect(() => {
    setForm((prev) => (prev.patientId ? prev : { ...prev, patientId: generatePatientId(patients) }))
  }, [patients])

  const handleChange = useCallback((e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
    setSubmitError(null)
  }, [])

  const handleConditionToggle = useCallback((condition) => {
    setForm((prev) => ({
      ...prev,
      conditions: prev.conditions.includes(condition)
        ? prev.conditions.filter((c) => c !== condition)
        : [...prev.conditions, condition],
    }))
  }, [])

  const buildPayload = () => ({
    id: form.patientId.trim() || undefined,
    name: form.name.trim(),
    age: parseInt(form.age, 10),
    gender: form.gender,
    dob: form.dob || null,
    contact: form.contact.trim() || null,
    height: form.height ? parseFloat(form.height) : null,
    weight: form.weight ? parseFloat(form.weight) : null,
    bmi: bmi ? parseFloat(bmi) : null,
    bpSystolic: form.bpSystolic ? parseInt(form.bpSystolic, 10) : null,
    bpDiastolic: form.bpDiastolic ? parseInt(form.bpDiastolic, 10) : null,
    smokingStatus: form.smokingStatus,
    alcoholConsumption: form.alcoholConsumption,
    physicalActivity: form.physicalActivity,
    familyDiabetes: form.familyDiabetes,
    familyHeartDisease: form.familyHeartDisease,
    conditions: form.conditions,
    medications: form.medications,
    notes: form.notes,
    allow_duplicate: allowDuplicate,
  })

  const validateClient = () => {
    const newErrors = {}
    if (!form.name.trim() || form.name.trim().length < 2) {
      newErrors.name = 'Full Name (min 2 characters) is required'
    }
    const ageNum = parseInt(form.age, 10)
    if (!form.age || isNaN(ageNum) || ageNum < 1 || ageNum > 120) {
      newErrors.age = 'Age must be between 1 and 120 years'
    }
    if (!form.gender) {
      newErrors.gender = 'Gender is required'
    }
    const h = parseFloat(form.height)
    if (!form.height || isNaN(h)) {
      newErrors.height = 'Height (cm) is required'
    } else if (h > 0 && h < 3) {
      newErrors.height = 'Enter height in centimeters (e.g. 170), not meters'
    } else if (h < 50 || h > 250) {
      newErrors.height = 'Height must be between 50 and 250 cm'
    }
    const w = parseFloat(form.weight)
    if (!form.weight || isNaN(w) || w < 1 || w > 300) {
      newErrors.weight = 'Weight must be between 1 and 300 kg'
    }
    if (form.bpSystolic && form.bpDiastolic) {
      const sbp = parseInt(form.bpSystolic, 10)
      const dbp = parseInt(form.bpDiastolic, 10)
      if (dbp >= sbp) {
        newErrors.bp = 'Diastolic BP must be lower than Systolic BP'
      }
    }
    return newErrors
  }

  const handleCheckQuality = async () => {
    const clientErrs = validateClient()
    if (Object.keys(clientErrs).length > 0) {
      setErrors(clientErrs)
      return
    }
    try {
      const dq = await api.validatePatient(buildPayload())
      setQualityPreview(dq)
    } catch (err) {
      setSubmitError(err.message)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError(null)
    const validationErrors = validateClient()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setSubmitting(true)
    try {
      const saved = await addPatient(buildPayload())
      setSavedPatient(saved)
    } catch (err) {
      setSubmitError(err.message || 'Failed to register patient in database.')
    } finally {
      setSubmitting(false)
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
    setSubmitError(null)
    setQualityPreview(null)
    setAllowDuplicate(false)
  }

  const inputClass = (field) =>
    `medical-input${errors[field] ? ' border-red-400 focus:ring-red-400' : ''}`

  const bmiBadge = bmi ? bmiCategory(bmi) : null

  if (savedPatient) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-6">
        <div className="medical-card max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle size={36} className="text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Patient Saved to Database</h2>
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-[#1e3a5f]">{savedPatient.name}</span> ({savedPatient.id})
            has been registered with{' '}
            <span className="font-semibold text-teal-700">{savedPatient.data_completeness}%</span> record completeness.
          </p>
          <div className="flex flex-wrap gap-2 justify-center pt-2">
            <button
              type="button"
              onClick={() => navigate(`/doctor/predictions/diabetes?patientId=${encodeURIComponent(savedPatient.id)}`)}
              className="btn-teal text-xs px-4 py-2"
            >
              Run Diabetes Prediction
            </button>
            <button
              type="button"
              onClick={() => navigate('/doctor/patients')}
              className="btn-outline text-xs px-4 py-2"
            >
              View Patient Directory
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedPatient(null)
                handleReset()
              }}
              className="btn-outline text-xs px-4 py-2"
            >
              Register Another
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-8">
      <div className="page-header">
        <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
          <span>Patients</span>
          <ChevronRight size={12} />
          <span className="text-[#1e3a5f] font-semibold">New Registration</span>
        </div>
        <h1 className="section-title text-2xl">New Patient Registration</h1>
        <p className="section-subtitle">
          Validated clinical intake with automatic BMI calculation, unit verification, and duplicate detection.
        </p>
      </div>

      <DemoBanner />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSubmit} noValidate className="lg:col-span-2 space-y-6">
          {/* Section 1 */}
          <div className="medical-card">
            <SectionHeader icon={User} title="Personal Information" subtitle="Patient demographics and identifiers" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Patient ID" error={errors.patientId} hint="Auto-generated if left as-is">
                <div className="relative">
                  <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="patientId"
                    value={form.patientId}
                    onChange={handleChange}
                    className={`${inputClass('patientId')} pl-8`}
                    placeholder="e.g. P009"
                  />
                </div>
              </Field>

              <Field label="Full Name *" error={errors.name}>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  className={inputClass('name')}
                  placeholder="Patient full name"
                  required
                />
              </Field>

              <Field label="Age (years) *" error={errors.age}>
                <input
                  type="number"
                  name="age"
                  value={form.age}
                  onChange={handleChange}
                  min={1}
                  max={120}
                  className={inputClass('age')}
                  placeholder="1 – 120"
                  required
                />
              </Field>

              <Field label="Gender *" error={errors.gender}>
                <select
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  className={`medical-select${errors.gender ? ' border-red-400' : ''}`}
                  required
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </Field>

              <Field label="Date of Birth">
                <div className="relative">
                  <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="date" name="dob" value={form.dob} onChange={handleChange} className="medical-input pl-8" />
                </div>
              </Field>

              <Field label="Contact Number">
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

          {/* Section 2 */}
          <div className="medical-card">
            <SectionHeader icon={Ruler} title="Physical Measurements" subtitle="Anthropometric and blood pressure vitals" color="text-teal-700" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Height (cm) *" error={errors.height}>
                <div className="relative">
                  <Ruler size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    step="0.1"
                    name="height"
                    value={form.height}
                    onChange={handleChange}
                    className={`${inputClass('height')} pl-8`}
                    placeholder="50 – 250 cm"
                    required
                  />
                </div>
              </Field>

              <Field label="Weight (kg) *" error={errors.weight}>
                <div className="relative">
                  <Weight size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    step="0.1"
                    name="weight"
                    value={form.weight}
                    onChange={handleChange}
                    className={`${inputClass('weight')} pl-8`}
                    placeholder="1 – 300 kg"
                    required
                  />
                </div>
              </Field>

              <Field label="BMI (Auto-calculated)">
                <div className="flex items-center gap-3">
                  <input type="text" value={bmi ?? '—'} readOnly className="medical-input bg-slate-50 w-28" />
                  {bmiBadge && (
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${bmiBadge.color}`}>
                      {bmiBadge.label}
                    </span>
                  )}
                </div>
              </Field>

              <Field label="Blood Pressure (mmHg)" error={errors.bp}>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    name="bpSystolic"
                    value={form.bpSystolic}
                    onChange={handleChange}
                    className="medical-input"
                    placeholder="Systolic (60-250)"
                  />
                  <span className="text-slate-400 font-bold">/</span>
                  <input
                    type="number"
                    name="bpDiastolic"
                    value={form.bpDiastolic}
                    onChange={handleChange}
                    className="medical-input"
                    placeholder="Diastolic (40-150)"
                  />
                </div>
              </Field>
            </div>
          </div>

          {/* Section 3 */}
          <div className="medical-card">
            <SectionHeader icon={Heart} title="Medical History & Lifestyle" subtitle="Optional background fields improve completeness" color="text-rose-600" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <Field label="Smoking Status">
                <div className="relative">
                  <Cigarette size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select name="smokingStatus" value={form.smokingStatus} onChange={handleChange} className="medical-select pl-8">
                    <option value="Never">Never</option>
                    <option value="Former">Former</option>
                    <option value="Current">Current</option>
                  </select>
                </div>
              </Field>

              <Field label="Alcohol Consumption">
                <select name="alcoholConsumption" value={form.alcoholConsumption} onChange={handleChange} className="medical-select">
                  <option value="None">None</option>
                  <option value="Occasional">Occasional</option>
                  <option value="Regular">Regular</option>
                </select>
              </Field>

              <Field label="Physical Activity">
                <select name="physicalActivity" value={form.physicalActivity} onChange={handleChange} className="medical-select">
                  <option value="Sedentary">Sedentary</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Active">Active</option>
                </select>
              </Field>

              <Field label="Family History of Diabetes">
                <div className="relative">
                  <Users size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select name="familyDiabetes" value={form.familyDiabetes} onChange={handleChange} className="medical-select pl-8">
                    <option value="Unknown">Unknown</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
              </Field>

              <Field label="Family History of Heart Disease">
                <select name="familyHeartDisease" value={form.familyHeartDisease} onChange={handleChange} className="medical-select">
                  <option value="Unknown">Unknown</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </Field>
            </div>

            <div className="mb-4">
              <label className="medical-label mb-2 block">Existing Conditions</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {CONDITIONS.map((condition) => {
                  const checked = form.conditions.includes(condition)
                  return (
                    <button
                      key={condition}
                      type="button"
                      onClick={() => handleConditionToggle(condition)}
                      className={`px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors ${
                        checked
                          ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {condition}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-4">
              <Field label="Current Medications">
                <div className="relative">
                  <FileText size={14} className="absolute left-3 top-3 text-slate-400" />
                  <textarea
                    name="medications"
                    value={form.medications}
                    onChange={handleChange}
                    rows={2}
                    className="medical-input pl-8 resize-none"
                    placeholder="List medications if any…"
                  />
                </div>
              </Field>

              <Field label="Clinical Notes">
                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows={2}
                  className="medical-input resize-none"
                  placeholder="Additional notes…"
                />
              </Field>
            </div>
          </div>

          {submitError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle size={17} className="flex-shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
              {submitError.toLowerCase().includes('duplicate') && (
                <label className="flex items-center gap-2 text-xs font-medium text-red-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                  />
                  Confirm intentional duplicate registration and retry
                </label>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={submitting} className="btn-teal flex-1 justify-center py-3 text-sm font-semibold">
              <Save size={16} />
              {submitting ? 'Saving to Database…' : 'Save & Register Patient'}
            </button>
            <button type="button" onClick={handleCheckQuality} className="btn-outline py-3 px-4 text-sm">
              <ShieldAlert size={15} />
              Run Data Quality Check
            </button>
            <button type="button" onClick={handleReset} className="btn-outline py-3 px-4 text-sm">
              <X size={15} />
              Reset
            </button>
          </div>
        </form>

        {/* Right Panel */}
        <aside className="space-y-4">
          {qualityPreview && (
            <div className="medical-card border-teal-200 bg-teal-50/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#1e3a5f]">
                  Data Quality &amp; Completeness
                </h3>
                <span className="text-sm font-bold text-teal-700">
                  {qualityPreview.completeness_score}%
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {qualityPreview.completed_count}/{qualityPreview.total_fields} standard intake fields completed (distinct from disease risk).
              </p>
              {qualityPreview.warnings?.length > 0 && (
                <ul className="space-y-1 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  {qualityPreview.warnings.map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="medical-card">
            <div className="flex items-center gap-2 mb-3">
              <ClipboardList size={16} className="text-blue-700" />
              <h3 className="text-sm font-bold text-slate-800">Validation Rules</h3>
            </div>
            <ul className="space-y-2 text-xs text-slate-500">
              <li>• Height must be in centimeters (50–250 cm)</li>
              <li>• Weight must be in kilograms (1–300 kg)</li>
              <li>• Diastolic BP must be lower than Systolic BP</li>
              <li>• Automatic duplicate detection on Name + Age/DOB/Contact</li>
              <li>• All records persist in SQLite across refreshes</li>
            </ul>
          </div>

          <div className="medical-card">
            <div className="flex items-center gap-2 mb-3">
              <Info size={16} className="text-teal-700" />
              <h3 className="text-sm font-bold text-slate-800">BMI Reference</h3>
            </div>
            <div className="space-y-1.5 text-xs">
              {[
                ['Underweight', '< 18.5'],
                ['Normal', '18.5 – 24.9'],
                ['Overweight', '25.0 – 29.9'],
                ['Obese', '≥ 30.0'],
              ].map(([label, range]) => (
                <div key={label} className="flex justify-between text-slate-600">
                  <span className="font-medium">{label}</span>
                  <span className="font-mono text-slate-400">{range}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
