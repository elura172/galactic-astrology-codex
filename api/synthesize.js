import { runStage2Alchemist } from '../server/ai-alchemist.js'

const WINDOW_MS = 10 * 60_000
const LIMIT = 10
const requests = new Map()
const MAX_BODY_BYTES = 250_000

function respond(response, status, payload) {
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')
  return response.status(status).json(payload)
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const ORIGIN_PATTERN = /^https?:\/\/[^/?#@\s]+$/i

function parseOrigin(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || !ORIGIN_PATTERN.test(trimmed)) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed
  } catch {
    return null
  }
}

function parseAllowedOrigins(raw) {
  const allowlist = new Set()
  for (const entry of raw.split(',')) {
    const parsed = parseOrigin(entry)
    if (parsed) allowlist.add(parsed.origin)
  }
  return allowlist
}

export function allowedOrigin(request) {
  const parsed = parseOrigin(request?.headers?.origin)
  if (!parsed) return false

  const configuredOrigins = String(process.env.ALLOWED_ORIGINS || '').trim()
  if (configuredOrigins) {
    return parseAllowedOrigins(configuredOrigins).has(parsed.origin)
  }

  const rawHost = request?.headers?.host
  if (typeof rawHost !== 'string') return false
  const requestHost = rawHost.split(',')[0].trim()
  if (!requestHost || /[/?#@\s]/.test(requestHost)) return false

  try {
    const expectedHttps = new URL(`https://${requestHost}`)
    if (parsed.protocol === 'https:') {
      return parsed.origin === expectedHttps.origin
    }
    if (parsed.protocol === 'http:' && LOCAL_HOSTS.has(expectedHttps.hostname)) {
      const expectedHttp = new URL(`http://${requestHost}`)
      return parsed.origin === expectedHttp.origin
    }
    return false
  } catch {
    return false
  }
}

function limited(request) {
  const now = Date.now()
  const ip = String(request.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim()
  const bucket = requests.get(ip)
  if (bucket && now - bucket.start < WINDOW_MS && bucket.count >= LIMIT) return true
  requests.set(ip, !bucket || now - bucket.start >= WINDOW_MS ? { start: now, count: 1 } : { ...bucket, count: bucket.count + 1 })
  if (requests.size > 2000) {
    for (const [key, value] of requests) if (now - value.start >= WINDOW_MS) requests.delete(key)
  }
  return false
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return respond(response, 405, { ok: false, error: 'Method not allowed.' })
  if (!allowedOrigin(request)) return respond(response, 403, { ok: false, error: 'Cross-origin synthesis requests are not allowed.' })
  if (limited(request)) {
    response.setHeader('retry-after', String(Math.ceil(WINDOW_MS / 1000)))
    return respond(response, 429, { ok: false, error: 'Synthesis limit reached. Try again later.' })
  }

  const body = typeof request.body === 'string' ? (() => { try { return JSON.parse(request.body) } catch { return null } })() : request.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) return respond(response, 400, { ok: false, error: 'A JSON synthesis packet is required.' })
  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY_BYTES) return respond(response, 413, { ok: false, error: 'The synthesis packet is too large.' })
  const packet = body.packet || body
  if (!packet || typeof packet !== 'object' || Array.isArray(packet)) return respond(response, 400, { ok: false, error: 'A valid synthesis packet is required.' })

  const hasRemoteProvider = Boolean(process.env.GEMINI_API_KEY || process.env.OPENROUTER_API_KEY)
  if (!hasRemoteProvider) return respond(response, 503, { ok: false, error: 'AI synthesis is not configured for this deployment.' })

  try {
    const result = await runStage2Alchemist({
      packet,
      preferredEngine: body.preferredEngine === 'openrouter' ? 'openrouter' : 'auto',
      bypassCache: Boolean(body.bypassCache),
    })
    return respond(response, 200, result)
  } catch (error) {
    return respond(response, 502, { ok: false, error: error.message || 'The configured AI provider could not complete synthesis.' })
  }
}
