import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/geocode.js'

const PUBLIC_CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400'

function createMockResponse() {
  const headers = new Map()
  return {
    statusCode: null,
    body: null,
    setHeader(name, value) {
      headers.set(String(name).toLowerCase(), value)
    },
    getHeader(name) {
      return headers.get(String(name).toLowerCase())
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
}

test('api/geocode sets public s-maxage=3600 cache-control on HTTP 200 responses', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      results: [
        {
          id: 1,
          name: 'Sedona',
          admin1: 'Arizona',
          country: 'United States',
          latitude: 34.8697,
          longitude: -111.761,
          elevation: 1326,
          timezone: 'America/Phoenix',
          country_code: 'US',
        },
      ],
    }),
  })

  const shortRes = createMockResponse()
  await handler(
    { method: 'GET', query: { q: 'a' }, headers: { 'x-forwarded-for': '198.51.100.1' } },
    shortRes
  )
  assert.equal(shortRes.statusCode, 200)
  assert.equal(shortRes.getHeader('cache-control'), PUBLIC_CACHE_CONTROL)
  assert.deepEqual(shortRes.body.results, [])

  const okRes = createMockResponse()
  await handler(
    { method: 'GET', query: { q: 'Sedona' }, headers: { 'x-forwarded-for': '198.51.100.2' } },
    okRes
  )
  assert.equal(okRes.statusCode, 200)
  assert.equal(okRes.getHeader('cache-control'), PUBLIC_CACHE_CONTROL)
  assert.equal(okRes.body.results.length, 1)
  assert.equal(okRes.body.results[0].name, 'Sedona')
})

test('api/geocode sets cache-control: no-store on HTTP 405 responses', async () => {
  const res = createMockResponse()
  await handler(
    { method: 'POST', query: { q: 'Toronto' }, headers: { 'x-forwarded-for': '198.51.100.3' } },
    res
  )
  assert.equal(res.statusCode, 405)
  assert.equal(res.getHeader('cache-control'), 'no-store')
})

test('api/geocode sets cache-control: no-store on HTTP 400 responses', async () => {
  const res = createMockResponse()
  await handler(
    { method: 'GET', query: { q: 'x'.repeat(101) }, headers: { 'x-forwarded-for': '198.51.100.4' } },
    res
  )
  assert.equal(res.statusCode, 400)
  assert.equal(res.getHeader('cache-control'), 'no-store')
})

test('api/geocode sets cache-control: no-store on HTTP 502 responses', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })

  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
    json: async () => ({}),
  })

  const upstreamErrorRes = createMockResponse()
  await handler(
    { method: 'GET', query: { q: 'UpstreamFailCity' }, headers: { 'x-forwarded-for': '198.51.100.5' } },
    upstreamErrorRes
  )
  assert.equal(upstreamErrorRes.statusCode, 502)
  assert.equal(upstreamErrorRes.getHeader('cache-control'), 'no-store')

  globalThis.fetch = async () => {
    throw new Error('network down')
  }

  const networkErrorRes = createMockResponse()
  await handler(
    { method: 'GET', query: { q: 'NetworkFailCity' }, headers: { 'x-forwarded-for': '198.51.100.6' } },
    networkErrorRes
  )
  assert.equal(networkErrorRes.statusCode, 502)
  assert.equal(networkErrorRes.getHeader('cache-control'), 'no-store')
})

test('api/geocode sets cache-control: no-store on HTTP 429 rate-limit responses', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ results: [] }),
  })

  const rateLimitedIp = '198.51.100.99'
  for (let i = 0; i < 40; i += 1) {
    const res = createMockResponse()
    await handler(
      { method: 'GET', query: { q: 'RateLimitProbe' }, headers: { 'x-forwarded-for': rateLimitedIp } },
      res
    )
    assert.equal(res.statusCode, 200)
  }

  const blockedRes = createMockResponse()
  await handler(
    { method: 'GET', query: { q: 'RateLimitProbe' }, headers: { 'x-forwarded-for': rateLimitedIp } },
    blockedRes
  )
  assert.equal(blockedRes.statusCode, 429)
  assert.equal(blockedRes.getHeader('cache-control'), 'no-store')
  assert.ok(Number(blockedRes.getHeader('retry-after')) >= 1)
})
