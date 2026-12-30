import { julianDate } from './chart.js'

export const HORIZONS_ENDPOINT = 'https://ssd.jpl.nasa.gov/api/horizons.api'

// Sun body centre vs Earth body centre.
// The Codex is drawn from the Sun (500@10), not from the barycentre, which sits
// about 0.013° away and is a different origin.
export const CENTERS = {
  heliocentric: '500@10',
  geocentric: '500@399',
}

export const DEFAULT_CENTER = CENTERS.heliocentric

export function centerFor(frame) {
  if (!frame) return DEFAULT_CENTER
  if (typeof frame === 'string' && Object.hasOwn(CENTERS, frame)) return CENTERS[frame]
  if (typeof frame === 'string' && Object.values(CENTERS).includes(frame)) return frame
  throw new TypeError(`Unknown frame "${frame}" — expected heliocentric or geocentric.`)
}

function toHorizonsJulianDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) throw new TypeError('Timestamp must be a valid ISO date.')
  return julianDate(date)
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
    EPHEM_TYPE: 'OBSERVER', CENTER: `'${centerCode}'`, TLIST: `'${toHorizonsJulianDate(timestamp).toFixed(8)}'`,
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

function sleepWithSignal(ms, signal) {
  if (signal?.aborted) return Promise.reject(new DOMException('The ephemeris calculation was cancelled.', 'AbortError'))
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('The ephemeris calculation was cancelled.', 'AbortError'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export async function fetchEphemerisBatch({
  endpoint = '/api/ephemeris',
  timestamp,
  bodies,
  frame = 'heliocentric',
  signal,
  fetcher = fetch,
  attempts = 3,
  timeoutMs = 30000,
  retryDelayMs = 400,
}) {
  let last
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (signal?.aborted) throw new DOMException('The ephemeris calculation was cancelled.', 'AbortError')
    if (attempt) await sleepWithSignal(retryDelayMs * 2 ** (attempt - 1), signal)
    const attemptController = new AbortController()
    const onCallerAbort = () => {
      attemptController.abort(signal.reason ?? new DOMException('The ephemeris calculation was cancelled.', 'AbortError'))
    }
    if (signal) signal.addEventListener('abort', onCallerAbort, { once: true })
    const timeoutId = timeoutMs > 0
      ? setTimeout(() => attemptController.abort(new DOMException('The ephemeris request timed out.', 'TimeoutError')), timeoutMs)
      : null
    try {
      const response = await fetcher(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: attemptController.signal,
        body: JSON.stringify({ timestamp, bodies, frame }),
      })
      const data = await response.json().catch(() => ({}))
      if (response.ok) return data
      // Non-transient 4xx responses (except 408 Request Timeout and 429 Too Many Requests) are final.
      const error = new Error(data.error || `The ephemeris could not be opened (HTTP ${response.status}).`)
      error.status = response.status
      error.final = response.status !== 408 && response.status !== 429 && response.status < 500
      throw error
    } catch (error) {
      if (signal?.aborted || error?.name === 'AbortError' || error?.final) throw error
      last = error
    } finally {
      if (timeoutId !== null) clearTimeout(timeoutId)
      if (signal) signal.removeEventListener('abort', onCallerAbort)
    }
  }
  throw last
}

export async function fetchEphemerisBatches({
  timestamp,
  bodies,
  frame = 'geocentric',
  batchSize = 8,
  signal,
  fetcher = fetch,
  endpoint = '/api/ephemeris',
  onProgress = () => {},
  attempts = 3,
  timeoutMs = 30000,
  retryDelayMs = 400,
}) {
  const placements = []
  for (let start = 0; start < bodies.length; start += batchSize) {
    if (signal?.aborted) throw new DOMException('The ephemeris calculation was cancelled.', 'AbortError')
    const batch = bodies.slice(start, start + batchSize)
    const result = await fetchEphemerisBatch({
      endpoint,
      timestamp,
      bodies: batch,
      frame,
      signal,
      fetcher,
      attempts,
      timeoutMs,
      retryDelayMs,
    })
    placements.push(...result.placements)
    onProgress({ completed: placements.length, total: bodies.length, placements: [...placements] })
  }
  return { timestamp, frame, placements, source: 'NASA/JPL Horizons' }
}
