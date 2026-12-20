export const MAX_BODY_BYTES = 250_000

const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1'])
const ALLOWED_FETCH_SITES = new Set(['same-origin', 'none'])

export function isAllowedLocalOrigin(origin) {
  if (typeof origin !== 'string') return false
  const trimmed = origin.trim()
  if (!trimmed || trimmed.endsWith('/')) return false
  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    return false
  }
  if (parsed.protocol !== 'http:') return false
  if (!LOOPBACK_HOSTNAMES.has(parsed.hostname)) return false
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return false
  if (parsed.pathname !== '/') return false
  return true
}

export function isAllowedFetchSite(secFetchSite) {
  if (typeof secFetchSite !== 'string') return false
  return ALLOWED_FETCH_SITES.has(secFetchSite.trim().toLowerCase())
}

export function isJsonContentType(contentType) {
  if (typeof contentType !== 'string') return false
  const mediaType = contentType.split(';', 1)[0].trim().toLowerCase()
  return mediaType === 'application/json'
}

export function validateLocalPostRequest(request) {
  const headers = request?.headers || {}

  if (headers['sec-fetch-site'] !== undefined) {
    if (!isAllowedFetchSite(headers['sec-fetch-site'])) {
      return { ok: false, status: 403, error: 'Cross-site requests are not allowed.' }
    }
  }

  if (headers.origin !== undefined) {
    if (!isAllowedLocalOrigin(headers.origin)) {
      return { ok: false, status: 403, error: 'Cross-origin requests are not allowed.' }
    }
  }

  if (!isJsonContentType(headers['content-type'])) {
    return { ok: false, status: 415, error: 'Content-Type must be application/json.' }
  }

  return { ok: true }
}

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

export async function readJsonBody(request, { maxBytes = MAX_BODY_BYTES, allowEmpty = false } = {}) {
  const rawContentLength = request?.headers?.['content-length']
  if (rawContentLength !== undefined) {
    const declaredLength = Number(rawContentLength)
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw httpError(413, 'Request body is too large.')
    }
  }

  const chunks = []
  let length = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    length += buffer.length
    if (length > maxBytes) {
      throw httpError(413, 'Request body is too large.')
    }
    chunks.push(buffer)
  }

  const text = Buffer.concat(chunks).toString('utf8')
  if (!text.trim() && allowEmpty) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw httpError(400, 'Request body must be valid JSON.')
  }
}

export function createSynthesizeMiddleware(alchemist) {
  return async function codexSynthesizeMiddleware(req, res, next) {
    let pathname = ''
    try {
      pathname = req.url ? new URL(req.url, 'http://127.0.0.1').pathname : ''
    } catch {
      return next()
    }
    if (pathname !== '/api/synthesize') {
      return next()
    }

    if (req.method !== 'POST') {
      res.writeHead(405, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }))
      return
    }

    const guard = validateLocalPostRequest(req)
    if (!guard.ok) {
      res.writeHead(guard.status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify({ ok: false, error: guard.error }))
      return
    }

    try {
      const body = await readJsonBody(req, { maxBytes: MAX_BODY_BYTES, allowEmpty: true })
      const result = await alchemist({
        packet: body.packet || body,
        preferredEngine: body.preferredEngine || 'auto',
        bypassCache: Boolean(body.bypassCache),
      })
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify(result))
    } catch (err) {
      res.writeHead(err.status || 500, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify({ ok: false, error: err.message }))
    }
  }
}
