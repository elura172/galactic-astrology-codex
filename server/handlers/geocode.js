import { createHash } from 'node:crypto'

export const GEOCODE_SUCCESS_CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400'

export function normalizeGeocodeQuery(query) {
  return String(query || '').normalize('NFC').trim().toLocaleLowerCase()
}

export function geocodeCacheKey(query) {
  return createHash('sha256').update(normalizeGeocodeQuery(query)).digest('hex')
}

function mapOpenMeteoResults(data) {
  return (data?.results || []).map(item => ({
    id: item.id,
    name: item.name,
    admin1: item.admin1 || '',
    country: item.country || '',
    latitude: item.latitude,
    longitude: item.longitude,
    elevation: item.elevation,
    timezone: item.timezone || 'UTC',
    countryCode: item.country_code || '',
    displayName: [
      item.name,
      item.admin1 && item.admin1 !== item.name ? item.admin1 : null,
      item.country,
    ]
      .filter(Boolean)
      .join(', '),
  }))
}

function buildResponse(status, body, { extraHeaders = {}, successCacheControl = GEOCODE_SUCCESS_CACHE_CONTROL } = {}) {
  const isError = status >= 400
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': isError ? 'no-store' : successCacheControl,
      ...extraHeaders,
    },
    body,
  }
}

export async function handleGeocodeRequest(
  request,
  {
    cache = null,
    rateLimiter = null,
    fetchImpl = fetch,
    timeoutMs = 6000,
    successCacheControl = GEOCODE_SUCCESS_CACHE_CONTROL,
  } = {},
) {
  const method = String(request?.method || '').toUpperCase()
  if (method !== 'GET') {
    return buildResponse(405, { error: 'Method not allowed.' }, { successCacheControl })
  }

  const query = String(request?.query?.q ?? request?.query?.name ?? '').trim()
  if (query.length < 2) {
    return buildResponse(200, { query, results: [] }, { successCacheControl })
  }
  if (query.length > 100) {
    return buildResponse(400, { error: 'Query is too long.' }, { successCacheControl })
  }

  if (rateLimiter) {
    const { limited, retryAfterSeconds } = rateLimiter.check(request.headers || {})
    if (limited) {
      return buildResponse(
        429,
        { error: 'City search limit reached. Try again shortly.' },
        {
          extraHeaders: { 'retry-after': String(retryAfterSeconds) },
          successCacheControl,
        },
      )
    }
  }

  const key = geocodeCacheKey(query)
  if (cache) {
    const cached = await cache.get(key)
    if (cached !== undefined) {
      return buildResponse(200, { query, results: cached }, { successCacheControl })
    }
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`
    const upstream = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) })
    if (!upstream.ok) {
      return buildResponse(
        502,
        { query, results: [], error: `Geocoding unavailable (HTTP ${upstream.status}).` },
        { successCacheControl },
      )
    }
    const data = await upstream.json()
    const results = mapOpenMeteoResults(data)
    if (cache) {
      await cache.set(key, results)
    }
    return buildResponse(200, { query, results }, { successCacheControl })
  } catch (error) {
    return buildResponse(
      502,
      { query, results: [], error: error?.message || 'Geocoding unavailable.' },
      { successCacheControl },
    )
  }
}
