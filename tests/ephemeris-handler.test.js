import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { handleEphemerisRequest, validateEphemerisBody } from '../server/handlers/ephemeris.js'
import { createMemoryCache } from '../server/handlers/http.js'
import { createEphemerisHandler } from '../api/ephemeris.js'
import { createCodexServer } from '../server/server.js'

function mockVercelResponse() {
  const headers = {}
  let statusCode = 200
  let jsonBody = null
  let ended = false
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
      ended = true
      return res
    },
    end() {
      ended = true
      return res
    },
    get result() {
      return { status: statusCode, headers, body: jsonBody, ended }
    },
  }
  return res
}

function horizonsOkResponse(lon = 184.4530625, lat = 11.8375968) {
  return new Response(
    JSON.stringify({
      result: `header\n$$SOE\n 2000-Jan-01 12:00:00.000, , , ${lon}, ${lat},\n$$EOE\nfooter`,
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )
}

async function listenEphemeral(server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}

test('validateEphemerisBody enforces timestamp, bodies, command, and frame/center rules', () => {
  const valid = validateEphemerisBody({
    timestamp: '2000-01-01T12:00:00Z',
    bodies: [{ command: '1;', name: 'Ceres', seat: 1 }],
  })
  assert.equal(valid.frame, 'heliocentric')
  assert.equal(valid.timestamp, '2000-01-01T12:00:00.000Z')

  assert.throws(() => validateEphemerisBody(null), /JSON ephemeris/)
  assert.throws(() => validateEphemerisBody({ timestamp: 'not-a-date', bodies: [{ command: '1;' }] }), /ISO timestamp/)
  assert.throws(() => validateEphemerisBody({ timestamp: '2000-01-01T12:00:00Z', bodies: [] }), /between 1 and 110/)
  assert.throws(
    () => validateEphemerisBody({ timestamp: '2000-01-01T12:00:00Z', bodies: [{ command: 'Ceres' }] }),
    /numeric Horizons command/,
  )
  assert.throws(
    () => validateEphemerisBody({ timestamp: '2000-01-01T12:00:00Z', bodies: [{ command: '1;' }], frame: 'barycentric' }),
    /heliocentric or geocentric/,
  )
  assert.throws(
    () => validateEphemerisBody({ timestamp: '2000-01-01T12:00:00Z', bodies: [{ command: '1;' }], center: 'topocentric' }),
    /heliocentric or geocentric/,
  )
})

test('handleEphemerisRequest retries transient Horizons 429 and 5xx responses', async () => {
  const calls = []
  const responses = [
    new Response('rate limited', { status: 429 }),
    new Response('service unavailable', { status: 503 }),
    horizonsOkResponse(123.45, -1.25),
  ]
  const res = await handleEphemerisRequest(
    {
      method: 'POST',
      body: {
        timestamp: '2000-01-01T12:00:00Z',
        bodies: [{ command: '1;', name: 'Ceres', seat: 7 }],
        frame: 'heliocentric',
      },
    },
    {
      fetchImpl: async url => {
        calls.push(url)
        return responses.shift()
      },
      sleep: async () => {},
      cache: createMemoryCache(10),
    },
  )

  assert.equal(calls.length, 3)
  assert.equal(res.status, 200)
  assert.equal(res.body.center, 'heliocentric')
  assert.equal(res.body.frame, 'heliocentric')
  assert.equal(res.body.placements[0].frame, 'heliocentric ecliptic-of-date')
  assert.equal(res.body.placements[0].longitude, 123.45)
  assert.equal(res.body.placements[0].seat, 7)
  assert.equal(res.headers['cache-control'], 'public, max-age=31536000, immutable')
})

test('handleEphemerisRequest returns 502 with no-store after exhausting Horizons retries', async () => {
  let attempts = 0
  const res = await handleEphemerisRequest(
    {
      method: 'POST',
      body: {
        timestamp: '2000-01-01T12:00:00Z',
        bodies: [{ command: '1;' }],
      },
    },
    {
      fetchImpl: async () => {
        attempts += 1
        return new Response('busy', { status: 503 })
      },
      sleep: async () => {},
    },
  )

  assert.equal(attempts, 3)
  assert.equal(res.status, 502)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.match(res.body.error, /HTTP 503/)
})

test('handleEphemerisRequest handles OPTIONS, GET health, 405, and cache hits with caller seat/name', async () => {
  const cache = createMemoryCache(10)
  let fetchCalls = 0
  const fetchImpl = async () => {
    fetchCalls += 1
    return horizonsOkResponse(77.5, 1.25)
  }

  const optRes = await handleEphemerisRequest({ method: 'OPTIONS' }, { corsHeaders: { 'access-control-allow-origin': '*' } })
  assert.equal(optRes.status, 204)
  assert.equal(optRes.headers['access-control-allow-origin'], '*')

  const delRes = await handleEphemerisRequest({ method: 'DELETE' })
  assert.equal(delRes.status, 405)
  assert.equal(delRes.headers['cache-control'], 'no-store')

  const first = await handleEphemerisRequest(
    {
      method: 'POST',
      body: { timestamp: '2000-01-01T12:00:00Z', bodies: [{ command: '1;', name: 'Ceres', seat: 1 }] },
    },
    { cache, fetchImpl },
  )
  assert.equal(first.status, 200)
  assert.equal(fetchCalls, 1)

  const second = await handleEphemerisRequest(
    {
      method: 'POST',
      body: { timestamp: '2000-01-01T12:00:00Z', bodies: [{ command: '1;', name: 'Ceres Alias', seat: 42 }] },
    },
    { cache, fetchImpl },
  )
  assert.equal(second.status, 200)
  assert.equal(fetchCalls, 1)
  assert.equal(second.body.placements[0].seat, 42)
  assert.equal(second.body.placements[0].name, 'Ceres Alias')

  const getRes = await handleEphemerisRequest({ method: 'GET' }, { cache })
  assert.equal(getRes.status, 200)
  assert.equal(getRes.body.ok, true)
  assert.equal(getRes.body.cached, 1)
})

test('Vercel and Node /api/ephemeris adapters return matching defaults, keys, and per-placement frames', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-ephem-test-'))
  try {
    const mockFetch = async url => {
      const parsed = new URL(url)
      const center = parsed.searchParams.get('CENTER')
      return center === "'500@10'" ? horizonsOkResponse(210.5, 2.25) : horizonsOkResponse(45.75, -0.5)
    }

    const vercelHandler = createEphemerisHandler({
      fetchImpl: mockFetch,
      sleep: async () => {},
    })
    const nodeServer = createCodexServer({
      ephemerisCacheDir: tempDir,
      fetchImpl: mockFetch,
      ephemerisOptions: { sleep: async () => {} },
    })
    const { baseUrl, close } = await listenEphemeral(nodeServer)

    try {
      // 1. Default (omitted frame/center) -> heliocentric on both adapters
      const defaultPayload = {
        timestamp: '2000-01-01T12:00:00Z',
        bodies: [{ command: '1;', name: 'Ceres', seat: 1 }],
      }
      const vDefaultRes = mockVercelResponse()
      await vercelHandler({ method: 'POST', headers: {}, body: defaultPayload }, vDefaultRes)
      const nDefaultHttp = await fetch(`${baseUrl}/api/ephemeris`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(defaultPayload),
      })
      const nDefaultBody = await nDefaultHttp.json()

      assert.equal(vDefaultRes.result.status, 200)
      assert.equal(nDefaultHttp.status, 200)
      assert.deepEqual(vDefaultRes.result.body, nDefaultBody)
      assert.equal(nDefaultBody.center, 'heliocentric')
      assert.equal(nDefaultBody.frame, 'heliocentric')
      assert.equal(nDefaultBody.placements[0].frame, 'heliocentric ecliptic-of-date')
      assert.equal(nDefaultBody.placements[0].origin, '500@10')

      // 2. Geocentric request -> apparent ecliptic-of-date on both adapters
      const geoPayload = {
        timestamp: '2000-01-01T12:00:00Z',
        bodies: [{ command: '1;', name: 'Ceres', seat: 1 }],
        center: 'geocentric',
      }
      const vGeoRes = mockVercelResponse()
      await vercelHandler({ method: 'POST', headers: {}, body: geoPayload }, vGeoRes)
      const nGeoHttp = await fetch(`${baseUrl}/api/ephemeris`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(geoPayload),
      })
      const nGeoBody = await nGeoHttp.json()

      assert.equal(vGeoRes.result.status, 200)
      assert.equal(nGeoHttp.status, 200)
      assert.deepEqual(vGeoRes.result.body, nGeoBody)
      assert.equal(nGeoBody.center, 'geocentric')
      assert.equal(nGeoBody.frame, 'geocentric')
      assert.equal(nGeoBody.placements[0].frame, 'apparent ecliptic-of-date')
      assert.equal(nGeoBody.placements[0].origin, '500@399')

      // 3. Invalid frame -> 400 with no-store on both adapters
      const badPayload = {
        timestamp: '2000-01-01T12:00:00Z',
        bodies: [{ command: '1;' }],
        frame: 'galactic',
      }
      const vBadRes = mockVercelResponse()
      await vercelHandler({ method: 'POST', headers: {}, body: badPayload }, vBadRes)
      const nBadHttp = await fetch(`${baseUrl}/api/ephemeris`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(badPayload),
      })
      assert.equal(vBadRes.result.status, 400)
      assert.equal(nBadHttp.status, 400)
      assert.equal(vBadRes.result.headers['cache-control'], 'no-store')
      assert.equal(nBadHttp.headers.get('cache-control'), 'no-store')

      // Verify file cache entries were written to tempDir
      const cachedFiles = await readdir(tempDir)
      assert.equal(cachedFiles.length, 2)
    } finally {
      await close()
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})
