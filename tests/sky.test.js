import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchEphemerisInBatches, placementsBySeat, technicalRecord, uniqueMeasuredBodies, zodiacLabel } from '../src/sky.js'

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

test('sends standardized frame payload and retries transient 503, 429, and 408 responses', async () => {
  const payloads = []
  let attempts = 0
  const fetcher = async (_url, options) => {
    attempts += 1
    const request = JSON.parse(options.body)
    payloads.push(request)
    if (attempts === 1) return { ok: false, status: 503, json: async () => ({ error: 'service busy' }) }
    if (attempts === 2) return { ok: false, status: 429, json: async () => ({ error: 'rate limited' }) }
    if (attempts === 3) return { ok: false, status: 408, json: async () => ({ error: 'request timeout' }) }
    return {
      ok: true,
      status: 200,
      json: async () => ({ placements: request.bodies.map(body => ({ ...body, longitude: 42, latitude: 0 })) }),
    }
  }
  const result = await fetchEphemerisInBatches({
    timestamp: '2026-06-21T12:00:00.000Z',
    bodies: [{ command: '1;' }],
    center: 'heliocentric',
    fetcher,
    attempts: 4,
    retryDelayMs: 1,
  })
  assert.equal(attempts, 4)
  assert.equal(payloads[0].frame, 'heliocentric')
  assert.equal(result.frame, 'heliocentric')
  assert.equal(result.center, 'heliocentric')
  assert.equal(result.placements.length, 1)
})

test('stops immediately on HTTP 400 and safely handles non-JSON error bodies', async () => {
  let calls = 0
  const fetcher = async () => {
    calls += 1
    return {
      ok: false,
      status: 400,
      json: async () => { throw new SyntaxError('Unexpected token < in JSON') },
    }
  }
  await assert.rejects(
    fetchEphemerisInBatches({
      timestamp: '2026-06-21T12:00:00.000Z',
      bodies: [{ command: '1;' }],
      fetcher,
      attempts: 3,
      retryDelayMs: 1,
    }),
    /HTTP 400/,
  )
  assert.equal(calls, 1)
})

test('does not retry caller-aborted AbortError during an in-flight batch', async () => {
  const controller = new AbortController()
  let calls = 0
  const fetcher = async () => {
    calls += 1
    controller.abort()
    throw new DOMException('Aborted by caller', 'AbortError')
  }
  await assert.rejects(
    fetchEphemerisInBatches({
      timestamp: '2026-06-21T12:00:00.000Z',
      bodies: [{ command: '1;' }],
      signal: controller.signal,
      fetcher,
      attempts: 3,
      retryDelayMs: 1,
    }),
    error => error.name === 'AbortError',
  )
  assert.equal(calls, 1)
})

test('enforces configurable per-batch timeout', async () => {
  let calls = 0
  const fetcher = async (_url, options) => {
    calls += 1
    return new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true })
    })
  }
  await assert.rejects(
    fetchEphemerisInBatches({
      timestamp: '2026-06-21T12:00:00.000Z',
      bodies: [{ command: '1;' }],
      fetcher,
      attempts: 2,
      timeoutMs: 15,
      retryDelayMs: 1,
    }),
    error => error.name === 'TimeoutError',
  )
  assert.equal(calls, 2)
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
