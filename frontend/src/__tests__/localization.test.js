import { describe, it, expect } from 'vitest'
import {
  formatDateIN,
  formatDateTimeIST,
  isValidIndianPin,
  formatIndianPhone,
} from '../utils/indianLocalization.js'

describe('indianLocalization utilities', () => {
  it('formats dates in DD/MM/YYYY and timestamps in IST', () => {
    const iso = '2026-12-10T12:30:00.000Z'
    expect(formatDateIN(iso)).toBe('10/12/2026')
    const formattedIst = formatDateTimeIST(iso)
    expect(formattedIst).toContain('10/12/2026')
    expect(formattedIst).toContain('IST')
    expect(formattedIst).toContain('6:00')
  })

  it('validates 6-digit Indian PIN codes correctly', () => {
    expect(isValidIndianPin('110001')).toBe(true)
    expect(isValidIndianPin('400001')).toBe(true)
    expect(isValidIndianPin('560001')).toBe(true)
    expect(isValidIndianPin('011001')).toBe(false)
    expect(isValidIndianPin('11001')).toBe(false)
    expect(isValidIndianPin('1100011')).toBe(false)
    expect(isValidIndianPin('abcdef')).toBe(false)
  })

  it('formats 10-digit Indian mobile numbers cleanly without altering landlines', () => {
    expect(formatIndianPhone('9876543210')).toBe('+91 98765 43210')
    expect(formatIndianPhone('+919876543210')).toBe('+91 98765 43210')
    expect(formatIndianPhone('011-26588500')).toBe('011-26588500')
  })
})
