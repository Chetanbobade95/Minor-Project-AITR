import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Activity,
  Scale,
  Bell,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  Info,
  Calendar,
} from 'lucide-react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import api from '../../services/api'
import { useApp } from '../../context/AppContext'
import { calculateBmi, classifyBmi } from '../../utils/bmi'
import { formatDateIN, formatDateTimeIST } from '../../utils/indianLocalization'

function localDatetimeInputValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const EMPTY_MEASURE_FORM = {
  blood_sugar: '',
  sugar_context: 'fasting',
  systolic_bp: '',
  diastolic_bp: '',
  weight_kg: '',
  height_cm: '',
  measured_at: '',
  notes: '',
}

const EMPTY_REMINDER_FORM = {
  title: '',
  reminder_type: 'blood_pressure',
  due_date: '',
  due_time: '08:00',
  frequency: 'daily',
  notes: '',
}

export default function PatientHealthTracker() {
  const { t, i18n } = useTranslation()
  const isHi = i18n.language === 'hi'
  const { myProfile } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()

  const activeTab = searchParams.get('tab') || 'measurements'
  const setTab = (tab) => setSearchParams(tab === 'measurements' ? {} : { tab })

  // ── Measurements state ──
  const [measurements, setMeasurements] = useState([])
  const [loadingMeasures, setLoadingMeasures] = useState(true)
  const [measureError, setMeasureError] = useState(null)
  const [measureNotice, setMeasureNotice] = useState(null)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sugarChartCtx, setSugarChartCtx] = useState('fasting')

  const [showMeasureForm, setShowMeasureForm] = useState(false)
  const [editingMeasureId, setEditingMeasureId] = useState(null)
  const [measureForm, setMeasureForm] = useState({
    ...EMPTY_MEASURE_FORM,
    measured_at: localDatetimeInputValue(),
  })
  const [savingMeasure, setSavingMeasure] = useState(false)
  const [confirmDeleteMeasureId, setConfirmDeleteMeasureId] = useState(null)

  // ── BMI tool state ──
  const [bmiHeight, setBmiHeight] = useState('')
  const [bmiWeight, setBmiWeight] = useState('')
  const [bmiSaving, setBmiSaving] = useState(false)
  const [bmiNotice, setBmiNotice] = useState(null)

  // ── Reminders state ──
  const [reminders, setReminders] = useState([])
  const [loadingReminders, setLoadingReminders] = useState(true)
  const [reminderError, setReminderError] = useState(null)
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [editingReminderId, setEditingReminderId] = useState(null)
  const [reminderForm, setReminderForm] = useState({
    ...EMPTY_REMINDER_FORM,
    due_date: new Date().toISOString().slice(0, 10),
  })
  const [savingReminder, setSavingReminder] = useState(false)
  const [confirmDeleteReminderId, setConfirmDeleteReminderId] = useState(null)

  const loadMeasurements = useCallback(async () => {
    setLoadingMeasures(true)
    setMeasureError(null)
    try {
      const data = await api.getMeasurements({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        limit: 100,
      })
      setMeasurements(Array.isArray(data) ? data : [])
    } catch (err) {
      setMeasureError(err.message || 'Could not load health measurements.')
    } finally {
      setLoadingMeasures(false)
    }
  }, [dateFrom, dateTo])

  const loadReminders = useCallback(async () => {
    setLoadingReminders(true)
    setReminderError(null)
    try {
      const data = await api.getReminders()
      setReminders(Array.isArray(data) ? data : [])
    } catch (err) {
      setReminderError(err.message || 'Could not load health reminders.')
    } finally {
      setLoadingReminders(false)
    }
  }, [])

  useEffect(() => {
    loadMeasurements()
  }, [loadMeasurements])

  useEffect(() => {
    loadReminders()
  }, [loadReminders])

  useEffect(() => {
    if (myProfile) {
      setMeasureForm((prev) => ({
        ...prev,
        height_cm: prev.height_cm || (myProfile.height_cm != null ? String(myProfile.height_cm) : ''),
      }))
      setBmiHeight((prev) => prev || (myProfile.height_cm != null ? String(myProfile.height_cm) : ''))
      setBmiWeight((prev) => prev || (myProfile.weight_kg != null ? String(myProfile.weight_kg) : ''))
    }
  }, [myProfile])

  const liveFormBmi = calculateBmi(measureForm.weight_kg, measureForm.height_cm)
  const toolBmi = calculateBmi(bmiWeight, bmiHeight)
  const toolBmiInfo = classifyBmi(toolBmi)

  // Trend chart series (oldest -> newest)
  const chronological = useMemo(
    () => [...measurements].sort((a, b) => new Date(a.measured_at) - new Date(b.measured_at)),
    [measurements]
  )

  const bpTrend = useMemo(
    () =>
      chronological
        .filter((m) => m.systolic_bp != null && m.diastolic_bp != null)
        .map((m) => ({
          date: formatDateIN(m.measured_at),
          systolic: m.systolic_bp,
          diastolic: m.diastolic_bp,
        })),
    [chronological]
  )

  const weightTrend = useMemo(
    () =>
      chronological
        .filter((m) => m.weight_kg != null)
        .map((m) => ({
          date: formatDateIN(m.measured_at),
          weight: m.weight_kg,
          bmi: m.bmi,
        })),
    [chronological]
  )

  const sugarTrend = useMemo(
    () =>
      chronological
        .filter((m) => m.blood_sugar != null && m.sugar_context === sugarChartCtx)
        .map((m) => ({
          date: formatDateIN(m.measured_at),
          glucose: m.blood_sugar,
        })),
    [chronological, sugarChartCtx]
  )

  const openNewMeasurement = () => {
    setEditingMeasureId(null)
    setMeasureError(null)
    setMeasureForm({
      ...EMPTY_MEASURE_FORM,
      height_cm: myProfile?.height_cm != null ? String(myProfile.height_cm) : '',
      measured_at: localDatetimeInputValue(),
    })
    setShowMeasureForm(true)
  }

  const openEditMeasurement = (m) => {
    setEditingMeasureId(m.id)
    setMeasureError(null)
    setMeasureForm({
      blood_sugar: m.blood_sugar != null ? String(m.blood_sugar) : '',
      sugar_context: m.sugar_context || 'fasting',
      systolic_bp: m.systolic_bp != null ? String(m.systolic_bp) : '',
      diastolic_bp: m.diastolic_bp != null ? String(m.diastolic_bp) : '',
      weight_kg: m.weight_kg != null ? String(m.weight_kg) : '',
      height_cm: m.height_cm != null ? String(m.height_cm) : '',
      measured_at: m.measured_at ? localDatetimeInputValue(new Date(m.measured_at)) : localDatetimeInputValue(),
      notes: m.notes || '',
    })
    setShowMeasureForm(true)
  }

  const handleSaveMeasurement = async (e) => {
    e.preventDefault()
    setMeasureError(null)
    setMeasureNotice(null)

    const bs = measureForm.blood_sugar ? parseFloat(measureForm.blood_sugar) : null
    const sys = measureForm.systolic_bp ? parseInt(measureForm.systolic_bp, 10) : null
    const dia = measureForm.diastolic_bp ? parseInt(measureForm.diastolic_bp, 10) : null
    const wt = measureForm.weight_kg ? parseFloat(measureForm.weight_kg) : null
    const ht = measureForm.height_cm ? parseFloat(measureForm.height_cm) : null

    if (bs == null && sys == null && dia == null && wt == null && ht == null) {
      setMeasureError(t('tracker.errEnterOne'))
      return
    }
    if ((sys == null) !== (dia == null)) {
      setMeasureError(t('tracker.errBothBp'))
      return
    }
    if (sys != null && dia != null && sys <= dia) {
      setMeasureError(t('tracker.errSysOverDia'))
      return
    }

    const payload = {
      blood_sugar: bs,
      sugar_context: bs != null ? measureForm.sugar_context : null,
      systolic_bp: sys,
      diastolic_bp: dia,
      weight_kg: wt,
      height_cm: ht,
      measured_at: measureForm.measured_at ? new Date(measureForm.measured_at).toISOString() : undefined,
      notes: measureForm.notes.trim(),
    }

    setSavingMeasure(true)
    try {
      if (editingMeasureId) {
        await api.updateMeasurement(editingMeasureId, payload)
        setMeasureNotice(t('tracker.updatedNotice'))
      } else {
        await api.createMeasurement(payload)
        setMeasureNotice(t('tracker.savedNotice'))
      }
      setShowMeasureForm(false)
      setEditingMeasureId(null)
      await loadMeasurements()
    } catch (err) {
      setMeasureError(err.message || 'Could not save measurement.')
    } finally {
      setSavingMeasure(false)
    }
  }

  const handleDeleteMeasurement = async (id) => {
    try {
      await api.deleteMeasurement(id)
      setConfirmDeleteMeasureId(null)
      setMeasureNotice(t('tracker.deletedNotice'))
      await loadMeasurements()
    } catch (err) {
      setMeasureError(err.message || 'Failed to delete measurement.')
    }
  }

  const handleSaveBmiToTracker = async () => {
    if (!toolBmi) return
    setBmiSaving(true)
    setBmiNotice(null)
    try {
      await api.createMeasurement({
        height_cm: parseFloat(bmiHeight),
        weight_kg: parseFloat(bmiWeight),
        notes: 'Logged via BMI Calculator',
      })
      setBmiNotice(t('tracker.bmiSaved'))
      await loadMeasurements()
    } catch (err) {
      setBmiNotice(err.message || 'Could not save BMI measurement.')
    } finally {
      setBmiSaving(false)
    }
  }

  const openNewReminder = () => {
    setEditingReminderId(null)
    setReminderError(null)
    setReminderForm({
      ...EMPTY_REMINDER_FORM,
      due_date: new Date().toISOString().slice(0, 10),
    })
    setShowReminderForm(true)
  }

  const openEditReminder = (r) => {
    setEditingReminderId(r.id)
    setReminderError(null)
    setReminderForm({
      title: r.title,
      reminder_type: r.reminder_type,
      due_date: r.due_date,
      due_time: r.due_time || '',
      frequency: r.frequency || 'once',
      notes: r.notes || '',
    })
    setShowReminderForm(true)
  }

  const handleSaveReminder = async (e) => {
    e.preventDefault()
    setReminderError(null)
    if (!reminderForm.title.trim() || !reminderForm.due_date) {
      setReminderError(t('tracker.errReminderFields'))
      return
    }
    setSavingReminder(true)
    try {
      const payload = {
        title: reminderForm.title.trim(),
        reminder_type: reminderForm.reminder_type,
        due_date: reminderForm.due_date,
        due_time: reminderForm.due_time || null,
        frequency: reminderForm.frequency,
        notes: reminderForm.notes.trim(),
      }
      if (editingReminderId) {
        await api.updateReminder(editingReminderId, payload)
      } else {
        await api.createReminder(payload)
      }
      setShowReminderForm(false)
      setEditingReminderId(null)
      await loadReminders()
    } catch (err) {
      setReminderError(err.message || 'Could not save reminder.')
    } finally {
      setSavingReminder(false)
    }
  }

  const toggleReminderComplete = async (r) => {
    try {
      await api.updateReminder(r.id, { is_completed: !r.is_completed })
      await loadReminders()
    } catch (err) {
      setReminderError(err.message || 'Could not update reminder status.')
    }
  }

  const handleDeleteReminder = async (id) => {
    try {
      await api.deleteReminder(id)
      setConfirmDeleteReminderId(null)
      await loadReminders()
    } catch (err) {
      setReminderError(err.message || 'Could not delete reminder.')
    }
  }

  const sugarContextBadge = (ctx) => {
    const labels = {
      fasting: t('tracker.ctxFasting'),
      random: t('tracker.ctxRandom'),
      post_meal: t('tracker.ctxPostMeal'),
    }
    return labels[ctx] || ctx
  }

  const reminderTypeLabel = (rt) => {
    const map = {
      checkup: t('tracker.remCheckup'),
      blood_pressure: t('tracker.remBp'),
      blood_sugar: t('tracker.remSugar'),
      follow_up: t('tracker.remFollowup'),
    }
    return map[rt] || rt
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] flex items-center gap-2.5">
            <Activity size={24} className="text-[#0D9488]" />
            {t('tracker.title')}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t('tracker.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'measurements', icon: Activity, label: t('tracker.tabLog') },
            { id: 'bmi', icon: Scale, label: t('tracker.tabBmi') },
            { id: 'reminders', icon: Bell, label: t('tracker.tabReminders') },
          ].map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                activeTab === id
                  ? 'bg-[#0D9488] text-white shadow-sm'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:bg-[#F0FDFA] hover:text-[#0F766E]'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ════════════ TAB 1: HEALTH MEASUREMENTS LOG ════════════ */}
      {activeTab === 'measurements' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="medical-label">{t('tracker.fromDate')}</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="medical-input text-sm"
                />
              </div>
              <div>
                <label className="medical-label">{t('tracker.toDate')}</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="medical-input text-sm"
                />
              </div>
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('')
                    setDateTo('')
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#475569] hover:bg-slate-50"
                >
                  {t('tracker.clearFilter')}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={openNewMeasurement}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Plus size={18} />
              {t('tracker.addBtn')}
            </button>
          </div>

          {measureNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 size={16} />
              <span>{measureNotice}</span>
            </div>
          )}

          {measureError && (
            <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{measureError}</span>
            </div>
          )}

          {showMeasureForm && (
            <form onSubmit={handleSaveMeasurement} className="bg-white rounded-2xl border-2 border-[#0D9488]/30 p-6 space-y-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  {editingMeasureId ? t('tracker.editTitle') : t('tracker.addTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowMeasureForm(false)}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  {t('common.cancel')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="medical-label">{t('tracker.sugarLabel')}</label>
                  <input
                    type="number"
                    step="0.1"
                    min="20"
                    max="700"
                    placeholder="e.g. 105"
                    value={measureForm.blood_sugar}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, blood_sugar: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('tracker.sugarContextLabel')}</label>
                  <select
                    value={measureForm.sugar_context}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, sugar_context: e.target.value }))}
                    className="medical-select"
                  >
                    <option value="fasting">{t('tracker.ctxFasting')}</option>
                    <option value="random">{t('tracker.ctxRandom')}</option>
                    <option value="post_meal">{t('tracker.ctxPostMeal')}</option>
                  </select>
                </div>
                <div>
                  <label className="medical-label">{t('tracker.measuredAtLabel')}</label>
                  <input
                    type="datetime-local"
                    value={measureForm.measured_at}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, measured_at: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('tracker.systolicLabel')}</label>
                  <input
                    type="number"
                    min="60"
                    max="260"
                    placeholder="e.g. 122"
                    value={measureForm.systolic_bp}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, systolic_bp: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('tracker.diastolicLabel')}</label>
                  <input
                    type="number"
                    min="40"
                    max="160"
                    placeholder="e.g. 80"
                    value={measureForm.diastolic_bp}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, diastolic_bp: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('tracker.weightLabel')}</label>
                  <input
                    type="number"
                    step="0.1"
                    min="10"
                    max="300"
                    placeholder="e.g. 68.5"
                    value={measureForm.weight_kg}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, weight_kg: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('tracker.heightLabel')}</label>
                  <input
                    type="number"
                    step="0.1"
                    min="50"
                    max="250"
                    placeholder="e.g. 165"
                    value={measureForm.height_cm}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, height_cm: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="medical-label">{t('tracker.notesLabel')}</label>
                  <input
                    type="text"
                    maxLength={300}
                    placeholder={t('tracker.notesPlaceholder')}
                    value={measureForm.notes}
                    onChange={(e) => setMeasureForm((p) => ({ ...p, notes: e.target.value }))}
                    className="medical-input"
                  />
                </div>
              </div>

              {liveFormBmi != null && (
                <div className="p-3 rounded-xl bg-[#F0FDFA] border border-teal-200 text-sm text-[#0F172A] flex items-center justify-between">
                  <span>{t('wizard.bmiLabel')}</span>
                  <strong className="text-[#0D9488]">{liveFormBmi} kg/m²</strong>
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowMeasureForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#475569]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingMeasure}
                  className="px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingMeasure ? t('common.saving') : t('common.save')}
                </button>
              </div>
            </form>
          )}

          {/* Simple Genuine Trend Charts */}
          {(bpTrend.length > 1 || weightTrend.length > 1 || sugarTrend.length > 1) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {bpTrend.length > 1 && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
                  <h2 className="font-display font-bold text-[#0F172A] text-base">{t('tracker.bpChartTitle')}</h2>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={bpTrend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="systolic" name="Systolic (mmHg)" stroke="#0D9488" strokeWidth={2.5} />
                      <Line type="monotone" dataKey="diastolic" name="Diastolic (mmHg)" stroke="#2563EB" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {weightTrend.length > 1 && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
                  <h2 className="font-display font-bold text-[#0F172A] text-base">{t('tracker.weightChartTitle')}</h2>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={weightTrend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#0D9488" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {measurements.some((m) => m.blood_sugar != null) && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3 lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display font-bold text-[#0F172A] text-base">{t('tracker.sugarChartTitle')}</h2>
                      <p className="text-xs text-[#64748B]">{t('tracker.sugarChartNote')}</p>
                    </div>
                    <select
                      value={sugarChartCtx}
                      onChange={(e) => setSugarChartCtx(e.target.value)}
                      className="medical-select w-auto text-xs"
                      aria-label={t('tracker.sugarContextLabel')}
                    >
                      <option value="fasting">{t('tracker.ctxFasting')}</option>
                      <option value="random">{t('tracker.ctxRandom')}</option>
                      <option value="post_meal">{t('tracker.ctxPostMeal')}</option>
                    </select>
                  </div>
                  {sugarTrend.length > 1 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={sugarTrend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="glucose"
                          name={`${sugarContextBadge(sugarChartCtx)} (mg/dL)`}
                          stroke="#D97706"
                          strokeWidth={2.5}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-xs text-[#64748B] py-4 text-center">{t('tracker.needTwoContextPoints')}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Recorded Measurements List */}
          {loadingMeasures ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-[#64748B]">
              {t('common.loading')}
            </div>
          ) : measurements.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center space-y-3">
              <p className="text-sm text-[#64748B]">{t('tracker.emptyMeasures')}</p>
              <button
                type="button"
                onClick={openNewMeasurement}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-semibold"
              >
                <Plus size={16} />
                {t('tracker.addBtn')}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {measurements.map((m) => (
                <div
                  key={m.id}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-xs text-[#64748B] flex items-center gap-1.5 font-medium">
                      <Calendar size={13} />
                      {formatDateTimeIST(m.measured_at)}
                    </p>
                    <div className="flex flex-wrap gap-2 text-sm">
                      {m.blood_sugar != null && (
                        <span className="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                          {t('tracker.sugarShort')}: {m.blood_sugar} mg/dL ({sugarContextBadge(m.sugar_context)})
                        </span>
                      )}
                      {m.systolic_bp != null && m.diastolic_bp != null && (
                        <span className="px-3 py-1 rounded-xl bg-[#EFF6FF] border border-blue-200 text-[#1e3a5f] font-semibold">
                          BP: {m.systolic_bp}/{m.diastolic_bp} mmHg
                        </span>
                      )}
                      {m.weight_kg != null && (
                        <span className="px-3 py-1 rounded-xl bg-[#F0FDFA] border border-teal-200 text-[#0F766E] font-semibold">
                          {t('tracker.weightShort')}: {m.weight_kg} kg{m.bmi != null ? ` · BMI ${m.bmi}` : ''}
                        </span>
                      )}
                      {m.height_cm != null && m.weight_kg == null && (
                        <span className="px-3 py-1 rounded-xl bg-slate-100 text-[#0F172A] font-semibold">
                          {t('tracker.heightShort')}: {m.height_cm} cm
                        </span>
                      )}
                    </div>
                    {m.notes && <p className="text-xs text-[#64748B]">{m.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    {confirmDeleteMeasureId === m.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeleteMeasurement(m.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                        >
                          {t('tracker.confirmDelete')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMeasureId(null)}
                          className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#475569]"
                        >
                          {t('common.cancel')}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditMeasurement(m)}
                          className="p-2 rounded-xl border border-[#E2E8F0] text-[#475569] hover:text-[#0D9488] hover:bg-[#F0FDFA]"
                          aria-label={t('tracker.editBtn')}
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMeasureId(m.id)}
                          className="p-2 rounded-xl border border-[#E2E8F0] text-[#475569] hover:text-[#DC2626] hover:bg-red-50"
                          aria-label={t('tracker.deleteBtn')}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ════════════ TAB 2: SHARED BMI CALCULATOR TOOL ════════════ */}
      {activeTab === 'bmi' && (
        <div className="max-w-2xl bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">{t('tracker.bmiToolTitle')}</h2>
            <p className="text-sm text-[#64748B] mt-1">{t('tracker.bmiToolDesc')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bmi-height" className="medical-label">{t('tracker.heightLabel')}</label>
              <input
                id="bmi-height"
                type="number"
                step="0.1"
                min="50"
                max="250"
                placeholder="e.g. 165"
                value={bmiHeight}
                onChange={(e) => {
                  setBmiHeight(e.target.value)
                  setBmiNotice(null)
                }}
                className="medical-input"
              />
            </div>
            <div>
              <label htmlFor="bmi-weight" className="medical-label">{t('tracker.weightLabel')}</label>
              <input
                id="bmi-weight"
                type="number"
                step="0.1"
                min="10"
                max="300"
                placeholder="e.g. 68.5"
                value={bmiWeight}
                onChange={(e) => {
                  setBmiWeight(e.target.value)
                  setBmiNotice(null)
                }}
                className="medical-input"
              />
            </div>
          </div>

          {toolBmi != null && toolBmiInfo ? (
            <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase font-semibold text-[#64748B]">{t('wizard.bmiLabel')}</p>
                  <p className="text-3xl font-extrabold text-[#0F172A] mt-0.5">{toolBmi} <span className="text-base font-medium text-[#64748B]">kg/m²</span></p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${toolBmiInfo.badgeCls}`}>
                  {isHi ? toolBmiInfo.labelHi : toolBmiInfo.labelEn}
                </span>
              </div>

              <p className="text-sm text-[#334155] leading-relaxed">
                {isHi ? toolBmiInfo.asianNoteHi : toolBmiInfo.asianNoteEn}
              </p>

              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-[#334155] flex items-start gap-2">
                <Info size={15} className="text-[#2563EB] flex-shrink-0 mt-0.5" />
                <span>{t('tracker.bmiLimitations')}</span>
              </div>

              <button
                type="button"
                disabled={bmiSaving}
                onClick={handleSaveBmiToTracker}
                className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold disabled:opacity-60"
              >
                {bmiSaving ? t('common.saving') : t('tracker.saveBmiBtn')}
              </button>

              {bmiNotice && (
                <p className="text-xs font-semibold text-[#16A34A] flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> {bmiNotice}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#64748B]">{t('tracker.bmiEnterPrompt')}</p>
          )}
        </div>
      )}

      {/* ════════════ TAB 3: IN-APP HEALTH REMINDERS ════════════ */}
      {activeTab === 'reminders' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-xs sm:text-sm text-[#1e3a5f] flex items-start gap-2.5">
            <Info size={18} className="text-[#2563EB] flex-shrink-0 mt-0.5" />
            <span>{t('tracker.inAppOnlyNotice')}</span>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewReminder}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold shadow-sm"
            >
              <Plus size={18} />
              {t('tracker.addReminderBtn')}
            </button>
          </div>

          {reminderError && (
            <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626] flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{reminderError}</span>
            </div>
          )}

          {showReminderForm && (
            <form onSubmit={handleSaveReminder} className="bg-white rounded-2xl border-2 border-[#0D9488]/30 p-6 space-y-4 shadow-sm">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                {editingReminderId ? t('tracker.editReminderTitle') : t('tracker.addReminderTitle')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="medical-label">{t('tracker.remTitleLabel')}</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder={t('tracker.remTitlePlaceholder')}
                    value={reminderForm.title}
                    onChange={(e) => setReminderForm((p) => ({ ...p, title: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('tracker.remTypeLabel')}</label>
                  <select
                    value={reminderForm.reminder_type}
                    onChange={(e) => setReminderForm((p) => ({ ...p, reminder_type: e.target.value }))}
                    className="medical-select"
                  >
                    <option value="checkup">{t('tracker.remCheckup')}</option>
                    <option value="blood_pressure">{t('tracker.remBp')}</option>
                    <option value="blood_sugar">{t('tracker.remSugar')}</option>
                    <option value="follow_up">{t('tracker.remFollowup')}</option>
                  </select>
                </div>
                <div>
                  <label className="medical-label">{t('tracker.remFreqLabel')}</label>
                  <select
                    value={reminderForm.frequency}
                    onChange={(e) => setReminderForm((p) => ({ ...p, frequency: e.target.value }))}
                    className="medical-select"
                  >
                    <option value="once">{t('tracker.freqOnce')}</option>
                    <option value="daily">{t('tracker.freqDaily')}</option>
                    <option value="weekly">{t('tracker.freqWeekly')}</option>
                    <option value="monthly">{t('tracker.freqMonthly')}</option>
                  </select>
                </div>
                <div>
                  <label className="medical-label">{t('tracker.remDateLabel')}</label>
                  <input
                    type="date"
                    required
                    value={reminderForm.due_date}
                    onChange={(e) => setReminderForm((p) => ({ ...p, due_date: e.target.value }))}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{t('tracker.remTimeLabel')}</label>
                  <input
                    type="time"
                    value={reminderForm.due_time}
                    onChange={(e) => setReminderForm((p) => ({ ...p, due_time: e.target.value }))}
                    className="medical-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowReminderForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#475569]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingReminder}
                  className="px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold"
                >
                  {savingReminder ? t('common.saving') : t('common.save')}
                </button>
              </div>
            </form>
          )}

          {loadingReminders ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-[#64748B]">
              {t('common.loading')}
            </div>
          ) : reminders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center space-y-3">
              <p className="text-sm text-[#64748B]">{t('tracker.emptyReminders')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    r.is_completed ? 'border-slate-200 opacity-70' : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F0FDFA] text-[#0F766E] border border-teal-200">
                        {reminderTypeLabel(r.reminder_type)}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {formatDateIN(r.due_date)} {r.due_time || ''} · {r.frequency}
                      </span>
                    </div>
                    <p className={`font-semibold text-[#0F172A] ${r.is_completed ? 'line-through' : ''}`}>
                      {r.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => toggleReminderComplete(r)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                        r.is_completed
                          ? 'bg-slate-50 border-slate-200 text-[#475569]'
                          : 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                      }`}
                    >
                      {r.is_completed ? <RotateCcw size={13} /> : <CheckCircle2 size={13} />}
                      {r.is_completed ? t('tracker.reopenBtn') : t('tracker.completeBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditReminder(r)}
                      className="p-2 rounded-xl border border-[#E2E8F0] text-[#475569] hover:text-[#0D9488]"
                      aria-label={t('tracker.editBtn')}
                    >
                      <Edit3 size={15} />
                    </button>
                    {confirmDeleteReminderId === r.id ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteReminder(r.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                      >
                        {t('tracker.confirmDelete')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteReminderId(r.id)}
                        className="p-2 rounded-xl border border-[#E2E8F0] text-[#475569] hover:text-[#DC2626]"
                        aria-label={t('tracker.deleteBtn')}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
