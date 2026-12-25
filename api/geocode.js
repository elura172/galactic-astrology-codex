const memo = new Map()
const WINDOW_MS = 60_000
const LIMIT = 40
const requests = new Map()
const CACHE_TTL_MS = 60 * 60 * 1000
const MAX_CACHE_ENTRIES = 500
const MAX_RETRIES = 2
const RETRY_DELAYS_MS = [200, 400]
const UPSTREAM_TIMEOUT_MS = 2500

function json(response, status, value, { cacheable } = {}) {
  const shouldCache =
    cacheable ?? (status === 200 && Array.isArray(value?.results) && value.results.length > 0)
  response.setHeader(
    'cache-control',
    shouldCache ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'no-store'
  )
  return response.status(status).json(value)
}

function isRetryableStatus(status) {
  return status === 429 || status >= 500
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function fetchUpstreamWithRetries(url) {
  let lastError = null
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const upstream = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) })
      if (upstream.ok) return upstream
      lastError = new Error(`Geocoding unavailable (HTTP ${upstream.status}).`)
      if (!isRetryableStatus(upstream.status) || attempt === MAX_RETRIES) {
        throw lastError
      }
    } catch (error) {
      lastError = error
      if (attempt === MAX_RETRIES) throw lastError
      if (error?.message?.startsWith('Geocoding unavailable (HTTP ')) {
        const status = Number(error.message.match(/HTTP (\d+)/)?.[1])
        if (Number.isFinite(status) && !isRetryableStatus(status)) throw error
      }
    }
    await sleep(RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1])
  }
  throw lastError || new Error('Geocoding unavailable.')
}

export default async function handler(request, response) {
  if (request.method !== 'GET') return json(response, 405, { error: 'Method not allowed.' })
  const query = String(request.query?.q || request.query?.name || '').trim()
  if (query.length < 2) return json(response, 200, { query, results: [] }, { cacheable: true })
  if (query.length > 100) return json(response, 400, { error: 'Query is too long.' })

  const now = Date.now()
  const address = String(request.headers?.['x-forwarded-for'] || 'unknown').split(',')[0].trim()
  const bucket = requests.get(address)
  if (bucket && now - bucket.start < WINDOW_MS && bucket.count >= LIMIT) {
    response.setHeader('retry-after', String(Math.ceil((WINDOW_MS - (now - bucket.start)) / 1000)))
    return json(response, 429, { error: 'City search limit reached. Try again shortly.' })
  }
  requests.set(address, !bucket || now - bucket.start >= WINDOW_MS ? { start: now, count: 1 } : { ...bucket, count: bucket.count + 1 })
  if (requests.size > 2000) {
    for (const [key, value] of requests) if (now - value.start >= WINDOW_MS) requests.delete(key)
  }

  const cacheKey = query.toLocaleLowerCase()
  const cached = memo.get(cacheKey)
  if (cached) {
    if (cached.expiresAt > now && Array.isArray(cached.results) && cached.results.length > 0) {
      return json(response, 200, { query, results: cached.results })
    }
    memo.delete(cacheKey)
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`
    const upstream = await fetchUpstreamWithRetries(url)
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
      if (memo.size >= MAX_CACHE_ENTRIES) {
        const pruneNow = Date.now()
        for (const [key, entry] of memo) {
          if (entry.expiresAt <= pruneNow) memo.delete(key)
        }
        if (memo.size >= MAX_CACHE_ENTRIES) memo.clear()
      }
      memo.set(cacheKey, { results, expiresAt: Date.now() + CACHE_TTL_MS })
    }
    return json(response, 200, { query, results })
  } catch (error) {
    return json(response, 502, { query, results: [], error: error.message || 'Geocoding unavailable.' })
  }
}
