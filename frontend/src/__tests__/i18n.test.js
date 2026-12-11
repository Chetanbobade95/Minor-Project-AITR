import { describe, it, expect } from 'vitest'
import en from '../i18n/en.json'
import hi from '../i18n/hi.json'

function collectShapeKeys(obj, prefix = '') {
  if (Array.isArray(obj)) {
    return [`${prefix}[]`, ...obj.flatMap((item, idx) =>
      typeof item === 'object' && item !== null ? collectShapeKeys(item, `${prefix}[${idx}]`) : []
    )]
  }
  if (obj && typeof obj === 'object') {
    return Object.keys(obj)
      .sort()
      .flatMap((key) => {
        const nextPrefix = prefix ? `${prefix}.${key}` : key
        const val = obj[key]
        if (val && typeof val === 'object') {
          return [nextPrefix, ...collectShapeKeys(val, nextPrefix)]
        }
        return [nextPrefix]
      })
  }
  return []
}

describe('Bilingual i18n dictionary parity (English vs Hindi)', () => {
  it('defines identical nested keys and array structures in en.json and hi.json', () => {
    const enKeys = collectShapeKeys(en)
    const hiKeys = collectShapeKeys(hi)
    expect(hiKeys).toEqual(enKeys)
  })

  it('has non-empty translations for both guidance cards and help items', () => {
    expect(en.guidance.cards.length).toBeGreaterThanOrEqual(8)
    expect(hi.guidance.cards.length).toEqual(en.guidance.cards.length)
    expect(hi.help.items.length).toEqual(en.help.items.length)
  })
})
