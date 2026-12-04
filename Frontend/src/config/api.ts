const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

export const API_TIMEOUT_MS = 15000
export const EXPECTED_DECISION_THRESHOLD = 0.35
export const EXPECTED_MODEL_VERSION = 'CKD-8-RF-step4-2026'

export const API_ENDPOINTS = {
  health: '/health',
  predict: '/predict',
  quickScreening: '/predict/quick-screening',
  chat: '/api/chat',
  history: '/history',
  authRegister: '/auth/register',
  authLogin: '/auth/login',
  authGoogle: '/auth/google',
  authMe: '/auth/me',
  authLogout: '/auth/logout',
  authForgotPassword: '/auth/forgot-password',
  authResetPassword: '/auth/reset-password',
} as const

export function normalizeApiBaseUrl(rawUrl?: string): string {
  const candidate = (rawUrl ?? '').trim()
  if (candidate === '') {
    return DEFAULT_API_BASE_URL
  }

  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    return DEFAULT_API_BASE_URL
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return DEFAULT_API_BASE_URL
  }

  return candidate.replace(/\/+$/, '')
}

const rawApiUrl =
  typeof import.meta.env !== 'undefined'
    ? import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL
    : undefined

const rawGoogleClientId =
  typeof import.meta.env !== 'undefined'
    ? import.meta.env.VITE_GOOGLE_CLIENT_ID
    : undefined

export const API_BASE_URL = normalizeApiBaseUrl(rawApiUrl)
export const GOOGLE_CLIENT_ID = (rawGoogleClientId ?? '').trim()
