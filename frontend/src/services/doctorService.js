/**
 * MediPredict AI — Nearby Doctor & Healthcare Facility Search Service
 *
 * Privacy & Verification Guarantees:
 * - Never sends patient health records, medical history, or prediction data to external directories.
 * - Never exposes API secrets in frontend code (Google Places requests route through backend env vars).
 * - Never fabricates real-world doctor names, phone numbers, ratings, or verification badges.
 * - When external directory APIs are not configured or unavailable, displays clearly labelled
 *   sample providers in Demo Mode.
 * - Also supports live OpenStreetMap (Nominatim + Overpass) search requiring zero API secrets.
 */

import axios from 'axios'
import { calculateDistanceKm } from '../utils/doctorRecommendationUtils.js'
import { getApiBaseUrl } from '../utils/apiConfig.js'

const API_BASE_URL = getApiBaseUrl()

// Known city/PIN presets for instant offline-safe demo geocoding when live geocoder is disabled/unavailable
const DEMO_CITY_COORDS = [
  { match: ['delhi', 'new delhi', '110001', '110029'], label: 'New Delhi, 110001', lat: 28.6139, lng: 77.2090 },
  { match: ['mumbai', '400001', '400012'], label: 'Mumbai, 400001', lat: 19.0760, lng: 72.8777 },
  { match: ['bengaluru', 'bangalore', '560001', '560034'], label: 'Bengaluru, 560001', lat: 12.9716, lng: 77.5946 },
  { match: ['chennai', '600001', '600006'], label: 'Chennai, 600001', lat: 13.0827, lng: 80.2707 },
  { match: ['hyderabad', '500001', '500034'], label: 'Hyderabad, 500001', lat: 17.3850, lng: 78.4867 },
  { match: ['kolkata', '700001'], label: 'Kolkata, 700001', lat: 22.5726, lng: 88.3639 },
  { match: ['pune', '411001'], label: 'Pune, 411001', lat: 18.5204, lng: 73.8567 },
  { match: ['ahmedabad', '380001'], label: 'Ahmedabad, 380001', lat: 23.0225, lng: 72.5714 },
]

/**
 * Clearly labelled Demo Sample entries positioned around the patient's selected location.
 * Intentionally avoids generating fake real-world phone numbers, fake verified credentials,
 * or fake review profiles — every field is transparently marked as demo sample data.
 */
