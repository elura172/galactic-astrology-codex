import { handleGeocodeRequest } from '../server/handlers/geocode.js'
import { createMemoryCache, createRateLimiter, sendVercelResponse } from '../server/handlers/http.js'

const WINDOW_MS = 60_000
const LIMIT = 40
const MEMO_LIMIT = 500

export function createGeocodeHandler(options = {}) {
  const cache = options.cache ?? createMemoryCache(MEMO_LIMIT)
  const rateLimiter =
    options.rateLimiter === undefined
      ? createRateLimiter({ windowMs: WINDOW_MS, limit: LIMIT })
      : options.rateLimiter

  return async function geocodeHandler(request, response) {
    const result = await handleGeocodeRequest(
      {
        method: request.method,
        headers: request.headers || {},
        query: request.query || {},
      },
      {
        ...options,
        cache,
        rateLimiter,
      },
    )
    return sendVercelResponse(response, result)
  }
}

const defaultHandler = createGeocodeHandler()

export default async function handler(request, response) {
  return defaultHandler(request, response)
}
