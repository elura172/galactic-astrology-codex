import { createHash } from 'node:crypto'

export const HORIZONS_ENDPOINT = 'https://ssd.jpl.nasa.gov/api/horizons.api'

// The Codex is read from the Sun by default in the phone interface,
// and supports both heliocentric and geocentric reference frames.
export const CENTERS = {
  heliocentric: '500@10',
  geocentric: '500@399',
}
export const DEFAULT_CENTER = CENTERS.heliocentric

export function centerFor(frame) {
  if (!frame) return DEFAULT_CENTER
  if (CENTERS[frame]) return CENTERS[frame]
  if (Object.values(CENTERS).includes(frame)) return frame
  throw new TypeError(`Unknown frame "${frame}" — expected heliocentric or geocentric.`)
}

export function julianDate(value) {
  const milliseconds = new Date(value).getTime()
  if (!Number.isFinite(milliseconds)) throw new TypeError('Timestamp must be a valid ISO date.')
  return milliseconds / 86400000 + 2440587.5
}

// JPL Horizons planet-center ephemerides start at different historical epochs
// (Mars/Jupiter/Uranus in Jan 1600, Saturn Dec 30 1749, Neptune/Pluto Jan 1800).
// Before those cutoffs, planetary system barycenters (4..9) span millennia and
// match planet-center ecliptic longitude to <0.0001°.
const PLANET_BARYCENTER_FALLBACK = {
  '499': { barycenter: '4', minUtcMs: Date.UTC(1600, 0, 2) },
  '599': { barycenter: '5', minUtcMs: Date.UTC(1600, 0, 11) },
  '699': { barycenter: '6', minUtcMs: Date.UTC(1749, 11, 31) },
  '799': { barycenter: '7', minUtcMs: Date.UTC(1600, 0, 5) },
  '899': { barycenter: '8', minUtcMs: Date.UTC(1800, 0, 2) },
  '999': { barycenter: '9', minUtcMs: Date.UTC(1800, 0, 3) },
}

export function resolveHorizonsCommand(command, timestamp) {
  const rule = PLANET_BARYCENTER_FALLBACK[command]
  if (!rule) return command
  const ms = new Date(timestamp).getTime()
  if (Number.isFinite(ms) && ms < rule.minUtcMs) {
    return rule.barycenter
  }
  return command
}

