import { describe, it, expect } from 'vitest'
import { getApiBaseUrl, getHealthUrl } from '../utils/apiConfig.js'
import { calculateBmi, classifyBmi } from '../utils/bmi.js'

describe('apiConfig helpers', () => {
  it('defaults to Vite proxy paths when VITE_API_URL is unset', () => {
    expect(getApiBaseUrl()).toBe('/api')
    expect(getHealthUrl()).toBe('/health')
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
