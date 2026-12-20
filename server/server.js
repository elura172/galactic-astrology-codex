import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cacheKey, horizonsUrl, mapConcurrent, parseHorizonsPlacement } from './horizons.js'
import { runStage2Alchemist } from './ai-alchemist.js'

const port = Number(process.env.SKY_PORT || 8787)
const cacheDirectory = new URL('../.cache/ephemeris/', import.meta.url)
const geocodeCacheDirectory = new URL('../.cache/geocode/', import.meta.url)
await mkdir(cacheDirectory, { recursive: true })
await mkdir(geocodeCacheDirectory, { recursive: true })

const GEOCODE_CACHE_TTL_MS = 60 * 60 * 1000
const GEOCODE_MAX_RETRIES = 2
const GEOCODE_RETRY_DELAYS_MS = [200, 400]
const GEOCODE_UPSTREAM_TIMEOUT_MS = 2500

function json(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  response.end(JSON.stringify(body))
}

function geocodeCacheKey(query) {
  return query.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '_').slice(0, 60)
}

function isRetryableGeocodeStatus(status) {
  return status === 429 || status >= 500
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function geocodeCity(
  query,
  {
    cacheDir = geocodeCacheDirectory.pathname,
    fetcher = fetch,
    ttlMs = GEOCODE_CACHE_TTL_MS,
    retryDelaysMs = GEOCODE_RETRY_DELAYS_MS,
    timeoutMs = GEOCODE_UPSTREAM_TIMEOUT_MS,
    now = () => Date.now(),
  } = {}
) {
  const safeKey = geocodeCacheKey(query)
  const path = join(cacheDir, `${safeKey}.json`)
  try {
    const cached = JSON.parse(await readFile(path, 'utf8'))
    if (
      cached &&
      !Array.isArray(cached) &&
      Array.isArray(cached.results) &&
      cached.results.length > 0 &&
      typeof cached.expiresAt === 'number' &&
      cached.expiresAt > now()
    ) {
      return cached.results
    }
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error
  }

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`
  let upstream = null
  let lastError = null

  for (let attempt = 0; attempt <= GEOCODE_MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetcher(url, { signal: AbortSignal.timeout(timeoutMs) })
      if (response.ok) {
        upstream = response
        break
      }
      lastError = new Error(`Geocoding failed with HTTP ${response.status}`)
      if (!isRetryableGeocodeStatus(response.status) || attempt === GEOCODE_MAX_RETRIES) {
        throw lastError
      }
    } catch (error) {
      lastError = error
      if (attempt === GEOCODE_MAX_RETRIES) throw lastError
      if (error?.message?.startsWith('Geocoding failed with HTTP ')) {
        const status = Number(error.message.match(/HTTP (\d+)/)?.[1])
        if (Number.isFinite(status) && !isRetryableGeocodeStatus(status)) throw error
      }
    }
    const delay = retryDelaysMs[attempt] ?? retryDelaysMs[retryDelaysMs.length - 1] ?? 0
    if (delay > 0) await sleep(delay)
  }

  if (!upstream) throw lastError || new Error('Geocoding unavailable.')

  const data = await upstream.json()
  const results = (data.results || []).map(item => ({
    id: item.id,
    name: item.name,
    admin1: item.admin1 || '',
    country: item.country || '',
    latitude: item.latitude,
    longitude: item.longitude,
    elevation: item.elevation,
    timezone: item.timezone || 'UTC',
    countryCode: item.country_code || '',
    displayName: [item.name, item.admin1 && item.admin1 !== item.name ? item.admin1 : null, item.country].filter(Boolean).join(', '),
  }))

  if (results.length > 0) {
    const cachedAt = now()
    await writeFile(
      path,
      JSON.stringify({ cachedAt, expiresAt: cachedAt + ttlMs, results }),
      { mode: 0o600 }
    )
  }
  return results
}

async function requestBody(request) {
  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > 250000) throw new Error('Request body is too large.')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function validate(body) {
  const timestamp = new Date(body.timestamp)
  if (!Number.isFinite(timestamp.getTime())) throw new Error('A valid ISO timestamp is required.')
  if (!Array.isArray(body.bodies) || !body.bodies.length || body.bodies.length > 110) throw new Error('Supply between 1 and 110 bodies.')
  body.bodies.forEach(item => {
    if (!/^\d+;?$/.test(item.command)) throw new Error('Every body requires a numeric Horizons command.')
  })
  const center = (body.center || body.frame) === 'heliocentric' ? 'heliocentric' : 'geocentric'
  return { timestamp: timestamp.toISOString(), bodies: body.bodies, center }
}

async function placement(body, timestamp, center = 'geocentric') {
  const path = join(cacheDirectory.pathname, `${cacheKey(body.command, timestamp, center)}.json`)
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const response = await fetch(horizonsUrl(body.command, timestamp, center), { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`Horizons request failed with HTTP ${response.status}.`)
  const position = parseHorizonsPlacement(await response.json())
  const result = {
    command: body.command, seat: body.seat ?? null, name: body.name ?? null, ...position, timestamp,
    center, frame: center === 'heliocentric' ? 'heliocentric ecliptic-of-date' : 'apparent ecliptic-of-date', source: 'NASA/JPL Horizons',
  }
  await writeFile(path, JSON.stringify(result), { mode: 0o600 })
  return result
}

export function createAppServer({ geocode = geocodeCity } = {}) {
  return createServer(async (request, response) => {
    const parsedUrl = new URL(request.url, `http://127.0.0.1:${port}`)
    if (request.method === 'GET' && parsedUrl.pathname === '/health') return json(response, 200, { ok: true, service: 'codex-ephemeris' })
    if (request.method === 'GET' && parsedUrl.pathname === '/api/geocode') {
      const query = (parsedUrl.searchParams.get('q') || parsedUrl.searchParams.get('name') || '').trim()
      if (query.length < 2) return json(response, 200, { query, results: [] })
      if (query.length > 100) return json(response, 400, { error: 'Query is too long.' })
      try {
        const results = await geocode(query)
        return json(response, 200, { query, results })
      } catch (error) {
        return json(response, 502, { query, results: [], error: error.message || 'Geocoding unavailable.' })
      }
    }
    if (request.method === 'POST' && parsedUrl.pathname === '/api/synthesize') {
      try {
        const body = await requestBody(request)
        const result = await runStage2Alchemist({
          packet: body.packet || body,
          preferredEngine: body.preferredEngine || 'auto',
          bypassCache: Boolean(body.bypassCache),
        })
        return json(response, 200, result)
      } catch (error) {
        return json(response, 500, { ok: false, error: error.message })
      }
    }
    if (request.method !== 'POST' || parsedUrl.pathname !== '/api/ephemeris') return json(response, 404, { error: 'Not found.' })
    try {
      const input = validate(await requestBody(request))
      const placements = await mapConcurrent(input.bodies, 2, body => placement(body, input.timestamp, input.center))
      return json(response, 200, { timestamp: input.timestamp, center: input.center, placements, source: 'NASA/JPL Horizons' })
    } catch (error) {
      return json(response, 400, { error: error.message })
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createAppServer().listen(port, '127.0.0.1', () => console.log(`Codex ephemeris service listening on http://127.0.0.1:${port}`))
}
