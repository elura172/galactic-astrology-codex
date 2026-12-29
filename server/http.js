export function respondJson(response, status, payload) {
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')
  return response.status(status).json(payload)
}

export function isSameOrigin(request) {
  const origin = request.headers?.origin
  if (!origin) return true
  try {
    const originHost = new URL(origin).host
    const requestHost = String(request.headers['x-forwarded-host'] || request.headers.host || '')
      .split(',')[0]
      .trim()
    return Boolean(requestHost) && originHost === requestHost
  } catch {
    return false
  }
}

export function getBaseOrigin(request) {
  const configured = process.env.APP_URL || process.env.PUBLIC_APP_URL
  if (configured) return configured.replace(/\/$/, '')
  const proto = String(request.headers?.['x-forwarded-proto'] || 'https').split(',')[0].trim()
  const host = String(request.headers?.['x-forwarded-host'] || request.headers?.host || 'galactic-astrology-codex.vercel.app')
    .split(',')[0]
    .trim()
  return `${proto}://${host}`
}

export function parseJsonBody(request) {
  if (request.body == null) return null
  if (typeof request.body === 'string') {
    try {
      return JSON.parse(request.body)
    } catch {
      return null
    }
  }
  if (Buffer.isBuffer(request.body)) {
    try {
      return JSON.parse(request.body.toString('utf8'))
    } catch {
      return null
    }
  }
  return typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : null
}

export function parseCookies(cookieHeader) {
  const out = {}
  if (!cookieHeader) return out
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    if (key) out[key] = decodeURIComponent(val)
  }
  return out
}

export function setCookieHeader(response, cookieValue) {
  const existing = response.getHeader?.('set-cookie')
  if (!existing) {
    response.setHeader('set-cookie', cookieValue)
  } else if (Array.isArray(existing)) {
    response.setHeader('set-cookie', [...existing, cookieValue])
  } else {
    response.setHeader('set-cookie', [existing, cookieValue])
  }
}
