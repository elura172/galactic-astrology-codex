import test from 'node:test'
import assert from 'node:assert/strict'
import { clearSkyPlacementCache, fetchEphemerisInBatches, placementsBySeat, technicalRecord, uniqueMeasuredBodies, zodiacLabel } from '../src/sky.js'

const glyphs = [
  { number: 1, name: 'First face', catalogueId: { horizonsCommand: '57;' } },
  { number: 2, name: 'Seam face', catalogueId: { horizonsCommand: '57;' } },
  { number: 3, name: 'Invoked', catalogueId: null },
]

test('deduplicates ephemeris work while restoring every canonical seat', () => {
  assert.deepEqual(uniqueMeasuredBodies(glyphs), [{ command: '57;', name: 'First face' }])
  const placements = placementsBySeat([{ command: '57;', longitude: 359.5 }], glyphs)
  assert.equal(placements.size, 2)
  assert.equal(placements.get(1).name, 'First face')
  assert.equal(placements.get(2).name, 'Seam face')
})

test('formats measured longitude as degree within zodiac sign', () => {
  assert.equal(zodiacLabel(0), '0.00° Aries')
  assert.equal(zodiacLabel(359.5), '29.50° Pisces')
  assert.equal(zodiacLabel(-1), '29.00° Pisces')
})

test('fetches ephemeris batches in order and reports cumulative progress', async () => {
  const calls = []
  const progress = []
  const fetcher = async (_url, options) => {
    const request = JSON.parse(options.body)
    calls.push(request.bodies.map(body => body.command))
    return { ok: true, json: async () => ({ placements: request.bodies.map(body => ({ ...body, longitude: 1 })) }) }
  }
  const result = await fetchEphemerisInBatches({
    timestamp: '2000-01-01T12:00:00.000Z', bodies: [{ command: '1;' }, { command: '2;' }, { command: '3;' }],
    batchSize: 2, fetcher, onProgress: state => progress.push([state.completed, state.total]),
  })
  assert.deepEqual(calls, [['1;', '2;'], ['3;']])
  assert.deepEqual(progress, [[2, 3], [3, 3]])
  assert.equal(result.placements.length, 3)
})

test('honors cancellation before requesting another batch', async () => {
  const controller = new AbortController()
  const fetcher = async (_url, options) => {
    controller.abort()
    const request = JSON.parse(options.body)
    return { ok: true, json: async () => ({ placements: request.bodies }) }
  }
  await assert.rejects(fetchEphemerisInBatches({
    timestamp: '2000-01-01T12:00:00.000Z', bodies: [{ command: '1;' }, { command: '2;' }],
    batchSize: 1, signal: controller.signal, fetcher,
  }), error => error.name === 'AbortError')
})

test('builds an explicit technical record without birthplace or reader identity', () => {
  const record = technicalRecord({
    timestamp: '2000-01-01T12:00:00Z', mode: 'birth',
    placements: new Map([[1, { command: '1;', seat: 1, name: 'Ceres', longitude: 1, latitude: 2 }]]),
    planets: [], angles: null, houses: null, angleConfidence: null,
  })
  assert.equal(record.schema, 'celestial-glyphs/technical-record/v1')
  assert.equal(record.glyphPlacements.length, 1)
  assert.ok(!JSON.stringify(record).includes('birthplace'))
  assert.ok(!JSON.stringify(record).includes('reader'))
})

test('respects bounded batch concurrency and preserves deterministic placement order', async () => {
  const bodies = Array.from({ length: 12 }, (_, i) => ({ command: `${i + 1};`, name: `Body ${i + 1}` }))
  let inFlight = 0
  let maxInFlight = 0
  let batchNo = 0
  const progress = []

  const fetcher = async (_url, options) => {
    const myBatch = batchNo++
    inFlight += 1
    maxInFlight = Math.max(maxInFlight, inFlight)
    const request = JSON.parse(options.body)
    // Earlier batches resolve slower than later batches to verify deterministic output ordering.
    await new Promise(resolve => setTimeout(resolve, (6 - myBatch) * 10))
    inFlight -= 1
    return {
      ok: true,
      json: async () => ({
        placements: request.bodies.map(body => ({ ...body, longitude: Number.parseInt(body.command, 10) })),
      }),
    }
  }

  const result = await fetchEphemerisInBatches({
    timestamp: '2001-02-03T04:05:06.000Z',
    bodies,
    batchSize: 2,
    concurrency: 3,
    fetcher,
    onProgress: state => progress.push([state.completed, state.total]),
  })

  assert.equal(maxInFlight, 3, 'max in-flight batches must respect concurrency bound')
  assert.deepEqual(
    result.placements.map(p => p.command),
    bodies.map(b => b.command),
    'final placements must preserve deterministic input order even when batches resolve out of order',
  )
  assert.equal(progress.at(-1)[0], bodies.length)
  for (let i = 1; i < progress.length; i += 1) {
    assert.ok(progress[i][0] >= progress[i - 1][0], 'cumulative progress must be monotonic')
  }
})

