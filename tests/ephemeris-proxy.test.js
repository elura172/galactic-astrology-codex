import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import vercelHandler from '../api/ephemeris.js'
import { createAppServer } from '../server/server.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const phoneEngine = await import('../dist-phone/codex-data.js')

const SAMPLE_HORIZONS_OK = {
  result: 'header\n$$SOE\n 2000-Jan-01 12:00:00.000, , , 184.4530625, 11.8375968,\n$$EOE\nfooter',
}

function createMockRes() {
  const headers = new Map()
  let statusCode = 200
  let body = null
  return {
    setHeader(key, value) { headers.set(key.toLowerCase(), value) },
    getHeader(key) { return headers.get(key.toLowerCase()) },
    status(code) { statusCode = code; return this },
    json(payload) { body = payload; return this },
    end() { return this },
    result() { return { status: statusCode, headers, body } },
  }
}

test('api/ephemeris returns HTTP 400 with no-store for invalid JSON and validation errors', async () => {
  const badJsonRes = createMockRes()
  await vercelHandler({ method: 'POST', body: '{not-json' }, badJsonRes)
  assert.equal(badJsonRes.result().status, 400)
  assert.equal(badJsonRes.result().headers.get('cache-control'), 'no-store')

  const badBodyRes = createMockRes()
  await vercelHandler({ method: 'POST', body: { timestamp: 'not-a-date', bodies: [{ command: '1;' }] } }, badBodyRes)
  assert.equal(badBodyRes.result().status, 400)
  assert.equal(badBodyRes.result().headers.get('cache-control'), 'no-store')
  assert.match(badBodyRes.result().body.error, /ISO timestamp/)

  const badCmdRes = createMockRes()
  await vercelHandler({ method: 'POST', body: { timestamp: '2026-01-01T00:00:00Z', bodies: [{ command: 'Ceres' }] } }, badCmdRes)
  assert.equal(badCmdRes.result().status, 400)
  assert.equal(badCmdRes.result().headers.get('cache-control'), 'no-store')
})

