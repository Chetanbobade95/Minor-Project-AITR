/**
 * Shared API URL helpers for local Vite proxy (/api/v1) and deployed production backends.
 * IMPORTANT: Use literal `import.meta.env.VITE_API_URL` and `import.meta.env.DEV`
 * (never optional chaining like `import.meta?.env`) so Vite statically replaces them at build time.
 */
function _originFromEnv() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')
  if (!raw) return ''
  if (raw.endsWith('/api/v1')) return raw.slice(0, -7)
  if (raw.endsWith('/api')) return raw.slice(0, -4)
  return raw
}

export function isApiConfigured() {
  return Boolean(_originFromEnv() || import.meta.env.DEV)
}

export function getApiBaseUrl() {
  const origin = _originFromEnv()
  if (origin) return `${origin}/api/v1`
  if (import.meta.env.DEV) return '/api/v1'
  if (typeof console !== 'undefined') {
    console.error('[MediPredict API] VITE_API_URL is not configured for production build.')
  }
  return ''
}

export function getLegacyApiBaseUrl() {
  const origin = _originFromEnv()
  if (origin) return `${origin}/api`
  if (import.meta.env.DEV) return '/api'
  return ''
}

export function getHealthUrl() {
  const origin = _originFromEnv()
  if (origin) return `${origin}/health`
  if (import.meta.env.DEV) return '/health'
  return ''
}