function buildDemoSampleProviders(lat, lng, cityLabel, specialties, radiusKm) {
  const offsets = [
    {
      id: 'demo-1',
      name: '[Sample] Endocrine & Diabetes Care Clinic',
      specialty: 'Diabetologist',
      secondarySpecialties: ['Endocrinologist'],
      facilityType: 'Private Clinic',
      address: `Sample Medical Hub, Sector 4, ${cityLabel}`,
      dLat: 0.012,
      dLng: 0.014,
      phone: null,
      phoneDisplay: 'Connect live API for verified phone',
      rating: null,
      reviewCount: null,
      openingHours: 'Mon–Sat: 09:00 – 18:00 (Sample schedule)',
      openNow: null,
      website: null,
      verifiedBookingUrl: null,
      isMedicallyVerified: false,
      isDemoSample: true,
      source: 'Demo Sample Data',
    },
    {
      id: 'demo-2',
      name: '[Sample] Heart & Vascular Specialty Hospital',
      specialty: 'Cardiologist',
      secondarySpecialties: ['General Physician'],
      facilityType: 'Hospital',
      address: `Sample Central Avenue, ${cityLabel}`,
      dLat: -0.018,
      dLng: 0.021,
      phone: null,
      phoneDisplay: 'Connect live API for verified phone',
      rating: null,
      reviewCount: null,
      openingHours: '24 Hours Emergency & OPD (Sample schedule)',
      openNow: null,
      website: null,
      verifiedBookingUrl: null,
      isMedicallyVerified: false,
      isDemoSample: true,
      source: 'Demo Sample Data',
    },
    {
      id: 'demo-3',
      name: '[Sample] Metabolic & Endocrinology Centre',
      specialty: 'Endocrinologist',
      secondarySpecialties: ['Diabetologist'],
      facilityType: 'Private Clinic',
      address: `Sample Wellness Square, ${cityLabel}`,
      dLat: 0.029,
      dLng: -0.016,
      phone: null,
      phoneDisplay: 'Connect live API for verified phone',
      rating: null,
      reviewCount: null,
      openingHours: 'Mon–Fri: 10:00 – 19:00 (Sample schedule)',
      openNow: null,
      website: null,
      verifiedBookingUrl: null,
      isMedicallyVerified: false,
      isDemoSample: true,
      source: 'Demo Sample Data',
    },
    {
      id: 'demo-4',
      name: '[Sample] City Multispecialty & Cardiac Institute',
      specialty: 'Cardiologist',
      secondarySpecialties: ['Diabetologist', 'General Physician'],
      facilityType: 'Hospital',
      address: `Sample Health Corridor, ${cityLabel}`,
      dLat: -0.038,
      dLng: -0.025,
      phone: null,
      phoneDisplay: 'Connect live API for verified phone',
      rating: null,
      reviewCount: null,
      openingHours: 'Mon–Sun: 08:00 – 20:00 (Sample schedule)',
      openNow: null,
      website: null,
      verifiedBookingUrl: null,
      isMedicallyVerified: false,
      isDemoSample: true,
      source: 'Demo Sample Data',
    },
    {
      id: 'demo-5',
      name: '[Sample] Community Primary Care & Family Clinic',
      specialty: 'General Physician',
      secondarySpecialties: [],
      facilityType: 'Private Clinic',
      address: `Sample Civic Block B, ${cityLabel}`,
      dLat: 0.008,
      dLng: -0.011,
      phone: null,
      phoneDisplay: 'Connect live API for verified phone',
      rating: null,
      reviewCount: null,
      openingHours: 'Mon–Sat: 08:30 – 17:30 (Sample schedule)',
      openNow: null,
      website: null,
      verifiedBookingUrl: null,
      isMedicallyVerified: false,
      isDemoSample: true,
      source: 'Demo Sample Data',
    },
    {
      id: 'demo-6',
      name: '[Sample] Regional Diabetes & Preventive Medicine Hospital',
      specialty: 'Diabetologist',
      secondarySpecialties: ['Cardiologist', 'General Physician'],
      facilityType: 'Hospital',
      address: `Sample Ring Road, ${cityLabel}`,
      dLat: 0.062,
      dLng: 0.044,
      phone: null,
      phoneDisplay: 'Connect live API for verified phone',
      rating: null,
      reviewCount: null,
      openingHours: 'Mon–Sat: 08:00 – 21:00 (Sample schedule)',
      openNow: null,
      website: null,
      verifiedBookingUrl: null,
      isMedicallyVerified: false,
      isDemoSample: true,
      source: 'Demo Sample Data',
    },
  ]

  return offsets
    .map((item) => {
      const itemLat = Math.round((lat + item.dLat) * 100000) / 100000
      const itemLng = Math.round((lng + item.dLng) * 100000) / 100000
      const distanceKm = calculateDistanceKm(lat, lng, itemLat, itemLng)
      return {
        ...item,
        lat: itemLat,
        lng: itemLng,
        distanceKm,
      }
    })
    .filter((item) => item.distanceKm <= radiusKm)
    .filter((item) => {
      if (!specialties || specialties.length === 0) return true
      return (
        specialties.includes(item.specialty) ||
        item.secondarySpecialties.some((s) => specialties.includes(s))
      )
    })
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
}

/**
 * Resolve City + PIN code to geographic coordinates.
 * Only sends city/PIN query — never sends patient health data.
 */
