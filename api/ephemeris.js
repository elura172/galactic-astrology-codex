// The Codex ephemeris service, as a Vercel function.
//
// This exists because the browser cannot reach JPL Horizons itself: Horizons
// sends no Access-Control-Allow-Origin and answers OPTIONS with 405, so every
// cross-origin fetch fails. Without a proxy the app falls through to fixtures
// and shows a sky that is illustrative rather than measured.
//
// Same-origin with the page it serves, so no CORS headers are needed for the
// app itself; they are sent anyway so the canvas editor (a different origin)
// can point `ephemerisEndpoint` here while a design is being worked on.

import { CENTERS, horizonsUrl, mapConcurrent, parseHorizonsPlacement } from '../server/horizons.js'

// A placement for a fixed body at a fixed instant never changes, so anything
// already fetched can be answered from memory. Per-instance and lost on a cold
// start — a real cache would need Redis or KV, but this alone collapses repeat
// readings of the same chart from ~20s to nothing.
const memo = new Map()
export const MEMO_LIMIT = 5000
export const MAX_BODIES = 16
export const MAX_BODY_BYTES = 64 * 1024
export const WINDOW_MS = 60_000
export const RATE_LIMIT = 30
const RATE_LIMIT_MAP_MAX = 2000
const requests = new Map()

function configuredOrigins() {
  return String(process.env.SKY_ORIGIN || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(origin => origin && origin !== '*')
}

function applyCors(request, response) {
  const allowed = configuredOrigins()
  if (!allowed.length) return
  const origin = request.headers?.origin
  const matched = origin
    ? (allowed.includes(origin) ? origin : null)
    : (allowed.length === 1 ? allowed[0] : null)
  if (!matched) return
  response.setHeader('access-control-allow-origin', matched)
  response.setHeader('vary', 'Origin')
  response.setHeader('access-control-allow-methods', 'POST, GET, OPTIONS')
  response.setHeader('access-control-allow-headers', 'content-type')
  response.setHeader('access-control-max-age', '86400')
}

function allowedOrigin(request) {
  const origin = request.headers?.origin
  if (!origin) return true
  if (configuredOrigins().includes(origin)) return true
  try {
    const originHost = new URL(origin).host
    const requestHost = String(request.headers?.['x-forwarded-host'] || request.headers?.host || '').split(',')[0].trim()
    return Boolean(requestHost) && originHost === requestHost
  } catch {
    return false
  }
}

function checkRateLimit(request) {
  const now = Date.now()
  const ip = String(request.headers?.['x-forwarded-for'] || request.socket?.remoteAddress || 'unknown').split(',')[0].trim() || 'unknown'
  const bucket = requests.get(ip)
  if (bucket && now - bucket.start < WINDOW_MS && bucket.count >= RATE_LIMIT) {
    return { limited: true, retryAfter: Math.max(1, Math.ceil((WINDOW_MS - (now - bucket.start)) / 1000)) }
  }
  const next = !bucket || now - bucket.start >= WINDOW_MS ? { start: now, count: 1 } : { ...bucket, count: bucket.count + 1 }
  requests.delete(ip)
  requests.set(ip, next)
  if (requests.size > RATE_LIMIT_MAP_MAX) {
    for (const [key, value] of requests) {
      if (now - value.start >= WINDOW_MS) requests.delete(key)
    }
    while (requests.size > RATE_LIMIT_MAP_MAX) {
      const oldest = requests.keys().next().value
      if (oldest === undefined) break
      requests.delete(oldest)
    }
  }
  return { limited: false, retryAfter: 0 }
}

function quantizeTimestamp(date) {
  return new Date(Math.floor(date.getTime() / 1000) * 1000).toISOString()
}

function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('A JSON request body is required.')
  const timestamp = new Date(body.timestamp)
  if (!Number.isFinite(timestamp.getTime())) throw new Error('A valid ISO timestamp is required.')
  if (!Array.isArray(body.bodies) || !body.bodies.length || body.bodies.length > MAX_BODIES) {
    throw new Error(`Supply between 1 and ${MAX_BODIES} bodies.`)
  }
  body.bodies.forEach(item => {
    if (!/^\d+;?$/.test(item?.command)) throw new Error('Every body requires a numeric Horizons command.')
  })
  const frame = body.frame || body.center || 'heliocentric'
  if (typeof frame !== 'string' || !Object.hasOwn(CENTERS, frame)) throw new Error('Frame must be heliocentric or geocentric.')
  return { timestamp: quantizeTimestamp(timestamp), bodies: body.bodies, frame }
}

