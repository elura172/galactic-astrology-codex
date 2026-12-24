import { handleSynthesizeRequest } from '../server/handlers/synthesize.js'
import { createRateLimiter, sendVercelResponse } from '../server/handlers/http.js'

const WINDOW_MS = 10 * 60_000
const LIMIT = 10

export function createSynthesizeHandler(options = {}) {
  const rateLimiter =
    options.rateLimiter === undefined
      ? createRateLimiter({ windowMs: WINDOW_MS, limit: LIMIT })
      : options.rateLimiter

  return async function synthesizeHandler(request, response) {
    const result = await handleSynthesizeRequest(
      {
        method: request.method,
        headers: request.headers || {},
        body: request.body,
      },
      {
        enforceOrigin: true,
        requireRemoteProvider: true,
        allowLocalEngine: false,
        ...options,
        rateLimiter,
      },
    )
    return sendVercelResponse(response, result)
  }
}

const defaultHandler = createSynthesizeHandler()

export default async function handler(request, response) {
  return defaultHandler(request, response)
}
