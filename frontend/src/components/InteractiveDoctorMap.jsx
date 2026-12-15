import React, { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, ExternalLink, Navigation, AlertCircle } from 'lucide-react'
import { buildDirectionsUrl } from '../utils/doctorRecommendationUtils'
import { useLanguage } from '../context/LanguageContext'

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Interactive Leaflet Map displaying:
 * - Patient's selected location marker + search radius ring
 * - Nearby recommended clinics & hospitals as interactive pins
 * - Selecting a marker opens its details popup & highlights the card
 */
export default function InteractiveDoctorMap({
  location,
  radiusKm = 10,
  doctors = [],
  selectedDoctorId,
  onSelectDoctor,
}) {
  const { isHindi, trTerm, t } = useLanguage()
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const layerGroupRef = useRef(null)
  const markersByIdRef = useRef({})
  const [tileError, setTileError] = useState(false)

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const initialLat = location?.lat ?? 28.6139
    const initialLng = location?.lng ?? 77.2090

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 12,
      zoomControl: true,
    })

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    })

    tileLayer.on('tileerror', () => {
      setTileError(true)
    })
    tileLayer.on('load', () => {
      setTileError(false)
    })

    tileLayer.addTo(map)
    const layerGroup = L.layerGroup().addTo(map)

    mapInstanceRef.current = map
    layerGroupRef.current = layerGroup

    return () => {
      map.remove()
      mapInstanceRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  // Update markers & radius circle whenever location, radiusKm, or doctors change
  useEffect(() => {
    const map = mapInstanceRef.current
    const layerGroup = layerGroupRef.current
    if (!map || !layerGroup) return

    layerGroup.clearLayers()
    markersByIdRef.current = {}

    if (!location) return

    // Patient Location Marker
    const patientIcon = L.divIcon({
      className: 'medipredict-patient-pin',
      html: `
        <div style="
          width:20px;height:20px;border-radius:9999px;
          background:#0d9488;border:3px solid #ffffff;
          box-shadow:0 0 0 4px rgba(13,148,136,0.28), 0 2px 6px rgba(0,0,0,0.3);
        "></div>
      `,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    })

    const patientMarker = L.marker([location.lat, location.lng], { icon: patientIcon })
      .bindPopup(
        `<div style="font-family:Inter,sans-serif;min-width:160px;">
          <strong style="color:#1e3a5f;">Selected Patient Location</strong><br/>
          <span style="font-size:12px;color:#475569;">${escapeHtml(location.label)}</span>
        </div>`
      )
      .addTo(layerGroup)

    // Search Radius Circle
    const circle = L.circle([location.lat, location.lng], {
      radius: radiusKm * 1000,
      color: '#0d9488',
      fillColor: '#0d9488',
      fillOpacity: 0.06,
      weight: 1.5,
      dashArray: '6 4',
    }).addTo(layerGroup)

    // Doctor / Facility Markers
    doctors.forEach((doc) => {
      if (doc.lat == null || doc.lng == null) return

      const isSelected = doc.id === selectedDoctorId
      const color =
        doc.specialty === 'Cardiologist'
          ? '#dc2626'
          : doc.specialty === 'Diabetologist' || doc.specialty === 'Endocrinologist'
            ? '#1e3a5f'
            : '#0284c7'

      const icon = L.divIcon({
        className: 'medipredict-doctor-pin',
        html: `
          <div style="
            width:${isSelected ? 34 : 28}px;
            height:${isSelected ? 34 : 28}px;
            border-radius:9999px;
            background:${color};
            color:#ffffff;
            border:3px solid ${isSelected ? '#fbbf24' : '#ffffff'};
            display:flex;align-items:center;justify-content:center;
            font-size:12px;font-weight:700;
            box-shadow:0 3px 10px rgba(0,0,0,0.28);
            transform:${isSelected ? 'scale(1.1)' : 'scale(1)'};
          ">+</div>
        `,
        iconSize: [isSelected ? 34 : 28, isSelected ? 34 : 28],
        iconAnchor: [isSelected ? 17 : 14, isSelected ? 17 : 14],
      })

      const directionsUrl = buildDirectionsUrl(doc, location)
      const popupHtml = `
        <div style="font-family:Inter,sans-serif;min-width:210px;max-width:250px;">
          <div style="font-weight:700;color:#1e3a5f;font-size:13px;margin-bottom:2px;">
            ${escapeHtml(doc.name)}
          </div>
          <div style="font-size:11px;font-weight:600;color:#0d9488;margin-bottom:4px;">
            ${escapeHtml(doc.specialty)} · ${escapeHtml(doc.facilityType)}
          </div>
          <div style="font-size:11px;color:#475569;margin-bottom:6px;">
            ${escapeHtml(doc.address)}
          </div>
          ${doc.distanceKm != null ? `<div style="font-size:11px;color:#1e3a5f;font-weight:600;margin-bottom:6px;">Distance: ${doc.distanceKm} km</div>` : ''}
          <a href="${escapeHtml(directionsUrl)}" target="_blank" rel="noopener noreferrer"
             style="display:inline-block;padding:5px 10px;background:#1e3a5f;color:#fff;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;">
            Get Directions ↗
          </a>
        </div>
      `

      const marker = L.marker([doc.lat, doc.lng], { icon })
        .bindPopup(popupHtml)
        .on('click', () => {
          onSelectDoctor?.(doc)
        })
        .addTo(layerGroup)

      markersByIdRef.current[doc.id] = marker
    })

    // Fit map view cleanly
    if (doctors.length > 0) {
      const bounds = circle.getBounds()
      map.fitBounds(bounds, { padding: [20, 20], maxZoom: 13 })
    } else {
      map.setView([location.lat, location.lng], radiusKm <= 5 ? 13 : radiusKm <= 10 ? 12 : 11)
      patientMarker.openPopup()
    }
  }, [location, radiusKm, doctors, selectedDoctorId, onSelectDoctor])

  // Open popup when selectedDoctorId changes from card click
  useEffect(() => {
    if (!selectedDoctorId || !mapInstanceRef.current) return
    const marker = markersByIdRef.current[selectedDoctorId]
    if (marker) {
      mapInstanceRef.current.panTo(marker.getLatLng(), { animate: true })
      marker.openPopup()
    }
  }, [selectedDoctorId])

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId)

  return (
    <div className="bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden flex flex-col">
      {/* Map Header */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-bold text-[#1e3a5f]">{isHindi ? 'इंटरैक्टिव क्लिनिक मानचित्र' : 'Interactive Clinic Map'}</h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" /> {isHindi ? 'आप' : 'You'}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1e3a5f] inline-block" /> {isHindi ? 'मधुमेह/एंडोक्राइन' : 'Diabetes/Endocrine'}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> {isHindi ? 'हृदय रोग' : 'Cardiology'}
          </span>
        </div>
      </div>

      {/* Tile warning */}
      {tileError && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{isHindi ? 'मानचित्र टाइल्स लोड नहीं हो सकीं। लोकेशन मार्कर अभी भी सक्रिय हैं।' : 'Map tiles could not load (offline or restricted network). Location markers remain active.'}</span>
        </div>
      )}

      {/* Map Canvas */}
      <div className="relative w-full h-[380px] lg:h-[460px] bg-slate-100">
        {!location ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <Navigation className="w-10 h-10 text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">{isHindi ? 'मानचित्र देखने के लिए स्थान चुनें' : 'Select a Location to View Map'}</p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              {isHindi ? 'नज़दीकी क्लीनिक और अस्पताल देखने के लिए ऊपर लोकेशन अनुमति दें या शहर/पिन कोड दर्ज करें।' : 'Grant location permission or enter your city and PIN code above to plot nearby clinics and hospitals.'}
            </p>
          </div>
        ) : (
          <div ref={mapContainerRef} className="w-full h-full z-0" />
        )}
      </div>

      {/* Selected Doctor Bar below map */}
      {selectedDoctor && (
        <div className="px-5 py-3.5 bg-teal-50/60 border-t border-teal-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-teal-700 uppercase tracking-wide">
              {isHindi ? 'मानचित्र पर चयनित' : 'Selected on Map'} · {trTerm(selectedDoctor.specialty)}
            </p>
            <p className="text-sm font-bold text-[#1e3a5f] truncate">{selectedDoctor.name}</p>
            <p className="text-xs text-slate-600 truncate">{selectedDoctor.address}</p>
          </div>
          <a
            href={buildDirectionsUrl(selectedDoctor, location)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1e3a5f] hover:bg-teal-700 text-white text-xs font-semibold flex-shrink-0 transition-colors"
          >
            {t('doctors.directions')}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  )
}
