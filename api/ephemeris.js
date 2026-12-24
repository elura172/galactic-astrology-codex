// The Codex ephemeris service, as a Vercel function.
//
// This exists because the browser cannot reach JPL Horizons itself: Horizons
// sends no Access-Control-Allow-Origin and answers OPTIONS with 405, so every
// cross-origin fetch fails. Without a proxy the app falls through to fixtures
// and shows a sky that is illustrative rather than measured.

import { handleEphemerisRequest } from '../server/handlers/ephemeris.js'
import { createMemoryCache, sendVercelResponse } from '../server/handlers/http.js'

const MEMO_LIMIT = 5000

function defaultCorsHeaders(env = process.env) {
  return {
    'access-control-allow-origin': env.SKY_ORIGIN || '*',
    'access-control-allow-methods': 'POST, GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
  }
}

export function createEphemerisHandler(options = {}) {
  const cache = options.cache ?? createMemoryCache(MEMO_LIMIT)
  const corsHeaders = options.corsHeaders ?? defaultCorsHeaders(options.env)

  return async function ephemerisHandler(request, response) {
    const result = await handleEphemerisRequest(
      {
        method: request.method,
        headers: request.headers || {},
        body: request.body,
      },
      {
        ...options,
        cache,
        corsHeaders,
      },
    )
    return sendVercelResponse(response, result)
  }
}

const defaultHandler = createEphemerisHandler()

export default async function handler(request, response) {
  return defaultHandler(request, response)
}
