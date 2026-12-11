/**
 * Shared API URL helpers for local Vite proxy (/api) and deployed production backends.
 * IMPORTANT: Use literal `import.meta.env.VITE_API_URL` and `import.meta.env.DEV`
 * (never optional chaining like `import.meta?.env`) so Vite statically replaces them at build time.
 */

function readConfiguredOrigin() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')
  if (!raw) return ''
  return raw.endsWith('/api') ? raw.slice(0, -4) : raw
}

export function isApiConfigured() {
  return Boolean(readConfiguredOrigin() || import.meta.env.DEV)
}

export function getApiBaseUrl() {
  const origin = readConfiguredOrigin()
  if (origin) return `${origin}/api`
  if (import.meta.env.DEV) return '/api'
  if (typeof console !== 'undefined') {
    console.error('[MediPredict API] VITE_API_URL is not configured for production build.')
  }
  return ''
}

export function getHealthUrl() {
  const origin = readConfiguredOrigin()
  if (origin) return `${origin}/health`
  if (import.meta.env.DEV) return '/health'
  return ''
}