export function horizonsUrl(command, timestamp, frame = 'geocentric') {
  if (!/^\d+;?$/.test(command)) throw new TypeError('Horizons command must be a numeric major-body ID or small-body number followed by a semicolon.')
  const centerCode = centerFor(frame)
  const resolvedCommand = resolveHorizonsCommand(command, timestamp)
  const parameters = new URLSearchParams({
    format: 'json', COMMAND: `'${resolvedCommand}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES',
    EPHEM_TYPE: 'OBSERVER', CENTER: `'${centerCode}'`, TLIST: `'${julianDate(timestamp).toFixed(8)}'`,
    TLIST_TYPE: 'JD', TIME_TYPE: 'UT', TIME_DIGITS: 'FRACSEC', QUANTITIES: "'31'", CSV_FORMAT: 'YES',
  })
  return `${HORIZONS_ENDPOINT}?${parameters}`
}

export function parseHorizonsPlacement(payload) {
  if (payload.error) throw new Error(`Horizons: ${payload.error}`)
  const table = payload.result?.match(/\$\$SOE\s*\n([^\n]+)\n\$\$EOE/)?.[1]
  const errorMatch = payload.result?.match(/No ephemeris for target/i)
  if (errorMatch) throw new Error('Horizons: No ephemeris for target')
  if (!table) throw new Error('Horizons returned no ephemeris row.')
  const fields = table.split(',').map(field => field.trim()).filter(Boolean)
  const longitude = Number(fields.at(-2))
  const latitude = Number(fields.at(-1))
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) throw new Error('Horizons returned an invalid ecliptic position.')
  return { longitude, latitude }
}

export function cacheKey(command, timestamp, frame = 'geocentric') {
  const centerCode = centerFor(frame)
  return createHash('sha256').update(`${command}|${new Date(timestamp).toISOString()}|${centerCode}|31`).digest('hex')
}

export const DEFAULT_ATTEMPT_TIMEOUT_MS = 5500
export const DEFAULT_BATCH_DEADLINE_MS = 25000

export class EphemerisError extends Error {
  constructor(message, status = 502, options = {}) {
    super(message, options.cause ? { cause: options.cause } : undefined)
    this.name = 'EphemerisError'
    this.status = status
    this.retryable = Boolean(options.retryable)
  }
}

export function validationError(message) {
  return new EphemerisError(message, 400, { retryable: false })
}

export function upstreamError(message, status = 502, options = {}) {
  return new EphemerisError(message, status, options)
}

export function classifyProxyError(error) {
  if (error instanceof EphemerisError && Number.isInteger(error.status) && error.status >= 400 && error.status < 600) {
    return { status: error.status, message: error.message }
  }
  if (error instanceof SyntaxError) {
    return { status: 400, message: error.message || 'Invalid JSON request body.' }
  }
  if (error?.name === 'TimeoutError' || error?.code === 'ETIMEDOUT' || error?.name === 'AbortError') {
    return { status: 504, message: error.message || 'Horizons request timed out.' }
  }
  if (error instanceof TypeError) {
    return { status: 503, message: error.message || 'Horizons network request failed.' }
  }
  return { status: 502, message: error?.message || 'Horizons upstream request failed.' }
}

function defaultSleep(ms, signal) {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason || new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(timer)
      reject(signal.reason || new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function mapUpstreamStatus(status) {
  if (status === 429) return { status: 429, retryable: true }
  if (status === 408 || status === 504) return { status: 504, retryable: true }
  if (status === 503) return { status: 503, retryable: true }
  if (status === 502) return { status: 502, retryable: true }
  if (status >= 500) return { status: 503, retryable: true }
  return { status: 502, retryable: false }
}

export async function fetchHorizonsWithRetry(url, {
  fetcher = fetch,
  attempts = 3,
  attemptTimeoutMs = DEFAULT_ATTEMPT_TIMEOUT_MS,
  deadlineAt = null,
  baseDelayMs = 300,
  maxDelayMs = 2000,
  sleep = defaultSleep,
  random = Math.random,
  signal = null,
} = {}) {
  let lastError
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (signal?.aborted) throw signal.reason || new DOMException('Horizons request aborted.', 'AbortError')

    if (deadlineAt != null) {
      const remaining = deadlineAt - Date.now()
      if (remaining <= 0) throw upstreamError('Horizons batch deadline exceeded.', 504)
    }

    if (attempt > 0) {
      const expDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1))
      const delayMs = Math.round(expDelay * (0.5 + random() * 0.5))
      if (deadlineAt != null) {
        const remaining = deadlineAt - Date.now()
        if (remaining <= delayMs + 50) throw upstreamError('Horizons batch deadline exceeded.', 504)
      }
      await sleep(delayMs, signal)
      if (deadlineAt != null && deadlineAt - Date.now() <= 0) {
        throw upstreamError('Horizons batch deadline exceeded.', 504)
      }
    }

    const remaining = deadlineAt != null ? deadlineAt - Date.now() : attemptTimeoutMs
    if (remaining <= 0) throw upstreamError('Horizons batch deadline exceeded.', 504)
    const timeoutMs = Math.max(1, Math.min(attemptTimeoutMs, remaining))
    const timeoutSignal = AbortSignal.timeout(timeoutMs)
    const attemptSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal

    try {
      const response = await fetcher(url, { signal: attemptSignal })
      if (response.ok) {
        try {
          return await response.json()
        } catch (parseError) {
          throw upstreamError('Horizons returned invalid JSON.', 502, { retryable: true, cause: parseError })
        }
      }
      const mapped = mapUpstreamStatus(response.status)
      const message = mapped.retryable
        ? `Horizons is unavailable (HTTP ${response.status}).`
        : `Horizons request failed with HTTP ${response.status}.`
      const error = upstreamError(message, mapped.status, { retryable: mapped.retryable })
      if (!mapped.retryable) throw error
      lastError = error
    } catch (error) {
      if (signal?.aborted) throw error
      if (error instanceof EphemerisError) {
        if (!error.retryable) throw error
        lastError = error
      } else if (error?.name === 'TimeoutError' || error?.code === 'ETIMEDOUT' || error?.name === 'AbortError') {
        lastError = upstreamError('Horizons request timed out.', 504, { retryable: true, cause: error })
      } else if (error instanceof TypeError) {
        lastError = upstreamError(`Horizons network error: ${error.message}`, 503, { retryable: true, cause: error })
      } else {
        throw upstreamError(error?.message || 'Horizons upstream request failed.', 502, { retryable: false, cause: error })
      }
    }
  }
  throw lastError || upstreamError('Horizons is unavailable.', 503)
}

export async function mapConcurrent(items, limit, operation) {
  const output = new Array(items.length)
  let cursor = 0
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++
      output[index] = await operation(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return output
}
