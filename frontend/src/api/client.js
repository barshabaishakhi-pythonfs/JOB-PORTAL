import { ApiError } from './errors.js'

const BASE = import.meta.env.VITE_API_URL || '/api'
const KEY = 'hiretrack.tokens'
let memory = null // fallback when browser storage is unavailable

export const tokens = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(KEY))
    } catch {
      return memory
    }
  },
  set(value) {
    memory = value
    try {
      if (value) localStorage.setItem(KEY, JSON.stringify(value))
      else localStorage.removeItem(KEY)
    } catch {
      /* keep the in-memory copy */
    }
  },
}

export function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) query.set(key, value)
  })
  const text = query.toString()
  return text ? `?${text}` : ''
}

async function send(path, { method = 'GET', body } = {}) {
  const headers = {}
  const access = tokens.get()?.access
  if (access) headers.Authorization = `Bearer ${access}`
  const isForm = body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'
  try {
    return await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: isForm ? body : body && JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, { detail: 'Cannot reach the server. Is the backend running?' })
  }
}

// Refresh tokens rotate, so concurrent 401s must share a single refresh request.
let refreshing = null
function refreshTokens() {
  refreshing ??= (async () => {
    const refresh = tokens.get()?.refresh
    if (!refresh) return false
    const response = await send('/auth/refresh/', { method: 'POST', body: { refresh } })
    if (response.ok) {
      tokens.set(await response.json())
      return true
    }
    // Another tab may already have rotated the token.
    if (tokens.get()?.refresh !== refresh) return true
    if (response.status === 401) {
      tokens.set(null)
      window.dispatchEvent(new Event('auth:expired'))
    }
    return false
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

async function authorised(path, options) {
  let response = await send(path, options)
  if (response.status === 401 && tokens.get() && !path.startsWith('/auth/login')) {
    const refreshed = await refreshTokens()
    // Retry after refreshing, or anonymously if the session has ended.
    if (refreshed || !tokens.get()) response = await send(path, options)
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ApiError(response.status, data)
  }
  return response
}

export async function api(path, options) {
  const response = await authorised(path, options)
  return response.status === 204 ? null : response.json()
}

export async function downloadFile(path, filename) {
  const response = await authorised(path)
  const url = URL.createObjectURL(await response.blob())
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
