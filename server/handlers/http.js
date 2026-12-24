import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const MAX_BODY_BYTES = 250_000

export class HttpError extends Error {
  constructor(status, message, { code = null } = {}) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    if (code) this.code = code
  }
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export async function readJsonBody(stream, maxBytes = MAX_BODY_BYTES) {
  const chunks = []
  let length = 0
  for await (const chunk of stream) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    length += buf.length
    if (length > maxBytes) {
      throw new HttpError(413, 'Request body is too large.', { code: 'PAYLOAD_TOO_LARGE' })
    }
    chunks.push(buf)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) {
    throw new HttpError(400, 'A JSON request body is required.', { code: 'INVALID_JSON' })
  }
  try {
    return JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.', { code: 'INVALID_JSON' })
  }
}

export function parseBodyInput(body, maxBytes = MAX_BODY_BYTES) {
  if (typeof body === 'string') {
    if (Buffer.byteLength(body, 'utf8') > maxBytes) {
      throw new HttpError(413, 'Request body is too large.', { code: 'PAYLOAD_TOO_LARGE' })
    }
    if (!body.trim()) {
      throw new HttpError(400, 'A JSON request body is required.', { code: 'INVALID_JSON' })
    }
    try {
      return JSON.parse(body)
    } catch {
      throw new HttpError(400, 'Request body must be valid JSON.', { code: 'INVALID_JSON' })
    }
  }
  if (Buffer.isBuffer(body)) {
    if (body.length > maxBytes) {
      throw new HttpError(413, 'Request body is too large.', { code: 'PAYLOAD_TOO_LARGE' })
    }
    return parseBodyInput(body.toString('utf8'), maxBytes)
  }
  if (body === undefined || body === null) {
    throw new HttpError(400, 'A JSON request body is required.', { code: 'INVALID_JSON' })
  }
  const serialized = JSON.stringify(body)
  if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
    throw new HttpError(413, 'Request body is too large.', { code: 'PAYLOAD_TOO_LARGE' })
  }
  return body
}

export function createMemoryCache(limit = 5000) {
  const store = new Map()
  return {
    get(key) {
      return store.has(key) ? store.get(key) : undefined
    },
    set(key, value) {
      if (store.size >= limit) store.clear()
      store.set(key, value)
    },
    get size() {
      return store.size
    },
    clear() {
      store.clear()
    },
  }
}

export function createFileCache(directory) {
  const dirPath = directory instanceof URL ? directory.pathname : String(directory)
  let dirReady = false

  async function ensureDir() {
    if (dirReady) return
    await mkdir(dirPath, { recursive: true })
    dirReady = true
  }

  return {
    async get(key) {
      const path = join(dirPath, `${key}.json`)
      try {
        return JSON.parse(await readFile(path, 'utf8'))
      } catch (error) {
        if (error?.code === 'ENOENT') return undefined
        return undefined
      }
    },
    async set(key, value) {
      try {
        await ensureDir()
        const path = join(dirPath, `${key}.json`)
        await writeFile(path, JSON.stringify(value), { mode: 0o600 })
      } catch {
        // Cache writes are opportunistic and non-fatal.
      }
    },
  }
}

export function createRateLimiter({ windowMs, limit, maxEntries = 2000, now = () => Date.now() }) {
  const buckets = new Map()
  return {
    check(headers = {}) {
      const currentTime = now()
      const ip = String(headers['x-forwarded-for'] || 'unknown').split(',')[0].trim()
      const bucket = buckets.get(ip)
      if (bucket && currentTime - bucket.start < windowMs && bucket.count >= limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (currentTime - bucket.start)) / 1000))
        return { limited: true, retryAfterSeconds }
      }
      buckets.set(
        ip,
        !bucket || currentTime - bucket.start >= windowMs
          ? { start: currentTime, count: 1 }
          : { ...bucket, count: bucket.count + 1 },
      )
      if (buckets.size > maxEntries) {
        for (const [key, value] of buckets) {
          if (currentTime - value.start >= windowMs) buckets.delete(key)
        }
      }
      return { limited: false, retryAfterSeconds: 0 }
    },
    reset() {
      buckets.clear()
    },
  }
}

export function sendNodeResponse(res, result) {
  const headers = { ...(result.headers || {}) }
  if (result.body === undefined || result.body === null) {
    res.writeHead(result.status, headers)
    res.end()
    return
  }
  if (!headers['content-type']) {
    headers['content-type'] = 'application/json; charset=utf-8'
  }
  res.writeHead(result.status, headers)
  res.end(JSON.stringify(result.body))
}

export function sendVercelResponse(res, result) {
  for (const [header, value] of Object.entries(result.headers || {})) {
    res.setHeader(header, value)
  }
  if (result.body === undefined || result.body === null) {
    return res.status(result.status).end()
  }
  return res.status(result.status).json(result.body)
}
