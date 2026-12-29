import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cacheKey,
  centerFor,
  DEFAULT_HORIZONS_CONCURRENCY,
  dedupeInFlight,
  fetchHorizonsWithRetry,
  horizonsUrl,
  julianDate,
  mapConcurrent,
  MAX_HORIZONS_CONCURRENCY,
  parseHorizonsPlacement,
  resolveHorizonsCommand,
  resolveHorizonsConcurrency,
} from '../server/horizons.js'
import ephemerisHandler from '../api/ephemeris.js'

test('centerFor accepts canonical frames and rejects prototype properties', () => {
  assert.equal(centerFor('heliocentric'), '500@10')
  assert.equal(centerFor('geocentric'), '500@399')
  assert.equal(centerFor('500@10'), '500@10')
  assert.throws(() => centerFor('toString'), TypeError)
  assert.throws(() => centerFor('constructor'), TypeError)
  assert.throws(() => centerFor('__proto__'), TypeError)
  assert.throws(() => centerFor('valueOf'), TypeError)
})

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

test('resolveHorizonsConcurrency defaults to 6 and clamps to safe bounds', () => {
  assert.equal(DEFAULT_HORIZONS_CONCURRENCY, 6)
  assert.equal(resolveHorizonsConcurrency(undefined), 6)
  assert.equal(resolveHorizonsConcurrency(''), 6)
  assert.equal(resolveHorizonsConcurrency('0'), 6)
  assert.equal(resolveHorizonsConcurrency('4'), 4)
  assert.equal(resolveHorizonsConcurrency('99'), MAX_HORIZONS_CONCURRENCY)
})

test('dedupeInFlight shares one upstream call per unique key and cleans up after completion', async () => {
  const inFlight = new Map()
  let executions = 0
  const factory = async () => {
    executions += 1
    await new Promise(resolve => setTimeout(resolve, 15))
    return { longitude: 123.45, latitude: 1.23 }
  }

  const [a, b, c] = await Promise.all([
    dedupeInFlight(inFlight, '1;|2000-01-01T12:00:00.000Z|geocentric', factory),
    dedupeInFlight(inFlight, '1;|2000-01-01T12:00:00.000Z|geocentric', factory),
    dedupeInFlight(inFlight, '2;|2000-01-01T12:00:00.000Z|geocentric', factory),
  ])

  assert.equal(executions, 2, 'identical in-flight keys must trigger only one upstream call')
  assert.deepEqual(a, b)
  assert.equal(inFlight.size, 0, 'in-flight map must clean up after promises settle')

  await assert.rejects(
    dedupeInFlight(inFlight, 'fail-key', async () => { throw new Error('upstream boom') }),
    /upstream boom/,
  )
  assert.equal(inFlight.size, 0, 'in-flight map must clean up after rejection')
})

test('fetchHorizonsWithRetry retries HTTP 429 and 5xx with backoff and fails fast on 400', async () => {
  const delays = []
  let attempts = 0
  const payload = await fetchHorizonsWithRetry('https://example.test/horizons', {
    sleep: async ms => { delays.push(ms) },
    fetcher: async () => {
      attempts += 1
      if (attempts === 1) return { ok: false, status: 429 }
      if (attempts === 2) return { ok: false, status: 503 }
      return { ok: true, status: 200, json: async () => ({ result: 'ok' }) }
    },
  })
  assert.deepEqual(payload, { result: 'ok' })
  assert.equal(attempts, 3)
  assert.deepEqual(delays, [500, 1000])

  let badAttempts = 0
  await assert.rejects(
    fetchHorizonsWithRetry('https://example.test/horizons', {
      sleep: async () => {},
      fetcher: async () => {
        badAttempts += 1
        return { ok: false, status: 400 }
      },
    }),
    /Horizons request failed with HTTP 400\./,
  )
  assert.equal(badAttempts, 1, '400 responses must not be retried')
})

test('api/ephemeris handler deduplicates concurrent in-flight Horizons fetches per unique key', async () => {
  const realFetch = globalThis.fetch
  let upstreamCalls = 0
  globalThis.fetch = async url => {
    upstreamCalls += 1
    await new Promise(resolve => setTimeout(resolve, 20))
    const parsed = new URL(url)
    const cmd = parsed.searchParams.get('COMMAND') || "'1;'"
    const lon = Number.parseInt(cmd.replace(/\D/g, ''), 10) || 1
    return {
      ok: true,
      status: 200,
      json: async () => ({
        result: `header\n$$SOE\n 2005-Jan-01 00:00:00.000, , , ${lon}.5, 0.25,\n$$EOE\nfooter`,
      }),
    }
  }

  const mockResponse = () => {
    const res = { statusCode: 200, headers: {}, body: null }
    res.setHeader = (k, v) => { res.headers[k] = v }
    res.status = code => { res.statusCode = code; return res }
    res.json = payload => { res.body = payload; return res }
    res.end = () => res
    return res
  }

  try {
    const timestamp = '2005-05-05T05:05:05.000Z'
    const req1 = {
      method: 'POST',
      body: { timestamp, frame: 'geocentric', bodies: [{ command: '1;', seat: 83, name: 'Ceres' }, { command: '2;', seat: 2, name: 'Pallas' }] },
    }
    const req2 = {
      method: 'POST',
      body: { timestamp, frame: 'geocentric', bodies: [{ command: '1;', seat: 99, name: 'Ceres Seam' }, { command: '2;', seat: 2, name: 'Pallas' }] },
    }
    const res1 = mockResponse()
    const res2 = mockResponse()

    await Promise.all([ephemerisHandler(req1, res1), ephemerisHandler(req2, res2)])

    assert.equal(res1.statusCode, 200)
    assert.equal(res2.statusCode, 200)
    assert.equal(upstreamCalls, 2, 'concurrent requests for identical (command, timestamp, frame) must share one upstream Horizons call per unique key')
    assert.equal(res1.body.placements[0].seat, 83)
    assert.equal(res2.body.placements[0].seat, 99)
    assert.equal(res2.body.placements[0].name, 'Ceres Seam')
  } finally {
    globalThis.fetch = realFetch
  }
})
