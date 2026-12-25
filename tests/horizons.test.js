import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cacheKey,
  centerFor,
  DEFAULT_CENTER,
  horizonsUrl,
  julianDate,
  mapConcurrent,
  parseHorizonsPlacement,
  resolveHorizonsCommand,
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

test('validates mapConcurrent concurrency limits and preserves empty-array behavior', async () => {
  for (const limit of [0, -1, 1.5, NaN, Infinity]) {
    await assert.rejects(mapConcurrent([1, 2, 3], limit, async value => value), RangeError)
  }
  let calls = 0
  assert.deepEqual(await mapConcurrent([], 2, async value => { calls += 1; return value }), [])
  assert.equal(calls, 0)
})

test('validates reference frames, timestamps, and malformed Horizons responses', () => {
  assert.equal(centerFor(), DEFAULT_CENTER)
  assert.equal(centerFor('500@399'), '500@399')
  assert.equal(centerFor('500@10'), '500@10')
  assert.throws(() => centerFor('barycentric'), TypeError)

  assert.throws(() => julianDate('not-a-date'), TypeError)

  assert.throws(() => parseHorizonsPlacement({ result: 'No ephemeris for target "999999"' }), /No ephemeris for target/)
  assert.throws(() => parseHorizonsPlacement({ result: 'header without ephemeris table' }), /no ephemeris row/)
  assert.throws(() => parseHorizonsPlacement({ result: '$$SOE\n2000-Jan-01 12:00, , , n.a., n.a.,\n$$EOE' }), /invalid ecliptic position/)
})
