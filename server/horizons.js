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
  if (typeof frame === 'string' && Object.hasOwn(CENTERS, frame)) return CENTERS[frame]
  if (typeof frame === 'string' && Object.values(CENTERS).includes(frame)) return frame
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

export const DEFAULT_HORIZONS_CONCURRENCY = 6
export const MAX_HORIZONS_CONCURRENCY = 8

export function resolveHorizonsConcurrency(value = process.env.HORIZONS_CONCURRENCY) {
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_HORIZONS_CONCURRENCY
  return Math.min(parsed, MAX_HORIZONS_CONCURRENCY)
}

export async function fetchHorizonsWithRetry(url, {
  fetcher = fetch,
  attempts = 3,
  baseDelayMs = 500,
  timeoutMs = 20000,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt) await sleep(baseDelayMs * 2 ** (attempt - 1))
    const response = await fetcher(url, { signal: AbortSignal.timeout(timeoutMs) })
    if (response.ok) return response.json()
    if (response.status !== 429 && response.status < 500) {
      throw new Error(`Horizons request failed with HTTP ${response.status}.`)
    }
    if (attempt === attempts - 1) {
      throw new Error(`Horizons is unavailable (HTTP ${response.status}).`)
    }
  }
}

export function dedupeInFlight(inFlightMap, key, factory) {
  const existing = inFlightMap.get(key)
  if (existing) return existing
  const promise = Promise.resolve().then(factory).finally(() => {
    if (inFlightMap.get(key) === promise) inFlightMap.delete(key)
  })
  inFlightMap.set(key, promise)
  return promise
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
