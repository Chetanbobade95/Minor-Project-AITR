/**
 * MediPredict AI — Doctor Recommendation Utilities
 * Maps Diabetes & Cardiovascular risk assessments to relevant clinical specialties,
 * handles distance calculations, Google Maps directions URLs, and emergency triage rules.
 */

export const SPECIALTIES = [
  'Diabetologist',
  'Endocrinologist',
  'Cardiologist',
  'General Physician',
]

export const RADIUS_OPTIONS = [5, 10, 20, 50]

export const EMERGENCY_SYMPTOMS = [
  {
    id: 'chest_pain',
    label: 'Chest pain, pressure, tightness, or pain radiating to arm/jaw/back',
  },
  {
    id: 'shortness_breath',
    label: 'Severe shortness of breath or difficulty breathing at rest',
  },
  {
    id: 'neuro_signs',
    label: 'Sudden numbness, weakness, slurred speech, or confusion',
  },
  {
    id: 'severe_hyperglycemia',
    label: 'Blood glucose > 400 mg/dL with vomiting, fruity breath, or severe drowsiness',
  },
  {
    id: 'fainting',
    label: 'Fainting, severe dizziness, or racing/irregular heartbeat',
  },
]

export function isElevatedRisk(level) {
  return level === 'Moderate' || level === 'High'
}

/**
 * Determine recommended medical specialties based on Diabetes and Cardiovascular risk levels.
 * Never presents a prediction as a confirmed diagnosis.
 */
export function getRecommendedSpecialties({ diabetesRisk, cvRisk }) {
  const diabetesElevated = isElevatedRisk(diabetesRisk)
  const cvElevated = isElevatedRisk(cvRisk)

  if (diabetesElevated && cvElevated) {
    return {
      specialties: ['Diabetologist', 'Endocrinologist', 'Cardiologist', 'General Physician'],
      primaryFocus: 'both',
      summary:
        'Both Type-2 Diabetes and Cardiovascular Disease risk indicators are elevated. Multidisciplinary evaluation with Endocrinology/Diabetology, Cardiology, and General Medicine is recommended.',
    }
  }

  if (diabetesElevated) {
    return {
      specialties: ['Diabetologist', 'Endocrinologist', 'General Physician'],
      primaryFocus: 'diabetes',
      summary:
        'Type-2 Diabetes risk indicators are elevated. Evaluation by a Diabetologist, Endocrinologist, or General Physician is recommended for confirmatory testing (such as HbA1c).',
    }
  }

  if (cvElevated) {
    return {
      specialties: ['Cardiologist', 'General Physician'],
      primaryFocus: 'cardiovascular',
      summary:
        'Cardiovascular risk indicators are elevated. Evaluation by a Cardiologist or General Physician is recommended for further clinical workup.',
    }
  }

  return {
    specialties: ['General Physician'],
    primaryFocus: 'preventive',
    summary:
      'No elevated risk assessment is currently active. You can still browse nearby General Physicians or filter by specialty for routine preventive care.',
  }
}

/**
 * Haversine formula: distance between two lat/lng points in kilometers.
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lon1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lon2 !== 'number'
  ) {
    return null
  }
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c * 10) / 10
}

/**
 * Build a safe Google Maps Directions URL containing ONLY destination coordinates/address.
 * Never includes patient health records or clinical parameters.
 */
export function buildDirectionsUrl(doctor, origin) {
  const params = new URLSearchParams({ api: '1' })
  if (origin?.lat != null && origin?.lng != null) {
    params.set('origin', `${origin.lat},${origin.lng}`)
  }
  if (doctor?.lat != null && doctor?.lng != null) {
    params.set('destination', `${doctor.lat},${doctor.lng}`)
  } else if (doctor?.address) {
    params.set('destination', `${doctor.name || ''} ${doctor.address}`.trim())
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`
}
