import test from 'node:test'
import assert from 'node:assert/strict'
import { createInFlightMap, createLruCache, createRateLimiter } from '../server/api-state.js'
import geocodeHandler from '../api/geocode.js'
import ephemerisHandler from '../api/ephemeris.js'
import synthesizeHandler from '../api/synthesize.js'

function mockResponse() {
  const headers = {}
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
    end() {
      return this
    },
  }
}

test('createRateLimiter enforces fixed window, prunes expired entries, and caps maxEntries', () => {
  const limiter = createRateLimiter({ windowMs: 10_000, limit: 2, maxEntries: 3 })

  assert.equal(limiter.check('ip-1', 1000).allowed, true)
  assert.equal(limiter.check('ip-1', 5000).allowed, true)
  // Window started at t=1000, so at t=9000 it must still be blocked (window did not slide)
  const blocked = limiter.check('ip-1', 9000)
  assert.equal(blocked.allowed, false)
  assert.equal(blocked.retryAfterSeconds, 2)

  // At t=11000, original window [1000, 11000) has expired
  assert.equal(limiter.check('ip-1', 11_000).allowed, true)

  // Fill beyond maxEntries=3 within the same window; oldest key is evicted
  assert.equal(limiter.check('ip-2', 11_100).allowed, true)
  assert.equal(limiter.check('ip-3', 11_200).allowed, true)
  assert.equal(limiter.size, 3)
  assert.equal(limiter.check('ip-4', 11_300).allowed, true)
  assert.equal(limiter.size, 3)

  // Expired entries are pruned from the front when time advances
  assert.equal(limiter.check('ip-5', 25_000).allowed, true)
  assert.equal(limiter.size, 1)
})

test('createLruCache refreshes recency on read and evicts the oldest key at capacity', () => {
  const cache = createLruCache(3)
  cache.set('a', 1)
  cache.set('b', 2)
  cache.set('c', 3)

  // Refresh 'a' so 'b' becomes least-recently-used
  assert.equal(cache.get('a'), 1)
  cache.set('d', 4)

  assert.equal(cache.size, 3)
  assert.equal(cache.has('b'), false)
  assert.equal(cache.get('a'), 1)
  assert.equal(cache.get('c'), 3)
  assert.equal(cache.get('d'), 4)
})

test('createInFlightMap deduplicates concurrent callers and clears after resolution or rejection', async () => {
  const inFlight = createInFlightMap()
  let calls = 0

  const shared = await Promise.all([
    inFlight.run('k1', async () => {
      calls += 1
      await new Promise(resolve => setTimeout(resolve, 10))
      return 'ok'
    }),
    inFlight.run('k1', async () => {
      calls += 1
      return 'should-not-run'
    }),
  ])
  assert.deepEqual(shared, ['ok', 'ok'])
  assert.equal(calls, 1)
  assert.equal(inFlight.size, 0)

  // Rejected fetch must be cleaned up so a retry succeeds
  await assert.rejects(
    () => inFlight.run('k2', async () => { throw new Error('boom') }),
    /boom/
  )
  assert.equal(inFlight.size, 0)
  const retry = await inFlight.run('k2', async () => 'recovered')
  assert.equal(retry, 'recovered')
  assert.equal(inFlight.size, 0)
})

