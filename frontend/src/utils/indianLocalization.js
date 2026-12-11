/**
 * Indian localization utilities: DD/MM/YYYY date formatting,
 * Indian Standard Time (Asia/Kolkata), 6-digit Indian PIN code validation,
 * and Indian phone number formatting.
 */

const IST_TZ = 'Asia/Kolkata'

export function formatDateIN(value, fallback = '—') {
  if (!value) return fallback
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return fallback
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: IST_TZ,
  })
}

export function formatDateTimeIST(value, fallback = '—') {
  if (!value) return fallback
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return fallback
  const datePart = dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: IST_TZ,
  })
  const timePart = dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: IST_TZ,
  })
  return `${datePart}, ${timePart} IST`
}

/**
 * Valid Indian 6-digit Postal Index Number (PIN):
 * First digit 1-9 followed by 5 digits (0-9).
 */
export function isValidIndianPin(pin) {
  if (!pin || typeof pin !== 'string') return false
  return /^[1-9][0-9]{5}$/.test(pin.trim())
}

/**
 * Normalizes a 10-digit Indian mobile/contact number cleanly when recognizable,
 * otherwise returns the verified directory value unchanged.
 */
export function formatIndianPhone(raw) {
  if (!raw || typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    const local = digits.slice(2)
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`
  }
  return trimmed
}
