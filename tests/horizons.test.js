import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EphemerisError,
  cacheKey,
  classifyProxyError,
  fetchHorizonsWithRetry,
  horizonsUrl,
  julianDate,
  mapConcurrent,
  parseHorizonsPlacement,
  resolveHorizonsCommand,
  upstreamError,
  validationError,
} from '../server/horizons.js'

test('converts ISO instants to Julian dates and constructs constrained queries', () => {
  assert.equal(julianDate('2000-01-01T12:00:00.000Z'), 2451545)
  const url = new URL(horizonsUrl('1;', '2000-01-01T12:00:00.000Z'))
  assert.equal(url.searchParams.get('COMMAND'), "'1;'")
  assert.equal(url.searchParams.get('CENTER'), "'500@399'")
  assert.equal(url.searchParams.get('QUANTITIES'), "'31'")
  assert.equal(new URL(horizonsUrl('10', '2000-01-01T12:00:00.000Z')).searchParams.get('COMMAND'), "'10'")
  const helioUrl = new URL(horizonsUrl('399', '2000-01-01T12:00:00.000Z', 'heliocentric'))
  assert.equal(helioUrl.searchParams.get('COMMAND'), "'399'")
  assert.equal(helioUrl.searchParams.get('CENTER'), "'500@10'")
  assert.throws(() => horizonsUrl('Ceres', '2000-01-01T12:00:00.000Z'))
})

test('automatically maps pre-cutoff outer planets to Horizons system barycenters', () => {
  // Goethe (Aug 28, 1749): Saturn, Neptune, Pluto precede planet-center limits
  const goethe = '1749-08-28T11:25:16.000Z'
  assert.equal(resolveHorizonsCommand('699', goethe), '6')
  assert.equal(resolveHorizonsCommand('899', goethe), '8')
  assert.equal(resolveHorizonsCommand('999', goethe), '9')
  assert.equal(resolveHorizonsCommand('599', goethe), '599')
  assert.equal(new URL(horizonsUrl('699', goethe)).searchParams.get('COMMAND'), "'6'")
  assert.equal(new URL(horizonsUrl('899', goethe)).searchParams.get('COMMAND'), "'8'")

  // Mozart (Jan 27, 1756): Saturn planet-center is available, Neptune/Pluto use barycenters
  const mozart = '1756-01-27T19:07:49.000Z'
  assert.equal(resolveHorizonsCommand('699', mozart), '699')
  assert.equal(resolveHorizonsCommand('899', mozart), '8')
  assert.equal(resolveHorizonsCommand('999', mozart), '9')

  // Pre-1600 (1452): Mars, Jupiter, Uranus also resolve to barycenters
  const renaissance = '1452-04-23T21:46:14.000Z'
  assert.equal(resolveHorizonsCommand('499', renaissance), '4')
  assert.equal(resolveHorizonsCommand('599', renaissance), '5')
  assert.equal(resolveHorizonsCommand('799', renaissance), '7')

  // Post-1800 (Chopin 1810 & modern 2000): planet-center IDs stay unchanged
  assert.equal(resolveHorizonsCommand('899', '1810-03-01T16:38:44.000Z'), '899')
  assert.equal(resolveHorizonsCommand('999', '1810-03-01T16:38:44.000Z'), '999')
  assert.equal(resolveHorizonsCommand('3784;', goethe), '3784;')
})

test('parses the official Horizons CSV observer-ecliptic row', () => {
  const payload = { result: 'header\n$$SOE\n 2000-Jan-01 12:00:00.000, , , 184.4530625, 11.8375968,\n$$EOE\nfooter' }
  assert.deepEqual(parseHorizonsPlacement(payload), { longitude: 184.4530625, latitude: 11.8375968 })
  assert.throws(() => parseHorizonsPlacement({ error: 'unknown target' }), /unknown target/)
})

test('cache keys distinguish body and instant without storing personal labels', () => {
  assert.equal(cacheKey('1;', '2000-01-01T12:00:00Z').length, 64)
  assert.notEqual(cacheKey('1;', '2000-01-01T12:00:00Z'), cacheKey('2;', '2000-01-01T12:00:00Z'))
  assert.notEqual(cacheKey('1;', '2000-01-01T12:00:00Z', 'geocentric'), cacheKey('1;', '2000-01-01T12:00:00Z', 'heliocentric'))
})

test('bounded concurrency preserves input order', async () => {
  assert.deepEqual(await mapConcurrent([3, 1, 2], 2, async value => value * 2), [6, 2, 4])
})

test('classifies client validation errors as 400 and upstream failures as 429/502/503/504', () => {
  assert.equal(classifyProxyError(validationError('bad input')).status, 400)
  assert.equal(classifyProxyError(new SyntaxError('Unexpected token')).status, 400)
  assert.equal(classifyProxyError(upstreamError('rate limited', 429)).status, 429)
  assert.equal(classifyProxyError(upstreamError('bad gateway', 502)).status, 502)
  assert.equal(classifyProxyError(upstreamError('unavailable', 503)).status, 503)
  assert.equal(classifyProxyError(upstreamError('timed out', 504)).status, 504)
  assert.equal(classifyProxyError(new DOMException('timed out', 'TimeoutError')).status, 504)
  assert.equal(classifyProxyError(new TypeError('fetch failed')).status, 503)
  assert.equal(classifyProxyError(new Error('Horizons returned no ephemeris row.')).status, 502)
})

test('fetchHorizonsWithRetry retries 429, 503, network TypeError, and TimeoutError with jittered backoff', async () => {
  const delays = []
  let calls = 0
  const payload = await fetchHorizonsWithRetry('https://example.test/horizons', {
    attempts: 4,
    baseDelayMs: 100,
    random: () => 0.5,
    sleep: async ms => { delays.push(ms) },
    fetcher: async () => {
      calls += 1
      if (calls === 1) return { ok: false, status: 429 }
      if (calls === 2) throw new TypeError('fetch failed')
      if (calls === 3) throw new DOMException('Timed out', 'TimeoutError')
      return { ok: true, status: 200, json: async () => ({ result: 'ok' }) }
    },
  })
  assert.deepEqual(payload, { result: 'ok' })
  assert.equal(calls, 4)
  assert.deepEqual(delays, [75, 150, 300])
})

test('fetchHorizonsWithRetry does not retry non-429 upstream 4xx and maps to HTTP 502', async () => {
  let calls = 0
  await assert.rejects(
    fetchHorizonsWithRetry('https://example.test/horizons', {
      attempts: 3,
      sleep: async () => {},
      fetcher: async () => {
        calls += 1
        return { ok: false, status: 404 }
      },
    }),
    error => error instanceof EphemerisError && error.status === 502,
  )
  assert.equal(calls, 1)
})

test('fetchHorizonsWithRetry stops before sleeping and returns HTTP 504 when batch deadline expires', async () => {
  let calls = 0
  await assert.rejects(
    fetchHorizonsWithRetry('https://example.test/horizons', {
      attempts: 3,
      deadlineAt: Date.now() - 1,
      sleep: async () => {},
      fetcher: async () => {
        calls += 1
        return { ok: true, status: 200, json: async () => ({ result: 'ok' }) }
      },
    }),
    error => error instanceof EphemerisError && error.status === 504,
  )
  assert.equal(calls, 0)
})