function setMemo(key, value) {
  if (memo.has(key)) {
    memo.delete(key)
  } else if (memo.size >= MEMO_LIMIT) {
    const oldestKey = memo.keys().next().value
    if (oldestKey !== undefined) memo.delete(oldestKey)
  }
  memo.set(key, value)
}

async function placement(command, timestamp, frame) {
  const key = `${command}|${timestamp}|${frame}`
  const cached = memo.get(key)
  if (cached) {
    memo.delete(key)
    memo.set(key, cached)
    return cached
  }

  // Horizons is a shared public service and throttles a burst; a 429 or a 5xx
  // means wait, not fail. Without this one throttled body fails a whole batch,
  // which the client then reports as a lost reading.
  let payload
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 500 * 2 ** (attempt - 1)))
    const response = await fetch(horizonsUrl(command, timestamp, frame), { signal: AbortSignal.timeout(20000) })
    if (response.ok) { payload = await response.json(); break }
    if (response.status !== 429 && response.status < 500) throw new Error(`Horizons request failed with HTTP ${response.status}.`)
    if (attempt === 2) throw new Error(`Horizons is unavailable (HTTP ${response.status}).`)
  }
  const position = parseHorizonsPlacement(payload)
  const result = {
    command, ...position, timestamp,
    center: frame, origin: CENTERS[frame], frame: 'apparent ecliptic-of-date', source: 'NASA/JPL Horizons',
  }
  setMemo(key, result)
  return result
}

export default async function handler(request, response) {
  applyCors(request, response)

  if (request.method === 'OPTIONS') return response.status(204).end()
  if (request.method === 'GET') return response.status(200).json({ ok: true, service: 'codex-ephemeris', cached: memo.size })
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed.' })

  if (!allowedOrigin(request)) {
    response.setHeader('cache-control', 'no-store')
    return response.status(403).json({ error: 'Cross-origin ephemeris requests are not allowed.' })
  }

  const limit = checkRateLimit(request)
  if (limit.limited) {
    response.setHeader('retry-after', String(limit.retryAfter))
    response.setHeader('cache-control', 'no-store')
    return response.status(429).json({ error: 'Ephemeris rate limit reached. Try again shortly.' })
  }

  if (typeof request.body === 'string' && Buffer.byteLength(request.body, 'utf8') > MAX_BODY_BYTES) {
    response.setHeader('cache-control', 'no-store')
    return response.status(413).json({ error: 'Request body is too large.' })
  }

  let input
  try {
    const body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      response.setHeader('cache-control', 'no-store')
      return response.status(400).json({ error: 'A JSON request body is required.' })
    }
    if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY_BYTES) {
      response.setHeader('cache-control', 'no-store')
      return response.status(413).json({ error: 'Request body is too large.' })
    }
    input = validate(body)
  } catch (error) {
    response.setHeader('cache-control', 'no-store')
    return response.status(400).json({ error: error.message || 'Invalid ephemeris request.' })
  }

  try {
    const uniqueCommands = [...new Set(input.bodies.map(item => item.command))]
    // Two at a time: Horizons is a shared public service and the client already
    // batches, so this stays polite without making a reading feel slow.
    const uniquePlacements = await mapConcurrent(uniqueCommands, 2, command => placement(command, input.timestamp, input.frame))
    const byCommand = new Map(uniquePlacements.map(item => [item.command, item]))
    const placements = input.bodies.map(item => ({ ...byCommand.get(item.command), seat: item.seat ?? null, name: item.name ?? null }))
    // An ephemeris for a past instant is immutable; let the CDN and the browser
    // keep it. Readings for "now" vary by the minute, which the timestamp in the
    // request body already distinguishes.
    response.setHeader('cache-control', 'public, max-age=31536000, immutable')
    return response.status(200).json({ timestamp: input.timestamp, frame: input.frame, placements, source: 'NASA/JPL Horizons' })
  } catch (error) {
    response.setHeader('cache-control', 'no-store')
    return response.status(502).json({ error: error.message || 'Horizons upstream request failed.' })
  }
}