test('stops queued batches from starting when AbortSignal fires mid-flight', async () => {
  const controller = new AbortController()
  const bodies = Array.from({ length: 10 }, (_, i) => ({ command: `${i + 1};` }))
  let started = 0

  const fetcher = async (_url, options) => {
    started += 1
    const request = JSON.parse(options.body)
    await new Promise(resolve => setTimeout(resolve, 15))
    if (started <= 2) controller.abort()
    return { ok: true, json: async () => ({ placements: request.bodies.map(b => ({ ...b, longitude: 1 })) }) }
  }

  await assert.rejects(fetchEphemerisInBatches({
    timestamp: '2002-02-03T04:05:06.000Z',
    bodies,
    batchSize: 1,
    concurrency: 2,
    signal: controller.signal,
    fetcher,
  }), error => error.name === 'AbortError')

  assert.ok(started <= 2, `expected at most 2 in-flight batches to start before abort, got ${started}`)
})

test('reuses in-memory placement cache for duplicate lookups without extra network requests', async () => {
  const bodies = [{ command: '1;', name: 'Ceres' }, { command: '2;', name: 'Pallas' }, { command: '3;', name: 'Juno' }]
  let calls = 0
  const fetcher = async (_url, options) => {
    calls += 1
    const request = JSON.parse(options.body)
    return {
      ok: true,
      json: async () => ({
        placements: request.bodies.map(b => ({ ...b, longitude: Number.parseInt(b.command, 10) * 10, center: request.center })),
      }),
    }
  }

  const first = await fetchEphemerisInBatches({
    timestamp: '2003-03-03T00:00:00Z',
    bodies,
    center: 'geocentric',
    batchSize: 2,
    fetcher,
  })
  assert.equal(calls, 2)

  // Exact repeat (equivalent ISO timestamp) hits cache with 0 network calls.
  const repeatProgress = []
  const second = await fetchEphemerisInBatches({
    timestamp: '2003-03-03T00:00:00.000Z',
    bodies,
    center: 'geocentric',
    batchSize: 2,
    fetcher,
    onProgress: state => repeatProgress.push([state.completed, state.total]),
  })
  assert.equal(calls, 2, 'repeat lookup must make 0 network requests')
  assert.deepEqual(second.placements, first.placements)
  assert.deepEqual(repeatProgress, [[3, 3]])

  // Different center misses cache and fetches.
  await fetchEphemerisInBatches({
    timestamp: '2003-03-03T00:00:00.000Z',
    bodies,
    center: 'heliocentric',
    batchSize: 2,
    fetcher,
  })
  assert.equal(calls, 4, 'different perspective must miss cache')

  // Explicit cache clear forces refetch.
  clearSkyPlacementCache(fetcher)
  await fetchEphemerisInBatches({
    timestamp: '2003-03-03T00:00:00.000Z',
    bodies,
    center: 'geocentric',
    batchSize: 2,
    fetcher,
  })
  assert.equal(calls, 6)
})

test('surfaces batch failures cleanly and stops queued batches from starting', async () => {
  const bodies = Array.from({ length: 8 }, (_, i) => ({ command: `${i + 1};` }))
  let started = 0
  const fetcher = async () => {
    started += 1
    await new Promise(resolve => setTimeout(resolve, 10))
    return { ok: false, json: async () => ({ error: 'Horizons service busy.' }) }
  }

  await assert.rejects(fetchEphemerisInBatches({
    timestamp: '2004-04-04T00:00:00.000Z',
    bodies,
    batchSize: 1,
    concurrency: 2,
    fetcher,
  }), /Horizons service busy\./)

  assert.ok(started <= 2, `expected at most 2 batches to start before failure, got ${started}`)
})
