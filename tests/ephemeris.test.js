import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { MAX_BODIES, MAX_BODY_BYTES, MEMO_LIMIT, RATE_LIMIT } from '../api/ephemeris.js'

function mockResponse() {
  const headers = new Map()
  const res = {
    statusCode: 200,
    body: undefined,
    ended: false,
    setHeader(name, value) {
      headers.set(String(name).toLowerCase(), value)
    },
    getHeader(name) {
      return headers.get(String(name).toLowerCase())
    },
    status(code) {
      res.statusCode = code
      return res
    },
    json(payload) {
      res.body = payload
      res.ended = true
      return res
    },
    end(payload) {
      res.body = payload
      res.ended = true
      return res
    },
  }
  return res
}

function makeHorizonsPayload(longitude = 123.45, latitude = 1.25) {
  return {
    result: `header\n$$SOE\n 2026-Jan-01 00:00:00.000, , , ${longitude}, ${latitude},\n$$EOE\nfooter`,
  }
}

async function withStubbedFetch(fn) {
  const originalFetch = globalThis.fetch
  let fetchCount = 0
  globalThis.fetch = /** @type {any} */ (async url => {
    fetchCount += 1
    const parsed = new URL(url)
    const cmd = parsed.searchParams.get('COMMAND') || ''
    const num = Number(cmd.replace(/[^0-9]/g, '')) || 1
    return {
      ok: true,
      status: 200,
      json: async () => makeHorizonsPayload((num * 13) % 360, 0.5),
    }
  })
  try {
    return await fn(() => fetchCount, () => { fetchCount = 0 })
  } finally {
    globalThis.fetch = originalFetch
  }
}

test('omits wildcard CORS when SKY_ORIGIN is unset and honors explicit SKY_ORIGIN', async () => {
  const previous = process.env.SKY_ORIGIN
  try {
    delete process.env.SKY_ORIGIN
    const optionsRes = mockResponse()
    await handler({ method: 'OPTIONS', headers: { origin: 'https://evil.example' } }, optionsRes)
    assert.equal(optionsRes.statusCode, 204)
    assert.equal(optionsRes.getHeader('access-control-allow-origin'), undefined)

    const getRes = mockResponse()
    await handler({ method: 'GET', headers: {} }, getRes)
    assert.equal(getRes.statusCode, 200)
    assert.equal(getRes.getHeader('access-control-allow-origin'), undefined)

    const crossOriginPost = mockResponse()
    await handler({
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'codex.example', 'x-forwarded-for': '198.51.100.1' },
      body: { timestamp: '2026-01-01T00:00:00Z', bodies: [{ command: '1;' }] },
    }, crossOriginPost)
    assert.equal(crossOriginPost.statusCode, 403)
    assert.equal(crossOriginPost.getHeader('access-control-allow-origin'), undefined)

    process.env.SKY_ORIGIN = 'https://canvas.example'
    const allowedOptions = mockResponse()
    await handler({ method: 'OPTIONS', headers: { origin: 'https://canvas.example' } }, allowedOptions)
    assert.equal(allowedOptions.statusCode, 204)
    assert.equal(allowedOptions.getHeader('access-control-allow-origin'), 'https://canvas.example')
    assert.equal(allowedOptions.getHeader('vary'), 'Origin')

    const disallowedOptions = mockResponse()
    await handler({ method: 'OPTIONS', headers: { origin: 'https://evil.example' } }, disallowedOptions)
    assert.equal(disallowedOptions.statusCode, 204)
    assert.equal(disallowedOptions.getHeader('access-control-allow-origin'), undefined)
  } finally {
    if (previous === undefined) delete process.env.SKY_ORIGIN
    else process.env.SKY_ORIGIN = previous
  }
})

test('rejects oversized bodies arrays and prototype frame names with HTTP 400', async () => {
  const previous = process.env.SKY_ORIGIN
  delete process.env.SKY_ORIGIN
  try {
    const oversizedBodies = Array.from({ length: MAX_BODIES + 1 }, (_, i) => ({ command: `${i + 1};` }))
    const res1 = mockResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.2' },
      body: { timestamp: '2026-01-01T00:00:00Z', bodies: oversizedBodies },
    }, res1)
    assert.equal(res1.statusCode, 400)
    assert.match(res1.body.error, /Supply between 1 and 16 bodies/)

    for (const badFrame of ['toString', 'constructor', '__proto__', 'valueOf']) {
      const res = mockResponse()
      await handler({
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.2' },
        body: { timestamp: '2026-01-01T00:00:00Z', bodies: [{ command: '1;' }], frame: badFrame },
      }, res)
      assert.equal(res.statusCode, 400)
      assert.match(res.body.error, /heliocentric or geocentric/)
    }
  } finally {
    if (previous !== undefined) process.env.SKY_ORIGIN = previous
  }
})

