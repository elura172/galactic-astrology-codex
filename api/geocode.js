import { createInFlightMap, createLruCache, createRateLimiter } from '../server/api-state.js'

const memo = createLruCache(500)
const inFlight = createInFlightMap()
const rateLimiter = createRateLimiter({ windowMs: 60_000, limit: 40, maxEntries: 5000 })

function json(response, status, value) {
  response.setHeader(
    'cache-control',
    status === 200 ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'no-store'
  )
  return response.status(status).json(value)
}

export default async function handler(request, response) {
  if (request.method !== 'GET') return json(response, 405, { error: 'Method not allowed.' })
  const query = String(request.query?.q || request.query?.name || '').trim()
  if (query.length < 2) return json(response, 200, { query, results: [] })
  if (query.length > 100) return json(response, 400, { error: 'Query is too long.' })

  const address = String(request.headers?.['x-forwarded-for'] || 'unknown').split(',')[0].trim()
  const limitStatus = rateLimiter.check(address)
  if (!limitStatus.allowed) {
    response.setHeader('retry-after', String(limitStatus.retryAfterSeconds))
    return json(response, 429, { error: 'City search limit reached. Try again shortly.' })
  }

  const cacheKey = query.toLocaleLowerCase()
  const cached = memo.get(cacheKey)
  if (cached !== undefined) return json(response, 200, { query, results: cached })
  try {
    const results = await inFlight.run(cacheKey, async () => {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`
      const upstream = await fetch(url, { signal: AbortSignal.timeout(6000) })
      if (!upstream.ok) throw new Error(`Geocoding unavailable (HTTP ${upstream.status}).`)
      const data = await upstream.json()
      const mapped = (data.results || []).map(item => ({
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
      memo.set(cacheKey, mapped)
      return mapped
    })
    return json(response, 200, { query, results })
  } catch (error) {
    return json(response, 502, { query, results: [], error: error.message || 'Geocoding unavailable.' })
  }
}
