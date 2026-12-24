import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/geocode.js'

const PUBLIC_CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400'

function createMockResponse() {
  const res = {
    statusCode: null,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
  return res
}

function createRequest({ method = 'GET', query = {}, ip = '192.0.2.1' } = {}) {
  return {
    method,
    query,
    headers: { 'x-forwarded-for': ip },
  }
}

test('returns cache-control: no-store for 405 Method Not Allowed', async () => {
  const res = createMockResponse()
  await handler(createRequest({ method: 'POST', query: { q: 'London' }, ip: '198.51.100.1' }), res)

  assert.equal(res.statusCode, 405)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.deepEqual(res.body, { error: 'Method not allowed.' })
})

test('returns cache-control: no-store for 400 overly long query', async () => {
  const res = createMockResponse()
  await handler(createRequest({ query: { q: 'a'.repeat(101) }, ip: '198.51.100.2' }), res)

  assert.equal(res.statusCode, 400)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.deepEqual(res.body, { error: 'Query is too long.' })
})

test('returns cache-control: no-store for 502 when upstream responds non-OK', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: false, status: 503 })
  try {
    const res = createMockResponse()
    await handler(createRequest({ query: { q: 'UpstreamFailCity' }, ip: '198.51.100.3' }), res)

    assert.equal(res.statusCode, 502)
    assert.equal(res.headers['cache-control'], 'no-store')
    assert.equal(res.body.query, 'UpstreamFailCity')
    assert.deepEqual(res.body.results, [])
    assert.match(res.body.error, /HTTP 503/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('returns cache-control: no-store for 502 when upstream fetch throws', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => {
    throw new Error('Upstream timeout')
  }
  try {
    const res = createMockResponse()
    await handler(createRequest({ query: { q: 'UpstreamThrowCity' }, ip: '198.51.100.4' }), res)

    assert.equal(res.statusCode, 502)
    assert.equal(res.headers['cache-control'], 'no-store')
    assert.equal(res.body.query, 'UpstreamThrowCity')
    assert.deepEqual(res.body.results, [])
    assert.equal(res.body.error, 'Upstream timeout')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('returns cache-control: no-store and preserves retry-after for 429 rate limit', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ results: [] }),
  })
  try {
    const ip = '198.51.100.5'
    for (let i = 0; i < 40; i += 1) {
      const okRes = createMockResponse()
      await handler(createRequest({ query: { q: 'RateLimitCity' }, ip }), okRes)
      assert.equal(okRes.statusCode, 200)
    }

    const res429 = createMockResponse()
    await handler(createRequest({ query: { q: 'RateLimitCity' }, ip }), res429)

    assert.equal(res429.statusCode, 429)
    assert.equal(res429.headers['cache-control'], 'no-store')
    assert.ok(res429.headers['retry-after'], 'retry-after header should be present on 429')
    assert.ok(Number(res429.headers['retry-after']) >= 1)
    assert.deepEqual(res429.body, { error: 'City search limit reached. Try again shortly.' })
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('keeps public cache-control on 200 responses (short query, upstream lookup, and memo hit)', async () => {
  const shortRes = createMockResponse()
  await handler(createRequest({ query: { q: 'a' }, ip: '198.51.100.6' }), shortRes)
  assert.equal(shortRes.statusCode, 200)
  assert.equal(shortRes.headers['cache-control'], PUBLIC_CACHE_CONTROL)
  assert.deepEqual(shortRes.body, { query: 'a', results: [] })

  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = async () => {
    fetchCalls += 1
    return {
      ok: true,
      json: async () => ({
        results: [
          {
            id: 1,
            name: 'Kyoto',
            admin1: 'Kyoto',
            country: 'Japan',
            latitude: 35.0116,
            longitude: 135.7681,
            elevation: 45,
            timezone: 'Asia/Tokyo',
            country_code: 'JP',
          },
        ],
      }),
    }
  }
  try {
    const freshRes = createMockResponse()
    await handler(createRequest({ query: { q: 'KyotoTest' }, ip: '198.51.100.7' }), freshRes)
    assert.equal(freshRes.statusCode, 200)
    assert.equal(freshRes.headers['cache-control'], PUBLIC_CACHE_CONTROL)
    assert.equal(freshRes.body.results.length, 1)
    assert.equal(freshRes.body.results[0].displayName, 'Kyoto, Japan')
    assert.equal(fetchCalls, 1)

    const memoRes = createMockResponse()
    await handler(createRequest({ query: { q: 'kyototest' }, ip: '198.51.100.8' }), memoRes)
    assert.equal(memoRes.statusCode, 200)
    assert.equal(memoRes.headers['cache-control'], PUBLIC_CACHE_CONTROL)
    assert.equal(memoRes.body.results.length, 1)
    assert.equal(fetchCalls, 1)
  } finally {
    globalThis.fetch = originalFetch
  }
})
