import { CENTERS, cacheKey, horizonsUrl, mapConcurrent, parseHorizonsPlacement } from '../horizons.js'
import { HttpError, MAX_BODY_BYTES, isPlainObject, parseBodyInput } from './http.js'

export const DEFAULT_EPHEMERIS_FRAME = 'heliocentric'

export function frameLabelFor(frame) {
  return frame === 'heliocentric' ? 'heliocentric ecliptic-of-date' : 'apparent ecliptic-of-date'
}

export function validateEphemerisBody(body) {
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'A JSON ephemeris request body is required.')
  }
  const timestamp = new Date(body.timestamp)
  if (!Number.isFinite(timestamp.getTime())) {
    throw new HttpError(400, 'A valid ISO timestamp is required.')
  }
  if (!Array.isArray(body.bodies) || !body.bodies.length || body.bodies.length > 110) {
    throw new HttpError(400, 'Supply between 1 and 110 bodies.')
  }
  for (const item of body.bodies) {
    if (!/^\d+;?$/.test(item?.command)) {
      throw new HttpError(400, 'Every body requires a numeric Horizons command.')
    }
  }
  if (body.frame !== undefined && !CENTERS[body.frame]) {
    throw new HttpError(400, 'Frame must be heliocentric or geocentric.')
  }
  if (body.center !== undefined && !CENTERS[body.center]) {
    throw new HttpError(400, 'Frame must be heliocentric or geocentric.')
  }
  const frame = body.frame || body.center || DEFAULT_EPHEMERIS_FRAME
  return { timestamp: timestamp.toISOString(), bodies: body.bodies, frame }
}

const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export async function fetchHorizonsPlacement(
  body,
  timestamp,
  frame,
  {
    cache = null,
    fetchImpl = fetch,
    timeoutMs = 20_000,
    maxAttempts = 3,
    retryBaseDelayMs = 500,
    sleep = defaultSleep,
  } = {},
) {
  const key = cacheKey(body.command, timestamp, frame)
  if (cache) {
    const cached = await cache.get(key)
    if (cached) {
      return {
        ...cached,
        center: frame,
        origin: CENTERS[frame],
        frame: frameLabelFor(frame),
        seat: body.seat ?? null,
        name: body.name ?? null,
      }
    }
  }

  // Horizons is a shared public service and throttles bursts; 429 or 5xx
  // means back off and retry rather than failing the whole batch.
  let payload
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) {
      await sleep(retryBaseDelayMs * 2 ** (attempt - 1))
    }
    let response
    try {
      response = await fetchImpl(horizonsUrl(body.command, timestamp, frame), {
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      if (attempt === maxAttempts - 1) {
        throw new HttpError(502, `Horizons is unavailable (${error.message || 'network error'}).`)
      }
      continue
    }
    if (response.ok) {
      payload = await response.json()
      break
    }
    if (response.status !== 429 && response.status < 500) {
      throw new HttpError(502, `Horizons request failed with HTTP ${response.status}.`)
    }
    if (attempt === maxAttempts - 1) {
      throw new HttpError(502, `Horizons is unavailable (HTTP ${response.status}).`)
    }
  }

  let position
  try {
    position = parseHorizonsPlacement(payload)
  } catch (error) {
    throw new HttpError(502, error.message || 'Horizons returned an invalid response.')
  }

  const result = {
    command: body.command,
    ...position,
    timestamp,
    center: frame,
    origin: CENTERS[frame],
    frame: frameLabelFor(frame),
    source: 'NASA/JPL Horizons',
  }

  if (cache) {
    await cache.set(key, result)
  }

  return { ...result, seat: body.seat ?? null, name: body.name ?? null }
}

export async function handleEphemerisRequest(
  request,
  {
    cache = null,
    fetchImpl = fetch,
    corsHeaders = {},
    timeoutMs = 20_000,
    maxAttempts = 3,
    retryBaseDelayMs = 500,
    sleep = defaultSleep,
    concurrency = 2,
    maxBodyBytes = MAX_BODY_BYTES,
  } = {},
) {
  const baseHeaders = { ...corsHeaders }
  const method = String(request?.method || '').toUpperCase()

  if (method === 'OPTIONS') {
    return { status: 204, headers: baseHeaders, body: null }
  }

  if (method === 'GET') {
    const body = { ok: true, service: 'codex-ephemeris' }
    if (cache && typeof cache.size === 'number') {
      body.cached = cache.size
    }
    return {
      status: 200,
      headers: {
        ...baseHeaders,
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
      body,
    }
  }

  if (method !== 'POST') {
    return {
      status: 405,
      headers: {
        ...baseHeaders,
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
      body: { error: 'Method not allowed.' },
    }
  }

  try {
    const rawBody = request.bodyError
      ? (() => { throw request.bodyError })()
      : parseBodyInput(request.body, maxBodyBytes)
    const input = validateEphemerisBody(rawBody)
    const placements = await mapConcurrent(input.bodies, concurrency, item =>
      fetchHorizonsPlacement(item, input.timestamp, input.frame, {
        cache,
        fetchImpl,
        timeoutMs,
        maxAttempts,
        retryBaseDelayMs,
        sleep,
      }),
    )
    return {
      status: 200,
      headers: {
        ...baseHeaders,
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=31536000, immutable',
      },
      body: {
        timestamp: input.timestamp,
        center: input.frame,
        frame: input.frame,
        placements,
        source: 'NASA/JPL Horizons',
      },
    }
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 400
    return {
      status,
      headers: {
        ...baseHeaders,
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
      body: { error: error.message || 'Ephemeris request failed.' },
    }
  }
}