export async function geocodeLocation({ city, pinCode, mode = 'demo' }) {
  const query = [city?.trim(), pinCode?.trim()].filter(Boolean).join(', ')
  if (!query) {
    throw new Error('Please enter a city name or PIN/postal code.')
  }

  // 1. Backend proxy geocoding (if using backend Google API)
  if (mode === 'backend_google') {
    const res = await axios.get(`${API_BASE_URL}/doctors/geocode`, {
      params: { query },
      timeout: 10000,
    })
    return res.data
  }

  // 2. Live OpenStreetMap Nominatim geocoding
  if (mode === 'osm_live') {
    const res = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        q: query,
        format: 'json',
        limit: 1,
        addressdetails: 1,
      },
      timeout: 10000,
    })
    if (!res.data || res.data.length === 0) {
      throw new Error(`Could not locate "${query}". Please check the city or PIN code.`)
    }
    const top = res.data[0]
    return {
      lat: parseFloat(top.lat),
      lng: parseFloat(top.lon),
      label: top.display_name.split(',').slice(0, 3).join(', '),
      source: 'OpenStreetMap Nominatim',
    }
  }

  // 3. Demo mode resolution
  const normalized = query.toLowerCase()
  const matched = DEMO_CITY_COORDS.find((c) =>
    c.match.some((m) => normalized.includes(m))
  )
  if (matched) {
    return {
      lat: matched.lat,
      lng: matched.lng,
      label: matched.label,
      source: 'Demo Locator',
    }
  }

  // Deterministic coordinates fallback in Demo Mode for any custom city/PIN entered
  let hash = 0
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % 10000
  }
  return {
    lat: 28.6139 + ((hash % 100) - 50) * 0.01,
    lng: 77.2090 + (((hash / 100) % 100) - 50) * 0.01,
    label: query,
    source: 'Demo Locator',
  }
}

/**
 * Map OSM tags to MediPredict specialty categories without inventing missing data.
 */
function inferSpecialtyFromOsmTags(tags = {}, requestedSpecialties = []) {
  const text = `${tags.name || ''} ${tags['healthcare:speciality'] || ''} ${tags.description || ''}`.toLowerCase()
  if (text.includes('diabet')) return 'Diabetologist'
  if (text.includes('endocrin')) return 'Endocrinologist'
  if (text.includes('cardio') || text.includes('heart')) return 'Cardiologist'
  if (tags.amenity === 'hospital') {
    // Hospitals often house cardiology/endocrinology/general departments; prioritize requested specialty tag gently or General Physician
    return 'General Physician'
  }
  return requestedSpecialties.includes('General Physician')
    ? 'General Physician'
    : 'General Physician'
}

/**
 * Search nearby medical facilities via OpenStreetMap Overpass API.
 * Only sends lat, lng, and radius — zero patient health data.
 */
async function fetchFromOverpass({ lat, lng, radiusKm, specialties }) {
  const radiusMeters = Math.min(radiusKm * 1000, 50000)
  const overpassQuery = `
    [out:json][timeout:15];
    (
      node["amenity"~"^(hospital|clinic|doctors)$"](around:${radiusMeters},${lat},${lng});
      way["amenity"~"^(hospital|clinic|doctors)$"](around:${radiusMeters},${lat},${lng});
      node["healthcare"~"^(doctor|clinic|hospital|centre)$"](around:${radiusMeters},${lat},${lng});
    );
    out center 40;
  `

  const res = await axios.post(
    'https://overpass-api.de/api/interpreter',
    `data=${encodeURIComponent(overpassQuery)}`,
    {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 18000,
    }
  )

  const elements = res.data?.elements || []
  const seen = new Set()

  const parsed = elements
    .map((el) => {
      const tags = el.tags || {}
      const name = tags.name || tags['name:en']
      if (!name) return null

      const elLat = el.lat ?? el.center?.lat
      const elLng = el.lon ?? el.center?.lon
      if (elLat == null || elLng == null) return null

      const dedupeKey = `${name.toLowerCase()}_${elLat.toFixed(3)}_${elLng.toFixed(3)}`
      if (seen.has(dedupeKey)) return null
      seen.add(dedupeKey)

      const addressParts = [
        tags['addr:housenumber'],
        tags['addr:street'],
        tags['addr:suburb'] || tags['addr:neighbourhood'],
        tags['addr:city'],
        tags['addr:postcode'],
      ].filter(Boolean)

      const phone = tags.phone || tags['contact:phone'] || null
      const website = tags.website || tags['contact:website'] || null
      const openingHours = tags.opening_hours || null
      const isHospital = tags.amenity === 'hospital' || tags.healthcare === 'hospital'

      return {
        id: `osm-${el.type}-${el.id}`,
        name,
        specialty: inferSpecialtyFromOsmTags(tags, specialties),
        secondarySpecialties: isHospital
          ? ['Cardiologist', 'Endocrinologist', 'Diabetologist']
          : [],
        facilityType: isHospital ? 'Hospital' : 'Private Clinic',
        address:
          addressParts.length > 0
            ? addressParts.join(', ')
            : `${elLat.toFixed(4)}, ${elLng.toFixed(4)}`,
        lat: elLat,
        lng: elLng,
        distanceKm: calculateDistanceKm(lat, lng, elLat, elLng),
        phone,
        phoneDisplay: phone || null,
        rating: null, // OSM does not provide verified star ratings
        reviewCount: null,
        openingHours,
        openNow: null,
        website,
        // Only treat explicit verified website URLs as website/appointment links
        verifiedBookingUrl: website && website.startsWith('http') ? website : null,
        isMedicallyVerified: false, // Community-sourced directory
        isDemoSample: false,
        source: 'OpenStreetMap Directory',
      }
    })
    .filter(Boolean)
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))

  return parsed
}

