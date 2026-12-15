import React, { useState } from 'react'
import {
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  Edit3,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react'
import { RADIUS_OPTIONS } from '../utils/doctorRecommendationUtils'
import { useLanguage } from '../context/LanguageContext'

export default function LocationSelector({
  location,
  radiusKm,
  onRadiusChange,
  onUseCurrentLocation,
  onManualLocationSubmit,
  permissionStatus,
  loading,
  error,
}) {
  const { t, td, isHindi } = useLanguage()
  const [city, setCity] = useState(location?.city || '')
  const [pinCode, setPinCode] = useState(location?.pinCode || '')
  const [isEditing, setIsEditing] = useState(!location)
  const [showConsentModal, setShowConsentModal] = useState(false)

  const handleRequestGpsClick = () => {
    setShowConsentModal(true)
  }

  const handleConfirmConsent = () => {
    setShowConsentModal(false)
    onUseCurrentLocation()
    setIsEditing(false)
  }

  const handleManualSubmit = async (e) => {
    e.preventDefault()
    if (!city.trim() && !pinCode.trim()) return
    const ok = await onManualLocationSubmit({ city: city.trim(), pinCode: pinCode.trim() })
    if (ok) {
      setIsEditing(false)
    }
  }

  const permissionBadge = {
    granted: { label: isHindi ? 'GPS अनुमति दी गई' : 'GPS Permission Granted', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    denied: { label: isHindi ? 'GPS अनुमति अस्वीकृत' : 'GPS Permission Denied', cls: 'bg-red-50 text-red-700 border-red-200' },
    manual: { label: isHindi ? 'मैनुअल शहर / पिन कोड' : 'Manual City / PIN', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    prompt: { label: isHindi ? 'स्थान अभी साझा नहीं किया' : 'Location Not Shared Yet', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  }[permissionStatus || 'prompt']

  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 p-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1e3a5f]">{t('doctors.locationSection')}</h2>
            <p className="text-xs text-slate-500">
              {isHindi ? 'आपकी स्पष्ट अनुमति के बिना आपका स्थान कभी एक्सेस नहीं किया जाता' : 'Location is only accessed with your explicit permission'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${permissionBadge.cls}`}>
            <ShieldCheck className="w-3.5 h-3.5" />
            {permissionBadge.label}
          </span>
          {location && !isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {isHindi ? 'स्थान बदलें' : 'Change Location'}
            </button>
          )}
        </div>
      </div>

      {/* Active location summary when not editing */}
      {location && !isEditing && (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-teal-600 flex-shrink-0" />
            <div className="text-sm">
              <span className="font-semibold text-slate-800">{location.label}</span>
              <span className="text-xs text-slate-500 ml-2">
                ({location.lat.toFixed(4)}, {location.lng.toFixed(4)})
              </span>
            </div>
          </div>

          {/* Search radius selector */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              {t('doctors.radiusLabel')}:
            </span>
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => onRadiusChange(km)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  radiusKm === km
                    ? 'bg-[#1e3a5f] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Location Input / Editor */}
      {(isEditing || !location) && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-col lg:flex-row gap-4 items-stretch">
            {/* Use Current Location Button */}
            <div className="lg:w-64 flex flex-col justify-between p-4 rounded-xl bg-gradient-to-br from-[#1e3a5f] to-teal-700 text-white">
              <div>
                <p className="text-xs uppercase tracking-wider text-teal-200 font-semibold">
                  {isHindi ? 'GPS लोकेशन' : 'GPS Location'}
                </p>
                <p className="text-xs text-white/80 mt-1 leading-relaxed">
                  {isHindi ? 'अनुमति देकर एक क्लिक में अपने नज़दीकी क्लीनिक और अस्पताल खोजें।' : 'Find clinics near your device with one click after granting browser permission.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRequestGpsClick}
                disabled={loading}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white text-[#1e3a5f] hover:bg-teal-50 font-semibold text-sm shadow transition-colors disabled:opacity-60"
              >
                <Navigation className="w-4 h-4 text-teal-600" />
                {t('doctors.useGps')}
              </button>
            </div>

            {/* Manual City & PIN Form */}
            <form
              onSubmit={handleManualSubmit}
              className="flex-1 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  {isHindi ? 'या शहर व पिन कोड मैनुअल रूप से दर्ज करें' : 'Or Enter City & PIN Code Manually'}
                </p>
                {location && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    {t('common.cancel')}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="medical-label">{isHindi ? 'शहर / कस्बा' : 'City / Town'}</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={isHindi ? 'जैसे: New Delhi, Mumbai, Bengaluru' : 'e.g., New Delhi, Mumbai, Bengaluru'}
                    className="medical-input"
                  />
                </div>
                <div>
                  <label className="medical-label">{isHindi ? 'पिन कोड (PIN Code)' : 'PIN / Postal Code'}</label>
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder={isHindi ? 'जैसे: 110001' : 'e.g., 110001'}
                    className="medical-input"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                {/* Radius pills */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-semibold text-slate-500 mr-1">{t('doctors.radiusLabel')}:</span>
                  {RADIUS_OPTIONS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => onRadiusChange(km)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                        radiusKm === km
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {km} km
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading || (!city.trim() && !pinCode.trim())}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#1e3a5f] hover:bg-[#152949] text-white text-sm font-semibold disabled:opacity-50 transition-colors"
                >
                  <Search className="w-4 h-4" />
                  {t('doctors.searchLocBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{td(error)}</span>
        </div>
      )}

      {/* Explicit Location Permission Consent Modal */}
      {showConsentModal && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-fade-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1e3a5f]">
                    {isHindi ? 'लोकेशन अनुमति अनुरोध' : 'Location Permission Request'}
                  </h3>
                  <p className="text-xs text-slate-500">{isHindi ? 'मरीज गोपनीयता सुरक्षा' : 'Patient Privacy Protection'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowConsentModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-sm text-slate-600 leading-relaxed">
              <p>
                {isHindi
                  ? `MediPredict AI केवल आपके चुने गए दायरे (${radiusKm} km) के भीतर नज़दीकी क्लीनिक और अस्पताल खोजने के लिए आपके डिवाइस के अनुमानित स्थान की अनुमति चाहता है।`
                  : `MediPredict AI requests permission to read your device's approximate location solely to search for nearby clinics and hospitals within your selected radius (${radiusKm} km).`}
              </p>
              <div className="rounded-xl bg-blue-50 border border-blue-100 p-3 text-xs text-blue-900 space-y-1">
                <p className="font-semibold">{isHindi ? 'गोपनीयता आश्वासन:' : 'Privacy Guarantee:'}</p>
                <p>• {isHindi ? 'आपके स्वास्थ्य रिकॉर्ड और जोखिम आकलन बाहरी डॉक्टर डायरेक्टरी के साथ कभी साझा नहीं किए जाते।' : 'Your prediction results and patient health records are NEVER shared with third-party doctor directories.'}</p>
                <p>• {isHindi ? 'केवल खोज निर्देशांक और विशेषज्ञता श्रेणी का उपयोग किया जाता है।' : 'Only search coordinates and specialty category are used.'}</p>
                <p>• {isHindi ? 'आप इसे अस्वीकार करके मैनुअल रूप से शहर या पिन कोड दर्ज कर सकते हैं।' : 'You may decline and enter a city or PIN code manually instead.'}</p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConsentModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-sm font-medium"
              >
                {isHindi ? 'मैनुअल प्रविष्टि चुनें' : 'Use Manual Entry'}
              </button>
              <button
                type="button"
                onClick={handleConfirmConsent}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm"
              >
                {isHindi ? 'लोकेशन अनुमति दें' : 'Allow Location Access'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