test('rejects oversized request payloads with HTTP 413', async () => {
  const largeName = 'x'.repeat(MAX_BODY_BYTES + 1024)
  const payloadObj = { timestamp: '2026-01-01T00:00:00Z', bodies: [{ command: '1;', name: largeName }] }

  const resString = mockResponse()
  await handler({
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.3' },
    body: JSON.stringify(payloadObj),
  }, resString)
  assert.equal(resString.statusCode, 413)
  assert.equal(resString.getHeader('cache-control'), 'no-store')

  const resObject = mockResponse()
  await handler({
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.3' },
    body: payloadObj,
  }, resObject)
  assert.equal(resObject.statusCode, 413)
  assert.equal(resObject.getHeader('cache-control'), 'no-store')
})

test('deduplicates repeated commands and quantizes timestamps to whole seconds', async () => {
  await withStubbedFetch(async getFetchCount => {
    const res1 = mockResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.4' },
      body: {
        timestamp: '2026-05-01T12:34:56.123Z',
        bodies: [
          { command: '57;', seat: 1, name: 'Mnemosyne A' },
          { command: '57;', seat: 2, name: 'Mnemosyne B' },
        ],
      },
    }, res1)
    assert.equal(res1.statusCode, 200)
    assert.equal(getFetchCount(), 1)
    assert.equal(res1.body.timestamp, '2026-05-01T12:34:56.000Z')
    assert.equal(res1.body.placements.length, 2)
    assert.equal(res1.body.placements[0].seat, 1)
    assert.equal(res1.body.placements[1].seat, 2)

    const res2 = mockResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.4' },
      body: {
        timestamp: '2026-05-01T12:34:56.999Z',
        bodies: [{ command: '57;', seat: 3, name: 'Mnemosyne C' }],
      },
    }, res2)
    assert.equal(res2.statusCode, 200)
    assert.equal(getFetchCount(), 1)
    assert.equal(res2.body.timestamp, '2026-05-01T12:34:56.000Z')
  })
})

test('enforces per-IP rate limiting with HTTP 429 and retry-after while allowing a 14-batch chart load', async () => {
  await withStubbedFetch(async () => {
    const ip = '198.51.100.5'
    // 14 sequential batches of 8 (108 bodies) must stay comfortably within the rate limit
    for (let i = 0; i < 14; i += 1) {
      const res = mockResponse()
      await handler({
        method: 'POST',
        headers: { 'x-forwarded-for': ip },
        body: { timestamp: '2026-06-01T00:00:00Z', bodies: [{ command: `${i + 1};` }] },
      }, res)
      assert.equal(res.statusCode, 200)
    }

    // Exhaust remaining quota for this IP
    for (let i = 14; i < RATE_LIMIT; i += 1) {
      const res = mockResponse()
      await handler({
        method: 'POST',
        headers: { 'x-forwarded-for': ip },
        body: { timestamp: '2026-06-01T00:00:00Z', bodies: [{ command: '1;' }] },
      }, res)
      assert.equal(res.statusCode, 200)
    }

    // Next request must be rate limited with HTTP 429 and retry-after
    const limitedRes = mockResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': ip },
      body: { timestamp: '2026-06-01T00:00:00Z', bodies: [{ command: '1;' }] },
    }, limitedRes)
    assert.equal(limitedRes.statusCode, 429)
    assert.ok(Number(limitedRes.getHeader('retry-after')) >= 1)
    assert.equal(limitedRes.getHeader('cache-control'), 'no-store')
  })
})

test('evicts only the oldest cache entry at MEMO_LIMIT instead of wiping the entire cache', async () => {
  await withStubbedFetch(async (getFetchCount, resetFetchCount) => {
    const baseMs = Date.parse('2025-01-01T00:00:00.000Z')
    // Fill cache past MEMO_LIMIT using distinct IPs so rate limiting does not interfere
    const totalEntries = MEMO_LIMIT + 5
    let inserted = 0
    let reqIdx = 0
    while (inserted < totalEntries) {
      const count = Math.min(MAX_BODIES, totalEntries - inserted)
      const bodies = Array.from({ length: count }, (_, j) => ({ command: `${inserted + j + 1000};` }))
      const ip = `203.0.113.${Math.floor(reqIdx / 20) + 1}`
      reqIdx += 1
      const res = mockResponse()
      await handler({
        method: 'POST',
        headers: { 'x-forwarded-for': ip },
        body: { timestamp: new Date(baseMs).toISOString(), bodies },
      }, res)
      assert.equal(res.statusCode, 200)
      inserted += count
    }

    // Cache size must remain capped at MEMO_LIMIT (not cleared to a tiny number)
    const statusRes = mockResponse()
    await handler({ method: 'GET', headers: {} }, statusRes)
    assert.equal(statusRes.body.cached, MEMO_LIMIT)

    // A recent entry must still be cached (0 outbound fetches)
    resetFetchCount()
    const recentCommand = `${totalEntries - 1 + 1000};`
    const replayRes = mockResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.250' },
      body: { timestamp: new Date(baseMs).toISOString(), bodies: [{ command: recentCommand }] },
    }, replayRes)
    assert.equal(replayRes.statusCode, 200)
    assert.equal(getFetchCount(), 0)
  })
})
