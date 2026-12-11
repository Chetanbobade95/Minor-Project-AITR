import { describe, it, expect, vi, afterEach } from 'vitest'
import { getApiBaseUrl, getHealthUrl, isApiConfigured } from '../utils/apiConfig.js'
import { calculateBmi, classifyBmi } from '../utils/bmi.js'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('apiConfig helpers', () => {
  it('defaults to Vite proxy paths in local dev when VITE_API_URL is unset', () => {
    expect(getApiBaseUrl()).toBe('/api')
    expect(getHealthUrl()).toBe('/health')
    expect(isApiConfigured()).toBe(true)
  })

  it('normalizes VITE_API_URL for Render production builds with or without /api suffix', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_API_URL', 'https://minor-project-aitr.onrender.com/')
    expect(getApiBaseUrl()).toBe('https://minor-project-aitr.onrender.com/api')
    expect(getHealthUrl()).toBe('https://minor-project-aitr.onrender.com/health')
    expect(isApiConfigured()).toBe(true)

    vi.stubEnv('VITE_API_URL', 'https://minor-project-aitr.onrender.com/api')
    expect(getApiBaseUrl()).toBe('https://minor-project-aitr.onrender.com/api')
    expect(getHealthUrl()).toBe('https://minor-project-aitr.onrender.com/health')
  })

  it('does not silently fall back to relative /api in production builds missing VITE_API_URL', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_API_URL', '')
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(isApiConfigured()).toBe(false)
    expect(getApiBaseUrl()).toBe('')
    expect(getHealthUrl()).toBe('')
    spy.mockRestore()
  })
})

describe('shared BMI calculator utilities', () => {
  it('calculates BMI from cm and kg and rejects out-of-range values', () => {
    expect(calculateBmi(70, 170)).toBe(24.2)
    expect(calculateBmi(5, 170)).toBeNull()
    expect(calculateBmi(70, 30)).toBeNull()
  })

  it('classifies standard WHO & Asian Indian BMI cutoffs', () => {
    expect(classifyBmi(17.9)?.key).toBe('underweight')
    expect(classifyBmi(21.5)?.key).toBe('normal')
    expect(classifyBmi(23.8)?.key).toBe('asian_overweight')
    expect(classifyBmi(27.5)?.key).toBe('overweight')
    expect(classifyBmi(31.2)?.key).toBe('obese')
  })
})
