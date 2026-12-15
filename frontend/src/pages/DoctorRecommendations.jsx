import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  MapPin,
  Stethoscope,
  Search,
  Filter,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Activity,
  Heart,
  PhoneCall,
  RefreshCw,
  Info,
  SlidersHorizontal,
  Database,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import DemoBanner from '../components/DemoBanner'
import RiskBadge from '../components/RiskBadge'
import LoadingSpinner from '../components/LoadingSpinner'
import LocationSelector from '../components/LocationSelector'
import InteractiveDoctorMap from '../components/InteractiveDoctorMap'
import DoctorCard from '../components/DoctorCard'
import {
  SPECIALTIES,
  RADIUS_OPTIONS,
  EMERGENCY_SYMPTOMS,
  getRecommendedSpecialties,
  isElevatedRisk,
} from '../utils/doctorRecommendationUtils'
import { geocodeLocation, searchNearbyDoctors } from '../services/doctorService'

export default function DoctorRecommendations() {
  const {
    riskAssessments,
    doctorSearchIntent,
    patientLocation,
    setPatientLocation,
    backendConnected,
  } = useApp()
  const { t, td, trTerm, isHindi } = useLanguage()

  // Active risk context (connected to real ML predictions in AppContext)
  const [riskOverride, setRiskOverride] = useState(null)

  const activeDiabetesRisk =
    riskOverride?.diabetes !== undefined
      ? riskOverride.diabetes
      : riskAssessments?.diabetes?.level || doctorSearchIntent?.diabetesRisk || null

  const activeCvRisk =
    riskOverride?.cardiovascular !== undefined
      ? riskOverride.cardiovascular
      : riskAssessments?.cardiovascular?.level || doctorSearchIntent?.cvRisk || null

  const recommendation = useMemo(
    () =>
      getRecommendedSpecialties({
        diabetesRisk: activeDiabetesRisk,
        cvRisk: activeCvRisk,
      }),
    [activeDiabetesRisk, activeCvRisk]
  )

  // Provider mode: 'backend_google' (Live Backend) | 'osm_live' | 'demo'
  const [providerMode, setProviderMode] = useState(
    backendConnected ? 'backend_google' : 'demo'
  )
  const [permissionStatus, setPermissionStatus] = useState(
    patientLocation?.source === 'gps' ? 'granted' : patientLocation ? 'manual' : 'prompt'
  )
  const [radiusKm, setRadiusKm] = useState(10)
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState(null)

  // Doctors data state
  const [doctors, setDoctors] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [dataSourceLabel, setDataSourceLabel] = useState('Demo Sample Data')
  const [directoryWarning, setDirectoryWarning] = useState(null)
  const [selectedDoctorId, setSelectedDoctorId] = useState(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState(
    doctorSearchIntent?.selectedSpecialty || 'All Recommended'
  )
  const [maxDistanceFilter, setMaxDistanceFilter] = useState(10)
  const [minRatingFilter, setMinRatingFilter] = useState('any')
  const [facilityFilter, setFacilityFilter] = useState('All')
  const [availabilityFilter, setAvailabilityFilter] = useState('All')

  // Emergency triage check
  const [checkedSymptoms, setCheckedSymptoms] = useState([])
  const [showEmergencyPanel, setShowEmergencyPanel] = useState(false)
  const hasEmergencySymptoms = checkedSymptoms.length > 0

  // Sync specialty filter if navigated from prediction alert
  useEffect(() => {
    if (doctorSearchIntent?.selectedSpecialty) {
      setSpecialtyFilter(doctorSearchIntent.selectedSpecialty)
    }
  }, [doctorSearchIntent])

  // Sync distance filter with radius selection
  useEffect(() => {
    setMaxDistanceFilter(radiusKm)
  }, [radiusKm])

  // Fetch nearby doctors whenever patientLocation, radiusKm, providerMode, or recommended specialties change
  const runDoctorSearch = useCallback(async () => {
    if (!patientLocation) return
    setSearchLoading(true)
    setSearchError(null)
    setDirectoryWarning(null)

    try {
      const targetSpecialties =
        specialtyFilter === 'All Recommended'
          ? recommendation.specialties
          : specialtyFilter === 'All Specialties'
            ? SPECIALTIES
            : [specialtyFilter]

      const res = await searchNearbyDoctors({
        lat: patientLocation.lat,
        lng: patientLocation.lng,
        cityLabel: patientLocation.label,
        radiusKm,
        specialties: targetSpecialties,
        mode: providerMode,
      })

      setDoctors(res.doctors || [])
      setDataSourceLabel(res.source || 'Directory')
      setDirectoryWarning(res.warning || null)
      if (res.doctors?.length > 0) {
        setSelectedDoctorId(res.doctors[0].id)
      } else {
        setSelectedDoctorId(null)
      }
    } catch (err) {
      setSearchError(err.message || 'Unable to search nearby doctors.')
    } finally {
      setSearchLoading(false)
    }
  }, [patientLocation, radiusKm, providerMode, specialtyFilter, recommendation.specialties])

  useEffect(() => {
    if (patientLocation) {
      runDoctorSearch()
    }
  }, [patientLocation, radiusKm, providerMode, specialtyFilter, runDoctorSearch])

  // Handle GPS location after explicit patient consent
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser. Please enter your city or PIN code manually.')
      setPermissionStatus('denied')
      return
    }

    setLocationLoading(true)
    setLocationError(null)

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Current GPS Location',
          source: 'gps',
        }
        setPatientLocation(nextLoc)
        setPermissionStatus('granted')
        setLocationLoading(false)
      },
      (err) => {
        setPermissionStatus('denied')
        setLocationError(
          err.code === 1
            ? 'Location access was declined. You can enter your city and PIN code manually instead.'
            : 'Unable to determine your current location. Please enter your city or PIN code manually.'
        )
        setLocationLoading(false)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    )
  }

  // Handle manual city / PIN entry
  const handleManualLocationSubmit = async ({ city, pinCode }) => {
    setLocationLoading(true)
    setLocationError(null)
    try {
      const geo = await geocodeLocation({
        city,
        pinCode,
        mode: providerMode,
      })
      setPatientLocation({
        lat: geo.lat,
        lng: geo.lng,
        city,
        pinCode,
        label: geo.label,
        source: 'manual',
      })
      setPermissionStatus('manual')
      setLocationLoading(false)
      return true
    } catch (err) {
      setLocationError(err.message || 'Could not resolve entered location.')
      setLocationLoading(false)
      return false
    }
  }

  // Filter doctors client-side for responsive filtering
  const filteredDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const hay = `${doc.name} ${doc.specialty} ${doc.address}`.toLowerCase()
        if (!hay.includes(q)) return false
      }

      if (
        specialtyFilter !== 'All Recommended' &&
        specialtyFilter !== 'All Specialties'
      ) {
        const matchesPrimary = doc.specialty === specialtyFilter
        const matchesSecondary = doc.secondarySpecialties?.includes(specialtyFilter)
        if (!matchesPrimary && !matchesSecondary) return false
      }

      if (doc.distanceKm != null && doc.distanceKm > maxDistanceFilter) {
        return false
      }

      if (minRatingFilter !== 'any') {
        const minR = parseFloat(minRatingFilter)
        if (doc.rating == null || doc.rating < minR) return false
      }

      if (facilityFilter !== 'All' && doc.facilityType !== facilityFilter) {
        return false
      }

      if (availabilityFilter === 'open_verified') {
        if (doc.openNow !== true) return false
      }

      return true
    })
  }, [
    doctors,
    searchQuery,
    specialtyFilter,
    maxDistanceFilter,
    minRatingFilter,
    facilityFilter,
    availabilityFilter,
  ])

  const toggleSymptom = (id) => {
    setCheckedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  return (
    <div className="space-y-6 pb-10 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2.5">
            <span className="w-1 h-7 bg-teal-500 rounded-full" />
            {t('doctors.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1 ml-3">
            {t('doctors.subtitle')}
          </p>
        </div>

        {/* Directory Provider Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 px-2 flex items-center gap-1">
            <Database className="w-3.5 h-3.5 text-teal-600" />
            {isHindi ? 'स्रोत:' : 'Directory:'}
          </span>
          {[
            { id: 'backend_google', label: isHindi ? 'लाइव बैकएंड डायरेक्टरी' : 'Live Backend Directory' },
            { id: 'osm_live', label: isHindi ? 'डायरेक्ट OpenStreetMap' : 'Direct OpenStreetMap' },
            { id: 'demo', label: isHindi ? 'डेमो नमूना' : 'Demo Sample' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setProviderMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                providerMode === m.id
                  ? 'bg-[#1e3a5f] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Demo Banner when in demo mode or fallback */}
      {(providerMode === 'demo' || dataSourceLabel.includes('Demo')) && (
        <DemoBanner message={isHindi
          ? 'ये परिणाम डेमो उदाहरण हैं। वास्तविक नज़दीकी क्लीनिक देखने के लिए Direct OpenStreetMap चुनें या बैकएंड में Google Places API सेट करें।'
          : "Directory results are clearly labelled Demo Sample entries. Switch to 'Live OpenStreetMap' for real nearby clinics or configure GOOGLE_PLACES_API_KEY in the backend .env file for Google Places."}
        />
      )}

      {/* Privacy & Clinical Safety Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-blue-50/70 border border-blue-200 p-4 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#1e3a5f] flex-shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 leading-relaxed">
            <p className="font-bold text-[#1e3a5f]">{isHindi ? 'मरीज गोपनीयता सुरक्षा' : 'Patient Privacy Protection'}</p>
            <p className="mt-0.5">
              {isHindi
                ? 'आपके स्वास्थ्य रिकॉर्ड, शुगर/BP मान और ML आकलन बाहरी डॉक्टर डायरेक्टरी को कभी नहीं भेजे जाते। केवल आपके द्वारा अनुमत लोकेशन व विशेषज्ञता श्रेणी का उपयोग होता है।'
                : 'Patient health records, glucose/BP readings, and ML prediction details are never transmitted to external doctor directories. Only your permitted search coordinates and specialty category are used.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-100 border border-slate-200 p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-slate-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 leading-relaxed">
            <p className="font-bold text-slate-800">{isHindi ? 'चिकित्सा अस्वीकरण' : 'Medical Disclaimer'}</p>
            <p className="mt-0.5">
              {isHindi
                ? 'MediPredict AI केवल प्रारंभिक स्क्रीनिंग सहायता प्रदान करता है — यह अंतिम चिकित्सा निदान नहीं है। उच्च या मध्यम जोखिम के लिए योग्य चिकित्सक से परामर्श आवश्यक है।'
                : 'MediPredict AI provides clinical decision support risk screening — not a confirmed diagnosis. High or moderate risk predictions require formal evaluation by a qualified physician.'}
            </p>
          </div>
        </div>
      </div>

      {/* Emergency Symptom Triage Bar */}
      <div className="rounded-2xl bg-white border border-red-200 shadow-card overflow-hidden">
        <div className="px-5 py-3.5 bg-red-50/80 border-b border-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-red-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-red-900">
                {isHindi ? 'आपातकालीन लक्षण जांच' : 'Emergency Symptom Check'}
              </p>
              <p className="text-xs text-red-700">
                {isHindi
                  ? 'सामान्य ओपीडी अपॉइंटमेंट लेने से पहले सुनिश्चित करें कि कोई गंभीर आपातकालीन लक्षण नहीं हैं।'
                  : 'Before scheduling an outpatient visit, confirm the patient has no acute emergency warning signs.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowEmergencyPanel((v) => !v)}
            className="px-3.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-100 text-xs font-semibold transition-colors self-start sm:self-auto"
          >
            {showEmergencyPanel ? (isHindi ? 'लक्षण जांच छुपाएं' : 'Hide Symptom Check') : (isHindi ? 'गंभीर लक्षण जांचें' : 'Check Urgent Symptoms')}
          </button>
        </div>

        {showEmergencyPanel && (
          <div className="p-5 space-y-2.5 bg-white">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
              {isHindi ? 'यदि वर्तमान में इनमें से कोई लक्षण है तो चुनें:' : 'Select any symptoms currently present:'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {EMERGENCY_SYMPTOMS.map((sym) => {
                const checked = checkedSymptoms.includes(sym.id)
                return (
                  <label
                    key={sym.id}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-red-50 border-red-300 text-red-900 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSymptom(sym.id)}
                      className="mt-0.5 rounded text-red-600 focus:ring-red-500"
                    />
                    <span>{td(sym.label)}</span>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        {hasEmergencySymptoms && (
          <div className="p-5 bg-red-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-7 h-7 text-amber-200 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-extrabold">
                  {isHindi ? 'तुरंत आपातकालीन चिकित्सा सहायता लें' : 'SEEK EMERGENCY MEDICAL SERVICES IMMEDIATELY'}
                </h3>
                <p className="text-xs text-red-100 mt-1 leading-relaxed">
                  {isHindi
                    ? 'दर्ज लक्षण गंभीर हृदय या चयापचय आपातकाल का संकेत हो सकते हैं। सामान्य अपॉइंटमेंट का इंतज़ार न करें — तुरंत 112 / 108 पर कॉल करें या नज़दीकी इमरजेंसी विभाग जाएं।'
                    : 'Reported symptoms may indicate an acute cardiac or metabolic emergency. Do NOT wait for a routine outpatient appointment. Call emergency medical services (112 / 108 / 911) or go to the nearest Emergency Department immediately.'}
                </p>
              </div>
            </div>
            <a
              href="tel:112"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-red-700 font-extrabold text-sm shadow-lg hover:bg-red-50 flex-shrink-0"
            >
              <PhoneCall className="w-4 h-4" />
              {isHindi ? 'आपातकाल कॉल (112)' : 'Call Emergency (112)'}
            </a>
          </div>
        )}
      </div>

      {/* Risk-Based Recommendation Context Card */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-[#1e3a5f] flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-teal-600" />
              {isHindi ? 'जोखिम आधारित विशेषज्ञ मिलान' : 'Risk-Based Specialist Matching'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isHindi ? 'आपके मधुमेह और हृदय रोग जोखिम आकलन से स्वतः जुड़ा हुआ' : 'Automatically linked to Diabetes and Cardiovascular risk assessments'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/app/predict/diabetes"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-semibold border border-teal-200 transition-colors"
            >
              <Activity className="w-3.5 h-3.5" />
              {t('nav.diabetesPrediction')}
            </Link>
            <Link
              to="/app/predict/cardiovascular"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold border border-rose-200 transition-colors"
            >
              <Heart className="w-3.5 h-3.5" />
              {t('nav.cardiovascularRisk')}
            </Link>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
          {/* Active Risk Badges */}
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[140px] rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">{t('patientDash.diabetesRisk')}</p>
              <div className="mt-1.5">
                {activeDiabetesRisk ? (
                  <RiskBadge level={activeDiabetesRisk} />
                ) : (
                  <span className="text-xs text-slate-400 font-medium">{isHindi ? 'आकलन नहीं हुआ' : 'Not Assessed'}</span>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-[140px] rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">{t('patientDash.cardioRisk')}</p>
              <div className="mt-1.5">
                {activeCvRisk ? (
                  <RiskBadge level={activeCvRisk} />
                ) : (
                  <span className="text-xs text-slate-400 font-medium">{isHindi ? 'आकलन नहीं हुआ' : 'Not Assessed'}</span>
                )}
              </div>
            </div>
          </div>

          {/* Recommended Specialties Summary */}
          <div className="lg:col-span-2 rounded-xl bg-teal-50/50 border border-teal-200/80 p-3.5">
            <p className="text-xs text-slate-700 leading-relaxed">{td(recommendation.summary)}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#1e3a5f]">{isHindi ? 'सुझाए गए विशेषज्ञ:' : 'Recommended Specialists:'}</span>
              {recommendation.specialties.map((s) => (
                <span
                  key={s}
                  className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#1e3a5f] text-white"
                >
                  {trTerm(s)}
                </span>
              ))}
            </div>

            {/* Optional quick risk scenario switcher when no prediction has been run yet */}
            {!riskAssessments?.diabetes && !riskAssessments?.cardiovascular && (
              <div className="mt-3 pt-2.5 border-t border-teal-200/60 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">{isHindi ? 'जोखिम परिदृश्य पूर्वदृश्य:' : 'Preview by risk scenario:'}</span>
                {[
                  { label: isHindi ? 'मधुमेह उच्च जोखिम' : 'Diabetes Elevated', d: 'High', c: 'Low' },
                  { label: isHindi ? 'हृदय उच्च जोखिम' : 'Cardiac Elevated', d: 'Low', c: 'High' },
                  { label: isHindi ? 'दोनों उच्च जोखिम' : 'Both Elevated', d: 'High', c: 'Moderate' },
                  { label: isHindi ? 'रीसेट करें' : 'Reset', d: undefined, c: undefined },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setRiskOverride(
                        preset.d === undefined
                          ? null
                          : { diabetes: preset.d, cardiovascular: preset.c }
                      )
                    }
                    className="px-2.5 py-1 rounded-md bg-white border border-teal-200 text-teal-800 hover:bg-teal-100 font-medium transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Patient Location Selector */}
      <LocationSelector
        location={patientLocation}
        radiusKm={radiusKm}
        onRadiusChange={setRadiusKm}
        onUseCurrentLocation={handleUseCurrentLocation}
        onManualLocationSubmit={handleManualLocationSubmit}
        permissionStatus={permissionStatus}
        loading={locationLoading}
        error={locationError}
      />

      {/* Filters & Search Bar */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-teal-600" />
            {isHindi ? 'नज़दीकी विशेषज्ञ फ़िल्टर व खोज' : 'Filter & Refine Nearby Specialists'}
          </h2>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              {isHindi ? 'दिखाए जा रहे परिणाम:' : 'Showing'} <strong className="text-[#1e3a5f]">{filteredDoctors.length}</strong> {!isHindi ? 'result(s)' : ''}
            </span>
            {patientLocation && (
              <button
                type="button"
                onClick={runDoctorSearch}
                disabled={searchLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium"
              >
                <RefreshCw className={`w-3 h-3 ${searchLoading ? 'animate-spin' : ''}`} />
                {t('common.refresh')}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Search text */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isHindi ? 'क्लीनिक या डॉक्टर खोजें...' : 'Search clinic or doctor...'}
              className="medical-input pl-9"
            />
          </div>

          {/* Specialty filter */}
          <div>
            <select
              value={specialtyFilter}
              onChange={(e) => setSpecialtyFilter(e.target.value)}
              aria-label={t('doctors.specialtyFilter')}
              className="medical-select"
            >
              <option value="All Recommended">{isHindi ? 'सभी अनुशंसित विशेषज्ञ' : 'All Recommended'}</option>
              <option value="All Specialties">{isHindi ? 'सभी विशेषज्ञताएं' : 'All Specialties'}</option>
              {SPECIALTIES.map((s) => (
                <option key={s} value={s}>
                  {trTerm(s)}
                </option>
              ))}
            </select>
          </div>

          {/* Distance filter */}
          <div>
            <select
              value={maxDistanceFilter}
              onChange={(e) => setMaxDistanceFilter(Number(e.target.value))}
              aria-label={t('doctors.distanceFilter')}
              className="medical-select"
            >
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={km}>
                  {isHindi ? `${km} किमी के भीतर` : `Within ${km} km`}
                </option>
              ))}
            </select>
          </div>

          {/* Rating filter */}
          <div>
            <select
              value={minRatingFilter}
              onChange={(e) => setMinRatingFilter(e.target.value)}
              aria-label="Filter by minimum rating"
              className="medical-select"
            >
              <option value="any">{isHindi ? 'कोई भी रेटिंग' : 'Any Rating'}</option>
              <option value="3.5">{isHindi ? '3.5★ व अधिक' : '3.5★ & above'}</option>
              <option value="4.0">{isHindi ? '4.0★ व अधिक' : '4.0★ & above'}</option>
              <option value="4.5">{isHindi ? '4.5★ व अधिक' : '4.5★ & above'}</option>
            </select>
          </div>

          {/* Facility Type & Availability */}
          <div className="flex gap-2">
            <select
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              aria-label="Filter by facility type"
              className="medical-select"
            >
              <option value="All">{isHindi ? 'सभी सुविधाएं' : 'All Facilities'}</option>
              <option value="Hospital">{trTerm('Hospital')}</option>
              <option value="Private Clinic">{trTerm('Private Clinic')}</option>
            </select>
          </div>
        </div>

        {/* Availability Toggle Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-500 font-medium">{isHindi ? 'उपलब्धता:' : 'Availability:'}</span>
            {[
              { id: 'All', label: isHindi ? 'सभी सूचियां' : 'All Listings' },
              { id: 'open_verified', label: isHindi ? 'अभी खुला (सत्यापित)' : 'Open Now (Verified Only)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAvailabilityFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  availabilityFilter === opt.id
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-slate-400">
            {isHindi ? 'सक्रिय स्रोत:' : 'Active Source:'} <strong className="text-slate-600">{td(dataSourceLabel)}</strong>
          </span>
        </div>
      </div>

      {/* Warning or Error Banners */}
      {directoryWarning && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{td(directoryWarning)}</span>
        </div>
      )}

      {searchError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{td(searchError)}</span>
        </div>
      )}

      {/* Main Split View: Map + Doctor Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Map */}
        <div className="xl:col-span-6 xl:sticky xl:top-4">
          <InteractiveDoctorMap
            location={patientLocation}
            radiusKm={radiusKm}
            doctors={filteredDoctors}
            selectedDoctorId={selectedDoctorId}
            onSelectDoctor={(doc) => setSelectedDoctorId(doc.id)}
          />
        </div>

        {/* Right: Doctor Recommendation Cards */}
        <div className="xl:col-span-6 space-y-4">
          {!patientLocation && (
            <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-10 text-center">
              <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-[#1e3a5f]">
                {isHindi ? 'नज़दीकी विशेषज्ञ खोजने के लिए अपना स्थान चुनें' : 'Set Your Location to Find Nearby Specialists'}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                {isHindi
                  ? `नज़दीकी क्लीनिक और विशेषज्ञ डॉक्टर खोजने के लिए ऊपर "${t('doctors.useGps')}" दबाएं या शहर और पिन कोड दर्ज करें।`
                  : <>Click <strong>Use My Current Location</strong> (with your permission) or enter a City and PIN code above to search for nearby{' '}
                    {isElevatedRisk(activeDiabetesRisk) || isElevatedRisk(activeCvRisk)
                      ? recommendation.specialties.join(', ')
                      : 'clinics and hospitals'}.</>}
              </p>
            </div>
          )}

          {patientLocation && searchLoading && (
            <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-8">
              <LoadingSpinner message={isHindi ? 'नज़दीकी क्लीनिक और विशेषज्ञ खोजे जा रहे हैं...' : 'Searching nearby clinics and specialists...'} />
            </div>
          )}

          {patientLocation && !searchLoading && filteredDoctors.length === 0 && (
            <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-10 text-center">
              <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">{isHindi ? 'कोई मेल खाने वाला डॉक्टर नहीं मिला' : 'No Matching Providers Found'}</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {isHindi ? 'खोज दायरा बढ़ाकर 20 या 50 किमी करें या फ़िल्टर रीसेट करें।' : 'Try expanding your search radius to 20 km or 50 km, clearing rating/availability filters, or selecting “All Specialties”.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setSpecialtyFilter('All Specialties')
                  setMinRatingFilter('any')
                  setFacilityFilter('All')
                  setAvailabilityFilter('All')
                  setRadiusKm(50)
                }}
                className="mt-4 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-xs font-semibold hover:bg-teal-700 transition-colors"
              >
                {isHindi ? 'फ़िल्टर रीसेट कर दायरा 50 किमी करें' : 'Reset Filters & Expand to 50 km'}
              </button>
            </div>
          )}

          {patientLocation &&
            !searchLoading &&
            filteredDoctors.map((doc) => (
              <DoctorCard
                key={doc.id}
                doctor={doc}
                patientLocation={patientLocation}
                isSelected={doc.id === selectedDoctorId}
                onSelect={(d) => setSelectedDoctorId(d.id)}
              />
            ))}
        </div>
      </div>
    </div>
  )
}
