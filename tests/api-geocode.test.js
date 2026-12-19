import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/geocode.js'

function createResponse() {
  const headers = new Map()
  const res = {
    statusCode: 200,
    headers,
    body: undefined,
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value)
      return res
    },
    status(code) {
      res.statusCode = code
      return res
    },
    json(payload) {
      res.body = payload
      return res
    },
  }
  return res
}

test('rejects non-GET requests with 405', async () => {
  const res = createResponse()
  await handler({ method: 'POST', query: { q: 'Kyoto' }, headers: {} }, res)
  assert.equal(res.statusCode, 405)
  assert.deepEqual(res.body, { error: 'Method not allowed.' })
  assert.equal(res.headers.get('cache-control'), 'public, s-maxage=3600, stale-while-revalidate=86400')
})

test('returns empty results without calling upstream for queries shorter than 2 characters', async () => {
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    throw new Error('fetch should not be called')
  }

  try {
    for (const query of [{}, { q: ' ' }, { q: 'a' }, { name: 'x' }]) {
      const res = createResponse()
      await handler({ method: 'GET', query, headers: {} }, res)
      assert.equal(res.statusCode, 200)
      assert.deepEqual(res.body.results, [])
    }
    assert.equal(calls, 0)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('rejects queries longer than 100 characters with 400', async () => {
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    throw new Error('fetch should not be called')
  }

  try {
    const res = createResponse()
    await handler({ method: 'GET', query: { q: 'a'.repeat(101) }, headers: {} }, res)
    assert.equal(res.statusCode, 400)
    assert.deepEqual(res.body, { error: 'Query is too long.' })
    assert.equal(calls, 0)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('formats Open-Meteo displayName entries and serves case-insensitive cache hits', async () => {
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async (url) => {
    calls += 1
    assert.match(String(url), /geocoding-api\.open-meteo\.com\/v1\/search\?name=Portland/)
    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            id: 5746545,
            name: 'Portland',
            admin1: 'Oregon',
            country: 'United States',
            latitude: 45.52345,
            longitude: -122.67621,
            elevation: 15,
            timezone: 'America/Los_Angeles',
            country_code: 'US',
          },
          {
            id: 1850147,
            name: 'Tokyo',
            admin1: 'Tokyo',
            country: 'Japan',
            latitude: 35.6895,
            longitude: 139.6917,
            elevation: 44,
          },
        ],
      }),
    }
  }

  try {
    const firstRes = createResponse()
    await handler({
      method: 'GET',
      query: { q: 'Portland' },
      headers: { 'x-forwarded-for': '198.51.100.10' },
    }, firstRes)

    assert.equal(firstRes.statusCode, 200)
    assert.equal(calls, 1)
    assert.equal(firstRes.body.query, 'Portland')
    assert.deepEqual(firstRes.body.results, [
      {
        id: 5746545,
        name: 'Portland',
        admin1: 'Oregon',
        country: 'United States',
        latitude: 45.52345,
        longitude: -122.67621,
        elevation: 15,
        timezone: 'America/Los_Angeles',
        countryCode: 'US',
        displayName: 'Portland, Oregon, United States',
      },
      {
        id: 1850147,
        name: 'Tokyo',
        admin1: 'Tokyo',
        country: 'Japan',
        latitude: 35.6895,
        longitude: 139.6917,
        elevation: 44,
        timezone: 'UTC',
        countryCode: '',
        displayName: 'Tokyo, Japan',
      },
    ])

    // Cache hit with different casing and alternate `name` query param.
    const cachedRes = createResponse()
    await handler({
      method: 'GET',
      query: { name: 'PORTLAND' },
      headers: { 'x-forwarded-for': '198.51.100.10' },
    }, cachedRes)

    assert.equal(cachedRes.statusCode, 200)
    assert.equal(calls, 1, 'cached query should not call Open-Meteo again')
    assert.equal(cachedRes.body.query, 'PORTLAND')
    assert.deepEqual(cachedRes.body.results, firstRes.body.results)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('returns 502 on upstream non-OK responses and network errors', async () => {
  const realFetch = globalThis.fetch

  try {
    globalThis.fetch = async () => ({ ok: false, status: 503 })
    const statusRes = createResponse()
    await handler({
      method: 'GET',
      query: { q: 'Reykjavik' },
      headers: { 'x-forwarded-for': '198.51.100.11' },
    }, statusRes)

    assert.equal(statusRes.statusCode, 502)
    assert.deepEqual(statusRes.body, {
      query: 'Reykjavik',
      results: [],
      error: 'Geocoding unavailable (HTTP 503).',
    })

    globalThis.fetch = async () => {
      throw new Error('upstream socket closed')
    }
    const networkRes = createResponse()
    await handler({
      method: 'GET',
      query: { q: 'Oslo' },
      headers: { 'x-forwarded-for': '198.51.100.11' },
    }, networkRes)

    assert.equal(networkRes.statusCode, 502)
    assert.deepEqual(networkRes.body, {
      query: 'Oslo',
      results: [],
      error: 'upstream socket closed',
    })
  } finally {
    globalThis.fetch = realFetch
  }
})

test('enforces per-IP rate limiting with 429 and retry-after header', async () => {
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ results: [{ id: 1, name: 'Kyoto', admin1: 'Kyoto', country: 'Japan', latitude: 35.01, longitude: 135.77, elevation: 50 }] }),
  })

  try {
    const rateLimitedIp = '203.0.113.42, 10.0.0.1'
    for (let i = 0; i < 40; i += 1) {
      const res = createResponse()
      await handler({
        method: 'GET',
        query: { q: 'Kyoto' },
        headers: { 'x-forwarded-for': rateLimitedIp },
      }, res)
      assert.equal(res.statusCode, 200, `request ${i + 1} should succeed`)
    }

    const blockedRes = createResponse()
    await handler({
      method: 'GET',
      query: { q: 'Kyoto' },
      headers: { 'x-forwarded-for': rateLimitedIp },
    }, blockedRes)

    assert.equal(blockedRes.statusCode, 429)
    assert.deepEqual(blockedRes.body, { error: 'City search limit reached. Try again shortly.' })
    const retryAfter = Number(blockedRes.headers.get('retry-after'))
    assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 60)

    // A different client IP is unaffected.
    const otherIpRes = createResponse()
    await handler({
      method: 'GET',
      query: { q: 'Kyoto' },
      headers: { 'x-forwarded-for': '203.0.113.99' },
    }, otherIpRes)
    assert.equal(otherIpRes.statusCode, 200)
  } finally {
    globalThis.fetch = realFetch
  }
})
