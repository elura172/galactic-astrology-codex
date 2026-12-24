import { createRateLimiter } from './_rate-limit.js'

const memo = new Map()
const WINDOW_MS = 60_000
const LIMIT = 40
const rateLimiter = createRateLimiter({ windowMs: WINDOW_MS, limit: LIMIT })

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

  const limitState = rateLimiter.check(request)
  if (limitState.limited) {
    response.setHeader('retry-after', String(limitState.retryAfterSeconds))
    return json(response, 429, { error: 'City search limit reached. Try again shortly.' })
  }

  const cacheKey = query.toLocaleLowerCase()
  if (memo.has(cacheKey)) return json(response, 200, { query, results: memo.get(cacheKey) })
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`
    const upstream = await fetch(url, { signal: AbortSignal.timeout(6000) })
    if (!upstream.ok) return json(response, 502, { query, results: [], error: `Geocoding unavailable (HTTP ${upstream.status}).` })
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
    if (memo.size >= 500) memo.clear()
    memo.set(cacheKey, results)
    return json(response, 200, { query, results })
  } catch (error) {
    return json(response, 502, { query, results: [], error: error.message || 'Geocoding unavailable.' })
  }
}