/**
 * Main Nearby Doctor Search entry point.
 * Supported providers:
 * - 'backend_google': Queries MediPredict backend /api/doctors/nearby (Google Places API key in backend env).
 * - 'osm_live': Queries OpenStreetMap Overpass API directly (no secret keys needed).
 * - 'demo': Clearly labelled sample doctors for demo/offline mode.
 */
export async function searchNearbyDoctors({
  lat,
  lng,
  cityLabel = 'Selected Area',
  radiusKm = 10,
  specialties = [],
  mode = 'demo',
}) {
  if (lat == null || lng == null) {
    throw new Error('Location coordinates are required before searching.')
  }

  if (mode === 'backend_google') {
    try {
      const res = await axios.get(`${API_BASE_URL}/doctors/nearby`, {
        params: {
          lat,
          lng,
          radius_km: radiusKm,
          specialties: specialties.join(','),
        },
        timeout: 15000,
      })
      return {
        doctors: res.data.doctors || [],
        source: res.data.source || 'Google Places API (Backend)',
        isDemoFallback: Boolean(res.data.is_demo_fallback),
        warning: res.data.warning || null,
      }
    } catch (err) {
      // Graceful fallback to clearly labelled demo mode if backend is unavailable
      return {
        doctors: buildDemoSampleProviders(lat, lng, cityLabel, specialties, radiusKm),
        source: 'Demo Sample Data (Backend Unavailable)',
        isDemoFallback: true,
        warning: `Backend API unreachable (${err.message}). Showing clearly labelled sample entries in Demo Mode.`,
      }
    }
  }

  if (mode === 'osm_live') {
    try {
      const doctors = await fetchFromOverpass({ lat, lng, radiusKm, specialties })
      return {
        doctors,
        source: 'OpenStreetMap Live Directory',
        isDemoFallback: false,
        warning:
          doctors.length === 0
            ? 'No mapped clinics or hospitals were returned by OpenStreetMap within this radius. Try increasing the search radius or switching to Demo Sample Mode.'
            : null,
      }
    } catch (err) {
      return {
        doctors: buildDemoSampleProviders(lat, lng, cityLabel, specialties, radiusKm),
        source: 'Demo Sample Data (Live Directory Unavailable)',
        isDemoFallback: true,
        warning: `Live OpenStreetMap search failed (${err.message}). Displaying clearly labelled sample entries in Demo Mode.`,
      }
    }
  }

  // Default: Demo mode
  await new Promise((r) => setTimeout(r, 450))
  return {
    doctors: buildDemoSampleProviders(lat, lng, cityLabel, specialties, radiusKm),
    source: 'Demo Sample Data',
    isDemoFallback: true,
    warning: null,
  }
}