test('api/geocode enforces rate limits, LRU eviction, in-flight dedup, and failed-fetch cleanup', async () => {
  const originalFetch = globalThis.fetch
  try {
    // 1. Concurrent identical queries share one upstream fetch
    let concurrentFetches = 0
    globalThis.fetch = async () => {
      concurrentFetches += 1
      await new Promise(resolve => setTimeout(resolve, 15))
      return {
        ok: true,
        status: 200,
        async json() {
          return { results: [{ id: 1, name: 'Kyoto', country: 'Japan', latitude: 35.01, longitude: 135.76 }] }
        },
      }
    }

    const concurrentResponses = await Promise.all([
      geocodeHandler({ method: 'GET', query: { q: 'Kyoto' }, headers: { 'x-forwarded-for': '198.51.100.1' } }, mockResponse()),
      geocodeHandler({ method: 'GET', query: { q: 'kyoto' }, headers: { 'x-forwarded-for': '198.51.100.2' } }, mockResponse()),
      geocodeHandler({ method: 'GET', query: { q: 'KYOTO' }, headers: { 'x-forwarded-for': '198.51.100.3' } }, mockResponse()),
    ])
    assert.equal(concurrentFetches, 1)
    assert.deepEqual(concurrentResponses.map(res => res.statusCode), [200, 200, 200])
    assert.equal(concurrentResponses[0].headers['cache-control'], 'public, s-maxage=3600, stale-while-revalidate=86400')

    // 2. Non-OK / rejected upstream responses are not cached and retries succeed
    let flakyCalls = 0
    globalThis.fetch = async () => {
      flakyCalls += 1
      if (flakyCalls === 1) return { ok: false, status: 503 }
      if (flakyCalls === 2) throw new Error('network reset')
      return {
        ok: true,
        status: 200,
        async json() {
          return { results: [{ id: 2, name: 'Lisbon', country: 'Portugal', latitude: 38.72, longitude: -9.14 }] }
        },
      }
    }

    const fail1 = await geocodeHandler({ method: 'GET', query: { q: 'Lisbon-retry' }, headers: { 'x-forwarded-for': '198.51.100.10' } }, mockResponse())
    assert.equal(fail1.statusCode, 502)
    assert.match(fail1.body.error, /HTTP 503/)

    const fail2 = await geocodeHandler({ method: 'GET', query: { q: 'Lisbon-retry' }, headers: { 'x-forwarded-for': '198.51.100.11' } }, mockResponse())
    assert.equal(fail2.statusCode, 502)
    assert.match(fail2.body.error, /network reset/)

    const recovered = await geocodeHandler({ method: 'GET', query: { q: 'Lisbon-retry' }, headers: { 'x-forwarded-for': '198.51.100.12' } }, mockResponse())
    assert.equal(recovered.statusCode, 200)
    assert.equal(recovered.body.results[0].name, 'Lisbon')
    assert.equal(flakyCalls, 3)

    // 3. LRU eviction at 500 preserves hot keys instead of wiping the cache
    let lruFetches = 0
    globalThis.fetch = async () => {
      lruFetches += 1
      return {
        ok: true,
        status: 200,
        async json() {
          return { results: [{ id: lruFetches, name: `City-${lruFetches}`, country: 'US', latitude: 1, longitude: 2 }] }
        },
      }
    }

    for (let i = 0; i < 501; i += 1) {
      const ip = `203.0.${Math.floor(i / 256)}.${i % 256}`
      await geocodeHandler({ method: 'GET', query: { q: `lru-city-${i}` }, headers: { 'x-forwarded-for': ip } }, mockResponse())
    }
    const beforeHot = lruFetches
    for (let i = 401; i < 501; i += 1) {
      const ip = `203.1.${Math.floor(i / 256)}.${i % 256}`
      const res = await geocodeHandler({ method: 'GET', query: { q: `lru-city-${i}` }, headers: { 'x-forwarded-for': ip } }, mockResponse())
      assert.equal(res.statusCode, 200)
    }
    assert.equal(lruFetches - beforeHot, 0)

    // 4. Rate limit enforcement (40/min per IP -> 41st gets 429 + retry-after)
    for (let i = 0; i < 40; i += 1) {
      const res = await geocodeHandler({ method: 'GET', query: { q: 'lru-city-500' }, headers: { 'x-forwarded-for': '198.51.100.99' } }, mockResponse())
      assert.equal(res.statusCode, 200)
    }
    const limited = await geocodeHandler({ method: 'GET', query: { q: 'lru-city-500' }, headers: { 'x-forwarded-for': '198.51.100.99' } }, mockResponse())
    assert.equal(limited.statusCode, 429)
    assert.ok(Number(limited.headers['retry-after']) >= 1)
    assert.equal(limited.body.error, 'City search limit reached. Try again shortly.')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('api/ephemeris deduplicates concurrent fetches, preserves caller metadata, cleans up errors, and reports cached size', async () => {
  const originalFetch = globalThis.fetch
  try {
    let fetches = 0
    globalThis.fetch = async () => {
      fetches += 1
      await new Promise(resolve => setTimeout(resolve, 15))
      return {
        ok: true,
        status: 200,
        async json() {
          return { result: 'header\n$$SOE\n 2000-Jan-01 12:00:00.000, , , 184.4530625, 11.8375968,\n$$EOE\nfooter' }
        },
      }
    }

    const timestamp = '2001-02-03T04:05:06.000Z'
    const results = await Promise.all([
      ephemerisHandler({
        method: 'POST',
        body: { timestamp, frame: 'heliocentric', bodies: [{ command: '1;', seat: 'alpha', name: 'Ceres A' }] },
      }, mockResponse()),
      ephemerisHandler({
        method: 'POST',
        body: { timestamp, frame: 'heliocentric', bodies: [{ command: '1;', seat: 'beta', name: 'Ceres B' }] },
      }, mockResponse()),
      ephemerisHandler({
        method: 'POST',
        body: { timestamp, frame: 'heliocentric', bodies: [{ command: '1;', seat: 'gamma', name: 'Ceres C' }] },
      }, mockResponse()),
    ])

    assert.equal(fetches, 1)
    assert.deepEqual(results.map(r => r.statusCode), [200, 200, 200])
    assert.deepEqual(results.map(r => r.body.placements[0].seat), ['alpha', 'beta', 'gamma'])
    assert.deepEqual(results.map(r => r.body.placements[0].name), ['Ceres A', 'Ceres B', 'Ceres C'])

    const health = await ephemerisHandler({ method: 'GET' }, mockResponse())
    assert.equal(health.statusCode, 200)
    assert.equal(health.body.ok, true)
    assert.equal(health.body.service, 'codex-ephemeris')
    assert.ok(health.body.cached >= 1)

    // Failed fetch is not cached and clears inFlight so retry succeeds
    let failCount = 0
    globalThis.fetch = async () => {
      failCount += 1
      if (failCount === 1) return { ok: false, status: 400 }
      return {
        ok: true,
        status: 200,
        async json() {
          return { result: 'header\n$$SOE\n 2000-Jan-01 12:00:00.000, , , 100.5, 2.25,\n$$EOE\nfooter' }
        },
      }
    }

    const failed = await ephemerisHandler({
      method: 'POST',
      body: { timestamp: '2002-03-04T05:06:07.000Z', frame: 'geocentric', bodies: [{ command: '2;', seat: 's1', name: 'Pallas' }] },
    }, mockResponse())
    assert.equal(failed.statusCode, 400)

    const retried = await ephemerisHandler({
      method: 'POST',
      body: { timestamp: '2002-03-04T05:06:07.000Z', frame: 'geocentric', bodies: [{ command: '2;', seat: 's2', name: 'Pallas' }] },
    }, mockResponse())
    assert.equal(retried.statusCode, 200)
    assert.equal(retried.body.placements[0].longitude, 100.5)
    assert.equal(retried.body.placements[0].seat, 's2')
    assert.equal(failCount, 2)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('api/synthesize enforces 10-request rate limit with 429 and retry-after header', async () => {
  const ip = '198.51.100.200'
  for (let i = 0; i < 10; i += 1) {
    const res = await synthesizeHandler({
      method: 'POST',
      headers: { 'x-forwarded-for': ip },
      body: { packet: { test: true } },
    }, mockResponse())
    assert.notEqual(res.statusCode, 429)
  }

  const limited = await synthesizeHandler({
    method: 'POST',
    headers: { 'x-forwarded-for': ip },
    body: { packet: { test: true } },
  }, mockResponse())
  assert.equal(limited.statusCode, 429)
  assert.equal(limited.headers['retry-after'], '600')
  assert.deepEqual(limited.body, { ok: false, error: 'Synthesis limit reached. Try again later.' })
})
