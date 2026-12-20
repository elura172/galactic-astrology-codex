import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import geocodeHandler from '../api/geocode.js'
import { createAppServer, geocodeCity } from '../server/server.js'

function createMockResponse() {
  const headers = new Map()
  let statusCode = 200
  let body = null
  const res = {
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value)
    },
    getHeader(name) {
      return headers.get(name.toLowerCase())
    },
    status(code) {
      statusCode = code
      return res
    },
    json(payload) {
      body = payload
      return res
    },
    get statusCode() {
      return statusCode
    },
    get body() {
      return body
    },
  }
  return res
}

test('api/geocode retries transient 429 and 503 upstream failures and succeeds on recovery', async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    if (calls === 1) return { ok: false, status: 429 }
    if (calls === 2) return { ok: false, status: 503 }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            id: 1,
            name: 'Reykjavik',
            admin1: 'Capital Region',
            country: 'Iceland',
            latitude: 64.1466,
            longitude: -21.9426,
            timezone: 'Atlantic/Reykjavik',
          },
        ],
      }),
    }
  }

  try {
    const res = createMockResponse()
    await geocodeHandler(
      { method: 'GET', query: { q: 'ReykjavikRetryTest' }, headers: { 'x-forwarded-for': '10.0.0.1' } },
      res
    )
    assert.equal(calls, 3)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.results.length, 1)
    assert.equal(res.getHeader('cache-control'), 'public, s-maxage=3600, stale-while-revalidate=86400')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('api/geocode returns HTTP 502 with Cache-Control: no-store after exhausting retries', async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return { ok: false, status: 503 }
  }

  try {
    const res = createMockResponse()
    await geocodeHandler(
      { method: 'GET', query: { q: 'ExhaustedUpstreamTest' }, headers: { 'x-forwarded-for': '10.0.0.2' } },
      res
    )
    assert.equal(calls, 3)
    assert.equal(res.statusCode, 502)
    assert.equal(res.getHeader('cache-control'), 'no-store')
    assert.deepEqual(res.body.results, [])
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('api/geocode sends Cache-Control: no-store on empty results and does not memoize empty arrays', async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return {
      ok: true,
      status: 200,
      json: async () => ({ results: [] }),
    }
  }

  try {
    const res1 = createMockResponse()
    await geocodeHandler(
      { method: 'GET', query: { q: 'NowhereEmptyTest' }, headers: { 'x-forwarded-for': '10.0.0.3' } },
      res1
    )
    assert.equal(res1.statusCode, 200)
    assert.deepEqual(res1.body.results, [])
    assert.equal(res1.getHeader('cache-control'), 'no-store')

    const res2 = createMockResponse()
    await geocodeHandler(
      { method: 'GET', query: { q: 'NowhereEmptyTest' }, headers: { 'x-forwarded-for': '10.0.0.3' } },
      res2
    )
    assert.equal(calls, 2, 'empty result should not be served from memo cache')
    assert.equal(res2.getHeader('cache-control'), 'no-store')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('api/geocode sends Cache-Control: no-store on 429 rate-limit and 400/405 error responses', async () => {
  const methodRes = createMockResponse()
  await geocodeHandler({ method: 'POST', query: {}, headers: {} }, methodRes)
  assert.equal(methodRes.statusCode, 405)
  assert.equal(methodRes.getHeader('cache-control'), 'no-store')

  const longRes = createMockResponse()
  await geocodeHandler({ method: 'GET', query: { q: 'a'.repeat(101) }, headers: {} }, longRes)
  assert.equal(longRes.statusCode, 400)
  assert.equal(longRes.getHeader('cache-control'), 'no-store')

  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ results: [] }) })
  try {
    const ip = '10.0.0.99'
    for (let i = 0; i < 40; i += 1) {
      const r = createMockResponse()
      await geocodeHandler({ method: 'GET', query: { q: `RateLimit${i}` }, headers: { 'x-forwarded-for': ip } }, r)
      assert.equal(r.statusCode, 200)
    }
    const limited = createMockResponse()
    await geocodeHandler({ method: 'GET', query: { q: 'RateLimit41' }, headers: { 'x-forwarded-for': ip } }, limited)
    assert.equal(limited.statusCode, 429)
    assert.equal(limited.getHeader('cache-control'), 'no-store')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('server geocodeCity retries transient failures, enforces disk cache TTL, and skips empty writes', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-geocode-test-'))
  try {
    // 1. Empty results are never written to disk
    let emptyCalls = 0
    const emptyResults = await geocodeCity('NowhereCity', {
      cacheDir: tempDir,
      retryDelaysMs: [10, 20],
      fetcher: async () => {
        emptyCalls += 1
        return { ok: true, status: 200, json: async () => ({ results: [] }) }
      },
    })
    assert.deepEqual(emptyResults, [])
    assert.equal(emptyCalls, 1)
    assert.deepEqual(await readdir(tempDir), [], 'empty results must not be written to disk cache')

    // 2. Retries transient 429/503 and caches non-empty results with TTL
    let currentTime = 1_000_000
    let fetchCalls = 0
    const flakyFetcher = async () => {
      fetchCalls += 1
      if (fetchCalls === 1) return { ok: false, status: 429 }
      if (fetchCalls === 2) return { ok: false, status: 503 }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [
            {
              id: 2,
              name: 'Zurich',
              admin1: 'Zurich',
              country: 'Switzerland',
              latitude: 47.3769,
              longitude: 8.5417,
              timezone: 'Europe/Zurich',
            },
          ],
        }),
      }
    }

    const first = await geocodeCity('Zurich', {
      cacheDir: tempDir,
      retryDelaysMs: [10, 20],
      ttlMs: 5000,
      now: () => currentTime,
      fetcher: flakyFetcher,
    })
    assert.equal(fetchCalls, 3)
    assert.equal(first.length, 1)
    assert.equal(first[0].name, 'Zurich')

    // Within TTL -> served from disk without hitting fetcher
    currentTime += 1000
    const second = await geocodeCity('Zurich', {
      cacheDir: tempDir,
      retryDelaysMs: [10, 20],
      ttlMs: 5000,
      now: () => currentTime,
      fetcher: async () => {
        throw new Error('should have hit disk cache')
      },
    })
    assert.equal(second[0].name, 'Zurich')

    // Past TTL -> refetches from upstream
    currentTime += 6000
    let refreshedCalls = 0
    const third = await geocodeCity('Zurich', {
      cacheDir: tempDir,
      retryDelaysMs: [10, 20],
      ttlMs: 5000,
      now: () => currentTime,
      fetcher: async () => {
        refreshedCalls += 1
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              {
                id: 2,
                name: 'Zurich',
                admin1: 'Zurich',
                country: 'Switzerland',
                latitude: 47.3769,
                longitude: 8.5417,
                timezone: 'Europe/Zurich',
              },
            ],
          }),
        }
      },
    })
    assert.equal(refreshedCalls, 1)
    assert.equal(third[0].name, 'Zurich')

    // Legacy raw empty array file on disk is ignored and refetched
    await writeFile(join(tempDir, 'legacycity.json'), '[]')
    let legacyCalls = 0
    const legacy = await geocodeCity('LegacyCity', {
      cacheDir: tempDir,
      retryDelaysMs: [10, 20],
      fetcher: async () => {
        legacyCalls += 1
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { id: 3, name: 'LegacyCity', admin1: '', country: 'Test', latitude: 1, longitude: 2, timezone: 'UTC' },
            ],
          }),
        }
      },
    })
    assert.equal(legacyCalls, 1)
    assert.equal(legacy[0].name, 'LegacyCity')
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})

test('server /api/geocode returns HTTP 502 instead of HTTP 200 when upstream fails', async () => {
  const server = createAppServer({
    geocode: async () => {
      throw new Error('Geocoding failed with HTTP 503')
    },
  })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/geocode?q=London`)
    assert.equal(response.status, 502)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const payload = await response.json()
    assert.deepEqual(payload.results, [])
    assert.match(payload.error, /503/)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})
