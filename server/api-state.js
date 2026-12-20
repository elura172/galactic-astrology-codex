export function createRateLimiter({ windowMs, limit, maxEntries }) {
  const buckets = new Map()

  return {
    get size() {
      return buckets.size
    },
    clear() {
      buckets.clear()
    },
    check(key, now = Date.now()) {
      for (const [oldestKey, oldestBucket] of buckets) {
        if (now - oldestBucket.start < windowMs) break
        buckets.delete(oldestKey)
      }

      const bucket = buckets.get(key)
      if (bucket && now - bucket.start < windowMs) {
        if (bucket.count >= limit) {
          const retryAfterMs = Math.max(0, windowMs - (now - bucket.start))
          return {
            allowed: false,
            retryAfterMs,
            retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
          }
        }
        bucket.count += 1
        return { allowed: true, retryAfterMs: 0, retryAfterSeconds: 0 }
      }

      if (bucket) buckets.delete(key)
      while (maxEntries > 0 && buckets.size >= maxEntries) {
        const oldestKey = buckets.keys().next().value
        if (oldestKey === undefined) break
        buckets.delete(oldestKey)
      }
      if (maxEntries > 0) buckets.set(key, { start: now, count: 1 })
      return { allowed: true, retryAfterMs: 0, retryAfterSeconds: 0 }
    },
  }
}

export function createLruCache(maxEntries) {
  const store = new Map()

  return {
    get size() {
      return store.size
    },
    has(key) {
      return store.has(key)
    },
    get(key) {
      if (!store.has(key)) return undefined
      const value = store.get(key)
      store.delete(key)
      store.set(key, value)
      return value
    },
    set(key, value) {
      if (store.has(key)) {
        store.delete(key)
      } else if (maxEntries > 0 && store.size >= maxEntries) {
        const oldestKey = store.keys().next().value
        if (oldestKey !== undefined) store.delete(oldestKey)
      }
      if (maxEntries > 0) store.set(key, value)
      return this
    },
    delete(key) {
      return store.delete(key)
    },
    clear() {
      store.clear()
    },
  }
}

export function createInFlightMap() {
  const pending = new Map()

  return {
    get size() {
      return pending.size
    },
    has(key) {
      return pending.has(key)
    },
    get(key) {
      return pending.get(key)
    },
    clear() {
      pending.clear()
    },
    run(key, loader) {
      const existing = pending.get(key)
      if (existing) return existing
      const promise = Promise.resolve()
        .then(loader)
        .finally(() => {
          if (pending.get(key) === promise) pending.delete(key)
        })
      pending.set(key, promise)
      return promise
    },
  }
}
