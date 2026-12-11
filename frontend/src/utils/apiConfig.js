/**
 * Shared API URL helpers for local Vite proxy (/api) and deployed production backends.
 * Normalizes VITE_API_URL whether configured with or without a trailing /api suffix.
 */
export function getApiBaseUrl() {
  const raw = (import.meta?.env?.VITE_API_URL || '').trim().replace(/\/+$/, '')
  if (!raw) return '/api'
  return raw.endsWith('/api') ? raw : `${raw}/api`
}

export function getHealthUrl() {
  const raw = (import.meta?.env?.VITE_API_URL || '').trim().replace(/\/+$/, '')
  if (!raw) return '/health'
  const origin = raw.endsWith('/api') ? raw.slice(0, -4) : raw
  return `${origin}/health`
}
