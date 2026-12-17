import React from 'react'
import {
  MapPin,
  Phone,
  Star,
  Clock,
  Navigation,
  CalendarCheck,
  Building2,
  Stethoscope,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { buildDirectionsUrl } from '../utils/doctorRecommendationUtils'
import { useLanguage } from '../context/LanguageContext'

export default function DoctorCard({
  doctor,
  patientLocation,
  isSelected,
  onSelect,
}) {
  const { t, trTerm, isHindi } = useLanguage()
  const directionsUrl = buildDirectionsUrl(doctor, patientLocation)
  const hasPhone = Boolean(doctor.phone)
  const hasVerifiedBooking = Boolean(doctor.verifiedBookingUrl)

  return (
    <div
      onClick={() => onSelect?.(doctor)}
      className={`rounded-3xl bg-white/85 backdrop-blur-xl border transition-all duration-200 p-5 cursor-pointer ${
        isSelected
          ? 'border-[#1557A6] ring-2 ring-[#35B9D8]/35 shadow-hover'
          : 'border-white shadow-glass hover:shadow-hover hover:border-[#D8EBFF]'
      }`}
    >
      {/* Top row: Specialty + Source/Verification status + Distance */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#103B70] text-white">
            <Stethoscope className="w-3 h-3 text-[#35B9D8]" />
            {trTerm(doctor.specialty)}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EAF4FF] text-[#18324D] border border-[#D8EBFF]">
            <Building2 className="w-3 h-3 text-[#1557A6]" />
            {trTerm(doctor.facilityType)}
          </span>
        </div>

        {doctor.distanceKm != null && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#35B9D8]/15 text-[#103B70] border border-[#35B9D8]/35">
            {t('doctors.distanceKm', { km: doctor.distanceKm })}
          </span>
        )}
      </div>

      {/* Name & Source notice */}
      <h3 className="text-base font-bold text-[#103B70] leading-snug">{doctor.name}</h3>

      {/* Secondary specialties if hospital/multispecialty */}
      {doctor.secondarySpecialties?.length > 0 && (
        <p className="text-xs text-slate-500 mt-0.5">
          {isHindi ? 'अन्य संबंधित विशेषज्ञताएं:' : 'Also relevant for:'} {doctor.secondarySpecialties.map(s => trTerm(s)).join(', ')}
        </p>
      )}

      {/* Honest Verification / Demo Badge */}
      <div className="mt-2">
        {doctor.isDemoSample ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
            <ShieldAlert className="w-3 h-3" />
            {isHindi ? 'डेमो उदाहरण — लाइव डायरेक्टरी डेटा नहीं' : 'Sample Demo Entry — Not live directory data'}
          </span>
        ) : doctor.isMedicallyVerified ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="w-3 h-3" />
            {t('doctors.verifiedBadge')}: {doctor.source}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-50 text-slate-600 border border-slate-200">
            {t('doctors.directoryBadge')}: {doctor.source}
          </span>
        )}
      </div>

      {/* Details Grid */}
      <div className="mt-3.5 space-y-2 text-xs text-slate-600">
        {/* Address */}
        <div className="flex items-start gap-2">
          <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
          <span>{doctor.address}</span>
        </div>

        {/* Rating — only rendered when available */}
        {doctor.rating != null && (
          <div className="flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 flex-shrink-0" />
            <span className="font-semibold text-slate-800">{doctor.rating}</span>
            {doctor.reviewCount != null && (
              <span className="text-slate-400">({doctor.reviewCount} {isHindi ? 'समीक्षाएं' : 'reviews'})</span>
            )}
          </div>
        )}

        {/* Opening hours — only rendered when available */}
        {doctor.openingHours && (
          <div className="flex items-start gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
            <span>
              {doctor.openingHours}
              {doctor.openNow === true && (
                <span className="ml-2 font-semibold text-emerald-600">· {isHindi ? 'अभी खुला है' : 'Open Now'}</span>
              )}
              {doctor.openNow === false && (
                <span className="ml-2 font-semibold text-red-600">· {isHindi ? 'अभी बंद है' : 'Closed Now'}</span>
              )}
            </span>
          </div>
        )}

        {/* Phone — rendered when available or shows transparent placeholder note */}
        <div className="flex items-center gap-2">
          <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          {hasPhone ? (
            <span className="font-medium text-slate-700">{doctor.phone}</span>
          ) : (
            <span className="text-slate-400 italic">
              {doctor.phoneDisplay || (isHindi ? 'डायरेक्टरी में फ़ोन नंबर उपलब्ध नहीं है' : 'Contact number not listed in directory')}
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div
        className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {hasPhone ? (
          <a
            href={`tel:${doctor.phone}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1557A6] hover:bg-[#103B70] text-white text-xs font-semibold transition-colors"
          >
            <Phone className="w-3.5 h-3.5" />
            {t('doctors.callNow')}
          </a>
        ) : (
          <button
            type="button"
            disabled
            title={isHindi ? 'फ़ोन नंबर उपलब्ध नहीं है' : 'Contact number unavailable for this entry'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAF4FF] text-[#71849A] text-xs font-semibold cursor-not-allowed"
          >
            <Phone className="w-3.5 h-3.5" />
            {isHindi ? 'कॉल अनुपलब्ध' : 'Call Unavailable'}
          </button>
        )}

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#103B70] hover:bg-[#1557A6] text-white text-xs font-semibold transition-colors"
        >
          <Navigation className="w-3.5 h-3.5" />
          {t('doctors.directions')}
        </a>

        {/* Book Appointment ONLY shown when a verified booking/website link exists */}
        {hasVerifiedBooking && (
          <a
            href={doctor.verifiedBookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#35B9D8]/50 bg-[#EAF4FF]/60 text-[#1557A6] hover:bg-[#D8EBFF] text-xs font-semibold transition-colors"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            {t('doctors.bookVisit')}
          </a>
        )}
      </div>
    </div>
  )
}
