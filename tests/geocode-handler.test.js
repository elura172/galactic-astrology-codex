import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { geocodeCacheKey, handleGeocodeRequest } from '../server/handlers/geocode.js'
import { createMemoryCache, createRateLimiter } from '../server/handlers/http.js'
import { createGeocodeHandler } from '../api/geocode.js'
import { createCodexServer } from '../server/server.js'

function mockVercelResponse() {
  const headers = {}
  let statusCode = 200
  let jsonBody = null
  const res = {
    setHeader(key, value) {
      headers[key.toLowerCase()] = value
    },
    status(code) {
      statusCode = code
      return res
    },
    json(payload) {
      jsonBody = payload
      return res
    },
    end() {
      return res
    },
    get result() {
      return { status: statusCode, headers, body: jsonBody }
    },
  }
  return res
}

async function listenEphemeral(server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}

test('geocodeCacheKey uses SHA-256 over normalized query and isolates non-ASCII cities', () => {
  const tokyoKey = geocodeCacheKey('東京')
  const osakaKey = geocodeCacheKey('大阪')
  const munichKey = geocodeCacheKey('München')
  const zurichKey = geocodeCacheKey('Zürich')

  assert.equal(tokyoKey.length, 64)
  assert.match(tokyoKey, /^[0-9a-f]{64}$/)
  assert.notEqual(tokyoKey, osakaKey)
  assert.notEqual(munichKey, zurichKey)
  assert.equal(geocodeCacheKey('  Tokyo  '), geocodeCacheKey('tokyo'))
})

test('handleGeocodeRequest validates method, query length, rate limits, and error cache headers', async () => {
  const badMethod = await handleGeocodeRequest({ method: 'POST', query: { q: 'Tokyo' } })
  assert.equal(badMethod.status, 405)
  assert.equal(badMethod.headers['cache-control'], 'no-store')

  let called = 0
  const shortRes = await handleGeocodeRequest(
    { method: 'GET', query: { q: 'a' } },
    { fetchImpl: async () => { called += 1 } },
  )
  assert.equal(shortRes.status, 200)
  assert.deepEqual(shortRes.body, { query: 'a', results: [] })
  assert.equal(called, 0)

  const longRes = await handleGeocodeRequest({ method: 'GET', query: { q: 'x'.repeat(101) } })
  assert.equal(longRes.status, 400)
  assert.equal(longRes.headers['cache-control'], 'no-store')

  const limiter = createRateLimiter({ windowMs: 60_000, limit: 1 })
  const okFetch = async () =>
    new Response(JSON.stringify({ results: [{ id: 1, name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }), {
      status: 200,
    })
  const first = await handleGeocodeRequest(
    { method: 'GET', headers: { 'x-forwarded-for': '1.2.3.4' }, query: { q: 'Paris' } },
    { rateLimiter: limiter, fetchImpl: okFetch, cache: createMemoryCache(10) },
  )
  assert.equal(first.status, 200)
  const limited = await handleGeocodeRequest(
    { method: 'GET', headers: { 'x-forwarded-for': '1.2.3.4' }, query: { q: 'Lyon' } },
    { rateLimiter: limiter, fetchImpl: okFetch, cache: createMemoryCache(10) },
  )
  assert.equal(limited.status, 429)
  assert.equal(limited.headers['cache-control'], 'no-store')
  assert.ok(Number(limited.headers['retry-after']) > 0)
})

test('Vercel and Node /api/geocode adapters isolate non-ASCII cache entries and return 502 with no-store on failures', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-geocode-test-'))
  try {
    const cityCatalog = {
      '東京': { id: 1850147, name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', latitude: 35.6895, longitude: 139.6917, timezone: 'Asia/Tokyo', country_code: 'JP' },
      '大阪': { id: 1853909, name: 'Osaka', admin1: 'Osaka', country: 'Japan', latitude: 34.6937, longitude: 135.5023, timezone: 'Asia/Tokyo', country_code: 'JP' },
    }
    let fetchCount = 0
    const mockFetch = async url => {
      fetchCount += 1
      const name = new URL(url).searchParams.get('name')
      if (name === 'OutageCity') {
        return new Response('upstream error', { status: 503 })
      }
      if (name === 'NetworkCrash') {
        throw new Error('ECONNRESET')
      }
      const match = cityCatalog[name]
      return new Response(JSON.stringify({ results: match ? [match] : [] }), { status: 200 })
    }

    const vercelHandler = createGeocodeHandler({ fetchImpl: mockFetch, rateLimiter: null })
    const nodeServer = createCodexServer({ geocodeCacheDir: tempDir, fetchImpl: mockFetch })
    const { baseUrl, close } = await listenEphemeral(nodeServer)

    try {
      // Non-ASCII queries on Node server produce distinct cache files and distinct results
      const tokyoHttp = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('東京')}`)
      const tokyoBody = await tokyoHttp.json()
      const osakaHttp = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('大阪')}`)
      const osakaBody = await osakaHttp.json()

      assert.equal(tokyoHttp.status, 200)
      assert.equal(osakaHttp.status, 200)
      assert.equal(tokyoBody.results[0].name, 'Tokyo')
      assert.equal(osakaBody.results[0].name, 'Osaka')

      const cachedFiles = await readdir(tempDir)
      assert.equal(cachedFiles.length, 2)

      // Repeat query hits file cache (no new fetch)
      const beforeRepeat = fetchCount
      const tokyoRepeat = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('東京')}`)
      assert.equal(tokyoRepeat.status, 200)
      assert.equal((await tokyoRepeat.json()).results[0].name, 'Tokyo')
      assert.equal(fetchCount, beforeRepeat)

      // Upstream HTTP 503 -> HTTP 502 with cache-control: no-store on both Vercel and Node
      const vFail = mockVercelResponse()
      await vercelHandler({ method: 'GET', headers: {}, query: { q: 'OutageCity' } }, vFail)
      const nFailHttp = await fetch(`${baseUrl}/api/geocode?q=OutageCity`)
      const nFailBody = await nFailHttp.json()

      assert.equal(vFail.result.status, 502)
      assert.equal(nFailHttp.status, 502)
      assert.equal(vFail.result.headers['cache-control'], 'no-store')
      assert.equal(nFailHttp.headers.get('cache-control'), 'no-store')
      assert.deepEqual(vFail.result.body, nFailBody)

      // Upstream network error -> HTTP 502 with cache-control: no-store on both Vercel and Node
      const vNet = mockVercelResponse()
      await vercelHandler({ method: 'GET', headers: {}, query: { q: 'NetworkCrash' } }, vNet)
      const nNetHttp = await fetch(`${baseUrl}/api/geocode?q=NetworkCrash`)
      const nNetBody = await nNetHttp.json()

      assert.equal(vNet.result.status, 502)
      assert.equal(nNetHttp.status, 502)
      assert.equal(vNet.result.headers['cache-control'], 'no-store')
      assert.equal(nNetHttp.headers.get('cache-control'), 'no-store')
      assert.deepEqual(vNet.result.body, nNetBody)
    } finally {
      await close()
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})