test('api/ephemeris returns HTTP 503 with no-store on persistent Horizons 503 and retries 3 times', async () => {
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return { ok: false, status: 503, json: async () => ({}) }
  }
  try {
    const res = createMockRes()
    await vercelHandler({
      method: 'POST',
      body: { timestamp: '2026-01-02T00:00:00Z', bodies: [{ command: '1;', name: 'Ceres' }], frame: 'heliocentric' },
    }, res)
    assert.equal(calls, 3)
    assert.equal(res.result().status, 503)
    assert.equal(res.result().headers.get('cache-control'), 'no-store')
    assert.match(res.result().body.error, /503/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('api/ephemeris retries thrown TypeError and TimeoutError and recovers when Horizons succeeds', async () => {
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    if (calls === 1) throw new TypeError('fetch failed')
    if (calls === 2) throw new DOMException('Timed out', 'TimeoutError')
    return { ok: true, status: 200, json: async () => SAMPLE_HORIZONS_OK }
  }
  try {
    const res = createMockRes()
    await vercelHandler({
      method: 'POST',
      body: { timestamp: '2026-01-03T00:00:00Z', bodies: [{ command: '2;', name: 'Pallas' }], frame: 'heliocentric' },
    }, res)
    assert.equal(calls, 3)
    assert.equal(res.result().status, 200)
    assert.equal(res.result().body.placements.length, 1)
    assert.equal(res.result().body.placements[0].longitude, 184.4530625)
    assert.equal(res.result().body.frame, 'heliocentric')
    assert.equal(res.result().body.source, 'NASA/JPL Horizons')
  } finally {
    globalThis.fetch = realFetch
  }
})

test('api/ephemeris returns HTTP 504 JSON with no-store when 25s batch deadline expires on an 8-body batch', async () => {
  const realFetch = globalThis.fetch
  const realNow = Date.now
  let now = 1_700_000_000_000
  Date.now = () => now
  globalThis.fetch = async () => {
    now += 15_000
    throw new DOMException('Timed out', 'TimeoutError')
  }
  try {
    const bodies = Array.from({ length: 8 }, (_, i) => ({ command: `${100 + i};`, name: `Body ${i}` }))
    const res = createMockRes()
    await vercelHandler({
      method: 'POST',
      body: { timestamp: '2026-01-04T00:00:00Z', bodies, frame: 'heliocentric' },
    }, res)
    assert.equal(res.result().status, 504)
    assert.equal(res.result().headers.get('cache-control'), 'no-store')
    assert.match(res.result().body.error, /deadline|timed out/i)
  } finally {
    globalThis.fetch = realFetch
    Date.now = realNow
  }
})

test('server/server.js maps validation errors to 400 and upstream Horizons failures to 503/504 with retries', async () => {
  const realFetch = globalThis.fetch
  const server = createAppServer()
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const endpoint = `http://127.0.0.1:${port}/api/ephemeris`

  try {
    // 1. Invalid JSON -> 400 with cache-control: no-store
    const badJson = await realFetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid',
    })
    assert.equal(badJson.status, 400)
    assert.equal(badJson.headers.get('cache-control'), 'no-store')

    // 2. Upstream Horizons transient TypeError -> retries and succeeds with 200
    let horizonsCalls = 0
    globalThis.fetch = async (url, options) => {
      if (String(url).startsWith('https://ssd.jpl.nasa.gov/')) {
        horizonsCalls += 1
        if (horizonsCalls === 1) throw new TypeError('socket hang up')
        return { ok: true, status: 200, json: async () => SAMPLE_HORIZONS_OK }
      }
      return realFetch(url, options)
    }
    const okRes = await realFetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp: new Date(Date.now() - 1000).toISOString(),
        bodies: [{ command: '99991;', name: 'TestBody' }],
        center: 'geocentric',
      }),
    })
    assert.equal(okRes.status, 200)
    assert.equal(horizonsCalls, 2)
    const okBody = await okRes.json()
    assert.equal(okBody.center, 'geocentric')
    assert.equal(okBody.placements[0].longitude, 184.4530625)

    // 3. Persistent Horizons 503 -> 503 with cache-control: no-store after 3 attempts
    horizonsCalls = 0
    globalThis.fetch = async (url, options) => {
      if (String(url).startsWith('https://ssd.jpl.nasa.gov/')) {
        horizonsCalls += 1
        return { ok: false, status: 503, json: async () => ({}) }
      }
      return realFetch(url, options)
    }
    const errRes = await realFetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        bodies: [{ command: '99992;', name: 'FailBody' }],
        center: 'geocentric',
      }),
    })
    assert.equal(errRes.status, 503)
    assert.equal(errRes.headers.get('cache-control'), 'no-store')
    assert.equal(horizonsCalls, 3)
  } finally {
    globalThis.fetch = realFetch
    await new Promise(resolve => server.close(resolve))
  }
})

test('mobile fetchGlyphLongitudes retries when proxy returns HTTP 503 for Horizons outage', async () => {
  const glyphs = phoneEngine.parseCodex(readFileSync(join(root, 'codex_of_celestial_glyphs.md'), 'utf8')).slice(0, 2)
  const realFetch = globalThis.fetch
  let proxyCalls = 0
  let horizonsCalls = 0

  globalThis.fetch = async (url, options) => {
    if (url === '/api/ephemeris') {
      proxyCalls += 1
      const res = createMockRes()
      await vercelHandler({ method: 'POST', body: options.body }, res)
      const out = res.result()
      return {
        ok: out.status >= 200 && out.status < 300,
        status: out.status,
        json: async () => out.body,
      }
    }
    horizonsCalls += 1
    // First proxy call fails all 3 attempts with 503 -> proxy returns 503 -> mobile retries -> succeeds!
    if (proxyCalls === 1) return { ok: false, status: 503, json: async () => ({}) }
    return { ok: true, status: 200, json: async () => SAMPLE_HORIZONS_OK }
  }

  try {
    const longitudes = await phoneEngine.fetchGlyphLongitudes(glyphs, '2026-01-05T00:00:00Z', '/api/ephemeris')
    assert.equal(proxyCalls, 2, 'mobile client retried after proxy returned HTTP 503 instead of aborting on 400')
    assert.ok(horizonsCalls >= 4)
    assert.equal(longitudes.placements.length, phoneEngine.uniqueBodies(glyphs).length)
  } finally {
    globalThis.fetch = realFetch
  }
})
