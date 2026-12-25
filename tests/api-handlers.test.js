import test from 'node:test'
import assert from 'node:assert/strict'
import geocodeHandler from '../api/geocode.js'
import ephemerisHandler from '../api/ephemeris.js'
import synthesizeHandler from '../api/synthesize.js'
import { buildReceiptData } from '../src/receipt-formatter.js'

function mockResponse() {
  const headers = {}
  const res = {
    statusCode: 200,
    body: null,
    ended: false,
    headers,
    setHeader(key, value) {
      headers[key.toLowerCase()] = value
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
      this.ended = true
      return this
    },
  }
  return res
}

test('api/geocode sets CDN caching only on 200 and no-store on 4xx/5xx responses', async () => {
  const resShort = mockResponse()
  await geocodeHandler({ method: 'GET', query: { q: 'a' }, headers: {} }, resShort)
  assert.equal(resShort.statusCode, 200)
  assert.match(resShort.headers['cache-control'], /s-maxage=3600/)

  const resMethod = mockResponse()
  await geocodeHandler({ method: 'POST', query: {}, headers: {} }, resMethod)
  assert.equal(resMethod.statusCode, 405)
  assert.equal(resMethod.headers['cache-control'], 'no-store')

  const resTooLong = mockResponse()
  await geocodeHandler({ method: 'GET', query: { q: 'x'.repeat(101) }, headers: {} }, resTooLong)
  assert.equal(resTooLong.statusCode, 400)
  assert.equal(resTooLong.headers['cache-control'], 'no-store')

  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: false, status: 503 })
  try {
    const resUpstream = mockResponse()
    await geocodeHandler(
      { method: 'GET', query: { q: 'UncachedCityNameXYZ' }, headers: {} },
      resUpstream,
    )
    assert.equal(resUpstream.statusCode, 502)
    assert.equal(resUpstream.headers['cache-control'], 'no-store')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('api/ephemeris separates 400 validation errors from 502 upstream Horizons failures', async () => {
  const resHealth = mockResponse()
  await ephemerisHandler({ method: 'GET', headers: {} }, resHealth)
  assert.equal(resHealth.statusCode, 200)
  assert.equal(resHealth.body.ok, true)

  const resBadJson = mockResponse()
  await ephemerisHandler({ method: 'POST', body: '{bad json', headers: {} }, resBadJson)
  assert.equal(resBadJson.statusCode, 400)
  assert.equal(resBadJson.headers['cache-control'], 'no-store')

  const resBadBody = mockResponse()
  await ephemerisHandler(
    { method: 'POST', body: { timestamp: 'not-a-date', bodies: [] }, headers: {} },
    resBadBody,
  )
  assert.equal(resBadBody.statusCode, 400)
  assert.equal(resBadBody.headers['cache-control'], 'no-store')

  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: false, status: 404 })
  try {
    const resUpstream = mockResponse()
    await ephemerisHandler(
      {
        method: 'POST',
        body: {
          timestamp: '2020-01-01T00:00:00.000Z',
          bodies: [{ command: '1;' }],
          frame: 'geocentric',
        },
        headers: {},
      },
      resUpstream,
    )
    assert.equal(resUpstream.statusCode, 502)
    assert.equal(resUpstream.headers['cache-control'], 'no-store')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('api/synthesize rejects cross-origin requests and returns clean 503 JSON when unconfigured', async () => {
  const resCrossOrigin = mockResponse()
  await synthesizeHandler(
    {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'codex.example' },
      body: { packet: { test: true } },
    },
    resCrossOrigin,
  )
  assert.equal(resCrossOrigin.statusCode, 403)
  assert.equal(resCrossOrigin.headers['cache-control'], 'no-store')

  const prevGemini = process.env.GEMINI_API_KEY
  const prevOpenRouter = process.env.OPENROUTER_API_KEY
  delete process.env.GEMINI_API_KEY
  delete process.env.OPENROUTER_API_KEY
  try {
    const resUnconfigured = mockResponse()
    await synthesizeHandler(
      {
        method: 'POST',
        headers: { host: 'codex.example' },
        body: { packet: { test: true } },
      },
      resUnconfigured,
    )
    assert.equal(resUnconfigured.statusCode, 503)
    assert.equal(resUnconfigured.body.ok, false)
    assert.equal(resUnconfigured.headers['cache-control'], 'no-store')
  } finally {
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini
    if (prevOpenRouter !== undefined) process.env.OPENROUTER_API_KEY = prevOpenRouter
  }
})

test('buildReceiptData avoids hardcoded localhost URLs outside a browser and honors explicit baseOrigin', () => {
  const baseArgs = {
    readingData: {
      courts: [],
      populatedCourts: [],
      angles: [],
      gatesOcc: [],
      chordFamilies: new Map(),
    },
    majorPlacements: [],
    skyPlacements: new Map(),
    chartAngles: null,
    angleConfidence: 'exact',
    birthParams: {
      name: 'GREENWICH J2000',
      moment: '2000-01-01T12:00',
      city: 'Greenwich, United Kingdom',
      latitude: 51.4769,
      longitude: -0.0005,
      timezone: 'UTC',
    },
    skyTimestamp: '2000-01-01T12:00:00.000Z',
    skyMode: 'birth',
    perspective: 'geocentric',
    ephemerisSource: 'NASA/JPL Horizons (Standard Epoch Anchor)',
  }

  const relativeReceipt = buildReceiptData(baseArgs)
  assert.ok(!relativeReceipt.qrPayload.includes('localhost'), 'QR payload must not leak localhost')
  assert.ok(relativeReceipt.qrPayload.startsWith('/?souvenir=1'))

  const hostedReceipt = buildReceiptData({ ...baseArgs, baseOrigin: 'https://codex.example/' })
  assert.ok(hostedReceipt.qrPayload.startsWith('https://codex.example/?souvenir=1'))
})
