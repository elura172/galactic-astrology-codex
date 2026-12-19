import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/ephemeris.js'

function createResponse() {
  const headers = new Map()
  const res = {
    statusCode: 200,
    headers,
    body: undefined,
    ended: false,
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
      res.ended = true
      return res
    },
    end() {
      res.ended = true
      return res
    },
  }
  return res
}

function horizonsPayload(longitude = 184.4530625, latitude = 11.8375968) {
  return {
    result: `header\n$$SOE\n 2000-Jan-01 12:00:00.000, , , ${longitude}, ${latitude},\n$$EOE\nfooter`,
  }
}

function assertCorsHeaders(res) {
  assert.equal(res.headers.get('access-control-allow-origin'), process.env.SKY_ORIGIN || '*')
  assert.equal(res.headers.get('access-control-allow-methods'), 'POST, GET, OPTIONS')
  assert.equal(res.headers.get('access-control-allow-headers'), 'content-type')
  assert.equal(res.headers.get('access-control-max-age'), '86400')
}

test('answers OPTIONS preflight with 204 and CORS headers', async () => {
  const res = createResponse()
  await handler({ method: 'OPTIONS' }, res)
  assert.equal(res.statusCode, 204)
  assert.equal(res.ended, true)
  assertCorsHeaders(res)
})

test('answers GET with health payload and CORS headers', async () => {
  const res = createResponse()
  await handler({ method: 'GET' }, res)
  assert.equal(res.statusCode, 200)
  assertCorsHeaders(res)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.service, 'codex-ephemeris')
  assert.equal(typeof res.body.cached, 'number')
})

test('rejects unsupported HTTP methods with 405', async () => {
  const res = createResponse()
  await handler({ method: 'DELETE' }, res)
  assert.equal(res.statusCode, 405)
  assert.deepEqual(res.body, { error: 'Method not allowed.' })
  assertCorsHeaders(res)
})

