export const DEFAULT_MAX_ENTRIES = 2000

function lastHeaderEntry(value) {
  if (value == null) return ''
  const raw = Array.isArray(value) ? value.join(',') : String(value)
  const parts = raw.split(',').map(part => part.trim()).filter(Boolean)
  return parts.length ? parts[parts.length - 1] : ''
}

export function resolveClientIp(request) {
  const headers = request?.headers || {}
  const trusted =
    lastHeaderEntry(headers['x-vercel-forwarded-for']) ||
    lastHeaderEntry(headers['x-real-ip']) ||
    lastHeaderEntry(headers['x-forwarded-for']) ||
    String(request?.socket?.remoteAddress || '').trim()
  return trusted || 'unknown'
}

export function createRateLimiter({ windowMs, limit, maxEntries = DEFAULT_MAX_ENTRIES }) {
  const cap = Math.max(1, Math.floor(Number(maxEntries) || DEFAULT_MAX_ENTRIES))
  const buckets = new Map()

  function prune(now) {
    for (const [key, value] of buckets) {
      if (now - value.start >= windowMs) buckets.delete(key)
    }
    while (buckets.size >= cap) {
      const oldestKey = buckets.keys().next().value
      if (oldestKey === undefined) break
      buckets.delete(oldestKey)
    }
  }

  function check(request, now = Date.now()) {
    const ip = resolveClientIp(request)
    const bucket = buckets.get(ip)

    if (bucket && now - bucket.start < windowMs) {
      if (bucket.count >= limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - bucket.start)) / 1000))
        return { limited: true, retryAfterSeconds, remaining: 0, count: bucket.count, ip }
      }
      const nextCount = bucket.count + 1
      buckets.set(ip, { start: bucket.start, count: nextCount })
      return { limited: false, retryAfterSeconds: 0, remaining: limit - nextCount, count: nextCount, ip }
    }

    if (bucket) {
      buckets.delete(ip)
    } else if (buckets.size >= cap) {
      prune(now)
    }

    buckets.set(ip, { start: now, count: 1 })
    return { limited: false, retryAfterSeconds: 0, remaining: Math.max(0, limit - 1), count: 1, ip }
  }

  return {
    check,
    clear() {
      buckets.clear()
    },
    get size() {
      return buckets.size
    },
  }
}
