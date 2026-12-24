import { runStage2Alchemist } from '../ai-alchemist.js'
import { HttpError, MAX_BODY_BYTES, isPlainObject, parseBodyInput } from './http.js'

const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
}

export function isAllowedOrigin(headers = {}) {
  const origin = headers.origin
  if (!origin) return true
  try {
    const originHost = new URL(origin).host
    const requestHost = String(headers['x-forwarded-host'] || headers.host || '').split(',')[0].trim()
    return Boolean(requestHost) && originHost === requestHost
  } catch {
    return false
  }
}

function buildResponse(status, body, extraHeaders = {}) {
  return {
    status,
    headers: {
      ...BASE_HEADERS,
      ...extraHeaders,
    },
    body,
  }
}

export async function handleSynthesizeRequest(
  request,
  {
    enforceOrigin = false,
    rateLimiter = null,
    requireRemoteProvider = false,
    allowLocalEngine = !requireRemoteProvider,
    maxBodyBytes = MAX_BODY_BYTES,
    env = process.env,
    runAlchemist = runStage2Alchemist,
    alchemistOptions = {},
  } = {},
) {
  const method = String(request?.method || '').toUpperCase()
  if (method !== 'POST') {
    return buildResponse(405, { ok: false, error: 'Method not allowed.' })
  }

  if (enforceOrigin && !isAllowedOrigin(request.headers || {})) {
    return buildResponse(403, { ok: false, error: 'Cross-origin synthesis requests are not allowed.' })
  }

  if (rateLimiter) {
    const { limited, retryAfterSeconds } = rateLimiter.check(request.headers || {})
    if (limited) {
      return buildResponse(
        429,
        { ok: false, error: 'Synthesis limit reached. Try again later.' },
        { 'retry-after': String(retryAfterSeconds) },
      )
    }
  }

  let body
  try {
    if (request.bodyError) throw request.bodyError
    body = parseBodyInput(request.body, maxBodyBytes)
  } catch (error) {
    if (error instanceof HttpError && error.status === 413) {
      return buildResponse(413, { ok: false, error: 'The synthesis packet is too large.' })
    }
    return buildResponse(400, { ok: false, error: 'A JSON synthesis packet is required.' })
  }

  if (!isPlainObject(body)) {
    return buildResponse(400, { ok: false, error: 'A JSON synthesis packet is required.' })
  }

  const packet = body.packet !== undefined ? body.packet : body
  if (!isPlainObject(packet)) {
    return buildResponse(400, { ok: false, error: 'A valid synthesis packet is required.' })
  }

  const hasRemoteProvider = Boolean(env?.GEMINI_API_KEY || env?.OPENROUTER_API_KEY)
  if (requireRemoteProvider && !hasRemoteProvider) {
    return buildResponse(503, { ok: false, error: 'AI synthesis is not configured for this deployment.' })
  }

  let preferredEngine = 'auto'
  if (body.preferredEngine === 'openrouter') {
    preferredEngine = 'openrouter'
  } else if (body.preferredEngine === 'lmstudio' && allowLocalEngine) {
    preferredEngine = 'lmstudio'
  }

  try {
    const result = await runAlchemist({
      packet,
      preferredEngine,
      bypassCache: Boolean(body.bypassCache),
      ...alchemistOptions,
    })
    return buildResponse(200, result)
  } catch (error) {
    if (error?.status === 503 || error?.code === 'AI_NOT_CONFIGURED') {
      return buildResponse(503, {
        ok: false,
        error: error.message || 'AI synthesis is not configured for this deployment.',
      })
    }
    return buildResponse(502, {
      ok: false,
      error: error?.message || 'The configured AI provider could not complete synthesis.',
    })
  }
}
