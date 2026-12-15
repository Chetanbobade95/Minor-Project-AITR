import React, { useEffect, useState } from 'react'
import {
  CalendarClock, Plus, Trash2, CheckCircle2, AlertCircle, ShieldCheck, Clock, RefreshCw,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

export default function AppointmentsPage() {
  const { user } = useApp()
  const { t, trStatus, trTerm } = useLanguage()
  const isDoctor = user?.role === 'doctor'

  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const [mySlots, setMySlots] = useState([])
  const [newSlot, setNewSlot] = useState({ slot_date: '', start_time: '10:00', end_time: '10:30' })

  const [doctors, setDoctors] = useState([])
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [doctorSlots, setDoctorSlots] = useState([])
  const [selectedSlotId, setSelectedSlotId] = useState(null)
  const [reason, setReason] = useState('')
  const [shareReports, setShareReports] = useState(true)
  const [bookingBusy, setBookingBusy] = useState(false)

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const appts = isDoctor ? await api.getDoctorAppointments() : await api.getAppointments()
      setAppointments(Array.isArray(appts) ? appts : [])

      if (isDoctor) {
        const slots = await api.getDoctorAvailability()
        setMySlots(Array.isArray(slots) ? slots : [])
      } else {
        const docs = await api.getPortalDoctors()
        setDoctors(Array.isArray(docs) ? docs : [])
      }
    } catch (err) {
      setError(err.message || 'Failed to load appointments.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [isDoctor])

  const handleSelectDoctor = async (doc) => {
    setSelectedDoctor(doc)
    setSelectedSlotId(null)
    setError(null)
    try {
      const slots = await api.getPortalDoctorSlots(doc.id)
      setDoctorSlots(Array.isArray(slots) ? slots : [])
    } catch (err) {
      setError(err.message || 'Could not load available slots.')
    }
  }

  const handleBook = async (e) => {
    e.preventDefault()
    if (!selectedDoctor || !selectedSlotId) return
    setBookingBusy(true)
    setError(null)
    setSuccess(null)
    try {
      const booked = await api.bookAppointment({
        doctor_id: selectedDoctor.id,
        availability_id: selectedSlotId,
        reason,
        share_reports_with_doctor: shareReports,
      })
      setSuccess(t('appointments.msgConfirmed', { ref: booked.booking_ref }))
      setReason('')
      setSelectedSlotId(null)
      await handleSelectDoctor(selectedDoctor)
      await loadData()
    } catch (err) {
      setError(err.message || 'Booking failed.')
    } finally {
      setBookingBusy(false)
    }
  }

  const handleCancel = async (id) => {
    setError(null)
    try {
      await api.cancelAppointment(id)
      setSuccess(t('appointments.msgCancelled'))
      await loadData()
      if (selectedDoctor) await handleSelectDoctor(selectedDoctor)
    } catch (err) {
      setError(err.message || 'Cancel failed.')
    }
  }

  const handleCreateSlot = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!newSlot.slot_date) return
    try {
      await api.createDoctorSlot(newSlot)
      await loadData()
    } catch (err) {
      setError(err.message || 'Could not create slot.')
    }
  }

  const handleDeleteSlot = async (slotId) => {
    setError(null)
    try {
      await api.deleteDoctorSlot(slotId)
      await loadData()
    } catch (err) {
      setError(err.message || 'Could not delete slot.')
    }
  }

  const handleDoctorStatus = async (apptId, status) => {
    setError(null)
    try {
      await api.updateDoctorAppointmentStatus(apptId, status)
      await loadData()
    } catch (err) {
      setError(err.message || 'Status update failed.')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <CalendarClock className="w-6 h-6 text-teal-600" />
            {isDoctor ? t('appointments.doctorTitle') : t('appointments.patientTitle')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isDoctor ? t('appointments.doctorSubtitle') : t('appointments.patientSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" /> {t('common.refresh')}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> {success}
        </div>
      )}

      {isDoctor ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('appointments.publishSlot')}</h2>
            <form onSubmit={handleCreateSlot} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="medical-label">{t('appointments.date')}</label>
                <input
                  type="date"
                  value={newSlot.slot_date}
                  onChange={(e) => setNewSlot((p) => ({ ...p, slot_date: e.target.value }))}
                  required
                  className="medical-input"
                />
              </div>
              <div>
                <label className="medical-label">{t('appointments.startTime')}</label>
                <input
                  type="time"
                  value={newSlot.start_time}
                  onChange={(e) => setNewSlot((p) => ({ ...p, start_time: e.target.value }))}
                  required
                  className="medical-input"
                />
              </div>
              <div>
                <label className="medical-label">{t('appointments.endTime')}</label>
                <input
                  type="time"
                  value={newSlot.end_time}
                  onChange={(e) => setNewSlot((p) => ({ ...p, end_time: e.target.value }))}
                  required
                  className="medical-input"
                />
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">
                  <Plus className="w-4 h-4" /> {t('appointments.addSlot')}
                </button>
              </div>
            </form>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-bold uppercase text-slate-400">{t('appointments.yourSlots', { count: mySlots.length })}</h3>
              {mySlots.length === 0 ? (
                <p className="text-xs text-slate-400">{t('appointments.noSlots')}</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {mySlots.map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-800">{s.slot_date}</span>{' '}
                        <span className="text-slate-500">{s.start_time} - {s.end_time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.is_booked ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {s.is_booked ? t('appointments.slotBooked') : t('appointments.slotOpen')}
                        </span>
                        {!s.is_booked && (
                          <button type="button" onClick={() => handleDeleteSlot(s.id)} className="text-red-500 hover:text-red-700">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('appointments.scheduledAppts', { count: appointments.length })}</h2>
            {loading ? (
              <p className="text-xs text-slate-400">{t('common.loading')}</p>
            ) : appointments.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">{t('appointments.noApptsDoctor')}</p>
            ) : (
              <div className="space-y-3">
                {appointments.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{a.patient_name} ({a.patient_id})</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">{trStatus(a.status)}</span>
                    </div>
                    <div className="text-slate-500">{a.appointment_date} · {a.slot_time} · {a.booking_ref}</div>
                    {a.status !== 'cancelled' && a.status !== 'completed' && a.status !== 'rejected' && (
                      <div className="flex flex-wrap gap-2">
                        {a.status === 'booked' && (
                          <>
                            <button type="button" onClick={() => handleDoctorStatus(a.id, 'confirmed')} className="px-3 py-1 rounded-lg bg-teal-600 text-white font-semibold">
                              {t('appointments.acceptReq')}
                            </button>
                            <button type="button" onClick={() => handleDoctorStatus(a.id, 'rejected')} className="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold border border-rose-200">
                              {t('appointments.rejectReq')}
                            </button>
                          </>
                        )}
                        <button type="button" onClick={() => handleDoctorStatus(a.id, 'completed')} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold">
                          {t('appointments.markComplete')}
                        </button>
                        <button type="button" onClick={() => handleDoctorStatus(a.id, 'cancelled')} className="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                          {t('common.cancel')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('appointments.specialistsTitle')}</h2>
            {doctors.length === 0 ? (
              <p className="text-xs text-slate-500 py-6">{t('appointments.noDoctors')}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {doctors.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleSelectDoctor(d)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selectedDoctor?.id === d.id ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-500' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#1e3a5f]">
                        {/^dr\.?\s/i.test((d.full_name || '').trim()) ? d.full_name.trim() : `Dr. ${d.full_name}`}
                      </span>
                      {d.credential_verified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          <ShieldCheck className="w-3 h-3" /> {t('common.verified')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                          <Clock className="w-3 h-3" /> {t('common.unverified')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-teal-700 font-semibold mt-0.5">{trTerm(d.specialty)}</div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {t('appointments.openSlots', { count: d.open_slots_count })}
                      {d.consultation_fee ? ` · ₹${d.consultation_fee}` : ''}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {selectedDoctor && (
              <form onSubmit={handleBook} className="pt-4 border-t border-slate-100 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('appointments.availableSlotsFor', { name: (selectedDoctor.full_name || '').replace(/^dr\.?\s+/i, '') })}
                </h3>
                {doctorSlots.length === 0 ? (
                  <p className="text-xs text-slate-400">{t('appointments.noOpenSlots')}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {doctorSlots.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSlotId(s.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                          selectedSlotId === s.id
                            ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {s.slot_date} · {s.start_time}-{s.end_time}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label className="medical-label">{t('appointments.reasonLabel')}</label>
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={t('appointments.reasonPlaceholder')}
                    className="medical-input"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareReports}
                    onChange={(e) => setShareReports(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-teal-600"
                  />
                  <span>{t('appointments.consentShare', { name: (selectedDoctor.full_name || '').replace(/^dr\.?\s+/i, '') })}</span>
                </label>

                <button
                  type="submit"
                  disabled={bookingBusy || !selectedSlotId}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {bookingBusy ? t('appointments.confirming') : t('appointments.confirmBooking')}
                </button>
              </form>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1e3a5f]">{t('appointments.myAppts', { count: appointments.length })}</h2>
            {loading ? (
              <p className="text-xs text-slate-400">{t('common.loading')}</p>
            ) : appointments.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">{t('appointments.noApptsPatient')}</p>
            ) : (
              <div className="space-y-3">
                {appointments.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        {/^dr\.?\s/i.test((a.doctor_name || '').trim()) ? a.doctor_name.trim() : `Dr. ${a.doctor_name}`}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">{trStatus(a.status)}</span>
                    </div>
                    <div className="text-teal-700 font-semibold">{trTerm(a.doctor_specialty)}</div>
                    <div className="text-slate-500">{a.appointment_date} · {a.slot_time}</div>
                    <div className="font-mono text-[11px] text-slate-400">{a.booking_ref}</div>
                    {a.status !== 'cancelled' && a.status !== 'completed' && a.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleCancel(a.id)}
                        className="mt-1 px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold"
                      >
                        {t('appointments.cancelBooking')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
