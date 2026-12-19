import { PacketValidationError, runStage2Alchemist, validateSynthesisPacket } from '../server/ai-alchemist.js'

const WINDOW_MS = 10 * 60_000
const LIMIT = 10
const requests = new Map()
const MAX_BODY_BYTES = 250_000

function respond(response, status, payload) {
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')
  return response.status(status).json(payload)
}

function allowedOrigin(request) {
  const origin = request.headers.origin
  if (!origin) return true
  try {
    const originHost = new URL(origin).host
    const requestHost = String(request.headers['x-forwarded-host'] || request.headers.host || '').split(',')[0].trim()
    return originHost === requestHost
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

  let validatedPacket
  try {
    validatedPacket = validateSynthesisPacket(packet)
  } catch (error) {
    if (error instanceof PacketValidationError) {
      return respond(response, 400, { ok: false, error: error.message })
    }
    throw error
  }

  const hasRemoteProvider = Boolean(process.env.GEMINI_API_KEY || process.env.OPENROUTER_API_KEY)
  if (!hasRemoteProvider) return respond(response, 503, { ok: false, error: 'AI synthesis is not configured for this deployment.' })

  try {
    const result = await runStage2Alchemist({
      packet: validatedPacket,
      preferredEngine: body.preferredEngine === 'openrouter' ? 'openrouter' : 'auto',
      bypassCache: Boolean(body.bypassCache),
    })
    return respond(response, 200, result)
  } catch (error) {
    if (error instanceof PacketValidationError) {
      return respond(response, 400, { ok: false, error: error.message })
    }
    return respond(response, 502, { ok: false, error: error.message || 'The configured AI provider could not complete synthesis.' })
  }
}
