import test from 'node:test'
import assert from 'node:assert/strict'
import { createRateLimiter, DEFAULT_MAX_ENTRIES, resolveClientIp } from '../api/_rate-limit.js'
import synthHandler from '../api/synthesize.js'
import geocodeHandler from '../api/geocode.js'

function createMockResponse() {
  const headers = {}
  const response = {
    statusCode: 200,
    headers,
    body: null,
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value
    },
    status(code) {
      response.statusCode = code
      return response
    },
    json(payload) {
      response.body = payload
      return response
    },
  }
  return response
}

test('resolveClientIp follows header trust order and ignores spoofed leftmost x-forwarded-for', () => {
  assert.equal(
    resolveClientIp({
      headers: {
        'x-vercel-forwarded-for': '203.0.113.10',
        'x-real-ip': '203.0.113.11',
        'x-forwarded-for': '198.51.100.1, 203.0.113.12',
      },
      socket: { remoteAddress: '203.0.113.13' },
    }),
    '203.0.113.10',
  )

  assert.equal(
    resolveClientIp({
      headers: {
        'x-vercel-forwarded-for': '   ',
        'x-real-ip': '203.0.113.11',
        'x-forwarded-for': '198.51.100.1, 203.0.113.12',
      },
      socket: { remoteAddress: '203.0.113.13' },
    }),
    '203.0.113.11',
  )

  assert.equal(
    resolveClientIp({
      headers: {
        'x-forwarded-for': '198.51.100.1, 198.51.100.2, 203.0.113.12 ',
      },
      socket: { remoteAddress: '203.0.113.13' },
    }),
    '203.0.113.12',
  )

  assert.equal(
    resolveClientIp({
      headers: {
        'x-forwarded-for': ['198.51.100.1', '203.0.113.14'],
      },
      socket: { remoteAddress: '203.0.113.13' },
    }),
    '203.0.113.14',
  )

  assert.equal(
    resolveClientIp({
      headers: {},
      socket: { remoteAddress: '203.0.113.13' },
    }),
    '203.0.113.13',
  )

  assert.equal(resolveClientIp({ headers: {} }), 'unknown')
})

test('createRateLimiter enforces maxEntries by sweeping expired buckets first and evicting oldest entries', () => {
  const limiter = createRateLimiter({ windowMs: 1000, limit: 2, maxEntries: 3 })

  limiter.check({ headers: { 'x-real-ip': '10.0.0.1' } }, 100)
  limiter.check({ headers: { 'x-real-ip': '10.0.0.2' } }, 200)
  limiter.check({ headers: { 'x-real-ip': '10.0.0.3' } }, 900)
  assert.equal(limiter.size, 3)

  // At t=1150, 10.0.0.1 is expired while 10.0.0.2 and 10.0.0.3 are active.
  limiter.check({ headers: { 'x-real-ip': '10.0.0.4' } }, 1150)
  assert.equal(limiter.size, 3)

  // 10.0.0.2 is still active so its second request increments count to 2.
  const activeCheck = limiter.check({ headers: { 'x-real-ip': '10.0.0.2' } }, 1150)
  assert.equal(activeCheck.limited, false)
  assert.equal(activeCheck.count, 2)

  // Inserting another unique key when all 3 are active evicts the oldest active key (10.0.0.2).
  limiter.check({ headers: { 'x-real-ip': '10.0.0.5' } }, 1150)
  assert.equal(limiter.size, 3)

  const evictedRecheck = limiter.check({ headers: { 'x-real-ip': '10.0.0.2' } }, 1150)
  assert.equal(evictedRecheck.limited, false)
  assert.equal(evictedRecheck.count, 1)
  assert.equal(limiter.size, 3)
})

test('createRateLimiter keeps map size at or below DEFAULT_MAX_ENTRIES under high unique-IP traffic', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, limit: 10 })
  const now = 1_000_000

  for (let i = 0; i < DEFAULT_MAX_ENTRIES + 500; i += 1) {
    const ip = `198.51.${Math.floor(i / 256)}.${i % 256}`
    limiter.check({ headers: { 'x-real-ip': ip } }, now)
    assert.ok(limiter.size <= DEFAULT_MAX_ENTRIES)
  }

  assert.equal(limiter.size, DEFAULT_MAX_ENTRIES)
})

