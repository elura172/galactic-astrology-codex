import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleEphemerisRequest } from './handlers/ephemeris.js'
import { handleGeocodeRequest } from './handlers/geocode.js'
import { handleSynthesizeRequest } from './handlers/synthesize.js'
import {
  MAX_BODY_BYTES,
  createFileCache,
  readJsonBody,
  sendNodeResponse,
} from './handlers/http.js'

const defaultEphemerisCacheDir = new URL('../.cache/ephemeris/', import.meta.url).pathname
const defaultGeocodeCacheDir = new URL('../.cache/geocode/', import.meta.url).pathname

async function readRequestBodySafe(request, maxBytes = MAX_BODY_BYTES) {
  try {
    return { body: await readJsonBody(request, maxBytes), bodyError: null }
  } catch (error) {
    return { body: null, bodyError: error }
  }
}

export function createCodexServer({
  ephemerisCacheDir = defaultEphemerisCacheDir,
  geocodeCacheDir = defaultGeocodeCacheDir,
  ephemerisCache = null,
  geocodeCache = null,
  fetchImpl = fetch,
  ephemerisOptions = {},
  geocodeOptions = {},
  synthesizeOptions = {},
} = {}) {
  const resolvedEphemerisCache = ephemerisCache ?? createFileCache(ephemerisCacheDir)
  const resolvedGeocodeCache = geocodeCache ?? createFileCache(geocodeCacheDir)

  return createServer(async (request, response) => {
    const parsedUrl = new URL(request.url || '/', 'http://127.0.0.1')

    if (request.method === 'GET' && parsedUrl.pathname === '/health') {
      return sendNodeResponse(response, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        },
        body: { ok: true, service: 'codex-ephemeris' },
      })
    }

    if (parsedUrl.pathname === '/api/geocode') {
      const result = await handleGeocodeRequest(
        {
          method: request.method,
          headers: request.headers || {},
          query: {
            q: parsedUrl.searchParams.get('q') ?? undefined,
            name: parsedUrl.searchParams.get('name') ?? undefined,
          },
        },
        {
          fetchImpl,
          cache: resolvedGeocodeCache,
          ...geocodeOptions,
        },
      )
      return sendNodeResponse(response, result)
    }

    if (parsedUrl.pathname === '/api/synthesize') {
      const bodyPayload =
        request.method === 'POST' ? await readRequestBodySafe(request) : { body: null, bodyError: null }
      const result = await handleSynthesizeRequest(
        {
          method: request.method,
          headers: request.headers || {},
          ...bodyPayload,
        },
        {
          enforceOrigin: false,
          requireRemoteProvider: false,
          allowLocalEngine: true,
          ...synthesizeOptions,
        },
      )
      return sendNodeResponse(response, result)
    }

    if (parsedUrl.pathname === '/api/ephemeris') {
      const bodyPayload =
        request.method === 'POST' ? await readRequestBodySafe(request) : { body: null, bodyError: null }
      const result = await handleEphemerisRequest(
        {
          method: request.method,
          headers: request.headers || {},
          ...bodyPayload,
        },
        {
          fetchImpl,
          cache: resolvedEphemerisCache,
          ...ephemerisOptions,
        },
      )
      return sendNodeResponse(response, result)
    }

    return sendNodeResponse(response, {
      status: 404,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
      body: { error: 'Not found.' },
    })
  })
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])
if (isMain) {
  const port = Number(process.env.SKY_PORT || 8787)
  const server = createCodexServer()
  server.listen(port, '127.0.0.1', () => {
    console.log(`Codex ephemeris service listening on http://127.0.0.1:${port}`)
  })
}