test('validates timestamp, bodies count, Horizons command, frame, and JSON syntax', async () => {
  const cases = [
    {
      body: { timestamp: 'not-a-date', bodies: [{ command: '1;' }] },
      pattern: /valid ISO timestamp/,
    },
    {
      body: { timestamp: '2000-01-01T12:00:00Z', bodies: [] },
      pattern: /between 1 and 110 bodies/,
    },
    {
      body: {
        timestamp: '2000-01-01T12:00:00Z',
        bodies: Array.from({ length: 111 }, (_, i) => ({ command: `${i + 1};` })),
      },
      pattern: /between 1 and 110 bodies/,
    },
    {
      body: { timestamp: '2000-01-01T12:00:00Z', bodies: [{ command: 'Ceres' }] },
      pattern: /numeric Horizons command/,
    },
    {
      body: { timestamp: '2000-01-01T12:00:00Z', bodies: [{ command: '1;' }], frame: 'topocentric' },
      pattern: /heliocentric or geocentric/,
    },
    {
      body: '{invalid-json',
      pattern: /./,
    },
  ]

  for (const { body, pattern } of cases) {
    const res = createResponse()
    await handler({ method: 'POST', body }, res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.match(res.body.error, pattern)
    assertCorsHeaders(res)
  }
})

test('fetches placements, sets immutable cache-control, and serves memoized hits without re-fetching', async () => {
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async (url) => {
    calls += 1
    assert.match(String(url), /ssd\.jpl\.nasa\.gov\/api\/horizons\.api/)
    return { ok: true, status: 200, json: async () => horizonsPayload(123.45, -2.5) }
  }

  try {
    const timestamp = '2001-02-03T04:05:06.000Z'
    const firstRes = createResponse()
    await handler({
      method: 'POST',
      body: JSON.stringify({
        timestamp,
        frame: 'geocentric',
        bodies: [{ command: '1;', seat: 1, name: 'Ceres' }],
      }),
    }, firstRes)

    assert.equal(firstRes.statusCode, 200)
    assert.equal(calls, 1)
    assert.equal(firstRes.headers.get('cache-control'), 'public, max-age=31536000, immutable')
    assert.equal(firstRes.body.timestamp, timestamp)
    assert.equal(firstRes.body.frame, 'geocentric')
    assert.equal(firstRes.body.source, 'NASA/JPL Horizons')
    assert.deepEqual(firstRes.body.placements, [{
      command: '1;',
      longitude: 123.45,
      latitude: -2.5,
      timestamp,
      center: 'geocentric',
      origin: '500@399',
      frame: 'apparent ecliptic-of-date',
      source: 'NASA/JPL Horizons',
      seat: 1,
      name: 'Ceres',
    }])

    // Second request for the same body/instant/frame hits memoization cache and overlays seat/name.
    const secondRes = createResponse()
    await handler({
      method: 'POST',
      body: {
        timestamp,
        center: 'geocentric',
        bodies: [{ command: '1;', seat: 99, name: 'Ceres Alias' }],
      },
    }, secondRes)

    assert.equal(secondRes.statusCode, 200)
    assert.equal(calls, 1, 'memoized placement should not trigger a second Horizons fetch')
    assert.equal(secondRes.body.placements[0].seat, 99)
    assert.equal(secondRes.body.placements[0].name, 'Ceres Alias')
    assert.equal(secondRes.body.placements[0].longitude, 123.45)

    const healthRes = createResponse()
    await handler({ method: 'GET' }, healthRes)
    assert.ok(healthRes.body.cached >= 1)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('retries HTTP 429 and 5xx with exponential backoff before succeeding', async () => {
  const realFetch = globalThis.fetch
  const realSetTimeout = globalThis.setTimeout
  const delays = []
  let calls = 0

  globalThis.setTimeout = (fn, ms, ...args) => {
    delays.push(ms)
    return realSetTimeout(fn, 0, ...args)
  }
  globalThis.fetch = async () => {
    calls += 1
    if (calls === 1) return { ok: false, status: 429 }
    if (calls === 2) return { ok: false, status: 503 }
    return { ok: true, status: 200, json: async () => horizonsPayload(210.25, 3.75) }
  }

  try {
    const res = createResponse()
    await handler({
      method: 'POST',
      body: {
        timestamp: '2002-03-04T05:06:07.000Z',
        bodies: [{ command: '2;', seat: 2, name: 'Pallas' }],
      },
    }, res)

    assert.equal(res.statusCode, 200)
    assert.equal(calls, 3)
    assert.deepEqual(delays, [500, 1000])
    assert.equal(res.body.placements[0].longitude, 210.25)
    assert.equal(res.body.frame, 'heliocentric')
  } finally {
    globalThis.fetch = realFetch
    globalThis.setTimeout = realSetTimeout
  }
})

test('fails immediately on non-retryable 4xx and returns 400 after exhausting 5xx retries', async () => {
  const realFetch = globalThis.fetch
  const realSetTimeout = globalThis.setTimeout
  const delays = []
  let calls = 0

  globalThis.setTimeout = (fn, ms, ...args) => {
    delays.push(ms)
    return realSetTimeout(fn, 0, ...args)
  }

  try {
    globalThis.fetch = async () => {
      calls += 1
      return { ok: false, status: 404 }
    }

    const notFoundRes = createResponse()
    await handler({
      method: 'POST',
      body: {
        timestamp: '2003-04-05T06:07:08.000Z',
        bodies: [{ command: '3;' }],
      },
    }, notFoundRes)

    assert.equal(notFoundRes.statusCode, 400)
    assert.equal(notFoundRes.headers.get('cache-control'), 'no-store')
    assert.equal(calls, 1)
    assert.deepEqual(delays, [])
    assert.equal(notFoundRes.body.error, 'Horizons request failed with HTTP 404.')

    calls = 0
    globalThis.fetch = async () => {
      calls += 1
      return { ok: false, status: 502 }
    }

    const unavailableRes = createResponse()
    await handler({
      method: 'POST',
      body: {
        timestamp: '2004-05-06T07:08:09.000Z',
        bodies: [{ command: '4;' }],
      },
    }, unavailableRes)

    assert.equal(unavailableRes.statusCode, 400)
    assert.equal(unavailableRes.headers.get('cache-control'), 'no-store')
    assert.equal(calls, 3)
    assert.deepEqual(delays, [500, 1000])
    assert.equal(unavailableRes.body.error, 'Horizons is unavailable (HTTP 502).')
  } finally {
    globalThis.fetch = realFetch
    globalThis.setTimeout = realSetTimeout
  }
})