test('api/synthesize.js triggers HTTP 429 on request 11 when leftmost x-forwarded-for rotates', async () => {
  const prevGemini = process.env.GEMINI_API_KEY
  const prevOpenRouter = process.env.OPENROUTER_API_KEY
  delete process.env.GEMINI_API_KEY
  delete process.env.OPENROUTER_API_KEY

  try {
    const scenarios = [
      {
        name: 'fixed x-vercel-forwarded-for',
        headers: i => ({
          host: 'example.test',
          'x-forwarded-for': `198.51.100.${i}, 203.0.113.20`,
          'x-real-ip': '203.0.113.20',
          'x-vercel-forwarded-for': '203.0.113.20',
        }),
      },
      {
        name: 'fixed x-real-ip',
        headers: i => ({
          host: 'example.test',
          'x-forwarded-for': `198.51.100.${i}, 203.0.113.21`,
          'x-real-ip': '203.0.113.21',
        }),
      },
      {
        name: 'fixed rightmost x-forwarded-for',
        headers: i => ({
          host: 'example.test',
          'x-forwarded-for': `198.51.100.${i}, 203.0.113.22`,
        }),
      },
    ]

    for (const scenario of scenarios) {
      const statuses = []
      let eleventhResponse = null
      for (let i = 1; i <= 15; i += 1) {
        const res = createMockResponse()
        await synthHandler(
          {
            method: 'POST',
            headers: scenario.headers(i),
            socket: { remoteAddress: '203.0.113.20' },
            body: { packet: { sun: 'Aries' } },
          },
          res,
        )
        statuses.push(res.statusCode)
        if (i === 11) eleventhResponse = res
      }

      assert.equal(statuses.slice(0, 10).includes(429), false, `${scenario.name}: first 10 requests should not be 429`)
      assert.equal(statuses[10], 429, `${scenario.name}: request 11 must return 429`)
      assert.deepEqual(statuses.slice(10), [429, 429, 429, 429, 429], `${scenario.name}: requests 11-15 must return 429`)
      assert.ok(Number(eleventhResponse.headers['retry-after']) > 0, `${scenario.name}: retry-after header must be positive`)
      assert.deepEqual(eleventhResponse.body, { ok: false, error: 'Synthesis limit reached. Try again later.' })
    }
  } finally {
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini
    if (prevOpenRouter !== undefined) process.env.OPENROUTER_API_KEY = prevOpenRouter
  }
})

test('api/geocode.js triggers HTTP 429 on request 41 when leftmost x-forwarded-for rotates', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        results: [
          {
            id: 1,
            name: 'Lisbon',
            admin1: 'Lisbon',
            country: 'Portugal',
            latitude: 38.7223,
            longitude: -9.1393,
            elevation: 2,
            timezone: 'Europe/Lisbon',
            country_code: 'PT',
          },
        ],
      }
    },
  })

  try {
    const scenarios = [
      {
        name: 'fixed x-vercel-forwarded-for',
        headers: i => ({
          'x-forwarded-for': `198.51.100.${i}, 203.0.113.30`,
          'x-real-ip': '203.0.113.30',
          'x-vercel-forwarded-for': '203.0.113.30',
        }),
      },
      {
        name: 'fixed x-real-ip',
        headers: i => ({
          'x-forwarded-for': `198.51.100.${i}, 203.0.113.31`,
          'x-real-ip': '203.0.113.31',
        }),
      },
      {
        name: 'fixed rightmost x-forwarded-for',
        headers: i => ({
          'x-forwarded-for': `198.51.100.${i}, 203.0.113.32`,
        }),
      },
    ]

    for (const scenario of scenarios) {
      const statuses = []
      let fortyFirstResponse = null
      for (let i = 1; i <= 45; i += 1) {
        const res = createMockResponse()
        await geocodeHandler(
          {
            method: 'GET',
            query: { q: 'Lisbon' },
            headers: scenario.headers(i),
            socket: { remoteAddress: '203.0.113.30' },
          },
          res,
        )
        statuses.push(res.statusCode)
        if (i === 41) fortyFirstResponse = res
      }

      assert.equal(statuses.slice(0, 40).every(code => code === 200), true, `${scenario.name}: first 40 requests should return 200`)
      assert.equal(statuses[40], 429, `${scenario.name}: request 41 must return 429`)
      assert.deepEqual(statuses.slice(40), [429, 429, 429, 429, 429], `${scenario.name}: requests 41-45 must return 429`)
      assert.ok(Number(fortyFirstResponse.headers['retry-after']) > 0, `${scenario.name}: retry-after header must be positive`)
      assert.deepEqual(fortyFirstResponse.body, { error: 'City search limit reached. Try again shortly.' })
    }
  } finally {
    globalThis.fetch = originalFetch
  }
})
